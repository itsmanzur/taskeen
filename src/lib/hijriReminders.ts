import { getHijriDate } from './hijri';

export type OccasionId = 'bid' | 'arafah' | 'ashura' | 'friday';

export interface HijriReminderPrefs {
  enabled: boolean;
  bid: boolean;
  arafah: boolean;
  ashura: boolean;
  friday: boolean;
}

export const DEFAULT_HIJRI_PREFS: HijriReminderPrefs = { enabled: true, bid: true, arafah: true, ashura: true, friday: true };

/** Fasting occasions are announced the evening before; Friday in the morning. */
export const EVE_HOUR = 20;
export const FRIDAY_HOUR = 7;

export interface Due { key: string; title: string; body: string }

const NOTE = ' (হিজরি তারিখ আনুমানিক, চাঁদ দেখা সাপেক্ষে)';
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Fasting occasions that fall on the given civil date. */
export function fastingOccasionsOn(date: Date): { id: OccasionId; name: string }[] {
  const h = getHijriDate(date);
  if (!h) return [];
  const out: { id: OccasionId; name: string }[] = [];
  if (h.month === 12 && h.day === 9) out.push({ id: 'arafah', name: 'আরাফার দিন (৯ জিলহজ)' });
  if (h.month === 1 && h.day === 10) out.push({ id: 'ashura', name: 'আশুরা (১০ মুহাররম)' });
  // Ayyam al-Bid: 13-15 of each month, except Ramadan (fasting anyway) and 13 Dhul-Hijjah (a tashreeq day).
  if (h.day >= 13 && h.day <= 15 && h.month !== 9 && !(h.month === 12 && h.day === 13)) {
    out.push({ id: 'bid', name: `আইয়ামে বীজ (${h.day.toLocaleString('bn-BD', { useGrouping: false })} তারিখ)` });
  }
  return out;
}

/** Notifications that should have fired by `now` and are not yet in `fired`. Pure. */
export function dueReminders(now: Date, prefs: HijriReminderPrefs, fired: Record<string, boolean>): Due[] {
  if (!prefs.enabled) return [];
  const out: Due[] = [];
  const push = (d: Due) => { if (!fired[d.key]) out.push(d); };

  if (now.getHours() >= EVE_HOUR) {
    const tomorrow = addDays(now, 1);
    for (const o of fastingOccasionsOn(tomorrow)) {
      if (!prefs[o.id]) continue;
      push({
        key: `${o.id}:${keyOf(tomorrow)}`,
        title: `আগামীকাল ${o.name}`,
        body: `নফল রোজার নিয়ত থাকলে সেহরির প্রস্তুতি নিন।${NOTE}`,
      });
    }
  }
  if (prefs.friday && now.getDay() === 5 && now.getHours() >= FRIDAY_HOUR) {
    push({
      key: `friday:${keyOf(now)}`,
      title: 'আজ জুমআর দিন',
      body: 'গোসল, আগেভাগে মসজিদে যাওয়া ও বেশি বেশি দরূদ শরীফ পাঠের কথা স্মরণ করুন।',
    });
  }
  return out;
}

/** Keep only the most recent entries so the stored map stays small. */
export function pruneFired(fired: Record<string, boolean>, keep = 60): Record<string, boolean> {
  const keys = Object.keys(fired);
  return keys.length <= keep ? fired : Object.fromEntries(keys.slice(-keep).map((k) => [k, true]));
}
