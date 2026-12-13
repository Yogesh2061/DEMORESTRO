import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Leaf, Search, Wallet, X } from 'lucide-react';
import { startingPrice, type MenuItem } from '@demoresto/shared';
import { useTable } from '../../store/table';
import { useCart } from '../../store/cart';
import { useT } from '../../i18n';
import { TopBar } from '../../components/bits';
import { flyToCart } from '../../components/FlyToCart';
import { ItemCard } from './ItemCard';
import { ItemSheet } from './ItemSheet';
import { CartBar } from './CartBar';

type Filter = 'veg' | 'under300' | 'popular';
const HEADER = 60; // TopBar height; the category tabs stick right under it

export function MenuPage() {
  const menu = useTable((s) => s.menu);
  const add = useCart((s) => s.add);
  const { t, L } = useT();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filter[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [active, setActive] = useState<string>('');
  const tabsRef = useRef<HTMLDivElement>(null);
  const clickScrolling = useRef(false);

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!menu) return [];
    return menu.items.filter((m) => {
      if (filters.includes('veg') && !m.isVeg) return false;
      if (filters.includes('under300') && startingPrice(m) >= 30000) return false;
      if (filters.includes('popular') && !m.popular) return false;
      if (q && ![m.name.en, m.name.ne, m.desc.en].some((s) => s.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [menu, filters, q]);

  const sections = useMemo(
    () =>
      (menu?.categories ?? [])
        .slice()
        .sort((a, b) => a.sort - b.sort)
        .map((c) => ({ cat: c, items: visible.filter((m) => m.categoryId === c.id) }))
        .filter((s) => s.items.length),
    [menu, visible],
  );

  // Highlight the tab for the section under the sticky bars.
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(`cat-${s.cat.id}`)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    setActive((a) => (sections.some((s) => s.cat.id === a) ? a : sections[0].cat.id));
    const io = new IntersectionObserver(
      (entries) => {
        if (clickScrolling.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id.slice(4));
      },
      { rootMargin: `-${HEADER + 60}px 0px -65% 0px` },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  // Keep the active tab scrolled into view in the tab strip.
  useEffect(() => {
    const tab = tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    tab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [active]);

  const goTo = (id: string) => {
    setActive(id);
    clickScrolling.current = true;
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => (clickScrolling.current = false), 700);
  };

  const toggle = (f: Filter) => setFilters((fs) => (fs.includes(f) ? fs.filter((x) => x !== f) : [...fs, f]));

  const quickAdd = (item: MenuItem, imgEl: HTMLImageElement | null) => {
    add({ itemId: item.id, addonIds: [], lessSpicy: false, note: '', qty: 1 });
    navigator.vibrate?.(20);
    flyToCart(item.photo, imgEl);
  };

  const openItem = menu?.items.find((m) => m.id === openId) ?? null;
  const close = useCallback(() => setOpenId(null), []);

  if (!menu) return null;

  const chips: { id: Filter; label: string; Icon: typeof Leaf }[] = [
    { id: 'veg', label: t('vegOnly'), Icon: Leaf },
    { id: 'under300', label: t('under300'), Icon: Wallet },
    { id: 'popular', label: t('popular'), Icon: Flame },
  ];

  return (
    <main className="pb-32">
      <TopBar title={t('menu')} back=".." />

      <div className="space-y-3 px-4 pb-3 pt-1">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-lokta/50" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="h-12 w-full rounded-2xl bg-maroon-950/50 pl-12 pr-11 text-[16px] text-lokta placeholder:text-lokta/45 ring-1 ring-lokta/15 focus:outline-none focus:ring-2 focus:ring-marigold [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full hover:bg-lokta/10" aria-label="Clear">
              <X className="size-4" />
            </button>
          )}
        </label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {chips.map(({ id, label, Icon }) => {
            const on = filters.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold transition ${on ? 'bg-lokta text-maroon-900' : 'text-lokta ring-1 ring-lokta/25 hover:bg-lokta/10'}`}
              >
                <Icon className={`size-4 ${id === 'veg' ? (on ? 'text-pine' : 'text-pine') : on ? 'text-maroon-700' : 'text-marigold'}`} aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sticky category tabs */}
      <nav
        ref={tabsRef}
        className="no-scrollbar sticky z-20 flex gap-1 overflow-x-auto border-b border-lokta/10 bg-maroon-900/90 px-3 backdrop-blur-md"
        style={{ top: HEADER }}
        aria-label={t('menu')}
      >
        {sections.map(({ cat }) => {
          const on = active === cat.id;
          return (
            <button
              key={cat.id}
              data-tab={cat.id}
              type="button"
              onClick={() => goTo(cat.id)}
              aria-current={on}
              className={`relative shrink-0 px-3.5 py-3 font-display text-lg transition-colors ${on ? 'text-marigold' : 'text-lokta/60 hover:text-lokta'}`}
            >
              {L(cat.name)}
              {on && <motion.span layoutId="tab-ink" className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-marigold" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            </button>
          );
        })}
      </nav>

      <AnimatePresence mode="popLayout">
        {sections.length === 0 && (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-8 py-16 text-center">
            <p className="text-lokta-dim">{t('noResults')}</p>
            <button
              type="button"
              onClick={() => {
                setFilters([]);
                setQuery('');
              }}
              className="mt-4 font-semibold text-marigold underline underline-offset-4"
            >
              {t('clearFilters')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {sections.map(({ cat, items }) => (
        <section key={cat.id} id={`cat-${cat.id}`} className="px-4 pt-6" style={{ scrollMarginTop: HEADER + 50 }} aria-label={L(cat.name)}>
          <h2 className="font-display text-[1.75rem] leading-none text-lokta">{L(cat.name)}</h2>
          <div>
            {items.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -40px 0px' }}
                transition={{ delay: Math.min(i, 3) * 0.05, duration: 0.4, ease: 'easeOut' }}
              >
                <ItemCard item={item} onOpen={(m) => setOpenId(m.id)} onQuickAdd={quickAdd} />
              </motion.div>
            ))}
          </div>
        </section>
      ))}

      <ItemSheet item={openItem} onClose={close} />
      <CartBar />
    </main>
  );
}
