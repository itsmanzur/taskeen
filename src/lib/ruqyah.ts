import raw from '../data/ruqyah.json';
import rawEntries from '../data/entries.json';
import type { TaskeenItem } from '../types';

/** রুকইয়াহ শারইয়াহ (#২৫) — কনটেন্ট-লেয়ার। UI পরে এর ওপর বসবে। docs/RUQYAH_PLAN.md */
export type RuqyahSectionId = 'core' | 'masnun' | 'eye' | 'home' | 'ikhtilaf';
export type RuqyahKind = 'recitation' | 'dua' | 'practice' | 'ref';

export interface RuqyahSource { book: string; number: string; grade: string; note?: string }
export interface RuqyahItem {
  id: string;
  section: RuqyahSectionId;
  kind: RuqyahKind;
  title_bn: string;
  arabic_uthmani: string;
  bangla_pronunciation: string;
  bangla_meaning: string;
  how_bn: string;
  sources: RuqyahSource[];
  primary_source: string;
  hadith_grade: string;
  recommended_count?: number;
  /** আলিমদের মধ্যে মতভেদ আছে — UI-তে চিহ্ন দেখাতে হবে। */
  ikhtilaf_flag: boolean;
  scholar_note: string;
  /** false হলে অ্যাপে দেখানো যাবে না (verified-only গেট)। */
  alim_approved: boolean;
  /** kind === 'ref' হলে entries.json-এর বিদ্যমান যাচাইকৃত এন্ট্রি। */
  ref_id?: string;
  quran_extra?: { ref: string; arabic_uthmani: string };
}
export interface RuqyahSection { id: RuqyahSectionId; title_bn: string }
export interface RuqyahPage { id: string; title_bn: string; body_bn: string; sources: RuqyahSource[]; alim_approved: boolean; approved_on: string; note: string }
export interface RuqyahReciter { name_en: string; name_bn: string; user_changeable: boolean; note: string }

const DATA = raw as unknown as { sections: RuqyahSection[]; items: RuqyahItem[]; pages: RuqyahPage[]; footer_bn: string; settings: { default_reciter: RuqyahReciter }; excluded: { source: string; what: string; reason: string }[] };
const ENTRIES = rawEntries as unknown as TaskeenItem[];

export const RUQYAH_SECTIONS: RuqyahSection[] = DATA.sections;
export const RUQYAH_EXCLUDED = DATA.excluded;
/** প্রতিটি রুকইয়াহ পেজের নিচে স্থায়ীভাবে দেখাতে হবে। */
export const RUQYAH_FOOTER = DATA.footer_bn;
/** ডিফল্ট কারী — ব্যবহারকারী বদলাতে পারবে (কুরআন অডিও #১৮ যুক্ত হলে ব্যবহৃত)। */
export const RUQYAH_DEFAULT_RECITER: RuqyahReciter = DATA.settings.default_reciter;
/** আলিম-অনুমোদিত টেক্সট পাতা (verified-only গেট)। */
export const publishedPages = (pages: RuqyahPage[] = DATA.pages): RuqyahPage[] => pages.filter(p => p.alim_approved);

/** ref-আইটেম হলে বিদ্যমান এন্ট্রির পাঠ ও সূত্র মিশিয়ে দেয়; এন্ট্রি `verified` না হলে null। */
export function resolveItem(it: RuqyahItem, entries: TaskeenItem[] = ENTRIES): RuqyahItem | null {
  if (it.kind !== 'ref') return it;
  const e = entries.find(x => x.id === it.ref_id);
  if (!e || !e.verified) return null;
  return {
    ...it,
    title_bn: it.title_bn || e.title_bn,
    arabic_uthmani: e.arabic_uthmani,
    bangla_pronunciation: e.bangla_pronunciation || '',
    bangla_meaning: e.bangla_meaning,
    how_bn: it.how_bn || e.fazilat_text || '',
    primary_source: it.primary_source || e.primary_source,
    hadith_grade: it.hadith_grade || e.hadith_grade,
    recommended_count: it.recommended_count ?? e.recommended_count,
  };
}

/** Verified-only গেট: শুধু আলিম-অনুমোদিত (এবং ref হলে যাচাইকৃত) আইটেম। */
export function publishedItems(items: RuqyahItem[] = DATA.items, entries: TaskeenItem[] = ENTRIES): RuqyahItem[] {
  const out: RuqyahItem[] = [];
  for (const it of items) {
    if (!it.alim_approved) continue;
    const r = resolveItem(it, entries);
    if (r) out.push(r);
  }
  return out;
}

export const sectionItems = (id: RuqyahSectionId, items: RuqyahItem[] = publishedItems()) => items.filter(i => i.section === id);
