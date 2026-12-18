#!/usr/bin/env node
// Draft render (format check, MASTER_SPEC §4 stage 8) built straight from spec/render/screenplay.mjs:
// Kokoro VO (public/video/assets/audio/<ID>.wav + .words.json) → HTML slides screenshotted by headless
// Chromium (tools/render/slides.mjs) → ffmpeg concat + burned 8–12-word captions → MP4.
//   node tools/render/initial-format-render.mjs [id]      (default initial-format-v1)
// Writes public/video/renders/<id>.mp4, <id>.json (scene report), <id>.captions.json, <id>.progress.json,
// and spec/skills/claude-duet-video/example/script-ours.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { scenes, TITLE } from '../../spec/render/screenplay.mjs';
import { SLIDES } from './slides.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ID = process.argv[2] || 'initial-format-v1';
const AUDIO = join(ROOT, 'public/video/assets/audio');
const RENDERS = join(ROOT, 'public/video/renders');
const WORK = join(process.env.WORK_DIR || '/tmp', `render-${ID}`);
const OUTRO_S = 3.5;
const r2 = (n) => Math.round(n * 100) / 100;
await mkdir(WORK, { recursive: true }); await mkdir(RENDERS, { recursive: true });
const progress = (state, extra = {}) => writeFile(join(RENDERS, `${ID}.progress.json`), JSON.stringify({ render: ID, state, updatedAt: new Date().toISOString(), ...extra }, null, 1));
await progress('rendering', { step: 'timeline' });

// 1. Timeline from the VO timings.
const timeline = []; // {png, start, end}
const cues = [];
const report = [];
let t0 = 0, lastBullets = null;
for (const s of scenes) {
  const words = JSON.parse(await readFile(join(AUDIO, `${s.id}.words.json`), 'utf8'));
  const sent = words.sentences;
  const sceneDur = words.audioDuration + (s.endHold || 0);
  const beats = s.beats.map((b, bi) => {
    let at = 0;
    if (bi > 0 && b.at) {
      const i = s.vo.findIndex((v) => v.startsWith(b.at));
      if (i < 0) throw new Error(`${s.id}: beat "${b.at}" matches no sentence`);
      at = Math.max(0, sent[i].start - 0.12);
    } else if (bi > 0 && b.atPause !== undefined) at = sent[b.atPause].end + 0.1;
    if (b.slide === 'bullets') { if (b.same) b = { ...lastBullets, ...b }; else lastBullets = b; }
    return { ...b, at };
  });
  beats.forEach((b, bi) => {
    const end = bi < beats.length - 1 ? beats[bi + 1].at : sceneDur;
    timeline.push({ key: `${s.id}-${bi + 1}`, beat: b, start: r2(t0 + b.at), end: r2(t0 + end) });
  });
  // Captions: 8–12 words per cue, never across a sentence end (MASTER_SPEC §2).
  let wi = 0;
  for (const sp of sent) {
    const n = sp.text.split(/\s+/).length;
    const ws = words.words.slice(wi, wi + n); wi += n;
    const parts = n <= 12 ? 1 : Math.ceil(n / 11);
    const per = Math.ceil(n / parts);
    for (let p = 0; p < parts; p++) {
      const chunk = ws.slice(p * per, (p + 1) * per);
      if (chunk.length) cues.push({ scene: s.id, start: r2(t0 + chunk[0].start), end: r2(t0 + chunk[chunk.length - 1].end + 0.05), text: chunk.map((w) => w.w).join(' ') });
    }
  }
  report.push({ scene: s.id, name: s.name, layout: s.framing, onscreen: s.onscreen, start: r2(t0), video_s: r2(sceneDur), audio_s: r2(words.audioDuration) });
  t0 += sceneDur;
}
timeline.push({ key: 'end', beat: { slide: 'outro' }, start: r2(t0), end: r2(t0 + OUTRO_S) });
const total = r2(t0 + OUTRO_S);

