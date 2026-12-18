#!/usr/bin/env node
// Build the next A-roll cutlist from the previous one (MASTER_SPEC §23).
//   node tools/render/tighten-cutlist.mjs <base-cutlist.json> <edits.json> <out-cutlist.json> [--wav synced.wav]
// edits.json: { dropOut: [[a,b,"why"]…] seconds on the BASE render's output timeline (the creator's CUT OUT list),
//               dropSrc: [[a,b,"why"]…] seconds in the synced source, holdAfterFirst: 2.2 }
// Pauses are measured on the WAVEFORM (ffmpeg silencedetect), never from Whisper word gaps: Whisper
// stretches a word over the pause behind it, so a 6 s silence looks like one long word (lesson L27).
// Every piece is a whole number of 30 fps frames, so hundreds of cuts cannot drift picture from voice.
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const [baseP, editsP, outP] = process.argv.slice(2);
const wi = process.argv.indexOf('--wav');
const WAV = wi > 0 ? process.argv[wi + 1] : process.env.AROLL_WAV || '/tmp/aroll-work/wav_synced.wav';
if (!outP) { console.error('usage: tighten-cutlist.mjs <base> <edits> <out> [--wav file]'); process.exit(1); }

const FPS = 30;
const NOISE = '-38dB';
const MAX_GAP = 0.36;                 // source seconds: longer pauses are trimmed
const PAD = { head: 0.10, tail: 0.14, sentenceTail: 0.20 }; // what is left of a pause on each side
const MIN_PIECE = 0.16;

const base = JSON.parse(await readFile(baseP, 'utf8'));
const edits = JSON.parse(await readFile(editsP, 'utf8'));
const speed = Number(base.speed) || 1;
const hold = edits.holdAfterFirst ?? 2.2;

const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', WAV, '-af', `silencedetect=n=${NOISE}:d=0.2`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr;
const silences = [];
let st = null;
for (const m of log.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
  if (m[1] === 'start') st = Number(m[2]);
  else if (st !== null) { silences.push([Math.max(0, st), Number(m[2])]); st = null; }
}
if (!silences.length) throw new Error(`no silences found in ${WAV}`);

const subtract = (pieces, [a, b]) => pieces.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y - x > 0.001)));
// Where each base cut sat on the base render's timeline (the proof hold follows the first cut).
let t = 0;
const placed = base.cuts.map((c, i) => {
  const o = t; t += c.dur; if (i === 0) t += hold;
  return { ...c, o };
});

const out = [];
let removed = 0;
for (const [ci, c] of placed.entries()) {
  let pieces = [[c.src_start, c.src_end]];
  for (const [a, b] of edits.dropOut || []) {
    const s = c.src_start + (Math.max(a, c.o) - c.o) * speed;
    const e = c.src_start + (Math.min(b, c.o + c.dur) - c.o) * speed;
    if (e > s) pieces = pieces.flatMap((p) => subtract([p], [s, e]));
  }
  for (const [a, b] of edits.dropSrc || []) pieces = subtract(pieces, [a, b]);
  const sentenceEnd = /[.?!]$/.test(c.text.trim());
  for (const [s, e] of silences) {
    if (e <= c.src_start || s >= c.src_end || e - s <= MAX_GAP) continue;
    const reachesEnd = e >= c.src_end - 0.06;
    const a = s <= c.src_start ? c.src_start : s + (reachesEnd && sentenceEnd ? PAD.sentenceTail : PAD.tail);
    const b = reachesEnd ? c.src_end : e - PAD.head;
    if (b > a) pieces = subtract(pieces, [a, b]);
  }
  // A leftover that holds no sound is not a piece.
  pieces = pieces.filter(([s, e]) => {
    const quiet = silences.reduce((q, [x, y]) => q + Math.max(0, Math.min(e, y) - Math.max(s, x)), 0);
    return e - s >= MIN_PIECE && e - s - quiet >= 0.08;
  });
  pieces.forEach(([s, e], pi) => {
    const frames = Math.max(1, Math.round(((e - s) / speed) * FPS));
    const dur = frames / FPS;
    out.push({ scene: c.scene, base: ci, frames, src_start: Number(s.toFixed(3)), src_end: Number((s + dur * speed).toFixed(4)), src_dur: dur * speed, dur,
      ...(ci === 0 && pi === pieces.length - 1 ? { holdAfter: hold } : {}) });
  });
  removed += c.dur - pieces.reduce((n, [s, e]) => n + (e - s) / speed, 0);
}
const total = out.reduce((n, c) => n + c.dur, 0);
await writeFile(outP, JSON.stringify({ speed, fps: FPS, base: baseP, edits, rules: { noise: NOISE, maxGap: MAX_GAP, pad: PAD }, total_speech_s: Number(total.toFixed(3)), refText: base.cuts.map((c) => ({ scene: c.scene, text: c.text })), cuts: out }, null, 1));
console.log(`${base.cuts.length} cuts → ${out.length} pieces, ${total.toFixed(2)} s of speech (removed ${removed.toFixed(2)} s)`);
