#!/usr/bin/env node
// Render every emoji used in spec/render/emotions.json to public/assets/emoji/<codepoints>.jpg
// (white background, 96 px) so the dependency-free Prompter PDF can embed them as JPEG images.
// Needs Playwright + a colour emoji font (Noto Color Emoji). Usage: node tools/script/render-emoji.mjs
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const emo = JSON.parse(await readFile(new URL('../../spec/render/emotions.json', import.meta.url), 'utf8'));
const list = [...new Set(Object.values(emo.scenes).flat().map((x) => x.e))];
const dir = new URL('../../public/assets/emoji/', import.meta.url);
await mkdir(dir, { recursive: true });
export const emojiFile = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-') + '.jpg';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 96, height: 96 } });
let made = 0;
for (const e of list) {
  const f = new URL(emojiFile(e), dir);
  if (existsSync(f)) continue;
  await p.setContent(`<body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;width:96px;height:96px;font:76px/1 'Noto Color Emoji','Apple Color Emoji',sans-serif">${e}</body>`);
  await writeFile(f, await p.screenshot({ type: 'jpeg', quality: 88 }));
  made++;
}
await b.close();
console.log(`emoji: ${list.length} used, ${made} rendered → public/assets/emoji/`);
