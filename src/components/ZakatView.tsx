import { useMemo, useState } from 'react';
import { Coins, HandCoins } from 'lucide-react';
import { ZakatApi } from '../hooks/useZakat';
import { CalendarEventsApi } from '../hooks/useCalendarEvents';
import { SadaqahEntry } from './ToolsView';
import { calcZakat, fitrTotal, KARATS, NISAB_GOLD_G, NISAB_SILVER_G, paidInCycle, parseLogDate, remainingDue, sadaqahByMonth, Standard, ZakatInput } from '../lib/zakat';
import { getLocalDateKey } from '../lib/date';

const money = (n: number) => `৳ ${n.toLocaleString('bn-BD', { maximumFractionDigits: 2 })}`;
const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const STANDARD_LABEL: Record<Standard, string> = {
  auto: 'স্বয়ংক্রিয় (শুধু সোনা থাকলে সোনা, নইলে রুপা)',
  silver: 'সবসময় রুপার নিসাব (সাড়ে বায়ান্ন ভরি)',
  gold: 'সবসময় সোনার নিসাব (সাড়ে সাত ভরি)',
};
const field = 'w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-xs font-mono-code';

interface Props {
  zakat: ZakatApi;
  sadaqahList: SadaqahEntry[];
  onAddSadaqah: (e: SadaqahEntry) => void;
  calendar: CalendarEventsApi;
  notify: (m: string) => void;
}

