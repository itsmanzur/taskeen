/** পরিবার/ঘরের কাজ: members, repeating chores, completions, shopping list. Pure logic; dates are YYYY-MM-DD. */

export type Repeat = 'once' | 'daily' | 'weekly' | 'monthly';
export interface Member { id: string; name: string }
export interface Chore {
  id: string; title: string;
  /** Member id, or null for "anyone". */
  assignee: string | null;
  repeat: Repeat;
  /** once: the date; weekly: any date on the right weekday; monthly: any date with the right day-of-month; daily: first day. */
  start: string;
}
export interface ShopItem { id: string; title: string; done: boolean }
export interface HouseholdState {
  members: Member[]; chores: Chore[];
  /** choreId -> dates it was done. */
  done: Record<string, string[]>;
  shopping: ShopItem[];
}
export const emptyHousehold = (): HouseholdState => ({ members: [], chores: [], done: {}, shopping: [] });

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REPEATS: Repeat[] = ['once', 'daily', 'weekly', 'monthly'];
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export function sanitizeHousehold(v: unknown): HouseholdState {
  const out = emptyHousehold();
  if (!v || typeof v !== 'object') return out;
  const o = v as Record<string, unknown>;
  const arr = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((r) => r && typeof r === 'object') as Record<string, unknown>[] : []);
  for (const m of arr(o.members)) { const name = str(m.name, 40); if (typeof m.id === 'string' && name) out.members.push({ id: m.id, name }); }
  const ids = new Set(out.members.map((m) => m.id));
  for (const c of arr(o.chores)) {
    const title = str(c.title, 80);
    if (typeof c.id !== 'string' || !title || !REPEATS.includes(c.repeat as Repeat) || typeof c.start !== 'string' || !DATE_RE.test(c.start)) continue;
    out.chores.push({ id: c.id, title, repeat: c.repeat as Repeat, start: c.start, assignee: typeof c.assignee === 'string' && ids.has(c.assignee) ? c.assignee : null });
  }
  const cids = new Set(out.chores.map((c) => c.id));
  if (o.done && typeof o.done === 'object') {
    for (const [id, days] of Object.entries(o.done as Record<string, unknown>)) {
      if (!cids.has(id) || !Array.isArray(days)) continue;
      out.done[id] = [...new Set(days.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d)))].sort().slice(-400);
    }
  }
  for (const s of arr(o.shopping)) { const title = str(s.title, 80); if (typeof s.id === 'string' && title) out.shopping.push({ id: s.id, title, done: s.done === true }); }
  return out;
}

const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Does the chore fall on this date? Monthly chores on the 29-31st fall on the last day of shorter months. */
export function isDueOn(c: Chore, date: string): boolean {
  if (date < c.start) return false;
  const d = parse(date), s = parse(c.start);
  switch (c.repeat) {
    case 'once': return date === c.start;
    case 'daily': return true;
    case 'weekly': return d.getDay() === s.getDay();
    case 'monthly': {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(s.getDate(), last);
    }
  }
}

export const isDone = (st: HouseholdState, choreId: string, date: string) => (st.done[choreId] || []).includes(date);

export function toggleDone(st: HouseholdState, choreId: string, date: string): HouseholdState {
  const cur = st.done[choreId] || [];
  const next = cur.includes(date) ? cur.filter((d) => d !== date) : [...cur, date].sort().slice(-400);
  return { ...st, done: { ...st.done, [choreId]: next } };
}

/** Chores due on `date`, with done flag; undone first. */
export function choresOn(st: HouseholdState, date: string, assignee?: string | null) {
  return st.chores
    .filter((c) => isDueOn(c, date) && (assignee === undefined || c.assignee === assignee))
    .map((c) => ({ chore: c, done: isDone(st, c.id, date) }))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.chore.title.localeCompare(b.chore.title, 'bn'));
}

/** One-time chores whose date has passed without being done. */
export function overdueOnce(st: HouseholdState, today: string): Chore[] {
  return st.chores.filter((c) => c.repeat === 'once' && c.start < today && !isDone(st, c.id, c.start));
}

/** Per-member (and unassigned) done/due counts for the 7 days ending `today`. */
export function weekStats(st: HouseholdState, today: string) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = parse(today); d.setDate(d.getDate() - i); return dateKey(d); });
  const rows = [...st.members.map((m) => ({ id: m.id as string | null, name: m.name })), { id: null as string | null, name: 'যে কেউ' }];
  return rows.map((r) => {
    let due = 0, done = 0;
    for (const c of st.chores) {
      if (c.assignee !== r.id) continue;
      for (const d of days) if (isDueOn(c, d)) { due++; if (isDone(st, c.id, d)) done++; }
    }
    return { ...r, due, done };
  }).filter((r) => r.due > 0 || r.id !== null);
}

/** Removing a member unassigns their chores rather than deleting them. */
export function removeMember(st: HouseholdState, id: string): HouseholdState {
  return { ...st, members: st.members.filter((m) => m.id !== id), chores: st.chores.map((c) => (c.assignee === id ? { ...c, assignee: null } : c)) };
}

export function removeChore(st: HouseholdState, id: string): HouseholdState {
  const done = { ...st.done }; delete done[id];
  return { ...st, chores: st.chores.filter((c) => c.id !== id), done };
}
