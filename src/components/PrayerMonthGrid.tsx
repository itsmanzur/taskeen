import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PrayerDay, PrayerName, PrayerStatus } from './DashboardView';
import { getLocalDateKey } from '../lib/date';
import { MAX_BULK_DAYS, dayKeysBetween, pendingSlots } from '../lib/prayerBulk';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const COLS: { key: PrayerName; bn: string }[] = [
  { key: 'fajr', bn: 'ফজর' }, { key: 'dhuhr', bn: 'যোহর' }, { key: 'asr', bn: 'আসর' }, { key: 'maghrib', bn: 'মাগরিব' }, { key: 'isha', bn: 'ইশা' },
];
const ORDER: PrayerStatus[] = ['pending', 'done', 'qaza', 'missed'];
const CELL: Record<PrayerStatus, { sym: string; cls: string; label: string }> = {
  pending: { sym: '·', cls: 'border-[#D2DDD8] opacity-60', label: 'বাকি' },
  done: { sym: '✓', cls: 'bg-[#0E5A45] text-white border-[#0E5A45]', label: 'আদায়' },
  qaza: { sym: 'ক', cls: 'bg-[#FDF3E7] text-[#7A4404] border-[#E0B074]', label: 'কাযা' },
  missed: { sym: '✗', cls: 'bg-[#FDECEC] text-[#8F1D1D] border-[#E5A3A3]', label: 'মিস' },
};

