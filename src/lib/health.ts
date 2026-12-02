/** স্বাস্থ্য-অভ্যাস: daily water, sleep, exercise and optional weight with personal goals. Pure logic; not medical advice. */

export interface HealthDay { date: string; water: number; sleep: number; exercise: number; weight: number | null }
export interface HealthGoals { water: number; sleep: number; exercise: number }
export interface HealthState { days: Record<string, HealthDay>; goals: HealthGoals }

export const DEFAULT_GOALS: HealthGoals = { water: 8, sleep: 7, exercise: 30 };
export const emptyHealth = (): HealthState => ({ days: {}, goals: { ...DEFAULT_GOALS } });
export const blankDay = (date: string): HealthDay => ({ date, water: 0, sleep: 0, exercise: 0, weight: null });

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const clamp = (v: unknown, max: number) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Math.round(Number(v) * 10) / 10)) : 0);
const isEmpty = (d: HealthDay) => !d.water && !d.sleep && !d.exercise && d.weight === null;

export function sanitizeHealth(v: unknown): HealthState {
  const out = emptyHealth();
  if (!v || typeof v !== 'object') return out;
  const o = v as Record<string, unknown>;
  const g = (o.goals && typeof o.goals === 'object' ? o.goals : {}) as Record<string, unknown>;
  out.goals = {
    water: clamp(g.water, 30) || DEFAULT_GOALS.water,
    sleep: clamp(g.sleep, 16) || DEFAULT_GOALS.sleep,
    exercise: clamp(g.exercise, 600) || DEFAULT_GOALS.exercise,
  };
  if (o.days && typeof o.days === 'object') {
    for (const [date, raw] of Object.entries(o.days as Record<string, unknown>)) {
      if (!DATE_RE.test(date) || !raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const w = Number(r.weight);
      const d: HealthDay = { date, water: Math.round(clamp(r.water, 30)), sleep: clamp(r.sleep, 24), exercise: Math.round(clamp(r.exercise, 1440)), weight: Number.isFinite(w) && w >= 10 && w <= 400 ? Math.round(w * 10) / 10 : null };
      if (!isEmpty(d)) out.days[date] = d;
    }
  }
  return out;
}

/** Apply a patch to one day; an all-empty day is removed. */
export function setDay(st: HealthState, date: string, patch: Partial<Omit<HealthDay, 'date'>>): HealthState {
  const cur = st.days[date] || blankDay(date);
  const next = sanitizeHealth({ goals: st.goals, days: { [date]: { ...cur, ...patch } } }).days[date];
  const days = { ...st.days };
  if (next) days[date] = next; else delete days[date];
  return { ...st, days };
}

export type Metric = 'water' | 'sleep' | 'exercise';
export const metOn = (st: HealthState, date: string, m: Metric) => { const d = st.days[date]; return !!d && d[m] > 0 && d[m] >= st.goals[m]; };

const step = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };

/** Consecutive days the goal was met, counting back from today (today may still be open: then from yesterday). */
export function goalStreak(st: HealthState, today: string, m: Metric): number {
  let cur = metOn(st, today, m) ? today : step(today, -1);
  let n = 0;
  while (metOn(st, cur, m)) { n++; cur = step(cur, -1); }
  return n;
}

/** The last `n` days ending `today`, oldest first, with the metric value (0 when nothing logged). */
export function lastDays(st: HealthState, today: string, m: Metric, n = 7) {
  return Array.from({ length: n }, (_, i) => { const date = step(today, i - (n - 1)); return { date, value: st.days[date]?.[m] ?? 0 }; });
}

/** Average over logged days only in the last `n` days, or null. */
export function average(st: HealthState, today: string, m: Metric, n = 7): number | null {
  const v = lastDays(st, today, m, n).filter((x) => x.value > 0).map((x) => x.value);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

/** Weight entries, oldest first, and the change between first and last. */
export function weightTrend(st: HealthState, limit = 30) {
  const pts = Object.values(st.days).filter((d) => d.weight !== null).sort((a, b) => a.date.localeCompare(b.date)).slice(-limit).map((d) => ({ date: d.date, kg: d.weight as number }));
  const change = pts.length >= 2 ? Math.round((pts[pts.length - 1].kg - pts[0].kg) * 10) / 10 : null;
  return { points: pts, change };
}
