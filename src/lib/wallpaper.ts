import type { TaskeenItem } from '../types';
import { clampLines, PALETTES, PosterTheme, wrapWords } from './poster';
import { isQuranicSource } from './quranAudio';

export type WallpaperTheme = PosterTheme;
export interface WallpaperOptions { theme: WallpaperTheme; pronunciation: boolean }

/**
 * Phase 1 rule: only entries marked verified, and never a Quran passage — an ayah on a
 * wallpaper (under windows, files, icons) is a fiqh question left to the alim, so it is excluded for now.
 */
export const wallpaperEligible = (item: TaskeenItem): boolean =>
  item.verified === true && !isQuranicSource(item.primary_source) && !isQuranicSource(item.title_bn);

export const MIN_EDGE = 1280;
export const MAX_EDGE = 5120;
export const FALLBACK_SIZE = { width: 1920, height: 1080 };

/** Physical pixel size of the screen, clamped so the PNG stays a sane size. */
export function wallpaperSize(screenW: number, screenH: number, dpr = 1): { width: number; height: number } {
  let w = Math.round(screenW * (dpr || 1));
  let h = Math.round(screenH * (dpr || 1));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 200 || h < 200) return { ...FALLBACK_SIZE };
  const longest = Math.max(w, h);
  if (longest > MAX_EDGE) { const k = MAX_EDGE / longest; w = Math.round(w * k); h = Math.round(h * k); }
  const shortest = Math.min(w, h);
  const shortMin = Math.round(MIN_EDGE * 9 / 16);
  if (shortest < shortMin) { const k = shortMin / shortest; w = Math.round(w * k); h = Math.round(h * k); }
  return { width: w, height: h };
}

/** Text area that avoids desktop icons (left edge) and the taskbar (bottom). */
export function safeZone(w: number, h: number) {
  const x0 = Math.round(w * 0.2);
  const x1 = Math.round(w * 0.94);
  const y0 = Math.round(h * 0.1);
  const y1 = Math.round(h * 0.86);
  return { x0, x1, y0, y1, width: x1 - x0, height: y1 - y0, cx: Math.round((x0 + x1) / 2) };
}

type Ctx = CanvasRenderingContext2D;

const fonts = (s: number) => ({
  brand: `600 ${Math.round(26 * s)}px "Noto Serif Bengali", serif`,
  title: `700 ${Math.round(40 * s)}px "Noto Serif Bengali", serif`,
  body: `400 ${Math.round(28 * s)}px "Noto Sans Bengali", sans-serif`,
  meta: `500 ${Math.round(22 * s)}px "Noto Sans Bengali", sans-serif`,
  arabic: (px: number) => `600 ${px}px "Noto Naskh Arabic", "Traditional Arabic", serif`,
});

function drawPattern(ctx: Ctx, w: number, h: number, color: string, s: number) {
  const g = Math.round(150 * s);
  ctx.save();
  ctx.globalAlpha = 0.045; ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, 1.5 * s);
  const r = g * 0.36;
  for (let cy = g / 2; cy < h + g; cy += g) {
    for (let cx = g / 2; cx < w + g; cx += g) {
      for (const rot of [0, Math.PI / 4]) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
        ctx.strokeRect(-r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

/** Draws a calm wallpaper for one verified dua/durood/istighfar. Returns false (draws nothing) if the item is not eligible. */
export function drawWallpaper(ctx: Ctx, item: TaskeenItem, opts: WallpaperOptions, w: number, h: number): boolean {
  if (!wallpaperEligible(item)) return false;
  const p = PALETTES[opts.theme];
  const s = h / 1080;
  const F = fonts(s);
  const z = safeZone(w, h);
  const measure = (font: string) => { ctx.font = font; return (t: string) => ctx.measureText(t).width; };

  // background: flat colour + soft vignette + faint geometry
  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(z.cx, h * 0.5, h * 0.1, z.cx, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, 'rgba(255,255,255,0.05)'); grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  drawPattern(ctx, w, h, p.frame, s);

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.direction = 'ltr';
  const inner = Math.round(z.width * 0.9);

  // lower block first so Arabic gets the remaining height
  const meaning = clampLines(wrapWords(item.bangla_meaning, inner, measure(F.body)), 4);
  const pron = opts.pronunciation && item.bangla_pronunciation
    ? clampLines(wrapWords(item.bangla_pronunciation, inner, measure(F.body)), 2) : [];
  const src = clampLines(wrapWords(`সূত্র: ${item.primary_source} · মান: ${item.hadith_grade}`, inner, measure(F.meta)), 2);
  const LH = Math.round(40 * s);
  const SLH = Math.round(32 * s);
  const lowerH = meaning.length * LH + (pron.length ? pron.length * LH + 20 * s : 0) + src.length * SLH + 56 * s;

  let y = z.y0 + 30 * s;
  ctx.fillStyle = p.meta; ctx.font = F.brand; ctx.fillText('তাসকীন', z.cx, y);
  y += 62 * s;
  const titleLines = clampLines(wrapWords(item.title_bn, inner, measure(F.title)), 2);
  ctx.fillStyle = p.title; ctx.font = F.title;
  for (const l of titleLines) { ctx.fillText(l, z.cx, y); y += 52 * s; }
  y += 14 * s;

  const arabicBottom = z.y1 - lowerH;
  let size = Math.round(84 * s), lines: string[] = [];
  const minSize = Math.round(30 * s);
  for (; size >= minSize; size -= 2) {
    lines = wrapWords(item.arabic_uthmani, inner, measure(F.arabic(size)));
    if (lines.length * size * 1.9 <= arabicBottom - y) break;
  }
  const arabicH = lines.length * size * 1.9;
  ctx.direction = 'rtl'; ctx.font = F.arabic(size); ctx.fillStyle = p.arabic;
  let ay = y + Math.max(0, (arabicBottom - y - arabicH) / 2) + size * 1.3;
  for (const l of lines) { ctx.fillText(l, z.cx, ay); ay += size * 1.9; }
  ctx.direction = 'ltr';

  let by = Math.max(ay - size * 0.5, y + arabicH) + 24 * s;
  if (pron.length) {
    ctx.font = F.body; ctx.fillStyle = p.meta;
    for (const l of pron) { ctx.fillText(l, z.cx, by); by += LH; }
    by += 20 * s;
  }
  ctx.font = F.body; ctx.fillStyle = p.body;
  for (const l of meaning) { ctx.fillText(l, z.cx, by); by += LH; }

  by += 14 * s;
  ctx.font = F.meta; ctx.fillStyle = p.meta;
  for (const l of src) { ctx.fillText(l, z.cx, by); by += SLH; }
  return true;
}

export async function ensureWallpaperFonts(): Promise<void> {
  const fs = (typeof document !== 'undefined' ? (document as Document & { fonts?: FontFaceSet }).fonts : undefined);
  if (!fs) return;
  const f = fonts(1);
  await Promise.all([f.brand, f.title, f.body, f.meta, f.arabic(60)].map((x) => fs.load(x, 'ক ا').catch(() => [])));
}
