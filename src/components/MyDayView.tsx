import { useMemo } from 'react';
import { CalendarCheck, Check, ChevronRight } from 'lucide-react';
import { TaskeenItem } from '../types';
import { TodoItem } from './TodoQiblaReportsView';
import { MuhasabahEntry } from './MuhasabahNiyyahView';
import { PrayerDay, PrayerName } from './DashboardView';
import { SrsApi } from '../hooks/useSrs';
import { useNow } from '../hooks/useNow';
import { computePrayerTimesForPrefs, PrayerPrefsInput, CalculationMethod, AsrMadhab } from '../lib/prayerTimes';
import { fastingOccasionsOn } from '../lib/hijriReminders';
import { hijriLabel, nextIslamicEvent } from '../lib/hijri';
import { ramadanInfo } from '../lib/ramadan';
import { dayKey, stats } from '../lib/srs';
import { getLocalDateKey } from '../lib/date';
import { buildDay, dayProgress, DayRow, nextTimedIndex } from '../lib/myDay';
import { ViewId } from '../lib/constants';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const EMPTY_DAY: PrayerDay = { fajr: 'pending', dhuhr: 'pending', asr: 'pending', maghrib: 'pending', isha: 'pending' };

interface Props {
  prayers: Record<string, PrayerDay>;
  onCyclePrayer: (p: PrayerName) => void;
  dailyAmalList: { id: string; label: string }[];
  dailyDone: Record<string, boolean>;
  onToggleDaily: (id: string, checked: boolean) => void;
  todos: TodoItem[];
  onToggleTodo: (id: string) => void;
  srs: SrsApi;
  muhasabahEntries: MuhasabahEntry[];
  fastingDays: Record<string, boolean>;
  onToggleFasting: () => void;
  todayDua: TaskeenItem | null;
  onOpenTodayDua: (item: TaskeenItem) => void;
  onNavigate: (v: ViewId) => void;
}

