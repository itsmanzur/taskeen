/** আয়-ব্যয় খাতা: pure logic. Amounts are in the person's currency; dates are YYYY-MM-DD. */

export type LedgerKind = 'income' | 'expense';
export interface LedgerEntry { id: string; kind: LedgerKind; amount: number; category: string; date: string; note: string }

export const EXPENSE_CATEGORIES = ['খাবার', 'বাসা/ভাড়া', 'বিল', 'যাতায়াত', 'চিকিৎসা', 'শিক্ষা', 'পরিবার', 'সদকা/দান', 'কেনাকাটা', 'অন্যান্য'];
export const INCOME_CATEGORIES = ['বেতন', 'ব্যবসা', 'উপহার', 'অন্যান্য'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function sanitizeEntries(v: unknown): LedgerEntry[] {
  if (!Array.isArray(v)) return [];
  const out: LedgerEntry[] = [];
  for (const r of v) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const amount = Number(o.amount);
    if (typeof o.id !== 'string' || (o.kind !== 'income' && o.kind !== 'expense')) continue;
    if (typeof o.date !== 'string' || !DATE_RE.test(o.date) || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) continue;
    out.push({
      id: o.id, kind: o.kind, amount: r2(amount), date: o.date,
      category: typeof o.category === 'string' && o.category ? o.category.slice(0, 40) : 'অন্যান্য',
      note: typeof o.note === 'string' ? o.note.slice(0, 120) : '',
    });
  }
  return out;
}

/** "YYYY-MM" of a date key. */
export const monthOf = (date: string) => date.slice(0, 7);

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export interface MonthSummary {
  income: number; expense: number; balance: number;
  /** Expense per category, largest first. */
  byCategory: { category: string; total: number }[];
  entries: LedgerEntry[];
}

export function summarize(entries: LedgerEntry[], ym: string): MonthSummary {
  const list = entries.filter((e) => monthOf(e.date) === ym).sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
  let income = 0, expense = 0;
  const cat = new Map<string, number>();
  for (const e of list) {
    if (e.kind === 'income') income += e.amount;
    else { expense += e.amount; cat.set(e.category, (cat.get(e.category) || 0) + e.amount); }
  }
  const byCategory = [...cat].map(([category, total]) => ({ category, total: r2(total) })).sort((a, b) => b.total - a.total);
  return { income: r2(income), expense: r2(expense), balance: r2(income - expense), byCategory, entries: list };
}

export type BudgetState = { limit: number; spent: number; remaining: number; ratio: number; level: 'none' | 'ok' | 'warn' | 'over' };
/** Budget status for a month; level warn from 80%. limit 0 = no budget. */
export function budgetState(limit: number, spent: number): BudgetState {
  if (!(limit > 0)) return { limit: 0, spent, remaining: 0, ratio: 0, level: 'none' };
  const ratio = spent / limit;
  return { limit, spent, remaining: r2(limit - spent), ratio, level: ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok' };
}

/** Net of the last `n` months ending at `ym`, oldest first. */
export function trend(entries: LedgerEntry[], ym: string, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const m = shiftMonth(ym, i - (n - 1));
    const s = summarize(entries, m);
    return { month: m, income: s.income, expense: s.expense };
  });
}
