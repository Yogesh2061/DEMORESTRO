import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, Flame, FolderCog, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import type { Category, MenuItem, MenuItemInput, SpiceLevel } from '@demoresto/shared';
import { startingPrice } from '@demoresto/shared';
import { ownerApi } from '../../lib/api/owner';
import { staffApi } from '../../lib/api/staff';
import { useStaffLive } from '../../store/staff';
import { VegMark } from '../../components/bits';
import { ConfirmButton, Drawer, Field, ImagePicker, PageHeader, Toggle, inputCls, notify, rsExact } from './ui';

const refreshMenu = () => staffApi.snapshot().then((s) => useStaffLive.setState({ menu: s.menu }));
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Row = { id: string; en: string; ne: string; rupees: string };
interface Draft {
  id?: string;
  categoryId: string;
  en: string;
  ne: string;
  descEn: string;
  descNe: string;
  photo?: string;
  rupees: string;
  variants: Row[];
  addons: Row[];
  isVeg: boolean;
  spiceLevel: SpiceLevel;
  allowLessSpicy: boolean;
  popular: boolean;
  soldOut: boolean;
}

const toRupees = (p: number) => String(p / 100);
const toPaisa = (r: string) => Math.round(Number(r || 0) * 100);
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30) || Math.random().toString(36).slice(2, 8);

function toInput(i: MenuItem): MenuItemInput {
  const { categoryId, name, desc, photo, price, variants, addons, isVeg, spiceLevel, allowLessSpicy, popular, soldOut } = i;
  return { categoryId, name, desc, photo, price, variants, addons, isVeg, spiceLevel, allowLessSpicy, popular, soldOut };
}

function toDraft(i: MenuItem | undefined, categoryId: string): Draft {
  if (!i) return { categoryId, en: '', ne: '', descEn: '', descNe: '', rupees: '', variants: [], addons: [], isVeg: true, spiceLevel: 0, allowLessSpicy: false, popular: false, soldOut: false };
  const row = (r: { id: string; label: { en: string; ne: string }; price: number }) => ({ id: r.id, en: r.label.en, ne: r.label.ne, rupees: toRupees(r.price) });
  return {
    id: i.id,
    categoryId: i.categoryId,
    en: i.name.en,
    ne: i.name.ne,
    descEn: i.desc.en,
    descNe: i.desc.ne,
    photo: i.photo || undefined,
    rupees: toRupees(i.price),
    variants: i.variants.map(row),
    addons: i.addons.map(row),
    isVeg: i.isVeg,
    spiceLevel: i.spiceLevel,
    allowLessSpicy: i.allowLessSpicy,
    popular: i.popular,
    soldOut: i.soldOut,
  };
}

function fromDraft(d: Draft): MenuItemInput {
  const rows = (rs: Row[]) => {
    const seen = new Set<string>();
    return rs
      .filter((r) => r.en.trim())
      .map((r) => {
        let id = r.id || slug(r.en);
        while (seen.has(id)) id += '-2';
        seen.add(id);
        return { id, label: { en: r.en.trim(), ne: r.ne.trim() }, price: toPaisa(r.rupees) };
      });
  };
  const variants = rows(d.variants);
  return {
    categoryId: d.categoryId,
    name: { en: d.en.trim(), ne: d.ne.trim() },
    desc: { en: d.descEn.trim(), ne: d.descNe.trim() },
    photo: d.photo ?? '',
    price: variants.length ? Math.min(...variants.map((v) => v.price)) : toPaisa(d.rupees),
    variants,
    addons: rows(d.addons),
    isVeg: d.isVeg,
    spiceLevel: d.spiceLevel,
    allowLessSpicy: d.allowLessSpicy,
    popular: d.popular,
    soldOut: d.soldOut,
  };
}

