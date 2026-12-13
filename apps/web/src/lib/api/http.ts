import type { MenuItem, OnlinePayment, Order, PaymentOptions, PaymentResult, PaymentStart, PublicReview, Review, WaiterCall } from '@demoresto/shared';
import type { ApiClient, LiveEvent, MenuData, TableContext } from './client';
import { request } from './request';
import { getSocket } from './socket';

/** The real client: REST for actions, Socket.io for live updates. */
export const httpApi: ApiClient = {
  joinTable: (token) => request<TableContext>('POST', `/tables/${encodeURIComponent(token)}/join`),
  getMenu: () => request<MenuData>('GET', '/menu'),
  getDishReviews: (id) => request<PublicReview[]>('GET', `/menu/${encodeURIComponent(id)}/reviews`),
  getOrders: (sid) => request<Order[]>('GET', `/sessions/${sid}/orders`),
  placeOrder: (sid, lines) => request<Order>('POST', `/sessions/${sid}/orders`, { lines }),
  getLatestCall: (sid) => request<WaiterCall | null>('GET', `/sessions/${sid}/calls/latest`),
  callWaiter: (sid, reason) => request<WaiterCall>('POST', `/sessions/${sid}/calls`, { reason }),
  getReviews: (sid) => request<Review[]>('GET', `/sessions/${sid}/reviews`),
  submitReviews: (sid, reviews) => request<Review[]>('POST', `/sessions/${sid}/reviews`, { reviews }),
  getPaymentOptions: () => request<PaymentOptions>('GET', '/payments/options'),
  getPayments: (sid) => request<OnlinePayment[]>('GET', `/sessions/${sid}/payments`),
  startPayment: (sid, provider, amount, returnBase) => request<PaymentStart>('POST', `/sessions/${sid}/payments`, { provider, amount, returnBase }),
  confirmPayment: (provider, payload) => request<PaymentResult>('POST', `/payments/${provider}/confirm`, payload),

  subscribe(sessionId, onEvent) {
    const socket = getSocket();
    const onOrder = (order: Order) => order.sessionId === sessionId && onEvent({ type: 'order', order });
    const onCall = (call: WaiterCall) => call.sessionId === sessionId && onEvent({ type: 'call', call });
    const onMenu = (e: { itemId: string; patch: Partial<MenuItem> }) => onEvent({ type: 'menu', ...e } as LiveEvent);
    const onMenuChanged = () => onEvent({ type: 'menuReload' });
    const onClosed = (e: { sessionId: string }) => e.sessionId === sessionId && onEvent({ type: 'closed' });
    const onPayment = (payment: OnlinePayment) => payment.sessionId === sessionId && onEvent({ type: 'payment', payment });

    let first = true;
    const onConnect = async () => {
      socket.emit('join:session', sessionId);
      // After a dropped connection (phone slept, Wi-Fi blip), catch up on anything missed.
      if (!first) {
        const [orders, call] = await Promise.all([httpApi.getOrders(sessionId), httpApi.getLatestCall(sessionId)]);
        orders.forEach((order) => onEvent({ type: 'order', order }));
        if (call) onEvent({ type: 'call', call });
      }
      first = false;
    };

    socket.on('order', onOrder);
    socket.on('call', onCall);
    socket.on('menu', onMenu);
    socket.on('menu:changed', onMenuChanged);
    socket.on('session:closed', onClosed);
    socket.on('payment', onPayment);
    socket.on('connect', onConnect);
    if (socket.connected) onConnect();

    return () => {
      socket.off('order', onOrder);
      socket.off('call', onCall);
      socket.off('menu', onMenu);
      socket.off('menu:changed', onMenuChanged);
      socket.off('session:closed', onClosed);
      socket.off('payment', onPayment);
      socket.off('connect', onConnect);
    };
  },
};
