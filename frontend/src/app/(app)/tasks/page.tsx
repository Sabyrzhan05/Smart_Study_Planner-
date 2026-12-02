'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ProgressBar from '@/components/ProgressBar';
import ProgressModal from '@/components/ProgressModal';
import StatusBadge from '@/components/StatusBadge';
import TaskFormModal from '@/components/TaskFormModal';
import { api, errorMessage } from '@/lib/api';
import { dueLabel, hours, typeLabel } from '@/lib/format';
import type { Course, Task } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

type Filter = 'open' | 'risk' | 'completed' | 'all';

export default function TasksPage() {
  const { version, bump } = usePlanner();
  const toast = useToast((s) => s.push);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>('open');
  const [courseFilter, setCourseFilter] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);
  const [progressTask, setProgressTask] = useState<Task | null>(null);

  const load = useCallback(async () => {
    try {
      const [t, c] = await Promise.all([api.get<Task[]>('/tasks'), api.get<Course[]>('/courses')]);
      setTasks(t.data);
      setCourses(c.data);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setLoaded(true);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, version]);

  const visible = useMemo(
    () =>
      tasks.filter((t) => {
        if (courseFilter !== 'all' && t.courseId !== courseFilter) return false;
        if (filter === 'open') return t.status !== 'COMPLETED';
        if (filter === 'risk') return t.atRisk;
        if (filter === 'completed') return t.status === 'COMPLETED';
        return true;
      }),
    [tasks, filter, courseFilter],
  );

  async function remove(task: Task) {
    if (!window.confirm(`Delete "${task.title}"? Its study blocks will be removed too.`)) return;
    try {
      await api.delete(`/tasks/${task.id}`);
      toast('Task deleted', 'info');
      bump();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: 'open', label: 'Open', count: tasks.filter((t) => t.status !== 'COMPLETED').length },
    { key: 'risk', label: 'At risk', count: tasks.filter((t) => t.atRisk).length },
    { key: 'completed', label: 'Completed', count: tasks.filter((t) => t.status === 'COMPLETED').length },
    { key: 'all', label: 'All', count: tasks.length },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Tasks</h1>
          <p className="mt-1 text-lg text-ink-soft">Assignments, exams, readings and projects with their deadlines and effort.</p>
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New task
        </button>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-card p-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={filter === t.key}
              onClick={() => setFilter(t.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold ${filter === t.key ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}
            >
              {t.label} <span className={filter === t.key ? 'text-white/70' : 'text-ink-faint'}>{t.count}</span>
            </button>
          ))}
        </div>
        <select
          className="input w-full sm:w-56"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          aria-label="Filter by course"
        >
          <option value="all">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="mt-4 space-y-3">
        {loaded && visible.length === 0 && (
          <div className="panel px-6 py-10 text-center">
            <p className="font-semibold">{tasks.length === 0 ? 'No tasks yet' : 'Nothing here'}</p>
            <p className="mt-1 text-ink-soft">
              {tasks.length === 0 ? 'Add your first assignment or exam so the planner can schedule it.' : 'Try another filter.'}
            </p>
            {tasks.length === 0 && (
              <button className="btn-primary mt-4" onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" /> New task
              </button>
            )}
          </div>
        )}

        {visible.map((t) => (
          <article key={t.id} className="panel grid gap-4 p-4 md:grid-cols-[1fr_220px_auto] md:items-center">
            <div className="min-w-0 border-l-4 pl-3" style={{ borderColor: t.course.color }}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`truncate text-lg font-bold ${t.status === 'COMPLETED' ? 'text-ink-soft line-through' : ''}`}>{t.title}</h2>
                <StatusBadge task={t} />
              </div>
              <p className="text-sm text-ink-soft">
                {t.course.name}, {typeLabel(t.type).toLowerCase()}. <span className={t.atRisk ? 'font-semibold text-alert' : ''}>{dueLabel(t.dueDate)}</span>
              </p>
              {t.notes && <p className="mt-1 line-clamp-2 text-sm text-ink-faint">{t.notes}</p>}
            </div>

            <button className="text-left" onClick={() => setProgressTask(t)} disabled={t.status === 'COMPLETED'} title="Update progress">
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-semibold">{t.progress}%</span>
                <span className="text-ink-soft">
                  {t.status === 'COMPLETED' ? `${hours(t.estimatedHours)} total` : `${hours(t.remainingHours)} left, ${hours(t.scheduledHours)} planned`}
                </span>
              </div>
              <ProgressBar value={t.progress} color={t.course.color} tone={t.status === 'COMPLETED' ? 'done' : t.atRisk ? 'risk' : undefined} />
            </button>

            <div className="flex gap-1 md:justify-end">
              {t.status !== 'COMPLETED' && (
                <button className="btn-ghost py-1.5" onClick={() => setProgressTask(t)}>Update progress</button>
              )}
              <button className="rounded-md p-2 text-ink-soft hover:bg-paper hover:text-ink" onClick={() => setEditing(t)} aria-label="Edit task">
                <Pencil className="h-4 w-4" />
              </button>
              <button className="rounded-md p-2 text-ink-soft hover:bg-alert-soft hover:text-alert" onClick={() => remove(t)} aria-label="Delete task">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {creating && <TaskFormModal courses={courses} onClose={() => setCreating(false)} />}
      {editing && <TaskFormModal courses={courses} task={editing} onClose={() => setEditing(null)} />}
      {progressTask && <ProgressModal task={progressTask} onClose={() => setProgressTask(null)} />}
    </div>
  );
}
