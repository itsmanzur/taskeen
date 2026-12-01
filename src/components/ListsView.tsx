import { useMemo, useState } from 'react';
import { TaskeenItem } from '../types';
import { DuaListsApi } from '../hooks/useDuaLists';
import { ReadingPrefs } from '../hooks/useReadingPrefs';
import { Notify } from '../lib/constants';
import GuidedSession from './GuidedSession';

const SUGGESTED_NAMES = ['সকালের যিকির', 'সন্ধ্যার যিকির', 'ঘুমের আগে', 'ফজরের পর', 'নামাজের পর'];
const bn = (n: number) => n.toLocaleString('bn-BD');

export default function ListsView({
  items,
  api,
  reading,
  onCount,
  onOpenPoster,
  notify,
}: {
  items: TaskeenItem[];
  api: DuaListsApi;
  reading: ReadingPrefs;
  onCount: (itemId: string, delta: number) => void;
  onOpenPoster: (title: string, items: TaskeenItem[]) => void;
  notify: Notify;
}) {
  const [selectedId, setSelectedId] = useState<string>(api.lists[0]?.id || '');
  const [newName, setNewName] = useState<string>('');
  const [query, setQuery] = useState<string>('');
  const [guided, setGuided] = useState<boolean>(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const list = api.lists.find((l) => l.id === selectedId) || null;
  const listItems = list ? list.itemIds.map((id) => byId.get(id)).filter((x): x is TaskeenItem => Boolean(x)) : [];
  const done = list ? api.doneToday(list.id) : [];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !list) return [];
    return items
      .filter((i) => !list.itemIds.includes(i.id))
      .filter((i) => `${i.title_bn} ${i.emotion_tag} ${i.primary_source} ${i.bangla_meaning}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, items, list]);

  const create = (name: string) => {
    if (!name.trim()) return;
    const id = api.create(name);
    setSelectedId(id);
    setNewName('');
    setRenaming(null);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto w-full space-y-4 animate-view">
      <div className="ts-bento-card ts-card-accent-left p-5">
        <h2 className="font-serif-bn font-bold text-xl">আমার তালিকা ও গাইডেড পাঠ</h2>
        <p className="text-xs opacity-70 mt-1">নিজের মতো করে দোয়ার তালিকা বানান (যেমন "ঘুমের আগে")। "শুরু করুন" চাপলে ফুলস্ক্রিনে একটার পর একটা পড়া ও গণনা চলবে।</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <aside className="lg:col-span-4 ts-bento-card p-4 space-y-3 text-sm">
          {api.lists.length === 0 && <p className="text-xs opacity-70">এখনও কোনো তালিকা নেই। নিচে নাম দিয়ে প্রথমটি বানান।</p>}
          {api.lists.map((l) => {
            const d = api.doneToday(l.id).filter((id) => l.itemIds.includes(id)).length;
            return (
              <button key={l.id} onClick={() => { setSelectedId(l.id); setConfirmDelete(false); setGuided(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg border ${l.id === selectedId ? 'border-[#0E5A45] bg-[#E6F2EE] text-[#0A4736] font-semibold' : 'border-transparent hover:bg-black/5'}`}>
                <div className="flex justify-between gap-2"><span className="truncate">{l.name}</span><span className="font-mono-code text-xs opacity-75">{bn(d)}/{bn(l.itemIds.length)}</span></div>
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#DCE3E0] space-y-2">
            <div className="flex gap-2">
              <input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(newName); }} placeholder="নতুন তালিকার নাম" maxLength={60} className="flex-1 px-2.5 py-1.5 rounded border border-[#D2DDD8] bg-transparent text-xs" />
              <button onClick={() => create(newName)} disabled={!newName.trim()} className="px-3 rounded-lg bg-[#0E5A45] text-white text-xs font-semibold disabled:opacity-50">+ যোগ</button>
            </div>
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_NAMES.filter((n) => !api.lists.some((l) => l.name === n)).map((n) => (
                <button key={n} onClick={() => create(n)} className="px-2 py-0.5 rounded-full border border-[#D2DDD8] text-[11px] hover:bg-black/5">+ {n}</button>
              ))}
            </div>
          </div>
        </aside>

        <section className="lg:col-span-8 ts-bento-card p-5 space-y-3 text-sm">
          {!list ? (
            <p className="opacity-70 text-sm">বাঁ পাশ থেকে একটি তালিকা বেছে নিন বা নতুন বানান।</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renaming !== null ? (
                  <input autoFocus value={renaming} onChange={(e) => setRenaming(e.target.value)} maxLength={60}
                    onBlur={() => { api.rename(list.id, renaming); setRenaming(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { api.rename(list.id, renaming); setRenaming(null); } if (e.key === 'Escape') setRenaming(null); }}
                    className="px-2.5 py-1 rounded border border-[#0E5A45] bg-transparent font-bold" />
                ) : (
                  <h3 className="font-serif-bn font-bold text-lg">{list.name} <button className="text-xs font-normal opacity-60 underline ml-1" onClick={() => setRenaming(list.name)}>নাম বদলান</button></h3>
                )}
                <div className="flex gap-2">
                  <button disabled={!listItems.length} onClick={() => setGuided(true)} className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white font-semibold disabled:opacity-40">▶ শুরু করুন</button>
                  <button disabled={!listItems.length} onClick={() => list && onOpenPoster(list.name, listItems)} className="px-4 py-2 rounded-xl border border-[#0E5A45] text-[#0A4736] font-semibold disabled:opacity-40">PDF / পোস্টার</button>
                  {done.length > 0 && <button onClick={() => { api.resetToday(list.id); notify('আজকের অগ্রগতি মুছে ফেলা হয়েছে'); }} className="px-3 py-2 rounded-xl border border-[#D2DDD8] text-xs">আজকের হিসাব রিসেট</button>}
                </div>
              </div>

              {listItems.length === 0 ? (
                <p className="text-xs opacity-70">তালিকা খালি। নিচের খোঁজ-ঘর থেকে দোয়া যোগ করুন।</p>
              ) : (
                <ol className="space-y-1.5">
                  {listItems.map((it, i) => (
                    <li key={it.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-black/5">
                      <span className="w-5 text-xs opacity-60">{bn(i + 1)}</span>
                      <span className="flex-1 truncate">{it.title_bn} <span className="text-[11px] opacity-60 font-mono-code">· {it.primary_source}</span></span>
                      {done.includes(it.id) && <span className="text-[#0A4736] text-xs">✓ আজ</span>}
                      <button aria-label="উপরে" onClick={() => api.move(list.id, i, -1)} disabled={i === 0} className="px-1.5 disabled:opacity-30">↑</button>
                      <button aria-label="নিচে" onClick={() => api.move(list.id, i, 1)} disabled={i === listItems.length - 1} className="px-1.5 disabled:opacity-30">↓</button>
                      <button aria-label="সরান" onClick={() => api.removeItem(list.id, it.id)} className="px-1.5 text-[#8B2D2D]">✕</button>
                    </li>
                  ))}
                </ol>
              )}
              {list.itemIds.length !== listItems.length && <p className="text-[11px] text-[#8B2D2D]">{bn(list.itemIds.length - listItems.length)}টি এন্ট্রি আর পাওয়া যায়নি (মুছে ফেলা হয়েছে) — গাইডেড পাঠে বাদ যাবে।</p>}

              <div className="pt-3 border-t border-[#DCE3E0] space-y-1.5">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="দোয়া যোগ করতে খুঁজুন (শিরোনাম, বিষয়, সূত্র)…" className="w-full px-3 py-2 rounded border border-[#D2DDD8] bg-transparent text-xs" />
                {results.map((r) => (
                  <button key={r.id} onClick={() => { api.addItem(list.id, r.id); notify(`"${r.title_bn}" যোগ হয়েছে`); }} className="w-full text-left px-3 py-1.5 rounded-lg border border-[#D2DDD8] text-xs hover:bg-black/5">
                    + {r.title_bn} <span className="opacity-60 font-mono-code">· {r.primary_source}</span>
                  </button>
                ))}
                {query.trim() && results.length === 0 && <p className="text-[11px] opacity-60">কিছু পাওয়া যায়নি।</p>}
              </div>

              <div className="pt-3 border-t border-[#DCE3E0] text-xs">
                {confirmDelete ? (
                  <span className="flex items-center gap-2">
                    "{list.name}" মুছবেন?
                    <button onClick={() => { api.remove(list.id); setSelectedId(''); setConfirmDelete(false); }} className="px-2.5 py-1 rounded bg-[#8B2D2D] text-white">হ্যাঁ, মুছুন</button>
                    <button onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 rounded border">না</button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmDelete(true)} className="underline text-[#8B2D2D]">তালিকাটি মুছুন</button>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {guided && list && listItems.length > 0 && (
        <GuidedSession
          title={list.name}
          items={listItems}
          doneIds={done}
          reading={reading}
          onCount={onCount}
          onItemDone={(id) => api.markDone(list.id, id)}
          onExit={() => setGuided(false)}
        />
      )}
    </div>
  );
}
