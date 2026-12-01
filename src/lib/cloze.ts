/** Fill-in-the-blank practice for Arabic texts: hides some words, harder as the card matures. Pure functions. */

// A "word" worth hiding contains at least one Arabic letter (not just a verse mark or punctuation).
const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3]/;
export const MIN_MASKABLE = 4; // shorter texts are practised whole

export interface Token { text: string; maskable: boolean }

export function tokenize(arabic: string): Token[] {
  return arabic.split(/\s+/).filter(Boolean).map((text) => ({ text, maskable: LETTER.test(text) }));
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Share of words hidden for a card that has been answered correctly `reps` times in a row. */
export function clozeRatio(reps: number): number {
  return [0.3, 0.45, 0.6, 0.75][Math.max(0, reps)] ?? 1;
}

/**
 * Indices of tokens to hide. `null` means "not suited for cloze here" (text too short, or the ratio has
 * reached 1 — the learner is now asked for the whole text).
 */
export function maskIndices(tokens: Token[], ratio: number, seed: string): Set<number> | null {
  const idx = tokens.map((t, i) => (t.maskable ? i : -1)).filter((i) => i >= 0);
  if (idx.length < MIN_MASKABLE || ratio >= 1) return null;
  const want = Math.min(idx.length - 1, Math.max(1, Math.round(idx.length * ratio)));
  const rand = rng(hash(seed));
  const pool = [...idx];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return new Set(pool.slice(0, want));
}

/** Length hint for a blank: roughly the letter count, bounded so blanks stay tidy. */
export function blankWidth(word: string): number {
  const n = [...word].filter((ch) => LETTER.test(ch)).length;
  return Math.max(2, Math.min(8, n));
}
