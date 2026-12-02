import { addDays, atTime, DAY, hoursBetween, round2, roundUpToQuarter, startOfDay } from '../common/date.utils';

const MINUTE = 60 * 1000;

export interface EngineTask {
  id: number;
  title: string;
  type: string;
  dueDate: Date;
  remainingHours: number;
}

export interface AvailabilityRule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface Interval {
  start: Date;
  end: Date;
}

export interface PlannedBlock {
  taskId: number;
  start: Date;
  end: Date;
  reason: string;
}

export type WarningType = 'INSUFFICIENT_TIME' | 'OVERDUE' | 'NO_AVAILABILITY';

export interface PlanWarning {
  type: WarningType;
  taskId?: number;
  taskTitle?: string;
  dueDate?: Date;
  hours?: number;
  message: string;
}

export interface EngineOptions {
  maxBlockMinutes: number;
  minBlockMinutes: number;
  breakMinutes: number;
  horizonDays: number;
}

export interface EngineInput {
  now: Date;
  tasks: EngineTask[];
  availability: AvailabilityRule[];
  fixed: Interval[];
  options?: Partial<EngineOptions>;
}

export interface EngineResult {
  blocks: PlannedBlock[];
  warnings: PlanWarning[];
  unscheduledHours: Record<number, number>;
  availableHours: number;
}

const DEFAULT_OPTIONS: EngineOptions = {
  maxBlockMinutes: 120,
  minBlockMinutes: 30,
  breakMinutes: 15,
  horizonDays: 60,
};

export function buildFreeSlots(from: Date, to: Date, availability: AvailabilityRule[], fixed: Interval[]): Interval[] {
  const raw: Interval[] = [];
  for (let day = startOfDay(from); day < to; day = addDays(day, 1)) {
    for (const rule of availability) {
      if (rule.dayOfWeek !== day.getDay()) continue;
      const start = new Date(Math.max(atTime(day, rule.startTime).getTime(), from.getTime()));
      const end = new Date(Math.min(atTime(day, rule.endTime).getTime(), to.getTime()));
      if (end.getTime() - start.getTime() >= 15 * MINUTE) {
        raw.push({ start, end });
      }
    }
  }
  raw.sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: Interval[] = [];
  for (const slot of raw) {
    const last = merged[merged.length - 1];
    if (last && slot.start <= last.end) {
      if (slot.end > last.end) last.end = slot.end;
    } else {
      merged.push({ start: new Date(slot.start), end: new Date(slot.end) });
    }
  }
  return subtractIntervals(merged, fixed).filter((s) => s.end.getTime() - s.start.getTime() >= 15 * MINUTE);
}

export function subtractIntervals(slots: Interval[], busy: Interval[]): Interval[] {
  const sortedBusy = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime());
  const result: Interval[] = [];
  for (const slot of slots) {
    let pieces: Interval[] = [{ start: slot.start, end: slot.end }];
    for (const b of sortedBusy) {
      const next: Interval[] = [];
      for (const p of pieces) {
        if (b.end <= p.start || b.start >= p.end) {
          next.push(p);
          continue;
        }
        if (b.start > p.start) next.push({ start: p.start, end: b.start });
        if (b.end < p.end) next.push({ start: b.end, end: p.end });
      }
      pieces = next;
    }
    result.push(...pieces);
  }
  return result;
}

export function capacityBetween(slots: Interval[], from: Date, to: Date): number {
  let total = 0;
  for (const s of slots) {
    const start = Math.max(s.start.getTime(), from.getTime());
    const end = Math.min(s.end.getTime(), to.getTime());
    if (end > start) total += end - start;
  }
  return total / (60 * MINUTE);
}

function priorityScore(task: EngineTask, remaining: number, capacity: number, cursor: Date) {
  const pressure = remaining / Math.max(capacity, 0.25);
  const daysLeft = Math.max(0, (task.dueDate.getTime() - cursor.getTime()) / DAY);
  const urgency = 20 / (daysLeft + 1);
  const typeBonus = task.type === 'EXAM' ? 5 : task.type === 'PROJECT' ? 2 : 0;
  return { score: Math.min(pressure, 1) * 100 + urgency + typeBonus, pressure, daysLeft };
}

function explain(task: EngineTask, remaining: number, capacity: number, pressure: number, daysLeft: number): string {
  if (daysLeft < 1) return 'Due within 24 hours';
  if (daysLeft < 3) return `Due in ${Math.ceil(daysLeft)} days`;
  if (pressure >= 0.6) return `Tight schedule: ${round2(remaining)}h left, ${round2(capacity)}h free before deadline`;
  if (remaining >= 6) return `Large task: ${round2(remaining)}h of work remaining`;
  if (task.type === 'EXAM') return 'Exam preparation';
  return 'Balanced by deadline and remaining effort';
}

