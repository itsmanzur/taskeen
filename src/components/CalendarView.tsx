import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Bell } from 'lucide-react';
import { CalendarEventsApi } from '../hooks/useCalendarEvents';
import { CalEvent, EventColor, eventsOn, islamicTags, RemindMode, Repeat, upcoming } from '../lib/calendarEvents';
import { getHijriDate, HIJRI_MONTHS_BN } from '../lib/hijri';
import { banglaLabel, BANGLA_MONTHS_BN, toBanglaDate } from '../lib/banglaDate';
import { getLocalDateKey } from '../lib/date';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const WEEKDAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
const DOT: Record<EventColor, string> = { green: 'bg-[#0E5A45]', gold: 'bg-amber-500', blue: 'bg-sky-500', red: 'bg-[#9B1C1C]' };
const TAG_CLS = {
  gold: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  blue: 'bg-sky-500/20 text-sky-700 dark:text-sky-300',
  green: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
} as const;
const REPEAT_LABEL: Record<Repeat, string> = { none: 'একবার', yearly: 'প্রতি বছর (ইংরেজি তারিখে)', 'hijri-yearly': 'প্রতি বছর (হিজরি তারিখে)' };
const REMIND_LABEL: Record<RemindMode, string> = { off: 'রিমাইন্ডার নেই', day: 'সেদিন', eve: 'আগের রাত ৮টায়', both: 'আগের রাত ও সেদিন' };

const hijriShort = (d: Date) => {
  const h = getHijriDate(d);
  return h ? `${bn(h.day)} ${HIJRI_MONTHS_BN[h.month - 1]}` : '';
};

