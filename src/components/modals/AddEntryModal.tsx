import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { TaskeenItem } from '../../types';
import { LOOKUP_BOOKS, LookupResult, mapGrade, sourceString } from '../../lib/refLookup';

export default function AddEntryModal({ onAdd, onClose }: { onAdd: (item: TaskeenItem) => void; onClose: () => void }) {
  const [book, setBook] = useState<string>('bukhari');
  const [num, setNum] = useState<string>('');
  const [ayah, setAyah] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [found, setFound] = useState<LookupResult | null>(null);
  const [arabic, setArabic] = useState<string>('');
  const [source, setSource] = useState<string>('');
  const [grade, setGrade] = useState<string>('Unknown');
  const [fromDataset, setFromDataset] = useState<boolean>(false);

  const lookup = async () => {
    setErr('');
    setFound(null);
    setBusy(true);
    try {
      const isQuran = book === 'quran';
      const r = await invoke<LookupResult>('lookup_reference', {
        kind: isQuran ? 'quran' : 'hadith',
        book: isQuran ? '' : book,
        number: Number(num),
        ayah: isQuran ? Number(ayah) : null,
      });
      setFound(r);
      setSource(sourceString(r));
      setGrade(mapGrade(r.grades));
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const item: TaskeenItem = {
                id: 'custom-' + Date.now(),
                category: (fd.get('category') as TaskeenItem['category']) || 'dua',
                title_bn: String(fd.get('title') || ''),
                emotion_tag: String(fd.get('emotion') || 'ক্ষমা ও তাওবা'),
                arabic_uthmani: String(fd.get('arabic') || ''),
                bangla_meaning: String(fd.get('bangla') || ''),
                fazilat_text: String(fd.get('fazilat') || ''),
                story_title: String(fd.get('storyTitle') || 'প্রামাণিক ঘটনা'),
                story_context: String(fd.get('story') || ''),
                primary_source: String(fd.get('source') || ''),
                hadith_grade: String(fd.get('grade') || 'Unknown'),
                recommended_count: 33,
                verified: false,
                alim_note: fromDataset ? 'সূত্র থেকে আরবি এনে যুক্ত (অযাচাইকৃত — আলেমের যাচাই বাকি)' : 'ব্যক্তিগতভাবে যুক্ত (অযাচাইকৃত)',
              };
              onAdd(item);
            }}
            className="bg-white text-[#0F1A17] w-full max-w-lg rounded-2xl p-6 space-y-2.5 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-2"><h3 className="font-serif-bn font-bold text-base">নতুন এন্ট্রি যোগ করুন</h3><button type="button" onClick={() => onClose()}>✕</button></div>
            <div className="p-3 rounded-xl bg-[#F4F7F5] space-y-2">
              <p className="font-semibold text-[#0A4736]">সূত্র থেকে আরবি আনুন (ঐচ্ছিক, ইন্টারনেট লাগবে)</p>
              <div className="flex gap-2">
                <select value={book} onChange={(e) => setBook(e.target.value)} className="flex-1 px-2 py-1.5 rounded border bg-white">
                  {LOOKUP_BOOKS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
                </select>
                <input value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder={book === 'quran' ? 'সূরা' : 'নম্বর'} className="w-20 px-2 py-1.5 rounded border bg-white" />
                {book === 'quran' && (
                  <input value={ayah} onChange={(e) => setAyah(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="আয়াত" className="w-20 px-2 py-1.5 rounded border bg-white" />
                )}
                <button type="button" onClick={lookup} disabled={busy || !num || (book === 'quran' && !ayah)} className="px-3 rounded-lg bg-[#0E5A45] text-white font-semibold disabled:opacity-50">
                  {busy ? '…' : 'খুঁজুন'}
                </button>
              </div>
              {book === 'muslim' && <p className="text-[10px] text-[#5B6B66]">সহীহ মুসলিমের জন্য বড় ফাইল (~৮ MB) নামে, একটু সময় লাগবে।</p>}
              {err && <p className="text-[11px] text-[#8B2D2D]">{err}</p>}
              {found && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#5B6B66]">
                    পুরো হাদীস নিচে (সনদসহ) — শুধু দোয়ার অংশটুকু আরবি ঘরে বসান। {found.note}
                  </p>
                  <div dir="rtl" className="max-h-28 overflow-y-auto p-2 rounded border bg-white font-arabic-amiri text-sm leading-7">{found.arabic}</div>
                  {found.grades.length > 0 && (
                    <p className="text-[11px]">মান: {found.grades.map((g) => `${g.name}: ${g.grade}`).join(' · ')}</p>
                  )}
                  <button type="button" className="px-3 py-1 rounded-lg border border-[#0E5A45] text-[#0A4736] font-semibold" onClick={() => { setArabic(found.arabic); setFromDataset(true); }}>
                    আরবি ঘরে বসান
                  </button>
                </div>
              )}
            </div>
            <input name="title" required placeholder="শিরোনাম (বাংলায়)" className="w-full px-3 py-2 rounded border" />
            <div className="grid grid-cols-2 gap-2">
              <select name="category" className="w-full px-3 py-2 rounded border"><option value="dua">দোয়া</option><option value="durood">দরুদ</option><option value="istighfar">ইস্তেগফার</option></select>
              <select name="grade" value={grade} onChange={(e) => setGrade(e.target.value)} className="w-full px-3 py-2 rounded border"><option value="Unknown">হাদীসের মান: অযাচাইকৃত</option><option value="Sahih">সহীহ (Sahih)</option><option value="Hasan">হাসান (Hasan)</option><option value="Daif">যঈফ (Daif)</option></select>
            </div>
            <textarea name="arabic" required rows={2} value={arabic} onChange={(e) => setArabic(e.target.value)} dir="rtl" placeholder="আরবি পাঠ" className="w-full px-3 py-2 rounded border font-arabic-amiri text-base" />
            <textarea name="bangla" required rows={2} placeholder="বাংলা অনুবাদ" className="w-full px-3 py-2 rounded border" />
            <textarea name="fazilat" required rows={2} placeholder="ফজিলত" className="w-full px-3 py-2 rounded border" />
            <input name="source" required value={source} onChange={(e) => setSource(e.target.value)} placeholder="রেফারেন্স (যেমন: সহীহ মুসলিম: ২৭২৬)" className="w-full px-3 py-2 rounded border" />
            <textarea name="story" rows={2} placeholder="প্রামাণিক ঘটনা" className="w-full px-3 py-2 rounded border" />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#0E5A45] text-white font-semibold">সংরক্ষণ করুন</button>
          </form>
    </div>
  );
}
