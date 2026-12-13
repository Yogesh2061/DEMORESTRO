import type { MenuItem, Order, OrderStatus, StaffRole, WaiterCall } from '@demoresto/shared';
import type { MenuData } from './client';
import { request } from './request';

export interface StaffUser {
  role: StaffRole;
  name: string;
}

export const staffApi = {
  me: () => request<StaffUser | null>('GET', '/staff/me'),
  login: (role: StaffRole, pin: string, name?: string) => request<StaffUser>('POST', '/staff/login', { role, pin, name }),
  logout: () => request<void>('POST', '/staff/logout'),
  snapshot: () => request<{ orders: Order[]; calls: WaiterCall[]; menu: MenuData }>('GET', '/staff/snapshot'),
  setOrderStatus: (id: string, status: OrderStatus) => request<Order>('PATCH', `/staff/orders/${id}`, { status }),
  setSoldOut: (id: string, soldOut: boolean) => request<MenuItem>('PATCH', `/staff/menu/${id}`, { soldOut }),
  updateCall: (id: string, status: 'accepted' | 'done') => request<WaiterCall>('PATCH', `/staff/calls/${id}`, { status }),
  resetDemo: () => request<void>('POST', '/demo/reset'),
};
