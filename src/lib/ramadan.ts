import { computePrayerTimesForPrefs, PrayerPrefsInput } from './prayerTimes';
import { getHijriDate, daysUntilHijri } from './hijri';
import { getLocalDateKey } from './date';

export const QURAN_PAGES = 604;
const bn = (n: number) => Math.floor(n).toLocaleString('bn-BD', { useGrouping: false });

export interface RamadanInfo {
  inRamadan: boolean;
  /** 1-based day of Ramadan (only when inRamadan) */
  day: number;
  /** days until 1 Ramadan when not in Ramadan (null if unknown) */
  daysToStart: number | null;
  /** local date keys of this Ramadan from day 1 up to today (only when inRamadan) */
  dateKeys: string[];
  year: number;
}

export function ramadanInfo(now: Date = new Date()): RamadanInfo {
  const h = getHijriDate(now);
  if (!h) return { inRamadan: false, day: 0, daysToStart: null, dateKeys: [], year: 0 };
  if (h.month === 9) {
    const dateKeys: string[] = [];
    for (let i = h.day - 1; i >= 0; i--) dateKeys.push(getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
    return { inRamadan: true, day: h.day, daysToStart: 0, dateKeys, year: h.year };
  }
  return { inRamadan: false, day: 0, daysToStart: daysUntilHijri(9, 1, now), dateKeys: [], year: h.year };
}

const at = (base: Date, hhmm: string): Date => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0, 0);
};

export interface FastingEvent { kind: 'sehri' | 'iftar'; at: Date }

/** The next sehri-end / iftar moment: sehri today if still ahead, else iftar today, else sehri tomorrow. */
export function nextFastingEvent(now: Date, prefs: PrayerPrefsInput): FastingEvent {
  const today = computePrayerTimesForPrefs(now, prefs);
  const sehri = at(now, today.SehriEnd);
  const iftar = at(now, today.Iftar);
  if (now < sehri) return { kind: 'sehri', at: sehri };
  if (now < iftar) return { kind: 'iftar', at: iftar };
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  return { kind: 'sehri', at: at(tomorrow, computePrayerTimesForPrefs(tomorrow, prefs).SehriEnd) };
}

export function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h > 0 ? `${bn(h)} ঘণ্টা ` : ''}${bn(m)} মিনিট ${bn(sec)} সেকেন্ড`;
}

/**
 * The Hijri "night" number in effect now. A Hijri day begins at maghrib, so after maghrib it is already
 * the night of the *next* day number (e.g. evening of 26 Ramadan = the 27th night).
 */
export function currentNight(now: Date, maghribHHMM: string): number | null {
  const h = getHijriDate(now);
  if (!h || h.month !== 9) return null;
  return h.day + (now >= at(now, maghribHHMM) ? 1 : 0);
}

export const isQadrCandidate = (night: number | null) => night !== null && night >= 21 && night <= 30;
export const isOddNight = (night: number) => night % 2 === 1;

/** Pages per day needed to finish the Quran in the remaining Ramadan days (today included). */
export function khatamPace(pagesRead: number, remainingDays: number): number {
  const left = Math.max(0, QURAN_PAGES - pagesRead);
  return left === 0 ? 0 : Math.ceil(left / Math.max(1, remainingDays));
}
