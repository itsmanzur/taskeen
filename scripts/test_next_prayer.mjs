import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_next_prayer_test.mjs');
await build({ entryPoints: ['src/lib/nextPrayer.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { nextPrayer } = await import(pathToFileURL(out).href);

const t = { Fajr: '05:08', Dhuhr: '11:52', Asr: '15:36', Maghrib: '17:12', Isha: '18:32' };
const at = (h, m) => h * 60 + m;
assert.deepEqual(nextPrayer(t, at(0, 30)), { key: 'Fajr', time: '05:08', minutesLeft: 278, tomorrow: false }, 'after midnight: today Fajr');
assert.equal(nextPrayer(t, at(5, 8)).key, 'Dhuhr', 'at the exact minute the waqt is no longer "next"');
assert.equal(nextPrayer(t, at(5, 7)).key, 'Fajr');
assert.equal(nextPrayer(t, at(11, 53)).key, 'Asr');
assert.equal(nextPrayer(t, at(17, 12)).key, 'Isha', 'Maghrib has arrived -> Isha next');
const after = nextPrayer(t, at(19, 0), '05:09');
assert.deepEqual(after, { key: 'Fajr', time: '05:09', minutesLeft: 24 * 60 - at(19, 0) + at(5, 9), tomorrow: true }, 'after Isha: tomorrow Fajr across midnight');
assert.equal(nextPrayer(t, at(23, 59)).minutesLeft, 1 + at(5, 8), 'falls back to today Fajr time when tomorrow is unknown');
assert.equal(nextPrayer({}, at(10, 0)), null, 'nothing parseable');
assert.equal(nextPrayer({ ...t, Dhuhr: '??' }, at(10, 0)).key, 'Asr', 'bad entry skipped');
console.log('next prayer: ok');
