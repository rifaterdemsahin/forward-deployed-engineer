#!/usr/bin/env node
/**
 * Curiosity-first YouTube thumbnail composer (MASTER_SPEC §6, §6.4).
 * Reads spec/render/packaging.json and composites the presenter portrait cleanly
 * with bold, legible open-loop cards that spark curiosity at both 1280×720 and 168×94.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PKG_PATH = join(ROOT, 'spec/render/packaging.json');
const CARDS_DIR = join(ROOT, 'public/video/assets/cards');
const SRC_PORTRAIT = join(ROOT, 'public/video/assets/thumbnail/presenter-source.jpg');

const pkg = JSON.parse(readFileSync(PKG_PATH, 'utf8'));
const t = pkg.thumbnail || {};
const portraitB64 = readFileSync(SRC_PORTRAIT).toString('base64');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:1920px;height:1080px;overflow:hidden;background:#0a1120;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8fafc}
  .canvas{position:relative;width:1920px;height:1080px;background:radial-gradient(circle at 76% 42%,rgba(245,158,11,.18),transparent 46%),radial-gradient(circle at 24% 48%,rgba(56,189,248,.16),transparent 45%),linear-gradient(125deg,#09101f 0%,#0f1c36 55%,#142342 100%)}
  /* Subtle technical blueprint grid */
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(148,163,184,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,.06) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(circle at 72% 45%,#000 30%,transparent 80%)}
  /* Presenter layer on left clipped cleanly before x=710 so no old right-panel graphics ever bleed through */
  .presenter{position:absolute;left:-20px;top:0;width:745px;height:1080px;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,#000 0%,#000 72%,rgba(0,0,0,.45) 85%,transparent 96%);mask-image:linear-gradient(90deg,#000 0%,#000 72%,rgba(0,0,0,.45) 85%,transparent 96%)}
  .presenter img{width:1920px;height:1080px;max-width:none;object-fit:cover;object-position:left center;filter:contrast(1.06) saturate(1.04)}
  /* Right curiosity column sits above presenter layer (text always in front of face) */
  .right{position:relative;z-index:10;margin-left:780px;height:1080px;padding:64px 72px 58px 28px;display:flex;flex-direction:column;justify-content:space-between}
  .topRow{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
  .eyebrow{background:rgba(15,23,42,.92);border:3px solid #f59e0b;color:#fbbf24;padding:12px 24px;border-radius:14px;font-size:28px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;box-shadow:0 12px 28px rgba(0,0,0,.45)}
  .passed{background:#16a34a;color:#ffffff;padding:14px 26px;border-radius:14px;font-size:28px;font-weight:900;letter-spacing:.05em;box-shadow:0 12px 28px rgba(22,163,74,.38)}
  .loop{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:stretch}
  .card{position:relative;border-radius:26px;padding:34px 28px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;min-height:270px;box-shadow:0 22px 50px rgba(0,0,0,.55)}
  .card.no{background:rgba(127,29,29,.88);border:4px solid #ef4444}
  .card.q{background:linear-gradient(155deg,rgba(245,158,11,.22),rgba(15,23,42,.94));border:4px solid #f59e0b;box-shadow:0 0 42px rgba(245,158,11,.28),0 22px 50px rgba(0,0,0,.55)}
  .icon{font-size:74px;line-height:1;margin-bottom:16px}
  .cardTitle{font-size:44px;font-weight:900;line-height:1.1;letter-spacing:-.02em;text-transform:uppercase}
  .card.no .cardTitle{color:#fecaca}
  .card.q .cardTitle{color:#fef3c7}
  .headlineBox{display:flex;flex-direction:column;gap:14px}
  .hl{font-size:132px;font-weight:950;line-height:.94;letter-spacing:-.035em;text-transform:uppercase;text-shadow:0 10px 28px rgba(0,0,0,.85)}
  .hl1{color:#ffffff}
  .hl2{color:#fbbf24}
  .sub{font-size:32px;font-weight:700;color:#cbd5e1;text-shadow:0 4px 12px rgba(0,0,0,.8)}
</style></head>
<body>
  <div class="canvas">
    <div class="grid"></div>
    <div class="presenter"><img src="data:image/jpeg;base64,${portraitB64}" alt=""></div>
    <div class="right">
      <div class="topRow">
        <div class="eyebrow">${esc(t.eyebrow || 'CLAUDE ARCHITECT EXAM')}</div>
        <div class="passed">${esc(t.statusBadge || 'PASSED ✓')}</div>
      </div>
      <div class="loop">
        <div class="card no">
          <div class="icon">❌</div>
          <div class="cardTitle">${esc(t.crossedCard || 'CLEVER PROMPTS')}</div>
        </div>
        <div class="card q">
          <div class="icon">🔒</div>
          <div class="cardTitle">${esc(t.mysteryCard || 'WHAT IT ACTUALLY TESTS')}</div>
        </div>
      </div>
      <div class="headlineBox">
        <div class="hl hl1">${esc(t.headlineTop || 'NOT WHAT')}</div>
        <div class="hl hl2">${esc(t.headlineBottom || 'YOU THINK')}</div>
        ${t.subLine ? `<div class="sub">${esc(t.subLine)}</div>` : ''}
      </div>
    </div>
  </div>
</body></html>`;

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.setContent(html, { waitUntil: 'load' });
const fullPng = '/tmp/youtube-thumbnail-full.png';
await page.screenshot({ path: fullPng });
await browser.close();

const fullJpg = join(CARDS_DIR, 'youtube-thumbnail-full.jpg');
const outPng = join(CARDS_DIR, 'youtube-thumbnail.png');
const prevJpg = join(CARDS_DIR, 'youtube-thumbnail-preview.jpg');
const smallJpg = join(CARDS_DIR, 'youtube-thumbnail-336.jpg');

execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', fullPng, '-q:v', '2', fullJpg]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', fullPng, '-vf', 'scale=1280:720:flags=lanczos', outPng]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', fullPng, '-vf', 'scale=640:360:flags=lanczos', '-q:v', '3', prevJpg]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', fullPng, '-vf', 'scale=336:188:flags=lanczos', '-q:v', '3', smallJpg]);
console.log('Built curiosity thumbnails →', outPng);
