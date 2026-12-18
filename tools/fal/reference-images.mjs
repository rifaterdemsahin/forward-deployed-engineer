#!/usr/bin/env node
// Generate storyboard reference images with fal.ai.
//
// Usage:
//   FAL_KEY="id:secret" node tools/fal/reference-images.mjs [--only S2] [--force]
//   FAL_KEY=... node tools/fal/reference-images.mjs --model fal-ai/flux/dev --steps 28
//
// Start with the cheapest model (flux/schnell, 4 steps). Step up only when the
// scene, wording and composition have stopped changing: expensive models are for
// the frames you will actually shoot, not for the first draft.
//
// The key is read from the environment only and never written to disk.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MANIFEST = join(ROOT, 'public', 'previs', 'manifest.json');
const OUT_DIR = join(ROOT, 'public', 'storyboard', 'refs');
const PROMPTS = join(OUT_DIR, 'prompts.json');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const model = opt('--model', 'fal-ai/flux/schnell');
const steps = Number(opt('--steps', model.includes('schnell') ? '4' : '28'));
const only = opt('--only', '');
const force = args.includes('--force');
const key = process.env.FAL_KEY || '';

if (!key) {
  console.error('FAL_KEY is not set. Export it for this shell only, e.g. FAL_KEY="id:secret" node tools/fal/reference-images.mjs');
  process.exit(1);
}

const STYLE = 'clean editorial 2D illustration for a video storyboard, dark navy #0b1020 background, amber #f59e0b and cyan #38bdf8 accents, thick clean outlines, soft gradients, generous negative space. STRICT: no typography, no readable words, no letters, no numbers, no captions, no labels, no logos, no watermarks. Screens and cards use blank bars, dots and placeholder blocks only. 16:9';

const { frames = [] } = JSON.parse(await readFile(MANIFEST, 'utf8'));
let overrides = {};
try { overrides = JSON.parse(await readFile(PROMPTS, 'utf8')); } catch (e) {}
await mkdir(OUT_DIR, { recursive: true });

const rows = [];
for (const f of frames) {
  if (only && f.id !== only) continue;
  const file = join(OUT_DIR, `${f.id}.jpg`);
  if (!force) {
    try { await access(file); rows.push({ id: f.id, file: `/storyboard/refs/${f.id}.jpg`, skipped: true }); continue; } catch (e) {}
  }
  const prompt = overrides[f.id] ? `${overrides[f.id]} ${STYLE}` : `${f.visual || f.name}. Scene ${f.id}: ${f.name}. ${STYLE}`;
  const t0 = Date.now();
  const res = await fetch(`https://fal.run/${model}`, {
    method: 'POST',
    headers: { authorization: `Key ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt, image_size: 'landscape_16_9', num_inference_steps: steps, num_images: 1 }),
  });
  if (!res.ok) {
    console.error(`${f.id}: fal ${res.status} ${await res.text().catch(() => '')}`.slice(0, 400));
    process.exitCode = 1;
    continue;
  }
  const json = await res.json();
  const img = (json.images || [])[0];
  if (!img?.url) { console.error(`${f.id}: no image in response`); process.exitCode = 1; continue; }
  const bin = await fetch(img.url);
  if (!bin.ok) { console.error(`${f.id}: download failed ${bin.status}`); process.exitCode = 1; continue; }
  await writeFile(file, Buffer.from(await bin.arrayBuffer()));
  rows.push({ id: f.id, file: `/storyboard/refs/${f.id}.jpg`, model, steps, seed: json.seed, ms: Date.now() - t0, prompt });
  console.log(`${f.id}: ${img.width}×${img.height} · ${Math.round((Date.now() - t0) / 100) / 10}s · ${model}`);
}

const summaryPath = join(OUT_DIR, 'manifest.json');
let prior = {};
try { prior = JSON.parse(await readFile(summaryPath, 'utf8')); } catch (e) {}
const merged = { ...prior };
for (const r of rows) merged[r.id] = r;
await writeFile(summaryPath, JSON.stringify({ model, steps, generatedAt: new Date().toISOString(), images: merged }, null, 2) + '\n');
console.log(`\n${rows.length} image(s) in public/storyboard/refs · manifest updated`);
