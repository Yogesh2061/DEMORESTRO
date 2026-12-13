import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { BellRing, ClipboardCheck, CookingPot, HandPlatter, Plus, Star } from 'lucide-react';
import { ORDER_STATUSES, type Order, type OrderStatus } from '@demoresto/shared';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { TopBar, btn } from '../../components/bits';
import { Steam } from '../../components/Steam';

const ICONS: Record<OrderStatus, typeof ClipboardCheck> = {
  received: ClipboardCheck,
  preparing: CookingPot,
  ready: BellRing,
  served: HandPlatter,
};

export function OrdersPage() {
  const orders = useTable((s) => s.orders);
  const { t } = useT();
  const latestFirst = [...orders].sort((a, b) => b.round - a.round);
  const anyServed = orders.some((o) => o.status === 'served');

  return (
    <main className="pb-40">
      <TopBar title={t('ordersTitle')} back=".." />

      {orders.length === 0 ? (
        <div className="px-8 pt-20 text-center">
          <p className="text-lg text-lokta-dim">{t('noOrders')}</p>
          <Link to="../menu" className={`${btn.primary} mt-6 h-12 px-6`}>
            {t('browseMenu')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4 px-4 pt-2">
          {latestFirst.map((o, i) => (
            <OrderCard key={o.id} order={o} featured={i === 0} />
          ))}
        </div>
      )}

      {orders.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-[30rem] gap-2.5 bg-gradient-to-t from-maroon-900 via-maroon-900 to-transparent px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-8">
          <AnimatePresence>
            {anyServed && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <Link to="../review" className={`${btn.paper} h-14 w-full text-lg`}>
                  <Star className="size-5 fill-marigold text-marigold" aria-hidden />
                  {t('rateFood')}
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
          <Link to="../menu" className={`${btn.primary} h-14 w-full text-lg`}>
            <Plus className="size-5" strokeWidth={3} aria-hidden />
            {t('orderMore')}
          </Link>
        </div>
      )}
    </main>
  );
}

function OrderCard({ order, featured }: { order: Order; featured: boolean }) {
  const { t, L, time, num } = useT();
  const step = ORDER_STATUSES.indexOf(order.status);
  const count = order.lines.reduce((n, l) => n + l.qty, 0);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-3xl ring-1 ${featured ? 'bg-maroon-800 ring-marigold/25' : 'bg-maroon-800/50 ring-lokta/10'}`}
    >
      <header className="flex items-baseline justify-between px-5 pt-5">
        <h2 className="font-display text-2xl">{t('round', { n: order.round })}</h2>
        <p className="text-sm text-lokta-dim">{t('orderedAt', { time: time(order.createdAt) })}</p>
      </header>

      {featured && <StageArt status={order.status} />}

      <div className="px-5 pb-1 pt-3">
        <AnimatePresence mode="wait">
          <motion.p
            key={order.status}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`text-lg font-semibold ${order.status === 'ready' ? 'text-marigold' : order.status === 'served' ? 'text-pine' : 'text-lokta'}`}
            aria-live="polite"
          >
            {t(`statusLine_${order.status}`)}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Stepper: Received → Preparing → Ready → Served */}
      <ol className="relative mx-5 mb-5 mt-4 grid grid-cols-4" aria-label={t(`status_${order.status}`)}>
        <div className="absolute left-[12.5%] right-[12.5%] top-5 h-1 rounded-full bg-lokta/10" aria-hidden>
          <motion.div
            className="h-full origin-left rounded-full bg-gradient-to-r from-copper to-marigold"
            initial={false}
            animate={{ scaleX: step / 3 }}
            transition={{ type: 'spring', stiffness: 80, damping: 18 }}
          />
        </div>
        {ORDER_STATUSES.map((s, i) => {
          const Icon = ICONS[s];
          const done = i < step;
          const current = i === step;
          return (
            <li key={s} className="relative flex flex-col items-center gap-1.5" aria-current={current ? 'step' : undefined}>
              <motion.span
                className={`relative grid size-11 place-items-center rounded-full ${current ? 'bg-marigold text-maroon-950' : done ? 'bg-copper text-maroon-950' : 'bg-maroon-900 text-lokta/40 ring-1 ring-lokta/15'}`}
                animate={current && s !== 'served' ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={current ? { repeat: Infinity, duration: 1.6 } : {}}
              >
                {current && s !== 'served' && <span className="absolute inset-0 animate-ping rounded-full bg-marigold/40" />}
                <Icon className="relative size-5" aria-hidden />
              </motion.span>
              <span className={`text-center text-[13px] leading-tight ${current ? 'font-bold text-lokta' : 'text-lokta-dim'}`}>{t(`status_${s}`)}</span>
            </li>
          );
        })}
      </ol>

      <details className="group border-t border-lokta/10 px-5 py-3" open={featured}>
        <summary className="cursor-pointer list-none text-[15px] text-lokta-dim marker:hidden">
          {count === 1 ? t('itemCountOne') : t('itemCount', { n: count })}
        </summary>
        <ul className="mt-2 space-y-1.5">
          {order.lines.map((l) => (
            <li key={l.id} className="flex gap-2 text-[15px]">
              <span className="w-7 shrink-0 font-semibold text-marigold">{num(l.qty)}×</span>
              <span className="flex-1">
                {L(l.name)}
                {l.variantLabel && <span className="text-lokta-dim"> · {L(l.variantLabel)}</span>}
                {l.addonLabels.map((a) => (
                  <span key={a.en} className="text-lokta-dim"> · {L(a)}</span>
                ))}
                {l.lessSpicy && <span className="text-lokta-dim"> · {t('lessSpicy')}</span>}
                {l.note && <span className="block text-sm italic text-copper">“{l.note}”</span>}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </motion.article>
  );
}

/** One illustration per stage; only the newest round gets it. */
function StageArt({ status }: { status: OrderStatus }) {
  return (
    <div className="relative mx-5 mt-4 h-36 overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_85%,#6f1e2b,#3b0d16_70%)]">
      <AnimatePresence mode="wait">
        <motion.div key={status} className="absolute inset-0 grid place-items-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} transition={{ type: 'spring', damping: 16 }}>
          {status === 'received' && (
            <motion.div animate={{ y: [0, -6, 0], rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}>
              <ClipboardCheck className="size-16 text-lokta" strokeWidth={1.4} />
            </motion.div>
          )}
          {status === 'preparing' && (
            <>
              <Steam originY={0.6} spread={0.18} density={26} embers />
              <motion.div className="relative" animate={{ rotate: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 0.6 }}>
                <CookingPot className="size-16 text-marigold" strokeWidth={1.4} />
              </motion.div>
              <div className="absolute bottom-3 flex gap-1" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={i}
                    className="h-3 w-2 rounded-t-full bg-gradient-to-t from-rhodo to-marigold"
                    animate={{ scaleY: [1, 1.8, 0.9, 1.5, 1] }}
                    transition={{ repeat: Infinity, duration: 0.7 + i * 0.07 }}
                  />
                ))}
              </div>
            </>
          )}
          {status === 'ready' && (
            <motion.div animate={{ rotate: [0, -18, 16, -12, 8, 0] }} transition={{ repeat: Infinity, duration: 1.2, repeatDelay: 0.6 }}>
              <BellRing className="size-16 text-marigold" strokeWidth={1.4} />
            </motion.div>
          )}
          {status === 'served' && (
            <motion.div initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 8 }}>
              <HandPlatter className="size-16 text-pine" strokeWidth={1.4} />
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
