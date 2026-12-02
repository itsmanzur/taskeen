import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { CalEvent, dueEventReminders, pruneEventFired, sanitizeEvents } from '../lib/calendarEvents';

const KEY = 'taskeen_cal_events_v1';
const FIRED_KEY = 'taskeen_cal_fired_v1';

const load = (): CalEvent[] => {
  try { return sanitizeEvents(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return []; }
};

/** Personal calendar events + their reminders. Stored (encrypted by the storage shim) under taskeen_cal_events_v1. */
export function useCalendarEvents(notify: (m: string) => void, paused = false) {
  const [events, setEvents] = useState<CalEvent[]>(load);
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const firedRef = useRef<Record<string, boolean>>((() => {
    try { return JSON.parse(localStorage.getItem(FIRED_KEY) || '{}'); } catch { return {}; }
  })());

  const commit = (fn: (e: CalEvent[]) => CalEvent[]) =>
    setEvents((prev) => {
      const next = fn(prev);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });

  useEffect(() => {
    const check = () => {
      if (pausedRef.current) return; // held back during focus mode; still due afterwards
      const due = dueEventReminders(new Date(), eventsRef.current, firedRef.current);
      if (!due.length) return;
      const next = { ...firedRef.current };
      for (const d of due) {
        next[d.key] = true;
        notifyRef.current(d.title);
        invoke('send_reminder_notification', { title: d.title, body: d.body }).catch(() => {});
      }
      firedRef.current = pruneEventFired(next);
      try { localStorage.setItem(FIRED_KEY, JSON.stringify(firedRef.current)); } catch { /* ignore */ }
    };
    const first = window.setTimeout(check, 20000);
    const id = window.setInterval(check, 60000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);

  return {
    events,
    add: (e: Omit<CalEvent, 'id'>) =>
      commit((list) => sanitizeEvents([...list, { ...e, id: `ev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }])),
    update: (id: string, patch: Partial<Omit<CalEvent, 'id'>>) =>
      commit((list) => sanitizeEvents(list.map((x) => (x.id === id ? { ...x, ...patch } : x)))),
    remove: (id: string) => commit((list) => list.filter((x) => x.id !== id)),
  };
}

export type CalendarEventsApi = ReturnType<typeof useCalendarEvents>;
