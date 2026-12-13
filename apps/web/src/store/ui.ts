import { create } from 'zustand';
import type { CallReason } from '@demoresto/shared';

interface UiState {
  waiterOpen: boolean;
  waiterReason?: CallReason;
  openWaiter: (reason?: CallReason) => void;
  closeWaiter: () => void;
}

export const useUi = create<UiState>()((set) => ({
  waiterOpen: false,
  openWaiter: (waiterReason) => set({ waiterOpen: true, waiterReason }),
  closeWaiter: () => set({ waiterOpen: false }),
}));