export function MenuEditor() {
  const menu = useStaffLive((s) => s.menu);
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [catsOpen, setCatsOpen] = useState(false);

  const categories = useMemo(() => [...(menu?.categories ?? [])].sort((a, b) => a.sort - b.sort), [menu]);
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (menu?.items ?? []).filter((i) => (cat === 'all' || i.categoryId === cat) && (!needle || i.name.en.toLowerCase().includes(needle) || i.name.ne.includes(needle)));
  }, [menu, cat, q]);

  if (!menu) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="size-8 animate-spin text-marigold" />
      </div>
    );
  }

  const soldOut = menu.items.filter((i) => i.soldOut).length;

  const quick = async (i: MenuItem, patch: Partial<MenuItemInput>) => {
    useStaffLive.getState().patchItem(i.id, patch); // optimistic
    try {
      if (Object.keys(patch).length === 1 && 'soldOut' in patch) await staffApi.setSoldOut(i.id, !!patch.soldOut);
      else await ownerApi.updateItem(i.id, { ...toInput(i), ...patch });
    } catch (e) {
      useStaffLive.getState().patchItem(i.id, i);
      notify(errText(e), 'warn');
    }
  };

  return (
    <>
      <PageHeader
        title="Menu"
        sub={`${menu.items.length} dishes in ${categories.length} categories${soldOut ? ` · ${soldOut} sold out` : ''}`}
        actions={
          <div className="flex gap-2">
            <button type="button" onClick={() => setCatsOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 font-semibold ring-1 ring-lokta/20 hover:bg-lokta/5">
              <FolderCog className="size-5" aria-hidden /> Categories
            </button>
            <button type="button" onClick={() => setEditing(toDraft(undefined, cat === 'all' ? (categories[0]?.id ?? '') : cat))} className="inline-flex h-11 items-center gap-2 rounded-xl bg-marigold px-4 font-bold text-maroon-950">
              <Plus className="size-5" aria-hidden /> Add dish
            </button>
          </div>
        }
      />

      <div className="mb-4 space-y-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-lokta/40" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a dish" className={`${inputCls} pl-11`} aria-label="Find a dish" />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {[{ id: 'all', name: { en: 'All', ne: '' } } as Pick<Category, 'id' | 'name'>, ...categories].map((c) => (
            <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`h-10 shrink-0 rounded-full px-4 font-semibold transition ${cat === c.id ? 'bg-lokta text-maroon-900' : 'bg-maroon-900 text-lokta/75 ring-1 ring-lokta/10 hover:text-lokta'}`}>
              {c.name.en}
            </button>
          ))}
        </div>
      </div>

      <ul className="overflow-hidden rounded-3xl bg-maroon-900 ring-1 ring-lokta/10">
        {items.length === 0 && <li className="p-8 text-center text-lokta-dim">No dishes match. Try another category or search.</li>}
        {items.map((i) => (
          <motion.li key={i.id} layout="position" className="flex items-center gap-3 border-b border-lokta/10 p-3 last:border-0 lg:gap-4 lg:px-4">
            <button type="button" onClick={() => setEditing(toDraft(i, i.categoryId))} className="flex min-w-0 flex-1 items-center gap-3 text-left lg:gap-4" aria-label={`Edit ${i.name.en}`}>
              <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-maroon-950">
                {i.photo && <img src={i.photo} alt="" className={`h-full w-full object-cover ${i.soldOut ? 'opacity-40 grayscale' : ''}`} loading="lazy" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <VegMark veg={i.isVeg} />
                  <span className={`truncate font-semibold ${i.soldOut ? 'text-lokta/50 line-through' : ''}`}>{i.name.en}</span>
                </span>
                <span className="block truncate text-sm text-lokta-dim">
                  {i.name.ne || 'No Nepali name yet'}
                  {i.variants.length > 0 && ` · ${i.variants.map((v) => v.label.en).join(' / ')}`}
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-sm">
                  <span className="tabular-nums text-lokta">{i.variants.length ? `from ${rsExact(startingPrice(i))}` : rsExact(i.price)}</span>
                  {i.spiceLevel > 0 && (
                    <span className="inline-flex text-rhodo" aria-label={`Spice ${i.spiceLevel} of 3`}>
                      {Array.from({ length: i.spiceLevel }, (_, k) => (
                        <Flame key={k} className="size-3.5" aria-hidden />
                      ))}
                    </span>
                  )}
                  {i.ratingCount > 0 && <span className="text-lokta-dim">★ {i.ratingAvg.toFixed(1)}</span>}
                </span>
              </span>
            </button>
            <div className="hidden w-32 lg:block">
              <Toggle checked={i.popular} onChange={(v) => quick(i, { popular: v })} label="Popular" />
            </div>
            <div className="shrink-0 lg:w-36">
              <Toggle compact checked={!i.soldOut} onChange={(v) => quick(i, { soldOut: !v })} label={i.soldOut ? 'Sold out' : 'Available'} />
            </div>
          </motion.li>
        ))}
      </ul>

      <DishDrawer draft={editing} setDraft={setEditing} categories={categories} />
      <CategoryDrawer open={catsOpen} onClose={() => setCatsOpen(false)} categories={categories} items={menu.items} />
    </>
  );
}

