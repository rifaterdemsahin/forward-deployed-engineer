#!/usr/bin/env node
// ElevenLabs voice-over through fal.ai (MASTER_SPEC §5.3): one MP3 per scene from spec/render/screenplay.mjs,
// plus full.mp3 (all scenes, 0.6 s gaps, needs ffmpeg) and manifest.json for the Prompter's player.
//   FAL_KEY=… node tools/fal/elevenlabs-vo.mjs [--scenes S1,S2] [--voice Daniel] [--dry-run]
// The key comes from the environment only (Key Vault dp-kv-deliverypilot / FAL-API-KEY); never write it to a file.
// fal.run is blocked from the cloud container, so this runs on the Mac. Cost: $0.10 per 1,000 characters (cap $2).
import { writeFile, readFile, mkdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scenes } from '../../spec/render/screenplay.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'public/video/assets/audio/elevenlabs');
const MODEL = 'fal-ai/elevenlabs/tts/multilingual-v2';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const DRY = process.argv.includes('--dry-run');
const VOICE = arg('--voice', 'Daniel');
const only = (arg('--scenes', '') || '').split(',').filter(Boolean);
const CAP_USD = 2;
const text = (s) => s.vo.join(' ');
const hash = (t) => createHash('sha1').update(t).digest('hex').slice(0, 12);

await mkdir(OUT, { recursive: true });
const manPath = join(OUT, 'manifest.json');
const prev = JSON.parse(await readFile(manPath, 'utf8').catch(() => '{"scenes":[]}'));
const todo = scenes.filter((s) => (only.length ? only.includes(s.id) : prev.scenes.find((x) => x.id === s.id)?.hash !== hash(text(s))));
const chars = todo.reduce((n, s) => n + text(s).length, 0);
const cost = Math.round((chars / 1000) * 0.10 * 100) / 100;
console.log(`${todo.length} scene(s) to voice (${todo.map((s) => s.id).join(', ') || 'none'}), ${chars} chars ≈ $${cost} · voice ${VOICE}`);
if (cost > CAP_USD) { console.error(`over the $${CAP_USD} cap; pass --scenes to do fewer`); process.exit(1); }
if (DRY || !todo.length) process.exit(0);
const KEY = process.env.FAL_KEY;
if (!KEY) { console.error('FAL_KEY is not set (load it from Key Vault FAL-API-KEY)'); process.exit(1); }

const out = new Map(prev.scenes.map((x) => [x.id, x]));
for (const s of todo) {
  const i = scenes.indexOf(s);
  const body = { text: text(s), voice: VOICE, stability: 0.5, similarity_boost: 0.75, style: 0, speed: 1,
    previous_text: i > 0 ? text(scenes[i - 1]).slice(-400) : undefined, next_text: i < scenes.length - 1 ? text(scenes[i + 1]).slice(0, 400) : undefined };
  const r = await fetch(`https://fal.run/${MODEL}`, { method: 'POST', headers: { Authorization: `Key ${KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { console.error(`${s.id}: fal ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); }
  const j = await r.json();
  const mp3 = Buffer.from(await (await fetch(j.audio.url)).arrayBuffer());
  const file = `${s.id}.mp3`;
  await writeFile(join(OUT, file), mp3);
  let duration = null;
  try { duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(OUT, file)]).toString().trim()); } catch {}
  out.set(s.id, { id: s.id, name: s.name, file, bytes: mp3.length, duration, chars: text(s).length, hash: hash(text(s)), text: text(s) });
  console.log(`✓ ${s.id} ${Math.round(mp3.length / 1024)} KB${duration ? ` · ${duration.toFixed(1)} s` : ''}`);
}
const list = scenes.map((s) => out.get(s.id)).filter(Boolean);
let full = null;
try {
  const silence = join(OUT, '.gap.mp3');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.6', '-q:a', '4', silence]);
  const parts = list.flatMap((x, i) => (i ? [silence, join(OUT, x.file)] : [join(OUT, x.file)]));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...parts.flatMap((p) => ['-i', p]), '-filter_complex', `${parts.map((_, i) => `[${i}:a]`).join('')}concat=n=${parts.length}:v=0:a=1`, '-ar', '44100', '-ac', '1', '-b:a', '128k', join(OUT, 'full.mp3')]);
  const st = await stat(join(OUT, 'full.mp3'));
  let dur = null; try { dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(OUT, 'full.mp3')]).toString().trim()); } catch {}
  full = { file: 'full.mp3', bytes: st.size, duration: dur };
  execFileSync('rm', ['-f', silence]);
} catch (e) { console.warn('full.mp3 skipped (ffmpeg missing?):', e.message.split('\n')[0]); }
const spent = Math.round(((prev.spentUsd || 0) + cost) * 100) / 100;
await writeFile(manPath, JSON.stringify({ generator: 'fal.ai ElevenLabs', model: MODEL, voice: VOICE, generatedAt: new Date().toISOString(), spentUsd: spent, full, scenes: list }, null, 1));
console.log(`manifest: ${list.length} scenes${full ? `, full.mp3 ${Math.round(full.bytes / 1024)} KB` : ''} · this run ≈ $${cost}`);
