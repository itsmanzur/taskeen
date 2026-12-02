import { OfflinePrayerTimes } from './prayerTimes';

/** One row of "আমার দিন": a time-ordered plan for today. Pure data, no React. */
export type DayKind = 'prayer' | 'amal' | 'task' | 'revision' | 'dua' | 'muhasabah' | 'fasting';

export interface DayRow {
  id: string;
  kind: DayKind;
  label: string;
  /** "HH:MM" for timed rows, null for "anytime today". */
  time: string | null;
  done: boolean;
  /** Sort key in minutes from midnight; untimed rows are placed by `slot`. */
  minutes: number;
  hint?: string;
}

export interface DayInput {
  times: OfflinePrayerTimes;
  prayerDone: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', string>;
  amal: { id: string; label: string }[];
  amalDone: Record<string, boolean>;
  todos: { id: string; title: string; completed: boolean; priority: 'high' | 'medium' | 'low' }[];
  revisionWaiting: number;
  muhasabahDone: boolean;
  fastingToday: boolean;
  /** Show sehri/iftar rows (fasting today or Ramadan). */
  showFastTimes: boolean;
}

export const toMinutes = (hhmm: string): number | null => {
  const m = String(hhmm).match(/(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const PRAYERS: { key: keyof DayInput['prayerDone']; bn: string; t: keyof OfflinePrayerTimes }[] = [
  { key: 'fajr', bn: 'ফজর', t: 'Fajr' },
  { key: 'dhuhr', bn: 'যোহর', t: 'Dhuhr' },
  { key: 'asr', bn: 'আসর', t: 'Asr' },
  { key: 'maghrib', bn: 'মাগরিব', t: 'Maghrib' },
  { key: 'isha', bn: 'ইশা', t: 'Isha' },
];

/** Where an amal sits in the day, by id. Unknown ids float to midday. */
const AMAL_SLOT: Record<string, 'morning' | 'evening' | 'anytime'> = {
  amal_morning: 'morning',
  amal_evening: 'evening',
  amal_istighfar: 'anytime',
  amal_durood: 'anytime',
};

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export function buildDay(input: DayInput): DayRow[] {
  const { times } = input;
  const rows: DayRow[] = [];
  const at = (hhmm: string, fallback: number) => toMinutes(hhmm) ?? fallback;

  for (const p of PRAYERS) {
    const time = String(times[p.t]).slice(0, 5);
    rows.push({
      id: `prayer_${p.key}`,
      kind: 'prayer',
      label: `${p.bn} নামাজ`,
      time,
      done: input.prayerDone[p.key] === 'done',
      minutes: at(time, 0),
    });
  }

  if (input.showFastTimes) {
    const sehri = String(times.SehriEnd).slice(0, 5);
    const iftar = String(times.Iftar).slice(0, 5);
    rows.push({ id: 'fast_sehri', kind: 'fasting', label: 'সেহরির শেষ সময়', time: sehri, done: false, minutes: at(sehri, 0) - 1 });
    rows.push({ id: 'fast_iftar', kind: 'fasting', label: 'ইফতার', time: iftar, done: false, minutes: at(iftar, 0) });
  }

  const fajr = at(String(times.Fajr), 300);
  const asr = at(String(times.Asr), 945);
  const dhuhr = at(String(times.Dhuhr), 720);
  for (const a of input.amal) {
    const slot = AMAL_SLOT[a.id] || 'anytime';
    const minutes = slot === 'morning' ? fajr + 20 : slot === 'evening' ? asr + 30 : dhuhr + 5;
    rows.push({ id: a.id, kind: 'amal', label: a.label, time: null, done: !!input.amalDone[a.id], minutes });
  }

  if (input.revisionWaiting > 0) {
    rows.push({
      id: 'revision',
      kind: 'revision',
      label: `মুখস্থ রিভিশন (${input.revisionWaiting.toLocaleString('bn-BD', { useGrouping: false })}টি অপেক্ষায়)`,
      time: null,
      done: false,
      minutes: dhuhr + 30,
    });
  }

  const open = input.todos
    .filter((t) => !t.completed)
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
    .slice(0, 5);
  const finished = input.todos.filter((t) => t.completed).slice(0, 5);
  [...open, ...finished].forEach((t, i) =>
    rows.push({
      id: `todo_${t.id}`,
      kind: 'task',
      label: t.title,
      time: null,
      done: t.completed,
      minutes: dhuhr + 60 + i,
      hint: t.priority === 'high' ? 'জরুরি' : undefined,
    }),
  );

  const isha = at(String(times.Isha), 1140);
  rows.push({
    id: 'muhasabah',
    kind: 'muhasabah',
    label: 'দিনশেষের মুহাসাবা ও আগামীকালের নিয়্যত',
    time: null,
    done: input.muhasabahDone,
    minutes: isha + 90,
  });

  return rows.sort((a, b) => a.minutes - b.minutes || a.label.localeCompare(b.label));
}

export interface DayProgress { done: number; total: number; pct: number }

/** Progress counts only things the person can tick (not the sehri/iftar time markers). */
export function dayProgress(rows: DayRow[]): DayProgress {
  const countable = rows.filter((r) => r.kind !== 'fasting');
  const done = countable.filter((r) => r.done).length;
  const total = countable.length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** Index of the first timed row that is still ahead of `nowMinutes` (the "next" marker), or -1. */
export function nextTimedIndex(rows: DayRow[], nowMinutes: number): number {
  return rows.findIndex((r) => r.time !== null && r.minutes > nowMinutes);
}
