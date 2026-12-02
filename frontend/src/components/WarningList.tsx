import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import type { PlanWarning } from '@/lib/types';

export default function WarningList({ warnings, compact }: { warnings: PlanWarning[]; compact?: boolean }) {
  if (warnings.length === 0) return null;
  const overloaded = warnings.filter((w) => w.type === 'INSUFFICIENT_TIME').reduce((s, w) => s + (w.hours ?? 0), 0);
  return (
    <div className="rounded-lg border border-alert/25 bg-alert-soft p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-alert" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-alert">
            {overloaded > 0
              ? `Your workload is about ${Math.ceil(overloaded)}h more than your available study time`
              : 'Some work needs your attention'}
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            {warnings.map((w, i) => (
              <li key={i}>{w.message}</li>
            ))}
          </ul>
          {!compact && (
            <p className="mt-3 text-sm text-ink-soft">
              To fix it, <Link href="/availability" className="font-semibold text-ink underline underline-offset-2">add study hours</Link>, move a deadline, or lower an effort estimate.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
