import type { MenuItem, Paisa, Settings } from './types';

export function unitPrice(item: MenuItem, variantId: string | undefined, addonIds: string[]): Paisa {
  const base = item.variants.length
    ? (item.variants.find((v) => v.id === variantId) ?? item.variants[0]).price
    : item.price;
  const extras = item.addons.filter((a) => addonIds.includes(a.id)).reduce((s, a) => s + a.price, 0);
  return base + extras;
}

/** Lowest price shown on a card ("from Rs 180"). */
export function startingPrice(item: MenuItem): Paisa {
  return item.variants.length ? Math.min(...item.variants.map((v) => v.price)) : item.price;
}

export interface Bill {
  subtotal: Paisa;
  serviceCharge: Paisa;
  vat: Paisa;
  total: Paisa;
}

type Rates = Pick<Settings, 'serviceChargePct' | 'vatPct' | 'vatOnServiceCharge'>;

export function computeBill(lines: { unitPrice: Paisa; qty: number }[], rates: Rates): Bill {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  return applyCharges(subtotal, rates);
}

export function applyCharges(subtotal: Paisa, rates: Rates): Bill {
  const serviceCharge = Math.round((subtotal * rates.serviceChargePct) / 100);
  const vatBase = subtotal + (rates.vatOnServiceCharge ? serviceCharge : 0);
  const vat = Math.round((vatBase * rates.vatPct) / 100);
  return { subtotal, serviceCharge, vat, total: subtotal + serviceCharge + vat };
}

/** Split an amount into n parts that differ by at most 1 paisa and sum exactly. */
export function splitEqual(total: Paisa, n: number): Paisa[] {
  if (n < 1) return [];
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/**
 * Split by items. `shares` maps each priced unit (unitPrice) to the people sharing it.
 * Charges are spread in proportion to each person's subtotal. Unassigned units are returned separately.
 */
export function splitByItems(
  units: { unitPrice: Paisa; people: number[] }[],
  people: number,
  rates: Rates,
): { perPerson: Bill[]; unassigned: Paisa } {
  const subs = new Array<number>(people).fill(0);
  let unassigned = 0;
  for (const u of units) {
    const who = u.people.filter((p) => p >= 0 && p < people);
    if (!who.length) {
      unassigned += u.unitPrice;
      continue;
    }
    splitEqual(u.unitPrice, who.length).forEach((amt, i) => (subs[who[i]] += amt));
  }
  return { perPerson: subs.map((s) => applyCharges(s, rates)), unassigned };
}

export function formatRs(paisa: Paisa, opts: { nepaliDigits?: boolean; decimals?: boolean } = {}): string {
  const rupees = paisa / 100;
  const decimals = opts.decimals ?? !Number.isInteger(rupees);
  const s = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
  return `Rs ${opts.nepaliDigits ? toNepaliDigits(s) : s}`;
}

const NE_DIGITS = '०१२३४५६७८९';
export function toNepaliDigits(s: string | number): string {
  return String(s).replace(/[0-9]/g, (d) => NE_DIGITS[Number(d)]);
}
