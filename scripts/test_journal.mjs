import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_journal_test.mjs');
await build({ entryPoints: ['src/lib/journal.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const j = await import(pathToFileURL(out).href);
const e = (date, o = {}) => ({ date, mood: null, gratitude: [], text: '', updatedAt: 1, ...o });

// sanitize drops junk, blanks and bad dates; clamps
const s = j.sanitizeJournal({ '2026-12-01': e('2026-12-01', { text: 'আলহামদুলিল্লাহ', mood: 4 }), bad: e('bad', { text: 'x' }), '2026-12-02': e('2026-12-02'), '2026-12-03': { mood: 9, gratitude: ['a', 'b', 'c', 'd', 5], text: 'hi' } });
assert.deepEqual(Object.keys(s), ['2026-12-01', '2026-12-03']);
assert.equal(s['2026-12-03'].mood, null); assert.deepEqual(s['2026-12-03'].gratitude, ['a', 'b', 'c']);

// save / blank removes
let m = j.saveEntry({}, e('2026-12-01', { text: 'hello' }));
assert.equal(Object.keys(m).length, 1);
m = j.saveEntry(m, e('2026-12-01', { text: '   ' }));
assert.equal(Object.keys(m).length, 0, 'blank entry removes the day');

// search (text and gratitude, newest first, case-insensitive)
const map = { '2026-01-05': e('2026-01-05', { text: 'Visited Mom' }), '2026-02-05': e('2026-02-05', { gratitude: ['সুস্থতা'] }), '2026-03-05': e('2026-03-05', { text: 'work day' }) };
assert.deepEqual(j.search(map, 'mom').map((x) => x.date), ['2026-01-05']);
assert.deepEqual(j.search(map, 'সুস্থ').map((x) => x.date), ['2026-02-05']);
assert.deepEqual(j.search(map, '').map((x) => x.date), ['2026-03-05', '2026-02-05', '2026-01-05']);

// streak: counts back; today empty still counts from yesterday; gap breaks
const st = { '2026-12-02': e('2026-12-02', { text: 'a' }), '2026-12-01': e('2026-12-01', { text: 'a' }), '2026-11-30': e('2026-11-30', { text: 'a' }), '2026-11-28': e('2026-11-28', { text: 'a' }) };
assert.equal(j.writingStreak(st, '2026-12-02'), 3);
assert.equal(j.writingStreak(st, '2026-12-03'), 3, 'today not written yet keeps the streak');
assert.equal(j.writingStreak(st, '2026-12-05'), 0);
assert.equal(j.writingStreak({ '2026-03-01': e('2026-03-01', { text: 'a' }), '2026-02-28': e('2026-02-28', { text: 'a' }) }, '2026-03-01'), 2, 'month boundary');

// on this day
const od = { '2025-12-02': e('2025-12-02', { text: 'a' }), '2024-12-02': e('2024-12-02', { text: 'a' }), '2026-12-02': e('2026-12-02', { text: 'a' }), '2025-12-03': e('2025-12-03', { text: 'a' }) };
assert.deepEqual(j.onThisDay(od, '2026-12-02').map((x) => x.date), ['2025-12-02', '2024-12-02']);

// average mood
const mo = { '2026-12-02': e('2026-12-02', { mood: 5 }), '2026-12-01': e('2026-12-01', { mood: 2 }), '2026-10-01': e('2026-10-01', { mood: 1 }) };
assert.equal(j.averageMood(mo, '2026-12-02', 30), 3.5);
assert.equal(j.averageMood({}, '2026-12-02'), null);
console.log('✓ journal logic verified');
