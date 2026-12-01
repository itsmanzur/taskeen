/** Spaced repetition for memorising duas. A small SM-2 variant with four answers. Pure functions only. */

export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface SrsCard {
  id: string;            // library item id
  addedOn: string;       // YYYY-MM-DD
  due: string;           // YYYY-MM-DD
  interval: number;      // days (0 = still being learned today)
  ease: number;
  reps: number;          // consecutive successful reviews
  lapses: number;
  last?: string;         // date of last review; absent = never studied (a "new" card)
}

export const MIN_EASE = 1.3;
export const MAX_INTERVAL = 365;
export const MATURE_DAYS = 21;

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}

export function newCard(id: string, today: string): SrsCard {
  return { id, addedOn: today, due: today, interval: 0, ease: 2.5, reps: 0, lapses: 0 };
}

/** Next interval in days for each answer (what the buttons preview). */
export function nextInterval(c: SrsCard, g: Grade): number {
  if (g === 'again') return 0;
  const base = c.interval;
  let hard: number, good: number, easy: number;
  if (c.reps === 0) { hard = 1; good = 2; easy = 4; }
  else if (c.reps === 1) { hard = 2; good = 3; easy = 6; }
  else {
    hard = Math.max(base + 1, Math.round(base * 1.2));
    good = Math.max(base + 1, Math.round(base * c.ease));
    easy = Math.max(base + 2, Math.round(base * c.ease * 1.3));
  }
  // Keep the ordering hard <= good < easy whatever state the card is in.
  good = Math.max(good, hard);
  easy = Math.max(easy, good + 1);
  return Math.min(MAX_INTERVAL, g === 'hard' ? hard : g === 'good' ? good : easy);
}

export function applyGrade(c: SrsCard, g: Grade, today: string): SrsCard {
  const iv = nextInterval(c, g);
  const ease = g === 'again' ? Math.max(MIN_EASE, c.ease - 0.2)
    : g === 'hard' ? Math.max(MIN_EASE, c.ease - 0.15)
    : g === 'easy' ? Math.min(3.0, c.ease + 0.15)
    : c.ease;
  return {
    ...c,
    last: today,
    interval: iv,
    ease,
    reps: g === 'again' ? 0 : c.reps + 1,
    lapses: g === 'again' ? c.lapses + 1 : c.lapses,
    due: g === 'again' ? today : addDays(today, iv),
  };
}

export const isNew = (c: SrsCard) => !c.last;
export const isDue = (c: SrsCard, today: string) => !isNew(c) && c.due <= today;
export const isMature = (c: SrsCard) => c.interval >= MATURE_DAYS;

/** Today's study queue: overdue-first reviews, then as many new cards as today's limit still allows. */
export function buildQueue(cards: SrsCard[], today: string, newPerDay: number, introducedToday: number): string[] {
  const reviews = cards.filter((c) => isDue(c, today)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const room = Math.max(0, newPerDay - introducedToday);
  const fresh = cards.filter(isNew).sort((a, b) => (a.addedOn < b.addedOn ? -1 : a.addedOn > b.addedOn ? 1 : 0)).slice(0, room);
  return [...reviews, ...fresh].map((c) => c.id);
}

export interface SrsStats { total: number; due: number; fresh: number; mature: number; learning: number }
export function stats(cards: SrsCard[], today: string, newPerDay: number, introducedToday: number): SrsStats {
  const q = buildQueue(cards, today, newPerDay, introducedToday);
  const set = new Set(q);
  return {
    total: cards.length,
    due: cards.filter((c) => isDue(c, today)).length,
    fresh: cards.filter((c) => isNew(c) && set.has(c.id)).length,
    mature: cards.filter(isMature).length,
    learning: cards.filter((c) => !isNew(c) && !isMature(c)).length,
  };
}

/** Bengali label for an interval in days. */
export function intervalLabel(days: number): string {
  const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
  if (days <= 0) return 'আজই';
  if (days === 1) return '১ দিন';
  if (days < 30) return `${bn(days)} দিন`;
  if (days < 365) return `${bn(Math.round(days / 30))} মাস`;
  return '১ বছর';
}

export function sanitizeCards(v: unknown): SrsCard[] {
  if (!Array.isArray(v)) return [];
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const seen = new Set<string>();
  const out: SrsCard[] = [];
  for (const c of v) {
    if (!c || typeof c.id !== 'string' || seen.has(c.id) || !re.test(c.addedOn) || !re.test(c.due)) continue;
    seen.add(c.id);
    out.push({
      id: c.id, addedOn: c.addedOn, due: c.due,
      interval: Number.isFinite(c.interval) ? Math.max(0, Math.min(MAX_INTERVAL, Math.round(c.interval))) : 0,
      ease: Number.isFinite(c.ease) ? Math.max(MIN_EASE, Math.min(3, c.ease)) : 2.5,
      reps: Number.isFinite(c.reps) ? Math.max(0, Math.round(c.reps)) : 0,
      lapses: Number.isFinite(c.lapses) ? Math.max(0, Math.round(c.lapses)) : 0,
      last: typeof c.last === 'string' && re.test(c.last) ? c.last : undefined,
    });
  }
  return out.slice(0, 2000);
}

// ---- revision reminder ----

export interface SrsReminderPrefs { enabled: boolean; hour: number }
export const DEFAULT_SRS_REMINDER: SrsReminderPrefs = { enabled: true, hour: 18 };
export const SRS_REMINDER_HOURS = [6, 8, 12, 15, 18, 20];
export const SRS_LATEST_HOUR = 22;

export function sanitizeReminderPrefs(v: unknown): SrsReminderPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<SrsReminderPrefs>;
  return { enabled: o.enabled !== false, hour: SRS_REMINDER_HOURS.includes(Number(o.hour)) ? Number(o.hour) : DEFAULT_SRS_REMINDER.hour };
}

/** Due once per day, from the chosen hour until 22:00, and only when something is actually waiting. */
export function reminderDue(now: Date, prefs: SrsReminderPrefs, waiting: number, firedDay: string): boolean {
  return prefs.enabled && waiting > 0 && firedDay !== dayKey(now) && now.getHours() >= prefs.hour && now.getHours() < SRS_LATEST_HOUR;
}

export function reminderText(waiting: number, reviews: number): { title: string; body: string } {
  const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
  return {
    title: 'মুখস্থ রিভিশনের সময়',
    body: reviews > 0
      ? `আজ ${bn(waiting)}টি দোয়া সামনে আছে (${bn(reviews)}টি রিভিশন)। কয়েক মিনিটেই হয়ে যাবে।`
      : `আজ ${bn(waiting)}টি নতুন দোয়া মুখস্থের জন্য অপেক্ষায় আছে।`,
  };
}
