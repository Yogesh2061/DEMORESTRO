import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { MenuItem, Order, WaiterCall } from '@demoresto/shared';
import type { MenuData } from '../lib/api';
import { staffApi } from '../lib/api/staff';
import { getSocket } from '../lib/api/socket';

type Handler = {
  onNewOrder?: (o: Order) => void;
  onReady?: (o: Order) => void;
  onNewCall?: (c: WaiterCall) => void;
};

interface StaffLive {
  status: 'idle' | 'loading' | 'live' | 'offline';
  orders: Order[];
  calls: WaiterCall[];
  menu?: MenuData;
  /** Ids of orders that arrived in the last few seconds, for the flash/highlight. */
  fresh: string[];
  start: (h: Handler) => () => void;
  upsertOrder: (o: Order) => void;
  upsertCall: (c: WaiterCall) => void;
  patchItem: (id: string, patch: Partial<MenuItem>) => void;
}

const upsert = <T extends { id: string }>(xs: T[], x: T) => {
  const i = xs.findIndex((y) => y.id === x.id);
  if (i === -1) return [...xs, x];
  const copy = xs.slice();
  copy[i] = x;
  return copy;
};

/** Live data for the kitchen and waiter screens: a snapshot, then Socket.io events. */
export const useStaffLive = create<StaffLive>()((set, get) => ({
  status: 'idle',
  orders: [],
  calls: [],
  fresh: [],

  start(h) {
    const socket = getSocket();
    const load = async () => {
      set({ status: get().menu ? get().status : 'loading' });
      const snap = await staffApi.snapshot();
      set({ orders: snap.orders, calls: snap.calls, menu: snap.menu, status: socket.connected ? 'live' : 'offline' });
    };

    const onOrder = (o: Order) => {
      const prev = get().orders.find((x) => x.id === o.id);
      get().upsertOrder(o);
      if (!prev) {
        set({ fresh: [...get().fresh, o.id] });
        setTimeout(() => set({ fresh: get().fresh.filter((id) => id !== o.id) }), 12_000);
        h.onNewOrder?.(o);
      } else if (prev.status !== 'ready' && o.status === 'ready') {
        h.onReady?.(o);
      }
    };
    const onCall = (c: WaiterCall) => {
      const prev = get().calls.find((x) => x.id === c.id);
      get().upsertCall(c);
      if (!prev) h.onNewCall?.(c);
    };
    const onMenu = (e: { itemId: string; patch: Partial<MenuItem> }) => get().patchItem(e.itemId, e.patch);
    const onMenuChanged = () => void staffApi.snapshot().then((s) => set({ menu: s.menu }));
    const onConnect = () => {
      socket.emit('join:staff', () => {});
      void load().then(() => set({ status: 'live' })); // re-sync anything missed while offline
    };
    const onDisconnect = () => set({ status: 'offline' });

    socket.on('order', onOrder);
    socket.on('call', onCall);
    socket.on('menu', onMenu);
    socket.on('menu:changed', onMenuChanged);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) onConnect();
    else void load();

    return () => {
      socket.off('order', onOrder);
      socket.off('call', onCall);
      socket.off('menu', onMenu);
      socket.off('menu:changed', onMenuChanged);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  },

  upsertOrder: (o) => set({ orders: upsert(get().orders, o) }),
  upsertCall: (c) => set({ calls: upsert(get().calls, c) }),
  patchItem(id, patch) {
    const menu = get().menu;
    if (!menu) return;
    set({ menu: { ...menu, items: menu.items.map((m) => (m.id === id ? { ...m, ...patch } : m)) } });
  },
}));

/** Re-renders every `ms` so elapsed timers tick. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function elapsed(since: number, now: number) {
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s % 60).padStart(2, '0')}`;
}
