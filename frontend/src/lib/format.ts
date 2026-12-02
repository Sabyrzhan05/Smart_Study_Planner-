import { differenceInCalendarDays, format, isToday, isTomorrow } from 'date-fns';
import type { TaskStatus, TaskType } from './types';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'EXAM', label: 'Exam' },
  { value: 'READING', label: 'Reading' },
  { value: 'PROJECT', label: 'Project' },
  { value: 'OTHER', label: 'Other' },
];

export const typeLabel = (t: TaskType) => TASK_TYPES.find((x) => x.value === t)?.label ?? t;

export const statusLabel: Record<TaskStatus, string> = {
  NOT_STARTED: 'Upcoming',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
};

export const time = (d: string | Date) => format(new Date(d), 'HH:mm');

export const timeRange = (a: string | Date, b: string | Date) => `${time(a)}–${time(b)}`;

export const shortDate = (d: string | Date) => format(new Date(d), 'EEE, MMM d');

export const fullDate = (d: string | Date) => format(new Date(d), 'EEEE, MMMM d');

export const hours = (h: number) => {
  const rounded = Math.round(h * 4) / 4;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(2).replace(/0$/, '')}h`;
};

export const durationHours = (a: string | Date, b: string | Date) =>
  (new Date(b).getTime() - new Date(a).getTime()) / 3600000;

export function dueLabel(d: string | Date) {
  const date = new Date(d);
  const days = differenceInCalendarDays(date, new Date());
  if (date.getTime() < Date.now()) return `Overdue since ${format(date, 'MMM d')}`;
  if (isToday(date)) return `Due today at ${format(date, 'HH:mm')}`;
  if (isTomorrow(date)) return `Due tomorrow at ${format(date, 'HH:mm')}`;
  if (days < 7) return `Due ${format(date, 'EEEE')}`;
  return `Due ${format(date, 'MMM d')}`;
}

export const toLocalInput = (d: string | Date) => format(new Date(d), "yyyy-MM-dd'T'HH:mm");

export const fromLocalInput = (v: string) => new Date(v).toISOString();

export const COURSE_COLORS = ['#3b5bdb', '#0c8599', '#2f9e44', '#e67700', '#c2255c', '#7048e8', '#5c940d', '#d9480f'];
