import { useEffect } from 'react';
import { Link, useLocation, useOutlet, useParams } from 'react-router';
import { Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTable } from '../store/table';
import { useCart } from '../store/cart';
import { useT } from '../i18n';
import { Steam } from '../components/Steam';
import { Toaster } from '../components/Toaster';
import { FlyLayer } from '../components/FlyToCart';
import { WaiterSheet } from '../features/waiter/WaiterSheet';
import { btn } from '../components/bits';

/** Everything under /t/:token. Joins the table session once, then renders the guest screens. */
export function TableShell() {
  const { token = '' } = useParams();
  const { status, error, join, ctx } = useTable();
  const bindSession = useCart((s) => s.bindSession);
  const location = useLocation();
  const outlet = useOutlet();
  const { t } = useT();

  useEffect(() => {
    join(token);
  }, [token, join]);

  useEffect(() => {
    if (ctx) bindSession(ctx.session.id);
  }, [ctx, bindSession]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  if (status === 'error') {
    return (
      <div className="app-column grid place-items-center p-8 text-center">
        <div>
          <img src="/logo.svg" alt="" className="mx-auto mb-6 size-16" />
          <p className="mb-6 text-lg text-lokta">{error}</p>
          <button type="button" className={`${btn.primary} h-12 px-6`} onClick={() => join(token)}>
            {t('tryAgain')}
          </button>
        </div>
      </div>
    );
  }

  // The owner settled the bill. The review page stays reachable for a few hours after paying.
  // The payment result page also stays: paying the whole bill online closes the table.
  if (status === 'closed' && !location.pathname.endsWith('/review') && !location.pathname.includes('/paid/')) {
    const served = useTable.getState().orders.some((o) => o.status === 'served');
    return (
      <div className="app-column grid place-items-center overflow-hidden p-8 text-center">
        <Steam originY={0.5} spread={0.3} density={30} embers />
        <motion.div className="relative" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <img src="/logo.svg" alt="" className="mx-auto size-20" />
          <h1 className="mt-6 font-display text-4xl leading-tight">{t('closedTitle')}</h1>
          <p className="mx-auto mt-3 max-w-xs text-lg text-lokta-dim">{t('closedBody')}</p>
          {served && (
            <Link to="review" className={`${btn.paper} mt-8 h-14 w-full text-lg`}>
              <Star className="size-5 fill-marigold text-marigold" aria-hidden /> {t('rateFood')}
            </Link>
          )}
          <button type="button" className={`${btn.primary} mt-3 h-14 w-full text-lg`} onClick={() => join(token)}>
            {t('startNew')}
          </button>
        </motion.div>
      </div>
    );
  }

  if (status !== 'ready' && status !== 'closed') {
    return (
      <div className="app-column grid place-items-center overflow-hidden">
        <Steam originY={0.55} spread={0.15} density={26} />
        <motion.div className="relative text-center" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <motion.img
            src="/logo.svg"
            alt=""
            className="mx-auto size-20"
            animate={{ y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
          />
          <p className="mt-5 text-lokta-dim">{t('loadingTable')}</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="app-column overflow-x-clip">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {outlet}
        </motion.div>
      </AnimatePresence>
      <WaiterSheet />
      <Toaster />
      <FlyLayer />
    </div>
  );
}