export default function ZakatView({ zakat, sadaqahList, onAddSadaqah, calendar, notify }: Props) {
  const s = zakat.state;
  const i = s.input;
  const setInput = (patch: Partial<ZakatInput>) => zakat.update((st) => ({ ...st, input: { ...st.input, ...patch } }));
  const result = useMemo(() => calcZakat(i), [i]);
  const paid = paidInCycle(s.payments, s.cycleStart);
  const remaining = remainingDue(result.due, paid);

  const [payAmt, setPayAmt] = useState('');
  const [payNote, setPayNote] = useState('');
  const [sadAmt, setSadAmt] = useState('');
  const [sadNote, setSadNote] = useState('');

  const year = new Date().getFullYear();
  const sad = useMemo(() => sadaqahByMonth(sadaqahList, year, parseLogDate), [sadaqahList, year]);
  const maxMonth = Math.max(1, ...sad.months);
  const thisMonthIdx = new Date().getMonth();

  const num = (label: string, key: keyof ZakatInput, hint?: string) => (
    <label className="space-y-1 block">
      <span className="text-[11px] font-semibold">{label}</span>
      <input type="number" min={0} step="any" className={field} value={(i[key] as number) || ''} onChange={(e) => setInput({ [key]: Math.max(0, Number(e.target.value) || 0) } as Partial<ZakatInput>)} />
      {hint && <span className="text-[10px] ts-muted-text block">{hint}</span>}
    </label>
  );

  const addCalendarReminder = () => {
    if (!s.hawlDate) { notify('আগে যাকাত-বর্ষের তারিখ দিন।'); return; }
    if (calendar.events.some((e) => e.title === 'যাকাতের বর্ষপূর্তি')) { notify('বর্ষপূর্তির রিমাইন্ডার আগেই যোগ করা আছে।'); return; }
    calendar.add({ title: 'যাকাতের বর্ষপূর্তি', date: s.hawlDate, time: null, repeat: 'hijri-yearly', remind: 'both', color: 'gold', note: 'নিসাব পূর্ণ হওয়ার এক হিজরি বছর পূর্ণ হচ্ছে। যাকাতের হিসাব করুন।' });
    notify('ক্যালেন্ডারে বর্ষপূর্তির রিমাইন্ডার যোগ হয়েছে (হিজরি তারিখে প্রতি বছর)।');
  };

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 space-y-2">
        <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><Coins className="w-5 h-5" /> যাকাত ও সদকা</h1>
        <p className="text-xs ts-muted-text leading-relaxed">
          এটি হিসাবের সহায়ক, ফতোয়া নয়। সোনা-রুপার দাম আপনাকে নিজে দিতে হবে (অ্যাপ অনলাইনে দাম আনে না)। নিসাব, সম্পদের ধরন, ঋণ বাদ দেওয়া ও সম্পূর্ণ এক চান্দ্র বছর পার হওয়ার বিষয়গুলো নিজের আলেম/মুফতির সাথে নিশ্চিত করুন।
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-bento-card p-5 space-y-4 sensitive-data">
          <h2 className="font-serif-bn font-bold">যাকাতযোগ্য সম্পদ (টাকায়)</h2>
          <div className="grid grid-cols-2 gap-3">
            {num('হাতে নগদ', 'cash')}
            {num('ব্যাংক/মোবাইল ব্যাংকিং', 'bank')}
            {num('পাওনা (ফেরত পাওয়ার নিশ্চিত ঋণ)', 'receivables')}
            {num('ব্যবসার পণ্য (বাজারমূল্যে)', 'stock')}
            {num('শেয়ার/বিনিয়োগ (বাজারমূল্যে)', 'investments')}
            {num('অন্যান্য যাকাতযোগ্য সম্পদ', 'other')}
          </div>

          <h3 className="font-semibold text-sm pt-1">সোনা ও রুপা</h3>
          <div className="grid grid-cols-2 gap-3">
            {num('সোনা (গ্রাম)', 'goldGrams', '১ ভরি = ১১.৬৬ গ্রাম')}
            <label className="space-y-1 block">
              <span className="text-[11px] font-semibold">সোনার ক্যারেট</span>
              <select className={field} value={i.goldKarat} onChange={(e) => setInput({ goldKarat: Number(e.target.value) as ZakatInput['goldKarat'] })}>
                {KARATS.map((k) => <option key={k} value={k}>{bn(k)} ক্যারেট</option>)}
              </select>
            </label>
            {num('রুপা (গ্রাম)', 'silverGrams')}
            <span />
            {num('সোনার দাম (২৪ ক্যারেট, প্রতি গ্রাম)', 'goldPrice')}
            {num('রুপার দাম (প্রতি গ্রাম)', 'silverPrice')}
          </div>

          <h3 className="font-semibold text-sm pt-1">বাদ যাবে</h3>
          {num('এখনই পরিশোধযোগ্য ঋণ', 'liabilities', 'যেমন: মেয়াদ পূর্ণ হয়েছে বা পরিশোধের সময় হয়েছে এমন দেনা')}

          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold">নিসাবের মান</span>
            <select className={field} value={i.standard} onChange={(e) => setInput({ standard: e.target.value as Standard })}>
              {(Object.keys(STANDARD_LABEL) as Standard[]).map((k) => <option key={k} value={k}>{STANDARD_LABEL[k]}</option>)}
            </select>
          </label>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="ts-bento-card p-5 space-y-3 sensitive-data">
            <h2 className="font-serif-bn font-bold">হিসাবের ফল</h2>
            {!result.ok ? (
              <p className="text-xs text-[#8F1D1D]">
                নিসাব বের করতে {result.missing.includes('silverPrice') ? 'রুপার' : ''}{result.missing.length === 2 ? ' ও ' : ''}{result.missing.includes('goldPrice') ? 'সোনার' : ''} দাম লিখুন।
              </p>
            ) : (
              <>
                <dl className="text-xs space-y-1.5">
                  <div className="flex justify-between"><dt>মোট সম্পদ</dt><dd className="font-mono-code">{money(result.totalAssets)}</dd></div>
                  <div className="flex justify-between"><dt>ঋণ বাদ</dt><dd className="font-mono-code">− {money(Math.min(i.liabilities, result.totalAssets))}</dd></div>
                  <div className="flex justify-between font-semibold"><dt>নিট যাকাতযোগ্য</dt><dd className="font-mono-code">{money(result.net)}</dd></div>
                  <div className="flex justify-between ts-muted-text"><dt>নিসাব ({result.standardUsed === 'gold' ? `সোনা ${bn(NISAB_GOLD_G)} গ্রাম` : `রুপা ${bn(NISAB_SILVER_G)} গ্রাম`})</dt><dd className="font-mono-code">{money(result.nisabValue)}</dd></div>
                </dl>
                <div className={`rounded-xl p-3 text-center ${result.eligible ? 'bg-[#0E5A45] text-white' : 'ts-subsurface'}`}>
                  {result.eligible ? (
                    <>
                      <div className="text-[11px] opacity-90">নিসাব পূর্ণ আছে। এক চান্দ্র বছর পূর্ণ হলে প্রদেয় যাকাত (২.৫%)</div>
                      <div className="font-mono-code text-2xl font-bold">{money(result.due)}</div>
                    </>
                  ) : (
                    <div className="text-xs">নিট সম্পদ নিসাবের চেয়ে {money(result.shortfall)} কম, তাই এই হিসাবে যাকাত আসছে না।</div>
                  )}
                </div>
                {result.eligible && (
                  <dl className="text-xs space-y-1">
                    <div className="flex justify-between"><dt>এই বর্ষে আদায়</dt><dd className="font-mono-code">{money(paid)}</dd></div>
                    <div className="flex justify-between font-semibold"><dt>বাকি</dt><dd className="font-mono-code">{money(remaining)}</dd></div>
                  </dl>
                )}
              </>
            )}
          </div>

          <div className="ts-bento-card p-5 space-y-3">
            <h2 className="font-serif-bn font-bold text-sm">যাকাত-বর্ষ ও রিমাইন্ডার</h2>
            <label className="space-y-1 block">
              <span className="text-[11px] font-semibold">যেদিন প্রথম নিসাব পূর্ণ হয়েছিল</span>
              <input type="date" className={field} value={s.hawlDate || ''} onChange={(e) => zakat.update((st) => ({ ...st, hawlDate: e.target.value || null }))} />
            </label>
            <button type="button" onClick={addCalendarReminder} className="w-full py-2 rounded-xl border border-[#0E5A45] text-[#0A4736] text-xs font-semibold">ক্যালেন্ডারে বর্ষপূর্তির রিমাইন্ডার যোগ করুন</button>
            <p className="text-[10px] ts-muted-text">রিমাইন্ডার হিজরি তারিখ ধরে প্রতি বছর আসবে (আগের রাত ও সেদিন)। হিজরি তারিখ আনুমানিক।</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="ts-bento-card p-5 space-y-3 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm flex items-center gap-2"><HandCoins className="w-4 h-4" /> যাকাত আদায়ের হিসাব</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(payAmt);
              if (!(amount > 0)) return;
              zakat.update((st) => ({ ...st, payments: [{ id: `zp_${Date.now().toString(36)}`, date: getLocalDateKey(), amount, note: payNote.trim().slice(0, 120) }, ...st.payments] }));
              setPayAmt(''); setPayNote(''); notify('যাকাত আদায় যুক্ত হয়েছে।');
            }}
          >
            <input type="number" min={0} step="any" required className={`${field} w-28`} placeholder="পরিমাণ" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
            <input className={`${field} flex-1`} placeholder="কাকে/কোথায় (ঐচ্ছিক)" value={payNote} maxLength={120} onChange={(e) => setPayNote(e.target.value)} />
            <button type="submit" className="px-3 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">যোগ</button>
          </form>
          <ul className="space-y-1 max-h-40 overflow-y-auto text-xs">
            {s.payments.slice(0, 20).map((p) => (
              <li key={p.id} className="flex items-center justify-between p-2 rounded-lg border border-[#DCE3E0]">
                <span className="truncate">{p.note || 'যাকাত'} <span className="ts-muted-text">({p.date})</span></span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-code font-semibold">{money(p.amount)}</span>
                  <button type="button" aria-label="মুছুন" className="text-[#9B1C1C]" onClick={() => zakat.update((st) => ({ ...st, payments: st.payments.filter((x) => x.id !== p.id) }))}>✕</button>
                </span>
              </li>
            ))}
            {s.payments.length === 0 && <li className="ts-muted-text">এখনো কিছু যুক্ত হয়নি।</li>}
          </ul>
          <button type="button" onClick={() => { zakat.update((st) => ({ ...st, cycleStart: getLocalDateKey() })); notify('নতুন যাকাত-বর্ষ শুরু হয়েছে; আজ থেকে আদায় নতুন বর্ষে গণনা হবে।'); }} className="w-full py-2 rounded-xl border border-[#D2DDD8] text-xs">নতুন যাকাত-বর্ষ শুরু করুন{s.cycleStart ? ` (বর্তমান বর্ষ ${s.cycleStart} থেকে)` : ''}</button>
        </div>

        <div className="ts-bento-card p-5 space-y-3 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm">সদাকাতুল ফিতর</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block"><span className="text-[11px] font-semibold">সদস্য সংখ্যা</span>
              <input type="number" min={1} className={field} value={s.fitrMembers} onChange={(e) => zakat.update((st) => ({ ...st, fitrMembers: Math.max(1, Math.floor(Number(e.target.value)) || 1) }))} /></label>
            <label className="space-y-1 block"><span className="text-[11px] font-semibold">জনপ্রতি ঘোষিত হার (৳)</span>
              <input type="number" min={0} step="any" className={field} value={s.fitrRate || ''} onChange={(e) => zakat.update((st) => ({ ...st, fitrRate: Math.max(0, Number(e.target.value) || 0) }))} /></label>
          </div>
          <div className="flex justify-between text-sm font-semibold"><span>মোট ফিতরা</span><span className="font-mono-code">{money(fitrTotal(s.fitrMembers, s.fitrRate))}</span></div>
          <p className="text-[10px] ts-muted-text">ফিতরার হার প্রতি বছর ইসলামিক ফাউন্ডেশনসহ বিভিন্ন প্রতিষ্ঠান ঘোষণা করে; ঘোষিত হার বা নিজের পছন্দের মান (গম/খেজুর/কিশমিশ/যব) অনুযায়ী এখানে বসান।</p>
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-4 sensitive-data">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif-bn font-bold text-sm">সদকা — {bn(year)} সাল</h2>
          <span className="text-xs">মোট <span className="font-mono-code font-bold">{money(sad.total)}</span> · {bn(sad.count)}টি দান</span>
        </div>
        <div className="flex items-end gap-1.5 h-20" role="img" aria-label="মাসভিত্তিক সদকার বার-গ্রাফ">
          {sad.months.map((v, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${MONTHS[idx]}: ${money(v)}`}>
              <div className={`w-full rounded-sm ${idx === thisMonthIdx ? 'bg-[#0E5A45]' : 'bg-[#0E5A45]/50'}`} style={{ height: v ? `${Math.max(8, (v / maxMonth) * 100)}%` : '3%', opacity: v ? 1 : 0.25 }} />
              <span className="text-[9px] ts-muted-text">{MONTHS[idx]}</span>
            </div>
          ))}
        </div>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const amount = Number(sadAmt);
            if (!(amount > 0)) return;
            onAddSadaqah({ id: `sad-${Date.now()}`, date: new Date().toLocaleDateString('bn-BD'), amount, note: sadNote.trim() || 'সাধারণ সদকাহ' });
            setSadAmt(''); setSadNote(''); notify('সদকাহ লগ যুক্ত হয়েছে');
          }}
        >
          <input type="number" min={0} step="any" required className={`${field} w-28`} placeholder="পরিমাণ (৳)" value={sadAmt} onChange={(e) => setSadAmt(e.target.value)} />
          <input className={`${field} flex-1 min-w-[160px]`} placeholder="বিবরণ (যেমন: এতিমখানা)" value={sadNote} maxLength={120} onChange={(e) => setSadNote(e.target.value)} />
          <button type="submit" className="px-4 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">সদকা যুক্ত করুন</button>
        </form>
        <p className="text-[10px] ts-muted-text">যাকাত এখানে সদকার সাথে গোনা হয় না; ওপরে আলাদা হিসাব আছে।</p>
      </div>
    </div>
  );
}
