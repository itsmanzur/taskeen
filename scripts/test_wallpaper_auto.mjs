import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_wp_auto_test.mjs');
await build({ entryPoints: ['src/lib/wallpaperAuto.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const a = await import(pathToFileURL(out).href);

// defaults: OFF
assert.equal(a.sanitizeAutoPrefs(null).auto, false);
assert.equal(a.sanitizeAutoPrefs({ auto: 'yes' }).auto, false, 'only literal true turns it on');
assert.equal(a.sanitizeAutoPrefs({ theme: 'neon', lastDate: 'x' }).theme, 'night');
assert.equal(a.sanitizeAutoPrefs({ lastDate: '2026-12-08' }).lastDate, '2026-12-08');
assert.equal(a.sanitizeAutoPrefs({ lastDate: '08/12/2026' }).lastDate, '', 'bad date dropped');

// day numbers
assert.equal(a.dayNumber('1970-01-01'), 0);
assert.equal(a.dayNumber('2026-12-09') - a.dayNumber('2026-12-08'), 1);
assert.equal(a.dayNumber('2027-03-01') - a.dayNumber('2027-02-28'), 1, 'month boundary');

// pick: full cycle, no early repeats, no back-to-back repeats, stable
const ids = Array.from({ length: 123 }, (_, i) => `d${i}`);
const seen = new Set();
let prev = null;
for (let d = 0; d < 123; d++) {
  const key = new Date(Date.UTC(2026, 11, 8 + d)).toISOString().slice(0, 10);
  const id = a.pickForDate(ids, key);
  assert.ok(!seen.has(id), `no repeat inside one cycle (${key})`);
  assert.notEqual(id, prev, 'consecutive days differ');
  seen.add(id); prev = id;
}
assert.equal(seen.size, 123, 'every entry appears once per cycle');
assert.equal(a.pickForDate(ids, '2026-12-08'), a.pickForDate([...ids].reverse(), '2026-12-08'), 'independent of input order');
assert.equal(a.pickForDate([], '2026-12-08'), null);
assert.equal(a.pickForDate(['only'], '2026-12-08'), 'only');

// when to run
const on = { ...a.DEFAULT_AUTO_PREFS, auto: true };
const now = 1_800_000_000_000;
assert.equal(a.shouldApply(a.DEFAULT_AUTO_PREFS, '2026-12-08', now, 0), false, 'off by default');
assert.equal(a.shouldApply(on, '2026-12-08', now, 0), true, 'new day -> run');
assert.equal(a.shouldApply({ ...on, lastDate: '2026-12-08' }, '2026-12-08', now, 0), false, 'already done today');
assert.equal(a.shouldApply({ ...on, lastDate: '2026-12-07' }, '2026-12-08', now, 0), true, 'yesterday -> run');
assert.equal(a.shouldApply(on, '2026-12-08', now, now - 60_000), false, 'failed try is not repeated within the hour');
assert.equal(a.shouldApply(on, '2026-12-08', now, now - a.RETRY_MS), true, 'retry after an hour');
console.log('wallpaper auto: ok');
