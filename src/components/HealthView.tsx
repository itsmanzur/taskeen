import { useMemo, useState } from 'react';
import { HeartPulse, Droplets, Moon, Footprints, Scale } from 'lucide-react';
import { HealthApi } from '../hooks/useHealth';
import { average, goalStreak, lastDays, Metric, metOn, setDay, weightTrend } from '../lib/health';
import { getLocalDateKey } from '../lib/date';

const bn = (n: number) => n.toLocaleString('bn-BD', { maximumFractionDigits: 1 });
const field = 'px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-xs font-mono-code w-24';
const DAY = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
const dow = (k: string) => { const [y, m, d] = k.split('-').map(Number); return DAY[new Date(y, m - 1, d).getDay()]; };
const shiftDay = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n); return getLocalDateKey(t); };

const METRICS: { key: Metric; label: string; unit: string; icon: JSX.Element; step: number }[] = [
  { key: 'water', label: 'পানি', unit: 'গ্লাস', icon: <Droplets className="w-4 h-4" />, step: 1 },
  { key: 'sleep', label: 'ঘুম', unit: 'ঘণ্টা', icon: <Moon className="w-4 h-4" />, step: 0.5 },
  { key: 'exercise', label: 'হাঁটা/ব্যায়াম', unit: 'মিনিট', icon: <Footprints className="w-4 h-4" />, step: 10 },
];

export default function HealthView({ health, notify }: { health: HealthApi; notify: (m: string) => void }) {
  const st = health.state;
  const today = getLocalDateKey();
  const [date, setDate] = useState(today);
  const day = st.days[date];
  const [kg, setKg] = useState('');
  const trend = useMemo(() => weightTrend(st), [st]);
  const upd = health.update;
  const patch = (p: Parameters<typeof setDay>[2]) => upd((s) => setDay(s, date, p));

  return (
    <div className="p-6 max-w-4xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 space-y-1">
        <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><HeartPulse className="w-5 h-5" /> স্বাস্থ্য-অভ্যাস</h1>
        <p className="text-xs ts-muted-text">পানি, ঘুম ও হাঁটার হিসাব রাখুন নিজের লক্ষ্য ধরে। এটি শুধু রেকর্ড; চিকিৎসা-পরামর্শ নয়। কোনো সমস্যা থাকলে চিকিৎসকের পরামর্শ নিন। তথ্য শুধু আপনার ডিভাইসে।</p>
      </div>

      <div className="flex items-center gap-2 justify-end">
        <button type="button" className="px-3 py-1.5 rounded-lg border border-[#D2DDD8] text-xs" onClick={() => setDate(shiftDay(date, -1))}>← আগের দিন</button>
        <input type="date" max={today} className={`${field} w-36`} value={date} onChange={(e) => setDate(e.target.value && e.target.value <= today ? e.target.value : today)} />
        <button type="button" disabled={date >= today} className="px-3 py-1.5 rounded-lg border border-[#D2DDD8] text-xs disabled:opacity-30" onClick={() => setDate(shiftDay(date, 1))}>পরের দিন →</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sensitive-data">
        {METRICS.map((m) => {
          const val = day?.[m.key] ?? 0;
          const goal = st.goals[m.key];
          const met = metOn(st, date, m.key);
          const streak = goalStreak(st, today, m.key);
          return (
            <div key={m.key} className="ts-bento-card p-4 space-y-3">
              <div className="flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-1.5">{m.icon} {m.label}</span>{met && <span className="text-[10px] text-[#0E5A45]">লক্ষ্য পূর্ণ ✓</span>}</div>
              <div className="font-mono-code text-2xl font-bold">{bn(val)} <span className="text-xs font-normal ts-muted-text">/ {bn(goal)} {m.unit}</span></div>
              <div className="h-2 rounded-full bg-[#E4ECE8] overflow-hidden"><div className="h-full bg-[#0E5A45]" style={{ width: `${Math.min(100, (val / goal) * 100)}%` }} /></div>
              <div className="flex gap-2">
                <button type="button" aria-label={`${m.label} কমান`} className="flex-1 py-1.5 rounded-lg border border-[#D2DDD8]" onClick={() => patch({ [m.key]: Math.max(0, val - m.step) })}>−</button>
                <button type="button" aria-label={`${m.label} বাড়ান`} className="flex-1 py-1.5 rounded-lg bg-[#0E5A45] text-white" onClick={() => patch({ [m.key]: val + m.step })}>+ {bn(m.step)}</button>
              </div>
              <div className="flex items-center justify-between text-[10px] ts-muted-text">
                <span>ধারাবাহিক লক্ষ্য: {bn(streak)} দিন</span>
                <label className="flex items-center gap-1">লক্ষ্য
                  <input type="number" min={1} step={m.step} className="w-14 px-1 py-0.5 rounded border border-[#D2DDD8] bg-transparent" value={goal}
                    onChange={(e) => { const v = Number(e.target.value); if (v > 0) upd((s) => ({ ...s, goals: { ...s.goals, [m.key]: v } })); }} />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm">গত ৭ দিন</h2>
        <div className="grid grid-cols-3 gap-4">
          {METRICS.map((m) => {
            const rows = lastDays(st, today, m.key, 7);
            const max = Math.max(st.goals[m.key], ...rows.map((r) => r.value));
            const avg = average(st, today, m.key, 7);
            return (
              <div key={m.key} className="space-y-1">
                <div className="text-[11px] font-semibold">{m.label}{avg !== null && <span className="font-normal ts-muted-text"> · গড় {bn(avg)}</span>}</div>
                <div className="flex items-end gap-1 h-14" role="img" aria-label={`${m.label} গত ৭ দিনের বার-গ্রাফ`}>
                  {rows.map((r) => (
                    <div key={r.date} className="flex-1 flex flex-col items-center justify-end h-full gap-0.5" title={`${r.date}: ${bn(r.value)} ${m.unit}`}>
                      <div className={`w-full rounded-sm ${r.value >= st.goals[m.key] ? 'bg-[#0E5A45]' : 'bg-[#0E5A45]/45'}`} style={{ height: `${r.value ? Math.max(8, (r.value / max) * 100) : 3}%`, opacity: r.value ? 1 : 0.2 }} />
                      <span className="text-[8px] ts-muted-text">{dow(r.date)}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm flex items-center gap-2"><Scale className="w-4 h-4" /> ওজন (ঐচ্ছিক)</h2>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = Number(kg); if (!(v >= 10 && v <= 400)) { notify('ওজন ১০–৪০০ কেজির মধ্যে দিন।'); return; } patch({ weight: v }); setKg(''); notify('ওজন সংরক্ষিত হয়েছে।'); }}>
          <input type="number" step="0.1" className={field} placeholder="কেজি" value={kg} onChange={(e) => setKg(e.target.value)} />
          <button type="submit" className="px-3 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">সংরক্ষণ</button>
          {day?.weight != null && <span className="text-xs">এই দিনের ওজন: <b className="font-mono-code">{bn(day.weight)} কেজি</b> <button type="button" className="underline text-[#9B1C1C]" onClick={() => patch({ weight: null })}>মুছুন</button></span>}
        </form>
        {trend.points.length > 0 && (
          <p className="text-xs ts-muted-text">সর্বশেষ: {bn(trend.points[trend.points.length - 1].kg)} কেজি ({trend.points[trend.points.length - 1].date}){trend.change !== null && ` · প্রথম রেকর্ডের চেয়ে ${trend.change > 0 ? '+' : ''}${bn(trend.change)} কেজি`}</p>
        )}
      </div>
    </div>
  );
}
