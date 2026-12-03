import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const out = path.join(os.tmpdir(), 'taskeen_quran_audio_test.mjs');
await build({ entryPoints: ['src/lib/quranAudio.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const q = await import(pathToFileURL(out).href);
for (const s of ['সূরা বাকারা: ২০১', 'সুরা আল-ফাতিহা', 'কুরআন, সূরা ইখলাস', 'কোরআন ২:২৫৫', 'Quran 2:201', 'Surah Al-Baqarah', 'সূরা বাকারা: ২৫৫ · সহীহ বুখারী: ২৩১১'])
  assert.equal(q.isQuranicSource(s), true, s);
for (const s of ['সহীহ বুখারী: ৬৩৪৩', 'সুনান আবু দাউদ: ১৫১৭', '', undefined, null])
  assert.equal(q.isQuranicSource(s), false, String(s));
assert.ok(q.QURAN_AUDIO_PENDING_MSG.includes('কুরআন অডিও'));
console.log('✓ quranAudio verified');
