'use client';

import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import BlockModal from '@/components/BlockModal';
import ProgressBar from '@/components/ProgressBar';
import WarningList from '@/components/WarningList';
import { api, errorMessage } from '@/lib/api';
import { dueLabel, fullDate, hours, timeRange, typeLabel } from '@/lib/format';
import type { Overview, PlanResult, StudyBlock } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const user = useAuth((s) => s.user);
  const { version, bump, refreshProposal, setReviewing } = usePlanner();
  const toast = useToast((s) => s.push);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [openBlock, setOpenBlock] = useState<StudyBlock | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Overview>('/dashboard/overview');
      setData(data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  async function generate() {
    setBusy(true);
    try {
      const { data: plan } = await api.post<PlanResult>('/schedule/generate');
      toast(plan.blocks.length ? `Study plan created with ${plan.blocks.length} blocks` : 'Nothing to plan yet. Add tasks with deadlines first.', plan.blocks.length ? 'success' : 'info');
      bump();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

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

  async function quickStatus(block: StudyBlock, status: 'COMPLETED' | 'MISSED') {
    try {
      await api.patch(`/blocks/${block.id}/status`, { status });
      toast(status === 'COMPLETED' ? 'Nice work. Block marked as done' : 'Block marked as missed. Check the suggested new plan.', status === 'COMPLETED' ? 'success' : 'info');
      bump();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  if (error) return <p className="rounded-md bg-alert-soft px-4 py-3 text-alert">{error}</p>;
  if (!data) {
    return (
      <div className="mx-auto max-w-6xl animate-pulse" aria-label="Loading">
        <div className="h-10 w-72 rounded-lg bg-line/70" />
        <div className="mt-3 h-5 w-48 rounded bg-line/50" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
          <div className="h-72 rounded-xl bg-line/40" />
          <div className="h-72 rounded-xl bg-line/40" />
        </div>
      </div>
    );
  }

  const { week, stats } = data;
  const capacity = Math.max(week.availableHours, week.requiredHours, week.plannedHours, 1);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {greeting()}, {user?.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-lg text-ink-soft">
            <span className="marker text-ink">{fullDate(new Date())}</span>
          </p>
        </div>
        <div className="flex gap-2">
          {data.hasSchedule ? (
            <button className="btn-ghost" onClick={recalculate} disabled={busy}>
              <RefreshCw className="h-4 w-4" /> Recalculate plan
            </button>
          ) : null}
          <button className={data.hasSchedule ? 'btn-ghost' : 'btn-marker'} onClick={generate} disabled={busy}>
            <Sparkles className="h-4 w-4" /> {data.hasSchedule ? 'Rebuild from scratch' : 'Generate study plan'}
          </button>
        </div>
      </header>

      {data.warnings.length > 0 && (
        <div className="mt-6">
          <WarningList warnings={data.warnings} />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <section className="panel p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-bold">Today</h2>
            <Link href="/planner" className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">Open weekly planner</Link>
          </div>

          {data.today.length === 0 && (
            <div className="mt-6 rounded-md border border-dashed border-line px-4 py-8 text-center">
              {data.hasSchedule ? (
                <p className="text-ink-soft">No study blocks today. Use the free time to rest, or add a block in the planner to get ahead.</p>
              ) : stats.total === 0 ? (
                <>
                  <p className="font-semibold">Start by adding your courses and tasks</p>
                  <p className="mt-1 text-ink-soft">The planner needs deadlines and effort estimates to build your week.</p>
                  <Link href="/courses" className="btn-primary mt-4">Add a course</Link>
                </>
              ) : (
                <>
                  <p className="font-semibold">You have {stats.total} tasks and no plan yet</p>
                  <button onClick={generate} className="btn-marker mt-4" disabled={busy}>
                    <Sparkles className="h-4 w-4" /> Generate study plan
                  </button>
                </>
              )}
            </div>
          )}

          <ol className="mt-4 space-y-2">
            {data.today.map((b) => {
              const done = b.status === 'COMPLETED';
              const missed = b.status === 'MISSED';
              return (
                <li key={b.id} className={`flex items-stretch gap-3 rounded-md border border-line ${missed ? 'opacity-60' : ''}`}>
                  <div className="w-1.5 shrink-0 rounded-l-md" style={{ background: b.task.course.color }} />
                  <button className="min-w-0 flex-1 py-3 text-left" onClick={() => setOpenBlock(b)}>
                    <p className="text-sm font-semibold text-ink-soft">{timeRange(b.start, b.end)}</p>
                    <p className={`truncate font-semibold ${done ? 'line-through decoration-2' : ''}`}>{b.task.title}</p>
                    <p className="truncate text-sm text-ink-soft">
                      {b.task.course.name}{b.reason ? `. ${b.reason}` : ''}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 pr-3">
                    {b.status === 'PLANNED' ? (
                      <>
                        <button onClick={() => quickStatus(b, 'COMPLETED')} className="rounded-md p-2 text-done hover:bg-done-soft" aria-label="Mark as done" title="Mark as done">
                          <Check className="h-5 w-5" />
                        </button>
                        <button onClick={() => quickStatus(b, 'MISSED')} className="rounded-md p-2 text-alert hover:bg-alert-soft" aria-label="Mark as missed" title="I missed it">
                          <X className="h-5 w-5" />
                        </button>
                      </>
                    ) : (
                      <span className={`text-sm font-semibold ${done ? 'text-done' : 'text-alert'}`}>{done ? 'Done' : 'Missed'}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="panel p-5">
          <h2 className="text-xl font-bold">This week</h2>
          <p className="mt-1 text-sm text-ink-soft">Work due this week compared with the hours you set aside for study.</p>

          <dl className="mt-5 space-y-4">
            {[
              { label: 'Available study time', value: week.availableHours, color: 'var(--color-line)' },
              { label: 'Planned study blocks', value: week.plannedHours, color: 'var(--color-ink)' },
              { label: 'Completed', value: week.completedHours, color: 'var(--color-done)' },
              { label: 'Work due this week', value: week.requiredHours, color: week.overloaded ? 'var(--color-alert)' : 'var(--color-marker)' },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between text-sm">
                  <dt className="text-ink-soft">{row.label}</dt>
                  <dd className="font-semibold">{hours(row.value)}</dd>
                </div>
                <div className="mt-1 h-2.5 w-full rounded-full bg-paper">
                  <div className="h-full rounded-full" style={{ width: `${(row.value / capacity) * 100}%`, background: row.color }} />
                </div>
              </div>
            ))}
          </dl>

          {week.overloaded ? (
            <p className="mt-5 rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">
              This week needs {hours(week.requiredHours - week.availableHours)} more than your available time.
            </p>
          ) : (
            <p className="mt-5 text-sm text-ink-soft">
              {data.completionRate === null
                ? 'Complete or skip a few blocks and your follow-through rate will show here.'
                : `You completed ${data.completionRate}% of your study blocks in the last two weeks.`}
            </p>
          )}

          <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
            {[
              { label: 'Upcoming', value: stats.upcoming },
              { label: 'In progress', value: stats.inProgress },
              { label: 'Completed', value: stats.completed },
              { label: 'At risk', value: stats.atRisk, alert: stats.atRisk > 0 },
            ].map((s) => (
              <Link href="/tasks" key={s.label} className="bg-card px-3 py-3 hover:bg-paper">
                <p className={`font-display text-2xl font-bold ${s.alert ? 'text-alert' : ''}`}>{s.value}</p>
                <p className="text-sm text-ink-soft">{s.label}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="panel mt-6 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">Next deadlines</h2>
          <Link href="/tasks" className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">All tasks</Link>
        </div>
        {data.upcomingDeadlines.length === 0 ? (
          <p className="mt-4 text-ink-soft">No upcoming deadlines. Add tasks to see them here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {data.upcomingDeadlines.map((t) => (
              <li key={t.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_180px_120px] sm:items-center sm:gap-6">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: t.course.color }} />
                    {t.title}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {t.course.name}, {typeLabel(t.type).toLowerCase()}. {hours(t.remainingHours)} left.
                  </p>
                </div>
                <div>
                  <ProgressBar value={t.progress} color={t.course.color} tone={t.atRisk ? 'risk' : undefined} />
                  <p className="mt-1 text-xs text-ink-faint">{t.progress}% done</p>
                </div>
                <p className={`text-sm font-semibold sm:text-right ${t.atRisk ? 'text-alert' : 'text-ink-soft'}`}>
                  {dueLabel(t.dueDate)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openBlock && <BlockModal block={openBlock} onClose={() => setOpenBlock(null)} />}
    </div>
  );
}
