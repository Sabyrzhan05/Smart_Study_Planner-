export default function ProgressBar({ value, color, tone }: { value: number; color?: string; tone?: 'risk' | 'done' }) {
  const fill = tone === 'risk' ? 'var(--color-alert)' : tone === 'done' ? 'var(--color-done)' : color ?? 'var(--color-ink)';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/70" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: fill }} />
    </div>
  );
}
