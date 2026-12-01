import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { buildQueue, dayKey, DEFAULT_SRS_REMINDER, isDue, reminderDue, reminderText, sanitizeReminderPrefs, SrsCard, SrsReminderPrefs } from '../lib/srs';

const PREFS_KEY = 'taskeen_srs_reminder_v1';
const FIRED_KEY = 'taskeen_srs_reminder_fired_v1';

/** Daily "revision waiting" notification. Counts only cards whose library entry still exists. */
export function useSrsReminder(cards: SrsCard[], itemIds: Set<string>, newPerDay: number, introducedToday: number, paused: boolean) {
  const [prefs, setPrefsState] = useState<SrsReminderPrefs>(() => {
    try { return sanitizeReminderPrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { return DEFAULT_SRS_REMINDER; }
  });
  const setPrefs = (next: SrsReminderPrefs) => {
    const clean = sanitizeReminderPrefs(next);
    setPrefsState(clean);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  };
  const live = useRef({ prefs, cards, itemIds, newPerDay, introducedToday, paused });
  live.current = { prefs, cards, itemIds, newPerDay, introducedToday, paused };

  useEffect(() => {
    const check = () => {
      const s = live.current;
      if (s.paused) return;
      const now = new Date();
      const today = dayKey(now);
      const usable = s.cards.filter((c) => s.itemIds.has(c.id));
      const waiting = buildQueue(usable, today, s.newPerDay, s.introducedToday).length;
      let fired = '';
      try { fired = localStorage.getItem(FIRED_KEY) || ''; } catch { /* ignore */ }
      if (!reminderDue(now, s.prefs, waiting, fired)) return;
      try { localStorage.setItem(FIRED_KEY, today); } catch { /* ignore */ }
      const { title, body } = reminderText(waiting, usable.filter((c) => isDue(c, today)).length);
      invoke('send_reminder_notification', { title, body }).catch(() => {});
    };
    const first = window.setTimeout(check, 25000);
    const id = window.setInterval(check, 60000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  return { prefs, setPrefs };
}

export type SrsReminderApi = ReturnType<typeof useSrsReminder>;
