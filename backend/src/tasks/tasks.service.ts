import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskStatus } from '@prisma/client';
import { hoursBetween, round2 } from '../common/date.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RescheduleService } from '../reschedule/reschedule.service';
import { ScheduleService } from '../schedule/schedule.service';
import { CreateTaskDto, TaskQueryDto, UpdateProgressDto, UpdateTaskDto } from './dto/task.dto';

export function statusFromProgress(progress: number): TaskStatus {
  if (progress >= 100) return 'COMPLETED';
  if (progress > 0) return 'IN_PROGRESS';
  return 'NOT_STARTED';
}

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly reschedule: RescheduleService,
  ) {}

  async findAll(userId: number, query: TaskQueryDto) {
    const now = new Date();
    const where: Prisma.TaskWhereInput = { userId };
    if (query.courseId) where.courseId = query.courseId;
    if (query.status && ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'].includes(query.status)) {
      where.status = query.status as TaskStatus;
    }
    const [tasks, plan, planned] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: { course: { select: { id: true, name: true, color: true, code: true } } },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
      }),
      this.schedule.computePlan(userId, now),
      this.prisma.studyBlock.findMany({
        where: { userId, status: 'PLANNED', end: { gt: now } },
        select: { taskId: true, start: true, end: true },
      }),
    ]);
    const scheduled = new Map<number, number>();
    for (const b of planned) {
      scheduled.set(b.taskId, (scheduled.get(b.taskId) ?? 0) + hoursBetween(b.start, b.end));
    }
    const atRisk = new Set(plan.warnings.filter((w) => w.taskId).map((w) => w.taskId));
    return tasks.map((t) => this.decorate(t, now, atRisk.has(t.id), scheduled.get(t.id) ?? 0));
  }

  async findOne(userId: number, id: number) {
    const task = await this.prisma.task.findFirst({
      where: { id, userId },
      include: {
        course: true,
        progressLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
        blocks: { orderBy: { start: 'asc' } },
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(userId: number, dto: CreateTaskDto) {
    await this.ensureCourse(userId, dto.courseId);
    const progress = dto.progress ?? 0;
    const task = await this.prisma.task.create({
      data: {
        userId,
        courseId: dto.courseId,
        title: dto.title.trim(),
        type: dto.type,
        dueDate: new Date(dto.dueDate),
        estimatedHours: dto.estimatedHours,
        progress,
        status: statusFromProgress(progress),
        notes: dto.notes,
        completedAt: progress >= 100 ? new Date() : null,
      },
    });
    await this.prisma.progressLog.create({
      data: {
        taskId: task.id,
        progress,
        remainingHours: round2(task.estimatedHours * (1 - progress / 100)),
        source: 'created',
      },
    });
    await this.reschedule.check(userId, 'task_added', `New task "${task.title}" was added. The plan was recalculated to fit it in.`);
    return task;
  }

  async update(userId: number, id: number, dto: UpdateTaskDto) {
    const existing = await this.ensureOwner(userId, id);
    if (dto.courseId) await this.ensureCourse(userId, dto.courseId);
    const task = await this.prisma.task.update({
      where: { id },
      data: {
        courseId: dto.courseId,
        title: dto.title?.trim(),
        type: dto.type,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        estimatedHours: dto.estimatedHours,
        notes: dto.notes,
      },
    });
    const dueChanged = dto.dueDate && new Date(dto.dueDate).getTime() !== existing.dueDate.getTime();
    const estimateChanged = dto.estimatedHours !== undefined && dto.estimatedHours !== existing.estimatedHours;
    if ((dueChanged || estimateChanged) && task.status !== 'COMPLETED') {
      await this.reschedule.check(
        userId,
        'estimate_changed',
        `"${task.title}" changed (${[dueChanged && 'due date', estimateChanged && 'effort estimate'].filter(Boolean).join(' and ')}). Here is an updated plan.`,
      );
    }
    return task;
  }

  async updateProgress(userId: number, id: number, dto: UpdateProgressDto) {
    const task = await this.ensureOwner(userId, id);
    if (dto.progress === undefined && dto.remainingHours === undefined) {
      throw new BadRequestException('Provide progress or remainingHours');
    }
    let progress = task.progress;
    let estimatedHours = task.estimatedHours;
    if (dto.progress !== undefined) {
      progress = dto.progress;
    }
    if (dto.remainingHours !== undefined) {
      const spent = estimatedHours * (progress / 100);
      estimatedHours = Math.max(0.25, round2(spent + dto.remainingHours));
      progress = dto.remainingHours === 0 ? 100 : Math.min(99, Math.round((spent / estimatedHours) * 100));
    }
    return this.saveProgress(userId, task, progress, estimatedHours, 'manual');
  }

  async saveProgress(
    userId: number,
    task: { id: number; title: string; dueDate: Date; progress: number },
    progress: number,
    estimatedHours: number,
    source: string,
    recheckOnProgress = true,
  ) {
    const now = new Date();
    const status = statusFromProgress(progress);
    const updated = await this.prisma.task.update({
      where: { id: task.id },
      data: { progress, estimatedHours, status, completedAt: status === 'COMPLETED' ? now : null },
    });
    await this.prisma.progressLog.create({
      data: {
        taskId: task.id,
        progress,
        remainingHours: round2(estimatedHours * (1 - progress / 100)),
        source,
      },
    });
    if (status === 'COMPLETED') {
      await this.prisma.studyBlock.deleteMany({
        where: { taskId: task.id, status: 'PLANNED', start: { gte: now } },
      });
      const early = task.dueDate > now;
      await this.reschedule.check(
        userId,
        'task_completed',
        early
          ? `"${task.title}" was completed early. The freed time can be given to other tasks.`
          : `"${task.title}" was completed. The plan was updated.`,
      );
    } else if (recheckOnProgress) {
      await this.reschedule.check(userId, 'progress_updated', `Progress on "${task.title}" changed. The remaining work was rebalanced.`);
    }
    return updated;
  }

  async remove(userId: number, id: number) {
    const task = await this.ensureOwner(userId, id);
    await this.prisma.task.delete({ where: { id } });
    await this.reschedule.check(userId, 'task_deleted', `"${task.title}" was deleted. Its study time can be reassigned.`);
    return { success: true };
  }

  private decorate(
    task: Prisma.TaskGetPayload<{ include: { course: { select: { id: true; name: true; color: true; code: true } } } }>,
    now: Date,
    atRisk: boolean,
    scheduledHours: number,
  ) {
    const remainingHours = round2(task.estimatedHours * (1 - task.progress / 100));
    const overdue = task.status !== 'COMPLETED' && task.dueDate < now;
    return {
      ...task,
      remainingHours,
      scheduledHours: round2(scheduledHours),
      overdue,
      atRisk: task.status !== 'COMPLETED' && (atRisk || overdue),
    };
  }

  private async ensureOwner(userId: number, id: number) {
    const task = await this.prisma.task.findFirst({ where: { id, userId } });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private async ensureCourse(userId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, userId } });
    if (!course) throw new BadRequestException('Course not found');
  }
}
