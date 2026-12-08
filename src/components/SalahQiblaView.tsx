import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Compass, History, MapPin, Minus, Plus } from 'lucide-react';
import { getHijriOffset, setHijriOffset } from '../lib/hijri';
import { PrayerDay, PrayerName, PrayerStatus, PrayerTimes } from './DashboardView';
import { getLocalDateKey } from '../lib/date';
import { useNow } from '../hooks/useNow';
import PrayerMonthGrid from './PrayerMonthGrid';
import { QazaApi } from '../hooks/useQaza';
import { adjust, estimate, GOALS, importFromTracker, lastDays, payOne, pendingImports, progressPct, QAZA_KEYS, QAZA_LABEL_BN, totalOwed } from '../lib/qaza';
import {
  AsrMadhab,
  CalculationMethod,
  CITY_PRESETS,
  computePrayerTimesForPrefs,
  PrayerPrefsInput,
  WaqtKey,
  WAQT_BN,
  DEFAULT_WAQT_OFFSETS,
  IFB_DIVISION_OFFSET_MIN,
} from '../lib/prayerTimes';

interface SalahQiblaViewProps {
  darkMode: boolean;
  prayers: Record<string, PrayerDay>;
  onCyclePrayer: (prayer: PrayerName) => void;
  onSetPrayerStatus: (dateKey: string, prayer: PrayerName, status: PrayerStatus) => void;
  qaza: QazaApi;
  onNotify: (msg: string) => void;
}

const PRAYER_LABELS: { key: PrayerName; bn: string; apiKey: keyof PrayerTimes }[] = [
  { key: 'fajr', bn: 'ফজর', apiKey: 'Fajr' },
  { key: 'dhuhr', bn: 'যোহর', apiKey: 'Dhuhr' },
  { key: 'asr', bn: 'আসর', apiKey: 'Asr' },
  { key: 'maghrib', bn: 'মাগরিব', apiKey: 'Maghrib' },
  { key: 'isha', bn: 'ইশা', apiKey: 'Isha' },
];

