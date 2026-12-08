import type { PrayerDay, PrayerName } from '../components/DashboardView';
import { getLocalDateKey } from './date';

export const PRAYER_KEYS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const MAX_BULK_DAYS = 366;

/** Every day key from `from` to `to` inclusive (YYYY-MM-DD), oldest first. Empty if invalid/reversed. */
export function dayKeysBetween(from: string, to: string): string[] {
  const parse = (k: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const a = parse(from);
  const b = parse(to);
  if (!a || !b || a > b) return [];
  const out: string[] = [];
  for (let d = a; d <= b && out.length <= MAX_BULK_DAYS; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    out.push(getLocalDateKey(d));
  }
  return out;
}

/**
 * Slots still "pending" in the range. Never includes future days, and never touches
 * slots already marked done/qaza/missed — the user's own choices are kept.
 */
export function pendingSlots(
  prayers: Record<string, PrayerDay>,
  from: string,
  to: string,
  todayKey: string,
): { dateKey: string; prayer: PrayerName }[] {
  const keys = dayKeysBetween(from, to);
  if (keys.length > MAX_BULK_DAYS) return [];
  const out: { dateKey: string; prayer: PrayerName }[] = [];
  for (const dateKey of keys) {
    if (dateKey > todayKey) continue;
    const day = prayers[dateKey];
    for (const prayer of PRAYER_KEYS) {
      if ((day?.[prayer] || 'pending') === 'pending') out.push({ dateKey, prayer });
    }
  }
  return out;
}
