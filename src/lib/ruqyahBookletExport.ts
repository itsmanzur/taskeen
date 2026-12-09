import { RUQYAH_FOOTER, RUQYAH_SECTIONS, publishedItems, publishedPages } from './ruqyah';
import { BH, BW, buildBooklet, renderBookletPage } from './ruqyahBooklet';
import { ensurePosterFonts } from './poster';
import { buildPdf, dataUrlToBytes } from './pdf';
import { savePdfBytes } from './saveFile';
import type { TaskeenItem } from '../types';

/** আলিম-অনুমোদিত কনটেন্ট থেকে প্রিন্টযোগ্য A4 পুস্তিকা PDF তৈরি ও সংরক্ষণ। */
export async function exportRuqyahBooklet(entries: TaskeenItem[]): Promise<'saved' | 'cancelled' | 'empty'> {
  const items = publishedItems(undefined, entries);
  if (items.length === 0) return 'empty';
  await ensurePosterFonts();
  const canvas = document.createElement('canvas'); canvas.width = BW; canvas.height = BH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  const measure = (font: string) => { ctx.font = font; return (s: string) => ctx.measureText(s).width; };
  const pages = buildBooklet({
    sections: RUQYAH_SECTIONS, items, pages: publishedPages(), footer: RUQYAH_FOOTER,
    dateLabel: new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }),
  }, measure);
  const out = [];
  for (const p of pages) {
    renderBookletPage(ctx, p);
    out.push({ jpeg: dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92)), width: BW, height: BH });
    await new Promise((r) => window.setTimeout(r, 0));
  }
  return savePdfBytes('taskeen-ruqyah-pustika.pdf', buildPdf(out, { title: 'রুকইয়াহ শারইয়াহ — পুস্তিকা' }));
}
