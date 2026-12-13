import { mockApi } from './mock';
import { httpApi } from './http';
import type { ApiClient } from './client';

/** Real server by default; `VITE_API=mock` runs the guest screens without a backend (simulated kitchen). */
export const usingMock = import.meta.env.VITE_API === 'mock';
export const api: ApiClient = usingMock ? mockApi : httpApi;
export * from './client';
