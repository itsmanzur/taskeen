import { RuqyahItem, RuqyahPage, RuqyahSection } from './ruqyah';
import { gradeBn, POSTER_IKHTILAF_NOTE } from './ruqyahPoster';

/**
 * প্রিন্টযোগ্য রুকইয়াহ পুস্তিকা (#২৫): আলিম-অনুমোদিত কনটেন্ট থেকে A4 পৃষ্ঠার লেআউট। UI/ক্যানভাস-মুক্ত বিশুদ্ধ লজিক;
 * পাঠ মাপার `measure` বাইরে থেকে আসে (টেস্টযোগ্য)। সাদা পটভূমি ও গাঢ় কালি — সাদাকালো প্রিন্টেও পরিষ্কার।
 */
export const BW = 1240, BH = 1754; // A4 @150dpi
export const MX = 110;
const TOP = 150, BOTTOM = BH - 150;
const INNER = BW - MX * 2;

export const INK = '#111111', MUTED = '#555555', ACCENT = '#0A4736', RULE = '#9AA5A0';
export const F = {
  cover: '700 74px "Noto Serif Bengali", serif',
  coverSub: '500 36px "Noto Serif Bengali", serif',
  h1: '700 46px "Noto Serif Bengali", serif',
  h2: '700 36px "Noto Serif Bengali", serif',
  body: '400 30px "Noto Sans Bengali", sans-serif',
  meta: '500 25px "Noto Sans Bengali", sans-serif',
  small: '400 22px "Noto Sans Bengali", sans-serif',
  arabic: '600 46px "Noto Naskh Arabic", "Traditional Arabic", serif',
};

export type Measure = (font: string) => (s: string) => number;
export type Cmd =
  | { t: 'text'; s: string; font: string; color: string; align: 'left' | 'center' | 'right'; x: number; y: number; rtl?: boolean }
  | { t: 'rule'; x1: number; x2: number; y: number; color: string; w: number }
  | { t: 'box'; x: number; y: number; size: number; color: string }
  | { t: 'band'; y: number; h: number; color: string };
export interface BookletPage { cmds: Cmd[] }

export interface BookletInput {
  sections: RuqyahSection[];
  items: RuqyahItem[];
  pages: RuqyahPage[];
  footer: string;
  dateLabel: string;
}

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

export function wrap(text: string, maxW: number, m: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && m(t) > maxW) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
  }
  return out;
}

type El =
  | { k: 'text'; lines: string[]; font: string; color: string; lh: number; align: 'left' | 'center' | 'right'; before: number; rtl?: boolean }
  | { k: 'rule'; before: number }
  | { k: 'boxes'; n: number; before: number };
const elHeight = (e: El) => (e.k === 'text' ? e.before + e.lines.length * e.lh : e.k === 'rule' ? e.before + 12 : e.before + 34);

