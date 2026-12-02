import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emptyHealth, HealthState, sanitizeHealth } from '../lib/health';

const KEY = 'taskeen_health_v1';
const load = (): HealthState => {
  try { return sanitizeHealth(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return emptyHealth(); }
};

/** স্বাস্থ্য-অভ্যাস storage (encrypted by the storage shim), mirrored to the native DB. */
export function useHealth() {
  const [state, setState] = useState<HealthState>(load);
  const update = (fn: (s: HealthState) => HealthState) =>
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
export type HealthApi = ReturnType<typeof useHealth>;
