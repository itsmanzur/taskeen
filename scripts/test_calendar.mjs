import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

// localStorage stub: the Hijri helpers read their offset from it.
globalThis.localStorage = { getItem: () => null, setItem() {} };
const bundle = async (entry, name) => {
  const out = path.join(os.tmpdir(), name);
  await build({ entryPoints: [entry], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
  return import(pathToFileURL(out).href);
};
const { toBanglaDate, banglaMonthLengths } = await bundle('src/lib/banglaDate.ts', 'taskeen_bd_test.mjs');
const ev = await bundle('src/lib/calendarEvents.ts', 'taskeen_ev_test.mjs');

// --- Bangla date: official anchors (Bangladesh revised calendar) ---
const b = (y, m, d) => toBanglaDate(new Date(y, m - 1, d));
assert.deepEqual(b(2026, 4, 14), { day: 1, month: 1, year: 1433 }, 'Pohela Boishakh');
assert.deepEqual(b(2026, 4, 13), { day: 30, month: 12, year: 1432 }, 'day before new year');
assert.deepEqual(b(2026, 2, 21), { day: 8, month: 11, year: 1432 }, '21 Feb = 8 Falgun');
assert.deepEqual(b(2026, 3, 26), { day: 12, month: 12, year: 1432 }, '26 Mar = 12 Choitro');
assert.deepEqual(b(2026, 8, 5), { day: 21, month: 4, year: 1433 }, '5 Aug = 21 Srabon');
assert.deepEqual(b(2019, 10, 16), { day: 31, month: 6, year: 1426 }, 'Ashwin has 31 days since 2019');
assert.deepEqual(b(2026, 12, 16), { day: 1, month: 9, year: 1433 }, 'Poush starts 16 Dec');
assert.deepEqual(b(2024, 3, 15), { day: 1, month: 12, year: 1430 }, 'leap year: Falgun has 30 days');
assert.equal(banglaMonthLengths(2023)[10], 30, 'Falgun 30 in leap year');
assert.equal(banglaMonthLengths(2025)[10], 29, 'Falgun 29 otherwise');
for (const y of [2023, 2024, 2025, 2026]) {
  const total = banglaMonthLengths(y).reduce((a, n) => a + n, 0);
  assert.ok(total === 365 || total === 366, `year length ${total}`);
}
// Every day of a full year maps to a strictly increasing Bangla date, no gaps or repeats.
let prev = null;
for (let i = 0; i < 366; i++) {
  const d = new Date(2025, 3, 14 + i);
  const t = toBanglaDate(d);
  const key = t.year * 10000 + t.month * 100 + t.day;
  if (prev !== null) assert.ok(key > prev, `monotonic at ${d.toDateString()}`);
  prev = key;
}

// --- Events ---
const base = { id: 'a', title: 'জন্মদিন', date: '2026-03-10', time: null, repeat: 'none', remind: 'off', color: 'green', note: '' };
assert.equal(ev.occursOn(base, new Date(2026, 2, 10)), true);
assert.equal(ev.occursOn(base, new Date(2027, 2, 10)), false, 'one-off does not repeat');
const yearly = { ...base, repeat: 'yearly' };
assert.equal(ev.occursOn(yearly, new Date(2028, 2, 10)), true, 'yearly repeats');
assert.equal(ev.occursOn(yearly, new Date(2025, 2, 10)), false, 'no occurrence before it was set');
const leap = { ...base, repeat: 'yearly', date: '2024-02-29' };
assert.equal(ev.occursOn(leap, new Date(2025, 1, 28)), true, '29 Feb observed on 28 Feb in common years');
assert.equal(ev.occursOn(leap, new Date(2028, 1, 28)), false, '...but not when 29 Feb exists');
assert.equal(ev.occursOn(leap, new Date(2028, 1, 29)), true);

// sanitize drops junk and clamps unknown values
const clean = ev.sanitizeEvents([{ id: 'x', title: '  ', date: '2026-01-01' }, { id: 'y', title: 'ok', date: 'bad' }, { id: 'z', title: 'ঠিক', date: '2026-01-01', repeat: 'weird', remind: 'zzz', time: '25:99' }, null, 5]);
assert.equal(clean.length, 1);
assert.deepEqual([clean[0].repeat, clean[0].remind, clean[0].time], ['none', 'off', null]);

// upcoming is sorted soonest-first and limited
const evs = [{ ...base, id: '1', date: '2026-03-12' }, { ...base, id: '2', date: '2026-03-11' }];
const up = ev.upcoming(evs, new Date(2026, 2, 10), 10, 5);
assert.deepEqual(up.map((u) => u.event.id), ['2', '1']);

// --- Reminders ---
const timed = { ...base, id: 't', time: '15:00', remind: 'day' };
const at = (h, m = 0) => new Date(2026, 2, 10, h, m);
assert.equal(ev.dueEventReminders(at(14, 59), [timed], {}).length, 0, 'not before its time');
assert.equal(ev.dueEventReminders(at(15, 0), [timed], {}).length, 1, 'fires at its time');
const first = ev.dueEventReminders(at(16), [timed], {});
assert.equal(ev.dueEventReminders(at(16), [timed], { [first[0].key]: true }).length, 0, 'fires only once');
const untimed = { ...base, id: 'u', remind: 'day' };
assert.equal(ev.dueEventReminders(at(7, 59), [untimed], {}).length, 0);
assert.equal(ev.dueEventReminders(at(8, 0), [untimed], {}).length, 1, 'default 08:00');
const eve = { ...base, id: 'e', date: '2026-03-11', remind: 'eve' };
assert.equal(ev.dueEventReminders(at(19), [eve], {}).length, 0, 'eve reminder not before 20:00');
assert.equal(ev.dueEventReminders(at(20), [eve], {}).length, 1, 'eve reminder at 20:00 the day before');
assert.equal(ev.dueEventReminders(at(20), [{ ...eve, remind: 'off' }], {}).length, 0, 'off stays silent');
console.log('✓ calendar logic verified');
