export type Lang = 'en' | 'ne';
export type I18nText = { en: string; ne: string };

/** All money is integer paisa (Rs 1 = 100). */
export type Paisa = number;

export interface Category {
  id: string;
  name: I18nText;
  sort: number;
}

export interface Variant {
  id: string;
  label: I18nText;
  price: Paisa;
}

export interface Addon {
  id: string;
  label: I18nText;
  price: Paisa;
}

export type SpiceLevel = 0 | 1 | 2 | 3;

export interface MenuItem {
  id: string;
  categoryId: string;
  name: I18nText;
  desc: I18nText;
  photo: string;
  /** Price when the item has no variants. */
  price: Paisa;
  variants: Variant[];
  addons: Addon[];
  isVeg: boolean;
  spiceLevel: SpiceLevel;
  allowLessSpicy: boolean;
  popular: boolean;
  soldOut: boolean;
  ratingAvg: number;
  ratingCount: number;
}

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface PaymentMethod {
  id: 'fonepay' | 'khalti' | 'esewa';
  label: string;
  /** Image URL of the restaurant's own merchant QR, or a payload to render as QR. */
  qrImage?: string;
  qrPayload?: string;
  enabled: boolean;
}

export interface Settings {
  name: string;
  tagline: I18nText;
  logo?: string;
  address: string;
  phone: string;
  pan?: string;
  wifi: { ssid: string; password: string; security: WifiSecurity; hidden?: boolean };
  serviceChargePct: number;
  vatPct: number;
  /** Nepal applies VAT on (subtotal + service charge); configurable per restaurant. */
  vatOnServiceCharge: boolean;
  payments: PaymentMethod[];
}

export interface Table {
  id: string;
  number: number;
  token: string;
}

export interface TableSession {
  id: string;
  tableId: string;
  tableNumber: number;
  openedAt: number;
  status: 'open' | 'closed';
  closedAt?: number;
  paidVia?: PaidVia;
  /** Final bill total (paisa), stored when the owner settles the table. */
  total?: number;
}

export const PAID_VIA = ['cash', 'card', 'fonepay', 'khalti', 'esewa'] as const;
export type PaidVia = (typeof PAID_VIA)[number];

export interface CartLineInput {
  itemId: string;
  variantId?: string;
  addonIds: string[];
  lessSpicy: boolean;
  qty: number;
  note: string;
}

export interface OrderLine {
  id: string;
  itemId: string;
  name: I18nText;
  variantLabel?: I18nText;
  addonLabels: I18nText[];
  lessSpicy: boolean;
  qty: number;
  note: string;
  unitPrice: Paisa;
}

export const ORDER_STATUSES = ['received', 'preparing', 'ready', 'served'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: string;
  sessionId: string;
  tableNumber: number;
  round: number;
  lines: OrderLine[];
  status: OrderStatus;
  createdAt: number;
  statusTimes: Partial<Record<OrderStatus, number>>;
}

export const CALL_REASONS = ['water', 'help', 'order', 'bill', 'clean'] as const;
export type CallReason = (typeof CALL_REASONS)[number];

export interface WaiterCall {
  id: string;
  sessionId: string;
  tableNumber: number;
  reason: CallReason;
  status: 'pending' | 'accepted' | 'done';
  createdAt: number;
  acceptedAt?: number;
  acceptedBy?: string;
}

export const CALL_COOLDOWN_MS = 120_000;

export interface Review {
  id: string;
  sessionId: string;
  /** Undefined means a review of the overall experience. */
  itemId?: string;
  rating: number;
  comment?: string;
  photo?: string;
  privateToManager: boolean;
  ownerReply?: string;
  ownerReplyAt?: number;
  createdAt: number;
}

/** A review as the owner sees it: with the table and dish name. */
export interface OwnerReview extends Review {
  tableNumber?: number;
  itemName?: I18nText;
}

/** A review as guests see it on a dish. */
export type PublicReview = Pick<Review, 'id' | 'rating' | 'comment' | 'photo' | 'ownerReply' | 'createdAt'>;

export interface ReviewInput {
  itemId?: string;
  rating: number;
  comment?: string;
  photo?: string;
  privateToManager: boolean;
}

/* ---------- Online payments (Khalti / eSewa checkout) ---------- */

export const ONLINE_PROVIDERS = ['khalti', 'esewa'] as const;
export type OnlineProvider = (typeof ONLINE_PROVIDERS)[number];

/** One online payment towards a table's bill. A table can pay in parts (one share per person). */
export interface OnlinePayment {
  id: string;
  sessionId: string;
  tableNumber: number;
  provider: OnlineProvider;
  /** Paisa. */
  amount: Paisa;
  status: 'pending' | 'paid' | 'failed';
  /** Provider's transaction reference once paid. */
  ref?: string;
  createdAt: number;
  paidAt?: number;
}

/** Which online checkouts this server can run, and whether they are test (sandbox) ones. */
export interface PaymentOptions {
  khalti: boolean;
  esewa: boolean;
  sandbox: boolean;
}

/** How the browser continues to the provider after starting a payment. */
export type PaymentStart =
  | { kind: 'redirect'; url: string; paymentId: string }
  | { kind: 'form'; action: string; fields: Record<string, string>; paymentId: string };

/** Result of checking a payment after the provider sends the guest back. */
export interface PaymentResult {
  payment: OnlinePayment;
  /** Still to pay at this table after this payment (paisa); 0 means the bill is settled. */
  due: Paisa;
}
