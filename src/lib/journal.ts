/** ডায়েরি: one entry per day (mood, gratitude, free text). Pure logic; dates are YYYY-MM-DD. */

export type Mood = 1 | 2 | 3 | 4 | 5;
export const MOODS: { v: Mood; emoji: string; label: string }[] = [
  { v: 1, emoji: '😞', label: 'কঠিন' }, { v: 2, emoji: '😕', label: 'ভারী' }, { v: 3, emoji: '😐', label: 'সাধারণ' },
  { v: 4, emoji: '🙂', label: 'ভালো' }, { v: 5, emoji: '😊', label: 'অনেক ভালো' },
];

export interface JournalEntry { date: string; mood: Mood | null; gratitude: string[]; text: string; updatedAt: number }
export type JournalMap = Record<string, JournalEntry>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_TEXT = 20000;

export const isBlank = (e: Pick<JournalEntry, 'mood' | 'gratitude' | 'text'>) => e.mood === null && !e.text.trim() && e.gratitude.every((g) => !g.trim());

export function sanitizeJournal(v: unknown): JournalMap {
  const out: JournalMap = {};
  if (!v || typeof v !== 'object') return out;
  for (const [date, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!DATE_RE.test(date) || !raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const mood = [1, 2, 3, 4, 5].includes(Number(o.mood)) ? (Number(o.mood) as Mood) : null;
    const gratitude = (Array.isArray(o.gratitude) ? o.gratitude : []).filter((g): g is string => typeof g === 'string').map((g) => g.slice(0, 160)).slice(0, 3);
    const e: JournalEntry = { date, mood, gratitude, text: typeof o.text === 'string' ? o.text.slice(0, MAX_TEXT) : '', updatedAt: Number.isFinite(Number(o.updatedAt)) ? Number(o.updatedAt) : 0 };
    if (!isBlank(e)) out[date] = e;
  }
  return out;
}

/** Save an entry; a blank entry removes the day. Returns a new map. */
export function saveEntry(map: JournalMap, e: JournalEntry): JournalMap {
  const next = { ...map };
  if (isBlank(e)) delete next[e.date]; else next[e.date] = { ...e, text: e.text.slice(0, MAX_TEXT), gratitude: e.gratitude.slice(0, 3) };
  return next;
}

/** Entries matching a query in text or gratitude, newest first. Empty query returns all. */
export function search(map: JournalMap, q: string): JournalEntry[] {
  const needle = q.trim().toLowerCase();
  return Object.values(map)
    .filter((e) => !needle || e.text.toLowerCase().includes(needle) || e.gratitude.some((g) => g.toLowerCase().includes(needle)))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Consecutive days with an entry, counting back from `today` (today may still be empty: then from yesterday). */
export function writingStreak(map: JournalMap, today: string): number {
  const step = (d: string, n: number) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(y, m - 1, dd + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  let cur = map[today] ? today : step(today, -1);
  let n = 0;
  while (map[cur]) { n++; cur = step(cur, -1); }
  return n;
}

/** Entries from the same month-day in earlier years, newest first. */
export function onThisDay(map: JournalMap, today: string): JournalEntry[] {
  return Object.values(map).filter((e) => e.date.slice(5) === today.slice(5) && e.date < today).sort((a, b) => b.date.localeCompare(a.date));
}

/** Average mood over the last `days` days ending today, or null if no mood recorded. */
export function averageMood(map: JournalMap, today: string, days = 30): number | null {
  const [y, m, d] = today.split('-').map(Number);
  const vals: number[] = [];
  for (let i = 0; i < days; i++) {
    const t = new Date(y, m - 1, d - i);
    const k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const mood = map[k]?.mood;
    if (mood) vals.push(mood);
  }
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}
