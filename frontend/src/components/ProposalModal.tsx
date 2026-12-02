'use client';

import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { fromLocalInput, hours, durationHours, toLocalInput } from '@/lib/format';
import type { Proposal, ProposedBlock } from '@/lib/types';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';
import Modal from './Modal';
import WarningList from './WarningList';

export default function ProposalModal({ proposal, onClose }: { proposal: Proposal; onClose: () => void }) {
  const bump = usePlanner((s) => s.bump);
  const toast = useToast((s) => s.push);
  const [blocks, setBlocks] = useState<ProposedBlock[]>(proposal.blocks);
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const groups = useMemo(() => {
    const map = new Map<string, { block: ProposedBlock; index: number }[]>();
    blocks.forEach((block, index) => {
      const key = format(new Date(block.start), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), { block, index }]);
    });
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [blocks]);

  const total = blocks.reduce((s, b) => s + durationHours(b.start, b.end), 0);

  function updateBlock(index: number, field: 'start' | 'end', value: string) {
    if (!value) return;
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, [field]: fromLocalInput(value), reason: 'Edited by you' } : b)));
    setEdited(true);
  }

  function removeBlock(index: number) {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
    setEdited(true);
  }

  async function accept() {
    setBusy(true);
    setError('');
    try {
      await api.post(`/reschedule/${proposal.id}/accept`, edited ? { blocks } : {});
      toast(edited ? 'Your edited plan was saved' : 'New plan accepted');
      onClose();
      bump();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    try {
      await api.post(`/reschedule/${proposal.id}/reject`);
      toast('Suggestion dismissed. Your current plan stays as it is.', 'info');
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
      title="Review suggested plan"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn-ghost" onClick={reject} disabled={busy}>
            Keep current plan
          </button>
          <button className="btn-primary" onClick={accept} disabled={busy}>
            {edited ? 'Save edited plan' : 'Accept new plan'}
          </button>
        </>
      }
    >
      <p className="text-ink-soft">{proposal.message}</p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span><strong>{proposal.summary.added}</strong> new blocks</span>
        <span><strong>{proposal.summary.removed}</strong> removed</span>
        <span><strong>{proposal.summary.kept}</strong> unchanged</span>
        <span><strong>{hours(total)}</strong> of study in total</span>
      </div>
      <p className="mt-3 text-sm text-ink-soft">You can change any time or remove a block before saving. Blocks you placed yourself are never moved.</p>

      {proposal.warnings.length > 0 && (
        <div className="mt-4">
          <WarningList warnings={proposal.warnings} compact />
        </div>
      )}

      {error && <p className="mt-4 rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}

      <div className="mt-5 space-y-5">
        {groups.length === 0 && <p className="text-ink-soft">No study blocks are needed. Everything is done or nothing is left to plan.</p>}
        {groups.map(([day, items]) => (
          <section key={day}>
            <h3 className="mb-2 text-base font-bold">{format(new Date(day + 'T00:00'), 'EEEE, MMMM d')}</h3>
            <ul className="space-y-2">
              {items.map(({ block, index }) => (
                <li key={index} className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0 border-l-4 pl-3" style={{ borderColor: block.courseColor }}>
                    <p className="truncate font-semibold">{block.taskTitle}</p>
                    <p className="truncate text-sm text-ink-soft" title={block.reason}>
                      {block.courseName}. {block.reason}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      aria-label="Start"
                      className="input w-auto py-1 text-sm"
                      value={toLocalInput(block.start)}
                      onChange={(e) => updateBlock(index, 'start', e.target.value)}
                    />
                    <span className="text-ink-faint">to</span>
                    <input
                      type="datetime-local"
                      aria-label="End"
                      className="input w-auto py-1 text-sm"
                      value={toLocalInput(block.end)}
                      onChange={(e) => updateBlock(index, 'end', e.target.value)}
                    />
                    <button className="p-1.5 text-ink-faint hover:text-alert" onClick={() => removeBlock(index)} aria-label="Remove block">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
