#!/usr/bin/env node
// Build the per-frame animation plan for /frames (motion stills + animatic) from spec/animation/plan.json.
//
// Usage: node tools/hyperframes/build-animation-plan.mjs [render-id]     (default: newest in frames/index.json)
// Reads:  spec/animation/plan.json (descriptions, region names, word anchors)
//         public/video/frames/<render>/frames.json (cells + caption word times)
// Writes: public/data/animation-plan.json   { render, frames: { key: { description, layer, tween, camera, fx } } }
//
// Resolves: region names → [x, y, w, h]; camera regions/"wide" → [x, y, scale] framing that region;
// "word:<w>" → the 0–1 point in the cell where that word is spoken (first match inside the cell).
// builds: { <scene>: [{ box, at: "<frame-key>:word:<w>" }] } → every component stays covered by the scene's
// plate (<scene>-plate.jpg from extract-frames) until that word, so only what is being said is on screen.
// A build with link: [x1, y1, x2, y2] also draws its connector on that word (fx "link") and keeps it for the
// rest of the scene, so a diagram never shows lines to nowhere (make-clean-assets.py writes them to regions.json).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cellPlan } from '../../public/assets/xsheet-plan.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const FX = new Set(['reveal', 'pop', 'highlight', 'dim', 'arrow', 'label', 'fadeout', 'bars', 'curve', 'chips', 'inset', 'counter', 'fill', 'flywheel', 'bubble', 'link', 'clip', 'race', 'burn']);
const r3 = (n) => Number(Number(n).toFixed(3));
const clamp = (n, a, b) => Math.min(b, Math.max(a, Number(n) || 0));
const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function cameraBox(v, regions) {
  if (v === 'wide' || v == null) return [0, 0, 1];
  if (Array.isArray(v) && v.length === 3) { const s = clamp(v[2], 0.2, 1); return [r3(clamp(v[0], 0, 1 - s)), r3(clamp(v[1], 0, 1 - s)), r3(s)]; }
  const b = Array.isArray(v) ? v : regions[v];
  if (!b) throw new Error(`unknown camera region ${JSON.stringify(v)}`);
  const s = clamp(Math.max(b[2], b[3]) * 1.3, 0.3, 1);
  const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
  return [r3(clamp(cx - s / 2, 0, 1 - s)), r3(clamp(cy - s / 2, 0, 1 - s)), r3(s)];
}

