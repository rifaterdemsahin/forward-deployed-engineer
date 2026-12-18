#!/usr/bin/env node
// Freeze the spec folder when a video is final (MASTER_SPEC §18). Zero dependencies.
//
//   npm run spec:snapshot -- --label final [--video https://youtu.be/…] [--force]
//
// Copies spec/ → spec-releases/<app>-v<version>-<label>/ (outside spec/, so templates and
// new-video never copy old snapshots), writes RELEASE.md beside it, and updates the index
// public/data/spec-releases.json that /why lists. The live spec/ keeps iterating; a snapshot is
// the exact kit the finished video was made with, so the next video can start from it or diff it.
import { readFile, writeFile, mkdir, cp, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def = '') => { const i = args.indexOf(`--${name}`); return i === -1 ? def : (args[i + 1] || def); };
const label = opt('label', 'final').replace(/[^\w.-]/g, '').slice(0, 40) || 'final';
const force = args.includes('--force');

const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const id = `${pkg.name}-v${pkg.version}-${label}`;
const relPath = `spec-releases/${id}`;
const dest = join(ROOT, relPath);
if (existsSync(dest) && !force) {
  console.error(`spec:snapshot: ${relPath} already exists (bump the version or pass --force)`);
  process.exit(1);
}

const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return ''; } };
const commit = git('rev-parse', '--short', 'HEAD');
const remote = git('remote', 'get-url', 'origin').replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '');
let video = opt('video');
if (!video) { // fall back to the published video on /why, if the store has one
  try { video = (await (await fetch('http://localhost:' + (process.env.PORT || 8080) + '/api/why', { signal: AbortSignal.timeout(1500) })).json()).video || ''; } catch { video = ''; }
}

await mkdir(dest, { recursive: true });
await cp(join(ROOT, 'spec'), join(dest, 'spec'), { recursive: true, force: true });

async function count(dir) {
  let files = 0, bytes = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { const c = await count(p); files += c.files; bytes += c.bytes; }
    else { files++; bytes += (await stat(p)).size; }
  }
  return { files, bytes };
}
const { files, bytes } = await count(join(dest, 'spec'));
const date = new Date().toISOString();

await writeFile(join(dest, 'RELEASE.md'), [
  `# Spec snapshot · ${id}`, '',
  `- **Video:** ${video || '(not recorded)'}`,
  `- **App version:** ${pkg.version} · **label:** ${label}`,
  `- **Taken:** ${date} from commit \`${commit || 'unknown'}\``,
  `- **Contents:** ${files} files, ${(bytes / 1024).toFixed(0)} KB — the whole \`spec/\` folder (MASTER_SPEC, CHANGELOG, REUSABLE_PATTERNS, skills, workflow, evals, templates).`, '',
  '## Start the next video from this snapshot', '',
  '```bash',
  `node ${relPath}/spec/templates/templates.mjs new ../my-next-video --title "My next video"`,
  '```', '',
  'Or diff it against the live kit to see what changed since this video: `diff -ru ' + relPath + '/spec spec`.', '',
  'Frozen: never edit files under this folder. Change the live `spec/` instead (MASTER_SPEC §11).', '',
].join('\n'));

const indexPath = join(ROOT, 'public/data/spec-releases.json');
let index = { about: 'Frozen copies of spec/ taken when a video was final (MASTER_SPEC §18). Written by tools/spec/snapshot.mjs.', releases: [] };
try { index = JSON.parse(await readFile(indexPath, 'utf8')); } catch {}
index.releases = (index.releases || []).filter((r) => r.id !== id);
index.releases.unshift({ id, version: pkg.version, label, date, commit, video, path: relPath, files, bytes, repo: remote });
await writeFile(indexPath, JSON.stringify(index, null, 2) + '\n');

console.log(`spec:snapshot: ${files} files → ${relative(ROOT, dest).split(sep).join('/')} (index: public/data/spec-releases.json)`);
