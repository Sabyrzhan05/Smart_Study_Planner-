import { create } from 'zustand';
import { api } from '@/lib/api';
import type { Proposal } from '@/lib/types';

interface PlannerState {
  proposal: Proposal | null;
  version: number;
  reviewing: boolean;
  refreshProposal: () => Promise<void>;
  bump: () => void;
  setReviewing: (v: boolean) => void;
}

export const usePlanner = create<PlannerState>((set, get) => ({
  proposal: null,
  version: 0,
  reviewing: false,
  refreshProposal: async () => {
    try {
      const { data } = await api.get<Proposal | null>('/reschedule/pending');
      set({ proposal: data || null });
    } catch {
      set({ proposal: null });
    }
  },
  bump: () => {
    set((s) => ({ version: s.version + 1 }));
    get().refreshProposal();
  },
  setReviewing: (reviewing) => set({ reviewing }),
}));
