import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_ledger_test.mjs');
await build({ entryPoints: ['src/lib/ledger.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const l = await import(pathToFileURL(out).href);
const e = (id, kind, amount, date, category = 'খাবার') => ({ id, kind, amount, date, category, note: '' });

assert.deepEqual(l.sanitizeEntries([e('a', 'income', 100, '2026-12-01'), e('b', 'x', 5, '2026-12-01'), e('c', 'expense', -1, '2026-12-01'), e('d', 'expense', 5, 'bad'), null]).map((x) => x.id), ['a']);
assert.equal(l.shiftMonth('2026-12', 1), '2027-01'); assert.equal(l.shiftMonth('2026-01', -1), '2025-12'); assert.equal(l.shiftMonth('2026-03', -14), '2025-01');

const data = [e('1', 'income', 50000, '2026-12-01', 'বেতন'), e('2', 'expense', 1200.5, '2026-12-03'), e('3', 'expense', 800, '2026-12-05', 'যাতায়াত'), e('4', 'expense', 300, '2026-12-06'), e('5', 'expense', 999, '2026-11-30')];
const s = l.summarize(data, '2026-12');
assert.deepEqual([s.income, s.expense, s.balance], [50000, 2300.5, 47699.5]);
assert.deepEqual(s.byCategory, [{ category: 'খাবার', total: 1500.5 }, { category: 'যাতায়াত', total: 800 }]);
assert.equal(s.entries[0].id, '4', 'newest first');
assert.equal(l.summarize(data, '2026-11').expense, 999);
assert.equal(l.summarize([], '2026-12').balance, 0);

assert.equal(l.budgetState(0, 500).level, 'none');
assert.equal(l.budgetState(1000, 500).level, 'ok');
assert.equal(l.budgetState(1000, 800).level, 'warn');
assert.equal(l.budgetState(1000, 1000).level, 'warn');
assert.equal(l.budgetState(1000, 1200).level, 'over');
assert.equal(l.budgetState(1000, 1200).remaining, -200);

const t = l.trend(data, '2026-12', 3);
assert.deepEqual(t.map((x) => x.month), ['2026-10', '2026-11', '2026-12']);
assert.deepEqual([t[1].expense, t[2].income], [999, 50000]);
console.log('✓ ledger logic verified');
