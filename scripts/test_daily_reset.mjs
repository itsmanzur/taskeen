import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_daily_reset_test.mjs');
await build({ entryPoints: ['src/lib/dailyReset.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { rolloverDailyDone, DAY_MARK } = await import(pathToFileURL(out).href);
// পুরনো ডেটা (মার্কার নেই) → রিসেট
assert.deepEqual(rolloverDailyDone({ amal_morning: true, amal_durood: true }, '2026-12-09'), { [DAY_MARK + '2026-12-09']: true });
// একই দিন → একই রেফারেন্স, টিক অক্ষুণ্ণ (অসীম লুপ নেই)
const today = { [DAY_MARK + '2026-12-09']: true, amal_morning: true };
assert.equal(rolloverDailyDone(today, '2026-12-09'), today);
// পরের দিন → রিসেট
assert.deepEqual(rolloverDailyDone(today, '2026-12-10'), { [DAY_MARK + '2026-12-10']: true });
// মার্কার-কী আমল-গণনায় আসে না (id মেলে না)
assert.ok(!['amal_morning', 'amal_evening'].some((id) => id.startsWith(DAY_MARK)));
console.log('✓ daily reset verified');
