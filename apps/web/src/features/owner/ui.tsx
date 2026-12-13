import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ImagePlus, Loader2, TriangleAlert, X } from 'lucide-react';
import { create } from 'zustand';
import { fileToDataUrl, ownerApi } from '../../lib/api/owner';

export const inputCls =
  'h-11 w-full rounded-xl bg-maroon-950/60 px-3.5 text-[16px] text-lokta placeholder:text-lokta/35 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold';

export function Panel({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl bg-maroon-900 p-5 ring-1 ring-lokta/10 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-center gap-3">
          {title && <h2 className="flex-1 font-display text-xl">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end gap-3">
      <div className="mr-auto">
        <h1 className="font-display text-3xl leading-tight lg:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-lokta-dim">{sub}</p>}
      </div>
      {actions}
    </header>
  );
}

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold text-lokta/85">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-lokta-dim">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint, tone = 'pine', compact = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; tone?: 'pine' | 'rhodo'; compact?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5">
      <span className={compact ? 'sr-only lg:not-sr-only lg:flex-1' : 'flex-1'}>
        <span className="block">{label}</span>
        {hint && <span className="block text-sm text-lokta-dim">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-marigold ${checked ? (tone === 'pine' ? 'bg-pine' : 'bg-rhodo') : 'bg-lokta/20'}`}>
        <motion.span className="absolute top-1 size-5 rounded-full bg-white shadow" animate={{ left: checked ? 24 : 4 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
      </span>
    </label>
  );
}

/* ---------- Toasts ---------- */

interface OwnerToast {
  id: number;
  text: string;
  tone: 'good' | 'warn' | 'info';
}
const useOwnerToasts = create<{ list: OwnerToast[] }>()(() => ({ list: [] }));
let seq = 0;
export function notify(text: string, tone: OwnerToast['tone'] = 'good') {
  const id = ++seq;
  useOwnerToasts.setState((s) => ({ list: [...s.list.slice(-3), { id, text, tone }] }));
  setTimeout(() => useOwnerToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) })), 4200);
}
export function OwnerToaster() {
  const list = useOwnerToasts((s) => s.list);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-auto lg:items-end" role="status" aria-live="polite">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className={`flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold shadow-2xl ${t.tone === 'good' ? 'bg-pine text-white' : t.tone === 'warn' ? 'bg-rhodo text-white' : 'bg-lokta text-lokta-ink'}`}
          >
            {t.tone === 'warn' ? <TriangleAlert className="size-5" /> : <CheckCircle2 className="size-5" />}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Drawer: full screen on phones, side panel on desktop ---------- */

export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-maroon-950/70 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative flex h-full w-full flex-col bg-maroon-900 shadow-2xl lg:max-w-xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          >
            <header className="flex items-center gap-3 border-b border-lokta/10 px-5 pb-4 pt-[max(env(safe-area-inset-top),1rem)]">
              <h2 className="flex-1 truncate font-display text-2xl">{title}</h2>
              <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-lokta/10" aria-label="Close">
                <X className="size-5" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
            {footer && <footer className="border-t border-lokta/10 px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-4">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Destructive actions ask for a second tap instead of a browser dialog. */
export function ConfirmButton({ onConfirm, children, confirmText, className = '' }: { onConfirm: () => void | Promise<void>; children: ReactNode; confirmText: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          timer.current = setTimeout(() => setArmed(false), 3500);
          return;
        }
        clearTimeout(timer.current);
        setArmed(false);
        await onConfirm();
      }}
      className={`${className} ${armed ? 'bg-rhodo text-white ring-rhodo' : ''}`}
    >
      {armed ? confirmText : children}
    </button>
  );
}

/** Uploads a picture and hands back its URL. */
export function ImagePicker({ value, onChange, label, square = false, png = false }: { value?: string; onChange: (url: string | undefined) => void; label: string; square?: boolean; png?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-lokta/85">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-maroon-950/60 ring-1 ring-lokta/15 hover:ring-marigold ${square ? 'size-28' : 'h-28 w-40'}`}
          aria-label={value ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
        >
          {value ? <img src={value} alt="" className={`h-full w-full ${png ? 'bg-white object-contain p-1.5' : 'object-cover'}`} /> : <ImagePlus className="size-7 text-lokta/40" />}
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-maroon-950/70">
              <Loader2 className="size-6 animate-spin text-marigold" />
            </span>
          )}
        </button>
        <div className="space-y-1.5 text-sm">
          <button type="button" onClick={() => input.current?.click()} className="font-semibold text-marigold hover:underline">
            {value ? 'Replace' : 'Upload'}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(undefined)} className="block text-lokta-dim hover:text-lokta">
              Remove
            </button>
          )}
          {err && <p className="text-rhodo">{err}</p>}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          setErr('');
          try {
            const { url } = await ownerApi.upload(await fileToDataUrl(f, png ? 900 : 1200));
            onChange(url);
          } catch (x) {
            setErr(x instanceof Error ? x.message : String(x));
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

export const rs = (paisa: number) => `Rs ${(paisa / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const rsExact = (paisa: number) => `Rs ${(paisa / 100).toLocaleString('en-IN', { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
