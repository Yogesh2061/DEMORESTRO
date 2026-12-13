import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  CALL_COOLDOWN_MS,
  ORDER_STATUSES,
  seedMenu,
  unitPrice,
  type CallReason,
  type CartLineInput,
  type Category,
  type MenuItem,
  type Order,
  type OrderStatus,
  type Review,
  type ReviewInput,
  type Settings,
  type Table,
  type TableSession,
  type WaiterCall,
} from '@demoresto/shared';
import { HttpError } from './errors';
import { emit } from './realtime';
import {
  CallModel,
  CategoryModel,
  MenuItemModel,
  OrderModel,
  ReviewModel,
  SessionModel,
  SettingsModel,
  TableModel,
  out,
} from './models';

export const UPLOAD_DIR = path.resolve(process.env.DATA_DIR ?? '.data', 'uploads');

async function openSession(sessionId: string) {
  const s = await SessionModel.findById(sessionId);
  if (!s || s.status !== 'open') throw new HttpError(410, 'Your table session has ended. Scan the QR code on your table again.');
  return out<TableSession>(s);
}

export async function getSettings() {
  const s = await SettingsModel.findById('main');
  if (!s) throw new HttpError(503, 'The restaurant is not set up yet.');
  return out<Settings & { id: string }>(s);
}

/* ---------- Guests ---------- */

export async function joinTable(token: string) {
  const t = await TableModel.findOne({ token });
  if (!t) throw new HttpError(404, 'This QR code is not linked to a table. Ask a staff member for help.');
  const table = out<Table>(t);
  // Every phone at the table shares one open session, so all rounds land on one bill.
  let s = await SessionModel.findOne({ tableId: table.id, status: 'open' });
  if (!s) s = await SessionModel.create({ tableId: table.id, tableNumber: table.number, openedAt: Date.now() });
  const { id: _settingsId, ...settings } = await getSettings();
  return { settings: settings as Settings, table, session: out<TableSession>(s) };
}

export async function getMenu() {
  const [categories, items] = await Promise.all([CategoryModel.find().sort({ sort: 1 }), MenuItemModel.find()]);
  return { categories: categories.map((c) => out<Category>(c)), items: items.map((m) => out<MenuItem>(m)) };
}

export async function listOrders(sessionId: string) {
  const orders = await OrderModel.find({ sessionId }).sort({ round: 1 });
  return orders.map((o) => out<Order>(o));
}

export async function placeOrder(sessionId: string, lines: CartLineInput[]) {
  const session = await openSession(sessionId);
  const items = new Map((await MenuItemModel.find({ _id: { $in: lines.map((l) => l.itemId) } })).map((m) => [m._id, out<MenuItem>(m)]));
  const orderLines = lines.map((l) => {
    const item = items.get(l.itemId);
    if (!item) throw new HttpError(409, 'An item in your cart is no longer on the menu. Remove it to continue.');
    if (item.soldOut) throw new HttpError(409, `${item.name.en} just sold out. Remove it to continue.`, { itemId: item.id });
    if (l.variantId && !item.variants.some((v) => v.id === l.variantId)) throw new HttpError(400, 'That portion is not available.');
    const variant = item.variants.find((v) => v.id === l.variantId) ?? item.variants[0];
    return {
      id: randomUUID(),
      itemId: item.id,
      name: item.name,
      variantLabel: variant?.label,
      addonLabels: item.addons.filter((a) => l.addonIds.includes(a.id)).map((a) => a.label),
      lessSpicy: item.allowLessSpicy && l.lessSpicy,
      qty: l.qty,
      note: l.note.trim(),
      // Prices always come from the database, never from the phone.
      unitPrice: unitPrice(item, l.variantId, l.addonIds),
    };
  });
  const now = Date.now();
  const round = (await OrderModel.countDocuments({ sessionId })) + 1;
  const doc = await OrderModel.create({
    sessionId,
    tableNumber: session.tableNumber,
    round,
    lines: orderLines,
    status: 'received',
    createdAt: now,
    statusTimes: { received: now },
  });
  const order = out<Order>(doc);
  emit.order(order);
  return order;
}

export async function latestCall(sessionId: string) {
  const c = await CallModel.findOne({ sessionId }).sort({ createdAt: -1 });
  return c ? out<WaiterCall>(c) : null;
}

export async function callWaiter(sessionId: string, reason: CallReason) {
  const session = await openSession(sessionId);
  const last = await latestCall(sessionId);
  if (last && Date.now() - last.createdAt < CALL_COOLDOWN_MS) {
    throw new HttpError(429, 'Please wait a moment before calling again.', { retryAt: last.createdAt + CALL_COOLDOWN_MS });
  }
  const call = out<WaiterCall>(await CallModel.create({ sessionId, tableNumber: session.tableNumber, reason, status: 'pending', createdAt: Date.now() }));
  emit.call(call);
  return call;
}

export async function listReviews(sessionId: string) {
  return (await ReviewModel.find({ sessionId })).map((r) => out<Review>(r));
}

