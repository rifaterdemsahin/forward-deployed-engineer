#!/usr/bin/env node
// Draft render for the current previs manifest (MASTER_SPEC §4 stage 8 / §6).
// Kokoro VO + word timings + previs mood boards -> 1920x1080 slides via headless Chrome -> MP4 with burned captions.
// Usage: node tools/render/draft-render.mjs [id]        (default initial-format-v1; never overwrite a reviewed render)
// Writes public/video/renders/<id>.mp4, <id>.json, <id>.captions.json, <id>.ass and <id>.progress.json.
// Then: node tools/hyperframes/extract-frames.mjs <id> --script ...   (for /frames review)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VIDEO = join(ROOT, 'public/video');
const MANIFEST = JSON.parse(await readFile(join(ROOT, 'public/previs/manifest.json'), 'utf8'));
const ID = (process.argv[2] || 'initial-format-v1').replace(/[^\w.-]/g, '');
if (!ID) throw new Error('usage: draft-render.mjs <id>');
const WORK = join(process.env.WORK_DIR || '/tmp', `render-${ID}`);
const RENDERS = join(VIDEO, 'renders');
const AUDIO = join(VIDEO, 'assets/audio');
const GENERATED = join(ROOT, 'public/previs/generated');
const LEAD = 0.5, TAIL = 0.6, END_HOLD = 2.5;
const C = { bg: '#0b1020', panel: '#101a33', amber: '#f59e0b', cyan: '#38bdf8', ink: '#e5e7eb', dim: '#94a3b8' };
const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => existsSync(p));
if (!CHROME) throw new Error('Chrome/Chromium not found; set CHROME=/path/to/chrome');
await mkdir(WORK, { recursive: true });
await mkdir(RENDERS, { recursive: true });
const progress = (state, extra = {}) => writeFile(join(RENDERS, `${ID}.progress.json`), JSON.stringify({ render: ID, state, updatedAt: new Date().toISOString(), ...extra }, null, 1));
await progress('rendering', { step: 'timeline' });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const probe = (p) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { encoding: 'utf8' }).trim());
const r2 = (n) => Number(n.toFixed(2));

// Beats per scene: `at` is a phrase in the VO; the slide starts when that phrase is spoken.
const BEATS = {
  S1: [
    { at: '', tag: 'THE HOOK', title: 'BUYING AI ≠ PAYING FOR AI', headline: 'Software fails in messy reality', bullets: ['Complex orgs: silos + decades-old systems', 'The missing link: Forward Deployed Engineers'] },
    { at: "Buying AI and continuously", tag: 'THE MISSING LINK', title: 'THE MISSING LINK', headline: 'Buying AI ≠ paying for AI', bullets: ['Continuous value needs continuous delivery', 'Is the cost of an FDE within reach?'] },
  ],
  S2: [
    { at: '', tag: 'PALANTIR', title: 'LOWER THIRD: PALANTIR TECHNOLOGIES · NASDAQ: PLTR', headline: 'Palantir is moving too fast with FDEs', bullets: ['AIP moved orgs beyond chatbots', 'Contractor syndrome: stay involved'] },
    { at: 'In the real world', tag: 'DELIVERY PILOTS', title: 'DELIVERY PILOTS OPEN THE MAP', headline: 'Value is signed off in small increments', bullets: ['Prep work before money is spent', 'No Monday discovery → Friday deploy'] },
  ],
  S3: [
    { at: '', tag: 'THE ROLE', title: 'MULTIPLE HATS · AI HANDLES INTEGRATION & ADMIN', headline: 'What does an FDE actually do?', bullets: ['Connect the dots inside real systems', 'AI breaks down old silos'] },
    { at: 'Second, they try ideas fast', tag: 'FOUR PILLARS', title: 'HIGH TECH + HIGH TOUCH', headline: 'Try fast · fix on the spot · share', bullets: ['Courage to test something new', 'Delivery Pilots test safely first'] },
  ],
  S4: [
    { at: '', tag: 'HOW THEY WORK', title: 'LISTEN → BUILD → DEPLOY → OBSERVE → FEED BACK', headline: 'Human backpropagation', bullets: ['Collapse the feedback loop', 'Secure · adapt · train at the core'] },
    { at: 'Every engagement runs', tag: 'THE 5-STEP LOOP', title: 'LISTEN → BUILD → DEPLOY → OBSERVE → FEED BACK', headline: 'A tight five-step loop', bullets: ['Listen · Build · Deploy', 'Observe live edge cases · Feed back patterns'] },
    { at: 'Who does this well', tag: 'TRAITS', title: 'BUILDERS COMFORTABLE WITH AMBIGUITY', headline: 'Who does this well?', bullets: ['Talk to humans, not just terminals', 'Bias to ship · full-stack curiosity · close the loop'] },
  ],
  S5: [
    { at: '', tag: 'ROLE COMPARISON', title: 'FOCUS ON VALUE (OPEX ≠ CAPEX)', headline: 'FDEs vs adjacent roles', bullets: ['Core Product Engineers build generalizable features', 'Solutions Architects design pre-sales fit'] },
    { at: 'Rather than chasing pure speed', tag: 'SMALL INCREMENTS', title: 'OTHER END OF THE J-CURVE', headline: 'Slow down and focus on value', bullets: ['Delivery Pilots prove ROI + safety first', 'New AI systems run on ongoing OpEx, not CapEx'] },
    { at: "That's why FDEs sit", tag: 'THE J-CURVE', title: 'OTHER END OF THE J-CURVE', headline: 'Emerging right now — real hope', bullets: ['FDEs sit on the other end of the J-curve', 'Small increments beat blind speed'] },
  ],
  S6: [
    { at: '', tag: 'AI-AGE CONTEXT', title: 'VALUE RECOGNITION SPECIALIST', headline: "AI's real value: redesign workflows", bullets: ['Around people and agents', 'The exact job of an FDE'] },
    { at: 'And PwC reports', tag: 'THE PREMIUM', title: 'BRIDGE AI TO EXECUTION', headline: '56% average wage premium', bullets: ['For AI-fluent roles', 'Rewards engineers who bridge capability to execution'] },
    { at: 'As expectations rise', tag: 'YOUR NEXT MOVE', title: 'DELIVERY PILOT OR FDE?', headline: 'Value recognition specialist', bullets: ['One of six resilient archetypes', 'Tell me in the comments: Pilot or FDE?'] },
  ],
};

