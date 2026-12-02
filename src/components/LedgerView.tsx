import { useMemo, useState } from 'react';
import { Wallet, ChevronLeft, ChevronRight } from 'lucide-react';
import { LedgerApi } from '../hooks/useLedger';
import { budgetState, EXPENSE_CATEGORIES, INCOME_CATEGORIES, LedgerKind, shiftMonth, summarize, trend } from '../lib/ledger';
import { getLocalDateKey } from '../lib/date';

const money = (n: number) => `৳ ${n.toLocaleString('bn-BD', { maximumFractionDigits: 2 })}`;
const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const field = 'px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-xs font-mono-code';
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5)) - 1]} ${Number(ym.slice(0, 4)).toLocaleString('bn-BD', { useGrouping: false })}`;

export default function LedgerView({ ledger, notify }: { ledger: LedgerApi; notify: (m: string) => void }) {
  const today = getLocalDateKey();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [kind, setKind] = useState<LedgerKind>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);

  const { entries, budgets } = ledger.state;
  const sum = useMemo(() => summarize(entries, ym), [entries, ym]);
  const tr = useMemo(() => trend(entries, ym, 6), [entries, ym]);
  const trMax = Math.max(1, ...tr.flatMap((t) => [t.income, t.expense]));
  const bud = budgetState(budgets[ym] || 0, sum.expense);
  const catMax = Math.max(1, ...sum.byCategory.map((c) => c.total));
  const cats = kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = Number(amount);
    if (!(a > 0)) return;
    ledger.update((s) => ({ ...s, entries: [{ id: `l_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, kind, amount: a, category, date, note: note.trim().slice(0, 120) }, ...s.entries] }));
    setAmount(''); setNote(''); notify(kind === 'income' ? 'আয় যুক্ত হয়েছে।' : 'খরচ যুক্ত হয়েছে।');
    if (date.slice(0, 7) !== ym) setYm(date.slice(0, 7));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><Wallet className="w-5 h-5" /> আয়-ব্যয় খাতা</h1>
          <p className="text-xs ts-muted-text mt-1">সব তথ্য শুধু আপনার ডিভাইসে, এনক্রিপ্টেড থাকে।</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="আগের মাস" className="p-2 rounded-lg border border-[#D2DDD8]" onClick={() => setYm(shiftMonth(ym, -1))}><ChevronLeft className="w-4 h-4" /></button>
          <span className="font-serif-bn font-bold min-w-[8rem] text-center">{monthLabel(ym)}</span>
          <button type="button" aria-label="পরের মাস" className="p-2 rounded-lg border border-[#D2DDD8]" onClick={() => setYm(shiftMonth(ym, 1))}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sensitive-data">
        {[['আয়', sum.income, 'text-[#0E5A45]'], ['ব্যয়', sum.expense, 'text-[#9B1C1C]'], ['অবশিষ্ট', sum.balance, sum.balance < 0 ? 'text-[#9B1C1C]' : '']].map(([l, v, c]) => (
          <div key={l as string} className="ts-bento-card p-4 text-center">
            <div className="text-[11px] ts-muted-text">{l as string}</div>
            <div className={`font-mono-code font-bold text-lg ${c}`}>{money(v as number)}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={submit} className="ts-bento-card p-5 space-y-3 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm">নতুন হিসাব</h2>
          <div className="flex gap-2">
            {(['expense', 'income'] as LedgerKind[]).map((k) => (
              <button key={k} type="button" onClick={() => { setKind(k); setCategory((k === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES)[0]); }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${kind === k ? 'bg-[#0E5A45] text-white border-[#0E5A45]' : 'border-[#D2DDD8]'}`}>{k === 'expense' ? 'খরচ' : 'আয়'}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min={0} step="any" required className={field} placeholder="পরিমাণ (৳)" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value || today)} />
            <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
            <input className={field} placeholder="বিবরণ (ঐচ্ছিক)" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button type="submit" className="w-full py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">যোগ করুন</button>
        </form>

        <div className="ts-bento-card p-5 space-y-3 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm">মাসের বাজেট (খরচের সীমা)</h2>
          <input type="number" min={0} step="any" className={`${field} w-full`} placeholder="যেমন: ২০০০০ (খালি = বাজেট নেই)" value={budgets[ym] || ''}
            onChange={(e) => ledger.update((s) => { const b = { ...s.budgets }; const v = Number(e.target.value); if (v > 0) b[ym] = v; else delete b[ym]; return { ...s, budgets: b }; })} />
          {bud.level !== 'none' && (
            <>
              <div className="h-2 rounded-full bg-[#E4ECE8] overflow-hidden"><div className={`h-full ${bud.level === 'over' ? 'bg-[#9B1C1C]' : bud.level === 'warn' ? 'bg-[#B4690E]' : 'bg-[#0E5A45]'}`} style={{ width: `${Math.min(100, bud.ratio * 100)}%` }} /></div>
              <p className="text-xs">{bud.level === 'over' ? `বাজেট ${money(-bud.remaining)} ছাড়িয়ে গেছে।` : `বাকি ${money(bud.remaining)}${bud.level === 'warn' ? ' — সীমার কাছাকাছি।' : '।'}`}</p>
            </>
          )}
          <h2 className="font-serif-bn font-bold text-sm pt-2">খরচের খাত</h2>
          <ul className="space-y-1.5">
            {sum.byCategory.map((c) => (
              <li key={c.category} className="text-xs">
                <div className="flex justify-between"><span>{c.category}</span><span className="font-mono-code">{money(c.total)}</span></div>
                <div className="h-1.5 rounded-full bg-[#E4ECE8]"><div className="h-full rounded-full bg-[#0E5A45]/70" style={{ width: `${(c.total / catMax) * 100}%` }} /></div>
              </li>
            ))}
            {sum.byCategory.length === 0 && <li className="text-xs ts-muted-text">এই মাসে কোনো খরচ নেই।</li>}
          </ul>
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm">গত ৬ মাস (আয় বনাম ব্যয়)</h2>
        <div className="flex items-end gap-3 h-24" role="img" aria-label="মাসভিত্তিক আয় ও ব্যয়ের বার-গ্রাফ">
          {tr.map((t) => (
            <div key={t.month} className="flex-1 flex flex-col items-center gap-1 h-full justify-end" title={`${monthLabel(t.month)} — আয় ${money(t.income)}, ব্যয় ${money(t.expense)}`}>
              <div className="flex items-end gap-1 w-full h-full">
                <div className="flex-1 rounded-sm bg-[#0E5A45]" style={{ height: `${Math.max(t.income ? 6 : 2, (t.income / trMax) * 100)}%`, opacity: t.income ? 1 : 0.2 }} />
                <div className="flex-1 rounded-sm bg-[#B4690E]" style={{ height: `${Math.max(t.expense ? 6 : 2, (t.expense / trMax) * 100)}%`, opacity: t.expense ? 1 : 0.2 }} />
              </div>
              <span className="text-[9px] ts-muted-text">{SHORT[Number(t.month.slice(5)) - 1]}</span>
            </div>
          ))}
        </div>
        <p className="text-[10px] ts-muted-text">সবুজ = আয়, কমলা = ব্যয়।</p>
      </div>

      <div className="ts-bento-card p-5 space-y-2 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm">{monthLabel(ym)}-এর লেনদেন</h2>
        <ul className="space-y-1 text-xs">
          {sum.entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#DCE3E0]">
              <span className="truncate">{e.category}{e.note ? ` · ${e.note}` : ''} <span className="ts-muted-text">({e.date})</span></span>
              <span className="flex items-center gap-2 shrink-0">
                <span className={`font-mono-code font-semibold ${e.kind === 'income' ? 'text-[#0E5A45]' : 'text-[#9B1C1C]'}`}>{e.kind === 'income' ? '+' : '−'} {money(e.amount)}</span>
                <button type="button" aria-label="মুছুন" className="text-[#9B1C1C]" onClick={() => ledger.update((s) => ({ ...s, entries: s.entries.filter((x) => x.id !== e.id) }))}>✕</button>
              </span>
            </li>
          ))}
          {sum.entries.length === 0 && <li className="ts-muted-text">এই মাসে কোনো লেনদেন নেই।</li>}
        </ul>
      </div>
    </div>
  );
}
