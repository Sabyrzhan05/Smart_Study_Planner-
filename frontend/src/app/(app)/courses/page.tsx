'use client';

import { Check, Pencil, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { COURSE_COLORS } from '@/lib/format';
import type { Course } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Course color">
      {COURSE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-7 w-7 rounded-full border-2 ${value === c ? 'border-ink' : 'border-transparent'}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

export default function CoursesPage() {
  const { version, bump } = usePlanner();
  const toast = useToast((s) => s.push);
  const [courses, setCourses] = useState<Course[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState(COURSE_COLORS[0]);
  const [editId, setEditId] = useState<number | null>(null);
  const [edit, setEdit] = useState({ name: '', code: '', color: COURSE_COLORS[0] });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await api.get<Course[]>('/courses');
    setCourses(data);
    setColor(COURSE_COLORS[data.length % COURSE_COLORS.length]);
  }, []);

  useEffect(() => {
    load().catch((err) => setError(errorMessage(err)));
  }, [load, version]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/courses', { name, code: code || undefined, color });
      setName('');
      setCode('');
      toast('Course added');
      bump();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function save(id: number) {
    try {
      await api.patch(`/courses/${id}`, { name: edit.name, code: edit.code, color: edit.color });
      setEditId(null);
      toast('Course saved');
      bump();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function remove(c: Course) {
    const msg = c.taskCount ? `Delete "${c.name}" and its ${c.taskCount} tasks?` : `Delete "${c.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      await api.delete(`/courses/${c.id}`);
      toast('Course deleted', 'info');
      bump();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Courses</h1>
      <p className="mt-1 text-lg text-ink-soft">Each course gets a color so you can spot its study blocks in the planner.</p>

      <form onSubmit={create} className="panel mt-6 grid gap-4 p-5 sm:grid-cols-[1fr_140px] sm:items-end">
        <div>
          <label className="field-label" htmlFor="course-name">Course name</label>
          <input id="course-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Database Systems" />
        </div>
        <div>
          <label className="field-label" htmlFor="course-code">Code (optional)</label>
          <input id="course-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS 340" />
        </div>
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <ColorPicker value={color} onChange={setColor} />
          <button type="submit" className="btn-primary">Add course</button>
        </div>
        {error && <p className="rounded-md bg-alert-soft px-3 py-2 text-sm text-alert sm:col-span-2">{error}</p>}
      </form>

      <ul className="mt-6 space-y-3">
        {courses.length === 0 && <li className="text-ink-soft">No courses yet. Add the courses you are taking this semester.</li>}
        {courses.map((c) =>
          editId === c.id ? (
            <li key={c.id} className="panel grid gap-3 p-4 sm:grid-cols-[1fr_140px]">
              <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Course name" />
              <input className="input" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} aria-label="Course code" />
              <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                <ColorPicker value={edit.color} onChange={(color) => setEdit({ ...edit, color })} />
                <div className="flex gap-2">
                  <button className="btn-ghost" onClick={() => setEditId(null)}><X className="h-4 w-4" /> Cancel</button>
                  <button className="btn-primary" onClick={() => save(c.id)}><Check className="h-4 w-4" /> Save</button>
                </div>
              </div>
            </li>
          ) : (
            <li key={c.id} className="panel flex items-center gap-4 p-4">
              <span className="h-10 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold">
                  {c.name} {c.code && <span className="font-sans text-base font-normal text-ink-soft">{c.code}</span>}
                </p>
                <Link href="/tasks" className="text-sm text-ink-soft hover:text-ink">
                  {c.taskCount === 0 ? 'No tasks yet' : `${c.completedCount} of ${c.taskCount} tasks completed`}
                </Link>
              </div>
              <button
                className="rounded-md p-2 text-ink-soft hover:bg-paper hover:text-ink"
                onClick={() => {
                  setEditId(c.id);
                  setEdit({ name: c.name, code: c.code ?? '', color: c.color });
                }}
                aria-label="Edit course"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button className="rounded-md p-2 text-ink-soft hover:bg-alert-soft hover:text-alert" onClick={() => remove(c)} aria-label="Delete course">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
