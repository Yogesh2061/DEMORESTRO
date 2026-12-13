import { randomBytes } from 'node:crypto';
import {
  computeBill,
  type Category,
  type MenuItem,
  type MenuItemInput,
  type Order,
  type OwnerReview,
  type PaidVia,
  type PublicReview,
  type Review,
  type Settings,
  type Table,
  type TableSession,
  type WaiterCall,
} from '@demoresto/shared';
import { HttpError } from './errors';
import { emit } from './realtime';
import { CallModel, CategoryModel, MenuItemModel, OrderModel, PaymentModel, ReviewModel, SessionModel, SettingsModel, TableModel, out } from './models';
import { getSettings } from './services';

const startOfDay = (t = Date.now()) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/* ---------- Live floor ---------- */

export interface LiveTable {
  session: TableSession;
  orders: Order[];
  bill: ReturnType<typeof computeBill>;
  pendingCall: WaiterCall | null;
  /** Paid online (Khalti/eSewa) so far, paisa. */
  paidOnline: number;
}

export async function liveTables(): Promise<LiveTable[]> {
  const settings = await getSettings();
  const sessions = (await SessionModel.find({ status: 'open' }).sort({ tableNumber: 1 })).map((s) => out<TableSession>(s));
  const ids = sessions.map((s) => s.id);
  const [orders, calls, payments] = await Promise.all([
    OrderModel.find({ sessionId: { $in: ids } }).sort({ round: 1 }),
    CallModel.find({ sessionId: { $in: ids }, status: { $ne: 'done' } }).sort({ createdAt: -1 }),
    PaymentModel.find({ sessionId: { $in: ids }, status: 'paid' }),
  ]);
  return sessions
    .map((session) => {
      const own = orders.filter((o) => o.sessionId === session.id).map((o) => out<Order>(o));
      const call = calls.find((c) => c.sessionId === session.id);
      const paidOnline = payments.filter((p) => p.sessionId === session.id).reduce((sum, p) => sum + (p.amount ?? 0), 0);
      return { session, orders: own, bill: computeBill(own.flatMap((o) => o.lines), settings), pendingCall: call ? out<WaiterCall>(call) : null, paidOnline };
    })
    .filter((t) => t.orders.length > 0 || t.pendingCall); // a table someone only scanned is not "occupied"
}

/** Settles the bill: stores the final total and closes the session, so the next scan starts fresh. */
export async function closeSession(sessionId: string, paidVia: PaidVia) {
  const session = await SessionModel.findById(sessionId);
  if (!session || session.status !== 'open') throw new HttpError(409, 'This table is already settled.');
  const settings = await getSettings();
  const orders = await OrderModel.find({ sessionId });
  const bill = computeBill(orders.flatMap((o) => o.lines.map((l) => ({ unitPrice: l.unitPrice ?? 0, qty: l.qty ?? 0 }))), settings);
  session.status = 'closed';
  session.closedAt = Date.now();
  session.paidVia = paidVia;
  session.total = bill.total;
  await session.save();
  await CallModel.updateMany({ sessionId, status: { $ne: 'done' } }, { status: 'done' });
  emit.sessionClosed(sessionId);
  return out<TableSession>(session);
}

export async function todayStats() {
  const since = startOfDay();
  const [closed, orders, open] = await Promise.all([
    SessionModel.find({ status: 'closed', closedAt: { $gte: since } }),
    OrderModel.countDocuments({ createdAt: { $gte: since } }),
    liveTables(),
  ]);
  const revenue = closed.reduce((s, x) => s + (x.total ?? 0), 0);
  return {
    revenue,
    bills: closed.length,
    avgBill: closed.length ? Math.round(revenue / closed.length) : 0,
    orders,
    openTables: open.length,
    openValue: open.reduce((s, t) => s + t.bill.total, 0),
  };
}

export async function sales(days = 14) {
  const since = startOfDay() - (days - 1) * 86_400_000;
  const closed = await SessionModel.find({ status: 'closed', closedAt: { $gte: since } });
  const byDay = Array.from({ length: days }, (_, i) => ({ day: since + i * 86_400_000, revenue: 0, bills: 0 }));
  for (const s of closed) {
    const i = Math.floor((startOfDay(s.closedAt!) - since) / 86_400_000);
    if (byDay[i]) {
      byDay[i].revenue += s.total ?? 0;
      byDay[i].bills += 1;
    }
  }
  const orders = await OrderModel.find({ sessionId: { $in: closed.map((s) => s._id) } });
  const dishes = new Map<string, { itemId: string; name: { en: string; ne: string }; qty: number; revenue: number }>();
  for (const o of orders)
    for (const l of o.lines) {
      const d = dishes.get(l.itemId!) ?? { itemId: l.itemId!, name: { en: l.name!.en, ne: l.name!.ne ?? '' }, qty: 0, revenue: 0 };
      d.qty += l.qty ?? 0;
      d.revenue += (l.unitPrice ?? 0) * (l.qty ?? 0);
      dishes.set(l.itemId!, d);
    }
  const paidVia: Record<string, number> = {};
  for (const s of closed) paidVia[s.paidVia ?? 'cash'] = (paidVia[s.paidVia ?? 'cash'] ?? 0) + (s.total ?? 0);
  return { byDay, topDishes: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 8), paidVia };
}

/* ---------- Menu ---------- */

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'dish';

async function uniqueId(base: string, model: typeof MenuItemModel | typeof CategoryModel) {
  let id = base;
  for (let n = 2; await (model as typeof MenuItemModel).exists({ _id: id }); n++) id = `${base}-${n}`;
  return id;
}