/* ---------- Dish form ---------- */

function DishDrawer({ draft, setDraft, categories }: { draft: Draft | null; setDraft: (d: Draft | null) => void; categories: Category[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<Draft>) => draft && setDraft({ ...draft, ...patch });
  const hasSizes = !!draft?.variants.some((r) => r.en.trim());
  const close = () => {
    setDraft(null);
    setError('');
  };

  const save = async () => {
    if (!draft) return;
    if (!draft.en.trim()) return setError('Add the dish name in English.');
    if (!draft.variants.some((r) => r.en.trim()) && !(Number(draft.rupees) > 0)) return setError('Add a price, or add sizes with their own prices.');
    setBusy(true);
    setError('');
    try {
      const input = fromDraft(draft);
      if (draft.id) await ownerApi.updateItem(draft.id, input);
      else await ownerApi.createItem(input);
      await refreshMenu();
      notify(draft.id ? `Saved ${input.name.en}` : `Added ${input.name.en} to the menu`);
      close();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    try {
      await ownerApi.deleteItem(draft.id);
      await refreshMenu();
      notify(`Removed ${draft.en} from the menu`);
      close();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <Drawer
      open={!!draft}
      onClose={close}
      title={draft?.id ? `Edit ${draft.en || 'dish'}` : 'Add a dish'}
      footer={
        <div className="space-y-3">
          {error && (
            <p className="text-rhodo" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            {draft?.id && (
              <ConfirmButton onConfirm={remove} confirmText="Tap again to delete" className="inline-flex h-14 items-center gap-2 rounded-2xl px-4 font-semibold text-rhodo ring-1 ring-rhodo/40">
                <Trash2 className="size-5" aria-hidden /> Delete
              </ConfirmButton>
            )}
            <button type="button" disabled={busy} onClick={save} className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-marigold text-lg font-bold text-maroon-950 disabled:opacity-50">
              {busy && <Loader2 className="size-5 animate-spin" />}
              {draft?.id ? 'Save changes' : 'Add to menu'}
            </button>
          </div>
        </div>
      }
    >
      {draft && (
        <div className="space-y-6">
          <ImagePicker label="Photo" value={draft.photo} onChange={(photo) => set({ photo })} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name (English)">
              <input className={inputCls} value={draft.en} onChange={(e) => set({ en: e.target.value })} placeholder="Chicken steam momo" />
            </Field>
            <Field label="Name (नेपाली)">
              <input className={inputCls} value={draft.ne} onChange={(e) => set({ ne: e.target.value })} placeholder="चिकेन स्टिम मःम" lang="ne" />
            </Field>
            <Field label="Description (English)">
              <textarea className={`${inputCls} h-24 py-2.5`} value={draft.descEn} onChange={(e) => set({ descEn: e.target.value })} />
            </Field>
            <Field label="Description (नेपाली)">
              <textarea className={`${inputCls} h-24 py-2.5`} value={draft.descNe} onChange={(e) => set({ descNe: e.target.value })} lang="ne" />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <select className={inputCls} value={draft.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name.en}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Price (Rs)" hint={hasSizes ? 'Set by the sizes below.' : undefined}>
              <input className={inputCls} inputMode="decimal" type="number" min={0} step="any" disabled={hasSizes} value={hasSizes ? '' : draft.rupees} onChange={(e) => set({ rupees: e.target.value })} placeholder={hasSizes ? '—' : '250'} />
            </Field>
          </div>

          <RowsEditor
            title="Sizes"
            hint="For a half and full plate, for example. Each size has its own price."
            rows={draft.variants}
            onChange={(variants) => set({ variants })}
            placeholder={{ en: 'Full plate', ne: 'फुल प्लेट' }}
            add="Add a size"
          />
          <RowsEditor
            title="Extras"
            hint="Paid add-ons guests can tick, like extra cheese."
            rows={draft.addons}
            onChange={(addons) => set({ addons })}
            placeholder={{ en: 'Extra cheese', ne: 'थप चिज' }}
            add="Add an extra"
          />

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-lokta/85">How spicy</legend>
            <div className="grid grid-cols-4 gap-2">
              {([0, 1, 2, 3] as SpiceLevel[]).map((n) => (
                <button key={n} type="button" aria-pressed={draft.spiceLevel === n} onClick={() => set({ spiceLevel: n })} className={`flex h-12 items-center justify-center gap-0.5 rounded-xl ring-1 transition ${draft.spiceLevel === n ? 'bg-rhodo/20 ring-rhodo' : 'ring-lokta/15 hover:bg-lokta/5'}`}>
                  {n === 0 ? <span className="font-semibold">Mild</span> : Array.from({ length: n }, (_, k) => <Flame key={k} className="size-4 text-rhodo" aria-hidden />)}
                  <span className="sr-only">{n === 0 ? '' : `Spice ${n}`}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="divide-y divide-lokta/10 rounded-2xl bg-maroon-950/40 px-4 ring-1 ring-lokta/10">
            <Toggle checked={draft.isVeg} onChange={(isVeg) => set({ isVeg })} label="Vegetarian" hint="Shows the green mark and the “Veg only” filter." />
            <Toggle checked={draft.allowLessSpicy} onChange={(allowLessSpicy) => set({ allowLessSpicy })} label="Can be made less spicy" />
            <Toggle checked={draft.popular} onChange={(popular) => set({ popular })} label="Popular" hint="Gets a badge and shows under the “Popular” filter." />
            <Toggle checked={draft.soldOut} onChange={(soldOut) => set({ soldOut })} label="Sold out" tone="rhodo" />
          </div>
        </div>
      )}
    </Drawer>
  );
}

function RowsEditor({ title, hint, rows, onChange, placeholder, add }: { title: string; hint: string; rows: Row[]; onChange: (r: Row[]) => void; placeholder: { en: string; ne: string }; add: string }) {
  const patch = (k: number, p: Partial<Row>) => onChange(rows.map((r, i) => (i === k ? { ...r, ...p } : r)));
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-lokta/85">{title}</legend>
      <p className="mb-2 text-sm text-lokta-dim">{hint}</p>
      <AnimatePresence initial={false}>
        {rows.map((r, k) => (
          <motion.div key={k} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mb-2 grid grid-cols-[1fr_1fr_5.5rem_auto] gap-2">
              <input className={inputCls} value={r.en} placeholder={placeholder.en} aria-label={`${title} ${k + 1} name in English`} onChange={(e) => patch(k, { en: e.target.value })} />
              <input className={inputCls} value={r.ne} placeholder={placeholder.ne} lang="ne" aria-label={`${title} ${k + 1} name in Nepali`} onChange={(e) => patch(k, { ne: e.target.value })} />
              <input className={inputCls} value={r.rupees} type="number" min={0} step="any" inputMode="decimal" placeholder="Rs" aria-label={`${title} ${k + 1} price in rupees`} onChange={(e) => patch(k, { rupees: e.target.value })} />
              <button type="button" onClick={() => onChange(rows.filter((_, i) => i !== k))} className="grid size-11 place-items-center rounded-xl text-lokta/60 hover:bg-lokta/10 hover:text-lokta" aria-label={`Remove ${r.en || title.toLowerCase()}`}>
                <X className="size-5" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
      <button type="button" onClick={() => onChange([...rows, { id: '', en: '', ne: '', rupees: '' }])} className="inline-flex items-center gap-1.5 font-semibold text-marigold hover:underline">
        <Plus className="size-4" aria-hidden /> {add}
      </button>
    </fieldset>
  );
}

/* ---------- Categories ---------- */

function CategoryDrawer({ open, onClose, categories, items }: { open: boolean; onClose: () => void; categories: Category[]; items: MenuItem[] }) {
  const [names, setNames] = useState<Record<string, { en: string; ne: string }>>({});
  const [fresh, setFresh] = useState({ en: '', ne: '' });
  const [busy, setBusy] = useState(false);
  const nameOf = (c: Category) => names[c.id] ?? c.name;

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      await refreshMenu();
      if (done) notify(done);
    } catch (e) {
      notify(errText(e), 'warn');
    } finally {
      setBusy(false);
    }
  };

  const move = (k: number, dir: -1 | 1) =>
    run(async () => {
      const a = categories[k];
      const b = categories[k + dir];
      if (!a || !b) return;
      // Re-number everything so the order is always 0..n-1, then swap the two.
      await Promise.all(
        categories.map((c, i) => {
          const sort = i === k ? k + dir : i === k + dir ? k : i;
          return c.sort === sort ? null : ownerApi.updateCategory(c.id, c.name, sort);
        }),
      );
    });

  return (
    <Drawer open={open} onClose={onClose} title="Categories">
      <p className="mb-4 text-lokta-dim">These are the tabs guests swipe through. Order them the way your menu card reads.</p>
      <ul className="space-y-2">
        {categories.map((c, k) => {
          const n = nameOf(c);
          const count = items.filter((i) => i.categoryId === c.id).length;
          const dirty = n.en !== c.name.en || n.ne !== c.name.ne;
          return (
            <motion.li key={c.id} layout className="rounded-2xl bg-maroon-950/50 p-3 ring-1 ring-lokta/10">
              <div className="grid grid-cols-2 gap-2">
                <input className={inputCls} value={n.en} aria-label="Category name in English" onChange={(e) => setNames({ ...names, [c.id]: { ...n, en: e.target.value } })} />
                <input className={inputCls} value={n.ne} lang="ne" aria-label="Category name in Nepali" onChange={(e) => setNames({ ...names, [c.id]: { ...n, ne: e.target.value } })} />
              </div>
              <div className="mt-2 flex items-center gap-1 text-sm">
                <span className="mr-auto text-lokta-dim">
                  {count} dish{count === 1 ? '' : 'es'}
                </span>
                {dirty && (
                  <button type="button" disabled={busy || !n.en.trim()} onClick={() => run(() => ownerApi.updateCategory(c.id, n, c.sort), `Renamed to ${n.en}`)} className="h-9 rounded-lg bg-marigold px-3 font-semibold text-maroon-950">
                    Save name
                  </button>
                )}
                <button type="button" disabled={busy || k === 0} onClick={() => move(k, -1)} className="grid size-9 place-items-center rounded-lg hover:bg-lokta/10 disabled:opacity-30" aria-label={`Move ${c.name.en} up`}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" disabled={busy || k === categories.length - 1} onClick={() => move(k, 1)} className="grid size-9 place-items-center rounded-lg hover:bg-lokta/10 disabled:opacity-30" aria-label={`Move ${c.name.en} down`}>
                  <ArrowDown className="size-4" />
                </button>
                {count === 0 ? (
                  <ConfirmButton onConfirm={() => run(() => ownerApi.deleteCategory(c.id), `Deleted ${c.name.en}`)} confirmText="Delete?" className="h-9 rounded-lg px-2 text-rhodo ring-1 ring-transparent">
                    <Trash2 className="size-4" aria-label={`Delete ${c.name.en}`} />
                  </ConfirmButton>
                ) : null}
              </div>
            </motion.li>
          );
        })}
      </ul>
      <form
        className="mt-6 rounded-2xl border border-dashed border-lokta/25 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!fresh.en.trim()) return;
          void run(() => ownerApi.createCategory(fresh, categories.length), `Added ${fresh.en}`).then(() => setFresh({ en: '', ne: '' }));
        }}
      >
        <p className="mb-2 font-semibold">New category</p>
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} value={fresh.en} placeholder="Soups" aria-label="New category name in English" onChange={(e) => setFresh({ ...fresh, en: e.target.value })} />
          <input className={inputCls} value={fresh.ne} placeholder="सुप" lang="ne" aria-label="New category name in Nepali" onChange={(e) => setFresh({ ...fresh, ne: e.target.value })} />
        </div>
        <button type="submit" disabled={busy || !fresh.en.trim()} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-lokta px-4 font-semibold text-maroon-900 disabled:opacity-40">
          <Plus className="size-4" aria-hidden /> Add category
        </button>
      </form>
      <p className="mt-4 text-sm text-lokta-dim">A category can be deleted once it has no dishes in it.</p>
    </Drawer>
  );
}
