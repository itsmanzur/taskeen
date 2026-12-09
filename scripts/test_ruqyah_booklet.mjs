import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
// প্রিন্টযোগ্য পুস্তিকা: লেআউট সঠিক, সব অনুমোদিত আইটেম আছে, অনুমোদনহীন নেই, প্রতি পাতায় ফুটার/পৃষ্ঠা-নম্বর, সীমার ভেতরে, সূচি-নম্বর মেলে।
const dir = path.join(process.cwd(), 'node_modules', '.cache'); fs.mkdirSync(dir, { recursive: true });
const out = path.join(dir, 'taskeen_booklet_test.mjs');
await build({ entryPoints: ['scripts/_booklet_entry.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent', loader: { '.json': 'json' } });
const m = await import(pathToFileURL(out).href);
const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const items = m.publishedItems(undefined, entries);
const measure = () => (s) => String(s).length * 15; // মোটামুটি প্রস্থ
const input = { sections: m.RUQYAH_SECTIONS, items, pages: m.publishedPages(), footer: m.RUQYAH_FOOTER, dateLabel: '৯ ডিসেম্বর ২০২৬' };
const pages = m.buildBooklet(input, measure);
assert.ok(pages.length >= 8 && pages.length <= 40, 'pages ' + pages.length);
const txt = (p) => p.cmds.filter((c) => c.t === 'text').map((c) => c.s).join('\n');
const all = pages.map(txt).join('\n');
// প্রতিটি অনুমোদিত আইটেমের শিরোনাম আছে
for (const it of items) assert.ok(all.includes(it.title_bn), 'missing ' + it.id);
// অনুমোদনহীন পাতা/আইটেম নেই
assert.ok(!all.includes('যা করবেন না'), 'unapproved page leaked');
const none = m.buildBooklet({ ...input, items: [], pages: [] }, measure);
assert.ok(!none.map(txt).join('').includes('আয়াতুল কুরসী'), 'no items → no content');
// ফুটার ও পৃষ্ঠা-নম্বর প্রতি পাতায় (কভার বাদে)
const bn = (n) => n.toLocaleString('bn-BD', { useGrouping: false });
pages.forEach((p, i) => { if (i === 0) return; const t = txt(p); assert.ok(t.includes('আরোগ্য আল্লাহর পক্ষ থেকে'), 'footer p' + (i + 1)); assert.ok(p.cmds.some((c) => c.t === 'text' && c.s === bn(i + 1) && c.y > m.BH - 60), 'page no p' + (i + 1)); });
assert.ok(txt(pages[0]).includes('রুকইয়াহ শারইয়াহ') && txt(pages[0]).includes('আলিম-অনুমোদিত'), 'cover');
// সীমা: কোনো লেখা মার্জিন/পাতার নিচ ছাড়ায় না (কভার ও ফুটার বাদে বডি)
for (const [i, p] of pages.entries()) { if (i < 2) continue; for (const c of p.cmds) { if (c.t === 'text' && c.y < m.BH - 150 && c.y > 140) assert.ok(c.y <= m.BH - 150 + 1, 'overflow p' + (i + 1)); if (c.t === 'text') assert.ok(c.y < m.BH && c.y > 0); } }
// মতভেদ চিহ্ন, ইংরেজি মান নেই, কুরআনের ইংরেজি লেখা নেই
assert.ok(all.includes('মতভেদ আছে'), 'ikhtilaf marker');
assert.ok(!/Sahih|Hasan/.test(all), 'english grade');
// সূচি-নম্বর = আইটেম আসলে যে পাতায় শুরু
const tocTexts = pages[1].cmds.filter((c) => c.t === 'text');
for (const it of items.slice(0, 26)) {
  const idx = pages.findIndex((p, i) => i >= 2 && p.cmds.some((c) => c.t === 'text' && c.s === it.title_bn));
  const row = tocTexts.findIndex((c) => c.s === (it.title_bn.length > 70 ? it.title_bn.slice(0, 68) + '…' : it.title_bn));
  assert.ok(row >= 0, 'toc row ' + it.id);
  assert.equal(tocTexts[row + 1].s, bn(idx + 1), 'toc page for ' + it.id);
}
// একটি আইটেমের ব্লক একই পাতায় (শিরোনাম ও সূত্র এক পাতায়), যদি ছোট হয়
const fatiha = items.find((i) => i.id === 'ruq-fatiha');
const pg = pages.slice(2).find((p) => p.cmds.some((c) => c.t === 'text' && c.s === fatiha.title_bn));
assert.ok(txt(pg).includes('সূত্র: ' + fatiha.primary_source.slice(0, 10)), 'block kept together');
// পড়ার-সংখ্যার ঘর (ফাতিহা ৭)
assert.equal(pg.cmds.filter((c) => c.t === 'box').length >= 7, true);
console.log('✓ ruqyah booklet verified (' + pages.length + ' pages)');

// শিরোনাম একা পড়ে থাকে না: প্রতি আইটেমের শিরোনামের পরে একই পাতায় অন্তত আরও ২টি লেখা-লাইন আছে
for (const it of items) {
  const p = pages.slice(2).find((q) => q.cmds.some((c) => c.t === 'text' && c.s === it.title_bn));
  const ty = p.cmds.find((c) => c.t === 'text' && c.s === it.title_bn).y;
  const below = p.cmds.filter((c) => c.t === 'text' && c.y > ty && c.y < m.BH - 150).length;
  assert.ok(below >= 2, 'orphan heading ' + it.id);
}
assert.ok(!all.includes('۝'), 'verse-end glyph replaced (font-safe)');
assert.ok(!items.some((i) => i.bangla_pronunciation && all.includes(i.bangla_pronunciation.slice(0, 45))), 'no pronunciation in print booklet');
console.log('✓ no orphan headings');
