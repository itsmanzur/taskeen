import { useCallback, useState } from 'react';
import * as L from '../lib/duaLists';
import { getLocalDateKey } from '../lib/date';

const KEY = 'taskeen_dua_lists_v1';

/** Personal dua lists + per-day completion. Stored through the encrypted localStorage shim (and so in backups). */
export function useDuaLists() {
  const [state, setState] = useState<L.ListsState>(() => {
    try { return L.sanitizeLists(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return L.EMPTY_LISTS; }
  });

  const apply = useCallback((fn: (s: L.ListsState) => L.ListsState) => {
    setState((prev) => {
      const next = fn(prev);
      if (next !== prev) { try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } }
      return next;
    });
  }, []);

  const today = () => getLocalDateKey();
  return {
    lists: state.lists,
    create: (name: string) => {
      const id = `list-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      apply((s) => L.createList(s, name, id));
      return id;
    },
    rename: (id: string, name: string) => apply((s) => L.renameList(s, id, name)),
    remove: (id: string) => apply((s) => L.deleteList(s, id)),
    addItem: (id: string, itemId: string) => apply((s) => L.addItem(s, id, itemId)),
    removeItem: (id: string, itemId: string) => apply((s) => L.removeItem(s, id, itemId)),
    move: (id: string, index: number, dir: -1 | 1) => apply((s) => L.moveItem(s, id, index, dir)),
    doneToday: (id: string) => L.doneOn(state, today(), id),
    markDone: (id: string, itemId: string) => apply((s) => L.markDone(s, today(), id, itemId)),
    resetToday: (id: string) => apply((s) => L.resetDay(s, today(), id)),
  };
}

export type DuaListsApi = ReturnType<typeof useDuaLists>;
