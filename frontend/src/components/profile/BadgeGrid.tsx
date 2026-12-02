import { Award, CalendarCheck, Clock, Flame, Lock, Route, Sparkles, Target } from 'lucide-react';
import type { Badge } from '@/lib/types';

const ICONS: Record<string, typeof Award> = {
  'first-session': Sparkles,
  'ten-hours': Clock,
  'on-a-roll': Flame,
  'full-week': CalendarCheck,
  'early-finisher': Award,
  'back-on-track': Route,
  'goal-reached': Target,
};

export default function BadgeGrid({ badges }: { badges: Badge[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {badges.map((b) => {
        const Icon = ICONS[b.id] ?? Award;
        return (
          <li key={b.id} className={`rounded-lg border p-3 ${b.earned ? 'border-marker bg-marker-soft/60' : 'border-line bg-card'}`}>
            <div className="flex items-start gap-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${b.earned ? 'bg-ink text-marker' : 'bg-paper text-ink-faint'}`}>
                {b.earned ? <Icon className="h-[18px] w-[18px]" /> : <Lock className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <p className={`font-semibold ${b.earned ? '' : 'text-ink-soft'}`}>{b.title}</p>
                <p className="text-sm text-ink-faint">{b.description}</p>
              </div>
            </div>
            {!b.earned && b.progress !== undefined && b.progress > 0 && (
              <div className="mt-3 h-1 rounded-full bg-paper">
                <div className="h-full rounded-full bg-ink-faint" style={{ width: `${b.progress * 100}%` }} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
