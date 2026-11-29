import type { ReviewRecord, StoryGrade } from '../hooks/useReviewLedger';
import type { TaskeenItem } from '../types';

export interface PeerCorrection {
  primary_source?: string;
  hadith_grade?: string;
  reviewer: string;
  at: string;
}

export interface PeerBundle {
  reviewer: string;
  exported_at: string;
  imported_at: string;
  reviews: Record<string, ReviewRecord[]>;
  corrections: Record<string, PeerCorrection>;
}

export interface PeerOpinion {
  reviewer: string;
  record?: ReviewRecord;
  /** The peer reviewed exactly the content currently shown here (same SHA-256). */
  current: boolean;
  correction?: PeerCorrection;
}

export interface PeerAnalysis {
  opinions: PeerOpinion[];
  conflict: boolean;
  reasons: string[];
}

const HASH = /^[0-9a-f]{64}$/;
const STORY: StoryGrade[] = ['sahih', 'hasan', 'daif', 'popular', 'unknown'];
const CHECK_KEYS = ['arabic', 'meaning', 'reference', 'grade', 'story'] as const;
export const MAX_PEER_FILE_BYTES = 8 * 1024 * 1024;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const validDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** Validates and sanitises another alim's review export. Throws an Error with a Bengali message. */
export function parsePeerBundle(text: string, now: Date = new Date()): PeerBundle {
  if (text.length > MAX_PEER_FILE_BYTES) throw new Error('ফাইল অনেক বড়');
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('ফাইলটি সঠিক JSON নয়'); }
  if (!raw || raw.format !== 'taskeen-review-export') throw new Error('এটি তাসকীনের রিভিউ-এক্সপোর্ট ফাইল নয়');
  if (raw.version !== 1) throw new Error('এই ফাইলের সংস্করণ সমর্থিত নয়');
  const reviewer = str(raw.reviewer, 80).trim();
  if (!reviewer) throw new Error('ফাইলে রিভিউয়ারের নাম নেই — আগে নিজের নাম দিয়ে এক্সপোর্ট করতে বলুন');

  const reviews: Record<string, ReviewRecord[]> = {};
  let n = 0;
  for (const [id, list] of Object.entries(raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {})) {
    if (id.length > 80 || !Array.isArray(list)) continue;
    const clean: ReviewRecord[] = [];
    for (const r of list.slice(0, 50) as any[]) {
      if (!r || (r.status !== 'approved' && r.status !== 'needs_fix')) continue;
      if (!HASH.test(String(r.content_hash)) || !validDate(r.at)) continue;
      const checks: any = {};
      for (const k of CHECK_KEYS) checks[k] = r.checks?.[k] === true;
      clean.push({
        id: str(r.id, 40) || `peer-${n}`,
        reviewer: str(r.reviewer, 80) || reviewer,
        at: r.at,
        status: r.status,
        checks,
        story_grade: STORY.includes(r.story_grade) ? r.story_grade : 'unknown',
        note: str(r.note, 2000),
        content_hash: r.content_hash,
      });
      if (++n > 20000) throw new Error('ফাইলে অতিরিক্ত রেকর্ড');
    }
    if (clean.length) reviews[id] = clean;
  }

  const corrections: Record<string, PeerCorrection> = {};
  for (const [id, c] of Object.entries(raw.corrections && typeof raw.corrections === 'object' ? raw.corrections : {}) as [string, any][]) {
    if (id.length > 80 || !c || typeof c !== 'object') continue;
    const primary_source = str(c.primary_source, 300).trim();
    const hadith_grade = str(c.hadith_grade, 60).trim();
    if (!primary_source && !hadith_grade) continue;
    corrections[id] = {
      ...(primary_source ? { primary_source } : {}),
      ...(hadith_grade ? { hadith_grade } : {}),
      reviewer: str(c.reviewer, 80) || reviewer,
      at: validDate(c.at) ? c.at : now.toISOString(),
    };
  }
  if (!Object.keys(reviews).length && !Object.keys(corrections).length) throw new Error('ফাইলে কোনো রিভিউ বা সংশোধন নেই');

  return {
    reviewer,
    exported_at: validDate(raw.exported_at) ? raw.exported_at : now.toISOString(),
    imported_at: now.toISOString(),
    reviews,
    corrections,
  };
}

/** Adds/replaces a peer by reviewer name; keeps the newer export. Returns the new list and what happened. */
export function mergePeer(list: PeerBundle[], incoming: PeerBundle): { list: PeerBundle[]; result: 'added' | 'updated' | 'older' } {
  const key = incoming.reviewer.trim().toLowerCase();
  const i = list.findIndex((p) => p.reviewer.trim().toLowerCase() === key);
  if (i === -1) return { list: [...list, incoming], result: 'added' };
  if (list[i].exported_at >= incoming.exported_at) return { list, result: 'older' };
  const next = [...list];
  next[i] = incoming;
  return { list: next, result: 'updated' };
}

const latest = (recs: ReviewRecord[] | undefined) => (recs && recs.length ? [...recs].sort((a, b) => b.at.localeCompare(a.at))[0] : undefined);

/**
 * Compares the peers' opinions on one entry with the local one.
 * Conflict = reviewers of the *same content* disagree on approve/needs-fix or the story grade,
 * or a peer's proposed source/grade differs from what is shown here.
 */
export function analyzePeers(
  item: Pick<TaskeenItem, 'primary_source' | 'hadith_grade'> & { id: string },
  myHash: string | undefined,
  mine: ReviewRecord | undefined,
  peers: PeerBundle[]
): PeerAnalysis {
  const opinions: PeerOpinion[] = [];
  for (const p of peers) {
    const record = latest(p.reviews[item.id]);
    const correction = p.corrections[item.id];
    if (!record && !correction) continue;
    opinions.push({ reviewer: p.reviewer, record, current: Boolean(record && myHash && record.content_hash === myHash), correction });
  }
  const reasons: string[] = [];
  const votes: { who: string; status: string; story: StoryGrade }[] = [];
  if (mine && myHash && mine.content_hash === myHash) votes.push({ who: 'আপনি', status: mine.status, story: mine.story_grade });
  for (const o of opinions) if (o.current && o.record) votes.push({ who: o.reviewer, status: o.record.status, story: o.record.story_grade });

  if (new Set(votes.map((v) => v.status)).size > 1) reasons.push('অনুমোদন নিয়ে মতভেদ');
  const stories = votes.filter((v) => v.status === 'approved' && v.story !== 'unknown');
  if (new Set(stories.map((v) => v.story)).size > 1) reasons.push('ঘটনার মান নিয়ে মতভেদ');
  for (const o of opinions) {
    const c = o.correction;
    if (!c) continue;
    if (c.primary_source && c.primary_source !== item.primary_source) reasons.push(`${o.reviewer}: ভিন্ন সূত্র প্রস্তাব`);
    if (c.hadith_grade && c.hadith_grade !== item.hadith_grade) reasons.push(`${o.reviewer}: ভিন্ন মান প্রস্তাব`);
  }
  return { opinions, conflict: reasons.length > 0, reasons };
}
