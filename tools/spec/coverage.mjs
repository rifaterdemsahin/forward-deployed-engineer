#!/usr/bin/env node
// MASTER_SPEC §24 Spec coverage check (in npm run check): everything the workspace ships must be named in the spec,
// so the next video can reuse it. Fails when a page, API route, tool, asset, data file or spec doc is named nowhere in
// spec/MASTER_SPEC.md, AGENTS.md or spec/REUSABLE_PATTERNS.md, or when the CHANGELOG points at a spec section that does not exist.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => (existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), 'utf8') : '');
const master = read('spec/MASTER_SPEC.md');
const docs = master + read('AGENTS.md') + read('spec/REUSABLE_PATTERNS.md');
const server = read('server.mjs');
const named = (s) => docs.includes(s);
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const rel = (p) => p.slice(ROOT.length + 1);
const gaps = [];

const pages = [...(server.match(/const CLEAN_PAGES = new Set\(\[([^\]]+)\]/) || ['', ''])[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
for (const p of pages) if (!named(`/${p}`)) gaps.push(`page /${p}`);
for (const a of new Set([...server.matchAll(/path === '(\/api\/[^']+)'/g)].map((m) => m[1]))) if (!named(a)) gaps.push(`API ${a}`);
for (const f of walk(join(ROOT, 'tools')).map(rel)) if (!named(f) && !named(f.split('/').pop())) gaps.push(`tool ${f}`);
for (const f of walk(join(ROOT, '.github/workflows')).map(rel)) if (!named(f)) gaps.push(`workflow ${f}`);
for (const f of readdirSync(join(ROOT, 'public/assets')).filter((x) => /\.(js|mjs|css|html)$/.test(x))) if (!named(f)) gaps.push(`asset public/assets/${f}`);
for (const f of readdirSync(join(ROOT, 'public/data')).filter((x) => x.endsWith('.json'))) if (!named(f)) gaps.push(`data public/data/${f}`);
for (const f of readdirSync(join(ROOT, 'spec')).filter((x) => x.endsWith('.md') && x !== 'MASTER_SPEC.md')) if (!named(f)) gaps.push(`spec doc spec/${f}`);

const sections = new Set([...master.matchAll(/^#{2,3} (\d+(?:\.\d+)?)[.\s]/gm)].map((m) => m[1]));
for (const m of read('spec/CHANGELOG.md').matchAll(/§(\d+(?:\.\d+)?)/g)) if (!sections.has(m[1])) gaps.push(`CHANGELOG cites §${m[1]}, which MASTER_SPEC does not have`);

// §26: every CHANGELOG version has a spec-updates entry with its reason.
const suPath = join(ROOT, 'public/data/spec-updates.json');
if (existsSync(suPath)) {
  const su = JSON.parse(readFileSync(suPath, 'utf8'));
  const byV = new Map((su.updates || []).map((u) => [u.version, u]));
  for (const m of read('spec/CHANGELOG.md').matchAll(/^## (\d+\.\d+\.\d+)/gm)) {
    const u = byV.get(m[1]);
    if (!u) gaps.push(`CHANGELOG ${m[1]} has no entry in public/data/spec-updates.json (what changed, why, prompted by)`);
    else for (const k of ['change', 'why', 'trigger']) if (!String(u[k] || '').trim()) gaps.push(`spec-updates ${m[1]}: missing ${k}`);
  }
}

// §5.7: every page named in the flow bar's FLOW chain or RELATED pairs is a real menu page.
const navSrc = read('public/assets/nav.js');
const navKeys = new Set([...navSrc.matchAll(/key: '([^']+)'/g)].map((m) => m[1]));
const flowSrc = (navSrc.match(/const FLOW = \[([^\]]*)\]/) || ['', ''])[1] + (navSrc.match(/const RELATED = \[([\s\S]*?)\n    \];/) || ['', ''])[1];
for (const m of flowSrc.matchAll(/'([^']+)'/g)) if (!navKeys.has(m[1])) gaps.push(`flow bar names '${m[1]}', which is not a menu page in nav.js`);

if (gaps.length) {
  console.error(`spec coverage: ${gaps.length} gap(s). Name each in MASTER_SPEC (pattern section + §0 index) or spec/REUSABLE_PATTERNS.md:\n${[...new Set(gaps)].map((g) => `✗ ${g}`).join('\n')}`);
  process.exit(1);
}
console.log(`spec coverage: ${pages.length} pages, every API, tool, asset, data file and spec doc is named in the spec`);
