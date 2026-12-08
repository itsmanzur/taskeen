export type WaqtKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
export const WAQT_ORDER: WaqtKey[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const toMin = (s: unknown): number | null => {
  const m = /(\d{1,2}):(\d{2})/.exec(String(s ?? ''));
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
};

export interface NextPrayer { key: WaqtKey; time: string; minutesLeft: number; tomorrow: boolean }

/**
 * The next waqt after `nowMin` (minutes since local midnight). After Isha it is tomorrow's Fajr,
 * using `tomorrowFajr` when given (times shift a little every day), counted across midnight.
 */
export function nextPrayer(times: Partial<Record<WaqtKey, string>>, nowMin: number, tomorrowFajr?: string): NextPrayer | null {
  for (const key of WAQT_ORDER) {
    const m = toMin(times[key]);
    if (m !== null && m > nowMin) {
      return { key, time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, minutesLeft: m - nowMin, tomorrow: false };
    }
  }
  const f = toMin(tomorrowFajr) ?? toMin(times.Fajr);
  if (f === null) return null;
  return { key: 'Fajr', time: `${String(Math.floor(f / 60)).padStart(2, '0')}:${String(f % 60).padStart(2, '0')}`, minutesLeft: 24 * 60 - nowMin + f, tomorrow: true };
}
