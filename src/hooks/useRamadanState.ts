import { useState } from 'react';

const KEY = 'taskeen_ramadan_v1';

interface RamadanState {
  tarawih: Record<string, boolean>;
  /** `${hijriYear}-${night}` -> checklist item id -> done */
  qadr: Record<string, Record<string, boolean>>;
}

/** Ramadan-specific tracking (tarawih days and the Laylatul Qadr night checklist). Encrypted via the storage shim. */
export function useRamadanState() {
  const [state, setState] = useState<RamadanState>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { tarawih: v.tarawih && typeof v.tarawih === 'object' ? v.tarawih : {}, qadr: v.qadr && typeof v.qadr === 'object' ? v.qadr : {} };
    } catch { return { tarawih: {}, qadr: {} }; }
  });
  const save = (next: RamadanState) => {
    setState(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  return {
    tarawih: state.tarawih,
    toggleTarawih: (day: string) => save({ ...state, tarawih: { ...state.tarawih, [day]: !state.tarawih[day] } }),
    qadrChecks: (nightKey: string) => state.qadr[nightKey] || {},
    toggleQadr: (nightKey: string, id: string) =>
      save({ ...state, qadr: { ...state.qadr, [nightKey]: { ...(state.qadr[nightKey] || {}), [id]: !(state.qadr[nightKey] || {})[id] } } }),
  };
}

export type RamadanStateApi = ReturnType<typeof useRamadanState>;
