import type { PosterTheme } from './poster';

export interface AutoWallpaperPrefs {
  /** Daily change on/off. Default off. */
  auto: boolean;
  theme: PosterTheme;
  pronunciation: boolean;
  /** Local date (YYYY-MM-DD) of the last wallpaper this feature set, '' if never. */
  lastDate: string;
  lastItemId: string;
}
export const DEFAULT_AUTO_PREFS: AutoWallpaperPrefs = { auto: false, theme: 'night', pronunciation: false, lastDate: '', lastItemId: '' };

const THEMES: PosterTheme[] = ['ivory', 'emerald', 'night'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeAutoPrefs(v: unknown): AutoWallpaperPrefs {
  if (!v || typeof v !== 'object') return { ...DEFAULT_AUTO_PREFS };
  const o = v as Record<string, unknown>;
  return {
    auto: o.auto === true,
    theme: THEMES.includes(o.theme as PosterTheme) ? (o.theme as PosterTheme) : DEFAULT_AUTO_PREFS.theme,
    pronunciation: o.pronunciation === true,
    lastDate: typeof o.lastDate === 'string' && DATE_RE.test(o.lastDate) ? o.lastDate : '',
    lastItemId: typeof o.lastItemId === 'string' ? o.lastItemId.slice(0, 80) : '',
  };
}

/** Whole days since 1970-01-01 for a local YYYY-MM-DD key (timezone/DST independent). */
export function dayNumber(dateKey: string): number {
  const m = DATE_RE.test(dateKey) ? dateKey.split('-').map(Number) : null;
  if (!m) return 0;
  return Math.floor(Date.UTC(m[0], m[1] - 1, m[2]) / 86400000);
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The entry for a given day: a fixed shuffled cycle through all ids, so every entry appears once
 * before any repeats and two consecutive days never show the same one (when there are 2+ ids).
 */
export function pickForDate(ids: string[], dateKey: string): string | null {
  if (ids.length === 0) return null;
  const order = [...new Set(ids)].sort();
  const rnd = mulberry32(20261208);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const n = order.length;
  return order[((dayNumber(dateKey) % n) + n) % n];
}

export const RETRY_MS = 60 * 60 * 1000;

/** Should the daily change run now? Once per local day, and a failed try is not repeated for an hour. */
export function shouldApply(p: AutoWallpaperPrefs, todayKey: string, nowMs: number, lastAttemptMs: number): boolean {
  return p.auto && p.lastDate !== todayKey && nowMs - lastAttemptMs >= RETRY_MS;
}
