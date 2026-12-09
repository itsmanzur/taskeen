import { useEffect, useRef, useState } from 'react';
import { TaskeenItem } from '../../types';
import { Notify } from '../../lib/constants';
import { drawPoster, ensurePosterFonts, POSTER_H, POSTER_W, PosterTheme } from '../../lib/poster';
import { buildPdf, dataUrlToBytes } from '../../lib/pdf';
import { savePdfBytes, savePngDataUrl } from '../../lib/saveFile';

const MAX_PAGES = 60;
const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const THEMES: { id: PosterTheme; label: string }[] = [
  { id: 'ivory', label: 'আইভরি (ছাপার জন্য)' },
  { id: 'emerald', label: 'এমারেল্ড' },
  { id: 'night', label: 'নাইট' },
];

/** A4 poster / PDF of one dua or a whole list. Text is drawn on a canvas, so Arabic and Bengali shape exactly as on screen. */
export default function PosterExportModal({
  title, items, note, onClose, notify,
}: { title: string; items: TaskeenItem[]; note?: string; onClose: () => void; notify: Notify }) {
  const list = items.slice(0, MAX_PAGES);
  const [theme, setTheme] = useState<PosterTheme>('ivory');
  const [pron, setPron] = useState(false);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const render = async (canvas: HTMLCanvasElement, item: TaskeenItem) => {
    await ensurePosterFonts();
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unavailable');
    drawPoster(ctx, item, { theme, pronunciation: pron, note });
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (c && list[page]) render(c, list[page]).catch(() => {});
  }, [theme, pron, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const savePng = async () => {
    const c = canvasRef.current; if (!c) return;
    const res = await savePngDataUrl(`taskeen-${list[page].id}.png`, c.toDataURL('image/png')).catch((e) => { notify(String(e)); return 'error' as const; });
    if (res === 'saved') notify('পোস্টার PNG সংরক্ষণ হয়েছে');
    else if (res === 'cancelled') notify('সংরক্ষণ বাতিল করা হয়েছে');
  };

  const savePdf = async () => {
    setBusy(true);
    try {
      const off = document.createElement('canvas'); off.width = POSTER_W; off.height = POSTER_H;
      const pages = [];
      for (const it of list) {
        await render(off, it);
        pages.push({ jpeg: dataUrlToBytes(off.toDataURL('image/jpeg', 0.92)), width: POSTER_W, height: POSTER_H });
        await new Promise((r) => window.setTimeout(r, 0)); // let the UI breathe between pages
      }
      const safe = (title || 'taskeen').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'taskeen';
      const res = await savePdfBytes(`taskeen-${safe}.pdf`, buildPdf(pages, { title }));
      if (res === 'saved') notify(`PDF সংরক্ষণ হয়েছে (${bn(pages.length)} পৃষ্ঠা)`);
      else notify('সংরক্ষণ বাতিল করা হয়েছে');
    } catch (e) {
      notify(`PDF তৈরি করা যায়নি: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  if (list.length === 0) return null;
  const unverified = list.filter((i) => !i.verified).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white text-[#0F1A17] w-full max-w-3xl rounded-2xl p-6 space-y-3 max-h-[94vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="font-serif-bn font-bold text-lg">পোস্টার ও PDF এক্সপোর্ট</h3>
          <button onClick={onClose} aria-label="বন্ধ">✕</button>
        </div>
        <p className="text-xs opacity-70">{title} · {bn(list.length)}টি পৃষ্ঠা (A4){items.length > MAX_PAGES ? ` — প্রথম ${bn(MAX_PAGES)}টি নেওয়া হয়েছে` : ''}</p>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5">রঙ
            <select value={theme} onChange={(e) => setTheme(e.target.value as PosterTheme)} className="px-2 py-1 rounded border">
              {THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={pron} onChange={(e) => setPron(e.target.checked)} /> বাংলা উচ্চারণ দেখান</label>
          {list.length > 1 && (
            <span className="flex items-center gap-1.5 ml-auto">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-2 py-1 rounded border disabled:opacity-40" aria-label="আগের পৃষ্ঠা">‹</button>
              <span>{bn(page + 1)} / {bn(list.length)}</span>
              <button onClick={() => setPage((p) => Math.min(list.length - 1, p + 1))} disabled={page === list.length - 1} className="px-2 py-1 rounded border disabled:opacity-40" aria-label="পরের পৃষ্ঠা">›</button>
            </span>
          )}
        </div>

        {unverified > 0 && (
          <p className="text-[11px] text-[#9B1C1C]">{bn(unverified)}টি এন্ট্রি এখনো যাচাইকৃত নয়; পোস্টারে "যাচাইকৃত নয় — মূল সূত্র মিলিয়ে নিন" লেখা থাকবে। বিলি করার আগে যাচাই করে নিন।</p>
        )}

        <div className="flex justify-center">
          <canvas ref={canvasRef} width={POSTER_W} height={POSTER_H} className="rounded-lg border shadow-sm" style={{ height: '52vh', width: 'auto', maxWidth: '100%' }} />
        </div>

        <div className="flex gap-2 justify-end">
          <button onClick={savePng} disabled={busy} className="px-4 py-2 rounded-lg border border-[#0E5A45] text-[#0A4736] text-xs font-semibold disabled:opacity-50">এই পৃষ্ঠা PNG</button>
          <button onClick={savePdf} disabled={busy} className="px-4 py-2 rounded-lg bg-[#0E5A45] text-white text-xs font-semibold disabled:opacity-50">{busy ? 'তৈরি হচ্ছে…' : `PDF (${bn(list.length)} পৃষ্ঠা)`}</button>
        </div>
      </div>
    </div>
  );
}
