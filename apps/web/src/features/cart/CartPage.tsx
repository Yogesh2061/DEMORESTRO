import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useNavigate } from 'react-router';
import { Loader2, NotebookPen, Trash2, UtensilsCrossed } from 'lucide-react';
import confetti from 'canvas-confetti';
import { computeBill, unitPrice } from '@demoresto/shared';
import { useCart, type CartLine } from '../../store/cart';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { QtyStepper, TopBar, VegMark, btn } from '../../components/bits';
import { api } from '../../lib/api';
import { toast } from '../../store/toast';
import { BillSummary } from '../bill/BillSummary';

export function CartPage() {
  const { lines, clear } = useCart();
  const { ctx, menu, orders, addOrder } = useTable();
  const { t, money } = useT();
  const navigate = useNavigate();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  if (!ctx || !menu) return null;
  const priced = lines.flatMap((l) => {
    const item = menu.items.find((m) => m.id === l.itemId);
    return item ? [{ line: l, item, unit: unitPrice(item, l.variantId, l.addonIds) }] : [];
  });
  const bill = computeBill(priced.map((p) => ({ unitPrice: p.unit, qty: p.line.qty })), ctx.settings);
  const blocked = priced.some((p) => p.item.soldOut);

  const place = async () => {
    setPlacing(true);
    setError('');
    try {
      const order = await api.placeOrder(ctx.session.id, lines);
      addOrder(order);
      clear();
      navigator.vibrate?.([40, 40, 80]);
      const colors = ['#f2a11f', '#c7743e', '#f4e4c8', '#e2483d', '#3e9b6a'];
      confetti({ particleCount: 110, spread: 80, origin: { y: 0.85 }, colors, disableForReducedMotion: true });
      setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true }), 180);
      setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true }), 300);
      toast({ key: 'orderPlaced', tone: 'good' });
      navigate('../orders', { state: { justPlaced: order.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <main className="pb-36">
      <TopBar title={t('cartTitle')} back="../menu" />

      {priced.length === 0 ? (
        <div className="px-8 pt-20 text-center">
          <motion.div initial={{ scale: 0.6, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} className="mx-auto mb-6 grid size-24 place-items-center rounded-full bg-maroon-800">
            <UtensilsCrossed className="size-10 text-marigold" aria-hidden />
          </motion.div>
          <p className="text-lg text-lokta-dim">{t('emptyCart')}</p>
          <Link to="../menu" className={`${btn.primary} mt-6 h-12 px-6`}>
            {t('browseMenu')}
          </Link>
        </div>
      ) : (
        <>
          <ul className="px-4">
            <AnimatePresence initial={false}>
              {priced.map(({ line, item, unit }) => (
                <CartRow key={line.key} line={line} unit={unit} itemId={item.id} />
              ))}
            </AnimatePresence>
          </ul>

          <div className="mx-4 mt-4 rounded-3xl bg-maroon-800/70 p-5 ring-1 ring-lokta/10">
            <BillSummary bill={bill} settings={ctx.settings} />
          </div>
          {orders.length > 0 && <p className="mx-6 mt-3 text-sm text-lokta-dim">{t('roundHint', { n: orders.length + 1 })}</p>}

          <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[30rem] bg-gradient-to-t from-maroon-900 via-maroon-900 to-transparent px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-8">
            <AnimatePresence>
              {error && (
                <motion.p role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 rounded-xl bg-rhodo/15 px-4 py-2.5 text-[15px] text-lokta ring-1 ring-rhodo/50">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
            <button type="button" onClick={place} disabled={placing || blocked} className={`${btn.primary} h-16 w-full text-xl`}>
              {placing ? (
                <>
                  <Loader2 className="size-5 animate-spin" aria-hidden /> {t('placing')}
                </>
              ) : (
                t('placeOrder', { price: money(bill.total) })
              )}
            </button>
          </div>
        </>
      )}
    </main>
  );
}

function CartRow({ line, unit, itemId }: { line: CartLine; unit: number; itemId: string }) {
  const { setQty, setNote, remove } = useCart();
  const item = useTable((s) => s.menu?.items.find((m) => m.id === itemId))!;
  const { t, L, money } = useT();
  const [editing, setEditing] = useState(!!line.note);
  const variant = item.variants.find((v) => v.id === line.variantId) ?? item.variants[0];
  const extras = [variant && L(variant.label), ...item.addons.filter((a) => line.addonIds.includes(a.id)).map((a) => L(a.label)), line.lessSpicy && t('lessSpicy')].filter(Boolean);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, x: -80, height: 0, transition: { duration: 0.25 } }}
      className="overflow-hidden border-b border-lokta/10"
    >
      <div className="flex gap-3 py-4">
        <img src={item.photo} alt="" className={`size-16 shrink-0 rounded-xl object-cover ${item.soldOut ? 'grayscale' : ''}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <VegMark veg={item.isVeg} className="mt-1" />
            <p className="flex-1 font-semibold leading-snug">{L(item.name)}</p>
            <p className="font-semibold tabular-nums">{money(unit * line.qty)}</p>
          </div>
          {extras.length > 0 && <p className="mt-0.5 text-sm text-lokta-dim">{extras.join(' · ')}</p>}
          {item.soldOut && <p className="mt-1 text-sm font-semibold text-rhodo">{t('soldOut')}</p>}
          <div className="mt-3 flex items-center justify-between">
            <QtyStepper value={line.qty} onChange={(n) => setQty(line.key, n)} compact />
            <div className="flex items-center gap-1">
              {!editing && (
                <button type="button" onClick={() => setEditing(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-lokta-dim hover:bg-lokta/10">
                  <NotebookPen className="size-4" aria-hidden /> {t('addNote')}
                </button>
              )}
              <button type="button" onClick={() => remove(line.key)} className="grid size-9 place-items-center rounded-full text-lokta-dim hover:bg-rhodo/20 hover:text-rhodo" aria-label={t('remove')}>
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
          {editing && (
            <motion.input
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              autoFocus={!line.note}
              value={line.note}
              onChange={(e) => setNote(line.key, e.target.value)}
              maxLength={140}
              placeholder={t('notePlaceholder')}
              aria-label={t('noteLabel')}
              className="mt-3 h-11 w-full rounded-xl bg-maroon-950/50 px-3.5 text-[15px] placeholder:text-lokta/40 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold"
            />
          )}
        </div>
      </div>
    </motion.li>
  );
}
