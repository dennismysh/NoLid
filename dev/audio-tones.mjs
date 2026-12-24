// Bakes every tone in Node, times it, and writes WAV files for dev/audio-look.py to measure.
//   node dev/audio-tones.mjs <out dir> [name prefix …]
import fs from 'node:fs'; import path from 'node:path';
import { RATE, loudness } from '../js/audio/dsp.js';
import { INSTRUMENTS } from '../js/audio/instruments.js';
const FOLEY = await import('../js/audio/foley.js').then(m => m.FOLEY, () => ({}));
const [dir, ...want] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
let total = 0, secs = 0, worst = 0, worstName = '';
for (const [name, make] of Object.entries({ ...INSTRUMENTS, ...FOLEY })) {
  if (want.length && !want.some(w => name.startsWith(w))) continue;
  const g = make(); let r, slices = 0, longest = 0; const t0 = performance.now();
  do { const t = performance.now(); r = g.next(); longest = Math.max(longest, performance.now() - t); slices++; } while (!r.done);
  const ms = performance.now() - t0, b = r.value; total += ms; secs += b.length / RATE; if (longest > worst) { worst = longest; worstName = name; }
  let peak = 0, bad = 0; for (const v of b) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); }
  console.log(name.padEnd(11), (b.length / RATE).toFixed(2) + ' s', 'peak', (20 * Math.log10(peak)).toFixed(1).padStart(6), 'loud', loudness(b).toFixed(1), ms.toFixed(1).padStart(6) + ' ms', 'slice', longest.toFixed(1), bad ? 'NaN x' + bad : '');
  const pcm = Buffer.alloc(44 + b.length * 4); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + b.length * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(3, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(32, 34); pcm.write('data', 36); pcm.writeUInt32LE(b.length * 4, 40);
  Buffer.from(b.buffer, b.byteOffset, b.byteLength).copy(pcm, 44); fs.writeFileSync(path.join(dir, name + '.wav'), pcm);
}
console.log(`total ${total.toFixed(0)} ms for ${secs.toFixed(1)} s of sound, ${(secs * RATE * 4 / 1e6).toFixed(1)} MB; longest slice ${worst.toFixed(1)} ms (${worstName})`);
