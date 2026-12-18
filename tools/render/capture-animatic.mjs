#!/usr/bin/env node
// Render the animatic as the real video: every frame of /animatic-render drawn in headless Chrome,
// piped to ffmpeg with the draft render's voice-over. Zero dependencies (Chrome DevTools protocol over
// Node's built-in WebSocket).
//
//   node tools/render/capture-animatic.mjs <render-id> [--url http://localhost:8091] [--from 0] [--to 12] [--out file.mp4]
//
// Needs a local server (PORT=8091 SYNC_URL=off DATA_DIR=<tmp> npm start), the draft render
// public/video/renders/<id>.mp4 (audio source) and its frames (extract-frames + build-animation-plan).
// Output: public/video/renders/<id>-animated.mp4 (+ .json with timing facts).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const id = args[0] && !args[0].startsWith('--') ? args[0] : '';
if (!id) { console.error('usage: capture-animatic.mjs <render-id> [--url …] [--from s] [--to s] [--out file]'); process.exit(2); }
const base = opt('--url', 'http://localhost:8091');
const audio = join(ROOT, 'public/video/renders', `${id}.mp4`);
if (!existsSync(audio)) { console.error(`missing ${audio}: render the draft first`); process.exit(1); }
const out = resolve(opt('--out', join(ROOT, 'public/video/renders', `${id}-animated.mp4`)));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FPS = 30;

// ---- Chrome + CDP ----
const profile = mkdtempSync(join(tmpdir(), 'anx-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--window-size=1920,1080', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((ok, bad) => {
  let buf = '';
  const t = setTimeout(() => bad(new Error('Chrome did not start')), 20000);
  chrome.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); ok(m[1]); } });
});
const ws = new WebSocket(wsUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let seq = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.bad(new Error(m.error.message)) : p.ok(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((ok, bad) => { const msgId = ++seq; pending.set(msgId, { ok, bad }); ws.send(JSON.stringify({ id: msgId, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await S('Page.enable');
await S('Page.navigate', { url: `${base}/animatic-render?v=${encodeURIComponent(id)}` });
const evalJs = async (expression) => { const r = await S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
for (let i = 0; !(await evalJs('!!window.__ready').catch(() => false)); i++) { if (i > 300) throw new Error('render page never became ready'); await new Promise((r) => setTimeout(r, 100)); }
const info = await evalJs('window.__info');
const from = Math.max(0, Number(opt('--from', 0)));
const to = Math.min(info.total, Number(opt('--to', info.total)));
const f0 = Math.floor(from * FPS), f1 = Math.ceil(to * FPS);
console.log(`${id}: ${info.cells} cells, ${info.cues} caption cues, frames ${f0}–${f1} of ${info.frames}`);

// ---- ffmpeg: JPEG frames on stdin + the draft's voice-over ----
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-ss', String(from), '-t', String(to - from), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium',
  '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const write = (buf) => new Promise((ok) => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok)));

const t0 = Date.now();
// <out>.progress.json: live status for /render (git-ignored). state: capturing → encoding → done | failed
const progressFile = out.replace(/\.mp4$/, '.progress.json');
const progress = (state, frame, extra = {}) => {
  const el = (Date.now() - t0) / 1000, done = frame - f0, fps = done > 0 ? done / el : 0;
  try {
    writeFileSync(progressFile, JSON.stringify({ render: id, state, frame: done, of: f1 - f0, fps: Math.round(fps * 10) / 10,
      etaSeconds: fps > 0 ? Math.round((f1 - frame) / fps) : null, startedAt: new Date(t0).toISOString(), updatedAt: new Date().toISOString(), pid: process.pid, ...extra }) + '\n');
  } catch { /* status only */ }
};
process.on('exit', (c) => { if (c !== 0) progress('failed', f0, { exitCode: c }); });
progress('capturing', f0);
// ⭐ a render started: pin /render in the menu favorites on the capture server and the synced site
// (SYNC_URL, default https://forward-deployed-engineer.fly.dev; SYNC_URL=off for tests). Fail-soft, 3 s each.
{
  const sync = (process.env.SYNC_URL ?? 'https://forward-deployed-engineer.fly.dev').replace(/\/$/, '').replace(/^off$/, '');
  await Promise.all([...new Set([base.replace(/\/$/, ''), sync].filter(Boolean))].map((u) => fetch(`${u}/api/menu/favorite`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: 'render', reason: `capture of ${id} started` }), signal: AbortSignal.timeout(3000),
  }).then((r) => r.json()).then((j) => console.log(`⭐ /render favorite on ${u}: ${j.added ? 'added' : 'already there'}`)).catch(() => console.log(`⭐ /render favorite: ${u} not reachable (skipped)`))));
}
for (let f = f0; f < f1; f++) {
  await evalJs(`window.__draw(${(f / FPS).toFixed(5)})`);
  const { data } = await S('Page.captureScreenshot', { format: 'jpeg', quality: 92, captureBeyondViewport: false });
  await write(Buffer.from(data, 'base64'));
  if ((f - f0) % 30 === 0) progress('capturing', f);
  if ((f - f0) % 300 === 0) console.log(`  frame ${f}/${f1} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
progress('encoding', f1);
ff.stdin.end();
const code = await new Promise((ok) => ff.on('close', ok));
ws.close(); chrome.kill();
await new Promise((ok) => (chrome.exitCode !== null ? ok() : chrome.once('exit', ok)));
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome may still be flushing its profile; it is in the OS temp dir */ }
if (code !== 0) { console.error(`ffmpeg exited ${code}`); process.exit(1); }
writeFileSync(out.replace(/\.mp4$/, '.json'), JSON.stringify({ render: id, source: `/animatic-render?v=${id}`, from, to, frames: f1 - f0, fps: FPS, seconds: Math.round((Date.now() - t0) / 1000), builtAt: new Date().toISOString() }, null, 2) + '\n');
progress('done', f1);
console.log(`rendered ${out} (${f1 - f0} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(0);
