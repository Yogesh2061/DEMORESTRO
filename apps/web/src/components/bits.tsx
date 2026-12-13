import { motion } from 'motion/react';
import { ArrowLeft, BellRing, Minus, Plus, Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import type { ReactNode } from 'react';
import { useLangStore, useT } from '../i18n';
import { useUi } from '../store/ui';

/** The South Asian food-label convention: green square + dot for veg, brown square + triangle for non-veg. */
export function VegMark({ veg, className = '' }: { veg: boolean; className?: string }) {
  const { t } = useT();
  const c = veg ? '#3e9b6a' : '#b5482f';
  return (
    <svg viewBox="0 0 16 16" className={`size-4 shrink-0 ${className}`} role="img" aria-label={veg ? t('veg') : t('nonVeg')}>
      <rect x="1" y="1" width="14" height="14" rx="2.5" fill="#fff8ec" stroke={c} strokeWidth="1.6" />
      {veg ? <circle cx="8" cy="8" r="3.4" fill={c} /> : <path d="M8 4.2 11.8 11H4.2z" fill={c} />}
    </svg>
  );
}

function Chili({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
      <path
        d="M11.5 3.2c.6-1 1.6-1.4 2.4-1.2-.8.3-1.3.8-1.4 1.6.9.6 1.1 1.8.6 3C11.6 10 7.4 13.8 2.3 14c-.6 0-.6-.6-.1-.8 3.7-1.5 5.8-4.4 6.6-7.6.4-1.5 1.4-2.5 2.7-2.4z"
        fill={on ? '#e2483d' : 'currentColor'}
        opacity={on ? 1 : 0.22}
      />
    </svg>
  );
}

export function SpiceMeter({ level }: { level: number }) {
  const { t } = useT();
  if (!level) return null;
  return (
    <span className="inline-flex items-center gap-px text-lokta" title={t(`spice${level}` as 'spice1')} aria-label={t(`spice${level}` as 'spice1')}>
      {[1, 2, 3].map((i) => (
        <Chili key={i} on={i <= level} />
      ))}
    </span>
  );
}

export function RatingBadge({ avg, count }: { avg: number; count: number }) {
  const { num, t } = useT();
  return (
    <span className="inline-flex items-center gap-1 text-sm text-lokta-dim" aria-label={`${avg} / 5, ${t('ratings', { n: count })}`}>
      <Star className="size-3.5 fill-marigold text-marigold" aria-hidden />
      <span className="font-semibold text-lokta">{num(avg.toFixed(1))}</span>
      <span>({num(count)})</span>
    </span>
  );
}

export function StarInput({ value, onChange, size = 'md', label }: { value: number; onChange: (n: number) => void; size?: 'md' | 'lg'; label: string }) {
  const { t } = useT();
  const cls = size === 'lg' ? 'size-10' : 'size-8';
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t('stars', { n })}
          whileTap={{ scale: 0.8 }}
          animate={n <= value ? { scale: [1, 1.25, 1], rotate: [0, -12, 0] } : { scale: 1 }}
          transition={{ duration: 0.35, delay: n <= value ? (n - 1) * 0.04 : 0 }}
          onClick={() => onChange(n)}
          className="rounded-md p-0.5"
        >
          <Star className={`${cls} transition-colors ${n <= value ? 'fill-marigold text-marigold' : 'text-current opacity-35'}`} strokeWidth={1.5} />
        </motion.button>
      ))}
    </div>
  );
}

export function QtyStepper({ value, onChange, min = 0, compact = false }: { value: number; onChange: (n: number) => void; min?: number; compact?: boolean }) {
  const { num, t } = useT();
  const s = compact ? 'size-8' : 'size-11';
  return (
    <div className="inline-flex items-center rounded-full bg-maroon-950/50 p-1 ring-1 ring-lokta/10" role="group" aria-label={t('quantity')}>
      <button type="button" className={`${s} grid place-items-center rounded-full text-lokta hover:bg-lokta/10 disabled:opacity-30`} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="−">
        <Minus className="size-4" />
      </button>
      <span className="min-w-7 text-center text-lg font-semibold tabular-nums" aria-live="polite">
        <motion.span key={value} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block">
          {num(value)}
        </motion.span>
      </span>
      <button type="button" className={`${s} grid place-items-center rounded-full bg-marigold text-maroon-950 hover:bg-marigold-deep disabled:opacity-30`} onClick={() => onChange(value + 1)} disabled={value >= 20} aria-label="+">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, t } = useT();
  const setLang = useLangStore((s) => s.setLang);
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
      aria-label={t('switchLangAria')}
      className={`h-9 rounded-full px-3.5 text-sm font-semibold ring-1 ring-lokta/25 backdrop-blur-sm transition hover:bg-lokta/10 ${className}`}
    >
      {t('switchLang')}
    </button>
  );
}

export function TopBar({ title, back, right }: { title: string; back: string; right?: ReactNode }) {
  const { t } = useT();
  const navigate = useNavigate();
  const openWaiter = useUi((s) => s.openWaiter);
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 bg-maroon-900/85 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-md">
      <button type="button" onClick={() => navigate(back)} className="grid size-10 place-items-center rounded-full hover:bg-lokta/10" aria-label={t('back')}>
        <ArrowLeft className="size-5" />
      </button>
      <h1 className="flex-1 truncate font-display text-2xl leading-none text-lokta">{title}</h1>
      {right}
      <button type="button" onClick={() => openWaiter()} className="grid size-10 place-items-center rounded-full hover:bg-lokta/10" aria-label={t('callWaiter')}>
        <BellRing className="size-5 text-marigold" />
      </button>
      <LangToggle />
    </header>
  );
}

const btnBase = 'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100';
export const btn = {
  primary: `${btnBase} bg-marigold text-maroon-950 hover:bg-marigold-deep shadow-[0_8px_24px_-8px_#f2a11f99]`,
  ghost: `${btnBase} ring-1 ring-lokta/25 text-lokta hover:bg-lokta/10`,
  paper: `${btnBase} bg-lokta text-lokta-ink hover:bg-white`,
};

export function LinkButton({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  return (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}
