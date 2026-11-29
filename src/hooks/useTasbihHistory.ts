import { useEffect, useRef, useState } from 'react';
import { addToDay, plausibleDelta, TasbihHistory } from '../lib/tasbihHistory';
import { getLocalDateKey } from '../lib/date';

const KEY = 'taskeen_tasbih_history_v1';

/**
 * Builds a per-day recitation history by watching the cumulative `counts` map, so every source
 * (Space key, guided mode, global shortcut) is covered without touching each call site.
 */
export function useTasbihHistory(counts: Record<string, number>) {
  const [history, setHistory] = useState<TasbihHistory>(() => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
  });
  const prevTotal = useRef<number>(Object.values(counts).reduce((a, b) => a + b, 0));

  useEffect(() => {
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const d = plausibleDelta(prevTotal.current, total);
    prevTotal.current = total;
    if (d === 0) return;
    setHistory((h) => {
      const next = addToDay(h, getLocalDateKey(), d);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, [counts]);

  return history;
}
