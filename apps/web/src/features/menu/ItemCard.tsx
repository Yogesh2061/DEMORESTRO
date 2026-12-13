import { useRef } from 'react';
import { motion } from 'motion/react';
import { Flame, Plus } from 'lucide-react';
import { startingPrice, type MenuItem } from '@demoresto/shared';
import { useT } from '../../i18n';
import { RatingBadge, SpiceMeter, VegMark } from '../../components/bits';

interface Props {
  item: MenuItem;
  onOpen: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem, imgEl: HTMLImageElement | null) => void;
}

export function ItemCard({ item, onOpen, onQuickAdd }: Props) {
  const { t, L, money } = useT();
  const img = useRef<HTMLImageElement>(null);
  const hasOptions = item.variants.length > 0 || item.addons.length > 0 || item.allowLessSpicy;

  return (
    <motion.article
      layout="position"
      className={`relative flex gap-4 border-b border-lokta/10 py-5 last:border-0 ${item.soldOut ? 'opacity-70' : ''}`}
    >
      <button
        type="button"
        className="absolute inset-0 z-0 rounded-xl"
        onClick={() => onOpen(item)}
        aria-label={L(item.name)}
        disabled={item.soldOut}
      />
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <VegMark veg={item.isVeg} />
          {item.popular && (
            <span className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-marigold">
              <Flame className="size-3.5" aria-hidden />
              {t('popular')}
            </span>
          )}
        </div>
        <h3 className="text-lg font-semibold leading-snug text-lokta">{L(item.name)}</h3>
        <p className="mt-0.5 font-semibold text-lokta">
          {item.variants.length > 0 && <span className="mr-1 text-sm font-normal text-lokta-dim">{t('from')}</span>}
          {money(startingPrice(item))}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <RatingBadge avg={item.ratingAvg} count={item.ratingCount} />
          <SpiceMeter level={item.spiceLevel} />
        </div>
        <p className="mt-2 line-clamp-2 text-[15px] leading-snug text-lokta-dim">{L(item.desc)}</p>
      </div>

      <div className="relative w-[124px] shrink-0 self-start">
        <div className="pointer-events-none relative aspect-square overflow-hidden rounded-2xl bg-maroon-800">
          <img
            ref={img}
            src={item.photo}
            alt=""
            loading="lazy"
            className={`h-full w-full object-cover transition duration-700 ${item.soldOut ? 'grayscale' : ''}`}
          />
          {item.soldOut && (
            <motion.span
              initial={{ scale: 1.8, opacity: 0, rotate: -30 }}
              animate={{ scale: 1, opacity: 1, rotate: -14 }}
              transition={{ type: 'spring', damping: 12, stiffness: 200 }}
              className="absolute inset-0 m-auto h-fit w-fit rounded-md border-2 border-rhodo bg-maroon-950/70 px-2 py-0.5 font-display text-lg text-rhodo"
            >
              {t('soldOut')}
            </motion.span>
          )}
        </div>
        {!item.soldOut && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={() => (hasOptions ? onOpen(item) : onQuickAdd(item, img.current))}
            className="absolute -bottom-3 left-1/2 z-10 inline-flex h-10 -translate-x-1/2 items-center gap-1 rounded-full bg-lokta px-5 font-bold text-maroon-800 shadow-[0_8px_20px_-6px_#000c] hover:bg-white"
            aria-label={`${t('add')} ${L(item.name)}`}
          >
            <Plus className="size-4" strokeWidth={3} aria-hidden />
            {t('add')}
          </motion.button>
        )}
      </div>
    </motion.article>
  );
}