const STATUS_STYLE: Record<PrayerStatus, { label: string; cls: string }> = {
  pending: { label: 'বাকি', cls: 'border-[#D2DDD8] opacity-80' },
  done: { label: 'আদায় ✓', cls: 'bg-[#0E5A45] text-white border-[#0E5A45]' },
  qaza: { label: 'কাযা', cls: 'bg-[#FDF3E7] text-[#7A4404] border-[#E0B074]' },
  missed: { label: 'মিস', cls: 'bg-[#FDECEC] text-[#8F1D1D] border-[#E5A3A3]' },
};

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function calculateQibla(latitude: number, longitude: number): number {
  const kaabaLat = KAABA_LAT * (Math.PI / 180);
  const kaabaLng = KAABA_LNG * (Math.PI / 180);
  const userLat = latitude * (Math.PI / 180);
  const userLng = longitude * (Math.PI / 180);
  const y = Math.sin(kaabaLng - userLng);
  const x = Math.cos(userLat) * Math.tan(kaabaLat) - Math.sin(userLat) * Math.cos(kaabaLng - userLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function calculateDistanceKm(lat1: number, lon1: number): number {
  const R = 6371;
  const dLat = ((KAABA_LAT - lat1) * Math.PI) / 180;
  const dLon = ((KAABA_LNG - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((KAABA_LAT * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function SalahQiblaView({
  darkMode,
  prayers,
  onCyclePrayer,
  onSetPrayerStatus,
  qaza,
  onNotify,
}: SalahQiblaViewProps) {
  const todayKey = getLocalDateKey(useNow());
  // null = follow today (rolls over at midnight); a past date is kept until the user returns to today.
  const [picked, setPicked] = useState<string | null>(null);
  const selectedKey = picked && picked < todayKey ? picked : todayKey;
  const setSelectedKey = (k: string) => setPicked(k >= todayKey ? null : k);
  const isToday = selectedKey === todayKey;
  const shiftSelected = (delta: number) => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    const next = getLocalDateKey(new Date(y, m - 1, d + delta));
    if (next <= todayKey) setSelectedKey(next);
  };
  const selectedDate = (() => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  })();
  const cyclePrayerOnSelected = (prayer: PrayerName) => {
    if (isToday) return onCyclePrayer(prayer);
    const order: PrayerStatus[] = ['pending', 'done', 'qaza', 'missed'];
    const cur = (prayers[selectedKey] || {})[prayer] || 'pending';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    onSetPrayerStatus(selectedKey, prayer, next === 'pending' ? 'done' : next);
  };
  const todayPrayers: PrayerDay = prayers[selectedKey] || {
    fajr: 'pending',
    dhuhr: 'pending',
    asr: 'pending',
    maghrib: 'pending',
    isha: 'pending',
  };

  const [prefs, setPrefs] = useState<PrayerPrefsInput & { name: string }>(() => {
    try {
      const saved = localStorage.getItem('taskeen_prayer_prefs_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: 'ঢাকা',
      lat: 23.8103,
      lng: 90.4125,
      tz: 6,
      method: 'Karachi',
      madhab: 'Hanafi',
    };
  });

  const updatePrefs = (next: typeof prefs) => {
    setPrefs(next);
    try {
      localStorage.setItem('taskeen_prayer_prefs_v1', JSON.stringify(next));
    } catch {}
  };

  const prayerTimes = useMemo(
    () => computePrayerTimesForPrefs(selectedDate, prefs),
    [prefs, selectedKey]
  );

  const qiblaAngle = useMemo(() => calculateQibla(prefs.lat, prefs.lng), [prefs.lat, prefs.lng]);
  const distanceKm = useMemo(() => calculateDistanceKm(prefs.lat, prefs.lng), [prefs.lat, prefs.lng]);

  const heatmapWeeks = useMemo(() => {
    const days: { date: string; count: number }[] = [];
    const today = new Date();
    for (let i = 111; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getLocalDateKey(d);
      const day = prayers[key];
      const count = day ? PRAYER_LABELS.filter((p) => day[p.key] === 'done').length : 0;
      days.push({ date: key, count });
    }
    const weeks: { date: string; count: number }[][] = [];
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
    return weeks;
  }, [prayers]);

  const [subTab, setSubTab] = useState<'today' | 'qaza' | 'month'>('today');

  const q = qaza.state;
  const totalQaza = totalOwed(q);
  const pace = estimate(q, new Date());
  const pct = progressPct(q);
  const series = lastDays(q.log, new Date(), 30);
  const maxPaid = Math.max(1, ...series.map((d) => d.paid));
  const waitingImport = pendingImports(q, prayers).length;
  const bnNum = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
  const finishDate = pace.days && pace.days > 0 ? new Date(Date.now() + pace.days * 86400000).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const cardCls = darkMode ? 'ts-card border' : 'ts-card border';

  return (
    <div className="p-6 max-w-6xl mx-auto w-full space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="ts-bento-card p-2 flex flex-wrap gap-2">
        {[
          { id: 'today', label: 'আজকের নামাজ ও কিবলা', icon: <Compass className="w-4 h-4" /> },
          { id: 'qaza', label: `কাযা নামাজ ম্যানেজার (${totalQaza})`, icon: <History className="w-4 h-4" /> },
          { id: 'month', label: 'মাসিক নামাজ-ছক', icon: <CalendarDays className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              subTab === t.id ? 'bg-[#0E5A45] text-white' : 'hover:bg-[#0E5A45]/10'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {subTab === 'month' && <PrayerMonthGrid prayers={prayers} onSet={onSetPrayerStatus} />}

      {subTab === 'qaza' && (
        <div className="space-y-5">
          <div className="ts-bento-card ts-card-accent-left p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif-bn font-bold text-xl">কাযা (Qaza) নামাজ ম্যানেজার</h2>
                <p className="text-xs ts-muted-text mt-1">জমে থাকা কাযার হিসাব রাখুন; “আদায় ✓” চাপলে সংখ্যা কমে এবং আজকের আদায় লগে যোগ হয়।</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="ts-stat-pill text-center">
                  <div className="text-[11px] ts-muted-text">মোট বাকি</div>
                  <div className="font-mono-code font-bold text-xl ts-accent-text">{bnNum(totalQaza)} ওয়াক্ত</div>
                </div>
                <div className="ts-stat-pill text-center">
                  <div className="text-[11px] ts-muted-text">আদায় হয়েছে (লগ)</div>
                  <div className="font-mono-code font-bold text-xl">{bnNum(q.paidTotal)}</div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs"><span>অগ্রগতি</span><span className="font-mono-code">{bnNum(pct)}%</span></div>
              <div className="ts-progress"><div className="ts-progress-fill" style={{ width: `${pct}%` }} /></div>
              <p className="text-xs ts-muted-text">
                {totalQaza === 0
                  ? 'আলহামদুলিল্লাহ, এখন কোনো কাযা বাকি নেই।'
                  : pace.days
                  ? `${pace.basis === 'recent' ? `গত ১৪ দিনের গড় (দিনে ${pace.perDay.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} ওয়াক্ত)` : `দৈনিক লক্ষ্য (${bnNum(q.goal)} ওয়াক্ত)`} ধরলে আনুমানিক ${bnNum(pace.days)} দিন, অর্থাৎ ${finishDate} নাগাদ।`
                  : ''}
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold mb-1.5">গত ৩০ দিনের আদায়</div>
              <div className="flex items-end gap-[3px] h-16" role="img" aria-label="গত ৩০ দিনের কাযা আদায়ের বার-গ্রাফ">
                {series.map((d) => (
                  <div key={d.date} title={`${d.date}: ${d.paid} ওয়াক্ত`} className="flex-1 flex items-end h-full">
                    <div className={`w-full rounded-sm ${d.paid ? 'bg-[#0E5A45]' : 'bg-[#D2DDD8]/60'}`} style={{ height: d.paid ? `${Math.max(12, (d.paid / maxPaid) * 100)}%` : '4%' }} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {waitingImport > 0 && (
            <div className="ts-bento-card ts-card-gold-left p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold">নামাজ-ছকে “কাযা” বা “মিস” চিহ্নিত {bnNum(waitingImport)} ওয়াক্ত এখনো কাযা তালিকায় নেই।</div>
                <div className="ts-muted-text">যোগ করলে সংশ্লিষ্ট ওয়াক্তের সংখ্যা বাড়বে। একই ওয়াক্ত দ্বিতীয়বার যোগ হবে না। যোগের পর ছকে অবস্থা বদলালে সংখ্যা নিজে বদলাবে না; ভুল হলে নিচে ম্যানুয়ালি ঠিক করুন।</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const r = importFromTracker(q, prayers);
                  qaza.update(() => r.state);
                  onNotify(`${bnNum(r.added)} ওয়াক্ত কাযা তালিকায় যোগ হয়েছে।`);
                }}
                className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white font-semibold"
              >তালিকায় যোগ করুন</button>
            </div>
          )}

          <div className="ts-bento-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold">প্রতিদিন অতিরিক্ত কত ওয়াক্ত কাযা আদায় করতে চান?</span>
            <div className="flex items-center gap-2">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => qaza.update((s) => ({ ...s, goal: g }))}
                  className={`px-3 py-1.5 rounded-xl font-semibold ${q.goal === g ? 'bg-[#0E5A45] text-white' : 'ts-subsurface'}`}
                >দৈনিক {bnNum(g)} ওয়াক্ত</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QAZA_KEYS.map((k) => {
              const label = QAZA_LABEL_BN[k];
              return (
                <div key={k} className="ts-bento-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif-bn font-bold text-lg">{label}</h3>
                    <span className="font-mono-code text-2xl font-bold ts-accent-text">{bnNum(q.counts[k])}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={q.counts[k] <= 0}
                      onClick={() => {
                        qaza.update((s) => payOne(s, k, getLocalDateKey()));
                        onNotify(`মাশাআল্লাহ! ১ ওয়াক্ত ${label} কাযা আদায় হয়েছে।`);
                      }}
                      className="flex-1 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
                    ><CheckCircle2 className="w-3.5 h-3.5" /> ১ ওয়াক্ত আদায় ✓</button>
                    <button type="button" onClick={() => qaza.update((s) => adjust(s, k, 1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10" title="১ যোগ করুন (লগে নয়)" aria-label={`${label} ১ যোগ করুন`}><Plus className="w-4 h-4" /></button>
                    <button type="button" onClick={() => qaza.update((s) => adjust(s, k, -1))} className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10" title="১ কমান (লগে নয়)" aria-label={`${label} ১ কমান`}><Minus className="w-4 h-4" /></button>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#D2DDD8]/50">
                    <span className="ts-muted-text">সরাসরি সংখ্যা সেট করুন:</span>
                    <input
                      type="number"
                      min={0}
                      value={q.counts[k]}
                      onChange={(e) => qaza.update((s) => adjust(s, k, Math.max(0, Number(e.target.value) || 0) - s.counts[k]))}
                      className="w-20 px-2 py-1 rounded-lg border border-[#D2DDD8] bg-transparent font-mono-code text-right"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'today' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Salah Tracker + Heatmap */}
      <div className="lg:col-span-8 space-y-6">
        <div className={`p-6 rounded-2xl border ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-serif-bn font-bold text-xl">৫ ওয়াক্ত নামাজ ট্র্যাকার ও সময়সূচি</h2>
              <p className="text-xs opacity-70">প্রতিটি ওয়াক্তে ক্লিক করে আদায়, কাযা বা মিস লগ করুন। ভুলে গেলে আগের দিনও বেছে নিয়ে ঠিক করা যায়।</p>
            </div>
            <span className="text-xs opacity-75 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> ১০০% অফলাইন ইঞ্জিন ✓ ({prefs.name})
            </span>
          </div>

          <div className="flex flex-wrap gap-2 mb-4 text-xs">
            <select
              value={prefs.method}
              onChange={(e) => updatePrefs({ ...prefs, method: e.target.value as CalculationMethod })}
              className="px-2.5 py-1.5 rounded-lg border border-[#D2DDD8] bg-transparent"
            >
              <option value="Karachi">পদ্ধতি: করাচি (বাংলাদেশ)</option>
              <option value="MWL">পদ্ধতি: MWL</option>
              <option value="Makkah">পদ্ধতি: উম্মুল কুরা (মক্কা)</option>
              <option value="ISNA">পদ্ধতি: ISNA</option>
              <option value="Egypt">পদ্ধতি: মিশর</option>
            </select>
            <select
              value={prefs.madhab}
              onChange={(e) => updatePrefs({ ...prefs, madhab: e.target.value as AsrMadhab })}
              className="px-2.5 py-1.5 rounded-lg border border-[#D2DDD8] bg-transparent"
            >
              <option value="Hanafi">আসর: হানাফী</option>
              <option value="Shafi">আসর: শাফেয়ী / জমহুর</option>
            </select>
          </div>

          {prefs.tz === 6 && prefs.name in IFB_DIVISION_OFFSET_MIN && (
            <label className="flex items-center gap-2 mb-3 text-xs">
              <input
                type="checkbox"
                checked={prefs.useIfb !== false}
                onChange={(e) => updatePrefs({ ...prefs, useIfb: e.target.checked })}
              />
              <span>
                ইসলামিক ফাউন্ডেশনের পদ্ধতি (ঢাকার সময় ± বিভাগীয় মিনিট: {(IFB_DIVISION_OFFSET_MIN[prefs.name] > 0 ? '+' : '') + IFB_DIVISION_OFFSET_MIN[prefs.name]})
              </span>
            </label>
          )}

          <details className="mb-4 text-xs">
            <summary className="cursor-pointer opacity-80">ওয়াক্তভিত্তিক মিনিট সামঞ্জস্য (সতর্কতা বা স্থানীয় মসজিদের সাথে মেলাতে)</summary>
            <div className="grid grid-cols-5 gap-2 mt-2">
              {(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as WaqtKey[]).map((k) => (
                <label key={k} className="space-y-1 text-center">
                  <span className="block opacity-75">{WAQT_BN[k]}</span>
                  <input
                    type="number"
                    min={-30}
                    max={30}
                    value={prefs.offsets?.[k] ?? DEFAULT_WAQT_OFFSETS[k] ?? 0}
                    onChange={(e) => {
                      const v = Math.max(-30, Math.min(30, Math.round(Number(e.target.value) || 0)));
                      updatePrefs({ ...prefs, offsets: { ...(prefs.offsets || {}), [k]: v } });
                    }}
                    className="w-full px-1.5 py-1 rounded-lg border border-[#D2DDD8] bg-transparent text-center"
                  />
                </label>
              ))}
            </div>
            <p className="mt-1 opacity-60">মিনিট (+ দেরিতে, − আগে)। সেহরি/ইফতারও ফজর/মাগরিবের সাথে সরবে। নোট: মাগরিব (ও ইফতার) ডিফল্টে +৩ মিনিট সতর্কতাসহ দেখানো হয়, কারণ ইসলামিক ফাউন্ডেশনের সূচিতে মাগরিব সূর্যাস্তের কয়েক মিনিট পরে ধরা হয়। চাইলে এখানে বদলাতে পারেন (০ দিলে সতর্কতা থাকবে না)।</p>
          </details>

          <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
            <button
              type="button"
              aria-label="আগের দিন"
              onClick={() => shiftSelected(-1)}
              className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10"
            >
              ‹
            </button>
            <span className="px-3 py-1.5 rounded-xl bg-[#0E5A45]/10 font-bold min-w-[170px] text-center">
              {isToday ? 'আজ · ' : ''}
              {selectedDate.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long' })}
            </span>
            <button
              type="button"
              aria-label="পরের দিন"
              disabled={isToday}
              onClick={() => shiftSelected(1)}
              className="p-2 rounded-xl border border-[#D2DDD8] hover:bg-[#0E5A45]/10 disabled:opacity-30"
            >
              ›
            </button>
            <input
              type="date"
              value={selectedKey}
              max={todayKey}
              onChange={(e) => e.target.value && e.target.value <= todayKey && setSelectedKey(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[#D2DDD8] bg-transparent"
              aria-label="তারিখ বেছে নিন"
            />
            {PRAYER_LABELS.some((p) => todayPrayers[p.key] === 'pending') && (
              <button
                type="button"
                onClick={() => PRAYER_LABELS.forEach((p) => todayPrayers[p.key] === 'pending' && onSetPrayerStatus(selectedKey, p.key, 'done'))}
                className="px-3 py-1.5 rounded-xl border border-[#0E5A45] text-[#0E5A45] font-semibold hover:bg-[#0E5A45]/10"
              >
                বাকি সব আদায় চিহ্নিত করুন
              </button>
            )}
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedKey(todayKey)}
                className="px-3 py-1.5 rounded-xl bg-[#0E5A45] text-white font-semibold"
              >
                আজকে ফিরুন
              </button>
            )}
          </div>
          {!isToday && (
            <p className="mb-3 text-xs opacity-75">
              আপনি আগের দিন সম্পাদনা করছেন। ওয়াক্তের সময় ওই দিনের হিসাবে দেখানো হচ্ছে।
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {PRAYER_LABELS.map((p) => {
              const st = todayPrayers[p.key];
              const style = STATUS_STYLE[st];
              return (
                <button
                  key={p.key}
                  onClick={() => cyclePrayerOnSelected(p.key)}
                  className={`p-4 rounded-xl border text-left transition-all ${style.cls}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif-bn font-bold text-base">{p.bn}</span>
                    <span className="text-xs font-semibold">{style.label}</span>
                  </div>
                  <div className="text-xs font-mono-code opacity-80 mt-2">
                    {prayerTimes[p.apiKey]}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[#DCE3E0] grid grid-cols-3 gap-3 text-xs text-center">
            <div className="p-2.5 rounded-xl bg-[#0E5A45]/10">
              <span className="opacity-70 block">সেহরি শেষ</span>
              <strong className="font-mono-code text-sm">{prayerTimes.SehriEnd}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0E5A45]/10">
              <span className="opacity-70 block">সূর্যোদয়</span>
              <strong className="font-mono-code text-sm">{prayerTimes.Sunrise}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FDF3E7] text-[#7A4404]">
              <span className="opacity-75 block">ইফতার</span>
              <strong className="font-mono-code text-sm">{prayerTimes.Iftar}</strong>
            </div>
          </div>
        </div>

        <div className={`p-6 rounded-2xl border ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-serif-bn font-bold text-base">১৬ সপ্তাহের নামাজ ধারাবাহিকতা হিটম্যাপ</h3>
            <span className="text-xs opacity-65">প্রতি ঘর = ১ দিন · ঘরে ক্লিক করে ওই দিন ঠিক করুন</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto py-2">
            {heatmapWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1.5">
                {week.map((day) => {
                  const bg =
                    day.count === 5
                      ? 'bg-[#0E5A45]'
                      : day.count >= 3
                      ? 'bg-[#3A9679]'
                      : day.count >= 1
                      ? 'bg-[#A7D0C2]'
                      : darkMode
                      ? 'bg-[#1D2D27]'
                      : 'bg-[#E9EFEC]';
                  return (
                    <button
                      type="button"
                      key={day.date}
                      title={`${day.date}: ${day.count}/5 — ক্লিক করে এই দিন সম্পাদনা করুন`}
                      onClick={() => {
                        setSelectedKey(day.date);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-4 h-4 rounded-sm ${bg} ${day.date === selectedKey ? 'ring-2 ring-[#7A4404]' : ''}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Qibla Compass */}
      <div className={`lg:col-span-4 p-6 rounded-2xl border flex flex-col items-center justify-between gap-4 ${cardCls}`}>
        <div className="w-full flex items-center justify-between">
          <h2 className="font-serif-bn font-bold text-lg flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#0E5A45]" /> কিবলা কম্পাস
          </h2>
        </div>

        <div className="relative w-52 h-52 flex items-center justify-center">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
            <circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
            <text x="100" y="22" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="bold">N</text>
            <text x="182" y="104" textAnchor="middle" fill="currentColor" fontSize="12" opacity="0.6">E</text>
            <text x="100" y="188" textAnchor="middle" fill="currentColor" fontSize="12" opacity="0.6">S</text>
            <text x="18" y="104" textAnchor="middle" fill="currentColor" fontSize="12" opacity="0.6">W</text>
            <g transform={`rotate(${qiblaAngle} 100 100)`}>
              <polygon points="100,26 108,100 100,114 92,100" fill="#0E5A45" />
              <circle cx="100" cy="100" r="7" fill="#B4690E" />
            </g>
          </svg>
        </div>

        <div className="text-center space-y-1">
          <div className="font-mono-code text-2xl font-bold text-[#0E5A45]">{qiblaAngle.toFixed(1)}°</div>
          <p className="text-xs opacity-75">
            {prefs.name} থেকে কাবা শরীফ ({distanceKm.toLocaleString('en-US')} কি.মি.)
          </p>
        </div>

        <div className="w-full space-y-2 text-xs">
          <select
            value={prefs.name}
            onChange={(e) => {
              const city = CITY_PRESETS.find((c) => c.name === e.target.value);
              if (city) updatePrefs({ ...prefs, name: city.name, lat: city.lat, lng: city.lng, tz: city.tz });
            }}
            className="w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent"
          >
            {CITY_PRESETS.map((c) => (
              <option key={c.name} value={c.name}>শহর: {c.name}</option>
            ))}
          </select>
          <label className="block space-y-1">
            <span className="opacity-75">হিজরি তারিখ সমন্বয় (চাঁদ দেখা অনুযায়ী)</span>
            <select
              defaultValue={getHijriOffset()}
              onChange={(e) => {
                setHijriOffset(Number(e.target.value));
                onNotify('হিজরি তারিখ সমন্বয় সেভ হয়েছে — অন্য পাতায় গেলে সব জায়গায় আপডেট হবে');
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent"
            >
              <option value={-2}>২ দিন পিছিয়ে</option>
              <option value={-1}>১ দিন পিছিয়ে (বাংলাদেশ — ডিফল্ট)</option>
              <option value={0}>সৌদি (উম্মুল কুরা) অনুযায়ী</option>
              <option value={1}>১ দিন এগিয়ে</option>
              <option value={2}>২ দিন এগিয়ে</option>
            </select>
            <span className="block text-[10px] opacity-65">
              নোট: তারিখ আনুমানিক। বাংলাদেশে চাঁদ দেখা কমিটির ঘোষণা অনুযায়ী রমজান, ঈদ ও ১৫ শাবান নির্ধারিত হয়, তাই ঘোষণার পর এখান থেকে ঠিক করে নিন।
            </span>
          </label>
          <button
            onClick={() => {
              if (!navigator.geolocation) {
                onNotify('লোকেশন সার্ভিস পাওয়া যায়নি');
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  const tz = -new Date().getTimezoneOffset() / 60;
                  updatePrefs({ ...prefs, name: 'বর্তমান অবস্থান', lat: pos.coords.latitude, lng: pos.coords.longitude, tz });
                  onNotify('আপনার লোকেশন অনুযায়ী নামাজ ও কিবলা আপডেট হয়েছে');
                },
                () => onNotify('লোকেশন অনুমতি পাওয়া যায়নি')
              );
            }}
            className="w-full py-2.5 rounded-xl border border-[#0E5A45] text-[#0A4736] font-semibold flex items-center justify-center gap-1.5"
          >
            <MapPin className="w-4 h-4" /> আমার লোকেশন নিন
          </button>
        </div>
      </div>
    </div>
      )}
    </div>
  );
}
