import { getLocalDateKey } from './date';

/** dateKey (YYYY-MM-DD) -> total recitations that day */
export type TasbihHistory = Record<string, number>;

export const HISTORY_DAYS_KEPT = 400;
/** A single observed change larger than this is a restore/import/reset, not recitation. */
export const MAX_PLAUSIBLE_DELTA = 50;

export function addToDay(h: TasbihHistory, dateKey: string, n: number): TasbihHistory {
  if (!(n > 0)) return h;
  const next = { ...h, [dateKey]: (h[dateKey] || 0) + n };
  const keys = Object.keys(next).sort();
  if (keys.length > HISTORY_DAYS_KEPT) for (const k of keys.slice(0, keys.length - HISTORY_DAYS_KEPT)) delete next[k];
  return next;
}

/** Counts change -> amount to credit to today (0 for resets, restores and bulk imports). */
export function plausibleDelta(prevTotal: number, nextTotal: number): number {
  const d = nextTotal - prevTotal;
  return d >= 1 && d <= MAX_PLAUSIBLE_DELTA ? d : 0;
}

export interface DayPoint { key: string; date: Date; value: number }

/** Last `days` days ending at `end` (inclusive), oldest first, zero-filled. */
export function series(h: TasbihHistory, days: number, end: Date = new Date()): DayPoint[] {
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i, 12);
    const key = getLocalDateKey(date);
    out.push({ key, date, value: h[key] || 0 });
  }
  return out;
}

export interface Summary { total: number; average: number; best: DayPoint | null; activeDays: number; streak: number }

/** `streak` = consecutive active days ending today; if today is empty, ending yesterday (day not over yet). */
export function summarize(points: DayPoint[]): Summary {
  const total = points.reduce((a, p) => a + p.value, 0);
  let best: DayPoint | null = null;
  for (const p of points) if (p.value > 0 && (!best || p.value > best.value)) best = p;
  let i = points.length - 1;
  if (i >= 0 && points[i].value === 0) i--;
  let streak = 0;
  while (i >= 0 && points[i].value > 0) { streak++; i--; }
  return {
    total,
    average: points.length ? Math.round(total / points.length) : 0,
    best,
    activeDays: points.filter((p) => p.value > 0).length,
    streak,
  };
}
