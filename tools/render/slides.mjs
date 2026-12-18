// HTML slides for the draft render (initial-format-*). One function per slide type in
// spec/render/screenplay.mjs `beats`. Every slide is 1920×1080 and keeps the caption band
// (y > 0.81 → below 875 px) empty (MASTER_SPEC §6, publish-ready polish).
const C = { bg: '#0b1020', panel: '#101a33', amber: '#f59e0b', cyan: '#38bdf8', ok: '#34d399', red: '#f87171', ink: '#e5e7eb', dim: '#94a3b8' };
import { readFileSync } from 'node:fs';
// Shot-list screenshots (public/video/assets/broll/screens/*.jpg) are inlined as data URLs,
// because the slide HTML is loaded with setContent and cannot read file:// paths.
const SCREENS = new URL('../../public/video/assets/broll/screens/', import.meta.url);
const GENERATED = new URL('../../public/video/assets/generated/', import.meta.url);
const shot = (f) => `data:image/jpeg;base64,${readFileSync(new URL(f, SCREENS)).toString('base64')}`;
const gen = (f) => `data:image/jpeg;base64,${readFileSync(new URL(f, GENERATED)).toString('base64')}`;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

const page = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1920px;height:1080px;overflow:hidden;background:radial-gradient(1200px 700px at 70% 20%,#16224a 0%,${C.bg} 60%);color:${C.ink};font-family:Inter,'Noto Color Emoji',sans-serif}
.safe{position:absolute;left:90px;right:90px;top:60px;height:760px}
.h1{font-size:76px;font-weight:800;letter-spacing:-1px;line-height:1.05}
.h2{font-size:52px;font-weight:800;line-height:1.1}
.sub{font-size:34px;color:${C.dim};margin-top:18px}
.panel{background:${C.panel};border:2px solid #1f2b4d;border-radius:28px}
.amber{color:${C.amber}}.cyan{color:${C.cyan}}.ok{color:${C.ok}}.red{color:${C.red}}
.tag{display:inline-block;font:700 24px 'JetBrains Mono',monospace;letter-spacing:3px;color:${C.amber};border:2px solid ${C.amber};padding:8px 18px;border-radius:10px}
.mono{font-family:'JetBrains Mono',monospace}
.ghost{opacity:.22;filter:grayscale(1) blur(5px)}
.lower{position:absolute;left:90px;top:760px;height:86px;display:flex;align-items:center;gap:22px;background:${C.amber};color:#111;font:800 34px 'JetBrains Mono',monospace;padding:0 34px;border-radius:14px;letter-spacing:1px}
.draft{position:absolute;right:28px;top:22px;font:700 18px 'JetBrains Mono',monospace;color:#475569;letter-spacing:2px}
${extra}</style></head><body>${body}${process.env.HIDE_DRAFT === '1' ? '' : '<div class="draft">DRAFT · PREVIS</div>'}</body></html>`;

// Face-cam placeholder until the A-roll is shot.
function aroll(b) {
  const mcu = b.framing === 'MCU';
  return page(`<div class="safe" style="display:flex;gap:70px;align-items:center">
    <div class="panel" style="width:${mcu ? 820 : 720}px;height:790px;border:4px dashed #334155;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px">
      <div style="font-size:${mcu ? 300 : 260}px;line-height:1">🧑‍💻</div>
      <div class="mono" style="font-size:28px;color:${C.dim};letter-spacing:3px">🎥 A-ROLL · ERDEM${mcu ? ' · MCU' : ''}</div>
      <div class="mono" style="font-size:22px;color:#475569">face-cam goes here in phase 2</div>
    </div>
    <div style="flex:1">
      ${b.tag ? `<div class="tag" style="margin-bottom:22px">${esc(b.tag)}</div>` : ''}
      ${b.headline ? `<div class="h1" style="white-space:pre-line">${esc(b.headline)}</div>` : ''}
      ${b.sub ? `<div class="sub">${esc(b.sub)}</div>` : ''}
    </div></div>
    ${b.lower ? `<div class="lower">▍${esc(b.lower)}</div>` : ''}`);
}

function badge() {
  return page(`<div class="safe" style="display:flex;align-items:center;justify-content:center">
    <div class="panel" style="width:1100px;height:680px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;border:3px solid ${C.ok};box-shadow:0 0 120px #34d39955">
      <div style="font-size:150px">🏅</div>
      <div class="mono" style="font-size:30px;letter-spacing:6px;color:${C.dim}">CLAUDE ARCHITECT</div>
      <div style="font-size:120px;font-weight:900;color:${C.ok};letter-spacing:8px">PASSED</div>
      <div class="mono" style="font-size:22px;color:#64748b">[PROOF] replace with the screen capture of the real certificate badge</div>
    </div></div>`);
}

const comicCss = `.comic{position:relative;border:8px solid #111;border-radius:6px;overflow:hidden;background:#fde68a}
.comic:before{content:'';position:absolute;inset:0;background-image:radial-gradient(#00000022 2px,transparent 2.5px);background-size:16px 16px}
.stamp{position:absolute;font:900 44px Inter;color:#b91c1c;border:7px solid #b91c1c;padding:6px 22px;transform:rotate(-8deg);background:#fff8;letter-spacing:2px}
.sfx{position:absolute;font:900 96px Inter;color:#fff;-webkit-text-stroke:5px #111;transform:rotate(-10deg);letter-spacing:4px}
.bubble{position:absolute;background:#fff;color:#111;border:5px solid #111;border-radius:40px;padding:14px 26px;font:800 32px Inter}
.cap{position:absolute;left:0;top:0;background:#111;color:#fde68a;font:900 30px Inter;padding:10px 22px;letter-spacing:2px}`;

function comicTrex() {
  return page(`<div class="safe" style="display:flex;justify-content:center;align-items:center">
    <div class="panel" style="width:1460px;height:780px;overflow:hidden;position:relative;border:4px solid ${C.amber}">
      <img src="${gen('s1-trex-lecture-fal-v2.jpg')}" style="width:100%;height:100%;object-fit:cover;display:block">
      <div style="position:absolute;left:24px;top:24px;background:#111;color:#fde68a;font:900 28px Inter;padding:10px 22px;border-radius:10px;letter-spacing:2px">🦖 MEANWHILE, IN THE LECTURE HALL…</div>
    </div></div>`);
}

function comicFails(b) {
  const two = (b.show || 1) >= 2;
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="comic" style="flex:1;height:780px;background:linear-gradient(#bfdbfe,#fde68a)">
      <div class="cap">UNIVERSITY ATTEMPT #1: REJECTED</div>
      <div style="position:absolute;left:60px;top:130px;font-size:200px">🏛️</div>
      <div style="position:absolute;left:330px;top:300px;font-size:160px">🧑‍💻</div>
      <div style="position:absolute;left:470px;top:420px;font-size:90px">📘</div>
      <div class="bubble" style="left:420px;top:560px;font-size:24px">AI Agents &amp; MCP</div>
      <div style="position:absolute;right:40px;top:110px;font-size:190px;transform:scaleX(-1)">🦕</div>
      <div class="stamp" style="left:250px;top:180px">COME BACK NEXT DECADE</div>
      <div class="sfx" style="right:60px;bottom:40px">THUD!</div>
    </div>
    <div class="comic ${two ? '' : 'ghost'}" style="flex:1;height:780px;background:linear-gradient(#fbcfe8,#fde68a)">
      <div class="cap">UNIVERSITY ATTEMPT #2: DENIED</div>
      <div style="position:absolute;left:50px;top:150px;font-size:170px">👷</div>
      <div class="bubble" style="left:40px;top:380px;font-size:24px">Streamlined curriculum 2.0</div>
      <div style="position:absolute;right:50px;top:150px;font-size:110px;letter-spacing:6px">😴😴😴</div>
      <div class="bubble" style="right:60px;top:110px">Zzz…</div>
      <div style="position:absolute;left:220px;top:470px;width:380px;height:150px;background:#78350f;border:6px solid #111;color:#fde68a;font:900 34px Inter;display:flex;align-items:center;justify-content:center">SYLLABUS 2014</div>
      <div class="sfx" style="right:40px;bottom:40px">CRASH!</div>
    </div></div>`, comicCss);
}

function split(b) {
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="panel" style="flex:1;padding:50px;filter:grayscale(1);opacity:${b.glow ? .45 : .8}">
      <div class="tag" style="color:#cbd5e1;border-color:#cbd5e1">THEN</div>
      <div class="h2" style="margin-top:26px">🧑‍🏫 1-way lecture</div>
      <div style="font-size:44px;margin-top:60px;line-height:2">📚 Static theory<br>⬇️<br>🧠 Memorize<br>⬇️<br>💨 Forget</div>
    </div>
    <div class="panel" style="flex:1;padding:50px;border-color:${C.amber};box-shadow:0 0 ${b.glow ? 160 : 60}px #f59e0b66">
      <div class="tag">NOW</div>
      <div class="h2 amber" style="margin-top:26px">🤖 AI tutor loop</div>
      <div style="position:relative;height:460px;margin-top:30px">
        <div style="position:absolute;inset:40px 120px;border:8px solid ${C.ok};border-radius:50%"></div>
        <div style="position:absolute;left:50%;top:0;transform:translateX(-50%);font-size:46px;font-weight:800;background:${C.panel};padding:0 14px">❓ Ask</div>
        <div style="position:absolute;right:20px;top:45%;font-size:46px;font-weight:800;background:${C.panel};padding:0 14px">🛠️ Build</div>
        <div style="position:absolute;left:50%;bottom:0;transform:translateX(-50%);font-size:46px;font-weight:800;background:${C.panel};padding:0 14px">🔁 Iterate</div>
        <div style="position:absolute;left:20px;top:45%;font-size:46px;font-weight:800;background:${C.panel};padding:0 14px">📖 Learn</div>
      </div>
    </div></div>
    ${b.glow ? `<div style="position:absolute;left:0;right:0;top:820px;text-align:center"></div>` : ''}`);
}

function eras(b) {
  const node = (t, c) => `<div style="background:#0b1020;border:3px solid ${c};border-radius:18px;padding:22px 26px;font-size:34px;font-weight:700;white-space:nowrap">${t}</div>`;
  const arrow = `<div style="font-size:44px;color:${C.dim}">→</div>`;
  const s2 = (b.show || 1) >= 2;
  return page(`<div class="safe" style="display:flex;flex-direction:column;gap:40px">
    <div class="panel" style="padding:40px 50px;${s2 ? 'opacity:.5;filter:grayscale(1)' : ''}">
      <div class="tag" style="color:${C.cyan};border-color:${C.cyan}">1 · REACTIVE ERA</div>
      <div style="display:flex;gap:22px;align-items:center;margin-top:30px">${node('🖱️ User click', C.cyan)}${arrow}${node('⚡ API fires', C.cyan)}${arrow}${node('⚙️ Deterministic function', C.cyan)}${arrow}${node('😴 System sleeps', C.cyan)}</div>
      <div style="margin-top:26px;font-size:30px;color:${C.dim}">💳 Pay once per transaction · 🧊 frozen until the next commit</div>
    </div>
    <div class="panel ${s2 ? '' : 'ghost'}" style="padding:40px 50px;border-color:${C.amber};box-shadow:0 0 80px #f59e0b44">
      <div class="tag">2 · PROACTIVE ERA</div>
      <div style="display:flex;gap:22px;align-items:center;margin-top:30px">${node('👀 Observe state', C.amber)}${arrow}${node('🗺️ Plan', C.amber)}${arrow}${node('🧰 Call tools', C.amber)}${arrow}${node('🔍 Self-evaluate', C.amber)}${arrow}${node('🔄 Adapt', C.amber)}</div>
      <div style="margin-top:26px;font-size:30px" class="amber">♾️ A continuous loop · continuous spend</div>
    </div></div>`);
}

function engines(b) {
  const n = b.show || 0;
  const cards = [
    ['🔁', '1. Iterative learning loops', 'Failures, edge cases and corrections feed evals, retrieval and routing. 🪙 Tokens to evaluate tokens.'],
    ['🛡️', '2. Security adaptation', 'Injection and exfiltration vectors evolve. A runtime guardrail on every execution.'],
    ['📶', '3. Continuous training & upskilling', 'Models, tool schemas and patterns shift every few months. Nobody stands still.'],
  ];
  return page(`<div class="safe">
    <div class="h2">💸 Three engines you fund <span class="amber">continuously</span></div>
    <div style="display:flex;gap:36px;margin-top:60px">${cards.map((c, i) => `
      <div class="panel ${i < n ? '' : 'ghost'}" style="flex:1;height:560px;padding:44px;${i === n - 1 ? `border-color:${C.amber};box-shadow:0 0 90px #f59e0b55` : ''}">
        <div style="font-size:120px">${c[0]}</div>
        <div style="font-size:42px;font-weight:800;margin-top:24px">${c[1]}</div>
        <div style="font-size:30px;color:${C.dim};margin-top:22px;line-height:1.35">${c[2]}</div>
      </div>`).join('')}</div></div>`);
}

function onlineVsCenter() {
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="panel" style="flex:1;padding:50px;border-color:${C.red}">
      <div class="tag" style="color:${C.red};border-color:${C.red}">ONLINE AT HOME</div>
      <div style="font-size:160px;margin-top:30px">🖥️👁️</div>
      <div style="font-size:40px;line-height:1.8;margin-top:20px">❌ No scratchpad<br>❌ No looking away<br>❌ No sketching</div>
    </div>
    <div class="panel" style="flex:1;padding:50px;border-color:${C.ok};box-shadow:0 0 90px #34d39944">
      <div class="tag" style="color:${C.ok};border-color:${C.ok}">PEARSON VUE CENTER</div>
      <div style="font-size:160px;margin-top:30px">🏢✍️</div>
      <div style="font-size:40px;line-height:1.8;margin-top:20px">✅ Pen and paper<br>✅ Sketch the topology<br>✅ See the answer</div>
    </div></div>`);
}

function sketch(b) {
  const two = (b.show || 1) >= 2;
  const box = (x, y, t) => `<g><rect x="${x}" y="${y}" width="260" height="110" rx="10" fill="none" stroke="#1e293b" stroke-width="5"/><text x="${x + 130}" y="${y + 68}" font-size="34" font-family="Comic Sans MS,Inter" text-anchor="middle" fill="#1e293b">${t}</text></g>`;
  const arr = (x1, y1, x2, y2, c = '#1e293b') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5" marker-end="url(#a)"/>`;
  return page(`<div class="safe" style="display:flex;justify-content:center">
    <div style="width:1500px;height:780px;background:#fafaf5;border-radius:8px;transform:rotate(-1deg);box-shadow:0 30px 80px #000a;position:relative">
      <svg width="1500" height="780"><defs><marker id="a" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto"><path d="M0,0 L12,6 L0,12 z" fill="#1e293b"/></marker></defs>
        ${box(80, 320, '👤 User')}${box(470, 320, '🧭 Orchestrator')}${box(900, 120, '🤖 Sub-agent A')}${box(900, 320, '🤖 Sub-agent B')}${box(900, 520, '🔌 MCP server')}${box(1220, 320, '🗄️ State')}
        ${arr(340, 375, 465, 375)}${arr(730, 360, 895, 180)}${arr(730, 375, 895, 375)}${arr(730, 390, 895, 570)}${arr(1160, 375, 1215, 375)}
        ${two ? `<circle cx="1030" cy="575" r="120" fill="none" stroke="#dc2626" stroke-width="7"/><text x="1030" y="740" font-size="38" font-family="Comic Sans MS,Inter" text-anchor="middle" fill="#dc2626">⚠️ bottleneck / injection risk?</text>` : ''}
      </svg>
      <div style="position:absolute;right:40px;top:30px;font-size:120px;transform:rotate(20deg)">🖊️</div>
      <div class="mono" style="position:absolute;left:30px;top:24px;font-size:22px;color:#64748b">B-ROLL: overhead, hand sketching [shoot in phase 2]</div>
    </div></div>`);
}

function monolith(b) {
  const two = (b.show || 1) >= 2;
  const tools = Array.from({ length: 15 }, (_, i) => `<div style="width:62px;height:62px;border-radius:12px;background:#1e293b;display:flex;align-items:center;justify-content:center;font-size:32px">🧰</div>`).join('');
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="panel" style="flex:1;padding:44px;border-color:${C.red}">
      <div class="tag" style="color:${C.red};border-color:${C.red}">❌ ONE PROMPT + 15 TOOLS</div>
      <div style="font-size:150px;text-align:center;margin-top:20px">📜</div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;margin-top:20px;width:520px;margin-left:auto;margin-right:auto">${tools}</div>
      <div style="font-size:38px;margin-top:40px;line-height:1.6;text-align:center">${two ? '♾️ Infinite loops · 🔥 burned credits · 🤫 silent failure' : '✨ Looks like magic in the demo'}</div>
    </div>
    <div class="panel ${two ? '' : 'ghost'}" style="flex:1.1;padding:44px;border-color:${C.ok};box-shadow:0 0 80px #34d39944">
      <div class="tag" style="color:${C.ok};border-color:${C.ok}">✅ CONTROLLED FLOW</div>
      <div style="display:flex;flex-direction:column;gap:22px;margin-top:40px;font-size:36px;font-weight:700">
        <div class="panel" style="padding:20px 28px">🔀 Deterministic router</div><div style="padding-left:40px;color:${C.dim}">⬇</div>
        <div class="panel" style="padding:20px 28px">🧭 Orchestrator</div><div style="padding-left:40px;color:${C.dim}">⬇</div>
        <div class="panel" style="padding:20px 28px">🤖🤖🤖 Scoped worker agents</div><div style="padding-left:40px;color:${C.dim}">⬇</div>
        <div class="panel" style="padding:20px 28px;border-color:${C.ok}">🛑 Hard exit condition</div>
      </div>
    </div></div>`);
}

function bullets(b) {
  const n = b.show || 0;
  return page(`<div class="safe">
    <div class="tag">${esc(b.domain)}</div>
    <div class="h1" style="margin-top:24px">${esc(b.title)}</div>
    <div style="display:flex;flex-direction:column;gap:28px;margin-top:50px">${b.items.map((it, i) => `
      <div class="panel ${i < n || n === 0 ? '' : 'ghost'}" style="display:flex;gap:34px;align-items:center;padding:28px 40px;${i === n - 1 ? `border-color:${C.amber};box-shadow:0 0 70px #f59e0b44` : ''}${n === 0 ? ';opacity:.35' : ''}">
        <div style="font-size:90px">${it[0]}</div>
        <div><div style="font-size:44px;font-weight:800">${esc(it[1])}</div><div style="font-size:30px;color:${C.dim};margin-top:8px">${esc(it[2])}</div></div>
      </div>`).join('')}</div></div>`);
}

function json(b) {
  const two = (b.show || 1) >= 2;
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="panel" style="flex:1.2;padding:44px;font:500 30px/1.55 'JetBrains Mono',monospace">
      <div class="tag" style="color:${C.cyan};border-color:${C.cyan}">🔌 MCP TOOL SCHEMA</div>
<pre style="margin-top:26px;color:#cbd5e1">{
  <span class="cyan">"name"</span>: "search_orders",
  <span class="cyan">"input_schema"</span>: {
    "order_id": { "type": <span class="ok">"string"</span> },
    "limit":    { "type": <span class="ok">"integer"</span>, "max": 50 }
  }
}</pre>
      <div style="margin-top:30px;color:${C.red};font-size:28px;text-decoration:line-through;opacity:.8">500 Internal Server Error\n  at Object.&lt;anonymous&gt; (stack…)</div>
      <pre style="margin-top:18px;background:#0b1020;border:3px solid ${C.amber};border-radius:16px;padding:22px;color:${C.amber}">{"error": "RATE_LIMIT", "retry_after_sec": 5,
 "instruction": "Wait before retrying"}</pre>
    </div>
    <div style="flex:.8;display:flex;align-items:center">
      <div class="h2">${two ? '🖥️ The tool schema is the <span class="amber">user interface</span> for the model' : '🌪️ Messy third-party APIs: where courses fall flat'}</div>
    </div></div>`);
}

function matrix(b) {
  const n = b.show || 0;
  const rows = [
    ['⚡ Fast tier', '🏷️ Classify', 'Low', '≥ 98% (deterministic)', '🛡️ Input filter'],
    ['🧠 Reasoning tier', '🧩 Synthesis', 'High', '≥ 92% (LLM judge)', '🙋 Human gate'],
    ['⚡ Fast tier', '🔌 Tool call', 'Low', '100% (schema suite)', '🔒 Least privilege'],
  ];
  const tips = [['🧪', 'Evals over vibes', 'grading scripts · LLM-as-a-judge · regression suites'], ['🪜', 'Model tier routing', 'cheap tiers classify · heavy models synthesise'], ['🛡️', 'Runtime guardrails', 'tool-borne injection · least privilege · human-in-the-loop']];
  return page(`<div class="safe">
    <div class="h2">✅ Prove it works <span class="amber">10,000 times in a row</span></div>
    <table style="width:100%;margin-top:40px;border-collapse:separate;border-spacing:0 10px;font-size:30px">
      <tr style="color:${C.amber};font:700 24px 'JetBrains Mono'">${['MODEL TIER', 'TASK TYPE', 'LATENCY', 'EVAL PASS RATE', 'GUARDRAIL LAYER'].map((h, i) => `<td style="padding:10px 20px;${n === 1 && i === 3 || n === 2 && i === 0 || n === 3 && i === 4 ? `background:#f59e0b22;border-radius:10px` : ''}">${h}</td>`).join('')}</tr>
      ${rows.map((r) => `<tr>${r.map((c) => `<td style="background:${C.panel};padding:20px">${c}</td>`).join('')}</tr>`).join('')}
    </table>
    <div style="display:flex;gap:30px;margin-top:40px">${tips.map((t, i) => `
      <div class="panel ${i < n ? '' : 'ghost'}" style="flex:1;padding:26px 30px;${i === n - 1 ? `border-color:${C.amber}` : ''}">
        <div style="font-size:40px;font-weight:800">${t[0]} ${t[1]}</div><div style="font-size:26px;color:${C.dim};margin-top:10px">${t[2]}</div></div>`).join('')}</div>
    <div class="mono" style="position:absolute;right:0;top:8px;font-size:20px;color:#475569">illustrative values · not measured results</div>
  </div>`);
}

function skool(b) {
  const two = (b.show || 1) >= 2;
  return page(`<div class="safe">
    <div class="panel" style="height:790px;overflow:hidden;border:4px dashed #334155">
      <div style="height:70px;background:#1e293b;display:flex;align-items:center;gap:14px;padding:0 26px;font-size:26px;color:${C.dim}">🔴🟡🟢 <span class="mono">skool.com · Classroom</span> <span class="mono" style="margin-left:auto;color:${C.amber}">🎥 SCREEN RECORDING GOES HERE</span></div>
      <div style="display:flex;gap:30px;padding:40px">
        <div style="width:360px;display:flex;flex-direction:column;gap:16px;font-size:28px">${['🗺️ Exam Domain Map', '🧯 MCP Error-Handling Blueprint', '✅ Evals Checklist', '✍️ Sketch-it scenarios'].map((t, i) => `<div class="panel" style="padding:18px 22px;${(!two && i === 0) || (two && i >= 2) ? `border-color:${C.amber};box-shadow:0 0 40px #f59e0b55` : ''}">${t}</div>`).join('')}</div>
        <div style="flex:1;display:flex;flex-direction:column;gap:22px">
          <div class="h2">${two ? '✅ Interactive checklists & scenario breakdowns' : '🗺️ Every exam domain, mapped to real bot architectures'}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:20px">${['🧠 Agent state', '🧯 MCP error handling', '🧪 Production evals'].map((t) => `<div class="panel" style="height:220px;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700">${t}</div>`).join('')}</div>
        </div>
      </div></div></div>`);
}

function wins() {
  return page(`<div class="safe">
    <div class="h2">🎉 Community wins <span class="mono" style="font-size:26px;color:${C.dim}">[PROOF] real member posts, names blurred until they agree</span></div>
    <div style="display:flex;gap:36px;margin-top:50px">${[1, 2, 3].map((i) => `
      <div class="panel" style="flex:1;height:560px;padding:36px;border:4px dashed #334155;transform:rotate(${(i - 2) * 2}deg)">
        <div style="display:flex;gap:18px;align-items:center"><div style="width:80px;height:80px;border-radius:50%;background:#334155"></div><div style="width:220px;height:26px;background:#334155;border-radius:8px;filter:blur(3px)"></div></div>
        <div style="font-size:120px;text-align:center;margin-top:50px">🏅</div>
        <div style="font-size:34px;font-weight:800;text-align:center;margin-top:30px">"Passed the exam!"</div>
        <div class="mono" style="font-size:22px;color:#475569;text-align:center;margin-top:30px">screenshot #${i} goes here</div>
      </div>`).join('')}</div></div>`);
}

function ladder(b) {
  const n = b.show || 0;
  const step = (i, emoji, title, line, ms) => `
    <div class="panel ${n >= i ? '' : 'ghost'}" style="padding:36px 44px;display:flex;gap:36px;align-items:center;${n === i ? `border-color:${C.amber};box-shadow:0 0 90px #f59e0b55` : ''}">
      <div style="font-size:110px">${emoji}</div>
      <div><div class="mono amber" style="font-size:24px;letter-spacing:3px">STAGE ${i}</div><div style="font-size:54px;font-weight:900">${title}</div>
      <div style="font-size:30px;color:${C.dim};margin-top:10px">${line}</div>
      <div style="font-size:28px;margin-top:12px" class="ok">${ms}</div></div></div>`;
  return page(`<div class="safe" style="display:flex;flex-direction:column;gap:22px">
    <div class="h2">🪜 Two-step career ladder</div>
    ${step(1, '✈️', 'DELIVERY PILOT', 'Concept → working delivery: architecture, first agent workflows, MCP tools, proven use case', '🏅 Milestone: certification + initial architecture & delivery')}
    <div style="font-size:50px;padding-left:80px;color:${C.dim}" class="${n >= 2 ? '' : 'ghost'}">⬇</div>
    ${step(2, '🛠️', 'FORWARD DEPLOYED ENGINEER', 'AI sorts the integration glue → you own ongoing deployment', '🔁 Learning loops · 🛡️ runtime security · 📈 reliability, week after week')}
  </div>`);
}

function endscreen(b) {
  const two = (b.show || 1) >= 2;
  const noFace = !!b.noFace;
  return page(`<div class="safe" style="display:flex;gap:64px;align-items:center;justify-content:center">
    <div style="flex:1;${noFace ? 'display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding-left:20px' : ''}">
      ${noFace ? '' : `<div class="panel" style="width:640px;height:420px;border:4px dashed #334155;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:200px">🧑‍💻</div><div class="mono" style="color:${C.dim};font-size:24px">🎥 A-ROLL · ERDEM</div></div>`}
      <div class="h2" style="margin-top:${noFace ? '0' : '32px'};${noFace ? 'font-size:60px' : ''}">🔗 Join the <span class="amber">Skool</span> community</div>
      <div class="sub" style="${noFace ? 'font-size:36px' : ''}">📄 Study pages · ✅ checklists · 🤝 builders passing this exam</div>
      <div style="margin-top:24px;display:inline-block;background:${C.amber};color:#111;font:800 28px 'JetBrains Mono',monospace;padding:12px 24px;border-radius:12px">💬 Comment below: what do you want to see next?</div>
    </div>
    <div style="width:720px;height:405px;border:5px solid ${two ? C.amber : '#334155'};border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;${two ? 'box-shadow:0 0 120px #f59e0b66' : ''}">
      <div style="font-size:90px">▶️</div><div style="font-size:38px;font-weight:800">NEXT VIDEO</div><div style="font-size:28px;color:${C.dim}">🛠️ What a Forward Deployed Engineer actually does</div>
      <div class="mono" style="font-size:20px;color:#475569">YouTube end-screen card area</div>
    </div></div>`);
}

function outro() {
  return page(`<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px">
    <div style="font-size:160px">🧑‍💻</div><div class="h1">Rifat Erdem Sahin</div><div class="sub">🔗 Skool community · link in the description</div></div>`);
}

// A shot-list screenshot (MASTER_SPEC §6 "Shot-list screens in the frames"): browser chrome with the
// real capture, headline + source on the left. `img2` adds a narrow second capture (e.g. a lesson list).
function screen(b) {
  const frame = (f, w) => `<div class="panel" style="${w ? `width:${w}px;flex:none;` : 'flex:1;'}overflow:hidden;box-shadow:0 30px 90px #0008">
      <div style="height:54px;background:#1e293b;display:flex;align-items:center;gap:12px;padding:0 20px;font-size:20px;color:${C.dim};white-space:nowrap;overflow:hidden">🔴🟡🟢 ${w ? '' : `<span class="mono">${esc(b.url || 'skool.com · Delivery Pilot')}</span>`}</div>
      <img src="${shot(f)}" style="display:block;width:100%;max-height:736px;object-fit:contain;background:#fff"></div>`;
  return page(`<div class="safe" style="display:flex;gap:46px;align-items:center">
    <div style="width:520px;flex:none">
      ${b.tag ? `<div class="tag">${esc(b.tag)}</div>` : ''}
      <div class="h2" style="margin-top:26px">${esc(b.headline)}</div>
      ${b.sub ? `<div class="sub">${esc(b.sub)}</div>` : ''}
      <div class="mono" style="font-size:20px;color:#475569;margin-top:40px">📸 captured ${esc(b.captured || '2026-12-15')} · shot list: ${esc(b.shot || b.img)}</div>
    </div>
    ${b.img2 ? frame(b.img2, 360) : ''}${frame(b.img)}
  </div>`);
}

function uniFails2(b) {
  const two = (b.show || 1) >= 2;
  return page(`<div class="safe" style="display:flex;gap:40px">
    <div class="panel" style="flex:1;height:750px;overflow:hidden;position:relative;border:3px solid ${C.red}">
      <img src="${gen('s1-attempt1-rejected-fal-v3.jpg')}" style="width:100%;height:390px;object-fit:cover;display:block">
      <div style="padding:20px 28px">
        <div class="tag" style="color:${C.red};border-color:${C.red}">🏛️ CAMPUS</div>
        <div class="h2 red" style="margin-top:14px">🚫 Failed at 18</div>
        <div class="sub" style="margin-top:12px;font-size:34px">Because I was not interested.</div>
      </div>
    </div>
    <div class="panel ${two ? '' : 'ghost'}" style="flex:1;height:750px;overflow:hidden;position:relative;border:3px solid ${C.amber}">
      <img src="${gen('s1-attempt2-denied-fal-v3.jpg')}" style="width:100%;height:390px;object-fit:cover;display:block">
      <div style="padding:20px 28px">
        <div class="tag">💻 ONLINE UNI</div>
        <div class="h2 amber" style="margin-top:14px">⛔ Failed at 28</div>
        <div class="sub" style="margin-top:12px;font-size:34px">28: I failed because I was too interested.</div>
      </div>
    </div></div>`);
}

function cruiseCanoe() {
  // `.video` is filled with the beat's generated clip by aroll-render.mjs; all words stay on the slide
  return page(`<div class="safe" style="display:flex;gap:44px;align-items:center">
    <div class="panel video" style="width:1240px;height:708px;flex:none;border:none;border-radius:0;background:#0b1020"></div>
    <div style="flex:1;display:flex;flex-direction:column;gap:40px">
      <div class="panel" style="padding:30px;border-color:${C.red}"><div style="font-size:72px">🚢📈</div><div class="h2 red" style="font-size:42px;margin-top:10px">Requirements</div><div class="sub" style="font-size:28px;margin-top:10px">Academic content and expectations keep growing</div></div>
      <div class="panel" style="padding:30px;border-color:${C.amber}"><div style="font-size:72px">🛶📉</div><div class="h2 amber" style="font-size:42px;margin-top:10px">Ability to adapt</div><div class="sub" style="font-size:28px;margin-top:10px">The canoe paddle keeps shrinking</div></div>
    </div></div>`);
}

// Real community pages (names and faces blurred before capture)
function members(b) {
  const card = (f, w) => `<div class="panel" style="width:${w}px;flex:none;overflow:hidden;background:#fff;box-shadow:0 30px 90px #0008"><img src="${shot(f)}" style="display:block;width:100%"></div>`;
  return page(`<div class="safe">
    <div class="h2">${esc(b.headline)} <span class="mono" style="font-size:24px;color:${C.dim}">${esc(b.url)}</span></div>
    <div style="display:flex;gap:44px;margin-top:30px;align-items:center;justify-content:center">${b.imgs.map(([f, w]) => card(f, w)).join('')}</div></div>`);
}

function highTechTouch() {
  return page(`<div class="safe" style="display:flex;gap:44px;align-items:stretch">
    <div class="panel" style="flex:1;padding:54px;border-color:${C.cyan};display:flex;flex-direction:column;justify-content:center;gap:24px">
      <div class="tag" style="color:${C.cyan};border-color:${C.cyan}">HIGH-TECH</div>
      <div style="font-size:140px">🤖</div>
      <div class="h1 cyan">AI Tutor</div>
      <div class="sub">24/7 partner beside you: ask, build, test, and iterate at your own pace.</div>
    </div>
    <div class="panel" style="flex:1;padding:54px;border-color:${C.amber};display:flex;flex-direction:column;justify-content:center;gap:24px">
      <div class="tag">HIGH-TOUCH</div>
      <div style="font-size:140px">🤝</div>
      <div class="h1 amber">Human Pilots</div>
      <div class="sub">Real builders &amp; mentors in the community who ship production systems.</div>
    </div></div>`);
}

function memoryVsUse() {
  return page(`<div class="safe" style="display:flex;flex-direction:column;gap:24px">
    <div class="h2">📉 Memorizing vs. 📈 Actual Use</div>
    <div class="panel" style="flex:1;padding:40px;display:flex;align-items:center;gap:50px">
      <svg viewBox="0 0 900 480" style="width:960px;height:480px;flex:none;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif">
        <line x1="80" y1="420" x2="860" y2="420" stroke="#334155" stroke-width="4"/>
        <line x1="80" y1="40" x2="80" y2="420" stroke="#334155" stroke-width="4"/>
        <text x="26" y="230" fill="#94a3b8" font-size="24" font-weight="800" font-family="Inter,-apple-system,BlinkMacSystemFont,sans-serif" transform="rotate(-90 26 230)">VALUE ↑</text>
        <text x="430" y="462" fill="#94a3b8" font-size="24" font-weight="800" font-family="Inter,-apple-system,BlinkMacSystemFont,sans-serif">TIME →</text>
        <path d="M 100 100 Q 320 260 820 390" fill="none" stroke="#f87171" stroke-width="10" stroke-linecap="round"/>
        <path d="M 100 380 Q 450 320 820 70" fill="none" stroke="#34d399" stroke-width="10" stroke-linecap="round"/>
        <text x="490" y="405" fill="#f87171" font-size="30" font-weight="800" font-family="Inter,-apple-system,BlinkMacSystemFont,sans-serif">📉 Memorize &amp; forget</text>
        <text x="430" y="46" fill="#34d399" font-size="32" font-weight="800" font-family="Inter,-apple-system,BlinkMacSystemFont,sans-serif">📈 Compounding AI use</text>
      </svg>
      <div style="flex:1;display:flex;flex-direction:column;gap:28px">
        <div class="panel" style="padding:26px;border-color:${C.red}"><div class="h2 red">↘️ Disposable</div><div class="sub">Cramming theory decays to zero after exam day.</div></div>
        <div class="panel" style="padding:26px;border-color:${C.ok}"><div class="h2 ok">↗️ Compounding</div><div class="sub">Architecting with AI grows more valuable every day.</div></div>
      </div>
    </div></div>`);
}

function aiCostLoop() {
  return page(`<div class="safe" style="display:flex;flex-direction:column;justify-content:center;gap:34px">
    <div class="h2">💸 Paying for tokens to evaluate tokens</div>
    <div style="display:flex;align-items:center;gap:30px">
      <div class="panel" style="flex:1;padding:48px;border-color:${C.cyan};text-align:center">
        <div style="font-size:120px">🤖</div>
        <div class="h2 cyan" style="margin-top:14px">Builder Agent</div>
        <div class="sub">Generates &amp; runs actions</div>
        <div style="margin-top:24px;font:800 42px 'JetBrains Mono',monospace;color:${C.amber}">💲 Token Cost</div>
      </div>
      <div style="font-size:80px;color:${C.amber}">⇄</div>
      <div class="panel" style="flex:1;padding:48px;border-color:${C.amber};text-align:center">
        <div style="font-size:120px">⚖️</div>
        <div class="h2 amber" style="margin-top:14px">Evaluator AI</div>
        <div class="sub">Grades &amp; refines outputs</div>
        <div style="margin-top:24px;font:800 42px 'JetBrains Mono',monospace;color:${C.amber}">💲 Token Cost</div>
      </div>
    </div></div>`);
}

function topologyMind() {
  return page(`<div class="safe" style="display:flex;gap:44px;align-items:center">
    <div class="panel" style="width:680px;height:680px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;border-color:${C.cyan}">
      <div style="font-size:160px">🧠</div>
      <div class="h2 cyan" style="text-align:center">Holding the entire topology<br>in your head</div>
      <div class="sub" style="text-align:center">Sub-agents · MCP · Context · Fallbacks</div>
    </div>
    <div class="panel" style="flex:1;height:680px;padding:44px;display:flex;flex-direction:column;justify-content:space-around;font:700 30px 'JetBrains Mono',monospace">
      <div>🔀 Multi-Agent Orchestrator ──▶ 🤖 Sub-agent A</div>
      <div style="padding-left:80px">├──▶ 🔌 MCP Server 1 (Auth)</div>
      <div style="padding-left:80px">├──▶ 🔌 MCP Server 2 (DB)</div>
      <div style="padding-left:80px">└──▶ 🧯 Fallback &amp; Context Boundary</div>
      <div style="color:${C.amber}">✍️ Sketch it on paper → answer jumps off the page</div>
    </div></div>`);
}

function laptopVsProd() {
  return page(`<div class="safe" style="display:flex;gap:44px">
    <div class="panel" style="flex:1;padding:54px;border-color:${C.dim}">
      <div class="tag" style="color:${C.dim};border-color:${C.dim}">PROTOTYPE</div>
      <div style="font-size:140px;margin-top:30px">💻</div>
      <div class="h1" style="margin-top:20px">Works 1×</div>
      <div class="sub">Happy path on your laptop</div>
    </div>
    <div class="panel" style="flex:1;padding:54px;border-color:${C.ok};box-shadow:0 0 90px #34d39933">
      <div class="tag" style="color:${C.ok};border-color:${C.ok}">PRODUCTION</div>
      <div style="font-size:140px;margin-top:30px">🏭</div>
      <div class="h1 ok" style="margin-top:20px">Works 10,000×</div>
      <div class="sub">Evals · Model tier routing · Runtime guardrails</div>
    </div></div>`);
}

function cicdCurve() {
  return page(`<div class="safe" style="display:flex;flex-direction:column;gap:24px">
    <div class="h2">🚀 CI → CD → CD · The Career J-Curve</div>
    <div style="display:flex;gap:24px;align-items:center">
      <div class="panel" style="flex:1;padding:24px;text-align:center"><div class="h2 cyan">1. Integration</div><div class="sub" style="font-size:26px">AI writes glue &amp; merges PRs</div></div>
      <div style="font-size:44px;color:${C.amber}">➜</div>
      <div class="panel" style="flex:1;padding:24px;text-align:center;border-color:${C.amber};box-shadow:0 0 40px #f59e0b33"><div class="h2 amber">2. ✈️ Delivery Pilot</div><div class="sub" style="font-size:26px">J-curve bottom · concept → delivery</div></div>
      <div style="font-size:44px;color:${C.ok}">➜</div>
      <div class="panel" style="flex:1;padding:24px;text-align:center;border-color:${C.ok};box-shadow:0 0 40px #34d39933"><div class="h2 ok">3. 🛠️ FDE</div><div class="sub" style="font-size:26px">Upside · live ongoing deployment</div></div>
    </div>
    <div class="panel" style="flex:1;padding:26px;display:flex;align-items:center;justify-content:center">
      <svg viewBox="0 0 1400 320" style="width:100%;height:300px">
        <line x1="80" y1="280" x2="1340" y2="280" stroke="#334155" stroke-width="3"/>
        <line x1="80" y1="20" x2="80" y2="280" stroke="#334155" stroke-width="3"/>
        <text x="30" y="160" fill="#94a3b8" font-size="22" font-family="JetBrains Mono" transform="rotate(-90 30 160)">IMPACT ↑</text>
        <path d="M 100 130 Q 280 265 560 245 Q 880 220 1280 35" fill="none" stroke="#38bdf8" stroke-width="10" stroke-linecap="round"/>
        <circle cx="180" cy="185" r="12" fill="#38bdf8"/><text x="120" y="110" fill="#38bdf8" font-size="24" font-weight="800" font-family="Inter">1. Integration</text>
        <circle cx="560" cy="245" r="16" fill="#f59e0b"/><text x="430" y="210" fill="#f59e0b" font-size="28" font-weight="800" font-family="Inter">✈️ Delivery Pilot (J-curve bottom)</text>
        <circle cx="1180" cy="70" r="16" fill="#34d399"/><text x="900" y="55" fill="#34d399" font-size="28" font-weight="800" font-family="Inter">🛠️ Forward Deployed Engineer</text>
      </svg>
    </div></div>`);
}

function supplyDemand() {
  return page(`<div class="safe" style="display:flex;gap:44px;align-items:stretch">
    <div class="panel" style="flex:1;padding:54px;border-color:${C.ok};display:flex;flex-direction:column;justify-content:center;gap:20px">
      <div class="tag" style="color:${C.ok};border-color:${C.ok}">MARKET DEMAND</div>
      <div style="font-size:130px">📈</div>
      <div class="h1 ok">Massive Demand</div>
      <div class="sub">Every enterprise needs agents deployed &amp; maintained in production.</div>
    </div>
    <div class="panel" style="flex:1;padding:54px;border-color:${C.amber};display:flex;flex-direction:column;justify-content:center;gap:20px">
      <div class="tag">TRAINED SUPPLY</div>
      <div style="font-size:130px">📉</div>
      <div class="h1 amber">Tiny Competition</div>
      <div class="sub">Universities aren’t training Pilots or FDEs yet.</div>
    </div></div>`);
}

function brollSketch() {
  return page(`<div class="safe" style="display:flex;gap:44px;align-items:center">
    <div style="width:460px;flex:none">
      <div class="tag">B-ROLL · PEN &amp; PAPER</div>
      <div class="h2" style="margin-top:24px">✍️ Sketch the boxes &amp; arrows</div>
      <div class="sub">Draw state flow, MCP boundaries, and bottlenecks on paper — the right answer jumps off the page.</div>
    </div>
    <div class="panel" style="flex:1;height:760px;overflow:hidden;border:3px solid ${C.ok}">
      <img src="${gen('s3-overhead-sketch-fal.jpg')}" style="width:100%;height:100%;object-fit:cover;display:block">
    </div></div>`);
}

export const SLIDES = { screen, aroll, badge, comicTrex, comicFails, split, eras, engines, onlineVsCenter, sketch, monolith, bullets, json, matrix, skool, wins, ladder, endscreen, outro, uniFails2, cruiseCanoe, highTechTouch, memoryVsUse, aiCostLoop, topologyMind, laptopVsProd, cicdCurve, supplyDemand, brollSketch, members };
