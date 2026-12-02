import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { QazaState, sanitizeQaza } from '../lib/qaza';

const KEY = 'taskeen_qaza_v2';
const V1_COUNTS = 'taskeen_qaza_v1';
const V1_GOAL = 'taskeen_qaza_goal_v1';

const load = (): QazaState => {
  try {
    const v2 = localStorage.getItem(KEY);
    if (v2) return sanitizeQaza(JSON.parse(v2));
    // First run after upgrading: carry over the old counts and daily goal.
    return sanitizeQaza(JSON.parse(localStorage.getItem(V1_COUNTS) || 'null'), localStorage.getItem(V1_GOAL));
  } catch { return sanitizeQaza(null); }
};

/** Qaza ledger. Stored under taskeen_qaza_v2 (older v1 keys are read once, never deleted). */
export function useQaza() {
  const [state, setState] = useState<QazaState>(load);
  const update = (fn: (s: QazaState) => QazaState) =>
    setState((prev) => {
      const next = fn(prev);
      if (next === prev) return prev;
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(KEY, json);
        invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
      } catch { /* ignore */ }
      return next;
    });
  return { state, update };
}

export type QazaApi = ReturnType<typeof useQaza>;
