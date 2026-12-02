/**
 * Zakat on wealth: nisab check and 2.5%. Pure arithmetic over amounts the person enters; it never fetches prices.
 * Rulings baked in (all shown to the user as editable choices, not hidden):
 *  - nisab = 87.48 g gold or 612.36 g silver (7.5 / 52.5 bhori);
 *  - "auto" uses the silver standard when anything besides gold is held, the gold standard when only gold is held;
 *  - rate 2.5% on net zakatable wealth (assets minus debts due now).
 * The hawl (one full lunar year above nisab) is the person's to confirm; the app only reminds.
 */

export const NISAB_GOLD_G = 87.48;
export const NISAB_SILVER_G = 612.36;
export const ZAKAT_RATE = 0.025;

export type Standard = 'auto' | 'silver' | 'gold';
export type Karat = 24 | 22 | 21 | 18;
export const KARATS: Karat[] = [24, 22, 21, 18];

export interface ZakatInput {
  cash: number; bank: number; receivables: number; stock: number; investments: number; other: number;
  goldGrams: number; goldKarat: Karat; silverGrams: number;
  /** Price per gram in the person's currency (24k gold, fine silver). */
  goldPrice: number; silverPrice: number;
  liabilities: number;
  standard: Standard;
}

export const emptyZakatInput = (): ZakatInput => ({
  cash: 0, bank: 0, receivables: 0, stock: 0, investments: 0, other: 0,
  goldGrams: 0, goldKarat: 22, silverGrams: 0, goldPrice: 0, silverPrice: 0, liabilities: 0, standard: 'auto',
});

const num = (v: unknown, max = 1e12) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Number(v))) : 0);

/** Safe input from untrusted storage. */
export function sanitizeZakatInput(v: unknown): ZakatInput {
  const base = emptyZakatInput();
  if (!v || typeof v !== 'object') return base;
  const o = v as Record<string, unknown>;
  for (const k of ['cash', 'bank', 'receivables', 'stock', 'investments', 'other', 'goldGrams', 'silverGrams', 'goldPrice', 'silverPrice', 'liabilities'] as const) base[k] = num(o[k]);
  base.goldKarat = KARATS.includes(Number(o.goldKarat) as Karat) ? (Number(o.goldKarat) as Karat) : 22;
  base.standard = o.standard === 'silver' || o.standard === 'gold' ? o.standard : 'auto';
  return base;
}

export interface ZakatResult {
  /** False when a needed metal price is missing, so the nisab cannot be valued. */
  ok: boolean;
  missing: ('goldPrice' | 'silverPrice')[];
  goldValue: number;
  silverValue: number;
  totalAssets: number;
  net: number;
  standardUsed: 'silver' | 'gold';
  nisabGrams: number;
  nisabValue: number;
  eligible: boolean;
  due: number;
  /** How much more net wealth would reach the nisab (0 when eligible). */
  shortfall: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calcZakat(i: ZakatInput): ZakatResult {
  const goldPure = i.goldGrams * (i.goldKarat / 24);
  const goldValue = goldPure * i.goldPrice;
  const silverValue = i.silverGrams * i.silverPrice;
  const otherAssets = i.cash + i.bank + i.receivables + i.stock + i.investments + i.other;
  const totalAssets = otherAssets + goldValue + silverValue;
  const net = Math.max(0, totalAssets - i.liabilities);

  const onlyGold = i.goldGrams > 0 && otherAssets === 0 && i.silverGrams === 0;
  const standardUsed: 'silver' | 'gold' = i.standard === 'gold' ? 'gold' : i.standard === 'silver' ? 'silver' : onlyGold ? 'gold' : 'silver';
  const nisabGrams = standardUsed === 'gold' ? NISAB_GOLD_G : NISAB_SILVER_G;

  const missing: ('goldPrice' | 'silverPrice')[] = [];
  if ((i.goldGrams > 0 || standardUsed === 'gold') && i.goldPrice <= 0) missing.push('goldPrice');
  if ((i.silverGrams > 0 || standardUsed === 'silver') && i.silverPrice <= 0) missing.push('silverPrice');

  const base = { goldValue: round2(goldValue), silverValue: round2(silverValue), totalAssets: round2(totalAssets), net: round2(net), standardUsed, nisabGrams };
  if (missing.length) return { ...base, ok: false, missing, nisabValue: 0, eligible: false, due: 0, shortfall: 0 };

  const nisabValue = round2(nisabGrams * (standardUsed === 'gold' ? i.goldPrice : i.silverPrice));
  const eligible = net > 0 && net >= nisabValue;
  return {
    ...base, ok: true, missing, nisabValue, eligible,
    due: eligible ? round2(net * ZAKAT_RATE) : 0,
    shortfall: eligible ? 0 : round2(Math.max(0, nisabValue - net)),
  };
}

export interface ZakatPayment { id: string; date: string; amount: number; note: string }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function sanitizePayments(v: unknown): ZakatPayment[] {
  if (!Array.isArray(v)) return [];
  const out: ZakatPayment[] = [];
  for (const r of v) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const amount = num(o.amount);
    if (typeof o.id !== 'string' || typeof o.date !== 'string' || !DATE_RE.test(o.date) || amount <= 0) continue;
    out.push({ id: o.id, date: o.date, amount: round2(amount), note: typeof o.note === 'string' ? o.note.slice(0, 120) : '' });
  }
  return out;
}

/** Paid on/after `cycleStart` (YYYY-MM-DD), or all payments when there is no start. */
export function paidInCycle(payments: ZakatPayment[], cycleStart: string | null): number {
  return round2(payments.filter((p) => !cycleStart || p.date >= cycleStart).reduce((a, p) => a + p.amount, 0));
}

export const remainingDue = (due: number, paid: number) => round2(Math.max(0, due - paid));

/** Sadaqatul Fitr: members x the announced per-head rate (entered by the person; the rate changes every year). */
export const fitrTotal = (members: number, perHead: number) => round2(Math.max(0, Math.floor(members)) * Math.max(0, perHead));

export interface SadaqahLike { date: string; amount: number }
/** Totals of a sadaqah log for a Gregorian year, by month (index 0 = January). Entries with unreadable dates are skipped. */
export function sadaqahByMonth(entries: SadaqahLike[], year: number, parseDate: (s: string) => Date | null): { total: number; months: number[]; count: number } {
  const months = Array(12).fill(0) as number[];
  let count = 0;
  for (const e of entries) {
    const d = parseDate(e.date);
    if (!d || d.getFullYear() !== year || !(e.amount > 0)) continue;
    months[d.getMonth()] += e.amount; count++;
  }
  return { total: round2(months.reduce((a, b) => a + b, 0)), months: months.map(round2), count };
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
/** Reads the date strings the sadaqah log stores ("২/১২/২০২৬" in bn-BD, day/month/year, or ISO). Null if unreadable. */
export function parseLogDate(s: string): Date | null {
  const t = String(s).replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)));
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : dmy ? [+dmy[3], +dmy[2], +dmy[1]] : [0, 0, 0];
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null;
}
