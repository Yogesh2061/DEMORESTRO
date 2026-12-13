import {
  CALL_COOLDOWN_MS,
  seedCategories,
  seedMenu,
  seedSettings,
  seedTables,
  unitPrice,
  type CallReason,
  type CartLineInput,
  type MenuItem,
  type Order,
  type OrderStatus,
  type Review,
  type ReviewInput,
  type TableSession,
  type WaiterCall,
} from '@demoresto/shared';
import { CooldownError, type ApiClient, type LiveEvent } from './client';

/**
 * In-browser stand-in for the backend. It keeps state in localStorage and plays the part
 * of the kitchen and the waiters on timers, so the guest screens feel live without a server.
 */

const KEY = 'demoresto:mock:v1';
const WAITERS = ['Sita', 'Ramesh', 'Pemba', 'Anju'];

/** Demo timings (ms after the previous step). */
const STEP_AFTER: Record<Exclude<OrderStatus, 'received'>, number> = {
  preparing: 6_000,
  ready: 20_000,
  served: 12_000,
};
const NEXT: Record<OrderStatus, OrderStatus | null> = {
  received: 'preparing',
  preparing: 'ready',
  ready: 'served',
  served: null,
};

interface MockState {
  menu: MenuItem[];
  sessions: Record<string, TableSession>;
  orders: Order[];
  calls: WaiterCall[];
  reviews: Review[];
}

const fresh = (): MockState => ({
  menu: structuredClone(seedMenu),
  sessions: {},
  orders: [],
  calls: [],
  reviews: [],
});

function load(): MockState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as MockState;
  } catch {
    /* corrupted: start over */
  }
  return fresh();
}

let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const uid = () => Math.random().toString(36).slice(2, 10);
const wait = (ms = 250 + Math.random() * 250) => new Promise((r) => setTimeout(r, ms));

const listeners = new Map<string, Set<(e: LiveEvent) => void>>();
function emit(sessionId: string | '*', e: LiveEvent) {
  for (const [sid, set] of listeners) {
    if (sessionId === '*' || sid === sessionId) set.forEach((fn) => fn(e));
  }
}

function tick() {
  state = load();
  const now = Date.now();
  let changed = false;

  for (const o of state.orders) {
    const next = NEXT[o.status];
    if (!next) continue;
    const since = o.statusTimes[o.status] ?? o.createdAt;
    if (now - since >= STEP_AFTER[next as Exclude<OrderStatus, 'received'>]) {
      o.status = next;
      o.statusTimes[next] = now;
      changed = true;
      emit(o.sessionId, { type: 'order', order: o });
    }
  }

  for (const c of state.calls) {
    if (c.status === 'pending' && now - c.createdAt > 4_000) {
      c.status = 'accepted';
      c.acceptedAt = now;
      c.acceptedBy = WAITERS[Math.floor(Math.random() * WAITERS.length)];
      changed = true;
      emit(c.sessionId, { type: 'call', call: c });
    } else if (c.status === 'accepted' && now - (c.acceptedAt ?? now) > 45_000) {
      c.status = 'done';
      changed = true;
      emit(c.sessionId, { type: 'call', call: c });
    }
  }

  if (changed) save();
}

/** The "kitchen" occasionally runs out of something, then restocks. */
const FLAKY = ['mutton-thakali', 'kothey-momo', 'sweet-lassi'];
function kitchenStock() {
  state = load();
  const id = FLAKY[Math.floor(Math.random() * FLAKY.length)];
  const item = state.menu.find((m) => m.id === id);
  if (!item) return;
  item.soldOut = !item.soldOut;
  save();
  emit('*', { type: 'menu', itemId: id, patch: { soldOut: item.soldOut } });
}

let started = false;
function start() {
  if (started) return;
  started = true;
  setInterval(tick, 1000);
  setInterval(kitchenStock, 40_000);
  // Another tab (a second phone at the same table) changed something: replay it.
  window.addEventListener('storage', (ev) => {
    if (ev.key !== KEY) return;
    state = load();
    for (const o of state.orders) emit(o.sessionId, { type: 'order', order: o });
    for (const c of state.calls) emit(c.sessionId, { type: 'call', call: c });
  });
}

export function resetMockData() {
  localStorage.removeItem(KEY);
  state = fresh();
}

