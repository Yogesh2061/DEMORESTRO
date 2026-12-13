import { useEffect } from 'react';
import { NavLink, useLocation, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutDashboard, LogOut, QrCode, Settings as Cog, Star, UtensilsCrossed, Wifi, WifiOff } from 'lucide-react';
import { create } from 'zustand';
import { StaffGate } from '../staff/StaffGate';
import { useStaffLive } from '../../store/staff';
import { getSocket } from '../../lib/api/socket';
import { chime } from '../../lib/sound';
import type { OnlinePayment } from '@demoresto/shared';
import { OwnerToaster, notify, rsExact } from './ui';

/** Bumped on any live event, so open pages refetch their numbers. */
export const useOwnerTick = create<{ tick: number; reviews: number }>()(() => ({ tick: 0, reviews: 0 }));
const bump = () => useOwnerTick.setState((s) => ({ tick: s.tick + 1 }));

const NAV = [
  { to: '/owner', label: 'Today', Icon: LayoutDashboard, end: true },
  { to: '/owner/menu', label: 'Menu', Icon: UtensilsCrossed },
  { to: '/owner/tables', label: 'Tables', Icon: QrCode },
  { to: '/owner/reviews', label: 'Reviews', Icon: Star },
  { to: '/owner/settings', label: 'Settings', Icon: Cog },
];

export function OwnerApp() {
  return <StaffGate role="owner">{(_u, logout) => <OwnerLayout logout={logout} />}</StaffGate>;
}

function OwnerLayout({ logout }: { logout: () => void }) {
  const outlet = useOutlet();
  const location = useLocation();
  const { start, status } = useStaffLive();
  const newReviews = useOwnerTick((s) => s.reviews);

  useEffect(() => {
    const stop = start({
      onNewOrder: (o) => {
        bump();
        notify(`New order from table ${o.tableNumber}`, 'info');
      },
      onReady: (o) => {
        chime.ready();
        notify(`Table ${o.tableNumber} · round ${o.round} is ready to serve`, 'good');
      },
      onNewCall: (c) => {
        chime.call();
        notify(`Table ${c.tableNumber} is calling a waiter`, 'info');
      },
    });
    const socket = getSocket();
    const onAny = () => bump();
    const onPayment = (p: OnlinePayment) => {
      bump();
      chime.ready();
      notify(`Table ${p.tableNumber} paid ${rsExact(p.amount)} with ${p.provider === 'esewa' ? 'eSewa' : 'Khalti'}`, 'good');
    };
    const onReview = () => useOwnerTick.setState((s) => ({ tick: s.tick + 1, reviews: s.reviews + 1 }));
    socket.on('order', onAny);
    socket.on('call', onAny);
    socket.on('session:closed', onAny);
    socket.on('review', onReview);
    socket.on('payment', onPayment);
    return () => {
      stop();
      socket.off('order', onAny);
      socket.off('call', onAny);
      socket.off('session:closed', onAny);
      socket.off('review', onReview);
      socket.off('payment', onPayment);
    };
  }, [start]);

  useEffect(() => {
    if (location.pathname.startsWith('/owner/reviews')) useOwnerTick.setState({ reviews: 0 });
  }, [location.pathname]);

  const link = (active: boolean) => `relative flex items-center gap-3 rounded-2xl px-4 py-3 text-[16px] font-semibold transition ${active ? 'bg-marigold text-maroon-950' : 'text-lokta/75 hover:bg-lokta/5 hover:text-lokta'}`;

  return (
    <div className="min-h-dvh bg-maroon-950 text-lokta">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-lokta/10 bg-maroon-900/60 p-5 lg:flex">
        <div className="mb-8 flex items-center gap-3">
          <img src="/logo.svg" alt="" className="size-10" />
          <div className="leading-tight">
            <p className="font-display text-xl">DEMORESTO</p>
            <p className="text-sm text-lokta-dim">Owner</p>
          </div>
        </div>
        <nav className="space-y-1" aria-label="Owner sections">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => link(isActive)}>
              <Icon className="size-5" aria-hidden />
              {label}
              {label === 'Reviews' && newReviews > 0 && <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-rhodo px-1.5 text-sm text-white">{newReviews}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <p className={`inline-flex items-center gap-1.5 text-sm ${status === 'live' ? 'text-pine' : 'text-rhodo'}`}>
            {status === 'live' ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}
            {status === 'live' ? 'Live updates on' : 'Reconnecting…'}
          </p>
          <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-lokta/70 hover:bg-lokta/5">
            <LogOut className="size-5" aria-hidden /> Log out
          </button>
        </div>
      </aside>

      {/* Phone header */}
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-maroon-950/90 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-md lg:hidden">
        <img src="/logo.svg" alt="" className="size-9" />
        <p className="flex-1 font-display text-xl">DEMORESTO</p>
        <span className={`size-2.5 rounded-full ${status === 'live' ? 'bg-pine' : 'bg-rhodo'}`} aria-label={status === 'live' ? 'Live' : 'Reconnecting'} />
        <button type="button" onClick={logout} className="grid size-10 place-items-center rounded-full hover:bg-lokta/10" aria-label="Log out">
          <LogOut className="size-5" />
        </button>
      </header>

      <main className="px-4 pb-32 pt-2 lg:ml-64 lg:px-10 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {outlet}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Phone bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-lokta/10 bg-maroon-900/95 px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1.5 backdrop-blur-md lg:hidden" aria-label="Owner sections">
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-semibold ${isActive ? 'text-marigold' : 'text-lokta/60'}`}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="owner-tab" className="absolute inset-x-3 -top-1.5 h-1 rounded-full bg-marigold" />}
                <Icon className="size-6" aria-hidden />
                {label}
                {label === 'Reviews' && newReviews > 0 && <span className="absolute right-3 top-0.5 size-2.5 rounded-full bg-rhodo" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <OwnerToaster />
    </div>
  );
}
