#!/usr/bin/env node
// Draft SVG graphics for /graphics (MASTER_SPEC §16.13). Zero dependencies.
// One 1920×1080 SVG per planned graphic, drawn from the ✅ beats in public/data/graphics.json:
//   node tools/graphics/draft-svgs.mjs            → public/video/assets/graphics/draft/<id>.svg + index.json
//   node tools/graphics/draft-svgs.mjs --check    → exit 1 if a beat's svg is missing or a draft has no beat
// Rules baked in: palette from §2, every on-screen word starts with an emoji, nothing below y = 875
// (caption band, y > 0.81), no logos, no numbers that are not in the script. Each element that should
// build in is a <g class="build" data-step="n" data-cue="…"> so the animation plan can reveal it on its word.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'public/video/assets/graphics/draft');
const C = { bg: '#0b1020', panel: '#101a33', line: '#22304f', text: '#e7ecf7', muted: '#9aa6c4', brand: '#f59e0b', accent: '#38bdf8', ok: '#34d399', bad: '#f87171' };
const SAFE_BOTTOM = 875; // caption band starts at 0.81 × 1080

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = (x, y, s, { size = 44, fill = C.text, anchor = 'middle', weight = 700, italic = false } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}"${italic ? ' font-style="italic"' : ''}>${esc(s)}</text>`;
const R = (x, y, w, h, { fill = C.panel, stroke = C.line, sw = 3, r = 22, dash = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const A = (x1, y1, x2, y2, { stroke = C.accent, sw = 6, dash = '' } = {}) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" marker-end="url(#ah)"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const B = (step, cue, body) => `<g class="build" data-step="${step}" data-cue="${esc(cue)}">${body}</g>`;
const title = (s) => T(960, 120, s, { size: 58, weight: 800 });

function svg(id, beat, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080" font-family="Inter, 'Segoe UI', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif" data-graphic="${id}">
<title>${esc(`${beat.scene} · ${beat.note}`)}</title>
<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.accent}"/></marker></defs>
<rect width="1920" height="1080" fill="${C.bg}"/>
${T(40, 52, `✏️ DRAFT · ${beat.scene} · ${id}`, { size: 22, fill: C.muted, anchor: 'start', weight: 600 })}
${body}
<rect x="0" y="${SAFE_BOTTOM}" width="1920" height="${1080 - SAFE_BOTTOM}" fill="none" stroke="${C.line}" stroke-width="2" stroke-dasharray="10 10"/>
${T(960, SAFE_BOTTOM + 40, '💬 caption band: keep clear', { size: 22, fill: C.line, weight: 600 })}
</svg>
`;
}

// Each draft: id → { scene, cue (must match a beat), draw() }.
const DRAFTS = {
  's1-demo-vs-real': { scene: 'S1', cue: 'works perfectly in the demo', draw: () => [
    title('🧪 Demo vs 🏢 real life'),
    B(1, 'demo', R(180, 250, 680, 460, { stroke: C.ok }) + T(520, 420, '🧪 Demo', { size: 64 }) + T(520, 520, '✅ works perfectly', { size: 44, fill: C.ok }) + T(520, 590, '👏 everyone claps', { size: 36, fill: C.muted })),
    B(2, 'real company', A(880, 480, 1040, 480)),
    B(3, 'breaks', R(1060, 250, 680, 460, { stroke: C.bad }) + T(1400, 420, '🏢 Real company', { size: 60 }) + T(1400, 520, '💥 it breaks', { size: 44, fill: C.bad }) + T(1400, 590, '🌀 real life is messy', { size: 36, fill: C.muted })),
  ] },
  's1-messy-systems': { scene: 'S1', cue: 'lots of separate places', draw: () => {
    const boxes = [['🏥 Hospital', 170, 230], ['🏦 Bank', 760, 200], ['🏛️ Government', 1330, 260], ['🏭 Factory', 260, 560], ['🗄️ Decades-old system', 840, 600], ['📊 Spreadsheet', 1400, 560]];
    return [title('🧩 Data in lots of separate places'),
      ...boxes.map(([l, x, y], i) => B(i + 1, i < 4 ? l.split(' ')[1].toLowerCase() : 'decades', R(x, y, 420, 150, { dash: i === 4 ? '14 10' : '', stroke: i === 4 ? C.brand : C.line }) + T(x + 210, y + 92, l, { size: 38 }))),
      B(7, 'AI arrives', T(960, 820, '🤖 AI promise: fix the data · move faster · cut red tape', { size: 38, fill: C.accent }))];
  } },
  's1-three-hats': { scene: 'S1', cue: 'part engineer, part advisor and part firefighter', draw: () => [
    title('🧑‍💻 Forward Deployed Engineer ='),
    ...[['🛠️', 'Engineer', 'engineer'], ['🧭', 'Advisor', 'advisor'], ['🧯', 'Firefighter', 'firefighter']].map(([e, l, cue], i) =>
      B(i + 1, cue, R(170 + i * 540, 260, 500, 460) + T(420 + i * 540, 470, e, { size: 150 }) + T(420 + i * 540, 620, `${e} ${l}`, { size: 50 }))),
    B(4, 'customer', T(960, 810, '🏠 …who moves into the customer’s world', { size: 40, fill: C.muted, italic: true })),
  ] },
  's1-thesis': { scene: 'S1', cue: 'Buying AI is easy', draw: () => [
    B(1, 'Buying', R(260, 300, 1400, 380, { stroke: C.brand, sw: 5 }) + T(960, 470, '🛒 Buying AI ≠ 💸 paying for AI', { size: 82, weight: 800 })),
    B(2, 'month after month', T(960, 590, '📅 month after month is the hard part', { size: 42, fill: C.muted })),
    B(3, 'missing', T(960, 790, '🔗 the missing link in the middle', { size: 44, fill: C.brand })),
  ] },
  's1-loop-tease': { scene: 'S1', cue: 'five-step routine', draw: () => loop({ greyed: true, heading: '🔁 A simple five-step routine (coming up)' }) },
  's2-lower-third': { scene: 'S2', cue: 'Palantir', draw: () => [
    `<rect x="0" y="0" width="1920" height="${SAFE_BOTTOM}" fill="${C.bg}" opacity="0.0"/>`,
    T(960, 400, '🎥 A-roll stays full frame', { size: 40, fill: C.line }),
    B(1, 'Palantir', `<rect x="90" y="660" width="12" height="150" fill="${C.brand}"/>` + R(102, 660, 900, 150, { r: 0, stroke: C.panel }) + T(140, 728, '🏢 Palantir Technologies', { size: 50, anchor: 'start', weight: 800 }) + T(140, 786, '📈 NASDAQ: PLTR · 🤖 AI platform', { size: 32, anchor: 'start', fill: C.muted, weight: 600 })),
  ] },
  's2-spend-fast': { scene: 'S2', cue: 'burn through money', draw: () => chart({
    heading: '💸 Spend without groundwork', path: 'M 260 760 C 700 740 1000 600 1660 220', color: C.bad, steps: false,
    labels: [[1150, 300, '🔥 burns fast', C.bad]], cue: 'burn' }) },
  's2-week': { scene: 'S2', cue: 'Monday', draw: () => {
    const days = ['📅 Mon', 'Tue', 'Wed', 'Thu', '🚀 Fri'];
    return [title('🗓️ Monday → live on Friday?'),
      ...days.map((d, i) => B(1 + (i === 4 ? 1 : 0), i === 4 ? 'Friday' : 'Monday', R(180 + i * 320, 330, 280, 200) + T(320 + i * 320, 448, d, { size: 46 }))),
      B(3, 'wishful', `<line x1="150" y1="478" x2="1770" y2="478" stroke="${C.bad}" stroke-width="10" stroke-linecap="round" opacity="0.85"/>` + T(960, 680, '❌ wishful thinking', { size: 70, fill: C.bad, weight: 800 }))];
  } },
  's2-small-steps': { scene: 'S2', cue: 'a little at a time', draw: () => chart({
    heading: '🗺️ Map first, 🪜 then spend a little at a time', steps: true, color: C.ok, cue: 'little',
    labels: [[330, 690, '🗺️ map', C.accent]] }) },
  's3-four-pillars': { scene: 'S3', cue: 'they join things up', draw: () => [
    title('🎩 Four hats of the job'),
    ...[['🔌', 'Join things up', 'join'], ['🧪', 'Try ideas', 'try'], ['🧯', 'Fix on the spot', 'fix'], ['📣', 'Share lessons', 'share']].map(([e, l, cue], i) =>
      B(i + 1, cue, R(120 + i * 430, 250, 390, 470) + T(315 + i * 430, 450, e, { size: 130 }) + T(315 + i * 430, 600, `${i + 1}. ${l}`, { size: 38 }))),
    B(5, 'human touch', T(960, 810, '🤖 Smart technology + 🤝 a real human touch', { size: 42, fill: C.accent })),
  ] },
  's3-tidy-vs-wired': { scene: 'S3', cue: 'plug into old systems', draw: () => [
    title('🏠 Tidy home project vs 🏢 real company'),
    B(1, 'home', R(140, 230, 700, 560, { stroke: C.ok }) + T(490, 320, '🏠 Home project', { size: 46 }) + R(340, 420, 300, 200, { fill: C.bg, stroke: C.ok }) + T(490, 535, '📦 one repo', { size: 36 })),
    B(2, 'old systems', R(1080, 230, 700, 560, { stroke: C.brand }) + T(1430, 320, '🏢 Real company', { size: 46 }) +
      [[1130, 400], [1520, 390], [1150, 640], [1540, 650], [1340, 520]].map(([x, y], i) => R(x, y, 200, 90, { fill: C.bg, dash: i === 4 ? '' : '10 8' }) + T(x + 100, y + 58, ['🗄️ old', '📊 sheet', '📠 legacy', '☁️ cloud', '🔌 you'][i], { size: 28 })).join('') +
      [[1330, 450, 1350, 520], [1520, 440, 1530, 520], [1350, 680, 1360, 610], [1540, 690, 1530, 610]].map(([a, b, c, d]) => A(a, b, c, d, { sw: 4, stroke: C.brand })).join('')),
  ] },
  's4-backprop': { scene: 'S4', cue: 'backpropagation', draw: () => [
    title('🔁 Backpropagation, the human version'),
    B(1, 'mistakes', R(260, 300, 420, 180) + T(470, 405, '❌ Mistake', { size: 46, fill: C.bad })),
    B(2, 'adjusting', R(1240, 300, 420, 180) + T(1450, 405, '🔧 Adjust', { size: 46, fill: C.ok }) + A(700, 390, 1220, 390)),
    B(3, 'again', `<path d="M 1450 500 C 1450 680, 470 680, 470 500" fill="none" stroke="${C.accent}" stroke-width="6" marker-end="url(#ah)"/>` + T(960, 720, '♻️ again and again', { size: 40, fill: C.muted })),
    B(4, 'human version', T(960, 820, '🧑‍💻 FDE = shrink the gap between ❌ wrong and ✅ fixed', { size: 40, fill: C.brand })),
  ] },
  's4-five-steps': { scene: 'S4', cue: 'five simple steps', draw: () => loop({ heading: '🔁 Five simple steps, every job' }) },
  's4-traits': { scene: 'S4', cue: "So who's good at this", draw: () => [
    title('✅ Who is good at this?'),
    ...['🤷 Fine without all the answers', '🗣️ Talks to people, not screens', '🏁 Loves getting things done', '🔎 Curious about everything', '🤝 Always follows through'].map((l, i) =>
      B(i + 1, ['answers', 'person', 'done', 'curious', 'follow'][i], R(420, 215 + i * 125, 1080, 100, { r: 16 }) + T(480, 282 + i * 125, '☑️', { size: 46, anchor: 'start' }) + T(570, 280 + i * 125, l, { size: 42, anchor: 'start' }))),
  ] },
  's5-roles': { scene: 'S5', cue: 'Product engineers', draw: () => {
    const rows = [['🏗️ Product engineer', 'features for everyone', 'fixed plan'], ['📐 Solutions architect', 'does it fit?', 'before the sale'], ['🧪 Delivery Pilot', 'prove value + safety', 'before more money'], ['🧑‍💻 Forward Deployed Engineer', 'real code, live', 'next to the customer']];
    const head = R(140, 200, 1640, 90, { fill: C.bg }) + T(200, 260, '👤 Role', { size: 34, anchor: 'start', fill: C.muted }) + T(900, 260, '🛠️ Does', { size: 34, anchor: 'start', fill: C.muted }) + T(1400, 260, '⏰ When', { size: 34, anchor: 'start', fill: C.muted });
    return [title('⚖️ Four roles, four jobs'), head, ...rows.map((r, i) => B(i + 1, ['Product', 'Solutions', 'Delivery', 'Forward'][i],
      R(140, 310 + i * 135, 1640, 115, { stroke: i >= 2 ? C.brand : C.line }) + T(200, 382 + i * 135, r[0], { size: 38, anchor: 'start' }) + T(900, 382 + i * 135, r[1], { size: 36, anchor: 'start', fill: C.muted, weight: 600 }) + T(1400, 382 + i * 135, r[2], { size: 36, anchor: 'start', fill: C.muted, weight: 600 })))];
  } },
  's5-running-cost': { scene: 'S5', cue: 'running cost', draw: () => [
    title('💳 AI is a running cost'),
    B(1, 'one-off', R(180, 260, 700, 460) + T(530, 380, '🛒 One-off purchase', { size: 46 }) + `<rect x="330" y="470" width="400" height="160" rx="12" fill="${C.line}"/>` + T(530, 570, 'pay once', { size: 36, fill: C.muted })),
    B(2, 'subscription', R(1040, 260, 700, 460, { stroke: C.brand }) + T(1390, 380, '🔁 Subscription', { size: 46 }) +
      [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${1110 + i * 95}" y="${630 - 26 * (i + 1)}" width="70" height="${26 * (i + 1)}" rx="8" fill="${C.brand}"/>`).join('') + T(1390, 690, 'never stops', { size: 36, fill: C.muted })),
    B(3, 'value', T(960, 810, '🎯 Focus on value before you go bigger', { size: 42, fill: C.accent })),
  ] },
  's5-j-curve': { scene: 'S5', cue: 'early dip turns into growth', draw: () => chart({
    heading: '📈 The early dip turns into growth', path: 'M 260 420 C 520 760 760 780 1000 600 S 1400 260 1660 200', color: C.ok, cue: 'growth',
    labels: [[760, 820, '📍 we are here', C.brand]], dot: [800, 735] }) },
  's6-mckinsey': { scene: 'S6', cue: 'McKinsey', draw: () => [
    B(1, 'McKinsey', R(260, 260, 1400, 420, { stroke: C.accent, sw: 4 }) + T(960, 400, '📊 Real AI value comes from', { size: 56, weight: 700 }) + T(960, 490, '🔄 redesigning how whole teams work', { size: 56, weight: 800, fill: C.accent }) + T(960, 580, '🤝 people and AI side by side', { size: 42, fill: C.muted })),
    B(2, 'research', T(960, 770, '🔎 Source: McKinsey (named in text, no logo)', { size: 32, fill: C.muted, weight: 600 })),
  ] },
  's6-end-card': { scene: 'S6', cue: 'Tell me in the comments', draw: () => [
    title('💬 Tell me in the comments'),
    B(1, 'small test run', R(200, 260, 700, 420, { stroke: C.ok, sw: 4 }) + T(550, 430, '🧪', { size: 130 }) + T(550, 580, '🧪 Small test run first', { size: 44 })),
    T(960, 490, 'or', { size: 48, fill: C.muted }),
    B(2, 'hiring', R(1020, 260, 700, 420, { stroke: C.brand, sw: 4 }) + T(1370, 430, '🧑‍💻', { size: 130 }) + T(1370, 580, '🧑‍💻 Hire an FDE now', { size: 44 })),
    B(3, 'new jobs', T(960, 800, '▶️ Next: the new jobs AI is creating', { size: 40, fill: C.accent })),
  ] },
};

