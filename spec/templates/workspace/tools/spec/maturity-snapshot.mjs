#!/usr/bin/env node
// Write the video production maturity matrix into the spec (MASTER_SPEC §30). Zero dependencies.
//
//   node tools/spec/maturity-snapshot.mjs [--from <url|file>] [--date YYYY-MM-DD]
//
// --from defaults to http://localhost:8080/api/maturity (the live store); a JSON file saved from
// /api/maturity works too. The seed (public/data/maturity.json) gives the skill, the AI estimate,
// the status quo reading and the next step; the store gives Live, the creator's level and words.
// Output: spec/maturity/<date>.md (one table per context, the full TSV-shaped table, the live
// summary and the dated feedback). Run it whenever the creator rates a round, then commit.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def = '') => { const i = args.indexOf(`--${name}`); return i === -1 ? def : (args[i + 1] || def); };
const from = opt('from', 'http://localhost:8080/api/maturity');
const date = (opt('date', new Date().toISOString().slice(0, 10)).match(/^\d{4}-\d{2}-\d{2}$/) || [new Date().toISOString().slice(0, 10)])[0];

const seed = JSON.parse(await readFile(join(ROOT, 'public/data/maturity.json'), 'utf8'));
const live = /^https?:\/\//.test(from) ? await (await fetch(from)).json() : JSON.parse(await readFile(resolve(from), 'utf8'));
const byId = new Map((live.dimensions || []).map((d) => [d.id, d]));
const cell = (t) => String(t ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim() || '—';
const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '–');

const rows = seed.dimensions.map((d) => {
  const l = byId.get(d.id) || {};
  const self = l.self || {};
  return { ...d, live: l.auto && l.auto.level ? l.auto.level : null, mine: self.level || null, note: String(self.note || '').trim() };
});
const rated = rows.filter((r) => r.mine);
const out = [
  `# 📶 Video production maturity matrix · ${date}`,
  '',
  `> Written by \`tools/spec/maturity-snapshot.mjs\` from \`/api/maturity\` (spec §30). Levels: ${(seed.levelHelp || []).map((h) => h.split(':')[0]).join(' · ') || '1–5'}.`,
  '',
  '## 🧭 Summary',
  '',
  `- 🙋 You: **${avg(rated.map((r) => r.mine))}/5** over ${rated.length} of ${rows.length} rows · 🤖 AI estimated **${avg(rows.map((r) => r.estimate.level))}/5** · 📡 Live ${avg(rows.filter((r) => r.live).map((r) => r.live))}/5`,
  `- 💪 Strongest (4–5): ${rated.filter((r) => r.mine >= 4).map((r) => `${r.emoji} ${r.title}`).join(' · ') || '—'}`,
  `- 🧱 Weakest (1): ${rated.filter((r) => r.mine <= 1).map((r) => `${r.emoji} ${r.title}`).join(' · ') || '—'}`,
  `- ❔ Not rated: ${rows.filter((r) => !r.mine).map((r) => `${r.emoji} ${r.title}`).join(' · ') || 'none'}`,
  '',
  '| Context | 🤖 AI | 🙋 You | ⚖️ Gap | Rated |',
  '|---|---|---|---|---|',
  ...seed.contexts.map((c) => {
    const ds = rows.filter((r) => r.context === c.id);
    const m = ds.filter((r) => r.mine).map((r) => r.mine);
    const ai = avg(ds.map((r) => r.estimate.level));
    const you = avg(m);
    const gap = you === '–' ? '–' : (Number(you) - Number(ai)).toFixed(1);
    return `| ${c.emoji} ${c.id} | ${ai} | ${you} | ${gap === '–' ? '–' : (gap > 0 ? '⬆️ +' : gap < 0 ? '⬇️ ' : '➡️ ') + gap} | ${m.length}/${ds.length} |`;
  }),
  '',
  '## 📊 Table',
  '',
  '| Context | Row | Skill | 🤖 AI estimated | Status quo (AI reading) | 📡 Live | 🙋 My level | ✍️ Where I am now | 👉 Next step |',
  '|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${cell(r.context)} | ${r.emoji} ${cell(r.title)} | ${cell(r.skill)} | ${r.estimate.level} | ${cell(r.estimate.why)} | ${r.live ?? '–'} | ${r.mine ?? '–'} | ${cell(r.note)} | ${cell(r.estimate.next)} |`),
  '',
];
if (seed.feedback && seed.feedback.points) {
  out.push(`## 💬 Feedback (${seed.feedback.asOf || date})`, '', ...seed.feedback.points.map((p) => `- ${p.emoji || '•'} **${p.title}:** ${p.text}`), '');
}
if (seed.analysis && seed.analysis.md) {
  out.push(`## 🔬 Analysis (${seed.analysis.asOf || date})`, '', `> ${seed.analysis.source || ''}`, '', seed.analysis.md.trim(), '');
}
await mkdir(join(ROOT, 'spec/maturity'), { recursive: true });
const file = join(ROOT, 'spec/maturity', `${date}.md`);
await writeFile(file, out.join('\n'));
console.log(`maturity snapshot: ${rated.length}/${rows.length} rated → ${file.slice(ROOT.length + 1)}`);
