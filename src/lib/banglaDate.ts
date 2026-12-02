/**
 * Bangladesh's revised Bangla calendar (in force since 2019): the year starts on 14 April;
 * Boishakh–Ashwin have 31 days, Kartik–Magh and Choitro 30, Falgun 29 (30 when the Gregorian year is a leap year).
 * Pure arithmetic, no Intl calendar needed, so it works the same on every machine.
 */

export const BANGLA_MONTHS_BN = [
  'বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন',
  'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র',
];

export interface BanglaDate { day: number; month: number; year: number }

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const utcDay = (y: number, m: number, d: number) => Date.UTC(y, m, d) / 86400000;

/** Month lengths for the Bangla year that begins on 14 April of `gregStartYear`. */
export function banglaMonthLengths(gregStartYear: number): number[] {
  // Falgun falls in February/March of the following Gregorian year.
  return [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, isLeap(gregStartYear + 1) ? 30 : 29, 30];
}

export function toBanglaDate(date: Date): BanglaDate {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const afterNewYear = m > 3 || (m === 3 && d >= 14);
  const startYear = afterNewYear ? y : y - 1;
  let offset = utcDay(y, m, d) - utcDay(startYear, 3, 14); // 0 = 1 Boishakh
  const lengths = banglaMonthLengths(startYear);
  let month = 0;
  while (month < 11 && offset >= lengths[month]) { offset -= lengths[month]; month++; }
  return { day: offset + 1, month: month + 1, year: startYear - 593 };
}

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

/** "১ বৈশাখ ১৪৩৩" */
export function banglaLabel(date: Date): string {
  const b = toBanglaDate(date);
  return `${bn(b.day)} ${BANGLA_MONTHS_BN[b.month - 1]} ${bn(b.year)}`;
}
