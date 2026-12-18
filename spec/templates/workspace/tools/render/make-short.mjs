#!/usr/bin/env node
// Cut a vertical Short (1080×1920, 30 fps, ≤60 s) from a finished render (MASTER_SPEC §6.1). Zero dependencies;
// needs ffmpeg and Google Chrome (for the hook/CTA overlay, so emoji and type match the site).
//
//   node tools/render/make-short.mjs spec/shorts/<id>.json [--dry-run] [--thumb-only]
//
// Two layouts. 'cards' (default for new Shorts, v2+): plan.beats become simple 9:16 cards that show only what
// the voice-over says, each item appearing on its word, ≤4-word captions, no header, no presenter face, and the
// CTA only on an end card. 'framed' (v1): plan.segments of the 16:9 render fit to width over a blurred fill with
// a hook on top and a CTA below. Both snap cuts to word boundaries from <render>.captions.json, cut the final
// mix with 60 ms fades and normalise to −14 LUFS / −1 dBTP.
// Writes public/video/shorts/<id>.mp4, <id>.json, <id>.jpg (poster) and updates index.json for /short.
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const W = 1080, H = 1920, VW = 1080, VH = 608, VY = Math.round((H - VH) / 2), MAX_S = 60;
const planPath = process.argv[2];
if (!planPath) { console.error('usage: node tools/render/make-short.mjs spec/shorts/<id>.json [--dry-run]'); process.exit(2); }
const plan = JSON.parse(await readFile(resolve(ROOT, planPath), 'utf8'));
const src = join(ROOT, plan.source || `public/video/renders/${plan.render}-animated.mp4`);
if (!existsSync(src)) { console.error(`make-short: source not found: ${src}`); process.exit(1); }
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ---- snap segments to word boundaries ----
let words = [];
try {
  const cap = JSON.parse(await readFile(join(ROOT, `public/video/renders/${plan.render}.captions.json`), 'utf8'));
  words = cap.cues.flatMap((c) => c.words || []).map((w) => ({ w: w.w, s: w.s ?? w.start, e: w.e ?? w.end })).sort((a, b) => a.s - b.s);
} catch { console.warn('make-short: no captions.json; using the plan times as given'); }
const CARDS = plan.layout === 'cards';
const segs = (CARDS ? plan.beats : plan.segments).map((g) => {
  let from = g.from, to = g.to;
  if (words.length) {
    const i = words.findIndex((w) => w.s >= g.from - 0.06);
    const j = words.map((w) => w.e <= g.to + 0.06).lastIndexOf(true);
    if (i !== -1 && j >= i) {
      const prevEnd = i > 0 ? words[i - 1].e : 0, nextStart = j + 1 < words.length ? words[j + 1].s : Infinity;
      from = Math.max(prevEnd + 0.03, words[i].s - 0.15, 0);
      to = Math.min(nextStart - 0.03, words[j].e + 0.25);
      g.text = words.slice(i, j + 1).map((w) => w.w).join(' ');
    }
  }
  return { ...g, from: +from.toFixed(3), to: +to.toFixed(3), dur: +(to - from).toFixed(3) };
});
const END_S = CARDS && plan.endCard ? +plan.endCard.seconds || 3 : 0;
const total = segs.reduce((a, s) => a + s.dur, 0) + END_S;
console.log(segs.map((s, n) => `${n + 1}. ${s.from.toFixed(2)}–${s.to.toFixed(2)} (${s.dur.toFixed(1)} s) ${s.why || ''}`).join('\n'));
console.log(`${END_S ? `end card ${END_S} s · ` : ''}total ${total.toFixed(1)} s`);
if (total > MAX_S) { console.error(`make-short: ${total.toFixed(1)} s is over ${MAX_S} s; trim the plan`); process.exit(1); }
if (process.argv.includes('--dry-run')) process.exit(0);

