import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router';
import { unitPrice } from '@demoresto/shared';
import { useCart, useCartCount } from '../../store/cart';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { useCartBump } from '../../components/FlyToCart';

export function CartBar() {
  const count = useCartCount();
  const lines = useCart((s) => s.lines);
  const items = useTable((s) => s.menu?.items ?? []);
  const bump = useCartBump();
  const controls = useAnimationControls();
  const navigate = useNavigate();
  const { t, money, num } = useT();

  const total = lines.reduce((sum, l) => {
    const item = items.find((m) => m.id === l.itemId);
    return item ? sum + unitPrice(item, l.variantId, l.addonIds) * l.qty : sum;
  }, 0);

  useEffect(() => {
    if (bump) controls.start({ scale: [1, 1.06, 0.98, 1], transition: { duration: 0.45 } });
  }, [bump, controls]);

  return createPortal(
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[30rem] px-4 pb-[max(env(safe-area-inset-bottom),1rem)]"
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: 'spring', damping: 24, stiffness: 260 }}
        >
          <motion.button
            id="cart-target"
            type="button"
            animate={controls}
            onClick={() => navigate('../cart')}
            className="flex h-16 w-full items-center gap-3 rounded-2xl bg-marigold pl-3 pr-5 text-maroon-950 shadow-[0_18px_40px_-12px_#000d]"
          >
            <span className="relative grid size-11 place-items-center rounded-xl bg-maroon-900 text-marigold">
              <ShoppingBag className="size-5" aria-hidden />
              <motion.span
                key={count}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-lokta px-1 text-xs font-bold text-maroon-900"
              >
                {num(count)}
              </motion.span>
            </span>
            <span className="flex-1 text-left leading-tight">
              <span className="block text-sm font-semibold opacity-80">{t('itemsInCart', { n: count })}</span>
              <span className="block text-lg font-bold">{money(total)}</span>
            </span>
            <span className="text-lg font-bold">{t('viewCart')}</span>
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