function wordsOf(id) {
  const parsed = JSON.parse(readFileSync(join(AUDIO, `${id}.words.json`), 'utf8'));
  return Array.isArray(parsed) ? parsed : (parsed.words || []);
}
function phraseStart(words, phrase) {
  const target = norm(phrase);
  if (!target) return 0;
  for (let i = 0; i < words.length; i++) {
    let acc = '', j = i;
    while (j < words.length && acc.length < target.length) { acc += norm(words[j].w); j++; }
    if (acc.startsWith(target)) return Number(words[i].start) || 0;
  }
  return 0;
}

const scenes = [];
let t = 0;
for (const f of MANIFEST.frames) {
  const words = wordsOf(f.id);
  const audioLen = probe(join(AUDIO, `${f.id}.mp3`));
  const dur = r2(LEAD + audioLen + TAIL);
  const beats = (BEATS[f.id] || [{ at: '', tag: f.id, title: f.onscreen || f.name, headline: f.name, bullets: [] }]).map((b, bi, arr) => {
    const offset = bi === 0 ? 0 : LEAD + phraseStart(words, b.at);
    const next = bi < arr.length - 1 ? LEAD + phraseStart(words, arr[bi + 1].at) : dur;
    return { ...b, start: r2(t + Math.min(offset, dur - 0.5)), end: r2(t + Math.max(next, Math.min(offset + 1, dur))) };
  });
  // Ensure beats are monotonic and cover the whole scene.
  beats[0].start = t;
  for (let i = 0; i < beats.length; i++) {
    beats[i].start = i === 0 ? t : Math.max(beats[i].start, beats[i - 1].start + 0.5);
    beats[i].end = i === beats.length - 1 ? t + dur : Math.min(beats[i].end, t + dur);
    if (beats[i].end <= beats[i].start) beats[i].end = Math.min(t + dur, beats[i].start + 0.5);
  }
  scenes.push({ ...f, words, audioLen, start: t, voStart: t + LEAD, dur, beats });
  t = r2(t + dur);
}
const total = r2(t + END_HOLD);
scenes[scenes.length - 1].dur = r2(scenes[scenes.length - 1].dur + END_HOLD);
for (const b of scenes[scenes.length - 1].beats) if (b.end === r2(t)) b.end = total;

