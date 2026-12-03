import { LayoutGrid, RotateCcw } from 'lucide-react';
import { NavItem } from './shell/AppSidebar';
import { FeaturePrefsApi } from '../hooks/useFeaturePrefs';
import { DEFAULT_FEATURE_PREFS, FEATURES, GROUP_LABEL, FeatureGroup, setDashboard, setSidebar, showInSidebar, showOnDashboard } from '../lib/features';
import { DASHBOARD_WIDGET_OPTIONS, DashboardWidgetsPrefs, DEFAULT_DASHBOARD_WIDGETS, UiPrefs } from './SettingsView';
import { ViewId } from '../lib/constants';

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative w-10 h-6 rounded-full transition shrink-0 ${on ? 'bg-[#0E5A45]' : 'bg-[#B8C5BF]'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'left-[1.15rem]' : 'left-0.5'}`} />
    </button>
  );
}

interface Props {
  navItems: NavItem[];
  features: FeaturePrefsApi;
  uiPrefs: UiPrefs;
  onChangeUiPrefs: (p: UiPrefs) => void;
  onOpen: (v: ViewId) => void;
}

export default function FeaturesView({ navItems, features, uiPrefs, onChangeUiPrefs, onOpen }: Props) {
  const p = features.prefs;
  const widgets: DashboardWidgetsPrefs = { ...DEFAULT_DASHBOARD_WIDGETS, ...(uiPrefs.dashboardWidgets || {}) };
  const nav = new Map(navItems.map((n) => [n.id as string, n]));
  const groups = (Object.keys(GROUP_LABEL) as FeatureGroup[]).map((g) => ({ g, items: FEATURES.filter((f) => f.group === g) }));
  const isDefault = p.sidebarHidden.length === 0 && p.dashboardShortcuts.length === 0;

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-6 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><LayoutGrid className="w-5 h-5" /> ফিচার সমূহ</h1>
          <p className="text-xs ts-muted-text mt-1 max-w-2xl">
            তাসকীনের সব ফিচার এক জায়গায়। যেটা সাইডবারে লাগবে না, বন্ধ করে দিন; যেটা ঘন ঘন লাগে, ড্যাশবোর্ডে শর্টকাট রাখুন। সাইডবার থেকে লুকানো ফিচারও এখান থেকে "খুলুন" দিয়ে খোলা যায়, কোনো তথ্য মোছে না।
          </p>
        </div>
        <button type="button" disabled={isDefault} onClick={() => features.update(() => ({ ...DEFAULT_FEATURE_PREFS }))}
          className="text-xs ts-accent-text font-semibold flex items-center gap-1 disabled:opacity-40"><RotateCcw className="w-3.5 h-3.5" /> সব ডিফল্টে ফেরান</button>
      </div>

      {groups.map(({ g, items }) => (
        <section key={g} className="space-y-2">
          <h2 className="font-serif-bn font-bold text-sm px-1">{GROUP_LABEL[g]}</h2>
          <div className="ts-bento-card divide-y divide-[#DCE3E0]/70">
            <div className="hidden sm:grid grid-cols-[1fr_5.5rem_6.5rem_4rem] gap-3 px-4 py-2 text-[10px] ts-muted-text font-semibold">
              <span>ফিচার</span><span className="text-center">সাইডবার</span><span className="text-center">ড্যাশবোর্ড শর্টকাট</span><span />
            </div>
            {items.map((f) => {
              const n = nav.get(f.id);
              if (!n) return null;
              return (
                <div key={f.id} className="grid grid-cols-1 sm:grid-cols-[1fr_5.5rem_6.5rem_4rem] gap-3 items-center px-4 py-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 ts-accent-text shrink-0">{n.icon}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{n.label}</div>
                      <div className="text-[11px] ts-muted-text leading-relaxed">{f.desc}</div>
                    </div>
                  </div>
                  <div className="flex sm:justify-center items-center gap-2">
                    <span className="sm:hidden text-[11px] ts-muted-text w-24">সাইডবার</span>
                    <Switch on={showInSidebar(p, f.id)} disabled={f.locked} label={`${n.label} সাইডবারে`} onChange={(v) => features.update((x) => setSidebar(x, f.id, v))} />
                  </div>
                  <div className="flex sm:justify-center items-center gap-2">
                    <span className="sm:hidden text-[11px] ts-muted-text w-24">ড্যাশবোর্ড</span>
                    {f.id === 'dashboard'
                      ? <span className="text-[10px] ts-muted-text">—</span>
                      : <Switch on={showOnDashboard(p, f.id)} label={`${n.label} ড্যাশবোর্ডে`} onChange={(v) => features.update((x) => setDashboard(x, f.id, v))} />}
                  </div>
                  <button type="button" onClick={() => onOpen(f.id as ViewId)} className="text-xs font-semibold ts-accent-text sm:text-right text-left">খুলুন →</button>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-serif-bn font-bold text-sm">ড্যাশবোর্ডের কার্ড</h2>
          <button type="button" className="text-xs ts-accent-text font-semibold" onClick={() => onChangeUiPrefs({ ...uiPrefs, dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS })}>ডিফল্ট কার্ড</button>
        </div>
        <div className="ts-bento-card divide-y divide-[#DCE3E0]/70">
          {DASHBOARD_WIDGET_OPTIONS.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-xs font-semibold">{label}</span>
              <Switch on={widgets[key]} label={label} onChange={(v) => onChangeUiPrefs({ ...uiPrefs, dashboardWidgets: { ...widgets, [key]: v } })} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
