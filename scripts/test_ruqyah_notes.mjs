import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_rnotes_test.mjs');
await build({ entryPoints: ['src/lib/ruqyahNotes.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const m = await import(pathToFileURL(out).href);
const n = (id, date, text, createdAt = 1) => ({ id, date, text, createdAt });
// sanitize: জাঙ্ক/ফাঁকা/ডুপ্লিকেট/খারাপ তারিখ বাদ; সীমা
assert.deepEqual(m.sanitizeNotes(null), []);
const s = m.sanitizeNotes([n('a', '2026-12-01', 'x'), n('a', '2026-12-02', 'dup'), n('b', 'bad', 'x'), n('c', '2026-12-03', '   '), null, { id: 'd', date: '2026-12-04', text: 'y'.repeat(6000) }]);
assert.deepEqual(s.map((x) => x.id), ['d', 'a']);
assert.equal(s[0].text.length, m.MAX_NOTE);
// যোগ: ফাঁকা যোগ হয় না; নতুনতম আগে; ট্রিম
let l = [];
assert.equal(m.addNote(l, n('x', '2026-12-01', '  ')), l);
l = m.addNote(l, n('1', '2026-12-01', ' প্রথম '));
l = m.addNote(l, n('2', '2026-12-05', 'পরের'));
l = m.addNote(l, n('3', '2026-12-05', 'একই দিনে পরে', 5));
assert.deepEqual(l.map((x) => x.id), ['3', '2', '1']); assert.equal(l[2].text, 'প্রথম');
assert.deepEqual(m.removeNote(l, '2').map((x) => x.id), ['3', '1']);
// সীমা
const many = Array.from({ length: 600 }, (_, i) => n('i' + i, '2026-12-01', 't', i));
assert.equal(m.sanitizeNotes(many).length, m.MAX_NOTES);
// গোপনীয়তা-নীতি: মডিউলে বিশ্লেষণ-ধরনের API নেই
const src = fs.readFileSync('src/lib/ruqyahNotes.ts', 'utf8');
assert.ok(!/streak|score|mood|average|analy|count\(/i.test(src.replace(/\/\*\*[\s\S]*?\*\//, '')), 'no analysis helpers');
console.log('✓ ruqyah notes verified');