// ---- caption cues (8–12 words, word-timed) ----
const cues = [];
for (const s of scenes) {
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    cues.push({
      scene: s.id,
      start: r2(s.voStart + cur[0].start),
      end: r2(s.voStart + cur[cur.length - 1].end + 0.05),
      text: cur.map((w) => w.w).join(' '),
      words: cur.map((w) => ({ w: w.w, start: r2(s.voStart + w.start), end: r2(s.voStart + w.end) })),
    });
    cur = [];
  };
  for (const w of s.words) {
    cur.push(w);
    const sentenceEnd = /[.?!]$/.test(String(w.w || ''));
    if ((sentenceEnd && cur.length >= 3) || cur.length >= 12) flush();
  }
  flush();
}

// ---- slides ----
function slideHtml(s, b, idx, n, caption) {
  const img = s.image && existsSync(join(ROOT, 'public/previs', s.image)) ? join(ROOT, 'public/previs', s.image) : null;
  const bullets = (b.bullets || []).map((x) => `<li>${esc(x)}</li>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1920px;height:1080px;overflow:hidden;background:radial-gradient(1200px 700px at 75% 15%,#16224a 0%,${C.bg} 62%);color:${C.ink};font-family:Inter,'Helvetica Neue',Arial,sans-serif}
.frame{position:absolute;inset:0;padding:56px 72px 0}
.top{display:flex;justify-content:space-between;align-items:center;font:700 22px 'SF Mono',Menlo,monospace;letter-spacing:2px;color:${C.dim}}
.top b{color:${C.amber}}
.draft{position:absolute;right:72px;top:92px;font:700 16px 'SF Mono',Menlo,monospace;letter-spacing:2px;color:#475569}
.main{display:flex;gap:48px;margin-top:26px;height:720px}
.aroll{width:440px;flex:none;border:4px dashed #334155;border-radius:28px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#0d1428}
.aroll .face{font-size:150px;line-height:1}
.aroll .who{font:700 24px 'SF Mono',Menlo,monospace;letter-spacing:3px;color:${C.dim};text-align:center;padding:0 20px}
.aroll .sub{font:600 18px 'SF Mono',Menlo,monospace;color:#64748b;text-align:center;padding:0 24px}
.right{flex:1;min-width:0;display:flex;flex-direction:column;gap:14px}
.art{width:100%;height:390px;border-radius:24px;border:2px solid #1f2b4d;overflow:hidden;background:#0f172a;display:flex;align-items:center;justify-content:center}
.art img{width:100%;height:100%;object-fit:cover;display:block}
.tag{font:700 22px 'SF Mono',Menlo,monospace;letter-spacing:2px;color:${C.amber}}
.title{font:800 30px 'SF Mono',Menlo,monospace;letter-spacing:1px;color:${C.amber};line-height:1.2}
.h1{font-size:58px;font-weight:800;letter-spacing:-1px;line-height:1.05}
.sub{font-size:26px;color:${C.dim};line-height:1.3}
ul{list-style:none;display:flex;flex-direction:column;gap:8px;margin-top:4px}
li{font-size:26px;line-height:1.25;padding-left:26px;position:relative}
li:before{content:'▸';position:absolute;left:0;color:${C.cyan}}
.cap{position:absolute;left:120px;right:120px;bottom:52px;text-align:center;font-size:46px;font-weight:800;line-height:1.18;color:#fff;text-shadow:0 2px 10px #000,0 0 3px #000;letter-spacing:.2px}
</style></head><body><div class="frame">
<div class="top"><span>🎬 <b>${esc(s.id)}</b> · ${esc(s.name)}</span><span>${idx + 1} / ${n}</span></div>
<div class="draft">DRAFT · PREVIS</div>
<div class="main">
  <div class="aroll"><div class="face">🧑‍💻</div><div class="who">A-ROLL · ERDEM</div><div class="sub">${esc(s.framing || 'A-roll')}</div></div>
  <div class="right">
    ${img ? `<div class="art"><img src="file://${esc(img)}" alt=""></div>` : ''}
    <div class="tag">${esc(b.tag || '')}</div>
    <div class="title">${esc(b.title || '')}</div>
    <div class="h1">${esc(b.headline || '')}</div>
    ${bullets ? `<ul>${bullets}</ul>` : ''}
  </div>
</div>
${caption ? `<div class="cap">${esc(caption)}</div>` : ''}
</div></body></html>`;
}

// One screenshot per caption beat (captions are part of the slide, so no libass needed).
const shots = [];
let shotN = 0;
const intervals = [];
for (const s of scenes) {
  const sceneEnd = r2(s.start + s.dur);
  const sceneCues = cues.filter((c) => c.scene === s.id);
  if (!sceneCues.length || sceneCues[0].start > s.start + 0.01) intervals.push({ s, start: s.start, end: sceneCues.length ? sceneCues[0].start : sceneEnd, caption: '' });
  sceneCues.forEach((c, i) => {
    const nextStart = i < sceneCues.length - 1 ? sceneCues[i + 1].start : c.end;
    intervals.push({ s, start: c.start, end: Math.max(c.start + 0.05, Math.min(nextStart, sceneEnd)), caption: c.text });
  });
  const lastEnd = intervals[intervals.length - 1]?.end ?? s.start;
  if (sceneEnd > lastEnd + 0.01) intervals.push({ s, start: lastEnd, end: sceneEnd, caption: '' });
}
for (const iv of intervals) {
  const s = iv.s;
  const b = s.beats.find((x) => iv.start >= x.start && iv.start < x.end) || s.beats[s.beats.length - 1];
  const si = scenes.indexOf(s);
  shotN++;
  const key = `${s.id}-${shotN}`;
  const htmlPath = join(WORK, `${key}.html`);
  const pngPath = join(WORK, `${key}.png`);
  await writeFile(htmlPath, slideHtml(s, b, si, scenes.length, iv.caption));
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1920,1080', '--virtual-time-budget=900', `--user-data-dir=${join(WORK, 'chrome-profile')}`, `--screenshot=${pngPath}`, `file://${htmlPath}`], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
  if (!existsSync(pngPath)) throw new Error(`Chrome did not write ${pngPath}`);
  shots.push({ key, slide: `${s.id}-${(b.tag || 'slide').replace(/\s+/g, '-')}`, start: r2(iv.start), end: r2(iv.end), png: pngPath });
  if (shotN % 10 === 0) await progress('rendering', { step: 'slides', frame: shotN, of: intervals.length, unit: 'slides' });
}

// ---- audio: scene VO with lead/tail + end hold ----
await progress('rendering', { step: 'audio', frame: shotN, of: intervals.length, unit: 'slides' });
const inputs = scenes.flatMap((s) => ['-i', join(AUDIO, `${s.id}.mp3`)]);
const parts = scenes.map((s, i) => `[${i}:a]adelay=${Math.round(LEAD * 1000)}:all=1,apad=pad_dur=${TAIL}[a${i}]`).join(';');
const cat = scenes.map((_, i) => `[a${i}]`).join('');
const wav = join(WORK, 'audio.wav');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${parts};${cat}concat=n=${scenes.length}:v=0:a=1,apad=pad_dur=${END_HOLD},atrim=0:${total}[out]`, '-map', '[out]', '-ar', '48000', '-ac', '2', wav], { stdio: ['ignore', 'pipe', 'pipe'] });

// ---- video list ----
const vlist = shots.map((x) => `file '${x.png}'\nduration ${(x.end - x.start).toFixed(3)}`);
vlist.push(`file '${shots[shots.length - 1].png}'`);
await writeFile(join(WORK, 'video.txt'), vlist.join('\n'));

await progress('encoding', { step: 'ffmpeg', of: total, unit: 's' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'video.txt'), '-i', wav,
  '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-tune', 'stillimage',
  '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-14:TP=-1', '-t', String(total), '-movflags', '+faststart', join(RENDERS, `${ID}.mp4`)], { stdio: 'inherit' });

const report = scenes.map((s) => ({ scene: s.id, name: s.name, layout: s.framing, onscreen: s.onscreen, start: r2(s.start), video_s: r2(s.dur), audio_s: r2(s.audioLen) }));
await writeFile(join(RENDERS, `${ID}.json`), JSON.stringify({ render: ID, title: 'Forward Deployed Engineer', script: 'public/previs/manifest.json', voice: 'Kokoro bm_daniel', total, builtAt: new Date().toISOString(), scenes: report, shots: shots.map(({ key, slide, start, end }) => ({ key, slide, start, end })) }, null, 1));
await writeFile(join(RENDERS, `${ID}.captions.json`), JSON.stringify({ render: ID, cues }, null, 1));
await progress('done', { frame: shotN, of: intervals.length, total });
console.log(`✅ ${ID}.mp4 · ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')} · ${shots.length} slides · ${cues.length} caption cues`);
