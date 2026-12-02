import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { addDays, hoursBetween, startOfWeek } from '../common/date.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RescheduleService } from '../reschedule/reschedule.service';
import { ScheduleService } from '../schedule/schedule.service';
import { TasksService } from '../tasks/tasks.service';
import { BlockRangeDto, BlockStatusDto, CreateBlockDto, UpdateBlockDto } from './dto/block.dto';

export const blockInclude = {
  task: {
    select: {
      id: true,
      title: true,
      type: true,
      dueDate: true,
      progress: true,
      status: true,
      course: { select: { id: true, name: true, color: true } },
    },
  },
} as const;

@Injectable()
export class BlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly reschedule: RescheduleService,
    private readonly tasks: TasksService,
  ) {}

  findRange(userId: number, range: BlockRangeDto) {
    const from = range.from ? new Date(range.from) : startOfWeek(new Date());
    const to = range.to ? new Date(range.to) : addDays(from, 7);
    return this.prisma.studyBlock.findMany({
      where: { userId, start: { lt: to }, end: { gt: from } },
      include: blockInclude,
      orderBy: { start: 'asc' },
    });
  }

  async create(userId: number, dto: CreateBlockDto) {
    const task = await this.prisma.task.findFirst({ where: { id: dto.taskId, userId } });
    if (!task) throw new BadRequestException('Task not found');
    if (task.status === 'COMPLETED') throw new BadRequestException('This task is already completed');
    const start = new Date(dto.start);
    const end = new Date(dto.end);
    await this.schedule.assertNoOverlap(userId, start, end);
    return this.prisma.studyBlock.create({
      data: { userId, taskId: dto.taskId, start, end, isManual: true, reason: 'Added by you' },
      include: blockInclude,
    });
  }

  async update(userId: number, id: number, dto: UpdateBlockDto) {
    const block = await this.ensureOwner(userId, id);
    if (block.status !== 'PLANNED') throw new BadRequestException('Only planned blocks can be edited');
    if (dto.taskId) {
      const task = await this.prisma.task.findFirst({ where: { id: dto.taskId, userId, status: { not: 'COMPLETED' } } });
      if (!task) throw new BadRequestException('Task not found');
    }
    const start = dto.start ? new Date(dto.start) : block.start;
    const end = dto.end ? new Date(dto.end) : block.end;
    await this.schedule.assertNoOverlap(userId, start, end, [id]);
    return this.prisma.studyBlock.update({
      where: { id },
      data: { start, end, taskId: dto.taskId ?? block.taskId, isManual: true, reason: 'Edited by you' },
      include: blockInclude,
    });
  }

  async setStatus(userId: number, id: number, dto: BlockStatusDto) {
    const block = await this.ensureOwner(userId, id);
    if (block.status === dto.status) return block;
    if (block.status !== 'PLANNED') throw new BadRequestException('Only planned blocks can change status');

    if (dto.status === 'MISSED') {
      const updated = await this.prisma.studyBlock.update({ where: { id }, data: { status: 'MISSED' }, include: blockInclude });
      await this.reschedule.check(userId, 'missed_block', `You marked a study block for "${updated.task.title}" as missed. Here is a recalculated plan.`);
      return updated;
    }

    const updated = await this.prisma.studyBlock.update({ where: { id }, data: { status: 'COMPLETED' }, include: blockInclude });
    const task = await this.prisma.task.findUniqueOrThrow({ where: { id: block.taskId } });
    if (task.status !== 'COMPLETED') {
      const hours = hoursBetween(block.start, block.end);
      const progress = Math.min(100, Math.round(task.progress + (hours / task.estimatedHours) * 100));
      await this.tasks.saveProgress(userId, task, progress, task.estimatedHours, 'block_completed', false);
    }
    return updated;
  }

  async remove(userId: number, id: number) {
    const block = await this.ensureOwner(userId, id);
    await this.prisma.studyBlock.delete({ where: { id } });
    if (block.status === 'PLANNED' && block.start > new Date()) {
      await this.reschedule.check(userId, 'block_removed', 'A study block was removed. Here is a plan that covers the missing time.');
    }
    return { success: true };
  }

  private async ensureOwner(userId: number, id: number) {
    const block = await this.prisma.studyBlock.findFirst({ where: { id, userId } });
    if (!block) throw new NotFoundException('Study block not found');
    return block;
  }
}