export function generatePlan(input: EngineInput): EngineResult {
  const options = { ...DEFAULT_OPTIONS, ...(input.options ?? {}) };
  const start = roundUpToQuarter(input.now);
  const warnings: PlanWarning[] = [];
  const remaining = new Map<number, number>();
  const active: EngineTask[] = [];

  for (const task of input.tasks) {
    if (task.remainingHours <= 0.01) continue;
    if (task.dueDate <= start) {
      warnings.push({
        type: 'OVERDUE',
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.dueDate,
        hours: round2(task.remainingHours),
        message: `"${task.title}" is overdue with ${round2(task.remainingHours)}h of work left. Update its due date or mark it complete.`,
      });
      continue;
    }
    active.push(task);
    remaining.set(task.id, task.remainingHours);
  }

  if (input.availability.length === 0) {
    warnings.push({
      type: 'NO_AVAILABILITY',
      message: 'You have not set any available study time. Add availability so the planner can schedule study blocks.',
    });
  }

  if (active.length === 0) {
    return { blocks: [], warnings, unscheduledHours: {}, availableHours: 0 };
  }

  const latestDue = new Date(Math.max(...active.map((t) => t.dueDate.getTime())));
  const horizonEnd = new Date(Math.min(latestDue.getTime(), addDays(start, options.horizonDays).getTime()));
  const slots = buildFreeSlots(start, horizonEnd, input.availability, input.fixed);
  const blocks: PlannedBlock[] = [];

  for (const slot of slots) {
    let cursor = new Date(slot.start);
    while (slot.end.getTime() - cursor.getTime() >= 15 * MINUTE) {
      const open = active
        .filter((t) => (remaining.get(t.id) ?? 0) > 0.01 && t.dueDate.getTime() - cursor.getTime() >= 15 * MINUTE)
        .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
      if (open.length === 0) break;

      const efficiency = options.maxBlockMinutes / (options.maxBlockMinutes + options.breakMinutes);
      const slack = new Map<number, number>();
      let demand = 0;
      for (const t of open) {
        demand += remaining.get(t.id) ?? 0;
        slack.set(t.id, capacityBetween(slots, cursor, t.dueDate) * efficiency - demand);
      }

      const scored = open
        .map((t) => {
          const rem = remaining.get(t.id) ?? 0;
          const capacity = capacityBetween(slots, cursor, t.dueDate);
          return { task: t, rem, capacity, ...priorityScore(t, rem, capacity, cursor) };
        })
        .sort((a, b) => b.score - a.score || a.task.dueDate.getTime() - b.task.dueDate.getTime());

      const lengthFor = (c: (typeof scored)[number]) => {
        const limit = Math.min(slot.end.getTime(), c.task.dueDate.getTime());
        const availableMinutes = Math.floor((limit - cursor.getTime()) / MINUTE / 15) * 15;
        const neededMinutes = Math.ceil((c.rem * 60) / 15) * 15;
        const length = Math.min(options.maxBlockMinutes, neededMinutes, availableMinutes);
        if (length < 15 || length < Math.min(options.minBlockMinutes, neededMinutes)) return 0;
        return length;
      };

      const isSafe = (c: (typeof scored)[number], length: number) =>
        open
          .filter((t) => t.dueDate < c.task.dueDate)
          .every((t) => (slack.get(t.id) ?? 0) - length / 60 >= 0);

      let chosen: { c: (typeof scored)[number]; length: number; protectedDeadline: boolean } | null = null;
      for (const c of scored) {
        const length = lengthFor(c);
        if (length > 0 && isSafe(c, length)) {
          chosen = { c, length, protectedDeadline: false };
          break;
        }
      }
      if (!chosen) {
        const byDue = [...scored].sort((a, b) => a.task.dueDate.getTime() - b.task.dueDate.getTime());
        for (const c of byDue) {
          const length = lengthFor(c);
          if (length > 0) {
            chosen = { c, length, protectedDeadline: true };
            break;
          }
        }
      }
      if (!chosen) break;

      const { c, length } = chosen;
      const protectedDeadline = chosen.protectedDeadline || c !== scored[0];
      const end = new Date(cursor.getTime() + length * MINUTE);
      blocks.push({
        taskId: c.task.id,
        start: new Date(cursor),
        end,
        reason: protectedDeadline && c.daysLeft >= 1
          ? `Needs time now to meet its deadline (${round2(c.rem)}h left)`
          : explain(c.task, c.rem, c.capacity, c.pressure, c.daysLeft),
      });
      remaining.set(c.task.id, Math.max(0, c.rem - length / 60));
      cursor = new Date(end.getTime() + options.breakMinutes * MINUTE);
    }
  }

  const unscheduledHours: Record<number, number> = {};
  for (const task of active) {
    const rem = remaining.get(task.id) ?? 0;
    if (rem > 0.01) {
      unscheduledHours[task.id] = round2(rem);
      warnings.push({
        type: 'INSUFFICIENT_TIME',
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.dueDate,
        hours: round2(rem),
        message: `Not enough available time for "${task.title}": ${round2(rem)}h could not be scheduled before the deadline.`,
      });
    }
  }

  const availableHours = round2(slots.reduce((sum, s) => sum + hoursBetween(s.start, s.end), 0));
  return { blocks, warnings, unscheduledHours, availableHours };
}
