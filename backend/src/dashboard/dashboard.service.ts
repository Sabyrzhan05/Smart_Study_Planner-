import { Injectable } from '@nestjs/common';
import { blockInclude } from '../blocks/blocks.service';
import { addDays, atTime, DAY, hoursBetween, round2, startOfDay, startOfWeek } from '../common/date.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RescheduleService } from '../reschedule/reschedule.service';
import { ScheduleService } from '../schedule/schedule.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly reschedule: RescheduleService,
  ) {}

  async overview(userId: number) {
    const pendingProposal = await this.reschedule.detect(userId);
    const now = new Date();
    const today = startOfDay(now);
    const weekStart = startOfWeek(now);
    const weekEnd = addDays(weekStart, 7);

    const [todayBlocks, tasks, plan, weekBlocks, availability, recentBlocks] = await Promise.all([
      this.prisma.studyBlock.findMany({
        where: { userId, start: { gte: today, lt: addDays(today, 1) } },
        include: blockInclude,
        orderBy: { start: 'asc' },
      }),
      this.prisma.task.findMany({
        where: { userId },
        include: { course: { select: { id: true, name: true, color: true } } },
        orderBy: { dueDate: 'asc' },
      }),
      this.schedule.computePlan(userId, now),
      this.prisma.studyBlock.findMany({ where: { userId, start: { gte: weekStart, lt: weekEnd } } }),
      this.prisma.availability.findMany({ where: { userId } }),
      this.prisma.studyBlock.findMany({
        where: { userId, end: { gte: new Date(now.getTime() - 14 * DAY), lte: now }, status: { in: ['COMPLETED', 'MISSED'] } },
        select: { status: true },
      }),
    ]);

    const riskIds = new Set(plan.warnings.filter((w) => w.taskId).map((w) => w.taskId));
    const open = tasks.filter((t) => t.status !== 'COMPLETED');
    const overdue = open.filter((t) => t.dueDate < now);

    const stats = {
      total: tasks.length,
      upcoming: tasks.filter((t) => t.status === 'NOT_STARTED').length,
      inProgress: tasks.filter((t) => t.status === 'IN_PROGRESS').length,
      completed: tasks.filter((t) => t.status === 'COMPLETED').length,
      atRisk: open.filter((t) => riskIds.has(t.id) || t.dueDate < now).length,
      overdue: overdue.length,
    };

    let weeklyAvailable = 0;
    for (let d = weekStart; d < weekEnd; d = addDays(d, 1)) {
      for (const rule of availability) {
        if (rule.dayOfWeek === d.getDay()) {
          weeklyAvailable += hoursBetween(atTime(d, rule.startTime), atTime(d, rule.endTime));
        }
      }
    }
    const sumHours = (list: { start: Date; end: Date }[]) => list.reduce((s, b) => s + hoursBetween(b.start, b.end), 0);
    const requiredThisWeek = open
      .filter((t) => t.dueDate < weekEnd)
      .reduce((s, t) => s + t.estimatedHours * (1 - t.progress / 100), 0);

    const week = {
      start: weekStart,
      end: weekEnd,
      availableHours: round2(weeklyAvailable),
      plannedHours: round2(sumHours(weekBlocks.filter((b) => b.status !== 'MISSED'))),
      completedHours: round2(sumHours(weekBlocks.filter((b) => b.status === 'COMPLETED'))),
      missedHours: round2(sumHours(weekBlocks.filter((b) => b.status === 'MISSED'))),
      requiredHours: round2(requiredThisWeek),
      overloaded: requiredThisWeek > weeklyAvailable + 0.01,
    };

    const completedRecent = recentBlocks.filter((b) => b.status === 'COMPLETED').length;
    const completionRate = recentBlocks.length ? Math.round((completedRecent / recentBlocks.length) * 100) : null;

    const upcomingDeadlines = open
      .filter((t) => t.dueDate >= now)
      .slice(0, 6)
      .map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
        dueDate: t.dueDate,
        progress: t.progress,
        remainingHours: plan.remainingByTask[t.id] ?? 0,
        atRisk: riskIds.has(t.id),
        course: t.course,
      }));

    return {
      today: todayBlocks,
      stats,
      week,
      completionRate,
      warnings: plan.warnings,
      upcomingDeadlines,
      pendingProposal,
      hasSchedule: (await this.prisma.studyBlock.count({ where: { userId } })) > 0,
    };
  }

  async week(userId: number, startParam?: string) {
    const start = startOfWeek(startParam ? new Date(startParam) : new Date());
    const end = addDays(start, 7);
    const [blocks, deadlines] = await Promise.all([
      this.prisma.studyBlock.findMany({
        where: { userId, start: { gte: start, lt: end } },
        include: blockInclude,
        orderBy: { start: 'asc' },
      }),
      this.prisma.task.findMany({
        where: { userId, dueDate: { gte: start, lt: end } },
        include: { course: { select: { id: true, name: true, color: true } } },
        orderBy: { dueDate: 'asc' },
      }),
    ]);
    const days = Array.from({ length: 7 }, (_, i) => {
      const dayStart = addDays(start, i);
      const dayEnd = addDays(dayStart, 1);
      return {
        date: dayStart,
        blocks: blocks.filter((b) => b.start >= dayStart && b.start < dayEnd),
        deadlines: deadlines.filter((t) => t.dueDate >= dayStart && t.dueDate < dayEnd),
      };
    });
    return { start, end, days };
  }
}
