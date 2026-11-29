import { TaskeenItem } from '../types';
import { getLocalDateKey } from './date';

export interface TodayDuaPrefs { enabled: boolean; hour: number }
export const DEFAULT_TODAY_DUA: TodayDuaPrefs = { enabled: true, hour: 8 };
export const LATEST_HOUR = 22; // never notify at night, even when the app opens late

export function sanitizeTodayPrefs(v: unknown): TodayDuaPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<TodayDuaPrefs>;
  const h = Number(o.hour);
  return { enabled: o.enabled !== false, hour: Number.isInteger(h) && h >= 4 && h < LATEST_HOUR ? h : DEFAULT_TODAY_DUA.hour };
}

/**
 * Dua, durood and istighfar entries alike; only those the alim has marked verified and that no review has flagged are ever suggested.
 * Unreviewed / newly added entries (verified:false) never appear.
 */
export function eligibleDuas(items: TaskeenItem[], statusOf: (id: string) => string): TaskeenItem[] {
  return items
    .filter((i) => i.verified === true && statusOf(i.id) !== 'needs_fix' && statusOf(i.id) !== 'outdated')
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

/** Same dua all day, a different one from yesterday's whenever there are at least two to choose from. */
export function pickTodayDua(pool: TaskeenItem[], date: Date = new Date()): TaskeenItem | null {
  const n = pool.length;
  if (n === 0) return null;
  const idxFor = (d: Date) => hash(getLocalDateKey(d)) % n;
  const yesterday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);
  let i = idxFor(date);
  if (n > 1 && i === idxFor(yesterday)) i = (i + 1) % n;
  return pool[i];
}

export function notificationBody(item: TaskeenItem, max = 140): string {
  const m = (item.bangla_meaning || '').replace(/\s+/g, ' ').trim();
  const meaning = m.length > max ? `${m.slice(0, max).trimEnd()}…` : m;
  return `${meaning}\nসূত্র: ${item.primary_source}`;
}

export function isDueNow(now: Date, prefs: TodayDuaPrefs, firedDateKey: string): boolean {
  return prefs.enabled && now.getHours() >= prefs.hour && now.getHours() < LATEST_HOUR && firedDateKey !== getLocalDateKey(now);
}
