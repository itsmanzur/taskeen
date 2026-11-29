import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { DEFAULT_SHORTCUTS, sanitizeShortcuts, ShortcutPrefs } from '../lib/globalShortcut';

const KEY = 'taskeen_global_shortcut_v1';

/**
 * OS-wide shortcuts (work while another app has focus). Off by default. Registration can fail when another
 * program already owns the combination; the error is exposed so the UI can say so.
 */
export function useGlobalShortcuts(onCount: () => void, enabledWhen: boolean) {
  const [prefs, setPrefsState] = useState<ShortcutPrefs>(() => {
    try { return sanitizeShortcuts(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return DEFAULT_SHORTCUTS; }
  });
  const [error, setError] = useState<string>('');
  const countRef = useRef(onCount);
  countRef.current = onCount;

  const setPrefs = (next: ShortcutPrefs) => {
    const clean = sanitizeShortcuts(next);
    setPrefsState(clean);
    try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!prefs.enabled || !enabledWhen) { setError(''); return; }
    let cancelled = false;
    const registered: string[] = [];
    (async () => {
      try {
        const gs = await import('@tauri-apps/plugin-global-shortcut');
        const failed: string[] = [];
        const reg = async (acc: string, fn: () => void) => {
          try {
            await gs.register(acc, (e) => { if (e.state === 'Pressed') fn(); });
            if (cancelled) await gs.unregister(acc).catch(() => {}); else registered.push(acc);
          } catch { failed.push(acc); }
        };
        await reg(prefs.count, () => countRef.current());
        await reg(prefs.toggle, () => { invoke('toggle_main_window').catch(() => {}); });
        if (!cancelled) setError(failed.length ? 'এই কী-কম্বিনেশন অন্য প্রোগ্রাম ব্যবহার করছে, অন্যটি বেছে নিন।' : '');
      } catch {
        if (!cancelled) setError('গ্লোবাল শর্টকাট শুধু ডেস্কটপ অ্যাপে কাজ করে।');
      }
    })();
    return () => {
      cancelled = true;
      import('@tauri-apps/plugin-global-shortcut').then((gs) => { for (const a of registered) gs.unregister(a).catch(() => {}); }).catch(() => {});
    };
  }, [prefs.enabled, prefs.count, prefs.toggle, enabledWhen]);

  return { prefs, setPrefs, error };
}

export type GlobalShortcutsApi = ReturnType<typeof useGlobalShortcuts>;
