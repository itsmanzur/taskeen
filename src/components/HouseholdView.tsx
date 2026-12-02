import { useMemo, useState } from 'react';
import { Home as HomeIcon, Users, ShoppingBasket, Check } from 'lucide-react';
import { HouseholdApi } from '../hooks/useHousehold';
import { choresOn, overdueOnce, Repeat, removeChore, removeMember, toggleDone, weekStats } from '../lib/household';
import { getLocalDateKey } from '../lib/date';

const field = 'px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-xs';
const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const REPEAT_LABEL: Record<Repeat, string> = { once: 'একবার', daily: 'প্রতিদিন', weekly: 'প্রতি সপ্তাহে', monthly: 'প্রতি মাসে' };
const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const dateLabel = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long' }); };

export default function HouseholdView({ household, notify }: { household: HouseholdApi; notify: (m: string) => void }) {
  const st = household.state;
  const today = getLocalDateKey();
  const [date, setDate] = useState(today);
  const [member, setMember] = useState('');
  const [title, setTitle] = useState('');
  const [assignee, setAssignee] = useState('');
  const [repeat, setRepeat] = useState<Repeat>('weekly');
  const [start, setStart] = useState(today);
  const [shop, setShop] = useState('');

  const list = useMemo(() => choresOn(st, date), [st, date]);
  const overdue = useMemo(() => overdueOnce(st, today), [st, today]);
  const stats = useMemo(() => weekStats(st, today), [st, today]);
  const nameOf = (id: string | null) => st.members.find((m) => m.id === id)?.name || 'যে কেউ';
  const upd = household.update;

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5">
        <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><HomeIcon className="w-5 h-5" /> পরিবার ও ঘরের কাজ</h1>
        <p className="text-xs ts-muted-text mt-1">কে কোন কাজ করবে, কতবার — সবার জন্য এক জায়গায়। তথ্য শুধু আপনার ডিভাইসে।</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ts-bento-card p-5 space-y-3 sensitive-data">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-bn font-bold text-sm">{date === today ? 'আজকের কাজ' : 'কাজ'} — {dateLabel(date)}</h2>
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value || today)} />
          </div>
          {overdue.length > 0 && date === today && (
            <div className="p-2.5 rounded-xl bg-[#FDF3E7] text-[#7A4404] text-xs space-y-1">
              <div className="font-semibold">বাকি পড়ে আছে</div>
              {overdue.map((c) => (
                <div key={c.id} className="flex items-center justify-between">
                  <span>{c.title} <span className="opacity-70">({nameOf(c.assignee)}, {c.start})</span></span>
                  <button type="button" className="underline" onClick={() => upd((s) => toggleDone(s, c.id, c.start))}>করা হয়েছে</button>
                </div>
              ))}
            </div>
          )}
          <ul className="space-y-1.5">
            {list.map(({ chore, done }) => (
              <li key={chore.id} className={`flex items-center gap-2 p-2 rounded-lg border border-[#DCE3E0] ${done ? 'opacity-60' : ''}`}>
                <button type="button" aria-label={done ? 'অসমাপ্ত করুন' : 'সমাপ্ত করুন'} aria-pressed={done} onClick={() => upd((s) => toggleDone(s, chore.id, date))}
                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${done ? 'bg-[#0E5A45] border-[#0E5A45] text-white' : 'border-[#9AA8A2]'}`}>{done && <Check className="w-3.5 h-3.5" />}</button>
                <span className={`flex-1 text-sm ${done ? 'line-through' : ''}`}>{chore.title}</span>
                <span className="text-[10px] ts-muted-text">{nameOf(chore.assignee)}</span>
              </li>
            ))}
            {list.length === 0 && <li className="text-xs ts-muted-text">এই দিনে কোনো কাজ নেই।</li>}
          </ul>
        </div>

        <div className="lg:col-span-5 ts-bento-card p-5 space-y-3 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm flex items-center gap-2"><Users className="w-4 h-4" /> সদস্য ও গত ৭ দিন</h2>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = member.trim(); if (!n) return; upd((s) => ({ ...s, members: [...s.members, { id: uid('m'), name: n.slice(0, 40) }] })); setMember(''); }}>
            <input className={`${field} flex-1`} placeholder="সদস্যের নাম" maxLength={40} value={member} onChange={(e) => setMember(e.target.value)} />
            <button type="submit" className="px-3 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">যোগ</button>
          </form>
          <ul className="space-y-1.5 text-xs">
            {stats.map((r) => (
              <li key={r.id ?? 'any'} className="flex items-center justify-between gap-2">
                <span>{r.name}</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono-code">{bn(r.done)}/{bn(r.due)}</span>
                  {r.id && <button type="button" aria-label="সদস্য মুছুন" className="text-[#9B1C1C]" onClick={() => { if (window.confirm(`${r.name}-কে মুছবেন? তার কাজগুলো "যে কেউ" হয়ে যাবে।`)) upd((s) => removeMember(s, r.id as string)); }}>✕</button>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm">নতুন কাজ</h2>
        <form className="grid grid-cols-2 md:grid-cols-5 gap-2" onSubmit={(e) => {
          e.preventDefault(); const t = title.trim(); if (!t) return;
          upd((s) => ({ ...s, chores: [...s.chores, { id: uid('c'), title: t.slice(0, 80), assignee: assignee || null, repeat, start }] }));
          setTitle(''); notify('কাজ যোগ হয়েছে।');
        }}>
          <input className={`${field} col-span-2`} placeholder="কাজের নাম (যেমন: বাজার, ঘর পরিষ্কার)" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className={field} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">যে কেউ</option>{st.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select className={field} value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
            {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
          </select>
          <input type="date" className={field} value={start} onChange={(e) => setStart(e.target.value || today)} title="শুরুর তারিখ (সাপ্তাহিক/মাসিকে এই দিন ধরে)" />
          <button type="submit" className="col-span-2 md:col-span-5 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">কাজ যোগ করুন</button>
        </form>
        <p className="text-[10px] ts-muted-text">সাপ্তাহিক কাজ শুরুর তারিখের বারে, মাসিক কাজ শুরুর তারিখের দিনে পড়ে (৩১ তারিখ হলে ছোট মাসে শেষ দিনে)।</p>
        <ul className="space-y-1 text-xs">
          {st.chores.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#DCE3E0]">
              <span>{c.title} <span className="ts-muted-text">· {nameOf(c.assignee)} · {REPEAT_LABEL[c.repeat]}</span></span>
              <button type="button" aria-label="কাজ মুছুন" className="text-[#9B1C1C]" onClick={() => { if (window.confirm(`"${c.title}" মুছবেন?`)) upd((s) => removeChore(s, c.id)); }}>✕</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm flex items-center gap-2"><ShoppingBasket className="w-4 h-4" /> বাজারের তালিকা</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = shop.trim(); if (!t) return; upd((s) => ({ ...s, shopping: [...s.shopping, { id: uid('s'), title: t.slice(0, 80), done: false }] })); setShop(''); }}>
          <input className={`${field} flex-1`} placeholder="যেমন: চাল ২ কেজি" maxLength={80} value={shop} onChange={(e) => setShop(e.target.value)} />
          <button type="submit" className="px-3 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">যোগ</button>
        </form>
        <ul className="space-y-1 text-xs">
          {st.shopping.map((i) => (
            <li key={i.id} className="flex items-center gap-2 p-2 rounded-lg border border-[#DCE3E0]">
              <input type="checkbox" checked={i.done} onChange={() => upd((s) => ({ ...s, shopping: s.shopping.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)) }))} />
              <span className={`flex-1 ${i.done ? 'line-through opacity-60' : ''}`}>{i.title}</span>
              <button type="button" aria-label="মুছুন" className="text-[#9B1C1C]" onClick={() => upd((s) => ({ ...s, shopping: s.shopping.filter((x) => x.id !== i.id) }))}>✕</button>
            </li>
          ))}
          {st.shopping.length === 0 && <li className="ts-muted-text">তালিকা খালি।</li>}
        </ul>
        {st.shopping.some((i) => i.done) && <button type="button" className="text-xs underline" onClick={() => upd((s) => ({ ...s, shopping: s.shopping.filter((x) => !x.done) }))}>কেনা হয়ে গেছে এমনগুলো সরান</button>}
      </div>
    </div>
  );
}
