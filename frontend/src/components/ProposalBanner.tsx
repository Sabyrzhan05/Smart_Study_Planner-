'use client';

import { Route } from 'lucide-react';
import { useEffect } from 'react';
import { usePlanner } from '@/store/planner';
import ProposalModal from './ProposalModal';

export default function ProposalBanner() {
  const { proposal, refreshProposal, reviewing, setReviewing } = usePlanner();

  useEffect(() => {
    refreshProposal();
  }, [refreshProposal]);

  if (!proposal) return null;

  const { added, removed } = proposal.summary;

  return (
    <>
      <div className="route-dashed mb-6 flex flex-col gap-3 rounded-lg border-2 border-dashed border-ink/30 bg-marker-soft p-4 sm:flex-row sm:items-center">
        <Route className="h-6 w-6 shrink-0 text-ink" />
        <div className="flex-1">
          <p className="font-semibold">New route suggested for your study plan</p>
          <p className="text-sm text-ink-soft">
            {proposal.message} Changes: {added} added, {removed} removed.
          </p>
        </div>
        <button className="btn-primary shrink-0" onClick={() => setReviewing(true)}>
          Review changes
        </button>
      </div>
      {reviewing && <ProposalModal proposal={proposal} onClose={() => setReviewing(false)} />}
    </>
  );
}