async function assertCategory(id: string) {
  if (!(await CategoryModel.exists({ _id: id }))) throw new HttpError(400, 'Pick a category that exists.');
}

export async function createItem(input: MenuItemInput) {
  await assertCategory(input.categoryId);
  const _id = await uniqueId(slug(input.name.en), MenuItemModel);
  const item = out<MenuItem>(await MenuItemModel.create({ _id, ...input, ratingAvg: 0, ratingCount: 0 }));
  emit.menuChanged();
  return item;
}

export async function updateItem(id: string, input: MenuItemInput) {
  await assertCategory(input.categoryId);
  const doc = await MenuItemModel.findByIdAndUpdate(id, input, { returnDocument: 'after' });
  if (!doc) throw new HttpError(404, 'That dish is no longer on the menu.');
  emit.menuChanged();
  return out<MenuItem>(doc);
}

export async function deleteItem(id: string) {
  // Past orders keep their own copy of the name and price, so bills and sales stay correct.
  const r = await MenuItemModel.deleteOne({ _id: id });
  if (!r.deletedCount) throw new HttpError(404, 'That dish is no longer on the menu.');
  emit.menuChanged();
}

export async function createCategory(input: { name: { en: string; ne: string }; sort: number }) {
  const _id = await uniqueId(slug(input.name.en), CategoryModel);
  const c = out<Category>(await CategoryModel.create({ _id, ...input }));
  emit.menuChanged();
  return c;
}

export async function updateCategory(id: string, input: { name: { en: string; ne: string }; sort: number }) {
  const doc = await CategoryModel.findByIdAndUpdate(id, input, { returnDocument: 'after' });
  if (!doc) throw new HttpError(404, 'That category no longer exists.');
  emit.menuChanged();
  return out<Category>(doc);
}

export async function deleteCategory(id: string) {
  const n = await MenuItemModel.countDocuments({ categoryId: id });
  if (n) throw new HttpError(409, `Move or delete its ${n} dish${n === 1 ? '' : 'es'} first.`);
  await CategoryModel.deleteOne({ _id: id });
  emit.menuChanged();
}

/* ---------- Tables ---------- */

const newToken = (n: number) => `t${n}-${randomBytes(4).toString('hex')}`;

export async function listTables() {
  const [tables, open] = await Promise.all([TableModel.find().sort({ number: 1 }), SessionModel.find({ status: 'open' })]);
  const busy = new Set(open.map((s) => s.tableId));
  return tables.map((t) => ({ ...out<Table>(t), occupied: busy.has(t._id) }));
}

export async function addTable(number: number) {
  if (await TableModel.exists({ number })) throw new HttpError(409, `Table ${number} already exists.`);
  return out<Table>(await TableModel.create({ _id: `t${number}-${randomBytes(3).toString('hex')}`, number, token: newToken(number) }));
}

export async function deleteTable(id: string) {
  if (await SessionModel.exists({ tableId: id, status: 'open' })) throw new HttpError(409, 'Settle this table’s bill before removing it.');
  await TableModel.deleteOne({ _id: id });
}

/** A new token makes the old printed QR stop working (e.g. a code was photographed and misused). */
export async function rotateTableToken(id: string) {
  const t = await TableModel.findById(id);
  if (!t) throw new HttpError(404, 'That table no longer exists.');
  t.token = newToken(t.number!);
  await t.save();
  return out<Table>(t);
}

/* ---------- Reviews ---------- */

export async function listAllReviews(): Promise<OwnerReview[]> {
  const reviews = (await ReviewModel.find().sort({ createdAt: -1 }).limit(300)).map((r) => out<Review>(r));
  const [sessions, items] = await Promise.all([
    SessionModel.find({ _id: { $in: reviews.map((r) => r.sessionId) } }),
    MenuItemModel.find({ _id: { $in: reviews.flatMap((r) => (r.itemId ? [r.itemId] : [])) } }),
  ]);
  return reviews.map((r) => ({
    ...r,
    tableNumber: sessions.find((s) => s._id === r.sessionId)?.tableNumber ?? undefined,
    itemName: (() => {
      const it = items.find((m) => m._id === r.itemId);
      return it ? { en: it.name!.en, ne: it.name!.ne ?? '' } : undefined;
    })(),
  }));
}

export async function replyToReview(id: string, reply: string) {
  const doc = await ReviewModel.findById(id);
  if (!doc) throw new HttpError(404, 'That review no longer exists.');
  doc.ownerReply = reply || undefined;
  doc.ownerReplyAt = reply ? Date.now() : undefined;
  await doc.save();
  return out<Review>(doc);
}

/** Public reviews shown on a dish: never the private ones. */
export async function dishReviews(itemId: string): Promise<PublicReview[]> {
  const docs = await ReviewModel.find({ itemId, privateToManager: { $ne: true }, $or: [{ comment: { $nin: [null, ''] } }, { photo: { $nin: [null, ''] } }] })
    .sort({ createdAt: -1 })
    .limit(5);
  return docs.map((d) => {
    const r = out<Review>(d);
    return { id: r.id, rating: r.rating, comment: r.comment, photo: r.photo, ownerReply: r.ownerReply, createdAt: r.createdAt };
  });
}

/* ---------- Settings ---------- */

export async function updateSettings(input: Omit<Settings, never>) {
  await SettingsModel.findByIdAndUpdate('main', input, { upsert: true });
  emit.settingsChanged();
  const { id: _id, ...s } = await getSettings();
  return s as Settings;
}
