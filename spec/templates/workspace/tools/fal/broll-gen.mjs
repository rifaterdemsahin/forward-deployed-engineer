#!/usr/bin/env node
// Generate B-roll illustrations via fal.ai (fal-ai/flux/schnell) for review-requested visuals
// and write public/data/generations.json for the /generations ledger.
//   FAL_KEY=… node tools/fal/broll-gen.mjs [--dry-run]
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GEN_DIR = join(ROOT, 'public/video/assets/generated');
const DRY = process.argv.includes('--dry-run');
const MODEL = 'fal-ai/flux/schnell';
const COST_PER_IMG = 0.005;

const SHOTS = [
  {
    id: 's1-dinosaur-aroll',
    scene: 'S1',
    file: 's1-dinosaur-aroll.jpg',
    prompt: 'Editorial flat-vector + comic illustration on deep navy #0b1020 background: a friendly green T-Rex wearing glasses sitting behind a wooden university podium with an old 1997 chalkboard, warm amber and cyan accents, clean modern tech explainer style, no text',
    rationale: 'Review item #9: dinosaur graphic in S1 ("dinosaur era of education")',
  },
  {
    id: 's1-cruise-canoe',
    scene: 'S1',
    file: 's1-cruise-canoe.jpg',
    prompt: 'Comic editorial illustration on deep navy #0b1020 and ocean blue background: a massive slow academic cruise ship labeled by its sheer scale while a tiny determined comic engineer in a small canoe uses a single wooden paddle trying to turn it, bold ink lines, amber highlights, no text',
    rationale: 'Review item #12: academics as a cruise ship + comic figure with canoe paddle',
  },
  {
    id: 's1-tech-jobs',
    scene: 'S1',
    file: 's1-tech-jobs.jpg',
    prompt: 'Modern dark-mode editorial illustration (#0b1020 navy, #f59e0b amber, #38bdf8 cyan): a software architect standing at a glowing futuristic career crossroads with holographic AI agent nodes and architectural blueprints, clean vector aesthetic, no text',
    rationale: 'Review item #17: B-roll about future AI architecture jobs in S1',
  },
  {
    id: 's3-topology-mind',
    scene: 'S3',
    file: 's3-topology-mind.jpg',
    prompt: 'Clean dark-mode technical illustration (#0b1020 background, cyan and amber glowing lines): silhouette of a human head holding an intricate glowing multi-agent network topology of boxes, MCP server nodes, and tangled fallback arrows inside the mind, no text',
    rationale: 'Review item #31: holding the entire system topology in your mind',
  },
  {
    id: 's8-ai-merge',
    scene: 'S8',
    file: 's8-ai-merge.jpg',
    prompt: 'Clean dark-mode developer editorial illustration (#0b1020 navy, emerald #34d399, cyan #38bdf8): an AI robotic assistant hand cleanly writing code modules and merging glowing git branches into a production pipeline, crisp modern tech style, no text',
    rationale: 'Review item #52: AI writing boilerplate code and merging PRs',
  },
  {
    id: 's8-cnc-pilots-fde',
    scene: 'S8',
    file: 's8-cnc-pilots-fde.jpg',
    prompt: 'Isometric Command & Conquer style tactical strategy map on dark navy #0b1020 grid: a glowing amber central command brain hub (Delivery Pilot) directing agile cyan field engineer units (Forward Deployed Engineers) across live production nodes, crisp sci-fi UI aesthetic, no text',
    rationale: 'Review item #53: Command & Conquer tactical view — Delivery Pilot as brain, FDEs as field units',
  },
  {
    id: 's8-university-broll',
    scene: 'S8',
    file: 's8-university-broll.jpg',
    prompt: 'Editorial illustration of a traditional brick university lecture hall with empty wooden benches and dusty chalkboards fading into cool grey-blue while warm amber digital light glows outside the window, no text',
    rationale: 'Review item #55: traditional university B-roll in S8',
  },
];

await mkdir(GEN_DIR, { recursive: true });
const todo = SHOTS.filter((s) => !existsSync(join(GEN_DIR, s.file)));
const est = Math.round(todo.length * COST_PER_IMG * 1000) / 1000;
console.log(`${todo.length} B-roll image(s) to generate (${todo.map((x) => x.id).join(', ') || 'none'}), est ≈ $${est}`);
if (DRY) process.exit(0);

const KEY = process.env.FAL_KEY;
if (todo.length && !KEY) { console.error('FAL_KEY is not set'); process.exit(1); }

for (const s of todo) {
  const r = await fetch(`https://fal.run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Key ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: s.prompt, image_size: 'landscape_16_9', num_inference_steps: 4, num_images: 1 }),
  });
  if (!r.ok) { console.error(`${s.id}: fal ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); }
  const j = await r.json();
  const url = j.images?.[0]?.url;
  if (!url) { console.error(`${s.id}: missing image url`); process.exit(1); }
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  await writeFile(join(GEN_DIR, s.file), buf);
  console.log(`✓ ${s.file} (${Math.round(buf.length / 1024)} KB)`);
}

// Build complete /generations ledger (audio + images)
const sfxMan = JSON.parse(await readFile(join(ROOT, 'public/video/assets/audio/sfx/manifest.json'), 'utf8').catch(() => '{"items":{}}'));
const ledger = [];
for (const [id, it] of Object.entries(sfxMan.items || {})) {
  ledger.push({
    id,
    kind: id.startsWith('music') ? 'music' : 'sfx',
    scene: 'ALL',
    model: it.model,
    costUsd: it.costUsd ?? (id.startsWith('music') ? 0.05 : 0.02),
    prompt: it.prompt || '',
    rationale: it.rationale || '',
    file: '/' + it.file.replace(/^public\//, ''),
  });
}
for (const s of SHOTS) {
  ledger.push({
    id: s.id,
    kind: 'image',
    scene: s.scene,
    model: MODEL,
    costUsd: COST_PER_IMG,
    prompt: s.prompt,
    rationale: s.rationale,
    file: `/video/assets/generated/${s.file}`,
  });
}
const prevMan = JSON.parse(await readFile(join(GEN_DIR, 'manifest.json'), 'utf8').catch(() => '{}'));
for (const [k, v] of Object.entries(prevMan.items || prevMan || {})) {
  if (v && v.file && !ledger.some((x) => x.file.endsWith(v.file))) {
    ledger.push({
      id: k,
      kind: 'image',
      scene: v.scene || 'S1',
      model: v.model || 'fal-ai/flux/dev',
      costUsd: v.costUsd ?? 0.025,
      prompt: v.prompt || '',
      rationale: v.rationale || 'Earlier previs generated shot',
      file: `/video/assets/generated/${v.file}`,
    });
  }
}

const totalCostUsd = Math.round(ledger.reduce((s, x) => s + (x.costUsd || 0), 0) * 1000) / 1000;
await writeFile(join(ROOT, 'public/data/generations.json'), JSON.stringify({
  updatedAt: new Date().toISOString(),
  totalCostUsd,
  count: ledger.length,
  items: ledger,
}, null, 2) + '\n');
console.log(`✅ public/data/generations.json (${ledger.length} items, $${totalCostUsd})`);
