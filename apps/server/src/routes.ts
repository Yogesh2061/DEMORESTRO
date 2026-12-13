import { Router, type Request } from 'express';
import { lanAddresses } from './lan';
import {
  callUpdateSchema,
  callWaiterSchema,
  orderStatusSchema,
  placeOrderSchema,
  soldOutSchema,
  staffLoginSchema,
  submitReviewsSchema,
  categoryInputSchema,
  closeSessionSchema,
  menuItemInputSchema,
  pinChangeSchema,
  replySchema,
  settingsInputSchema,
  tableInputSchema,
  uploadSchema,
  startPaymentSchema,
  khaltiConfirmSchema,
  esewaConfirmSchema,
} from '@demoresto/shared';
import * as pay from './payments';
import * as owner from './owner';
import { COOKIE, readStaff, requireStaff, setPin, signStaff, staffOf, verifyPin } from './auth';
import { HttpError } from './errors';
import * as svc from './services';
import { seed } from './seed';

export const api = Router();
const sid = (req: Request) => String(req.params.sid);

/* Guests: no login; the session id from joining the table is the key. */
api.post('/tables/:token/join', async (req, res) => res.json(await svc.joinTable(String(req.params.token))));
api.get('/menu', async (_req, res) => res.json(await svc.getMenu()));
api.get('/menu/:id/reviews', async (req, res) => res.json(await owner.dishReviews(String(req.params.id))));
api.get('/settings', async (_req, res) => {
  const { id: _id, ...s } = await svc.getSettings();
  res.json(s);
});
api.get('/sessions/:sid/orders', async (req, res) => res.json(await svc.listOrders(sid(req))));
api.post('/sessions/:sid/orders', async (req, res) => {
  const { lines } = placeOrderSchema.parse(req.body);
  res.status(201).json(await svc.placeOrder(sid(req), lines));
});
api.get('/sessions/:sid/calls/latest', async (req, res) => res.json(await svc.latestCall(sid(req))));
api.post('/sessions/:sid/calls', async (req, res) => {
  const { reason } = callWaiterSchema.parse(req.body);
  res.status(201).json(await svc.callWaiter(sid(req), reason));
});
api.get('/sessions/:sid/reviews', async (req, res) => res.json(await svc.listReviews(sid(req))));
api.post('/sessions/:sid/reviews', async (req, res) => {
  const { reviews } = submitReviewsSchema.parse(req.body);
  res.status(201).json(await svc.submitReviews(sid(req), reviews));
});

/* Online payments (Khalti / eSewa). Guests start them; the server confirms with the provider. */
api.get('/payments/options', (_req, res) => res.json(pay.paymentOptions()));
api.get('/sessions/:sid/payments', async (req, res) => res.json(await pay.listPayments(sid(req))));
api.post('/sessions/:sid/payments', async (req, res) => res.status(201).json(await pay.startPayment(sid(req), startPaymentSchema.parse(req.body))));
api.post('/payments/khalti/confirm', async (req, res) => res.json(await pay.confirmKhalti(khaltiConfirmSchema.parse(req.body).pidx)));
api.post('/payments/esewa/confirm', async (req, res) => res.json(await pay.confirmEsewa(esewaConfirmSchema.parse(req.body).data)));

/* Staff */
/** 4-digit PINs are guessable, so each device gets 8 wrong tries per 5 minutes. */
const failures = new Map<string, { n: number; until: number }>();
api.post('/staff/login', async (req, res) => {
  const { role, pin, name } = staffLoginSchema.parse(req.body);
  const key = `${req.ip}:${role}`;
  const f = failures.get(key);
  if (f && f.n >= 8 && Date.now() < f.until) throw new HttpError(429, 'Too many wrong PINs. Wait 5 minutes and try again.');
  if (!(await verifyPin(role, pin))) {
    const next = f && Date.now() < f.until ? f.n + 1 : 1;
    failures.set(key, { n: next, until: Date.now() + 5 * 60_000 });
    throw new HttpError(401, 'That PIN is not right. Try again.');
  }
  failures.delete(key);
  const staff = { role, name: name?.trim() || { kitchen: 'Kitchen', waiter: 'Waiter', owner: 'Owner' }[role] };
  res.cookie(COOKIE, signStaff(staff), { httpOnly: true, sameSite: 'lax', maxAge: 16 * 3600_000 });
  res.json(staff);
});
api.post('/staff/logout', (_req, res) => {
  res.clearCookie(COOKIE);
  res.status(204).end();
});
api.get('/staff/me', (req, res) => res.json(readStaff(req.headers.cookie)));

