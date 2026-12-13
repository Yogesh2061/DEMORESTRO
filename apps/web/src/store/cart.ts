import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLineInput } from '@demoresto/shared';

export interface CartLine extends CartLineInput {
  key: string;
}

const keyOf = (l: CartLineInput) =>
  [l.itemId, l.variantId ?? '', [...l.addonIds].sort().join('+'), l.lessSpicy ? 'ls' : '', l.note.trim()].join('|');

interface CartState {
  sessionId?: string;
  lines: CartLine[];
  /** Clears the cart when a different table session is joined. */
  bindSession: (sessionId: string) => void;
  add: (line: CartLineInput) => void;
  setQty: (key: string, qty: number) => void;
  setNote: (key: string, note: string) => void;
  remove: (key: string) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      bindSession(sessionId) {
        if (get().sessionId !== sessionId) set({ sessionId, lines: [] });
      },
      add(line) {
        const key = keyOf(line);
        const existing = get().lines.find((l) => l.key === key);
        set({
          lines: existing
            ? get().lines.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + line.qty) } : l))
            : [...get().lines, { ...line, key }],
        });
      },
      setQty(key, qty) {
        set({
          lines: qty <= 0 ? get().lines.filter((l) => l.key !== key) : get().lines.map((l) => (l.key === key ? { ...l, qty: Math.min(20, qty) } : l)),
        });
      },
      setNote(key, note) {
        set({ lines: get().lines.map((l) => (l.key === key ? { ...l, note } : l)) });
      },
      remove: (key) => set({ lines: get().lines.filter((l) => l.key !== key) }),
      clear: () => set({ lines: [] }),
    }),
    { name: 'demoresto:cart' },
  ),
);

export const useCartCount = () => useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
