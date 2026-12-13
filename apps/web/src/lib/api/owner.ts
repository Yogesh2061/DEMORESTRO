import type {
  Bill,
  Category,
  MenuItem,
  MenuItemInput,
  Order,
  OwnerReview,
  PaidVia,
  Settings,
  StaffRole,
  Table,
  TableSession,
  WaiterCall,
} from '@demoresto/shared';
import { request } from './request';

export interface LiveTable {
  session: TableSession;
  orders: Order[];
  bill: Bill;
  pendingCall: WaiterCall | null;
  /** Paid online (Khalti/eSewa) so far, paisa. */
  paidOnline: number;
}
export interface TodayStats {
  revenue: number;
  bills: number;
  avgBill: number;
  orders: number;
  openTables: number;
  openValue: number;
}
export interface Sales {
  byDay: { day: number; revenue: number; bills: number }[];
  topDishes: { itemId: string; name: { en: string; ne: string }; qty: number; revenue: number }[];
  paidVia: Partial<Record<PaidVia, number>>;
}
export type OwnerTable = Table & { occupied: boolean };

export const ownerApi = {
  today: () => request<TodayStats>('GET', '/owner/today'),
  live: () => request<LiveTable[]>('GET', '/owner/live'),
  sales: (days = 14) => request<Sales>('GET', `/owner/sales?days=${days}`),
  closeSession: (id: string, paidVia: PaidVia) => request<TableSession>('POST', `/owner/sessions/${id}/close`, { paidVia }),

  createItem: (input: MenuItemInput) => request<MenuItem>('POST', '/owner/menu', input),
  updateItem: (id: string, input: MenuItemInput) => request<MenuItem>('PUT', `/owner/menu/${id}`, input),
  deleteItem: (id: string) => request<void>('DELETE', `/owner/menu/${id}`),
  createCategory: (name: { en: string; ne: string }, sort: number) => request<Category>('POST', '/owner/categories', { name, sort }),
  updateCategory: (id: string, name: { en: string; ne: string }, sort: number) => request<Category>('PUT', `/owner/categories/${id}`, { name, sort }),
  deleteCategory: (id: string) => request<void>('DELETE', `/owner/categories/${id}`),

  network: () => request<{ ips: string[] }>('GET', '/owner/network'),
  tables: () => request<OwnerTable[]>('GET', '/owner/tables'),
  addTable: (number: number) => request<Table>('POST', '/owner/tables', { number }),
  deleteTable: (id: string) => request<void>('DELETE', `/owner/tables/${id}`),
  rotateTable: (id: string) => request<Table>('POST', `/owner/tables/${id}/rotate`),

  reviews: () => request<OwnerReview[]>('GET', '/owner/reviews'),
  reply: (id: string, reply: string) => request<OwnerReview>('PUT', `/owner/reviews/${id}/reply`, { reply }),

  settings: () => request<Settings>('GET', '/settings'),
  saveSettings: (s: Settings) => request<Settings>('PUT', '/owner/settings', s),
  setPin: (role: StaffRole, pin: string) => request<void>('PUT', '/owner/pins', { role, pin }),
  upload: (dataUrl: string) => request<{ url: string }>('POST', '/owner/uploads', { dataUrl }),
};

/** Shrinks an image in the browser before upload (max side `max` px, JPEG unless it's a PNG QR code). */
export async function fileToDataUrl(file: File, max = 1200): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  // QR codes must stay crisp: keep PNG for them.
  return file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82);
}
