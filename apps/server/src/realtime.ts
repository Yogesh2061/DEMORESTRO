import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { MenuItem, OnlinePayment, Order, Review, WaiterCall } from '@demoresto/shared';
import { readStaff } from './auth';
import { SessionModel } from './models';

/**
 * Rooms: `session:<id>` (every phone at one table), `kitchen`, `waiters`, `owner`.
 * Staff rooms need a staff login cookie; a session room needs a real open session id.
 */
let io: Server | undefined;

export function attachRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: true, credentials: true } });
  io.on('connection', (socket) => {
    socket.on('join:session', async (sessionId: unknown, ack?: (ok: boolean) => void) => {
      const ok = typeof sessionId === 'string' && !!(await SessionModel.exists({ _id: sessionId }));
      if (ok) socket.join(`session:${sessionId}`);
      ack?.(ok);
    });
    socket.on('join:staff', (ack?: (role: string | null) => void) => {
      const staff = readStaff(socket.handshake.headers.cookie);
      if (!staff) return ack?.(null);
      socket.join(staff.role === 'owner' ? ['owner', 'kitchen', 'waiters'] : staff.role === 'kitchen' ? 'kitchen' : 'waiters');
      ack?.(staff.role);
    });
  });
}

const rooms = (...r: string[]) => io?.to(r);

export const emit = {
  order: (o: Order) => rooms(`session:${o.sessionId}`, 'kitchen', 'waiters', 'owner')?.emit('order', o),
  call: (c: WaiterCall) => rooms(`session:${c.sessionId}`, 'waiters', 'owner')?.emit('call', c),
  menu: (itemId: string, patch: Partial<Pick<MenuItem, 'soldOut' | 'ratingAvg' | 'ratingCount'>>) => io?.emit('menu', { itemId, patch }),
  review: (r: Review) => rooms('owner')?.emit('review', r),
  /** Dishes or categories were added, edited or removed: clients refetch the menu. */
  menuChanged: () => io?.emit('menu:changed'),
  settingsChanged: () => io?.emit('settings:changed'),
  /** An online payment went through (the table's phones and the owner hear about it). */
  payment: (p: OnlinePayment) => rooms(`session:${p.sessionId}`, 'owner', 'waiters')?.emit('payment', p),
  sessionClosed: (sessionId: string) => rooms(`session:${sessionId}`, 'owner', 'waiters')?.emit('session:closed', { sessionId }),
};
