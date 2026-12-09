import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
// রুকইয়াহ শেয়ার-পোস্টার: অনুমোদিত আইটেমই কেবল; সূত্র/মান/মতভেদ/ফুটার পোস্টারে আঁকা হয়।
const dir = path.join(process.cwd(), 'node_modules', '.cache'); fs.mkdirSync(dir, { recursive: true });
const out = path.join(dir, 'taskeen_rposter_test.mjs');
await build({ entryPoints: ['scripts/_poster_entry.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent', loader: { '.json': 'json' } });
const m = await import(pathToFileURL(out).href);
const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const items = m.publishedItems(undefined, entries);
const pitems = m.posterItems(items);
assert.ok(pitems.length >= 12, 'poster-able items: ' + pitems.length);
assert.ok(pitems.every((p) => p.arabic_uthmani.trim() && p.primary_source && p.hadith_grade && p.verified));
// অনুমোদনহীন কিছুই নয়
assert.equal(m.posterItems(m.publishedItems(items.map((i) => ({ ...i, alim_approved: false })), entries)).length, 0);
// গ্রেড বাংলায়; মতভেদ নোট শুধু মতভেদপূর্ণে
const fatiha = pitems.find((p) => p.id === 'ruq-fatiha'); assert.ok(fatiha.hadith_grade.startsWith('সহীহ') && !fatiha.hadith_grade.includes('মতভেদ'));
const ikh = pitems.filter((p) => items.find((i) => i.id === p.id).ikhtilaf_flag); assert.ok(ikh.length >= 4 && ikh.every((p) => p.hadith_grade.includes('মতভেদ')));
assert.ok(!pitems.some((p) => /Sahih|Hasan/.test(p.hadith_grade)), 'no English grade text');
// ruq-barakah: কুরআনের অতিরিক্ত অংশ মিলিয়ে নেওয়া
const bar = pitems.find((p) => p.id === 'ruq-barakah'); if (bar) assert.ok(bar.arabic_uthmani.length > 15);
// আঁকা: নকল ctx
const drawn = [];
const ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 12 }), fillText: (t) => drawn.push(t), fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, closePath() {}, fill() {} }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const FOOT = 'আরোগ্য আল্লাহর পক্ষ থেকে। এটি ফতোয়া বা চিকিৎসা নয় — চিকিৎসকের পরামর্শও নিন।';
m.drawPoster(ctx, ikh[0], { theme: 'ivory', pronunciation: false, note: FOOT });
const all = drawn.join('\n');
assert.ok(all.includes('সূত্র:') && all.includes('মতভেদ'), 'source + ikhtilaf drawn');
assert.ok(all.includes('আরোগ্য আল্লাহর') && !all.includes('দোয়া, দরূদ ও ইস্তেগফার'), 'note replaces brand line');
assert.ok(!all.includes('যাচাইকৃত নয়'), 'no unverified warning');
drawn.length = 0; m.drawPoster(ctx, fatiha, { theme: 'night', pronunciation: false });
assert.ok(drawn.join('\n').includes('দোয়া, দরূদ ও ইস্তেগফার'), 'default brand line without note');
console.log('✓ ruqyah poster verified (' + pitems.length + ' posters)');
