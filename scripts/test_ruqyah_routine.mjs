import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_routine_test.mjs');
await build({ entryPoints: ['src/lib/ruqyahRoutine.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const m = await import(pathToFileURL(out).href);
const times = { Fajr: '05:10', Sunrise: '06:25', Dhuhr: '12:05', Asr: '15:30', Maghrib: '17:20', Isha: '18:40', SehriEnd: '05:00', Iftar: '17:20' };
const at = (h, mi) => new Date(2026, 11, 9, h, mi);
const on = (o = {}) => ({ morning: { enabled: true, offset: 30 }, evening: { enabled: true, offset: 30 }, sleep: { enabled: true, offset: 60 }, ...o });

// ডিফল্ট বন্ধ; sanitize অবৈধ মান ঠিক করে
assert.ok(Object.values(m.DEFAULT_ROUTINE).every((p) => p.enabled === false));
assert.deepEqual(m.sanitizeRoutine(null), m.DEFAULT_ROUTINE);
const s = m.sanitizeRoutine({ morning: { enabled: 'yes', offset: 7 }, sleep: { enabled: true, offset: 90 } });
assert.equal(s.morning.enabled, false); assert.equal(s.morning.offset, 30); assert.equal(s.sleep.enabled, true); assert.equal(s.sleep.offset, 90);

// ঠিক সময়: ফজর 05:10 + 30 = 05:40
assert.equal(m.slotClock(m.slotMinutes(times, 'morning', 30)), '05:40');
assert.equal(m.dueSlot(at(5, 39), times, on(), {}), null, 'too early');
assert.equal(m.dueSlot(at(5, 40), times, on(), {}), 'morning');
// সূর্যোদয় (06:25)-এর পর সকালের রিমাইন্ডার নয়
assert.equal(m.dueSlot(at(6, 30), times, on({ evening: { enabled: false, offset: 30 }, sleep: { enabled: false, offset: 60 } }), {}), null, 'after sunrise');
// দিনে একবার
assert.equal(m.dueSlot(at(5, 45), times, on(), { morning: '2026-12-09' }), null, 'already fired today');
assert.equal(m.dueSlot(at(5, 45), times, on(), { morning: '2026-12-08' }), 'morning', 'fired yesterday only');
// সন্ধ্যা: আসর 15:30 + 30 = 16:00; মাগরিব 17:20-এর আগে
assert.equal(m.dueSlot(at(16, 0), times, on(), {}), 'evening');
assert.equal(m.dueSlot(at(17, 20), times, on(), {}), null, 'at maghrib evening stops');
// ঘুমের আগে: ইশা 18:40 + 60 = 19:40
assert.equal(m.dueSlot(at(19, 40), times, on(), {}), 'sleep');
assert.equal(m.dueSlot(at(21, 20), times, on(), {}), null, 'past grace (90 min)');
// বন্ধ থাকলে কিছু নয়
assert.equal(m.dueSlot(at(19, 45), times, m.DEFAULT_ROUTINE, {}), null);
// টেক্সটে ভয়/দাবি নেই, তিনটিই আছে
for (const id of ['morning', 'evening', 'sleep']) { const t = m.routineText(id); assert.ok(t.title && t.body); assert.ok(!/জিন|জাদু|শয়তান|বিপদ|ভয়/.test(t.body)); }
console.log('✓ ruqyah routine verified');
