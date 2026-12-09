import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_ruqyah_test.mjs');
await build({ entryPoints: ['src/lib/ruqyah.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent', loader: { '.json': 'json' } });
const r = await import(pathToFileURL(out).href);
const data = JSON.parse(fs.readFileSync('src/data/ruqyah.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const ids = new Set(entries.map(e => e.id));
const sections = new Set(data.sections.map(s => s.id));

// ১) গঠন ও সূত্র
const seen = new Set();
for (const it of data.items) {
  assert.ok(!seen.has(it.id), 'duplicate id ' + it.id); seen.add(it.id);
  assert.ok(sections.has(it.section), 'bad section ' + it.id);
  assert.equal(typeof it.alim_approved, 'boolean');
  assert.equal(typeof it.ikhtilaf_flag, 'boolean');
  if (it.kind === 'ref') { assert.ok(ids.has(it.ref_id), 'missing ref ' + it.ref_id); continue; }
  assert.ok(it.title_bn && it.bangla_meaning, 'text missing ' + it.id);
  assert.ok(it.sources.length > 0 && it.primary_source, 'source missing ' + it.id);
  if (it.kind === 'recitation' || it.kind === 'dua') assert.ok(it.arabic_uthmani.length > 10, 'arabic missing ' + it.id);
}
// ২) মতভেদের আয়াতে চিহ্ন ও ব্যাখ্যা বাধ্যতামূলক
for (const it of data.items.filter(i => i.section === 'ikhtilaf')) {
  assert.equal(it.ikhtilaf_flag, true, it.id); assert.ok(it.scholar_note.length > 20, it.id);
}
// ৩) আরবিতে ASCII/বাংলা অক্ষর ঢোকেনি (সংখ্যাসূচক "বার" নোট বাদে) ও ভাঙা চিহ্ন নেই
for (const it of data.items.filter(i => i.kind !== 'ref')) {
  const ar = it.arabic_uthmani.replace(/\([^)]*\)/g, '');
  assert.ok(!/[A-Za-z]/.test(ar), 'latin in arabic ' + it.id);
  assert.ok(!/\s[ً-ٰٟ]/.test(ar), 'orphan mark ' + it.id);
}
// ৪) বাদ-তালিকায় দুর্বল সাবিত-হাদীস আছে এবং কোনো আইটেমের সূত্রে নেই
assert.ok(data.excluded.some(x => x.source.includes('৩৮৮৫')));
assert.ok(!data.items.some(i => i.sources.some(s => s.book.includes('আবু দাউদ') && s.number === '৩৮৮৫')));
// ৫) গেট: প্রকাশিত = অনুমোদিত; অনুমোদিতের তারিখ আছে; নতুন আইটেমে উচ্চারণ নেই (আলিমের সিদ্ধান্ত)
assert.equal(r.publishedItems().length, data.items.filter(i => i.alim_approved).length);
assert.ok(data.items.filter(i => i.alim_approved).every(i => !!i.approved_on));
assert.ok(data.items.filter(i => i.kind !== 'ref').every(i => !i.bangla_pronunciation));
// ৬) গেট যুক্তি: অনুমোদিত আইটেম আসে, অযাচাইকৃত ref আসে না, অনুমোদনহীন আসে না
const base = data.items.find(i => i.kind === 'recitation');
const refItem = data.items.find(i => i.kind === 'ref');
const unverified = entries.map(e => e.id === refItem.ref_id ? { ...e, verified: false } : e);
assert.equal(r.publishedItems([{ ...base, alim_approved: false }], entries).length, 0);
assert.equal(r.publishedItems([{ ...base, alim_approved: true }], entries).length, 1);
assert.equal(r.publishedItems([{ ...refItem, alim_approved: true }], unverified).length, 0);
const resolved = r.publishedItems([{ ...refItem, alim_approved: true }], entries)[0];
assert.ok(resolved.arabic_uthmani.length > 5 && resolved.title_bn);
// ৭) টেক্সট পাতা: সূত্র আছে (ঘ-১/৫ বাদে), অননুমোদিত পাতা প্রকাশিত নয়, ফুটার ও ডিফল্ট কারী আছে
assert.ok(data.pages.length >= 4 && data.pages.every(p => p.title_bn && p.body_bn));
for (const p of data.pages.filter(p => p.id !== 'ruq-page-what')) assert.ok(p.sources.length > 0, p.id);
assert.equal(r.publishedPages().length, data.pages.filter(p => p.alim_approved).length);
assert.ok(!r.publishedPages().some(p => !p.alim_approved));
assert.ok(r.RUQYAH_FOOTER.includes('আরোগ্য আল্লাহর পক্ষ থেকে'));
assert.equal(r.RUQYAH_DEFAULT_RECITER.name_en, 'Maher Al-Muaiqly');
assert.equal(r.RUQYAH_DEFAULT_RECITER.user_changeable, true);
console.log('✓ ruqyah content verified (' + data.items.length + ' items)');
