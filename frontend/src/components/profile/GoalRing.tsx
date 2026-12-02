import { hours } from '@/lib/format';

export default function GoalRing({ done, goal }: { done: number; goal: number }) {
  const ratio = goal > 0 ? Math.min(1, done / goal) : 0;
  const r = 52;
  const c = 2 * Math.PI * r;
  const reached = done >= goal;
  return (
    <div className="flex items-center gap-5">
      <svg width="132" height="132" viewBox="0 0 132 132" className="shrink-0" role="img" aria-label={`${hours(done)} of ${hours(goal)} this week`}>
        <circle cx="66" cy="66" r={r} fill="none" stroke="var(--color-paper)" strokeWidth="12" />
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke={reached ? 'var(--color-done)' : 'var(--color-marker)'}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`}
          transform="rotate(-90 66 66)"
          style={{ transition: 'stroke-dasharray 600ms ease' }}
        />
        <text x="66" y="62" textAnchor="middle" className="fill-ink font-display text-[26px] font-bold">
          {Math.round(ratio * 100)}%
        </text>
        <text x="66" y="84" textAnchor="middle" className="fill-ink-faint text-[12px]">
          of weekly goal
        </text>
      </svg>
      <div>
        <p className="font-display text-2xl font-bold">
          {hours(done)} <span className="text-base font-normal text-ink-soft">of {hours(goal)}</span>
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          {reached ? 'Goal reached this week. Anything more is a bonus.' : `${hours(goal - done)} to go this week.`}
        </p>
      </div>
    </div>
  );
}
