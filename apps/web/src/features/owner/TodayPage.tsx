import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, CheckCircle2, CookingPot, HandPlatter, Loader2, ReceiptText, TriangleAlert } from 'lucide-react';
import { PAID_VIA, type PaidVia } from '@demoresto/shared';
import { ownerApi, type LiveTable, type Sales, type TodayStats } from '../../lib/api/owner';
import { useStaffLive, useNow } from '../../store/staff';
import { useOwnerTick } from './OwnerApp';
import { Drawer, PageHeader, Panel, notify, rs, rsExact } from './ui';
import { RankBars, SalesChart } from './SalesChart';

/** "just now", "12 min", "1 h 5 min" */
function since(t: number, now: number) {
  const m = Math.max(0, Math.floor((now - t) / 60000));
  if (m < 1) return 'just now';
  return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`;
}

const PAID_LABEL: Record<PaidVia, string> = { cash: 'Cash', card: 'Card', fonepay: 'Fonepay', khalti: 'Khalti', esewa: 'eSewa' };

export function TodayPage() {
  const tick = useOwnerTick((s) => s.tick);
  const orders = useStaffLive((s) => s.orders);
  const [today, setToday] = useState<TodayStats>();
  const [live, setLive] = useState<LiveTable[]>([]);
  const [sales, setSales] = useState<Sales>();
  const [settle, setSettle] = useState<LiveTable | null>(null);
  const now = useNow(20_000);

  const load = useCallback(async () => {
    const [t, l, s] = await Promise.all([ownerApi.today(), ownerApi.live(), ownerApi.sales(14)]);
    setToday(t);
    setLive(l);
    setSales(s);
  }, []);

  // Refetch shortly after any live event (debounced so a burst of events is one request).
  useEffect(() => {
    const id = setTimeout(load, tick ? 400 : 0);
    return () => clearTimeout(id);
  }, [tick, load]);

  const ready = orders.filter((o) => o.status === 'ready').sort((a, b) => (a.statusTimes.ready ?? 0) - (b.statusTimes.ready ?? 0));
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  if (!today || !sales) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  const tiles = [
    { label: 'Sales today', value: rs(today.revenue), note: `${today.bills} bill${today.bills === 1 ? '' : 's'} settled` },
    { label: 'Tables open', value: String(today.openTables), note: today.openTables ? `${rs(today.openValue)} not yet paid` : 'All settled' },
    { label: 'Orders today', value: String(today.orders), note: 'Every round counts as one' },
    { label: 'Average bill', value: today.bills ? rs(today.avgBill) : '—', note: 'Settled bills today' },
  ];

  return (
    <>
      <PageHeader title={hello} sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-3xl bg-maroon-900 p-4 ring-1 ring-lokta/10 lg:p-5">
            <p className="text-sm text-lokta-dim">{t.label}</p>
            <p className="mt-1 font-display text-3xl tabular-nums lg:text-4xl">{t.value}</p>
            <p className="mt-1 text-sm text-lokta-dim">{t.note}</p>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {ready.length > 0 && (
          <motion.section initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden rounded-3xl bg-pine/15 p-4 ring-2 ring-pine/60" aria-label="Ready to serve">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-lokta">
              <HandPlatter className="size-5 text-pine" aria-hidden /> Waiting at the pass
            </h2>
            <div className="flex flex-wrap gap-2">
              {ready.map((o) => (
                <motion.span key={o.id} layout initial={{ scale: 0.7 }} animate={{ scale: 1 }} className="inline-flex items-center gap-2 rounded-full bg-maroon-900 py-1.5 pl-3 pr-4 text-[15px]">
                  <span className="font-display text-xl text-pine">{o.tableNumber}</span>
                  Round {o.round} · <span className="tabular-nums text-lokta-dim">{since(o.statusTimes.ready ?? o.createdAt, now)}</span>
                </motion.span>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <Panel title="Open tables" className="mt-4">
        {live.length === 0 ? (
          <p className="py-6 text-center text-lokta-dim">No one is seated right now. Tables appear here as soon as someone orders.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence>
              {live.map((t) => {
                const cooking = t.orders.filter((o) => o.status === 'received' || o.status === 'preparing').length;
                const readyN = t.orders.filter((o) => o.status === 'ready').length;
                return (
                  <motion.article key={t.session.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="rounded-2xl bg-maroon-950/50 p-4 ring-1 ring-lokta/10">
                    <div className="flex items-start gap-3">
                      <div className="leading-none">
                        <span className="text-xs text-lokta-dim">Table</span>
                        <p className="font-display text-5xl text-marigold">{t.session.tableNumber}</p>
                      </div>
                      <div className="flex-1 text-sm text-lokta-dim">
                        <p>Seated {since(t.session.openedAt, now)}</p>
                        <p>
                          {t.orders.length} round{t.orders.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl tabular-nums">{rs(t.bill.total)}</p>
                        {t.paidOnline > 0 && <p className="text-sm text-pine">{rs(t.paidOnline)} paid online</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-sm">
                      {cooking > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-copper/20 px-2.5 py-1">
                          <CookingPot className="size-3.5" aria-hidden /> {cooking} cooking
                        </span>
                      )}
                      {readyN > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-pine/25 px-2.5 py-1">
                          <HandPlatter className="size-3.5" aria-hidden /> {readyN} ready
                        </span>
                      )}
                      {t.pendingCall && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-marigold/20 px-2.5 py-1 text-marigold">
                          <BellRing className="size-3.5" aria-hidden /> {t.pendingCall.status === 'pending' ? 'Calling' : `${t.pendingCall.acceptedBy} on it`}
                        </span>
                      )}
                      {cooking === 0 && readyN === 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-lokta/10 px-2.5 py-1">
                          <CheckCircle2 className="size-3.5" aria-hidden /> All served
                        </span>
                      )}
                    </div>
                    <button type="button" onClick={() => setSettle(t)} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-lokta font-semibold text-maroon-900 hover:bg-white">
                      <ReceiptText className="size-4" aria-hidden /> Settle bill
                    </button>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </Panel>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Sales">
          <SalesChart data={sales.byDay} />
        </Panel>
        <Panel title="Best sellers">
          {sales.topDishes.length ? (
            <RankBars rows={sales.topDishes.map((d) => ({ label: d.name.en, value: d.qty, display: `${d.qty} sold` }))} />
          ) : (
            <p className="text-lokta-dim">Best sellers appear once bills are settled.</p>
          )}
          <h3 className="mb-3 mt-6 font-semibold text-lokta/85">How guests paid</h3>
          <RankBars
            rows={PAID_VIA.filter((p) => sales.paidVia[p]).map((p) => {
              const sum = Object.values(sales.paidVia).reduce((a, b) => a + (b ?? 0), 0);
              const v = sales.paidVia[p] ?? 0;
              return { label: PAID_LABEL[p], value: v, display: `${Math.round((v / sum) * 100)}%` };
            })}
          />
        </Panel>
      </div>

      <SettleDrawer table={settle} onClose={() => setSettle(null)} onDone={load} />
    </>
  );
}

function SettleDrawer({ table, onClose, onDone }: { table: LiveTable | null; onClose: () => void; onDone: () => void }) {
  const [paidVia, setPaidVia] = useState<PaidVia>('cash');
  const [busy, setBusy] = useState(false);
  const notServed = table?.orders.filter((o) => o.status !== 'served').length ?? 0;

  const confirm = async () => {
    if (!table) return;
    setBusy(true);
    try {
      await ownerApi.closeSession(table.session.id, paidVia);
      notify(`Table ${table.session.tableNumber} settled · ${rsExact(table.bill.total)}`);
      onClose();
      onDone();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={!!table}
      onClose={onClose}
      title={table ? `Table ${table.session.tableNumber} bill` : ''}
      footer={
        table && (
          <button type="button" disabled={busy} onClick={confirm} className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-marigold text-lg font-bold text-maroon-950 disabled:opacity-50">
            {busy && <Loader2 className="size-5 animate-spin" />}
            Mark paid by {PAID_LABEL[paidVia]} · {rsExact(Math.max(0, table.bill.total - table.paidOnline))}
          </button>
        )
      }
    >
      {table && (
        <div className="space-y-5">
          {notServed > 0 && (
            <p className="flex items-start gap-2 rounded-2xl bg-rhodo/15 p-3 text-[15px] ring-1 ring-rhodo/50">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-rhodo" aria-hidden />
              {notServed} round{notServed === 1 ? ' is' : 's are'} not served yet. Settling now closes the table anyway.
            </p>
          )}
          <div className="paper rounded-2xl p-4">
            {table.orders.map((o) => (
              <div key={o.id} className="mb-3">
                <p className="mb-1 text-sm font-semibold text-copper">
                  Round {o.round} · {new Date(o.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                </p>
                {o.lines.map((l) => (
                  <p key={l.id} className="flex justify-between gap-3 text-[15px]">
                    <span>
                      {l.qty}× {l.name.en}
                      {l.variantLabel && <span className="text-lokta-ink/55"> · {l.variantLabel.en}</span>}
                    </span>
                    <span className="tabular-nums">{rsExact(l.unitPrice * l.qty)}</span>
                  </p>
                ))}
              </div>
            ))}
            <dl className="space-y-1 border-t border-dashed border-lokta-ink/25 pt-3 text-[15px]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{rsExact(table.bill.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Service charge</dt>
                <dd className="tabular-nums">{rsExact(table.bill.serviceCharge)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>VAT</dt>
                <dd className="tabular-nums">{rsExact(table.bill.vat)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-lg font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{rsExact(table.bill.total)}</dd>
              </div>
              {table.paidOnline > 0 && (
                <>
                  <div className="flex justify-between text-pine">
                    <dt>Paid online</dt>
                    <dd className="tabular-nums">−{rsExact(table.paidOnline)}</dd>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <dt>Left to collect</dt>
                    <dd className="tabular-nums">{rsExact(Math.max(0, table.bill.total - table.paidOnline))}</dd>
                  </div>
                </>
              )}
            </dl>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">Paid by</legend>
            <div className="grid grid-cols-3 gap-2">
              {PAID_VIA.map((p) => (
                <button key={p} type="button" aria-pressed={paidVia === p} onClick={() => setPaidVia(p)} className={`h-12 rounded-xl font-semibold ring-1 transition ${paidVia === p ? 'bg-marigold text-maroon-950 ring-marigold' : 'ring-lokta/20 hover:bg-lokta/5'}`}>
                  {PAID_LABEL[p]}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-lokta-dim">The guest’s phone shows a thank-you screen, and the next scan at this table starts a fresh bill.</p>
        </div>
      )}
    </Drawer>
  );
}
