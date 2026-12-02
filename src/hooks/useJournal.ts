import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { JournalEntry, JournalMap, sanitizeJournal, saveEntry } from '../lib/journal';

const KEY = 'taskeen_journal_v1';

const load = (): JournalMap => {
  try { return sanitizeJournal(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return {}; }
};

/** ডায়েরি storage (encrypted by the storage shim), mirrored to the native DB. */
export function useJournal() {
  const [map, setMap] = useState<JournalMap>(load);
  const save = (e: JournalEntry) =>
    setMap((prev) => {
      const next = saveEntry(prev, e);
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(KEY, json);
        invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
      } catch { /* ignore */ }
      return next;
    });
  return { map, save };
}
export type JournalApi = ReturnType<typeof useJournal>;
