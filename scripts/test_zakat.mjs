import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const out = path.join(os.tmpdir(), 'taskeen_zakat_test.mjs');
await build({ entryPoints: ['src/lib/zakat.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const z = await import(pathToFileURL(out).href);
const inp = (o) => ({ ...z.emptyZakatInput(), ...o });

// Nisab constants (7.5 bhori gold = 87.48 g, 52.5 bhori silver = 612.36 g)
assert.equal(z.NISAB_GOLD_G, 87.48); assert.equal(z.NISAB_SILVER_G, 612.36); assert.equal(z.ZAKAT_RATE, 0.025);

// Cash only, silver standard: silver 100/g -> nisab 61,236
let r = z.calcZakat(inp({ cash: 100000, silverPrice: 100 }));
assert.equal(r.ok, true); assert.equal(r.standardUsed, 'silver'); assert.equal(r.nisabValue, 61236);
assert.equal(r.eligible, true); assert.equal(r.due, 2500, '2.5% of 100,000');

// Below nisab: no zakat, shortfall reported
r = z.calcZakat(inp({ cash: 50000, silverPrice: 100 }));
assert.equal(r.eligible, false); assert.equal(r.due, 0); assert.equal(r.shortfall, 11236);

// Exactly at nisab is due (net >= nisab)
r = z.calcZakat(inp({ cash: 61236, silverPrice: 100 }));
assert.equal(r.eligible, true); assert.equal(r.due, 1530.9);

// Debts due now are deducted; can flip to not-eligible
r = z.calcZakat(inp({ cash: 100000, liabilities: 60000, silverPrice: 100 }));
assert.equal(r.net, 40000); assert.equal(r.eligible, false);
// Liabilities larger than assets never go negative
assert.equal(z.calcZakat(inp({ cash: 10, liabilities: 99, silverPrice: 100 })).net, 0);

// Gold-only holder uses the gold standard under 'auto'; any other asset switches to silver
r = z.calcZakat(inp({ goldGrams: 90, goldKarat: 24, goldPrice: 10000, silverPrice: 100 }));
assert.equal(r.standardUsed, 'gold'); assert.equal(r.nisabValue, 874800); assert.equal(r.eligible, true);
r = z.calcZakat(inp({ goldGrams: 90, goldKarat: 24, goldPrice: 10000, silverPrice: 100, cash: 1 }));
assert.equal(r.standardUsed, 'silver', 'gold plus anything else -> silver standard');
// Explicit standard overrides auto
assert.equal(z.calcZakat(inp({ cash: 100000, goldPrice: 10000, standard: 'gold' })).standardUsed, 'gold');
// Karat scales the weight: 22k = 22/24 pure
r = z.calcZakat(inp({ goldGrams: 24, goldKarat: 22, goldPrice: 1000, silverPrice: 1 }));
assert.equal(r.goldValue, 22000);

// Missing price => not ok, no figures invented
r = z.calcZakat(inp({ cash: 100000 }));
assert.equal(r.ok, false); assert.deepEqual(r.missing, ['silverPrice']); assert.equal(r.due, 0);
r = z.calcZakat(inp({ goldGrams: 10, silverPrice: 100 }));
assert.deepEqual(r.missing, ['goldPrice']);

// Sanitize untrusted storage
const s = z.sanitizeZakatInput({ cash: -5, bank: 'abc', goldKarat: 99, standard: 'weird', silverPrice: 120 });
assert.deepEqual([s.cash, s.bank, s.goldKarat, s.standard, s.silverPrice], [0, 0, 22, 'auto', 120]);
assert.deepEqual(z.sanitizePayments([{ id: 'a', date: '2026-01-01', amount: 100 }, { id: 'b', date: 'x', amount: 5 }, { id: 'c', date: '2026-01-02', amount: 0 }, null]).map((p) => p.id), ['a']);

// Payments in the cycle and remaining due
const pay = [{ id: '1', date: '2025-12-01', amount: 500, note: '' }, { id: '2', date: '2026-03-01', amount: 700, note: '' }];
assert.equal(z.paidInCycle(pay, '2026-01-01'), 700);
assert.equal(z.paidInCycle(pay, null), 1200);
assert.equal(z.remainingDue(2500, 700), 1800);
assert.equal(z.remainingDue(500, 700), 0, 'overpaid is 0 remaining, not negative');

// Fitrah
assert.equal(z.fitrTotal(5, 110), 550);
assert.equal(z.fitrTotal(-2, 110), 0);

// Sadaqah log dates as the app stores them (bn-BD digits, d/m/yyyy)
const d = z.parseLogDate('২/১২/২০২৬');
assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 11, 2]);
assert.equal(z.parseLogDate('31/02/2026'), null, 'impossible date');
assert.equal(z.parseLogDate('junk'), null);
const sad = z.sadaqahByMonth([{ date: '৫/১/২০২৬', amount: 100 }, { date: '2026-01-20', amount: 50 }, { date: '১/২/২০২৫', amount: 999 }, { date: 'bad', amount: 7 }], 2026, z.parseLogDate);
assert.deepEqual([sad.total, sad.months[0], sad.count], [150, 150, 2]);
console.log('✓ zakat logic verified');
