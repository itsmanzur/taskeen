/**
 * Hijri date helpers. Never falls back silently to the Gregorian calendar: if the runtime cannot
 * produce a Hijri date, callers get null and show nothing rather than a wrong date.
 */

export const HIJRI_MONTHS_BN = [
  'মুহাররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি',
  'রজব', 'শাবান', 'রমজান', 'শাওয়াল', 'জিলকদ', 'জিলহজ',
];

const CALENDAR_IDS = ['islamic-umalqura', 'islamic-civil', 'islamic'];
const OFFSET_KEY = 'taskeen_hijri_offset_v1';
/** Bangladesh usually follows local moon sighting, about one day behind Umm al-Qura. */
const DEFAULT_OFFSET = -1;

export interface HijriDate { day: number; month: number; year: number }

let workingId: string | null | undefined;

function pickCalendar(): string | null {
  if (workingId !== undefined) return workingId;
  workingId = null;
  for (const id of CALENDAR_IDS) {
    try {
      const f = new Intl.DateTimeFormat(`en-u-ca-${id}`, { day: 'numeric', month: 'numeric', year: 'numeric' });
      if (!f.resolvedOptions().calendar.startsWith('islamic')) continue;
      // Sanity: a real Hijri year is ~1300-1700 today; a Gregorian fallback would say 20xx.
      const y = Number(f.formatToParts(new Date()).find((p) => p.type === 'year')?.value || f.formatToParts(new Date()).find((p) => (p.type as string) === 'relatedYear')?.value);
      if (y > 1300 && y < 1700) { workingId = id; break; }
    } catch { /* try next */ }
  }
  return workingId;
}

/** Manual correction for local moon-sighting differences (default -1 for Bangladesh). */
export function getHijriOffset(): number {
  try {
    const raw = localStorage.getItem(OFFSET_KEY);
    if (raw === null) return DEFAULT_OFFSET;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(-2, Math.min(2, Math.round(n))) : 0;
  } catch { return 0; }
}
export function setHijriOffset(n: number) {
  try { localStorage.setItem(OFFSET_KEY, String(Math.max(-2, Math.min(2, Math.round(n))))); } catch { /* ignore */ }
}

export function getHijriDate(date: Date = new Date(), offsetDays: number = getHijriOffset()): HijriDate | null {
  const id = pickCalendar();
  if (!id) return null;
  try {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays, 12);
    const parts = new Intl.DateTimeFormat(`en-u-ca-${id}`, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
    const get = (t: string) => parseInt(parts.find((p) => (p.type as string) === t)?.value || '0', 10);
    const day = get('day');
    const month = get('month');
    const year = get('year') || get('relatedYear');
    if (!day || !month || !year) return null;
    return { day, month, year };
  } catch { return null; }
}

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

/** "১৯ জমাদিউস সানি ১৪৪৮ হিজরি", or '' when unavailable. */
export function hijriLabel(date: Date = new Date()): string {
  const h = getHijriDate(date);
  return h ? `${bn(h.day)} ${HIJRI_MONTHS_BN[h.month - 1]} ${bn(h.year)} হিজরি` : '';
}

export interface IslamicEvent { name: string; daysLeft: number; hijri: string }

const EVENTS: { m: number; d: number; name: string }[] = [
  { m: 1, d: 10, name: 'আশুরা (১০ মুহাররম)' },
  { m: 8, d: 15, name: '১৫ শাবান (বাংলাদেশে শবে বরাত নামে পরিচিত)' },
  { m: 9, d: 1, name: 'রমজানুল মুবারক শুরু' },
  { m: 9, d: 27, name: 'লাইলাতুল কদর (সম্ভাব্য ২৭ রমজান)' },
  { m: 10, d: 1, name: 'ঈদুল ফিতর' },
  { m: 12, d: 9, name: 'আরাফার দিন (৯ জিলহজ)' },
  { m: 12, d: 10, name: 'ঈদুল আযহা' },
];

/** Next notable day within `daysAhead`, or null (also null when no Hijri calendar is available). */
export function nextIslamicEvent(daysAhead = 400, from: Date = new Date()): IslamicEvent | null {
  for (let i = 0; i <= daysAhead; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const h = getHijriDate(d);
    if (!h) return null;
    const ev = EVENTS.find((e) => e.m === h.month && e.d === h.day);
    if (ev) return { name: ev.name, daysLeft: i, hijri: hijriLabel(d) };
  }
  return null;
}

/** Whole days from `from` until the next given Hijri month/day (0 = today), or null if not within `maxDays`. */
export function daysUntilHijri(month: number, day: number, from: Date = new Date(), maxDays = 400): number | null {
  for (let i = 0; i <= maxDays; i++) {
    const h = getHijriDate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12));
    if (!h) return null;
    if (h.month === month && h.day === day) return i;
  }
  return null;
}
