#!/usr/bin/env node
/**
 * Save a video release bundle (store state, packaging, checkpoints, frames index,
 * Review PDF, and curiosity thumbnail) to Azure Blob Storage (MASTER_SPEC §25).
 *
 * Usage:
 *   node tools/azure/save-release.mjs [renderId] [--account dpprojects] [--container states] [--pdf /path/to/review.pdf]
 *
 * Auth (never persisted or printed):
 *   1. AZURE_SAS_URL (full container SAS URL)
 *   2. AZURE_STORAGE_CONNECTION_STRING (via `az storage blob upload`)
 *   3. Signed-in `az` CLI using `--auth-mode key` on the developer's Mac
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const positionalRender = args.find((a) => !a.startsWith('--') && !args[Math.max(0, args.indexOf(a) - 1)]?.startsWith('--'));

const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const rendersIdx = JSON.parse(await readFile(join(ROOT, 'public/video/frames/index.json'), 'utf8').catch(() => '{"renders":[]}'));
const renderId = opt('--render', positionalRender || rendersIdx.renders?.[0]?.id || 'latest');
const account = opt('--account', process.env.AZURE_STORAGE_ACCOUNT || 'dpprojects');
const container = opt('--container', process.env.AZURE_STORAGE_CONTAINER || 'states');
const prefix = opt('--prefix', `${pkg.name}/${renderId}`).replace(/^\/|\/$/g, '');
const dataDir = process.env.DATA_DIR || join(ROOT, 'data');
const stageDir = opt('--stage', join(dataDir, 'azure-stage', renderId));
await mkdir(stageDir, { recursive: true });

const readJson = async (p, fallback = null) => {
  try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; }
};

const packaging = await readJson(join(ROOT, 'spec/render/packaging.json'), {});
const renderJson = await readJson(join(ROOT, `public/video/renders/${renderId}.json`), {});
const store = await readJson(join(dataDir, 'scripts.json'), {});
const lessons = await readJson(join(ROOT, 'public/data/lessons.json'), {});

// Build formatted chapters & curiosity description cleanly from render JSON + packaging.json
const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const chapters = (renderJson.scenes || []).map((s) => `${fmtTime(Number(s.start) || 0)} ${(packaging.chapterCuriosity || {})[s.scene] || s.name}`).join('\n');
const pub = store.publishPackage || {};
const title = pub.title || packaging.title || renderJson.title || pkg.name;
const description = pub.description || [
  packaging.hookTop,
  '',
  packaging.topCta,
  '',
  packaging.storyBridge,
  chapters ? `\n⏱️ Chapters\n${chapters}` : '',
  '',
  packaging.nextVideoTeaser,
  '',
  packaging.connectLine,
  '',
  packaging.hashtags,
].filter((x) => x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();

const manifest = {
  app: pkg.name,
  version: pkg.version,
  render: renderId,
  savedAt: new Date().toISOString(),
  account,
  container,
  prefix,
  packaging: { title, description, curiosityRule: packaging.curiosityRule || '' },
  reviewSignoff: (store.reviewSignoff || {})[renderId] || null,
  checkpoints: {
    checks: (store.lessons || {}).checks || {},
    notes: (store.lessons || {}).notes || {},
    gateCount: (lessons.checks || []).length,
  },
};
const manifestPath = join(stageDir, 'release-manifest.json');
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const candidates = [
  { name: 'release-manifest.json', path: manifestPath, ct: 'application/json' },
  { name: 'store.json', path: join(dataDir, 'scripts.json'), ct: 'application/json' },
  { name: 'packaging.json', path: join(ROOT, 'spec/render/packaging.json'), ct: 'application/json' },
  { name: 'lessons.json', path: join(ROOT, 'public/data/lessons.json'), ct: 'application/json' },
  { name: 'generations.json', path: join(ROOT, 'public/data/generations.json'), ct: 'application/json' },
  { name: 'render.json', path: join(ROOT, `public/video/renders/${renderId}.json`), ct: 'application/json' },
  { name: 'captions.json', path: join(ROOT, `public/video/renders/${renderId}.captions.json`), ct: 'application/json' },
  { name: 'frames.json', path: join(ROOT, `public/video/frames/${renderId}/frames.json`), ct: 'application/json' },
  { name: 'youtube-thumbnail.png', path: join(ROOT, 'public/video/assets/cards/youtube-thumbnail.png'), ct: 'image/png' },
];
const pdfArg = opt('--pdf', '');
if (pdfArg && existsSync(pdfArg)) {
  candidates.push({ name: `frames-review-${renderId}.pdf`, path: pdfArg, ct: 'application/pdf' });
}

const files = candidates.filter((c) => existsSync(c.path));
const sasUrl = process.env.AZURE_SAS_URL || '';
const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const uploaded = [];

for (const f of files) {
  const blobName = `${prefix}/${f.name}`;
  if (sasUrl && sasUrl.includes('?')) {
    const [base, q] = sasUrl.split('?');
    const putUrl = `${base.replace(/\/$/, '')}/${blobName}?${q}`;
    const res = await fetch(putUrl, {
      method: 'PUT',
      headers: { 'x-ms-blob-type': 'BlockBlob', 'content-type': f.ct, 'x-ms-version': '2022-11-02' },
      body: await readFile(f.path),
    });
    if (!res.ok) throw new Error(`Azure PUT ${blobName} failed: HTTP ${res.status}`);
    uploaded.push({ name: f.name, blobName, url: `${base.replace(/\/$/, '')}/${blobName}` });
  } else {
    const azArgs = ['storage', 'blob', 'upload', '--account-name', account, '--container-name', container, '--name', blobName, '--file', f.path, '--overwrite', 'true', '--content-type', f.ct, '--only-show-errors', '-o', 'none'];
    if (connStr) azArgs.push('--connection-string', connStr);
    else azArgs.push('--auth-mode', 'key');
    execFileSync('az', azArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
    uploaded.push({ name: f.name, blobName, url: `https://${account}.blob.core.windows.net/${container}/${blobName}` });
  }
}

const outMeta = {
  render: renderId,
  account,
  container,
  prefix,
  savedAt: manifest.savedAt,
  reviewSignedOff: !!manifest.reviewSignoff?.confirmed,
  count: uploaded.length,
  blobs: uploaded,
};
await writeFile(join(ROOT, 'public/data/azure-release.json'), JSON.stringify(outMeta, null, 2) + '\n');
console.log(JSON.stringify(outMeta));
