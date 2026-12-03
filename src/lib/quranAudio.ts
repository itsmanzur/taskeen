/** Quran recitation must never be read by a machine voice (tajweed errors). Duas that quote the Quran count as Quranic. */
export const QURAN_AUDIO_PENDING_MSG = 'এই তিলাওয়াতের অডিও এখনো যুক্ত হয়নি — কুরআন অডিও নিয়ে কাজ চলছে, ইনশাআল্লাহ।';

/** True when the item's cited source is a Quran passage (e.g. "সূরা বাকারা: ২০১"). Deliberately broad: wrongly blocking TTS is safe. */
export const isQuranicSource = (source: string | undefined | null): boolean =>
  /সূরা|সুরা|কুরআন|কোরআন|কুর'আন|\bquran\b|\bsurah?\b|\bsura\b/i.test(source || '');
