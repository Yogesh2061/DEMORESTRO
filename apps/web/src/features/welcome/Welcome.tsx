import { useEffect, useState } from 'react';
import { animate, motion, type Variants } from 'motion/react';
import { BellRing, ReceiptText, UtensilsCrossed, ChefHat } from 'lucide-react';
import { Link } from 'react-router';
import { useTable } from '../../store/table';
import { useUi } from '../../store/ui';
import { useT } from '../../i18n';
import { Steam } from '../../components/Steam';
import { DhakaBand } from '../../components/DhakaBand';
import { LangToggle, btn } from '../../components/bits';
import { WifiCard } from './WifiCard';

const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.55 + i * 0.09, type: 'spring', damping: 20, stiffness: 180 } }),
};

function CountUp({ to }: { to: number }) {
  const { num } = useT();
  const [n, setN] = useState(0);
  useEffect(() => {
    const c = animate(0, to, { duration: 0.9, delay: 0.25, ease: [0.2, 0.9, 0.2, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to]);
  return <>{num(n)}</>;
}

export function Welcome() {
  const { ctx, orders } = useTable();
  const openWaiter = useUi((s) => s.openWaiter);
  const { t, L } = useT();
  if (!ctx) return null;
  const { settings, table } = ctx;
  const activeOrders = orders.filter((o) => o.status !== 'served').length;

  return (
    <main>
      {/* Hero: steaming momo + the table number */}
      <section className="relative h-[60dvh] min-h-[420px] overflow-hidden">
        <motion.img
          src="/menu/hero.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ scale: 1.12, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#22060ccc_0%,#22060c33_26%,#3b0d1600_38%,#3b0d16c4_60%,#3b0d16f2_80%,#3b0d16_100%)]" />
        <Steam originY={0.62} spread={0.5} density={38} embers />

        <div className="relative flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1rem)]">
          <motion.div className="flex items-center gap-2.5" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <img src={settings.logo ?? '/logo.svg'} alt="" className="size-11 rounded-xl shadow-lg" />
            <div className="leading-tight">
              <p className="font-display text-xl tracking-wide text-lokta">{settings.name}</p>
              <p className="text-[13px] text-lokta/75">{L(settings.tagline)}</p>
            </div>
          </motion.div>
          <LangToggle className="bg-maroon-950/40" />
        </div>

        <div className="absolute inset-x-0 bottom-0 px-6 pb-4">
          <motion.p className="text-lg text-lokta/85" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            {t('youreAt')}
          </motion.p>
          <h1 className="font-display leading-[0.85] text-lokta" aria-label={t('table', { n: table.number })}>
            <motion.span
              className="mr-3 inline-block text-5xl"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, type: 'spring', damping: 18 }}
            >
              {t('table', { n: '' }).trim()}
            </motion.span>
            <motion.span
              className="inline-block text-[8.5rem] text-marigold drop-shadow-[0_6px_30px_#f2a11f66]"
              initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ delay: 0.25, type: 'spring', damping: 11, stiffness: 140 }}
            >
              <CountUp to={table.number} />
            </motion.span>
          </h1>
        </div>
      </section>

      <DhakaBand />

      <div className="space-y-4 px-5 pb-10 pt-6">
        <motion.div custom={0} variants={rise} initial="hidden" animate="show">
          <Link to="menu" className={`${btn.primary} h-16 w-full text-xl`}>
            <UtensilsCrossed className="size-6" aria-hidden />
            {t('viewMenu')}
          </Link>
        </motion.div>

        <motion.div custom={1} variants={rise} initial="hidden" animate="show" className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => openWaiter()} className={`${btn.ghost} h-14 text-base`}>
            <BellRing className="size-5 text-marigold" aria-hidden />
            {t('callWaiter')}
          </button>
          <Link to="bill" className={`${btn.ghost} h-14 text-base`}>
            <ReceiptText className="size-5 text-marigold" aria-hidden />
            {t('myBill')}
          </Link>
        </motion.div>

        {orders.length > 0 && (
          <motion.div custom={2} variants={rise} initial="hidden" animate="show">
            <Link to="orders" className="flex items-center gap-3 rounded-2xl bg-maroon-800 px-4 py-3.5 ring-1 ring-marigold/30">
              <span className="relative grid size-10 place-items-center rounded-full bg-marigold/15">
                <ChefHat className="size-5 text-marigold" aria-hidden />
                {activeOrders > 0 && <span className="absolute right-0 top-0 size-2.5 animate-ping rounded-full bg-marigold" />}
              </span>
              <span className="flex-1 font-semibold">{t('trackOrders')}</span>
              <span className="text-sm text-lokta-dim">{t('round', { n: orders.length })}</span>
            </Link>
          </motion.div>
        )}

        <motion.div custom={3} variants={rise} initial="hidden" animate="show" className="pt-2">
          <WifiCard wifi={settings.wifi} />
        </motion.div>

        <motion.footer custom={4} variants={rise} initial="hidden" animate="show" className="pt-4 text-center text-sm text-lokta-dim">
          {settings.address} · {settings.phone}
        </motion.footer>
      </div>
    </main>
  );
}