// 2. Slides → PNG.
await progress('rendering', { step: 'slides', frame: 0, of: timeline.length, unit: 'slides' });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [i, item] of timeline.entries()) {
  const fn = SLIDES[item.beat.slide];
  if (!fn) throw new Error(`unknown slide ${item.beat.slide}`);
  await pg.setContent(fn(item.beat), { waitUntil: 'load' });
  item.png = join(WORK, `${item.key}.png`);
  await pg.screenshot({ path: item.png });
  if (i % 10 === 0) await progress('rendering', { step: 'slides', frame: i, of: timeline.length, unit: 'slides' });
}
await browser.close();

// 3. Audio: scene WAVs back to back + holds + outro silence.
const alist = [];
for (const s of scenes) {
  alist.push(`file '${join(AUDIO, `${s.id}.mp3`)}'`);
  if (s.endHold) { const f = join(WORK, `hold-${s.id}.wav`); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String(s.endHold), f]); alist.push(`file '${f}'`); }
}
const outroWav = join(WORK, 'outro.wav');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String(OUTRO_S), outroWav]);
alist.push(`file '${outroWav}'`);
await writeFile(join(WORK, 'audio.txt'), alist.join('\n'));
const voWav = join(WORK, 'vo.wav');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'audio.txt'), '-ar', '48000', voWav]);

// 4. Video list + ASS captions.
const vlist = timeline.map((x) => `file '${x.png}'\nduration ${(x.end - x.start).toFixed(3)}`);
vlist.push(`file '${timeline[timeline.length - 1].png}'`);
await writeFile(join(WORK, 'video.txt'), vlist.join('\n'));
const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${sec}`; };
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Cap,Inter,50,&H00FFFFFF,&H000000FF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,4,1,2,160,160,70,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`
  + cues.map((c) => `Dialogue: 0,${ts(c.start)},${ts(c.end)},Cap,,0,0,0,,{\\fad(80,60)}${c.text.replace(/[{}]/g, '')}`).join('\n') + '\n';
const assPath = join(WORK, 'captions.ass');
await writeFile(assPath, ass);
await writeFile(join(RENDERS, `${ID}.ass`), ass);

await progress('encoding', { step: 'ffmpeg', of: total, unit: 's' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'video.txt'), '-i', voWav,
  '-vf', `fps=30,format=yuv420p,ass=${assPath}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-tune', 'stillimage',
  '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-14:TP=-1', '-t', String(total), '-movflags', '+faststart', join(RENDERS, `${ID}.mp4`)], { stdio: 'inherit' });

// 5. Reports.
await writeFile(join(RENDERS, `${ID}.json`), JSON.stringify({ render: ID, title: TITLE, script: 'spec/render/screenplay.mjs', voice: 'Kokoro bm_daniel (kokoro-onnx)', total, outro_s: OUTRO_S, builtAt: new Date().toISOString(), scenes: report, shots: timeline.map(({ key, beat, start, end }) => ({ key, slide: beat.slide, start, end })) }, null, 1));
await writeFile(join(RENDERS, `${ID}.captions.json`), JSON.stringify({ render: ID, cues }, null, 1));
await writeFile(join(ROOT, 'spec/skills/claude-duet-video/example/script-ours.json'), JSON.stringify({
  doc: 'ours', title: `${TITLE} · v1 (from the screenplay)`, format: '1920x1080, 30 fps. A-roll face cam + B-roll inserts, comic panels, diagrams. ~14–15 min as shot.',
  source: "Erdem's screenplay (A-roll + B-roll shooting script), 2026-12-15. Spoken text verbatim; on-screen proof marked [PROOF].",
  scenes: scenes.map((s, i) => ({ id: s.id, time: `${Math.floor(report[i].start / 60)}:${String(Math.round(report[i].start % 60)).padStart(2, '0')}`, name: s.name, path: s.act, framing: s.framing, vo: s.vo.join(' '), onscreen: s.onscreen, visual: [...new Set(s.beats.map((b) => b.slide))].join(', ') })),
}, null, 2) + '\n');
await progress('done', { frame: timeline.length, of: timeline.length, total });
console.log(`✅ ${ID}.mp4 · ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')} · ${timeline.length} shots · ${cues.length} caption cues`);
