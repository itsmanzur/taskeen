import type { TaskeenItem } from '../types';
import type { RuqyahItem } from './ruqyah';

/** শেয়ার-পোস্টার (#২৫ ধাপ ৭): শুধু আলিম-অনুমোদিত (publishedItems), পাঠযোগ্য আরবিসহ আইটেম; বিদ্যমান পোস্টার-এক্সপোর্টের ফরম্যাটে। */
export const gradeBn = (g: string) => g.replace(/Hasan/g, 'হাসান').replace(/Sahih/g, 'সহীহ');
export const POSTER_IKHTILAF_NOTE = 'রুকইয়ায় এর নির্দিষ্ট ব্যবহারে আলিমদের মতভেদ আছে';

export function toPosterItem(it: RuqyahItem): TaskeenItem {
  const grade = gradeBn(it.hadith_grade);
  const arabic = [it.arabic_uthmani, it.quran_extra?.arabic_uthmani].filter(Boolean).join(' ');
  return {
    id: it.id,
    category: 'dua',
    title_bn: it.title_bn,
    emotion_tag: '',
    arabic_uthmani: arabic,
    bangla_pronunciation: it.bangla_pronunciation || undefined,
    bangla_meaning: it.bangla_meaning,
    fazilat_text: '',
    primary_source: it.primary_source,
    hadith_grade: it.ikhtilaf_flag ? `${grade} — ${POSTER_IKHTILAF_NOTE}` : grade,
    recommended_count: it.recommended_count ?? 1,
    verified: true, // কেবল publishedItems (আলিম-অনুমোদিত ও যাচাইকৃত) থেকে আসে
  };
}

/** পোস্টারযোগ্য আইটেম: আরবি পাঠ আছে এমনগুলো। */
export const posterItems = (items: RuqyahItem[]): TaskeenItem[] => items.filter((i) => i.arabic_uthmani.trim() !== '').map(toPosterItem);