async function main() {
  const idx = JSON.parse(await readFile(join(ROOT, 'public/video/frames/index.json'), 'utf8'));
  const render = process.argv[2] || idx.versions[idx.versions.length - 1].version;
  const fdPath = join(ROOT, 'public/video/frames', render, 'frames.json');
  if (!existsSync(fdPath)) throw new Error(`missing ${fdPath}: run extract-frames.mjs first`);
  const fd = JSON.parse(await readFile(fdPath, 'utf8'));
  const src = JSON.parse(await readFile(join(ROOT, 'spec/animation/plan.json'), 'utf8'));
  const plan = cellPlan(fd.frames, fd.totalDuration);
  const words = (fd.captions || []).flatMap((c) => c.words);
  const out = {};
  const warn = [];
  for (const f of fd.frames) {
    const s = src.frames[f.key];
    if (!s) { warn.push(`${f.key}: no entry in spec/animation/plan.json`); continue; }
    const regions = { ...(src.regions[f.kind === 'end' ? 'end' : f.sceneId] || {}) };
    const cell = plan.get(f.key);
    const dur = Math.max(1 / 30, cell.end - cell.start);
    const when = (at, label) => {
      if (typeof at === 'number') return r3(clamp(at, 0, 1));
      if (typeof at === 'string' && at.startsWith('word:')) {
        const want = norm(at.slice(5));
        const hit = words.find((w) => w.s >= cell.start - 0.05 && w.s < cell.end && norm(w.w) === want);
        if (hit) return r3(clamp((hit.s - cell.start) / dur, 0, 0.98));
        warn.push(`${f.key}: ${label} word "${at.slice(5)}" not spoken in this cell — using 0`);
      }
      return 0;
    };
    const box = (v, label) => {
      const b = Array.isArray(v) ? v : regions[v];
      if (!b) { warn.push(`${f.key}: ${label} unknown region ${JSON.stringify(v)}`); return [0, 0, 1, 1]; }
      return b.map(r3);
    };
    const fx = (s.fx || []).filter((x) => FX.has(x.type)).map((x, i) => {
      const o = { type: x.type, at: when(x.at, `fx ${i + 1}`), dur: r3(clamp(x.dur ?? 0.5, 0.05, 10)) };
      if (x.box !== undefined) o.box = box(x.box, `fx ${i + 1}`);
      if (Array.isArray(x.from)) o.from = x.from.map(r3);
      if (x.to) o.to = x.to.map(r3);
      if (x.pos) o.pos = x.pos.map(r3);
      if (x.text) o.text = String(x.text).slice(0, 60);
      if (x.dir) o.dir = x.dir;
      for (const k of ['labels', 'items', 'values', 'crop', 'n0', 'n1', 'who', 'size', 'bare', 'rate', 'flat', 'mat', 'alpha']) if (x[k] !== undefined) o[k] = x[k];
      if (x.until !== undefined) o.until = when(x.until, `fx ${i + 1} until`); // inset/clip leave on this cue
      if (x.from !== undefined && !Array.isArray(x.from)) o.from = Number(x.from) || 0; // clip: seconds into the footage
      if (x.src) o.src = String(x.src).replace(/^frame:([\w-]+)$/, (m, key) => `/video/frames/${render}/${key}.jpg`)
        .replace(/^plate:(S\d+)$/i, (m, sid) => `/video/frames/${render}/${sid.toLowerCase()}-plate.jpg`); // the slide without its components
      if (typeof x.crop === 'string') o.crop = box(x.crop, `fx ${i + 1} crop`); // crop a region of a full-frame source (a plate)
      if (x.type === 'label' && !o.pos) o.pos = [0.5, 0.5];
      return o;
    });
    // build-ins: drawn after moves that repaint the frame image (pop), before every overlay,
    // so a popped card still hides its unspoken rows while chips and labels stay on top
    const covers = [], links = [];
    for (const b of (src.builds || {})[f.sceneId] || []) {
      const [bkey, ...rest] = String(b.at).split(':');
      const bc = plan.get(bkey);
      if (!bc) { warn.push(`${f.key}: build ${JSON.stringify(b.box)} names unknown frame ${bkey}`); continue; }
      // a build may carry link: [x1, y1, x2, y2] (frame 0–1): its connector draws in with it and stays for the scene
      const ln = Array.isArray(b.link) && b.link.length === 4 && b.link.every(Number.isFinite) ? b.link : null;
      if (bc.order < cell.order) { if (ln) links.push({ type: 'link', from: [ln[0], ln[1]], to: [ln[2], ln[3]], at: 0, dur: 0.01 }); continue; } // already on screen
      const at = bc.order > cell.order ? 2 : when(rest.length === 1 ? Number(rest[0]) : rest.join(':'), `build ${b.box}`);
      if (ln && at < 1) links.push({ type: 'link', from: [ln[0], ln[1]], to: [ln[2], ln[3]], at: r3(Math.min(0.99, at + 0.01)), dur: 0.5 });
      const bx = box(b.box, `build ${b.box}`), p = 0.004;
      covers.push({ type: 'cover', at, dur: r3(clamp(b.dur ?? 0.45, 0.05, 3)), dir: b.dir || 'right', src: `/video/frames/${render}/${f.sceneId}-plate.jpg`,
        box: [r3(Math.max(0, bx[0] - p)), r3(Math.max(0, bx[1] - p)), r3(Math.min(1, bx[2] + 2 * p)), r3(Math.min(1, bx[3] + 2 * p))] });
    }
    const pops = fx.filter((x) => x.type === 'pop');
    fx.splice(0, fx.length, ...pops, ...links, ...covers, ...fx.filter((x) => x.type !== 'pop'));
    const cam = s.camera || ['wide', 'wide'];
    out[f.key] = { description: s.description, layer: s.layer, tween: s.tween, camera: [cameraBox(cam[0], regions), cameraBox(cam[1], regions)], fx };
  }
  await mkdir(join(ROOT, 'public/data'), { recursive: true });
  await writeFile(join(ROOT, 'public/data/animation-plan.json'), JSON.stringify({ render, builtAt: new Date().toISOString(), source: 'spec/animation/plan.json', frames: out }, null, 1));
  warn.forEach((w) => console.warn('⚠', w));
  const fxCount = Object.values(out).reduce((n, f) => n + f.fx.filter((x) => x.type !== 'cover' && !(x.type === 'link' && x.dur <= 0.05)).length, 0);
  const buildCount = Object.values(out).reduce((n, f) => n + f.fx.filter((x) => x.type === 'cover' && x.at < 1).length, 0);
  console.log(`animation plan: ${Object.keys(out).length}/${fd.frames.length} frames, ${fxCount} moves, ${buildCount} build-ins, ${warn.length} warnings → public/data/animation-plan.json`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
