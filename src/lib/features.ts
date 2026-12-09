/** ফিচার সমূহ: the registry of app pages with short descriptions, plus the user's sidebar/dashboard choices. Pure logic. */

export type FeatureGroup = 'daily' | 'worship' | 'life' | 'tools';
export interface FeatureInfo { id: string; group: FeatureGroup; desc: string; /** Cannot be hidden from the sidebar (keeps the app reachable). */ locked?: boolean }

export const GROUP_LABEL: Record<FeatureGroup, string> = {
  daily: 'প্রতিদিন', worship: 'ইবাদত ও ইলম', life: 'জীবন ও হিসাব', tools: 'সরঞ্জাম ও সেটিংস',
};

export const FEATURES: FeatureInfo[] = [
  { id: 'dashboard', group: 'daily', locked: true, desc: 'আজকের সারসংক্ষেপ: নামাজ, তাসবীহ, আমল ও টু-ডু এক নজরে।' },
  { id: 'myday', group: 'daily', desc: 'সারাদিনের নামাজ, আমল, কাজ ও মুহাসাবাহ সময় অনুযায়ী এক তালিকায়।' },
  { id: 'calendar', group: 'daily', desc: 'ইংরেজি, বাংলা ও হিজরি তারিখ একসাথে; নিজের ইভেন্ট ও রিমাইন্ডার।' },
  { id: 'library', group: 'worship', desc: 'উৎস ও তাহকীকসহ যাচাইকৃত দোয়া, দরূদ ও ইস্তিগফার।' },
  { id: 'quran', group: 'worship', desc: 'কুরআন রিডার, খতম প্ল্যানার ও রুকইয়াহ। (তিলাওয়াত অডিও আসছে, ইনশাআল্লাহ)' },
  { id: 'salah', group: 'worship', desc: 'নামাজের সময়, কিবলা, কাযা-ট্র্যাকার ও মাসিক নামাজ-গ্রিড।' },
  { id: 'amal', group: 'worship', desc: 'দৈনিক আমল, অভ্যাস ও রাতের মুহাসাবাহ।' },
  { id: 'revision', group: 'worship', desc: 'নির্দিষ্ট বিরতিতে পুনরাবৃত্তি করে দোয়া মুখস্থ ও রিভিশন।' },
  { id: 'situations', group: 'worship', desc: 'অবস্থা বা পরিস্থিতি অনুযায়ী উপযুক্ত দোয়া খুঁজুন।' },
  { id: 'ruqyah', group: 'worship', desc: 'শুধু কুরআন ও সহীহ হাদীসে প্রমাণিত রুকইয়াহ ও আশ্রয়ের দোয়া — সূত্র, মান ও মতভেদ-চিহ্নসহ।' },
  { id: 'ramadan', group: 'worship', desc: 'সাহরি-ইফতার, তারাবিহ ও রমজানের দৈনিক ট্র্যাকার।' },
  { id: 'lists', group: 'worship', desc: 'নিজের দোয়ার তালিকা ও ধাপে ধাপে গাইডেড পাঠ।' },
  { id: 'zakat', group: 'life', desc: 'নিসাব অনুযায়ী যাকাতের হিসাব, আদায়ের খাতা, ফিতরা ও মাসিক সদকা।' },
  { id: 'ledger', group: 'life', desc: 'আয়-ব্যয়ের খাতা, খাতভিত্তিক হিসাব ও মাসিক বাজেট।' },
  { id: 'journal', group: 'life', desc: 'দিনের ডায়েরি: মেজাজ, শুকরিয়া ও মনের কথা।' },
  { id: 'household', group: 'life', desc: 'পরিবারের সদস্য, ঘরের কাজ ভাগ করা ও বাজারের তালিকা।' },
  { id: 'health', group: 'life', desc: 'পানি, ঘুম ও ব্যায়ামের দৈনিক হিসাব, নিজের লক্ষ্যসহ।' },
  { id: 'wallpaper', group: 'tools', desc: 'যাচাইকৃত দোয়া দিয়ে শান্ত ওয়ালপেপার বানান; Windows-এ এক ক্লিকে বসান, আগেরটা ফিরিয়ে আনুন।' },
  { id: 'life', group: 'tools', desc: 'ফোকাস টাইমার, সরল যাকাত-হিসাব ও ওসিয়ত।' },
  { id: 'notes', group: 'tools', desc: 'নোটবুক: নিজের নোট ও বিভাগ।' },
  { id: 'reports', group: 'tools', desc: 'টু-ডু, রিপোর্ট ও এনক্রিপ্টেড ব্যাকআপ।' },
  { id: 'settings', group: 'tools', locked: true, desc: 'থিম, ফন্ট, নোটিফিকেশন ও ড্যাশবোর্ড কাস্টমাইজেশন।' },
  { id: 'about', group: 'tools', desc: 'অ্যাপ ও ডেভেলপার পরিচিতি, সাদাকায়ে জারিয়াহ।' },
  { id: 'features', group: 'tools', locked: true, desc: 'এই পেজ: কোন ফিচার সাইডবার ও ড্যাশবোর্ডে দেখাবে তা ঠিক করুন।' },
];

export const FEATURE_IDS = FEATURES.map((f) => f.id);
const known = new Set(FEATURE_IDS);
const isLocked = (id: string) => !!FEATURES.find((f) => f.id === id)?.locked;

export interface FeaturePrefs {
  /** Pages hidden from the sidebar (default none: everything shows). */
  sidebarHidden: string[];
  /** Pages shown as shortcut tiles on the dashboard (default none). */
  dashboardShortcuts: string[];
}
export const DEFAULT_FEATURE_PREFS: FeaturePrefs = { sidebarHidden: [], dashboardShortcuts: [] };

const ids = (v: unknown, filter: (id: string) => boolean = () => true): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known.has(x) && filter(x)))] : [];

export function sanitizeFeaturePrefs(v: unknown): FeaturePrefs {
  if (!v || typeof v !== 'object') return { ...DEFAULT_FEATURE_PREFS };
  const o = v as Record<string, unknown>;
  return {
    sidebarHidden: ids(o.sidebarHidden, (id) => !isLocked(id)),
    // The dashboard itself is not a shortcut target.
    dashboardShortcuts: ids(o.dashboardShortcuts, (id) => id !== 'dashboard'),
  };
}

export const showInSidebar = (p: FeaturePrefs, id: string) => isLocked(id) || !p.sidebarHidden.includes(id);
export const showOnDashboard = (p: FeaturePrefs, id: string) => p.dashboardShortcuts.includes(id);

const toggle = (list: string[], id: string, on: boolean) => (on ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id));

export function setSidebar(p: FeaturePrefs, id: string, visible: boolean): FeaturePrefs {
  if (!known.has(id) || isLocked(id)) return p;
  return { ...p, sidebarHidden: toggle(p.sidebarHidden, id, !visible) };
}
export function setDashboard(p: FeaturePrefs, id: string, shown: boolean): FeaturePrefs {
  if (!known.has(id) || id === 'dashboard') return p;
  return { ...p, dashboardShortcuts: toggle(p.dashboardShortcuts, id, shown) };
}

/** Dashboard shortcut ids in registry order (stable regardless of the order toggled). */
export const dashboardShortcutIds = (p: FeaturePrefs) => FEATURE_IDS.filter((id) => p.dashboardShortcuts.includes(id));
