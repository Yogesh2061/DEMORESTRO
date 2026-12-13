import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { Sales } from '../../lib/api/owner';
import { rs } from './ui';

const H = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 52 };

function niceMax(v: number) {
  if (v <= 0) return 100_00;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

/**
 * Daily sales as single-series bars: one hue (marigold), rounded data-ends on the baseline,
 * a 2px gap between bars, recessive grid, a hover/focus tooltip, and a table view.
 */
export function SalesChart({ data }: { data: Sales['byDay'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  // Draw at the container's real width so axis text stays 11px on a phone.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [asTable]);
  const max = niceMax(Math.max(...data.map((d) => d.revenue)));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / data.length;
  const barW = Math.max(4, slot - 2); // 2px surface gap between adjacent bars
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 2, max];
  const dayLabel = (t: number) => new Date(t).toLocaleDateString('en-US', { weekday: 'short' });
  const dateLabel = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="font-display text-3xl tabular-nums">{rs(total)}</p>
        <p className="text-lokta-dim">in the last {data.length} days</p>
        <button type="button" onClick={() => setAsTable((v) => !v)} className="ml-auto text-sm font-semibold text-marigold hover:underline">
          {asTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-y-auto rounded-2xl ring-1 ring-lokta/10">
          <table className="w-full text-left text-[15px]">
            <thead className="sticky top-0 bg-maroon-900 text-sm text-lokta-dim">
              <tr>
                <th className="px-4 py-2 font-semibold">Day</th>
                <th className="px-4 py-2 text-right font-semibold">Bills</th>
                <th className="px-4 py-2 text-right font-semibold">Sales</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-t border-lokta/10">
                  <td className="px-4 py-2">{dateLabel(d.day)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.bills}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{rs(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative" ref={box}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Daily sales for the last ${data.length} days, total ${rs(total)}`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#f4e4c8" strokeOpacity={t === 0 ? 0.25 : 0.08} />
                <text x={PAD.left - 8} y={y(t)} dy="0.35em" textAnchor="end" fontSize="11" fill="#d2bd9c">
                  {t === 0 ? '0' : `${Math.round(t / 100 / 1000)}k`}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = PAD.left + i * slot + (slot - barW) / 2;
              const top = y(d.revenue);
              const hgt = Math.max(0, PAD.top + innerH - top);
              const r = Math.min(4, barW / 2, hgt);
              const isToday = i === data.length - 1;
              const dim = hover !== null && hover !== i;
              return (
                <g key={d.day}>
                  {/* rounded top, square base anchored to the baseline */}
                  <motion.path
                    initial={{ opacity: 0, scaleY: 0 }}
                    animate={{ opacity: dim ? 0.45 : 1, scaleY: 1 }}
                    transition={{ delay: i * 0.025, type: 'spring', damping: 20 }}
                    style={{ originY: 1, transformBox: 'fill-box' }}
                    d={hgt <= 0 ? '' : `M${x},${top + hgt} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + hgt} Z`}
                    fill="#f2a11f"
                  />
                  {/* hit target taller than the mark */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    role="img"
                    aria-label={`${dateLabel(d.day)}: ${rs(d.revenue)} from ${d.bills} bills`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    onTouchStart={() => setHover(i)}
                  />
                  {(isToday || (slot < 34 ? (data.length - 1 - i) % 2 === 0 : true)) && (
                    <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill={isToday ? '#f4e4c8' : '#d2bd9c'} fontWeight={isToday ? 700 : 400}>
                      {isToday ? 'Today' : dayLabel(d.day)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {h && hover !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-lokta px-3 py-2 text-sm text-lokta-ink shadow-xl"
              style={{ left: `${((PAD.left + hover * slot + slot / 2) / W) * 100}%` }}
            >
              <p className="font-semibold">{dateLabel(h.day)}</p>
              <p className="tabular-nums">
                {rs(h.revenue)} · {h.bills} bills
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Ranked single-series bars (one hue) with the value as text beside each bar. */
export function RankBars({ rows }: { rows: { label: string; value: number; display: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[15px]">
          <span className="truncate">{r.label}</span>
          <span className="h-3 rounded-full bg-lokta/5">
            <motion.span
              className="block h-full rounded-full bg-marigold"
              initial={{ width: 0 }}
              animate={{ width: `${(r.value / max) * 100}%` }}
              transition={{ delay: i * 0.05, type: 'spring', damping: 22 }}
            />
          </span>
          <span className="text-right tabular-nums text-lokta-dim">{r.display}</span>
        </li>
      ))}
    </ul>
  );
}
