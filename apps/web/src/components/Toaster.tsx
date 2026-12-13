import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { useToasts } from '../store/toast';
import { useT } from '../i18n';

const icons = { info: Info, good: CheckCircle2, warn: TriangleAlert };
const tones = {
  info: 'bg-lokta text-lokta-ink',
  good: 'bg-pine text-white',
  warn: 'bg-rhodo text-white',
};

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  const { t, L, money } = useT();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto flex max-w-[30rem] flex-col items-center gap-2 px-4 pt-[calc(max(env(safe-area-inset-top),0.75rem)+3.5rem)]" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = icons[toast.tone];
          const text = t(toast.key, { name: L(toast.name), amount: toast.amount != null ? money(toast.amount) : '', provider: toast.provider === 'esewa' ? 'eSewa' : toast.provider === 'khalti' ? 'Khalti' : (toast.provider ?? '') });
          return (
            <motion.button
              layout
              key={toast.id}
              type="button"
              onClick={() => dismiss(toast.id)}
              initial={{ y: -40, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -30, opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', damping: 22, stiffness: 300 }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-[15px] font-semibold shadow-[0_12px_32px_-8px_#000a] ${tones[toast.tone]}`}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              {toast.round ? `${t('round', { n: toast.round })}: ${text}` : text}
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