export default function MyDayView(p: Props) {
  const now = useNow();
  const todayKey = getLocalDateKey(now);
  const todayPrayers = p.prayers[todayKey] || EMPTY_DAY;

  const prefs = useMemo(() => {
    try {
      const saved = localStorage.getItem('taskeen_prayer_prefs_v1');
      if (saved) return JSON.parse(saved) as PrayerPrefsInput;
    } catch { /* fall through to Dhaka */ }
    return { name: 'ঢাকা', lat: 23.8103, lng: 90.4125, tz: 6, method: 'Karachi' as CalculationMethod, madhab: 'Hanafi' as AsrMadhab } as PrayerPrefsInput;
  }, []);
  const times = useMemo(() => computePrayerTimesForPrefs(now, prefs), [prefs, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const fastingToday = !!p.fastingDays[todayKey];
  const inRamadan = ramadanInfo(now).inRamadan;
  const occasions = fastingOccasionsOn(now);
  const isFriday = now.getDay() === 5;
  const nextEvent = useMemo(() => nextIslamicEvent(400), []);

  const waiting = useMemo(() => {
    const s = stats(p.srs.cards, dayKey(now), p.srs.newPerDay, p.srs.introducedToday);
    return s.due + s.fresh;
  }, [p.srs.cards, p.srs.newPerDay, p.srs.introducedToday]); // eslint-disable-line react-hooks/exhaustive-deps

  const muhasabahDone = p.muhasabahEntries[0]?.date === now.toLocaleDateString('bn-BD');

  const rows = useMemo(
    () => buildDay({
      times,
      prayerDone: todayPrayers,
      amal: p.dailyAmalList,
      amalDone: p.dailyDone,
      todos: p.todos,
      revisionWaiting: waiting,
      muhasabahDone,
      fastingToday,
      showFastTimes: fastingToday || inRamadan,
    }),
    [times, todayPrayers, p.dailyAmalList, p.dailyDone, p.todos, waiting, muhasabahDone, fastingToday, inRamadan],
  );

  const progress = dayProgress(rows);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nextIdx = nextTimedIndex(rows, nowMin);

  const onRow = (r: DayRow) => {
    if (r.kind === 'prayer') return p.onCyclePrayer(r.id.replace('prayer_', '') as PrayerName);
    if (r.kind === 'amal') return p.onToggleDaily(r.id, !r.done);
    if (r.kind === 'task') return p.onToggleTodo(r.id.replace('todo_', ''));
    if (r.kind === 'revision') return p.onNavigate('revision');
    if (r.kind === 'muhasabah') return p.onNavigate('amal');
  };
  const tickable = (r: DayRow) => r.kind !== 'fasting';
  const isLink = (r: DayRow) => r.kind === 'revision' || r.kind === 'muhasabah';

  return (
    <div className="p-6 max-w-3xl mx-auto w-full space-y-5 animate-view">
      <div className="rounded-2xl p-5 ts-hero pattern-hero text-white space-y-3 shadow-md">
        <div className="flex items-center gap-2 text-xs opacity-90">
          <CalendarCheck className="w-4 h-4" />
          <span>{hijriLabel(now)}</span>
        </div>
        <h1 className="font-serif-bn text-2xl font-bold">আমার দিন</h1>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs opacity-90">
            <span>আজকের অগ্রগতি</span>
            <span>{bn(progress.done)} / {bn(progress.total)}</span>
          </div>
          <div className="h-2 rounded-full bg-white/25 overflow-hidden">
            <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
      </div>

      {(isFriday || occasions.length > 0) && (
        <div className="ts-bento-card ts-card-gold-left p-4 space-y-1 text-sm">
          {isFriday && <div className="font-semibold">জুমআ মোবারক — সূরা কাহফ ও বেশি বেশি দরূদ</div>}
          {occasions.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-2">
              <span className="font-semibold">আজ {o.name}</span>
              <button
                type="button"
                onClick={p.onToggleFasting}
                className={`px-3 py-1 rounded-xl text-xs font-semibold ${fastingToday ? 'bg-[#0E5A45] text-white' : 'border border-[#0E5A45] text-[#0A4736]'}`}
              >
                {fastingToday ? 'রোজা আছি ✓' : 'রোজা রাখছি'}
              </button>
            </div>
          ))}
          {occasions.length > 0 && <div className="text-[11px] ts-muted-text">হিজরি তারিখ আনুমানিক, চাঁদ দেখা সাপেক্ষে।</div>}
        </div>
      )}

      {p.todayDua && (
        <button
          type="button"
          onClick={() => p.onOpenTodayDua(p.todayDua!)}
          className="w-full text-left ts-bento-card p-4 flex items-center justify-between gap-3 hover:opacity-90 transition"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold ts-accent-text">আজকের দোয়া</div>
            <div className="font-serif-bn font-bold truncate">{p.todayDua.title_bn}</div>
            <div className="text-[11px] ts-muted-text">সূত্র: {p.todayDua.primary_source}</div>
          </div>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </button>
      )}

      <div className="ts-bento-card p-2">
        <ol className="divide-y divide-[#D2DDD8]/60">
          {rows.map((r, i) => {
            const isNext = i === nextIdx;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={tickable(r) ? () => onRow(r) : undefined}
                  disabled={!tickable(r)}
                  className={`w-full flex items-center gap-3 px-3 py-3 text-left transition rounded-xl ${tickable(r) ? 'hover:bg-[#0E5A45]/5' : 'cursor-default'} ${isNext ? 'bg-[#0E5A45]/10' : ''}`}
                >
                  <span className="w-12 shrink-0 text-xs font-mono-code ts-muted-text">{r.time || ''}</span>
                  {tickable(r) && !isLink(r) ? (
                    <span className={`w-5 h-5 shrink-0 rounded-full border flex items-center justify-center ${r.done ? 'bg-[#0E5A45] border-[#0E5A45] text-white' : 'border-[#9DB3AA]'}`}>
                      {r.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                  ) : isLink(r) ? (
                    <ChevronRight className="w-5 h-5 shrink-0 opacity-60" />
                  ) : (
                    <span className="w-5 h-5 shrink-0" />
                  )}
                  <span className={`flex-1 text-sm ${r.done ? 'line-through opacity-60' : 'font-medium'}`}>{r.label}</span>
                  {r.hint && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#9B1C1C]/10 text-[#9B1C1C] font-semibold">{r.hint}</span>}
                  {isNext && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0E5A45] text-white font-semibold">পরবর্তী</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="text-[11px] ts-muted-text space-y-1 px-1">
        {nextEvent && <div>আসন্ন দিবস (আনুমানিক): {nextEvent.name} — {nextEvent.daysLeft === 0 ? 'আজ' : `${bn(nextEvent.daysLeft)} দিন বাকি`}</div>}
        <div>নামাজের সময় ও টু-ডু বদলাতে সংশ্লিষ্ট পাতায় যান; এখানে শুধু আজকের চিত্র দেখানো হয়।</div>
      </div>
    </div>
  );
}
