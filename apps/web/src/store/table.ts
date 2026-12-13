import { create } from 'zustand';
import type { MenuItem, OnlinePayment, Order, Review, WaiterCall } from '@demoresto/shared';
import { api, type MenuData, type TableContext } from '../lib/api';
import { toast } from './toast';

interface TableState {
  status: 'idle' | 'loading' | 'ready' | 'error' | 'closed';
  error?: string;
  token?: string;
  ctx?: TableContext;
  menu?: MenuData;
  orders: Order[];
  call: WaiterCall | null;
  reviews: Review[];
  /** Online payments made towards this bill (each person can pay a share). */
  payments: OnlinePayment[];
  join: (token: string) => Promise<void>;
  addOrder: (o: Order) => void;
  setCall: (c: WaiterCall | null) => void;
  setReviews: (r: Review[]) => void;
  addPayment: (p: OnlinePayment) => void;
}

let unsubscribe: (() => void) | undefined;

export const useTable = create<TableState>()((set, get) => ({
  status: 'idle',
  orders: [],
  call: null,
  reviews: [],
  payments: [],

  async join(token) {
    if (get().token === token && get().status !== 'error' && get().status !== 'closed') return;
    set({ status: 'loading', token, error: undefined });
    try {
      const ctx = await api.joinTable(token);
      const sid = ctx.session.id;
      const [menu, orders, call, reviews, payments] = await Promise.all([
        api.getMenu(),
        api.getOrders(sid),
        api.getLatestCall(sid),
        api.getReviews(sid),
        api.getPayments(sid).catch(() => []),
      ]);
      set({ ctx, menu, orders, call, reviews, payments, status: 'ready' });

      unsubscribe?.();
      unsubscribe = api.subscribe(sid, (e) => {
        if (e.type === 'order') {
          const prev = get().orders.find((o) => o.id === e.order.id);
          get().addOrder(e.order);
          if (prev && prev.status !== e.order.status) {
            toast({ key: `status_${e.order.status}`, round: e.order.round, tone: e.order.status === 'ready' ? 'good' : 'info' });
            if (e.order.status === 'ready') navigator.vibrate?.([120, 60, 120]);
          }
        } else if (e.type === 'menuReload') {
          void api.getMenu().then((menu) => set({ menu }));
        } else if (e.type === 'payment') {
          const known = get().payments.some((p) => p.id === e.payment.id);
          get().addPayment(e.payment);
          if (!known) toast({ key: 'paymentToast', amount: e.payment.amount, provider: e.payment.provider, tone: 'good' });
        } else if (e.type === 'closed') {
          set({ status: 'closed' });
        } else if (e.type === 'call') {
          get().setCall(e.call);
        } else if (e.type === 'menu') {
          const menu = get().menu;
          if (!menu) return;
          const item = menu.items.find((m) => m.id === e.itemId);
          if (!item) return;
          if (e.patch.soldOut !== undefined && e.patch.soldOut !== item.soldOut) {
            toast({ key: e.patch.soldOut ? 'justSoldOut' : 'backInStock', name: item.name, tone: e.patch.soldOut ? 'warn' : 'good' });
          }
          const items: MenuItem[] = menu.items.map((m) => (m.id === e.itemId ? { ...m, ...e.patch } : m));
          set({ menu: { ...menu, items } });
        }
      });
    } catch (err) {
      set({ status: 'error', error: err instanceof Error ? err.message : String(err) });
    }
  },

  addOrder(o) {
    const orders = get().orders.filter((x) => x.id !== o.id);
    orders.push(o);
    orders.sort((a, b) => a.round - b.round);
    set({ orders });
  },
  setCall: (call) => set({ call }),
  setReviews: (reviews) => set({ reviews }),
  addPayment: (p) => set({ payments: [...get().payments.filter((x) => x.id !== p.id), p] }),
}));

export const useMenuItem = (id: string) => useTable((s) => s.menu?.items.find((m) => m.id === id));
