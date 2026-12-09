/** রুকইয়াহ হাবের ব্যক্তিগত নোট (#২৫ ধাপ ৫)। শুধু লেখা জমা থাকে — কোনো গণনা, স্কোর, মেজাজ-বিশ্লেষণ, স্ট্রিক বা ব্যাখ্যা নেই। */
export interface RuqyahNote { id: string; date: string; text: string; createdAt: number }

export const MAX_NOTE = 5000;
export const MAX_NOTES = 500;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeNotes(v: unknown): RuqyahNote[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: RuqyahNote[] = [];
  for (const raw of v) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id : '';
    const text = typeof o.text === 'string' ? o.text.slice(0, MAX_NOTE) : '';
    if (!id || seen.has(id) || !DATE_RE.test(String(o.date)) || !text.trim()) continue;
    seen.add(id);
    out.push({ id, date: String(o.date), text, createdAt: Number.isFinite(Number(o.createdAt)) ? Number(o.createdAt) : 0 });
  }
  return sortNotes(out).slice(0, MAX_NOTES);
}

export const sortNotes = (n: RuqyahNote[]) => [...n].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

/** ফাঁকা লেখা যোগ হয় না। নতুন তালিকা ফেরত দেয়। */
export function addNote(list: RuqyahNote[], note: RuqyahNote): RuqyahNote[] {
  if (!note.text.trim()) return list;
  return sanitizeNotes([...list, { ...note, text: note.text.trim() }]);
}
export const removeNote = (list: RuqyahNote[], id: string): RuqyahNote[] => list.filter((n) => n.id !== id);
