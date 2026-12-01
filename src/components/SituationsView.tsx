import { useMemo, useState } from 'react';
import { TaskeenItem } from '../types';
import { itemsFor, searchSituations, SITUATIONS } from '../lib/situations';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

export default function SituationsView({
  items, statusOf, onOpenItem,
}: {
  items: TaskeenItem[];
  statusOf: (id: string) => string;
  onOpenItem: (item: TaskeenItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string>(SITUATIONS[0].id);
  const shown = useMemo(() => searchSituations(query, items), [query, items]);
  const current = shown.find((s) => s.id === openId) || shown[0];
  const list = current ? itemsFor(current, items) : [];

  return (
    <div className="p-6 max-w-6xl mx-auto w-full space-y-4 animate-view">
      <div className="ts-bento-card ts-card-accent-left p-5 space-y-3">
        <div>
          <h2 className="font-serif-bn font-bold text-xl">পরিস্থিতি অনুযায়ী দোয়া</h2>
          <p className="text-xs opacity-70 mt-1">সফর, বৃষ্টি, অসুস্থতা… যে অবস্থায় আছেন তা বেছে নিলে লাইব্রেরির সংশ্লিষ্ট দোয়াগুলো এক জায়গায় পাবেন।</p>
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="পরিস্থিতি বা দোয়া খুঁজুন (যেমন: বৃষ্টি, সফর)"
          className="w-full px-3 py-2 rounded-lg border text-sm bg-transparent" aria-label="পরিস্থিতি খুঁজুন" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 ts-bento-card p-3 space-y-1.5 self-start">
          {shown.length === 0 && <p className="text-xs opacity-70 p-2">কোনো পরিস্থিতি মেলেনি।</p>}
          {shown.map((s) => {
            const n = itemsFor(s, items).length;
            const active = current?.id === s.id;
            return (
              <button key={s.id} onClick={() => setOpenId(s.id)} aria-pressed={active}
                className={`w-full text-left px-3 py-2 rounded-lg border transition ${active ? 'bg-[#0E5A45] text-white border-[#0E5A45]' : 'border-transparent hover:bg-black/5'}`}>
                <span className="flex justify-between items-center text-sm font-semibold"><span>{s.label}</span><span className="text-xs opacity-75">{bn(n)}টি</span></span>
                <span className="block text-[11px] opacity-75">{s.hint}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-2">
          {current && (
            <h3 className="font-serif-bn font-bold px-1">{current.label}</h3>
          )}
          {list.length === 0 && current && (
            <div className="ts-bento-card p-5 text-sm opacity-80">এই পরিস্থিতির জন্য লাইব্রেরিতে এখনো কোনো এন্ট্রি নেই। দোয়া যোগ করলে এখানে দেখা যাবে।</div>
          )}
          {list.map((it) => {
            const st = statusOf(it.id);
            const flagged = st === 'needs_fix' || st === 'outdated';
            return (
              <div key={it.id} className="ts-bento-card p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="font-serif-bn font-bold text-sm">{it.title_bn}</div>
                  <p dir="rtl" className="font-arabic-amiri text-lg leading-loose line-clamp-1">{it.arabic_uthmani}</p>
                  <p className="text-xs opacity-75 line-clamp-2">{it.bangla_meaning}</p>
                  <p className="text-[11px] opacity-60">সূত্র: {it.primary_source}</p>
                  <div className="flex gap-1.5 text-[10px]">
                    {!it.verified && <span className="px-1.5 py-0.5 rounded bg-[#FDF3E7] text-[#8A4F0B]">অযাচাইকৃত</span>}
                    {flagged && <span className="px-1.5 py-0.5 rounded bg-[#FBE9E9] text-[#9B1C1C]">পর্যালোচনায় সংশোধন দরকার</span>}
                  </div>
                </div>
                <button onClick={() => onOpenItem(it)} className="px-3 py-1.5 rounded-lg bg-[#0E5A45] text-white text-xs font-semibold">পড়ুন →</button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
