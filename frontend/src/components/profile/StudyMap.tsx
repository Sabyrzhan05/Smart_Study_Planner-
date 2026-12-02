import { format } from 'date-fns';

const LEVELS = ['var(--color-paper)', '#fcf1b8', '#f6d743', '#c9a227', '#1b2340'];

function level(minutes: number) {
  if (minutes <= 0) return 0;
  if (minutes <= 45) return 1;
  if (minutes <= 90) return 2;
  if (minutes <= 150) return 3;
  return 4;
}

function label(minutes: number) {
  if (minutes <= 0) return 'no study';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h}h` : '', m ? `${m}m` : ''].filter(Boolean).join(' ');
}

const parse = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
};

export default function StudyMap({ days }: { days: { date: string; minutes: number }[] }) {
  const weeks: { date: string; minutes: number }[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const activeDays = days.filter((d) => d.minutes > 0).length;

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[420px] gap-[4px]" style={{ gridTemplateColumns: `30px repeat(${weeks.length}, minmax(0, 1fr))` }}>
          <span />
          {weeks.map((w, i) => {
            const first = parse(w[0].date);
            const showMonth = i === 0 || first.getDate() <= 7;
            return (
              <span key={i} className="h-4 overflow-visible text-[11px] leading-4 whitespace-nowrap text-ink-faint">
                {showMonth ? format(first, 'MMM') : ''}
              </span>
            );
          })}
          {[0, 1, 2, 3, 4, 5, 6].map((row) => (
            <div key={row} className="contents">
              <span className="flex items-center text-[11px] text-ink-faint">{['Mon', '', 'Wed', '', 'Fri', '', 'Sun'][row]}</span>
              {weeks.map((w, i) => {
                const d = w[row];
                if (!d || d.minutes < 0) return <span key={i} className="aspect-square w-full" />;
                return (
                  <span
                    key={i}
                    title={`${format(parse(d.date), 'EEE, MMM d')}: ${label(d.minutes)}`}
                    className="aspect-square w-full rounded-[4px] ring-1 ring-inset ring-ink/5"
                    style={{ background: LEVELS[level(d.minutes)] }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-faint">
        <span>{activeDays} study days in the last {weeks.length} weeks</span>
        <span className="flex items-center gap-1">
          Less
          {LEVELS.map((c) => (
            <span key={c} className="h-[11px] w-[11px] rounded-[2px] ring-1 ring-inset ring-ink/5" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
