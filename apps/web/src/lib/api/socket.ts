import { io, type Socket } from 'socket.io-client';

/** One shared Socket.io connection per tab (same origin; Vite proxies it to the server in dev). */
let socket: Socket | undefined;
export function getSocket(): Socket {
  if (!socket) socket = io({ transports: ['websocket', 'polling'], withCredentials: true });
  return socket;
}
