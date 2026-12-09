import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
// গাইডেড সেশন: লজিক + UI রেন্ডার। অনুমোদনহীন কিছুই ধাপে আসবে না।
const dir = path.join(process.cwd(), 'node_modules', '.cache'); fs.mkdirSync(dir, { recursive: true });
const out = path.join(dir, 'taskeen_ruqyah_session_test.mjs');
await build({ entryPoints: ['scripts/_session_entry.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent', loader: { '.json': 'json' }, jsx: 'automatic', platform: 'node', external: ['react', 'react-dom'], banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } });
const React = (await import('react')).default;
const { renderToStaticMarkup } = await import('react-dom/server');
const m = await import(pathToFileURL(out).href);
const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const items = m.publishedItems(undefined, entries);

// ধাপ-নির্বাচন
const core = m.buildSteps(items, 'core');
assert.ok(core.length >= 4 && core.every((i) => i.section === 'core' && i.arabic_uthmani));
const all = m.buildSteps(items, 'all');
assert.ok(all.length > core.length && all.every((i) => i.section !== 'ikhtilaf'), 'all excludes ikhtilaf');
const ikh = m.buildSteps(items, 'ikhtilaf');
assert.ok(ikh.length > 0 && ikh.every((i) => i.ikhtilaf_flag), 'ikhtilaf steps flagged');
// অনুমোদনহীন আইটেম কখনো ধাপে নয়
const unapproved = items.map((i) => ({ ...i, alim_approved: false }));
assert.equal(m.publishedItems(unapproved, entries).length, 0);
assert.equal(m.buildSteps([], 'all').length, 0);

// গণনা/নেভিগেশন
const three = core.find((i) => i.id === 'ruq-three-quls');
assert.equal(m.stepTarget({ ...three, recommended_count: 3 }), 3);
assert.equal(m.stepTarget({ ...three, recommended_count: undefined }), 1);
let s = m.startSession(); const t3 = { ...three, recommended_count: 3 };
for (let i = 0; i < 5; i++) s = m.tap(s, t3);
assert.equal(s.counts[t3.id], 3, 'count capped at target'); assert.ok(m.isDone(s, t3));
s = m.undo(s, t3); assert.equal(s.counts[t3.id], 2); assert.ok(!m.isDone(s, t3));
s = m.undo(m.undo(m.undo(s, t3), t3), t3); assert.equal(s.counts[t3.id], 0, 'undo floors at 0');
let n = m.startSession(); n = m.goPrev(n); assert.equal(n.idx, 0);
for (let i = 0; i < core.length + 3; i++) n = m.goNext(n, core.length);
assert.equal(n.idx, core.length); assert.ok(m.isFinished(n, core.length)); assert.ok(!m.isFinished(n, 0));
assert.equal(m.fmtClock(125), '2:05');
const sm = m.summary({ idx: 0, counts: { [t3.id]: 3 } }, [t3, core[0]]);
assert.deepEqual(sm, { steps: 2, done: 1, reads: 3 });

// UI: প্রিসেট-পর্দা
const html = renderToStaticMarkup(React.createElement(m.RuqyahGuided, { items, notify: () => {}, onExit: () => {} }));
assert.ok(html.includes('গাইডেড সেশন'));
assert.ok(html.includes('মূল কুরআনি রুকইয়াহ') && html.includes('মতভেদপূর্ণ আয়াত'));
assert.ok(html.includes('আরোগ্য আল্লাহর পক্ষ থেকে'), 'footer on preset screen');
// UI: ধাপ-পর্দা (প্রথম ধাপ = সূরা ফাতিহা)
const step = React.createElement(m.RuqyahGuided, { items, notify: () => {}, onExit: () => {}, initialPreset: 'core' });
const sh = renderToStaticMarkup(step).replace(/<!-- -->/g, '');
assert.ok(sh.includes('ধাপ ১ / ' + core.length.toLocaleString('bn-BD', { useGrouping: false })), 'step counter');
assert.ok(sh.includes(core[0].title_bn) && sh.includes('পড়েছি · ০ / ' + m.stepTarget(core[0]).toLocaleString('bn-BD', { useGrouping: false })), 'first step + counter');
assert.ok(sh.includes('আরোগ্য আল্লাহর পক্ষ থেকে') && sh.includes('সূত্র:'), 'footer + source');
const ik = renderToStaticMarkup(React.createElement(m.RuqyahGuided, { items, notify: () => {}, onExit: () => {}, initialPreset: 'ikhtilaf' }));
assert.ok(ik.includes('মতভেদ আছে'), 'ikhtilaf badge on step');
// হাব-এ বোতাম
const hub = renderToStaticMarkup(React.createElement(m.RuqyahView, { entries, notify: () => {}, routine: { prefs: { morning: { enabled: false, offset: 30 }, evening: { enabled: true, offset: 45 }, sleep: { enabled: false, offset: 60 } }, setPrefs() {} }, notes: { notes: [], add() {}, remove() {} } }));
assert.ok(hub.includes('গাইডেড সেশন শুরু করুন'));
console.log('✓ ruqyah guided session verified (core ' + core.length + ', all ' + all.length + ')');
