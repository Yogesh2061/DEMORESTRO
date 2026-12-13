import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChefHat, CookingPot, Flame, HandPlatter, LogOut, PackageX, Undo2, Wifi, WifiOff, X } from 'lucide-react';
import type { Order, OrderStatus } from '@demoresto/shared';
import { StaffGate } from '../staff/StaffGate';
import { useStaffLive, useNow, elapsed } from '../../store/staff';
import { staffApi } from '../../lib/api/staff';
import { chime } from '../../lib/sound';

const COLUMNS: { status: Exclude<OrderStatus, 'served'>; label: string; accent: string; action: string; next: OrderStatus; Icon: typeof Flame }[] = [
  { status: 'received', label: 'New', accent: '#f2a11f', action: 'Start cooking', next: 'preparing', Icon: Flame },
  { status: 'preparing', label: 'Preparing', accent: '#c7743e', action: 'Mark ready', next: 'ready', Icon: CookingPot },
  { status: 'ready', label: 'Ready', accent: '#3e9b6a', action: 'Served', next: 'served', Icon: HandPlatter },
];
const PREV: Partial<Record<OrderStatus, OrderStatus>> = { preparing: 'received', ready: 'preparing' };
/** Minutes in a stage before the timer turns amber, then red. */
const WARN_MIN = 10;
const LATE_MIN = 20;

export function KitchenPage() {
  return <StaffGate role="kitchen">{(_user, logout) => <KitchenBoard logout={logout} />}</StaffGate>;
}

