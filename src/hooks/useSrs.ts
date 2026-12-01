import { useState } from 'react';
import { applyGrade, dayKey, Grade, newCard, sanitizeCards, SrsCard } from '../lib/srs';

const KEY = 'taskeen_srs_v1';
export const NEW_PER_DAY_CHOICES = [3, 5, 10, 20];

export type SrsMode = 'full' | 'cloze';
interface State { cards: SrsCard[]; newPerDay: number; introduced: Record<string, number>; mode: SrsMode }

const load = (): State => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    const npd = NEW_PER_DAY_CHOICES.includes(v.newPerDay) ? v.newPerDay : 5;
    const intro: Record<string, number> = {};
    if (v.introduced && typeof v.introduced === 'object') for (const [k, n] of Object.entries(v.introduced)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(n)) intro[k] = Number(n);
    return { cards: sanitizeCards(v.cards), newPerDay: npd, introduced: intro, mode: v.mode === 'cloze' ? 'cloze' : 'full' };
  } catch { return { cards: [], newPerDay: 5, introduced: {}, mode: 'full' }; }
};

/** Memorisation deck + schedule. Stored (encrypted by the storage shim) under taskeen_srs_v1. */
export function useSrs() {
  const [state, setState] = useState<State>(load);
  const commit = (fn: (s: State) => State) =>
    setState((s) => {
      const next = fn(s);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  const today = () => dayKey(new Date());
  return {
    cards: state.cards,
    newPerDay: state.newPerDay,
    mode: state.mode,
    setMode: (m: SrsMode) => commit((s) => ({ ...s, mode: m === 'cloze' ? 'cloze' : 'full' })),
    introducedToday: state.introduced[today()] || 0,
    has: (id: string) => state.cards.some((c) => c.id === id),
    add: (id: string) => commit((s) => (s.cards.some((c) => c.id === id) ? s : { ...s, cards: [...s.cards, newCard(id, today())] })),
    remove: (id: string) => commit((s) => ({ ...s, cards: s.cards.filter((c) => c.id !== id) })),
    setNewPerDay: (n: number) => commit((s) => ({ ...s, newPerDay: NEW_PER_DAY_CHOICES.includes(n) ? n : s.newPerDay })),
    grade: (id: string, g: Grade) =>
      commit((s) => {
        const t = today();
        const card = s.cards.find((c) => c.id === id);
        if (!card) return s;
        const wasNew = !card.last;
        const introduced = wasNew ? { ...s.introduced, [t]: (s.introduced[t] || 0) + 1 } : s.introduced;
        // keep only the last 14 days of counters
        const keys = Object.keys(introduced).sort();
        for (const k of keys.slice(0, Math.max(0, keys.length - 14))) delete (introduced as Record<string, number>)[k];
        return { ...s, introduced, cards: s.cards.map((c) => (c.id === id ? applyGrade(c, g, t) : c)) };
      }),
  };
}

export type SrsApi = ReturnType<typeof useSrs>;
