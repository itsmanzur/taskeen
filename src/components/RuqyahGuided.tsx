import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, Moon, Sun, Timer, X } from 'lucide-react';
import { isQuranicSource, QURAN_AUDIO_PENDING_MSG } from '../lib/quranAudio';
import { RuqyahItem, RUQYAH_FOOTER } from '../lib/ruqyah';
import {
  SESSION_PRESETS, PresetId, buildSteps, stepTarget, startSession, tap, undo, isDone, goNext, goPrev, isFinished, summary, fmtClock,
} from '../lib/ruqyahSession';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

/** গাইডেড সেশন (#২৫ ধাপ ৩): ধাপে ধাপে আরবি + অর্থ + সূত্র, "পড়েছি" গণনা, সেশন-টাইমার, শান্ত মোড। কিছু সংরক্ষণ হয় না (গোপনীয়)। */
export default function RuqyahGuided({ items, notify, onExit, initialPreset = '' }: { items: RuqyahItem[]; notify: (m: string) => void; onExit: () => void; initialPreset?: PresetId | '' }) {
  const [preset, setPreset] = useState<PresetId | ''>(initialPreset);
  const [state, setState] = useState(startSession());
  const [calm, setCalm] = useState(false);
  const [size, setSize] = useState(32);
  const [elapsed, setElapsed] = useState(0);
  const steps = useMemo(() => (preset ? buildSteps(items, preset) : []), [items, preset]);
  const running = preset !== '' && steps.length > 0 && !isFinished(state, steps.length);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const begin = (p: PresetId) => { setPreset(p); setState(startSession()); setElapsed(0); };

  if (!preset) {
    return (
      <div className="ts-bento-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif-bn font-bold text-lg">গাইডেড সেশন — কী পড়বেন?</h3>
          <button onClick={onExit} className="text-xs underline flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> ফিরুন</button>
        </div>
        <p className="text-xs opacity-80 leading-6">ধাপে ধাপে পড়ুন; প্রতিটি ধাপে আরবি, অর্থ ও সূত্র দেখাবে। আপনার পড়ার তথ্য কোথাও জমা হয় না।</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {SESSION_PRESETS.map((p) => {
            const n = buildSteps(items, p.id).length;
            return (
              <button key={p.id} disabled={n === 0} onClick={() => begin(p.id)}
                className="text-left p-3 rounded-xl border border-[#DCE3E0] hover:bg-[#0E5A45]/10 disabled:opacity-40">
                <div className="text-sm font-semibold flex justify-between"><span>{p.title_bn}</span><span className="text-xs opacity-70">{bn(n)}টি ধাপ</span></div>
                <div className="text-[11px] opacity-70 mt-0.5">{p.hint_bn}</div>
              </button>
            );
          })}
        </div>
        <p className="text-center text-xs opacity-80 pt-1" role="note">{RUQYAH_FOOTER}</p>
      </div>
    );
  }

  const shell = calm ? 'bg-[#0B1A16] text-[#E8F1EC] border-[#243832]' : 'ts-bento-card';

  if (isFinished(state, steps.length)) {
    const sm = summary(state, steps);
    return (
      <div className={`${shell} rounded-2xl border p-6 space-y-3 text-center`}>
        <h3 className="font-serif-bn font-bold text-xl">আল্লাহ কবুল করুন</h3>
        <p className="text-sm leading-7">{bn(sm.steps)}টি ধাপের মধ্যে {bn(sm.done)}টি পূর্ণ হয়েছে · মোট {bn(sm.reads)} বার পড়া · সময় {fmtClock(elapsed)}</p>
        <div className="flex justify-center gap-2 text-xs">
          <button onClick={() => begin(preset)} className="px-4 py-2 rounded-xl border border-current">আবার শুরু</button>
          <button onClick={() => setPreset('')} className="px-4 py-2 rounded-xl border border-current">অন্য সেশন</button>
          <button onClick={onExit} className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white">শেষ</button>
        </div>
        <p className="text-xs opacity-80 pt-1" role="note">{RUQYAH_FOOTER}</p>
      </div>
    );
  }

  const step = steps[state.idx];
  const target = stepTarget(step);
  const count = state.counts[step.id] ?? 0;
  const done = isDone(state, step);
  const quranic = isQuranicSource(step.primary_source) || step.sources.some((s) => s.book === 'আল-কুরআন');

  return (
    <div className={`${shell} rounded-2xl border p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold">ধাপ {bn(state.idx + 1)} / {bn(steps.length)}</span>
        <span className="flex items-center gap-1 font-mono-code opacity-80"><Timer className="w-3.5 h-3.5" /> {fmtClock(elapsed)}</span>
        <span className="flex items-center gap-1">
          <button aria-label="লেখা ছোট করুন" onClick={() => setSize((s) => Math.max(22, s - 4))} className="px-2 py-1 rounded-lg border border-current">A−</button>
          <button aria-label="লেখা বড় করুন" onClick={() => setSize((s) => Math.min(56, s + 4))} className="px-2 py-1 rounded-lg border border-current">A+</button>
          <button aria-pressed={calm} aria-label="শান্ত মোড" onClick={() => setCalm(!calm)} className="px-2 py-1 rounded-lg border border-current">{calm ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}</button>
          <button aria-label="সেশন বন্ধ করুন" onClick={() => setPreset('')} className="px-2 py-1 rounded-lg border border-current"><X className="w-3.5 h-3.5" /></button>
        </span>
      </div>

      <div className="h-1.5 rounded-full bg-black/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={state.idx}>
        <div className="h-full bg-[#0E5A45]" style={{ width: `${(state.idx / steps.length) * 100}%` }} />
      </div>

      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-serif-bn font-bold text-lg">{step.title_bn}</h3>
        {step.ikhtilaf_flag && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">মতভেদ আছে</span>}
      </div>

      <p className="font-arabic-amiri text-right leading-[2.2] whitespace-pre-line" lang="ar" style={{ fontSize: size }}>{step.arabic_uthmani}</p>
      {step.quran_extra && <p className="font-arabic-amiri text-right leading-[2.2]" lang="ar" style={{ fontSize: size }}>{step.quran_extra.arabic_uthmani}</p>}
      {step.bangla_pronunciation && <p className="text-sm leading-7 opacity-90 whitespace-pre-line">{step.bangla_pronunciation}</p>}
      {step.bangla_meaning && <p className="text-sm leading-7 whitespace-pre-line">{step.bangla_meaning}</p>}
      {step.how_bn && <p className="text-xs leading-6 opacity-85"><strong>কীভাবে:</strong> {step.how_bn}</p>}
      {step.scholar_note && <p className="text-xs rounded-lg bg-black/10 p-2 leading-6">{step.scholar_note}</p>}
      <p className="text-[11px] opacity-75">সূত্র: {step.sources.length ? step.sources.map((s) => `${s.book} ${s.number} (${s.grade})`).join(' · ') : `${step.primary_source}${step.hadith_grade ? ` — ${step.hadith_grade}` : ''}`}</p>
      {quranic && <button onClick={() => notify(QURAN_AUDIO_PENDING_MSG)} className="text-[11px] underline opacity-80">তিলাওয়াত শুনুন</button>}

      <div className="flex items-center justify-center gap-3 py-1">
        <button aria-label="একবার কম" onClick={() => setState(undo(state, step))} className="p-2 rounded-full border border-current"><Minus className="w-4 h-4" /></button>
        <button onClick={() => setState(tap(state, step))} className={`px-6 py-3 rounded-2xl text-sm font-semibold ${done ? 'bg-[#0A4736] text-white' : 'bg-[#0E5A45] text-white'}`}>
          পড়েছি · {bn(count)} / {bn(target)}
        </button>
        <button aria-label="একবার বাড়ান" onClick={() => setState(tap(state, step))} className="p-2 rounded-full border border-current"><Plus className="w-4 h-4" /></button>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-current/20">
        <button disabled={state.idx === 0} onClick={() => setState(goPrev(state))} className="px-4 py-2 rounded-xl border border-current text-xs flex items-center gap-1 disabled:opacity-40"><ArrowLeft className="w-4 h-4" /> আগের</button>
        <button onClick={() => setState(goNext(state, steps.length))} className={`px-4 py-2 rounded-xl text-xs flex items-center gap-1 ${done ? 'bg-[#0E5A45] text-white' : 'border border-current'}`}>
          {state.idx === steps.length - 1 ? 'শেষ করুন' : 'পরের'} <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      <p className="text-center text-xs opacity-80" role="note">{RUQYAH_FOOTER}</p>
    </div>
  );
}
