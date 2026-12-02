import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_qaza_test.mjs');
await build({ entryPoints: ['src/lib/qaza.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const q = await import(pathToFileURL(out).href);

// --- migration from the old v1 shape (just the counts) + legacy goal ---
const migrated = q.sanitizeQaza({ fajr: 10, dhuhr: '3', asr: -5, maghrib: 'x', isha: 1.9, witr: 2 }, '3');
assert.deepEqual(migrated.counts, { fajr: 10, dhuhr: 3, asr: 0, maghrib: 0, isha: 1, witr: 2 }, 'v1 counts are cleaned, not trusted');
assert.equal(migrated.goal, 3, 'legacy goal carried over');
assert.equal(q.sanitizeQaza(null).goal, 2);
assert.equal(q.sanitizeQaza({ goal: 99 }).goal, 2, 'unknown goal falls back');
const junk = q.sanitizeQaza({ counts: { fajr: 1 }, log: { '2026-01-01': 2, bad: 5 }, imported: { '2026-01-01:fajr': true, 'x:y': true } });
assert.deepEqual(Object.keys(junk.log), ['2026-01-01']);
assert.deepEqual(Object.keys(junk.imported), ['2026-01-01:fajr']);

// --- paying and adjusting ---
let s = q.sanitizeQaza({ counts: { fajr: 2, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 } });
assert.equal(q.totalOwed(s), 2);
s = q.payOne(s, 'fajr', '2026-03-10');
assert.equal(s.counts.fajr, 1); assert.equal(s.log['2026-03-10'], 1); assert.equal(s.paidTotal, 1);
assert.strictEqual(q.payOne(s, 'dhuhr', '2026-03-10'), s, 'nothing owed: no change, no log entry');
s = q.adjust(s, 'fajr', -5);
assert.equal(s.counts.fajr, 0, 'never negative');
assert.equal(s.paidTotal, 1, 'manual adjust does not touch the paid total');

// --- import from tracker: only qaza/missed, never twice ---
const days = {
  '2026-03-01': { fajr: 'qaza', dhuhr: 'done', asr: 'missed', maghrib: 'pending', isha: 'done' },
  '2026-03-02': { fajr: 'done', dhuhr: 'qaza' },
};
let base = q.sanitizeQaza(null);
assert.equal(q.pendingImports(base, days).length, 3);
let r = q.importFromTracker(base, days);
assert.equal(r.added, 3);
assert.deepEqual([r.state.counts.fajr, r.state.counts.dhuhr, r.state.counts.asr], [1, 1, 1]);
const again = q.importFromTracker(r.state, days);
assert.equal(again.added, 0, 'second import adds nothing');
assert.strictEqual(again.state, r.state);
// a newly marked day is picked up later
const more = { ...days, '2026-03-03': { isha: 'missed' } };
assert.equal(q.importFromTracker(r.state, more).added, 1);
// flipping an already-imported prayer to done does not lower the count
const flipped = { ...days, '2026-03-01': { ...days['2026-03-01'], fajr: 'done' } };
assert.equal(q.importFromTracker(r.state, flipped).state.counts.fajr, 1);

// --- progress & pace ---
const base2 = { ...q.emptyQaza(), counts: { fajr: 30, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 }, goal: 3, paidTotal: 10 };
assert.equal(q.progressPct(base2), 25, '10 of 40 made up');
assert.equal(q.progressPct(q.emptyQaza()), 0, 'empty ledger is 0%, not NaN');
const today = new Date(2026, 2, 20);
assert.deepEqual([q.estimate(base2, today).basis, q.estimate(base2, today).days], ['goal', 10], 'no history: use the goal (30 / 3)');
const withLog = { ...base2, log: { '2026-03-20': 7, '2026-03-19': 7 } }; // 14 over 14 days = 1/day
const e = q.estimate(withLog, today);
assert.equal(e.basis, 'recent'); assert.equal(e.days, 30, 'recent pace of 1/day -> 30 days');
assert.equal(q.estimate({ ...base2, counts: q.emptyQaza().counts }, today).days, 0, 'nothing owed');
const series = q.lastDays({ '2026-03-20': 2, '2026-03-18': 1 }, today, 5);
assert.equal(series.length, 5);
assert.deepEqual(series.map((d) => d.paid), [0, 0, 1, 0, 2]);
assert.equal(series[4].date, '2026-03-20', 'ends on today, oldest first');

// log is pruned so storage stays small
let big = q.emptyQaza(); big.counts.fajr = 1000;
for (let i = 0; i < 450; i++) { const d = new Date(2024, 0, 1 + i); big = q.payOne(big, 'fajr', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }
assert.ok(Object.keys(big.log).length <= 400, 'log capped at 400 days');
assert.equal(big.paidTotal, 450, 'paid total survives pruning');
console.log('✓ qaza logic verified');
