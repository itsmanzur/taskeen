import { useEffect, useMemo, useRef, useState } from 'react';
import { TaskeenItem } from '../types';
import { ReadingPrefs } from '../hooks/useReadingPrefs';
import { playSoftChime } from '../lib/chime';

interface Props {
  title: string;
  items: TaskeenItem[];
  doneIds: string[];
  reading: ReadingPrefs;
  /** Adds `delta` to the item's global tasbih counter. */
  onCount: (itemId: string, delta: number) => void;
  onItemDone: (itemId: string) => void;
  onExit: () => void;
}

const bn = (n: number) => n.toLocaleString('bn-BD');

/** Full-screen, one-dua-at-a-time reading with a counter. Space/Enter counts, arrows move, Esc exits. */
export default function GuidedSession({ title, items, doneIds, reading, onCount, onItemDone, onExit }: Props) {
  const firstTodo = useMemo(() => Math.max(0, items.findIndex((i) => !doneIds.includes(i.id))), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState<number>(firstTodo);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const allDone = items.length > 0 && items.every((i) => doneIds.includes(i.id));
  const [finished, setFinished] = useState<boolean>(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const item = items[idx];
  const target = Math.max(1, item?.recommended_count || 1);
  const c = item ? counts[item.id] || 0 : 0;
  const isDone = item ? doneIds.includes(item.id) || c >= target : false;

  const tap = () => {
    if (!item || c >= target) return;
    const next = c + 1;
    setCounts((p) => ({ ...p, [item.id]: next }));
    onCount(item.id, 1);
    if (next >= target) {
      playSoftChime();
      onItemDone(item.id);
    }
  };
  const go = (d: -1 | 1) => {
    const j = idx + d;
    if (j < 0) return;
    if (j >= items.length) { setFinished(true); return; }
    setIdx(j);
  };

  // Capture-phase so the app-wide Space shortcut (which counts the *selected* item) never fires underneath.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onExit(); return; }
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!finished) tap(); return; }
      if (e.key === 'ArrowLeft') { e.stopPropagation(); go(-1); }
      if (e.key === 'ArrowRight') { e.stopPropagation(); go(1); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  useEffect(() => { rootRef.current?.focus(); }, []);

  if (!items.length) return null;

  return (
    <div ref={rootRef} tabIndex={-1} className="fixed inset-0 z-[60] bg-[#0F1A17] text-white flex flex-col outline-none" role="dialog" aria-label={title}>
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 text-sm">
        <span className="font-serif-bn font-bold">{title}</span>
        <span className="opacity-70">{bn(Math.min(idx + 1, items.length))} / {bn(items.length)}</span>
        <button onClick={onExit} className="px-3 py-1 rounded-lg border border-white/30 hover:bg-white/10">বন্ধ (Esc)</button>
      </div>
      <div className="flex gap-1 px-5 pt-3">
        {items.map((it, i) => (
          <button key={it.id} onClick={() => { setIdx(i); setFinished(false); }} aria-label={it.title_bn}
            className={`h-1.5 flex-1 rounded-full ${doneIds.includes(it.id) || (counts[it.id] || 0) >= Math.max(1, it.recommended_count || 1) ? 'bg-[#4FC3A1]' : i === idx ? 'bg-white' : 'bg-white/25'}`} />
        ))}
      </div>

      {finished ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
          <div className="text-5xl">🤲</div>
          <h2 className="font-serif-bn text-2xl font-bold">{allDone ? 'মাশাআল্লাহ! তালিকা সম্পন্ন' : 'তালিকা এখানেই শেষ'}</h2>
          <p className="opacity-75 text-sm">{bn(items.filter((i) => doneIds.includes(i.id)).length)}/{bn(items.length)}টি আজ সম্পন্ন হয়েছে।</p>
          <div className="flex gap-2">
            <button onClick={() => { setFinished(false); setIdx(0); }} className="px-4 py-2 rounded-xl border border-white/30">আবার দেখুন</button>
            <button onClick={onExit} className="px-4 py-2 rounded-xl bg-[#0E5A45] font-semibold">শেষ করুন</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-6 py-6 max-w-3xl w-full mx-auto text-center space-y-5">
            <h2 className="font-serif-bn text-lg opacity-90">{item.title_bn}</h2>
            <p dir="rtl" className={`leading-[2.2] ${reading.arabicFont === 'amiri' ? 'font-arabic-amiri' : 'font-arabic-scheherazade'}`} style={{ fontSize: `${Math.max(reading.arabicSize, 30)}px` }}>
              {item.arabic_uthmani}
            </p>
            {reading.showPronunciation && item.bangla_pronunciation && <p className="opacity-80">{item.bangla_pronunciation}</p>}
            <p className="text-base opacity-90 leading-relaxed">{item.bangla_meaning}</p>
            <p className="text-xs opacity-60">সূত্র: {item.primary_source} · মান: {item.hadith_grade}</p>
            {item.fazilat_text && <details className="text-sm opacity-80 text-left max-w-xl mx-auto"><summary className="cursor-pointer text-center">ফজিলত</summary><p className="mt-2 leading-relaxed">{item.fazilat_text}</p></details>}
          </div>

          <div className="border-t border-white/10 px-5 py-4 flex items-center justify-between gap-3">
            <button onClick={() => go(-1)} disabled={idx === 0} className="px-4 py-3 rounded-xl border border-white/25 disabled:opacity-30">‹ আগের</button>
            <button onClick={tap} className={`flex-1 max-w-sm py-4 rounded-2xl text-lg font-bold ${isDone ? 'bg-[#2B8A6E]' : 'bg-[#0E5A45] hover:bg-[#13705A]'}`}>
              {isDone ? `✓ পূর্ণ (${bn(target)})` : `${bn(c)} / ${bn(target)} — গণনা (Space)`}
            </button>
            <button onClick={() => go(1)} className={`px-4 py-3 rounded-xl border ${isDone ? 'border-[#4FC3A1] text-[#4FC3A1] font-semibold' : 'border-white/25'}`}>
              {idx === items.length - 1 ? 'শেষ ›' : 'পরের ›'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
