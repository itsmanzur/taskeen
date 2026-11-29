import { useCallback, useMemo, useState } from 'react';
import { TaskeenItem } from '../types';
import { ReviewLedger } from './useReviewLedger';
import { analyzePeers, mergePeer, parsePeerBundle, PeerAnalysis, PeerBundle } from '../lib/peerReview';

const KEY = 'taskeen_peer_reviews_v1';
const EMPTY: PeerAnalysis = { opinions: [], conflict: false, reasons: [] };

/** Other alims' review exports, kept separate from the local ledger (never merged into it). */
export function usePeerReviews(items: TaskeenItem[], review: ReviewLedger) {
  const [peers, setPeers] = useState<PeerBundle[]>(() => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  });

  const persist = (next: PeerBundle[]) => {
    setPeers(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };

  const importText = (text: string): { ok: boolean; message: string } => {
    try {
      const bundle = parsePeerBundle(text);
      if (bundle.reviewer.trim().toLowerCase() === review.reviewerName.trim().toLowerCase() && review.reviewerName.trim()) {
        return { ok: false, message: 'এই ফাইলটি আপনার নিজের নামে — অন্য আলেমের ফাইল দিন' };
      }
      const { list, result } = mergePeer(peers, bundle);
      if (result === 'older') return { ok: false, message: `${bundle.reviewer}-এর এর চেয়ে নতুন ফাইল আগেই ইমপোর্ট করা আছে` };
      persist(list);
      const n = Object.keys(bundle.reviews).length;
      return { ok: true, message: `${bundle.reviewer}-এর ${n.toLocaleString('bn-BD')}টি এন্ট্রির রিভিউ ${result === 'updated' ? 'হালনাগাদ' : 'ইমপোর্ট'} হয়েছে` };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  };

  const remove = (reviewer: string) => persist(peers.filter((p) => p.reviewer !== reviewer));

  const analysisOf = useCallback(
    (item: TaskeenItem): PeerAnalysis => {
      if (!peers.length) return EMPTY;
      const mine = review.historyOf(item.id)[0];
      return analyzePeers(item, review.hashes[item.id], mine, peers);
    },
    [peers, review]
  );

  const conflictIds = useMemo(() => {
    const s = new Set<string>();
    if (!peers.length) return s;
    for (const it of items) if (analysisOf(it).conflict) s.add(it.id);
    return s;
  }, [items, peers, analysisOf]);

  return { peers, importText, remove, analysisOf, conflictIds, conflictOf: (id: string) => conflictIds.has(id) };
}

export type PeerReviews = ReturnType<typeof usePeerReviews>;
