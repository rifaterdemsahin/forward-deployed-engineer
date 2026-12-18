#!/usr/bin/env node
// Text-free illustrations for the draft render slides, generated with fal.ai.
//
//   node tools/fal/scene-art.mjs --dry-run            # prompts + cost estimate, no calls
//   FAL_KEY="id:secret" node tools/fal/scene-art.mjs [--only S4-map] [--force]
//
// Prompts live in spec/render/scene-art.json; images go to
// public/video/renders/initial/art/<id>-<n>.jpg and make-clean-assets.py
// composites the chosen variant (art/<id>.jpg) under locally drawn text.
// The key is read from the environment only and never written to disk.
// Hard cap: refuses to run if the estimate exceeds $2.00 (AGENTS.md).
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPEC = join(ROOT, 'spec', 'render', 'scene-art.json');
const OUT = join(ROOT, 'public', 'video', 'renders', 'initial', 'art');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const dry = args.includes('--dry-run');
const force = args.includes('--force');
const only = opt('--only', '');
const CAP = 2.0;
const PER_MP = { 'fal-ai/flux/dev': 0.025, 'fal-ai/flux/schnell': 0.003, 'fal-ai/flux-pro/v1.1': 0.04 };

const spec = JSON.parse(await readFile(SPEC, 'utf8'));
const model = opt('--model', spec.model || 'fal-ai/flux/dev');
const variants = Number(spec.variants || 1);
const ids = Object.keys(spec.images).filter((id) => !only || id === only);
const mp = (1024 * 576) / 1e6; // landscape_16_9
const est = ids.length * variants * mp * (PER_MP[model] ?? 0.05);
console.log(`${ids.length} image(s) × ${variants} variant(s) · ${model} · estimate $${est.toFixed(3)} (cap $${CAP.toFixed(2)})`);
if (est > CAP) { console.error('over the cost cap — reduce images or variants'); process.exit(1); }
if (dry) { for (const id of ids) console.log(`- ${id}: ${spec.images[id]} ${spec.style}`); process.exit(0); }
const key = process.env.FAL_KEY || '';
if (!key) { console.error('FAL_KEY is not set (export it for this command only).'); process.exit(1); }

await mkdir(OUT, { recursive: true });
const log = [];
for (const id of ids) {
  if (!force) { try { await access(join(OUT, `${id}-1.jpg`)); console.log(`${id}: exists (use --force)`); continue; } catch {} }
  const prompt = `${spec.images[id]} ${spec.style}`;
  const res = await fetch(`https://fal.run/${model}`, {
    method: 'POST',
    headers: { authorization: `Key ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt, image_size: 'landscape_16_9', num_inference_steps: Number(spec.steps || 28), num_images: variants, enable_safety_checker: true }),
  });
  if (!res.ok) { console.error(`${id}: fal ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`); process.exitCode = 1; continue; }
  const json = await res.json();
  let n = 0;
  for (const img of json.images || []) {
    const bin = await fetch(img.url);
    if (!bin.ok) continue;
    n += 1;
    await writeFile(join(OUT, `${id}-${n}.jpg`), Buffer.from(await bin.arrayBuffer()));
  }
  log.push({ id, model, seed: json.seed, images: n, prompt });
  console.log(`${id}: ${n} variant(s) saved`);
}
let prior = {};
try { prior = JSON.parse(await readFile(join(OUT, 'manifest.json'), 'utf8')); } catch {}
for (const r of log) prior[r.id] = { ...r, generatedAt: new Date().toISOString() };
await writeFile(join(OUT, 'manifest.json'), JSON.stringify(prior, null, 2) + '\n');
