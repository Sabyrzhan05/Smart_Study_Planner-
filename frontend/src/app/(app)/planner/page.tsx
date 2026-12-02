'use client';

import { addDays, addWeeks, format, isSameDay, startOfWeek } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, Pin, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import BlockModal from '@/components/BlockModal';
import { api, errorMessage } from '@/lib/api';
import { time } from '@/lib/format';
import type { AvailabilitySlot, StudyBlock, WeekData } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

const HOUR_PX = 52;

const toHour = (d: Date) => d.getHours() + d.getMinutes() / 60;
const parseTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h + m / 60;
};

export default function PlannerPage() {
  const { version, refreshProposal, setReviewing } = usePlanner();
  const toast = useToast((s) => s.push);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [week, setWeek] = useState<WeekData | null>(null);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<StudyBlock | null>(null);
  const [creating, setCreating] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [w, a] = await Promise.all([
        api.get<WeekData>('/dashboard/week', { params: { start: weekStart.toISOString() } }),
        api.get<{ slots: AvailabilitySlot[] }>('/availability'),
      ]);
      setWeek(w.data);
      setAvailability(a.data.slots);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [weekStart]);

  useEffect(() => {
    load();
  }, [load, version]);

  const [minHour, maxHour] = useMemo(() => {
    let min = 8;
    let max = 22;
    for (const s of availability) {
      min = Math.min(min, Math.floor(parseTime(s.startTime)));
      max = Math.max(max, Math.ceil(parseTime(s.endTime)));
    }
    for (const d of week?.days ?? []) {
      for (const b of d.blocks) {
        min = Math.min(min, Math.floor(toHour(new Date(b.start))));
        const end = new Date(b.end);
        max = Math.max(max, isSameDay(end, new Date(b.start)) ? Math.ceil(toHour(end)) : 24);
      }
    }
    return [Math.max(0, min), Math.min(24, max)];
  }, [availability, week]);

  const hoursList = Array.from({ length: maxHour - minHour }, (_, i) => minHour + i);
  const today = new Date();

  async function recalculate() {
    setBusy(true);
    try {
      const { data: proposal } = await api.post('/reschedule/check');
      await refreshProposal();
      if (proposal) setReviewing(true);
      else toast('Your plan is already up to date', 'info');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  function clickColumn(day: Date, e: React.MouseEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const hour = minHour + (e.clientY - rect.top) / HOUR_PX;
    const rounded = Math.floor(hour * 2) / 2;
    const start = new Date(day);
    start.setHours(Math.floor(rounded), (rounded % 1) * 60, 0, 0);
    setCreating(start);
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Weekly planner</h1>
          <p className="mt-1 text-lg text-ink-soft">
            {format(weekStart, 'MMMM d')} to {format(addDays(weekStart, 6), 'MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex">
            <button className="btn-ghost rounded-r-none" onClick={() => setWeekStart(addWeeks(weekStart, -1))} aria-label="Previous week">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button className="btn-ghost rounded-none border-x-0" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
              This week
            </button>
            <button className="btn-ghost rounded-l-none" onClick={() => setWeekStart(addWeeks(weekStart, 1))} aria-label="Next week">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button className="btn-ghost" onClick={recalculate} disabled={busy}>
            <RefreshCw className="h-4 w-4" /> Recalculate
          </button>
          <button className="btn-primary" onClick={() => setCreating(new Date(Math.ceil(Date.now() / 1800000) * 1800000))}>
            <Plus className="h-4 w-4" /> Add block
          </button>
        </div>
      </header>

      <p className="mt-4 text-sm text-ink-soft">
        White areas are your study hours. Click an empty spot to add a block, or click a block to edit it, mark it done, or say you missed it.
      </p>

      {error && <p className="mt-4 rounded-md bg-alert-soft px-4 py-3 text-alert">{error}</p>}

      <div className="panel mt-4 overflow-x-auto">
        <div className="min-w-[860px]">
          <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-line">
            <div />
            {week?.days.map((d) => {
              const date = new Date(d.date);
              const isToday = isSameDay(date, today);
              return (
                <div key={d.date} className="border-l border-line px-2 py-2">
                  <p className="text-sm text-ink-soft">{format(date, 'EEE')}</p>
                  <p className="font-display text-xl font-bold">
                    <span className={isToday ? 'marker' : ''}>{format(date, 'd')}</span>
                  </p>
                  <div className="mt-1 space-y-1">
                    {d.deadlines.map((t) => (
                      <p
                        key={t.id}
                        className={`truncate rounded px-1.5 py-0.5 text-xs font-semibold ${t.status === 'COMPLETED' ? 'bg-done-soft text-done line-through' : 'bg-alert-soft text-alert'}`}
                        title={`${t.title} due ${time(t.dueDate)}`}
                      >
                        Due {time(t.dueDate)}: {t.title}
                      </p>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-[56px_repeat(7,1fr)]">
            <div className="relative" style={{ height: hoursList.length * HOUR_PX }}>
              {hoursList.map((h, i) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-xs text-ink-faint" style={{ top: i * HOUR_PX }}>
                  {i === 0 ? '' : `${String(h).padStart(2, '0')}:00`}
                </span>
              ))}
            </div>
            {week?.days.map((d) => {
              const date = new Date(d.date);
              const windows = availability.filter((a) => a.dayOfWeek === date.getDay());
              return (
                <div
                  key={d.date}
                  className="relative cursor-copy border-l border-line bg-paper/70"
                  style={{ height: hoursList.length * HOUR_PX }}
                  onClick={(e) => clickColumn(date, e)}
                >
                  {windows.map((w, i) => (
                    <div
                      key={i}
                      className="pointer-events-none absolute inset-x-0 bg-card"
                      style={{ top: (parseTime(w.startTime) - minHour) * HOUR_PX, height: (parseTime(w.endTime) - parseTime(w.startTime)) * HOUR_PX }}
                    />
                  ))}
                  {hoursList.map((h, i) => (
                    <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-line/60" style={{ top: i * HOUR_PX }} />
                  ))}
                  {d.blocks.map((b) => {
                    const start = new Date(b.start);
                    const end = new Date(b.end);
                    const endHour = isSameDay(start, end) ? toHour(end) : 24;
                    const top = (toHour(start) - minHour) * HOUR_PX;
                    const height = Math.max(22, (endHour - toHour(start)) * HOUR_PX - 2);
                    const color = b.task.course.color;
                    const missed = b.status === 'MISSED';
                    const done = b.status === 'COMPLETED';
                    return (
                      <button
                        key={b.id}
                        onClick={() => setSelected(b)}
                        className={`absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-2 py-1 text-left text-xs shadow-sm hover:z-10 hover:shadow-md ${missed ? 'border-dashed opacity-55' : ''}`}
                        style={{ top, height, borderColor: color, background: missed ? 'var(--color-paper)' : `${color}1f` }}
                        title={`${b.task.title}, ${time(b.start)}–${time(b.end)}`}
                      >
                        <span className="flex items-center gap-1 font-semibold text-ink-soft">
                          {time(b.start)}
                          {done && <Check className="h-3.5 w-3.5 text-done" />}
                          {b.isManual && <Pin className="h-3 w-3" />}
                          {missed && <span className="text-alert">missed</span>}
                        </span>
                        <span className={`block truncate font-semibold text-ink ${done || missed ? 'line-through' : ''}`}>{b.task.title}</span>
                        {height > 50 && <span className="block truncate text-ink-soft">{b.task.course.name}</span>}
                      </button>
                    );
                  })}
                  {isSameDay(date, today) && toHour(today) >= minHour && toHour(today) <= maxHour && (
                    <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-alert" style={{ top: (toHour(today) - minHour) * HOUR_PX }}>
                      <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-alert" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selected && <BlockModal block={selected} onClose={() => setSelected(null)} />}
      {creating && <BlockModal defaultStart={creating} onClose={() => setCreating(null)} />}
    </div>
  );
}
