/** Qaza (make-up prayer) ledger: counts owed, a daily log of what was made up, and a one-way import from the tracker. Pure. */

export type QazaKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';
export const QAZA_KEYS: QazaKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'];
export const QAZA_LABEL_BN: Record<QazaKey, string> = { fajr: 'ফজর', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা', witr: 'বিতর' };

export interface QazaState {
  counts: Record<QazaKey, number>;
  goal: number;
  /** date (YYYY-MM-DD) -> prayers made up that day, counted only via the "আদায়" button. */
  log: Record<string, number>;
  /** "date:prayer" keys already imported from the tracker, so an import never counts twice. */
  imported: Record<string, true>;
  paidTotal: number;
}

export const GOALS = [1, 2, 3, 5];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_COUNT = 1_000_000;
const KEEP_LOG_DAYS = 400;

export const emptyQaza = (): QazaState => ({
  counts: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
  goal: 2,
  log: {},
  imported: {},
  paidTotal: 0,
});

const nat = (v: unknown, max = MAX_COUNT) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : 0);

/** Safe state from untrusted storage (v2), or from the older v1 shape (just the counts object). */
export function sanitizeQaza(v: unknown, legacyGoal?: unknown): QazaState {
  const base = emptyQaza();
  if (!v || typeof v !== 'object') return base;
  const o = v as Record<string, unknown>;
  const countsSrc = (o.counts && typeof o.counts === 'object' ? o.counts : o) as Record<string, unknown>;
  for (const k of QAZA_KEYS) base.counts[k] = nat(countsSrc[k]);
  const goal = Number(o.goal ?? legacyGoal);
  base.goal = GOALS.includes(goal) ? goal : 2;
  if (o.log && typeof o.log === 'object') {
    for (const [d, n] of Object.entries(o.log as Record<string, unknown>)) if (DATE_RE.test(d)) base.log[d] = nat(n, 100);
  }
  if (o.imported && typeof o.imported === 'object') {
    for (const k of Object.keys(o.imported as object)) if (/^\d{4}-\d{2}-\d{2}:(fajr|dhuhr|asr|maghrib|isha)$/.test(k)) base.imported[k] = true;
  }
  base.paidTotal = nat(o.paidTotal);
  return base;
}

export const totalOwed = (s: QazaState) => QAZA_KEYS.reduce((a, k) => a + s.counts[k], 0);

const pruneLog = (log: Record<string, number>): Record<string, number> => {
  const keys = Object.keys(log).sort();
  return keys.length <= KEEP_LOG_DAYS ? log : Object.fromEntries(keys.slice(-KEEP_LOG_DAYS).map((k) => [k, log[k]]));
};

/** One prayer made up today: owed −1 and logged. No-op when nothing is owed for it. */
export function payOne(s: QazaState, key: QazaKey, today: string): QazaState {
  if (s.counts[key] <= 0) return s;
  return {
    ...s,
    counts: { ...s.counts, [key]: s.counts[key] - 1 },
    log: pruneLog({ ...s.log, [today]: (s.log[today] || 0) + 1 }),
    paidTotal: s.paidTotal + 1,
  };
}

/** Manual correction (does not touch the log or paid total). */
export function adjust(s: QazaState, key: QazaKey, delta: number): QazaState {
  return { ...s, counts: { ...s.counts, [key]: nat(s.counts[key] + delta) } };
}

export type DayStatus = 'pending' | 'done' | 'qaza' | 'missed';
export type TrackerDays = Record<string, Partial<Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', DayStatus>>>;
const TRACKED = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** Tracker entries marked qaza/missed that have not been imported yet. */
export function pendingImports(s: QazaState, days: TrackerDays): { key: string; prayer: (typeof TRACKED)[number] }[] {
  const out: { key: string; prayer: (typeof TRACKED)[number] }[] = [];
  for (const date of Object.keys(days).sort()) {
    for (const p of TRACKED) {
      const st = days[date]?.[p];
      const key = `${date}:${p}`;
      if ((st === 'qaza' || st === 'missed') && !s.imported[key]) out.push({ key, prayer: p });
    }
  }
  return out;
}

/** Adds every pending tracker entry to the owed counts, once. Returns how many were added. */
export function importFromTracker(s: QazaState, days: TrackerDays): { state: QazaState; added: number } {
  const todo = pendingImports(s, days);
  if (!todo.length) return { state: s, added: 0 };
  const counts = { ...s.counts };
  const imported = { ...s.imported };
  for (const t of todo) { counts[t.prayer] = nat(counts[t.prayer] + 1); imported[t.key] = true; }
  return { state: { ...s, counts, imported }, added: todo.length };
}

/** Daily paid counts for the last `n` days ending at `today` (oldest first). */
export function lastDays(log: Record<string, number>, today: Date, n: number): { date: string; paid: number }[] {
  const out: { date: string; paid: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({ date: key, paid: log[key] || 0 });
  }
  return out;
}

export interface Pace { perDay: number; basis: 'recent' | 'goal'; days: number | null }

/** Days to clear what is owed: at the recent 14-day average if there is one, else at the chosen daily goal. */
export function estimate(s: QazaState, today: Date): Pace {
  const owed = totalOwed(s);
  const recent = lastDays(s.log, today, 14).reduce((a, d) => a + d.paid, 0) / 14;
  const perDay = recent > 0 ? recent : s.goal;
  return { perDay, basis: recent > 0 ? 'recent' : 'goal', days: owed === 0 ? 0 : perDay > 0 ? Math.ceil(owed / perDay) : null };
}

/** Share of all prayers ever owed that has been made up (0-100). */
export function progressPct(s: QazaState): number {
  const all = s.paidTotal + totalOwed(s);
  return all === 0 ? 0 : Math.round((s.paidTotal / all) * 100);
}
