import type { Bill, Settings } from '@demoresto/shared';
import { useT } from '../../i18n';

/** Subtotal, owner-configured service charge and VAT, and total. Rows with a 0% rate are hidden. */
export function BillSummary({ bill, settings, tone = 'dark' }: { bill: Bill; settings: Settings; tone?: 'dark' | 'paper' }) {
  const { t, money, num } = useT();
  const dim = tone === 'paper' ? 'text-lokta-ink/65' : 'text-lokta-dim';
  return (
    <dl className="space-y-1.5 text-[16px]">
      <div className="flex justify-between">
        <dt className={dim}>{t('subtotal')}</dt>
        <dd className="tabular-nums">{money(bill.subtotal)}</dd>
      </div>
      {settings.serviceChargePct > 0 && (
        <div className="flex justify-between">
          <dt className={dim}>{t('serviceCharge', { pct: num(settings.serviceChargePct) })}</dt>
          <dd className="tabular-nums">{money(bill.serviceCharge)}</dd>
        </div>
      )}
      {settings.vatPct > 0 && (
        <div className="flex justify-between">
          <dt className={dim}>{t('vat', { pct: num(settings.vatPct) })}</dt>
          <dd className="tabular-nums">{money(bill.vat)}</dd>
        </div>
      )}
      <div className={`mt-2 flex items-baseline justify-between border-t border-dashed pt-3 ${tone === 'paper' ? 'border-lokta-ink/25' : 'border-lokta/20'}`}>
        <dt className="text-lg font-bold">{t('total')}</dt>
        <dd className="font-display text-2xl tabular-nums">{money(bill.total)}</dd>
      </div>
    </dl>
  );
}
