import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_health_test.mjs');
await build({ entryPoints: ['src/lib/health.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const h = await import(pathToFileURL(out).href);

// sanitize: bad dates/empty days dropped, values clamped, goals default
const s = h.sanitizeHealth({ goals: { water: 0, sleep: 99, exercise: 'x' }, days: { '2026-12-01': { water: 5, sleep: 7.5, exercise: 20, weight: 70.26 }, bad: { water: 3 }, '2026-12-02': { water: 0 }, '2026-12-03': { water: 999, weight: 5 } } });
assert.deepEqual(s.goals, { water: 8, sleep: 16, exercise: 30 });
assert.deepEqual(Object.keys(s.days), ['2026-12-01', '2026-12-03']);
assert.equal(s.days['2026-12-01'].weight, 70.3); assert.equal(s.days['2026-12-03'].water, 30); assert.equal(s.days['2026-12-03'].weight, null, 'implausible weight rejected');

// setDay patch and removal when emptied
let st = h.emptyHealth();
st = h.setDay(st, '2026-12-02', { water: 3 });
assert.equal(st.days['2026-12-02'].water, 3);
st = h.setDay(st, '2026-12-02', { sleep: 6.5 });
assert.deepEqual([st.days['2026-12-02'].water, st.days['2026-12-02'].sleep], [3, 6.5]);
st = h.setDay(st, '2026-12-02', { water: 0, sleep: 0 });
assert.equal(st.days['2026-12-02'], undefined);

// goal met requires logged and >= goal; streak
st = h.emptyHealth();
for (const d of ['2026-12-02', '2026-12-01', '2026-11-30']) st = h.setDay(st, d, { water: 8 });
st = h.setDay(st, '2026-11-28', { water: 8 });
assert.equal(h.metOn(st, '2026-12-02', 'water'), true);
assert.equal(h.metOn(st, '2026-12-02', 'sleep'), false);
assert.equal(h.goalStreak(st, '2026-12-02', 'water'), 3);
assert.equal(h.goalStreak(st, '2026-12-03', 'water'), 3, 'open today keeps streak');
st = h.setDay(st, '2026-12-01', { water: 7 });
assert.equal(h.goalStreak(st, '2026-12-02', 'water'), 1, 'short day breaks it');

// lastDays / average ignore unlogged days
st = h.setDay(h.emptyHealth(), '2026-12-02', { sleep: 8 }); st = h.setDay(st, '2026-12-01', { sleep: 6 });
assert.equal(h.lastDays(st, '2026-12-02', 'sleep', 7).length, 7);
assert.equal(h.lastDays(st, '2026-12-02', 'sleep', 7)[6].value, 8);
assert.equal(h.average(st, '2026-12-02', 'sleep', 7), 7);
assert.equal(h.average(h.emptyHealth(), '2026-12-02', 'sleep'), null);

// weight trend
let w = h.emptyHealth();
w = h.setDay(w, '2026-11-01', { weight: 72 }); w = h.setDay(w, '2026-12-01', { weight: 70.5 }); w = h.setDay(w, '2026-11-15', { water: 2 });
const t = h.weightTrend(w);
assert.deepEqual(t.points.map((p) => p.kg), [72, 70.5]); assert.equal(t.change, -1.5);
assert.equal(h.weightTrend(h.emptyHealth()).change, null);
console.log('✓ health logic verified');
