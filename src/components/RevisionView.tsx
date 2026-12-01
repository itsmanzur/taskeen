import { useEffect, useMemo, useRef, useState } from 'react';
import { TaskeenItem } from '../types';
import { SrsApi, NEW_PER_DAY_CHOICES } from '../hooks/useSrs';
import { SrsReminderApi } from '../hooks/useSrsReminder';
import { ReadingPrefs } from '../hooks/useReadingPrefs';
import { buildQueue, dayKey, SRS_REMINDER_HOURS, Grade, intervalLabel, isMature, isNew, nextInterval, stats } from '../lib/srs';
import { playSoftChime } from '../lib/chime';
import { blankWidth, clozeRatio, maskIndices, tokenize } from '../lib/cloze';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const GRADES: { g: Grade; label: string; key: string; cls: string }[] = [
  { g: 'again', label: 'আবার', key: '1', cls: 'bg-[#9B1C1C]' },
  { g: 'hard', label: 'কঠিন', key: '2', cls: 'bg-[#B4690E]' },
  { g: 'good', label: 'ঠিক', key: '3', cls: 'bg-[#0E5A45]' },
  { g: 'easy', label: 'সহজ', key: '4', cls: 'bg-[#1F6FB2]' },
];

export default function RevisionView({
  items, srs, reminder, statusOf, reading, onOpenItem,
}: {
  items: TaskeenItem[];
  srs: SrsApi;
  reminder: SrsReminderApi;
  statusOf: (id: string) => string;
  reading: ReadingPrefs;
  onOpenItem: (item: TaskeenItem) => void;
}) {
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const today = dayKey(new Date());
  // Cards whose entry no longer exists are ignored rather than crashing the session.
  const cards = useMemo(() => srs.cards.filter((c) => byId.has(c.id)), [srs.cards, byId]);
  const st = stats(cards, today, srs.newPerDay, srs.introducedToday);

  const [queue, setQueue] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const [shown, setShown] = useState<number[]>([]); // blanks the learner uncovered as hints
  const [query, setQuery] = useState('');

  const start = () => { setQueue(buildQueue(cards, today, srs.newPerDay, srs.introducedToday)); setRevealed(false); setDone(0); setShown([]); };
  const curId = queue && queue.length ? queue[0] : null;
  const cur = curId ? byId.get(curId) : undefined;
  const curCard = curId ? cards.find((c) => c.id === curId) : undefined;

  // Cloze: hide some words, more as the card matures; fall back to the whole text when unsuitable.
  const tokens = useMemo(() => (cur ? tokenize(cur.arabic_uthmani) : []), [cur]);
  const mask = useMemo(
    () => (cur && curCard && srs.mode === 'cloze' ? maskIndices(tokens, clozeRatio(curCard.reps), `${cur.id}:${curCard.reps}:${curCard.lapses}:${curCard.last || ''}`) : null),
    [cur, curCard, tokens, srs.mode],
  );
  const hinted = shown.length > 0;

  const answer = (g: Grade) => {
    if (!queue || !curId) return;
    srs.grade(curId, g);
    const rest = queue.slice(1);
    const next = g === 'again' ? [...rest, curId] : rest;
    setQueue(next); setRevealed(false); setShown([]); setDone((n) => n + 1);
    if (next.length === 0) playSoftChime();
  };

  const live = useRef({ revealed, answer, queue, hinted });
  live.current = { revealed, answer, queue, hinted };
  useEffect(() => {
    if (!queue) return;
    const onKey = (e: KeyboardEvent) => {
      const { revealed: r, answer: a, queue: q } = live.current;
      if (e.key === 'Escape') { e.stopPropagation(); setQueue(null); return; }
      if (!q || !q.length) return;
      if (!r && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); setRevealed(true); return; }
      if (r) {
        const hit = GRADES.find((x) => x.key === e.key);
        if (hit && hit.g === 'easy' && live.current.hinted) { e.preventDefault(); e.stopPropagation(); }
        else if (hit) { e.preventDefault(); e.stopPropagation(); a(hit.g); }
        else if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); } // never let the app-wide counter fire
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [queue === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items.filter((i) => !srs.has(i.id) && i.title_bn.toLowerCase().includes(q)).slice(0, 8);
  }, [query, items, srs]);

  // ---------- session ----------
  if (queue) {
    return (
      <div className="p-6 max-w-3xl mx-auto w-full space-y-4 animate-view">
        <div className="flex items-center justify-between text-xs">
          <span className="opacity-75">বাকি {bn(queue.length)}টি · সম্পন্ন উত্তর {bn(done)}</span>
          <button onClick={() => setQueue(null)} className="px-3 py-1 rounded-lg border">শেষ করুন (Esc)</button>
        </div>
        {!cur || !curCard ? (
          <div className="ts-bento-card p-8 text-center space-y-3">
            <div className="text-4xl">🤲</div>
            <h2 className="font-serif-bn font-bold text-xl">মাশাআল্লাহ! আজকের রিভিশন শেষ</h2>
            <p className="text-sm opacity-75">{bn(done)}টি উত্তর দিয়েছেন। পরের রিভিশনের দিন নিচের তালিকায় দেখুন।</p>
            <button onClick={() => setQueue(null)} className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white text-sm font-semibold">ফিরে যান</button>
          </div>
        ) : (
          <div className="ts-bento-card p-6 space-y-5 text-center">
            <div className="text-[11px] opacity-60">{isNew(curCard) ? 'নতুন দোয়া' : `রিভিশন · ধাপ ${bn(curCard.reps)}`}</div>
            <h2 className="font-serif-bn font-bold text-lg">{cur.title_bn}</h2>
            <p className="text-sm opacity-80 leading-relaxed">{cur.bangla_meaning}</p>
            {mask && !revealed && (
              <>
                <p dir="rtl" className={`leading-[2.4] ${reading.arabicFont === 'amiri' ? 'font-arabic-amiri' : 'font-arabic-scheherazade'}`} style={{ fontSize: `${Math.max(reading.arabicSize, 28)}px` }} data-testid="cloze-text">
                  {tokens.map((t, i) => mask.has(i) && !shown.includes(i)
                    ? <button key={i} type="button" aria-label="ফাঁক — ক্লিক করে শব্দটি দেখুন" onClick={() => setShown((p) => [...p, i])}
                        className="inline-block mx-1 align-baseline border-b-2 border-dashed border-[#0E5A45] text-transparent select-none" style={{ minWidth: `${blankWidth(t.text) * 0.55}em` }}>{'\u00A0'}</button>
                    : <span key={i} className="mx-1">{t.text}</span>)}
                </p>
                <p className="text-xs opacity-60">ফাঁকগুলো মনে করে পূরণ করুন। আটকে গেলে ফাঁকে ক্লিক করে সাহায্য নিন{hinted ? ` (সাহায্য নিয়েছেন: ${bn(shown.length)}টি)` : ''}।</p>
                <button onClick={() => setRevealed(true)} className="px-6 py-3 rounded-xl bg-[#0E5A45] text-white font-semibold">উত্তর দেখুন (Space)</button>
              </>
            )}
            {!mask && !revealed && (
              <>
                <p className="text-xs opacity-60">আরবি পাঠটি মনে মনে (বা মুখে) পড়ে দেখুন, তারপর উত্তর দেখুন।</p>
                <button onClick={() => setRevealed(true)} className="px-6 py-3 rounded-xl bg-[#0E5A45] text-white font-semibold">উত্তর দেখুন (Space)</button>
              </>
            )}
            {revealed && (
              <>
                <p dir="rtl" className={`leading-[2.2] ${reading.arabicFont === 'amiri' ? 'font-arabic-amiri' : 'font-arabic-scheherazade'}`} style={{ fontSize: `${Math.max(reading.arabicSize, 28)}px` }}>{cur.arabic_uthmani}</p>
                {cur.bangla_pronunciation && <p className="text-sm opacity-80">{cur.bangla_pronunciation}</p>}
                <p className="text-[11px] opacity-60">সূত্র: {cur.primary_source}</p>
                {(!cur.verified || statusOf(cur.id) === 'needs_fix' || statusOf(cur.id) === 'outdated') && (
                  <p className="text-[11px] text-[#9B1C1C]">সতর্কতা: এই এন্ট্রি এখনো যাচাইকৃত নয় বা সংশোধন দরকার — মুখস্থের আগে মূল সূত্র মিলিয়ে নিন।</p>
                )}
                {hinted && <p className="text-[11px] opacity-70">সাহায্য নিয়েছেন, তাই "সহজ" বন্ধ।</p>}
                <div className="grid grid-cols-4 gap-2 pt-2">
                  {GRADES.map((x) => (
                    <button key={x.g} onClick={() => answer(x.g)} disabled={hinted && x.g === 'easy'} className={`${x.cls} text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-30`}>
                      {x.label} <span className="opacity-70 text-[10px]">({x.key})</span>
                      <span className="block text-[10px] font-normal opacity-80">{intervalLabel(nextInterval(curCard, x.g))}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  // ---------- overview ----------
  const queueLen = st.due + st.fresh;
  const nextDue = cards.filter((c) => !isNew(c) && c.due > today).map((c) => c.due).sort()[0];
  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-4 animate-view">
      <div className="ts-bento-card ts-card-accent-left p-5 space-y-3">
        <div>
          <h2 className="font-serif-bn font-bold text-xl">মুখস্থ রিভিশন</h2>
          <p className="text-xs opacity-70 mt-1">দোয়া মুখস্থ তালিকায় যোগ করুন। যেটা সহজ লাগবে তার রিভিশন দূরে সরে যাবে, যেটা কঠিন লাগবে তা বারবার সামনে আসবে।</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
          <div className="p-2 rounded-lg bg-black/5"><strong className="block text-lg font-mono-code">{bn(st.total)}</strong>মোট দোয়া</div>
          <div className="p-2 rounded-lg bg-black/5"><strong className="block text-lg font-mono-code">{bn(st.due)}</strong>আজ রিভিশন</div>
          <div className="p-2 rounded-lg bg-black/5"><strong className="block text-lg font-mono-code">{bn(st.fresh)}</strong>আজ নতুন</div>
          <div className="p-2 rounded-lg bg-black/5"><strong className="block text-lg font-mono-code">{bn(st.mature)}</strong>পাকা ({bn(21)}+ দিন)</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={start} disabled={queueLen === 0} className="px-5 py-2.5 rounded-xl bg-[#0E5A45] text-white text-sm font-semibold disabled:opacity-40">
            {queueLen > 0 ? `শুরু করুন (${bn(queueLen)}টি)` : 'আজকের জন্য কিছু নেই'}
          </button>
          <label className="text-xs flex items-center gap-2">অনুশীলন
            <select value={srs.mode} onChange={(e) => srs.setMode(e.target.value === 'cloze' ? 'cloze' : 'full')} aria-label="অনুশীলনের ধরন" className="px-2 py-1 rounded border bg-transparent">
              <option value="full">পুরো আরবি মনে করা</option>
              <option value="cloze">ফাঁক পূরণ (ক্রমে কঠিন)</option>
            </select>
          </label>
          <label className="text-xs flex items-center gap-2">দিনে নতুন
            <select value={srs.newPerDay} onChange={(e) => srs.setNewPerDay(Number(e.target.value))} className="px-2 py-1 rounded border bg-transparent">
              {NEW_PER_DAY_CHOICES.map((n) => <option key={n} value={n}>{bn(n)}টি</option>)}
            </select>
          </label>
          <label className="text-xs flex items-center gap-2">
            <input type="checkbox" checked={reminder.prefs.enabled} onChange={(e) => reminder.setPrefs({ ...reminder.prefs, enabled: e.target.checked })} /> নোটিফিকেশন
            <select disabled={!reminder.prefs.enabled} value={reminder.prefs.hour} onChange={(e) => reminder.setPrefs({ ...reminder.prefs, hour: Number(e.target.value) })} aria-label="নোটিফিকেশনের সময়" className="px-2 py-1 rounded border bg-transparent">
              {SRS_REMINDER_HOURS.map((h) => <option key={h} value={h}>{bn(h)}:০০</option>)}
            </select>
          </label>
          {queueLen === 0 && st.total > 0 && nextDue && <span className="text-xs opacity-70">পরের রিভিশন: {intervalLabel(Math.max(1, Math.round((new Date(nextDue).getTime() - new Date(today).getTime()) / 86400000)))} পরে</span>}
        </div>
      </div>

      <div className="ts-bento-card p-5 space-y-2">
        <h3 className="font-serif-bn font-bold text-sm">দোয়া যোগ করুন</h3>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="দোয়ার নাম লিখে খুঁজুন" aria-label="দোয়া খুঁজুন" className="w-full px-3 py-2 rounded-lg border text-sm bg-transparent" />
        {results.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">{i.title_bn}</span>
            <button onClick={() => { srs.add(i.id); }} className="px-2.5 py-1 rounded-lg border border-[#0E5A45] text-[#0A4736] text-xs shrink-0">+ যোগ</button>
          </div>
        ))}
        {query.trim() && results.length === 0 && <p className="text-xs opacity-60">নতুন কিছু মেলেনি (যোগ করা দোয়া এখানে আসে না)। লাইব্রেরি থেকেও যোগ করা যায়।</p>}
      </div>

      <div className="ts-bento-card p-5 space-y-1.5">
        <h3 className="font-serif-bn font-bold text-sm mb-1">আমার মুখস্থ তালিকা</h3>
        {cards.length === 0 && <p className="text-xs opacity-70">এখনো কিছু যোগ হয়নি।</p>}
        {cards.map((c) => {
          const it = byId.get(c.id)!;
          const label = isNew(c) ? 'নতুন' : isMature(c) ? 'পাকা' : c.due <= today ? 'আজ' : `${c.due.slice(5).replace('-', '/')}`;
          return (
            <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
              <button onClick={() => onOpenItem(it)} className="min-w-0 truncate text-left hover:underline">{it.title_bn}</button>
              <span className="flex items-center gap-2 shrink-0 text-xs">
                <span className="opacity-70">{label}</span>
                <button onClick={() => srs.remove(c.id)} aria-label={`${it.title_bn} সরান`} className="opacity-60 hover:opacity-100">✕</button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
