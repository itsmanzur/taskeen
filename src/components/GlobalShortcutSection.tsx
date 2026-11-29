import { GlobalShortcutsApi } from '../hooks/useGlobalShortcuts';
import { COUNT_CHOICES, TOGGLE_CHOICES } from '../lib/globalShortcut';

export default function GlobalShortcutSection({ api }: { api: GlobalShortcutsApi }) {
  const { prefs, setPrefs, error } = api;
  const sel = 'px-2 py-1 rounded border text-xs bg-transparent';
  return (
    <section className="ts-bento-card p-5 space-y-3 text-sm">
      <h3 className="font-serif-bn font-bold">গ্লোবাল শর্টকাট</h3>
      <p className="text-xs opacity-75">অন্য অ্যাপে কাজ করার সময়ও তাসকীন খুলে না গিয়ে গণনা বাড়ানো বা উইন্ডো দেখানো/লুকানো যায়। ডিফল্টে বন্ধ। অ্যাপ লক থাকলে কাজ করে না।</p>
      <label className="flex justify-between items-center">
        <span>চালু করুন</span>
        <input type="checkbox" checked={prefs.enabled} onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })} />
      </label>
      <label className={`flex justify-between items-center ${prefs.enabled ? '' : 'opacity-50'}`}>
        <span>নির্বাচিত আইটেমের গণনা +১</span>
        <select disabled={!prefs.enabled} className={sel} value={prefs.count} onChange={(e) => setPrefs({ ...prefs, count: e.target.value })}>
          {COUNT_CHOICES.filter((c) => c.value !== prefs.toggle).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label className={`flex justify-between items-center ${prefs.enabled ? '' : 'opacity-50'}`}>
        <span>উইন্ডো দেখান / লুকান</span>
        <select disabled={!prefs.enabled} className={sel} value={prefs.toggle} onChange={(e) => setPrefs({ ...prefs, toggle: e.target.value })}>
          {TOGGLE_CHOICES.filter((c) => c.value !== prefs.count).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      {prefs.enabled && error && <p className="text-xs text-[#B4690E]" role="alert">{error}</p>}
    </section>
  );
}
