import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { LedgerEntry, sanitizeEntries } from '../lib/ledger';

const KEY = 'taskeen_ledger_v1';
export interface LedgerState { entries: LedgerEntry[]; /** Monthly expense budget per "YYYY-MM"; 0/absent = none. */ budgets: Record<string, number> }

const load = (): LedgerState => {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    const budgets: Record<string, number> = {};
    if (o && typeof o.budgets === 'object' && o.budgets) {
      for (const [k, v] of Object.entries(o.budgets)) if (/^\d{4}-\d{2}$/.test(k) && Number.isFinite(Number(v)) && Number(v) > 0) budgets[k] = Number(v);
    }
    return { entries: sanitizeEntries(o?.entries), budgets };
  } catch { return { entries: [], budgets: {} }; }
};

/** আয়-ব্যয় খাতা storage (encrypted by the storage shim), mirrored to the native DB. */
export function useLedger() {
  const [state, setState] = useState<LedgerState>(load);
  const update = (fn: (s: LedgerState) => LedgerState) =>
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
export type LedgerApi = ReturnType<typeof useLedger>;
