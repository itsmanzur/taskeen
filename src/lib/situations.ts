import { TaskeenItem } from '../types';

export interface Situation { id: string; label: string; hint: string; ids: string[] }

/**
 * Situation -> library entries. Only entries whose own title plainly names the occasion are listed here
 * (no new religious content is introduced); the alim can reorder or edit the id lists freely.
 */
export const SITUATIONS: Situation[] = [
  { id: 'safar', label: 'সফর', hint: 'বাড়ি থেকে বের হওয়া, যানবাহন, ফেরা', ids: ['dua-leave-home', 'dua-vehicle-mount', 'dua-travel', 'dua-travel-return', 'dua-enter-home'] },
  { id: 'rain', label: 'বৃষ্টি ও আবহাওয়া', hint: 'বৃষ্টি, ঝড়, বজ্রপাত', ids: ['dua-rain', 'dua-after-rain', 'dua-rain-stop', 'dua-wind', 'dua-thunder'] },
  { id: 'sick', label: 'অসুস্থতা ও রোগীর সেবা', hint: 'শিফা, ব্যথা, রোগী দেখতে যাওয়া', ids: ['dua-visit-sick', 'dua-shifa-illness', 'dua-shifa-pain', 'dua-shifa-ayyub', 'dua-health-afiyat'] },
  { id: 'food', label: 'খাবার ও মেহমানদারি', hint: 'খাওয়ার আগে-পরে, মেজবান, ইফতার', ids: ['dua-before-eating', 'dua-after-eating', 'dua-guest-host', 'dua-iftaar', 'dua-break-fast-host'] },
  { id: 'sleep', label: 'ঘুম ও জাগা', hint: 'শোয়ার আগে, রাতে ঘুম ভাঙলে, সকালে ওঠা', ids: ['dua-sleep-before', 'dua-sleep-tasbih-hamd', 'dua-sleep-restless', 'dua-waking-night', 'dua-wake-up', 'dua-wake-up-full'] },
  { id: 'debt', label: 'ঋণ ও রিজিক', hint: 'ঋণমুক্তি, হালাল রিজিক, অভাব', ids: ['dua-debt-kafini', 'dua-anxiety-debt', 'dua-debt-anxiety-7', 'dua-halal-rizq', 'dua-rizq-allahumma-inni-asaluka', 'dua-musa-khayr', 'dua-protect-poverty-kufr'] },
  { id: 'trouble', label: 'বিপদ ও দুশ্চিন্তা', hint: 'সংকট, ক্ষতি, ব্যথিত হৃদয়', ids: ['dua-yunus', 'dua-la-ilaha-illallah-azim', 'dua-rahmah-no-wink', 'dua-loss-inna-lillahi', 'dua-qurb-karb', 'dua-hasbunallah', 'dua-hasbunallah-maulana'] },
  { id: 'enemy', label: 'জুলুম ও শত্রুর অনিষ্ট', hint: 'জালিম, শত্রু, ভয়', ids: ['dua-enemy-protection', 'dua-enemy-fitnah-qasas', 'dua-hasbunallah'] },
  { id: 'anger', label: 'রাগ ও অন্তরের পরিশুদ্ধি', hint: 'রাগ, ক্রোধ, হিংসা', ids: ['dua-anger', 'dua-fear-people', 'dua-rabbana-ghfir-ikhwanina', 'dua-nafs-taqwa'] },
  { id: 'joy', label: 'আনন্দ ও কৃতজ্ঞতা', hint: 'সুসংবাদ, শোকর', ids: ['dua-good-news', 'dua-morning-thank', 'dua-evening-thank'] },
  { id: 'family', label: 'পরিবার ও সন্তান', hint: 'মা-বাবা, সন্তান, জীবনসঙ্গী, নবদম্পতি', ids: ['dua-parents', 'istighfar-rabbana-ghfirli-walidayya', 'dua-luqman-shukr', 'dua-zakariya-offspring', 'dua-rabbana-hablana', 'dua-newlywed', 'dua-lut-family'] },
  { id: 'masjid', label: 'মসজিদ, ওযু ও আযান', hint: 'প্রবেশ-বের হওয়া, ওযু, আযানের পর', ids: ['dua-wudu-before', 'dua-wudu-after', 'dua-adhan-after', 'dua-enter-masjid', 'dua-exit-masjid'] },
  { id: 'work', label: 'কাজ, সিদ্ধান্ত ও ইলম', hint: 'ইস্তিখারা, কাজ সহজ হওয়া, জ্ঞান', ids: ['dua-istikhara', 'dua-difficulty-easy', 'dua-musa-expand-chest', 'dua-rabbi-zidni-ilma', 'dua-ilm-rizq-amal'] },
  { id: 'janazah', label: 'মৃত্যু ও কবরস্থান', hint: 'মৃতের জন্য দোয়া, জিয়ারত', ids: ['dua-deceased-maghfirah', 'dua-graveyard-enter', 'dua-loss-inna-lillahi'] },
  { id: 'moon', label: 'চাঁদ ও রমজান', hint: 'নতুন চাঁদ, ইফতার, কদর', ids: ['dua-new-moon', 'dua-iftaar', 'dua-laylatul-qadr'] },
  { id: 'daily', label: 'দৈনন্দিন ছোট দোয়া', hint: 'পোশাক, আয়না, হাঁচি, বাজার, টয়লেট', ids: ['dua-wear-clothes', 'dua-new-clothes', 'dua-mirror', 'dua-sneeze', 'dua-market-enter', 'dua-toilet-enter', 'dua-toilet-exit'] },
];

/** Entries of a situation that exist in the current library, in the listed order. */
export function itemsFor(s: Situation, items: TaskeenItem[]): TaskeenItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return s.ids.map((id) => byId.get(id)).filter((i): i is TaskeenItem => Boolean(i));
}

/** Situations whose label/hint or any entry title matches the query. Empty query -> all. */
export function searchSituations(q: string, items: TaskeenItem[]): Situation[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return SITUATIONS;
  return SITUATIONS.filter((s) =>
    `${s.label} ${s.hint}`.toLowerCase().includes(needle) || itemsFor(s, items).some((i) => i.title_bn.toLowerCase().includes(needle)));
}
