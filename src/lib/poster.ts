import { TaskeenItem } from '../types';

export type PosterTheme = 'ivory' | 'emerald' | 'night';
export const POSTER_W = 1240;
export const POSTER_H = 1754; // A4 at 150 dpi

interface Palette { bg: string; frame: string; title: string; arabic: string; body: string; meta: string; warn: string }
export const PALETTES: Record<PosterTheme, Palette> = {
  ivory: { bg: '#FBF8F1', frame: '#0E5A45', title: '#0A4736', arabic: '#101815', body: '#27332E', meta: '#5A6761', warn: '#9B1C1C' },
  emerald: { bg: '#0E5A45', frame: '#C9A24B', title: '#FFFFFF', arabic: '#FFFFFF', body: '#E3EFEA', meta: '#B7D6CB', warn: '#FFD6D6' },
  night: { bg: '#0D1412', frame: '#2D8A6E', title: '#8CE0C3', arabic: '#FFFFFF', body: '#D3E2DC', meta: '#8FA89E', warn: '#FFB4B4' },
};

export const POSTER_FONTS = {
  title: '700 56px "Noto Serif Bengali", serif',
  body: '400 34px "Noto Sans Bengali", sans-serif',
  meta: '500 28px "Noto Sans Bengali", sans-serif',
  brand: '600 30px "Noto Serif Bengali", serif',
  arabic: (px: number) => `600 ${px}px "Noto Naskh Arabic", "Traditional Arabic", serif`,
};

