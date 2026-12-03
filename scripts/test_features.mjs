import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_features_test.mjs');
await build({ entryPoints: ['src/lib/features.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const f = await import(pathToFileURL(out).href);

// Registry: unique ids, every one has a description and a known group
assert.equal(new Set(f.FEATURE_IDS).size, f.FEATURES.length);
for (const x of f.FEATURES) { assert.ok(x.desc.length > 10, x.id); assert.ok(f.GROUP_LABEL[x.group], x.id); }

// Defaults: everything shows in the sidebar, nothing on the dashboard
const d = f.DEFAULT_FEATURE_PREFS;
for (const id of f.FEATURE_IDS) assert.equal(f.showInSidebar(d, id), true, id);
assert.deepEqual(f.dashboardShortcutIds(d), []);

// Hide / show; locked pages cannot be hidden
let p = f.setSidebar(d, 'journal', false);
assert.equal(f.showInSidebar(p, 'journal'), false);
assert.equal(f.showInSidebar(f.setSidebar(p, 'journal', true), 'journal'), true);
for (const id of ['dashboard', 'settings', 'features']) { p = f.setSidebar(p, id, false); assert.equal(f.showInSidebar(p, id), true, id + ' stays'); }
assert.equal(f.setSidebar(d, 'bogus', false), d, 'unknown id ignored');

// Dashboard shortcuts: stable registry order, no dashboard target
p = f.setDashboard(d, 'health', true); p = f.setDashboard(p, 'myday', true); p = f.setDashboard(p, 'dashboard', true);
assert.deepEqual(f.dashboardShortcutIds(p), ['myday', 'health']);
assert.deepEqual(f.dashboardShortcutIds(f.setDashboard(p, 'health', false)), ['myday']);
assert.equal(f.setDashboard(p, 'myday', true).dashboardShortcuts.length, p.dashboardShortcuts.length, 'no duplicates');

// A hidden page stays reachable via the dashboard (independent flags)
p = f.setDashboard(f.setSidebar(d, 'zakat', false), 'zakat', true);
assert.equal(f.showInSidebar(p, 'zakat'), false); assert.equal(f.showOnDashboard(p, 'zakat'), true);

// Sanitize untrusted storage
const s = f.sanitizeFeaturePrefs({ sidebarHidden: ['journal', 'journal', 'settings', 'ghost', 5], dashboardShortcuts: ['dashboard', 'health', 'x'] });
assert.deepEqual(s.sidebarHidden, ['journal']); assert.deepEqual(s.dashboardShortcuts, ['health']);
assert.deepEqual(f.sanitizeFeaturePrefs(null), d); assert.deepEqual(f.sanitizeFeaturePrefs('x'), d);
console.log('✓ features logic verified');
