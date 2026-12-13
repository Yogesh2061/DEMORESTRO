import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import type {
  Category,
  OnlinePayment,
  MenuItem,
  Order,
  Review,
  Settings,
  Table,
  TableSession,
  WaiterCall,
} from '@demoresto/shared';

/**
 * Documents use string ids (`_id`) and are serialised as `{ id, ... }` to match the shared types,
 * so the web client gets exactly what the mock used to give it.
 */
const opts = {
  versionKey: false,
  toJSON: {
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      ret.id = ret._id;
      delete ret._id;
      return ret;
    },
  },
} as const;

const text = new Schema({ en: { type: String, required: true }, ne: { type: String, default: '' } }, { _id: false });
/** Descriptions and taglines may be left empty in either language. */
const optText = new Schema({ en: { type: String, default: '' }, ne: { type: String, default: '' } }, { _id: false });
const uuid = { type: String, default: () => randomUUID() };

type WithStringId<T> = Omit<T, 'id'> & { _id: string };

const SettingsSchema = new Schema<WithStringId<Settings>>(
  {
    _id: { type: String, default: 'main' },
    name: String,
    tagline: optText,
    logo: String,
    address: String,
    phone: String,
    pan: String,
    wifi: { ssid: String, password: String, security: { type: String, enum: ['WPA', 'WEP', 'nopass'] }, hidden: Boolean },
    serviceChargePct: { type: Number, min: 0, max: 30 },
    vatPct: { type: Number, min: 0, max: 30 },
    vatOnServiceCharge: Boolean,
    payments: [{ _id: false, id: String, label: String, qrImage: String, qrPayload: String, enabled: Boolean }],
  },
  opts,
);

const TableSchema = new Schema<WithStringId<Table>>(
  { _id: String, number: { type: Number, unique: true }, token: { type: String, unique: true } },
  opts,
);

const CategorySchema = new Schema<WithStringId<Category>>({ _id: String, name: text, sort: Number }, opts);

const MenuItemSchema = new Schema<WithStringId<MenuItem>>(
  {
    _id: String,
    categoryId: { type: String, index: true },
    name: text,
    desc: optText,
    photo: String,
    price: Number,
    variants: [{ _id: false, id: String, label: text, price: Number }],
    addons: [{ _id: false, id: String, label: text, price: Number }],
    isVeg: Boolean,
    spiceLevel: Number,
    allowLessSpicy: Boolean,
    popular: Boolean,
    soldOut: Boolean,
    ratingAvg: Number,
    ratingCount: Number,
  },
  opts,
);

const SessionSchema = new Schema<WithStringId<TableSession>>(
  {
    _id: uuid,
    tableId: { type: String, index: true },
    tableNumber: Number,
    openedAt: Number,
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    closedAt: { type: Number, index: true },
    paidVia: String,
    total: Number,
  },
  opts,
);

const OrderSchema = new Schema<WithStringId<Order>>(
  {
    _id: uuid,
    sessionId: { type: String, index: true },
    tableNumber: Number,
    round: Number,
    lines: [
      {
        _id: false,
        id: String,
        itemId: String,
        name: text,
        variantLabel: { type: text, required: false, default: undefined },
        addonLabels: [text],
        lessSpicy: Boolean,
        qty: Number,
        note: String,
        unitPrice: Number,
      },
    ],
    status: { type: String, enum: ['received', 'preparing', 'ready', 'served'], index: true },
    createdAt: Number,
    statusTimes: { received: Number, preparing: Number, ready: Number, served: Number },
  },
  opts,
);

const CallSchema = new Schema<WithStringId<WaiterCall>>(
  {
    _id: uuid,
    sessionId: { type: String, index: true },
    tableNumber: Number,
    reason: String,
    status: { type: String, enum: ['pending', 'accepted', 'done'], index: true },
    createdAt: Number,
    acceptedAt: Number,
    acceptedBy: String,
  },
  opts,
);

const ReviewSchema = new Schema<WithStringId<Review>>(
  {
    _id: uuid,
    sessionId: { type: String, index: true },
    itemId: String,
    rating: Number,
    comment: String,
    photo: String,
    privateToManager: Boolean,
    ownerReply: String,
    ownerReplyAt: Number,
    createdAt: Number,
  },
  opts,
);

const PaymentSchema = new Schema<WithStringId<OnlinePayment> & { pidx?: string; esewaAmount?: string }>(
  {
    _id: uuid,
    sessionId: { type: String, index: true },
    tableNumber: Number,
    provider: { type: String, enum: ['khalti', 'esewa'] },
    amount: Number,
    status: { type: String, enum: ['pending', 'paid', 'failed'], index: true },
    ref: String,
    /** Khalti's payment id, used to look the payment up after the redirect. */
    pidx: { type: String, index: true, sparse: true },
    /** The exact total_amount string sent to eSewa (it must be repeated byte-for-byte in the status check). */
    esewaAmount: String,
    createdAt: Number,
    paidAt: Number,
  },
  {
    ...opts,
    toJSON: {
      transform: (_doc: unknown, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret._id;
        delete ret.pidx;
        delete ret.esewaAmount;
        return ret;
      },
    },
  },
);

/** Staff PINs, stored as scrypt hashes. Missing roles fall back to the env/demo defaults. */
const StaffPinSchema = new Schema({ _id: String, salt: String, hash: String }, { versionKey: false });

export const StaffPinModel = mongoose.model('StaffPin', StaffPinSchema);
export const SettingsModel = mongoose.model('Settings', SettingsSchema);
export const TableModel = mongoose.model('Table', TableSchema);
export const CategoryModel = mongoose.model('Category', CategorySchema);
export const MenuItemModel = mongoose.model('MenuItem', MenuItemSchema);
export const SessionModel = mongoose.model('Session', SessionSchema);
export const OrderModel = mongoose.model('Order', OrderSchema);
export const CallModel = mongoose.model('Call', CallSchema);
export const ReviewModel = mongoose.model('Review', ReviewSchema);
export const PaymentModel = mongoose.model('Payment', PaymentSchema);

/** Plain JSON in the shared shape ({ id, ... }). */
export const out = <T>(doc: { toJSON: () => unknown }) => doc.toJSON() as T;
