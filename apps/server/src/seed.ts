import './env';
import { randomUUID } from 'node:crypto';
import { computeBill, seedCategories, seedMenu, seedSettings, seedTables, unitPrice, PAID_VIA } from '@demoresto/shared';
import {
  CallModel,
  CategoryModel,
  MenuItemModel,
  PaymentModel,
  OrderModel,
  ReviewModel,
  SessionModel,
  SettingsModel,
  TableModel,
} from './models';

const withId = <T extends { id: string }>(xs: T[]) => xs.map(({ id, ...rest }) => ({ _id: id, ...rest }));

/** Loads the demo restaurant. `reset` also wipes sessions, orders, calls and reviews. */
export async function seed({ reset = false } = {}) {
  if (reset) {
    await Promise.all([SessionModel, OrderModel, CallModel, ReviewModel, PaymentModel].map((m) => (m as typeof OrderModel).deleteMany({})));
  }
  await Promise.all([SettingsModel, TableModel, CategoryModel, MenuItemModel].map((m) => (m as typeof TableModel).deleteMany({})));
  await SettingsModel.create({ _id: 'main', ...seedSettings });
  await TableModel.insertMany(withId(seedTables));
  await CategoryModel.insertMany(withId(seedCategories));
  await MenuItemModel.insertMany(withId(seedMenu));
  await seedHistory();
}

export async function seedIfEmpty() {
  if (!(await SettingsModel.exists({ _id: 'main' }))) await seed();
}

/** Deterministic pseudo-random numbers, so the demo history looks the same after every reset. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Demo-only sales history for the 13 days before today (settled tables with served orders),
 * so the owner's sales chart has something to show. Today starts empty.
 */
async function seedHistory() {
  const rand = rng(20261213);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const weighted = seedMenu.flatMap((m) => Array<typeof m>(m.popular ? 4 : 1).fill(m));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sessions = [];
  const orders = [];

  for (let d = 13; d >= 1; d--) {
    const day = today.getTime() - d * 86_400_000;
    const weekday = new Date(day).getDay();
    const tables = 9 + Math.floor(rand() * 8) + (weekday === 5 || weekday === 6 ? 7 : 0); // busier Fri/Sat
    for (let i = 0; i < tables; i++) {
      const table = pick(seedTables);
      const opened = day + (11 + rand() * 10) * 3_600_000;
      const sessionId = randomUUID();
      const rounds = rand() < 0.3 ? 2 : 1;
      const own = [];
      for (let r = 1; r <= rounds; r++) {
        const created = opened + (r - 1) * 25 * 60_000;
        const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
          const item = pick(weighted);
          const variant = item.variants.length ? pick(item.variants) : undefined;
          return {
            id: randomUUID(),
            itemId: item.id,
            name: item.name,
            variantLabel: variant?.label,
            addonLabels: [],
            lessSpicy: false,
            qty: 1 + Math.floor(rand() * 2),
            note: '',
            unitPrice: unitPrice(item, variant?.id, []),
          };
        });
        const o = {
          _id: randomUUID(),
          sessionId,
          tableNumber: table.number,
          round: r,
          lines,
          status: 'served',
          createdAt: created,
          statusTimes: { received: created, preparing: created + 120_000, ready: created + 900_000, served: created + 1_000_000 },
        };
        own.push(o);
        orders.push(o);
      }
      const total = computeBill(own.flatMap((o) => o.lines), seedSettings).total;
      sessions.push({
        _id: sessionId,
        tableId: table.id,
        tableNumber: table.number,
        openedAt: opened,
        status: 'closed',
        closedAt: opened + (50 + rand() * 40) * 60_000,
        paidVia: pick([...PAID_VIA, 'cash', 'fonepay', 'fonepay']),
        total,
      });
    }
  }
  await SessionModel.insertMany(sessions);
  await OrderModel.insertMany(orders);
}

// `npm run seed -w @demoresto/server` resets the demo data from the command line.
if (process.argv[1]?.replace(/\\/g, '/').endsWith('src/seed.ts')) {
  const { connectDb, closeDb } = await import('./db');
  await connectDb();
  await seed({ reset: true });
  console.log('Demo data loaded.');
  await closeDb();
}
