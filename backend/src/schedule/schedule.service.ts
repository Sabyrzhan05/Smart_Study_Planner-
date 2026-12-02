import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hoursBetween, overlaps, round2 } from '../common/date.utils';
import { PrismaService } from '../prisma/prisma.service';
import { EngineResult, generatePlan, PlannedBlock } from './scheduler.engine';

export interface TaskInfo {
  id: number;
  title: string;
  type: string;
  dueDate: Date;
  courseName: string;
  courseColor: string;
}

export interface ComputedPlan extends EngineResult {
  tasks: Map<number, TaskInfo>;
  remainingByTask: Record<number, number>;
}

export interface ProposedBlock {
  taskId: number;
  taskTitle: string;
  taskType: string;
  courseName: string;
  courseColor: string;
  start: string;
  end: string;
  reason: string;
}

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  replaceableWhere(userId: number, now: Date): Prisma.StudyBlockWhereInput {
    return { userId, status: 'PLANNED', isManual: false, start: { gte: now } };
  }

  async markMissed(userId: number, now = new Date()): Promise<number> {
    const result = await this.prisma.studyBlock.updateMany({
      where: { userId, status: 'PLANNED', end: { lt: now } },
      data: { status: 'MISSED' },
    });
    return result.count;
  }

  async computePlan(userId: number, now = new Date()): Promise<ComputedPlan> {
    const [tasks, availability, futureBlocks] = await Promise.all([
      this.prisma.task.findMany({
        where: { userId, status: { not: 'COMPLETED' } },
        include: { course: true },
      }),
      this.prisma.availability.findMany({ where: { userId } }),
      this.prisma.studyBlock.findMany({
        where: { userId, end: { gt: now }, status: { not: 'MISSED' } },
      }),
    ]);

    const fixed = futureBlocks.filter((b) => !(b.status === 'PLANNED' && !b.isManual && b.start >= now));
    const reservedHours = new Map<number, number>();
    for (const b of fixed) {
      if (b.status !== 'PLANNED') continue;
      reservedHours.set(b.taskId, (reservedHours.get(b.taskId) ?? 0) + hoursBetween(b.start, b.end));
    }

    const remainingByTask: Record<number, number> = {};
    const engineTasks = tasks.map((t) => {
      const remaining = Math.max(0, t.estimatedHours * (1 - t.progress / 100));
      remainingByTask[t.id] = round2(remaining);
      return {
        id: t.id,
        title: t.title,
        type: t.type,
        dueDate: t.dueDate,
        remainingHours: Math.max(0, remaining - (reservedHours.get(t.id) ?? 0)),
      };
    });

    const result = generatePlan({
      now,
      tasks: engineTasks,
      availability,
      fixed: fixed.map((b) => ({ start: b.start, end: b.end })),
    });

    const info = new Map<number, TaskInfo>();
    for (const t of tasks) {
      info.set(t.id, {
        id: t.id,
        title: t.title,
        type: t.type,
        dueDate: t.dueDate,
        courseName: t.course.name,
        courseColor: t.course.color,
      });
    }
    return { ...result, tasks: info, remainingByTask };
  }

  toProposed(plan: ComputedPlan): ProposedBlock[] {
    return plan.blocks.map((b) => {
      const t = plan.tasks.get(b.taskId)!;
      return {
        taskId: b.taskId,
        taskTitle: t.title,
        taskType: t.type,
        courseName: t.courseName,
        courseColor: t.courseColor,
        start: b.start.toISOString(),
        end: b.end.toISOString(),
        reason: b.reason,
      };
    });
  }

  async applyBlocks(userId: number, blocks: PlannedBlock[], now = new Date()) {
    await this.prisma.$transaction([
      this.prisma.studyBlock.deleteMany({ where: this.replaceableWhere(userId, now) }),
      this.prisma.studyBlock.createMany({
        data: blocks.map((b) => ({
          userId,
          taskId: b.taskId,
          start: b.start,
          end: b.end,
          reason: b.reason,
          status: 'PLANNED' as const,
          isManual: false,
        })),
      }),
    ]);
  }

  async generate(userId: number) {
    const now = new Date();
    await this.markMissed(userId, now);
    const plan = await this.computePlan(userId, now);
    await this.applyBlocks(userId, plan.blocks, now);
    await this.prisma.rescheduleProposal.updateMany({
      where: { userId, status: 'PENDING' },
      data: { status: 'SUPERSEDED', resolvedAt: now },
    });
    return {
      blocks: this.toProposed(plan),
      warnings: plan.warnings,
      availableHours: plan.availableHours,
    };
  }

  async preview(userId: number) {
    const plan = await this.computePlan(userId);
    return {
      blocks: this.toProposed(plan),
      warnings: plan.warnings,
      availableHours: plan.availableHours,
    };
  }

  async assertNoOverlap(userId: number, start: Date, end: Date, excludeIds: number[] = []) {
    if (end <= start) {
      throw new BadRequestException('End time must be after start time');
    }
    const conflict = await this.prisma.studyBlock.findFirst({
      where: {
        userId,
        id: excludeIds.length ? { notIn: excludeIds } : undefined,
        status: { not: 'MISSED' },
        start: { lt: end },
        end: { gt: start },
      },
      include: { task: true },
    });
    if (conflict && overlaps(start, end, conflict.start, conflict.end)) {
      throw new BadRequestException(`This time overlaps another study block ("${conflict.task.title}")`);
    }
  }
}