function loop({ greyed = false, heading }) {
  const steps = [['👂', 'Listen'], ['🛠️', 'Build'], ['🚀', 'Ship this week'], ['👀', 'Watch'], ['📣', 'Feed back']];
  const cues = ['listen', 'build', 'live', 'watch', 'lessons'];
  const cx = 960, cy = 500, r = 290;
  const pts = steps.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [cx + r * Math.cos(a) * 1.35, cy + r * Math.sin(a)]; });
  const col = greyed ? C.line : C.text;
  const out = [title(heading)];
  pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % 5];
    const k = 0.32;
    const arrow = A(x + (nx - x) * k, y + (ny - y) * k, x + (nx - x) * (1 - k), y + (ny - y) * (1 - k), { stroke: greyed ? C.line : C.accent, sw: 5 });
    out.push(B(i + 1, cues[i], R(x - 170, y - 62, 340, 124, { stroke: greyed ? C.line : i === 2 ? C.brand : C.line, fill: greyed ? C.bg : C.panel }) + T(x, y + 15, `${steps[i][0]} ${i + 1}. ${steps[i][1]}`, { size: 34, fill: col }) + arrow));
  });
  return out;
}

function chart({ heading, path, color, steps = false, labels = [], cue, dot }) {
  const axes = `<line x1="240" y1="780" x2="1700" y2="780" stroke="${C.line}" stroke-width="4"/><line x1="240" y1="200" x2="240" y2="780" stroke="${C.line}" stroke-width="4"/>` +
    T(1700, 830, '⏳ time', { size: 30, fill: C.muted, anchor: 'end' }) + `<text x="200" y="490" font-size="30" fill="${C.muted}" text-anchor="middle" transform="rotate(-90 200 490)" font-weight="700">💸 money (shape only)</text>`;
  let line = '';
  if (steps) line = [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${300 + i * 230}" y="${740 - (i * 85)}" width="170" height="${40 + i * 85}" rx="10" fill="${i === 0 ? C.accent : color}" opacity="${0.55 + i * 0.08}"/>`).join('');
  else line = `<path d="${path}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`;
  return [title(heading), axes, B(1, cue, line + (dot ? `<circle cx="${dot[0]}" cy="${dot[1]}" r="18" fill="${C.brand}"/>` : '')),
    ...labels.map(([x, y, s, c], i) => B(2 + i, cue, T(x, y, s, { size: 40, fill: c })))];
}

// ---------- main ----------
const G = JSON.parse(readFileSync(join(ROOT, 'public/data/graphics.json'), 'utf8'));
const beatFor = (d) => G.beats.find((b) => b.scene === d.scene && b.cue === d.cue);
const problems = [];
for (const [id, d] of Object.entries(DRAFTS)) {
  const b = beatFor(d);
  if (!b) problems.push(`draft ${id}: no beat ${d.scene} "${d.cue}" in graphics.json`);
  else if (b.svg !== id) problems.push(`beat ${d.scene} "${d.cue}": svg should be "${id}" (is "${b.svg || ''}")`);
}
for (const b of G.beats) if (b.svg && !DRAFTS[b.svg]) problems.push(`beat ${b.scene} "${b.cue}": unknown svg "${b.svg}"`);

if (process.argv.includes('--check')) {
  for (const id of Object.keys(DRAFTS)) if (!existsSync(join(OUT, `${id}.svg`))) problems.push(`missing ${id}.svg (run node tools/graphics/draft-svgs.mjs)`);
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`graphics drafts: ${Object.keys(DRAFTS).length} SVGs match their beats`);
  process.exit(0);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const index = [];
for (const [id, d] of Object.entries(DRAFTS)) {
  const b = beatFor(d);
  const body = d.draw().join('\n');
  writeFileSync(join(OUT, `${id}.svg`), svg(id, b, body));
  index.push({ id, scene: d.scene, cue: d.cue, type: b.type, file: `/video/assets/graphics/draft/${id}.svg`, builds: (body.match(/class="build"/g) || []).length });
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify({ _about: 'Generated by tools/graphics/draft-svgs.mjs from public/data/graphics.json (MASTER_SPEC §16.13). Do not hand-edit.', drafts: index }, null, 2) + '\n');
const stale = readdirSync(OUT).filter((f) => f.endsWith('.svg') && !DRAFTS[f.replace(/\.svg$/, '')]);
console.log(`wrote ${index.length} draft SVGs to public/video/assets/graphics/draft/${stale.length ? ` (stale, delete by hand: ${stale.join(', ')})` : ''}`);
