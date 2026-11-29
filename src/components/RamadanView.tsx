import { useEffect, useMemo, useState } from 'react';
import { TaskeenItem } from '../types';
import { RamadanStateApi } from '../hooks/useRamadanState';
import { QuranState } from './QuranView';
import { PrayerPrefsInput, computePrayerTimesForPrefs } from '../lib/prayerTimes';
import { currentNight, formatRemaining, isOddNight, isQadrCandidate, khatamPace, nextFastingEvent, QURAN_PAGES, ramadanInfo } from '../lib/ramadan';
import { getLocalDateKey } from '../lib/date';
import { Notify, ViewId } from '../lib/constants';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const DEFAULT_PREFS: PrayerPrefsInput = { name: 'ঢাকা', lat: 23.8103, lng: 90.4125, tz: 6, method: 'Karachi', madhab: 'Hanafi' };

const QADR_CHECKLIST: { id: string; label: string }[] = [
  { id: 'isha-jamaat', label: 'ইশা ও ফজর জামাতে' },
  { id: 'nafl', label: 'নফল নামাজ / তাহাজ্জুদ' },
  { id: 'quran', label: 'কুরআন তিলাওয়াত' },
  { id: 'istighfar', label: 'ইস্তেগফার ও তাওবা' },
  { id: 'durood', label: 'দরূদ শরীফ' },
  { id: 'dua', label: 'কদরের দোয়া (আফুওয়ুন)' },
  { id: 'sadaqah', label: 'সদকা' },
  { id: 'itikaf', label: 'ইতিকাফ (সম্ভব হলে)' },
];

