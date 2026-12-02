import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

// Bundle the pure TS module so the test needs no extra tooling.
const out = path.join(os.tmpdir(), 'taskeen_myday_test.mjs');
await build({ entryPoints: ['src/lib/myDay.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { buildDay, dayProgress, nextTimedIndex, toMinutes } = await import(pathToFileURL(out).href);

const times = { Fajr: '05:10', Sunrise: '06:25', Dhuhr: '12:05', Asr: '15:30', Maghrib: '17:20', Isha: '18:40', SehriEnd: '05:00', Iftar: '17:20' };
const base = {
  times,
  prayerDone: { fajr: 'done', dhuhr: 'pending', asr: 'pending', maghrib: 'pending', isha: 'pending' },
  amal: [{ id: 'amal_morning', label: 'সকাল' }, { id: 'amal_evening', label: 'সন্ধ্যা' }, { id: 'amal_durood', label: 'দরূদ' }],
  amalDone: { amal_morning: true },
  todos: [
    { id: 'a', title: 'কম', completed: false, priority: 'low' },
    { id: 'b', title: 'জরুরি', completed: false, priority: 'high' },
    { id: 'c', title: 'শেষ', completed: true, priority: 'medium' },
  ],
  revisionWaiting: 3, muhasabahDone: false, fastingToday: false, showFastTimes: false,
};

assert.equal(toMinutes('05:10'), 310);
assert.equal(toMinutes('x'), null);

let rows = buildDay(base);
const ids = rows.map((r) => r.id);
assert.ok(ids.indexOf('prayer_fajr') < ids.indexOf('prayer_dhuhr'), 'prayers in time order');
assert.ok(ids.indexOf('amal_morning') > ids.indexOf('prayer_fajr') && ids.indexOf('amal_morning') < ids.indexOf('prayer_dhuhr'), 'morning amal after fajr');
assert.ok(ids.indexOf('amal_evening') > ids.indexOf('prayer_asr'), 'evening amal after asr');
assert.equal(ids[ids.length - 1], 'muhasabah', 'muhasabah is last');
assert.ok(ids.indexOf('todo_b') < ids.indexOf('todo_a'), 'high priority task first');
assert.ok(!ids.includes('fast_iftar'), 'no sehri/iftar unless fasting');
assert.ok(ids.includes('revision'), 'revision row when cards wait');

rows = buildDay({ ...base, revisionWaiting: 0, fastingToday: true, showFastTimes: true });
assert.ok(!rows.some((r) => r.id === 'revision'), 'no revision row when nothing waits');
assert.ok(rows.some((r) => r.id === 'fast_iftar'), 'iftar shown when fasting');

const p = dayProgress(rows);
assert.ok(rows.filter((r) => r.kind === 'fasting').length === 2);
assert.equal(p.total, rows.length - 2, 'fasting time markers are not countable');
assert.equal(dayProgress([]).pct, 0, 'empty day is 0%, not NaN');

const idx = nextTimedIndex(rows, 13 * 60);
assert.equal(rows[idx].id, 'prayer_asr', 'next timed row after 13:00 is asr');
assert.equal(nextTimedIndex(rows, 23 * 60), -1, 'nothing left late at night');
console.log('✓ myDay logic verified');
