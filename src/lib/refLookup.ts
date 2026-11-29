export interface LookupGrade { name: string; grade: string }
export interface LookupResult {
  kind: 'hadith' | 'quran';
  book_bn: string;
  number: string;
  arabic: string;
  grades: LookupGrade[];
  url: string;
  note: string;
}

export const LOOKUP_BOOKS: { key: string; label: string }[] = [
  { key: 'bukhari', label: 'সহীহ বুখারী' },
  { key: 'muslim', label: 'সহীহ মুসলিম' },
  { key: 'abudawud', label: 'সুনানে আবু দাউদ' },
  { key: 'tirmidhi', label: 'জামে তিরমিযী' },
  { key: 'nasai', label: 'সুনানে নাসায়ী' },
  { key: 'ibnmajah', label: 'সুনানে ইবনে মাজাহ' },
  { key: 'malik', label: 'মুয়াত্তা ইমাম মালেক' },
  { key: 'quran', label: 'কুরআন (সূরা:আয়াত)' },
];

/** Maps the dataset's grade labels to the app's grade; 'Unknown' unless every grader agrees. A mixed "Hasan Sahih" is taken conservatively as Hasan. */
export function mapGrade(grades: LookupGrade[]): 'Sahih' | 'Hasan' | 'Daif' | 'Unknown' {
  const norm = grades
    .map((g) => g.grade.toLowerCase())
    .map((g) => (g.includes('hasan') ? 'Hasan' : g.includes('sahih') ? 'Sahih' : g.includes('da') ? 'Daif' : ''))
    .filter(Boolean);
  if (!norm.length || new Set(norm).size !== 1) return 'Unknown';
  return norm[0] as 'Sahih' | 'Hasan' | 'Daif';
}

/** "সহীহ বুখারী: ১১৬৬" — the format existing entries use. */
export function sourceString(r: Pick<LookupResult, 'book_bn' | 'number'>): string {
  return r.book_bn === 'কুরআন' ? `কুরআন ${r.number}` : `${r.book_bn}: ${r.number}`;
}