export const mockApi: ApiClient = {
  async joinTable(token) {
    start();
    await wait(500);
    state = load();
    const table = seedTables.find((t) => t.token === token);
    if (!table) throw new Error('This QR code is not linked to a table. Ask a staff member for help.');
    let session = state.sessions[table.id];
    if (!session || session.status === 'closed') {
      session = { id: uid(), tableId: table.id, tableNumber: table.number, openedAt: Date.now(), status: 'open' };
      state.sessions[table.id] = session;
      save();
    }
    return { settings: seedSettings, table, session };
  },

  async getMenu() {
    await wait();
    state = load();
    return { categories: seedCategories, items: state.menu };
  },

  // Online checkout needs the real server (it talks to Khalti/eSewa); the mock shows QR codes only.
  getPaymentOptions: async () => ({ khalti: false, esewa: false, sandbox: true }),
  getPayments: async () => [],
  startPayment: async () => {
    throw new Error('Online payment needs the server. Run npm run dev.');
  },
  confirmPayment: async () => {
    throw new Error('Online payment needs the server. Run npm run dev.');
  },

  async getDishReviews(itemId) {
    state = load();
    return state.reviews
      .filter((r) => r.itemId === itemId && !r.privateToManager && (r.comment || r.photo))
      .slice(-5)
      .reverse()
      .map(({ id, rating, comment, photo, ownerReply, createdAt }) => ({ id, rating, comment, photo, ownerReply, createdAt }));
  },

  async getOrders(sessionId) {
    state = load();
    return state.orders.filter((o) => o.sessionId === sessionId);
  },

  async placeOrder(sessionId, lines: CartLineInput[]) {
    await wait(700);
    state = load();
    const session = Object.values(state.sessions).find((s) => s.id === sessionId);
    if (!session) throw new Error('Your table session has ended. Scan the QR code again.');
    if (!lines.length) throw new Error('Your cart is empty.');
    const orderLines = lines.map((l) => {
      const item = state.menu.find((m) => m.id === l.itemId);
      if (!item) throw new Error('An item in your cart is no longer on the menu.');
      if (item.soldOut) throw new Error(`${item.name.en} just sold out. Remove it to continue.`);
      const variant = item.variants.find((v) => v.id === l.variantId) ?? item.variants[0];
      return {
        id: uid(),
        itemId: item.id,
        name: item.name,
        variantLabel: variant?.label,
        addonLabels: item.addons.filter((a) => l.addonIds.includes(a.id)).map((a) => a.label),
        lessSpicy: l.lessSpicy,
        qty: Math.max(1, Math.min(20, Math.round(l.qty))),
        note: l.note.slice(0, 140),
        unitPrice: unitPrice(item, l.variantId, l.addonIds),
      };
    });
    const now = Date.now();
    const order: Order = {
      id: uid(),
      sessionId,
      tableNumber: session.tableNumber,
      round: state.orders.filter((o) => o.sessionId === sessionId).length + 1,
      lines: orderLines,
      status: 'received',
      createdAt: now,
      statusTimes: { received: now },
    };
    state.orders.push(order);
    save();
    return order;
  },

  async getLatestCall(sessionId) {
    state = load();
    const calls = state.calls.filter((c) => c.sessionId === sessionId);
    return calls.at(-1) ?? null;
  },

  async callWaiter(sessionId, reason: CallReason) {
    await wait();
    state = load();
    const last = state.calls.filter((c) => c.sessionId === sessionId).at(-1);
    if (last && Date.now() - last.createdAt < CALL_COOLDOWN_MS) {
      throw new CooldownError(last.createdAt + CALL_COOLDOWN_MS);
    }
    const session = Object.values(state.sessions).find((s) => s.id === sessionId)!;
    const call: WaiterCall = {
      id: uid(),
      sessionId,
      tableNumber: session.tableNumber,
      reason,
      status: 'pending',
      createdAt: Date.now(),
    };
    state.calls.push(call);
    save();
    return call;
  },

  async getReviews(sessionId) {
    state = load();
    return state.reviews.filter((r) => r.sessionId === sessionId);
  },

  async submitReviews(sessionId, inputs: ReviewInput[]) {
    await wait(600);
    state = load();
    const served = new Set(
      state.orders.filter((o) => o.sessionId === sessionId && o.status === 'served').flatMap((o) => o.lines.map((l) => l.itemId)),
    );
    if (!served.size) throw new Error('Reviews open once your food has been served.');
    const created: Review[] = [];
    for (const input of inputs) {
      if (input.itemId && !served.has(input.itemId)) continue;
      const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
      // One review per dish per visit: a resubmission replaces the earlier one.
      state.reviews = state.reviews.filter((r) => !(r.sessionId === sessionId && r.itemId === input.itemId));
      const review: Review = { id: uid(), sessionId, ...input, rating, createdAt: Date.now() };
      state.reviews.push(review);
      created.push(review);
      if (input.itemId && !input.privateToManager) {
        const item = state.menu.find((m) => m.id === input.itemId);
        if (item) {
          item.ratingAvg = Math.round(((item.ratingAvg * item.ratingCount + rating) / (item.ratingCount + 1)) * 10) / 10;
          item.ratingCount += 1;
          emit('*', { type: 'menu', itemId: item.id, patch: { ratingAvg: item.ratingAvg, ratingCount: item.ratingCount } });
        }
      }
    }
    save();
    return created;
  },

  subscribe(sessionId, onEvent) {
    start();
    if (!listeners.has(sessionId)) listeners.set(sessionId, new Set());
    listeners.get(sessionId)!.add(onEvent);
    return () => listeners.get(sessionId)?.delete(onEvent);
  },
};