const tmp = await mkdtemp(join(tmpdir(), 'short-'));
const outDir = join(ROOT, 'public/video/shorts');
await mkdir(outDir, { recursive: true });
const out = join(outDir, `${plan.id}.mp4`);
const F = 0.06;
const shot = (html, png, transparent = false) => {
  const page = png.replace(/\.png$/, '.html');
  return writeFile(page, html).then(() => execFileSync(CHROME, ['--headless=new', '--disable-gpu', `--screenshot=${png}`, `--window-size=${W},${H}`, '--hide-scrollbars',
    ...(transparent ? ['--default-background-color=00000000'] : []), `file://${page}`], { stdio: 'ignore' }));
};
const audioParts = segs.map((s, n) =>
  `[0:a]atrim=${s.from}:${s.to},asetpts=PTS-STARTPTS,afade=t=in:d=${F},afade=t=out:st=${Math.max(0, s.dur - F).toFixed(3)}:d=${F}[a${n}]`).join(';');

// ---- Shorts thumbnail (1080×1920 PNG + 1280×720 is not used: Shorts covers are vertical) ----
// plan.thumbnail: {tag?, lines: [{text, accent?}], emoji?, foot?}. Same rules as the Short: the hook's words,
// no face, high contrast, text inside the centre 1080×1350 so the 4:5 grid crop and the Shorts UI keep it.
const thumbPng = join(outDir, `${plan.id}-thumb.png`);
async function buildThumb() {
  const t = plan.thumbnail;
  if (!t) return false;
  const lines = t.lines.map((l) => `<div class="l${l.accent ? ' a' : ''}">${esc(l.text)}</div>`).join('');
  await shot(`<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:-apple-system,'Segoe UI',system-ui,sans-serif;color:#e7ecf7;
  background:radial-gradient(1100px 1000px at 50% 45%,#22305c 0%,#0b1020 65%)}
.box{position:absolute;left:70px;right:70px;top:285px;height:1350px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:26px;text-align:center}
.tag{background:#f59e0b;color:#0b1020;font-weight:900;font-size:50px;padding:12px 34px;border-radius:999px}
.emoji{font-size:230px;line-height:1;filter:drop-shadow(0 18px 40px rgba(245,158,11,.35))}
.l{font-size:124px;line-height:1.0;font-weight:900;letter-spacing:-.03em;text-shadow:0 10px 30px rgba(0,0,0,.6)}
.l.a{color:#f59e0b}
.foot{margin-top:18px;font-size:50px;font-weight:800;color:#9aa6c4}
</style><body><div class="box">${t.tag ? `<div class="tag">${esc(t.tag)}</div>` : ''}${t.emoji ? `<div class="emoji">${esc(t.emoji)}</div>` : ''}${lines}${t.foot ? `<div class="foot">${esc(t.foot)}</div>` : ''}</div></body>`, thumbPng);
  console.log(`thumbnail: ${thumbPng.replace(ROOT + '/', '')}`);
  return true;
}

if (process.argv.includes('--thumb-only')) {
  await buildThumb();
  const metaPath = join(outDir, `${plan.id}.json`);
  if (existsSync(metaPath)) {
    const m = JSON.parse(await readFile(metaPath, 'utf8'));
    m.thumbnail = `/video/shorts/${plan.id}-thumb.png`;
    await writeFile(metaPath, JSON.stringify(m, null, 2) + '\n');
  }
  await rm(tmp, { recursive: true, force: true });
  process.exit(0);
}

if (CARDS) await buildCards();
else await buildFramed();
const hasThumb = await buildThumb();