export async function savePhoto(dataUrl: string): Promise<string> {
  if (dataUrl.startsWith('/uploads/')) return dataUrl;
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'Photos must be JPEG, PNG or WebP.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 2_500_000) throw new HttpError(413, 'That photo is too large.');
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  await writeFile(path.join(UPLOAD_DIR, name), buf);
  return `/uploads/${name}`;
}

export async function submitReviews(sessionId: string, inputs: ReviewInput[]) {
  // Guests often review after paying, so a settled table can still review for 6 hours.
  const session = await SessionModel.findById(sessionId);
  if (!session || (session.status === 'closed' && Date.now() - (session.closedAt ?? 0) > 6 * 3600_000)) {
    throw new HttpError(410, 'Reviews for this visit have closed.');
  }
  // Only dishes that were actually served at this table can be reviewed.
  const served = new Set(
    (await OrderModel.find({ sessionId, status: 'served' })).flatMap((o) => o.lines.map((l) => l.itemId)),
  );
  if (!served.size) throw new HttpError(403, 'Reviews open once your food has been served.');

  const created: Review[] = [];
  for (const input of inputs) {
    if (input.itemId && !served.has(input.itemId)) continue;
    await ReviewModel.deleteOne({ sessionId, itemId: input.itemId ?? null });
    const photo = input.photo ? await savePhoto(input.photo) : undefined;
    const review = out<Review>(await ReviewModel.create({ sessionId, ...input, photo, createdAt: Date.now() }));
    created.push(review);
    emit.review(review);
    if (input.itemId) await refreshRating(input.itemId);
  }
  return created;
}

/** Recomputes a dish's public rating: its seeded history plus every non-private review. */
async function refreshRating(itemId: string) {
  const item = await MenuItemModel.findById(itemId);
  if (!item) return;
  const reviews = await ReviewModel.find({ itemId, privateToManager: { $ne: true } });
  const base = seedBase.get(itemId) ?? { avg: 0, count: 0 };
  const sum = base.avg * base.count + reviews.reduce((s, r) => s + (r.rating ?? 0), 0);
  const count = base.count + reviews.length;
  item.ratingAvg = count ? Math.round((sum / count) * 10) / 10 : 0;
  item.ratingCount = count;
  await item.save();
  emit.menu(itemId, { ratingAvg: item.ratingAvg, ratingCount: item.ratingCount });
}

// The demo menu ships with historical ratings; reviews are added on top of them.
const seedBase = new Map(seedMenu.map((m) => [m.id, { avg: m.ratingAvg, count: m.ratingCount }]));

/* ---------- Staff ---------- */

export async function activeOrders() {
  const since = Date.now() - 12 * 3600_000;
  const orders = await OrderModel.find({ $or: [{ status: { $ne: 'served' } }, { createdAt: { $gte: since } }] }).sort({ createdAt: 1 });
  return orders.map((o) => out<Order>(o));
}

export async function setOrderStatus(orderId: string, status: OrderStatus) {
  const doc = await OrderModel.findById(orderId);
  if (!doc) throw new HttpError(404, 'That order no longer exists.');
  const from = ORDER_STATUSES.indexOf(doc.status as OrderStatus);
  const to = ORDER_STATUSES.indexOf(status);
  // One step forward, or one step back to undo a mis-tap.
  if (Math.abs(to - from) !== 1) throw new HttpError(409, `This order is already ${doc.status}.`);
  doc.status = status;
  doc.set(`statusTimes.${status}`, Date.now());
  await doc.save();
  const order = out<Order>(doc);
  emit.order(order);
  return order;
}

export async function setSoldOut(itemId: string, soldOut: boolean) {
  const item = await MenuItemModel.findByIdAndUpdate(itemId, { soldOut }, { returnDocument: 'after' });
  if (!item) throw new HttpError(404, 'That dish is not on the menu.');
  emit.menu(itemId, { soldOut });
  return out<MenuItem>(item);
}

export async function activeCalls() {
  const since = Date.now() - 3 * 3600_000;
  return (await CallModel.find({ $or: [{ status: { $ne: 'done' } }, { createdAt: { $gte: since } }] }).sort({ createdAt: 1 })).map((c) => out<WaiterCall>(c));
}

export async function updateCall(callId: string, status: 'accepted' | 'done', by: string) {
  const doc = await CallModel.findById(callId);
  if (!doc) throw new HttpError(404, 'That request no longer exists.');
  if (status === 'accepted') {
    if (doc.status !== 'pending') throw new HttpError(409, `${doc.acceptedBy ?? 'Someone'} is already on it.`);
    doc.acceptedAt = Date.now();
    doc.acceptedBy = by;
  }
  doc.status = status;
  await doc.save();
  const call = out<WaiterCall>(doc);
  emit.call(call);
  return call;
}

export async function staffSnapshot() {
  const [orders, calls, menu] = await Promise.all([activeOrders(), activeCalls(), getMenu()]);
  return { orders, calls, menu };
}
