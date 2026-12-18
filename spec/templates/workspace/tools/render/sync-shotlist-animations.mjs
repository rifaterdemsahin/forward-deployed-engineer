#!/usr/bin/env node
// Write the motion graphics of a draft render into public/data/shotlist.json `animations`, so
// /shotlist lists, per scene, every animation the render created (slide type, label, timecode)
// next to the A-roll and B-roll it has to be cut with (MASTER_SPEC §6 "Animations in the shot list").
//
// Usage: node tools/render/sync-shotlist-animations.mjs initial-format-v2
import { readFile, writeFile } from 'node:fs/promises';

const id = process.argv[2];
if (!id) { console.error('usage: sync-shotlist-animations.mjs <render-id>'); process.exit(1); }
const LABELS = {
  badge: '🏅 Certificate badge card', comicTrex: '🦖 Comic: T-rex lecture hall', comicFails: '😵 Comic: failed study attempts',
  split: '⚖️ Split: passive class vs AI tutor', eras: '🕰️ Eras timeline', engines: '⚙️ Three engines build-up',
  onlineVsCenter: '🏢 Online vs test-center comparison', sketch: '✍️ Sketch-the-question diagram', monolith: '🧱 Monolith agent → failure',
  bullets: '📋 Domain bullet build', json: '🧾 JSON error payload overlay', matrix: '🧪 Evaluation matrix build', skool: '🖥️ Skool mock screen',
  wins: '🎉 Community wins cards', ladder: '🪜 Career ladder build', endscreen: '▶️ End screen', screen: '📸 Shot-list screenshot',
};
const r = JSON.parse(await readFile(`public/video/renders/${id}.json`, 'utf8'));
const { scenes } = await import('../../spec/render/screenplay.mjs');
const beatsBy = Object.fromEntries(scenes.map((s) => [s.id, s.beats]));
const out = {};
let prev = '';
for (const sh of r.shots || []) {
  const [scene, n] = sh.key.split('-');
  if (sh.slide === 'aroll' || sh.slide === 'outro') { prev = ''; continue; }
  const beat = (beatsBy[scene] || [])[Number(n) - 1] || {};
  const label = sh.slide === 'screen' ? `📸 ${beat.headline || 'Screenshot'}` : (LABELS[sh.slide] || sh.slide);
  const list = (out[scene.toLowerCase()] ||= []);
  const last = list[list.length - 1];
  if (last && prev === sh.slide && last.label === label && Math.abs(last.end - sh.start) < 0.05) { last.end = sh.end; last.steps += 1; continue; }
  list.push({ slide: sh.slide, label, start: sh.start, end: sh.end, steps: 1, ...(beat.shot ? { shot: beat.shot } : {}) });
  prev = sh.slide;
}
const p = 'public/data/shotlist.json';
const sl = JSON.parse(await readFile(p, 'utf8'));
sl.animations = { render: id, scenes: out };
await writeFile(p, JSON.stringify(sl, null, 1) + '\n');
console.log(`animations: ${Object.values(out).flat().length} across ${Object.keys(out).length} scenes from ${id}`);
