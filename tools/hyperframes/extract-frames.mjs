#!/usr/bin/env node
// Extract a reviewable storyboard of frames from a rendered video for the /frames page.
//
// Usage:
//   node tools/hyperframes/extract-frames.mjs v5
//   node tools/hyperframes/extract-frames.mjs initial-format-v1
//   node tools/hyperframes/extract-frames.mjs initial-format-v1 --script path/to/script.json
//
// Legacy HyperFrames renders use renders/skool-intro-<vN>.mp4 plus public/video/scenes.json
// (which carries per-scene `subs` timings). Draft renders use renders/<id>.mp4 plus
// renders/<id>.json for the scene durations, and the latest /api/scripts version for titles and
// voice-over lines. One frame is taken per caption line in legacy mode. Draft mode takes one frame
// per sentence: with Kokoro word timings (public/video/assets/audio/<ID>.words.json, from
// tools/kokoro/word-timings.mjs) sentence times are the real spoken span and each frame is a real
// grab from the render; without them times are estimated and the scene slide is shared.
// frames.json also carries `captions` (8–12-word cues with word times) for the /frames animatic.
//
// Output: public/video/frames/<version>/*.jpg, frames.json, and public/video/frames/index.json.
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWords, sentencesOf } from './caption-cues.mjs';
import { buildCaptions, AUDIO_DELAY } from './build-captions.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VIDEO = join(ROOT, 'public/video');
const args = process.argv.slice(2);
const version = args[0];
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (!version || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(version)) {
  console.error('usage: extract-frames.mjs <version> [--script path|url]   (e.g. v5, initial-format-v1)');
  process.exit(1);
}

const renderPath = [join(VIDEO, 'renders', `${version}.mp4`), join(VIDEO, 'renders', `skool-intro-${version}.mp4`)]
  .find((p) => existsSync(p));
if (!renderPath) throw new Error(`missing renders/${version}.mp4 or renders/skool-intro-${version}.mp4`);
const renderJsonPath = join(VIDEO, 'renders', `${version}.json`);
const isDraft = existsSync(renderJsonPath);
// The pages link the light web copy when there is one (the full render can be too big for git).
const webPath = renderPath.replace(/\.mp4$/, '-web.mp4');
const renderUrl = `/video/${relative(VIDEO, existsSync(webPath) ? webPath : renderPath).split('\\').join('/')}`;

