import type { OfflinePrayerTimes } from './prayerTimes';
import { toMinutes } from './myDay';
import { getLocalDateKey } from './date';

/** রুকইয়াহ/হিফাযতের নিয়মিত রিমাইন্ডার (#২৫ ধাপ ৪): সকাল (ফজরের পর), সন্ধ্যা (আসরের পর), ঘুমের আগে (ইশার পর)। ঐচ্ছিক; ডিফল্ট বন্ধ। */
export type RoutineSlot = 'morning' | 'evening' | 'sleep';
export interface SlotPref { enabled: boolean; offset: number }
export type RoutinePrefs = Record<RoutineSlot, SlotPref>;

export const SLOTS: { id: RoutineSlot; title_bn: string; anchor: keyof OfflinePrayerTimes; anchor_bn: string; offsets: number[] }[] = [
  { id: 'morning', title_bn: 'সকালের হিফাযত', anchor: 'Fajr', anchor_bn: 'ফজরের', offsets: [15, 30, 45, 60] },
  { id: 'evening', title_bn: 'সন্ধ্যার হিফাযত', anchor: 'Asr', anchor_bn: 'আসরের', offsets: [15, 30, 45, 60] },
  { id: 'sleep', title_bn: 'ঘুমের আগের আমল', anchor: 'Isha', anchor_bn: 'ইশার', offsets: [30, 60, 90, 120] },
];

export const DEFAULT_ROUTINE: RoutinePrefs = {
  morning: { enabled: false, offset: 30 },
  evening: { enabled: false, offset: 30 },
  sleep: { enabled: false, offset: 60 },
};

export function sanitizeRoutine(v: unknown): RoutinePrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<RoutineSlot, Partial<SlotPref>>>;
  const out = {} as RoutinePrefs;
  for (const s of SLOTS) {
    const p = o[s.id] || {};
    out[s.id] = { enabled: p.enabled === true, offset: s.offsets.includes(Number(p.offset)) ? Number(p.offset) : DEFAULT_ROUTINE[s.id].offset };
  }
  return out;
}

/** স্লটের লক্ষ্য-সময় (মিনিট, মধ্যরাত থেকে): নোঙর-ওয়াক্ত + অফসেট। */
export function slotMinutes(times: OfflinePrayerTimes, slot: RoutineSlot, offset: number): number | null {
  const s = SLOTS.find((x) => x.id === slot)!;
  const base = toMinutes(String(times[s.anchor]));
  return base === null ? null : base + offset;
}
export const slotClock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** লক্ষ্য-সময় থেকে এই সময়ের পর কতক্ষণ পর্যন্ত রিমাইন্ডার দেওয়া যাবে (ল্যাপটপ ঘুম থেকে উঠলে দেরিতে দেখাতে)। */
export const GRACE_MIN = 90;

/**
 * এখন যে স্লটের রিমাইন্ডার দেওয়ার কথা (দিনে একবার; `fired` = স্লট → শেষ যে দিন দেওয়া হয়েছে)।
 * সকাল ও সন্ধ্যার রিমাইন্ডার সংশ্লিষ্ট ওয়াক্ত শেষের আগেই (সূর্যোদয়/মাগরিব) থামে; ঘুমের আগেরটি রাত ১১:৫৯ পর্যন্ত।
 */
export function dueSlot(now: Date, times: OfflinePrayerTimes, prefs: RoutinePrefs, fired: Partial<Record<RoutineSlot, string>>): RoutineSlot | null {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const today = getLocalDateKey(now);
  const limit: Record<RoutineSlot, number> = {
    morning: toMinutes(String(times.Sunrise)) ?? 24 * 60,
    evening: toMinutes(String(times.Maghrib)) ?? 24 * 60,
    sleep: 24 * 60,
  };
  for (const s of SLOTS) {
    const p = prefs[s.id];
    if (!p.enabled || fired[s.id] === today) continue;
    const at = slotMinutes(times, s.id, p.offset);
    if (at === null) continue;
    if (nowMin >= at && nowMin <= at + GRACE_MIN && nowMin < limit[s.id]) return s.id;
  }
  return null;
}

export function routineText(slot: RoutineSlot): { title: string; body: string } {
  switch (slot) {
    case 'morning': return { title: 'সকালের হিফাযতের আমল', body: 'সকালের মাসনূন যিকির ও সুরক্ষার দোয়া পড়ার সময়। এক-দুই মিনিটেই শুরু করা যায়।' };
    case 'evening': return { title: 'সন্ধ্যার হিফাযতের আমল', body: 'সন্ধ্যার মাসনূন যিকির ও সুরক্ষার দোয়া পড়ার সময়।' };
    case 'sleep': return { title: 'ঘুমের আগের আমল', body: 'আয়াতুল কুরসী, তিন কুল ও শোয়ার দোয়া পড়ার সময়।' };
  }
}
