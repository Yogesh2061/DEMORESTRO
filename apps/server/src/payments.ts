import { createHmac, timingSafeEqual } from 'node:crypto';
import { computeBill, type OnlinePayment, type OnlineProvider, type PaymentOptions, type PaymentResult, type PaymentStart } from '@demoresto/shared';
import { OrderModel, PaymentModel, SessionModel, TableModel, out } from './models';
import { HttpError } from './errors';
import { emit } from './realtime';
import { getSettings } from './services';
import { closeSession } from './owner';

/**
 * Online checkout with Khalti (ePayment / KPG-2) and eSewa (ePay v2).
 *
 * Both run against the providers' test (sandbox) systems unless PAYMENTS_MODE=live.
 * eSewa's test merchant (EPAYTEST) and its key are public, so eSewa works with no setup.
 * Khalti needs a free sandbox merchant account: put its secret key in KHALTI_SECRET_KEY.
 *
 * The guest's browser is sent to the provider and back. The server never trusts the
 * redirect alone: it always asks the provider (lookup / status check) before marking a payment paid.
 */

/** eSewa's published UAT key for the EPAYTEST merchant (from developer.esewa.com.np). */
const ESEWA_TEST_SECRET = '8gBm/:&EnhH.1/q';

// Read lazily: index.ts loads .env after imports are evaluated.
function cfg() {
  const env = process.env;
  const live = env.PAYMENTS_MODE === 'live';
  return {
    live,
    khaltiBase: env.KHALTI_BASE_URL ?? (live ? 'https://khalti.com/api/v2' : 'https://dev.khalti.com/api/v2'),
    khaltiKey: env.KHALTI_SECRET_KEY?.trim() || undefined,
    esewaForm: env.ESEWA_FORM_URL ?? (live ? 'https://epay.esewa.com.np/api/epay/main/v2/form' : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form'),
    esewaStatus: env.ESEWA_STATUS_URL ?? (live ? 'https://esewa.com.np/api/epay/transaction/status/' : 'https://rc.esewa.com.np/api/epay/transaction/status/'),
    esewaCode: env.ESEWA_PRODUCT_CODE?.trim() || (live ? undefined : 'EPAYTEST'),
    esewaSecret: env.ESEWA_SECRET_KEY || (live ? undefined : ESEWA_TEST_SECRET),
    off: env.PAYMENTS === 'off',
  };
}

export function paymentOptions(): PaymentOptions {
  const c = cfg();
  return { khalti: !c.off && !!c.khaltiKey, esewa: !c.off && !!(c.esewaCode && c.esewaSecret), sandbox: !c.live };
}

/** HMAC-SHA256, base64: eSewa's request and response signature. */
export function esewaSign(message: string, secret: string) {
  return createHmac('sha256', secret).update(message).digest('base64');
}

/** "total_amount=110,transaction_uuid=ab-1,product_code=EPAYTEST" for the given signed field names. */
export function esewaMessage(fields: Record<string, unknown>, signedFieldNames: string) {
  return signedFieldNames
    .split(',')
    .map((k) => `${k}=${fields[k] ?? ''}`)
    .join(',');
}

/** Paisa → the rupee string eSewa receives: "250" or "894.96". */
const rupees = (paisa: number) => (paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2));
/** eSewa answers amounts like "1,000.0" or 100.0: back to paisa. */
const toPaisa = (v: unknown) => Math.round(Number(String(v).replace(/,/g, '')) * 100);

async function billState(sessionId: string) {
  const session = await SessionModel.findById(sessionId);
  if (!session) throw new HttpError(404, 'This table session no longer exists. Scan the table QR again.');
  const [settings, orders, paid] = await Promise.all([getSettings(), OrderModel.find({ sessionId }), PaymentModel.find({ sessionId, status: 'paid' })]);
  const total = computeBill(orders.flatMap((o) => o.lines.map((l) => ({ unitPrice: l.unitPrice ?? 0, qty: l.qty ?? 0 }))), settings).total;
  const paidSum = paid.reduce((s, p) => s + (p.amount ?? 0), 0);
  return { session, settings, total, paid: paidSum, due: Math.max(0, total - paidSum) };
}

export async function listPayments(sessionId: string) {
  return (await PaymentModel.find({ sessionId, status: 'paid' }).sort({ paidAt: 1 })).map((p) => out<OnlinePayment>(p));
}

async function call(url: string, init: RequestInit, who: string) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new HttpError(502, `Couldn't reach ${who}. Online payment needs an internet connection; you can still pay at the counter.`);
  }
}