export default function CalendarView({ api, notify }: { api: CalendarEventsApi; notify: (m: string) => void }) {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState<Date>(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const [adding, setAdding] = useState(false);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const out: (Date | null)[] = Array(first).fill(null);
    for (let d = 1; d <= count; d++) out.push(new Date(year, month, d));
    return out;
  }, [year, month]);

  // Headline for the visible month: the Hijri and Bangla months it mostly covers.
  const mid = new Date(year, month, 15);
  const hMid = getHijriDate(mid);
  const bMid = toBanglaDate(mid);
  const monthSub = [
    hMid ? `${HIJRI_MONTHS_BN[hMid.month - 1]} ${bn(hMid.year)} হিজরি` : '',
    `${BANGLA_MONTHS_BN[bMid.month - 1]} ${bn(bMid.year)} বঙ্গাব্দ`,
  ].filter(Boolean).join(' · ');

  const dayEvents = eventsOn(api.events, selected);
  const dayTags = islamicTags(selected);
  const soon = useMemo(() => upcoming(api.events, now, 60, 6), [api.events]); // eslint-disable-line react-hooks/exhaustive-deps

  const [form, setForm] = useState({ title: '', time: '', repeat: 'none' as Repeat, remind: 'off' as RemindMode, color: 'green' as EventColor, note: '' });
  const submit = () => {
    if (!form.title.trim()) { notify('ইভেন্টের নাম লিখুন।'); return; }
    api.add({
      title: form.title.trim(),
      date: getLocalDateKey(selected),
      time: form.time || null,
      repeat: form.repeat,
      remind: form.remind,
      color: form.color,
      note: form.note.trim(),
    });
    setForm({ title: '', time: '', repeat: 'none', remind: 'off', color: 'green', note: '' });
    setAdding(false);
    notify('ইভেন্ট যোগ হয়েছে।');
  };

  const field = 'w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-xs';

  return (
    <div className="p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 animate-view">
      <div className="lg:col-span-8 ts-bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif-bn font-bold text-xl">ক্যালেন্ডার</h1>
            <p className="text-xs ts-muted-text">{monthSub}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="আগের মাস" onClick={() => setCursor(new Date(year, month - 1, 1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10"><ChevronLeft className="w-4 h-4" /></button>
            <span className="px-3 py-1.5 rounded-xl ts-subsurface text-xs font-bold min-w-[150px] text-center">
              {cursor.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })}
            </span>
            <button type="button" aria-label="পরের মাস" onClick={() => setCursor(new Date(year, month + 1, 1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10"><ChevronRight className="w-4 h-4" /></button>
            <button
              type="button"
              onClick={() => { setCursor(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(new Date(now.getFullYear(), now.getMonth(), now.getDate())); }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#0E5A45] text-[#0A4736]"
            >আজ</button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold ts-muted-text">
          {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((date, i) => {
            if (!date) return <div key={i} />;
            const key = getLocalDateKey(date);
            const isSel = key === getLocalDateKey(selected);
            const evs = eventsOn(api.events, date);
            const tags = islamicTags(date).filter((t) => t.label !== 'জুমআ');
            return (
              <button
                key={i}
                type="button"
                onClick={() => { setSelected(date); setAdding(false); }}
                className={`min-h-[88px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                  isSel ? 'border-[#0E5A45] ring-2 ring-[#0E5A45]/40' : key === todayKey ? 'border-[#0E5A45]/60 ts-accent-soft' : 'border-[#D2DDD8]/70 ts-subsurface'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className={`font-bold text-sm ${date.getDay() === 5 ? 'text-[#0E5A45]' : ''}`}>{bn(date.getDate())}</span>
                  <span className="text-[9px] ts-muted-text font-medium">{bn(toBanglaDate(date).day)}</span>
                </div>
                <div className="text-[9px] font-semibold ts-accent-text truncate">{hijriShort(date)}</div>
                <div className="flex flex-wrap gap-0.5 items-center">
                  {tags.slice(0, 1).map((t) => <span key={t.label} className={`text-[8px] px-1 rounded font-semibold ${TAG_CLS[t.tone]}`}>{t.label}</span>)}
                  {evs.slice(0, 4).map((e) => <span key={e.id} title={e.title} className={`w-1.5 h-1.5 rounded-full ${DOT[e.color]}`} />)}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] ts-muted-text">প্রতিটি ঘরে: ইংরেজি তারিখ (বড়), বাংলা তারিখ (ডানে ছোট), হিজরি তারিখ (নিচে)। হিজরি তারিখ আনুমানিক, চাঁদ দেখা সাপেক্ষে; সেটিংসে ±১ দিন সমন্বয় করা যায়।</p>
      </div>

      <div className="lg:col-span-4 space-y-5">
        <div className="ts-bento-card p-5 space-y-3">
          <div>
            <div className="font-serif-bn font-bold">{selected.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
            <div className="text-xs ts-muted-text">{banglaLabel(selected)} · {hijriShort(selected)}</div>
          </div>
          {dayTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {dayTags.map((t) => <span key={t.label} className={`text-[10px] px-2 py-0.5 rounded font-semibold ${TAG_CLS[t.tone]}`}>{t.label}</span>)}
            </div>
          )}
          <ul className="space-y-2">
            {dayEvents.map((e: CalEvent) => (
              <li key={e.id} className="flex items-start gap-2 p-2.5 ts-subsurface rounded-xl text-xs">
                <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${DOT[e.color]}`} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{e.time ? `${e.time} · ` : ''}{e.title}</div>
                  {e.note && <div className="ts-muted-text">{e.note}</div>}
                  <div className="text-[10px] ts-muted-text flex items-center gap-1 mt-0.5">
                    {e.remind !== 'off' && <Bell className="w-3 h-3" />}
                    {e.repeat !== 'none' ? REPEAT_LABEL[e.repeat] : ''}{e.repeat !== 'none' && e.remind !== 'off' ? ' · ' : ''}{e.remind !== 'off' ? REMIND_LABEL[e.remind] : ''}
                  </div>
                </div>
                <button type="button" aria-label="ইভেন্ট মুছুন" onClick={() => { api.remove(e.id); notify('ইভেন্ট মুছে ফেলা হয়েছে।'); }} className="p-1 rounded-lg hover:bg-[#9B1C1C]/10 text-[#9B1C1C]"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
            {dayEvents.length === 0 && <li className="text-xs ts-muted-text">এই দিনে কোনো ইভেন্ট নেই।</li>}
          </ul>

          {!adding ? (
            <button type="button" onClick={() => setAdding(true)} className="w-full py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> এই দিনে ইভেন্ট যোগ করুন
            </button>
          ) : (
            <div className="space-y-2 pt-1">
              <input className={field} placeholder="ইভেন্টের নাম" value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className={field} type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} aria-label="সময় (ঐচ্ছিক)" />
                <select className={field} value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value as EventColor })} aria-label="রং">
                  <option value="green">সবুজ</option><option value="gold">সোনালি</option><option value="blue">নীল</option><option value="red">লাল</option>
                </select>
              </div>
              <select className={field} value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value as Repeat })} aria-label="পুনরাবৃত্তি">
                {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
              </select>
              <select className={field} value={form.remind} onChange={(e) => setForm({ ...form, remind: e.target.value as RemindMode })} aria-label="রিমাইন্ডার">
                {(Object.keys(REMIND_LABEL) as RemindMode[]).map((r) => <option key={r} value={r}>{REMIND_LABEL[r]}</option>)}
              </select>
              <textarea className={field} rows={2} placeholder="নোট (ঐচ্ছিক)" value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              <div className="flex gap-2">
                <button type="button" onClick={submit} className="flex-1 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">সংরক্ষণ</button>
                <button type="button" onClick={() => setAdding(false)} className="px-4 py-2 rounded-xl border border-[#D2DDD8] text-xs">বাতিল</button>
              </div>
              <p className="text-[10px] ts-muted-text">রিমাইন্ডার শুধু অ্যাপ চালু থাকলে আসে। সময় না দিলে সেদিনের রিমাইন্ডার সকাল ৮টায়।</p>
            </div>
          )}
        </div>

        <div className="ts-bento-card p-5 space-y-2">
          <h2 className="font-serif-bn font-bold text-sm">আসন্ন ইভেন্ট (৬০ দিন)</h2>
          {soon.length === 0 && <p className="text-xs ts-muted-text">কিছু নেই।</p>}
          {soon.map(({ date, event }) => (
            <button key={`${event.id}${getLocalDateKey(date)}`} type="button" onClick={() => { setSelected(date); setCursor(new Date(date.getFullYear(), date.getMonth(), 1)); }} className="w-full text-left flex items-center gap-2 text-xs p-2 rounded-xl hover:bg-[#0E5A45]/5">
              <span className={`w-2 h-2 rounded-full shrink-0 ${DOT[event.color]}`} />
              <span className="flex-1 truncate">{event.title}</span>
              <span className="ts-muted-text shrink-0">{date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
