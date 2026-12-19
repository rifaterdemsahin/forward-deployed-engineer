#!/usr/bin/env node
// Runs the prerequisite-doctor evals: node spec/evals/prereqs/run.mjs [--only <id>] [--verbose]
// Each case gets a fake machine: stub binaries in a temp dir that is the only PATH,
// so results never depend on what this computer has installed. Zero dependencies.
import { readFileSync, mkdtempSync, writeFileSync, chmodSync, symlinkSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DOCTOR = process.env.DOCTOR_PATH || join(ROOT, 'tools', 'setup', 'doctor.sh'); // DOCTOR_PATH: run the evals against a mutated copy
const { cases } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'cases.json'), 'utf8'));
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const verbose = args.includes('--verbose');
const SH = existsSync('/bin/sh') ? '/bin/sh' : 'sh';
const which = (b) => ['/usr/bin', '/bin'].map((d) => join(d, b)).find((p) => existsSync(p));

function machine(m) {
  const dir = mkdtempSync(join(tmpdir(), 'doctor-eval-'));
  const bin = join(dir, 'bin');
  spawnSync('mkdir', ['-p', bin]);
  for (const u of ['sed', 'tr', 'cut']) { const p = which(u); if (p) symlinkSync(p, join(bin, u)); }
  const stub = (name, body) => { const f = join(bin, name); writeFileSync(f, `#!/bin/sh\n${body}\n`); chmodSync(f, 0o755); };
  const missing = new Set(m.missing || []);
  const os = m.os || 'Darwin';
  stub('uname', `echo ${os}`);
  stub('id', `[ "$1" = -u ] && echo ${m.root ? 0 : 501} || echo user`);
  if (!missing.has('node')) stub('node', `echo ${m.node || 'v22.11.0'}`);
  if (!missing.has('git')) stub('git', 'echo "git version 2.45.0"');
  if (os === 'Darwin') stub('xcode-select', m.xcodeTools === false ? 'exit 2' : 'echo /Library/Developer/CommandLineTools');
  for (const t of ['ffmpeg', 'ffprobe']) if (!missing.has(t)) stub(t, `echo "${t} version 7.1 Copyright"`);
  if (!missing.has('python3')) stub('python3', `case "$*" in *"import PIL"*) exit ${m.pillow === false ? 1 : 0} ;; *--version*) echo "Python 3.12.4" ;; esac`);
  if (!missing.has('tesseract')) stub('tesseract', 'echo "tesseract 5.3.0"');
  if (!missing.has('docker')) stub('docker', `[ "$1" = info ] && exit ${m.docker === 'stopped' ? 1 : 0}; exit 0`);
  if (os === 'Darwin' && !missing.has('colima')) stub('colima', 'exit 0');
  if (!missing.has('fly')) stub('fly', 'exit 0');
  if (os === 'Linux' && m.pm !== null) stub(m.pm || 'apt', 'exit 0');
  let chrome = join(dir, 'no-chrome');
  if (m.chrome !== false) { chrome = join(dir, 'chrome'); writeFileSync(chrome, '#!/bin/sh\n'); chmodSync(chrome, 0o755); }
  return { dir, bin, chrome };
}

let pass = 0; const fails = [];
for (const c of cases) {
  if (only && c.id !== only) continue;
  const { dir, bin, chrome } = machine(c.machine || {});
  const env = { PATH: bin, HOME: dir, CHROME_PATH: chrome, ...(c.env || {}) };
  const r = spawnSync(SH, [DOCTOR, ...(c.args || [])], { env, encoding: 'utf8', timeout: 15000 });
  rmSync(dir, { recursive: true, force: true });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const e = c.expect || {};
  const errs = [];
  if (e.exit !== undefined && r.status !== e.exit) errs.push(`exit ${r.status}, expected ${e.exit}`);
  let json = null;
  if ((c.args || []).includes('--json') && r.status !== 2) {
    try { json = JSON.parse(r.stdout); } catch (err) { errs.push(`output is not JSON: ${err.message}`); }
  }
  if (json) {
    if (e.ok !== undefined && json.ok !== e.ok) errs.push(`ok ${json.ok}, expected ${e.ok}`);
    for (const [id, want] of Object.entries(e.checks || {})) {
      const got = json.checks.find((x) => x.id === id);
      if (!got) { errs.push(`no check "${id}"`); continue; }
      if (want.ok !== undefined && got.ok !== want.ok) errs.push(`${id}.ok ${got.ok}, expected ${want.ok}`);
      if (want.fix !== undefined && got.fix !== want.fix) errs.push(`${id}.fix "${got.fix}", expected "${want.fix}"`);
      if (want.detailHas && !got.detail.includes(want.detailHas)) errs.push(`${id}.detail "${got.detail}" lacks "${want.detailHas}"`);
    }
  }
  for (const s of e.outputHas || []) if (!out.includes(s)) errs.push(`output lacks "${s}"`);
  for (const s of e.outputExcludes || []) if (out.includes(s)) errs.push(`output leaks "${s}"`);
  if (errs.length) { fails.push({ id: c.id, why: c.why, errs, out }); console.log(`✗ ${c.id} — ${errs.join('; ')}`); }
  else { pass += 1; console.log(`✓ ${c.id}${verbose ? ` — ${c.why}` : ''}`); }
  if (verbose && errs.length) console.log(out);
}
const total = pass + fails.length;
console.log(`\nprereq evals: ${pass}/${total} passed`);
process.exit(fails.length ? 1 : 0);
