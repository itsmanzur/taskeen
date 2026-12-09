import { useMemo, useState } from 'react';
import { ShieldCheck, AlertTriangle, ChevronDown } from 'lucide-react';
import { TaskeenItem } from '../types';
import RuqyahGuided from './RuqyahGuided';
import { RuqyahRoutineApi } from '../hooks/useRuqyahRoutine';
import { RuqyahNotesApi } from '../hooks/useRuqyahNotes';
import RuqyahNotes from './RuqyahNotes';
import { posterItems } from '../lib/ruqyahPoster';
import { exportRuqyahBooklet } from '../lib/ruqyahBookletExport';
import { SLOTS, slotClock, slotMinutes } from '../lib/ruqyahRoutine';
import { computePrayerTimesForPrefs, PrayerPrefsInput } from '../lib/prayerTimes';
import { isQuranicSource, QURAN_AUDIO_PENDING_MSG } from '../lib/quranAudio';
import {
  RUQYAH_SECTIONS, RUQYAH_FOOTER, RUQYAH_DEFAULT_RECITER, publishedItems, publishedPages, sectionItems,
  RuqyahItem, RuqyahSectionId,
} from '../lib/ruqyah';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

/** রুকইয়াহ শারইয়াহ হাব (#২৫, ধাপ ২): আলিম-অনুমোদিত কনটেন্ট দেখায়; অনুমোদনহীন কিছুই আসে না (lib/ruqyah.ts গেট)। */
export default function RuqyahView({ entries, notify, routine, notes, onOpenPoster, onOpenDiary }: { entries: TaskeenItem[]; notify: (m: string) => void; routine: RuqyahRoutineApi; notes: RuqyahNotesApi; onOpenPoster?: (title: string, items: TaskeenItem[], note?: string) => void; onOpenDiary?: () => void }) {
  const items = useMemo(() => publishedItems(undefined, entries), [entries]);
  const pages = useMemo(() => publishedPages(), []);
  const sections = RUQYAH_SECTIONS.filter((s) => sectionItems(s.id, items).length > 0);
  const [active, setActive] = useState<RuqyahSectionId | ''>('');
  const current = (active || sections[0]?.id || 'core') as RuqyahSectionId;
  const list = sectionItems(current, items);
  const intro = pages.find((p) => p.id === 'ruq-page-what');
  const guides = pages.filter((p) => p.id !== 'ruq-page-what');
  const [openPage, setOpenPage] = useState<string>('');
  const [guided, setGuided] = useState(false);
  const [booklet, setBooklet] = useState(false);
  const downloadBooklet = async () => {
    setBooklet(true);
    try {
      const r = await exportRuqyahBooklet(entries);
      notify(r === 'saved' ? 'পুস্তিকা PDF সংরক্ষিত হয়েছে' : r === 'empty' ? 'পুস্তিকার জন্য অনুমোদিত কনটেন্ট নেই' : 'সংরক্ষণ বাতিল করা হয়েছে');
    } catch (e) { notify(`পুস্তিকা তৈরি করা যায়নি: ${String(e)}`); } finally { setBooklet(false); }
  };
  const times = useMemo(() => {
    let pp: PrayerPrefsInput = { name: 'ঢাকা', lat: 23.8103, lng: 90.4125, tz: 6, method: 'Karachi', madhab: 'Hanafi' };
    try { const saved = localStorage.getItem('taskeen_prayer_prefs_v1'); if (saved) pp = { ...pp, ...JSON.parse(saved) }; } catch { /* default */ }
    return computePrayerTimesForPrefs(new Date(), pp);
  }, []);

  if (guided) {
    return (
      <div className="p-6 max-w-3xl mx-auto w-full space-y-4 animate-view">
        <RuqyahGuided items={items} notify={notify} onExit={() => setGuided(false)} />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto w-full space-y-4 animate-view">
      <div className="ts-bento-card ts-card-accent-left p-5 space-y-3">
        <h2 className="font-serif-bn font-bold text-xl flex items-center gap-2"><ShieldCheck className="w-5 h-5" /> রুকইয়াহ শারইয়াহ</h2>
        {intro && <p className="text-sm leading-7">{intro.body_bn}</p>}
        <p className="text-[11px] opacity-70">
          শুধু কুরআন ও সহীহ হাদীসে প্রমাণিত দোয়া; প্রতিটির সূত্র নিচে দেখুন। ডিফল্ট কারী: {RUQYAH_DEFAULT_RECITER.name_bn} (পরে বদলানো যাবে)।
        </p>
        <button onClick={() => setGuided(true)} className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold">গাইডেড সেশন শুরু করুন</button>
        <button onClick={downloadBooklet} disabled={booklet} className="ml-2 px-4 py-2 rounded-xl border border-[#0E5A45] text-[#0A4736] text-xs font-semibold disabled:opacity-50">{booklet ? 'পুস্তিকা তৈরি হচ্ছে…' : 'প্রিন্টযোগ্য পুস্তিকা (PDF)'}</button>
      </div>

      {guides.length > 0 && (
        <div className="ts-bento-card p-3 space-y-1.5">
          {guides.map((g) => {
            const open = openPage === g.id;
            return (
              <div key={g.id} className="rounded-lg border border-transparent">
                <button onClick={() => setOpenPage(open ? '' : g.id)} aria-expanded={open}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-left hover:bg-black/5 rounded-lg">
                  <span className="flex items-center gap-2">{g.id === 'ruq-page-redflags' && <AlertTriangle className="w-4 h-4" />}{g.title_bn}</span>
                  <ChevronDown className={`w-4 h-4 transition ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="px-3 pb-3 space-y-2">
                    <p className="text-sm leading-7">{g.body_bn}</p>
                    {g.sources.length > 0 && (
                      <p className="text-[11px] opacity-75">সূত্র: {g.sources.map((s) => `${s.book} ${s.number}`).join(' · ')}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="ts-bento-card p-4 space-y-2">
        <h3 className="font-serif-bn font-bold text-sm">হিফাযতের নিয়মিত রিমাইন্ডার (ঐচ্ছিক)</h3>
        <p className="text-[11px] opacity-75 leading-5">নিঃশব্দ নোটিফিকেশন; ওয়াক্ত-অনুযায়ী প্রতিদিন একবার। কোনো পড়ার তথ্য জমা হয় না।</p>
        {SLOTS.map((sl) => {
          const p = routine.prefs[sl.id];
          const m = slotMinutes(times, sl.id, p.offset);
          return (
            <div key={sl.id} className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-2 min-w-[9rem] font-semibold">
                <input type="checkbox" checked={p.enabled} onChange={(e) => routine.setPrefs({ ...routine.prefs, [sl.id]: { ...p, enabled: e.target.checked } })} /> {sl.title_bn}
              </label>
              <select disabled={!p.enabled} value={p.offset} aria-label={sl.title_bn + ' — সময়'} onChange={(e) => routine.setPrefs({ ...routine.prefs, [sl.id]: { ...p, offset: Number(e.target.value) } })} className="px-2 py-1 rounded border bg-transparent">
                {sl.offsets.map((o) => <option key={o} value={o}>{sl.anchor_bn} {bn(o)} মিনিট পর</option>)}
              </select>
              {m !== null && <span className="opacity-70 font-mono-code">আজ ≈ {slotClock(m)}</span>}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 ts-bento-card p-3 space-y-1.5 self-start">
          {sections.map((s) => {
            const on = current === s.id;
            return (
              <button key={s.id} onClick={() => setActive(s.id)} aria-pressed={on}
                className={`w-full text-left px-3 py-2 rounded-lg border transition ${on ? 'bg-[#0E5A45] text-white border-[#0E5A45]' : 'border-transparent hover:bg-black/5'}`}>
                <span className="flex justify-between items-center text-sm font-semibold">
                  <span>{s.title_bn}</span><span className="text-xs opacity-75">{bn(sectionItems(s.id, items).length)}টি</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-3">
          {onOpenPoster && posterItems(list).length > 0 && (
            <div className="flex justify-end">
              <button onClick={() => onOpenPoster(`রুকইয়াহ — ${sections.find((x) => x.id === current)?.title_bn || ''}`, posterItems(list), RUQYAH_FOOTER)} className="text-xs underline opacity-85">এই বিভাগের পোস্টার / PDF</button>
            </div>
          )}
          {list.map((it) => <ItemCard key={it.id} it={it} notify={notify} onPoster={onOpenPoster ? () => onOpenPoster(it.title_bn, posterItems([it]), RUQYAH_FOOTER) : undefined} />)}
          {list.length === 0 && <div className="ts-bento-card p-5 text-sm opacity-80">এই বিভাগে এখনো অনুমোদিত কনটেন্ট নেই।</div>}
        </div>
      </div>

      <RuqyahNotes api={notes} notify={notify} onOpenDiary={onOpenDiary} />

      <p className="text-center text-xs opacity-80 pt-2" role="note">{RUQYAH_FOOTER}</p>
    </div>
  );
}

function ItemCard({ it, notify, onPoster }: { it: RuqyahItem; notify: (m: string) => void; onPoster?: () => void }) {
  const [openSrc, setOpenSrc] = useState(false);
  const quranic = isQuranicSource(it.primary_source) || it.sources.some((s) => s.book === 'আল-কুরআন');
  return (
    <article className="ts-bento-card p-4 space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-serif-bn font-bold text-base">{it.title_bn}</h3>
        {it.ikhtilaf_flag && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300" title="এ বিষয়ে আলিমদের মধ্যে মতভেদ আছে">মতভেদ আছে</span>
        )}
      </header>

      {it.arabic_uthmani && <p className="font-arabic-amiri text-2xl text-right whitespace-pre-line" lang="ar">{it.arabic_uthmani}</p>}
      {it.bangla_meaning && <p className="text-sm leading-7 whitespace-pre-line">{it.bangla_meaning}</p>}
      {it.how_bn && <p className="text-xs leading-6 opacity-85"><strong>কীভাবে:</strong> {it.how_bn}</p>}
      {it.recommended_count ? <p className="text-xs opacity-75">সংখ্যা: {bn(Number(it.recommended_count))} বার</p> : null}
      {it.scholar_note && <p className="text-xs rounded-lg bg-black/5 p-2 leading-6">{it.scholar_note}</p>}

      <div className="flex flex-wrap items-center gap-3 text-[11px]">
        <button onClick={() => setOpenSrc(!openSrc)} aria-expanded={openSrc} className="underline opacity-80">সূত্র ও মান {openSrc ? '▲' : '▼'}</button>
        {quranic && it.arabic_uthmani && (
          <button onClick={() => notify(QURAN_AUDIO_PENDING_MSG)} className="underline opacity-80">তিলাওয়াত শুনুন</button>
        )}
        {onPoster && it.arabic_uthmani.trim() && <button onClick={onPoster} className="underline opacity-80">পোস্টার / PDF</button>}
      </div>
      {openSrc && (
        <ul className="text-[11px] space-y-1 opacity-85">
          {it.sources.length === 0 && <li>{it.primary_source}{it.hadith_grade ? ` — ${it.hadith_grade}` : ''}</li>}
          {it.sources.map((s, i) => (
            <li key={i}><strong>{s.book} {s.number}</strong> — {s.grade}{s.note ? ` (${s.note})` : ''}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
