import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { RuqyahNote, addNote, removeNote, sanitizeNotes } from '../lib/ruqyahNotes';

const KEY = 'taskeen_ruqyah_notes_v1';

const load = (): RuqyahNote[] => {
  try { return sanitizeNotes(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return []; }
};

/** রুকইয়াহ ব্যক্তিগত নোট — ডায়েরির মতোই এনক্রিপ্টেড স্টোরেজে (storage shim) ও নেটিভ ডিবিতে মিরর। অ্যাপ এগুলো পড়ে বিশ্লেষণ করে না। */
export function useRuqyahNotes() {
  const [notes, setNotes] = useState<RuqyahNote[]>(load);
  const commit = (next: RuqyahNote[]) => {
    setNotes(next);
    try {
      const json = JSON.stringify(next);
      localStorage.setItem(KEY, json);
      invoke('upsert_user_kv', { key: KEY, value: json }).catch(() => {});
    } catch { /* ignore */ }
  };
  const add = (note: RuqyahNote) => commit(addNote(notes, note));
  const remove = (id: string) => commit(removeNote(notes, id));
  return { notes, add, remove };
}
export type RuqyahNotesApi = ReturnType<typeof useRuqyahNotes>;