// ---- cards layout (v2+): simple 9:16 cards that show only what the voice says, built on the word ----
// Each beat: {from, to, title?, kind: 'stack'|'bars', items:[{at, emoji, text, value?}]}. An item appears at its
// word (source seconds); captions are ≤4-word chunks of the same words. No header, no face; the CTA is the end card.
async function buildCards() {
  const CSS = `html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:-apple-system,'Segoe UI',system-ui,sans-serif;color:#e7ecf7;
    background:radial-gradient(1200px 900px at 50% 30%,#1a2547 0%,#0b1020 62%)}
  .zone{position:absolute;left:70px;right:130px;top:300px;height:1020px;display:flex;flex-direction:column;justify-content:center;gap:34px}
  .title{font-size:64px;font-weight:900;color:#f59e0b;letter-spacing:-.01em}
  .row{display:flex;align-items:center;gap:30px;background:#131a30;border:4px solid #22304f;border-radius:34px;padding:30px 38px}
  .row.new{border-color:#f59e0b;box-shadow:0 0 0 8px rgba(245,158,11,.14)}
  .row i{font-style:normal;font-size:104px;line-height:1}
  .row b{font-size:72px;line-height:1.08;font-weight:900;letter-spacing:-.015em}
  .bar{display:flex;flex-direction:column;gap:12px}
  .bar .lbl{font-size:54px;font-weight:800}
  .bar .trk{height:120px;border-radius:24px;background:#131a30;border:4px solid #22304f;overflow:hidden}
  .bar .fill{height:100%;background:linear-gradient(90deg,#f59e0b,#fbbf24);display:flex;align-items:center;justify-content:flex-end;padding-right:28px;box-sizing:border-box;font-size:64px;font-weight:900;color:#0b1020}
  .bar.new .trk{border-color:#f59e0b}
  .cap{position:absolute;left:70px;right:130px;top:1400px;display:flex;justify-content:center}
  .cap span{font-size:66px;line-height:1.15;font-weight:900;text-align:center;background:rgba(11,16,32,.85);border:3px solid #38bdf8;border-radius:26px;padding:16px 30px}
  .end{position:absolute;left:70px;right:130px;top:430px;display:flex;flex-direction:column;align-items:center;gap:46px;text-align:center}
  .end .big{font-size:140px}
  .end b{font-size:86px;line-height:1.08;font-weight:900}
  .end .btn{font-size:60px;font-weight:900;background:#f59e0b;color:#0b1020;border-radius:999px;padding:26px 54px}
  .end span{font-size:46px;font-weight:700;color:#9aa6c4}`;
  const page = (body) => `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body>${body}</body>`;
  const fr = (t) => Math.round(t * 30);
  // timeline: beat n starts at the sum of the earlier beats
  let at = 0;
  const beats = segs.map((s) => { const b = { ...s, start: at }; at += s.dur; return b; });
  const states = []; // {t0, card, cap}
  for (const [n, b] of beats.entries()) {
    const toShort = (t) => Math.max(b.start, Math.min(b.start + b.dur, b.start + (t - b.from)));
    const items = (b.items || []).map((it) => ({ ...it, t: toShort(it.at ?? b.from) }));
    const ws = words.filter((w) => w.s >= b.from - 0.01 && w.e <= b.to + 0.01);
    const chunks = [];
    for (const w of ws) {
      const last = chunks[chunks.length - 1];
      if (!last || last.words.length >= 4 || /[,.:;?!—]$/.test(last.words[last.words.length - 1].w)) chunks.push({ t: toShort(w.s), words: [w] });
      else last.words.push(w);
    }
    if (chunks.length) chunks[0].t = b.start;
    const cuts = [...new Set([b.start, ...items.map((i) => i.t), ...chunks.map((c) => c.t)])].filter((t) => t < b.start + b.dur).sort((x, y) => x - y);
    for (const t of cuts) {
      const vis = items.filter((i) => i.t <= t + 1e-6);
      const ch = chunks.filter((c) => c.t <= t + 1e-6).pop();
      const newest = vis.length - 1;
      let zone;
      if ((b.kind || 'stack') === 'bars') {
        const max = Math.max(...b.items.map((i) => +i.value || 1));
        zone = vis.map((i, k) => `<div class="bar${k === newest ? ' new' : ''}"><div class="lbl">${esc(i.emoji)} ${esc(i.text)}</div><div class="trk"><div class="fill" style="width:${Math.max(22, (+i.value / max) * 100)}%">${esc(i.label || '')}</div></div></div>`).join('');
      } else {
        zone = vis.map((i, k) => `<div class="row${k === newest && vis.length > 1 ? ' new' : ''}"><i>${esc(i.emoji)}</i><b>${esc(i.text)}</b></div>`).join('');
      }
      const cap = ch ? `<div class="cap"><span>${esc(ch.words.map((w) => w.w.replace(/ —$/, '')).join(' '))}</span></div>` : '';
      states.push({ t0: t, html: page(`<div class="zone">${b.title ? `<div class="title">${esc(b.title)}</div>` : ''}${zone}</div>${cap}`), beat: n });
    }
  }
  if (END_S) {
    const e = plan.endCard;
    states.push({ t0: at, html: page(`<div class="end"><div class="big">${esc(e.emoji || '▶️')}</div><b>${esc(e.cta)}</b><div class="btn">${esc(e.button || '🔔 Subscribe')}</div><span>${esc(e.sub || '')}</span></div>`) });
  }
  const totalS = at + END_S;
  console.log(`cards: ${states.length} states, rendering…`);
  const list = [];
  for (const [k, st] of states.entries()) {
    const png = join(tmp, `s${String(k).padStart(3, '0')}.png`);
    await shot(st.html, png);
    const next = k + 1 < states.length ? states[k + 1].t0 : totalS;
    const frames = Math.max(1, fr(next) - fr(st.t0));
    list.push(`file '${png}'`, `duration ${(frames / 30).toFixed(6)}`);
  }
  list.push(list[list.length - 2]); // concat demuxer needs the last file repeated
  await writeFile(join(tmp, 'cards.txt'), list.join('\n') + '\n');
  const endAudio = END_S ? `[0:a]atrim=${plan.endCard.audioFrom}:${plan.endCard.audioFrom + END_S},asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st=${END_S - 1.2}:d=1.2[ae];` : '';
  const n = segs.length + (END_S ? 1 : 0);
  const aIn = segs.map((_, k) => `[a${k}]`).join('') + (END_S ? '[ae]' : '');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-f', 'concat', '-safe', '0', '-i', join(tmp, 'cards.txt'),
    '-filter_complex', `${audioParts};${endAudio}${aIn}concat=n=${n}:v=0:a=1,loudnorm=I=-14:TP=-1:LRA=11,aresample=48000[aout];[1:v]fps=30,format=yuv420p[vout]`,
    '-map', '[vout]', '-map', '[aout]', '-t', totalS.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-tune', 'stillimage', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: ['ignore', 'ignore', 'inherit'] });
}

