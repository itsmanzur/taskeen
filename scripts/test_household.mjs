import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_household_test.mjs');
await build({ entryPoints: ['src/lib/household.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const h = await import(pathToFileURL(out).href);
const ch = (id, repeat, start, assignee = null, title = id) => ({ id, title, repeat, start, assignee });

// 2026-12-02 is a Wednesday
assert.equal(h.isDueOn(ch('a', 'once', '2026-12-02'), '2026-12-02'), true);
assert.equal(h.isDueOn(ch('a', 'once', '2026-12-02'), '2026-12-03'), false);
assert.equal(h.isDueOn(ch('d', 'daily', '2026-12-02'), '2026-12-01'), false, 'not before start');
assert.equal(h.isDueOn(ch('d', 'daily', '2026-12-02'), '2026-12-20'), true);
assert.equal(h.isDueOn(ch('w', 'weekly', '2026-12-02'), '2026-12-09'), true);
assert.equal(h.isDueOn(ch('w', 'weekly', '2026-12-02'), '2026-12-10'), false);
assert.equal(h.isDueOn(ch('m', 'monthly', '2026-01-31'), '2026-02-28'), true, '31st falls on last day of short month');
assert.equal(h.isDueOn(ch('m', 'monthly', '2026-01-31'), '2026-04-30'), true);
assert.equal(h.isDueOn(ch('m', 'monthly', '2026-01-31'), '2026-04-29'), false);
assert.equal(h.isDueOn(ch('m', 'monthly', '2026-01-15'), '2026-03-15'), true);

// sanitize: bad rows dropped; unknown assignee -> null; done for unknown chore dropped
const s = h.sanitizeHousehold({
  members: [{ id: 'm1', name: ' আম্মু ' }, { id: 'm2', name: '' }, null],
  chores: [{ id: 'c1', title: 'রান্না', repeat: 'daily', start: '2026-12-01', assignee: 'm1' }, { id: 'c2', title: 'x', repeat: 'hourly', start: '2026-12-01' }, { id: 'c3', title: 'ঝাড়ু', repeat: 'once', start: '2026-12-01', assignee: 'ghost' }],
  done: { c1: ['2026-12-01', 'bad', '2026-12-01'], zzz: ['2026-12-01'] },
  shopping: [{ id: 's1', title: 'চাল', done: true }, { id: 's2', title: '' }],
});
assert.deepEqual([s.members.length, s.chores.length, s.shopping.length], [1, 2, 1]);
assert.equal(s.members[0].name, 'আম্মু'); assert.equal(s.chores[1].assignee, null);
assert.deepEqual(s.done, { c1: ['2026-12-01'] });

// toggle done, choresOn ordering, assignee filter
let st = { members: [{ id: 'm1', name: 'আম্মু' }], chores: [ch('c1', 'daily', '2026-12-01', 'm1', 'রান্না'), ch('c2', 'daily', '2026-12-01', null, 'ঝাড়ু')], done: {}, shopping: [] };
st = h.toggleDone(st, 'c1', '2026-12-02');
assert.equal(h.isDone(st, 'c1', '2026-12-02'), true);
assert.deepEqual(h.choresOn(st, '2026-12-02').map((x) => x.chore.id), ['c2', 'c1'], 'undone first');
assert.deepEqual(h.choresOn(st, '2026-12-02', 'm1').map((x) => x.chore.id), ['c1']);
st = h.toggleDone(st, 'c1', '2026-12-02');
assert.equal(h.isDone(st, 'c1', '2026-12-02'), false);

// overdue once
const od = { ...st, chores: [ch('o1', 'once', '2026-11-30'), ch('o2', 'once', '2026-12-02'), ch('o3', 'once', '2026-11-29')], done: { o3: ['2026-11-29'] } };
assert.deepEqual(h.overdueOnce(od, '2026-12-02').map((c) => c.id), ['o1']);

// week stats
let ws = { ...st, done: {} };
ws = h.toggleDone(ws, 'c1', '2026-12-02'); ws = h.toggleDone(ws, 'c1', '2026-12-01');
const stats = h.weekStats(ws, '2026-12-02');
const m1 = stats.find((r) => r.id === 'm1');
assert.deepEqual([m1.due, m1.done], [2, 2], 'daily chore started 12-01 has 2 due days within window');
assert.equal(stats.find((r) => r.id === null).due, 2);

// removals
const rm = h.removeMember(st, 'm1');
assert.equal(rm.members.length, 0); assert.equal(rm.chores.find((c) => c.id === 'c1').assignee, null);
const rc = h.removeChore(h.toggleDone(st, 'c1', '2026-12-02'), 'c1');
assert.equal(rc.chores.length, 1); assert.equal(rc.done.c1, undefined);
console.log('✓ household logic verified');
