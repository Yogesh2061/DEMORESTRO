import type {
  CallReason,
  CartLineInput,
  Category,
  MenuItem,
  OnlinePayment,
  OnlineProvider,
  Order,
  PaymentOptions,
  PaymentResult,
  PaymentStart,
  PublicReview,
  Review,
  ReviewInput,
  Settings,
  Table,
  TableSession,
  WaiterCall,
} from '@demoresto/shared';

export interface TableContext {
  settings: Settings;
  table: Table;
  session: TableSession;
}

export interface MenuData {
  categories: Category[];
  items: MenuItem[];
}

export type LiveEvent =
  | { type: 'order'; order: Order }
  | { type: 'call'; call: WaiterCall }
  | { type: 'menu'; itemId: string; patch: Partial<Pick<MenuItem, 'soldOut' | 'ratingAvg' | 'ratingCount'>> }
  /** The owner added, edited or removed dishes: refetch the menu. */
  | { type: 'menuReload' }
  /** The owner settled this table's bill. */
  | { type: 'closed' }
  /** Someone at this table paid online. */
  | { type: 'payment'; payment: OnlinePayment };

export class CooldownError extends Error {
  constructor(public retryAt: number) {
    super('Please wait before calling again');
  }
}

/**
 * Everything the guest screens need. Phase 1 runs on `mock.ts`;
 * Phase 2 adds `http.ts` (REST + Socket.io) behind the same interface.
 */
export interface ApiClient {
  joinTable(token: string): Promise<TableContext>;
  getMenu(): Promise<MenuData>;
  /** Recent public reviews of one dish, with any owner reply. */
  getDishReviews(itemId: string): Promise<PublicReview[]>;
  getOrders(sessionId: string): Promise<Order[]>;
  placeOrder(sessionId: string, lines: CartLineInput[]): Promise<Order>;
  getLatestCall(sessionId: string): Promise<WaiterCall | null>;
  /** Throws CooldownError if the table called within the last 2 minutes. */
  callWaiter(sessionId: string, reason: CallReason): Promise<WaiterCall>;
  getReviews(sessionId: string): Promise<Review[]>;
  submitReviews(sessionId: string, reviews: ReviewInput[]): Promise<Review[]>;
  /** Which online checkouts (Khalti/eSewa) the server can run. */
  getPaymentOptions(): Promise<PaymentOptions>;
  /** Online payments already made towards this table's bill. */
  getPayments(sessionId: string): Promise<OnlinePayment[]>;
  /** Starts a payment; the browser then goes to the provider. */
  startPayment(sessionId: string, provider: OnlineProvider, amount: number, returnBase: string): Promise<PaymentStart>;
  /** After the provider sends the guest back: the server checks with the provider. */
  confirmPayment(provider: OnlineProvider, payload: { pidx: string } | { data: string }): Promise<PaymentResult>;
  subscribe(sessionId: string, onEvent: (e: LiveEvent) => void): () => void;
}
