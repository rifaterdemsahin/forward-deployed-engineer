#!/usr/bin/env node
// Save spec/skills/claude-duet-video/example/script-ours.json as a new version of the "ours" script
// on a running site (default: the live Fly app), so /script and /prompter show the edited text.
// Usage: node tools/script/push-script-version.mjs [baseUrl] [--notes "why"]
import { readFile } from 'node:fs/promises';
const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) || 'https://forward-deployed-engineer.fly.dev').replace(/\/$/, '');
const ni = args.indexOf('--notes');
const notes = ni >= 0 ? args[ni + 1] : 'Synced from spec/skills/claude-duet-video/example/script-ours.json';
const src = JSON.parse(await readFile(new URL('../../spec/skills/claude-duet-video/example/script-ours.json', import.meta.url), 'utf8'));
const cur = await fetch(`${base}/api/scripts?doc=ours`).then((r) => r.json());
const last = cur.versions?.at(-1);
const same = last && JSON.stringify(last.scenes.map((s) => s.vo)) === JSON.stringify(src.scenes.map((s) => s.vo));
if (same) { console.log(`unchanged: ${base} already has this text (${last.label})`); process.exit(0); }
const r = await fetch(`${base}/api/scripts?doc=ours`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scenes: src.scenes, notes }) });
const out = await r.json();
if (!r.ok) { console.error('failed', r.status, out); process.exit(1); }
console.log(`saved ${out.label} on ${base} (${out.total} versions)`);
