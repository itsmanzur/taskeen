import { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { RuqyahNotesApi } from '../hooks/useRuqyahNotes';
import { MAX_NOTE } from '../lib/ruqyahNotes';
import { getLocalDateKey } from '../lib/date';

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });
const fmt = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); };

/** ব্যক্তিগত নোট: নিজের আমল/অনুভূতির কথা লিখে রাখা। কোনো বিশ্লেষণ, গণনা বা মূল্যায়ন নেই। */
export default function RuqyahNotes({ api, notify, onOpenDiary }: { api: RuqyahNotesApi; notify: (m: string) => void; onOpenDiary?: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const save = () => {
    if (!text.trim()) return;
    api.add({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: getLocalDateKey(), text, createdAt: Date.now() });
    setText('');
    notify('নোট সংরক্ষিত হয়েছে।');
  };
  return (
    <div className="ts-bento-card p-4 space-y-2">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center justify-between text-left">
        <h3 className="font-serif-bn font-bold text-sm flex items-center gap-2"><Lock className="w-4 h-4" /> আমার ব্যক্তিগত নোট</h3>
        <span className="text-xs opacity-70">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="space-y-3">
          <p className="text-[11px] opacity-75 leading-5">শুধু আপনার ডিভাইসে, এনক্রিপ্টেড। অ্যাপ এগুলো পড়ে কোনো বিশ্লেষণ বা মূল্যায়ন করে না; সংখ্যা, স্কোর বা ধারাবাহিকতাও গোনা হয় না।</p>
          <textarea value={text} maxLength={MAX_NOTE} onChange={(e) => setText(e.target.value)} placeholder="নিজের কথা, দোয়া বা অনুভূতি…" aria-label="নতুন নোট"
            className="w-full min-h-[110px] px-3 py-2 rounded-xl border border-[#D2DDD8] bg-transparent text-sm leading-relaxed" />
          <div className="flex items-center justify-between gap-2">
            <button onClick={save} disabled={!text.trim()} className="px-4 py-2 rounded-xl bg-[#0E5A45] text-white text-xs font-semibold disabled:opacity-40">নোট সংরক্ষণ</button>
            {onOpenDiary && <button onClick={onOpenDiary} className="text-[11px] underline opacity-80">আমার ডায়েরিতে যান</button>}
          </div>
          <ul className="space-y-2 sensitive-data">
            {api.notes.map((n) => (
              <li key={n.id} className="rounded-xl border border-[#DCE3E0] p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] opacity-70">
                  <span>{fmt(n.date)}</span>
                  <button aria-label="নোট মুছুন" onClick={() => { if (window.confirm('এই নোট মুছে ফেলবেন? ফেরানো যাবে না।')) { api.remove(n.id); notify('নোট মুছে ফেলা হয়েছে।'); } }}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <p className="text-sm leading-7 whitespace-pre-wrap">{n.text}</p>
              </li>
            ))}
            {api.notes.length === 0 && <li className="text-xs opacity-70">এখনো কোনো নোট নেই।</li>}
          </ul>
          {api.notes.length > 0 && <p className="text-[10px] opacity-60">মোট {bn(api.notes.length)}টি নোট</p>}
        </div>
      )}
    </div>
  );
}
