import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { unitPrice, type MenuItem } from '@demoresto/shared';
import { Sheet } from '../../components/Sheet';
import { QtyStepper, RatingBadge, SpiceMeter, VegMark, btn } from '../../components/bits';
import { useT } from '../../i18n';
import { useCart } from '../../store/cart';
import { flyToCart } from '../../components/FlyToCart';
import { DishReviews } from './DishReviews';

export function ItemSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} label={item?.name.en ?? ''}>
      {item && <ItemOptions key={item.id} item={item} onDone={onClose} />}
    </Sheet>
  );
}

function ItemOptions({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const { t, L, money } = useT();
  const add = useCart((s) => s.add);
  const img = useRef<HTMLImageElement>(null);
  const [variantId, setVariantId] = useState(item.variants.at(-1)?.id);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [lessSpicy, setLessSpicy] = useState(false);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  // If the kitchen marks it sold out while the sheet is open, close it.
  useEffect(() => {
    if (item.soldOut) onDone();
  }, [item.soldOut, onDone]);

  const price = unitPrice(item, variantId, addonIds) * qty;

  const onAdd = () => {
    add({ itemId: item.id, variantId, addonIds, lessSpicy, note: note.trim(), qty });
    navigator.vibrate?.(20);
    flyToCart(item.photo, img.current);
    onDone();
  };

  const toggleAddon = (id: string) => setAddonIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <div>
      <div className="relative h-64 overflow-hidden">
        <motion.img
          ref={img}
          src={item.photo}
          alt=""
          className="h-full w-full object-cover"
          initial={{ scale: 1.15 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-maroon-800 via-transparent to-maroon-950/40" />
      </div>

      <div className="-mt-10 space-y-6 px-5 pb-32">
        <div className="relative">
          <div className="flex items-center gap-2">
            <VegMark veg={item.isVeg} />
            <SpiceMeter level={item.spiceLevel} />
          </div>
          <h2 className="mt-1.5 font-display text-3xl leading-tight text-lokta">{L(item.name)}</h2>
          <div className="mt-1">
            <RatingBadge avg={item.ratingAvg} count={item.ratingCount} />
          </div>
          <p className="mt-2 text-[16px] leading-relaxed text-lokta-dim">{L(item.desc)}</p>
        </div>

        {item.variants.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-lg font-semibold">{t('portion')}</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {item.variants.map((v) => {
                const on = v.id === variantId;
                return (
                  <label
                    key={v.id}
                    className={`relative cursor-pointer rounded-2xl p-3.5 ring-1 transition ${on ? 'bg-marigold/15 ring-2 ring-marigold' : 'ring-lokta/20 hover:bg-lokta/5'}`}
                  >
                    <input type="radio" name="variant" className="sr-only" checked={on} onChange={() => setVariantId(v.id)} />
                    <span className="block text-[15px] leading-tight">{L(v.label)}</span>
                    <span className="mt-1 block font-semibold">{money(v.price)}</span>
                    {on && (
                      <motion.span layoutId="variant-check" className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-marigold">
                        <Check className="size-3.5 text-maroon-950" strokeWidth={3.5} />
                      </motion.span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {(item.addons.length > 0 || item.allowLessSpicy) && (
          <fieldset>
            <legend className="mb-2 text-lg font-semibold">{t('extras')}</legend>
            <div className="divide-y divide-lokta/10 overflow-hidden rounded-2xl ring-1 ring-lokta/15">
              {item.addons.map((a) => {
                const on = addonIds.includes(a.id);
                return (
                  <label key={a.id} className="flex cursor-pointer items-center gap-3 px-4 py-3.5 hover:bg-lokta/5">
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleAddon(a.id)} />
                    <span className={`grid size-6 place-items-center rounded-lg ring-2 transition ${on ? 'bg-marigold ring-marigold' : 'ring-lokta/30'}`}>
                      {on && <Check className="size-4 text-maroon-950" strokeWidth={3.5} />}
                    </span>
                    <span className="flex-1">{L(a.label)}</span>
                    <span className="text-lokta-dim">+{money(a.price)}</span>
                  </label>
                );
              })}
              {item.allowLessSpicy && (
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3.5 hover:bg-lokta/5">
                  <input type="checkbox" role="switch" className="sr-only" checked={lessSpicy} onChange={(e) => setLessSpicy(e.target.checked)} />
                  <span className="flex-1">{t('lessSpicy')}</span>
                  <span className={`relative h-7 w-12 rounded-full transition ${lessSpicy ? 'bg-pine' : 'bg-lokta/20'}`}>
                    <motion.span className="absolute top-1 size-5 rounded-full bg-white shadow" animate={{ left: lessSpicy ? 24 : 4 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
                  </span>
                </label>
              )}
            </div>
          </fieldset>
        )}

        <DishReviews itemId={item.id} />

        <label className="block">
          <span className="mb-2 block text-lg font-semibold">{t('noteLabel')}</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder={t('notePlaceholder')}
            className="h-12 w-full rounded-2xl bg-maroon-950/50 px-4 text-lokta placeholder:text-lokta/40 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold"
          />
        </label>
      </div>

      <div className="fixed inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-maroon-800 via-maroon-800 to-maroon-800/0 px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-6">
        <QtyStepper value={qty} onChange={setQty} min={1} />
        <button type="button" onClick={onAdd} className={`${btn.primary} h-14 flex-1 text-lg`}>
          {t('addToCart', { price: money(price) })}
        </button>
      </div>
    </div>
  );
}
