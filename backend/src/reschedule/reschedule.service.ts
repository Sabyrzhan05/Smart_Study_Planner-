import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { overlaps } from '../common/date.utils';
import { PrismaService } from '../prisma/prisma.service';
import { PlannedBlock } from '../schedule/scheduler.engine';
import { ProposedBlock, ScheduleService } from '../schedule/schedule.service';
import { AcceptProposalDto } from './dto/accept-proposal.dto';

@Injectable()
export class RescheduleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
  ) {}

  async check(userId: number, trigger: string, message: string) {
    const now = new Date();
    const total = await this.prisma.studyBlock.count({ where: { userId } });
    if (total === 0) return null;

    const [plan, current] = await Promise.all([
      this.schedule.computePlan(userId, now),
      this.prisma.studyBlock.findMany({ where: this.schedule.replaceableWhere(userId, now) }),
    ]);

    const key = (b: { taskId: number; start: Date; end: Date }) => `${b.taskId}|${b.start.getTime()}|${b.end.getTime()}`;
    const currentKeys = new Set(current.map(key));
    const proposedKeys = new Set(plan.blocks.map(key));
    const added = [...proposedKeys].filter((k) => !currentKeys.has(k)).length;
    const removed = [...currentKeys].filter((k) => !proposedKeys.has(k)).length;
    const kept = proposedKeys.size - added;

    await this.prisma.rescheduleProposal.updateMany({
      where: { userId, status: 'PENDING' },
      data: { status: 'SUPERSEDED', resolvedAt: now },
    });

    if (added === 0 && removed === 0) return null;

    return this.prisma.rescheduleProposal.create({
      data: {
        userId,
        trigger,
        message,
        blocks: this.schedule.toProposed(plan) as unknown as Prisma.InputJsonValue,
        warnings: plan.warnings as unknown as Prisma.InputJsonValue,
        summary: { added, removed, kept },
      },
    });
  }

  async detect(userId: number) {
    const missed = await this.schedule.markMissed(userId);
    if (missed > 0) {
      await this.check(
        userId,
        'missed_block',
        `${missed} study block${missed > 1 ? 's were' : ' was'} missed. Here is a recalculated plan for the unfinished work.`,
      );
    }
    return this.getPending(userId);
  }

  getPending(userId: number) {
    return this.prisma.rescheduleProposal.findFirst({
      where: { userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
  }

  history(userId: number) {
    return this.prisma.rescheduleProposal.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, trigger: true, message: true, status: true, summary: true, createdAt: true, resolvedAt: true },
    });
  }

  async accept(userId: number, id: number, dto: AcceptProposalDto) {
    const proposal = await this.findPending(userId, id);
    const now = new Date();
    const source = dto.blocks ?? (proposal.blocks as unknown as ProposedBlock[]);
    const blocks: PlannedBlock[] = source.map((b) => ({
      taskId: b.taskId,
      start: new Date(b.start),
      end: new Date(b.end),
      reason: b.reason ?? 'Edited by you',
    }));

    const taskIds = [...new Set(blocks.map((b) => b.taskId))];
    const owned = await this.prisma.task.count({ where: { userId, id: { in: taskIds }, status: { not: 'COMPLETED' } } });
    if (owned !== taskIds.length) {
      throw new BadRequestException('Proposal contains tasks that no longer exist or are already completed');
    }

    const sorted = [...blocks].sort((a, b) => a.start.getTime() - b.start.getTime());
    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i];
      if (b.end <= b.start) throw new BadRequestException('Each block must end after it starts');
      if (b.end <= now) throw new BadRequestException('Blocks cannot be placed in the past');
      if (i > 0 && overlaps(sorted[i - 1].start, sorted[i - 1].end, b.start, b.end)) {
        throw new BadRequestException('Two proposed blocks overlap. Adjust their times and try again.');
      }
    }

    const fixed = await this.prisma.studyBlock.findMany({
      where: {
        userId,
        end: { gt: now },
        status: { not: 'MISSED' },
        NOT: this.schedule.replaceableWhere(userId, now),
      },
    });
    for (const b of blocks) {
      if (fixed.some((f) => overlaps(f.start, f.end, b.start, b.end))) {
        throw new BadRequestException('A proposed block overlaps a block you placed manually');
      }
    }

    await this.schedule.applyBlocks(userId, blocks, now);
    await this.prisma.rescheduleProposal.update({
      where: { id },
      data: { status: 'ACCEPTED', resolvedAt: now },
    });
    return { success: true, count: blocks.length };
  }

  async reject(userId: number, id: number) {
    await this.findPending(userId, id);
    await this.prisma.rescheduleProposal.update({
      where: { id },
      data: { status: 'REJECTED', resolvedAt: new Date() },
    });
    return { success: true };
  }

  private async findPending(userId: number, id: number) {
    const proposal = await this.prisma.rescheduleProposal.findFirst({ where: { id, userId } });
    if (!proposal) throw new NotFoundException('Proposal not found');
    if (proposal.status !== 'PENDING') throw new BadRequestException('This proposal is no longer pending');
    return proposal;
  }
}
