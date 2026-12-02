import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emptyHousehold, HouseholdState, sanitizeHousehold } from '../lib/household';

const KEY = 'taskeen_household_v1';
const load = (): HouseholdState => {
  try { return sanitizeHousehold(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return emptyHousehold(); }
};

/** পরিবার/ঘরের কাজ storage (encrypted by the storage shim), mirrored to the native DB. */
export function useHousehold() {
  const [state, setState] = useState<HouseholdState>(load);
  const update = (fn: (s: HouseholdState) => HouseholdState) =>
    setState((prev) => {
      const next = fn(prev);
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(KEY, json);
        invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
      } catch { /* ignore */ }
      return next;
    });
  return { state, update };
}
export type HouseholdApi = ReturnType<typeof useHousehold>;
