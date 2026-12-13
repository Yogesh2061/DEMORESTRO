import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { CircleAlert, Clock, Loader2, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { OnlineProvider, PaymentResult } from '@demoresto/shared';
import { api } from '../../lib/api';
import { useT } from '../../i18n';
import { useTable } from '../../store/table';
import { btn } from '../../components/bits';

type State = { kind: 'checking' } | { kind: 'done'; result: PaymentResult } | { kind: 'failed' } | { kind: 'error'; message: string };
const LABEL: Record<OnlineProvider, string> = { khalti: 'Khalti', esewa: 'eSewa' };

/**
 * Khalti and eSewa send the guest back here (/t/:token/paid/:provider).
 * The server checks the payment with the provider before anything is shown as paid.
 */
export function PaymentReturn() {
  const { provider: raw } = useParams();
  const provider: OnlineProvider = raw === 'khalti' ? 'khalti' : 'esewa';
  const [params] = useSearchParams();
  const { t, money } = useT();
  const orders = useTable((s) => s.orders);
  const [state, setState] = useState<State>({ kind: 'checking' });
  const started = useRef(false);

  const check = async () => {
    setState({ kind: 'checking' });
    const pidx = params.get('pidx');
    const data = params.get('data');
    if (params.has('failed') || (provider === 'khalti' && !pidx) || (provider === 'esewa' && !data)) return setState({ kind: 'failed' });
    try {
      const result = await api.confirmPayment(provider, provider === 'khalti' ? { pidx: pidx! } : { data: data! });
      if (result.payment.status === 'failed') return setState({ kind: 'failed' });
      setState({ kind: 'done', result });
      if (result.payment.status === 'paid') {
        navigator.vibrate?.(80);
        void confetti({ particleCount: 110, spread: 75, origin: { y: 0.35 }, colors: ['#f2a11f', '#f4e4c8', '#3e9b6a', '#e2483d'] });
      }
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  useEffect(() => {
    if (started.current) return; // StrictMode runs effects twice; check once
    started.current = true;
    void check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const served = orders.some((o) => o.status === 'served');
  const name = LABEL[provider];

  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12 text-center">
      <div className="w-full max-w-sm">
        {state.kind === 'checking' && (
          <>
            <Loader2 className="mx-auto size-12 animate-spin text-marigold" />
            <p className="mt-5 text-lg text-lokta-dim">{t('checkingPayment', { provider: name })}</p>
          </>
        )}

        {state.kind === 'done' && state.result.payment.status === 'paid' && (
          <>
            <motion.svg viewBox="0 0 96 96" className="mx-auto size-28" initial="hidden" animate="shown" aria-hidden>
              <motion.circle cx="48" cy="48" r="44" fill="#3e9b6a" variants={{ hidden: { scale: 0 }, shown: { scale: 1 } }} transition={{ type: 'spring', damping: 12 }} style={{ originX: '50%', originY: '50%' }} />
              <motion.path d="M28 50 L42 63 L69 35" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" variants={{ hidden: { pathLength: 0 }, shown: { pathLength: 1 } }} transition={{ delay: 0.25, duration: 0.45 }} />
            </motion.svg>
            <h1 className="mt-6 font-display text-4xl">{t('paidTitle')}</h1>
            <p className="mt-2 text-lg">{t('paidBody', { amount: money(state.result.payment.amount), provider: name })}</p>
            <p className="mt-1 text-lokta-dim">{state.result.due > 0 ? t('paidPartial', { amount: money(state.result.due) }) : t('paidSettled')}</p>
            {state.result.payment.ref && <p className="mt-3 text-sm text-lokta/50">Ref {state.result.payment.ref}</p>}
            <div className="mt-8 grid gap-3">
              {state.result.due > 0 ? (
                <Link to="../../bill" relative="path" className={`${btn.primary} h-14 text-lg`}>
                  {t('backToBill')}
                </Link>
              ) : (
                served && (
                  <Link to="../../review" relative="path" className={`${btn.paper} h-14 text-lg`}>
                    <Star className="size-5 fill-marigold text-marigold" aria-hidden /> {t('rateFood')}
                  </Link>
                )
              )}
            </div>
          </>
        )}

        {state.kind === 'done' && state.result.payment.status === 'pending' && (
          <>
            <Clock className="mx-auto size-14 text-marigold" aria-hidden />
            <h1 className="mt-5 font-display text-3xl">{t('payPendingTitle')}</h1>
            <p className="mt-2 text-lokta-dim">{t('payPendingBody', { provider: name })}</p>
            <button type="button" onClick={check} className={`${btn.primary} mt-8 h-14 w-full text-lg`}>
              {t('checkAgain')}
            </button>
          </>
        )}

        {(state.kind === 'failed' || state.kind === 'error') && (
          <>
            <CircleAlert className="mx-auto size-14 text-rhodo" aria-hidden />
            <h1 className="mt-5 font-display text-3xl">{t('payFailedTitle')}</h1>
            <p className="mt-2 text-lokta-dim">{state.kind === 'error' ? state.message : t('payFailedBody')}</p>
            <Link to="../../bill" relative="path" className={`${btn.primary} mt-8 h-14 w-full text-lg`}>
              {t('backToBill')}
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
