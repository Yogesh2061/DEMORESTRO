import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, Check, CircleHelp, ClipboardList, GlassWater, HandPlatter, LogOut, ReceiptText, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { CallReason, Order, WaiterCall } from '@demoresto/shared';
import { StaffGate } from '../staff/StaffGate';
import { useStaffLive, useNow, elapsed } from '../../store/staff';
import { staffApi, type StaffUser } from '../../lib/api/staff';
import { chime } from '../../lib/sound';

const REASONS: Record<CallReason, { label: string; Icon: typeof GlassWater }> = {
  water: { label: 'Needs water', Icon: GlassWater },
  help: { label: 'Needs help', Icon: CircleHelp },
  order: { label: 'Ready to order', Icon: ClipboardList },
  bill: { label: 'Wants the bill', Icon: ReceiptText },
  clean: { label: 'Clean the table', Icon: Sparkles },
};

export function WaiterPage() {
  return <StaffGate role="waiter">{(user, logout) => <WaiterScreen user={user} logout={logout} />}</StaffGate>;
}

function WaiterScreen({ user, logout }: { user: StaffUser; logout: () => void }) {
  const { calls, orders, status, start } = useStaffLive();
  const [tab, setTab] = useState<'calls' | 'ready'>('calls');
  const now = useNow(1000);

  useEffect(
    () =>
      start({
        onNewCall: () => {
          chime.call();
          navigator.vibrate?.([200, 100, 200, 100, 300]);
        },
        onReady: () => {
          chime.ready();
          navigator.vibrate?.([120, 80, 120]);
        },
      }),
    [start],
  );

  const pending = calls.filter((c) => c.status === 'pending').sort((a, b) => a.createdAt - b.createdAt);
  const mine = calls.filter((c) => c.status === 'accepted' && c.acceptedBy === user.name);
  const others = calls.filter((c) => c.status === 'accepted' && c.acceptedBy !== user.name);
  const ready = useMemo(() => orders.filter((o) => o.status === 'ready').sort((a, b) => (a.statusTimes.ready ?? 0) - (b.statusTimes.ready ?? 0)), [orders]);

  useEffect(() => {
    const n = pending.length + ready.length;
    document.title = n ? `(${n}) Waiter · DEMORESTO` : 'Waiter · DEMORESTO';
  }, [pending.length, ready.length]);

  return (
    <div className="mx-auto min-h-dvh max-w-[30rem] bg-maroon-900 pb-10">
      <header className="sticky top-0 z-20 bg-maroon-900/90 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-md">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="" className="size-9" />
          <div className="flex-1 leading-tight">
            <p className="font-display text-xl">Hi, {user.name}</p>
            <p className={`inline-flex items-center gap-1 text-sm ${status === 'live' ? 'text-pine' : 'text-rhodo'}`}>
              {status === 'live' ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {status === 'live' ? 'Live' : 'Reconnecting…'}
            </p>
          </div>
          <button type="button" onClick={logout} className="grid size-10 place-items-center rounded-full hover:bg-lokta/10" aria-label="Log out">
            <LogOut className="size-5" />
          </button>
        </div>
        <div className="relative mt-3 grid grid-cols-2 rounded-2xl bg-maroon-950/50 p-1" role="tablist">
          {(
            [
              ['calls', 'Calls', pending.length],
              ['ready', 'Ready to serve', ready.length],
            ] as const
          ).map(([id, label, n]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative z-10 flex h-12 items-center justify-center gap-2 rounded-xl text-[16px] font-semibold ${tab === id ? 'text-maroon-950' : 'text-lokta/70'}`}>
              {tab === id && <motion.span layoutId="waiter-tab" className="absolute inset-0 -z-10 rounded-xl bg-marigold" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              {label}
              {n > 0 && <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-sm font-bold ${tab === id ? 'bg-maroon-900 text-marigold' : 'bg-rhodo text-white'}`}>{n}</span>}
            </button>
          ))}
        </div>
      </header>

      <main className="space-y-3 px-4 pt-2">
        {tab === 'calls' ? (
          <>
            <AnimatePresence initial={false}>
              {[...pending, ...mine, ...others].map((c) => (
                <CallCard key={c.id} call={c} me={user.name} now={now} />
              ))}
            </AnimatePresence>
            {pending.length + mine.length + others.length === 0 && <Empty text="No calls right now. You’ll hear a bell when a table needs you." />}
          </>
        ) : (
          <>
            <AnimatePresence initial={false}>
              {ready.map((o) => (
                <ReadyCard key={o.id} order={o} now={now} />
              ))}
            </AnimatePresence>
            {ready.length === 0 && <Empty text="Nothing waiting at the pass. Ready food shows up here with a sound." />}
          </>
        )}
      </main>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-6 pt-16 text-center text-lg text-lokta-dim">{text}</p>;
}

