#!/usr/bin/env node
// MASTER_SPEC §21 Lessons & prevention system.
//   node tools/spec/lessons.mjs check   validate public/data/lessons.json and check spec/LESSONS.md is in sync (npm run check)
//   node tools/spec/lessons.mjs write   regenerate the generated part of spec/LESSONS.md
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA = join(ROOT, 'public/data/lessons.json');
const MD = join(ROOT, 'spec/LESSONS.md');
const START = '<!-- lessons:generated:start -->';
const END = '<!-- lessons:generated:end -->';
const STATUS = { prevented: '🟢 prevented', partly: '🟡 partly', open: '🔴 open' };

const data = JSON.parse(readFileSync(DATA, 'utf8'));
const errors = [];
const warnings = [];
const gateIds = new Set(data.gates.map((g) => g.id));
const lessonIds = new Set();
for (const l of data.lessons) {
  if (!/^L\d{2,}$/.test(l.id)) errors.push(`lesson id ${l.id} must look like L01`);
  if (lessonIds.has(l.id)) errors.push(`duplicate lesson ${l.id}`);
  lessonIds.add(l.id);
  for (const k of ['area', 'title', 'symptom', 'cause', 'prevention', 'since']) if (!String(l[k] || '').trim()) errors.push(`${l.id}: missing ${k}`);
  if (!STATUS[l.status]) errors.push(`${l.id}: status must be one of ${Object.keys(STATUS).join(', ')}`);
  if (!Array.isArray(l.enforcedIn) || !l.enforcedIn.length) errors.push(`${l.id}: enforcedIn must name at least one file (a lesson that only lives in a note is not prevented)`);
  // A file missing here is a warning, not an error: a new video scaffolded from the kit may not carry every
  // tool the earlier video had (e.g. the thumbnail compositor). Re-point the lesson when you adopt it.
  for (const f of l.enforcedIn || []) if (!existsSync(join(ROOT, f))) warnings.push(`${l.id}: enforcedIn file not in this workspace: ${f}`);
}
const checkIds = new Set();
const covered = new Set();
for (const c of data.checks) {
  if (checkIds.has(c.id)) errors.push(`duplicate check ${c.id}`);
  checkIds.add(c.id);
  if (!gateIds.has(c.gate)) errors.push(`${c.id}: unknown gate ${c.gate}`);
  for (const id of c.lessons || []) { if (!lessonIds.has(id)) errors.push(`${c.id}: unknown lesson ${id}`); covered.add(id); }
}
for (const l of data.lessons) if (!covered.has(l.id) && l.status !== 'prevented') errors.push(`${l.id}: not ${l.status === 'open' ? 'open' : 'partly'} lessons need a gate check that names them`);

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
function generated() {
  const out = [START, '', '_Generated from `public/data/lessons.json` by `node tools/spec/lessons.mjs write`. Edit the JSON, not this block._', ''];
  for (const g of data.gates) {
    out.push(`### ${g.emoji} ${g.id} · ${g.name}`, '', `_${g.when}_`, '');
    for (const c of data.checks.filter((x) => x.gate === g.id)) out.push(`- [ ] ${c.text}${c.lessons.length ? ` (${c.lessons.join(', ')})` : ''}${c.page ? ` · \`${c.page}\`` : ''}`);
    out.push('');
  }
  out.push('### Lessons register', '', '| ID | Area | Lesson | What happened | Root cause | Prevention | Enforced in | Status |', '|---|---|---|---|---|---|---|---|');
  for (const l of data.lessons) out.push(`| ${l.id} | ${cell(l.area)} | ${cell(l.title)} (${cell(l.since)}) | ${cell(l.symptom)} | ${cell(l.cause)} | ${cell(l.prevention)} | ${l.enforcedIn.map((f) => `\`${f}\``).join(', ')} | ${STATUS[l.status]} |`);
  out.push('', END);
  return out.join('\n');
}

const mode = process.argv[2] || 'check';
const md = readFileSync(MD, 'utf8');
const a = md.indexOf(START), b = md.indexOf(END);
if (a < 0 || b < 0) errors.push('spec/LESSONS.md is missing the generated markers');
const next = a >= 0 && b >= 0 ? md.slice(0, a) + generated() + md.slice(b + END.length) : md;
if (mode === 'write') {
  if (errors.length) { console.error(errors.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
  writeFileSync(MD, next);
  console.log(`lessons: wrote spec/LESSONS.md (${data.lessons.length} lessons, ${data.checks.length} gate checks)`);
} else {
  if (next !== md) errors.push('spec/LESSONS.md is stale: run node tools/spec/lessons.mjs write');
  if (errors.length) { console.error(errors.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
  if (warnings.length) console.warn(warnings.map((w) => `⚠ ${w}`).join('\n'));
  const open = data.lessons.filter((l) => l.status !== 'prevented').map((l) => l.id);
  console.log(`lessons: ${data.lessons.length} lessons, ${data.checks.length} gate checks valid${open.length ? ` (not fully prevented: ${open.join(', ')})` : ''}`);
}
