#!/usr/bin/env node
// Real word times for a tightened cutlist (MASTER_SPEC §23): build the cut voice, transcribe it with
// Whisper, and align the corrected caption text of the previous cutlist (refText) onto the words heard.
//   node tools/render/time-cutlist.mjs <cutlist.json> [--wav synced.wav] [--asr cached.json]
// Prints every place where the voice and the corrected text differ, and repeated phrases, for review.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, basename } from 'node:path';

const file = process.argv[2];
const opt = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const WAV = opt('--wav') || process.env.AROLL_WAV || '/tmp/aroll-work/wav_synced.wav';
const WORK = join(process.env.WORK_DIR || '/tmp', `time-${basename(file, '.json')}`);
await mkdir(WORK, { recursive: true });
const data = JSON.parse(await readFile(file, 'utf8'));
const speed = data.speed || 1;

// 1. The cut voice, sample-exact: 1600 samples per 30 fps frame.
const voice = join(WORK, 'voice.wav');
const n = data.cuts.length;
const fc = data.cuts.map((c, i) => `[${i ? `a${i}` : 'a0'}]atrim=${c.src_start}:${(c.src_start + c.src_dur + 0.1).toFixed(4)},asetpts=PTS-STARTPTS,atempo=${speed},aresample=48000,apad,atrim=end_sample=${c.frames * 1600},asetpts=PTS-STARTPTS[c${i}]`);
await writeFile(join(WORK, 'fc.txt'), `[0:a]asplit=${n}${data.cuts.map((_, i) => `[a${i}]`).join('')};\n${fc.join(';\n')};\n${data.cuts.map((_, i) => `[c${i}]`).join('')}concat=n=${n}:v=0:a=1[out]`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', WAV, '-/filter_complex', join(WORK, 'fc.txt'), '-map', '[out]', '-ar', '16000', '-ac', '1', voice]);

// 2. Words heard.
const asrPath = opt('--asr') || join(WORK, 'voice.json');
if (!opt('--asr')) execFileSync('whisper', [voice, '--model', 'large-v3-turbo', '--language', 'en', '--word_timestamps', 'True', '--condition_on_previous_text', 'False', '--output_format', 'json', '--output_dir', WORK, '--verbose', 'False'], { stdio: ['ignore', 'ignore', 'ignore'] });
const asr = JSON.parse(await readFile(asrPath, 'utf8')).segments.flatMap((s) => s.words || []).map((w) => ({ w: w.word.trim(), start: w.start, end: w.end }));

// 3. Align the corrected text onto them (global alignment; a kept caption word never goes silent).
const key = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const ref = data.refText.flatMap((r) => r.text.replace(/ -/g, '-').replace(/(\d) ,(\d)/g, '$1,$2').split(/\s+/)).filter((w) => key(w));
const A = ref.map(key), B = asr.map((x) => key(x.w));
const near = (a, b) => a === b ? 3 : (a && b && (a.startsWith(b.slice(0, 4)) || b.startsWith(a.slice(0, 4)))) ? 1 : -1;
const S = Array.from({ length: A.length + 1 }, () => new Float32Array(B.length + 1));
for (let i = 1; i <= A.length; i++) S[i][0] = -i * 0.6;
for (let j = 1; j <= B.length; j++) S[0][j] = -j * 0.9;
for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) S[i][j] = Math.max(S[i - 1][j - 1] + near(A[i - 1], B[j - 1]), S[i - 1][j] - 0.6, S[i][j - 1] - 0.9);
const words = [];
const diffs = [];
let i = A.length, j = B.length;
while (j > 0 || i > 0) {
  if (i > 0 && j > 0 && Math.abs(S[i][j] - (S[i - 1][j - 1] + near(A[i - 1], B[j - 1]))) < 1e-3) {
    i--; j--;
    words.push({ ...asr[j], w: ref[i] });
    if (A[i] !== B[j]) diffs.push(`${asr[j].start.toFixed(1)}s  heard "${asr[j].w}" → caption "${ref[i]}"`);
  } else if (j > 0 && (i === 0 || Math.abs(S[i][j] - (S[i][j - 1] - 0.9)) < 1e-3)) {
    j--; words.push(asr[j]); diffs.push(`${asr[j].start.toFixed(1)}s  heard "${asr[j].w}" (not in the old caption, kept)`);
  } else { i--; diffs.push(`       old caption word "${ref[i]}" not heard, dropped`); }
}
words.reverse(); diffs.reverse();
for (const [from, to] of data.edits?.captionFixes || []) {
  const f = from.split(' ').map(key); const tt = to.split(' ');
  for (let k = 0; k + f.length <= words.length; k++) if (f.every((x, q) => key(words[k + q].w) === x)) {
    const a = words[k].start, b = words[k + f.length - 1].end;
    words.splice(k, f.length, ...tt.map((w, q) => ({ w, start: a + ((b - a) * q) / tt.length, end: a + ((b - a) * (q + 1)) / tt.length })));
    k += tt.length - 1;
  }
}

// 4. Words back onto the pieces.
let t = 0;
for (const c of data.cuts) {
  const a = t, b = t + c.dur; t = b;
  c.words = words.filter((w) => { const m = (w.start + w.end) / 2; return m >= a && m < b; }).map((w) => ({ w: w.w, start: Number(Math.max(0, w.start - a).toFixed(3)), end: Number(Math.min(c.dur, w.end - a).toFixed(3)) }));
  c.text = c.words.map((w) => w.w).join(' ');
}
await writeFile(file, JSON.stringify(data, null, 1));
console.log(`${words.length} words timed over ${t.toFixed(1)} s`);
console.log(diffs.join('\n'));
const ks = words.map((w) => key(w.w));
for (let k = 0; k + 4 < ks.length; k++) for (let g = 3; g < 12; g++) if (ks.slice(k, k + 3).join(' ') === ks.slice(k + g, k + g + 3).join(' ')) console.log(`REPEAT? ${words[k].start.toFixed(1)}s "${words.slice(k, k + g + 3).map((w) => w.w).join(' ')}"`);
