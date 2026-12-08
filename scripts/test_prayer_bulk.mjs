import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_prayer_bulk_test.mjs');
await build({ entryPoints: ['src/lib/prayerBulk.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const b = await import(pathToFileURL(out).href);

assert.deepEqual(b.dayKeysBetween('2026-02-27', '2026-03-02'), ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'], 'crosses month end');
assert.deepEqual(b.dayKeysBetween('2026-03-02', '2026-03-01'), [], 'reversed range is empty');
assert.deepEqual(b.dayKeysBetween('bad', '2026-03-01'), [], 'invalid input is empty');
assert.equal(b.dayKeysBetween('2026-01-01', '2026-01-01').length, 1);

const prayers = {
  '2026-03-01': { fajr: 'done', dhuhr: 'qaza', asr: 'missed', maghrib: 'pending', isha: 'pending' },
};
const slots = b.pendingSlots(prayers, '2026-03-01', '2026-03-02', '2026-03-10');
assert.deepEqual(
  slots.map((s) => `${s.dateKey}:${s.prayer}`),
  ['2026-03-01:maghrib', '2026-03-01:isha', '2026-03-02:fajr', '2026-03-02:dhuhr', '2026-03-02:asr', '2026-03-02:maghrib', '2026-03-02:isha'],
  'only pending slots; done/qaza/missed kept',
);
assert.equal(b.pendingSlots({}, '2026-03-05', '2026-03-12', '2026-03-07').length, 3 * 5, 'future days never touched');
assert.equal(b.pendingSlots({}, '2020-01-01', '2026-03-12', '2026-03-12').length, 0, 'range over a year is refused');

console.log('prayer bulk: ok');
