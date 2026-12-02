import { useEffect, useMemo, useRef, useState } from 'react';
import { BookHeart, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { JournalApi } from '../hooks/useJournal';
import { averageMood, isBlank, JournalEntry, MAX_TEXT, Mood, MOODS, onThisDay, search, writingStreak } from '../lib/journal';
import { getLocalDateKey } from '../lib/date';
import { hijriLabel } from '../lib/hijri';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const field = 'w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-sm';
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (k: string, n: number) => { const d = parse(k); d.setDate(d.getDate() + n); return getLocalDateKey(d); };
const longDate = (k: string) => parse(k).toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const blank = (date: string): JournalEntry => ({ date, mood: null, gratitude: ['', '', ''], text: '', updatedAt: 0 });

export default function JournalView({ journal, notify }: { journal: JournalApi; notify: (m: string) => void }) {
  const today = getLocalDateKey();
  const [date, setDate] = useState(today);
  const [draft, setDraft] = useState<JournalEntry>(() => blank(today));
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');
  const draftRef = useRef(draft); draftRef.current = draft;
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;

  const persist = () => {
    if (!dirtyRef.current) return;
    journal.save({ ...draftRef.current, gratitude: draftRef.current.gratitude.map((g) => g.trim()), updatedAt: Date.now() });
    setDirty(false); dirtyRef.current = false;
  };

  // Load the chosen day's entry into the draft.
  useEffect(() => {
    const e = journal.map[date];
    setDraft(e ? { ...e, gratitude: [...e.gratitude, '', '', ''].slice(0, 3) } : blank(date));
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);
  // Save unsaved text when leaving the page.
  useEffect(() => () => persist(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (d: string) => { persist(); setDate(d > today ? today : d); };
  const edit = (patch: Partial<JournalEntry>) => { setDraft((p) => ({ ...p, ...patch })); setDirty(true); };

  const streak = useMemo(() => writingStreak(journal.map, today), [journal.map, today]);
  const avg = useMemo(() => averageMood(journal.map, today, 30), [journal.map, today]);
  const memories = useMemo(() => onThisDay(journal.map, date), [journal.map, date]);
  const results = useMemo(() => (q.trim() ? search(journal.map, q).slice(0, 30) : []), [journal.map, q]);
  const total = Object.keys(journal.map).length;
  const hijri = hijriLabel(parse(date));

  return (
    <div className="p-6 max-w-4xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><BookHeart className="w-5 h-5" /> আমার ডায়েরি</h1>
          <p className="text-xs ts-muted-text mt-1">শুধু আপনার ডিভাইসে, এনক্রিপ্টেড। প্রতিদিন একটি পাতা।</p>
        </div>
        <div className="text-xs flex gap-4">
          <span>লেখা দিন: <b>{bn(total)}</b></span>
          <span>ধারাবাহিক: <b>{bn(streak)}</b> দিন</span>
          {avg !== null && <span>৩০ দিনের মেজাজ: <b>{bn(avg)}/৫</b></span>}
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-4 sensitive-data">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="আগের দিন" className="p-2 rounded-lg border border-[#D2DDD8]" onClick={() => go(shift(date, -1))}><ChevronLeft className="w-4 h-4" /></button>
          <div className="text-center">
            <div className="font-serif-bn font-bold">{longDate(date)}</div>
            <div className="text-[11px] ts-muted-text">{hijri}</div>
          </div>
          <button type="button" aria-label="পরের দিন" disabled={date >= today} className="p-2 rounded-lg border border-[#D2DDD8] disabled:opacity-30" onClick={() => go(shift(date, 1))}><ChevronRight className="w-4 h-4" /></button>
        </div>

        <div>
          <div className="text-[11px] font-semibold mb-1.5">আজ কেমন কাটল?</div>
          <div className="flex gap-2">
            {MOODS.map((m) => (
              <button key={m.v} type="button" aria-pressed={draft.mood === m.v} onClick={() => edit({ mood: draft.mood === m.v ? null : (m.v as Mood) })}
                className={`flex-1 py-2 rounded-xl border text-center ${draft.mood === m.v ? 'border-[#0E5A45] bg-[#0E5A45]/10' : 'border-[#D2DDD8]'}`}>
                <div className="text-xl">{m.emoji}</div><div className="text-[10px]">{m.label}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold">আজকের শুকরিয়া (আলহামদুলিল্লাহ)</div>
          {draft.gratitude.map((g, i) => (
            <input key={i} className={field} maxLength={160} placeholder={`${bn(i + 1)}. যে নিয়ামতের জন্য কৃতজ্ঞ`} value={g}
              onChange={(e) => edit({ gratitude: draft.gratitude.map((x, j) => (j === i ? e.target.value : x)) })} onBlur={persist} />
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold">মনের কথা</div>
          <textarea className={`${field} min-h-[180px] leading-relaxed`} maxLength={MAX_TEXT} placeholder="আজ যা মনে এল, যা শিখলাম, যা নিয়ে ভাবছি…" value={draft.text}
            onChange={(e) => edit({ text: e.target.value })} onBlur={persist} />
          <div className="flex justify-between text-[10px] ts-muted-text">
            <span>{dirty ? 'অসংরক্ষিত…' : journal.map[date] ? 'সংরক্ষিত' : ''}</span>
            <span>{bn(draft.text.length)}/{bn(MAX_TEXT)}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button type="button" className="flex-1 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold" onClick={() => { persist(); notify('ডায়েরি সংরক্ষিত হয়েছে।'); }}>সংরক্ষণ</button>
          {journal.map[date] && (
            <button type="button" className="px-4 py-2 rounded-xl border border-[#9B1C1C] text-[#9B1C1C] text-xs"
              onClick={() => { if (window.confirm('এই দিনের লেখা মুছে ফেলবেন? ফেরানো যাবে না।')) { journal.save({ ...blank(date), gratitude: [] }); setDraft(blank(date)); setDirty(false); notify('এই দিনের লেখা মুছে ফেলা হয়েছে।'); } }}>মুছুন</button>
          )}
        </div>
        {isBlank(draft) && !journal.map[date] && <p className="text-[10px] ts-muted-text">কিছু না লিখলে এই দিনের পাতা তৈরি হয় না।</p>}
      </div>

      {memories.length > 0 && (
        <div className="ts-bento-card p-5 space-y-2 sensitive-data">
          <h2 className="font-serif-bn font-bold text-sm">আগের বছরে এই দিনে</h2>
          {memories.map((m) => (
            <button key={m.date} type="button" onClick={() => go(m.date)} className="block w-full text-left text-xs p-2 rounded-lg border border-[#DCE3E0]">
              <span className="ts-muted-text">{bn(Number(m.date.slice(0, 4)))} · </span>{(m.text || m.gratitude.find(Boolean) || '').slice(0, 120)}
            </button>
          ))}
        </div>
      )}

      <div className="ts-bento-card p-5 space-y-3 sensitive-data">
        <h2 className="font-serif-bn font-bold text-sm flex items-center gap-2"><Search className="w-4 h-4" /> পুরনো লেখা খুঁজুন</h2>
        <input className={field} placeholder="শব্দ লিখুন…" value={q} onChange={(e) => setQ(e.target.value)} />
        {q.trim() && (
          <ul className="space-y-1 text-xs">
            {results.map((r) => (
              <li key={r.date}><button type="button" onClick={() => { go(r.date); setQ(''); }} className="w-full text-left p-2 rounded-lg border border-[#DCE3E0]">
                <span className="font-semibold">{parse(r.date).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <span className="ts-muted-text"> — {(r.text || r.gratitude.find(Boolean) || '').slice(0, 90)}</span>
              </button></li>
            ))}
            {results.length === 0 && <li className="ts-muted-text">কিছু পাওয়া যায়নি।</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
