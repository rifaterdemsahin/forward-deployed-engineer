#!/usr/bin/env node
// Upload the competitor-2 screenshot set to Azure Blob Storage and fill the manifest URLs.
//
// Usage:
//   AZURE_SAS_URL="https://<account>.blob.core.windows.net/images?sv=...&sig=..." \
//     node tools/azure/upload-competitor-shots.mjs [--prefix forward-deployed-engineer/competitor2]
//
// The SAS URL must allow create/write on the container. The token is read from the
// environment only and never written to disk.
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MANIFEST = join(ROOT, 'public', 'data', 'competitor2-shots.json');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const prefix = opt('--prefix', 'forward-deployed-engineer/competitor2').replace(/^\/|\/$/g, '');
const containerUrl = process.env.AZURE_SAS_URL || '';
if (!containerUrl) {
  console.error('AZURE_SAS_URL is not set (container URL plus SAS query).');
  process.exit(1);
}

const [base, query = ''] = containerUrl.split('?');
if (!query) {
  console.error('AZURE_SAS_URL has no query string — a SAS token is required to write.');
  process.exit(1);
}

const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
let uploaded = 0;
for (const shot of manifest.shots || []) {
  const file = join(ROOT, 'public', shot.file.replace(/^\//, ''));
  const blob = `${base}/${prefix}/${basename(file)}?${query}`;
  const res = await fetch(blob, {
    method: 'PUT',
    headers: { 'x-ms-blob-type': 'BlockBlob', 'content-type': 'image/jpeg', 'x-ms-version': '2022-11-02' },
    body: await readFile(file),
  });
  if (!res.ok) {
    console.error(`${shot.file}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    process.exitCode = 1;
    continue;
  }
  shot.azureUrl = `${base}/${prefix}/${basename(file)}`;
  uploaded += 1;
  console.log(`${shot.id} → ${shot.azureUrl}`);
}
manifest.azure = {
  ...(manifest.azure || {}),
  status: process.exitCode ? 'partial' : 'uploaded',
  updatedAt: new Date().toISOString(),
};
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
console.log(`\n${uploaded} blob(s) uploaded · ${MANIFEST} updated`);
