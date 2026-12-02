import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emptyZakatInput, sanitizePayments, sanitizeZakatInput, ZakatInput, ZakatPayment } from '../lib/zakat';

const KEY = 'taskeen_zakat_v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ZakatState {
  input: ZakatInput;
  payments: ZakatPayment[];
  /** Payments on/after this date count toward the current year's due. */
  cycleStart: string | null;
  /** The date the nisab was first held (anniversary of the zakat year), YYYY-MM-DD. */
  hawlDate: string | null;
  fitrMembers: number;
  fitrRate: number;
}

const empty = (): ZakatState => ({ input: emptyZakatInput(), payments: [], cycleStart: null, hawlDate: null, fitrMembers: 1, fitrRate: 0 });

const load = (): ZakatState => {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!o || typeof o !== 'object') return empty();
    const n = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
    return {
      input: sanitizeZakatInput(o.input),
      payments: sanitizePayments(o.payments),
      cycleStart: typeof o.cycleStart === 'string' && DATE_RE.test(o.cycleStart) ? o.cycleStart : null,
      hawlDate: typeof o.hawlDate === 'string' && DATE_RE.test(o.hawlDate) ? o.hawlDate : null,
      fitrMembers: Math.max(1, Math.floor(n(o.fitrMembers)) || 1),
      fitrRate: n(o.fitrRate),
    };
  } catch { return empty(); }
};

/** Zakat inputs, payments and settings. Stored (encrypted by the storage shim) under taskeen_zakat_v1. */
export function useZakat() {
  const [state, setState] = useState<ZakatState>(load);
  const update = (fn: (s: ZakatState) => ZakatState) =>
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
export type ZakatApi = ReturnType<typeof useZakat>;
