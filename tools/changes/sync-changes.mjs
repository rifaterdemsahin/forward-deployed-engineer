#!/usr/bin/env node
// Keep public/data/changes.json (the curated log on /changes) in step with spec/CHANGELOG.md.
//
//   node tools/changes/sync-changes.mjs        (run after bumping the version + writing the CHANGELOG entry)
//
// - adds CHANGELOG versions newer than the newest entry (up to package.json's version): title + one short line per bullet
// - stamps every entry with `at`: the time that version first appeared in package.json (git), so
//   /changes can show the date, the time and how long ago; entries without git history keep their date
// - sets updatedAt to now (ISO). Existing hand-written entries are never rewritten.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const FILE = join(ROOT, 'public/data/changes.json');
const data = JSON.parse(readFileSync(FILE, 'utf8'));
const log = readFileSync(join(ROOT, 'spec/CHANGELOG.md'), 'utf8');

// "## 0.52.0 · Title" sections with "- " bullets
const sections = [];
for (const block of log.split(/\n(?=## \d+\.\d+\.\d+)/)) {
  const m = block.match(/^## (\d+\.\d+\.\d+)\s*[·-]\s*(.+)/);
  if (!m) continue;
  const items = [...block.matchAll(/^- (.+)$/gm)].map((x) => short(x[1]));
  sections.push({ version: m[1], title: m[2].trim(), items });
}
function short(md) {
  const plain = md.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const first = plain.match(/^(.+?[.!?])(\s|$)/);
  const s = (first ? first[1] : plain).trim();
  return s.length > 220 ? `${s.slice(0, 217)}…` : s;
}
function releasedAt(version) {
  try {
    const out = execFileSync('git', ['log', '--reverse', `-S"version": "${version}"`, '--format=%cI', '--', 'package.json'], { cwd: ROOT, encoding: 'utf8' });
    const first = out.split('\n').find(Boolean);
    return first ? new Date(first).toISOString() : null;
  } catch { return null; }
}

const num = (v) => v.split('.').map(Number);
const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const current = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const have = new Set((data.entries || []).map((e) => e.version));
const latest = (data.entries || []).map((e) => e.version).reduce((m, v) => (!m || newer(v, m) ? v : m), '');
const added = [];
// only versions after the newest curated entry and up to this release (older CHANGELOG numbering is ignored)
for (const s of sections) {
  if (have.has(s.version) || (latest && !newer(s.version, latest)) || newer(s.version, current)) continue;
  const at = releasedAt(s.version) || new Date().toISOString();
  added.push({ version: s.version, date: at.slice(0, 10), at, title: s.title, items: s.items });
}
const cmp = (a, b) => b.version.split('.').map(Number).reduce((r, n, i) => r || n - a.version.split('.').map(Number)[i], 0);
data.entries = [...added, ...(data.entries || [])].sort(cmp);
let stamped = 0;
for (const e of data.entries) if (!e.at) { const at = releasedAt(e.version); if (at) { e.at = at; stamped += 1; } }
data.updatedAt = new Date().toISOString();
writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
console.log(`changes.json: +${added.length} version(s) from CHANGELOG, ${stamped} entr${stamped === 1 ? 'y' : 'ies'} stamped with a release time, ${data.entries.length} total`);