function KitchenBoard({ logout }: { logout: () => void }) {
  const { orders, status, start, fresh } = useStaffLive();
  const [flash, setFlash] = useState(0);
  const [stockOpen, setStockOpen] = useState(false);
  /** Phones show one column at a time. */
  const [tab, setTab] = useState<OrderStatus>('received');
  const now = useNow(1000);

  useEffect(
    () =>
      start({
        onNewOrder: () => {
          chime.order();
          setFlash((f) => f + 1);
        },
      }),
    [start],
  );

  const byStatus = useMemo(() => {
    const m: Record<string, Order[]> = { received: [], preparing: [], ready: [] };
    for (const o of orders) if (o.status !== 'served') m[o.status].push(o);
    for (const k in m) m[k].sort((a, b) => a.createdAt - b.createdAt); // oldest first
    return m;
  }, [orders]);

  const newCount = byStatus.received.length;
  useEffect(() => {
    document.title = newCount ? `(${newCount}) New orders · Kitchen` : 'Kitchen · DEMORESTO';
  }, [newCount]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-maroon-950 text-lokta">
      <header className="flex shrink-0 items-center gap-2 border-b border-lokta/10 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] sm:gap-4 sm:px-5 lg:h-16 lg:py-0">
        <img src="/logo.svg" alt="" className="size-9" />
        <h1 className="font-display text-2xl">Kitchen</h1>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${status === 'live' ? 'bg-pine/20 text-pine' : 'bg-rhodo/20 text-rhodo'}`}
          aria-label={status === 'live' ? 'Live' : 'Reconnecting'}
        >
          {status === 'live' ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}
          <span className="hidden sm:inline">{status === 'live' ? 'Live' : 'Reconnecting…'}</span>
        </span>
        <div className="flex-1" />
        <span className="hidden font-display text-3xl tabular-nums sm:inline">{new Date(now).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
        <button type="button" onClick={() => setStockOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-lg font-semibold ring-1 ring-lokta/20 hover:bg-lokta/10 sm:px-4" aria-label="Sold out dishes">
          <PackageX className="size-5 text-rhodo" aria-hidden /> <span className="hidden sm:inline">Sold out</span>
        </button>
        <button type="button" onClick={logout} className="grid size-11 place-items-center rounded-xl ring-1 ring-lokta/20 hover:bg-lokta/10" aria-label="Log out">
          <LogOut className="size-5" />
        </button>
      </header>

      {/* Phone: big tabs instead of three side-by-side columns */}
      <nav className="grid shrink-0 grid-cols-3 gap-2 px-3 pt-3 lg:hidden" role="tablist" aria-label="Order stages">
        {COLUMNS.map((col) => {
          const on = tab === col.status;
          const n = byStatus[col.status].length;
          return (
            <button
              key={col.status}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(col.status)}
              className={`relative flex h-16 flex-col items-center justify-center rounded-2xl font-display text-lg leading-tight transition ${on ? 'text-maroon-950' : 'bg-maroon-900 text-lokta ring-1 ring-lokta/10'}`}
              style={on ? { background: col.accent } : undefined}
            >
              {col.label}
              <span className="font-body text-xl font-bold tabular-nums">{n}</span>
              {!on && col.status === 'received' && n > 0 && <span className="absolute right-2 top-2 size-3 animate-ping rounded-full bg-marigold" />}
            </button>
          );
        })}
      </nav>

      <main className="flex min-h-0 flex-1 flex-col gap-4 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:grid lg:grid-cols-3 lg:p-4">
        {COLUMNS.map((col) => (
          <section
            key={col.status}
            className={`min-h-0 flex-1 flex-col rounded-3xl bg-maroon-900/70 ring-1 ring-lokta/10 lg:flex ${tab === col.status ? 'flex' : 'hidden'}`}
            aria-label={col.label}
          >
            <h2 className="hidden items-center gap-3 border-b-4 px-5 py-3 font-display text-3xl lg:flex" style={{ borderColor: col.accent }}>
              <col.Icon className="size-7" style={{ color: col.accent }} aria-hidden />
              {col.label}
              <motion.span
                key={byStatus[col.status].length}
                initial={{ scale: 1.6 }}
                animate={{ scale: 1 }}
                className="ml-auto grid h-11 min-w-11 place-items-center rounded-full px-3 font-body text-2xl font-bold text-maroon-950"
                style={{ background: col.accent }}
              >
                {byStatus[col.status].length}
              </motion.span>
            </h2>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3 lg:p-4">
              <AnimatePresence initial={false}>
                {byStatus[col.status].map((o) => (
                  <OrderTicket key={o.id} order={o} col={col} now={now} fresh={fresh.includes(o.id)} />
                ))}
              </AnimatePresence>
              {byStatus[col.status].length === 0 && (
                <p className="pt-10 text-center text-xl text-lokta/30">{col.status === 'received' ? 'No new orders' : col.status === 'preparing' ? 'Nothing cooking' : 'Nothing waiting'}</p>
              )}
            </div>
          </section>
        ))}
      </main>

      {/* Full-screen flash for a new order, readable from across the kitchen */}
      <AnimatePresence>
        {flash > 0 && (
          <motion.div
            key={flash}
            className="pointer-events-none fixed inset-0 z-50 bg-marigold"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.45, 0, 0.35, 0] }}
            transition={{ duration: 1.4, times: [0, 0.15, 0.45, 0.6, 1] }}
          />
        )}
      </AnimatePresence>

      <StockPanel open={stockOpen} onClose={() => setStockOpen(false)} />
    </div>
  );
}

function OrderTicket({ order, col, now, fresh }: { order: Order; col: (typeof COLUMNS)[number]; now: number; fresh: boolean }) {
  const upsert = useStaffLive((s) => s.upsertOrder);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const since = order.statusTimes[order.status] ?? order.createdAt;
  const mins = (now - since) / 60000;
  const timerColor = mins >= LATE_MIN ? 'bg-rhodo text-white' : mins >= WARN_MIN ? 'bg-marigold text-maroon-950' : 'bg-lokta/10 text-lokta';

  const move = async (to: OrderStatus) => {
    setBusy(true);
    setErr('');
    try {
      upsert(await staffApi.setOrderStatus(order.id, to));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const back = PREV[order.status];

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.85, y: -20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, x: 60 }}
      transition={{ type: 'spring', damping: 22, stiffness: 260 }}
      className={`relative overflow-hidden rounded-2xl bg-maroon-800 ${fresh ? 'ring-4 ring-marigold' : 'ring-1 ring-lokta/10'}`}
    >
      {fresh && <motion.div className="pointer-events-none absolute inset-0 bg-marigold/15" animate={{ opacity: [0.9, 0.2, 0.9] }} transition={{ repeat: Infinity, duration: 1.2 }} />}
      <div className="relative flex items-start gap-3 px-4 pt-3">
        <div className="leading-none">
          <span className="text-sm font-semibold text-lokta-dim">Table</span>
          <p className="font-display text-6xl leading-[0.9]" style={{ color: col.accent }}>
            {order.tableNumber}
          </p>
        </div>
        <div className="pt-1 text-lg text-lokta-dim">Round {order.round}</div>
        <span className={`ml-auto rounded-xl px-3 py-1 text-2xl font-bold tabular-nums ${timerColor}`} title="Time in this stage">
          {elapsed(since, now)}
        </span>
      </div>

      <ul className="relative space-y-2 px-4 py-3">
        {order.lines.map((l) => (
          <li key={l.id}>
            <p className="text-[22px] font-semibold leading-snug">
              <span className="mr-2 text-marigold">{l.qty}×</span>
              {l.name.en}
            </p>
            {(l.variantLabel || l.addonLabels.length > 0 || l.lessSpicy) && (
              <p className="pl-9 text-lg text-lokta-dim">
                {[l.variantLabel?.en, ...l.addonLabels.map((a) => `+ ${a.en}`), l.lessSpicy && 'LESS SPICY'].filter(Boolean).join(' · ')}
              </p>
            )}
            {l.note && <p className="ml-9 mt-1 inline-block rounded-lg bg-copper/25 px-2.5 py-1 text-lg font-semibold text-lokta">“{l.note}”</p>}
          </li>
        ))}
      </ul>

      {err && <p className="relative px-4 pb-2 text-rhodo">{err}</p>}
      <div className="relative flex gap-2 p-3 pt-0">
        {back && (
          <button
            type="button"
            disabled={busy}
            onClick={() => move(back)}
            className="grid h-16 w-16 shrink-0 place-items-center rounded-xl ring-1 ring-lokta/20 hover:bg-lokta/10 disabled:opacity-40"
            aria-label={`Move back to ${back === 'received' ? 'New' : 'Preparing'}`}
            title="Undo"
          >
            <Undo2 className="size-6" />
          </button>
        )}
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          disabled={busy}
          onClick={() => move(col.next)}
          className="h-16 flex-1 rounded-xl text-2xl font-bold text-maroon-950 disabled:opacity-50"
          style={{ background: col.accent }}
        >
          {col.action}
        </motion.button>
      </div>
    </motion.article>
  );
}

function StockPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { menu, patchItem } = useStaffLive();
  return (
    <AnimatePresence>
      {open && menu && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Sold out dishes">
          <motion.div className="absolute inset-0 bg-maroon-950/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            className="relative flex h-full w-full max-w-md flex-col bg-maroon-900 shadow-2xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <header className="flex items-center gap-3 border-b border-lokta/10 p-5">
              <ChefHat className="size-6 text-marigold" aria-hidden />
              <h2 className="flex-1 font-display text-2xl">What’s available</h2>
              <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-xl hover:bg-lokta/10" aria-label="Close">
                <X className="size-6" />
              </button>
            </header>
            <p className="px-5 pt-3 text-lokta-dim">Guests see a dish as sold out the moment you switch it off.</p>
            <div className="flex-1 overflow-y-auto p-5 pt-3">
              {menu.categories.map((c) => (
                <div key={c.id} className="mb-5">
                  <h3 className="mb-2 font-display text-xl text-lokta-dim">{c.name.en}</h3>
                  <ul className="divide-y divide-lokta/10 rounded-2xl bg-maroon-950/40">
                    {menu.items
                      .filter((m) => m.categoryId === c.id)
                      .map((m) => (
                        <li key={m.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                            <span className={`flex-1 text-lg ${m.soldOut ? 'text-lokta/40 line-through' : ''}`}>{m.name.en}</span>
                            <input
                              type="checkbox"
                              role="switch"
                              className="sr-only"
                              checked={!m.soldOut}
                              onChange={async (e) => {
                                const soldOut = !e.target.checked;
                                patchItem(m.id, { soldOut });
                                try {
                                  await staffApi.setSoldOut(m.id, soldOut);
                                } catch {
                                  patchItem(m.id, { soldOut: !soldOut });
                                }
                              }}
                            />
                            <span className={`relative h-8 w-14 rounded-full transition ${m.soldOut ? 'bg-rhodo/70' : 'bg-pine'}`}>
                              <motion.span className="absolute top-1 size-6 rounded-full bg-white shadow" animate={{ left: m.soldOut ? 4 : 28 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
                            </span>
                          </label>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
