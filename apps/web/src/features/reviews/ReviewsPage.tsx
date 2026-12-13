import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Loader2, Lock, ShieldCheck, Star, X } from 'lucide-react';
import { Link } from 'react-router';
import confetti from 'canvas-confetti';
import type { ReviewInput } from '@demoresto/shared';
import { useTable } from '../../store/table';
import { useT } from '../../i18n';
import { StarInput, TopBar, btn } from '../../components/bits';
import { api } from '../../lib/api';

interface Draft {
  rating: number;
  comment: string;
  photo?: string;
}

/** Downscale a photo to keep reviews light (max 800px, JPEG). */
async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.78);
}

export function ReviewsPage() {
  const { ctx, orders, menu, reviews, setReviews } = useTable();
  const { t, L } = useT();

  const servedItems = useMemo(() => {
    const ids = [...new Set(orders.filter((o) => o.status === 'served').flatMap((o) => o.lines.map((l) => l.itemId)))];
    return ids.map((id) => menu?.items.find((m) => m.id === id)).filter((m) => !!m);
  }, [orders, menu]);

  const initial = useMemo(() => {
    const d: Record<string, Draft> = {};
    for (const r of reviews) d[r.itemId ?? 'overall'] = { rating: r.rating, comment: r.comment ?? '', photo: r.photo };
    return d;
  }, [reviews]);

  const [drafts, setDrafts] = useState<Record<string, Draft>>(initial);
  const [privateOnly, setPrivateOnly] = useState(reviews.some((r) => r.privateToManager));
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState('');

  if (!ctx) return null;

  const set = (key: string, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [key]: { ...(d[key] ?? { rating: 0, comment: '' }), ...patch } }));

  const submit = async () => {
    const inputs: ReviewInput[] = Object.entries(drafts)
      .filter(([, d]) => d.rating > 0)
      .map(([key, d]) => ({
        itemId: key === 'overall' ? undefined : key,
        rating: d.rating,
        comment: d.comment.trim() || undefined,
        photo: d.photo,
        privateToManager: privateOnly,
      }));
    if (!inputs.length) {
      setHint(t('rateSomething'));
      return;
    }
    setSending(true);
    try {
      await api.submitReviews(ctx.session.id, inputs);
      setReviews(await api.getReviews(ctx.session.id));
      setDone(true);
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 }, shapes: ['star'], colors: ['#f2a11f', '#f4e4c8', '#c7743e'], disableForReducedMotion: true });
    } finally {
      setSending(false);
    }
  };

  if (!servedItems.length) {
    return (
      <main>
        <TopBar title={t('reviewTitle')} back=".." />
        <div className="px-8 pt-20 text-center">
          <motion.div initial={{ rotate: -12, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }} className="mx-auto mb-6 grid size-24 place-items-center rounded-full bg-maroon-800">
            <Lock className="size-10 text-marigold" aria-hidden />
          </motion.div>
          <p className="text-lg leading-relaxed text-lokta-dim">{t('reviewLocked')}</p>
          <Link to="../orders" className={`${btn.ghost} mt-6 h-12 px-6`}>
            {t('trackOrders')}
          </Link>
        </div>
      </main>
    );
  }

  if (done) {
    return (
      <main>
        <TopBar title={t('reviewTitle')} back=".." />
        <div className="px-8 pt-20 text-center">
          <div className="mx-auto flex w-fit gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.span key={i} initial={{ y: 30, opacity: 0, rotate: -40 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: i * 0.08, type: 'spring', damping: 10 }}>
                <Star className="size-10 fill-marigold text-marigold" />
              </motion.span>
            ))}
          </div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6 text-xl font-semibold leading-snug">
            {privateOnly ? t('thanksPrivate') : t('thanks')}
          </motion.p>
          <Link to="../menu" className={`${btn.primary} mt-8 h-12 px-6`}>
            {t('orderMore')}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="pb-36">
      <TopBar title={t('reviewTitle')} back=".." />

      <section className="px-4 pt-2" aria-labelledby="dishes-h">
        <h2 id="dishes-h" className="mb-3 text-lg font-semibold text-lokta-dim">
          {t('yourDishes')}
        </h2>
        <div className="space-y-3">
          {servedItems.map((item, i) => (
            <motion.div key={item.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <DishReview
                title={L(item.name)}
                photo={item.photo}
                draft={drafts[item.id]}
                onChange={(p) => {
                  set(item.id, p);
                  setHint('');
                }}
              />
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mx-4 mt-6 rounded-3xl bg-maroon-800 p-5 ring-1 ring-marigold/20" aria-labelledby="overall-h">
        <h2 id="overall-h" className="font-display text-2xl">
          {t('overall')}
        </h2>
        <div className="mt-3 text-lokta">
          <StarInput value={drafts.overall?.rating ?? 0} onChange={(n) => set('overall', { rating: n })} size="lg" label={t('overall')} />
        </div>
        <textarea
          value={drafts.overall?.comment ?? ''}
          onChange={(e) => set('overall', { comment: e.target.value })}
          rows={3}
          maxLength={600}
          placeholder={t('commentPlaceholder')}
          aria-label={t('overall')}
          className="mt-4 w-full resize-none rounded-2xl bg-maroon-950/50 p-3.5 text-[16px] placeholder:text-lokta/40 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold"
        />
      </section>

      <label className="mx-4 mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-maroon-950/40 p-4 ring-1 ring-lokta/10">
        <ShieldCheck className="size-6 shrink-0 text-marigold" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">{t('privateLabel')}</span>
          <span className="block text-sm text-lokta-dim">{t('privateHint')}</span>
        </span>
        <input type="checkbox" role="switch" className="sr-only" checked={privateOnly} onChange={(e) => setPrivateOnly(e.target.checked)} />
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${privateOnly ? 'bg-pine' : 'bg-lokta/20'}`}>
          <motion.span className="absolute top-1 size-5 rounded-full bg-white shadow" animate={{ left: privateOnly ? 24 : 4 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
        </span>
      </label>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[30rem] bg-gradient-to-t from-maroon-900 via-maroon-900 to-transparent px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-8">
        <AnimatePresence>
          {hint && (
            <motion.p role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 text-center text-[15px] text-marigold">
              {hint}
            </motion.p>
          )}
        </AnimatePresence>
        <button type="button" onClick={submit} disabled={sending} className={`${btn.primary} h-16 w-full text-xl`}>
          {sending && <Loader2 className="size-5 animate-spin" aria-hidden />}
          {t('submitReview')}
        </button>
      </div>
    </main>
  );
}

function DishReview({ title, photo, draft, onChange }: { title: string; photo: string; draft?: Draft; onChange: (p: Partial<Draft>) => void }) {
  const { t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const rating = draft?.rating ?? 0;

  return (
    <div className="overflow-hidden rounded-3xl bg-maroon-800/70 ring-1 ring-lokta/10">
      <div className="flex items-center gap-3 p-3">
        <img src={photo} alt="" className="size-16 rounded-2xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{title}</p>
          <StarInput value={rating} onChange={(n) => onChange({ rating: n })} label={title} />
        </div>
      </div>
      <AnimatePresence initial={false}>
        {rating > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-3 px-3 pb-3">
              <textarea
                value={draft?.comment ?? ''}
                onChange={(e) => onChange({ comment: e.target.value })}
                rows={2}
                maxLength={400}
                placeholder={t('commentPlaceholder')}
                aria-label={`${title}: ${t('commentPlaceholder')}`}
                className="w-full resize-none rounded-2xl bg-maroon-950/50 p-3 text-[15px] placeholder:text-lokta/40 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold"
              />
              {draft?.photo ? (
                <div className="relative w-fit">
                  <img src={draft.photo} alt="" className="h-24 rounded-xl object-cover" />
                  <button type="button" onClick={() => onChange({ photo: undefined })} className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-lokta text-maroon-900" aria-label={t('removePhoto')}>
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ring-1 ring-lokta/25 hover:bg-lokta/10">
                  <Camera className="size-4 text-marigold" aria-hidden />
                  {t('addPhoto')}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) onChange({ photo: await shrinkPhoto(f) });
                  e.target.value = '';
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
