/**
 * Minimal PDF writer: one full-page JPEG per page. Text is rendered to an image by the browser first
 * (so Arabic shaping and Bengali conjuncts are exactly what the screen shows) — no font embedding needed.
 */
export interface PdfPage { jpeg: Uint8Array; width: number; height: number }

export const A4 = { w: 595.28, h: 841.89 }; // points

const enc = new TextEncoder();
const f2 = (n: number) => n.toFixed(2);

/** PDF text string in UTF-16BE hex, so Bengali titles survive. */
function pdfText(s: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

export function buildPdf(pages: PdfPage[], opts: { title?: string } = {}): Uint8Array {
  if (pages.length === 0) throw new Error('no pages');
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array) => { chunks.push(b); pos += b.length; };
  const text = (s: string) => push(enc.encode(s));
  const startObj = (n: number) => { offsets[n] = pos; text(`${n} 0 obj\n`); };

  // Object numbering: 1 catalog, 2 pages, 3 info, then per page: page, contents, image.
  const pageObj = (i: number) => 4 + i * 3;
  const total = 3 + pages.length * 3;

  text('%PDF-1.4\n%âãÏÓ\n'); // binary marker line
  startObj(1); text('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  startObj(2);
  text(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>\nendobj\n`);
  startObj(3);
  text(`<< /Producer (Taskeen) ${opts.title ? `/Title ${pdfText(opts.title)} ` : ''}>>\nendobj\n`);

  pages.forEach((p, i) => {
    const po = pageObj(i), co = po + 1, io = po + 2;
    // Fit the image inside A4, centred (posters are rendered in A4 ratio, so this is normally edge to edge).
    const s = Math.min(A4.w / p.width, A4.h / p.height);
    const w = p.width * s, h = p.height * s, x = (A4.w - w) / 2, y = (A4.h - h) / 2;
    startObj(po);
    text(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f2(A4.w)} ${f2(A4.h)}] /Resources << /XObject << /Im0 ${io} 0 R >> >> /Contents ${co} 0 R >>\nendobj\n`);
    const content = `q ${f2(w)} 0 0 ${f2(h)} ${f2(x)} ${f2(y)} cm /Im0 Do Q`;
    startObj(co);
    text(`<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
    startObj(io);
    text(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    push(p.jpeg);
    text('\nendstream\nendobj\n');
  });

  const xref = pos;
  text(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= total; n++) text(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  text(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(pos);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** `data:image/jpeg;base64,...` -> bytes */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.split(',')[1] || '');
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
