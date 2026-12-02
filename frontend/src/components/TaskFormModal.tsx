'use client';

import { addDays, format } from 'date-fns';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { fromLocalInput, TASK_TYPES, toLocalInput } from '@/lib/format';
import type { Course, Task, TaskType } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';
import Modal from './Modal';

interface Props {
  courses: Course[];
  task?: Task;
  onClose: () => void;
}

export default function TaskFormModal({ courses, task, onClose }: Props) {
  const bump = usePlanner((s) => s.bump);
  const toast = useToast((s) => s.push);
  const [courseId, setCourseId] = useState<number>(task?.courseId ?? courses[0]?.id ?? 0);
  const [title, setTitle] = useState(task?.title ?? '');
  const [type, setType] = useState<TaskType>(task?.type ?? 'ASSIGNMENT');
  const [dueDate, setDueDate] = useState(
    task ? toLocalInput(task.dueDate) : format(addDays(new Date(), 7), "yyyy-MM-dd'T'23:59"),
  );
  const [estimatedHours, setEstimatedHours] = useState(String(task?.estimatedHours ?? 4));
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = {
      courseId: Number(courseId),
      title,
      type,
      dueDate: fromLocalInput(dueDate),
      estimatedHours: Number(estimatedHours),
      notes: notes || undefined,
    };
    try {
      if (task) {
        await api.patch(`/tasks/${task.id}`, body);
        toast('Task saved');
      } else {
        await api.post('/tasks', body);
        toast('Task added');
      }
      onClose();
      bump();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (courses.length === 0) {
    return (
      <Modal title="Add a course first" onClose={onClose}>
        <p className="text-ink-soft">Every task belongs to a course. Create one course, then come back to add tasks.</p>
        <Link href="/courses" className="btn-primary mt-4">Go to courses</Link>
      </Modal>
    );
  }

  return (
    <Modal
      title={task ? 'Edit task' : 'New task'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="task-form" className="btn-primary" disabled={busy}>
            {task ? 'Save task' : 'Add task'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="title">Title</label>
          <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Lab report 3" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="course">Course</label>
            <select id="course" className="input" value={courseId} onChange={(e) => setCourseId(Number(e.target.value))}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="type">Type</label>
            <select id="type" className="input" value={type} onChange={(e) => setType(e.target.value as TaskType)}>
              {TASK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="due">Due date and time</label>
            <input id="due" type="datetime-local" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="hours">Estimated effort (hours)</label>
            <input
              id="hours"
              type="number"
              min={0.25}
              max={500}
              step={0.25}
              className="input"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              required
            />
          </div>
        </div>
        <p className="text-sm text-ink-faint">Not sure about the effort? Make your best guess. You can change it any time and the plan will adjust.</p>
        <div>
          <label className="field-label" htmlFor="notes">Notes (optional)</label>
          <textarea id="notes" className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {error && <p className="rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
      </form>
    </Modal>
  );
}
