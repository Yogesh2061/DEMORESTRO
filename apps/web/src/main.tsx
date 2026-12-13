import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { MotionConfig } from 'motion/react';
import './index.css';
import { TableShell } from './app/TableShell';
import { DemoHome } from './features/home/DemoHome';
import { Welcome } from './features/welcome/Welcome';
import { MenuPage } from './features/menu/MenuPage';
import { CartPage } from './features/cart/CartPage';
import { OrdersPage } from './features/orders/OrdersPage';
import { BillPage } from './features/bill/BillPage';
import { ReviewsPage } from './features/reviews/ReviewsPage';
import { PaymentReturn } from './features/bill/PaymentReturn';
import { useLangStore } from './i18n';

const router = createBrowserRouter([
  { path: '/', element: <DemoHome /> },
  // Staff screens load on demand, so guests' phones only download the guest app.
  { path: '/kitchen', lazy: async () => ({ Component: (await import('./features/kitchen/KitchenBoard')).KitchenPage }) },
  { path: '/waiter', lazy: async () => ({ Component: (await import('./features/waiter/WaiterScreen')).WaiterPage }) },
  {
    path: '/owner',
    lazy: async () => ({ Component: (await import('./features/owner/OwnerApp')).OwnerApp }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./features/owner/TodayPage')).TodayPage }) },
      { path: 'menu', lazy: async () => ({ Component: (await import('./features/owner/MenuEditor')).MenuEditor }) },
      { path: 'tables', lazy: async () => ({ Component: (await import('./features/owner/TablesPage')).TablesPage }) },
      { path: 'reviews', lazy: async () => ({ Component: (await import('./features/owner/ReviewsInbox')).ReviewsInbox }) },
      { path: 'settings', lazy: async () => ({ Component: (await import('./features/owner/SettingsPage')).SettingsPage }) },
    ],
  },
  {
    path: '/t/:token',
    element: <TableShell />,
    children: [
      { index: true, element: <Welcome /> },
      { path: 'menu', element: <MenuPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'bill', element: <BillPage /> },
      { path: 'review', element: <ReviewsPage /> },
      { path: 'paid/:provider', element: <PaymentReturn /> },
    ],
  },
]);

// Keep <html lang> in step with the language toggle (screen readers, Devanagari shaping).
useLangStore.subscribe((s) => (document.documentElement.lang = s.lang === 'ne' ? 'ne' : 'en'));
document.documentElement.lang = useLangStore.getState().lang === 'ne' ? 'ne' : 'en';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
    </MotionConfig>
  </StrictMode>,
);
