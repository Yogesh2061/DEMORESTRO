import { z } from 'zod';
import { CALL_REASONS, ORDER_STATUSES } from './types';

export const cartLineSchema = z.object({
  itemId: z.string().min(1).max(80),
  variantId: z.string().max(40).optional(),
  addonIds: z.array(z.string().max(40)).max(10),
  lessSpicy: z.boolean(),
  qty: z.number().int().min(1).max(20),
  note: z.string().max(140),
});

export const placeOrderSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(40),
});

export const callWaiterSchema = z.object({
  reason: z.enum(CALL_REASONS),
});

export const reviewInputSchema = z.object({
  itemId: z.string().max(80).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(600).optional(),
  /** data:image/jpeg;base64,... from the phone, or an existing /uploads URL */
  photo: z.string().max(2_000_000).optional(),
  privateToManager: z.boolean(),
});

export const submitReviewsSchema = z.object({
  reviews: z.array(reviewInputSchema).min(1).max(40),
});

export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

export const soldOutSchema = z.object({
  soldOut: z.boolean(),
});

export const callUpdateSchema = z.object({
  status: z.enum(['accepted', 'done']),
  by: z.string().min(1).max(40).optional(),
});

export const staffLoginSchema = z.object({
  role: z.enum(['kitchen', 'waiter', 'owner']),
  pin: z.string().regex(/^\d{4,6}$/),
  name: z.string().max(40).optional(),
});

export type StaffRole = z.infer<typeof staffLoginSchema>['role'];

/* ---------- Owner ---------- */

const name = z.object({ en: z.string().trim().min(1, 'Add an English name').max(120), ne: z.string().trim().max(120) });
const longText = z.object({ en: z.string().trim().max(400), ne: z.string().trim().max(400) });
const money = z.number().int().min(0).max(100_000_000);
const optionRow = z.object({ id: z.string().trim().min(1).max(40), label: name, price: money });

export const menuItemInputSchema = z.object({
  categoryId: z.string().min(1).max(80),
  name,
  desc: longText,
  photo: z.string().max(300),
  price: money,
  variants: z.array(optionRow).max(6),
  addons: z.array(optionRow).max(10),
  isVeg: z.boolean(),
  spiceLevel: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  allowLessSpicy: z.boolean(),
  popular: z.boolean(),
  soldOut: z.boolean(),
});
export type MenuItemInput = z.infer<typeof menuItemInputSchema>;

export const categoryInputSchema = z.object({ name, sort: z.number().int().min(0).max(999) });

export const settingsInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  tagline: longText,
  logo: z.string().max(300).optional(),
  address: z.string().trim().max(120),
  phone: z.string().trim().max(40),
  pan: z.string().trim().max(20).optional(),
  wifi: z.object({
    ssid: z.string().trim().min(1, 'Add the Wi-Fi name').max(32),
    password: z.string().max(63),
    security: z.enum(['WPA', 'WEP', 'nopass']),
    hidden: z.boolean().optional(),
  }),
  serviceChargePct: z.number().min(0).max(30),
  vatPct: z.number().min(0).max(30),
  vatOnServiceCharge: z.boolean(),
  payments: z
    .array(
      z.object({
        id: z.enum(['fonepay', 'khalti', 'esewa']),
        label: z.string().trim().min(1).max(30),
        qrImage: z.string().max(300).optional(),
        qrPayload: z.string().max(500).optional(),
        enabled: z.boolean(),
      }),
    )
    .max(3),
});

export const tableInputSchema = z.object({ number: z.number().int().min(1).max(999) });
export const closeSessionSchema = z.object({ paidVia: z.enum(['cash', 'card', 'fonepay', 'khalti', 'esewa']) });
export const replySchema = z.object({ reply: z.string().trim().max(600) });
export const pinChangeSchema = z.object({ role: z.enum(['kitchen', 'waiter', 'owner']), pin: z.string().regex(/^\d{4}$/, 'PINs are 4 digits') });
export const uploadSchema = z.object({ dataUrl: z.string().max(4_000_000) });

/* ---------- Online payments ---------- */

export const startPaymentSchema = z.object({
  provider: z.enum(['khalti', 'esewa']),
  /** Paisa: the whole amount still due, or one person's share. */
  amount: z.number().int().min(100).max(100_000_000),
  /** Where the guest's browser should come back to, e.g. http://192.168.1.5:5173 */
  returnBase: z.url({ protocol: /^https?$/ }).max(200),
});
export const khaltiConfirmSchema = z.object({ pidx: z.string().min(4).max(64) });
export const esewaConfirmSchema = z.object({ data: z.string().min(10).max(4000) });