export default function RamadanView({
  items, fastingDays, setFastingDays, quranState, ramadan, onNavigate, onOpenItem, notify,
}: {
  items: TaskeenItem[];
  fastingDays: Record<string, boolean>;
  setFastingDays: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  quranState: QuranState;
  ramadan: RamadanStateApi;
  onNavigate: (v: ViewId) => void;
  onOpenItem: (item: TaskeenItem) => void;
  notify: Notify;
}) {
  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const prefs = useMemo<PrayerPrefsInput>(() => {
    try { const s = localStorage.getItem('taskeen_prayer_prefs_v1'); if (s) return { ...DEFAULT_PREFS, ...JSON.parse(s) }; } catch { /* ignore */ }
    return DEFAULT_PREFS;
  }, []);

  const dayKey = getLocalDateKey(now);
  const info = useMemo(() => ramadanInfo(now), [dayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const times = useMemo(() => computePrayerTimesForPrefs(now, prefs), [dayKey, prefs]); // eslint-disable-line react-hooks/exhaustive-deps
  const ev = nextFastingEvent(now, prefs);
  const night = currentNight(now, times.Maghrib);
  const qadrOn = info.inRamadan && isQadrCandidate(night);
  const nightKey = `${info.year}-${night}`;
  const checks = ramadan.qadrChecks(nightKey);
  const qadrItem = items.find((i) => i.id === 'dua-laylatul-qadr');

  const rozaCount = info.dateKeys.filter((k) => fastingDays[k]).length;
  const tarawihCount = info.dateKeys.filter((k) => ramadan.tarawih[k]).length;
  const remainingDays = info.inRamadan ? Math.max(1, 30 - info.day + 1) : 30;
  const pace = khatamPace(quranState.pagesRead, remainingDays);
  const pct = Math.min(100, Math.round((quranState.pagesRead / QURAN_PAGES) * 100));

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-4 animate-view">
      <div className="ts-bento-card ts-card-accent-left p-5">
        <h2 className="font-serif-bn font-bold text-xl">
          {info.inRamadan ? `রমজানুল মুবারক — ${bn(info.day)}তম দিন` : 'রমজান মোড'}
        </h2>
        <p className="text-xs opacity-70 mt-1">
          {info.inRamadan
            ? 'সেহরি-ইফতারের হিসাব, তারাবীহ, খতম ও লাইলাতুল কদরের আমল এক জায়গায়।'
            : info.daysToStart !== null
              ? `রমজান শুরু হতে আনুমানিক আর ${bn(info.daysToStart)} দিন (চাঁদ দেখা সাপেক্ষে)। এখনও সেহরি-ইফতারের সময় নফল রোজার জন্য দেখতে পারেন।`
              : 'হিজরি তারিখ পাওয়া যায়নি; সেহরি-ইফতারের সময় নিচে দেখুন।'}
        </p>
      </div>

      <div className="ts-bento-card p-6 text-center space-y-2">
        <p className="text-sm opacity-75">{ev.kind === 'iftar' ? 'ইফতারের আর' : 'সেহরি শেষ হতে আর'}</p>
        <div className="font-mono-code text-3xl font-bold text-[#0E5A45]" aria-live="off">{formatRemaining(ev.at.getTime() - now.getTime())}</div>
        <div className="flex justify-center gap-6 text-sm pt-2">
          <span>সেহরি শেষ: <strong className="font-mono-code">{times.SehriEnd}</strong></span>
          <span>ইফতার: <strong className="font-mono-code">{times.Iftar}</strong></span>
        </div>
        <p className="text-[11px] opacity-60">{prefs.name} · সময় নামাজ ট্যাবের সেটিংস অনুযায়ী (মিনিট সামঞ্জস্যও সেখান থেকে)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="ts-bento-card p-5 space-y-3 text-sm">
          <h3 className="font-serif-bn font-bold">আজকের আমল</h3>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="accent-[#0E5A45]" checked={Boolean(fastingDays[dayKey])}
              onChange={() => { setFastingDays((p) => ({ ...p, [dayKey]: !p[dayKey] })); }} />
            <span>{info.inRamadan ? 'আজকের রোজা রাখছি' : 'আজ নফল রোজা রেখেছি'}</span>
          </label>
          {info.inRamadan && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="accent-[#0E5A45]" checked={Boolean(ramadan.tarawih[dayKey])} onChange={() => ramadan.toggleTarawih(dayKey)} />
              <span>তারাবীহ আদায় করেছি</span>
            </label>
          )}
          {info.inRamadan && (
            <p className="text-xs opacity-75 pt-1 border-t border-[#DCE3E0]">
              এ পর্যন্ত: রোজা {bn(rozaCount)}/{bn(info.day)} · তারাবীহ {bn(tarawihCount)}/{bn(info.day)}
            </p>
          )}
        </div>

        <div className="ts-bento-card p-5 space-y-2 text-sm">
          <h3 className="font-serif-bn font-bold">কুরআন খতম</h3>
          <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden"><div className="h-full bg-[#0E5A45]" style={{ width: `${pct}%` }} /></div>
          <p className="text-xs">{bn(quranState.pagesRead)} / {bn(QURAN_PAGES)} পৃষ্ঠা ({bn(pct)}%)</p>
          {pace > 0 ? (
            <p className="text-xs opacity-80">
              {info.inRamadan ? `রমজানের বাকি ${bn(remainingDays)} দিনে খতম করতে প্রতিদিন` : 'এক মাসে খতম করতে প্রতিদিন'} প্রায় <strong>{bn(pace)} পৃষ্ঠা</strong> (আনুমানিক {bn(Math.ceil(pace / 20 * 10) / 10)} পারা)।
            </p>
          ) : (
            <p className="text-xs text-[#0A4736]">মাশাআল্লাহ! খতম সম্পন্ন।</p>
          )}
          <button onClick={() => onNavigate('quran')} className="px-3 py-1.5 rounded-lg border border-[#0E5A45] text-[#0A4736] text-xs font-semibold">তিলাওয়াত লগ করুন →</button>
        </div>
      </div>

      {qadrOn && night !== null && (
        <div className="ts-bento-card p-5 space-y-3 text-sm border border-[#C9A24B]/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-bn font-bold">
              {bn(night)}তম রাত {isOddNight(night) ? '— বিজোড় রাত (লাইলাতুল কদর অন্বেষণের)' : '— শেষ দশকের রাত'}
            </h3>
            {qadrItem && (
              <button onClick={() => onOpenItem(qadrItem)} className="px-3 py-1.5 rounded-lg bg-[#0E5A45] text-white text-xs font-semibold">কদরের দোয়া পড়ুন</button>
            )}
          </div>
          <p className="text-xs opacity-70">লাইলাতুল কদর শেষ দশকের কোন রাত, তা নির্দিষ্ট জানা নেই; প্রচলিত মত হলো বিজোড় রাতগুলোতে বেশি চেষ্টা করা। আজকের রাতের তালিকা:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {QADR_CHECKLIST.map((c) => (
              <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="accent-[#0E5A45]" checked={Boolean(checks[c.id])} onChange={() => ramadan.toggleQadr(nightKey, c.id)} />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <p className="text-[11px] opacity-60">
        রমজানের দিন ও রাত আনুমানিক; বাংলাদেশে চাঁদ দেখা কমিটির ঘোষণা অনুযায়ী ঠিক করতে নামাজ ট্যাব থেকে "হিজরি তারিখ সমন্বয়" ব্যবহার করুন।
      </p>
    </div>
  );
}
