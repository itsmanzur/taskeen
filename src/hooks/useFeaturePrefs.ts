import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { DEFAULT_FEATURE_PREFS, FeaturePrefs, sanitizeFeaturePrefs } from '../lib/features';

const KEY = 'taskeen_feature_prefs_v1';
const load = (): FeaturePrefs => {
  try { return sanitizeFeaturePrefs(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEFAULT_FEATURE_PREFS }; }
};

/** Which pages show in the sidebar and as dashboard shortcuts. Defaults: all in the sidebar, none on the dashboard. */
export function useFeaturePrefs() {
  const [prefs, setPrefs] = useState<FeaturePrefs>(load);
  const update = (fn: (p: FeaturePrefs) => FeaturePrefs) =>
    setPrefs((prev) => {
      const next = fn(prev);
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(KEY, json);
        invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
      } catch { /* ignore */ }
      return next;
    });
  return { prefs, update };
}
export type FeaturePrefsApi = ReturnType<typeof useFeaturePrefs>;
