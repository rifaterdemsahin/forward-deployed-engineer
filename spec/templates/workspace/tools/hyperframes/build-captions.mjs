#!/usr/bin/env node
// Build animated subtitles for a draft render from the Kokoro word timings.
//
// Usage: node tools/hyperframes/build-captions.mjs <render-id>      (e.g. initial-format-v1)
// Reads:  public/video/renders/<id>.json (scene durations), public/video/assets/audio/<ID>.words.json
// Writes: public/video/renders/<id>.captions.json  { version, cues: [{ start, end, text, words }] }
//         public/video/renders/<id>.ass             karaoke-fill ASS, 8–12 words per cue, two-line wrap
// Burn in with: ffmpeg -i <base>.mp4 -vf ass=<id>.ass -c:a copy <out>.mp4
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWords, sceneCues, shiftCues } from './caption-cues.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const RENDERS = join(ROOT, 'public/video/renders');
const AUDIO = join(ROOT, 'public/video/assets/audio');
export const AUDIO_DELAY = 0.3; // VO starts 0.3 s into each scene segment (initial-format-render.py)

/** Scenes as [{ id, start, end }] from a render JSON (object or legacy array rows). */
export function renderScenes(rj) {
  let start = 0;
  return (rj.scenes || []).map((r) => {
    const id = String(Array.isArray(r) ? r[0] : r.scene).toUpperCase();
    const dur = Number(Array.isArray(r) ? r[3] : r.video_s) || 0;
    const s = { id, start, end: start + dur };
    start += dur;
    return s;
  });
}

export async function buildCaptions(rj) {
  const cues = [];
  for (const s of renderScenes(rj)) {
    const words = await loadWords(AUDIO, s.id);
    if (!words) return null;
    cues.push(...shiftCues(sceneCues(words), s.start + AUDIO_DELAY).map((c) => ({ ...c, start: Math.max(s.start, c.start), scene: s.id })));
  }
  return cues;
}

const assTime = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };

export function toAss(cues) {
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Arial,62,&H000B9EF5,&H00FFFFFF,&H00101828,&H80000000,-1,0,0,0,100,100,1,0,1,5,2,2,260,260,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const pop = '{\\fad(70,40)\\t(0,110,\\fscx106\\fscy106)\\t(110,210,\\fscx100\\fscy100)}';
  const lines = cues.map((c) => {
    const parts = c.words.map((w, i) => {
      const next = i + 1 < c.words.length ? c.words[i + 1].s : c.end;
      return `{\\kf${Math.max(1, Math.round((next - w.s) * 100))}}${w.w.replace(/[{}]/g, '')}`;
    });
    return `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Sub,,0,0,0,,${pop}${parts.join(' ')}`;
  });
  return head + lines.join('\n') + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const id = process.argv[2];
  if (!id || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) { console.error('usage: build-captions.mjs <render-id>'); process.exit(1); }
  const rjPath = join(RENDERS, `${id}.json`);
  if (!existsSync(rjPath)) throw new Error(`missing ${rjPath}`);
  const cues = await buildCaptions(JSON.parse(await readFile(rjPath, 'utf8')));
  if (!cues) { console.error('missing <ID>.words.json — run node tools/kokoro/word-timings.mjs first'); process.exit(1); }
  await writeFile(join(RENDERS, `${id}.captions.json`), JSON.stringify({ version: id, rules: '8–12 words per cue, never across a sentence end', cues }, null, 1));
  await writeFile(join(RENDERS, `${id}.ass`), toAss(cues));
  const n = cues.map((c) => c.words.length);
  console.log(`${cues.length} cues (${n.filter((x) => x >= 8 && x <= 12).length} at 8–12 words, max ${Math.max(...n)}) → renders/${id}.captions.json + .ass`);
}
