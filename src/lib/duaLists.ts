/** Pure state helpers for personal dua lists (no React) so they can be tested alone. */

export interface DuaList {
  id: string;
  name: string;
  itemIds: string[];
  createdAt: string;
}

export interface ListsState {
  lists: DuaList[];
  /** dateKey (YYYY-MM-DD) -> listId -> item ids completed that day */
  progress: Record<string, Record<string, string[]>>;
}

export const EMPTY_LISTS: ListsState = { lists: [], progress: {} };
export const MAX_LISTS = 50;
export const MAX_ITEMS_PER_LIST = 200;
const KEEP_DAYS = 60;

export function sanitizeLists(raw: unknown): ListsState {
  const r = raw as Partial<ListsState> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.lists)) return { lists: [], progress: {} };
  const lists: DuaList[] = [];
  for (const l of r.lists.slice(0, MAX_LISTS)) {
    if (!l || typeof l.id !== 'string' || typeof l.name !== 'string') continue;
    const ids = Array.isArray(l.itemIds) ? [...new Set(l.itemIds.filter((x): x is string => typeof x === 'string'))].slice(0, MAX_ITEMS_PER_LIST) : [];
    lists.push({ id: l.id, name: l.name.slice(0, 60), itemIds: ids, createdAt: typeof l.createdAt === 'string' ? l.createdAt : new Date(0).toISOString() });
  }
  const progress: ListsState['progress'] = {};
  if (r.progress && typeof r.progress === 'object') {
    for (const [day, byList] of Object.entries(r.progress)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !byList || typeof byList !== 'object') continue;
      progress[day] = {};
      for (const [lid, ids] of Object.entries(byList)) if (Array.isArray(ids)) progress[day][lid] = ids.filter((x): x is string => typeof x === 'string');
    }
  }
  return { lists, progress };
}

export function createList(s: ListsState, name: string, id: string, now = new Date()): ListsState {
  const n = name.trim().slice(0, 60);
  if (!n || s.lists.length >= MAX_LISTS) return s;
  return { ...s, lists: [...s.lists, { id, name: n, itemIds: [], createdAt: now.toISOString() }] };
}

export const renameList = (s: ListsState, id: string, name: string): ListsState => {
  const n = name.trim().slice(0, 60);
  return n ? { ...s, lists: s.lists.map((l) => (l.id === id ? { ...l, name: n } : l)) } : s;
};

export const deleteList = (s: ListsState, id: string): ListsState => {
  const progress: ListsState['progress'] = {};
  for (const [d, m] of Object.entries(s.progress)) {
    const { [id]: _x, ...rest } = m;
    progress[d] = rest;
  }
  return { lists: s.lists.filter((l) => l.id !== id), progress };
};

export const addItem = (s: ListsState, listId: string, itemId: string): ListsState => ({
  ...s,
  lists: s.lists.map((l) =>
    l.id === listId && !l.itemIds.includes(itemId) && l.itemIds.length < MAX_ITEMS_PER_LIST ? { ...l, itemIds: [...l.itemIds, itemId] } : l
  ),
});

export const removeItem = (s: ListsState, listId: string, itemId: string): ListsState => ({
  ...s,
  lists: s.lists.map((l) => (l.id === listId ? { ...l, itemIds: l.itemIds.filter((x) => x !== itemId) } : l)),
});

export const moveItem = (s: ListsState, listId: string, index: number, dir: -1 | 1): ListsState => ({
  ...s,
  lists: s.lists.map((l) => {
    if (l.id !== listId) return l;
    const j = index + dir;
    if (index < 0 || index >= l.itemIds.length || j < 0 || j >= l.itemIds.length) return l;
    const ids = [...l.itemIds];
    [ids[index], ids[j]] = [ids[j], ids[index]];
    return { ...l, itemIds: ids };
  }),
});

export const doneOn = (s: ListsState, day: string, listId: string): string[] => s.progress[day]?.[listId] || [];

export function markDone(s: ListsState, day: string, listId: string, itemId: string): ListsState {
  const cur = doneOn(s, day, listId);
  if (cur.includes(itemId)) return s;
  const progress = { ...s.progress, [day]: { ...(s.progress[day] || {}), [listId]: [...cur, itemId] } };
  // keep only the most recent days
  const days = Object.keys(progress).sort();
  for (const d of days.slice(0, Math.max(0, days.length - KEEP_DAYS))) delete progress[d];
  return { ...s, progress };
}

export function resetDay(s: ListsState, day: string, listId: string): ListsState {
  const m = { ...(s.progress[day] || {}) };
  delete m[listId];
  return { ...s, progress: { ...s.progress, [day]: m } };
}
