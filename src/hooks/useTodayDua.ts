import { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { TaskeenItem } from '../types';
import { getLocalDateKey } from '../lib/date';
import { DEFAULT_TODAY_DUA, eligibleDuas, isDueNow, notificationBody, pickTodayDua, sanitizeTodayPrefs, TodayDuaPrefs } from '../lib/todayDua';

const PREFS_KEY = 'taskeen_today_dua_v1';
const FIRED_KEY = 'taskeen_today_dua_fired_v1';

/** "Today's dua": a stable daily pick (shown on the dashboard) and an optional morning notification. */
export function useTodayDua(items: TaskeenItem[], statusOf: (id: string) => string, paused: boolean) {
  const [prefs, setPrefsState] = useState<TodayDuaPrefs>(() => {
    try { return sanitizeTodayPrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { return DEFAULT_TODAY_DUA; }
  });
  const setPrefs = (next: TodayDuaPrefs) => {
    const clean = sanitizeTodayPrefs(next);
    setPrefsState(clean);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  };

  const dayKey = getLocalDateKey();
  const dua = useMemo(() => pickTodayDua(eligibleDuas(items, statusOf)), [items, statusOf, dayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useRef({ prefs, dua, paused });
  live.current = { prefs, dua, paused };

  useEffect(() => {
    const check = () => {
      const { prefs: p, dua: d, paused: pz } = live.current;
      if (!d || pz) return;
      let fired = '';
      try { fired = localStorage.getItem(FIRED_KEY) || ''; } catch { /* ignore */ }
      if (!isDueNow(new Date(), p, fired)) return;
      try { localStorage.setItem(FIRED_KEY, getLocalDateKey()); } catch { /* ignore */ }
      invoke('send_reminder_notification', { title: `আজকের দোয়া: ${d.title_bn}`, body: notificationBody(d) }).catch(() => {});
    };
    const first = window.setTimeout(check, 20000);
    const id = window.setInterval(check, 60000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  return { dua, prefs, setPrefs };
}

export type TodayDuaApi = ReturnType<typeof useTodayDua>;
