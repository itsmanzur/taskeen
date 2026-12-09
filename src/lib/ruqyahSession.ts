import type { RuqyahItem, RuqyahSectionId } from './ruqyah';

/** রুকইয়াহ গাইডেড সেশনের বিশুদ্ধ লজিক (UI-মুক্ত, টেস্টযোগ্য)। শুধু ইতোমধ্যে-অনুমোদিত (publishedItems) আইটেম দেওয়া হয়। */
export type PresetId = RuqyahSectionId | 'all';
export interface Preset { id: PresetId; title_bn: string; hint_bn: string }

export const SESSION_PRESETS: Preset[] = [
  { id: 'core', title_bn: 'মূল কুরআনি রুকইয়াহ', hint_bn: 'ফাতিহা, আয়াতুল কুরসী, বাকারার শেষ আয়াত, তিন কুল' },
  { id: 'masnun', title_bn: 'মাসনূন দোয়া ও আশ্রয়', hint_bn: 'নবী ﷺ-এর শেখানো দোয়া' },
  { id: 'eye', title_bn: 'বদনজর', hint_bn: 'বদনজর থেকে সুরক্ষার দোয়া' },
  { id: 'home', title_bn: 'ঘরের হেফাজত', hint_bn: 'ঘর ও আযানসংক্রান্ত আমল' },
  { id: 'ikhtilaf', title_bn: 'মতভেদপূর্ণ আয়াত', hint_bn: 'আলিমদের মধ্যে মতভেদ আছে — চিহ্নসহ' },
  { id: 'all', title_bn: 'সব (মতভেদপূর্ণ বাদে)', hint_bn: 'সব বিভাগ একসাথে' },
];

/** পড়ার মতো টেক্সট আছে এমন আইটেম নিয়ে ধাপ বানায়; 'all'-এ মতভেদপূর্ণ বিভাগ বাদ। */
export function buildSteps(items: RuqyahItem[], preset: PresetId): RuqyahItem[] {
  return items.filter((i) => i.arabic_uthmani.trim() !== '' && (preset === 'all' ? i.section !== 'ikhtilaf' : i.section === preset));
}

export const stepTarget = (it: RuqyahItem): number => Math.max(1, Math.floor(Number(it.recommended_count) || 1));

export interface SessionState { idx: number; counts: Record<string, number> }
export const startSession = (): SessionState => ({ idx: 0, counts: {} });

/** "পড়েছি" চাপ; লক্ষ্যসংখ্যার বেশি গোনা হয় না। */
export function tap(s: SessionState, step: RuqyahItem): SessionState {
  const c = s.counts[step.id] ?? 0;
  return { ...s, counts: { ...s.counts, [step.id]: Math.min(stepTarget(step), c + 1) } };
}
export const undo = (s: SessionState, step: RuqyahItem): SessionState => ({ ...s, counts: { ...s.counts, [step.id]: Math.max(0, (s.counts[step.id] ?? 0) - 1) } });
export const isDone = (s: SessionState, step: RuqyahItem) => (s.counts[step.id] ?? 0) >= stepTarget(step);
export const goNext = (s: SessionState, total: number): SessionState => ({ ...s, idx: Math.min(total, s.idx + 1) }); // idx === total → সমাপ্তি পর্দা
export const goPrev = (s: SessionState): SessionState => ({ ...s, idx: Math.max(0, s.idx - 1) });
export const isFinished = (s: SessionState, total: number) => total > 0 && s.idx >= total;

export function summary(s: SessionState, steps: RuqyahItem[]) {
  const done = steps.filter((x) => isDone(s, x)).length;
  const reads = steps.reduce((n, x) => n + (s.counts[x.id] ?? 0), 0);
  return { steps: steps.length, done, reads };
}

export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
