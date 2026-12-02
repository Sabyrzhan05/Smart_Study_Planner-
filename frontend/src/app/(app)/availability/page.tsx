'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { DAY_NAMES, hours, WEEK_ORDER } from '@/lib/format';
import type { AvailabilitySlot } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export default function AvailabilityPage() {
  const { version, bump } = usePlanner();
  const toast = useToast((s) => s.push);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ slots: AvailabilitySlot[] }>('/availability');
      setSlots(data.slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })));
      setDirty(false);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const weekly = slots.reduce((s, x) => s + Math.max(0, toMinutes(x.endTime) - toMinutes(x.startTime)) / 60, 0);

  function update(index: number, patch: Partial<AvailabilitySlot>) {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
    setDirty(true);
  }

  function add(day: number) {
    const sameDay = slots.filter((s) => s.dayOfWeek === day);
    const last = sameDay[sameDay.length - 1];
    const startTime = last ? last.endTime : '18:00';
    const startMin = toMinutes(startTime);
    const endMin = Math.min(startMin + 120, 23 * 60 + 59);
    const endTime = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
    setSlots((prev) => [...prev, { dayOfWeek: day, startTime, endTime }]);
    setDirty(true);
  }

  function remove(index: number) {
    setSlots((prev) => prev.filter((_, i) => i !== index));
    setDirty(true);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api.put('/availability', { slots });
      toast('Study hours saved');
      bump();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Study hours</h1>
          <p className="mt-1 max-w-xl text-lg text-ink-soft">
            When can you study each week? The planner only places study blocks inside these hours.
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="font-display text-3xl font-bold">{hours(weekly)}</p>
          <p className="text-sm text-ink-soft">per week</p>
        </div>
      </header>

      {error && <p className="mt-4 rounded-md bg-alert-soft px-4 py-3 text-sm text-alert">{error}</p>}

      <div className="panel mt-6 divide-y divide-line">
        {WEEK_ORDER.map((day) => {
          const items = slots.map((s, i) => ({ s, i })).filter(({ s }) => s.dayOfWeek === day);
          return (
            <div key={day} className="grid gap-3 p-4 sm:grid-cols-[140px_1fr_auto] sm:items-start">
              <p className="pt-2 font-semibold">{DAY_NAMES[day]}</p>
              <div className="space-y-2">
                {items.length === 0 && <p className="pt-2 text-ink-faint">No study time</p>}
                {items.map(({ s, i }) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" className="input w-32" value={s.startTime} onChange={(e) => update(i, { startTime: e.target.value })} aria-label={`${DAY_NAMES[day]} start`} />
                    <span className="text-ink-faint">to</span>
                    <input type="time" className="input w-32" value={s.endTime} onChange={(e) => update(i, { endTime: e.target.value })} aria-label={`${DAY_NAMES[day]} end`} />
                    <button className="rounded-md p-2 text-ink-faint hover:bg-alert-soft hover:text-alert" onClick={() => remove(i)} aria-label="Remove time block">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn-ghost justify-self-start py-1.5" onClick={() => add(day)}>
                <Plus className="h-4 w-4" /> Add time
              </button>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-4 mt-6 flex items-center justify-end gap-3">
        {dirty && <p className="text-sm text-ink-soft">You have unsaved changes</p>}
        <button className="btn-ghost" onClick={load} disabled={!dirty || busy}>Discard</button>
        <button className="btn-primary" onClick={save} disabled={!dirty || busy}>Save study hours</button>
      </div>
    </div>
  );
}
