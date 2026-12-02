'use client';

import { CheckCircle2, Trash2, XCircle } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { dueLabel, fromLocalInput, fullDate, timeRange, toLocalInput } from '@/lib/format';
import type { StudyBlock, Task } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';
import Modal from './Modal';

interface Props {
  block?: StudyBlock;
  defaultStart?: Date;
  onClose: () => void;
}

export default function BlockModal({ block, defaultStart, onClose }: Props) {
  const bump = usePlanner((s) => s.bump);
  const toast = useToast((s) => s.push);
  const [tasks, setTasks] = useState<Task[]>([]);
  const initialStart = block ? new Date(block.start) : defaultStart ?? new Date();
  const initialEnd = block ? new Date(block.end) : new Date(initialStart.getTime() + 60 * 60 * 1000);
  const [taskId, setTaskId] = useState<number>(block?.taskId ?? 0);
  const [start, setStart] = useState(toLocalInput(initialStart));
  const [end, setEnd] = useState(toLocalInput(initialEnd));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editable = !block || block.status === 'PLANNED';

  useEffect(() => {
    api.get<Task[]>('/tasks').then(({ data }) => {
      const open = data.filter((t) => t.status !== 'COMPLETED');
      setTasks(open);
      if (!block && open[0]) setTaskId(open[0].id);
    });
  }, [block]);

  async function run(action: () => Promise<unknown>, message: string, tone: 'success' | 'info' = 'success') {
    setBusy(true);
    setError('');
    try {
      await action();
      toast(message, tone);
      onClose();
      bump();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const body = { taskId, start: fromLocalInput(start), end: fromLocalInput(end) };
    if (block) run(() => api.patch(`/blocks/${block.id}`, body), 'Study block updated');
    else run(() => api.post('/blocks', body), 'Study block added');
  }

  return (
    <Modal
      title={block ? 'Study block' : 'Add study block'}
      onClose={onClose}
      footer={
        editable ? (
          <>
            {block && (
              <button
                className="btn-danger mr-auto"
                disabled={busy}
                onClick={() => run(() => api.delete(`/blocks/${block.id}`), 'Study block removed', 'info')}
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" form="block-form" className="btn-primary" disabled={busy || !taskId}>
              {block ? 'Save changes' : 'Add block'}
            </button>
          </>
        ) : undefined
      }
    >
      {block && (
        <div className="mb-5 border-l-4 pl-3" style={{ borderColor: block.task.course.color }}>
          <p className="text-lg font-bold">{block.task.title}</p>
          <p className="text-ink-soft">{block.task.course.name}. {dueLabel(block.task.dueDate)}.</p>
          <p className="mt-1 text-sm text-ink-soft">
            {fullDate(block.start)}, {timeRange(block.start, block.end)}
          </p>
          {block.reason && <p className="mt-2 rounded-md bg-paper px-3 py-2 text-sm">Why this block: {block.reason}</p>}
        </div>
      )}

      {block?.status === 'PLANNED' && (
        <div className="mb-5 grid grid-cols-2 gap-2">
          <button
            className="btn border border-done/30 bg-done-soft text-done hover:bg-done/15"
            disabled={busy}
            onClick={() => run(() => api.patch(`/blocks/${block.id}/status`, { status: 'COMPLETED' }), 'Nice work. Block marked as done')}
          >
            <CheckCircle2 className="h-4 w-4" /> Mark as done
          </button>
          <button
            className="btn-danger"
            disabled={busy}
            onClick={() => run(() => api.patch(`/blocks/${block.id}/status`, { status: 'MISSED' }), 'Block marked as missed. Check the suggested new plan.', 'info')}
          >
            <XCircle className="h-4 w-4" /> I missed it
          </button>
        </div>
      )}

      {block && block.status !== 'PLANNED' && (
        <p className={`rounded-md px-3 py-2 text-sm font-semibold ${block.status === 'COMPLETED' ? 'bg-done-soft text-done' : 'bg-alert-soft text-alert'}`}>
          {block.status === 'COMPLETED' ? 'You completed this block.' : 'This block was missed. Its work was moved into the recalculated plan.'}
        </p>
      )}

      {editable && (
        <form id="block-form" onSubmit={save} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="block-task">Task</label>
            <select id="block-task" className="input" value={taskId} onChange={(e) => setTaskId(Number(e.target.value))}>
              {tasks.length === 0 && <option value={0}>No open tasks</option>}
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.title} ({t.course.name})</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="block-start">Starts</label>
              <input id="block-start" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
            </div>
            <div>
              <label className="field-label" htmlFor="block-end">Ends</label>
              <input id="block-end" type="datetime-local" className="input" value={end} onChange={(e) => setEnd(e.target.value)} required />
            </div>
          </div>
          <p className="text-sm text-ink-faint">Blocks you place or edit yourself stay where you put them when the plan is recalculated.</p>
        </form>
      )}

      {error && <p className="mt-4 rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
    </Modal>
  );
}
