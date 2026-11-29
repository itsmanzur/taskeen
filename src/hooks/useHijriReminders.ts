import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { DEFAULT_HIJRI_PREFS, dueReminders, HijriReminderPrefs, pruneFired } from '../lib/hijriReminders';

const PREFS_KEY = 'taskeen_hijri_reminders_v1';
const FIRED_KEY = 'taskeen_hijri_fired_v1';

const read = <T,>(k: string, fallback: T): T => {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return fallback; }
};

/** Hijri-date reminders (Ayyam al-Bid, Arafah, Ashura, Friday). Own master switch, independent of the zikr interval/silent mode. */
export function useHijriReminders(notify: (m: string) => void, paused = false) {
  const [prefs, setPrefsState] = useState<HijriReminderPrefs>(() => read(PREFS_KEY, DEFAULT_HIJRI_PREFS));
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const firedRef = useRef<Record<string, boolean>>(read<Record<string, boolean>>(FIRED_KEY, {}));

  const setPrefs = (next: HijriReminderPrefs) => {
    setPrefsState(next);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  useEffect(() => {
    const check = () => {
      if (pausedRef.current) return; // held back during focus mode; still due afterwards
      const due = dueReminders(new Date(), prefsRef.current, firedRef.current);
      if (!due.length) return;
      const next = { ...firedRef.current };
      for (const d of due) {
        next[d.key] = true;
        notifyRef.current(d.title);
        invoke('send_reminder_notification', { title: d.title, body: d.body }).catch(() => {});
      }
      firedRef.current = pruneFired(next);
      try { localStorage.setItem(FIRED_KEY, JSON.stringify(firedRef.current)); } catch { /* ignore */ }
    };
    const first = window.setTimeout(check, 15000);
    const id = window.setInterval(check, 60000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  return { prefs, setPrefs };
}

export type HijriRemindersApi = ReturnType<typeof useHijriReminders>;