/** Greedy word wrap by measured width. `measure` is injected so this stays testable. */
export function wrapWords(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (cur && measure(test) > maxWidth) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Keeps at most `max` lines; the last kept line ends with an ellipsis when text was cut. */
export function clampLines(lines: string[], max: number): string[] {
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = `${kept[max - 1].replace(/[\s,।.]+$/, '')}…`;
  return kept;
}

type Ctx = CanvasRenderingContext2D;

export interface PosterOptions { theme: PosterTheme; pronunciation: boolean; /** দিলে নিচের ব্র্যান্ড-লাইনের জায়গায় (সর্বোচ্চ ২ লাইন) এই স্থায়ী নোট আঁকা হয়। */ note?: string }

export function drawPoster(ctx: Ctx, item: TaskeenItem, opts: PosterOptions, w = POSTER_W, h = POSTER_H): void {
  const p = PALETTES[opts.theme];
  const M = 110;
  const inner = w - M * 2;
  const measureWith = (font: string) => { ctx.font = font; return (s: string) => ctx.measureText(s).width; };

  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = p.frame; ctx.lineWidth = 6; ctx.strokeRect(44, 44, w - 88, h - 88);
  ctx.lineWidth = 2; ctx.strokeRect(62, 62, w - 124, h - 124);

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.direction = 'ltr';
  let y = 150;
  ctx.fillStyle = p.meta; ctx.font = POSTER_FONTS.brand; ctx.fillText('তাসকীন', w / 2, y);

  // title (max 2 lines)
  y += 100;
  const titleLines = clampLines(wrapWords(item.title_bn, inner, measureWith(POSTER_FONTS.title)), 2);
  ctx.fillStyle = p.title; ctx.font = POSTER_FONTS.title;
  for (const l of titleLines) { ctx.fillText(l, w / 2, y); y += 72; }

  // ornament
  y += 6;
  ctx.strokeStyle = p.frame; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(w / 2 - 200, y); ctx.lineTo(w / 2 - 20, y); ctx.moveTo(w / 2 + 20, y); ctx.lineTo(w / 2 + 200, y); ctx.stroke();
  ctx.fillStyle = p.frame; ctx.beginPath(); ctx.moveTo(w / 2, y - 9); ctx.lineTo(w / 2 + 9, y); ctx.lineTo(w / 2, y + 9); ctx.lineTo(w / 2 - 9, y); ctx.closePath(); ctx.fill();
  y += 40;

  // footer geometry is fixed; body flows between
  const footerTop = h - 260;
  const bottomLimit = footerTop - 30;

  // meaning / pronunciation first (measured), so Arabic can take what is left
  const meaningLines = clampLines(wrapWords(item.bangla_meaning, inner, measureWith(POSTER_FONTS.body)), 7);
  const pron = opts.pronunciation && item.bangla_pronunciation ? clampLines(wrapWords(item.bangla_pronunciation, inner, measureWith(POSTER_FONTS.body)), 3) : [];
  const LH = 50;
  const lowerH = meaningLines.length * LH + (pron.length ? pron.length * LH + 30 : 0) + 40;
  const arabicBottom = bottomLimit - lowerH;

  // Arabic: largest size whose wrapped height fits
  let size = 112, lines: string[] = [];
  for (; size >= 40; size -= 4) {
    lines = wrapWords(item.arabic_uthmani, inner, measureWith(POSTER_FONTS.arabic(size)));
    if (lines.length * size * 1.95 <= arabicBottom - y) break;
  }
  const arabicH = lines.length * size * 1.95;
  ctx.direction = 'rtl'; ctx.font = POSTER_FONTS.arabic(size); ctx.fillStyle = p.arabic; ctx.textAlign = 'center';
  let ay = y + Math.max(0, (arabicBottom - y - arabicH) / 2) + size * 1.35;
  for (const l of lines) { ctx.fillText(l, w / 2, ay); ay += size * 1.95; }
  ctx.direction = 'ltr';

  let by = Math.max(ay - size * 0.4 + 10, y + arabicH + 20);
  ctx.textAlign = 'center';
  if (pron.length) {
    ctx.font = POSTER_FONTS.body; ctx.fillStyle = p.meta;
    for (const l of pron) { ctx.fillText(l, w / 2, by); by += LH; }
    by += 30;
  }
  ctx.font = POSTER_FONTS.body; ctx.fillStyle = p.body;
  for (const l of meaningLines) { ctx.fillText(l, w / 2, by); by += LH; }

  // footer
  let fy = footerTop + 40;
  ctx.font = POSTER_FONTS.meta; ctx.fillStyle = p.meta;
  const src = clampLines(wrapWords(`সূত্র: ${item.primary_source} · মান: ${item.hadith_grade}`, inner, measureWith(POSTER_FONTS.meta)), 2);
  for (const l of src) { ctx.fillText(l, w / 2, fy); fy += 42; }
  if (!item.verified) {
    ctx.fillStyle = p.warn; ctx.font = POSTER_FONTS.meta;
    ctx.fillText('এই এন্ট্রি এখনো যাচাইকৃত নয় — মূল সূত্র মিলিয়ে নিন', w / 2, fy + 8);
  }
  ctx.fillStyle = p.meta; ctx.font = '400 24px "Noto Sans Bengali", sans-serif';
  if (opts.note) {
    const nl = clampLines(wrapWords(opts.note, inner, measureWith('400 24px "Noto Sans Bengali", sans-serif')), 2);
    let ny = h - 110 - (nl.length - 1) * 34;
    for (const l of nl) { ctx.fillText(l, w / 2, ny); ny += 34; }
  } else {
    ctx.fillText('তাসকীন · দোয়া, দরূদ ও ইস্তেগফার', w / 2, h - 110);
  }
}

/** Make sure the web fonts the poster needs are actually loaded before drawing. */
export async function ensurePosterFonts(): Promise<void> {
  const fonts = (typeof document !== 'undefined' ? (document as Document & { fonts?: FontFaceSet }).fonts : undefined);
  if (!fonts) return;
  const sample = 'ক ا';
  await Promise.all([
    POSTER_FONTS.title, POSTER_FONTS.body, POSTER_FONTS.meta, POSTER_FONTS.brand, POSTER_FONTS.arabic(80),
  ].map((f) => fonts.load(f, sample).catch(() => [])));
}
