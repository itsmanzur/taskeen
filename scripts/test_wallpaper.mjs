import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_wallpaper_test.mjs');
await build({ entryPoints: ['src/lib/wallpaper.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const w = await import(pathToFileURL(out).href);

// --- size ---
assert.deepEqual(w.wallpaperSize(1920, 1080, 1), { width: 1920, height: 1080 });
assert.deepEqual(w.wallpaperSize(1536, 864, 1.25), { width: 1920, height: 1080 }, 'dpr scales to physical pixels');
assert.deepEqual(w.wallpaperSize(0, 0, 1), w.FALLBACK_SIZE, 'bad input falls back');
assert.deepEqual(w.wallpaperSize(NaN, 1080, 1), w.FALLBACK_SIZE);
const big = w.wallpaperSize(7680, 4320, 1);
assert.ok(Math.max(big.width, big.height) <= w.MAX_EDGE, 'huge screens are capped');
assert.ok(Math.abs(big.width / big.height - 16 / 9) < 0.01, 'aspect kept when capped');
const portrait = w.wallpaperSize(1080, 1920, 1);
assert.equal(portrait.width < portrait.height, true, 'portrait stays portrait');

// --- safe zone avoids left icons / bottom taskbar ---
const z = w.safeZone(1920, 1080);
assert.ok(z.x0 >= 1920 * 0.19 && z.x1 <= 1920 * 0.95 && z.y1 <= 1080 * 0.9 && z.y0 >= 1080 * 0.08);

// --- eligibility ---
const base = { id: 'x', category: 'dua', title_bn: 'দোয়া', emotion_tag: '', arabic_uthmani: 'اللَّهُمَّ', bangla_meaning: 'হে আল্লাহ', fazilat_text: '', primary_source: 'সহীহ বুখারী: ১২৩', hadith_grade: 'সহীহ', recommended_count: 1, verified: true };
assert.equal(w.wallpaperEligible(base), true);
assert.equal(w.wallpaperEligible({ ...base, verified: false }), false, 'unverified excluded');
assert.equal(w.wallpaperEligible({ ...base, primary_source: 'সূরা বাকারা: ২০১' }), false, 'Quran passage excluded for now');
assert.equal(w.wallpaperEligible({ ...base, primary_source: 'Surah Al-Baqarah 2:201' }), false);

const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const ok = entries.filter(w.wallpaperEligible);
assert.ok(ok.length > 50, `enough eligible entries (${ok.length})`);

// --- drawing against a recording mock context ---
function mockCtx() {
  const calls = { text: [], fillRect: 0 };
  const state = { font: '10px x' };
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k === 'font') return state.font;
      if (k === 'measureText') return (t) => ({ width: String(t).length * (parseFloat(state.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || '10')) * 0.5 });
      if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'fillText') return (t, x, y) => calls.text.push({ t, x, y, font: state.font });
      if (k === 'fillRect') return () => { calls.fillRect++; };
      return () => {};
    },
    set(_, k, v) { if (k === 'font') state.font = v; return true; },
  });
  return { ctx, calls };
}
for (const [W, H] of [[1920, 1080], [2560, 1440], [1366, 768], [3840, 2160]]) {
  const zz = w.safeZone(W, H);
  for (const it of ok.slice(0, 60)) {
    const { ctx, calls } = mockCtx();
    assert.equal(w.drawWallpaper(ctx, it, { theme: 'ivory', pronunciation: true }, W, H), true);
    assert.ok(calls.text.length >= 3, 'brand + title + text drawn');
    for (const c of calls.text) {
      assert.ok(c.x >= zz.x0 && c.x <= zz.x1, `text centred inside safe zone (${W}x${H})`);
      assert.ok(c.y <= zz.y1 + H * 0.05, `text above taskbar area: y=${c.y} limit=${zz.y1}`);
    }
    assert.ok(calls.text.some((c) => c.t.includes('সূত্র')), 'source line always drawn');
  }
}
{
  const { ctx, calls } = mockCtx();
  assert.equal(w.drawWallpaper(ctx, { ...base, verified: false }, { theme: 'night', pronunciation: false }, 1920, 1080), false);
  assert.equal(calls.text.length, 0, 'nothing drawn for an ineligible item');
  assert.equal(calls.fillRect, 0);
}
console.log('wallpaper: ok');
