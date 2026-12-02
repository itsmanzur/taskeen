import { getHijriDate } from './hijri';
import { getLocalDateKey } from './date';

export type Repeat = 'none' | 'yearly' | 'hijri-yearly';
export type RemindMode = 'off' | 'day' | 'eve' | 'both';
export type EventColor = 'green' | 'gold' | 'blue' | 'red';

export interface CalEvent {
  id: string;
  title: string;
  /** Local civil date, YYYY-MM-DD (for hijri-yearly: the date it was first set; month/day are matched in Hijri). */
  date: string;
  /** Optional "HH:MM". */
  time: string | null;
  repeat: Repeat;
  remind: RemindMode;
  color: EventColor;
  note: string;
}

export const DAY_REMIND_DEFAULT_HOUR = 8;
export const EVE_REMIND_HOUR = 20;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const REPEATS: Repeat[] = ['none', 'yearly', 'hijri-yearly'];
const REMINDS: RemindMode[] = ['off', 'day', 'eve', 'both'];
const COLORS: EventColor[] = ['green', 'gold', 'blue', 'red'];

/** Rebuilds a safe list from untrusted storage; drops anything malformed. */
export function sanitizeEvents(v: unknown): CalEvent[] {
  if (!Array.isArray(v)) return [];
  const out: CalEvent[] = [];
  for (const raw of v) {
    if (!raw || typeof raw !== 'object') continue;
    const e = raw as Record<string, unknown>;
    const title = typeof e.title === 'string' ? e.title.trim().slice(0, 120) : '';
    if (!title || typeof e.id !== 'string' || typeof e.date !== 'string' || !DATE_RE.test(e.date)) continue;
    out.push({
      id: e.id,
      title,
      date: e.date,
      time: typeof e.time === 'string' && TIME_RE.test(e.time) ? e.time : null,
      repeat: REPEATS.includes(e.repeat as Repeat) ? (e.repeat as Repeat) : 'none',
      remind: REMINDS.includes(e.remind as RemindMode) ? (e.remind as RemindMode) : 'off',
      color: COLORS.includes(e.color as EventColor) ? (e.color as EventColor) : 'green',
      note: typeof e.note === 'string' ? e.note.slice(0, 500) : '',
    });
  }
  return out;
}

const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; };

/** Does `ev` fall on the civil date `date`? */
export function occursOn(ev: CalEvent, date: Date): boolean {
  const key = getLocalDateKey(date);
  if (ev.repeat === 'none') return ev.date === key;
  if (key < ev.date) return false; // repeats start at the date they were set
  if (ev.repeat === 'yearly') {
    const s = parseKey(ev.date);
    // A 29 Feb event is observed on 28 Feb in common years so it is never silently skipped.
    if (s.m === 2 && s.d === 29 && date.getMonth() === 1 && date.getDate() === 28) {
      const y = date.getFullYear();
      return !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0);
    }
    return date.getMonth() + 1 === s.m && date.getDate() === s.d;
  }
  // hijri-yearly
  const h = getHijriDate(date);
  const base = getHijriDate(new Date(parseKey(ev.date).y, parseKey(ev.date).m - 1, parseKey(ev.date).d, 12));
  return !!h && !!base && h.month === base.month && h.day === base.day;
}

export const eventsOn = (events: CalEvent[], date: Date): CalEvent[] =>
  events
    .filter((e) => occursOn(e, date))
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title));

/** Next `limit` occurrences within `daysAhead`, soonest first. */
export function upcoming(events: CalEvent[], from: Date, daysAhead = 60, limit = 8): { date: Date; event: CalEvent }[] {
  const out: { date: Date; event: CalEvent }[] = [];
  for (let i = 0; i <= daysAhead && out.length < limit; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    for (const event of eventsOn(events, d)) out.push({ date: d, event });
  }
  return out.slice(0, limit);
}

export interface EventDue { key: string; title: string; body: string }

const bnTime = (t: string) => t;

/** Notifications that should have fired by `now`. Pure; the caller records `fired`. */
export function dueEventReminders(now: Date, events: CalEvent[], fired: Record<string, boolean>): EventDue[] {
  const out: EventDue[] = [];
  const todayKey = getLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  const tomorrowKey = getLocalDateKey(tomorrow);
  const mins = now.getHours() * 60 + now.getMinutes();

  for (const ev of events) {
    if (ev.remind === 'off') continue;
    if ((ev.remind === 'day' || ev.remind === 'both') && occursOn(ev, now)) {
      const at = ev.time ? Number(ev.time.slice(0, 2)) * 60 + Number(ev.time.slice(3)) : DAY_REMIND_DEFAULT_HOUR * 60;
      const key = `day:${ev.id}:${todayKey}`;
      if (mins >= at && !fired[key]) out.push({ key, title: `আজ: ${ev.title}`, body: ev.time ? `সময়: ${bnTime(ev.time)}` : (ev.note || 'আজকের ইভেন্ট') });
    }
    if ((ev.remind === 'eve' || ev.remind === 'both') && now.getHours() >= EVE_REMIND_HOUR && occursOn(ev, tomorrow)) {
      const key = `eve:${ev.id}:${tomorrowKey}`;
      if (!fired[key]) out.push({ key, title: `আগামীকাল: ${ev.title}`, body: ev.time ? `সময়: ${bnTime(ev.time)}` : (ev.note || 'আগামীকালের ইভেন্ট') });
    }
  }
  return out;
}

export function pruneEventFired(fired: Record<string, boolean>, keep = 200): Record<string, boolean> {
  const keys = Object.keys(fired);
  return keys.length <= keep ? fired : Object.fromEntries(keys.slice(-keep).map((k) => [k, true]));
}

/** Built-in Islamic markers for a civil date (shared by every calendar surface). */
export interface DayTag { label: string; tone: 'gold' | 'green' | 'blue' }
export function islamicTags(date: Date): DayTag[] {
  const tags: DayTag[] = [];
  const h = getHijriDate(date);
  const dow = date.getDay();
  if (h) {
    if (h.month === 9) tags.push({ label: 'রমজান', tone: 'gold' });
    if (h.month === 1 && h.day === 10) tags.push({ label: 'আশুরা', tone: 'gold' });
    if (h.month === 8 && h.day === 15) tags.push({ label: '১৫ শাবান', tone: 'blue' });
    if (h.month === 10 && h.day === 1) tags.push({ label: 'ঈদুল ফিতর', tone: 'gold' });
    if (h.month === 12 && h.day === 9) tags.push({ label: 'আরাফা', tone: 'gold' });
    if (h.month === 12 && h.day === 10) tags.push({ label: 'ঈদুল আযহা', tone: 'gold' });
    if (h.day === 13 || h.day === 14 || h.day === 15) tags.push({ label: 'আইয়ামে বীজ', tone: 'blue' });
  }
  if (dow === 5) tags.push({ label: 'জুমআ', tone: 'green' });
  if (dow === 1 || dow === 4) tags.push({ label: dow === 1 ? 'সোম রোজা' : 'বৃহঃ রোজা', tone: 'green' });
  return tags;
}
