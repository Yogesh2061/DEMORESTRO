import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, Lock, MessageSquareReply, Star } from 'lucide-react';
import type { OwnerReview } from '@demoresto/shared';
import { ownerApi } from '../../lib/api/owner';
import { useOwnerTick } from './OwnerApp';
import { PageHeader, Panel, inputCls, notify } from './ui';

type Tab = 'public' | 'private' | 'unanswered';

function Stars({ n, size = 'size-4' }: { n: number; size?: string }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((k) => (
        <Star key={k} className={`${size} ${k <= n ? 'fill-marigold text-marigold' : 'text-lokta/25'}`} aria-hidden />
      ))}
    </span>
  );
}

export function ReviewsInbox() {
  const tick = useOwnerTick((s) => s.tick);
  const [list, setList] = useState<OwnerReview[]>();
  const [tab, setTab] = useState<Tab>('public');

  const load = useCallback(() => ownerApi.reviews().then(setList), []);
  useEffect(() => {
    void load();
  }, [load, tick]);

  const counts = useMemo(() => {
    const l = list ?? [];
    return {
      public: l.filter((r) => !r.privateToManager).length,
      private: l.filter((r) => r.privateToManager).length,
      unanswered: l.filter((r) => !r.privateToManager && !r.ownerReply && r.comment).length,
    };
  }, [list]);

  if (!list) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: list.filter((r) => r.rating === n).length }));
  const maxDist = Math.max(1, ...dist.map((d) => d.count));
  const shown = list.filter((r) => (tab === 'public' ? !r.privateToManager : tab === 'private' ? r.privateToManager : !r.privateToManager && !r.ownerReply && r.comment));

  const TABS: { id: Tab; label: string }[] = [
    { id: 'public', label: 'Public' },
    { id: 'unanswered', label: 'Needs a reply' },
    { id: 'private', label: 'Only for you' },
  ];

  return (
    <>
      <PageHeader title="Reviews" sub="What guests said after their food was served." />

      <Panel className="mb-4">
        {list.length === 0 ? (
          <p className="text-lokta-dim">No reviews yet. Guests can rate each dish once it reaches their table.</p>
        ) : (
          <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <div className="text-center sm:pr-6">
              <p className="font-display text-6xl tabular-nums">{avg.toFixed(1)}</p>
              <Stars n={Math.round(avg)} size="size-5" />
              <p className="mt-1 text-sm text-lokta-dim">
                from {list.length} review{list.length === 1 ? '' : 's'}
              </p>
            </div>
            <ul className="space-y-1.5" aria-label="Ratings breakdown">
              {dist.map((d) => (
                <li key={d.n} className="grid grid-cols-[2.5rem_1fr_2rem] items-center gap-3 text-[15px]">
                  <span className="tabular-nums text-lokta-dim">{d.n} ★</span>
                  <span className="h-3 rounded-full bg-lokta/5">
                    <motion.span className="block h-full rounded-full bg-marigold" initial={{ width: 0 }} animate={{ width: `${(d.count / maxDist) * 100}%` }} transition={{ type: 'spring', damping: 22 }} />
                  </span>
                  <span className="text-right tabular-nums text-lokta-dim">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`relative h-10 shrink-0 rounded-full px-4 font-semibold ${tab === t.id ? 'text-maroon-900' : 'text-lokta/75 ring-1 ring-lokta/15'}`}>
            {tab === t.id && <motion.span layoutId="review-tab" className="absolute inset-0 rounded-full bg-lokta" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
            <span className="relative">
              {t.id === 'private' && <Lock className="-mt-0.5 mr-1 inline size-4" aria-hidden />}
              {t.label} · {counts[t.id]}
            </span>
          </button>
        ))}
      </div>

      {tab === 'private' && shown.length > 0 && <p className="mb-3 text-lokta-dim">Guests chose to send these to you alone. They are never shown on the menu and don’t count towards dish ratings.</p>}

      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {shown.map((r) => (
            <ReviewCard key={r.id} r={r} onSaved={(nr) => setList((l) => l?.map((x) => (x.id === nr.id ? { ...x, ...nr } : x)))} />
          ))}
        </AnimatePresence>
        {shown.length === 0 && list.length > 0 && <li className="rounded-3xl bg-maroon-900 p-8 text-center text-lokta-dim ring-1 ring-lokta/10">{tab === 'unanswered' ? 'All caught up. Every comment has a reply.' : 'Nothing here yet.'}</li>}
      </ul>
    </>
  );
}

function ReviewCard({ r, onSaved }: { r: OwnerReview; onSaved: (r: OwnerReview) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(r.ownerReply ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const saved = await ownerApi.reply(r.id, text.trim());
      onSaved(saved);
      setEditing(false);
      notify(text.trim() ? 'Reply posted' : 'Reply removed');
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-3xl bg-maroon-900 p-4 ring-1 ring-lokta/10 lg:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars n={r.rating} />
        <p className="font-semibold">{r.itemName?.en ?? 'Overall visit'}</p>
        <p className="ml-auto text-sm text-lokta-dim">
          {r.tableNumber ? `Table ${r.tableNumber} · ` : ''}
          {new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </p>
      </div>
      <div className="mt-2 flex gap-3">
        {r.comment ? <p className="flex-1 text-[16px] leading-relaxed">“{r.comment}”</p> : <p className="flex-1 text-lokta-dim">Stars only, no comment.</p>}
        {r.photo && (
          <a href={r.photo} target="_blank" rel="noreferrer" className="shrink-0">
            <img src={r.photo} alt="Guest photo" className="size-20 rounded-2xl object-cover" loading="lazy" />
          </a>
        )}
      </div>

      {!r.privateToManager &&
        (editing ? (
          <div className="mt-3">
            <textarea autoFocus className={`${inputCls} h-24 py-2.5`} value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder="Thank them, or say what you'll change." aria-label="Your reply" />
            <div className="mt-2 flex items-center gap-2">
              <p className="mr-auto text-sm text-lokta-dim">{r.itemId ? 'Guests see this under the dish on the menu.' : 'Saved with the review.'}</p>
              <button type="button" onClick={() => setEditing(false)} className="h-10 rounded-xl px-3 text-lokta/75 hover:bg-lokta/5">
                Cancel
              </button>
              <button type="button" disabled={busy} onClick={save} className="inline-flex h-10 items-center gap-2 rounded-xl bg-marigold px-4 font-bold text-maroon-950 disabled:opacity-50">
                {busy && <Loader2 className="size-4 animate-spin" />}
                Post reply
              </button>
            </div>
          </div>
        ) : r.ownerReply ? (
          <div className="mt-3 rounded-2xl bg-maroon-950/50 p-3">
            <p className="text-sm font-semibold text-marigold">Your reply</p>
            <p className="text-[15px]">{r.ownerReply}</p>
            <button type="button" onClick={() => setEditing(true)} className="mt-1 text-sm text-lokta-dim underline underline-offset-4 hover:text-lokta">
              Edit reply
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl px-3 font-semibold text-marigold ring-1 ring-marigold/40 hover:bg-marigold/10">
            <MessageSquareReply className="size-4" aria-hidden /> Reply
          </button>
        ))}
    </motion.li>
  );
}