export function buildBooklet(input: BookletInput, measure: Measure): BookletPage[] {
  const pages: BookletPage[][] = [];
  const content: Cmd[][] = [[]];
  const startPage: Record<string, number> = {}; // id → 0-based index among content pages
  let y = TOP;
  const usable = BOTTOM - TOP;

  const newPage = () => { content.push([]); y = TOP; };
  const draw = (e: El) => {
    const cur = content[content.length - 1];
    if (e.k === 'text') {
      y += e.before;
      for (const l of e.lines) {
        y += e.lh;
        const x = e.align === 'center' ? BW / 2 : e.align === 'right' ? BW - MX : MX;
        cur.push({ t: 'text', s: l, font: e.font, color: e.color, align: e.align, x, y: y - e.lh * 0.28, rtl: e.rtl });
      }
    } else if (e.k === 'rule') {
      y += e.before; cur.push({ t: 'rule', x1: MX, x2: BW - MX, y, color: RULE, w: 2 }); y += 12;
    } else {
      y += e.before;
      for (let i = 0; i < e.n; i++) cur.push({ t: 'box', x: BW - MX - 30 - i * 40, y, size: 28, color: INK });
      y += 34;
    }
  };
  /** একটি ব্লক একসাথে রাখে; পাতার চেয়ে বড় হলে উপাদান-ধরে ভাগ হয়। */
  const place = (id: string | null, els: El[]) => {
    const h = els.reduce((a, e) => a + elHeight(e), 0);
    if (y + h > BOTTOM && h <= usable && y > TOP) newPage();
    else if (h > usable && y > TOP) {
      // পাতার চেয়ে বড় ব্লক: অন্তত শিরোনাম + পরের উপাদানের ৩ লাইন একসাথে না ধরলে নতুন পাতা (শিরোনাম একা পড়ে থাকবে না)
      const second = els[1];
      const lead = elHeight(els[0]) + (second && second.k === 'text' ? second.before + Math.min(3, second.lines.length) * second.lh : 0);
      if (y + lead > BOTTOM) newPage();
    }
    if (id) startPage[id] = content.length - 1;
    for (const e of els) {
      if (e.k === 'text' && e.lines.length > 1) {
        // বড় ব্লকে লাইন-ধরে ভাগ
        let rest = e.lines.slice(); let first = true;
        while (rest.length) {
          const room = Math.max(1, Math.floor((BOTTOM - y - (first ? e.before : 0)) / e.lh));
          const take = rest.slice(0, Math.min(rest.length, room));
          if (take.length < rest.length && take.length < 2 && y > TOP) { newPage(); continue; }
          draw({ ...e, lines: take, before: first ? e.before : 0 }); rest = rest.slice(take.length); first = false;
          if (rest.length) newPage();
        }
      } else {
        if (y + elHeight(e) > BOTTOM && y > TOP) newPage();
        draw(e);
      }
    }
  };
  const T = (text: string, font: string, color: string, lh: number, before = 0, align: 'left' | 'center' | 'right' = 'left', rtl = false): El =>
    ({ k: 'text', lines: wrap(text, INNER, measure(font)), font, color, lh, align, before, rtl });

  // ----- নির্দেশিকা পাতা (অনুমোদিত) -----
  const guideOrder = ['ruq-page-what', 'ruq-page-conditions', 'ruq-page-doctor'];
  const rank = (id: string) => { const i = guideOrder.indexOf(id); return i < 0 ? 99 : i; };
  const guides = [...input.pages].sort((a, b) => rank(a.id) - rank(b.id));
  if (guides.length) {
    place(null, [T('জানার কথা', F.h1, ACCENT, 66), { k: 'rule', before: 6 }]);
    for (const g of guides) {
      const els: El[] = [T(g.title_bn, F.h2, INK, 54, 26), T(g.body_bn, F.body, INK, 48, 10)];
      if (g.sources.length) els.push(T(`সূত্র: ${g.sources.map((s) => `${s.book} ${s.number}`).join(' · ')}`, F.small, MUTED, 34, 8));
      place(null, els);
    }
    newPage();
  }

  // ----- বিভাগ ও আইটেম -----
  for (const sec of input.sections) {
    const list = input.items.filter((i) => i.section === sec.id);
    if (!list.length) continue;
    // বিভাগের শিরোনাম পরের আইটেমের সাথে এক পাতায় রাখতে আলাদা করে মাপা
    const firstH = list[0] ? 400 : 0;
    if (y + 120 + firstH > BOTTOM && y > TOP) newPage();
    startPage[`sec:${sec.id}`] = content.length - 1;
    place(null, [T(sec.title_bn, F.h1, ACCENT, 66, 10), { k: 'rule', before: 4 }]);
    for (const it of list) {
      const els: El[] = [T(it.title_bn, F.h2, INK, 54, 30)];
      if (it.ikhtilaf_flag) els.push(T(`◆ মতভেদ আছে — ${POSTER_IKHTILAF_NOTE}`, F.meta, '#7A4B00', 38, 6));
      if (it.arabic_uthmani.trim()) els.push(T([it.arabic_uthmani, it.quran_extra?.arabic_uthmani].filter(Boolean).join(' ').replace(/\s۝\s/g, ' ◦ '), F.arabic, INK, 88, 14, 'center', true)); // ۝ (সব ফন্টে নেই) → ◦
      if (it.bangla_meaning) els.push(T(it.bangla_meaning, F.body, INK, 48, 12));
      if (it.how_bn) els.push(T(`কীভাবে: ${it.how_bn}`, F.meta, INK, 40, 10));
      if (it.scholar_note) els.push(T(it.scholar_note, F.meta, MUTED, 38, 10));
      if (it.recommended_count) {
        els.push(T(`পড়ার সংখ্যা: ${bn(Number(it.recommended_count))} বার`, F.meta, INK, 38, 12));
        if (Number(it.recommended_count) <= 10) els.push({ k: 'boxes', n: Number(it.recommended_count), before: 6 });
      }
      const grade = gradeBn(it.hadith_grade);
      els.push(T(`সূত্র: ${it.primary_source}${grade ? ` · মান: ${grade}` : ''}`, F.small, MUTED, 34, 12));
      els.push({ k: 'rule', before: 14 });
      place(it.id, els);
    }
  }

  // ----- সূচি (ঠিক ১ পাতা, বাকি পাতার আগে) -----
  const bodyPages = content.length;
  const COVER = 1, TOCP = 1; // কভার ১টি, সূচি ১টি
  const pn = (idx: number) => COVER + TOCP + idx + 1; // 1-based প্রদর্শন-নম্বর
  const toc: Cmd[] = [];
  let ty = TOP;
  const tpush = (s: string, font: string, color: string, lh: number, align: 'left' | 'right', x: number, same = false) => {
    if (!same) ty += lh;
    toc.push({ t: 'text', s, font, color, align, x, y: ty - lh * 0.28 });
  };
  tpush('সূচি', F.h1, ACCENT, 66, 'left', MX);
  toc.push({ t: 'rule', x1: MX, x2: BW - MX, y: ty + 12, color: RULE, w: 2 }); ty += 16;
  if (guides.length) { tpush('জানার কথা', F.body, INK, 52, 'left', MX); tpush(bn(pn(0)), F.body, INK, 52, 'right', BW - MX, true); }
  for (const sec of input.sections) {
    const list = input.items.filter((i) => i.section === sec.id);
    if (!list.length) continue;
    tpush(sec.title_bn, F.h2, ACCENT, 60, 'left', MX);
    for (const it of list) {
      const t = it.title_bn.length > 70 ? `${it.title_bn.slice(0, 68)}…` : it.title_bn;
      tpush(t, F.meta, INK, 38, 'left', MX + 24); tpush(bn(pn(startPage[it.id])), F.meta, INK, 38, 'right', BW - MX, true);
    }
  }

  // ----- কভার -----
  const cover: Cmd[] = [{ t: 'band', y: 90, h: 14, color: ACCENT }];
  let cy = 420;
  const ctext = (s: string, font: string, color: string, lh: number) => { for (const l of wrap(s, INNER, measure(font))) { cy += lh; cover.push({ t: 'text', s: l, font, color, align: 'center', x: BW / 2, y: cy - lh * 0.28 }); } };
  ctext('রুকইয়াহ শারইয়াহ', F.cover, ACCENT, 100);
  cy += 20; cover.push({ t: 'rule', x1: BW / 2 - 200, x2: BW / 2 + 200, y: cy, color: ACCENT, w: 3 });
  cy += 20; ctext('কুরআন ও সহীহ হাদীসে প্রমাণিত দোয়া ও আয়াত', F.coverSub, INK, 58);
  cy += 30; ctext('সূত্র ও মানসহ — নিজের ও পরিবারের হিফাযতের জন্য', F.body, MUTED, 48);
  cy = BH - 520;
  ctext('এই পুস্তিকার প্রতিটি আইটেম আলিম-অনুমোদিত ও সূত্র-যাচাইকৃত।', F.meta, INK, 40);
  ctext(input.footer, F.meta, INK, 40);
  cy += 30; ctext('তাসকীন', F.h2, ACCENT, 52);
  ctext(input.dateLabel, F.small, MUTED, 34);

  // ----- হেডার/ফুটার সংযোজন -----
  const all: Cmd[][] = [cover, toc, ...content];
  const decorated: BookletPage[] = all.map((cmds, idx) => {
    if (idx === 0) return { cmds };
    const extra: Cmd[] = [
      { t: 'text', s: 'রুকইয়াহ শারইয়াহ · তাসকীন', font: F.small, color: MUTED, align: 'left', x: MX, y: 100 },
      { t: 'rule', x1: MX, x2: BW - MX, y: 116, color: RULE, w: 1 },
      { t: 'rule', x1: MX, x2: BW - MX, y: BH - 116, color: RULE, w: 1 },
      { t: 'text', s: input.footer, font: F.small, color: MUTED, align: 'center', x: BW / 2, y: BH - 78 },
      { t: 'text', s: bn(idx + 1), font: F.meta, color: INK, align: 'center', x: BW / 2, y: BH - 38 },
    ];
    return { cmds: [...cmds, ...extra] };
  });
  void bodyPages; void pages;
  return decorated;
}

/** ক্যানভাসে একটি পৃষ্ঠা আঁকে (কেবল রেন্ডার; লজিক উপরে)। */
export function renderBookletPage(ctx: CanvasRenderingContext2D, page: BookletPage): void {
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, BW, BH);
  ctx.textBaseline = 'alphabetic';
  for (const c of page.cmds) {
    if (c.t === 'text') {
      ctx.font = c.font; ctx.fillStyle = c.color; ctx.textAlign = c.align; ctx.direction = c.rtl ? 'rtl' : 'ltr';
      ctx.fillText(c.s, c.x, c.y);
    } else if (c.t === 'rule') {
      ctx.strokeStyle = c.color; ctx.lineWidth = c.w; ctx.beginPath(); ctx.moveTo(c.x1, c.y); ctx.lineTo(c.x2, c.y); ctx.stroke();
    } else if (c.t === 'box') {
      ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.strokeRect(c.x, c.y, c.size, c.size);
    } else {
      ctx.fillStyle = c.color; ctx.fillRect(MX, c.y, BW - MX * 2, c.h);
    }
  }
  ctx.direction = 'ltr';
}
