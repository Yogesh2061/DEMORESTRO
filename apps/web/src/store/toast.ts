import { create } from 'zustand';
import type { I18nText } from '@demoresto/shared';
import type { Dict } from '../i18n/strings';

export interface Toast {
  id: number;
  key: keyof Dict;
  /** Bilingual value for {name} */
  name?: I18nText;
  round?: number;
  /** Paisa, shown as money in {amount} */
  amount?: number;
  /** Shown in {provider}, e.g. Khalti */
  provider?: string;
  tone: 'info' | 'good' | 'warn';
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

let seq = 0;
export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push(t) {
    const id = ++seq;
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] });
    setTimeout(() => get().dismiss(id), 3800);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (t: Omit<Toast, 'id'>) => useToasts.getState().push(t);