/** Tap a cell to step through বাকি → আদায় → কাযা → মিস; future days are locked. */
export default function PrayerMonthGrid({ prayers, onSet }: {
  prayers: Record<string, PrayerDay>;
  onSet: (dateKey: string, prayer: PrayerName, status: PrayerStatus) => void;
}) {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const [bulkFrom, setBulkFrom] = useState('');
  const [bulkTo, setBulkTo] = useState(todayKey);
  const bulkSlots = useMemo(
    () => (bulkFrom && bulkTo ? pendingSlots(prayers, bulkFrom, bulkTo, todayKey) : []),
    [prayers, bulkFrom, bulkTo, todayKey],
  );
  const bulkTooLong = bulkFrom && bulkTo ? dayKeysBetween(bulkFrom, bulkTo).length > MAX_BULK_DAYS : false;

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => new Date(year, month, i + 1));
  }, [year, month]);

  const totals = useMemo(() => {
    const t: Record<PrayerStatus, number> = { pending: 0, done: 0, qaza: 0, missed: 0 };
    for (const d of days) {
      const key = getLocalDateKey(d);
      if (key > todayKey) continue;
      const day = prayers[key];
      for (const c of COLS) t[day?.[c.key] || 'pending']++;
    }
    return t;
  }, [days, prayers, todayKey]);
  const counted = totals.done + totals.qaza + totals.missed + totals.pending;
  const pct = counted ? Math.round((totals.done / counted) * 100) : 0;

  return (
    <div className="ts-bento-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-bn font-bold text-xl">মাসিক নামাজ-ছক</h2>
          <p className="text-xs ts-muted-text">ঘরে ক্লিক করলে অবস্থা বদলায়: বাকি → আদায় → কাযা → মিস। পুরোনো দিনও ঠিক করা যায়, ভবিষ্যতের দিন বন্ধ।</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="আগের মাস" onClick={() => setCursor(new Date(year, month - 1, 1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10"><ChevronLeft className="w-4 h-4" /></button>
          <span className="px-3 py-1.5 rounded-xl ts-subsurface text-xs font-bold min-w-[150px] text-center">{cursor.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })}</span>
          <button type="button" aria-label="পরের মাস" onClick={() => setCursor(new Date(year, month + 1, 1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        {([['done', 'আদায়'], ['qaza', 'কাযা চিহ্নিত'], ['missed', 'মিস'], ['pending', 'বাকি (অচিহ্নিত)']] as [PrayerStatus, string][]).map(([k, label]) => (
          <div key={k} className="ts-stat-pill">
            <div className="text-[11px] ts-muted-text">{label}</div>
            <div className="font-mono-code font-bold text-xl">{bn(totals[k])}</div>
          </div>
        ))}
      </div>
      <p className="text-xs ts-muted-text">এই মাসে এ পর্যন্ত {bn(counted)} ওয়াক্তের মধ্যে {bn(totals.done)} ওয়াক্ত আদায় ({bn(pct)}%)।</p>

      <details className="text-xs rounded-xl border border-[#D2DDD8] p-3">
        <summary className="cursor-pointer font-semibold">একসাথে আদায় চিহ্নিত করুন (ভুলে লগ না করা দিনের জন্য)</summary>
        <div className="mt-3 space-y-2">
          <p className="ts-muted-text">
            শুধু সেই দিনগুলোর জন্য করুন, যেগুলোতে আপনি নিশ্চিত যে ওয়াক্তমতো আদায় করেছেন। শুধু "বাকি" ঘরগুলো বদলাবে; আগে থেকে কাযা বা মিস চিহ্নিত ঘর এবং আজকের পরের দিন অক্ষত থাকবে।
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1">শুরু
              <input type="date" value={bulkFrom} max={todayKey} onChange={(e) => setBulkFrom(e.target.value)} className="px-2 py-1 rounded-lg border border-[#D2DDD8] bg-transparent" />
            </label>
            <label className="flex items-center gap-1">শেষ
              <input type="date" value={bulkTo} max={todayKey} onChange={(e) => setBulkTo(e.target.value)} className="px-2 py-1 rounded-lg border border-[#D2DDD8] bg-transparent" />
            </label>
          </div>
          {bulkTooLong && <p className="text-[#8F1D1D]">একবারে সর্বোচ্চ {bn(MAX_BULK_DAYS)} দিন বেছে নিতে পারবেন।</p>}
          <button
            type="button"
            disabled={bulkSlots.length === 0}
            onClick={() => {
              for (const sl of bulkSlots) onSet(sl.dateKey, sl.prayer, 'done');
              setBulkFrom('');
            }}
            className="px-3 py-1.5 rounded-xl bg-[#0E5A45] text-white font-semibold disabled:opacity-40"
          >
            {bulkSlots.length > 0 ? `${bn(bulkSlots.length)}টি বাকি ঘর আদায় চিহ্নিত করুন` : 'সীমা বেছে নিন'}
          </button>
        </div>
      </details>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-separate border-spacing-y-1">
          <thead>
            <tr className="ts-muted-text">
              <th className="text-left font-semibold pr-2">তারিখ</th>
              {COLS.map((c) => <th key={c.key} className="font-semibold">{c.bn}</th>)}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const key = getLocalDateKey(d);
              const future = key > todayKey;
              const day = prayers[key];
              return (
                <tr key={key} className={key === todayKey ? 'font-bold' : ''}>
                  <td className="pr-2 whitespace-nowrap">{bn(d.getDate())} · {d.toLocaleDateString('bn-BD', { weekday: 'short' })}</td>
                  {COLS.map((c) => {
                    const st: PrayerStatus = day?.[c.key] || 'pending';
                    const cell = CELL[st];
                    return (
                      <td key={c.key} className="text-center">
                        <button
                          type="button"
                          disabled={future}
                          title={`${c.bn}: ${cell.label}`}
                          aria-label={`${bn(d.getDate())} তারিখ ${c.bn}: ${cell.label}`}
                          onClick={() => onSet(key, c.key, ORDER[(ORDER.indexOf(st) + 1) % ORDER.length])}
                          className={`w-8 h-7 rounded-lg border text-[11px] font-bold transition ${cell.cls} ${future ? 'opacity-20 cursor-not-allowed' : 'hover:opacity-80'}`}
                        >{cell.sym}</button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