export async function startPayment(sessionId: string, input: { provider: OnlineProvider; amount: number; returnBase: string }): Promise<PaymentStart> {
  const c = cfg();
  const opts = paymentOptions();
  if (!opts[input.provider]) throw new HttpError(400, `${input.provider === 'khalti' ? 'Khalti' : 'eSewa'} online payment is not set up at this restaurant.`);

  const { session, settings, due } = await billState(sessionId);
  if (session.status !== 'open') throw new HttpError(409, 'This bill is already settled.');
  if (due <= 0) throw new HttpError(409, 'Nothing is left to pay at this table.');
  if (input.amount > due) throw new HttpError(400, `That is more than the Rs ${rupees(due)} still to pay.`);
  if (input.provider === 'khalti' && input.amount < 1000) throw new HttpError(400, 'Khalti payments start at Rs 10.');

  const table = await TableModel.findById(session.tableId);
  if (!table) throw new HttpError(404, 'This table no longer exists.');
  const origin = new URL(input.returnBase).origin;
  const back = `${origin}/t/${table.token}/paid/${input.provider}`;
  const name = `${settings.name} · Table ${session.tableNumber}`;

  const payment = await PaymentModel.create({
    sessionId,
    tableNumber: session.tableNumber,
    provider: input.provider,
    amount: input.amount,
    status: 'pending',
    createdAt: Date.now(),
  });

  if (input.provider === 'khalti') {
    const res = await call(
      `${c.khaltiBase}/epayment/initiate/`,
      {
        method: 'POST',
        headers: { Authorization: `Key ${c.khaltiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          return_url: back,
          website_url: origin,
          amount: input.amount,
          purchase_order_id: payment.id,
          purchase_order_name: name,
        }),
      },
      'Khalti',
    );
    const body = (await res.json().catch(() => ({}))) as { pidx?: string; payment_url?: string; detail?: string };
    if (res.status === 401) throw new HttpError(502, 'Khalti did not accept the merchant key. Check KHALTI_SECRET_KEY on the server.');
    if (!res.ok || !body.pidx || !body.payment_url) throw new HttpError(502, `Khalti could not start the payment${body.detail ? `: ${body.detail}` : '.'}`);
    payment.pidx = body.pidx;
    await payment.save();
    return { kind: 'redirect', url: body.payment_url, paymentId: payment.id };
  }

  // eSewa: the browser posts a signed form to eSewa.
  const total = rupees(input.amount);
  const fields: Record<string, string> = {
    amount: total,
    tax_amount: '0',
    total_amount: total,
    transaction_uuid: payment.id,
    product_code: c.esewaCode!,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: back,
    failure_url: `${back}?failed=1`,
    signed_field_names: 'total_amount,transaction_uuid,product_code',
  };
  fields.signature = esewaSign(esewaMessage(fields, fields.signed_field_names), c.esewaSecret!);
  payment.esewaAmount = total;
  await payment.save();
  return { kind: 'form', action: c.esewaForm, fields, paymentId: payment.id };
}

/** Marks a payment paid (once), tells the table and the owner, and settles the table when nothing is left. */
async function markPaid(id: string, provider: OnlineProvider, ref: string | undefined): Promise<PaymentResult> {
  const doc = await PaymentModel.findOneAndUpdate({ _id: id, status: { $ne: 'paid' } }, { status: 'paid', ref, paidAt: Date.now() }, { returnDocument: 'after' });
  const payment = out<OnlinePayment>(doc ?? (await PaymentModel.findById(id))!);
  const state = await billState(payment.sessionId);
  if (doc) {
    emit.payment(payment);
    if (state.due <= 0 && state.session.status === 'open') {
      await closeSession(payment.sessionId, provider).catch(() => undefined); // another share may have closed it a moment ago
    }
  }
  return { payment, due: state.due };
}

async function result(id: string): Promise<PaymentResult> {
  const p = await PaymentModel.findById(id);
  if (!p) throw new HttpError(404, 'We could not find that payment.');
  const payment = out<OnlinePayment>(p);
  return { payment, due: (await billState(payment.sessionId)).due };
}

export async function confirmKhalti(pidx: string): Promise<PaymentResult> {
  const c = cfg();
  const p = await PaymentModel.findOne({ pidx });
  if (!p) throw new HttpError(404, 'We could not find that Khalti payment.');
  if (p.status === 'paid') return result(p.id);

  const res = await call(
    `${c.khaltiBase}/epayment/lookup/`,
    { method: 'POST', headers: { Authorization: `Key ${c.khaltiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ pidx }) },
    'Khalti',
  );
  // Khalti answers 400 for expired or cancelled payments, with the status in the body.
  const body = (await res.json().catch(() => ({}))) as { status?: string; total_amount?: number; transaction_id?: string | null };
  if (body.status === 'Completed' && body.total_amount === p.amount) return markPaid(p.id, 'khalti', body.transaction_id ?? undefined);
  if (body.status === 'Pending' || body.status === 'Initiated' || !body.status) return result(p.id);
  if (p.status === 'pending') await PaymentModel.updateOne({ _id: p.id }, { status: 'failed' });
  return result(p.id);
}

export async function confirmEsewa(data: string): Promise<PaymentResult> {
  const c = cfg();
  let resp: Record<string, string>;
  try {
    resp = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
  } catch {
    throw new HttpError(400, 'This eSewa response could not be read.');
  }
  // 1. The response must be signed with our secret.
  const names = String(resp.signed_field_names ?? '');
  const expected = Buffer.from(esewaSign(esewaMessage(resp, names), c.esewaSecret ?? ''));
  const given = Buffer.from(String(resp.signature ?? ''));
  if (!names || expected.length !== given.length || !timingSafeEqual(expected, given)) throw new HttpError(400, 'This payment response was not signed by eSewa.');

  const p = await PaymentModel.findById(String(resp.transaction_uuid));
  if (!p) throw new HttpError(404, 'We could not find that eSewa payment.');
  if (p.status === 'paid') return result(p.id);

  // 2. Ask eSewa directly before trusting it.
  const q = new URLSearchParams({ product_code: c.esewaCode ?? '', total_amount: p.esewaAmount ?? rupees(p.amount ?? 0), transaction_uuid: p.id });
  const res = await call(`${c.esewaStatus}?${q}`, { headers: { Accept: 'application/json' } }, 'eSewa');
  const body = (await res.json().catch(() => ({}))) as { status?: string; total_amount?: unknown; ref_id?: string | null };
  if (body.status === 'COMPLETE' && toPaisa(body.total_amount) === p.amount) return markPaid(p.id, 'esewa', body.ref_id ?? resp.transaction_code);
  if (body.status === 'PENDING' || body.status === 'AMBIGUOUS' || !body.status) return result(p.id);
  await PaymentModel.updateOne({ _id: p.id, status: 'pending' }, { status: 'failed' });
  return result(p.id);
}