// ---- framed layout (v1): the 16:9 render fit to width over a blurred fill, hook on top, CTA below ----
async function buildFramed() {
    // ---- overlay (hook on top, CTA below, transparent window for the video) ----
  const overlay = join(tmp, 'overlay.png');
  await writeFile(join(tmp, 'overlay.html'), `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:transparent;font-family:-apple-system,'Segoe UI',system-ui,sans-serif;color:#e7ecf7}
  .top{position:absolute;left:60px;right:60px;top:${VY - 430}px;height:370px;display:flex;flex-direction:column;justify-content:flex-end;gap:18px}
  .tag{align-self:flex-start;background:#f59e0b;color:#0b1020;font-weight:900;font-size:34px;padding:8px 22px;border-radius:999px}
  .hook{font-size:84px;line-height:1.05;font-weight:900;letter-spacing:-.02em;text-shadow:0 6px 24px rgba(0,0,0,.7)}
  .frame{position:absolute;left:0;right:0;top:${VY - 6}px;height:${VH + 12}px;border-top:6px solid #f59e0b;border-bottom:6px solid #f59e0b}
  .cta{position:absolute;left:60px;right:60px;top:${VY + VH + 70}px;display:flex;flex-direction:column;gap:16px;align-items:center;text-align:center}
  .cta b{font-size:56px;font-weight:900;background:rgba(11,16,32,.82);border:3px solid #38bdf8;border-radius:28px;padding:18px 34px}
  .cta span{font-size:34px;font-weight:700;color:#9aa6c4;text-shadow:0 4px 16px rgba(0,0,0,.8)}
  </style><body><div class="top"><div class="tag">${esc(plan.tag || '⚡ New AI agent')}</div><div class="hook">${esc(plan.hook)}</div></div>
  <div class="frame"></div><div class="cta"><b>${esc(plan.cta)}</b><span>${esc(plan.ctaSub || 'Subscribe for the next breakdown')}</span></div></body>`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', `--screenshot=${overlay}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--default-background-color=00000000', `file://${join(tmp, 'overlay.html')}`], { stdio: 'ignore' });

  // ---- cut, stack, lay out, normalise ----
  const parts = segs.map((s, n) => `[0:v]trim=${s.from}:${s.to},setpts=PTS-STARTPTS,fps=30[v${n}]`).join(';') + ';' + audioParts;
  const cat = `${segs.map((_, n) => `[v${n}][a${n}]`).join('')}concat=n=${segs.length}:v=1:a=1[cv][ca]`;
  const layout = `[cv]split[c1][c2];` +
    `[c1]scale=-2:${H},crop=${W}:${H},gblur=sigma=40,eq=brightness=-0.28:saturation=0.8[bg];` +
    `[c2]scale=${VW}:${VH}:flags=lanczos[fg];` +
    `[bg][fg]overlay=0:${VY}[base];[base][1:v]overlay=0:0,format=yuv420p[vout];` +
    `[ca]loudnorm=I=-14:TP=-1:LRA=11,aresample=48000[aout]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-loop', '1', '-i', overlay,
    '-filter_complex', `${parts};${cat};${layout}`, '-map', '[vout]', '-map', '[aout]', '-shortest',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: ['ignore', 'ignore', 'inherit'] });
}

execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1.5', '-i', out, '-frames:v', '1', '-vf', 'scale=540:-1', join(outDir, `${plan.id}.jpg`)]);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'json', out], { encoding: 'utf8' })).format;
await rm(tmp, { recursive: true, force: true });

// ---- record ----
const meta = { id: plan.id, render: plan.render, plan: planPath, builtAt: new Date().toISOString(), width: W, height: H, fps: 30,
  duration: +(+probe.duration).toFixed(2), bytes: +probe.size, video: `/video/shorts/${plan.id}.mp4`, poster: `/video/shorts/${plan.id}.jpg`, thumbnail: hasThumb ? `/video/shorts/${plan.id}-thumb.png` : null,
  layout: CARDS ? 'cards' : 'framed', title: plan.title, description: plan.description, fullVideo: plan.fullVideo,
  ...(plan.youtubeId ? { youtubeId: plan.youtubeId } : {}), ...(plan.youtubeUrl ? { youtubeUrl: plan.youtubeUrl } : {}),
  hook: plan.hook, cta: plan.cta || (plan.endCard && plan.endCard.cta), segments: segs };
await writeFile(join(outDir, `${plan.id}.json`), JSON.stringify(meta, null, 2) + '\n');
const idxPath = join(outDir, 'index.json');
let idx = { shorts: [] };
try { idx = JSON.parse(await readFile(idxPath, 'utf8')); } catch {}
idx.shorts = [{ id: meta.id, render: meta.render, duration: meta.duration, builtAt: meta.builtAt, json: `/video/shorts/${plan.id}.json` }, ...(idx.shorts || []).filter((s) => s.id !== meta.id)];
await writeFile(idxPath, JSON.stringify(idx, null, 2) + '\n');
console.log(`short: ${out.replace(ROOT + '/', '')} · ${meta.duration} s · ${(meta.bytes / 1e6).toFixed(1)} MB`);