function CallCard({ call, me, now }: { call: WaiterCall; me: string; now: number }) {
  const upsert = useStaffLive((s) => s.upsertCall);
  const [err, setErr] = useState('');
  const { label, Icon } = REASONS[call.reason];
  const pending = call.status === 'pending';
  const mine = call.acceptedBy === me;

  const act = async (status: 'accepted' | 'done') => {
    setErr('');
    try {
      upsert(await staffApi.updateCall(call.id, status));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, x: -40, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }}
      className={`relative overflow-hidden rounded-3xl p-4 ${pending ? 'bg-maroon-800 ring-2 ring-marigold' : mine ? 'bg-maroon-800 ring-1 ring-pine/60' : 'bg-maroon-950/40 opacity-60'}`}
    >
      {pending && <motion.span className="absolute inset-0 bg-marigold/10" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
      <div className="relative flex items-center gap-4">
        <div className="text-center leading-none">
          <span className="text-xs font-semibold text-lokta-dim">Table</span>
          <p className="font-display text-5xl text-marigold">{call.tableNumber}</p>
        </div>
        <div className="flex-1">
          <p className="inline-flex items-center gap-2 text-xl font-semibold">
            <Icon className="size-5 text-marigold" aria-hidden /> {label}
          </p>
          <p className="text-sm text-lokta-dim">
            {elapsed(call.createdAt, now)} ago{!pending && ` · ${mine ? 'you’re on it' : `${call.acceptedBy} is on it`}`}
          </p>
        </div>
      </div>
      {err && <p className="relative mt-2 text-sm text-rhodo">{err}</p>}
      {(pending || mine) && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => act(pending ? 'accepted' : 'done')}
          className={`relative mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-bold ${pending ? 'bg-marigold text-maroon-950' : 'bg-pine text-white'}`}
        >
          {pending ? <BellRing className="size-5" aria-hidden /> : <Check className="size-5" aria-hidden />}
          {pending ? 'I’m going' : 'Done'}
        </motion.button>
      )}
    </motion.article>
  );
}

function ReadyCard({ order, now }: { order: Order; now: number }) {
  const upsert = useStaffLive((s) => s.upsertOrder);
  const [err, setErr] = useState('');
  return (
    <motion.article layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60 }} className="rounded-3xl bg-maroon-800 p-4 ring-2 ring-pine/70">
      <div className="flex items-center gap-4">
        <div className="text-center leading-none">
          <span className="text-xs font-semibold text-lokta-dim">Table</span>
          <p className="font-display text-5xl text-pine">{order.tableNumber}</p>
        </div>
        <div className="flex-1">
          <p className="text-lg font-semibold">Round {order.round} is ready</p>
          <p className="text-sm text-lokta-dim">Waiting {elapsed(order.statusTimes.ready ?? order.createdAt, now)}</p>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-[16px]">
        {order.lines.map((l) => (
          <li key={l.id}>
            <span className="font-semibold text-marigold">{l.qty}×</span> {l.name.en}
            {l.variantLabel && <span className="text-lokta-dim"> · {l.variantLabel.en}</span>}
          </li>
        ))}
      </ul>
      {err && <p className="mt-2 text-sm text-rhodo">{err}</p>}
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={async () => {
          try {
            upsert(await staffApi.setOrderStatus(order.id, 'served'));
          } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
          }
        }}
        className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-pine text-lg font-bold text-white"
      >
        <HandPlatter className="size-5" aria-hidden /> Mark served
      </motion.button>
    </motion.article>
  );
}
