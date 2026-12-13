import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatRs, toNepaliDigits, type I18nText, type Lang } from '@demoresto/shared';
import { en, ne, type Dict } from './strings';

interface LangState {
  lang: Lang;
  setLang: (l: Lang) => void;
}

export const useLangStore = create<LangState>()(
  persist((set) => ({ lang: 'en', setLang: (lang) => set({ lang }) }), { name: 'demoresto:lang' }),
);

const dicts: Record<Lang, Dict> = { en, ne };

type Vars = Record<string, string | number>;

export function useT() {
  const lang = useLangStore((s) => s.lang);
  const d = dicts[lang];
  const num = (n: number | string) => (lang === 'ne' ? toNepaliDigits(n) : String(n));
  return {
    lang,
    /** Translate a UI string, filling {placeholders}. Numbers are shown in Devanagari digits in Nepali. */
    t: (key: keyof Dict, vars?: Vars) =>
      d[key].replace(/\{(\w+)\}/g, (_, k) => {
        const v = vars?.[k];
        return v === undefined ? '' : typeof v === 'number' ? num(v) : v;
      }),
    /** Pick the current language from bilingual menu content. */
    L: (text: I18nText | undefined) => (text ? text[lang] || text.en : ''),
    money: (paisa: number) => {
      const s = formatRs(paisa, { nepaliDigits: lang === 'ne' });
      return lang === 'ne' ? s.replace('Rs', 'रु') : s;
    },
    num,
    time: (ms: number) =>
      num(new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })),
  };
}
