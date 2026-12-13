import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { Download, HandCoins, Loader2, QrCode, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { computeBill, splitByItems, splitEqual, type PaymentMethod } from '@demoresto/shared';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { QtyStepper, TopBar, btn } from '../../components/bits';
import { Sheet } from '../../components/Sheet';
import { BillSummary } from './BillSummary';
import { api } from '../../lib/api';
import { buildBillPdf } from '../../lib/billPdf';
import { OnlinePay, usePaymentOptions, type AmountChoice } from './OnlinePay';

type SplitMode = 'none' | 'equal' | 'items';
const PERSON_COLORS = ['#f2a11f', '#3e9b6a', '#c7743e', '#e2483d', '#7aa7d9', '#c58ad6', '#f4e4c8', '#9bc53d'];

export function BillPage() {
  const { ctx, orders, setCall, payments } = useTable();
  const online = usePaymentOptions();
  const { t, L, money, time, num } = useT();
  const [mode, setMode] = useState<SplitMode>('none');
  const [people, setPeople] = useState(2);
  const [assign, setAssign] = useState<Record<string, number[]>>({});
  const [payWith, setPayWith] = useState<PaymentMethod | null>(null);
  const [counterAsked, setCounterAsked] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'share' | null>(null);

  const allLines = useMemo(() => orders.flatMap((o) => o.lines), [orders]);
  const units = useMemo(
    () => allLines.flatMap((l) => Array.from({ length: l.qty }, (_, i) => ({ key: `${l.id}:${i}`, line: l }))),
    [allLines],
  );

  if (!ctx) return null;
  const { settings, session } = ctx;
  const bill = computeBill(allLines, settings);
  const paidOnline = payments.reduce((sum, p) => sum + p.amount, 0);
  const due = Math.max(0, bill.total - paidOnline);

  const itemSplit = splitByItems(
    units.map((u) => ({ unitPrice: u.line.unitPrice, people: assign[u.key] ?? [] })),
    people,
    settings,
  );

  const togglePerson = (key: string, p: number) =>
    setAssign((a) => {
      const cur = a[key] ?? [];
      return { ...a, [key]: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] };
    });

  const payAtCounter = async () => {
    setCounterAsked(true);
    try {
      setCall(await api.callWaiter(session.id, 'bill'));
    } catch {
      /* already called recently: the counter hint still applies */
    }
  };

  const fileName = `${settings.name}-table-${session.tableNumber}-bill.pdf`;
  const download = async () => {
    setBusy('pdf');
    const blob = await buildBillPdf(settings, session, orders);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setBusy(null);
  };
  const share = async () => {
    setBusy('share');
    try {
      const blob = await buildBillPdf(settings, session, orders);
      const file = new File([blob], fileName, { type: 'application/pdf' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${settings.name} bill` });
      } else if (navigator.share) {
        await navigator.share({ title: `${settings.name} bill`, text: `${settings.name} · Table ${session.tableNumber} · Total ${money(bill.total)}` });
      } else {
        await download();
      }
    } catch {
      /* share sheet dismissed */
    }
    setBusy(null);
  };

  if (!orders.length) {
    return (
      <main>
        <TopBar title={t('billTitle')} back=".." />
        <div className="px-8 pt-20 text-center">
          <p className="text-lg text-lokta-dim">{t('billEmpty')}</p>
          <Link to="../menu" className={`${btn.primary} mt-6 h-12 px-6`}>
            {t('browseMenu')}
          </Link>
        </div>
      </main>
    );
  }

  // Online: pay what's left, or one person's part when the bill is split.
  const choices: AmountChoice[] = [{ key: 'all', label: t('payWhole'), amount: due }];
  if (mode === 'equal') {
    const share = Math.min(due, splitEqual(bill.total, people)[0]);
    if (share < due) choices.push({ key: 'share', label: t('payShare'), amount: share });
  }
  if (mode === 'items') {
    itemSplit.perPerson.forEach((b, i) => {
      const amount = Math.min(due, b.total);
      if (amount > 0 && amount < due) choices.push({ key: `p${i}`, label: t('payPerson', { n: i + 1 }), amount });
    });
  }
  const onlineFor = (id: PaymentMethod['id']) => (id === 'khalti' || id === 'esewa') && !!online?.[id];

  const modes: { id: SplitMode; label: string }[] = [
    { id: 'none', label: t('splitNone') },
    { id: 'equal', label: t('splitEqual') },
    { id: 'items', label: t('splitItems') },
  ];

  return (
    <main className="pb-12">
      <TopBar title={t('billTitle')} back=".." />

      {/* The receipt unrolls from the top like paper out of a printer */}
      <motion.section
        className="paper receipt-edge-bottom relative mx-4 mt-2 px-5 pb-10 pt-6 shadow-[0_24px_50px_-20px_#000]"
        initial={{ clipPath: 'inset(0 0 100% 0)' }}
        animate={{ clipPath: 'inset(0 0 0% 0)' }}
        transition={{ duration: 1.1, ease: [0.3, 0.7, 0.2, 1] }}
        aria-label={t('billTitle')}
      >
        <header className="text-center">
          <img src={settings.logo ?? '/logo.svg'} alt="" className="mx-auto size-11 rounded-xl" />
          <p className="mt-2 font-display text-2xl text-maroon-800">{settings.name}</p>
          <p className="text-sm text-lokta-ink/60">{settings.address}</p>
          <p className="mt-2 text-sm font-semibold">{t('billFor', { n: session.tableNumber, time: time(session.openedAt) })}</p>
        </header>
        <div className="my-4 border-t border-dashed border-lokta-ink/25" />
        {orders.map((o, oi) => (
          <motion.div key={o.id} className="mb-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + oi * 0.12 }}>
            <p className="mb-1.5 flex justify-between text-sm font-semibold text-copper">
              <span>{t('round', { n: o.round })}</span>
              <span>{time(o.createdAt)}</span>
            </p>
            <ul className="space-y-1">
              {o.lines.map((l) => (
                <li key={l.id} className="flex gap-2 text-[15px]">
                  <span className="w-6 shrink-0 tabular-nums text-lokta-ink/60">{num(l.qty)}×</span>
                  <span className="flex-1 leading-snug">
                    {L(l.name)}
                    {(l.variantLabel || l.addonLabels.length > 0) && (
                      <span className="block text-[13px] text-lokta-ink/55">{[L(l.variantLabel), ...l.addonLabels.map((a) => L(a))].filter(Boolean).join(' · ')}</span>
                    )}
                  </span>
                  <span className="tabular-nums">{money(l.unitPrice * l.qty)}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        ))}
        <div className="border-t border-dashed border-lokta-ink/25 pt-3">
          <BillSummary bill={bill} settings={settings} tone="paper" />
          {payments.length > 0 && (
            <div className="mt-3 space-y-1 border-t border-dashed border-lokta-ink/25 pt-3 text-[15px]">
              {payments.map((p) => (
                <p key={p.id} className="flex justify-between text-pine">
                  <span>
                    {t('paidOnline', { provider: p.provider === 'esewa' ? 'eSewa' : 'Khalti' })} · {time(p.paidAt ?? p.createdAt)}
                  </span>
                  <span className="tabular-nums">−{money(p.amount)}</span>
                </p>
              ))}
              <p className="flex justify-between pt-1 text-lg font-bold">
                <span>{t('stillToPay')}</span>
                <span className="tabular-nums">{money(due)}</span>
              </p>
            </div>
          )}
        </div>
      </motion.section>

      <div className="mt-4 grid grid-cols-2 gap-2.5 px-4">
        <button type="button" onClick={download} disabled={!!busy} className={`${btn.ghost} h-12`}>
          {busy === 'pdf' ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" aria-hidden />}
          {t('downloadPdf')}
        </button>
        <button type="button" onClick={share} disabled={!!busy} className={`${btn.ghost} h-12`}>
          {busy === 'share' ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" aria-hidden />}
          {t('shareBill')}
        </button>
      </div>

      {/* Split */}
      <section className="mx-4 mt-8" aria-labelledby="split-h">
        <h2 id="split-h" className="font-display text-2xl">
          {t('splitTitle')}
        </h2>
        <div className="relative mt-3 grid grid-cols-3 rounded-2xl bg-maroon-950/50 p-1 ring-1 ring-lokta/10" role="tablist">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`relative z-10 h-11 rounded-xl text-[15px] font-semibold transition-colors ${mode === m.id ? 'text-maroon-950' : 'text-lokta/70'}`}
            >
              {mode === m.id && <motion.span layoutId="split-pill" className="absolute inset-0 -z-10 rounded-xl bg-marigold" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              {m.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {mode !== 'none' && (
            <motion.div key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold">{t('people')}</span>
                <QtyStepper value={people} onChange={(n) => setPeople(Math.max(2, Math.min(8, n)))} min={2} compact />
              </div>

              {mode === 'equal' && (
                <div className="mt-4 rounded-2xl bg-maroon-800/70 p-4 ring-1 ring-lokta/10">
                  <p className="text-lokta-dim">{t('eachPays')}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {splitEqual(bill.total, people).map((amt, i) => (
                      <motion.div key={i} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-2 rounded-full bg-maroon-950/50 py-1.5 pl-1.5 pr-3.5">
                        <Avatar i={i} />
                        <span className="font-semibold tabular-nums">{money(amt)}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}

              {mode === 'items' && (
                <div className="mt-4 space-y-4">
                  <p className="text-[15px] text-lokta-dim">{t('assignHint')}</p>
                  <ul className="divide-y divide-lokta/10 rounded-2xl bg-maroon-800/70 px-4 ring-1 ring-lokta/10">
                    {units.map((u) => (
                      <li key={u.key} className="py-3">
                        <div className="flex justify-between gap-2 text-[15px]">
                          <span className="truncate">{L(u.line.name)}</span>
                          <span className="tabular-nums text-lokta-dim">{money(u.line.unitPrice)}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {Array.from({ length: people }, (_, p) => {
                            const on = (assign[u.key] ?? []).includes(p);
                            return (
                              <button
                                key={p}
                                type="button"
                                aria-pressed={on}
                                aria-label={t('person', { n: p + 1 })}
                                onClick={() => togglePerson(u.key, p)}
                                className={`rounded-full p-0.5 transition ${on ? 'ring-2 ring-lokta' : 'opacity-35 grayscale hover:opacity-70'}`}
                              >
                                <Avatar i={p} />
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="grid gap-2">
                    {itemSplit.perPerson.map((b, i) => (
                      <div key={i} className="flex items-center gap-3 rounded-2xl bg-maroon-950/40 px-3 py-2.5">
                        <Avatar i={i} />
                        <span className="flex-1">{t('person', { n: i + 1 })}</span>
                        <motion.span key={b.total} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-semibold tabular-nums">
                          {money(b.total)}
                        </motion.span>
                      </div>
                    ))}
                    {itemSplit.unassigned > 0 && <p className="text-sm text-marigold">{t('unassigned', { amount: money(itemSplit.unassigned) })}</p>}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Pay */}
      <section className="mx-4 mt-8" aria-labelledby="pay-h">
        <h2 id="pay-h" className="font-display text-2xl">
          {t('payTitle')}
        </h2>
        <div className="mt-3 grid gap-2.5">
          <button type="button" onClick={payAtCounter} className="flex items-center gap-3 rounded-2xl bg-maroon-800/70 p-4 text-left ring-1 ring-lokta/10 hover:bg-maroon-800">
            <span className="grid size-11 place-items-center rounded-xl bg-marigold/15">
              <HandCoins className="size-6 text-marigold" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{t('payCounter')}</span>
              <AnimatePresence>
                {counterAsked && (
                  <motion.span initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="block text-sm text-lokta-dim">
                    {t('payCounterHint')}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </button>
          <div className="grid grid-cols-3 gap-2.5">
            {settings.payments
              .filter((p) => p.enabled)
              .map((p) => (
                <button key={p.id} type="button" onClick={() => setPayWith(p)} className="flex flex-col items-center gap-2 rounded-2xl bg-maroon-800/70 px-2 py-4 ring-1 ring-lokta/10 hover:bg-maroon-800">
                  <PayLogo id={p.id} />
                  <span className="text-sm font-semibold">{p.label}</span>
                </button>
              ))}
          </div>
        </div>
      </section>

      <Sheet open={!!payWith} onClose={() => setPayWith(null)} label={payWith ? t('payWith', { name: payWith.label }) : ''}>
        {payWith && (
          <div className="px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-10 text-center">
            <h2 className="font-display text-2xl">{t('payWith', { name: payWith.label })}</h2>
            <p className="mt-1 font-display text-4xl text-marigold">{money(due)}</p>
            {onlineFor(payWith.id) && (
              <div className="mt-5">
                <OnlinePay provider={payWith.id as 'khalti' | 'esewa'} sessionId={session.id} choices={choices} sandbox={!!online?.sandbox} />
                <p className="mt-6 text-sm text-lokta-dim">{t('payOrScan', { name: payWith.label })}</p>
              </div>
            )}
            <motion.div initial={{ scale: 0.8, rotate: -4, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', damping: 14 }} className={`mx-auto w-fit rounded-3xl bg-white ${onlineFor(payWith.id) ? 'mt-2 p-3' : 'mt-5 p-4'}`}>
              {payWith.qrImage ? (
                <img src={payWith.qrImage} alt={`${payWith.label} QR`} className={onlineFor(payWith.id) ? 'size-36' : 'size-56'} />
              ) : (
                <QRCodeSVG value={payWith.qrPayload ?? ''} size={onlineFor(payWith.id) ? 144 : 224} fgColor="#2a1a12" level="M" />
              )}
            </motion.div>
            {!onlineFor(payWith.id) && (
              <>
                <p className="mx-auto mt-5 max-w-xs text-[15px] text-lokta-dim">{t('payQrHint', { name: payWith.label, amount: money(due) })}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lokta/10 px-3 py-1 text-xs text-lokta/70">
                  <QrCode className="size-3.5" aria-hidden /> Demo QR · no real payment
                </p>
              </>
            )}
          </div>
        )}
      </Sheet>
    </main>
  );
}

function Avatar({ i }: { i: number }) {
  const { num } = useT();
  return (
    <span className="grid size-8 place-items-center rounded-full text-sm font-bold text-maroon-950" style={{ background: PERSON_COLORS[i % PERSON_COLORS.length] }}>
      {num(i + 1)}
    </span>
  );
}

/** Simple brand-color wordmarks (no third-party logo files). */
function PayLogo({ id }: { id: PaymentMethod['id'] }) {
  const map = { fonepay: ['#d7262f', 'F'], khalti: ['#5c2d91', 'K'], esewa: ['#60bb46', 'e'] } as const;
  const [bg, ch] = map[id];
  return (
    <span className="grid size-11 place-items-center rounded-xl font-display text-2xl text-white" style={{ background: bg }} aria-hidden>
      {ch}
    </span>
  );
}
