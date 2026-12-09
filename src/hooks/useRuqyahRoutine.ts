import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { computePrayerTimesForPrefs, PrayerPrefsInput } from '../lib/prayerTimes';
import { getLocalDateKey } from '../lib/date';
import { DEFAULT_ROUTINE, RoutinePrefs, RoutineSlot, dueSlot, routineText, sanitizeRoutine } from '../lib/ruqyahRoutine';

const PREFS_KEY = 'taskeen_ruqyah_routine_v1';
const FIRED_KEY = 'taskeen_ruqyah_routine_fired_v1';

/** সকাল/সন্ধ্যা/ঘুমের আগের হিফাযত-রিমাইন্ডার। কেবল সময় ও স্লট জমা থাকে; কোনো আমলের তথ্য নয়। `muted` = ফোকাস মোড বা সাধারণ নীরব মোড। */
export function useRuqyahRoutine(muted: boolean) {
  const [prefs, setPrefsState] = useState<RoutinePrefs>(() => {
    try { return sanitizeRoutine(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { return DEFAULT_ROUTINE; }
  });
  const setPrefs = (next: RoutinePrefs) => {
    const clean = sanitizeRoutine(next);
    setPrefsState(clean);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  };
  const live = useRef({ prefs, muted });
  live.current = { prefs, muted };

  useEffect(() => {
    const check = () => {
      const s = live.current;
      if (s.muted) return;
      const now = new Date();
      let pp: PrayerPrefsInput = { name: 'ঢাকা', lat: 23.8103, lng: 90.4125, tz: 6, method: 'Karachi', madhab: 'Hanafi' };
      try { const saved = localStorage.getItem('taskeen_prayer_prefs_v1'); if (saved) pp = { ...pp, ...JSON.parse(saved) }; } catch { /* default */ }
      let fired: Partial<Record<RoutineSlot, string>> = {};
      try { fired = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}'); } catch { /* empty */ }
      const slot = dueSlot(now, computePrayerTimesForPrefs(now, pp), s.prefs, fired);
      if (!slot) return;
      try { localStorage.setItem(FIRED_KEY, JSON.stringify({ ...fired, [slot]: getLocalDateKey(now) })); } catch { /* ignore */ }
      invoke('send_reminder_notification', routineText(slot)).catch(() => {});
    };
    const first = window.setTimeout(check, 30000);
    const id = window.setInterval(check, 60000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  return { prefs, setPrefs };
}
export type RuqyahRoutineApi = ReturnType<typeof useRuqyahRoutine>;
