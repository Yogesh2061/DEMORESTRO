import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, CircleHelp, ClipboardList, GlassWater, Loader2, ReceiptText, Sparkles, UserRound } from 'lucide-react';
import { CALL_COOLDOWN_MS, CALL_REASONS, type CallReason } from '@demoresto/shared';
import { Sheet } from '../../components/Sheet';
import { btn } from '../../components/bits';
import { useUi } from '../../store/ui';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { api, CooldownError } from '../../lib/api';

const ICONS: Record<CallReason, typeof GlassWater> = {
  water: GlassWater,
  help: CircleHelp,
  order: ClipboardList,
  bill: ReceiptText,
  clean: Sparkles,
};

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function WaiterSheet() {
  const { waiterOpen, closeWaiter } = useUi();
  const { t } = useT();
  return (
    <Sheet open={waiterOpen} onClose={closeWaiter} label={t('waiterTitle')}>
      <WaiterBody />
    </Sheet>
  );
}

function WaiterBody() {
  const { waiterReason, closeWaiter } = useUi();
  const { ctx, call, setCall } = useTable();
  const { t, num } = useT();
  const [reason, setReason] = useState<CallReason | undefined>(waiterReason);
  const [sending, setSending] = useState(false);
  const now = useNow(true);

  const remaining = call ? Math.max(0, call.createdAt + CALL_COOLDOWN_MS - now) : 0;
  const coolingDown = remaining > 0;
  const showStatus = call && coolingDown && call.status !== 'done';

  const send = async () => {
    if (!ctx || !reason) return;
    setSending(true);
    try {
      const c = await api.callWaiter(ctx.session.id, reason);
      setCall(c);
      navigator.vibrate?.(60);
    } catch (e) {
      if (!(e instanceof CooldownError)) throw e;
    } finally {
      setSending(false);
    }
  };

  const secs = Math.ceil(remaining / 1000);
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <div className="px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-9">
      <h2 className="font-display text-3xl">{t('waiterTitle')}</h2>

      <AnimatePresence mode="wait">
        {showStatus ? (
          <motion.div key="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="py-6 text-center" aria-live="polite">
            {call.status === 'pending' ? (
              <>
                <div className="relative mx-auto grid size-28 place-items-center">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="absolute inset-0 rounded-full border-2 border-marigold"
                      initial={{ scale: 0.5, opacity: 0.8 }}
                      animate={{ scale: 1.5, opacity: 0 }}
                      transition={{ repeat: Infinity, duration: 1.8, delay: i * 0.6, ease: 'easeOut' }}
                    />
                  ))}
                  <motion.span className="grid size-20 place-items-center rounded-full bg-marigold" animate={{ rotate: [0, -16, 14, -10, 6, 0] }} transition={{ repeat: Infinity, duration: 1, repeatDelay: 0.4 }}>
                    <BellRing className="size-9 text-maroon-950" />
                  </motion.span>
                </div>
                <p className="mt-6 text-xl font-semibold">{t('calling')}</p>
                <p className="mt-1 text-lokta-dim">{t('callingHint')}</p>
              </>
            ) : (
              <>
                <motion.div className="mx-auto grid size-24 place-items-center rounded-full bg-pine" initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 9 }}>
                  <motion.span animate={{ x: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 0.5 }}>
                    <UserRound className="size-11 text-white" />
                  </motion.span>
                </motion.div>
                <p className="mt-6 text-xl font-semibold">{t('coming', { name: call.acceptedBy ?? '' })}</p>
                <p className="mt-1 text-lokta-dim">{t(`reason_${call.reason}`)}</p>
              </>
            )}
            <CooldownRing remaining={remaining} label={t('cooldown', { time: num(mmss) })} />
            <button type="button" onClick={closeWaiter} className={`${btn.ghost} mt-6 h-12 w-full`}>
              {t('close')}
            </button>
          </motion.div>
        ) : (
          <motion.div key="pick" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className="mt-1 text-lokta-dim">{t('waiterAsk')}</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t('waiterAsk')}>
              {CALL_REASONS.map((r, i) => {
                const Icon = ICONS[r];
                const on = reason === r;
                return (
                  <motion.button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setReason(r)}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    whileTap={{ scale: 0.95 }}
                    className={`flex h-[72px] items-center gap-3 rounded-2xl px-4 text-left text-[16px] font-semibold transition ${i === CALL_REASONS.length - 1 ? 'col-span-2' : ''} ${on ? 'bg-marigold text-maroon-950' : 'bg-maroon-950/40 ring-1 ring-lokta/15 hover:bg-lokta/5'}`}
                  >
                    <Icon className={`size-6 shrink-0 ${on ? '' : 'text-marigold'}`} aria-hidden />
                    {t(`reason_${r}`)}
                  </motion.button>
                );
              })}
            </div>
            <button type="button" onClick={send} disabled={!reason || sending || coolingDown} className={`${btn.primary} mt-5 h-16 w-full text-xl`}>
              {sending ? <Loader2 className="size-6 animate-spin" /> : <BellRing className="size-6" aria-hidden />}
              {t('sendCall')}
            </button>
            {coolingDown && (
              <div className="text-center">
                <CooldownRing remaining={remaining} label={t('cooldown', { time: num(mmss) })} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CooldownRing({ remaining, label }: { remaining: number; label: string }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <div className="mt-6 inline-flex items-center gap-2.5 text-sm text-lokta-dim">
      <svg viewBox="0 0 36 36" className="size-8 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
        <circle cx="18" cy="18" r={r} fill="none" stroke="#f2a11f" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - remaining / CALL_COOLDOWN_MS)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
      </svg>
      {label}
    </div>
  );
}
