import { useEffect, useMemo, useRef, useState } from 'react';
import { ImageDown, Monitor, Undo2 } from 'lucide-react';
import type { TaskeenItem } from '../types';
import type { Notify } from '../lib/constants';
import { PosterTheme } from '../lib/poster';
import { drawWallpaper, ensureWallpaperFonts, wallpaperEligible, wallpaperSize } from '../lib/wallpaper';
import { canSetWallpaper, restoreWallpaper, setWallpaper, wallpaperCanRestore } from '../lib/wallpaperApi';
import { savePngDataUrl } from '../lib/saveFile';
import type { WallpaperAutoApi } from '../hooks/useWallpaperAuto';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const THEMES: { id: PosterTheme; label: string }[] = [
  { id: 'ivory', label: 'আইভরি (হালকা)' },
  { id: 'emerald', label: 'এমারেল্ড' },
  { id: 'night', label: 'নাইট (গাঢ়)' },
];

/** Wallpaper maker: a calm picture of one verified dua/durood/istighfar, saved as PNG or set as the desktop wallpaper (Windows). */
export default function WallpaperView({ items, notify, auto }: { items: TaskeenItem[]; notify: Notify; auto: WallpaperAutoApi }) {
  const eligible = useMemo(() => items.filter(wallpaperEligible), [items]);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim();
    return q ? eligible.filter((i) => i.title_bn.includes(q) || i.bangla_meaning.includes(q)) : eligible;
  }, [eligible, query]);
  const [itemId, setItemId] = useState('');
  const theme = auto.prefs.theme;
  const pron = auto.prefs.pronunciation;
  const setTheme = (t: PosterTheme) => auto.update({ theme: t });
  const setPron = (v: boolean) => auto.update({ pronunciation: v });
  const [busy, setBusy] = useState(false);
  const [canRestore, setCanRestore] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const item = eligible.find((i) => i.id === itemId) || shown[0] || eligible[0];
  const size = useMemo(
    () => wallpaperSize(window.screen?.width || 0, window.screen?.height || 0, window.devicePixelRatio || 1),
    [],
  );
  const canSet = canSetWallpaper();

  useEffect(() => { wallpaperCanRestore().then(setCanRestore); }, []);

  const render = async (): Promise<HTMLCanvasElement | null> => {
    const c = canvasRef.current;
    if (!c || !item) return null;
    await ensureWallpaperFonts();
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    c.width = size.width; c.height = size.height;
    return drawWallpaper(ctx, item, { theme, pronunciation: pron }, size.width, size.height) ? c : null;
  };

  useEffect(() => { render().catch(() => {}); }, [item?.id, theme, pron]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const c = await render();
    if (!c || !item) return;
    const res = await savePngDataUrl(`taskeen-wallpaper-${item.id}.png`, c.toDataURL('image/png')).catch((e) => { notify(String(e)); return 'error' as const; });
    if (res === 'saved') notify('ওয়ালপেপার ছবি সংরক্ষণ হয়েছে');
    else if (res === 'cancelled') notify('সংরক্ষণ বাতিল করা হয়েছে');
  };

  const apply = async () => {
    setBusy(true);
    try {
      const c = await render();
      if (!c) return;
      const path = await setWallpaper(c.toDataURL('image/png'));
      setCanRestore(true);
      if (item) auto.markManual(item.id);
      notify(`ওয়ালপেপার বসেছে। ছবিটি আছে: ${path}`);
    } catch (e) {
      notify(`ওয়ালপেপার বসানো যায়নি: ${String(e)}`);
    } finally { setBusy(false); }
  };

  const restore = async () => {
    setBusy(true);
    try {
      await restoreWallpaper();
      setCanRestore(false);
      const wasAuto = auto.prefs.auto;
      if (wasAuto) auto.update({ auto: false });
      notify(wasAuto ? 'আগের ওয়ালপেপার ফিরে এসেছে; প্রতিদিনের বদলও বন্ধ করা হয়েছে' : 'আগের ওয়ালপেপার ফিরে এসেছে');
    } catch (e) {
      notify(`ফেরানো যায়নি: ${String(e)}`);
    } finally { setBusy(false); }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-5 animate-view">
      <div className="ts-bento-card ts-card-gold-left p-5 space-y-1">
        <h1 className="font-serif-bn font-bold text-xl flex items-center gap-2"><Monitor className="w-5 h-5" /> ওয়ালপেপার</h1>
        <p className="text-xs ts-muted-text">
          একটি যাচাইকৃত দোয়া, দরূদ বা ইস্তিগফার দিয়ে শান্ত ওয়ালপেপার বানান। লেখা ডেস্কটপ আইকন ও টাস্কবারের জায়গা বাঁচিয়ে বসে।
          এখনকার ধাপে কুরআনের আয়াত ও অযাচাইকৃত এন্ট্রি বাদ আছে। সবকিছু আপনার কম্পিউটারেই তৈরি হয়।
        </p>
      </div>

      {eligible.length === 0 ? (
        <div className="ts-bento-card p-5 text-sm">ওয়ালপেপারের উপযোগী এন্ট্রি পাওয়া যায়নি।</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 ts-bento-card p-5 space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold">খুঁজুন ({bn(shown.length)}টি)</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="দোয়ার নাম বা অর্থ"
                className="w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">দোয়া</span>
              <select value={item?.id || ''} onChange={(e) => setItemId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent">
                {shown.map((i) => <option key={i.id} value={i.id}>{i.title_bn}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">রঙ</span>
              <select value={theme} onChange={(e) => setTheme(e.target.value as PosterTheme)}
                className="w-full px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent">
                {THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={pron} onChange={(e) => setPron(e.target.checked)} /> বাংলা উচ্চারণ দেখান</label>
            <p className="ts-muted-text">ছবির মাপ: {bn(size.width)}×{bn(size.height)} (আপনার পর্দা অনুযায়ী)</p>

            <div className="flex flex-col gap-2 pt-1">
              <button type="button" onClick={save} disabled={busy}
                className="px-3 py-2 rounded-xl border border-[#0E5A45] text-[#0A4736] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                <ImageDown className="w-4 h-4" /> ছবি PNG সংরক্ষণ করুন
              </button>
              {canSet && (
                <button type="button" onClick={apply} disabled={busy}
                  className="px-3 py-2 rounded-xl bg-[#0E5A45] text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <Monitor className="w-4 h-4" /> ওয়ালপেপার হিসেবে বসান
                </button>
              )}
              {canSet && canRestore && (
                <button type="button" onClick={restore} disabled={busy}
                  className="px-3 py-2 rounded-xl border border-[#D2DDD8] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <Undo2 className="w-4 h-4" /> আগের ওয়ালপেপার ফিরিয়ে আনুন
                </button>
              )}
            </div>
            {canSet && (
              <div className="mt-2 pt-3 border-t border-[#D2DDD8] space-y-2">
                <label className="flex items-start gap-2 font-semibold">
                  <input type="checkbox" className="mt-0.5" checked={auto.prefs.auto} disabled={busy}
                    onChange={async (e) => { setBusy(true); try { await auto.setEnabled(e.target.checked); } finally { setBusy(false); } }} />
                  <span>প্রতিদিন নিজে থেকে বদলান</span>
                </label>
                <p className="ts-muted-text">
                  চালু করলে এখনই আজকের ওয়ালপেপার বসবে, তারপর অ্যাপ চালু থাকলে প্রতিদিন একটি করে নতুন দোয়া। সব এন্ট্রি একবার করে দেখানোর আগে কোনোটি ফেরে না। উপরের রঙ ও উচ্চারণের পছন্দ এখানেও খাটবে।
                  অ্যাপ বা কম্পিউটার বন্ধ থাকলে সেদিন বদলাবে না। বন্ধ করলে বর্তমান ওয়ালপেপার থেকে যাবে; আগেরটা চাইলে "ফিরিয়ে আনুন" চাপুন।
                </p>
                {auto.prefs.auto && auto.prefs.lastDate && (
                  <p className="text-[#0A4736] font-semibold">
                    আজকের দোয়া: {eligible.find((i) => i.id === auto.prefs.lastItemId)?.title_bn || '—'}
                  </p>
                )}
              </div>
            )}
            {canSet
              ? <p className="ts-muted-text">"বসান" চাপলে ছবিটি Pictures\Taskeen ফোল্ডারে সেভ হয়ে ওয়ালপেপার হয়। আপনার আগের ওয়ালপেপার মনে রাখা হয়, যেকোনো সময় ফেরানো যাবে।</p>
              : <p className="ts-muted-text">সরাসরি ওয়ালপেপার বসানো এখন শুধু Windows ডেস্কটপ অ্যাপে চলে। এখানে ছবি সংরক্ষণ করে নিজে সেট করতে পারেন।</p>}
          </div>

          <div className="lg:col-span-8 ts-bento-card p-4">
            <canvas ref={canvasRef} width={size.width} height={size.height}
              className="w-full h-auto rounded-xl border border-[#D2DDD8]" aria-label="ওয়ালপেপারের প্রিভিউ" />
          </div>
        </div>
      )}
    </div>
  );
}
