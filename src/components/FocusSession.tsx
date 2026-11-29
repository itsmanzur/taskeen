import { useEffect, useRef, useState } from 'react';
import { TaskeenItem } from '../types';
import { ReadingPrefs } from '../hooks/useReadingPrefs';
import { playSoftChime } from '../lib/chime';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const TIMERS = [0, 5, 10, 15, 30] as const;

export const formatMMSS = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${bn(Math.floor(s / 60)).padStart(1, '০')}:${bn(s % 60).padStart(2, '০')}`;
};

/**
 * Distraction-free single-dua mode. Counts through the same counter as the library (Space, button),
 * with an optional timer. While open, App holds back non-prayer reminders.
 */
export default function FocusSession({
  item, count, target, reading, onIncrement, onExit,
}: {
  item: TaskeenItem;
  count: number;
  target: number;
  reading: ReadingPrefs;
  onIncrement: () => void;
  onExit: () => void;
}) {
  const [minutes, setMinutes] = useState<(typeof TIMERS)[number]>(0);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState<number>(0);
  const [timeUp, setTimeUp] = useState(false);
  const [onlyArabic, setOnlyArabic] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tapRef = useRef(onIncrement); tapRef.current = onIncrement;
  const exitRef = useRef(onExit); exitRef.current = onExit;

  useEffect(() => { rootRef.current?.focus(); }, []);

  // Capture-phase: the app-wide Space shortcut must not also count underneath.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); exitRef.current(); return; }
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); tapRef.current(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const l = Math.ceil((endsAt - Date.now()) / 1000);
      setLeft(Math.max(0, l));
      if (l <= 0) { setEndsAt(null); setTimeUp(true); playSoftChime(); }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const startTimer = (m: (typeof TIMERS)[number]) => {
    setMinutes(m); setTimeUp(false);
    if (m === 0) { setEndsAt(null); return; }
    setLeft(m * 60); setEndsAt(Date.now() + m * 60000);
  };

  const done = count >= target;
  const pct = Math.min(100, Math.round((count / Math.max(1, target)) * 100));

  return (
    <div ref={rootRef} tabIndex={-1} role="dialog" aria-label="ফোকাস মোড"
      className="fixed inset-0 z-[70] bg-[#0B1311] text-white flex flex-col outline-none">
      <div className="flex items-center justify-between px-5 py-3 text-xs opacity-80">
        <span className="font-serif-bn">{item.title_bn}</span>
        <div className="flex items-center gap-2">
          {endsAt !== null && <span className="font-mono-code text-sm" aria-live="off">{formatMMSS(left)}</span>}
          {timeUp && <span className="text-[#4FC3A1]">সময় শেষ</span>}
          <button onClick={onExit} className="px-3 py-1 rounded-lg border border-white/30 hover:bg-white/10">বন্ধ (Esc)</button>
        </div>
      </div>
      <div className="h-1 bg-white/10"><div className="h-full bg-[#4FC3A1] transition-all" style={{ width: `${pct}%` }} /></div>

      <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center gap-6 px-6 py-8 text-center">
        <p dir="rtl" className={`leading-[2.3] max-w-4xl ${reading.arabicFont === 'amiri' ? 'font-arabic-amiri' : 'font-arabic-scheherazade'}`}
          style={{ fontSize: `${Math.max(reading.arabicSize, 34)}px` }}>
          {item.arabic_uthmani}
        </p>
        {!onlyArabic && (
          <div className="max-w-2xl space-y-2">
            {reading.showPronunciation && item.bangla_pronunciation && <p className="opacity-80">{item.bangla_pronunciation}</p>}
            <p className="opacity-85 leading-relaxed">{item.bangla_meaning}</p>
            <p className="text-xs opacity-55">সূত্র: {item.primary_source} · মান: {item.hadith_grade}</p>
          </div>
        )}
      </div>

      <div className="px-5 pb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="opacity-60">টাইমার:</span>
          {TIMERS.map((m) => (
            <button key={m} onClick={() => startTimer(m)} aria-pressed={minutes === m}
              className={`px-2.5 py-1 rounded-full border ${minutes === m ? 'bg-white text-[#0B1311] border-white' : 'border-white/30'}`}>{m === 0 ? 'নেই' : `${bn(m)} মি.`}</button>
          ))}
          <button onClick={() => setOnlyArabic((v) => !v)} aria-pressed={onlyArabic}
            className={`ml-2 px-2.5 py-1 rounded-full border ${onlyArabic ? 'bg-white text-[#0B1311] border-white' : 'border-white/30'}`}>শুধু আরবি</button>
        </div>
        <button onClick={onIncrement}
          className={`mx-auto block w-full max-w-md py-5 rounded-2xl text-xl font-bold ${done ? 'bg-[#2B8A6E]' : 'bg-[#0E5A45] hover:bg-[#13705A]'}`}>
          {done ? `✓ ${bn(count)} / ${bn(target)}` : `${bn(count)} / ${bn(target)}`}
          <span className="block text-xs font-normal opacity-75 mt-1">গণনা (Space)</span>
        </button>
      </div>
    </div>
  );
}