const clean = (s) => String(s ?? '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const r2 = (n) => Number(n.toFixed(2));

async function latestScript() {
  const src = flag('--script') || process.env.SCRIPT_URL || 'http://localhost:8080/api/scripts?doc=ours';
  if (/^https?:/.test(src)) {
    const data = await fetch(src).then((r) => r.json());
    return data.versions ? data.versions[data.versions.length - 1] : data;
  }
  const data = JSON.parse(await readFile(src, 'utf8'));
  return data.versions ? data.versions[data.versions.length - 1] : data;
}

const outDir = join(VIDEO, 'frames', version);
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const frames = [];
let scenes;
let totalDuration;
let spokenCues; // A-roll renders: the burned captions carry the real spoken words and times

const shotlistPath = join(ROOT, 'public', 'data', 'shotlist.json');
const shotlist = existsSync(shotlistPath) ? JSON.parse(await readFile(shotlistPath, 'utf8')) : { direction: {}, broll: [] };
const manifestPath = join(ROOT, 'public', 'previs', 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : { frames: [] };
const splitSentences = (text) => clean(text).split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length);

if (isDraft) {
  const rj = JSON.parse(await readFile(renderJsonPath, 'utf8'));
  const script = await latestScript();
  const byId = Object.fromEntries((script.scenes || []).map((s) => [String(s.id).toUpperCase(), s]));
  const mfById = Object.fromEntries((manifest.frames || []).map((f) => [String(f.id).toLowerCase(), f]));
  let start = 0;
  scenes = (rj.scenes || []).map((r) => {
    const src = byId[r.scene] || {};
    const dur = Number(r.video_s) || 0;
    const id = String(r.scene).toLowerCase();
    const mf = mfById[id] || {};
    const dir = (shotlist.direction || {})[id] || [];
    const broll = (shotlist.broll || []).filter((b) => b.scene === id).map((b) => ({ id: b.id, title: b.title, desc: b.desc, img: b.img, img2: b.img2, status: b.status || (b.img ? 'approved' : 'todo'), generator: b.generator }));
    // MASTER_SPEC §6 shot gate: generated shots are `status: 'proposed'` until the creator approves them on /frames.
    const scene = {
      id,
      label: `${r.scene} · ${src.name || ''}`.trim(),
      title: clean(src.onscreen || src.name || ''),
      start: r2(start),
      end: r2(start + dur),
      duration: dur,
      vo: clean(src.vo),
      audioStart: 0.3,
      audioDur: Number(r.audio_s) || Math.max(0, dur - 1),
      shot: {
        framing: dir[0] || mf.framing || '',
        direction: dir[1] || '',
        visual: clean(mf.visual || ''),
        feel: clean(mf.feel || ''),
        motion: clean(mf.motion || ''),
        broll,
      },
    };
    start += dur;
    return scene;
  });
  totalDuration = Number(rj.total) || r2(start);

  const capPath = join(VIDEO, 'renders', `${version}.captions.json`);
  if (rj.shots && existsSync(capPath)) spokenCues = JSON.parse(await readFile(capPath, 'utf8')).cues;

  // One frame per sentence. Real word timings when present, else estimated across the VO span.
  let timed = 0;
  for (const [si, s] of scenes.entries()) {
    const sentences = splitSentences(s.vo);
    if (spokenCues) {
      const lines = [];
      let cur = [];
      for (const w of spokenCues.filter((c) => c.scene === s.id.toUpperCase()).flatMap((c) => c.words)) {
        cur.push(w);
        if (/[.?!]$/.test(w.w) && cur.length > 2) { lines.push(cur); cur = []; }
      }
      if (cur.length) lines.push(cur);
      s.vo = lines.flat().map((w) => w.w).join(' ');
      lines.forEach((ws, i) => {
        const a = ws[0].start, b = ws[ws.length - 1].end;
        const tMid = r2((a + b) / 2);
        const sh = (rj.shots || []).find((x) => tMid >= x.start && tMid < x.end) || (rj.shots || [])[(rj.shots || []).length - 1];
        frames.push({ kind: 'sentence', first: i === 0, keyBase: `${s.id}-${i + 1}`, t: tMid, line: ws.map((w) => w.w).join(' '), lineStart: r2(a), lineEnd: r2(b), si, grab: true, shotKey: sh?.key || '', slide: sh?.slide || '' });
      });
      timed++;
      continue;
    }
    if (!sentences.length) continue;
    const words = await loadWords(join(VIDEO, 'assets', 'audio'), s.id.toUpperCase());
    const spoken = words ? sentencesOf(words) : [];
    if (spoken.length === sentences.length) {
      timed++;
      const off = s.start + AUDIO_DELAY;
      sentences.forEach((text, i) => {
        const ws = spoken[i];
        const a = off + ws[0].start, b = Math.min(s.end - 0.05, off + ws[ws.length - 1].end);
        frames.push({ kind: 'sentence', first: i === 0, keyBase: `${s.id}-${i + 1}`, t: r2((a + b) / 2), line: text, lineStart: r2(a), lineEnd: r2(b), si, grab: true });
      });
      continue;
    }
    if (words) console.warn(`${s.id}: ${spoken.length} spoken sentences vs ${sentences.length} in the script — times estimated`);
    const lineStart = s.start + s.audioStart;
    const lineEnd = Math.min(s.end - 0.05, lineStart + s.audioDur);
    const weights = sentences.map((x) => x.split(/\s+/).reduce((n, w) => n + w.length + 2, 0));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let t = lineStart;
    sentences.forEach((text, i) => {
      const d = Math.max(0.4, (lineEnd - lineStart) * (weights[i] / total));
      const end = Math.min(lineEnd, t + d);
      frames.push({
        kind: 'sentence', first: i === 0, keyBase: `${s.id}-${i + 1}`, imgKey: s.id,
        t: r2((t + end) / 2), line: text, lineStart: r2(t), lineEnd: r2(end), si,
      });
      t = end;
    });
  }
  console.log(`sentence timing: ${timed}/${scenes.length} scenes from ${spokenCues ? 'the spoken A-roll' : 'Kokoro'} word timings`);
  // the end cell starts where the outro card starts (initial-format-render.py appends OUTRO_S seconds), else at the very end
  const outroAt = r2(Math.max(0, totalDuration - (Number(rj.outro_s) || 0)));
  frames.push({ kind: 'end', keyBase: 'end', imgKey: 'end', t: r2(Math.max(0, totalDuration - 0.1)), si: scenes.length - 1, line: '', lineStart: outroAt, lineEnd: totalDuration, shotKey: 'end', slide: 'outro' });
  scenes = scenes.map(({ audioStart, audioDur, ...s }) => s);
} else {
  const scenesFile = JSON.parse(await readFile(join(VIDEO, 'scenes.json'), 'utf8'));
  scenes = scenesFile.scenes;
  totalDuration = scenesFile.totalDuration;
  scenes.forEach((s, si) => {
    const sceneEnd = r2(s.start + s.duration);
    const subs = s.subs || [];
    frames.push({ kind: 'scene-start', t: r2(s.start + 0.6), line: subs[0]?.text || '', lineStart: subs[0]?.start ?? s.start, lineEnd: subs[0]?.end ?? sceneEnd, si });
    subs.forEach((u, ui) => frames.push({ kind: 'line', t: r2((u.start + u.end) / 2), line: u.text, lineStart: u.start, lineEnd: u.end, si, ui }));
    if (si === scenes.length - 1) frames.push({ kind: 'end', t: r2(totalDuration - 0.1), line: '', lineStart: sceneEnd, lineEnd: sceneEnd, si });
  });
}

const out = [];
const draftImages = {};
if (isDraft) {
  // A static slide per scene plus the end card; sentence entries reuse the scene image.
  for (const s of scenes) {
    const file = `${s.id}.jpg`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(r2(Math.min(s.start + 0.6, s.end - 0.1))), '-i', renderPath, '-frames:v', '1', '-vf', 'scale=1920:-1', '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '2', join(outDir, file)]);
    draftImages[s.id] = `/video/frames/${version}/${file}`;
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(r2(Math.max(0, totalDuration - 0.5))), '-i', renderPath, '-frames:v', '1', '-vf', 'scale=1920:-1', '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '2', join(outDir, 'end.jpg')]);
  draftImages.end = `/video/frames/${version}/end.jpg`;
}

for (const f of frames) {
  const s = scenes[f.si];
  const key = f.keyBase || `t${Math.round(f.t * 1000)}`;
  let img;
  if (isDraft && !f.grab) {
    img = draftImages[f.imgKey || s.id];
  } else {
    const file = `${key}.jpg`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(f.t), '-i', renderPath, '-frames:v', '1', '-vf', 'scale=1920:-1', '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '2', join(outDir, file)]);
    img = `/video/frames/${version}/${file}`;
  }
  out.push({
    key, t: f.t, kind: f.kind, img,
    ...(f.first ? { first: true } : {}),
    sceneId: s.id, sceneLabel: s.label, sceneTitle: s.title || s.label, sceneStart: s.start, sceneEnd: r2(s.start + s.duration) || s.end,
    line: f.line, lineStart: f.lineStart, lineEnd: f.lineEnd,
    ...(f.shotKey ? { shotKey: f.shotKey } : {}),
    ...(f.slide ? { slide: f.slide } : {}),
    ...(s.shot ? { shot: s.shot } : {}),
  });
}

const data = {
  version, render: renderUrl, createdAt: new Date().toISOString(), totalDuration,
  scenes: scenes.map((s) => ({ id: s.id, label: s.label, title: s.title || s.label, start: s.start, end: r2(s.start + s.duration) || s.end, vo: s.vo, ...(s.shot ? { shot: s.shot } : {}) })),
  frames: out,
};
if (isDraft) {
  const captions = spokenCues
    ? spokenCues.map((c) => ({ start: c.start, end: c.end, text: c.text, words: c.words.map((w) => ({ w: w.w, s: w.start, e: w.end })), scene: c.scene }))
    : await buildCaptions(JSON.parse(await readFile(renderJsonPath, 'utf8')));
  if (captions) data.captions = captions;
}
// Plates (the slide with its components painted out) let the animatic build components in on their words.
// initial-format-render.py writes them next to its scene frames; copy them at the frame size.
const plateDir = join(ROOT, 'public', 'video', 'renders', 'initial', 'frames');
let plates = 0;
for (let n = 1; n <= 20; n++) {
  const src = join(plateDir, `S${n}-plate.png`);
  if (!existsSync(src)) continue;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', 'scale=1920:-1', '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '2', join(outDir, `s${n}-plate.jpg`)]);
  plates += 1;
}
if (plates) console.log(`plates: ${plates} scene plate(s) for build-ins`);
// Light copies for the board (MASTER_SPEC §6): `<frame>-sm.jpg`, 960 px at q:v 6 (~5x smaller). Cards and
// START/MID/END load `thumb`; the lightbox and the pose popup load the full 1920 px `img`.
let thumbs = 0;
for (const f of data.frames || []) {
  if (!f.img || !/\.jpg$/.test(f.img) || f.img.includes('/api/')) continue;
  const name = f.img.split('?')[0].split('/').pop();
  const src = join(outDir, name);
  if (!existsSync(src)) continue;
  const sm = name.replace(/\.jpg$/, '-sm.jpg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', 'scale=960:-1', '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '6', join(outDir, sm)]);
  f.thumb = f.img.replace(name, sm);
  thumbs += 1;
}
if (thumbs) console.log(`thumbs: ${thumbs} light copies (-sm.jpg) for the board`);
await writeFile(join(outDir, 'frames.json'), JSON.stringify(data, null, 2));

const idxPath = join(VIDEO, 'frames', 'index.json');
const idx = existsSync(idxPath) ? JSON.parse(await readFile(idxPath, 'utf8')) : { versions: [] };
idx.versions = idx.versions.filter((v) => v.version !== version);
idx.versions.push({ version, render: data.render, frames: out.length, totalDuration: data.totalDuration, createdAt: data.createdAt });
idx.versions.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
await writeFile(idxPath, JSON.stringify(idx, null, 2));
console.log(`Extracted ${out.length} frames for ${version} → public/video/frames/${version}/`);
