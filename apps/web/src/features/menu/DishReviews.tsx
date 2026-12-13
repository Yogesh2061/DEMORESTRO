import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import type { PublicReview } from '@demoresto/shared';
import { api } from '../../lib/api';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';

/** Recent public reviews of a dish, with the owner's replies. Renders nothing if there are none. */
export function DishReviews({ itemId }: { itemId: string }) {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const name = useTable((s) => s.ctx?.settings.name ?? '');
  const { t, num } = useT();

  useEffect(() => {
    api.getDishReviews(itemId).then(setReviews, () => setReviews([]));
  }, [itemId]);

  if (!reviews.length) return null;
  return (
    <section aria-label={t('guestsSay')}>
      <h3 className="mb-2 text-lg font-semibold">{t('guestsSay')}</h3>
      <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
        {reviews.map((r, i) => (
          <motion.figure
            key={r.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.06 }}
            className="w-64 shrink-0 snap-start rounded-2xl bg-maroon-950/50 p-3.5 ring-1 ring-lokta/10"
          >
            <div className="flex items-center gap-0.5" aria-label={t('stars', { n: r.rating })}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={`size-3.5 ${n <= r.rating ? 'fill-marigold text-marigold' : 'text-lokta/25'}`} aria-hidden />
              ))}
              <span className="ml-auto text-xs text-lokta-dim">{num(new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</span>
            </div>
            {r.photo && <img src={r.photo} alt="" className="mt-2 h-28 w-full rounded-xl object-cover" loading="lazy" />}
            {r.comment && <blockquote className="mt-2 line-clamp-4 text-[15px] leading-snug">“{r.comment}”</blockquote>}
            {r.ownerReply && (
              <figcaption className="mt-2.5 border-l-2 border-marigold pl-2.5 text-sm text-lokta-dim">
                <span className="font-semibold text-lokta">{t('ownerReply', { name })}</span>
                <span className="block">{r.ownerReply}</span>
              </figcaption>
            )}
          </motion.figure>
        ))}
      </div>
    </section>
  );
}
