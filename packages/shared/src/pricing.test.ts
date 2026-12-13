import { describe, expect, it } from 'vitest';
import { applyCharges, computeBill, splitByItems, splitEqual, unitPrice, seedMenu, wifiQrPayload, escapeWifi } from './index';

const rates = { serviceChargePct: 10, vatPct: 13, vatOnServiceCharge: true };

describe('pricing', () => {
  it('applies service charge then VAT on subtotal + service', () => {
    expect(applyCharges(100000, rates)).toEqual({ subtotal: 100000, serviceCharge: 10000, vat: 14300, total: 124300 });
  });
  it('can exclude service charge from VAT base', () => {
    expect(applyCharges(100000, { ...rates, vatOnServiceCharge: false }).vat).toBe(13000);
  });
  it('handles zero rates', () => {
    expect(applyCharges(5000, { serviceChargePct: 0, vatPct: 0, vatOnServiceCharge: false }).total).toBe(5000);
  });
  it('prices variants and add-ons', () => {
    const momo = seedMenu.find((m) => m.id === 'buff-steam-momo')!;
    expect(unitPrice(momo, 'full', ['cheese'])).toBe(32000 + 6000);
    expect(unitPrice(momo, undefined, [])).toBe(18000);
  });
  it('sums lines', () => {
    expect(computeBill([{ unitPrice: 18000, qty: 2 }, { unitPrice: 7000, qty: 1 }], rates).subtotal).toBe(43000);
  });
  it('splits equally to the paisa', () => {
    const parts = splitEqual(10001, 3);
    expect(parts).toEqual([3334, 3334, 3333]);
    expect(parts.reduce((a, b) => a + b)).toBe(10001);
  });
  it('splits by items, sharing a dish between two people', () => {
    const r = splitByItems([{ unitPrice: 30000, people: [0] }, { unitPrice: 20000, people: [0, 1] }, { unitPrice: 5000, people: [] }], 2, rates);
    expect(r.perPerson.map((b) => b.subtotal)).toEqual([40000, 10000]);
    expect(r.unassigned).toBe(5000);
  });
});

describe('wifi qr', () => {
  it('builds the standard payload', () => {
    expect(wifiQrPayload({ ssid: 'Cafe', password: 'pass', security: 'WPA' })).toBe('WIFI:T:WPA;S:Cafe;P:pass;;');
  });
  it('escapes special characters', () => {
    expect(escapeWifi('a;b,c:d"e\\f')).toBe('a\\;b\\,c\\:d\\"e\\\\f');
  });
  it('omits password for open networks', () => {
    expect(wifiQrPayload({ ssid: 'Open', password: 'x', security: 'nopass' })).toBe('WIFI:T:nopass;S:Open;;');
  });
});
