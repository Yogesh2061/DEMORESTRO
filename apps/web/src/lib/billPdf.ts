import { computeBill, type Order, type Settings, type TableSession } from '@demoresto/shared';

const rs = (p: number) => `Rs ${(p / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/**
 * Builds the bill as a narrow receipt-style PDF. English names are used because the
 * standard PDF fonts have no Devanagari glyphs.
 */
export async function buildBillPdf(settings: Settings, session: TableSession, orders: Order[]): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const lines = orders.flatMap((o) => o.lines);
  const bill = computeBill(lines, settings);
  const rows = orders.reduce((n, o) => n + 1 + o.lines.length, 0);
  const height = 120 + rows * 7 + 50;
  const doc = new jsPDF({ unit: 'mm', format: [80, height] });
  const W = 80;
  let y = 12;

  doc.setFont('helvetica', 'bold').setFontSize(15).text(settings.name, W / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal').setFontSize(8).text(settings.address, W / 2, y, { align: 'center' });
  y += 4;
  doc.text(`Tel ${settings.phone}${settings.pan ? `  ·  PAN ${settings.pan}` : ''}`, W / 2, y, { align: 'center' });
  y += 7;
  doc.setFontSize(9).text(`Table ${session.tableNumber}`, 6, y);
  doc.text(new Date().toLocaleDateString('en-GB'), W - 6, y, { align: 'right' });
  y += 3;
  doc.setLineDashPattern([1, 1], 0).line(6, y, W - 6, y);
  y += 5;

  for (const o of orders) {
    doc.setFont('helvetica', 'bold').setFontSize(8.5).text(`Round ${o.round} · ${time(o.createdAt)}`, 6, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const l of o.lines) {
      const opts = [l.variantLabel?.en, ...l.addonLabels.map((a) => a.en), l.lessSpicy ? 'less spicy' : ''].filter(Boolean).join(', ');
      const name = `${l.qty} x ${l.name.en}${opts ? ` (${opts})` : ''}`;
      const wrapped = doc.splitTextToSize(name, 48) as string[];
      doc.text(wrapped, 6, y);
      doc.text(rs(l.unitPrice * l.qty), W - 6, y, { align: 'right' });
      y += 4.2 * wrapped.length + 1.5;
    }
    y += 1.5;
  }

  doc.line(6, y, W - 6, y);
  y += 5;
  const row = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? 11 : 9);
    doc.text(label, 6, y);
    doc.text(value, W - 6, y, { align: 'right' });
    y += bold ? 7 : 5;
  };
  row('Subtotal', rs(bill.subtotal));
  if (settings.serviceChargePct) row(`Service charge (${settings.serviceChargePct}%)`, rs(bill.serviceCharge));
  if (settings.vatPct) row(`VAT (${settings.vatPct}%)`, rs(bill.vat));
  y += 1;
  row('Total', rs(bill.total), true);
  y += 3;
  doc.setFont('helvetica', 'normal').setFontSize(8).text('Thank you for dining with us!', W / 2, y, { align: 'center' });

  return doc.output('blob');
}
