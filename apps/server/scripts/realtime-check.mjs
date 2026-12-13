// End-to-end check of the live flow: a guest phone and the kitchen/waiter screens over Socket.io.
// Usage: node apps/server/scripts/realtime-check.mjs [http://localhost:4000]
import { io } from 'socket.io-client';

const BASE = process.argv[2] ?? 'http://localhost:4000';
const api = async (method, path, body, cookie) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie')?.split(';')[0] };
};
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) process.exitCode = 1;
};
const next = (socket, event, pred = () => true) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), 3000);
    const h = (p) => pred(p) && (clearTimeout(t), socket.off(event, h), resolve(p));
    socket.on(event, h);
  });

await api('POST', '/demo/reset');
const { body: joined } = await api('POST', '/tables/demo-table-4/join');
const sid = joined.session.id;
ok(joined.table.number === 4 && joined.settings.vatPct === 13, 'guest joins table 4 and gets settings');
const again = await api('POST', '/tables/demo-table-4/join');
ok(again.body.session.id === sid, 'a second phone at the same table joins the same session');

const kitchenLogin = await api('POST', '/staff/login', { role: 'kitchen', pin: '1111' });
const waiterLogin = await api('POST', '/staff/login', { role: 'waiter', pin: '2222', name: 'Sita' });
ok(kitchenLogin.status === 200 && waiterLogin.status === 200, 'kitchen and waiter log in with PINs');

const guest = io(BASE, { transports: ['websocket'] });
const kitchen = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: kitchenLogin.cookie } });
const waiter = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: waiterLogin.cookie } });
ok(await guest.emitWithAck('join:session', sid), 'guest socket joins its session room');
ok((await kitchen.emitWithAck('join:staff')) === 'kitchen', 'kitchen socket joins the kitchen room');
ok((await waiter.emitWithAck('join:staff')) === 'waiter', 'waiter socket joins the waiters room');
ok((await guest.emitWithAck('join:session', 'not-a-session')) === false, 'unknown session ids are refused');

const kitchenSees = next(kitchen, 'order');
const placed = await api('POST', `/sessions/${sid}/orders`, {
  lines: [{ itemId: 'jhol-momo', addonIds: ['cheese'], lessSpicy: false, qty: 2, note: 'extra hot', unitPrice: 1 }],
});
ok(placed.status === 201 && placed.body.lines[0].unitPrice === 40000, 'order priced on the server (340 + 60 cheese), client price ignored');
ok((await kitchenSees).id === placed.body.id, 'kitchen receives the new order instantly');
ok(!JSON.stringify(placed.body).includes('"_id"'), 'responses use id only (no internal _id fields)');

for (const status of ['preparing', 'ready']) {
  const guestSees = next(guest, 'order', (o) => o.status === status);
  const r = await api('PATCH', `/staff/orders/${placed.body.id}`, { status }, kitchenLogin.cookie);
  ok(r.status === 200 && (await guestSees).status === status, `kitchen marks ${status}; guest tracker updates live`);
}
const skip = await api('PATCH', `/staff/orders/${placed.body.id}`, { status: 'received' }, kitchenLogin.cookie);
ok(skip.status === 409, 'skipping backwards two steps is refused');
const served = await api('PATCH', `/staff/orders/${placed.body.id}`, { status: 'served' }, waiterLogin.cookie);
ok(served.status === 200, 'waiter marks served');

const waiterSees = next(waiter, 'call');
const call = await api('POST', `/sessions/${sid}/calls`, { reason: 'bill' });
ok((await waiterSees).reason === 'bill', 'waiter screen receives the call instantly');
const guestCall = next(guest, 'call', (c) => c.status === 'accepted');
await api('PATCH', `/staff/calls/${call.body.id}`, { status: 'accepted' }, waiterLogin.cookie);
ok((await guestCall).acceptedBy === 'Sita', 'guest sees "Sita is coming"');
const dup = await api('PATCH', `/staff/calls/${call.body.id}`, { status: 'accepted' }, waiterLogin.cookie);
ok(dup.status === 409, 'a second waiter cannot accept the same call');
const forbidden = await api('PATCH', '/staff/menu/jhol-momo', { soldOut: true }, waiterLogin.cookie);
ok(forbidden.status === 403, 'waiters cannot change sold-out (kitchen only)');

const menuEvt = next(guest, 'menu', (e) => e.itemId === 'jhol-momo');
await api('PATCH', '/staff/menu/jhol-momo', { soldOut: true }, kitchenLogin.cookie);
ok((await menuEvt).patch.soldOut === true, 'sold-out toggle reaches the guest menu live');
const blocked = await api('POST', `/sessions/${sid}/orders`, { lines: [{ itemId: 'jhol-momo', addonIds: [], lessSpicy: false, qty: 1, note: '' }] });
ok(blocked.status === 409, 'sold-out dish cannot be ordered');
await api('PATCH', '/staff/menu/jhol-momo', { soldOut: false }, kitchenLogin.cookie);

const notServed = await api('POST', `/sessions/${sid}/reviews`, { reviews: [{ itemId: 'masala-chiya', rating: 5, privateToManager: false }] });
ok(notServed.status === 201 && notServed.body.length === 0, 'cannot review a dish that was not served');
const ratingEvt = next(guest, 'menu', (e) => e.itemId === 'jhol-momo' && e.patch.ratingCount);
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const rev = await api('POST', `/sessions/${sid}/reviews`, { reviews: [{ itemId: 'jhol-momo', rating: 5, comment: 'Perfect jhol', photo: pixel, privateToManager: false }, { rating: 4, privateToManager: false }] });
ok(rev.status === 201 && rev.body.length === 2 && rev.body[0].photo.startsWith('/uploads/'), 'served dish + overall review saved, photo stored as a file');
ok((await ratingEvt).patch.ratingCount === 403, 'public rating updates the menu (402 -> 403 ratings)');
const photo = await fetch(`${BASE}${rev.body[0].photo}`);
ok(photo.status === 200, 'review photo is served from /uploads');

const latest = await api('GET', `/sessions/${sid}/orders`);
ok(latest.body.length === 1 && latest.body[0].status === 'served', 'order history for the bill');

guest.close();
kitchen.close();
waiter.close();
