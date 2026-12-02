'use client';

import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { hours } from '@/lib/format';
import type { Task } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';
import Modal from './Modal';

export default function ProgressModal({ task, onClose }: { task: Task; onClose: () => void }) {
  const bump = usePlanner((s) => s.bump);
  const toast = useToast((s) => s.push);
  const [progress, setProgress] = useState(task.progress);
  const [remaining, setRemaining] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body: { progress: number; remainingHours?: number } = { progress };
      if (remaining !== '') body.remainingHours = Number(remaining);
      const { data } = await api.patch(`/tasks/${task.id}/progress`, body);
      toast(data.status === 'COMPLETED' ? `"${task.title}" marked as completed` : 'Progress saved');
      onClose();
      bump();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Update progress"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="progress-form" className="btn-primary" disabled={busy}>Save progress</button>
        </>
      }
    >
      <form id="progress-form" onSubmit={submit} className="space-y-5">
        <p className="font-semibold">{task.title}</p>
        <div>
          <div className="mb-1 flex justify-between">
            <label className="field-label" htmlFor="progress">How much is done?</label>
            <span className="font-display text-lg font-bold">{progress}%</span>
          </div>
          <input
            id="progress"
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-[#1b2340]"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="remaining">Hours still needed (optional)</label>
          <input
            id="remaining"
            type="number"
            min={0}
            step={0.25}
            className="input"
            value={remaining}
            onChange={(e) => setRemaining(e.target.value)}
            placeholder={`Current estimate: ${hours(task.estimatedHours * (1 - progress / 100))}`}
          />
          <p className="mt-1 text-sm text-ink-faint">Fill this in if the task turned out bigger or smaller than you expected.</p>
        </div>
        {error && <p className="rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
      </form>
    </Modal>
  );
}
