import { useState } from 'react';
import { series, summarize, TasbihHistory } from '../lib/tasbihHistory';

const bn = (n: number) => Math.round(n).toLocaleString('bn-BD', { useGrouping: false });
const RANGES = [7, 30, 90] as const;

export default function TasbihHistoryChart({ history }: { history: TasbihHistory }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const pts = series(history, days);
  const s = summarize(pts);
  const max = Math.max(1, ...pts.map((p) => p.value));
  const W = 320, H = 90, gap = days > 30 ? 0.5 : 2;
  const bw = (W - gap * (days - 1)) / days;
  const fmt = (d: Date) => d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">দৈনিক পাঠ</span>
        <div className="flex gap-1" role="group" aria-label="সময়কাল">
          {RANGES.map((r) => (
            <button key={r} onClick={() => setDays(r)} aria-pressed={days === r}
              className={`px-2 py-0.5 rounded text-[11px] border ${days === r ? 'bg-[#0E5A45] text-white border-[#0E5A45]' : 'border-[#DCE3E0]'}`}>{bn(r)} দিন</button>
          ))}
        </div>
      </div>
      {s.total === 0 ? (
        <p className="text-xs opacity-70 py-4 text-center">এই সময়ে কোনো পাঠ নেই। গণনা শুরু করলে এখানে দেখা যাবে।</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H + 14}`} className="w-full" role="img"
          aria-label={`শেষ ${bn(days)} দিনে মোট ${bn(s.total)} বার, সর্বোচ্চ দিন ${s.best ? bn(s.best.value) : '০'}`}>
          <title>{`শেষ ${bn(days)} দিনের দৈনিক পাঠ`}</title>
          {pts.map((p, i) => {
            const h = p.value === 0 ? 1 : Math.max(2, (p.value / max) * H);
            return (
              <rect key={p.key} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx={bw > 4 ? 2 : 0}
                fill={p.value === 0 ? 'currentColor' : '#0E5A45'} opacity={p.value === 0 ? 0.15 : 1}>
                <title>{`${fmt(p.date)}: ${bn(p.value)} বার`}</title>
              </rect>
            );
          })}
          <text x="0" y={H + 11} fontSize="9" fill="currentColor" opacity="0.6">{fmt(pts[0].date)}</text>
          <text x={W} y={H + 11} fontSize="9" textAnchor="end" fill="currentColor" opacity="0.6">{fmt(pts[pts.length - 1].date)}</text>
        </svg>
      )}
      <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
        <div><strong className="block text-sm font-mono-code">{bn(s.total)}</strong>মোট</div>
        <div><strong className="block text-sm font-mono-code">{bn(s.average)}</strong>দৈনিক গড়</div>
        <div><strong className="block text-sm font-mono-code">{s.best ? bn(s.best.value) : '০'}</strong>সেরা দিন</div>
        <div><strong className="block text-sm font-mono-code">{bn(s.streak)}</strong>টানা দিন</div>
      </div>
      <p className="text-[10px] opacity-60">ইতিহাস এই সংস্করণ থেকে জমতে শুরু করেছে; আগের পাঠ দিনভিত্তিক ছিল না, তাই দেখানো যায় না।</p>
    </div>
  );
}