api.get('/staff/snapshot', requireStaff('kitchen', 'waiter'), async (_req, res) => res.json(await svc.staffSnapshot()));
api.patch('/staff/orders/:id', requireStaff('kitchen', 'waiter'), async (req, res) => {
  const { status } = orderStatusSchema.parse(req.body);
  res.json(await svc.setOrderStatus(String(req.params.id), status));
});
api.patch('/staff/menu/:id', requireStaff('kitchen'), async (req, res) => {
  const { soldOut } = soldOutSchema.parse(req.body);
  res.json(await svc.setSoldOut(String(req.params.id), soldOut));
});
api.patch('/staff/calls/:id', requireStaff('waiter'), async (req, res) => {
  const { status } = callUpdateSchema.parse(req.body);
  res.json(await svc.updateCall(String(req.params.id), status, staffOf(res).name));
});

/* Owner (requireStaff() with no roles = owner only) */
const own = requireStaff();
const id = (req: Request) => String(req.params.id);
api.get('/owner/today', own, async (_req, res) => res.json(await owner.todayStats()));
api.get('/owner/live', own, async (_req, res) => res.json(await owner.liveTables()));
api.get('/owner/sales', own, async (req, res) => res.json(await owner.sales(Math.min(60, Math.max(7, Number(req.query.days) || 14)))));
api.post('/owner/sessions/:id/close', own, async (req, res) => {
  const { paidVia } = closeSessionSchema.parse(req.body);
  res.json(await owner.closeSession(id(req), paidVia));
});
api.post('/owner/menu', own, async (req, res) => res.status(201).json(await owner.createItem(menuItemInputSchema.parse(req.body))));
api.put('/owner/menu/:id', own, async (req, res) => res.json(await owner.updateItem(id(req), menuItemInputSchema.parse(req.body))));
api.delete('/owner/menu/:id', own, async (req, res) => {
  await owner.deleteItem(id(req));
  res.status(204).end();
});
api.post('/owner/categories', own, async (req, res) => res.status(201).json(await owner.createCategory(categoryInputSchema.parse(req.body))));
api.put('/owner/categories/:id', own, async (req, res) => res.json(await owner.updateCategory(id(req), categoryInputSchema.parse(req.body))));
api.delete('/owner/categories/:id', own, async (req, res) => {
  await owner.deleteCategory(id(req));
  res.status(204).end();
});
/** The laptop's addresses on the local network, so printed table QRs point somewhere phones can reach. */
api.get('/owner/network', own, (_req, res) => {
  res.json({ ips: lanAddresses() });
});
api.get('/owner/tables', own, async (_req, res) => res.json(await owner.listTables()));
api.post('/owner/tables', own, async (req, res) => res.status(201).json(await owner.addTable(tableInputSchema.parse(req.body).number)));
api.delete('/owner/tables/:id', own, async (req, res) => {
  await owner.deleteTable(id(req));
  res.status(204).end();
});
api.post('/owner/tables/:id/rotate', own, async (req, res) => res.json(await owner.rotateTableToken(id(req))));
api.get('/owner/reviews', own, async (_req, res) => res.json(await owner.listAllReviews()));
api.put('/owner/reviews/:id/reply', own, async (req, res) => res.json(await owner.replyToReview(id(req), replySchema.parse(req.body).reply)));
api.put('/owner/settings', own, async (req, res) => res.json(await owner.updateSettings(settingsInputSchema.parse(req.body))));
api.put('/owner/pins', own, async (req, res) => {
  const { role, pin } = pinChangeSchema.parse(req.body);
  await setPin(role, pin);
  res.status(204).end();
});
api.post('/owner/uploads', own, async (req, res) => res.status(201).json({ url: await svc.savePhoto(uploadSchema.parse(req.body).dataUrl) }));

/* Demo only: wipe sessions, orders, calls and reviews, and reload the menu. */
api.post('/demo/reset', async (_req, res) => {
  // A real restaurant sets DEMO=0 so nobody on the Wi-Fi can wipe the data.
  if (process.env.DEMO === '0') throw new HttpError(404, 'Not found.');
  await seed({ reset: true });
  res.status(204).end();
});

api.use((_req, _res, next) => next(new HttpError(404, 'Not found.')));
