import type { Task } from '@/lib/types';

export default function StatusBadge({ task }: { task: Pick<Task, 'status' | 'atRisk' | 'overdue'> }) {
  let label = 'Upcoming';
  let cls = 'bg-paper text-ink-soft border-line';
  if (task.status === 'COMPLETED') {
    label = 'Completed';
    cls = 'bg-done-soft text-done border-done/20';
  } else if (task.overdue) {
    label = 'Overdue';
    cls = 'bg-alert-soft text-alert border-alert/25';
  } else if (task.atRisk) {
    label = 'At risk';
    cls = 'bg-alert-soft text-alert border-alert/25';
  } else if (task.status === 'IN_PROGRESS') {
    label = 'In progress';
    cls = 'bg-marker-soft text-ink border-marker';
  }
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}
