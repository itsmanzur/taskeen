import { useEffect, useState } from 'react';

const sameMinute = (a: Date, b: Date) => Math.floor(a.getTime() / 60000) === Math.floor(b.getTime() / 60000);

/**
 * Current time that re-renders the component when the minute changes (checked every 20 s, and when the window
 * is shown/focused again, e.g. after the PC wakes). Use it for anything that must roll over — next waqt, the date at midnight.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow((prev) => { const n = new Date(); return sameMinute(prev, n) ? prev : n; });
    const id = window.setInterval(tick, 20000);
    const onVis = () => { if (document.visibilityState === 'visible') tick(); };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  return now;
}
