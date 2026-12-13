import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { FlaskConical, Loader2, Lock } from 'lucide-react';
import type { OnlineProvider, PaymentOptions } from '@demoresto/shared';
import { api } from '../../lib/api';
import { useT } from '../../i18n';

let optionsPromise: Promise<PaymentOptions> | undefined;
/** Which online checkouts the server offers (fetched once per page load). */
export function usePaymentOptions() {
  const [opts, setOpts] = useState<PaymentOptions>();
  useEffect(() => {
    optionsPromise ??= api.getPaymentOptions().catch(() => ({ khalti: false, esewa: false, sandbox: true }));
    void optionsPromise.then(setOpts);
  }, []);
  return opts;
}

const LABEL: Record<OnlineProvider, string> = { khalti: 'Khalti', esewa: 'eSewa' };
const BRAND: Record<OnlineProvider, string> = { khalti: '#5c2d91', esewa: '#60bb46' };
/** Public test logins from the providers' developer docs. */
const SANDBOX: Record<OnlineProvider, [string, string][]> = {
  esewa: [
    ['eSewa ID', '9711111111'],
    ['Password', 'Test@123'],
    ['MPIN', '1122'],
    ['Token', '123456'],
  ],
  khalti: [
    ['Khalti ID', '9800000000'],
    ['MPIN', '1111'],
    ['OTP', '987654'],
  ],
};

export interface AmountChoice {
  key: string;
  label: string;
  amount: number;
}

/** Choose how much to pay, then hand over to Khalti or eSewa. */
export function OnlinePay({ provider, sessionId, choices, sandbox }: { provider: OnlineProvider; sessionId: string; choices: AmountChoice[]; sandbox: boolean }) {
  const { t, money } = useT();
  const min = provider === 'khalti' ? 1000 : 100; // Khalti's minimum is Rs 10
  const usable = choices.filter((c) => c.amount >= min);
  const [pick, setPick] = useState(usable[0]?.key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chosen = usable.find((c) => c.key === pick) ?? usable[0];

  const go = async () => {
    if (!chosen) return;
    setBusy(true);
    setError('');
    try {
      const start = await api.startPayment(sessionId, provider, chosen.amount, window.location.origin);
      if (start.kind === 'redirect') {
        window.location.href = start.url;
        return;
      }
      // eSewa takes a signed form POST.
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = start.action;
      for (const [name, value] of Object.entries(start.fields)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.append(input);
      }
      document.body.append(form);
      form.submit();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  if (!chosen) return null;

  return (
    <div className="text-left">
      {usable.length > 1 && (
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">{t('payHowMuch')}</legend>
          <div className="grid gap-2">
            {usable.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={c.key === chosen.key}
                onClick={() => setPick(c.key)}
                className={`flex items-center justify-between rounded-2xl px-4 py-3 text-[16px] ring-1 transition ${c.key === chosen.key ? 'bg-lokta text-maroon-900 ring-lokta' : 'ring-lokta/20 hover:bg-lokta/5'}`}
              >
                <span className="font-semibold">{c.label}</span>
                <span className="tabular-nums">{money(c.amount)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        disabled={busy}
        onClick={go}
        className="flex h-16 w-full items-center justify-center gap-2.5 rounded-2xl text-lg font-bold text-white shadow-[0_14px_30px_-12px_#000] disabled:opacity-70"
        style={{ background: BRAND[provider] }}
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-5" aria-hidden />}
        {busy ? t('payOpening', { provider: LABEL[provider] }) : t('payOnlineBtn', { amount: money(chosen.amount), provider: LABEL[provider] })}
      </motion.button>
      {error && (
        <p className="mt-3 text-center text-rhodo" role="alert">
          {error}
        </p>
      )}

      {sandbox && (
        <div className="mt-4 rounded-2xl bg-maroon-950/50 p-3.5 text-sm ring-1 ring-lokta/10">
          <p className="mb-2 flex items-center gap-1.5 text-lokta-dim">
            <FlaskConical className="size-4 text-marigold" aria-hidden /> {t('paySandbox')}
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
            {SANDBOX[provider].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-lokta-dim">{k}</dt>
                <dd className="font-semibold tabular-nums tracking-wide">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
