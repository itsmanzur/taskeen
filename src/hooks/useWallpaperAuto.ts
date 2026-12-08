import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { TaskeenItem } from '../types';
import { getLocalDateKey } from '../lib/date';
import { AutoWallpaperPrefs, DEFAULT_AUTO_PREFS, pickForDate, sanitizeAutoPrefs, shouldApply } from '../lib/wallpaperAuto';
import { wallpaperEligible } from '../lib/wallpaper';
import { renderWallpaperDataUrl } from '../lib/wallpaperRender';
import { canSetWallpaper, setWallpaper } from '../lib/wallpaperApi';

const KEY = 'taskeen_wallpaper_prefs_v1';
const CHECK_MS = 15 * 60 * 1000;
const load = (): AutoWallpaperPrefs => {
  try { return sanitizeAutoPrefs(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEFAULT_AUTO_PREFS }; }
};

/**
 * Daily wallpaper change (optional, off by default). Runs only while the app is running: it checks at start,
 * every 15 minutes and when the window is shown again, and changes the wallpaper once per local day.
 */
export function useWallpaperAuto(items: TaskeenItem[], notify: (m: string) => void) {
  const [prefs, setPrefs] = useState<AutoWallpaperPrefs>(load);
  const prefsRef = useRef(prefs);
  const itemsRef = useRef(items);
  const lastAttempt = useRef(0);
  const running = useRef(false);
  prefsRef.current = prefs;
  itemsRef.current = items;

  const update = (patch: Partial<AutoWallpaperPrefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    try {
      const json = JSON.stringify(next);
      localStorage.setItem(KEY, json);
      invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
    } catch { /* ignore */ }
  };

  /** Sets today's wallpaper. `announce` shows the result (used when the user turns the feature on). */
  const applyToday = async (announce: boolean): Promise<boolean> => {
    if (running.current || !canSetWallpaper()) return false;
    running.current = true;
    lastAttempt.current = Date.now();
    try {
      const eligible = itemsRef.current.filter(wallpaperEligible);
      const todayKey = getLocalDateKey();
      const id = pickForDate(eligible.map((i) => i.id), todayKey);
      const item = eligible.find((i) => i.id === id);
      if (!item) { if (announce) notify('ওয়ালপেপারের উপযোগী এন্ট্রি পাওয়া যায়নি'); return false; }
      const png = await renderWallpaperDataUrl(item, prefsRef.current.theme, prefsRef.current.pronunciation);
      if (!png) return false;
      await setWallpaper(png);
      update({ lastDate: todayKey, lastItemId: item.id });
      if (announce) notify(`আজকের ওয়ালপেপার বসেছে: ${item.title_bn}`);
      return true;
    } catch (e) {
      if (announce) notify(`ওয়ালপেপার বসানো যায়নি: ${String(e)}`);
      return false;
    } finally {
      running.current = false;
    }
  };

  const tick = () => {
    if (shouldApply(prefsRef.current, getLocalDateKey(), Date.now(), lastAttempt.current)) void applyToday(false);
  };

  useEffect(() => {
    if (!canSetWallpaper()) return;
    const first = window.setTimeout(tick, 8000); // let the app finish starting first
    const iv = window.setInterval(tick, CHECK_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(first); window.clearInterval(iv);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Turn the daily change on (applies today's wallpaper right away) or off. */
  const setEnabled = async (on: boolean) => {
    update({ auto: on });
    if (on) await applyToday(true);
  };
  /** The user set a wallpaper by hand today: don't replace it until tomorrow. */
  const markManual = (itemId: string) => update({ lastDate: getLocalDateKey(), lastItemId: itemId });

  return { prefs, update, setEnabled, markManual };
}
export type WallpaperAutoApi = ReturnType<typeof useWallpaperAuto>;
