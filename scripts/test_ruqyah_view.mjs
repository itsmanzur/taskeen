import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
// ruqyah হাব UI-র smoke test: সার্ভার-রেন্ডারে ক্র্যাশ নেই, অনুমোদিত কনটেন্ট ও ফুটার আছে, অনুমোদনহীন পাতা নেই।
const dir = path.join(process.cwd(), 'node_modules', '.cache'); fs.mkdirSync(dir, { recursive: true });
const out = path.join(dir, 'taskeen_ruqyah_view_test.mjs'); // inside the project so react resolves
await build({ entryPoints: ['src/components/RuqyahView.tsx'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent', loader: { '.json': 'json' }, jsx: 'automatic', platform: 'node', external: ['react', 'react-dom'], banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } });
const React = (await import('react')).default;
const { renderToStaticMarkup } = await import('react-dom/server');
const mod = await import(pathToFileURL(out).href);
const entries = JSON.parse(fs.readFileSync('src/data/entries.json', 'utf8'));
const data = JSON.parse(fs.readFileSync('src/data/ruqyah.json', 'utf8'));
const html = renderToStaticMarkup(React.createElement(mod.default, { entries, notify: () => {}, routine: { prefs: { morning: { enabled: false, offset: 30 }, evening: { enabled: true, offset: 45 }, sleep: { enabled: false, offset: 60 } }, setPrefs() {} }, notes: { notes: [], add() {}, remove() {} } }));
assert.ok(html.includes('রুকইয়াহ শারইয়াহ'));
assert.ok(html.includes('আরোগ্য আল্লাহর পক্ষ থেকে'), 'footer');
assert.ok(html.includes('মাহের আল-মুআইকিলী'), 'reciter');
assert.ok(html.includes('সূরা আল-ফাতিহা'), 'core item');
assert.ok(!html.includes('যা করবেন না'), 'unapproved red-flag page must not render');
assert.ok(html.includes('হিফাযতের নিয়মিত রিমাইন্ডার') && html.includes('সকালের হিফাযত') && html.includes('ঘুমের আগের আমল'), 'routine card');
assert.ok(html.includes('আমার ব্যক্তিগত নোট'), 'notes card');
console.log('✓ ruqyah view renders (' + html.length + ' chars)');
