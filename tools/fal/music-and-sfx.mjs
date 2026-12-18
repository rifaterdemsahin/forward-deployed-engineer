#!/usr/bin/env node
// Generate background music bed + clean, non-distorted sound effects (whoosh, pop, hit) via fal.ai.
//   FAL_KEY=… node tools/fal/music-and-sfx.mjs [--regen-sfx] [--dry-run]
// The key comes from the environment only (Key Vault FAL-API-KEY); never write it to a file.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MUSIC_DIR = join(ROOT, 'public/video/assets/audio/music');
const SFX_DIR = join(ROOT, 'public/video/assets/audio/sfx');
const DRY = process.argv.includes('--dry-run');
const REGEN_SFX = process.argv.includes('--regen-sfx');
const CAP_USD = 2.0;

const ITEMS = [
  {
    id: 'music-bed',
    kind: 'music',
    model: 'cassetteai/music-generator',
    out: join(MUSIC_DIR, 'bed.wav'),
    prompt: 'Minimal warm ambient electronic background music for a technical YouTube explainer, soft muted Rhodes synth pads, subtle gentle pulse, no vocals, no harsh drums, clean mix, 96 BPM',
    rationale: 'Warm, unobtrusive ambient bed under A-roll speech (ducked via sidechaincompress)',
    duration: 120,
    estUsd: 0.05,
  },
  {
    id: 'sfx-whoosh',
    kind: 'sfx',
    model: 'cassetteai/sound-effects-generator',
    out: join(SFX_DIR, 'whoosh.wav'),
    prompt: 'Very soft gentle silk air breeze swish, minimal quiet transition sound effect, warm and smooth, no static, no distortion',
    rationale: 'Regenerated soft scene-cut whoosh (smoothed & low-passed to prevent harshness)',
    duration: 1,
    estUsd: 0.02,
  },
  {
    id: 'sfx-pop',
    kind: 'sfx',
    model: 'cassetteai/sound-effects-generator',
    out: join(SFX_DIR, 'pop.wav'),
    prompt: 'Soft muted wooden marimba tap UI pop, gentle clean single note, warm and quiet',
    rationale: 'Regenerated soft card/screen pop (replaces distorted transient)',
    duration: 1,
    estUsd: 0.02,
  },
  {
    id: 'sfx-hit',
    kind: 'sfx',
    model: 'cassetteai/sound-effects-generator',
    out: join(SFX_DIR, 'hit.wav'),
    prompt: 'Gentle warm soft synth bell chime, calm outro resolve, clean and smooth',
    rationale: 'Regenerated soft end-screen resolve chime',
    duration: 2,
    estUsd: 0.02,
  },
];

const todo = ITEMS.filter((x) => !existsSync(x.out) || (REGEN_SFX && x.kind === 'sfx'));
const estTotal = Math.round(todo.reduce((s, x) => s + x.estUsd, 0) * 100) / 100;
console.log(`${todo.length} audio asset(s) to generate (${todo.map((x) => x.id).join(', ') || 'none'}), est ≈ $${estTotal}`);
if (estTotal > CAP_USD) { console.error(`over $${CAP_USD} cap`); process.exit(1); }
if (DRY || !todo.length) process.exit(0);

const KEY = process.env.FAL_KEY;
if (!KEY) { console.error('FAL_KEY is not set'); process.exit(1); }

await mkdir(MUSIC_DIR, { recursive: true });
await mkdir(SFX_DIR, { recursive: true });

const manifest = JSON.parse(await readFile(join(SFX_DIR, 'manifest.json'), 'utf8').catch(() => '{"items":{}}'));

for (const item of todo) {
  const r = await fetch(`https://fal.run/${item.model}`, {
    method: 'POST',
    headers: { Authorization: `Key ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: item.prompt, duration: item.duration }),
  });
  if (!r.ok) {
    console.error(`${item.id}: fal ${r.status} ${(await r.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const j = await r.json();
  const url = j.audio_file?.url || j.audio?.url;
  if (!url) { console.error(`${item.id}: missing audio url in response`); process.exit(1); }
  const rawPath = item.out + '.raw.wav';
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (item.kind === 'sfx') {
    await writeFile(rawPath, buf);
    // Smooth edges, roll off harsh highs above 6.5 kHz, and normalize peak softly
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', rawPath,
      '-af', 'highpass=f=80,lowpass=f=6500,afade=t=in:d=0.04,afade=t=out:st=0.45:d=0.45,volume=0.45',
      '-ar', '48000', '-ac', '2', item.out,
    ]);
    execFileSync('rm', ['-f', rawPath]);
  } else {
    await writeFile(item.out, buf);
  }
  manifest.items[item.id] = {
    model: item.model,
    duration: item.duration,
    bytes: buf.length,
    costUsd: item.estUsd,
    prompt: item.prompt,
    rationale: item.rationale,
    file: item.out.replace(ROOT + '/', ''),
  };
  console.log(`✓ ${item.id} (${Math.round(buf.length / 1024)} KB)`);
}

await writeFile(join(SFX_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
