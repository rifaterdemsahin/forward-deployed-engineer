// Skool intro video workspace: static site + versioned script store.
// Zero dependencies. Runs on Fly.io (see fly.toml) or locally with `npm start`.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat, statfs, readdir, rm, rename, open as fsOpen } from 'node:fs/promises';
import { existsSync, readFileSync, createReadStream, createWriteStream } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import * as zlibNs from 'node:zlib';
import { cellPlan } from './public/assets/xsheet-plan.mjs';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PUBLIC = join(ROOT, 'public');
const SPEC = join(ROOT, 'spec');
const SKILLS = join(SPEC, 'skills');
const SEED_DIR = join(SKILLS, 'claude-duet-video', 'example');
const DATA_DIR = process.env.DATA_DIR || join(ROOT, 'data');
const DATA_FILE = join(DATA_DIR, 'scripts.json');
const CANVA_DIR = join(DATA_DIR, 'canva');
const CANVA_PDF = join(CANVA_DIR, 'source.pdf');
const FRAMES_DIR = join(DATA_DIR, 'frames');
const REVIEW_IMG_DIR = join(DATA_DIR, 'review-images');
const PORT = Number(process.env.PORT || 8080);
const DOCS_KEYS = ['ours', 'competitor', 'competitor2'];
const KOKORO_BASE = (process.env.KOKORO_BASE || 'http://localhost:8880').replace(/\/$/, '');
const APP_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const PKG_NAME = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).name;
const SERVER_STARTED_AT = new Date().toISOString();
let DEPLOY = null;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv; charset=utf-8',
  '.jpeg': 'image/jpeg',
};

const CLEAN_PAGES = new Set(['slideshow', 'index', 'script', 'storyboard', 'videos', 'spec', 'skills', 'prerequisites', 'okr', 'competitor', 'format', 'previs', 'tools', 'workflow', 'sanity', 'review', 'master-assets', 'ai-studio-feedback', 'cost', 'broll', 'critic', 'design', 'recommendations', 'frames', 'shotlist', 'avatar', 'inspiration', 'kokoro', 'changes', 'menu', 'strategy', 'research', 'kanban', 'canva', 'feedback', 'animatic-render', 'render', 'why', 'short', 'pinned-comment', 'framework', 'ads', 'ads-runbook', 'retro', 'questions', 'emojis', 'notes', 'prompter', 'dependencies', 'studio', 'production', 'generations', 'lessons', 'checkpoints', 'spec-updates', 'ux-audit', 'coproducer', 'maturity', 'risks', 'artifacts', 'graphics', 'animations', 'media', 'lower-thirds', 'side-actors', 'screencaptures', 'character', 'core-message', 'sound', 'sponsors', 'voice-clone', 'subtitles', 'multilang', 'qrcodes']);


// ---------- Auto-favorite: a render starting pins /render in ⭐ Favorites (spec §6) ----------
function addMenuFavorite(store, key, reason) {
  const prev = store.menu || defaultMenu();
  const favorites = Array.isArray(prev.favorites) ? prev.favorites : ['frames'];
  if (favorites.includes(key)) return { added: false, favorites };
  const at = new Date().toISOString();
  store.menu = { ...prev, order: prev.order || {}, favorites: [...favorites, key], updatedAt: at };
  store.activity = store.activity || [];
  store.activity.push({ id: randomUUID(), at, action: 'menu', detail: `⭐ ${key} auto-favorited: ${reason}` });
  store.activity = store.activity.slice(-300);
  return { added: true, favorites: store.menu.favorites };
}
async function autoFavorite(key, reason) {
  const store = await readStore();
  const res = addMenuFavorite(store, key, reason);
  if (res.added) await writeStore(store);
  return res;
}
// Any server that serves this repo notices a render that has just started (a fresh *.progress.json from
// initial-format-render.py or capture-animatic.mjs) and favorites /render once per run. No-op on Fly.
const seenRenderRuns = new Set();
async function watchRenderStarts() {
  const dir = join(PUBLIC, 'video/renders');
  let names = [];
  try { names = (await readdir(dir)).filter((n) => n.endsWith('.progress.json')); } catch { return; }
  for (const n of names) {
    try {
      const p = JSON.parse(await readFile(join(dir, n), 'utf8'));
      const run = `${n}@${p.startedAt}`;
      if (seenRenderRuns.has(run)) continue;
      seenRenderRuns.add(run);
      const live = ['rendering', 'capturing', 'encoding'].includes(p.state) && Date.now() - Date.parse(p.updatedAt) < 120000;
      if (live) await autoFavorite('render', `${p.state === 'rendering' ? 'draft render' : 'capture'} of ${p.render} started`);
    } catch { /* half-written status file: next tick */ }
  }
}
setInterval(() => { watchRenderStarts().catch(() => {}); }, 5000).unref();

// ---------- Render status (/render) ----------
// Every render in public/video/renders grouped by id: draft MP4, animated MP4, script/scene report, captions,
// storyboard frames + plates, and a live capture (<id>-animated.progress.json written by capture-animatic.mjs).
async function rendersStatus() {
  const dir = join(PUBLIC, 'video/renders');
  const readJson = async (f) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return null; } };
  const info = async (f) => { try { const s = await stat(f); return { url: '/' + f.slice(PUBLIC.length + 1).split(sep).join('/'), bytes: s.size, at: s.mtime.toISOString() }; } catch { return null; } };
  let names = [];
  try { names = await readdir(dir); } catch { /* no renders yet */ }
  const ids = [...new Set(names.filter((n) => /\.(mp4|json|ass)$/.test(n))
    .map((n) => n.replace(/(-animated|-web)?(\.captions|\.progress)?\.(mp4|json|ass)$/, '')))].filter((id) => /^[\w.-]+$/.test(id));
  const plan = await readJson(join(PUBLIC, 'data/animation-plan.json'));
  const critique = await readJson(join(PUBLIC, 'data/critique.json'));
  let current = null;
  try { current = ((await readFile(join(PUBLIC, 'review.html'), 'utf8')).match(/data-src="\/video\/renders\/([\w.-]+?)(?:-animated)?\.mp4"[^>]*>[^<]*\(current\)/) || [])[1] || null; } catch { /* no review page */ }
  const renders = [];
  for (const id of ids) {
    const draft = (await info(join(dir, `${id}.mp4`))) || (await info(join(dir, `${id}-web.mp4`))), animated = await info(join(dir, `${id}-animated.mp4`));
    const meta = await readJson(join(dir, `${id}.json`)), anim = await readJson(join(dir, `${id}-animated.json`));
    const caps = await readJson(join(dir, `${id}.captions.json`));
    const fr = await readJson(join(PUBLIC, 'video/frames', id, 'frames.json'));
    let plates = 0;
    try { plates = (await readdir(join(PUBLIC, 'video/frames', id))).filter((n) => /-plate\.jpg$/.test(n)).length; } catch { /* none */ }
    let progress = await readJson(join(dir, `${id}-animated.progress.json`));
    const draftRun = await readJson(join(dir, `${id}.progress.json`));
    if (draftRun && (!progress || draftRun.state === 'rendering' || Date.parse(draftRun.updatedAt) > Date.parse(progress.updatedAt))) progress = draftRun;
    if (progress && ['rendering', 'capturing', 'encoding'].includes(progress.state) && Date.now() - Date.parse(progress.updatedAt) > 120000) progress = { ...progress, state: 'stalled' };
    const capturing = progress && ['rendering', 'capturing', 'encoding'].includes(progress.state);
    const state = capturing ? progress.state : animated && anim && anim.frames ? 'animated' : draft ? 'draft' : progress?.state === 'failed' ? 'failed' : 'partial';
    renders.push({
      id, state, current: id === current, progress: progress || null,
      script: meta?.script || null, duration: meta?.total ?? fr?.totalDuration ?? null,
      scenes: (meta?.scenes || []).map((s) => ({ scene: s.scene, layout: s.layout, seconds: s.video_s, onscreen: s.onscreen })),
      draft, animated,
      files: { ass: await info(join(dir, `${id}.ass`)), captions: await info(join(dir, `${id}.captions.json`)), report: await info(join(dir, `${id}.json`)) },
      animatedInfo: anim ? { frames: anim.frames, seconds: anim.seconds, builtAt: anim.builtAt } : null,
      captions: Array.isArray(caps?.cues) ? caps.cues.length : Array.isArray(caps) ? caps.length : null,
      frames: fr?.frames?.length || 0, plates,
      plan: plan?.render === id, critique: critique?.render === id,
      updatedAt: [draft?.at, animated?.at, progress?.updatedAt].filter(Boolean).sort().pop() || null,
    });
  }
  renders.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  return { now: new Date().toISOString(), current, planRender: plan?.render || null, critiqueRender: critique?.render || null, renders };
}

// ---------- Kokoro local controls ----------
// stdin is ignored so CLIs such as `e2b sandbox exec` do not wait for EOF on a pipe.
function runCmd(cmd, args, timeout = 120000, env = process.env) {
  return new Promise((resolve) => {
    let out = '', err = '', done = false, timer = null;
    const cap = 4 * 1024 * 1024;
    let child;
    const finish = (ok, error) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      resolve({ ok, stdout: out.trim().slice(0, 12000), stderr: err.trim().slice(0, 4000), error: error ? String(error).slice(0, 500) : null });
    };
    try {
      child = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      return finish(false, e.message || 'failed');
    }
    child.stdout.on('data', (d) => { if (out.length < cap) out += d; });
    child.stderr.on('data', (d) => { if (err.length < cap) err += d; });
    child.on('error', (e) => finish(false, e.message || 'failed'));
    child.on('close', (code, signal) => finish(code === 0, code === 0 ? null : `exit ${code ?? signal}`));
    timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} finish(false, 'timeout'); }, timeout);
  });
}
async function waitForKokoro(limitMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < limitMs) {
    try {
      const r = await fetch(`${KOKORO_BASE}/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

// ---------- script store ----------
async function loadSeed(key) {
  const raw = await readFile(join(SEED_DIR, `script-${key}.json`), 'utf8');
  return JSON.parse(raw);
}

function defaultWorkflow() {
  return { current: 'research', done: {}, note: '', updatedAt: new Date().toISOString() };
}

function defaultUxAudit() {
  return { selections: {}, activeIndex: 0, updatedAt: null };
}
// UX-30: optional pages per video (skipped pages leave readiness and the menus).
const OPTIONAL_PAGES = ['avatar', 'studio', 'short', 'canva', 'animatic-render', 'ads', 'ads-runbook', 'previs', 'broll', 'graphics', 'animations', 'lower-thirds', 'sound', 'side-actors', 'screencaptures', 'emojis', 'generations', 'ai-studio-feedback', 'competitor', 'prompter', 'kokoro', 'sponsors', 'multilang', 'qrcodes'];
function defaultOptionalPages() {
  return { skipped: {}, updatedAt: null };
}
// /risks: the creator's status, scores and notes per seed risk + their own added risks (spec §31).
function defaultRisks() {
  return { items: {}, custom: [], updatedAt: null };
}
const RISK_STATUSES = ['open', 'watching', 'mitigating', 'closed'];
async function risksView(store) {
  let seed = { risks: [], statuses: RISK_STATUSES, categories: [] };
  try { seed = JSON.parse(await readFile(join(PUBLIC, 'data', 'risks.json'), 'utf8')); } catch {}
  const r = { ...defaultRisks(), ...(store.risks || {}) };
  const clamp = (n, d) => { const v = Math.round(Number(n)); return v >= 1 && v <= 5 ? v : d; };
  const merge = (base, custom) => {
    const mine = r.items[base.id] || {};
    const likelihood = clamp(mine.likelihood, clamp(base.likelihood, 3));
    const impact = clamp(mine.impact, clamp(base.impact, 3));
    return { ...base, custom, likelihood, impact, score: likelihood * impact, status: RISK_STATUSES.includes(mine.status) ? mine.status : 'open', note: mine.note || '', updatedAt: mine.updatedAt || null };
  };
  const risks = [...(seed.risks || []).map((x) => merge(x, false)), ...(r.custom || []).map((x) => merge(x, true))];
  const live = risks.filter((x) => x.status !== 'closed');
  return {
    asOf: seed.asOf || null,
    statuses: RISK_STATUSES,
    categories: seed.categories || [],
    risks,
    summary: { total: risks.length, open: live.length, high: live.filter((x) => x.score >= 15).length, closed: risks.length - live.length, top: live.slice().sort((a, b) => b.score - a.score)[0] || null },
    updatedAt: r.updatedAt || null,
  };
}
// /maturity: self-assessed levels per dimension + saved snapshots for the retro trend.
function defaultMaturity() {
  return { levels: {}, snapshots: [], updatedAt: null };
}
// UX-25: /review notes (per render) + implemented-round history; images live as files beside the store.
function defaultReviewNotes() {
  return { byRender: {}, history: [], updatedAt: null };
}


function defaultStrategy() {
  const item = (id, title, detail) => ({ id, title, detail, note: '', status: 'proposed' });
  return {
    items: [
      item('P1', 'Lock script v1 (What will you do in the future with AI?)', 'Approve the 10 scenes, the ~9:00 runtime and the real-problem-solved-with-AI structure before recording.'),
      item('P2', 'Verify every statistic on publish day', 'WEF 170M/92M and 39%, ILO 1-in-4, Stanford ~19% (latest revision), Yale stability, PwC 56%, McKinsey 57%, LinkedIn 70%. Source line under each on screen.'),
      item('P3', 'Rifat signs off his career facts', 'Role list with years, one broke-and-fixed moment, his real /framework result. Every [CONFIRM] in S3 and S8.'),
      item('P4', 'Run the five-agent interview for real and record it', 'Interviewer, Researcher, Career Designer, Skeptic, Reviewer. Capture the terminal; note run time and cost for S4.'),
      item('P5', 'Capture the /framework walkthrough', 'Sliders, score dial, archetype chips, copy prompt, paste into a chat. One clean take.'),
      item('P6', 'Draw the boards', 'Career timeline + Build -> Fix -> Adapt ring (S3), four source cards (S5), five-layer stack (S6), six-archetype scoreboard (S7), caveat stamps (S9).'),
      item('P7', 'Voiceover pass and timing', 'Kokoro draft for timing first, then own voice. ~150 wpm.'),
      item('P8', 'End card and CTA', '/framework link, comment prompt (which archetype did you get?), next-video tease.'),
      item('P9', 'QA gate before the final cut', 'Captions 8-12 words, -14 LUFS, every number labelled SOURCED/ESTIMATED/DESCRIPTIVE/SELF-REPORTED, no promise of jobs or income.'),
    ],
    brief: '',
    updatedAt: null,
  };
}


// ---------- Why page: the rationale and a weighted go/no-go score (spec §18) ----------
// Story-specific seed: rewrite the rationale and the criterion notes for each new video. Keep the
// shape: criteria carry a weight (sums to 100) and two 0–5 scores, planned (before building) and
// actual (after publishing), so every video is judged on the same scale twice.
function defaultWhy() {
  return {
    question: 'Why build this video?',
    video: '',
    inspiration: 'https://www.youtube.com/watch?v=3fHMwRqD8Mo',
    rationale: 'Inspiration: Fatih Demirel\'s Trafiksiz Istanbul video, where a small channel used AI to solve a popular, real problem (Istanbul bridge traffic) and drew about 50x more visitors than the channel\'s usual response. That response inspired this one: a 3D video that solves a real problem with AI. The problem we pick is careers: what will you do in the future with AI? We are moving towards helping people with their careers. I learn 3D video production along the way, and the Skool community, which is focused on adapting their careers, gets a video on how to fix their career using AI.',
    criteria: [
      { id: 'reverse-response', emoji: '🔁', name: 'Reverse response marketing', weight: 25, planned: 4, actual: null, note: 'Inspiration video got ~50x more visitors than the channel\'s usual response. A useful career tool pulls people in; they respond instead of being pitched.' },
      { id: 'small-channel', emoji: '📈', name: 'Performs for a small channel', weight: 20, planned: 4, actual: null, note: 'Proven: a small channel did this with the popular Istanbul traffic problem. Careers in the AI age is an equally popular, real problem.' },
      { id: 'self-learning', emoji: '🧠', name: 'Self-learning journey', weight: 20, planned: 5, actual: null, note: 'Learn 3D video production: scenes, motion and rendering, on top of the AI video pipeline.' },
      { id: 'community', emoji: '🏫', name: 'Content for the Skool community', weight: 20, planned: 5, actual: null, note: 'The Skool community is focused on adapting their careers: the video, /framework and /research become lessons for them.' },
      { id: 'multi-purpose', emoji: '♻️', name: 'Multi-purpose & reusable', weight: 15, planned: 5, actual: null, note: 'I learn 3D; the community gets a video on how to fix their career using AI; the framework, research and spec are reused.' },
    ],
    bands: [
      { min: 80, label: '🟢 Build it', detail: 'Strong on most reasons. Go.' },
      { min: 60, label: '🟡 Build only if it reuses the kit', detail: 'Worth it when the spec and tools carry most of the work.' },
      { min: 0, label: '🔴 Skip or reshape', detail: 'Change the angle until more reasons hold.' },
    ],
    updatedAt: null,
  };
}
function sanitizeWhy(body) {
  const base = defaultWhy();
  const score = (v) => (v === null || v === '' || v === undefined ? null : Math.max(0, Math.min(5, Math.round(Number(v) * 2) / 2)));
  const criteria = (Array.isArray(body && body.criteria) ? body.criteria : base.criteria).slice(0, 12).map((c, i) => ({
    id: String((c && c.id) || `c${i + 1}`).replace(/[^\w-]/g, '').slice(0, 40) || `c${i + 1}`,
    emoji: String((c && c.emoji) || '⭐').slice(0, 8),
    name: String((c && c.name) || '').slice(0, 80),
    weight: Math.max(0, Math.min(100, Math.round(Number(c && c.weight) || 0))),
    planned: score(c && c.planned),
    actual: score(c && c.actual),
    note: String((c && c.note) || '').slice(0, 400),
  })).filter((c) => c.name.trim());
  return {
    question: String((body && body.question) || base.question).slice(0, 160),
    video: /^https:\/\/[\w.-]+\/\S*$/.test(String(body && body.video)) ? String(body.video).slice(0, 200) : base.video,
    inspiration: /^https:\/\/[\w.-]+\/\S*$/.test(String(body && body.inspiration)) ? String(body.inspiration).slice(0, 200) : base.inspiration,
    rationale: String((body && body.rationale) || '').slice(0, 4000),
    criteria,
    bands: base.bands,
    updatedAt: new Date().toISOString(),
  };
}
// Weighted total on a 0–100 scale; null when no criterion has that score yet.
function whyTotal(criteria, key) {
  const scored = criteria.filter((c) => c[key] !== null);
  if (!scored.length) return null;
  const w = scored.reduce((a, c) => a + c.weight, 0) || 1;
  return Math.round(scored.reduce((a, c) => a + (c[key] / 5) * c.weight, 0) / w * 100);
}


// ---------- YouTube ads at minimum spend (/ads, spec §6.2) ----------
// The workspace never spends money: it plans a capped campaign, estimates reach, and generates a
// Google Ads Script ("spend guard") that the owner pastes into Google Ads to pause the campaign the
// moment its spend reaches the cap. Story-specific seed: rewrite copy, keywords and links per video.
function defaultAds() {
  return {
    route: 'ads', // 'ads' = Google Ads video campaign + spend guard (can exclude your own audience); 'promote' = YouTube Studio → Promote
    video: 'https://www.youtube.com/watch?v=0MnWa7aAZFs',
    campaignName: 'forward-deployed-engineer · min-spend',
    currency: 'GBP', // the owner's Google Ads account bills in GBP (lesson from the first launch)
    totalCap: 3.9, // ≤ $5 at GBP/USD 1.25–1.35
    dailyBudget: 0.65, // 6 days
    format: 'infeed',
    goal: 'test', // cold-audience test: do strangers (not subscribers, not past viewers) watch and react?
    excludeOwnAudience: true,
    cpvLow: 0.01,
    cpvHigh: 0.04,
    maxCpv: 0.03,
    countries: ['GB', 'US', 'IE', 'CA', 'AU'],
    languages: ['en'],
    ages: '25-54',
    keywords: ['claude architect exam', 'anthropic certification', 'claude certified architect', 'ai agent architecture', 'mcp server', 'production ai agents'],
    excludeKids: true,
    headline: 'I Passed the Claude Architect Exam — It’s Not Prompting',
    line1: 'Clever prompts fail this exam —',
    line2: 'see what it actually tests next.',
    alertEmail: '',
    results: { spend: null, views: null, subscribers: null, clicks: null, avgViewPct: null, likes: null },
    updatedAt: null,
  };
}
function sanitizeAds(body) {
  const base = defaultAds();
  const b = body && typeof body === 'object' ? body : {};
  const num = (v, lo, hi, d, step = 0.01) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n / step) * step)) : d; };
  const opt = (v, lo, hi) => (v === null || v === '' || v === undefined || !Number.isFinite(Number(v)) ? null : num(v, lo, hi, null));
  const str = (v, max, d = '') => String(v ?? d).replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
  const list = (v, max, len, re) => (Array.isArray(v) ? v : String(v || '').split(','))
    .map((x) => String(x).trim()).filter((x) => x && (!re || re.test(x))).slice(0, max).map((x) => x.slice(0, len));
  const totalCap = num(b.totalCap, 1, 100000, base.totalCap); // account currency (TRY, USD…), so wide
  const cpvLow = num(b.cpvLow, 0.001, 1000, base.cpvLow, 0.001);
  const r = b.results || {};
  return {
    route: b.route === 'promote' ? 'promote' : 'ads',
    video: /^https:\/\/[\w.-]+\/\S*$/.test(String(b.video)) ? String(b.video).slice(0, 200) : base.video,
    campaignName: str(b.campaignName, 80, base.campaignName).replace(/['"\\]/g, '').trim() || base.campaignName,
    currency: /^[A-Z]{3}$/.test(String(b.currency)) ? b.currency : base.currency,
    totalCap,
    dailyBudget: Math.min(totalCap, num(b.dailyBudget, 0.5, 100000, base.dailyBudget)),
    format: ['infeed', 'instream', 'shorts'].includes(b.format) ? b.format : base.format,
    goal: ['test', 'views', 'subscribers'].includes(b.goal) ? b.goal : base.goal,
    excludeOwnAudience: b.excludeOwnAudience !== false,
    cpvLow,
    cpvHigh: Math.max(cpvLow, num(b.cpvHigh, 0.001, 1000, base.cpvHigh, 0.001)),
    maxCpv: num(b.maxCpv, 0.005, 1000, base.maxCpv, 0.001),
    countries: list(b.countries, 30, 2, /^[A-Za-z]{2}$/).map((c) => c.toUpperCase()),
    languages: list(b.languages, 10, 5, /^[a-zA-Z-]{2,5}$/),
    ages: str(b.ages, 20, base.ages),
    keywords: list(b.keywords, 30, 60),
    excludeKids: b.excludeKids !== false,
    headline: str(b.headline, 100),
    line1: str(b.line1, 35),
    line2: str(b.line2, 35),
    alertEmail: /^[^\s@'"\\]+@[^\s@'"\\]+\.[^\s@'"\\]+$/.test(String(b.alertEmail || '')) ? String(b.alertEmail).slice(0, 120) : '',
    results: { spend: opt(r.spend, 0, 100000), views: opt(r.views, 0, 1e9), subscribers: opt(r.subscribers, 0, 1e7), clicks: opt(r.clicks, 0, 1e9), avgViewPct: opt(r.avgViewPct, 0, 100), likes: opt(r.likes, 0, 1e9) },
    updatedAt: new Date().toISOString(),
  };
}
// Plan maths shared by the API and the page: days the cap lasts, view range, and actual unit costs.
function adsEstimate(a) {
  const days = Math.max(1, Math.ceil(a.totalCap / a.dailyBudget));
  const r = a.results || {};
  const per = (n) => (r.spend !== null && n ? Math.round((r.spend / n) * 1000) / 1000 : null);
  return {
    days,
    viewsLow: Math.floor(a.totalCap / a.cpvHigh),
    viewsHigh: Math.floor(a.totalCap / a.cpvLow),
    capUsedPct: r.spend !== null ? Math.min(100, Math.round((r.spend / a.totalCap) * 100)) : null,
    costPerView: per(r.views),
    costPerSubscriber: per(r.subscribers),
    costPerLike: per(r.likes),
  };
}
// Ads readiness (spec §6.2): what must be true before the $5 test can run. Auto checks read the saved
// plan and ask YouTube's public oEmbed endpoint whether the video is public (fail-soft, 4 s timeout);
// manual checks are account steps only the owner can do, ticked on /ads or /prerequisites.
const ADS_MANUAL = [
  { id: 'account', label: '🧾 Google Ads account created (Expert mode, not Smart campaign)', link: 'https://ads.google.com' },
  { id: 'billing', label: '💳 Payment method added in Google Ads billing' },
  { id: 'link', label: '🔗 YouTube channel linked in Google Ads (Tools → Data manager → YouTube)' },
  { id: 'campaign', label: '🏷️ Video campaign created with the exact campaign name' },
  { id: 'exclusion', label: '🚫 Subscribers + channel viewers excluded in the campaign audience' },
  { id: 'budget', label: '💵 Budget = the cap (campaign total or daily × end date) and an end date set' },
  { id: 'guard', label: '🛡️ Spend guard pasted, authorized and previewed (Tools → Scripts)' },
  { id: 'hourly', label: '⏰ Spend guard frequency set to Hourly' },
];
async function adsStatus(store) {
  const a = store.ads || defaultAds();
  const ticks = store.adsPrereqs || {};
  const checks = [];
  const add = (c) => checks.push({ required: true, kind: 'auto', ...c });
  add({ id: 'plan', label: '💾 Ads plan saved on /ads', ok: Boolean(store.ads && store.ads.updatedAt), detail: store.ads && store.ads.updatedAt ? `saved ${store.ads.updatedAt.slice(0, 16).replace('T', ' ')}` : 'using defaults: open /ads and save' });
  add({ id: 'cap', label: '🔒 Hard cap set, daily ≤ cap', ok: a.totalCap > 0 && a.dailyBudget <= a.totalCap, detail: `${a.totalCap} ${a.currency} total · ${a.dailyBudget}/day` });
  add({ id: 'cold', label: '🧊 Own audience excluded in the plan', ok: a.excludeOwnAudience !== false, detail: a.excludeOwnAudience !== false ? 'on' : 'off: the test mixes in people who know you' });
  add({ id: 'targeting', label: '🎯 3+ keywords and at least one country', ok: (a.keywords || []).length >= 3 && (a.countries || []).length > 0, detail: `${(a.keywords || []).length} keywords · ${(a.countries || []).join(', ') || 'no country'}` });
  if (a.format === 'infeed') add({ id: 'copy', label: '📰 In-feed headline and two lines', ok: Boolean(a.headline && a.line1 && a.line2), detail: a.headline ? 'set' : 'missing headline' });
  let video = { ok: false, detail: 'not checked' };
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(a.video)}`, { signal: AbortSignal.timeout(4000) });
    if (r.ok) { const j = await r.json(); video = { ok: true, detail: `public: “${String(j.title || '').slice(0, 80)}”` }; }
    else video = { ok: false, detail: r.status === 401 || r.status === 403 ? `YouTube refused the public lookup (HTTP ${r.status}): the video is private, or embedding is off. YouTube Studio → video → Visibility: Public, and Show more → Allow embedding` : r.status === 404 ? 'not found or private' : `HTTP ${r.status}` };
  } catch { video = { ok: null, detail: 'YouTube unreachable from this server: check by hand' }; }
  add({ id: 'video', label: '▶️ Video is public and embeddable on YouTube', ok: video.ok, detail: video.detail, required: video.ok !== null });
  for (const m of ADS_MANUAL) {
    const t = ticks[m.id];
    checks.push({ ...m, kind: 'manual', required: true, ok: Boolean(t && t.done), detail: t && t.done ? `ticked ${String(t.at || '').slice(0, 10)}` : 'not yet' });
  }
  const req = checks.filter((c) => c.required);
  return { ok: req.every((c) => c.ok), done: req.filter((c) => c.ok).length, total: req.length, campaignName: a.campaignName, checks };
}

// A Google Ads Script (Tools → Bulk actions → Scripts) that pauses the matching video campaigns once
// lifetime spend reaches the cap or today's spend passes the daily budget. Values are JSON-encoded.
function buildAdsGuardScript(a) {
  const J = JSON.stringify;
  return `/**
 * YouTube ads spend guard · ${a.campaignName}
 * Generated by the video workspace (/ads) on ${new Date().toISOString().slice(0, 10)}.
 *
 * Install: Google Ads → Tools → Bulk actions → Scripts → + New script → paste → Authorize →
 * Preview (dry run, changes nothing) → Run → set Frequency: Hourly.
 * It only ever PAUSES campaigns; it never raises a budget or enables anything.
 */
var CONFIG = {
  campaignNameContains: ${J(a.campaignName)},
  totalCap: ${J(a.totalCap)},      // ${a.currency}, lifetime spend at which campaigns pause
  dailyCap: ${J(a.dailyBudget)},   // ${a.currency}, today's spend at which campaigns pause
  alertEmail: ${J(a.alertEmail)}   // optional: who gets an email when the guard pauses something
};

function main() {
  var lifetime = 0, today = 0, matched = [];
  var iterators = [AdsApp.videoCampaigns().get()];
  for (var k = 0; k < iterators.length; k++) {
    var it = iterators[k];
    while (it.hasNext()) {
      var c = it.next();
      if (c.getName().indexOf(CONFIG.campaignNameContains) === -1) continue;
      matched.push(c);
      lifetime += c.getStatsFor('ALL_TIME').getCost();
      today += c.getStatsFor('TODAY').getCost();
    }
  }
  Logger.log('Matched ' + matched.length + ' campaign(s). Lifetime ' + lifetime.toFixed(2) + ' / ' + CONFIG.totalCap + ', today ' + today.toFixed(2) + ' / ' + CONFIG.dailyCap);
  if (!matched.length) { Logger.log('No video campaign name contains "' + CONFIG.campaignNameContains + '". Nothing to guard.'); return; }

  var reason = lifetime >= CONFIG.totalCap ? 'lifetime cap reached' : (today >= CONFIG.dailyCap ? 'daily cap reached' : '');
  if (!reason) { Logger.log('Under both caps. Nothing paused.'); return; }

  var paused = [];
  for (var i = 0; i < matched.length; i++) {
    if (matched[i].isEnabled()) { matched[i].pause(); paused.push(matched[i].getName()); }
  }
  Logger.log('Paused (' + reason + '): ' + (paused.join(', ') || 'already paused'));
  if (paused.length && CONFIG.alertEmail) {
    MailApp.sendEmail(CONFIG.alertEmail, 'YouTube ads paused: ' + reason,
      'Spend guard paused ' + paused.join(', ') + '.\\nLifetime spend: ' + lifetime.toFixed(2) + ' of ' + CONFIG.totalCap +
      '\\nToday: ' + today.toFixed(2) + ' of ' + CONFIG.dailyCap + '\\nRe-enable by hand only if you mean to spend more.');
  }
}
`;
}


// ---------- Retro (/retro, spec §6.3) ----------
// After the ad test ends: the owner records how the video did (organic + paid, read from YouTube
// Studio by hand) and what they learned. Nothing is fetched from YouTube; every number is typed in.
// The ad results come live from the saved /api/ads plan so they are never entered twice.
const RETRO_METRICS = ['views', 'watchHours', 'avgViewPct', 'avgViewSec', 'impressions', 'ctrPct', 'subscribers', 'likes', 'comments', 'shares', 'communityJoins', 'communityPosts', 'baselineViews'];
const RETRO_QUESTIONS = [
  { id: 'goal', q: '🎯 What did I set out to prove? (copy from /why)' },
  { id: 'worked', q: '✅ What worked? (with the number that shows it)' },
  { id: 'didnt', q: '❌ What did not work? (with the number that shows it)' },
  { id: 'surprise', q: '😮 What surprised me?' },
  { id: 'hook', q: '🪝 Retention: where did people leave, and why do I think so?' },
  { id: 'ads', q: '📣 What did the ad test teach me about strangers vs my own audience?' },
  { id: 'learn3d', q: '🧊 What did I learn about 3D video production?' },
  { id: 'learnAi', q: '🤖 What did I learn about making videos with AI (agents, TTS, previs)?' },
  { id: 'career', q: '🧭 Career: does this stack up? What did it add to my build-fix-adapt story?' },
  { id: 'community', q: '👥 Community: what did members say or do because of the video?' },
  { id: 'next', q: '🔬 Next experiment (one change, one metric, one date)' },
];
function defaultRetro() {
  return {
    video: '',
    publishedAt: '',
    adStart: '',
    adEnd: '',
    reviewedAt: '',
    metrics: Object.fromEntries(RETRO_METRICS.map((k) => [k, null])),
    answers: Object.fromEntries(RETRO_QUESTIONS.map((x) => [x.id, ''])),
    learnings: [],
    verdict: '', // scale | iterate | stop
    updatedAt: null,
  };
}
function sanitizeRetro(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
  const m = b.metrics || {};
  const a = b.answers || {};
  const TAGS = ['3d', 'ai', 'story', 'ads', 'career', 'community', 'process'];
  return {
    video: /^https:\/\/[\w.-]+\/\S*$/.test(String(b.video || '')) ? String(b.video).slice(0, 200) : '',
    publishedAt: date(b.publishedAt),
    adStart: date(b.adStart),
    adEnd: date(b.adEnd),
    reviewedAt: date(b.reviewedAt),
    metrics: Object.fromEntries(RETRO_METRICS.map((k) => {
      const n = Number(m[k]);
      return [k, m[k] === null || m[k] === '' || m[k] === undefined || !Number.isFinite(n) ? null : Math.max(0, Math.min(1e10, Math.round(n * 100) / 100))];
    })),
    answers: Object.fromEntries(RETRO_QUESTIONS.map((x) => [x.id, str(a[x.id], 4000)])),
    learnings: (Array.isArray(b.learnings) ? b.learnings : []).slice(0, 60).map((l) => ({
      id: l && l.id && /^[\w-]{1,40}$/.test(String(l.id)) ? String(l.id) : randomUUID().slice(0, 8),
      text: str(l && l.text, 600).trim(),
      tag: TAGS.includes(l && l.tag) ? l.tag : 'process',
      keep: Boolean(l && l.keep),
    })).filter((l) => l.text),
    verdict: ['scale', 'iterate', 'stop'].includes(b.verdict) ? b.verdict : '',
    updatedAt: new Date().toISOString(),
  };
}

// ---------- Script questions (/questions, spec §16.1) ----------
// Questions the owner asks about the current script, pinned to a scene. The page suggests starters
// from the script itself; answers are typed by the owner (or pasted back from an AI).
// ---------- Cost ledger (/cost, spec §18.1) ----------
// Five categories: ad (live from /api/ads, never typed twice), time (hours × hourly rate),
// AI generation (per-run API spend), AI subscriptions (monthly price × months × share used for this video)
// and infrastructure (hosting, storage, domains). Unknown amounts stay 0 with a [CONFIRM] note; nothing is invented.
const COST_CATS = ['time', 'aigen', 'subs', 'infra'];
const DEFAULT_OPPORTUNITY_RATE_USD = 50; // used when the ledger hourly rate is still 0, so opportunity cost is always calculated
function defaultCost() {
  const L = (cat, name, o = {}) => ({ id: randomUUID().slice(0, 8), cat, name, qty: 1, amount: 0, currency: 'USD', share: 100, status: 'estimate', note: '', ...o });
  return {
    hourlyRate: 0,
    gbpToUsd: 1.27,
    lines: [
      L('time', '🔎 Research & script', { qty: 0, note: 'Your hours [CONFIRM]' }),
      L('time', '🎞️ Storyboard & previs', { qty: 0, note: 'Your hours [CONFIRM]' }),
      L('time', '🔊 Voice, render & edit', { qty: 0, note: 'Your hours [CONFIRM]' }),
      L('time', '🚀 Publish, ads & retro', { qty: 0, note: 'Your hours [CONFIRM]' }),
      L('aigen', '🖼️ DeepInfra FLUX-1-schnell previs stills', { qty: 6, amount: 0.01, status: 'actual', note: '6 stills ≈ $0.01 each (previs.py ledger)' }),
      L('aigen', '🎧 fal.ai ElevenLabs voice-over (multilingual-v2)', { qty: 1, amount: 1.01, note: '≈10,100 chars × $0.10/1k (tools/fal/elevenlabs-vo.mjs); see manifest spentUsd [CONFIRM]' }),
      L('aigen', '🎨 fal.ai reference images', { qty: 0, amount: 0, note: 'tools/fal — enter runs [CONFIRM]' }),
      L('aigen', '💻 Local mflux + Kokoro TTS', { qty: 1, amount: 0, status: 'actual', note: 'Runs on the Mac: $0' }),
      L('subs', '🤖 Claude subscription', { qty: 1, share: 25, note: 'Monthly price [CONFIRM] · share of the month used for this video' }),
      L('subs', '🧩 Other AI tools (Canva, etc.)', { qty: 1, share: 0, note: 'Monthly price [CONFIRM]' }),
      L('infra', '🛫 Fly.io app forward-deployed-engineer', { qty: 1, amount: 0, note: 'Auto-stops when idle; check the Fly bill [CONFIRM]' }),
      L('infra', '💾 Fly volume (1 GB)', { qty: 1, amount: 0, note: '[CONFIRM] on the Fly bill' }),
      L('infra', '🐙 GitHub repo', { qty: 1, amount: 0, status: 'actual', note: 'Free plan' }),
    ],
    updatedAt: null,
  };
}

function sanitizeCost(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  const num = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 1000) / 1000)) : d; };
  return {
    hourlyRate: num(b.hourlyRate, 0, 10000, 0),
    gbpToUsd: num(b.gbpToUsd, 0.1, 10, 1.27),
    lines: (Array.isArray(b.lines) ? b.lines : []).slice(0, 200).map((l) => ({
      id: l && l.id && /^[\w-]{1,40}$/.test(String(l.id)) ? String(l.id) : randomUUID().slice(0, 8),
      cat: COST_CATS.includes(l && l.cat) ? l.cat : 'aigen',
      name: str(l && l.name, 120),
      qty: num(l && l.qty, 0, 100000, 0),
      amount: num(l && l.amount, 0, 100000, 0),
      currency: (l && l.currency) === 'GBP' ? 'GBP' : 'USD',
      share: num(l && l.share, 0, 100, 100),
      status: (l && l.status) === 'actual' ? 'actual' : 'estimate',
      note: str(l && l.note, 300),
    })).filter((l) => l.name),
    updatedAt: new Date().toISOString(),
  };
}

// ---------- Emoji dictionary (/emojis, spec §16.2) ----------
// One concept = one emoji across slides, Shorts, thumbnails and the menu (show, not tell).
function defaultEmojis() {
  const rows = [
    ['🤖', 'AI', 'any AI system or model'], ['💼', 'job', 'a job or role'], ['🧠', 'skill', 'a learnable skill'],
    ['🧬', 'trait', 'a personal trait (not trained)'], ['📈', 'growth', 'demand rising'], ['📉', 'decline', 'demand falling'],
    ['🎓', 'reskilling', 'learning a new skill'], ['🛠️', 'tool', 'a tool you use'], ['🎯', 'goal', 'an aim or target'],
    ['⚠️', 'risk', 'a job at risk'], ['🧑‍🤝‍🧑', 'people', 'humans, teams, community'], ['💸', 'money', 'pay or cost'],
    ['⏳', 'time', 'time or timeline'], ['🔎', 'research', 'a sourced fact'], ['✅', 'check', 'done / verified'],
  ];
  return { items: rows.map(([emoji, word, note], i) => ({ id: `e${i + 1}`, emoji, word, note })), updatedAt: null };
}

function sanitizeEmojis(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return {
    items: (Array.isArray(b.items) ? b.items : []).slice(0, 200).map((e) => ({
      id: e && e.id && /^[\w-]{1,40}$/.test(String(e.id)) ? String(e.id) : randomUUID().slice(0, 8),
      emoji: str(e && e.emoji, 16),
      word: str(e && e.word, 40),
      note: str(e && e.note, 200),
      ...(e && e.use === true ? { use: true } : {}), // ✅ selected to be used (v0.7.85, spec §16.2)
    })).filter((e) => e.emoji && e.word),
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeQuestions(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const now = new Date().toISOString();
  const iso = (v) => (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(v || '')) ? String(v) : now);
  return {
    items: (Array.isArray(b.items) ? b.items : []).slice(0, 300).map((q) => ({
      id: q && q.id && /^[\w-]{1,40}$/.test(String(q.id)) ? String(q.id) : randomUUID().slice(0, 8),
      scene: /^(S\d{1,3}|all)$/.test(String(q && q.scene)) ? String(q.scene) : 'all',
      kind: ['claim', 'viewer', 'story', 'honesty', 'visual', 'own'].includes(q && q.kind) ? q.kind : 'own',
      text: str(q && q.text, 800).trim(),
      answer: str(q && q.answer, 4000),
      status: ['open', 'answered', 'parked'].includes(q && q.status) ? q.status : 'open',
      createdAt: iso(q && q.createdAt),
    })).filter((q) => q.text),
    updatedAt: now,
  };
}

// Side actors (/side-actors, spec §16.18): optional secondary voices that talk alongside the main VO.
// Each actor has a name, role, Kokoro voice, look/delivery notes and lines tied to a scene and a status.
function sanitizeSideActors(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
  const id = (v) => (v && /^[\w-]{1,40}$/.test(String(v)) ? String(v) : randomUUID().slice(0, 8));
  const kinds = ['question', 'answer', 'reaction', 'line'];
  const statuses = ['idea', 'scripted', 'recorded', 'approved'];
  const actors = (Array.isArray(b.actors) ? b.actors : []).slice(0, 30).map((a) => {
    const src = a && typeof a === 'object' ? a : {};
    const voice = str(src.voice, 40);
    return {
      id: id(src.id),
      name: str(src.name, 80),
      role: str(src.role, 120),
      voice: /^[a-z]{2}_[a-z0-9]+$/.test(voice) ? voice : '',
      look: str(src.look, 1200),
      lines: (Array.isArray(src.lines) ? src.lines : []).slice(0, 60).map((l) => {
        const line = l && typeof l === 'object' ? l : {};
        const scene = String(line.scene || 'all');
        return {
          id: id(line.id),
          scene: /^(S\d{1,3}|all)$/.test(scene) ? scene : 'all',
          kind: kinds.includes(line.kind) ? line.kind : 'line',
          text: str(line.text, 1000),
          status: statuses.includes(line.status) ? line.status : 'idea',
        };
      }).filter((l) => l.text),
    };
  }).filter((a) => a.name);
  return { actors, updatedAt: new Date().toISOString() };
}

// Character & core message sanitizers (/character, /core-message, spec §16.20).
// Server-only creator data: every field is clamped, links must be http(s), and missing fields keep the seed.
function sanitizeCharacter(body) {
  const base = defaultCharacter();
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max, fallback = '') => (v === undefined || v === null ? fallback : String(v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max));
  const roles = (Array.isArray(b.roles) ? b.roles : base.roles).slice(0, 20).map((r) => ({
    period: str(r && r.period, 80),
    org: str(r && r.org, 120),
    role: str(r && r.role, 180),
    note: str(r && r.note, 600),
  })).filter((r) => r.org || r.role);
  const sources = (Array.isArray(b.sources) ? b.sources : base.sources).slice(0, 20).map((s) => {
    const url = String((s && s.url) || '');
    return {
      label: str(s && s.label, 120),
      url: /^https?:\/\//.test(url) ? url.slice(0, 500) : '',
      note: str(s && s.note, 500),
    };
  }).filter((s) => s.label && s.url);
  return {
    name: str(b.name, 120, base.name) || base.name,
    oneLiner: str(b.oneLiner, 600, base.oneLiner),
    whatHeDoes: str(b.whatHeDoes, 6000, base.whatHeDoes),
    roles,
    skills: str(b.skills, 4000, base.skills),
    talkingStyle: str(b.talkingStyle, 6000, base.talkingStyle),
    phrases: str(b.phrases, 3000, base.phrases),
    onCamera: str(b.onCamera, 4000, base.onCamera),
    doDont: str(b.doDont, 4000, base.doDont),
    sources,
    notes: str(b.notes, 4000, base.notes),
    updatedAt: new Date().toISOString(),
  };
}
function sanitizeCoreMessage(body) {
  const base = defaultCoreMessage();
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max, fallback = '') => (v === undefined || v === null ? fallback : String(v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max));
  const pillars = (Array.isArray(b.pillars) ? b.pillars : base.pillars).slice(0, 8).map((p, i) => ({
    title: str(p && p.title, 140, (base.pillars[i] && base.pillars[i].title) || ''),
    detail: str(p && p.detail, 1000, (base.pillars[i] && base.pillars[i].detail) || ''),
  })).filter((p) => p.title || p.detail);
  const sources = (Array.isArray(b.sources) ? b.sources : base.sources).slice(0, 20).map((s) => {
    const url = String((s && s.url) || '');
    return {
      label: str(s && s.label, 120),
      url: /^https?:\/\//.test(url) ? url.slice(0, 500) : '',
      note: str(s && s.note, 500),
    };
  }).filter((s) => s.label && s.url);
  return {
    sentence: str(b.sentence, 800, base.sentence),
    shortest: str(b.shortest, 200, base.shortest),
    slogan: str(b.slogan, 200, base.slogan),
    acronym: str(b.acronym, 300, base.acronym),
    meaning: str(b.meaning, 5000, base.meaning),
    pillars,
    audience: str(b.audience, 2000, base.audience),
    notThis: str(b.notThis, 3000, base.notThis),
    proof: str(b.proof, 3000, base.proof),
    sources,
    notes: str(b.notes, 4000, base.notes),
    updatedAt: new Date().toISOString(),
  };
}

function defaultKanban() {
  const now = new Date().toISOString();
  const card = (id, title, status, note = '', order = 0) => ({ id, title, status, note, order, updatedAt: now });
  return { cards: [
    card('K1', 'Rifat: confirm role list and /framework result', 'todo', 'All [CONFIRM] in S3 and S8.', 0),
    card('K2', 'Run and record the five-agent interview', 'todo', 'Note run time and cost for S4.', 1),
    card('K3', 'Re-verify the research numbers on publish day', 'todo', 'See /research sources.', 2),
    card('K4', 'Capture the /framework walkthrough', 'todo', 'One clean take.', 3),
    card('K5', 'Draw the S3/S5/S6/S7 boards', 'todo', 'Text in the layout layer, not the art.', 4),
    card('K6', 'Kokoro timing pass', 'todo', '~150 wpm, ~9:00.', 5),
    card('K7', 'Publish to YouTube + deploy + log the change', 'todo', 'After the final capture pass.', 6),
    card('K8', 'Create the workspace from the video kit', 'done', 'claude-duet spec kit, new-video.', 0),
    card('K9', 'Research page + framework + script v1', 'done', '/research, /framework, spec/FRAMEWORK.md, /script.', 1),
  ], updatedAt: now };
}

// MASTER_SPEC §27: public/data/kanban.json is the board every agent keeps in sync with the work.
// Merged by id into the saved board: columns only move forward, creator cards stay, deleted repo cards stay deleted.
const KANBAN_RANK = { todo: 0, doing: 1, done: 2 };
const KANBAN_OWNERS = ['erdem', 'claude', 'both'];
async function repoKanban() {
  try { return JSON.parse(await readFile(join(PUBLIC, 'data', 'kanban.json'), 'utf8')); } catch { return { cards: [] }; }
}
async function mergeKanban(saved) {
  const board = saved || defaultKanban();
  const repo = await repoKanban();
  const removed = new Set(board.removed || []);
  const cards = (board.cards || []).map((c) => ({ ...c }));
  const byId = new Map(cards.map((c) => [c.id, c]));
  let synced = 0;
  (repo.cards || []).forEach((r, i) => {
    if (!r || !r.id || removed.has(r.id)) return;
    const st = KANBAN_RANK[r.status] !== undefined ? r.status : 'todo';
    const meta = { source: 'repo', owner: KANBAN_OWNERS.includes(r.owner) ? r.owner : '', prs: (Array.isArray(r.prs) ? r.prs : []).map(Number).filter(Number.isFinite).slice(0, 20) };
    const have = byId.get(r.id);
    if (!have) {
      const c = { id: r.id, title: String(r.title || ''), note: String(r.note || ''), status: st, repoStatus: st, order: 1000 + i, ...meta, updatedAt: repo.updatedAt || null };
      cards.push(c); byId.set(c.id, c); synced++;
      return;
    }
    // apply the repo's column only when the repo changed it since the last sync, and only forward: a move you made stays
    if (have.repoStatus !== st && KANBAN_RANK[st] > (KANBAN_RANK[have.status] ?? 0)) { have.status = st; have.order = 1000 + i; synced++; }
    have.repoStatus = st;
    if (!have.edited) { have.title = String(r.title || have.title); have.note = String(r.note ?? have.note); }
    Object.assign(have, meta);
  });
  return { cards, removed: [...removed], updatedAt: board.updatedAt || null, repoUpdatedAt: repo.updatedAt || null, synced };
}

function defaultCanva() {
  return { file: null, notes: '', directions: {}, updatedAt: null };
}

function defaultMenu() {
  return { order: {}, favorites: ['research', 'script'], hidden: [], done: {}, states: {}, updatedAt: null }; // start of a project: research and script
}

// ---------- Producer UX state (spec §16.10): server-backed checklists, notes, layouts & shared fix queue ----------
// Every page that used to keep working notes in localStorage writes them through one of these store keys,
// so the Mac and Fly.io show the same producer state and /api/readiness can score real progress.
const RESEARCH_FACTS = [
  { id: 'foundation', label: '📄 Project foundation: Delivery Pilot / human backpropagation', anchor: '#foundation' },
  { id: 'palantir', label: '🛰️ Palantir platforms: Gotham, Foundry, AIP', anchor: '#palantir' },
  { id: 'delivery-pilots', label: '🧪 Delivery Pilots: test before deploy, spend in small increments', anchor: '#delivery-pilots' },
  { id: 'what', label: '🛠️ What FDEs do: integrate, prototype, diagnose, relay signal', anchor: '#what' },
  { id: 'mckinsey', label: '📊 McKinsey: value comes from workflow redesign', anchor: '#evidence' },
  { id: 'wef-linkedin', label: '📊 WEF 39% / LinkedIn 70% skills shift by 2030', anchor: '#evidence' },
  { id: 'pwc', label: '📊 PwC 56% AI-skills wage premium', anchor: '#evidence' },
];
const DELIVERY_FORMATS = [
  { id: 'long-short', label: 'Long short (vertical ≤60s)', minutes: 1 },
  { id: '3-minute', label: '3-minute video', minutes: 3 },
  { id: '6-minute', label: '6-minute video', minutes: 6 },
  { id: '12-minute', label: '12-minute video', minutes: 12 },
  { id: '45-minute', label: '45-minute video', minutes: 45 },
];
function defaultDelivery() {
  return { format: '6-minute', minutes: 6, label: '6-minute video', updatedAt: null };
}
function defaultResearch() {
  return { verified: {}, updatedAt: null };
}
function defaultInspiration() {
  return { notes: {}, general: '', updatedAt: null };
}
function defaultLayouts() {
  return { studio: null, storyboard: null, format: null, 'ads-runbook': null };
}
function defaultIteration() {
  return { items: [], updatedAt: null };
}
function defaultAvatar() {
  return { done: {}, updatedAt: null };
}
function defaultSideActors() {
  return { actors: [], updatedAt: null };
}
function defaultScreencaptures() {
  return { items: [], updatedAt: null };
}
// Character (/character, spec §16.20): who the presenter is and how he talks.
// Seeded from the creator's public CV, LinkedIn and GitHub profile plus his own script and delivery cues.
function defaultCharacter() {
  return {
    name: 'Rifat Erdem Sahin',
    oneLiner: 'AI engineer and DevOps/SRE contractor who makes AI work inside messy, real-world systems — and teaches people to become Delivery Pilots.',
    whatHeDoes: 'Rifat Erdem Sahin is an AI engineer and DevOps/SRE contractor with 12+ years in cloud, continuous delivery and automation. He works on the ground with teams: integrating LLMs (Claude, GPT-4, Llama) into real workflows, building RAG and anomaly-detection systems, and keeping delivery pipelines reliable and secure.\n\nHe is also a trainer and community builder. As a Pluralsight DevSecOps transformation expert and a prompt-engineering trainer, he turns hard-won delivery lessons into practical, hands-on sessions. Through Delivery Pilot he helps people use AI, build with it, fix what breaks, and keep learning as the tools change.',
    roles: [
      { period: '2024 – present', org: 'IBM', role: 'AI Engineer / Site Reliability Engineer (contract) · Critical National Infrastructure', note: 'LLM-driven SRE automation, RAG knowledge search, anomaly detection and Azure OpenAI for logs and alerts.' },
      { period: 'Apr 2023 – Mar 2024', org: 'Pluralsight', role: 'DevSecOps Transformation Expert', note: 'Guided enterprises through DevSecOps adoption with workshops, roadmaps and hands-on training.' },
      { period: '2023', org: 'Goldman Sachs / Everstone', role: 'DevOps Lead · ML Engineer (contract)', note: 'CI/CD with AI integration for a national telecom provider; predictive analytics and anomaly detection.' },
      { period: 'Dec 2015 – Oct 2016', org: 'Microsoft', role: 'Cloud Solution Architect', note: 'Drove high-priority Azure customer initiatives with the Microsoft field team.' },
      { period: '2017 – present', org: 'DevOps Engineering / Delivery Pilot', role: 'Managing Director · founder & community', note: 'Contract delivery engineering, training and the Delivery Pilot learning community.' },
      { period: 'Jan 2022 – Jan 2023', org: 'The Knowledge Academy', role: 'Instructor', note: 'DevOps and prompt-engineering training programs.' },
    ],
    skills: 'AI/ML: LLM integration (Claude, GPT-4, Llama), RAG, prompt engineering, MLOps, Python, TensorFlow, PyTorch, vector databases, Azure OpenAI, AWS Bedrock. Delivery: DevOps & CI/CD, Kubernetes, Docker, Terraform, Azure/AWS/GCP, SRE, DevSecOps, security-cleared delivery. Teaching: workshops, hands-on training, community building.',
    talkingStyle: 'Warm, plain-spoken practitioner. He sounds like a senior engineer explaining something at a whiteboard, not a keynote speaker: first person, direct, curious and honest about what did not work.\n\n• Opens with a concrete picture or a personal admission ("Picture this.", "I actually tried twice", "Look, I\'m coming from...").\n• Translates jargon with everyday analogies (a kitchen builder, a subscription that never stops, backpropagation as learning from mistakes).\n• Uses short sentences and direct address ("Stick with me.", "Here\'s the twist.", "Here\'s how I think about it.").\n• Asks rhetorical questions, then answers them in plain words ("And you know what?", "Why does that matter?").\n• Ends with a clear takeaway or a small next step, not a hype promise.\n• Honest about limits: labels numbers, admits failures, says what he does not know.',
    phrases: '"Picture this."\n"Here\'s the twist."\n"Stick with me."\n"Here\'s how I think about it."\n"Look, I\'m coming from..."\n"Honestly..."\n"And you know what?"\n"My advice? Don\'t race."\n"Build it. Fix it. Adapt."',
    onCamera: 'On camera he is a presenter, not a narrator: half smile, eyes locked on the lens, hands that explain. Delivery cues in spec/render/emotions.json give one emotion, face cue and hand cue per sentence — e.g. lean in for a question, open palm for an explanation, fist on the beat for the main point, thumb at himself for a self-mocking line. Keep the pace around 150 wpm for the script, pause before a turn, and let the viewer see the thinking.',
    doDont: '✅ Do: speak in first person; use one concrete example per idea; name the messy reality; ask the viewer a question; say what you actually built or fixed; repeat the key phrase once.\n🚫 Don\'t: hide behind jargon; promise jobs or income; invent numbers or results; read the slide; oversell AI as magic; use three ideas in one sentence.',
    sources: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/rifaterdemsahin', note: 'Headline, summary, roles, certifications and publications (public profile).' },
      { label: 'GitHub profile README', url: 'https://github.com/rifaterdemsahin', note: 'Summary, top skills, certifications and experience.' },
      { label: 'Public CV repo', url: 'https://github.com/rifaterdemsahin/cv', note: 'AI Engineer CV v17, work history and skills.' },
      { label: 'Own script & delivery cues', url: 'https://github.com/rifaterdemsahin/forward-deployed-engineer/blob/main/spec/render/emotions.json', note: 'Talking style grounded in the current script and per-sentence emotion/face/hands cues.' },
      { label: 'Core message project', url: 'https://github.com/rifaterdemsahin/core-message-delivery', note: 'R.A.I.S.E. message and Delivery Pilot language.' },
    ],
    notes: '',
    updatedAt: null,
  };
}
// Core message (/core-message, spec §16.20): one message, one shortest line, one slogan, four moves.
function defaultCoreMessage() {
  return {
    sentence: 'Rapid AI is raising skill expectations. The work now needs Delivery Pilots with courage: people who use AI, build with AI, fix AI, and adapt to the new ways of working.',
    shortest: 'AI raised the bar. Be the pilot.',
    slogan: 'Build it. Fix it. Adapt.',
    acronym: 'R.A.I.S.E. — Rapid AI Increases Skills Expectations',
    meaning: 'AI has raised the bar at work. Waiting for a course, a title or permission is too slow. Pick a real workflow, start using AI in it, build something small, fix what breaks, and let that loop teach you. The skill expectation keeps rising — so the self-learning process has to be triggered by doing, not by watching.',
    pillars: [
      { title: 'Rapid AI raises the bar', detail: 'Every new model makes what looked advanced last year feel ordinary. The expectation of what one person can deliver keeps going up.' },
      { title: 'Use AI on real work', detail: 'Start with a workflow you actually own. Use the tool, watch where it fails, and learn from the failure.' },
      { title: 'Become a Delivery Pilot', detail: 'A Delivery Pilot runs a small, bounded test in the real environment, proves value and safety, and only then asks for more time or money.' },
      { title: 'Build, fix and adapt', detail: 'Trigger your own self-learning process by building with AI and fixing it. Each fix is feedback; adapting to AI is the skill.' },
    ],
    audience: 'For anyone who feels the bar rising at work: engineers, operators, team leads, career changers and the Delivery Pilots who test AI where the real work happens.',
    notThis: 'This is not a promise of a job, a salary or a shortcut. It is not "learn one prompt and you are done". It is not about buying more tools; it is about the habit of using, building, fixing and adapting.',
    proof: 'Source: the core-message-delivery project (R.A.I.S.E. — Rapid AI Increases Skills Expectations) and the Delivery Pilot learning community. Use /research and the script for the evidence behind the message.',
    sources: [
      { label: 'Core message project', url: 'https://github.com/rifaterdemsahin/core-message-delivery', note: 'R.A.I.S.E. definition, shortest line, slogan and delivery template.' },
      { label: 'Core message site', url: 'https://core-message-delivery.fly.dev', note: 'Live message and delivery notes.' },
      { label: 'Research evidence', url: 'https://forward-deployed-engineer.fly.dev/research', note: 'Research behind the Delivery Pilot message.' },
    ],
    notes: '',
    updatedAt: null,
  };
}
function defaultPrevis() {
  return { notes: { general: '', scenes: {} }, updatedAt: null };
}
function defaultScriptNotes() {
  return { general: '', scenes: {}, updatedAt: null };
}
function defaultVoiceClone() {
  return { patches: [], notes: '', updatedAt: null };
}
function sanitizeVoiceClone(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const patches = (Array.isArray(b.patches) ? b.patches : []).slice(0, 80).map((p) => ({
    id: str(p && p.id, 32).replace(/[^\w-]/g, '') || `vc-${randomUUID().slice(0, 8)}`,
    scene: str(p && p.scene, 20).replace(/[^\w-]/g, '') || 'S1',
    sentence: str(p && p.sentence, 2500),
    startEnd: str(p && p.startEnd, 40),
    model: (p && p.model) === 'turbo' ? 'turbo' : 'hd',
    coveredBy: ['slide', 'broll', 'screen'].includes(p && p.coveredBy) ? p.coveredBy : 'slide',
    status: ['gap', 'generated', 'spliced', 'verified'].includes(p && p.status) ? p.status : 'gap',
    note: str(p && p.note, 400),
  }));
  return { patches, notes: str(b.notes, 2000), updatedAt: new Date().toISOString() };
}
function defaultDesign() {
  return {
    bigIdea: '',
    centralMetaphor: '',
    emotionalArc: '',
    patternInterrupts: '',
    jokePlan: '',
    surpriseEnding: '',
    beats: [],
    updatedAt: null,
  };
}
function defaultSubtitles() {
  return { masterRender: '', glossary: '', tracks: [], checks: {}, notes: '', updatedAt: null };
}
function sanitizeSubtitles(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const ROLES = ['master', 'target'];
  const STATUSES = ['todo', 'translating', 'qc', 'ready', 'uploaded'];
  const TOOLS = ['kokoro-master', 'llm-glossary', 'human', 'youtube-auto'];
  const tracks = (Array.isArray(b.tracks) ? b.tracks : []).slice(0, 40).map((t) => ({
    code: str(t && t.code, 16).replace(/[^\w-]/g, ''),
    name: str(t && t.name, 60),
    role: ROLES.includes(t && t.role) ? t.role : 'target',
    status: STATUSES.includes(t && t.status) ? t.status : 'todo',
    tool: TOOLS.includes(t && t.tool) ? t.tool : 'llm-glossary',
    title: str(t && t.title, 100),
    description: str(t && t.description, 1000),
    file: str(t && t.file, 160),
    qc: Boolean(t && t.qc),
    note: str(t && t.note, 600),
  }));
  const checks = {};
  if (b.checks && typeof b.checks === 'object') {
    for (const [k, v] of Object.entries(b.checks).slice(0, 30)) {
      const ck = String(k).replace(/[^\w-]/g, '').slice(0, 40);
      if (ck) checks[ck] = Boolean(v);
    }
  }
  return {
    masterRender: str(b.masterRender, 80),
    glossary: str(b.glossary, 4000),
    tracks,
    checks,
    notes: str(b.notes, 3000),
    updatedAt: new Date().toISOString(),
  };
}
function defaultMultilang() {
  return { stemChecks: {}, languages: [], notes: '', updatedAt: null };
}
function defaultQrcodes() {
  return { items: [], useUtm: false, checks: {}, notes: '', updatedAt: null };
}
function sanitizeQrcodes(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const PLACEMENTS = ['bottom-right', 'top-right', 'top-left', 'center-card', 'endcard'];
  const STATUSES = ['idea', 'ready', 'placed', 'tested'];
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map((x) => {
    const rawUrl = str(x && x.url, 220).trim();
    const url = rawUrl && !/^https?:\/\//i.test(rawUrl) ? '' : rawUrl;
    return {
      id: str(x && x.id, 36).replace(/[^\w-]/g, '') || `qr-${randomUUID().slice(0, 8)}`,
      scene: str(x && x.scene, 24).replace(/[^\w-]/g, '') || 'S1',
      label: str(x && x.label, 48),
      url,
      placement: PLACEMENTS.includes(x && x.placement) ? x.placement : 'bottom-right',
      holdSec: Math.max(3, Math.min(60, Number(x && x.holdSec) || 6)),
      timing: str(x && x.timing, 40),
      status: STATUSES.includes(x && x.status) ? x.status : 'idea',
      note: str(x && x.note, 300),
    };
  });
  const checks = {};
  if (b.checks && typeof b.checks === 'object') {
    for (const [k, v] of Object.entries(b.checks).slice(0, 20)) {
      const ck = String(k).replace(/[^\w-]/g, '').slice(0, 40);
      if (ck) checks[ck] = Boolean(v);
    }
  }
  return { items, useUtm: Boolean(b.useUtm), checks, notes: str(b.notes, 2000), updatedAt: new Date().toISOString() };
}
function sanitizeMultilang(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const TIERS = ['subtitles-only', 'pilot-dub', 'full-dub', 'skip'];
  const ENGINES = ['fish-openrouter', 'kokoro', 'heygen-openrouter', 'youtube-auto', 'human-vo'];
  const STATUSES = ['planned', 'translated', 'tts-generated', 'mixed', 'qc', 'uploaded'];
  const languages = (Array.isArray(b.languages) ? b.languages : []).slice(0, 40).map((l) => ({
    code: str(l && l.code, 16).replace(/[^\w-]/g, ''),
    name: str(l && l.name, 60),
    tier: TIERS.includes(l && l.tier) ? l.tier : 'subtitles-only',
    engine: ENGINES.includes(l && l.engine) ? l.engine : 'fish-openrouter',
    status: STATUSES.includes(l && l.status) ? l.status : 'planned',
    durationDelta: str(l && l.durationDelta, 40),
    voiceRef: str(l && l.voiceRef, 160),
    note: str(l && l.note, 600),
  }));
  const stemChecks = {};
  if (b.stemChecks && typeof b.stemChecks === 'object') {
    for (const [k, v] of Object.entries(b.stemChecks).slice(0, 20)) {
      const ck = String(k).replace(/[^\w-]/g, '').slice(0, 40);
      if (ck) stemChecks[ck] = Boolean(v);
    }
  }
  return { stemChecks, languages, notes: str(b.notes, 3000), updatedAt: new Date().toISOString() };
}
function sanitizeDesign(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
  const KINDS = ['joke', 'surprise', 'interrupt', 'callback', 'metaphor', 'tone', 'loop'];
  const STATUSES = ['idea', 'placed', 'scripted', 'tested'];
  const beats = (Array.isArray(b.beats) ? b.beats : []).slice(0, 60).map((x) => ({
    id: str(x && x.id, 32).replace(/[^\w-]/g, '') || `b-${randomUUID().slice(0, 8)}`,
    kind: KINDS.includes(x && x.kind) ? x.kind : 'joke',
    scene: str(x && x.scene, 24).replace(/[^\w-]/g, '') || 'S1',
    setup: str(x && x.setup, 800),
    payoff: str(x && x.payoff, 800),
    visualCue: str(x && x.visualCue, 400),
    status: STATUSES.includes(x && x.status) ? x.status : 'idea',
  }));
  return {
    bigIdea: str(b.bigIdea, 1200),
    centralMetaphor: str(b.centralMetaphor, 1200),
    emotionalArc: str(b.emotionalArc, 1200),
    patternInterrupts: str(b.patternInterrupts, 1200),
    jokePlan: str(b.jokePlan, 1200),
    surpriseEnding: str(b.surpriseEnding, 1200),
    beats,
    updatedAt: new Date().toISOString(),
  };
}

// ---------- Co-Producer panel + persistent E2B sandbox (MASTER_SPEC §29) ----------
// The right-hand panel on every page reads/writes the workspace through these helpers. Secrets are
// never stored in the browser or the store; the server resolves E2B_API_KEY / DEEPINFRA_API_KEY from
// its environment (local Mac: tools/coproducer/env.sh reads Key Vault). On Fly.io the routes are
// local-only unless COPRODUCER_TOKEN is set as an encrypted Fly secret.
function defaultCoproducer() {
  return {
    messages: [],
    jobs: [],
    learn: {},
    sandbox: { id: null, template: process.env.E2B_TEMPLATE || 'fde-coproducer', updatedAt: null, lastState: null },
    updatedAt: null,
  };
}

const CP_STAGE_CHECKPOINTS = {
  research: ['What makes a topic "high-pull" instead of a guess?', 'Why does every claim need a primary source and a source tag?', 'What is the difference between audience attention and competitor distraction?'],
  script: ['Why must every claim trace to research or a recording you made?', 'Why do we borrow structure from a reference video, never its lines or numbers?', 'Why is a named save different from an autosave?'],
  storyboard: ['Why decide framing and layout zones before shooting?', 'Why does one concept get exactly one emoji?', 'What makes a B-roll shot worth capturing?'],
  previs: ['Why generate a draft voiceover and animatic before recording A-roll?', 'What does a HyperFrames render actually contain (frames, captions, audio)?', 'Why review frames before watching the MP4?'],
  shoot: ['What does a green-screen key test tell you before the full shoot?', 'Why record master audio separately from the camera?', 'What is a slate and why does it help the edit?'],
  review: ['What is the difference between a P0 and a P2 fix?', 'Why must frames and render stay in sync with the script?', 'What does the critic pass look for that a human reviewer might miss?'],
  publish: ['Why is the Review PDF sign-off a hard gate before upload?', 'Why should a thumbnail and title open a curiosity gap without spoiling the answer?', 'Why run a capped cold-audience ad test instead of boosting the whole audience?'],
  retro: ['Which metric tells you whether the ad paid for itself?', 'What is the difference between paid and organic retention?', 'Why freeze the spec after the video is final?'],
};
const CP_SUBJECT_CHECKPOINTS = {
  research: [
    'In one sentence, what problem does a Forward Deployed Engineer solve that a traditional software engineer or consultant does not?',
    'Why does software fail in the customer\'s messy reality rather than in the demo?',
    'What does "human backpropagation" mean, and why is collapsing the feedback loop the core of the FDE role?',
  ],
  script: [
    'Explain the difference between a Delivery Pilot and a Forward Deployed Engineer in your own words.',
    'Why does the video argue that small increments matter for enterprise AI spending?',
    'What does "high tech meets high touch" mean for an FDE, and where does the script show it?',
  ],
  storyboard: [
    'Which scene best shows the messy enterprise reality, and what visual makes that concrete?',
    'How does the J-curve illustrate the value of small increments and the FDE\'s place on it?',
    'What is the role of the six resilient archetype badges in the closing scene?',
  ],
  previs: [
    'What are the four things an FDE does in S3 (connect the dots, try ideas fast, fix on the spot, share what they learn)?',
    'What are the five steps of the FDE loop in S4: listen, build, deploy, observe, feed back?',
    'How does the draft voiceover define the FDE role before any shooting starts?',
  ],
  shoot: [
    'Which claims in the script need a source or a recorded proof before publishing?',
    'What shot or screen capture would make "software fails in messy reality" concrete for a viewer?',
    'What would you say on camera to explain why an FDE needs both engineering and customer skills?',
  ],
  review: [
    'Check the draft: does every scene answer a viewer question about what an FDE is or does?',
    'Is the difference between Core Product Engineer, Solutions Architect, Delivery Pilot and FDE clear on screen?',
    'Does the ending give the viewer one concrete next step to learn more about Forward Deployed Engineers?',
  ],
  publish: [
    'What would make a viewer click a video about Forward Deployed Engineers without spoiling the answer?',
    'Which audience is this video for (engineers, founders, enterprise leaders), and why?',
    'What should the pinned comment ask viewers to do after watching?',
  ],
  retro: [
    'What did you learn about the FDE role that you could explain to a friend in 60 seconds?',
    'Which subject claim in the video was best supported, and which still needs proof?',
    'What would you teach differently in the next video about Forward Deployed Engineers?',
  ],
};
const CP_STAGE_ACTIONS = {
  research: 'Pick the highest-pull question and verify one primary source on /research.',
  script: 'Read the latest version aloud and resolve one open script task.',
  storyboard: 'Mark one scene\'s shot, framing and visual motif on /storyboard.',
  previs: 'Start Kokoro on :8880, generate one scene\'s VO, then render the draft.',
  shoot: 'Pass G1 on /checkpoints and record one clean take with /prompter.',
  review: 'Watch the latest render and log one P0 fix on /review.',
  publish: 'Confirm the Review PDF, then prepare the thumbnail and pinned comment.',
  retro: 'Record paid vs organic results and one learning on /retro.',
};

function e2bEnv() {
  const extra = [process.env.HOME ? join(process.env.HOME, '.local/bin') : '', '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean);
  return { ...process.env, PATH: [...extra, process.env.PATH || ''].join(':') };
}
function e2bBin() {
  const local = process.env.HOME ? join(process.env.HOME, '.local/bin', 'e2b') : '';
  return process.env.E2B_BIN || (local && existsSync(local) ? local : 'e2b');
}
const CP_SECRET_ENVS = ['DEEPINFRA_API_KEY', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'OPENAI_API_KEY', 'CODEX_API_KEY', 'GEMINI_API_KEY', 'KILO_API_KEY', 'GH_TOKEN', 'GITHUB_TOKEN', 'DEEPSEEK_API_KEY'];
// Setup page metadata only: names, vault secret names and purposes. Values are never returned.
const CP_CONFIG_ENVS = [
  { key: 'E2B_API_KEY', label: 'E2B sandbox API key', vault: 'e2b-api-key', required: true },
  { key: 'DEEPINFRA_API_KEY', label: 'DeepSeek via DeepInfra (panel chat + Kilo Code)', vault: 'deepinfra-api-key' },
  { key: 'CLAUDE_CODE_OAUTH_TOKEN', label: 'Claude Code OAuth token', vault: 'CLAUDE-CODE-OAUTH-TOKEN' },
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API key (fallback for Claude Code)', vault: 'ANTHROPIC-API-KEY', note: 'Vault value was a placeholder during setup; prefer CLAUDE_CODE_OAUTH_TOKEN.' },
  { key: 'OPENAI_API_KEY', label: 'OpenAI API key (mapped to CODEX_API_KEY in the sandbox)', vault: 'OPENAI-API-KEY' },
  { key: 'CODEX_API_KEY', label: 'Codex API key', vault: null, derivedFrom: 'OPENAI_API_KEY' },
  { key: 'GEMINI_API_KEY', label: 'Gemini API key (optional for Antigravity)', vault: 'GEMINI-API-KEY-PRIMARY' },
  { key: 'KILO_API_KEY', label: 'Kilo Code API key', vault: 'KILO-API-KEY' },
  { key: 'GH_TOKEN', label: 'GitHub CLI token (gh in the sandbox)', vault: 'github-cli-token' },
  { key: 'GITHUB_TOKEN', label: 'GitHub token', vault: null, derivedFrom: 'GH_TOKEN' },
  { key: 'DEEPSEEK_API_KEY', label: 'DeepSeek direct API key (optional)', vault: null },
  { key: 'COPRODUCER_TOKEN', label: 'Co-Producer access token (optional remote access)', vault: null },
];
function cpRedact(value) {
  let out = String(value ?? '');
  for (const k of CP_SECRET_ENVS) {
    const v = process.env[k];
    if (v && v.length > 6) out = out.split(v).join('[redacted]');
  }
  return out;
}
function coProducerAllowed(req) {
  const token = String(process.env.COPRODUCER_TOKEN || '');
  if (process.env.FLY_APP_NAME && !token) return { ok: false, localOnly: true, error: 'Co-Producer runs on the local Mac workspace only. Start the local server on your Mac.' };
  if (!token) {
    const addr = String((req.socket && req.socket.remoteAddress) || '');
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(addr);
    if (!local) return { ok: false, needsToken: true, error: 'Co-Producer is local-only; set COPRODUCER_TOKEN to allow remote access.' };
    return { ok: true };
  }
  const given = String(req.headers['x-coproducer-token'] || req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return given === token ? { ok: true } : { ok: false, needsToken: true, error: 'Co-Producer token required (send x-coproducer-token).' };
}
function coProducerGate(req, res) {
  const gate = coProducerAllowed(req);
  if (gate.ok) return true;
  send(res, gate.localOnly ? 403 : 401, { ok: false, error: gate.error, localOnly: !!gate.localOnly, needsToken: !!gate.needsToken });
  return false;
}
const CP_SENSITIVE = [
  /(^|\/)\.git(\/|$)/, /(^|\/)node_modules(\/|$)/, /(^|\/)\.fly(\/|$)/, /^data(\/|$)/,
  /(^|\/)\.env($|\.)/, /\.pem$/i, /\.key$/i, /\.p12$/i, /\.log$/i,
];
function cpSafePath(rel) {
  let p = String(rel ?? '').replace(/\\/g, '/').trim();
  if (!p || p === '.') return { rel: '', abs: ROOT };
  if (p.startsWith('/') || p.includes('\0')) return { error: 'invalid path' };
  p = p.replace(/^\.\/+/, '').replace(/\/+/g, '/').replace(/\/$/, '');
  if (p.split('/').some((s) => !s || s === '.' || s === '..')) return { error: 'invalid path' };
  if (CP_SENSITIVE.some((re) => re.test(p))) return { error: 'path is protected' };
  const abs = resolve(ROOT, p);
  if (abs !== ROOT && !abs.startsWith(ROOT + sep)) return { error: 'outside workspace' };
  return { rel: p, abs };
}
async function cpListDir(rel) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  const info = await stat(safe.abs).catch(() => null);
  if (!info || !info.isDirectory()) return { error: 'not a directory' };
  const names = (await readdir(safe.abs, { withFileTypes: true })).filter((d) => {
    const child = safe.rel ? `${safe.rel}/${d.name}` : d.name;
    return !CP_SENSITIVE.some((re) => re.test(child));
  }).sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1)).slice(0, 200);
  const entries = [];
  for (const d of names) {
    const childRel = safe.rel ? `${safe.rel}/${d.name}` : d.name;
    const s = await stat(join(safe.abs, d.name)).catch(() => null);
    entries.push({ name: d.name, path: childRel, dir: d.isDirectory(), bytes: s ? s.size : 0, at: s ? s.mtime.toISOString() : null });
  }
  return { ok: true, path: safe.rel, entries };
}
async function cpReadFile(rel) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  const info = await stat(safe.abs).catch(() => null);
  if (!info || !info.isFile()) return { error: 'not a file' };
  if (info.size > 512 * 1024) return { error: 'file is too large for the panel editor (512 KB limit)', bytes: info.size };
  const buf = await readFile(safe.abs);
  if (buf.includes(0)) return { error: 'binary file — use a media viewer', bytes: info.size };
  return { ok: true, path: safe.rel, bytes: info.size, at: info.mtime.toISOString(), content: buf.toString('utf8') };
}
async function cpWriteFile(rel, content, confirm) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  const exists = await stat(safe.abs).catch(() => null);
  if (exists && exists.isDirectory()) return { error: 'path is a directory' };
  if (exists && !confirm) return { error: 'file exists — confirm overwrite', needsConfirm: true };
  if (Buffer.byteLength(content, 'utf8') > 512 * 1024) return { error: 'content too large (512 KB limit)' };
  await mkdir(dirname(safe.abs), { recursive: true });
  await writeFile(safe.abs, content, 'utf8');
  const info = await stat(safe.abs);
  return { ok: true, path: safe.rel, created: !exists, bytes: info.size, at: info.mtime.toISOString() };
}
async function cpDeleteFile(rel, confirm) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  if (!confirm) return { error: 'confirm: true required to delete', needsConfirm: true };
  const info = await stat(safe.abs).catch(() => null);
  if (!info || !info.isFile()) return { error: 'not a file' };
  await rm(safe.abs);
  return { ok: true, path: safe.rel, deleted: true };
}
const CP_E2B_ROOT = '/home/user/forward-deployed-engineer';
const cpIsCloud = () => !!process.env.FLY_APP_NAME;
const CP_E2B_PY = `import base64, datetime, json, os, sys
base = ${JSON.stringify(CP_E2B_ROOT)}
def safe(rel):
    p = os.path.join(base, rel) if rel else base
    br = os.path.realpath(base)
    pr = os.path.realpath(p)
    if pr != br and not pr.startswith(br + os.sep):
        print(json.dumps({'error': 'outside workspace'}))
        sys.exit(0)
    return p, pr
def when(p):
    return datetime.datetime.fromtimestamp(os.path.getmtime(p), datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
`;
async function cpE2BFileCmd(store, cmd, timeout = 45000) {
  const sandboxId = store.coproducer && store.coproducer.sandbox && store.coproducer.sandbox.id;
  if (!sandboxId) return { error: 'No E2B sandbox yet — create one in the Runs tab first.' };
  if (!process.env.E2B_API_KEY) return { error: 'E2B_API_KEY is not set on this server.' };
  const r = await runCmd(e2bBin(), ['sandbox', 'exec', '-c', CP_E2B_ROOT, sandboxId, 'bash', '-lc', cmd], timeout, e2bEnv());
  if (!r.ok) return { error: cpRedact(r.error || 'sandbox file command failed'), stderr: cpRedact(r.stderr), stdout: cpRedact(r.stdout) };
  const line = String(r.stdout || '').trim().split('\n').pop() || '{}';
  try { return JSON.parse(line); } catch { return { error: 'unexpected sandbox response', stdout: cpRedact(r.stdout).slice(0, 500) }; }
}
async function cpE2BListDir(store, rel) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  const b64 = Buffer.from(safe.rel, 'utf8').toString('base64');
  const cmd = `python3 - '${b64}' <<'PY'
${CP_E2B_PY}
rel = base64.b64decode(sys.argv[1]).decode()
p, pr = safe(rel)
if not os.path.isdir(pr):
    print(json.dumps({'error': 'not a directory'}))
    sys.exit(0)
entries = []
for name in os.listdir(pr):
    fp = os.path.join(pr, name)
    try:
        st = os.stat(fp)
        entries.append({'name': name, 'dir': os.path.isdir(fp), 'bytes': st.st_size, 'at': when(fp)})
    except OSError:
        pass
print(json.dumps({'ok': True, 'path': rel, 'entries': entries}))
PY`;
  const r = await cpE2BFileCmd(store, cmd);
  if (r.error) return r;
  const entries = (r.entries || []).filter((e) => !CP_SENSITIVE.some((re) => re.test(safe.rel ? `${safe.rel}/${e.name}` : e.name)))
    .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1))
    .slice(0, 200)
    .map((e) => ({ ...e, path: safe.rel ? `${safe.rel}/${e.name}` : e.name }));
  return { ok: true, path: safe.rel, entries };
}
async function cpE2BReadFile(store, rel) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  const b64 = Buffer.from(safe.rel, 'utf8').toString('base64');
  const cmd = `python3 - '${b64}' <<'PY'
${CP_E2B_PY}
rel = base64.b64decode(sys.argv[1]).decode()
p, pr = safe(rel)
if not os.path.isfile(pr):
    print(json.dumps({'error': 'not a file'}))
    sys.exit(0)
size = os.path.getsize(pr)
if size > 512 * 1024:
    print(json.dumps({'error': 'file is too large for the panel editor (512 KB limit)', 'bytes': size}))
    sys.exit(0)
data = open(pr, 'rb').read()
if b'\\x00' in data:
    print(json.dumps({'error': 'binary file — use a media viewer', 'bytes': size}))
    sys.exit(0)
print(json.dumps({'ok': True, 'path': rel, 'bytes': size, 'at': when(pr), 'content': data.decode('utf-8', 'replace')}))
PY`;
  return cpE2BFileCmd(store, cmd);
}
async function cpE2BWriteFile(store, rel, content, confirm) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  if (Buffer.byteLength(content, 'utf8') > 512 * 1024) return { error: 'content too large (512 KB limit)' };
  const b64 = Buffer.from(safe.rel, 'utf8').toString('base64');
  const checkCmd = `python3 - '${b64}' <<'PY'
${CP_E2B_PY}
rel = base64.b64decode(sys.argv[1]).decode()
p, pr = safe(rel)
print(json.dumps({'ok': True, 'exists': os.path.exists(pr), 'dir': os.path.isdir(pr)}))
PY`;
  const chk = await cpE2BFileCmd(store, checkCmd);
  if (chk.error) return chk;
  if (chk.dir) return { error: 'path is a directory' };
  if (chk.exists && !confirm) return { error: 'file exists — confirm overwrite', needsConfirm: true };
  const b64c = Buffer.from(content, 'utf8').toString('base64');
  const cmd = `python3 - '${b64}' '${b64c}' <<'PY'
${CP_E2B_PY}
rel = base64.b64decode(sys.argv[1]).decode()
content = base64.b64decode(sys.argv[2])
p, pr = safe(rel)
if os.path.isdir(pr):
    print(json.dumps({'error': 'path is a directory'}))
    sys.exit(0)
os.makedirs(os.path.dirname(pr), exist_ok=True)
open(pr, 'wb').write(content)
print(json.dumps({'ok': True, 'path': rel, 'bytes': len(content), 'at': when(pr)}))
PY`;
  const r = await cpE2BFileCmd(store, cmd);
  if (r.error) return r;
  return { ok: true, path: safe.rel, created: !chk.exists, bytes: r.bytes, at: r.at };
}
async function cpE2BDeleteFile(store, rel, confirm) {
  const safe = cpSafePath(rel);
  if (safe.error) return { error: safe.error };
  if (!safe.rel) return { error: 'file path required' };
  if (!confirm) return { error: 'confirm: true required to delete', needsConfirm: true };
  const b64 = Buffer.from(safe.rel, 'utf8').toString('base64');
  const cmd = `python3 - '${b64}' <<'PY'
${CP_E2B_PY}
rel = base64.b64decode(sys.argv[1]).decode()
p, pr = safe(rel)
if not os.path.isfile(pr):
    print(json.dumps({'error': 'not a file'}))
    sys.exit(0)
os.remove(pr)
print(json.dumps({'ok': True, 'path': rel, 'deleted': True}))
PY`;
  return cpE2BFileCmd(store, cmd);
}
async function cpFilesList(store, rel) { return cpIsCloud() ? cpE2BListDir(store, rel) : cpListDir(rel); }
async function cpFilesRead(store, rel) { return cpIsCloud() ? cpE2BReadFile(store, rel) : cpReadFile(rel); }
async function cpFilesWrite(store, rel, content, confirm) { return cpIsCloud() ? cpE2BWriteFile(store, rel, content, confirm) : cpWriteFile(rel, content, confirm); }
async function cpFilesDelete(store, rel, confirm) { return cpIsCloud() ? cpE2BDeleteFile(store, rel, confirm) : cpDeleteFile(rel, confirm); }
let cpSandboxCache = { at: 0, value: null };
async function cpSandboxStatus(store, force = false) {
  const template = process.env.E2B_TEMPLATE || 'fde-coproducer';
  const id = (store && store.coproducer && store.coproducer.sandbox && store.coproducer.sandbox.id) || null;
  const keySet = !!process.env.E2B_API_KEY;
  if (!force && cpSandboxCache.value && Date.now() - cpSandboxCache.at < 15000) return { ...cpSandboxCache.value, sandboxId: id, template, running: id ? (cpSandboxCache.value.sandboxes || []).includes(id) : false };
  let cli = false, templates = [], sandboxes = [], error = null;
  if (keySet) {
    const env = e2bEnv();
    const t = await runCmd(e2bBin(), ['template', 'list'], 15000, env);
    cli = t.ok || /Private|Public/i.test(t.stdout + t.stderr);
    if (t.ok) templates = t.stdout.split('\n').map((l) => l.match(/^\s*(?:Private|Public)\s+(\S+)\s+(\S+)/)).filter(Boolean).map((m) => ({ id: m[1], name: m[2] }));
    const s = await runCmd(e2bBin(), ['sandbox', 'list', '-f', 'json'], 15000, env);
    if (s.ok) {
      try {
        const j = JSON.parse(s.stdout);
        const arr = Array.isArray(j) ? j : (j.sandboxes || j.data || []);
        sandboxes = arr.map((x) => String(x.sandboxID || x.sandboxId || x.id || '')).filter(Boolean);
      } catch { sandboxes = s.stdout.split('\n').map((l) => (l.match(/^(sbx_[a-z0-9]+|[a-z0-9]{15,})\b/i) || [])[1]).filter(Boolean); }
    }
    if (!t.ok && t.error) error = t.error;
  }
  const value = { cli, keySet, template, templates, sandboxes, running: id ? sandboxes.includes(id) : false, sandboxId: id, error };
  cpSandboxCache = { at: Date.now(), value };
  return value;
}
async function cpCreateSandbox(store, opts = {}) {
  if (!process.env.E2B_API_KEY) return { error: 'E2B_API_KEY is not set. Run: source tools/coproducer/env.sh' };
  const tpl = /^[\w-]{2,60}$/.test(String(opts.template || '')) ? String(opts.template) : (process.env.E2B_TEMPLATE || 'fde-coproducer');
  const secs = Math.max(300, Math.min(86400, Number(opts.timeout) || 3600));
  const before = await cpSandboxStatus(store, true);
  // Keys are NOT passed at create time (they do not persist into `sandbox exec`); cpExec injects
  // them per command with `-e` from the local server environment and redacts them from errors.
  const args = ['sandbox', 'create', '--detach', '--timeout', String(secs), '--lifecycle.ontimeout', 'pause', '--lifecycle.autoresume', tpl];
  const r = await runCmd(e2bBin(), args, 120000, e2bEnv());
  if (!r.ok) return { error: cpRedact(r.error || 'sandbox create failed'), stderr: cpRedact(r.stderr), stdout: cpRedact(r.stdout) };
  let id = (r.stdout.match(/\b(?:sbx_)?[a-z0-9]{20,22}\b/i) || [])[0] || '';
  if (!id) {
    const after = await cpSandboxStatus(store, true);
    id = (after.sandboxes || []).find((x) => !(before.sandboxes || []).includes(x)) || '';
  }
  if (!id) return { error: 'sandbox created but its ID was not found in the CLI output', stdout: cpRedact(r.stdout) };
  store.coproducer.sandbox = { id, template: tpl, timeout: secs, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lastState: 'running' };
  cpSandboxCache = { at: 0, value: null };
  return { ok: true, sandboxId: id, template: tpl, stdout: cpRedact(r.stdout) };
}
async function cpSandboxAction(store, action, body = {}) {
  const cp = store.coproducer;
  const id = cp.sandbox && cp.sandbox.id;
  if (action === 'create') return cpCreateSandbox(store, body);
  if (action === 'status') return { status: await cpSandboxStatus(store, true) };
  if (!id) return { error: 'No sandbox yet — create one first.' };
  if (!process.env.E2B_API_KEY) return { error: 'E2B_API_KEY is not set. Run: source tools/coproducer/env.sh' };
  if (action === 'kill' && body.confirm !== true) return { error: 'confirm: true required to kill the sandbox', needsConfirm: true };
  let args;
  if (action === 'snapshot') {
    args = ['sandbox', 'snapshot', 'create', id];
    const nm = String(body.name || '').replace(/[^\w.-]/g, '').slice(0, 40);
    if (nm) args.push('-n', nm);
  } else if (['resume', 'pause', 'kill'].includes(action)) args = ['sandbox', action, id];
  else return { error: 'unknown action (create, status, resume, pause, kill, snapshot)' };
  const r = await runCmd(e2bBin(), args, action === 'snapshot' ? 180000 : 60000, e2bEnv());
  if (!r.ok) return { error: cpRedact(r.error || `e2b sandbox ${action} failed`), stderr: cpRedact(r.stderr), stdout: cpRedact(r.stdout) };
  if (action === 'kill') cp.sandbox = { ...cp.sandbox, id: null, lastState: 'killed', updatedAt: new Date().toISOString() };
  else cp.sandbox = { ...cp.sandbox, lastState: action === 'snapshot' ? 'snapshotted' : action === 'resume' ? 'running' : action === 'pause' ? 'paused' : cp.sandbox.lastState, updatedAt: new Date().toISOString() };
  cpSandboxCache = { at: 0, value: null };
  return { ok: true, sandboxId: cp.sandbox.id, action, stdout: cpRedact(r.stdout) };
}
async function cpExec(store, opts = {}) {
  const sandboxId = store.coproducer.sandbox && store.coproducer.sandbox.id;
  if (!sandboxId) return { error: 'No E2B sandbox yet — create one in the Runs tab first.' };
  if (!process.env.E2B_API_KEY) return { error: 'E2B_API_KEY is not set. Run: source tools/coproducer/env.sh' };
  const command = String(opts.cmd || '').trim();
  if (!command || command.length > 4000) return { error: 'command required (max 4000 chars)' };
  const dir = String(opts.cwd || '/home/user/forward-deployed-engineer').replace(/[^\w./-]/g, '') || '/home/user/forward-deployed-engineer';
  const secs = Math.max(5, Math.min(300, Number(opts.timeout) || 120));
  const args = ['sandbox', 'exec', '-c', dir];
  for (const k of CP_SECRET_ENVS) {
    let v = process.env[k];
    if (!v && k === 'CODEX_API_KEY') v = process.env.OPENAI_API_KEY;
    if (!v && k === 'GITHUB_TOKEN') v = process.env.GH_TOKEN;
    if (v) args.push('-e', `${k}=${v}`);
  }
  args.push(sandboxId, 'bash', '-lc', command);
  const r = await runCmd(e2bBin(), args, secs * 1000, e2bEnv());
  const job = { id: randomUUID().slice(0, 8), cmd: command, cwd: dir, sandboxId, ok: r.ok, stdout: cpRedact(r.stdout), stderr: cpRedact(r.stderr), error: cpRedact(r.error), at: new Date().toISOString() };
  store.coproducer.jobs = [job, ...(store.coproducer.jobs || [])].slice(0, 40);
  return { ok: r.ok, job };
}
function cpLearn(store, stageId) {
  const saved = (store.coproducer && store.coproducer.learn) || {};
  const item = (question, id, track) => ({
    id, stage: stageId, track, question,
    answer: (saved[id] && saved[id].answer) || '',
    done: !!(saved[id] && saved[id].done),
    updatedAt: (saved[id] && saved[id].updatedAt) || null,
  });
  const subject = (CP_SUBJECT_CHECKPOINTS[stageId] || CP_SUBJECT_CHECKPOINTS.script).map((q, i) => item(q, `subject:${stageId}:${i}`, 'subject'));
  const production = (CP_STAGE_CHECKPOINTS[stageId] || CP_STAGE_CHECKPOINTS.script).map((q, i) => item(q, `${stageId}:${i}`, 'production'));
  return [...subject, ...production];
}
// UX-25: turn data-URL review images into files under DATA_DIR/review-images/<render>/ and keep only their URL.
async function storeReviewImages(render, imgs) {
  const out = [];
  for (const im of (Array.isArray(imgs) ? imgs : []).slice(0, 8)) {
    if (!im || typeof im !== 'object') continue;
    const name = String(im.name || 'review-image.jpg').slice(0, 120);
    let src = String(im.data || im.src || '');
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(src);
    if (m) {
      const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
      if (!buf.length || buf.length > 700 * 1024) continue;
      const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
      const file = `${randomUUID()}.${ext}`;
      await mkdir(join(REVIEW_IMG_DIR, render), { recursive: true });
      await writeFile(join(REVIEW_IMG_DIR, render, file), buf);
      src = `/api/review-image?render=${encodeURIComponent(render)}&file=${file}`;
    } else if (!/^\/api\/review-image\?render=[\w.%-]+&file=[\w-]+\.(jpg|png|webp)$/.test(src)) continue;
    const item = { data: src, src, name };
    if (im.cap) item.cap = String(im.cap).slice(0, 300);
    if (Number.isFinite(Number(im.w))) item.w = Number(im.w);
    if (Number.isFinite(Number(im.h))) item.h = Number(im.h);
    out.push(item);
  }
  return out;
}
// UX-22: Co-Producer Learn answers rolled up into a maturity score (subject % / production % / per stage).
function cpLearnRollup(store) {
  const saved = (store.coproducer && store.coproducer.learn) || {};
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  let sDone = 0, sTot = 0, pDone = 0, pTot = 0;
  const stages = Object.keys(CP_STAGE_CHECKPOINTS).map((st) => {
    const subj = (CP_SUBJECT_CHECKPOINTS[st] || []).map((_, i) => `subject:${st}:${i}`);
    const prod = (CP_STAGE_CHECKPOINTS[st] || []).map((_, i) => `${st}:${i}`);
    const done = (ids) => ids.filter((id) => saved[id] && saved[id].done).length;
    const sd = done(subj), pd = done(prod);
    sDone += sd; sTot += subj.length; pDone += pd; pTot += prod.length;
    return { stage: st, subjectDone: sd, subjectTotal: subj.length, productionDone: pd, productionTotal: prod.length, pct: pct(sd + pd, subj.length + prod.length) };
  });
  return { subjectPct: pct(sDone, sTot), productionPct: pct(pDone, pTot), overallPct: pct(sDone + pDone, sTot + pTot), subjectDone: sDone, subjectTotal: sTot, productionDone: pDone, productionTotal: pTot, stages };
}
// UX-23: the chosen delivery format sets the script length target (150 words per minute).
function deliveryTarget(store, words) {
  const d = normalizeDelivery(store.delivery || defaultDelivery());
  const wpm = 150;
  const targetWords = Math.round(d.minutes * wpm);
  const w = Math.max(0, Number(words) || 0);
  const ratio = targetWords ? w / targetWords : 0;
  const state = !w ? 'empty' : (ratio > 1.35 || ratio < 0.65) ? 'red' : (ratio > 1.15 || ratio < 0.85) ? 'amber' : 'green';
  const diff = w - targetWords;
  const advice = !w ? 'No script yet: write the first version on /script.'
    : state === 'green' ? `On target for a ${d.label}.`
    : diff > 0 ? `About ${diff} words too long for a ${d.label}: cut, or pick a longer format.`
    : `About ${-diff} words short of a ${d.label}: add, or pick a shorter format.`;
  return { format: d.format, label: d.label, minutes: d.minutes, wpm, targetWords, words: w, minutesNow: Math.round((w / wpm) * 10) / 10, ratio: Math.round(ratio * 100) / 100, diff, state, advice };
}
async function uxAuditSeed() {
  return readFile(join(PUBLIC, 'data', 'ux-audit.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ items: [] }));
}
// UX-21: open audit items for the Co-Producer Stage tab (selected first).
async function uxAuditOpenItems(store) {
  const seed = await uxAuditSeed();
  const sel = (store.uxAudit && store.uxAudit.selections) || {};
  return (seed.items || [])
    .filter((it) => it && it.status !== 'done' && !['done', 'skipped'].includes((sel[it.id] || {}).status))
    .map((it) => ({ id: it.id, title: it.title, page: it.page, fix: it.fix, priority: it.priority, round: it.round || 1, status: (sel[it.id] || {}).status || 'open', note: (sel[it.id] || {}).note || '' }))
    .sort((a, b) => (a.status === 'selected' ? 0 : 1) - (b.status === 'selected' ? 0 : 1))
    .slice(0, 12);
}
// UX-29: audit item ⇄ kanban card sync by auditId (forward-only: done wins on both sides).
function auditIdOfCard(c) {
  if (c && /^UX-\d{1,3}$/.test(c.auditId || '')) return c.auditId;
  const m = /^UX_UX(\d{1,3})$/.exec((c && c.id) || '');
  return m ? `UX-${m[1]}` : null;
}
function syncAuditKanban(store, seedItems) {
  store.uxAudit = store.uxAudit || defaultUxAudit();
  const sel = store.uxAudit.selections = store.uxAudit.selections || {};
  const ids = new Set((seedItems || []).map((i) => i && i.id));
  const cards = (store.kanban && Array.isArray(store.kanban.cards)) ? store.kanban.cards : [];
  const now = new Date().toISOString();
  let changed = 0;
  for (const c of cards) {
    const aid = auditIdOfCard(c);
    if (!aid || !ids.has(aid)) continue;
    if (c.auditId !== aid) { c.auditId = aid; changed++; }
    const cur = sel[aid] || {};
    if (c.status === 'done' && cur.status !== 'done') { sel[aid] = { status: 'done', note: String(cur.note || ''), updatedAt: now }; changed++; }
    else if (cur.status === 'done' && c.status !== 'done') { c.status = 'done'; c.updatedAt = now; changed++; }
  }
  if (changed) store.uxAudit.updatedAt = now;
  return changed;
}
// /maturity: video production maturity matrix (seed public/data/maturity.json, live evidence from readiness).
const MATURITY_LEVELS = ['Ad hoc', 'Repeatable', 'Defined', 'Managed', 'Optimised'];
const scoreToLevel = (s) => (s < 20 ? 1 : s < 40 ? 2 : s < 60 ? 3 : s < 80 ? 4 : 5);
async function maturityView(store) {
  const seed = await readFile(join(PUBLIC, 'data', 'maturity.json'), 'utf8').then((x) => JSON.parse(x)).catch(() => ({ dimensions: [] }));
  const ready = await pageReadiness(store);
  const byKey = new Map((ready.pages || []).map((p) => [p.key, p]));
  const learn = cpLearnRollup(store);
  const ux = await uxAuditSeed();
  const uxSel = (store.uxAudit && store.uxAudit.selections) || {};
  const uxItems = ux.items || [];
  const uxDone = uxItems.filter((it) => it.status === 'done' || (uxSel[it.id] || {}).status === 'done').length;
  const m = { ...defaultMaturity(), ...(store.maturity || {}) };
  const dims = (seed.dimensions || []).map((d) => {
    const evidence = [];
    (d.signals || []).forEach((k) => { const p = byKey.get(k); if (p) evidence.push({ key: k, title: p.title, href: p.href, score: p.score, next: p.next }); });
    if (d.special === 'learn') evidence.push({ key: 'coproducer-learn', title: '🤝 Co-Producer Learn (subject + production)', href: '/coproducer', score: learn.overallPct, next: `Answer Learn checkpoints in the Co-Producer panel (${learn.subjectDone}/${learn.subjectTotal} subject, ${learn.productionDone}/${learn.productionTotal} production).` });
    if (d.special === 'audit') evidence.push({ key: 'ux-audit-rounds', title: '🧭 UX audit items closed', href: '/ux-audit', score: uxItems.length ? Math.round((uxDone / uxItems.length) * 100) : 0, next: `${uxDone}/${uxItems.length} audit items closed; finish the open round on /ux-audit.` });
    const score = evidence.length ? Math.round(evidence.reduce((n, e) => n + (Number(e.score) || 0), 0) / evidence.length) : null;
    const auto = score === null ? null : scoreToLevel(score);
    const self = m.levels[d.id] || null;
    const est = (d.estimate && d.estimate.level) || auto || 1;
    const weakest = evidence.slice().sort((a, b) => a.score - b.score)[0] || null;
    return { ...d, auto: { level: auto, score }, self, level: self && self.level ? self.level : est, evidence, liveNext: weakest ? weakest.next : '' };
  });
  const avg = (arr) => (arr.length ? Math.round((arr.reduce((n, x) => n + x, 0) / arr.length) * 10) / 10 : 0);
  const ctxAvg = (seed.contexts || []).map((c) => { const ds = dims.filter((d) => d.context === c.id); return { ...c, level: avg(ds.map((d) => d.level)), estimate: avg(ds.map((d) => (d.estimate && d.estimate.level) || 1)), count: ds.length }; });
  return {
    levelNames: MATURITY_LEVELS,
    levelHelp: seed.levelHelp || [],
    feedback: seed.feedback || null,
    analysis: seed.analysis || null,
    contexts: ctxAvg,
    dimensions: dims,
    overall: { estimate: avg(dims.map((d) => (d.estimate && d.estimate.level) || 1)), live: avg(dims.filter((d) => d.auto.level).map((d) => d.auto.level)), current: avg(dims.map((d) => d.level)), self: avg(dims.filter((d) => d.self && d.self.level).map((d) => d.self.level)), rated: dims.filter((d) => d.self && d.self.level).length },
    learn,
    snapshots: (m.snapshots || []).slice(-24),
    updatedAt: m.updatedAt || null,
    generatedAt: new Date().toISOString(),
  };
}
async function cpWorkflowSummary(store) {
  const wf = await workflowView(store);
  const current = wf.stages.find((s) => s.id === wf.current) || wf.stages[0] || null;
  const latest = store.ours && store.ours.versions && store.ours.versions.length ? store.ours.versions[store.ours.versions.length - 1] : null;
  const board = await mergeKanban(store.kanban);
  const openCards = (board.cards || []).filter((c) => c.status !== 'done').slice(0, 12).map((c) => ({ id: c.id, title: c.title, status: c.status, owner: c.owner || '', note: c.note || '' }));
  return {
    current: wf.current,
    stage: current ? { id: current.id, name: current.name, emoji: current.emoji, page: current.page, goal: current.goal, doneWhen: current.doneWhen, status: current.status, progress: current.progress, total: current.tasks.length, nextTask: wf.next } : null,
    stages: wf.stages.map((s) => ({ id: s.id, name: s.name, emoji: s.emoji, status: s.status, progress: s.progress, total: s.tasks.length })),
    next: wf.next, note: wf.note || '',
    script: latest ? { label: latest.label, scenes: latest.scenes.length, words: latest.scenes.reduce((n, s) => n + countWords(s.vo), 0) } : null,
    openCards,
  };
}
function cpFallbackReply(summary) {
  const st = summary.stage || {};
  const next = summary.next ? `${summary.next.t}${summary.next.page ? ` (${summary.next.page})` : ''}` : 'all stage tasks are done — move to the next stage.';
  const subject = (CP_SUBJECT_CHECKPOINTS[st.id] || CP_SUBJECT_CHECKPOINTS.script)[0];
  const production = (CP_STAGE_CHECKPOINTS[st.id] || CP_STAGE_CHECKPOINTS.script)[0];
  const action = CP_STAGE_ACTIONS[st.id] || 'Refresh the stage and pick the smallest next task.';
  return `🤝 Current stage: ${st.emoji || ''} ${st.name || summary.current} (${st.progress ?? 0}/${st.total ?? 0} tasks done).\n\nNext task: ${next}\n\nTry now: ${action}\n\nSelf-learning checkpoints — pick your track:\n🎯 Subject (Forward Deployed Engineer): ${subject}\n🎬 Video production: ${production}\n\n(DeepInfra key is not set in this shell, so this reply came from the local producer logic. Run "source tools/coproducer/env.sh" before "npm start" to use DeepSeek.)`;
}
async function cpReply(store, summary, text, opts = {}) {
  const key = process.env.DEEPINFRA_API_KEY;
  const model = process.env.COPRODUCER_MODEL || 'deepseek-ai/DeepSeek-V4.1-Flash-1214';
  if (key) {
    const sys = opts.test
      ? 'You are a connectivity self-test. Reply with exactly: OK'
      : `You are the Co-Producer for the "Forward Deployed Engineer" video workspace (a static site + JSON API).
The video subject is Forward Deployed Engineers (FDEs): software fails in the customer's messy reality; FDEs embed with customers, integrate legacy systems, try ideas fast, fix problems on the spot and share what they learn; they run a five-step loop (listen, build, deploy, observe, feed back) as "human backpropagation"; Delivery Pilots test small bounded increments while FDEs ship live production code; the closing scene covers the AI-age context (workflow redesign, 56% wage premium, six resilient archetypes). The creator is learning BOTH the subject (Forward Deployed Engineer) and video production.
Be proactive, concise (at most 180 words), and concrete. Always: (1) confirm the current stage, (2) name the single next task, (3) suggest one self-learning checkpoint — offer either a subject question about FDEs or a video-production question, whichever fits, (4) ask before destructive deletes or overwrites. Never invent facts, numbers or results; keep [CONFIRM]/[PROOF] markers. Never ask for or print secrets. You can propose file edits and E2B commands, but only the panel's APIs execute them.
Workspace state: ${JSON.stringify(summary).slice(0, 3000)}`;
    try {
      const history = opts.test
        ? [{ role: 'user', content: 'Reply with exactly: OK' }]
        : (store.coproducer.messages || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text || '').slice(0, 4000) }));
      const r = await fetch('https://api.deepinfra.com/v1/openai/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, ...history], temperature: 0.4, max_tokens: 600 }),
        signal: AbortSignal.timeout(45000),
      });
      if (r.ok) {
        const j = await r.json();
        const reply = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').trim().slice(0, 6000);
        if (reply) return { text: reply, provider: `deepinfra:${model}` };
      }
    } catch { /* fall through to the local reply */ }
  }
  return { text: cpFallbackReply(summary), provider: 'local' };
}
function cpSetup(store, sandbox) {
  const has = (k) => !!process.env[k];
  const env = {};
  for (const e of CP_CONFIG_ENVS) {
    const derivedSet = e.derivedFrom ? has(e.derivedFrom) : false;
    env[e.key] = {
      set: has(e.key),
      effective: has(e.key) || derivedSet,
      label: e.label,
      vault: e.vault || null,
      derivedFrom: e.derivedFrom || null,
      required: !!e.required,
      note: e.note || '',
    };
  }
  const model = process.env.COPRODUCER_MODEL || 'deepseek-ai/DeepSeek-V4.1-Flash-1214';
  const tpl = sandbox.template || process.env.E2B_TEMPLATE || 'fde-coproducer';
  const sbxId = sandbox.sandboxId || null;
  const templateFound = (sandbox.templates || []).some((t) => t.name === tpl);
  const check = (id, label, ok, required, detail, fix, extra = {}) => ({ id, label, ok: !!ok, required, detail, fix, ...extra });
  const checks = [
    check('e2b-cli', 'E2B CLI', sandbox.cli, true,
      sandbox.cli ? 'e2b CLI is reachable' : 'e2b CLI not found in PATH',
      'npm install -g @e2b/cli'),
    check('e2b-key', 'E2B API key', sandbox.keySet, true,
      sandbox.keySet ? 'E2B_API_KEY is set (value hidden)' : 'E2B_API_KEY is not set in this server shell',
      'source tools/coproducer/env.sh'),
    check('template', `E2B template ${tpl}`, templateFound, true,
      templateFound ? `template ${tpl} found` : `template ${tpl} not found in the E2B template list`,
      `e2b template create ${tpl} -p . -d e2b/e2b.Dockerfile --cpu-count 2 --memory-mb 4096`),
    check('sandbox', 'Running sandbox', sandbox.running, true,
      sbxId ? `sandbox ${sbxId} is ${sandbox.running ? 'running' : 'not running (paused or gone)'}` : 'no sandbox id saved in the store yet',
      sbxId ? `e2b sandbox resume ${sbxId}` : `e2b sandbox create --detach --timeout 3600 --lifecycle.ontimeout pause --lifecycle.autoresume ${tpl}`),
    check('deepinfra', 'DeepSeek chat (DeepInfra)', has('DEEPINFRA_API_KEY'), false,
      has('DEEPINFRA_API_KEY') ? `DEEPINFRA_API_KEY set · model ${model}` : 'DEEPINFRA_API_KEY missing — panel chat falls back to local producer logic',
      'source tools/coproducer/env.sh'),
    check('claude', 'Claude Code credential', env.CLAUDE_CODE_OAUTH_TOKEN.effective, false,
      env.CLAUDE_CODE_OAUTH_TOKEN.effective ? 'CLAUDE_CODE_OAUTH_TOKEN / ANTHROPIC_API_KEY set' : 'no Claude credential in this shell',
      'source tools/coproducer/env.sh'),
    check('codex', 'Codex credential', env.CODEX_API_KEY.effective, false,
      env.CODEX_API_KEY.effective ? 'OPENAI_API_KEY / CODEX_API_KEY set' : 'no OpenAI or Codex key in this shell',
      'source tools/coproducer/env.sh'),
    check('kilo', 'Kilo Code credential', env.DEEPINFRA_API_KEY.effective || env.KILO_API_KEY.effective, false,
      env.DEEPINFRA_API_KEY.effective || env.KILO_API_KEY.effective ? 'DeepInfra / Kilo key set' : 'no DeepInfra or Kilo key in this shell',
      'source tools/coproducer/env.sh'),
    check('github', 'GitHub CLI token', env.GH_TOKEN.effective, false,
      env.GH_TOKEN.effective ? 'GH_TOKEN / GITHUB_TOKEN set' : 'no GitHub token in this shell (gh in the sandbox needs one)',
      'source tools/coproducer/env.sh'),
    check('antigravity', 'Antigravity CLI OAuth', false, false,
      'OAuth-only: one-time Google login inside the sandbox is not verifiable from the local server',
      `e2b sandbox exec -c /home/user/forward-deployed-engineer ${sbxId || '<sandbox-id>'} agy login --no-browser`, { manual: true }),
    check('files', 'File backend', cpIsCloud() ? sandbox.running : true, false,
      cpIsCloud() ? (sandbox.running ? 'Fly: file read/list/write/delete run inside the E2B sandbox' : 'Fly: E2B sandbox needed for file access') : 'Local Mac: workspace files',
      'Create or resume the sandbox in Runs'),
    check('local-gate', 'Access gate', true, false,
      has('COPRODUCER_TOKEN') ? 'COPRODUCER_TOKEN is set: cloud/remote access requires x-coproducer-token' : 'COPRODUCER_TOKEN not set: loopback only; Fly returns 403 localOnly',
      'Optional: set COPRODUCER_TOKEN before npm start to allow remote access'),
  ];
  const missing = checks.filter((c) => !c.ok).map((c) => ({ id: c.id, label: c.label, required: c.required, manual: !!c.manual, detail: c.detail, fix: c.fix }));
  return {
    config: {
      localOnly: !has('COPRODUCER_TOKEN'),
      tokenSet: has('COPRODUCER_TOKEN'),
      cloud: cpIsCloud(),
      fileMode: cpIsCloud() ? 'e2b' : 'local',
      model,
      template: tpl,
      e2bBin: e2bBin(),
      node: process.version,
      vault: process.env.FDE_KV || 'dp-kv-deliverypilot',
      env,
    },
    checks,
    missing,
    summary: {
      requiredOk: checks.filter((c) => c.required && c.ok).length,
      requiredTotal: checks.filter((c) => c.required).length,
      optionalOk: checks.filter((c) => !c.required && c.ok).length,
      optionalTotal: checks.filter((c) => !c.required).length,
    },
  };
}
async function cpState(store) {
  const summary = await cpWorkflowSummary(store);
  const sandbox = await cpSandboxStatus(store);
  const setup = cpSetup(store, sandbox);
  return {
    ok: true,
    ...summary,
    sandbox,
    config: setup.config,
    checks: setup.checks,
    missing: setup.missing,
    setupSummary: setup.summary,
    learn: cpLearn(store, summary.current),
    learnRollup: cpLearnRollup(store),
    audit: await uxAuditOpenItems(store),
    messages: (store.coproducer.messages || []).slice(-40),
    jobs: (store.coproducer.jobs || []).slice(0, 10),
    updatedAt: store.coproducer.updatedAt || null,
  };
}
const countWords = (t) => ((t || '').match(/\b[\w’'-]+\b/g) || []).length;
const cleanText = (v, max = 4000) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, max);
function cleanKeyMap(obj, maxKeys = 200, maxLen = 4000) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj).slice(0, maxKeys)) {
    const key = String(k).replace(/[^\w.-]/g, '').slice(0, 60);
    if (!key) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) out[key] = { ...v };
    else if (String(v ?? '').trim()) out[key] = cleanText(v, maxLen);
  }
  return out;
}
function normalizeDelivery(d) {
  const b = d && typeof d === 'object' ? d : {};
  const preset = DELIVERY_FORMATS.find((f) => f.id === b.format) || DELIVERY_FORMATS.find((f) => f.id === defaultDelivery().format);
  return { format: preset.id, minutes: preset.minutes, label: preset.label, updatedAt: b.updatedAt || null };
}
function cleanDelivery(body) {
  return { ...normalizeDelivery(body), updatedAt: new Date().toISOString() };
}
async function readGenerations() {
  return readFile(join(PUBLIC, 'data', 'generations.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ items: [], totalCostUsd: 0 }));
}

// One cost calculation for /cost, /retro, /workflow and the Business Health scoreboard.
// Includes the five ledger categories, ad spend, AI asset costs from the generations ledger and an
// opportunity-cost estimate that grows with the live script length.
async function costSummary(store) {
  const cost = store.cost || defaultCost();
  const ads = store.ads || defaultAds();
  const gbp = Number(cost.gbpToUsd) || 1.27;
  const toUsd = (amt, cur) => (cur === 'GBP' ? amt * gbp : amt);
  const adSpent = ads.results && ads.results.spend !== null && ads.results.spend !== undefined ? Number(ads.results.spend) : Number(ads.totalCap || 0);
  const totals = { ad: Math.round(toUsd(adSpent, ads.currency) * 100) / 100, time: 0, aigen: 0, subs: 0, infra: 0, assets: 0 };
  let confirmLines = 0;
  const ledgerRate = Number(cost.hourlyRate) || 0;
  const effectiveRate = ledgerRate > 0 ? ledgerRate : DEFAULT_OPPORTUNITY_RATE_USD;
  let loggedHours = 0;
  const ledger = (cost.lines || []).map((l) => {
    let usd = 0;
    if (l.cat === 'time') { loggedHours += Number(l.qty) || 0; usd = (Number(l.qty) || 0) * effectiveRate; }
    else {
      const base = toUsd((Number(l.qty) || 0) * (Number(l.amount) || 0), l.currency);
      usd = l.cat === 'subs' ? base * (Number(l.share) || 0) / 100 : base;
    }
    if (['time', 'aigen', 'subs', 'infra'].includes(l.cat)) totals[l.cat] += usd;
    if (/\[CONFIRM\]/i.test(l.note || '')) confirmLines++;
    return { ...l, usd: Math.round(usd * 100) / 100, source: 'ledger' };
  });
  const gens = await readGenerations();
  const genItems = Array.isArray(gens.items) ? gens.items : [];
  const assetLines = genItems.filter((g) => Number(g.costUsd) > 0).map((g) => {
    const usd = Math.round((Number(g.costUsd) || 0) * 100) / 100;
    totals.assets += usd;
    return { id: `gen-${String(g.id || 'asset').replace(/[^\w.-]/g, '').slice(0, 24)}`, cat: 'aigen', name: `🎨 ${g.kind || 'asset'} · ${g.id || 'generation'}`, qty: 1, amount: usd, currency: 'USD', share: 100, status: 'actual', note: `from /generations${g.model ? ` · ${g.model}` : ''}`, usd, source: 'generations' };
  });
  const latest = store.ours && store.ours.versions && store.ours.versions.length ? store.ours.versions[store.ours.versions.length - 1] : null;
  const words = latest ? latest.scenes.reduce((n, s) => n + countWords(s.vo), 0) : 0;
  const scriptMinutes = Math.round((words / 150) * 10) / 10;
  const estimatedHours = Math.round((scriptMinutes / 60 * 6 + 0.5) * 10) / 10; // 6 production hours per finished minute + 0.5 h setup
  const hourlyRate = effectiveRate;
  const uncoveredHours = Math.max(0, Math.round((estimatedHours - loggedHours) * 10) / 10);
  const opportunityCostUsd = Math.round(uncoveredHours * hourlyRate * 100) / 100;
  const ledgerTotal = Math.round((totals.ad + totals.time + totals.aigen + totals.subs + totals.infra) * 100) / 100;
  const totalUsd = Math.round((ledgerTotal + totals.assets + opportunityCostUsd) * 100) / 100;
  return {
    cost, ads,
    ledger, assetLines,
    totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v * 100) / 100])),
    ledgerTotalUsd: ledgerTotal,
    assetTotalUsd: Math.round(totals.assets * 100) / 100,
    totalUsd,
    confirmLines,
    script: { label: latest ? latest.label : 'none', scenes: latest ? latest.scenes.length : 0, words, minutes: scriptMinutes },
    opportunity: { hourlyRate, rateSource: ledgerRate > 0 ? 'ledger' : 'default', estimatedHours, loggedHours, uncoveredHours, opportunityCostUsd, basis: '6 production hours per finished minute + 0.5 h setup, scaled from the live script word count' },
  };
}

async function businessHealth(store) {
  const why = store.why || defaultWhy();
  const cs = await costSummary(store);
  const adsReady = await adsStatus(store);
  const retro = store.retro || defaultRetro();
  const filled = Object.values(retro.answers || {}).filter((v) => String(v || '').trim()).length;
  const delivery = normalizeDelivery(store.delivery || defaultDelivery());
  return {
    why: { planned: whyTotal(why.criteria, 'planned'), actual: whyTotal(why.criteria, 'actual'), question: why.question || '', video: why.video || '' },
    cost: { totalUsd: cs.totalUsd, ledgerTotalUsd: cs.ledgerTotalUsd, assetTotalUsd: cs.assetTotalUsd, opportunityCostUsd: cs.opportunity.opportunityCostUsd, estimatedHours: cs.opportunity.estimatedHours, hourlyRate: cs.opportunity.hourlyRate, totals: cs.totals, confirmLines: cs.confirmLines, currency: 'USD' },
    ads: { ok: !!adsReady.ok, passed: (adsReady.checks || []).filter((c) => c.ok).length, total: (adsReady.checks || []).length, cap: cs.ads.totalCap, currency: cs.ads.currency, checks: adsReady.checks || [] },
    retro: { verdict: retro.verdict || '', filled, totalQuestions: RETRO_QUESTIONS.length, updatedAt: retro.updatedAt || null },
    script: cs.script,
    delivery,
    target: deliveryTarget(store, (cs.script || {}).words),
    learn: cpLearnRollup(store),
    generatedAt: new Date().toISOString(),
  };
}

// Live Launch Readiness shared by /videos, /short and /pinned-comment (MASTER_SPEC §6.6).
async function launchReadiness(store) {
  const renders = await rendersStatus();
  const latestRender = (renders.renders || []).find((r) => r.id === renders.current) || (renders.renders || [])[0] || null;
  const sigs = Object.values(store.reviewSignoff || {}).filter((x) => x && x.confirmed).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const reviewOk = sigs.length > 0;
  const latestSig = sigs[0] || null;
  const azure = store.azureRelease || store.azureBackup || null;
  const azureOk = !!(azure && (azure.ok || azure.status === 'ok' || azure.url || azure.blob || azure.savedAt));
  const shortsIdx = await readFile(join(PUBLIC, 'video/shorts/index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ shorts: [] }));
  const shorts = Array.isArray(shortsIdx.shorts) ? shortsIdx.shorts : [];
  const shortOk = shorts.length > 0;
  const pinned = store.pinnedComments || {};
  const pinnedItems = Array.isArray(pinned.items) ? pinned.items : [];
  const pinnedOk = pinnedItems.length > 0 && pinnedItems.every((it) => it && it.pinned && String(it.text || '').trim());
  const ads = store.ads || defaultAds();
  const adsCapOk = Number(ads.totalCap) > 0 && Number(ads.dailyBudget) > 0;
  const g3 = store.lessons && store.lessons.checks ? store.lessons.checks : {};
  const checks = [
    { id: 'review-pdf', label: '🖨️ Review PDF signed', ok: reviewOk, detail: latestSig ? `${latestSig.render} confirmed by ${latestSig.by || 'creator'}` : 'Confirm the Review PDF on /frames or /checkpoints', href: '/frames' },
    { id: 'azure-backup', label: '☁️ Azure backup saved', ok: azureOk, detail: azureOk ? 'Release archived to Azure Storage' : 'Run the Azure backup from /checkpoints', href: '/checkpoints' },
    { id: 'short-cut', label: '📱 Short cut', ok: shortOk, detail: shortOk ? `${shorts.length} Short(s) built` : 'Build a Short on /short', href: '/short' },
    { id: 'pinned-comment', label: '📌 Pinned comment ready', ok: pinnedOk, detail: pinnedOk ? `${pinnedItems.length} comment(s) pinned` : 'Prepare and pin comments on /pinned-comment', href: '/pinned-comment' },
    { id: 'ad-cap', label: '📣 Ad cap set', ok: adsCapOk, detail: adsCapOk ? `${ads.totalCap} ${ads.currency} cap · ${ads.dailyBudget}/day` : 'Set the hard cap on /ads', href: '/ads' },
    { id: 'g3-pdf', label: '🚦 G3 PDF checkpoint', ok: !!(g3['g3-pdf'] || reviewOk), detail: g3['g3-pdf'] ? 'G3 PDF gate ticked' : 'Ticks with the Review PDF sign-off', href: '/checkpoints' },
    { id: 'g3-short-packaging', label: '🚦 G3 Short packaging', ok: !!g3['g3-short-packaging'], detail: g3['g3-short-packaging'] ? 'Short packaging gate ticked' : 'Tick on /checkpoints', href: '/checkpoints' },
    { id: 'g3-pinned-comment', label: '🚦 G3 pinned comment', ok: !!(g3['g3-pinned-comment'] || pinnedOk), detail: g3['g3-pinned-comment'] ? 'G3 pinned-comment gate ticked' : 'Ticks when every comment is pinned', href: '/checkpoints' },
  ];
  const passed = checks.filter((c) => c.ok).length;
  return { ok: passed === checks.length, passed, total: checks.length, latestRender: latestRender ? { id: latestRender.id, file: latestRender.animated?.url || latestRender.draft?.url || `/video/renders/${latestRender.id}.mp4` } : null, checks, generatedAt: new Date().toISOString() };
}

// Real per-page readiness (MASTER_SPEC §16.9): replaces the hardcoded percentages that used to live in
// public/assets/critic.js. Every score is computed from saved producer state, and every gap is live.
async function pageReadiness(store) {
  const latest = store.ours && store.ours.versions && store.ours.versions.length ? store.ours.versions[store.ours.versions.length - 1] : null;
  const scenes = latest ? latest.scenes : [];
  const words = scenes.reduce((n, s) => n + countWords(s.vo), 0);
  const gaps = scenes.reduce((n, sc) => n + (Object.values(sc).join(' ').match(GAP_RE) || []).length, 0);
  const why = store.why || defaultWhy();
  const whyPlanned = whyTotal(why.criteria, 'planned');
  const cs = await costSummary(store);
  const adsReady = await adsStatus(store);
  const launch = await launchReadiness(store);
  const wf = await workflowView(store);
  const research = { ...defaultResearch(), ...(store.research || {}) };
  const verifiedCount = RESEARCH_FACTS.filter((f) => research.verified && research.verified[f.id] && (research.verified[f.id] === true || research.verified[f.id].ok)).length;
  const insp = { ...defaultInspiration(), ...(store.inspiration || {}) };
  const inspNotes = Object.values(insp.notes || {}).filter((v) => String(v || '').trim()).length + (String(insp.general || '').trim() ? 1 : 0);
  const okr = store.okr || {};
  const okrProgress = okr.progress || {};
  const okrTicks = Object.values(okrProgress.ticks || {}).filter(Boolean).length;
  const strategy = store.strategy || defaultStrategy();
  const stratItems = strategy.items || [];
  const stratApproved = stratItems.filter((x) => x.status === 'approved').length;
  const shotState = store.shotlist || {};
  const shotDone = Object.values(shotState).filter((x) => x && ['good', 'shot'].includes(x.status)).length;
  const shotTotal = Math.max(1, scenes.length);
  const previs = { ...defaultPrevis(), ...(store.previs || {}) };
  const previsManifest = await readFile(join(PUBLIC, 'previs', 'manifest.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ frames: [] }));
  const previsFrames = Array.isArray(previsManifest.frames) ? previsManifest.frames : [];
  const previsReady = previsFrames.filter((f) => f.source && f.source !== 'pending').length;
  const avatar = { ...defaultAvatar(), ...(store.avatar || {}) };
  const avatarDone = Object.keys(avatar.done || {}).filter((k) => avatar.done[k]).length;
  const layouts = { ...defaultLayouts(), ...(store.layouts || {}) };
  const iteration = { ...defaultIteration(), ...(store.iteration || {}) };
  const iterItems = Array.isArray(iteration.items) ? iteration.items : [];
  const iterOpen = iterItems.filter((x) => x.status !== 'done').length;
  const feedback = Array.isArray(store.pageFeedback) ? store.pageFeedback : [];
  const fbOpen = feedback.filter((x) => x.status === 'open').length;
  const renders = await rendersStatus();
  const renderList = renders.renders || [];
  const framesIdx = await readFile(join(PUBLIC, 'video', 'frames', 'index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ versions: [] }));
  const framesVersions = Array.isArray(framesIdx.versions) ? framesIdx.versions : [];
  const gens = await readGenerations();
  const genItems = Array.isArray(gens.items) ? gens.items : [];
  const kanban = await mergeKanban(store.kanban);
  const kbCards = kanban.cards || [];
  const kbDone = kbCards.filter((c) => c.status === 'done').length;
  const lessons = store.lessons || { checks: {}, inbox: [], notes: {} };
  const lessonsInbox = (lessons.inbox || []).filter((x) => !x.done).length;
  const retro = store.retro || defaultRetro();
  const retroFilled = Object.values(retro.answers || {}).filter((v) => String(v || '').trim()).length;
  const pinned = store.pinnedComments || {};
  const pinnedItems = Array.isArray(pinned.items) ? pinned.items : [];
  const pinnedDone = pinnedItems.filter((x) => x && x.pinned).length;
  const shortIdx = await readFile(join(PUBLIC, 'video/shorts/index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ shorts: [] }));
  const shortList = Array.isArray(shortIdx.shorts) ? shortIdx.shorts : [];
  const layoutsRaw = store.layouts || {};
  const runbook = layoutsRaw['ads-runbook'] || {};
  const runbookTicks = Object.values(runbook.ticks || runbook || {}).filter(Boolean).length;
  const scriptGapsScore = gaps ? Math.max(10, 70 - Math.min(60, gaps * 10)) : 100;
  const latestAutosave = !!(latest && latest.autosave);
  const scriptScore = Math.round(Math.min(100, (latest ? 55 : 0) + scriptGapsScore * 0.35 + (latestAutosave ? 0 : 10) + (scenes.length ? 5 : 0)));
  const compAtt = await readFile(join(PUBLIC, 'data', 'competitor-attention.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ distractionPoints: [] }));
  const dPoints = compAtt.distractionPoints || [];
  const scriptText = scenes.map((s) => `${s.id} ${s.name} ${s.vo} ${s.onscreen}`).join(' ').toLowerCase();
  const answered = dPoints.filter((p) => {
    const ids = [...String(p.ourCounter || '').matchAll(/\bS\d+\b/g)].map((m) => m[0]);
    if (ids.length) return ids.some((id) => scenes.some((s) => s.id === id));
    return String(p.ourCounter || '').split(/\s+/).some((w) => w.length > 5 && scriptText.includes(w.toLowerCase().replace(/[^\w]/g, '')));
  }).length;
  const strategyScore = stratItems.length ? Math.round((stratApproved / stratItems.length) * 100) : 0;
  const okrScore = okrProgress.total ? Math.min(100, Math.round((okrTicks / Math.max(1, okrProgress.total)) * 80 + (okrProgress.rounds ? 20 : 0))) : 0;
  const researchScore = Math.round((verifiedCount / RESEARCH_FACTS.length) * 100);
  const competitorScore = dPoints.length ? Math.round((answered / dPoints.length) * 100) : 0;
  const inspirationScore = inspNotes ? Math.min(100, 55 + inspNotes * 10) : 10;
  const shotlistScore = Object.keys(shotState).length ? Math.min(100, 50 + Math.round((shotDone / shotTotal) * 50)) : 25;
  const previsScore = previsFrames.length ? Math.round((previsReady / previsFrames.length) * 80 + (Object.values(previs.notes.scenes || {}).some((v) => String(v || '').trim()) ? 20 : 0)) : 0;
  const avatarScore = avatarDone ? Math.min(100, 60 + avatarDone * 5) : 45; // optional, not a blocker
  const layoutsSaved = (k) => !!(layouts[k] && Object.keys(layouts[k] || {}).length);
  const designScore = scenes.length ? (layoutsSaved('format') ? 100 : 75) : 25;
  const reviewScore = iterItems.length ? Math.round((iterItems.filter((x) => x.status === 'done').length / iterItems.length) * 100) : (fbOpen ? 35 : 15);
  const criticScore = iterItems.length ? reviewScore : 30;
  const costScore = cs.totalUsd > 0 && cs.confirmLines === 0 ? 100 : cs.totalUsd > 0 ? 70 : 25;
  const launchScore = launch.total ? Math.round((launch.passed / launch.total) * 100) : 0;
  const adsScore = adsReady.checks && adsReady.checks.length ? Math.round(((adsReady.checks || []).filter((c) => c.ok).length / adsReady.checks.length) * 100) : 0;
  const retroScore = retroFilled ? Math.min(100, Math.round((retroFilled / RETRO_QUESTIONS.length) * 80 + (retro.verdict ? 20 : 0))) : 10;
  const base = (key, title, href, score, strengths, gapsList, next) => ({ key, title, href, score: Math.max(0, Math.min(100, Math.round(score))), readiness: score >= 85 ? 'Ready' : score >= 50 ? 'In Review' : 'Waiting', strengths, gaps: gapsList.filter(Boolean), next });
  const notesData = await readFile(join(PUBLIC, 'data', 'notes.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ docs: [] }));
  const pages = [
    base('index', '🏠 About', '/', launchScore ? Math.min(100, 60 + Math.round(launchScore * 0.4)) : 60, 'Premise, live business health and the current workflow stage.', ['Business health waits for the why score and cost ledger'], 'Fill the why score and cost ledger to raise the business health score.'),
    base('research', '🔎 Research', '/research', researchScore, 'Primary sources mapped to the script; checkboxes save verified-today status on the server.', [`${verifiedCount}/${RESEARCH_FACTS.length} facts verified today`], 'Tick every fact you re-checked on /research.'),
    base('questions', '❔ Questions', '/questions', 75, 'Questions, infographics and the live script in three columns.', ['Answers are typed or pasted back'], 'Ask 10 questions and paste answers back.'),
    base('inspiration', '💡 Inspiration', '/inspiration', inspirationScore, 'Reference analysis (topic, spirit, visual style, talking style, animations) and rival beats beside your notes; notes and direction save on the server.', [inspNotes ? '' : 'No inspiration notes saved yet'], 'Analyse the reference and write notes on /inspiration.'),
    base('competitor', '🆚 Competitor', '/competitor', competitorScore, 'Audience attention map with live script lines beside D1–D7.', [`${answered}/${dPoints.length} distraction points answered in the latest script`], 'Make sure every D1–D7 counter-argument is in the latest script.'),
    base('framework', '💎 Value Proposition', '/framework', 80, 'Audience segments linked straight into /why and /ads targeting.', ['Audience links are in place'], 'Pick a viewer type and carry it into /why and /ads.'),
    (() => { const mv = mediaView(store); const n = mv.summary.count; return base('media', '📼 Media', '/media', !n ? 50 : (mv.summary.linked === n ? 90 : 70) - (mv.azure.configured ? 0 : 10), `${n} file(s), ${mv.summary.linked} linked to the script, ${mv.summary.inAzure} in Azure.`, [n && mv.summary.linked < n ? `${n - mv.summary.linked} file(s) not linked to a script line` : '', mv.azure.configured ? '' : 'Azure Storage SAS not set on this server'], n ? 'Link each file to the script lines it belongs to.' : 'Upload the footage, audio and docs for this video.'); })(),
    (() => { const av = artifactsView(store); const n = av.summary.count; return base('artifacts', '🖼️ Artifact images', '/artifacts', !av.azure.configured ? 40 : n ? (av.summary.inAzure === n ? 95 : 60) : 70, `${n} image(s), ${av.summary.inAzure} saved in Azure.`, [av.azure.configured ? '' : 'Azure Storage SAS not set on this server', n && av.summary.inAzure < n ? `${n - av.summary.inAzure} not in Azure yet` : ''], av.azure.configured ? 'Upload research images and retry any that missed Azure.' : 'Set AZURE_ARTIFACTS_SAS_URL (see /artifacts).'); })(),
    base('script', '✍️ Script', '/script', scriptScore, `${scenes.length} scenes · ${words} words · ${latest ? latest.label : 'no version'}`, [gaps ? `${gaps} [CONFIRM]/[PROOF] markers` : '', latestAutosave ? 'Latest version is an autosave: save a named version' : ''], 'Resolve markers and save a named version.'),
    base('screenplay', '🎞️ Screenplay', '/script?view=play', scriptScore, 'Screenplay view reads the latest script and server-saved notes.', [], 'Save the latest script version.'),
    base('why', '❓ Why', '/why', whyPlanned ? Math.min(100, whyPlanned) : 15, `Planned score ${whyPlanned ?? '–'}/100.`, [whyPlanned >= 80 ? '' : 'Planned score below 80'], 'Score the planned column to 80+.'),
    base('shotlist', '🎥 Shotlist', '/shotlist', shotlistScore, 'Starter shotlist created from the live script with reference notes saved on the server.', [shotDone ? '' : 'No shot marked good yet'], 'Mark shots and save reference notes on /shotlist.'),
    base('strategy', '✳️ Strategy', '/strategy', strategyScore, `${stratApproved}/${stratItems.length} strategy items approved.`, [stratApproved === stratItems.length && stratItems.length ? '' : 'Approve all strategy items'], 'Approve all items to auto-tick the workflow.'),
    base('okr', '🎯 OKRs', '/okr', okrScore, 'Forward Deployed Engineer OKRs with server-saved ticks, rounds and notes.', [okrTicks ? '' : 'No OKR ticks saved yet'], 'Tick progress on /okr.'),
    base('design', '🎨 Design', '/design', (() => { const dz = { ...defaultDesign(), ...(store.design || {}) }; const f = ['bigIdea', 'centralMetaphor', 'jokePlan', 'surpriseEnding'].filter((k) => String(dz[k] || '').trim()).length; return Math.min(100, Math.max(designScore, 50 + f * 10 + Math.min(10, (dz.beats || []).length * 3))); })(), 'Abstract novelty studio (jokes, twists, surprise ending) + live script & theme palette.', [layoutsSaved('format') ? '' : 'Format sketches not saved yet'], 'Plan novelty beats on /design or save a format sketch on /format.'),
    (() => { const a = (store.layouts && store.layouts.animations) || null; const n = a && a.beats ? Object.values(a.beats).filter((b) => b && b.selected).length : 0; return base('animations', '💫 Animations', '/animations', n ? 90 : 60, n ? `${n} animation(s) selected to use.` : 'No animations selected yet.', [n ? '' : 'Creator has not selected animations yet'], 'Pick styles and select an animation for each graphic.'); })(),
    base('emojis', '😀 Emojis', '/emojis', 80, 'Emoji dictionary and consistency check.', [], 'Agree the dictionary and resolve clashes.'),
    (() => { const l = (store.layouts && store.layouts['lower-thirds']) || null; const n = l && l.selected ? Object.values(l.selected).filter(Boolean).length : 0; return base('lower-thirds', '🏷️ Lower thirds', '/lower-thirds', n ? 90 : 60, n ? `${n} lower third(s) selected to use.` : 'AI suggestions only; none selected yet.', [n ? '' : 'Creator has not selected lower thirds yet'], 'Select the lower thirds to use and fill in every [CONFIRM].'); })(),
    (() => { const l = (store.layouts && store.layouts.sponsors) || null; const st = l && l.status ? Object.values(l.status) : []; const n = st.filter((v) => ['shortlist', 'contacted', 'talking', 'signed'].includes(v)).length; return base('sponsors', '🤝 Sponsors', '/sponsors', n ? 90 : 60, n ? `${n} sponsor(s) shortlisted or in talks.` : 'AI suggestions only; nothing shortlisted yet.', [n ? '' : 'Creator has not shortlisted a sponsor yet'], 'Score the sponsor ideas and shortlist the ones that fit.'); })(),
    (() => { const l = (store.layouts && store.layouts.sound) || null; const n = l && l.selected ? Object.values(l.selected).filter(Boolean).length : 0; return base('sound', '🎵 Sound & music', '/sound', n ? 90 : 60, n ? `${n} music/sound effect cue(s) selected to use.` : 'AI fit scores only; nothing selected yet.', [n ? '' : 'Creator has not selected music or sound effects yet'], 'Listen, score and select the music beds and effects to use.'); })(),
    (() => { const g = (store.layouts && store.layouts.graphics) || null; const n = g && g.verdicts ? Object.keys(g.verdicts).length : 0; return base('graphics', '🖌️ Graphics fit', '/graphics', n ? 90 : 60, n ? `${n} graphic type(s) picked by the creator.` : 'AI suggestions only; no picks yet.', [n ? '' : 'Creator has not picked the graphic types yet'], 'Pick use / try / skip for each graphic type.'); })(),
    base('canva', '📄 Canva', '/canva', store.canva && store.canva.file ? 85 : 40, 'Canva direction board and stage deck.', [store.canva && store.canva.file ? '' : 'No Canva PDF imported yet'], 'Import the Canva PDF on /canva.'),
    base('prompter', '🎙️ Prompter', '/prompter', latest ? 90 : 30, 'Always reads the latest script version.', [], 'Save a script version.'),
    base('production', '🎬 Production', '/production', Object.keys((store.production || {}).scenes || {}).length ? 75 : 35, 'Shoot-day takes and gear state on the server.', ['Record takes on shoot day'], 'Record the shoot-day checklist.'),
    base('studio', '🟩 Studio', '/studio', layoutsSaved('studio') ? 90 : 50, 'Optional room layout backed up to the server.', ['Studio is optional, not used in every video'], 'Save the studio layout if this video uses the green screen.'),
    base('storyboard', '🎞️ Storyboard', '/storyboard', layoutsSaved('storyboard') ? 90 : 55, 'Storyboard reads the live script; notes save on the server.', [layoutsSaved('storyboard') ? '' : 'No storyboard notes saved yet'], 'Add notes on /storyboard.'),
    base('broll', '🎞️ B-roll', '/broll', shotlistScore, 'Counts come from the live script and shotlist.', [shotDone ? '' : 'B-roll not marked ready'], 'Mark B-roll shots on /shotlist.'),
    base('previs', '🎬 Previs', '/previs', previsScore, 'Previs manifest with server-saved notes.', [`${previsReady}/${previsFrames.length} frames sourced`], 'Source previs frames and add notes on /previs.'),
    base('format', '🖼️ Format', '/format', layoutsSaved('format') ? 90 : 55, 'Format sketches save to the server automatically.', [layoutsSaved('format') ? '' : 'No format sketches saved yet'], 'Draw or note a format sketch on /format.'),
    base('avatar', '🧑‍🎤 Avatar', '/avatar', avatarScore, 'Optional talking-presenter clips; checkmarks sync to /generations.', ['Avatar is optional, not required for every video'], 'Mark good takes if you use an avatar.'),
    (() => { const vc = { ...defaultVoiceClone(), ...(store.voiceClone || {}) }; const n = vc.patches.length; const done = vc.patches.filter((p) => p.status === 'spliced' || p.status === 'verified').length; return base('voice-clone', '🗣️ Voice clone', '/voice-clone', n ? Math.min(100, 55 + Math.round((done / Math.max(1, n)) * 45)) : 80, n ? `${n} audio gap patch(es) · ${done} spliced/verified.` : 'Optional fix-only audio patch log (no gaps logged).', ['For fixes only — never voice a whole video'], 'Log unrecorded/cut-off A-roll lines if re-recording is impossible.'); })(),
    (() => { const sb = { ...defaultSubtitles(), ...(store.subtitles || {}) }; const n = sb.tracks.length; const done = sb.tracks.filter((t) => t.status === 'ready' || t.status === 'uploaded').length; return base('subtitles', '🌐 Subtitles', '/subtitles', n ? Math.min(100, 45 + Math.round((done / Math.max(1, n)) * 55)) : 40, n ? `${n} language track(s) · ${done} ready/uploaded.` : 'Multi-language YouTube CC plan not started yet.', [n ? '' : 'Add target languages on /subtitles'], 'Export master English .srt, lock glossary, translate and upload to YouTube Studio.'); })(),
    (() => { const ml = { ...defaultMultilang(), ...(store.multilang || {}) }; const n = ml.languages.length; const done = ml.languages.filter((l) => ['mixed', 'qc', 'uploaded'].includes(l.status)).length; return base('multilang', '🌍 Multi-lang video', '/multilang', n ? Math.min(100, 55 + Math.round((done / Math.max(1, n)) * 45)) : 65, n ? `${n} language dub plan(s) · ${done} mixed/uploaded.` : 'Optional YouTube Multi-Language Audio (MLA) dubbing plan.', ['Optional — ship subtitles first, then dub winners'], 'Export clean voice + bed stems and pilot dub winning languages.'); })(),
    (() => { const qr = { ...defaultQrcodes(), ...(store.qrcodes || {}) }; const n = qr.items.length; const done = qr.items.filter((x) => x.status === 'placed' || x.status === 'tested').length; return base('qrcodes', '📱 QR codes', '/qrcodes', n ? Math.min(100, 50 + Math.round((done / Math.max(1, n)) * 50)) : 45, n ? `${n} scene QR link(s) · ${done} placed/tested.` : 'No scene QR codes prepared yet.', [n ? '' : 'Prepare scene QR links on /qrcodes'], 'Generate SVG/PNG QR codes for key scenes and verify on a real phone.'); })(),
    (() => { const sa = { ...defaultSideActors(), ...(store.sideActors || {}) }; const actors = Array.isArray(sa.actors) ? sa.actors : []; const lines = actors.reduce((n, a) => n + ((a.lines || []).length), 0); const done = actors.reduce((n, a) => n + (a.lines || []).filter((l) => l && ['recorded', 'approved'].includes(l.status)).length, 0); return base('side-actors', '🗣️ Side actors', '/side-actors', lines ? Math.min(100, 60 + Math.round((done / Math.max(1, lines)) * 30) + Math.min(10, actors.length * 2)) : 45, lines ? `${actors.length} actor(s) · ${lines} line(s) · ${done} recorded/approved.` : 'Optional side actors: none added yet.', ['Side actors are optional, not required for every video'], 'Add side-actor lines if the video uses them.'); })(),
    (() => { const sc = { ...defaultScreencaptures(), ...(store.screencaptures || {}) }; const items = Array.isArray(sc.items) ? sc.items : []; const linked = items.filter((x) => x && (x.links || []).length).length; return base('screencaptures', '🖥️ Screen captures', '/screencaptures', items.length ? Math.min(100, 55 + Math.round((linked / Math.max(1, items.length)) * 35) + Math.min(10, items.length)) : 45, items.length ? `${items.length} capture(s) · ${linked} linked to the script.` : 'Optional screen captures: none added yet.', ['Screen captures are optional, not required for every video'], 'Upload screen captures and link them to the script if the video uses them.'); })(),
    (() => { const ch = { ...defaultCharacter(), ...(store.character || {}) }; const filled = ['oneLiner', 'whatHeDoes', 'talkingStyle', 'onCamera'].filter((k) => String(ch[k] || '').trim()).length; return base('character', '🧑‍💼 Character', '/character', Math.min(100, 50 + filled * 12), filled ? `${filled}/4 character sections filled.` : 'Character not defined yet.', [filled < 4 ? 'Fill the character sections' : ''], 'Define who Rifat Erdem Sahin is and how he talks.'); })(),
    (() => { const cm = { ...defaultCoreMessage(), ...(store.coreMessage || {}) }; const filled = ['sentence', 'shortest', 'slogan', 'acronym', 'meaning'].filter((k) => String(cm[k] || '').trim()).length; return base('core-message', '✈️ Core message', '/core-message', Math.min(100, 45 + filled * 11), filled ? `${filled}/5 core-message lines filled.` : 'Core message not defined yet.', [filled < 5 ? 'Fill the core-message lines' : ''], 'Write the one-sentence message, shortest line and slogan.'); })(),
    base('frames', '🖼️ Frames', '/frames', framesVersions.length ? 85 : renderList.length ? 50 : 25, 'Frame-by-frame review with extract commands when empty.', [framesVersions.length ? '' : renderList.length ? 'Frames not extracted yet' : 'No render yet'], 'Extract frames from the latest MP4 on /frames.'),
    base('generations', '✨ Generations', '/generations', genItems.length ? 85 : 45, 'Asset ledger including finished avatar clips.', [genItems.length ? '' : 'No generations logged yet'], 'Log generated assets in public/data/generations.json.'),
    base('review', '📝 Review', '/review', reviewScore, 'Review notes feed the shared server fix queue.', [`${iterOpen} open fix item(s)`], 'Add notes and mark fixes done in the shared queue.'),
    base('master-assets', '🎬 Master asset review', '/master-assets', 80, '73 timeline segments with Keep/Cut feedback, global edit directives and a copyable prompt export.', [], 'Seek the master, write Keep/Cut notes and copy the feedback prompt.'),
    base('render', '🎬 Render', '/render', renderList.length ? 85 : 25, 'Render status list.', [renderList.length ? '' : 'No render yet'], 'Run a draft render.'),
    base('player', '▶️ Player', '/player', renderList.length ? 85 : 25, 'Downloads the latest render from the live render list.', [renderList.length ? '' : 'No render yet'], 'Render the video.'),
    base('critic', '🎭 Critic & EDL', '/critic', criticScore, 'Critic fixes feed the shared server fix queue.', [`${iterOpen} open fix item(s)`], 'Resolve critic fixes in the shared queue.'),
    base('recommendations', '💡 Recommendations', '/recommendations', criticScore, 'Shows the same shared server fix queue as /review and /critic.', [`${iterOpen} open fix item(s)`], 'Resolve the shared fix queue.'),
    base('ai-studio-feedback', '🤖 AI Studio', '/ai-studio-feedback', latest ? 75 : 30, 'Reads the live script version and scene count.', [], 'Save a script version.'),
    base('animatic-render', '🎞️ Animatic render', '/animatic-render', renderList.length ? 70 : 25, 'Animatic render page.', [], 'Render the animatic.'),
    base('videos', '📺 YouTube Publish', '/videos', launchScore, 'Launch readiness bar shows all G3 gates.', [`${launch.passed}/${launch.total} launch gates green`], 'Clear every launch gate.'),
    base('short', '📱 Short', '/short', launchScore, 'Launch readiness bar shows all G3 gates.', [shortList.length ? '' : 'No Short built yet'], 'Build the vertical Short.'),
    base('pinned-comment', '📌 Pinned comment', '/pinned-comment', launchScore, 'Launch readiness bar shows all G3 gates.', [pinnedDone ? '' : 'Pinned comments not ready'], 'Post and pin comments.'),
    base('ads', '📣 YouTube Ads', '/ads', adsScore, 'Capped cold-audience plan and spend guard.', [`${(adsReady.checks || []).filter((c) => c.ok).length}/${(adsReady.checks || []).length} readiness checks`], 'Publish the video and finish the ad readiness checks.'),
    base('ads-runbook', '📘 Ad runbook', '/ads-runbook', runbookTicks ? Math.min(100, 50 + runbookTicks * 5) : 40, 'Launch-day ticks save on the server.', [runbookTicks ? '' : 'No runbook ticks saved yet'], 'Follow the runbook and tick steps.'),
    base('retro', '🔁 Retro', '/retro', retroScore, 'Retro shows total cost and cost per view.', [retroFilled ? '' : 'Retro answers not filled yet'], 'Fill the retro after the ad ends.'),
    base('checkpoints', '🚦 Checkpoints', '/checkpoints', Math.round((Object.values((lessons || {}).checks || {}).filter(Boolean).length / Math.max(1, Object.keys((lessons || {}).checks || {}).length)) * 100), 'Gate checkpoints.', [], 'Pass the gates.'),
    base('lessons', '🧠 Lessons', '/lessons', lessonsInbox ? 70 : 90, 'Lessons register and inbox.', [lessonsInbox ? `${lessonsInbox} open inbox item(s)` : ''], 'Process the lesson inbox.'),
    base('dependencies', '🕸️ Script dependencies', '/dependencies', gaps ? 55 : 90, 'Dependency map reads the live script.', [gaps ? `${gaps} script markers` : ''], 'Update dependent places until green.'),
    base('spec-updates', '📜 Spec updates', '/spec-updates', 85, 'Every release has a why and trigger.', [], 'Keep spec-updates in sync.'),
    base('spec', '📐 Master spec', '/spec', 90, 'Master spec with a jump-menu and local markdown renderer.', [], 'Keep the spec current.'),
    base('tools', '🧰 Tools', '/tools', 80, 'Commands use the current workspace path.', [], 'Run the command you need.'),
    base('prerequisites', '✅ Prerequisites', '/prerequisites', 80, 'Fly vs Mac checks are badged; local-only tools fail soft.', [], 'Fix missing tools on the Mac where they are needed.'),
    base('workflow', '🔄 Workflow', '/workflow', wf.stages.length ? Math.round((wf.stages.filter((s) => s.status === 'done').length / wf.stages.length) * 100) : 0, `Current stage: ${wf.current}.`, [`${wf.current} stage in progress`], 'Finish the current stage tasks.'),
    base('ux-audit', '🧭 UX & Business Audit', '/ux-audit', 85, 'Producer UX audit with live telemetry.', [], 'Review the audit list.'),
    base('feedback', '🗨️ Feedback hub', '/feedback', fbOpen ? 60 : 90, 'Feedback hub.', [fbOpen ? `${fbOpen} open feedback item(s)` : ''], 'Close open feedback.'),
    base('changes', '🔀 Changes', '/changes', 85, 'Change log.', [], 'Keep the changelog synced.'),
    base('kanban', '🗂️ Kanban', '/kanban', kbCards.length ? Math.round((kbDone / kbCards.length) * 100) : 0, `${kbDone}/${kbCards.length} cards done.`, [kbCards.length - kbDone ? `${kbCards.length - kbDone} open card(s)` : ''], 'Move open cards forward.'),
    base('menu', '🧭 Menu manager', '/menu', 90, 'Producer Controls and Setup/Reference groups; cross-group moves persist.', [], 'Organise the menu.'),
    base('sanity', '🩺 Sanity', '/sanity', gaps ? 55 : 90, 'Live script and render checks.', [gaps ? `${gaps} script markers` : '', renderList.length ? '' : 'No render yet'], 'Resolve live sanity warnings.'),
    base('cost', '💸 Cost', '/cost', costScore, `Total $${cs.totalUsd} including AI assets and opportunity cost.`, [cs.confirmLines ? `${cs.confirmLines} [CONFIRM] cost line(s)` : '', cs.totalUsd ? '' : 'Cost ledger is empty'], 'Fill in real hours and prices.'),
    base('kokoro', '🔊 Kokoro guide & alerts', '/kokoro', 75, 'Local Kokoro readiness and alerts.', ['Local-only service on the Mac'], 'Start Kokoro on the Mac when you need TTS.'),
    base('skills', '🧩 Skills', '/skills', 85, 'Reusable skill kit docs.', [], 'Read the skill before running the pipeline.'),
    base('notes', '🗒️ Notes', '/notes', (notesData.docs || []).length ? 85 : 40, 'Working docs listed from public/notes.', [], 'Add working notes.'),
  ];
  pages.push(base('maturity', '📶 Maturity matrix', '/maturity', 80, 'Video production maturity matrix with live evidence per dimension.', [], 'Rate each dimension and save a snapshot.'));
  {
    const rv = await risksView(store);
    const hi = rv.summary.high;
    pages.push(base('risks', '⚠️ Risks', '/risks', hi ? Math.max(30, 85 - hi * 15) : 90, `${rv.summary.open} open risk(s), ${hi} high (score ≥ 15).`, [hi ? `${hi} high risk(s) open` : ''], rv.summary.top ? `Mitigate ${rv.summary.top.id}: ${rv.summary.top.title}` : 'Review the register.'));
  }
  // UX-30: an optional page the creator skipped for this video leaves readiness (and the menus).
  const skipped = ((store.optionalPages || {}).skipped) || {};
  const kept = pages.filter((p) => !skipped[p.key]).map((p) => (OPTIONAL_PAGES.includes(p.key) ? { ...p, optional: true } : p));
  return { generatedAt: new Date().toISOString(), pages: kept, skipped: Object.keys(skipped).filter((k) => skipped[k]) };
}

async function syncJsonToAzure(blobName, payload) {
  const sas = process.env.AZURE_MENU_SAS_URL || process.env.AZURE_SAS_URL || '';
  if (!sas || !sas.includes('?')) return { ok: false, reason: 'AZURE_SAS_URL not configured' };
  const [base, query] = sas.split('?');
  const blobUrl = `${base.replace(/\/+$/, '')}/${blobName}?${query}`;
  try {
    const res = await fetch(blobUrl, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        'x-ms-blob-type': 'BlockBlob',
      },
      body: JSON.stringify(payload, null, 2),
      signal: AbortSignal.timeout(4000),
    });
    return { ok: res.ok, status: res.status, blob: blobName };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
const syncMenuStateToAzure = (menu) => syncJsonToAzure('menu-state.json', menu);

// ---------- Artifact images (spec §16.12): upload → DATA_DIR/artifacts + Azure Blob Storage ----------
const ARTIFACTS_DIR = join(DATA_DIR, 'artifacts');
const ARTIFACT_MAX_BYTES = 8 * 1024 * 1024;
const ARTIFACT_MAX_COUNT = 300;
const ARTIFACT_TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
// Sniff the real type from the first bytes; the browser's claimed type is never trusted.
function artifactSniff(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.length > 6 && /^GIF8[79]a$/.test(buf.toString('ascii', 0, 6))) return 'gif';
  return null;
}
function artifactSas() {
  const sas = process.env.AZURE_ARTIFACTS_SAS_URL || process.env.AZURE_SAS_URL || '';
  return sas && sas.includes('?') ? sas : '';
}
function artifactBlobUrl(blobName) {
  const sas = artifactSas();
  if (!sas) return '';
  const [base, query] = sas.split('?');
  return `${base.replace(/\/+$/, '')}/${blobName.split('/').map(encodeURIComponent).join('/')}?${query}`;
}
// Where blobs land, without the token (safe to show on the page).
function artifactAzureInfo() {
  const sas = artifactSas();
  if (!sas) return { configured: false, video: PKG_NAME, prefix: `${PKG_NAME}/artifacts/`, env: 'AZURE_ARTIFACTS_SAS_URL (or AZURE_SAS_URL)' };
  const u = new URL(sas);
  return { configured: true, video: PKG_NAME, account: u.hostname.split('.')[0], container: u.pathname.replace(/^\/+|\/+$/g, ''), prefix: `${PKG_NAME}/artifacts/`, env: process.env.AZURE_ARTIFACTS_SAS_URL ? 'AZURE_ARTIFACTS_SAS_URL' : 'AZURE_SAS_URL' };
}
async function artifactPushAzure(item, buf) {
  const url = artifactBlobUrl(item.blob);
  if (!url) return { ok: false, reason: 'Azure not configured', at: new Date().toISOString() };
  try {
    const r = await fetch(url, { method: 'PUT', headers: { 'content-type': item.type, 'x-ms-blob-type': 'BlockBlob' }, body: buf, signal: AbortSignal.timeout(30000) });
    return { ok: r.ok, status: r.status, at: new Date().toISOString(), ...(r.ok ? {} : { reason: `Azure answered ${r.status}` }) };
  } catch (err) {
    return { ok: false, reason: String(err.message || err).replace(/sig=[^&\s]+/g, 'sig=…'), at: new Date().toISOString() };
  }
}
// 🔤 OCR with the tesseract CLI (in the Fly image; optional on the Mac). One at a time, fails soft.
let artifactOcrChain = Promise.resolve();
let artifactOcrAvailable = null;
function artifactOcrReady() {
  if (artifactOcrAvailable !== null) return Promise.resolve(artifactOcrAvailable);
  return new Promise((done) => execFile('tesseract', ['--version'], { timeout: 4000 }, (err) => done(artifactOcrAvailable = !err)));
}
function artifactOcr(file) {
  const run = () => new Promise((done) => execFile('tesseract', [file, 'stdout', '-l', 'eng'], { timeout: 60000, maxBuffer: 2 * 1024 * 1024 }, (err, out) => {
    if (err) return done({ ok: false, error: err.code === 'ENOENT' ? 'tesseract is not installed on this server' : 'OCR could not read this image', at: new Date().toISOString() });
    const text = String(out).replace(/\f/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000);
    done({ ok: true, text, words: text ? text.split(/\s+/).length : 0, at: new Date().toISOString() });
  }));
  const p = artifactOcrChain.then(run, run);
  artifactOcrChain = p.catch(() => {});
  return p;
}
// Readable file name: <date>_<title-slug>_<id8>.<ext>, the same in Azure and in the zip.
function artifactReadable(item) {
  const slug = String(item.title || item.name || 'image').replace(/\.(png|jpe?g|webp|gif)\b/gi, '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'image';
  const ext = (item.file || '').split('.').pop() || 'png';
  return `${String(item.createdAt || '').slice(0, 10) || 'undated'}_${slug}_${String(item.id).slice(0, 8)}.${ext}`;
}
// The image bytes: the local copy, or read back from Azure (and kept locally again).
async function artifactBytes(item) {
  let buf = await readFile(join(ARTIFACTS_DIR, item.file)).catch(() => null);
  if (!buf && artifactBlobUrl(item.blob)) {
    try {
      const r = await fetch(artifactBlobUrl(item.blob), { signal: AbortSignal.timeout(15000) });
      if (r.ok) { buf = Buffer.from(await r.arrayBuffer()); await mkdir(ARTIFACTS_DIR, { recursive: true }); await writeFile(join(ARTIFACTS_DIR, item.file), buf); }
    } catch { /* fail soft */ }
  }
  return buf;
}
function artifactMarkdown(items, origin) {
  const out = [`# 🖼️ Artifact images · ${PKG_NAME}`, '', `${items.length} image(s), exported ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. The images are in the \`artifacts/\` folder beside this file.`, ''];
  for (const x of items) {
    out.push(`## ${x.title}`, '');
    if (x.before) out.push(x.before.trim(), '');
    out.push(`![${x.title}](artifacts/${artifactReadable(x)})`, '');
    if (x.after) out.push(x.after.trim(), '');
    if (x.ocr && x.ocr.text) out.push('> 🔤 Text in the image:', ...x.ocr.text.trim().split('\n').map((l) => `> ${l}`), '');
    const meta = [x.note ? `Note: ${x.note}` : '', (x.tags || []).length ? `Tags: ${x.tags.join(', ')}` : '', `Uploaded ${String(x.createdAt).slice(0, 10)}`, origin ? `Online: ${origin}/api/artifact-image?id=${x.id}` : ''].filter(Boolean);
    out.push(`_${meta.join(' · ')}_`, '', '---', '');
  }
  return out.join('\n');
}
const ZIP_CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const zlibCrc32 = typeof zlibNs.crc32 === 'function' ? (b) => zlibNs.crc32(b) : (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = ZIP_CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// Minimal streaming ZIP writer (stored, no compression: images are already compressed). Zero dependencies.
function zipDosTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
function createZipStream(res) {
  const central = [];
  let offset = 0;
  const write = (buf) => { res.write(buf); offset += buf.length; };
  return {
    add(name, data, when = new Date()) {
      const nameBuf = Buffer.from(name, 'utf8');
      const crc = zlibCrc32(data) >>> 0;
      const { time, date } = zipDosTime(when);
      const head = Buffer.alloc(30);
      head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(0, 8);
      head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12); head.writeUInt32LE(crc, 14);
      head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nameBuf.length, 26); head.writeUInt16LE(0, 28);
      const at = offset;
      write(head); write(nameBuf); write(data);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10);
      c.writeUInt16LE(time, 12); c.writeUInt16LE(date, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24);
      c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(at, 42);
      central.push(Buffer.concat([c, nameBuf]));
    },
    end() {
      const start = offset;
      const cd = Buffer.concat(central);
      write(cd);
      const e = Buffer.alloc(22);
      e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(central.length, 8); e.writeUInt16LE(central.length, 10);
      e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(start, 16);
      res.end(e);
    },
  };
}
function artifactsView(store) {
  const items = ((store.artifacts || {}).items || []).map((x) => ({ ...x, img: `/api/artifact-image?id=${x.id}`, readable: artifactReadable(x) }));
  const bytes = items.reduce((n, x) => n + (x.size || 0), 0);
  return { items, azure: artifactAzureInfo(), ocr: { available: artifactOcrAvailable !== false }, limits: { maxBytes: ARTIFACT_MAX_BYTES, maxCount: ARTIFACT_MAX_COUNT, types: Object.values(ARTIFACT_TYPES) }, summary: { count: items.length, bytes, inAzure: items.filter((x) => x.azure && x.azure.ok).length } };
}

// ---------- 📼 Media library (spec §16.15): many file types → DATA_DIR/media + Azure, each linked to script lines ----------
const MEDIA_DIR = join(DATA_DIR, 'media');
const MEDIA_MAX_BYTES = 200 * 1024 * 1024;
const MEDIA_MAX_COUNT = 500;
const MEDIA_MIN_FREE = 300 * 1024 * 1024; // never fill the volume: keep this much free after a save
// ext → [mime, kind]. Only these are kept; the type comes from the bytes (or, for text, from a clean UTF-8 body).
const MEDIA_TYPES = {
  png: ['image/png', 'image'], jpg: ['image/jpeg', 'image'], webp: ['image/webp', 'image'], gif: ['image/gif', 'image'],
  mp4: ['video/mp4', 'video'], mov: ['video/quicktime', 'video'], webm: ['video/webm', 'video'],
  mp3: ['audio/mpeg', 'audio'], wav: ['audio/wav', 'audio'], m4a: ['audio/mp4', 'audio'], ogg: ['audio/ogg', 'audio'], flac: ['audio/flac', 'audio'],
  pdf: ['application/pdf', 'pdf'],
  txt: ['text/plain; charset=utf-8', 'text'], md: ['text/plain; charset=utf-8', 'text'], srt: ['text/plain; charset=utf-8', 'text'], vtt: ['text/plain; charset=utf-8', 'text'], csv: ['text/plain; charset=utf-8', 'text'], json: ['text/plain; charset=utf-8', 'text'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'doc'], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'doc'], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'doc'],
};
const MEDIA_TEXT_EXT = new Set(['txt', 'md', 'markdown', 'srt', 'vtt', 'csv', 'tsv', 'json', 'yaml', 'yml', 'xml', 'js', 'mjs', 'ts', 'css', 'py', 'sh', 'log', 'ini', 'toml', 'sql', 'rtf']);
const MEDIA_DOC_EXT = new Set(['docx', 'pptx', 'xlsx']);
// v0.7.90: HTML and SVG are allowed too, but only ever served sandboxed (mediaFileHeaders); anything else unknown is kept as a download-only file.
const MEDIA_SAFE_EXT = /^[a-z0-9]{1,10}$/;
function mediaSniff(head, name) {
  const img = artifactSniff(head);
  if (img) return img;
  const a = (s, e) => head.toString('latin1', s, e);
  const ext = String(name || '').toLowerCase().split('.').pop();
  if (head.length > 12 && a(4, 8) === 'ftyp') {
    const brand = a(8, 12);
    if (brand === 'qt  ') return 'mov';
    if (/^M4A |^M4B /.test(brand)) return 'm4a';
    return ext === 'm4a' ? 'm4a' : 'mp4';
  }
  if (head.length > 4 && head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return 'webm';
  if (head.length > 12 && a(0, 4) === 'RIFF' && a(8, 12) === 'WAVE') return 'wav';
  if (head.length > 3 && (a(0, 3) === 'ID3' || (head[0] === 0xFF && (head[1] & 0xE0) === 0xE0))) return 'mp3';
  if (head.length > 4 && a(0, 4) === 'OggS') return 'ogg';
  if (head.length > 4 && a(0, 4) === 'fLaC') return 'flac';
  if (head.length > 5 && a(0, 5) === '%PDF-') return 'pdf';
  if (head.length > 4 && head[0] === 0x50 && head[1] === 0x4B && head[2] === 0x03 && head[3] === 0x04) return MEDIA_DOC_EXT.has(ext) ? ext : null;
  return null;
}
// Text-like files (≤ 2 MB of clean UTF-8): HTML and SVG by name, other text by name; null when not clean text.
function mediaIsText(buf, name) {
  const ext = String(name || '').toLowerCase().split('.').pop();
  if (buf.includes(0)) return null;
  let str;
  try { str = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return null; }
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'svg' && /<svg[\s>]/i.test(str)) return 'svg';
  return MEDIA_TEXT_EXT.has(ext) ? ext : null;
}
// What a file is: [mime, kind] for known types, else a download-only 'file'.
function mediaTypeOf(ext) {
  if (MEDIA_TYPES[ext]) return MEDIA_TYPES[ext];
  if (ext === 'html') return ['text/html; charset=utf-8', 'html'];
  if (ext === 'svg') return ['image/svg+xml', 'svg'];
  if (MEDIA_TEXT_EXT.has(ext)) return ['text/plain; charset=utf-8', 'text'];
  return ['application/octet-stream', 'file'];
}
// Headers for /api/media-file. Uploaded HTML runs only in a sandbox without same-origin (an opaque origin: no
// cookies, storage or same-origin reads of this site), SVG never runs scripts, unknown files always download.
function mediaFileHeaders(item, download) {
  const kind = item.kind;
  const attach = download || kind === 'doc' || kind === 'file';
  const csp = kind === 'pdf' ? null
    : kind === 'html' ? "sandbox allow-scripts allow-popups allow-forms allow-modals; default-src * data: blob: 'unsafe-inline' 'unsafe-eval'"
      : "default-src 'none'; media-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";
  return {
    'content-type': attach && (kind === 'html' || kind === 'svg' || kind === 'file') ? 'application/octet-stream' : item.type,
    'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff',
    'content-disposition': `${attach ? 'attachment' : 'inline'}; filename="${mediaReadable(item)}"`,
    ...(csp ? { 'content-security-policy': csp } : {}),
  };
}
function mediaReadable(item) {
  const slug = String(item.title || item.name || 'file').replace(/\.[a-z0-9]{2,4}$/i, '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'file';
  return `${String(item.createdAt || '').slice(0, 10) || 'undated'}_${slug}_${String(item.id).slice(0, 8)}.${item.ext}`;
}
async function mediaPushAzure(item) {
  const url = artifactBlobUrl(item.blob);
  if (!url) return { ok: false, reason: 'Azure not configured', at: new Date().toISOString() };
  try {
    const file = join(MEDIA_DIR, item.file);
    const info = await stat(file);
    const r = await fetch(url, { method: 'PUT', duplex: 'half', headers: { 'content-type': item.type, 'content-length': String(info.size), 'x-ms-blob-type': 'BlockBlob', 'x-ms-version': '2021-08-06' }, body: createReadStream(file), signal: AbortSignal.timeout(600000) });
    return { ok: r.ok, status: r.status, at: new Date().toISOString(), ...(r.ok ? {} : { reason: `Azure answered ${r.status}` }) };
  } catch (err) {
    return { ok: false, reason: String(err.message || err).replace(/sig=[^&\s]+/g, 'sig=…'), at: new Date().toISOString() };
  }
}
// The local copy, or read back from Azure once (and kept locally again).
async function mediaLocalPath(item) {
  const file = join(MEDIA_DIR, item.file);
  if (existsSync(file)) return file;
  const url = artifactBlobUrl(item.blob);
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) return null;
    await mkdir(MEDIA_DIR, { recursive: true });
    await writeFile(file, Buffer.from(await r.arrayBuffer()));
    return file;
  } catch { return null; }
}
async function mediaFreeBytes() {
  try { const s = await statfs(DATA_DIR); return Number(s.bavail) * Number(s.bsize); } catch { return Infinity; }
}
function mediaSanitizeLinks(v) {
  if (!Array.isArray(v)) return [];
  const seen = new Set();
  const out = [];
  for (const l of v.slice(0, 60)) {
    const scene = String((l && l.scene) || '').replace(/[^\w-]/g, '').slice(0, 20);
    if (!scene) continue;
    const n = l.line === null || l.line === undefined || l.line === '' ? null : Math.round(Number(l.line));
    const line = Number.isFinite(n) && n >= 0 && n < 500 ? n : null;
    const key = `${scene}|${line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ scene, line, quote: String(l.quote || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 400) });
  }
  return out;
}
function mediaView(store) {
  const items = ((store.media || {}).items || []).map((x) => ({ ...x, src: `/api/media-file?id=${x.id}`, readable: mediaReadable(x) }));
  const bytes = items.reduce((n, x) => n + (x.size || 0), 0);
  const kinds = {};
  for (const x of items) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
  const az = artifactAzureInfo();
  return {
    items,
    azure: { ...az, prefix: `${PKG_NAME}/media/` },
    limits: { maxBytes: MEDIA_MAX_BYTES, maxCount: MEDIA_MAX_COUNT, types: 'any (known types get a viewer; others download)' },
    summary: { count: items.length, bytes, kinds, inAzure: items.filter((x) => x.azure && x.azure.ok).length, linked: items.filter((x) => (x.links || []).length).length },
  };
}

// ---------- 🖥️ Screen captures (spec §16.19): images + screen recordings, each linked to script scenes/lines ----------
const SCREENCAPTURES_DIR = join(DATA_DIR, 'screencaptures');
const SCREENCAPTURES_MAX_BYTES = 200 * 1024 * 1024;
const SCREENCAPTURES_MAX_COUNT = 300;
const SCREENCAPTURES_MIN_FREE = 300 * 1024 * 1024;
const SCREENCAPTURES_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
function screencapturesReadable(item) {
  const slug = String(item.title || item.name || 'screencapture').replace(/\.[a-z0-9]{2,4}$/i, '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'screencapture';
  return `${String(item.createdAt || '').slice(0, 10) || 'undated'}_${slug}_${String(item.id).slice(0, 8)}.${item.ext}`;
}
function screencapturesHeaders(item, download) {
  return {
    'content-type': item.type,
    'accept-ranges': 'bytes',
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff',
    'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${screencapturesReadable(item)}"`,
    'content-security-policy': "default-src 'none'",
  };
}
function screencapturesView(store) {
  const items = ((store.screencaptures || {}).items || []).map((x) => ({ ...x, src: `/api/screencapture-file?id=${x.id}`, readable: screencapturesReadable(x) }));
  const bytes = items.reduce((n, x) => n + (x.size || 0), 0);
  const kinds = {};
  for (const x of items) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
  return {
    items,
    limits: { maxBytes: SCREENCAPTURES_MAX_BYTES, maxCount: SCREENCAPTURES_MAX_COUNT, types: Object.keys(SCREENCAPTURES_TYPES) },
    summary: { count: items.length, bytes, kinds, linked: items.filter((x) => (x.links || []).length).length },
    updatedAt: (store.screencaptures || {}).updatedAt || null,
  };
}

// Minimal, dependency-free PDF writer for the Canva direction brief (text-only, Helvetica).
const PDF_ASCII = { '“': '"', '”': '"', '‘': "'", '’': "'", '—': '-', '–': '-', '→': '->', '←': '<-', '↑': '^', '↓': 'v', '…': '...', '·': '-', '⚠': '!', '×': 'x', ' ': ' ' };
const pdfEscape = (s) => String(s).replace(/[“”‘’—–→←↑↓…·⚠× ]/g, (c) => PDF_ASCII[c]).replace(/[\\()]/g, (m) => '\\' + m).replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7E]/g, '?');
function pdfWrap(text, size, maxWidth, bold = false) {
  const max = Math.max(8, Math.floor(maxWidth / (size * (bold ? 0.54 : 0.5))));
  const lines = [];
  let line = '';
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    while (word.length > max) {
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, max)); word = word.slice(max);
    }
    if (!line) line = word;
    else if ((line + ' ' + word).length <= max) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}
function serializePdfPages(pages, W, H, images = []) {
  const objs = [];
  const setObj = (id, body) => { objs[id - 1] = body; };
  setObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  setObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  setObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const imgBase = 5;
  let next = 5 + images.length;
  const kids = [];
  const xobj = images.length ? ` /XObject << ${images.map((_, i) => `/Im${i} ${imgBase + i} 0 R`).join(' ')} >>` : '';
  for (const page of pages) {
    const pageId = next++, contentId = next++;
    kids.push(`${pageId} 0 R`);
    const stream = page.join('\n');
    setObj(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobj} >> /Contents ${contentId} 0 R >>`);
    setObj(contentId, `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  }
  setObj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`);
  images.forEach((im, i) => {
    setObj(imgBase + i, `<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data.toString('latin1')}\nendstream`);
  });

  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  for (let i = 0; i < objs.length; i++) { offsets[i] = out.length; out += `${i + 1} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function buildDirectionPdf(canva, scenes, scriptLabel) {
  const W = 612, H = 792, M = 54, maxW = W - M * 2;
  const pages = [];
  let ops = [];
  let y = H - M;
  const newPage = () => { if (ops.length) pages.push(ops); ops = []; y = H - M; };
  const text = (str, { size = 11, bold = false, gap = 4 } = {}) => {
    for (const line of pdfWrap(str, size, maxW, bold)) {
      if (y < M + size) newPage();
      ops.push(`BT ${bold ? '/F2' : '/F1'} ${size} Tf ${M} ${y.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`);
      y -= size * 1.5 + gap;
    }
  };
  const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  text('Forward Deployed Engineer · Canva direction', { size: 19, bold: true, gap: 8 });
  text(`Script: ${scriptLabel || 'latest'} · exported ${when(new Date().toISOString())}`, { size: 9, gap: 14 });
  text('Source PDF', { size: 12, bold: true, gap: 3 });
  text(canva.file ? `${canva.file.name} · ${Math.round(canva.file.size / 1024)} KB · imported ${when(canva.file.updatedAt)}` : 'No PDF imported yet.', { size: 10, gap: 12 });
  text('Direction notes', { size: 12, bold: true, gap: 3 });
  text(canva.notes?.trim() || '—', { size: 11, gap: 12 });
  text('Scene direction', { size: 12, bold: true, gap: 3 });
  if (!scenes.length) text('No script scenes found.', { size: 10 });
  for (const s of scenes) {
    text(`${String(s.id).toUpperCase()} · ${s.name || ''}`, { size: 10, bold: true, gap: 2 });
    text(canva.directions?.[String(s.id).toLowerCase()]?.trim() || '—', { size: 11, gap: 9 });
  }
  newPage();
  if (!pages.length) pages.push([]);
  return serializePdfPages(pages, W, H);
}

// 16:9 stage deck for Canva: status, script, one slide per scene, review state, open fixes and
// the direction notes. Text-and-shape drawing only, so it stays dependency-free.
const DECK_ASCII = { '·': ' - ', '—': ' - ', '–': '-', '→': '->', '←': '<-', '↑': '^', '↓': 'v', '✓': 'ok', '•': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '≈': '~', '×': 'x' };
const deckAscii = (s) => String(s ?? '').replace(/[·—–→←↑↓✓•’‘“”…≈×]/g, (c) => DECK_ASCII[c]).replace(/[^\x20-\x7E]/g, '?');
const wordCut = (s, max) => { const w = String(s ?? '').split(/\s+/).filter(Boolean); return w.slice(0, max).join(' ') + (w.length > max ? ' ...' : ''); };

function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const marker = buf[i + 1];
    i += 2;
    if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) continue;
    const len = buf.readUInt16BE(i);
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    }
    i += len;
  }
  return { width: 960, height: 540 };
}

const deckClock = (t) => { const m = Math.floor(t / 60), s = t % 60; return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`; };

// 5-word karaoke cues distributed across the scene's VO span (estimated; the ASS exporter makes
// frame-exact timings). Shared by the scene slides and the subtitle appendix.
function makeCues(text, start, end, size = 5) {
  const words = String(text || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  const span = Math.max(0.5, end - start);
  const weights = words.map((w) => w.length + 2);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const cues = [];
  let t = start;
  for (let i = 0; i < words.length; i += size) {
    const group = words.slice(i, i + size);
    const share = weights.slice(i, i + size).reduce((a, b) => a + b, 0);
    const d = span * (share / total);
    cues.push({ text: group.join(' '), start: t, end: t + d });
    t += d;
  }
  if (cues.length) cues[cues.length - 1].end = end;
  return cues;
}

function buildStageDeckPdf(ctx) {
  const { wf, latest, render, frames, kanban, direction, images = [] } = ctx;
  const W = 720, H = 405, M = 48;
  const COL = {
    bg: '0.043 0.063 0.125', ink: '0.91 0.93 0.97', dim: '0.56 0.64 0.77',
    amber: '0.96 0.62 0.04', cyan: '0.22 0.74 0.97', green: '0.2 0.83 0.6',
  };
  const pages = [];
  let ops = [];
  let y = 0;
  const flush = () => {
    if (!ops.length) return;
    ops.push(`${COL.dim} rg BT /F1 7.5 Tf ${M} 18 Td (${pdfEscape(`Forward Deployed Engineer stage deck · v${APP_VERSION}`)}) Tj ET`);
    ops.push(`${COL.dim} rg BT /F1 7.5 Tf ${W - M - 18} 18 Td (${pages.length + 1}) Tj ET`);
    pages.push(ops); ops = [];
  };
  const bg = () => { flush(); ops = [`${COL.bg} rg 0 0 ${W} ${H} re f`]; };
  const rect = (x, yy, w, h, color) => { ops.push(`${color} rg ${x} ${yy} ${w} ${h} re f`); };
  const txt = (s, { x = M, y: yy = null, size = 10.5, bold = false, color = COL.ink, maxW = W - 2 * M, gap = 3 } = {}) => {
    let cur = yy === null ? y : yy;
    for (const line of pdfWrap(deckAscii(s), size, maxW, bold)) {
      ops.push(`${color} rg BT ${bold ? '/F2' : '/F1'} ${size} Tf ${x.toFixed(1)} ${cur.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`);
      cur -= size * 1.55 + gap;
    }
    if (yy === null) y = cur;
    return cur;
  };
  const slide = (kicker, title, accent = COL.amber) => {
    bg();
    rect(0, H - 5, W, 5, accent);
    rect(M, H - 88, 4, 62, accent);
    txt(kicker, { x: M + 16, y: H - 48, size: 8.5, bold: true, color: accent, gap: 0 });
    txt(title, { x: M + 16, y: H - 74, size: 21, bold: true, gap: 4 });
    y = H - 112;
  };
  const cur = wf.stages.find((s) => s.id === wf.current) || wf.stages[0];
  const imageIndex = new Map(images.map((im, i) => [im.sceneId, i]));
  const drawImage = (idx, x, yy, w, h) => { ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${x.toFixed(1)} ${yy.toFixed(1)} cm /Im${idx} Do Q`); };
  const deployed = DEPLOY && DEPLOY.at ? new Date(DEPLOY.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'not recorded';
  const machine = DEPLOY && DEPLOY.machine && DEPLOY.machine !== 'local' ? ` · machine ${String(DEPLOY.machine).slice(-6)}` : '';

  // Cover
  bg();
  rect(M, H - 110, 6, 76, COL.amber);
  txt('CLAUDE DUET · VIDEO WORKSPACE', { x: M + 20, y: H - 62, size: 9, bold: true, color: COL.amber, gap: 0 });
  txt('Stage deck', { x: M + 20, y: H - 100, size: 36, bold: true, gap: 0 });
  txt(`Current stage: ${cur.emoji} ${cur.name}`, { x: M + 20, y: H - 146, size: 14, color: COL.cyan, gap: 2 });
  txt(cur.goal, { x: M + 20, y: H - 172, size: 9.5, color: COL.dim, maxW: W - M * 2 - 20 });
  txt(`App v${APP_VERSION} · last deployment ${deployed}${machine}`, { x: M + 20, y: H - 226, size: 8.5, color: COL.dim });
  txt('Download this PDF, art-direct it in Canva, then import it back on /canva and work the fixes.', { x: M + 20, y: H - 256, size: 10, color: COL.ink, maxW: W - M * 2 - 20 });
  txt('/canva · /frames · /review · /workflow', { x: M + 20, y: H - 300, size: 8, color: COL.dim });

  // Where we are
  slide('WHERE WE ARE', `${cur.name} · ${cur.progress}/${cur.tasks.length} tasks`, COL.cyan);
  for (const st of wf.stages) {
    const mark = st.status === 'done' ? '[done]' : st.status === 'now' ? '[now] ' : '[    ]';
    const color = st.status === 'done' ? COL.green : st.status === 'now' ? COL.amber : COL.dim;
    txt(`${mark} ${st.name}  ${st.progress}/${st.tasks.length}`, { size: 10.5, bold: st.status === 'now', color, gap: 2 });
  }
  y -= 6;
  txt(`Next: ${(wf.next && wf.next.t) || 'all tasks done'}`, { size: 10.5, bold: true, color: COL.amber, gap: 4 });
  txt(`Note: ${wf.note || '-'}`, { size: 9, color: COL.dim });

  // Script, 4 scenes per page
  const scenes = latest.scenes || [];
  for (let i = 0; i < scenes.length; i += 4) {
    slide(`SCRIPT · ${latest.label}`, i ? 'Storyboard (continued)' : 'Storyboard at a glance');
    scenes.slice(i, i + 4).forEach((sc) => {
      const words = String(sc.vo || '').split(/\s+/).filter(Boolean).length;
      txt(`${String(sc.id).toUpperCase()} · ${sc.name || ''}`, { size: 11, bold: true, gap: 1 });
      txt(`${sc.onscreen || '-'}`, { size: 8.5, color: COL.dim, gap: 1 });
      txt(`${words} words · ${sc.time || ''}`, { size: 8, color: COL.dim, gap: 7 });
    });
  }

  // One slide per rendered scene, with its frame and the animated-subtitle cues
  const renderScenes = (render && render.scenes) || [];
  const byId = Object.fromEntries(scenes.map((s) => [String(s.id).toUpperCase(), s]));
  let rt = 0;
  const rendered = renderScenes.map((rs) => {
    const start = rt; rt += Number(rs.video_s) || 0;
    const lineStart = start + 0.3;
    const audio = Number(rs.audio_s) || Math.max(1, (Number(rs.video_s) || 1) - 1);
    const lineEnd = Math.min(start + (Number(rs.video_s) || 0) - 0.1, lineStart + audio);
    const src = byId[rs.scene] || {};
    const cues = makeCues(src.vo, lineStart, lineEnd);
    const frame = ((frames && frames.frames) || []).find((f) => String(f.sceneId).toLowerCase() === String(rs.scene).toLowerCase() && (f.first || f.kind === 'scene-start'));
    return { ...rs, start, src, cues, frame };
  });
  const cueGroups = rendered.map((rs) => ({ id: rs.scene, start: rs.start + 0.3, end: rs.start + (Number(rs.video_s) || 0), cues: rs.cues })).filter((g) => g.cues.length);
  for (const rs of rendered) {
    const dir = (direction.directions || {})[String(rs.scene).toLowerCase()];
    slide(`SCENE ${rs.scene} · ${Math.round(Number(rs.video_s) || 0)} s · layout ${rs.layout || '-'}`, rs.src.name || rs.scene, COL.cyan);
    const fi = imageIndex.get(String(rs.scene).toLowerCase());
    const iw = 300, ih = 169, ix = 372, iy = 126;
    if (fi !== undefined) {
      rect(ix - 5, iy - 5, iw + 10, ih + 10, '0.086 0.11 0.18');
      drawImage(fi, ix, iy, iw, ih);
      txt(`FRAME ${deckClock(rs.frame ? rs.frame.t : rs.start)}`, { x: ix, y: iy - 17, size: 7.5, color: COL.dim, gap: 0 });
    }
    const left = 300;
    txt('ON SCREEN', { size: 7.5, bold: true, color: COL.dim, gap: 1, maxW: left });
    txt(rs.src.onscreen || '-', { size: 10.5, bold: true, gap: 6, maxW: left });
    txt('ANIMATED SUBTITLES · 5-word cues', { size: 7.5, bold: true, color: COL.dim, gap: 1, maxW: left });
    rs.cues.slice(0, 2).forEach((c) => txt(`${deckClock(c.start)}  ${c.text}`, { size: 8.5, gap: 1, maxW: left }));
    if (rs.cues.length > 2) txt(`+${rs.cues.length - 2} more cues`, { size: 7.5, color: COL.dim, gap: 5, maxW: left });
    txt('DIRECTION', { size: 7.5, bold: true, color: COL.dim, gap: 1, maxW: left });
    txt(dir ? wordCut(dir, 22) : 'Add the direction on /canva before sending this deck to Canva.', { size: 9, color: dir ? COL.ink : COL.dim, maxW: left });
  }

  // Review state, with the end-card frame
  slide('REVIEW', 'What is on screen now', COL.green);
  txt(`Render: ${(frames && frames.version) || 'none'} · ${((render && render.total) || 0).toFixed(1)} s · ${renderScenes.length} scenes`, { size: 10.5, gap: 4, maxW: 330 });
  txt(`Frames: ${(frames && frames.frames && frames.frames.length) || 0} images extracted for /frames`, { size: 10.5, gap: 4, maxW: 330 });
  txt(`Latest script: ${latest.label}`, { size: 10.5, gap: 4, maxW: 330 });
  y -= 4;
  txt('Watch the cut on /review for timecoded notes and guide images. Use /frames to comment on an exact moment.', { size: 9.5, color: COL.dim, maxW: 330 });
  const endIdx = imageIndex.get('end');
  if (endIdx !== undefined) {
    rect(412 - 5, 150 - 5, 260 + 10, 146 + 10, '0.086 0.11 0.18');
    drawImage(endIdx, 412, 150, 260, 146);
    txt('END FRAME', { x: 412, y: 137, size: 7.5, color: COL.dim, gap: 0 });
  }

  // Fixes
  slide('WHAT TO FIX NEXT', 'Open cards and next task', COL.amber);
  txt(`Workflow next: ${(wf.next && wf.next.t) || 'all tasks done'}`, { size: 10.5, bold: true, color: COL.amber, gap: 8 });
  const open = ((kanban && kanban.cards) || []).filter((c) => c.status !== 'done')
    .sort((a, b) => (a.status === 'doing' ? 0 : 1) - (b.status === 'doing' ? 0 : 1) || (a.order || 0) - (b.order || 0)).slice(0, 8);
  open.forEach((c) => txt(`- [${c.status}] ${c.title}`, { size: 9.5, gap: 1 }));
  if (!open.length) txt('No open kanban cards.', { size: 10, color: COL.dim });

  // Direction notes
  slide('DIRECTION', 'Notes for the editor', COL.cyan);
  txt(wordCut(direction.notes, 110) || 'No global note yet. Add it on /canva.', { size: 10, gap: 10 });
  const filled = Object.values(direction.directions || {}).filter((v) => String(v || '').trim()).length;
  txt(`Per-scene direction filled: ${filled}/${scenes.length}`, { size: 9, color: COL.dim });

  // Animated subtitles treatment + full cue script
  slide('ANIMATED SUBTITLES', 'Treatment for Canva', COL.cyan);
  txt('5-word cues, 8–12 words per beat. Amber #F59E0B fills word by word over white; lower third.', { size: 10.5, gap: 4 });
  txt('Arial Bold 66 px at 1920×1080 · 90 px side margins · 74 px from the bottom · all inside title-safe.', { size: 10, gap: 4 });
  txt('Fade 70 ms in / 40 ms out, 110 ms pop to 107% and back, 10% dark plate behind the line.', { size: 10, gap: 4 });
  txt('Cue times below are estimated from each scene VO span. Run tools/render/add-animated-subs.py for frame-exact karaoke timing.', { size: 9, color: COL.dim, gap: 4 });
  y -= 6;
  txt('Example cue', { size: 7.5, bold: true, color: COL.dim, gap: 1 });
  txt('00:12.4  It found a lead I had forgotten', { size: 12, bold: true, color: COL.amber, gap: 2 });

  const totalCues = cueGroups.reduce((n, g) => n + g.cues.length, 0);
  slide('SUBTITLE SCRIPT', `${totalCues} cues · 5 words each · estimated timing`, COL.amber);
  for (const g of cueGroups) {
    if (y < 62) slide('SUBTITLE SCRIPT (continued)', `${totalCues} cues · 5 words each`, COL.amber);
    txt(`${String(g.id).toUpperCase()} · ${deckClock(g.start)} - ${deckClock(g.end)}`, { size: 9, bold: true, color: COL.cyan, gap: 2 });
    for (const c of g.cues) {
      if (y < 38) slide('SUBTITLE SCRIPT (continued)', `${totalCues} cues · 5 words each`, COL.amber);
      txt(`${deckClock(c.start)}  ${c.text}`, { size: 8, gap: 0.5 });
    }
    y -= 4;
  }

  // Loop
  slide('THE LOOP', 'Canva and back', COL.amber);
  txt('1. Download this deck (or the source PDF) from /canva.', { size: 11, gap: 5 });
  txt('2. Import it into Canva and add the art direction, slides and notes.', { size: 11, gap: 5 });
  txt('3. Export the PDF and drop it back on /canva. Save the direction, then work the fixes.', { size: 11, gap: 12 });
  txt('The new PDF becomes the source of truth for this stage, and the fixes feed the next render.', { size: 9, color: COL.dim });

  flush();
  return { pdf: serializePdfPages(pages, W, H, images.map((im) => ({ data: im.data, width: im.width, height: im.height }))), pages: pages.length };
}

async function stageDeckData(store) {
  const wf = await workflowView(store);
  const latest = store.ours.versions[store.ours.versions.length - 1];
  let frames = null, render = null;
  try {
    const idx = JSON.parse(await readFile(join(PUBLIC, 'video', 'frames', 'index.json'), 'utf8'));
    const v = (idx.versions || []).slice(-1)[0];
    if (v) {
      frames = JSON.parse(await readFile(join(PUBLIC, 'video', 'frames', v.version, 'frames.json'), 'utf8'));
      const rp = join(PUBLIC, 'video', 'renders', `${v.version}.json`);
      if (existsSync(rp)) render = JSON.parse(await readFile(rp, 'utf8'));
    }
  } catch {}
  const images = [];
  for (const f of (frames && frames.frames) || []) {
    if (f.kind !== 'end' && !f.first && f.kind !== 'scene-start') continue;
    const p = join(PUBLIC, String(f.img || '').replace(/^\//, ''));
    if (!existsSync(p)) continue;
    const data = await readFile(p);
    const { width, height } = jpegSize(data);
    images.push({ sceneId: f.kind === 'end' ? 'end' : String(f.sceneId).toLowerCase(), data, width, height });
  }
  return { wf, latest, frames, render, kanban: await mergeKanban(store.kanban), direction: store.canva || defaultCanva(), images };
}


// Animation motion spec (see public/assets/animatic.js): camera [[x,y,s],[x,y,s]] + up to 16 fx.
function sanitizeMotion(m) {
  if (!m || typeof m !== 'object') return null;
  const n = (v, a = 0, b = 1) => Math.min(b, Math.max(a, Number(v) || 0));
  const r = (v) => Number(v.toFixed(3));
  const pt = (p) => Array.isArray(p) && p.length >= 2 ? [r(n(p[0])), r(n(p[1]))] : null;
  const FX = ['reveal', 'pop', 'highlight', 'dim', 'arrow', 'label', 'fadeout', 'bars', 'curve', 'chips', 'inset', 'counter', 'fill', 'flywheel', 'bubble', 'cover', 'link', 'clip', 'race', 'burn'];
  const strs = (a, max = 8) => (Array.isArray(a) ? a.slice(0, max).map((x) => String(x).slice(0, 40)) : undefined);
  const cam = Array.isArray(m.camera) && m.camera.length === 2 && m.camera.every((c) => Array.isArray(c) && c.length === 3)
    ? m.camera.map((c) => { const sc = n(c[2], 0.2, 1); return [r(n(c[0], 0, 1 - sc)), r(n(c[1], 0, 1 - sc)), r(sc)]; }) : null;
  const fx = (Array.isArray(m.fx) ? m.fx : []).filter((f) => f && FX.includes(f.type)).slice(0, 20).map((f) => {
    const o = { type: f.type, at: r(n(f.at)), dur: r(n(f.dur ?? 0.5, 0.05, 10)) };
    if (Array.isArray(f.box) && f.box.length === 4) o.box = f.box.map((v) => r(n(v)));
    if (pt(f.from)) o.from = pt(f.from);
    if (pt(f.to)) o.to = pt(f.to);
    if (pt(f.pos)) o.pos = pt(f.pos);
    if (f.text) o.text = String(f.text).slice(0, 60);
    if (['left', 'right', 'up', 'down'].includes(f.dir)) o.dir = f.dir;
    if (strs(f.labels)) o.labels = strs(f.labels);
    if (strs(f.items)) o.items = strs(f.items);
    if (Array.isArray(f.values)) o.values = f.values.slice(0, 12).map((v) => r(n(v)));
    if (Array.isArray(f.crop) && f.crop.length === 4) o.crop = f.crop.map((v) => r(n(v)));
    if (typeof f.src === 'string' && /^\/(video|storyboard|previs|shotlist)\/[\w./-]{1,180}\.(jpe?g|png|webp|mp4)$/.test(f.src) && !f.src.includes('..')) o.src = f.src;
    if (f.until !== undefined) o.until = r(n(f.until));
    if (f.bare === true) o.bare = true;
    if (f.flat === true) o.flat = true;
    if (f.mat === true) o.mat = true;
    if (typeof f.from === 'number') o.from = r(n(f.from, 0, 600));
    if (f.rate !== undefined) o.rate = r(n(f.rate, 0.1, 4));
    if (f.n0 !== undefined) o.n0 = Math.round(n(f.n0, -1e6, 1e6));
    if (f.n1 !== undefined) o.n1 = Math.round(n(f.n1, -1e6, 1e6));
    if (f.who) o.who = String(f.who).slice(0, 30);
    if (f.alpha !== undefined) o.alpha = r(n(f.alpha));
    if (f.size === 'lg') o.size = 'lg';
    return o;
  });
  return { camera: cam, fx };
}

async function readAnimationPlan() {
  const p = join(PUBLIC, 'data', 'animation-plan.json');
  try { return existsSync(p) ? JSON.parse(await readFile(p, 'utf8')).frames || {} : {}; } catch { return {}; }
}

async function xsheetData(render) {
  const fp = join(PUBLIC, 'video', 'frames', render, 'frames.json');
  if (!render || !existsSync(fp)) return null;
  const frameData = JSON.parse(await readFile(fp, 'utf8'));
  const store = await readStore();
  const saved = ((store.animations || {})[render]) || {};
  const scenes = frameData.scenes || [];
  const lastScene = scenes[scenes.length - 1] || { id: 'all', label: 'All', title: '' };
  const manual = ((store.manualFrames || {})[render] || []).map((m) => {
    const sc = scenes.find((x) => m.t >= x.start && m.t < x.end) || lastScene;
    return { key: `m-${m.id}`, id: m.id, t: m.t, line: m.line || '', manual: true, kind: 'manual', sceneId: sc.id, sceneLabel: sc.label, sceneTitle: sc.title || sc.label };
  });
  const all = [...(frameData.frames || []), ...manual].sort((a, b) => a.t - b.t || (a.manual ? 1 : 0) - (b.manual ? 1 : 0));
  const plan = cellPlan(all, frameData.totalDuration);
  const seedPlan = await readAnimationPlan();
  const rows = all.map((f) => {
    const c = plan.get(f.key);
    const seed = seedPlan[f.key] || {};
    const a = { ...saved[f.key] };
    if (!a.layer && seed.layer) a.layer = seed.layer;
    if (!a.tween && seed.tween) a.tween = seed.tween;
    return {
      frame: c.frame,
      time: Number(c.start.toFixed(2)),
      exposure: a.exposure || c.exposure,
      layer: a.layer || (f.manual ? 'B-roll' : f.kind === 'end' ? 'FX' : 'Graphics'),
      keyframe: a.keyframe || (f.manual ? 'Added beat' : f.key),
      action: a.action ?? (f.line || f.sceneTitle || ''),
      tween: a.tween || (f.kind === 'sentence' && f.first ? 'Push in' : 'Hold'),
      note: a.note || '',
      description: a.description ?? seed.description ?? '',
      motion: a.motion || (seed.camera || seed.fx ? { camera: seed.camera || null, fx: seed.fx || [] } : null),
      scene: f.sceneLabel, key: f.key, line: f.line || '',
    };
  });
  const imagePath = new Map();
  all.forEach((f) => {
    if (f.manual) imagePath.set(f.key, join(FRAMES_DIR, render, `${f.id}.jpg`));
    else if (f.img) imagePath.set(f.key, join(PUBLIC, String(f.img).replace(/^\//, '')));
  });
  return { render, frameData, scenes, all, rows, imagePath };
}


// Simple review print (MASTER_SPEC §6 "Frames print"): A4 portrait, white, large type, four frames a page,
// grouped by scene. Each row: the light frame copy, timecode, the spoken line, the creator's note (if any),
// and a blank line to write on. No X-sheet jargon; the detailed deck stays at ?layout=xsheet.
// MASTER_SPEC §5.3 Prompter PDF: the FULL latest script as a big-type A4 reading copy: scene headings,
// optional framing notes, and every sentence with its delivery cue (emoji image + words) from
// spec/render/emotions.json. Emoji are JPEGs from tools/script/render-emoji.mjs (Helvetica has no emoji).
const emojiFile = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-') + '.jpg';
const normWords = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
async function loadEmotions() {
  try { return JSON.parse(await readFile(join(ROOT, 'spec/render/emotions.json'), 'utf8')).scenes || {}; } catch { return {}; }
}
// Pair each sentence with its cue: the entry whose `at` starts the sentence; otherwise the previous cue.
function cuesFor(sentences, list = []) {
  let prev = null;
  return sentences.map((p) => { const hit = list.find((x) => normWords(p).startsWith(normWords(x.at))); if (hit) prev = hit; return hit || prev; });
}
const splitSentences = (t) => String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+(?=[A-Z“"‘'(0-9])/).filter(Boolean);
async function buildPrompterPdf(version, { dirs = true, only = '', emotions = true } = {}) {
  const W = 595, H = 842, M = 50, IND = 30, maxW = W - M * 2 - IND, SIZE = 16;
  const INK = '0.07 0.09 0.15', MUT = '0.38 0.42 0.5', AMBER = '0.75 0.45 0.0';
  const emo = emotions ? await loadEmotions() : {};
  const scenes = (version?.scenes || []).filter((s) => !only || s.id === only);
  const images = []; const imgIdx = new Map();
  const imgFor = async (e) => {
    if (imgIdx.has(e)) return imgIdx.get(e);
    const f = join(PUBLIC, 'assets/emoji', emojiFile(e));
    let i = -1;
    if (existsSync(f)) { const data = await readFile(f); images.push({ data, ...jpegSize(data) }); i = images.length - 1; }
    imgIdx.set(e, i); return i;
  };
  const pages = []; let ops = []; let y = 0; let pageNo = 0;
  const label = version?.label || 'latest';
  const flush = () => { if (!ops.length) return; ops.push(`${MUT} rg BT /F1 8 Tf ${M} 24 Td (${pdfEscape(deckAscii(`Prompter - script ${label}`))}) Tj ET`); ops.push(`${MUT} rg BT /F1 8 Tf ${W - M - 16} 24 Td (${pageNo}) Tj ET`); pages.push(ops); ops = []; };
  const newPage = () => { flush(); pageNo++; ops = []; y = H - M; };
  const text = (str, { size = SIZE, bold = false, color = INK, gap = 6, lead = 1.38, x = M, width = maxW + IND } = {}) => {
    for (const line of pdfWrap(deckAscii(str), size, width, bold)) {
      if (y < M + size + 10) newPage();
      ops.push(`${color} rg BT ${bold ? '/F2' : '/F1'} ${size} Tf ${x} ${y.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`);
      y -= size * lead;
    }
    y -= gap;
  };
  newPage();
  text('Forward Deployed Engineer', { size: 20, bold: true, gap: 4 });
  const words = scenes.reduce((n, s) => n + String(s.vo || '').split(/\s+/).filter(Boolean).length, 0);
  text(`Prompter copy - script ${label} - ${scenes.length} scenes, ${words} words, full text - ~${Math.round(words / 150)} min at 150 wpm${emotions ? ' - emoji = delivery cue' : ''}`, { size: 9, color: MUT, gap: 18 });
  for (const s of scenes) {
    if (y < M + 120) newPage();
    text(`${s.id} - ${s.name || ''}`, { size: 13, bold: true, color: AMBER, gap: 4 });
    if (dirs && s.framing) text(`Framing: ${s.framing}`, { size: 10, color: MUT, gap: 8 });
    const sents = splitSentences(s.vo);
    const cues = emotions ? cuesFor(sents, emo[s.id] || emo[String(s.id).toUpperCase()]) : [];
    for (let k = 0; k < sents.length; k++) {
      const c = cues[k];
      if (c && (k === 0 || c !== cues[k - 1])) {
        if (y < M + 60) newPage();
        const i = await imgFor(c.e);
        if (i >= 0) ops.push(`q 18 0 0 18 ${M} ${(y - 5).toFixed(1)} cm /Im${i} Do Q`);
        ops.push(`${MUT} rg BT /F1 9 Tf ${M + IND} ${(y + 1).toFixed(1)} Td (${pdfEscape(deckAscii(c.cue))}) Tj ET`);
        y -= 12;
        if (c.face || c.hands) {
          // How to show it on camera (MASTER_SPEC §5.3): [face ... | hands ...]
          ops.push(`${MUT} rg BT /F1 8 Tf ${M + IND} ${(y + 1).toFixed(1)} Td (${pdfEscape(deckAscii(`[face: ${c.face || '-'}  |  hands: ${c.hands || '-'}]`))}) Tj ET`);
          y -= 13;
        } else y -= 3;
      }
      text(sents[k], { gap: 9, x: M + IND, width: maxW });
    }
    y -= 14;
  }
  flush();
  if (!pages.length) pages.push([]);
  return serializePdfPages(pages, W, H, images);
}

async function buildReviewPdf(data, feedback = {}) {
  const { render, frameData, rows, imagePath } = data;
  const W = 595, H = 842, M = 40;
  const INK = '0.07 0.09 0.15', MUT = '0.38 0.42 0.5', AMBER = '0.85 0.52 0.0', LINE = '0.82 0.85 0.9';
  const light = (p) => { const sm = p.replace(/\.jpg$/, '-sm.jpg'); return existsSync(sm) ? sm : p; };
  const thumbPath = join(PUBLIC, 'video/assets/cards/youtube-thumbnail-preview.jpg');
  const paths = [...new Set([...imagePath.values()].map(light))];
  if (existsSync(thumbPath)) paths.push(thumbPath);
  const byPath = new Map();
  for (const p of paths) { if (!existsSync(p)) continue; const buf = await readFile(p); byPath.set(p, { data: buf, ...jpegSize(buf) }); }
  const imageList = [...byPath.values()];
  const idxByPath = new Map([...byPath.keys()].map((p, i) => [p, i]));
  const pages = []; let ops = []; let pageNo = 0;
  const title = (await readFile(join(PUBLIC, 'video/renders', `${render}.json`), 'utf8').then((s) => JSON.parse(s).title).catch(() => '')) || 'Video';
  const flush = () => { if (!ops.length) return; ops.push(`${MUT} rg BT /F1 8 Tf ${M} 22 Td (${pdfEscape(deckAscii(`${title} - frames review - ${render}`))}) Tj ET`); ops.push(`${MUT} rg BT /F1 8 Tf ${W - M - 16} 22 Td (${pageNo}) Tj ET`); pages.push(ops); ops = []; };
  const newPage = () => { flush(); pageNo++; ops = ['1 1 1 rg 0 0 595 842 re f']; };
  const rect = (x, y, w, h, c) => ops.push(`${c} rg ${x} ${y} ${w} ${h} re f`);
  const hline = (x, y, w, c = LINE) => ops.push(`${c} RG 0.8 w ${x} ${y} m ${x + w} ${y} l S`);
  const text = (str, { x = M, y, size = 11, bold = false, color = INK, maxW = W - 2 * M, lh = 1.35, max = 99 } = {}) => {
    let cur = y; let n = 0;
    for (const line of pdfWrap(deckAscii(str), size, maxW, bold)) { if (n++ >= max) break; ops.push(`${color} rg BT ${bold ? '/F2' : '/F1'} ${size} Tf ${x.toFixed(1)} ${cur.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`); cur -= size * lh; }
    return cur;
  };
  const image = (p, x, y, w, h) => { const i = p && idxByPath.get(p); if (i === undefined) { rect(x, y, w, h, '0.93 0.94 0.96'); return; } ops.push(`0.8 0.83 0.88 rg ${x - 0.8} ${y - 0.8} ${w + 1.6} ${h + 1.6} re f`); ops.push(`q ${w} 0 0 ${h} ${x} ${y} cm /Im${i} Do Q`); };
  const tc = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // Cover: title, thumbnail, how to use
  newPage();
  rect(0, H - 8, W, 8, AMBER);
  let y = text('FRAMES REVIEW', { y: H - 70, size: 11, bold: true, color: AMBER });
  y = text(title, { y: y - 6, size: 24, bold: true, lh: 1.2 });
  y = text(`Render ${render}  -  ${rows.length} frames  -  ${tc(Number(frameData.totalDuration) || 0)} long  -  printed ${new Date().toISOString().slice(0, 10)}`, { y: y - 4, size: 11, color: MUT });
  if (idxByPath.has(thumbPath)) { image(thumbPath, M, y - 300, 515, 290); y -= 320; }
  y = text('How to use', { y: y - 10, size: 13, bold: true });
  y = text('One row per spoken sentence, in order. Look at the picture, read the line, and write what should change on the line under it. Tick the box when a frame is fine.', { y: y - 2, size: 11, maxW: 515 });

  // Frames: 4 per page, grouped by scene
  const ROW = 172, IW = 220, IH = 124;
  let scene = null, slots = 0;
  for (const r of rows) {
    if (slots === 0 || slots === 4) { newPage(); y = H - 50; slots = 0; scene = null; }
    if (r.scene !== scene) {
      if (slots === 3) { newPage(); y = H - 50; slots = 0; }
      rect(M, y - 6, W - 2 * M, 24, '0.99 0.95 0.86');
      text(r.scene || '', { x: M + 8, y: y + 1, size: 12, bold: true, maxW: W - 2 * M - 16, max: 1 });
      y -= 34; scene = r.scene;
    }
    const top = y;
    image(light(imagePath.get(r.key) || ''), M, top - IH, IW, IH);
    const RX = M + IW + 16, RW = W - RX - M;
    let ty = text(tc(r.time), { x: RX, y: top - 12, size: 14, bold: true, color: AMBER });
    ty = text(r.line ? `"${r.line}"` : (r.action || '-'), { x: RX, y: ty - 2, size: 11.5, maxW: RW, max: 5 });
    const fb = feedback[r.key];
    if (fb && String(fb.text || '').trim()) ty = text(`Note: ${fb.text}`, { x: RX, y: ty - 4, size: 10, color: '0.62 0.25 0.05', maxW: RW, max: 3 });
    ops.push(`${MUT} RG 0.8 w ${RX} ${top - IH + 2} 9 9 re S`);
    text('OK', { x: RX + 13, y: top - IH + 3, size: 9, color: MUT });
    hline(RX + 34, top - IH + 3, RW - 34);
    y = top - ROW + 22; slots++;
    hline(M, y + 8, W - 2 * M, '0.92 0.93 0.95');
  }
  flush();
  return { pdf: serializePdfPages(pages, W, H, imageList), pages: pages.length };
}

async function buildStoryboardPdf(data) {
  const { render, frameData, rows, imagePath } = data;
  const W = 720, H = 405, M = 48;
  const INK = '0.09 0.12 0.2', MUT = '0.42 0.47 0.56', AMBER = '0.96 0.62 0.04', BG = '1 1 1';
  const byPath = new Map();
  for (const p of new Set(imagePath.values())) {
    if (!existsSync(p)) continue;
    const buf = await readFile(p);
    byPath.set(p, { data: buf, ...jpegSize(buf) });
  }
  const imageList = [...byPath.values()];
  const idxByPath = new Map([...byPath.keys()].map((p, i) => [p, i]));
  const pages = [];
  let ops = [];
  let pageNo = 0;
  const flush = () => {
    if (!ops.length) return;
    ops.push(`${MUT} rg BT /F1 7.5 Tf ${M} 18 Td (${pdfEscape(`Forward Deployed Engineer · storyboard & X-sheet · ${render}`)}) Tj ET`);
    ops.push(`${MUT} rg BT /F1 7.5 Tf ${W - M - 14} 18 Td (${pageNo}) Tj ET`);
    pages.push(ops); ops = [];
  };
  const bg = () => { flush(); pageNo++; ops = [`${BG} rg 0 0 ${W} ${H} re f`]; };
  const rect = (x, y, w, h, color) => { ops.push(`${color} rg ${x} ${y} ${w} ${h} re f`); };
  const text = (str, { x = M, y, size = 10, bold = false, color = INK, maxW = W - 2 * M, gap = 2 } = {}) => {
    let cur = y;
    for (const line of pdfWrap(deckAscii(str), size, maxW, bold)) {
      ops.push(`${color} rg BT ${bold ? '/F2' : '/F1'} ${size} Tf ${x.toFixed(1)} ${cur.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`);
      cur -= size * 1.45 + gap;
    }
    return cur;
  };
  const image = (key, x, y, w, h) => {
    const p = imagePath.get(key);
    const i = p !== undefined ? idxByPath.get(p) : undefined;
    if (i === undefined) {
      rect(x, y, w, h, '0.93 0.94 0.96');
      text('no image', { x: x + 8, y: y + h / 2 - 3, size: 8, color: MUT });
      return;
    }
    ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} cm /Im${i} Do Q`);
  };
  const tc = (t) => { const m = Math.floor(t / 60), s = Math.floor(t % 60), f = Math.round((t % 1) * 30) % 30; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`; };

  // Cover
  bg();
  rect(0, H - 6, W, 6, AMBER);
  rect(M, H - 112, 6, 78, AMBER);
  text('CLAUDE DUET · VIDEO WORKSPACE', { x: M + 20, y: H - 62, size: 9, bold: true, color: AMBER });
  text('Storyboard & X-sheet', { x: M + 20, y: H - 100, size: 30, bold: true });
  text(`Render ${render} · ${rows.length} frames · 30 fps · ${Math.round(Number(frameData.totalDuration) || 0)} s`, { x: M + 20, y: H - 142, size: 10.5, color: MUT });
  text(`Exported ${new Date().toISOString()}`, { x: M + 20, y: H - 160, size: 9, color: MUT });
  let cy = H - 200;
  cy = text('Each page carries the frame, the spoken sentence or beat, and its animation keyframe:', { x: M + 20, y: cy, size: 9.5, maxW: 320 });
  cy = text('frame number · exposure · layer · keyframe · action · tween · note.', { x: M + 20, y: cy - 3, size: 9.5, maxW: 320 });
  text('OpenToonz handoff: export the CSV/JSON from /frames or GET /api/animation/xsheet.', { x: M + 20, y: 92, size: 8.5, color: MUT, maxW: 330 });
  if (rows.length) image(rows[0].key, 400, 110, 272, 153);

  // One page per frame
  for (const r of rows) {
    bg();
    rect(0, H - 4, W, 4, AMBER);
    text(`SCENE ${String(r.scene || '')} · ${tc(r.time)} · X-SHEET FRAME ${r.frame}`, { x: M, y: H - 36, size: 8.5, bold: true, color: AMBER });
    text(r.scene || '', { x: M, y: H - 58, size: 16, bold: true, gap: 4 });
    rect(M - 2, 116, 344, 197, '0.86 0.88 0.92');
    image(r.key, M, 118, 340, 191);
    text(`FRAME ${tc(r.time)}`, { x: M, y: 104, size: 8, color: MUT });

    const RX = 412, RW = W - RX - M;
    let yy = text('SPOKEN / BEAT', { x: RX, y: H - 84, size: 7.5, bold: true, color: MUT });
    yy = text(r.line || r.action || '—', { x: RX, y: yy - 2, size: 10.5, maxW: RW, gap: 8 });
    yy = text(`FRAME ${r.frame} · EXPOSURE ${r.exposure}f`, { x: RX, y: yy - 2, size: 9, bold: true });
    yy = text(`LAYER ${r.layer} · TWEEN ${r.tween}`, { x: RX, y: yy - 1, size: 9 });
    yy = text(`KEYFRAME ${r.keyframe}`, { x: RX, y: yy - 1, size: 8.5, color: MUT });
    if (r.description) {
      yy = text('ANIMATION', { x: RX, y: yy - 8, size: 7.5, bold: true, color: AMBER });
      yy = text(r.description, { x: RX, y: yy - 1, size: 8.5, maxW: RW, gap: 6 });
    }
    if (r.action && r.action !== r.line) { // the default action repeats the spoken line above
      yy = text('ACTION', { x: RX, y: yy - 8, size: 7.5, bold: true, color: MUT });
      yy = text(r.action, { x: RX, y: yy - 1, size: 8.5, maxW: RW, gap: 6 });
    }
    if (r.note) {
      yy = text('NOTE', { x: RX, y: yy - 2, size: 7.5, bold: true, color: MUT });
      text(r.note, { x: RX, y: yy - 1, size: 8, color: MUT, maxW: RW });
    }
  }
  flush();
  return { pdf: serializePdfPages(pages, W, H, imageList), pages: pages.length };
}

async function readStore() {
  if (existsSync(DATA_FILE)) {
    const existing = JSON.parse(await readFile(DATA_FILE, 'utf8'));
    existing.activity = existing.activity || [];
    existing.currentPage = existing.currentPage || { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() };
    existing.workflow = existing.workflow || defaultWorkflow();
    existing.menu = existing.menu || { order: {}, updatedAt: null };
    existing.menu.favorites = Array.isArray(existing.menu.favorites) ? existing.menu.favorites : ['frames'];
    // Menu layout 2 (v0.7.23, MASTER_SPEC §5): groups were rebuilt by usage, so an order saved for the old groups is dropped once (favorites and hidden pages stay).
    if (existing.menu.layout !== 2) { existing.menu.order = {}; existing.menu.layout = 2; }
    existing.okrHidden = existing.okrHidden || [];
    existing.pageFeedback = existing.pageFeedback || [];
    existing.manualFrames = existing.manualFrames || {};
    existing.animations = existing.animations || {};
    existing.strategy = existing.strategy || defaultStrategy();
    existing.kanban = existing.kanban || defaultKanban();
    existing.canva = existing.canva || defaultCanva();
    existing.uxAudit = existing.uxAudit || defaultUxAudit();
    existing.optionalPages = existing.optionalPages || defaultOptionalPages();
    existing.maturity = existing.maturity || defaultMaturity();
    existing.risks = existing.risks || defaultRisks();
    existing.reviewNotes = existing.reviewNotes || defaultReviewNotes();
    existing.production = existing.production || { day: {}, gear: {}, scenes: {}, updatedAt: null };
    existing.research = existing.research || defaultResearch();
    existing.inspiration = existing.inspiration || defaultInspiration();
    existing.delivery = existing.delivery || defaultDelivery();
    existing.scriptNotes = existing.scriptNotes || defaultScriptNotes();
    existing.previs = existing.previs || defaultPrevis();
    existing.avatar = existing.avatar || defaultAvatar();
    existing.sideActors = existing.sideActors || defaultSideActors();
    existing.screencaptures = existing.screencaptures || defaultScreencaptures();
    existing.character = existing.character || defaultCharacter();
    existing.coreMessage = existing.coreMessage || defaultCoreMessage();
    existing.voiceClone = existing.voiceClone || defaultVoiceClone();
    existing.design = existing.design || defaultDesign();
    existing.subtitles = existing.subtitles || defaultSubtitles();
    existing.multilang = existing.multilang || defaultMultilang();
    existing.qrcodes = existing.qrcodes || defaultQrcodes();
    existing.layouts = existing.layouts || defaultLayouts();
    existing.iteration = existing.iteration || defaultIteration();
    existing.coproducer = existing.coproducer || defaultCoproducer();
    existing.coproducer.messages = Array.isArray(existing.coproducer.messages) ? existing.coproducer.messages : [];
    existing.coproducer.jobs = Array.isArray(existing.coproducer.jobs) ? existing.coproducer.jobs : [];
    existing.coproducer.learn = existing.coproducer.learn && typeof existing.coproducer.learn === 'object' ? existing.coproducer.learn : {};
    existing.coproducer.sandbox = existing.coproducer.sandbox && typeof existing.coproducer.sandbox === 'object' ? existing.coproducer.sandbox : { id: null, template: process.env.E2B_TEMPLATE || 'fde-coproducer', updatedAt: null, lastState: null };
    existing.okr = existing.okr || { progress: { ticks: {}, rounds: 0, notes: {}, total: 0, updatedAt: null } };
    if (!existing.okr.progress) existing.okr.progress = { ticks: {}, rounds: 0, notes: {}, total: 0, updatedAt: null };
    // One-time privacy migration (MASTER_SPEC §21 lesson L17): the shoot-day location is public, so it becomes the generic "Home studio".
    existing.migrations = existing.migrations || {};
    if (!existing.migrations.homeStudio) {
      if (existing.production.day && existing.production.day.location) existing.production.day.location = 'Home studio';
      existing.migrations.homeStudio = new Date().toISOString();
    }
    // One-time menu migration (v0.7.83, spec §16.2): 😀 Emojis moved from ✍️ Plan & Script to 🎥 Shoot & Previs, so a saved order must not pull it back.
    if (!existing.migrations.emojisToPrevis) {
      const order = existing.menu && existing.menu.order;
      if (order && Array.isArray(order.plan) && order.plan.includes('emojis')) {
        order.plan = order.plan.filter((k) => k !== 'emojis');
        if (Array.isArray(order.previs) && !order.previs.includes('emojis')) order.previs.push('emojis');
      }
      existing.migrations.emojisToPrevis = new Date().toISOString();
    }
    // Migrate: add newly introduced docs (e.g. competitor2) without wiping the store.
    for (const key of DOCS_KEYS) {
      if (existing[key] && Array.isArray(existing[key].versions)) continue;
      const seed = await loadSeed(key);
      existing[key] = { versions: [{ id: randomUUID(), label: 'v1 (seed)', notes: `Initial ${key} from spec/skills/claude-duet-video/example`, createdAt: new Date().toISOString(), scenes: seed.scenes }] };
    }
    return existing;
  }
  const store = {
    activity: [],
    currentPage: { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() },
    workflow: defaultWorkflow(),
    menu: defaultMenu(),
    okrHidden: [],
    pageFeedback: [],
    manualFrames: {},
    animations: {},
    strategy: defaultStrategy(),
    kanban: defaultKanban(),
    canva: defaultCanva(),
    uxAudit: defaultUxAudit(),
    optionalPages: defaultOptionalPages(),
    maturity: defaultMaturity(),
    risks: defaultRisks(),
    reviewNotes: defaultReviewNotes(),
    research: defaultResearch(),
    inspiration: defaultInspiration(),
    delivery: defaultDelivery(),
    scriptNotes: defaultScriptNotes(),
    previs: defaultPrevis(),
    avatar: defaultAvatar(),
    sideActors: defaultSideActors(),
    screencaptures: defaultScreencaptures(),
    character: defaultCharacter(),
    coreMessage: defaultCoreMessage(),
    voiceClone: defaultVoiceClone(),
    design: defaultDesign(),
    subtitles: defaultSubtitles(),
    multilang: defaultMultilang(),
    qrcodes: defaultQrcodes(),
    layouts: defaultLayouts(),
    iteration: defaultIteration(),
    coproducer: defaultCoproducer(),
    okr: { progress: { ticks: {}, rounds: 0, notes: {}, total: 0, updatedAt: null } },
  };
  for (const key of DOCS_KEYS) {
    const seed = await loadSeed(key);
    store[key] = {
      versions: [{ id: randomUUID(), label: 'v1 (seed)', notes: 'Initial script from skills/claude-duet-video/example', createdAt: new Date().toISOString(), scenes: seed.scenes }],
    };
  }
  await writeStore(store);
  return store;
}

async function writeStore(store) {
  await mkdir(DATA_DIR, { recursive: true });
  // Atomic: write a temp file then rename, so a concurrent readStore never sees a half-written JSON file.
  const tmp = `${DATA_FILE}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2));
  await rename(tmp, DATA_FILE);
}

// A deployment stamp that survives machine stop/start: it changes only when the app version or
// the Fly machine version changes, so auto-restarts keep the real "last deployment" time.
async function recordDeployment() {
  const machine = process.env.FLY_MACHINE_VERSION || 'local';
  const host = process.env.FLY_APP_NAME ? `${process.env.FLY_APP_NAME}.fly.dev` : 'localhost';
  try {
    const store = await readStore();
    if (!store.deploy || store.deploy.version !== APP_VERSION || store.deploy.machine !== machine) {
      store.deploy = { version: APP_VERSION, machine, host, at: new Date().toISOString() };
      await writeStore(store);
    }
    DEPLOY = store.deploy;
  } catch {
    DEPLOY = { version: APP_VERSION, machine, host, at: SERVER_STARTED_AT };
  }
}

function sanitizeScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0 || scenes.length > 60) return null;
  const clean = [];
  for (const s of scenes) {
    if (!s || typeof s !== 'object') return null;
    clean.push({
      id: String(s.id ?? '').slice(0, 20),
      time: String(s.time ?? '').slice(0, 20),
      name: String(s.name ?? '').slice(0, 80),
      path: String(s.path ?? 'Core').slice(0, 80),
      framing: String(s.framing ?? '').slice(0, 60),
      vo: String(s.vo ?? '').slice(0, 8000),
      onscreen: String(s.onscreen ?? '').slice(0, 400),
      visual: String(s.visual ?? '').slice(0, 600),
      inspired: String(s.inspired ?? '').slice(0, 40),
      researchRefs: Array.isArray(s.researchRefs)
        ? s.researchRefs.slice(0, 12).map((r) => ({
            anchor: String(r?.anchor ?? r ?? '').slice(0, 60),
            label: String(r?.label ?? r?.anchor ?? r ?? '').slice(0, 100),
          })).filter((r) => r.anchor)
        : [],
    });
  }
  return clean;
}

// ---------- http helpers ----------
// Where saves really land: the Fly.io volume in production, data/scripts.json locally.
function storageInfo(bytes) {
  const fly = process.env.FLY_APP_NAME;
  return {
    where: fly ? `Fly.io volume ${DATA_DIR} · ${process.env.FLY_REGION || 'ams'}` : `this Mac · ${DATA_FILE.replace(ROOT + sep, '')}`,
    host: fly ? `${fly}.fly.dev` : 'localhost',
    bytes,
  };
}

// ---------- Read-aloud voices (spec §17.1): Kokoro (Mac) + Fish Audio S3 Pro (free) + HeyGen Voice Turbo (free) ----------
// Keys come from the environment only (Azure Key Vault → tools/coproducer/env.sh locally, Fly secrets in the cloud).
// A provider's own key wins (FISH_API_KEY / HEYGEN_API_KEY); otherwise one OPENROUTER_API_KEY reaches both free models.
// Only the free tiers are ever requested: Fish `s3-pro-free` / OpenRouter `fish-audio/s3-pro:free`,
// HeyGen `heygen-voice-1-turbo-free` / OpenRouter `heygen/heygen-voice-1-turbo:free`.
const TTS_PROVIDERS = {
  kokoro: { label: '🔊 Kokoro', model: 'kokoro (local, Mac only)', free: true },
  fish: { label: '🐟 Fish Audio S3 Pro', model: 'Fish Audio S3 Pro (free)', free: true, direct: 'FISH_API_KEY', vault: 'FISH-AUDIO-API-KEY' },
  heygen: { label: '🎙️ HeyGen Voice Turbo', model: 'HeyGen Voice Turbo (free)', free: true, direct: 'HEYGEN_API_KEY', vault: 'HEYGEN-API-KEY' },
};
const HEYGEN_DEFAULT_VOICE = process.env.HEYGEN_VOICE_ID || '83548de556df48ba8c09c42a57c51d85'; // public voice "Nadine"
const ttsRoute = (p) => {
  const cfg = TTS_PROVIDERS[p];
  if (!cfg || p === 'kokoro') return null;
  if (process.env[cfg.direct]) return 'direct';
  if (process.env.OPENROUTER_API_KEY) return 'openrouter';
  return null;
};
function ttsProviders() {
  return Object.entries(TTS_PROVIDERS).map(([id, c]) => {
    const route = id === 'kokoro' ? 'local' : ttsRoute(id);
    return {
      id, label: c.label, model: c.model, free: c.free, route: route || 'missing',
      ready: id === 'kokoro' ? null : Boolean(route),
      env: id === 'kokoro' ? 'KOKORO_BASE' : `${c.direct} or OPENROUTER_API_KEY`,
      vault: id === 'kokoro' ? null : `${c.vault} or OPENROUTER-API-KEY`,
    };
  });
}
// 16-bit mono PCM → playable WAV (HeyGen streams 44.1 kHz mono PCM).
function pcmToWav(pcm, rate = 44100) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
// Character timestamps → one {w,start,end} per word (used for the live word highlight).
function charsToWords(chars) {
  const words = [];
  let cur = null;
  for (const c of Array.isArray(chars) ? chars : []) {
    const t = String(c.text ?? c.character ?? '');
    if (/\s/.test(t) || !t) { if (cur) { words.push(cur); cur = null; } continue; }
    if (!cur) cur = { w: '', start: Number(c.start_time ?? c.start) || 0, end: 0 };
    cur.w += t; cur.end = Number(c.end_time ?? c.end) || cur.end;
  }
  if (cur) words.push(cur);
  return words.slice(0, 2000);
}
const ttsErr = async (r, who) => {
  let msg = `${who} HTTP ${r.status}`;
  try { const j = await r.json(); const m = j?.error?.message || j?.message || j?.error; if (m) msg += `: ${String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 200)}`; } catch {}
  if (r.status === 402) msg += ' (free quota used up for now)';
  return new Error(msg);
};
// Returns { audio: Buffer, type, words|null, route, model }.
async function ttsSynth(provider, text, opts = {}) {
  const route = ttsRoute(provider);
  if (!route) throw Object.assign(new Error(`${TTS_PROVIDERS[provider]?.model || provider}: no key. Set ${TTS_PROVIDERS[provider]?.direct} or OPENROUTER_API_KEY (Key Vault → tools/coproducer/env.sh, Fly secret on the site).`), { status: 503 });
  const signal = AbortSignal.timeout(60000);
  if (route === 'openrouter') {
    const model = provider === 'fish' ? 'fish-audio/s3-pro:free' : 'heygen/heygen-voice-1-turbo:free';
    const body = { model, input: text, response_format: provider === 'fish' ? 'mp3' : 'pcm' };
    if (provider === 'heygen') body.voice = opts.voice && /^[a-z0-9_-]{2,40}$/i.test(opts.voice) ? opts.voice : 'nadine';
    else if (opts.voice && /^[a-f0-9]{32}$/i.test(opts.voice)) body.voice = opts.voice;
    if (opts.speed && opts.speed !== 1) body.speed = opts.speed;
    const r = await fetch('https://openrouter.ai/api/v1/audio/speech', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'x-title': 'FDE workspace read-aloud' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw await ttsErr(r, `OpenRouter ${model}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || '';
    if (/mpeg|mp3|wav|ogg|opus/i.test(ct)) return { audio: buf, type: ct, words: null, route, model };
    if (provider === 'fish') return { audio: buf, type: 'audio/mpeg', words: null, route, model };
    return { audio: pcmToWav(buf, 44100), type: 'audio/wav', words: null, route, model };
  }
  if (provider === 'fish') {
    const body = { text, format: 'mp3', latency: 'balanced' };
    if (opts.voice && /^[a-f0-9]{32}$/i.test(opts.voice)) body.reference_id = opts.voice;
    else if (process.env.FISH_VOICE_ID) body.reference_id = process.env.FISH_VOICE_ID;
    const r = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.FISH_API_KEY}`, model: 's3-pro-free' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw await ttsErr(r, 'Fish Audio s3-pro-free');
    return { audio: Buffer.from(await r.arrayBuffer()), type: 'audio/mpeg', words: null, route, model: 's3-pro-free' };
  }
  // HeyGen direct: JSON with an audio_url and character timestamps.
  const voice = opts.voice && /^[a-f0-9]{32}$/i.test(opts.voice) ? opts.voice : HEYGEN_DEFAULT_VOICE;
  const body = { voice_id: voice, text, model: 'heygen-voice-1-turbo-free', output_format: { encoding: 'mp3' }, with_timestamps: true };
  if (opts.speed && opts.speed !== 1) body.speed = Math.min(1.25, Math.max(0.75, opts.speed));
  const r = await fetch('https://api.heygen.com/v3/models/audio/tts', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.HEYGEN_API_KEY },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await ttsErr(r, 'HeyGen heygen-voice-1-turbo-free');
  const j = await r.json();
  const d = j.data || j;
  if (!d.audio_url) throw new Error('HeyGen: no audio_url in the reply');
  const a = await fetch(d.audio_url, { signal });
  if (!a.ok) throw new Error(`HeyGen audio download HTTP ${a.status}`);
  const words = charsToWords(d.original_characters);
  return { audio: Buffer.from(await a.arrayBuffer()), type: a.headers.get('content-type') || 'audio/mpeg', words: words.length ? words : null, route, model: 'heygen-voice-1-turbo-free' };
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req, limit = 512 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('payload too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function serveFile(res, baseDir, relPath) {
  const target = normalize(join(baseDir, relPath));
  if (target !== baseDir && !target.startsWith(baseDir + sep)) return false;
  let info;
  try {
    info = await stat(target);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;
  const ext = extname(target).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  // Caching (MASTER_SPEC §13 "Static caching"): every file gets an ETag + Last-Modified so a repeat visit
  // revalidates with a tiny 304 instead of re-downloading. Images, audio and video may also be reused for
  // a day without asking (their names change when they change, or the page links them with ?v=).
  // Pages, scripts and JSON keep `no-cache` (always revalidated) so a deploy shows up at once.
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}${ext === '.html' ? '-' + APP_VERSION : ''}"`;
  const MEDIA = /^\.(jpe?g|png|gif|webp|avif|svg|ico|mp4|webm|mp3|wav|woff2?|ttf|otf)$/;
  const cache = MEDIA.test(ext) ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache';
  const validators = { etag, 'last-modified': info.mtime.toUTCString(), 'cache-control': cache };
  const inm = res.req?.headers?.['if-none-match'];
  if (inm && inm.split(/\s*,\s*/).includes(etag)) { res.writeHead(304, validators); res.end(); return true; }
  // Byte ranges for media so <video>/<audio> can seek (e.g. the /frames "play from here" button).
  const range = res.req?.headers?.range;
  if (range && /^(\.mp4|\.mp3|\.wav)$/.test(ext)) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let startB = m && m[1] ? Number(m[1]) : 0;
    let endB = m && m[2] ? Number(m[2]) : info.size - 1;
    if (!m || startB > endB || endB >= info.size) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` });
      res.end();
      return true;
    }
    res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${startB}-${endB}/${info.size}`, 'content-length': endB - startB + 1, ...validators });
    createReadStream(target, { start: startB, end: endB }).pipe(res);
    return true;
  }
  let body = await readFile(target);
  // Stamp the app version into pages automatically (meta tag and ?v= asset links).
  if (ext === '.html') body = Buffer.from(body.toString('utf8').replaceAll('{{APP_VERSION}}', APP_VERSION));
  res.writeHead(200, { 'content-type': type, ...validators, ...(ext === '.mp4' ? { 'accept-ranges': 'bytes' } : {}) });
  res.end(body);
  return true;
}

// Local prerequisites: Docker daemon, the Kokoro container and Kokoro TTS (port 8880).
// All checks time out fast and fail soft (they fail on Fly.io by design).
async function prereqStatus() {
    const run = (args) => new Promise((done) => execFile('docker', args, { timeout: 4000 }, (err, out) => done(err ? null : out.trim())));
    const ver = await run(['info', '--format', '{{.ServerVersion}}']);
    const docker = ver ? { ok: true, detail: `Docker ${ver}` } : { ok: false, detail: 'not running (start Colima: bash tools/kokoro/start.sh)' };
    // Find the Kokoro container by name or image (kokoro, kokoro-tts, …). KOKORO_CONTAINER overrides.
    const rows = ver ? ((await run(['ps', '-a', '--format', '{{.Names}}|{{.Image}}|{{.State}}'])) || '').split('\n').filter(Boolean).map((l) => l.split('|')) : [];
    const want = process.env.KOKORO_CONTAINER;
    const matches = rows.filter(([n, img]) => want ? n === want : /kokoro/i.test(n) || /kokoro/i.test(img));
    const hit = matches.find((r) => r[2] === 'running') || matches[0]; // prefer a running one
    const container = !ver ? { ok: false, detail: 'needs Docker first' }
      : !hit ? { ok: false, detail: 'no Kokoro container (bash tools/kokoro/start.sh)' }
      : hit[2] === 'running' ? { ok: true, detail: `${hit[0]} running`, name: hit[0] }
      : { ok: false, detail: `${hit[0]} is ${hit[2]} (docker start ${hit[0]})`, name: hit[0] };
    let kokoro, voices = { ok: false, detail: 'needs Kokoro first', list: [] };
    try {
      const r = await fetch(`${KOKORO_BASE}/health`, { signal: AbortSignal.timeout(3000) });
      const j = await r.json().catch(() => ({}));
      kokoro = r.ok ? { ok: true, detail: `${j.status || 'healthy'} on ${KOKORO_BASE}` } : { ok: false, detail: `HTTP ${r.status}` };
    } catch { kokoro = { ok: false, detail: `unreachable on ${KOKORO_BASE}` }; }
    if (kokoro.ok) {
      try {
        const r = await fetch(`${KOKORO_BASE}/v1/audio/voices`, { signal: AbortSignal.timeout(3000) });
        const list = (await r.json()).voices || [];
        voices = list.length ? { ok: true, detail: `${list.length} voices loaded`, list } : { ok: false, detail: 'no voices returned', list };
      } catch { voices = { ok: false, detail: 'voice list unavailable', list: [] }; }
    }
  return { docker, container, kokoro, voices, tools: await doctorReport(), checkedAt: new Date().toISOString() };
}

// Machine prerequisites from tools/setup/doctor.sh (the same report as `npm run doctor`).
// Runs offline (--no-network; Kokoro is checked above), times out fast and fails soft.
function doctorReport() {
  const script = join(ROOT, 'tools', 'setup', 'doctor.sh');
  return new Promise((done) => execFile('sh', [script, '--json', '--no-network'], { timeout: 5000 }, (err, out) => {
    try { done(JSON.parse(out)); } catch { done({ ok: false, error: err ? 'doctor unavailable' : 'unreadable report', checks: [] }); }
  }));
}

// ---------- workflow (stages from spec/workflow.json, progress in the store) ----------
const WORKFLOW_FILE = join(SPEC, 'workflow.json');
const GAP_RE = /\[(CONFIRM|PROOF)[^\]]*\]/g;

async function workflowChecks(store, need) {
  const out = {};
  const latest = store.ours.versions[store.ours.versions.length - 1];
  if (need.has('script-gaps')) {
    const gaps = latest.scenes.reduce((n, sc) => n + (Object.values(sc).join(' ').match(GAP_RE) || []).length, 0);
    out['script-gaps'] = { ok: gaps === 0, detail: gaps ? `${gaps} [CONFIRM]/[PROOF] markers left in ${latest.label}` : `no markers left in ${latest.label}` };
  }
  if (need.has('script-named')) {
    out['script-named'] = latest.autosave ? { ok: false, detail: `latest is ${latest.label}: press 💾 Save` } : { ok: true, detail: `latest is ${latest.label}` };
  }
  if (need.has('kokoro')) {
    const p = await prereqStatus();
    out.kokoro = p.kokoro.ok ? { ok: true, detail: p.kokoro.detail } : { ok: false, detail: `${p.kokoro.detail} (see /kokoro)` };
  }
  if (need.has('vo-audio')) {
    // Normalized mixes land in audio/vo (git-ignored, local only); the raw Kokoro MP3s in audio/ ship to Fly.io.
    const count = async (d) => existsSync(d) ? (await readdir(d)).filter((f) => /^S\d+\.mp3$/.test(f)).length : 0;
    const have = Math.max(await count(join(PUBLIC, 'video', 'assets', 'audio', 'vo')), await count(join(PUBLIC, 'video', 'assets', 'audio')));
    const want = latest.scenes.length;
    out['vo-audio'] = { ok: have >= want, detail: `${have} / ${want} scene MP3s in public/video/assets/audio` };
  }
  if (need.has('render')) {
    const dir = join(PUBLIC, 'video', 'renders');
    const names = existsSync(dir) ? (await readdir(dir)).filter((f) => f.endsWith('.mp4')) : [];
    const files = (await Promise.all(names.map(async (f) => ({ f, m: (await stat(join(dir, f))).mtimeMs })))).sort((x, y) => x.m - y.m).map((x) => x.f);
    out.render = files.length ? { ok: true, detail: `${files.length} render(s), latest ${files[files.length - 1]}` } : { ok: false, detail: 'no render in public/video/renders' };
  }
  if (need.has('review-signoff')) {
    const sigs = Object.values(store.reviewSignoff || {}).filter((x) => x && x.confirmed);
    const doneFlag = !!(store.workflow && store.workflow.done && store.workflow.done['publish.review-pdf-ok']);
    const ok = sigs.length > 0 || doneFlag;
    const latestSig = sigs.sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0];
    out['review-signoff'] = ok
      ? { ok: true, detail: latestSig ? `confirmed for ${latestSig.render} by ${latestSig.by || 'Erdem'}` : 'confirmed' }
      : { ok: false, detail: 'waiting for Review PDF confirmation on /frames or /checkpoints' };
  }
  return out;
}

async function uxAuditTelemetry(store) {
  const wf = await workflowView(store);
  const why = store.why || defaultWhy();
  const cost = store.cost || defaultCost();
  const ads = store.ads || defaultAds();
  const gbp = Number(cost.gbpToUsd) || 1.27;
  const toUsd = (amt, cur) => (cur === 'GBP' ? amt * gbp : amt);
  const adSpent = ads.results && ads.results.spend !== null && ads.results.spend !== undefined ? Number(ads.results.spend) : Number(ads.totalCap || 0);
  let totalUsd = toUsd(adSpent, ads.currency);
  let confirmLines = 0;
  for (const l of cost.lines || []) {
    if (l.cat === 'time') totalUsd += (Number(l.qty) || 0) * (Number(cost.hourlyRate) || 0);
    else {
      const base = toUsd((Number(l.qty) || 0) * (Number(l.amount) || 0), l.currency);
      totalUsd += l.cat === 'subs' ? base * (Number(l.share) || 0) / 100 : base;
    }
    if (/\[CONFIRM\]/i.test(l.note || '')) confirmLines++;
  }
  const gens = await readFile(join(PUBLIC, 'data', 'generations.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ items: [] }));
  const genItems = Array.isArray(gens.items) ? gens.items : [];
  const genCostUsd = Math.round(genItems.reduce((s, g) => s + (Number(g.costUsd) || 0), 0) * 100) / 100;
  const recsData = await readFile(join(PUBLIC, 'data', 'recommendations.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ versions: [] }));
  const latestScript = store.ours.versions[store.ours.versions.length - 1];
  const scriptGaps = latestScript ? latestScript.scenes.reduce((n, sc) => n + (Object.values(sc).join(' ').match(GAP_RE) || []).length, 0) : 0;
  const fb = Array.isArray(store.pageFeedback) ? store.pageFeedback : [];
  const kb = await mergeKanban(store.kanban);
  const openKb = (kb.cards || []).filter((c) => c.status !== 'done');
  const lessonsStore = store.lessons || { checks: {}, inbox: [] };
  const sigs = Object.values(store.reviewSignoff || {}).filter((x) => x && x.confirmed);
  const adsReady = await adsStatus(store);
  const menu = store.menu || defaultMenu();
  const curStage = wf.stages.find((s) => s.id === wf.current) || wf.stages[0];
  return {
    business: {
      whyPlanned: whyTotal(why.criteria, 'planned'),
      whyActual: whyTotal(why.criteria, 'actual'),
      totalCostUsd: Math.round(totalUsd * 100) / 100,
      costConfirmLines: confirmLines,
      adsCap: ads.totalCap,
      adsCurrency: ads.currency,
      adsReadyOk: !!adsReady.ok,
      adsReadyPassed: (adsReady.checks || []).filter((c) => c.ok).length,
      adsReadyTotal: (adsReady.checks || []).length,
      retroVerdict: (store.retro && store.retro.verdict) || '',
    },
    script: {
      versions: store.ours.versions.length,
      latestLabel: latestScript ? latestScript.label : 'none',
      scenes: latestScript ? latestScript.scenes.length : 0,
      gaps: scriptGaps,
    },
    workflow: {
      current: wf.current,
      currentName: `${curStage.emoji} ${curStage.name}`,
      progress: `${curStage.progress}/${curStage.tasks.length}`,
      stageCount: wf.stages.length,
    },
    feedback: {
      open: fb.filter((x) => x.status === 'open').length,
      total: fb.length,
    },
    kanban: {
      todo: (kb.cards || []).filter((c) => c.status === 'todo').length,
      doing: (kb.cards || []).filter((c) => c.status === 'doing').length,
      done: (kb.cards || []).filter((c) => c.status === 'done').length,
      erdemOpen: openKb.filter((c) => c.owner === 'erdem').length,
      claudeOpen: openKb.filter((c) => c.owner === 'claude').length,
      hasRepoFile: existsSync(join(PUBLIC, 'data', 'kanban.json')),
    },
    lessons: {
      gatesDone: Object.values(lessonsStore.checks || {}).filter(Boolean).length,
      inboxOpen: (lessonsStore.inbox || []).filter((x) => !x.done).length,
    },
    signoff: {
      confirmedCount: sigs.length,
    },
    menu: {
      orderGroups: Object.keys(menu.order || {}).length,
      favorites: (menu.favorites || []).length,
      hidden: (menu.hidden || []).length,
      states: Object.keys(menu.states || {}).length,
    },
    generations: {
      count: genItems.length,
      costUsd: genCostUsd,
    },
    recommendations: {
      versions: Array.isArray(recsData.versions) ? recsData.versions.length : 0,
    },
  };
}

async function scanProjectPages() {
  const PAGE_GROUP = {
    research: 'Research & topic', questions: 'Research & topic', inspiration: 'Research & topic', competitor: 'Research & topic', framework: 'Research & topic', artifacts: 'Research & topic', graphics: 'Shoot & Previs', animations: 'Shoot & Previs', 'lower-thirds': 'Shoot & Previs', sound: 'Shoot & Previs', media: 'Shoot & Previs',
    script: 'Plan & Script', why: 'Plan & Script', shotlist: 'Plan & Script', strategy: 'Plan & Script', okr: 'Plan & Script', design: 'Plan & Script', emojis: 'Plan & Script', canva: 'Plan & Script', index: 'Plan & Script',
    prompter: 'Shoot & Previs', production: 'Shoot & Previs', studio: 'Shoot & Previs', storyboard: 'Shoot & Previs', broll: 'Shoot & Previs', previs: 'Shoot & Previs', format: 'Shoot & Previs', avatar: 'Shoot & Previs', 'side-actors': 'Shoot & Previs', screencaptures: 'Shoot & Previs', qrcodes: 'Shoot & Previs',
    character: 'Plan & Script', 'core-message': 'Plan & Script', sponsors: 'Plan & Script',
    frames: 'Video & Review', generations: 'Video & Review', review: 'Video & Review', 'master-assets': 'Video & Review', render: 'Video & Review', player: 'Video & Review', critic: 'Video & Review', recommendations: 'Video & Review', 'ai-studio-feedback': 'Video & Review', 'animatic-render': 'Video & Review',
    videos: 'Publish', short: 'Publish', 'pinned-comment': 'Publish', ads: 'Publish', 'ads-runbook': 'Publish', retro: 'Publish', subtitles: 'Publish', multilang: 'Publish',
    checkpoints: 'Spec & Ops', lessons: 'Spec & Ops', dependencies: 'Spec & Ops', 'spec-updates': 'Spec & Ops', spec: 'Spec & Ops', tools: 'Spec & Ops', prerequisites: 'Spec & Ops', workflow: 'Spec & Ops', 'ux-audit': 'Spec & Ops', feedback: 'Spec & Ops', changes: 'Spec & Ops', kanban: 'Spec & Ops', menu: 'Spec & Ops', sanity: 'Spec & Ops', cost: 'Spec & Ops', kokoro: 'Spec & Ops', skills: 'Spec & Ops', maturity: 'Spec & Ops', risks: 'Spec & Ops', coproducer: 'Spec & Ops', notes: 'Dock / Utility',
  };
  const LEGACY_RE = /claude-architect-exam|claude-duet-video|claude-duet\.fly|local-ai-vs-api|skool-intro|Trafiksiz|3-minute|11 scenes|7chPHR49EA0|tdOr_fLd_84|\bApo\b/gi;
  const entries = (await readdir(PUBLIC)).filter((f) => f.endsWith('.html')).sort().map((f) => ({ key: f.slice(0, -5), file: join(PUBLIC, f), href: f === 'index.html' ? '/' : `/${f.slice(0, -5)}` }));
  if (existsSync(join(PUBLIC, 'video', 'player.html'))) entries.push({ key: 'player', file: join(PUBLIC, 'video', 'player.html'), href: '/player' });
  const pages = [];
  for (const e of entries) {
    const src = await readFile(e.file, 'utf8').catch(() => '');
    const apis = [...new Set([...src.matchAll(/["'`](\/api\/[^"'`?$ ]+)/g)].map((m) => m[1]))];
    const lsKeys = [...new Set([...src.matchAll(/localStorage\.(?:getItem|setItem)\(([^,)]+)/g)].map((m) => m[1].replace(/['"]/g, '').trim()))];
    const legacyHits = [...new Set([...src.matchAll(LEGACY_RE)].map((m) => m[0]))];
    const hasSaveStatus = src.includes('save-status.js');
    const hasCdn = /https:\/\/cdn\./.test(src);
    const persistence = apis.length && lsKeys.length ? 'Mixed (API + localStorage)' : apis.length ? 'Server API' : lsKeys.length ? 'localStorage-only' : 'Static';
    pages.push({ key: e.key, href: e.href, group: PAGE_GROUP[e.key] || 'Other', persistence, apis, lsKeys, legacyHits, hasSaveStatus, hasCdn });
  }
  return pages;
}

async function workflowView(store) {
  const seed = JSON.parse(await readFile(WORKFLOW_FILE, 'utf8'));
  const wf = store.workflow;
  const need = new Set(seed.stages.flatMap((st) => st.tasks.map((t) => t.check).filter(Boolean)));
  const checks = await workflowChecks(store, need);
  const curIdx = Math.max(0, seed.stages.findIndex((st) => st.id === wf.current));
  const stages = seed.stages.map((st, i) => {
    const tasks = st.tasks.map((t) => {
      const c = t.check ? checks[t.check] : null;
      const done = c ? c.ok : !!wf.done[`${st.id}.${t.id}`];
      return { ...t, done, auto: !!c, detail: c ? c.detail : '' };
    });
    const status = i < curIdx ? 'done' : i === curIdx ? 'now' : 'todo';
    return { ...st, tasks, status, progress: tasks.filter((t) => t.done).length };
  });
  const cur = stages[curIdx];
  const nextTask = cur.tasks.find((t) => !t.done) || null;
  return { stages, current: cur.id, next: nextTask, note: wf.note, updatedAt: wf.updatedAt, afterEveryChange: seed.afterEveryChange, checkedAt: new Date().toISOString() };
}

// ---------- sync with the shared copy on Fly.io ----------
// Fly.io holds the shared copy. A local server pulls from it on read and pushes to it on save, so
// localhost and the live site show the same versions. Fly can't reach your Mac, so sync starts locally.
// SYNC_URL=off disables it; on Fly itself (FLY_APP_NAME set) it is off.
const SYNC_URL = process.env.FLY_APP_NAME ? '' : (process.env.SYNC_URL ?? 'https://forward-deployed-engineer.fly.dev').replace(/\/$/, '').replace(/^off$/, '');
const stamp = (v) => v.updatedAt || v.createdAt || '';

function cleanVersion(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string') return null;
  const scenes = sanitizeScenes(v.scenes);
  if (!scenes) return null;
  const iso = (x) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : undefined);
  return {
    id: v.id.slice(0, 40), label: String(v.label ?? '').slice(0, 80), notes: String(v.notes ?? '').slice(0, 2000),
    createdAt: iso(v.createdAt) || new Date().toISOString(), ...(iso(v.updatedAt) ? { updatedAt: iso(v.updatedAt) } : {}),
    ...(v.autosave ? { autosave: true } : {}), scenes,
  };
}

// Union by id (newest edit wins), one seed per identical content, ordered by creation time.
function mergeVersions(a, b) {
  const byId = new Map();
  for (const v of [...a, ...b]) {
    const have = byId.get(v.id);
    if (!have || stamp(v) > stamp(have)) byId.set(v.id, v);
  }
  const sorted = [...byId.values()].sort((x, y) => (x.createdAt < y.createdAt ? -1 : x.createdAt > y.createdAt ? 1 : x.id < y.id ? -1 : 1));
  const seen = new Set();
  return sorted.filter((v) => {
    if (!/\(seed\)/.test(v.label)) return true;
    const key = JSON.stringify(sanitizeScenes(v.scenes)); // compare in normalised form (raw seeds keep file key order)
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

const sameVersions = (a, b) => a.length === b.length && a.every((v, i) => v.id === b[i].id && stamp(v) === stamp(b[i]));
const lastPull = {};

// Pull the shared copy, merge it into the local store, and push back anything Fly is missing.
async function syncDoc(doc, { force = false } = {}) {
  if (!SYNC_URL) return { ok: false, mode: 'off' };
  if (!force && Date.now() - (lastPull[doc] || 0) < 5000) return { ok: true, mode: 'cached', remote: SYNC_URL };
  lastPull[doc] = Date.now();
  try {
    const r = await fetch(`${SYNC_URL}/api/scripts?doc=${doc}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const remote = ((await r.json()).versions || []).map(cleanVersion).filter(Boolean);
    const store = await readStore();
    const merged = mergeVersions(store[doc].versions, remote);
    if (!sameVersions(merged, store[doc].versions)) { store[doc].versions = merged; await writeStore(store); }
    if (!sameVersions(merged, remote)) { // Fly differs (missing, older or duplicate versions): send the merged list
      const p = await fetch(`${SYNC_URL}/api/sync?doc=${doc}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ versions: merged }),
      });
      if (!p.ok) throw new Error(`push HTTP ${p.status}`);
    }
    return { ok: true, mode: 'synced', remote: SYNC_URL, at: new Date().toISOString() };
  } catch (err) {
    lastPull[doc] = 0;
    return { ok: false, mode: 'offline', remote: SYNC_URL, error: err.message };
  }
}

// ---------- router ----------
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);

    if (path === '/healthz') return send(res, 200, { ok: true, version: APP_VERSION });

    // Local prerequisites: Docker daemon, the kokoro container and Kokoro TTS (port 8880).
    // Used by /prerequisites and /kokoro. All checks time out fast and fail soft (they fail on Fly.io by design).
    if (path === '/api/prereq-status' && req.method === 'GET') return send(res, 200, await prereqStatus());
    if (path === '/api/renders' && req.method === 'GET') return send(res, 200, await rendersStatus());

    if (path === '/api/generations.zip' && req.method === 'GET') {
      const { crc32 } = await import('node:zlib');
      const urlObj = new URL(req.url, 'http://localhost');
      const kindFilter = urlObj.searchParams.get('kind') || 'all';
      const usedFilter = urlObj.searchParams.get('used') || 'all';
      const qFilter = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const genData = await readFile(join(PUBLIC, 'data/generations.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ items: [] }));
      const items = (genData.items || []).filter((x) => {
        if (kindFilter !== 'all' && x.kind !== kindFilter) return false;
        const isUsed = Array.isArray(x.usedIn) && x.usedIn.length > 0;
        if (usedFilter === 'used' && !isUsed) return false;
        if (usedFilter === 'unused' && isUsed) return false;
        if (qFilter && ![x.id, x.scene, x.model, x.rationale, x.prompt, ...(x.usedIn || [])].join(' ').toLowerCase().includes(qFilter)) return false;
        return true;
      });
      const entries = [];
      for (const it of items) {
        const rel = String(it.file || '').replace(/^\/+/, '');
        const abs = resolve(PUBLIC, rel);
        if (!abs.startsWith(PUBLIC + '/') && abs !== PUBLIC) continue;
        try {
          const data = await readFile(abs);
          entries.push({ name: `${it.kind || 'asset'}/${rel.split('/').pop()}`, data });
        } catch { /* skip missing */ }
      }
      entries.push({ name: 'generations-manifest.json', data: Buffer.from(JSON.stringify({ exportedAt: new Date().toISOString(), count: items.length, items }, null, 2) + '\n') });

      // Pure-Node STORE ZIP builder (zero dependencies, universal compatibility)
      const locals = [];
      const centrals = [];
      let offset = 0;
      for (const e of entries) {
        const nameBuf = Buffer.from(e.name, 'utf8');
        const crc = crc32(e.data) >>> 0;
        const size = e.data.length;
        const lh = Buffer.alloc(30);
        lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
        lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22);
        lh.writeUInt16LE(nameBuf.length, 26);
        locals.push(lh, nameBuf, e.data);

        const ch = Buffer.alloc(46);
        ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
        ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24);
        ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
        centrals.push(ch, nameBuf);
        offset += lh.length + nameBuf.length + size;
      }
      const cdBuf = Buffer.concat(centrals);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
      eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(offset, 16);
      const zipBuf = Buffer.concat([...locals, cdBuf, eocd]);
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="generations-assets.zip"',
        'Content-Length': zipBuf.length,
        'Cache-Control': 'no-store',
      });
      res.end(zipBuf);
      return;
    }

    if (path === '/api/workflow' && req.method === 'GET') return send(res, 200, await workflowView(await readStore()));

    // ---------- Co-Producer panel + persistent E2B sandbox (MASTER_SPEC §29) ----------
    if (path.startsWith('/api/co-producer/')) {
      if (!coProducerGate(req, res)) return;
      const store = await readStore();
      store.coproducer = store.coproducer || defaultCoproducer();
      store.coproducer.messages = Array.isArray(store.coproducer.messages) ? store.coproducer.messages : [];
      store.coproducer.jobs = Array.isArray(store.coproducer.jobs) ? store.coproducer.jobs : [];
      store.coproducer.learn = store.coproducer.learn && typeof store.coproducer.learn === 'object' ? store.coproducer.learn : {};
      store.coproducer.sandbox = store.coproducer.sandbox && typeof store.coproducer.sandbox === 'object' ? store.coproducer.sandbox : { id: null, template: process.env.E2B_TEMPLATE || 'fde-coproducer', updatedAt: null, lastState: null };

      if (path === '/api/co-producer/state' && req.method === 'GET') {
        return send(res, 200, await cpState(store));
      }
      if (path === '/api/co-producer/chat' && req.method === 'GET') {
        return send(res, 200, { ok: true, messages: store.coproducer.messages || [] });
      }
      if (path === '/api/co-producer/chat' && req.method === 'POST') {
        let body;
        try { body = JSON.parse(await readBody(req, 32 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
        const text = String(body.message ?? body.text ?? '').trim().slice(0, 4000);
        if (!text) return send(res, 400, { error: 'message required' });
        if (body.test === true) {
          // Setup page self-test: exercise the real reply path without writing to chat history.
          const summary = await cpWorkflowSummary(store);
          const reply = await cpReply(store, summary, text, { test: true });
          return send(res, 200, { ok: true, reply: reply.text, provider: reply.provider, test: true });
        }
        const now = new Date().toISOString();
        store.coproducer.messages = [...store.coproducer.messages, { id: randomUUID(), role: 'user', text, at: now }].slice(-80);
        const summary = await cpWorkflowSummary(store);
        const reply = await cpReply(store, summary, text);
        store.coproducer.messages.push({ id: randomUUID(), role: 'assistant', text: reply.text, provider: reply.provider, at: new Date().toISOString() });
        store.coproducer.messages = store.coproducer.messages.slice(-80);
        store.coproducer.updatedAt = new Date().toISOString();
        store.activity.push({ id: randomUUID(), at: store.coproducer.updatedAt, action: 'co-producer chat', detail: text.slice(0, 120) });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, { ok: true, reply: reply.text, provider: reply.provider, messages: store.coproducer.messages });
      }
      if (path === '/api/co-producer/files' && req.method === 'GET') {
        const r = await cpFilesList(store, url.searchParams.get('path') || '');
        return send(res, r.error ? 400 : 200, r);
      }
      if (path === '/api/co-producer/file' && req.method === 'GET') {
        const r = await cpFilesRead(store, url.searchParams.get('path') || '');
        return send(res, r.error ? 400 : 200, r);
      }
      if (path === '/api/co-producer/file' && req.method === 'POST') {
        let body;
        try { body = JSON.parse(await readBody(req, 640 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
        const r = await cpFilesWrite(store, body.path, String(body.content ?? ''), body.confirm === true);
        if (r.ok) {
          store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: r.created ? 'file created' : 'file updated', detail: r.path });
          store.activity = store.activity.slice(-300);
          await writeStore(store);
        }
        return send(res, r.error ? (r.needsConfirm ? 409 : 400) : 200, r);
      }
      if (path === '/api/co-producer/file' && req.method === 'DELETE') {
        let body;
        try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch { body = {}; }
        const target = body.path || url.searchParams.get('path') || '';
        const r = await cpFilesDelete(store, target, body.confirm === true);
        if (r.ok) {
          store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'file deleted', detail: r.path });
          store.activity = store.activity.slice(-300);
          await writeStore(store);
        }
        return send(res, r.error ? (r.needsConfirm ? 409 : 400) : 200, r);
      }
      if (path === '/api/co-producer/jobs' && req.method === 'GET') {
        return send(res, 200, { ok: true, jobs: store.coproducer.jobs || [] });
      }
      if (path === '/api/co-producer/exec' && req.method === 'POST') {
        let body;
        try { body = JSON.parse(await readBody(req, 16 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
        const r = await cpExec(store, body);
        if (r.error) return send(res, 400, r);
        store.coproducer.updatedAt = new Date().toISOString();
        store.activity.push({ id: randomUUID(), at: store.coproducer.updatedAt, action: 'co-producer exec', detail: r.job.cmd.slice(0, 120) });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, r);
      }
      if (path === '/api/co-producer/sandbox' && req.method === 'GET') {
        return send(res, 200, { ok: true, ...(await cpSandboxStatus(store, true)) });
      }
      if (path === '/api/co-producer/sandbox' && req.method === 'POST') {
        let body;
        try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
        const action = String(body.action || 'status');
        const r = await cpSandboxAction(store, action, body);
        if (r.error) return send(res, 400, r);
        store.coproducer.updatedAt = new Date().toISOString();
        store.activity.push({ id: randomUUID(), at: store.coproducer.updatedAt, action: 'e2b sandbox', detail: `${action}${store.coproducer.sandbox.id ? ' · ' + store.coproducer.sandbox.id : ''}` });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, { ok: true, ...r, status: await cpSandboxStatus(store, true) });
      }
      if (path === '/api/co-producer/learn' && req.method === 'GET') {
        const summary = await cpWorkflowSummary(store);
        return send(res, 200, { ok: true, stage: summary.current, checkpoints: cpLearn(store, summary.current) });
      }
      if (path === '/api/co-producer/learn' && req.method === 'POST') {
        let body;
        try { body = JSON.parse(await readBody(req, 16 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
        const id = String(body.id || '').slice(0, 80);
        if (!/^(?:subject:)?[a-z]+:\d+$/.test(id)) return send(res, 400, { error: 'checkpoint id required' });
        const summary = await cpWorkflowSummary(store);
        const parts = id.split(':');
        const stageFor = parts[0] === 'subject' ? parts[1] : parts[0];
        const valid = cpLearn(store, stageFor).some((c) => c.id === id);
        if (!valid) return send(res, 400, { error: 'unknown checkpoint' });
        store.coproducer.learn[id] = { answer: String(body.answer ?? '').slice(0, 4000), done: body.done === true, updatedAt: new Date().toISOString() };
        store.coproducer.updatedAt = new Date().toISOString();
        await writeStore(store);
        return send(res, 200, { ok: true, checkpoints: cpLearn(store, summary.current) });
      }
      return send(res, 404, { error: 'unknown co-producer route' });
    }

    // ---------- Live readiness, business health & launch gates (spec §16.9, §16.10, §6.6) ----------
    if (path === '/api/readiness' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, await pageReadiness(store));
    }
    if (path === '/api/business-health' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, await businessHealth(store));
    }
    if (path === '/api/launch-readiness' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, await launchReadiness(store));
    }

    // ---------- Research verified-today checkboxes (/research) ----------
    if (path === '/api/research' && req.method === 'GET') {
      const store = await readStore();
      const r = { ...defaultResearch(), ...(store.research || {}) };
      return send(res, 200, { facts: RESEARCH_FACTS, verified: r.verified || {}, updatedAt: r.updatedAt || null });
    }
    if (path === '/api/research' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 32 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const prev = (store.research && store.research.verified) || {};
      const verified = {};
      const input = body && typeof body.verified === 'object' && body.verified ? body.verified : {};
      for (const f of RESEARCH_FACTS) {
        const v = input[f.id];
        const ok = v === true || (v && typeof v === 'object' && v.ok);
        if (ok) verified[f.id] = { ok: true, at: (v && typeof v === 'object' && v.at) || prev[f.id]?.at || new Date().toISOString() };
        else if (prev[f.id]) verified[f.id] = { ok: false, at: new Date().toISOString() };
      }
      store.research = { verified, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.research.updatedAt, action: 'research', detail: `verified today: ${Object.values(verified).filter((v) => v.ok).length}/${RESEARCH_FACTS.length} facts` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { facts: RESEARCH_FACTS, ...store.research });
    }

    // ---------- Inspiration notes (/inspiration) ----------
    if (path === '/api/inspiration' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultInspiration(), ...(store.inspiration || {}) });
    }
    if (path === '/api/inspiration' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 128 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.inspiration = { notes: cleanKeyMap(body.notes, 60, 2000), general: cleanText(body.general, 4000), updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.inspiration.updatedAt, action: 'inspiration', detail: `inspiration notes: ${Object.keys(store.inspiration.notes).length} beat(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.inspiration);
    }

    // ---------- Delivery format selection (/strategy, /script; spec §5.3) ----------
    if (path === '/api/delivery' && req.method === 'GET') {
      const store = await readStore();
      const latestV = store.ours && store.ours.versions && store.ours.versions.length ? store.ours.versions[store.ours.versions.length - 1] : null;
      const words = latestV ? latestV.scenes.reduce((n, sc) => n + countWords(sc.vo), 0) : 0;
      return send(res, 200, { ...normalizeDelivery(store.delivery || defaultDelivery()), target: deliveryTarget(store, words) });
    }
    if (path === '/api/delivery' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.delivery = cleanDelivery(body);
      store.activity.push({ id: randomUUID(), at: store.delivery.updatedAt, action: 'delivery', detail: `delivery format: ${store.delivery.label}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.delivery);
    }

    // ---------- Script & screenplay notes (/script, /script?view=play) ----------
    if (path === '/api/script-notes' && req.method === 'GET') {
      const store = await readStore();
      const n = { ...defaultScriptNotes(), ...(store.scriptNotes || {}) };
      return send(res, 200, { general: n.general || '', scenes: n.scenes || {}, updatedAt: n.updatedAt || null });
    }
    if (path === '/api/script-notes' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 128 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.scriptNotes = { general: cleanText(body.general, 4000), scenes: cleanKeyMap(body.scenes, 120, 2000), updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.scriptNotes.updatedAt, action: 'script notes', detail: `script notes: ${Object.keys(store.scriptNotes.scenes).length} scene(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.scriptNotes);
    }

    // ---------- Previs notes (/previs) ----------
    if (path === '/api/previs' && req.method === 'GET') {
      const store = await readStore();
      const p = { ...defaultPrevis(), ...(store.previs || {}) };
      return send(res, 200, { notes: { general: p.notes?.general || '', scenes: p.notes?.scenes || {} }, updatedAt: p.updatedAt || null });
    }
    if (path === '/api/previs' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const n = body.notes && typeof body.notes === 'object' ? body.notes : body;
      store.previs = { notes: { general: cleanText(n.general, 4000), scenes: cleanKeyMap(n.scenes, 80, 2000) }, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.previs.updatedAt, action: 'previs', detail: `previs notes: ${Object.keys(store.previs.notes.scenes).length} frame(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.previs);
    }

    // ---------- Avatar clip checkmarks (/avatar; optional) ----------
    if (path === '/api/avatar' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultAvatar(), ...(store.avatar || {}) });
    }
    if (path === '/api/avatar' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 32 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const prev = (store.avatar && store.avatar.done) || {};
      const done = {};
      const input = body && typeof body.done === 'object' && body.done ? body.done : {};
      for (const [k, v] of Object.entries(input).slice(0, 120)) {
        const key = String(k).replace(/[^\w.-]/g, '').slice(0, 40);
        if (key && (v === true || v)) done[key] = true;
      }
      store.avatar = { done, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.avatar.updatedAt, action: 'avatar', detail: `avatar clips: ${Object.keys(done).length} finished` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.avatar);
    }

    // ---------- Character & core message (/character, /core-message, spec §16.20) ----------
    if (path === '/api/character' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultCharacter(), ...(store.character || {}) });
    }
    if (path === '/api/character' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.character = sanitizeCharacter(body);
      store.activity.push({ id: randomUUID(), at: store.character.updatedAt, action: 'character', detail: `character: ${store.character.roles.length} role(s), ${store.character.sources.length} source(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.character, label: 'character' });
    }
    if (path === '/api/core-message' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultCoreMessage(), ...(store.coreMessage || {}) });
    }
    if (path === '/api/core-message' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.coreMessage = sanitizeCoreMessage(body);
      store.activity.push({ id: randomUUID(), at: store.coreMessage.updatedAt, action: 'core-message', detail: `core message: ${store.coreMessage.pillars.length} move(s), ${store.coreMessage.sources.length} source(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.coreMessage, label: 'core message' });
    }

    // ---------- Voice clone audio-gap patch log (/voice-clone; optional, fixes only, spec §23) ----------
    if (path === '/api/voice-clone' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultVoiceClone(), ...(store.voiceClone || {}) });
    }
    if (path === '/api/voice-clone' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.voiceClone = sanitizeVoiceClone(body);
      store.activity.push({ id: randomUUID(), at: store.voiceClone.updatedAt, action: 'voice-clone', detail: `voice clone: ${store.voiceClone.patches.length} gap patch(es)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.voiceClone, label: 'voice clone' });
    }

    // ---------- Abstract & novelty design studio (/design, spec §16.21) ----------
    if (path === '/api/design' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultDesign(), ...(store.design || {}) });
    }
    if (path === '/api/design' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.design = sanitizeDesign(body);
      store.activity.push({ id: randomUUID(), at: store.design.updatedAt, action: 'design', detail: `design: ${store.design.beats.length} novelty beat(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.design, label: 'design' });
    }

    // ---------- Multi-language YouTube subtitles (/subtitles, spec §16.24) ----------
    if (path === '/api/subtitles' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultSubtitles(), ...(store.subtitles || {}) });
    }
    if (path === '/api/subtitles' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 512 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.subtitles = sanitizeSubtitles(body);
      store.activity.push({ id: randomUUID(), at: store.subtitles.updatedAt, action: 'subtitles', detail: `subtitles: ${store.subtitles.tracks.length} language track(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.subtitles, label: 'subtitles' });
    }

    // ---------- Multi-language video dubbing plan (/multilang; optional, spec §16.24) ----------
    if (path === '/api/multilang' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultMultilang(), ...(store.multilang || {}) });
    }
    if (path === '/api/multilang' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.multilang = sanitizeMultilang(body);
      store.activity.push({ id: randomUUID(), at: store.multilang.updatedAt, action: 'multilang', detail: `multilang: ${store.multilang.languages.length} dub plan(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.multilang, label: 'multilang' });
    }

    // ---------- Scene QR codes & links (/qrcodes, spec §16.25) ----------
    if (path === '/api/qrcodes' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultQrcodes(), ...(store.qrcodes || {}) });
    }
    if (path === '/api/qrcodes' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.qrcodes = sanitizeQrcodes(body);
      store.activity.push({ id: randomUUID(), at: store.qrcodes.updatedAt, action: 'qrcodes', detail: `qrcodes: ${store.qrcodes.items.length} scene QR link(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.qrcodes, label: 'qrcodes' });
    }

    // ---------- Side actors (/side-actors; optional, spec §16.18) ----------
    if (path === '/api/side-actors' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { ...defaultSideActors(), ...(store.sideActors || {}) });
    }
    if (path === '/api/side-actors' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.sideActors = sanitizeSideActors(body);
      const lines = store.sideActors.actors.reduce((n, a) => n + a.lines.length, 0);
      store.activity.push({ id: randomUUID(), at: store.sideActors.updatedAt, action: 'side-actors', detail: `side actors: ${store.sideActors.actors.length} actor(s), ${lines} line(s)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.sideActors, label: 'side actors' });
    }

    // ---------- Layout / sketch backups (/studio, /storyboard, /format, /ads-runbook) ----------
    const LAYOUT_KINDS = ['studio', 'storyboard', 'format', 'ads-runbook', 'format-usage', 'prompter', 'critic-recs', 'graphics', 'animations', 'lower-thirds', 'sound', 'sponsors'];
    if (path === '/api/layouts' && req.method === 'GET') {
      const store = await readStore();
      const layouts = { ...defaultLayouts(), ...(store.layouts || {}) };
      const kind = String(url.searchParams.get('kind') || '').replace(/[^\w-]/g, '');
      if (kind) {
        if (!LAYOUT_KINDS.includes(kind)) return send(res, 400, { error: 'unknown kind' });
        return send(res, 200, { kind, data: layouts[kind] || null, updatedAt: layouts[kind]?.updatedAt || null });
      }
      return send(res, 200, layouts);
    }
    if (path === '/api/layouts' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 1024 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const kind = String(body.kind || '').replace(/[^\w-]/g, '');
      if (!LAYOUT_KINDS.includes(kind)) return send(res, 400, { error: 'unknown kind' });
      const store = await readStore();
      store.layouts = store.layouts || defaultLayouts();
      const data = body.data && typeof body.data === 'object' ? body.data : {};
      // Keep only bounded primitives/nested maps so a runaway canvas cannot bloat the store.
      const safe = JSON.parse(JSON.stringify(data, (k, v) => (typeof v === 'string' ? v.slice(0, 40000) : v)));
      store.layouts[kind] = { ...safe, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.layouts[kind].updatedAt, action: 'layout', detail: `${kind} saved` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { kind, data: store.layouts[kind], updatedAt: store.layouts[kind].updatedAt });
    }

    // ---------- Shared iteration / fix queue (/review, /recommendations, /critic) ----------
    if (path === '/api/iteration' && req.method === 'GET') {
      const store = await readStore();
      const it = { ...defaultIteration(), ...(store.iteration || {}) };
      const renders = await rendersStatus();
      return send(res, 200, { ...it, items: Array.isArray(it.items) ? it.items : [], latestRender: renders.current || (renders.renders[0]?.id || null) });
    }
    if (path === '/api/iteration' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const cur = { ...defaultIteration(), ...(store.iteration || {}) };
      const cleanItem = (x, i) => {
        const id = String(x && x.id ? x.id : `fx-${randomUUID().slice(0, 8)}`).replace(/[^\w.-]/g, '').slice(0, 40) || `fx-${i}`;
        return {
          id,
          title: cleanText(x && x.title, 200).trim(),
          note: cleanText(x && x.note, 2000),
          scene: cleanText(x && x.scene, 40),
          source: ['review', 'recommendations', 'critic', 'manual'].includes(x && x.source) ? x.source : 'review',
          render: cleanText(x && x.render, 60),
          status: ['open', 'done', 'hold'].includes(x && x.status) ? x.status : 'open',
          createdAt: (x && x.createdAt && !Number.isNaN(Date.parse(x.createdAt))) ? x.createdAt : new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      };
      let items;
      if (Array.isArray(body.items)) items = body.items.slice(0, 200).map(cleanItem).filter((x) => x.title);
      else if (body.item && typeof body.item === 'object') {
        items = (Array.isArray(cur.items) ? cur.items : []).map((x) => ({ ...x }));
        const item = cleanItem(body.item, items.length);
        if (!item.title) return send(res, 400, { error: 'title required' });
        const idx = items.findIndex((x) => x.id === item.id);
        if (idx >= 0) items[idx] = { ...items[idx], ...item, createdAt: items[idx].createdAt || item.createdAt };
        else items.push(item);
      } else if (body.remove) {
        items = (Array.isArray(cur.items) ? cur.items : []).filter((x) => x.id !== String(body.remove));
      } else return send(res, 400, { error: 'items, item or remove required' });
      store.iteration = { items, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.iteration.updatedAt, action: 'iteration', detail: `fix queue: ${items.filter((x) => x.status !== 'done').length} open / ${items.length} total` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.iteration);
    }

    // ---------- Live sanity checks (/sanity) ----------
    if (path === '/api/sanity' && req.method === 'GET') {
      const store = await readStore();
      const latest = store.ours && store.ours.versions && store.ours.versions.length ? store.ours.versions[store.ours.versions.length - 1] : null;
      const scenes = latest ? latest.scenes : [];
      const words = scenes.reduce((n, s) => n + countWords(s.vo), 0);
      const gaps = scenes.reduce((n, sc) => n + (Object.values(sc).join(' ').match(GAP_RE) || []).length, 0);
      const renders = await rendersStatus();
      const renderList = renders.renders || [];
      const checks = [
        { id: 'script', label: 'Live script loaded', ok: !!latest, detail: latest ? `${latest.label} · ${scenes.length} scenes · ${words} words` : 'No script version' },
        { id: 'markers', label: 'No [CONFIRM]/[PROOF] markers', ok: gaps === 0, detail: gaps ? `${gaps} marker(s) left` : 'Clean' },
        { id: 'named', label: 'Latest version is a named save', ok: !!(latest && !latest.autosave), detail: latest ? (latest.autosave ? 'Latest is an autosave' : latest.label) : 'No version' },
        { id: 'render', label: 'At least one MP4 render', ok: renderList.length > 0, detail: renderList.length ? `${renderList.length} render(s)` : 'No renders yet' },
        { id: 'signoff', label: 'Review PDF signed for a render', ok: Object.values(store.reviewSignoff || {}).some((x) => x && x.confirmed), detail: Object.values(store.reviewSignoff || {}).some((x) => x && x.confirmed) ? 'Signed' : 'Not signed yet' },
      ];
      return send(res, 200, { ok: checks.every((c) => c.ok), checks, script: { label: latest?.label || 'none', scenes: scenes.length, words, gaps }, renders: renderList.map((r) => ({ id: r.id, state: r.state, current: r.current, url: r.animated?.url || r.draft?.url || null })), generatedAt: new Date().toISOString() });
    }

    // Review PDF sign-off (MASTER_SPEC §6 "Online gate"): the creator confirms the 🖨️ Review PDF of a render
    // on /frames. Publishing pages read this and stay blocked until the render they publish is confirmed.
    if (path === '/api/review-signoff' && req.method === 'GET') {
      const s = (await readStore()).reviewSignoff || {};
      return send(res, 200, { items: s, latest: Object.values(s).filter((x) => x.confirmed).sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0] || null });
    }
    if (path === '/api/review-signoff' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 4 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const render = String(body.render || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!render) return send(res, 400, { error: 'render required' });
      const store = await readStore();
      store.reviewSignoff = store.reviewSignoff || {};
      const at = new Date().toISOString();
      store.reviewSignoff[render] = { render, confirmed: !!body.confirmed, by: String(body.by || 'Erdem').slice(0, 60), at };
      store.workflow = store.workflow || {}; store.workflow.done = store.workflow.done || {};
      store.workflow.done['publish.review-pdf-ok'] = !!body.confirmed;
      store.lessons = store.lessons || { checks: {}, notes: {}, inbox: [] };
      store.lessons.checks = store.lessons.checks || {};
      store.lessons.checks['g3-pdf'] = !!body.confirmed;
      store.activity = store.activity || [];
      store.activity.push({ id: randomUUID(), at, action: 'review-signoff', detail: `${body.confirmed ? '✅ Review PDF confirmed' : '↩️ Review PDF sign-off withdrawn'} · ${render}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, item: store.reviewSignoff[render] });
    }

    // Curiosity packaging package (MASTER_SPEC §6.4): computes default title + chaptered description from
    // spec/render/packaging.json + latest render JSON, overlaid with creator edits in store.publishPackage.
    const defaultPublishPackage = async () => {
      const idx = await readFile(join(PUBLIC, 'video/frames/index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ renders: [] }));
      const render = (idx.renders && idx.renders[0] && idx.renders[0].id) || 'initial-format-v12';
      const pkg = await readFile(join(SPEC, 'render/packaging.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({}));
      const rj = await readFile(join(PUBLIC, `video/renders/${render}.json`), 'utf8').then((s) => JSON.parse(s)).catch(() => ({}));
      const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;
      const chMap = pkg.chapterCuriosity || {};
      const chapters = (rj.scenes || []).map((s) => `${fmt(Number(s.start) || 0)} ${chMap[s.scene] || s.name}`).join('\n');
      const description = [
        pkg.hookTop || '',
        '',
        pkg.topCta || '',
        '',
        pkg.storyBridge || '',
        chapters ? `\n⏱️ Chapters\n${chapters}` : '',
        '',
        pkg.nextVideoTeaser || '',
        '',
        pkg.connectLine || '',
        '',
        pkg.hashtags || '',
      ].filter((x) => x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();
      return {
        render,
        title: pkg.title || rj.title || APP_VERSION,
        description,
        curiosityRule: pkg.curiosityRule || '',
        youtubeUrl: '',
        thumbnailUrl: `/video/assets/cards/youtube-thumbnail.png?v=${APP_VERSION}`,
        previewUrl: `/video/assets/cards/youtube-thumbnail-preview.jpg?v=${APP_VERSION}`,
        smallUrl: `/video/assets/cards/youtube-thumbnail-336.jpg?v=${APP_VERSION}`,
        videoUrl: `/video/renders/${render}.mp4`,
        duration: rj.total || 0,
      };
    };
    if (path === '/api/publish' && req.method === 'GET') {
      const base = await defaultPublishPackage();
      const saved = (await readStore()).publishPackage || {};
      return send(res, 200, { ...base, ...saved, thumbnailUrl: base.thumbnailUrl, previewUrl: base.previewUrl, smallUrl: base.smallUrl, render: base.render, videoUrl: base.videoUrl, duration: base.duration });
    }
    if (path === '/api/publish' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 32 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      if (body.reset) {
        delete store.publishPackage;
        store.activity = store.activity || [];
        store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'publish', detail: '↺ Reset YouTube curiosity package to spec/render/packaging.json' });
        await writeStore(store);
        return send(res, 200, await defaultPublishPackage());
      }
      const ytRaw = String(body.youtubeUrl || '').trim().slice(0, 300);
      const yt = /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(ytRaw) ? ytRaw : '';
      store.publishPackage = {
        title: String(body.title || '').slice(0, 140),
        description: String(body.description || '').slice(0, 5000),
        youtubeUrl: yt,
        updatedAt: new Date().toISOString(),
      };
      store.activity = store.activity || [];
      store.activity.push({ id: randomUUID(), at: store.publishPackage.updatedAt, action: 'publish', detail: `📺 Saved curiosity title & description (${store.publishPackage.title.length} chars)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      const base = await defaultPublishPackage();
      return send(res, 200, { ...base, ...store.publishPackage });
    }

    // Pinned comments plan & checklist (MASTER_SPEC §6.6): prepares pinned comments pointing to the community URL
    // for both the main YouTube video and built Shorts, tracks posted/pinned status, and syncs G3 checkpoint g3-pinned-comment.
    const ytIdFromUrl = (u) => {
      const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/))([\w-]{6,20})/);
      return m ? m[1] : '';
    };
    const defaultPinnedComment = async (store) => {
      const pkg = await readFile(join(SPEC, 'render/packaging.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({}));
      const topLink = String(pkg.topCta || '').match(/https:\/\/\S+/);
      const communityUrl = (topLink && topLink[0]) || 'https://www.skool.com/delivery-pilot';
      const mainUrl = store?.publishPackage?.youtubeUrl || store?.ads?.video || defaultAds().video || '';
      const mainId = ytIdFromUrl(mainUrl);
      const items = [];
      if (mainId || mainUrl) {
        items.push({
          id: 'main',
          kind: 'video',
          label: '📺 Main YouTube Video',
          videoId: mainId,
          url: mainUrl || (mainId ? `https://youtu.be/${mainId}` : ''),
          studioCommentsUrl: mainId ? `https://studio.youtube.com/video/${mainId}/comments` : '',
          text: `🎓 Practice the exact scenario checklists, paper-first architecture blueprints & working lab in Delivery Pilot on Skool:\n${communityUrl}\n\n💬 Drop the architecture scenario you want broken down next below!`,
          posted: false,
          pinned: false,
          commentId: '',
          note: '',
        });
      }
      const sIdx = await readFile(join(PUBLIC, 'video/shorts/index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ shorts: [] }));
      for (const s of (sIdx.shorts || []).slice(0, 5)) {
        const meta = await readFile(join(PUBLIC, String(s.json || '').replace(/^\/+/, '')), 'utf8').then((x) => JSON.parse(x)).catch(() => ({}));
        const sid = meta.youtubeId || ytIdFromUrl(meta.youtubeUrl);
        const sUrl = meta.youtubeUrl || (sid ? `https://youtube.com/shorts/${sid}` : '');
        const fullRef = meta.fullVideo || mainUrl;
        items.push({
          id: s.id || 'short',
          kind: 'short',
          label: `📱 Short · ${s.id || 'v1'}`,
          videoId: sid,
          url: sUrl,
          studioCommentsUrl: sid ? `https://studio.youtube.com/video/${sid}/comments` : '',
          text: `🎓 Want the checklists & working lab? Join the Delivery Pilot community on Skool:\n${communityUrl}${fullRef ? `\n\n▶ Full breakdown: ${fullRef}` : ''}`,
          posted: false,
          pinned: false,
          commentId: '',
          note: '',
        });
      }
      return {
        communityName: 'Delivery Pilot (Skool)',
        communityUrl,
        items,
        updatedAt: null,
      };
    };
    const sanitizePinnedComment = (body, base) => {
      const b = body && typeof body === 'object' ? body : {};
      const str = (v, max, d = '') => String(v ?? d).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, max);
      const urlOk = (u, d = '') => (/^https:\/\/[\w.-]+\/\S*$/.test(String(u || '').trim()) ? String(u).trim().slice(0, 300) : d);
      const communityUrl = urlOk(b.communityUrl, base.communityUrl);
      const rawItems = Array.isArray(b.items) ? b.items : base.items;
      const items = rawItems.slice(0, 20).map((it, idx) => {
        const def = base.items.find((x) => x.id === it?.id) || {};
        const url = urlOk(it?.url, def.url || '');
        const vid = str(it?.videoId, 32, '').replace(/[^\w-]/g, '') || ytIdFromUrl(url) || def.videoId || '';
        return {
          id: str(it?.id, 40, `item-${idx + 1}`).replace(/[^\w.-]/g, '') || `item-${idx + 1}`,
          kind: it?.kind === 'short' ? 'short' : 'video',
          label: str(it?.label, 80, def.label || 'YouTube Upload'),
          videoId: vid,
          url: url || (vid ? (it?.kind === 'short' ? `https://youtube.com/shorts/${vid}` : `https://youtu.be/${vid}`) : ''),
          studioCommentsUrl: vid ? `https://studio.youtube.com/video/${vid}/comments` : urlOk(it?.studioCommentsUrl, ''),
          text: String(it?.text ?? def.text ?? '').replace(/\r\n/g, '\n').slice(0, 2000),
          posted: !!(it?.posted || it?.pinned),
          pinned: !!it?.pinned,
          commentId: str(it?.commentId, 80, ''),
          note: str(it?.note, 300, ''),
        };
      });
      return {
        communityName: str(b.communityName, 80, base.communityName),
        communityUrl,
        items,
        updatedAt: new Date().toISOString(),
      };
    };
    if (path === '/api/pinned-comment' && req.method === 'GET') {
      const store = await readStore();
      const base = await defaultPinnedComment(store);
      const saved = store.pinnedComments;
      if (!saved) return send(res, 200, base);
      const mergedItems = [...(saved.items || [])];
      for (const d of base.items) {
        const hit = mergedItems.find((x) => x.id === d.id);
        if (!hit) mergedItems.push(d);
        else {
          if (!hit.videoId && d.videoId) hit.videoId = d.videoId;
          if (!hit.url && d.url) hit.url = d.url;
          if (!hit.studioCommentsUrl && d.studioCommentsUrl) hit.studioCommentsUrl = d.studioCommentsUrl;
        }
      }
      return send(res, 200, { ...base, ...saved, items: mergedItems });
    }
    if (path === '/api/pinned-comment' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 32 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const base = await defaultPinnedComment(store);
      if (body.reset) {
        delete store.pinnedComments;
        store.activity = store.activity || [];
        store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'pinned-comment', detail: '↺ Reset pinned comments to community defaults' });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, base);
      }
      const next = sanitizePinnedComment(body, base);
      store.pinnedComments = next;
      const allPinned = next.items.length > 0 && next.items.every((x) => x.pinned && (!next.communityUrl || x.text.includes(next.communityUrl.replace(/^https?:\/\/(www\.)?/, ''))));
      store.lessons = store.lessons || { checks: {}, notes: {}, inbox: [] };
      store.lessons.checks = store.lessons.checks || {};
      if (allPinned) store.lessons.checks['g3-pinned-comment'] = true;
      store.activity = store.activity || [];
      store.activity.push({ id: randomUUID(), at: next.updatedAt, action: 'pinned-comment', detail: `📌 Saved pinned comments (${next.items.filter((x) => x.pinned).length}/${next.items.length} pinned)` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, next);
    }

    // Azure Blob Storage release backup (MASTER_SPEC §25): saves store, packaging, checkpoints, Review PDF & thumbnail.
    if (path === '/api/azure/backup' && req.method === 'GET') {
      const store = await readStore();
      const disk = await readFile(join(PUBLIC, 'data/azure-release.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => null);
      return send(res, 200, store.azureBackup || disk || { ok: false, count: 0, blobs: [] });
    }
    if (path === '/api/azure/backup' && req.method === 'POST') {
      let body = {};
      try { const raw = await readBody(req, 8 * 1024); if (raw) body = JSON.parse(raw); } catch {}
      const idx = await readFile(join(PUBLIC, 'video/frames/index.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ renders: [] }));
      const render = String(body.render || idx.renders?.[0]?.id || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!render) return send(res, 400, { error: 'no render found' });
      const stageDir = join(DATA_DIR, 'azure-stage', render);
      await mkdir(stageDir, { recursive: true });
      const pdfPath = join(stageDir, `frames-review-${render}.pdf`);
      const data = await xsheetData(render);
      if (data) {
        const fb = ((await readStore()).frameFeedback || {})[render] || {};
        const { pdf } = await buildReviewPdf(data, fb);
        await writeFile(pdfPath, pdf);
      }
      try {
        const { promisify } = await import('node:util');
        const execFileP = promisify(execFile);
        const args = [join(ROOT, 'tools/azure/save-release.mjs'), '--render', render, '--stage', stageDir];
        if (existsSync(pdfPath)) args.push('--pdf', pdfPath);
        const { stdout } = await execFileP('node', args, { cwd: ROOT, env: { ...process.env, DATA_DIR }, timeout: 60000 });
        const result = JSON.parse(stdout.trim().split('\n').pop());
        const store = await readStore();
        store.azureBackup = { ok: true, ...result };
        store.lessons = store.lessons || { checks: {}, notes: {}, inbox: [] };
        store.lessons.checks = store.lessons.checks || {};
        store.lessons.checks['g3-azure'] = true;
        store.activity = store.activity || [];
        store.activity.push({ id: randomUUID(), at: result.savedAt, action: 'azure-backup', detail: `☁️ Saved ${result.count} release blobs to ${result.account}/${result.container}/${result.prefix}` });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, store.azureBackup);
      } catch (err) {
        return send(res, 503, { ok: false, error: err.stderr || err.message || 'Azure upload requires az login on Mac or AZURE_SAS_URL' });
      }
    }

    // Update progress: { current?: stageId, task?: { stage, id, done }, note? }
    if (path === '/api/workflow' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const seed = JSON.parse(await readFile(WORKFLOW_FILE, 'utf8'));
      const store = await readStore();
      const wf = store.workflow;
      const log = [];
      if (body.current) {
        const st = seed.stages.find((x) => x.id === body.current);
        if (!st) return send(res, 400, { error: 'unknown stage' });
        if (wf.current !== st.id) {
          wf.current = st.id; log.push(`stage → ${st.emoji} ${st.name}`);
          if (st.id === 'publish') addMenuFavorite(store, 'videos', 'publish stage active');
        }
      }
      if (body.task) {
        const st = seed.stages.find((x) => x.id === body.task.stage);
        const t = st && st.tasks.find((x) => x.id === body.task.id);
        if (!t || t.check) return send(res, 400, { error: 'unknown or auto-checked task' });
        wf.done[`${st.id}.${t.id}`] = !!body.task.done;
        log.push(`${body.task.done ? '✅' : '↩️'} ${t.t}`);
      }
      if (typeof body.note === 'string') { wf.note = body.note.slice(0, 500); log.push('note updated'); }
      wf.updatedAt = new Date().toISOString();
      for (const l of log) store.activity.push({ id: randomUUID(), at: wf.updatedAt, action: 'workflow', detail: l });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await workflowView(store));
    }

    // Test-speak proxy so the browser can try Kokoro without CORS. Local use only; text is capped.

    // Local-only: start or restart the Kokoro container, and test the exact call the Chrome extension makes.
    if (path === '/api/kokoro/start' && req.method === 'POST') {
      if (process.env.FLY_APP_NAME) {
        return send(res, 501, { error: 'Kokoro runs on your Mac only. Open the local workspace (http://localhost:8080/kokoro) to start it, or use the Chrome extension.' });
      }
      const steps = [];
      const before = await prereqStatus();
      if (before.kokoro.ok) {
        steps.push({ step: 'already healthy', detail: before.kokoro.detail });
        return send(res, 200, { ok: true, already: true, steps, detail: 'Kokoro is already healthy.' });
      }
      if (!before.docker.ok) {
        steps.push({ step: 'docker', detail: 'not running — running tools/kokoro/start.sh' });
        steps.push({ step: 'start.sh', ...(await runCmd('bash', [join(ROOT, 'tools/kokoro/start.sh')], 180000)) });
      } else if (before.container.name) {
        steps.push({ step: 'docker start', detail: before.container.name, ...(await runCmd('docker', ['start', before.container.name], 60000)) });
      } else {
        steps.push({ step: 'start.sh', ...(await runCmd('bash', [join(ROOT, 'tools/kokoro/start.sh')], 180000)) });
      }
      const healthy = await waitForKokoro(60000);
      const after = await prereqStatus();
      const store = await readStore();
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'kokoro', detail: healthy ? `started ${after.container.name || 'Kokoro'}` : 'start failed' });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, healthy ? 200 : 503, { ok: healthy, steps, detail: after.kokoro.detail, container: after.container, voices: after.voices.ok });
    }

    if (path === '/api/kokoro/restart' && req.method === 'POST') {
      if (process.env.FLY_APP_NAME) return send(res, 501, { error: 'Local only.' });
      const p = await prereqStatus();
      const name = (p.container && p.container.name) || 'kokoro-tts';
      const r = await runCmd('docker', ['restart', name], 90000);
      const healthy = await waitForKokoro(60000);
      const after = await prereqStatus();
      return send(res, healthy ? 200 : 503, { ok: healthy, steps: [{ step: 'docker restart', name, ...r }], detail: after.kokoro.detail });
    }

    if (path === '/api/kokoro/ext-test' && req.method === 'POST') {
      let body = {};
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch (e) {}
      const voice = String(body.voice || 'af_heart').slice(0, 40);
      const input = String(body.text || 'Extension test: this is the exact call the Send to Kokoro TTS extension makes.').slice(0, 500);
      const t0 = Date.now();
      try {
        const r = await fetch(`${KOKORO_BASE}/v1/audio/speech`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model: 'kokoro', input, voice, response_format: 'mp3' }),
          signal: AbortSignal.timeout(60000),
        });
        const buf = Buffer.from(await r.arrayBuffer());
        return send(res, 200, { ok: r.ok, status: r.status, bytes: buf.length, ms: Date.now() - t0, voice, url: `${KOKORO_BASE}/v1/audio/speech` });
      } catch (e) {
        return send(res, 502, { ok: false, error: `Kokoro unreachable on ${KOKORO_BASE} — start it on /kokoro`, detail: e.message, ms: Date.now() - t0, url: `${KOKORO_BASE}/v1/audio/speech` });
      }
    }
    if (path === '/api/kokoro/speak' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const input = String(body.text ?? '').trim().slice(0, 1000);
      const voice = /^[a-z]{2}_[a-z0-9]+$/.test(String(body.voice)) ? body.voice : 'af_heart';
      const speed = Math.min(2, Math.max(0.5, Number(body.speed) || 1));
      if (!input) return send(res, 400, { error: 'text required' });
      try {
        const r = await fetch(`${KOKORO_BASE}/v1/audio/speech`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({ model: 'kokoro', input, voice, speed, response_format: 'mp3' }),
        });
        if (!r.ok) return send(res, 502, { error: `Kokoro HTTP ${r.status}` });
        const audio = Buffer.from(await r.arrayBuffer());
        res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store' });
        return res.end(audio);
      } catch { return send(res, 503, { error: `Kokoro unreachable on ${KOKORO_BASE}` }); }
    }

    if (path === '/api/tts/providers' && req.method === 'GET') {
      return send(res, 200, { providers: ttsProviders(), local: !process.env.FLY_APP_NAME });
    }
    // Live check of every read-aloud voice: synthesises one short line each, returns ok/ms/bytes/route or the error.
    if (path === '/api/tts/test' && (req.method === 'POST' || req.method === 'GET')) {
      const phrase = 'Testing the read-aloud voice: one, two, three.';
      const want = String(url.searchParams.get('provider') || '');
      const ids = Object.keys(TTS_PROVIDERS).filter((p) => !want || p === want);
      const results = await Promise.all(ids.map(async (id) => {
        const t0 = Date.now();
        const base = { provider: id, label: TTS_PROVIDERS[id].label, model: TTS_PROVIDERS[id].model };
        try {
          if (id === 'kokoro') {
            const r = await fetch(`${KOKORO_BASE}/v1/audio/speech`, {
              method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(process.env.FLY_APP_NAME ? 3000 : 20000),
              body: JSON.stringify({ model: 'kokoro', input: phrase, voice: 'bm_daniel', response_format: 'mp3' }),
            });
            if (!r.ok) throw new Error(`Kokoro HTTP ${r.status}`);
            const b = Buffer.from(await r.arrayBuffer());
            return { ...base, ok: b.length > 1000, ms: Date.now() - t0, bytes: b.length, route: 'local', type: 'audio/mpeg' };
          }
          const out = await ttsSynth(id, phrase, {});
          return { ...base, ok: out.audio.length > 1000, ms: Date.now() - t0, bytes: out.audio.length, route: out.route, type: out.type, timedWords: out.words ? out.words.length : 0, ...(out.audio.length > 1000 ? {} : { error: 'audio too short' }) };
        } catch (e) {
          const msg = String(e.message || e).replace(/(sk-or-[\w-]+|Bearer\s+\S+)/g, '[redacted]');
          const hint = id === 'kokoro' && process.env.FLY_APP_NAME ? ' (Kokoro runs on the Mac only; expected on Fly)' : '';
          return { ...base, ok: false, ms: Date.now() - t0, route: id === 'kokoro' ? 'local' : (ttsRoute(id) || 'missing'), error: `${id === 'kokoro' ? `Kokoro unreachable on ${KOKORO_BASE}` : msg}${hint}` };
        }
      }));
      return send(res, 200, { checkedAt: new Date().toISOString(), phrase, results });
    }
    // One endpoint for all three read-aloud voices. Kokoro proxies to KOKORO_BASE; the others use the free models.
    if (path === '/api/tts/speak' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 16 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const provider = TTS_PROVIDERS[body.provider] ? body.provider : 'kokoro';
      const input = String(body.text ?? '').replace(/\s+/g, ' ').trim().slice(0, provider === 'kokoro' ? 1000 : 3000);
      if (!input) return send(res, 400, { error: 'text required' });
      const speed = Math.min(2, Math.max(0.5, Number(body.speed) || 1));
      const voice = typeof body.voice === 'string' ? body.voice.slice(0, 64) : '';
      if (provider === 'kokoro') {
        const kv = /^[a-z]{2}_[a-z0-9]+$/.test(voice) ? voice : 'bm_daniel';
        try {
          const r = await fetch(`${KOKORO_BASE}/v1/audio/speech`, {
            method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
            body: JSON.stringify({ model: 'kokoro', input, voice: kv, speed, response_format: 'mp3' }),
          });
          if (!r.ok) return send(res, 502, { error: `Kokoro HTTP ${r.status}` });
          const audio = Buffer.from(await r.arrayBuffer());
          res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store', 'x-tts-provider': 'kokoro', 'x-tts-route': 'local' });
          return res.end(audio);
        } catch { return send(res, 503, { error: `Kokoro unreachable on ${KOKORO_BASE}` }); }
      }
      try {
        const out = await ttsSynth(provider, input, { voice, speed });
        const headers = { 'content-type': out.type, 'content-length': out.audio.length, 'cache-control': 'no-store', 'x-tts-provider': provider, 'x-tts-route': out.route, 'x-tts-model': out.model };
        const wordsB64 = out.words ? Buffer.from(JSON.stringify(out.words)).toString('base64') : '';
        if (wordsB64 && wordsB64.length < 12000) headers['x-tts-words'] = wordsB64; // else the page times words itself
        res.writeHead(200, headers);
        return res.end(out.audio);
      } catch (e) {
        const msg = String(e.message || e).replace(/(sk-or-[\w-]+|Bearer\s+\S+)/g, '[redacted]');
        return send(res, e.status || 502, { error: msg, provider });
      }
    }

    if (path === '/api/scripts' && req.method === 'GET') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      const sync = await syncDoc(doc);
      const store = await readStore();
      const seed = await loadSeed(doc);
      const meta = { title: seed.title || '', format: seed.format || '', source: seed.source || '', channel: seed.channel || '', duration: seed.duration || '', url: seed.url || '', links: seed.links || [] };
      return send(res, 200, { doc, versions: store[doc].versions, sync, meta });
    }

    // Receive versions from a local workspace and merge them into this (shared) copy.
    if (path === '/api/sync' && req.method === 'POST') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      let body;
      try { body = JSON.parse(await readBody(req, 4 * 1024 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      if (!Array.isArray(body.versions) || body.versions.length > 1000) return send(res, 400, { error: 'versions must be an array (max 1000)' });
      const incoming = body.versions.map(cleanVersion).filter(Boolean);
      const store = await readStore();
      const before = store[doc].versions.length;
      store[doc].versions = mergeVersions(store[doc].versions, incoming); // also collapses duplicate seeds
      const added = store[doc].versions.length - before;
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'synced', detail: `${doc}: ${store[doc].versions.length} versions${added > 0 ? `, +${added} from local` : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { doc, count: store[doc].versions.length });
    }

    if (path === '/api/activity' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { activity: [...store.activity].reverse().slice(0, 150) });
    }

    if (path === '/api/current-page' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.currentPage);
    }

    if (path === '/api/current-page' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 16 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const p = String(body.path || '/').slice(0, 120);
      const label = String(body.label || p).slice(0, 80);
      const note = String(body.note || '').slice(0, 240);
      const store = await readStore();
      store.currentPage = { path: p, label, note, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.currentPage.updatedAt, action: 'current page', detail: `${label} (${p})` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.currentPage);
    }


    // ---------- kanban board (/kanban) ----------
    if (path === '/api/kanban' && req.method === 'GET') {
      const store = await readStore();
      if (store.kanban && syncAuditKanban(store, (await uxAuditSeed()).items)) await writeStore(store);
      return send(res, 200, await mergeKanban(store.kanban));
    }
    if (path === '/api/kanban' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 128 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const statuses = ['todo', 'doing', 'done'];
      const cards = (Array.isArray(body.cards) ? body.cards : []).slice(0, 200).map((c, i) => ({
        id: String(c && c.id ? c.id : `K${Date.now()}${i}`).replace(/[^\w.-]/g, '').slice(0, 30),
        title: String((c && c.title) || '').slice(0, 160),
        note: String((c && c.note) || '').slice(0, 600),
        status: statuses.includes(c && c.status) ? c.status : 'todo',
        order: Number.isFinite(Number(c && c.order)) ? Number(c.order) : i,
        ...(c && /^UX-\d{1,3}$/.test(c.auditId || '') ? { auditId: c.auditId } : {}),
        ...(c && KANBAN_OWNERS.includes(c.owner) && c.source !== 'repo' ? { owner: c.owner } : {}),
        ...(c && c.source === 'repo' ? { source: 'repo', edited: !!c.edited, ...(statuses.includes(c.repoStatus) ? { repoStatus: c.repoStatus } : {}) } : {}),
        updatedAt: new Date().toISOString(),
      })).filter((c) => c.title.trim());
      const store = await readStore();
      // a repo card (§27) missing from the posted board was deleted by the creator: remember it so the sync doesn't bring it back
      const repoIds = new Set(((await repoKanban()).cards || []).map((c) => c && c.id).filter(Boolean));
      const posted = new Set(cards.map((c) => c.id));
      const removed = new Set(((store.kanban && store.kanban.removed) || []).filter((id) => !posted.has(id)));
      (Array.isArray(body.deleted) ? body.deleted : []).map(String).forEach((id) => { if (repoIds.has(id) && !posted.has(id)) removed.add(id); });
      store.kanban = { cards, removed: [...removed].slice(0, 500), updatedAt: new Date().toISOString() };
      const count = (s) => cards.filter((c) => c.status === s).length;
      store.activity.push({ id: randomUUID(), at: store.kanban.updatedAt, action: 'kanban', detail: `${count('todo')} todo · ${count('doing')} doing · ${count('done')} done` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await mergeKanban(store.kanban));
    }

    // ---------- Canva direction board (/canva) ----------
    if (path === '/api/canva' && req.method === 'GET') {
      const store = await readStore();
      const c = store.canva || defaultCanva();
      return send(res, 200, {
        ...c,
        pdfUrl: c.file ? `/api/canva/file?v=${encodeURIComponent(c.file.updatedAt || '')}` : null,
        directionPdfUrl: '/api/canva/direction.pdf',
      });
    }
    if (path === '/api/canva' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 20 * 1024 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const c = store.canva || defaultCanva();
      let changed = false;
      if (typeof body.notes === 'string') { c.notes = body.notes.slice(0, 4000); changed = true; }
      if (body.directions && typeof body.directions === 'object' && !Array.isArray(body.directions)) {
        const dirs = {};
        for (const [k, v] of Object.entries(body.directions).slice(0, 60)) {
          const key = String(k).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
          if (key) dirs[key] = String(v ?? '').slice(0, 1200);
        }
        c.directions = dirs;
        changed = true;
      }
      if (typeof body.pdf === 'string' && body.pdf) {
        const raw = body.pdf.replace(/^data:application\/pdf;base64,/, '').replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(raw)) return send(res, 400, { error: 'pdf must be base64' });
        const buf = Buffer.from(raw, 'base64');
        if (!buf.length || buf.length > 12 * 1024 * 1024) return send(res, 413, { error: 'PDF must be under 12 MB' });
        if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return send(res, 400, { error: 'not a PDF' });
        await mkdir(CANVA_DIR, { recursive: true });
        await writeFile(CANVA_PDF, buf);
        c.file = {
          name: String(body.name || 'canva.pdf').replace(/[\\/\r\n"]/g, ' ').slice(0, 120).trim() || 'canva.pdf',
          size: buf.length,
          updatedAt: new Date().toISOString(),
        };
        changed = true;
      }
      if (!changed) return send(res, 400, { error: 'nothing to update' });
      c.updatedAt = new Date().toISOString();
      store.canva = c;
      store.activity.push({ id: randomUUID(), at: c.updatedAt, action: 'canva', detail: c.file ? `PDF ${c.file.name} (${Math.round(c.file.size / 1024)} KB)` : 'direction saved' });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, canva: c, sync: { mode: 'off' }, pdfUrl: c.file ? `/api/canva/file?v=${encodeURIComponent(c.file.updatedAt || '')}` : null });
    }
    if (path === '/api/canva/file' && req.method === 'GET') {
      const store = await readStore();
      const c = store.canva || defaultCanva();
      if (!c.file || !existsSync(CANVA_PDF)) return send(res, 404, { error: 'no PDF imported' });
      const buf = await readFile(CANVA_PDF);
      const download = url.searchParams.get('download') === '1';
      res.writeHead(200, {
        'content-type': 'application/pdf',
        'content-length': buf.length,
        'cache-control': 'no-store',
        'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${c.file.name.replace(/"/g, '')}"`,
      });
      return res.end(buf);
    }
    if (path === '/api/canva/file' && req.method === 'DELETE') {
      const store = await readStore();
      if (existsSync(CANVA_PDF)) await rm(CANVA_PDF, { force: true });
      store.canva = { ...(store.canva || defaultCanva()), file: null, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.canva.updatedAt, action: 'canva', detail: 'PDF removed' });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, canva: store.canva });
    }
    if (path === '/api/canva/direction.pdf' && req.method === 'GET') {
      const store = await readStore();
      const c = store.canva || defaultCanva();
      const latest = (store.ours?.versions || []).slice(-1)[0];
      const scenes = (latest?.scenes || []).map((s) => ({ id: s.id, name: s.name }));
      const pdf = buildDirectionPdf(c, scenes, latest?.label || '');
      res.writeHead(200, {
        'content-type': 'application/pdf',
        'content-length': pdf.length,
        'content-disposition': 'attachment; filename="forward-deployed-engineer-canva-direction.pdf"',
        'cache-control': 'no-store',
      });
      return res.end(pdf);
    }
    if (path === '/api/canva/stage-deck' && req.method === 'GET') {
      const store = await readStore();
      const { pdf } = buildStageDeckPdf(await stageDeckData(store));
      res.writeHead(200, {
        'content-type': 'application/pdf',
        'content-length': pdf.length,
        'content-disposition': 'attachment; filename="forward-deployed-engineer-stage-deck.pdf"',
        'cache-control': 'no-store',
      });
      return res.end(pdf);
    }
    if (path === '/api/canva/stage-deck' && req.method === 'POST') {
      const store = await readStore();
      const { pdf, pages } = buildStageDeckPdf(await stageDeckData(store));
      await mkdir(CANVA_DIR, { recursive: true });
      await writeFile(CANVA_PDF, pdf);
      const at = new Date().toISOString();
      store.canva = {
        ...(store.canva || defaultCanva()),
        file: { name: `forward-deployed-engineer-stage-${at.slice(0, 10)}.pdf`, size: pdf.length, updatedAt: at },
        updatedAt: at,
      };
      store.activity.push({ id: randomUUID(), at, action: 'canva', detail: `stage deck generated (${pages} pages) and placed as the source PDF` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, canva: store.canva, pages, sync: { mode: 'off' }, pdfUrl: `/api/canva/file?v=${encodeURIComponent(at)}` });
    }

    // ---------- pre-production strategy (/strategy) ----------
    // ---------- Why page (/why, spec §18) ----------
    if (path === '/api/why' && req.method === 'GET') {
      const store = await readStore();
      const why = store.why || defaultWhy();
      return send(res, 200, { ...why, totals: { planned: whyTotal(why.criteria, 'planned'), actual: whyTotal(why.criteria, 'actual') } });
    }

    if (path === '/api/why' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 32 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.why = sanitizeWhy(body);
      const totals = { planned: whyTotal(store.why.criteria, 'planned'), actual: whyTotal(store.why.criteria, 'actual') };
      store.activity.push({ id: randomUUID(), at: store.why.updatedAt, action: 'why', detail: `why score: planned ${totals.planned ?? '–'}/100 · actual ${totals.actual ?? '–'}/100` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.why, totals, label: 'why score' });
    }

    // ---------- YouTube ads at minimum spend (/ads, spec §6.2) ----------
    if (path === '/api/ads' && req.method === 'GET') {
      const store = await readStore();
      const ads = store.ads || defaultAds();
      return send(res, 200, { ...ads, estimate: adsEstimate(ads) });
    }

    if (path === '/api/ads' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 16 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.ads = sanitizeAds(body);
      const est = adsEstimate(store.ads);
      store.activity.push({ id: randomUUID(), at: store.ads.updatedAt, action: 'ads', detail: `ads plan: cap ${store.ads.totalCap} ${store.ads.currency} · ${store.ads.dailyBudget}/day · ${est.days} days` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.ads, estimate: est, label: 'ads plan' });
    }

    if (path === '/api/ads/status' && req.method === 'GET') {
      return send(res, 200, await adsStatus(await readStore()));
    }

    if (path === '/api/ads/prereqs' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 4 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const id = String(body && body.id || '');
      if (!ADS_MANUAL.some((m) => m.id === id)) return send(res, 400, { error: 'unknown ads prerequisite' });
      const store = await readStore();
      store.adsPrereqs = store.adsPrereqs || {};
      const at = new Date().toISOString();
      store.adsPrereqs[id] = { done: body.done === true, at };
      store.activity.push({ id: randomUUID(), at, action: 'ads', detail: `ads prerequisite ${id}: ${body.done === true ? 'done' : 'not done'}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await adsStatus(store));
    }

    if (path === '/api/ads/guard.js' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, buildAdsGuardScript(store.ads || defaultAds()), 'text/javascript; charset=utf-8');
    }

    // ---------- Script questions (/questions, spec §16.1) ----------
    if (path === '/api/questions' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.questions || { items: [], updatedAt: null });
    }

    if (path === '/api/questions' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 256 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.questions = sanitizeQuestions(body);
      const open = store.questions.items.filter((q) => q.status === 'open').length;
      store.activity.push({ id: randomUUID(), at: store.questions.updatedAt, action: 'questions', detail: `script questions: ${store.questions.items.length} total · ${open} open` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.questions, label: 'questions' });
    }

    // ---------- Cost ledger (/cost, spec §18.1) ----------
    if (path === '/api/cost' && req.method === 'GET') {
      const store = await readStore();
      const ads = store.ads || defaultAds();
      const summary = await costSummary(store);
      return send(res, 200, {
        ...(store.cost || defaultCost()),
        ads: { currency: ads.currency, totalCap: ads.totalCap, spend: ads.results ? ads.results.spend : null, campaignName: ads.campaignName },
        summary: {
          assetLines: summary.assetLines,
          assetTotalUsd: summary.assetTotalUsd,
          totalUsd: summary.totalUsd,
          ledgerTotalUsd: summary.ledgerTotalUsd,
          totals: summary.totals,
          confirmLines: summary.confirmLines,
          script: summary.script,
          opportunity: summary.opportunity,
        },
      });
    }

    if (path === '/api/cost' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 128 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.cost = sanitizeCost(body);
      store.activity.push({ id: randomUUID(), at: store.cost.updatedAt, action: 'cost', detail: `cost ledger: ${store.cost.lines.length} lines` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.cost, label: 'cost ledger' });
    }

    // ---------- Emoji dictionary (/emojis, spec §16.2) ----------
    // ---------- ✅ Selected to be used (v0.7.85, spec §16.13): one list of the emojis and graphics the creator picked ----------
    // Consumers (animation plan, slides, render, Co-Producer) read this instead of the two pages' raw state.
    if (path === '/api/selected' && req.method === 'GET') {
      const store = await readStore();
      const emojis = ((store.emojis || defaultEmojis()).items || []).filter((e) => e.use).map(({ emoji, word, note }) => ({ emoji, word, note }));
      let seed = { beats: [], types: [] };
      try { seed = JSON.parse(await readFile(join(PUBLIC, 'data', 'graphics.json'), 'utf8')); } catch { /* seed missing: no graphics */ }
      const gl = (store.layouts && store.layouts.graphics) || {};
      const sel = gl.selected && typeof gl.selected === 'object' ? gl.selected : {};
      const typeName = Object.fromEntries((seed.types || []).map((t) => [t.id, `${t.emoji} ${t.name}`]));
      const graphics = (seed.beats || []).filter((b) => sel[`${b.scene}|${b.cue}`]).map((b) => ({ scene: b.scene, cue: b.cue, type: b.type, typeName: typeName[b.type] || b.type, note: b.note, svg: b.svg || null, file: b.svg ? `/video/assets/graphics/draft/${b.svg}.svg` : null }));
      // 💫 Animations (v0.7.86, spec §16.14): selected beats with their style and the plan fx it maps to.
      let aseed = { styles: [], byGraphicType: {} };
      try { aseed = JSON.parse(await readFile(join(PUBLIC, 'data', 'animations.json'), 'utf8')); } catch { /* seed missing */ }
      const al = (store.layouts && store.layouts.animations) || {};
      const ab = al.beats && typeof al.beats === 'object' ? al.beats : {};
      const styleBy = Object.fromEntries((aseed.styles || []).map((x) => [x.id, x]));
      const animations = (seed.beats || []).filter((b) => b.svg && ab[`${b.scene}|${b.cue}`] && ab[`${b.scene}|${b.cue}`].selected).map((b) => {
        const id = String(ab[`${b.scene}|${b.cue}`].style || (aseed.byGraphicType || {})[b.type] || 'build-fade');
        const st = styleBy[id] || {};
        return { scene: b.scene, cue: b.cue, svg: b.svg, file: `/video/assets/graphics/draft/${b.svg}.svg`, style: id, styleName: st.name || id, fx: st.fx || null, how: st.how || null };
      });
      const styles = (aseed.styles || []).filter((x) => al.styles && al.styles[x.id]).map(({ id, name, fx, how }) => ({ id, name, fx, how }));
      // 🏷️ Lower thirds (v0.7.94, spec §16.16): selected strips with the creator's edited text, in script order.
      let lseed = { items: [], kinds: {} };
      try { lseed = JSON.parse(await readFile(join(PUBLIC, 'data', 'lower-thirds.json'), 'utf8')); } catch { /* seed missing */ }
      const ll = (store.layouts && store.layouts['lower-thirds']) || {};
      const lsel = ll.selected && typeof ll.selected === 'object' ? ll.selected : {};
      const ledit = ll.edits && typeof ll.edits === 'object' ? ll.edits : {};
      const lowerThirds = (lseed.items || []).filter((x) => lsel[x.id]).map((x) => {
        const e = ledit[x.id] || {};
        const line1 = String(e.line1 != null ? e.line1 : x.line1).slice(0, 80);
        const line2 = String(e.line2 != null ? e.line2 : x.line2).slice(0, 120);
        return { id: x.id, kind: x.kind, kindName: (lseed.kinds || {})[x.kind] || x.kind, scene: x.scene, cue: x.cue, line1, line2, style: 'lower-third', needsConfirm: /\[CONFIRM/.test(line1 + line2) };
      });
      // 🎵 Sound & music (v0.7.100, spec §16.21): selected beds and effects with the AI fit and the creator's score/note.
      let sseed = { items: [], sounds: [] };
      try { sseed = JSON.parse(await readFile(join(PUBLIC, 'data', 'sound.json'), 'utf8')); } catch { /* seed missing */ }
      const sl = (store.layouts && store.layouts.sound) || {};
      const ssel = sl.selected && typeof sl.selected === 'object' ? sl.selected : {};
      const sscore = sl.scores && typeof sl.scores === 'object' ? sl.scores : {};
      const snote = sl.notes && typeof sl.notes === 'object' ? sl.notes : {};
      const sndBy = Object.fromEntries((sseed.sounds || []).map((x) => [x.id, x]));
      const soundSel = (sseed.items || []).filter((x) => ssel[x.id]).map((x) => {
        const yours = Math.round(Number(sscore[x.id]));
        return { id: x.id, kind: x.kind, scene: x.scene, cue: x.cue, sound: x.sound, soundName: (sndBy[x.sound] || {}).name || x.sound, fit: x.fit, yourScore: yours >= 1 && yours <= 5 ? yours : null, note: String(snote[x.id] || '').slice(0, 400) };
      });
      const sound = { music: soundSel.filter((x) => x.kind === 'music'), sfx: soundSel.filter((x) => x.kind === 'sfx') };
      return send(res, 200, { emojis, graphics, animations, styles, lowerThirds, sound, counts: { emojis: emojis.length, graphics: graphics.length, animations: animations.length, styles: styles.length, lowerThirds: lowerThirds.length, music: sound.music.length, sfx: sound.sfx.length }, updatedAt: [gl.updatedAt, al.updatedAt, ll.updatedAt, sl.updatedAt].filter(Boolean).sort().pop() || null });
    }

    if (path === '/api/emojis' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.emojis || defaultEmojis());
    }

    if (path === '/api/emojis' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 64 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.emojis = sanitizeEmojis(body);
      store.activity.push({ id: randomUUID(), at: store.emojis.updatedAt, action: 'emojis', detail: `emoji dictionary: ${store.emojis.items.length} entries` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.emojis, label: 'emoji dictionary' });
    }

    // ---------- Retro (/retro, spec §6.3) ----------
    if (path === '/api/retro' && req.method === 'GET') {
      const store = await readStore();
      const ads = store.ads || defaultAds();
      const why = store.why || defaultWhy();
      const cs = await costSummary(store);
      return send(res, 200, {
        ...(store.retro || defaultRetro()),
        questions: RETRO_QUESTIONS,
        ads: { ...ads, estimate: adsEstimate(ads) },
        why: { planned: whyTotal(why.criteria, 'planned'), actual: whyTotal(why.criteria, 'actual') },
        cost: {
          totalUsd: cs.totalUsd,
          ledgerTotalUsd: cs.ledgerTotalUsd,
          assetTotalUsd: cs.assetTotalUsd,
          opportunityCostUsd: cs.opportunity.opportunityCostUsd,
          estimatedHours: cs.opportunity.estimatedHours,
          hourlyRate: cs.opportunity.hourlyRate,
          totals: cs.totals,
        },
      });
    }

    if (path === '/api/retro' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 96 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      store.retro = sanitizeRetro(body);
      const filled = Object.values(store.retro.answers).filter(Boolean).length;
      store.activity.push({ id: randomUUID(), at: store.retro.updatedAt, action: 'retro', detail: `retro: ${filled}/${RETRO_QUESTIONS.length} answers · ${store.retro.learnings.length} learnings · verdict ${store.retro.verdict || '–'}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ...store.retro, questions: RETRO_QUESTIONS, label: 'retro' });
    }

    if (path === '/api/strategy' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.strategy || defaultStrategy());
    }

    if (path === '/api/strategy' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 128 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const items = (Array.isArray(body.items) ? body.items : []).slice(0, 40).map((x, i) => ({
        id: String(x && x.id ? x.id : `P${i + 1}`).replace(/[^\w.-]/g, '').slice(0, 20) || `P${i + 1}`,
        title: String((x && x.title) || '').slice(0, 160),
        detail: String((x && x.detail) || '').slice(0, 800),
        note: String((x && x.note) || '').slice(0, 400),
        status: ['proposed', 'approved', 'hold'].includes(x && x.status) ? x.status : 'proposed',
      })).filter((x) => x.title.trim());
      const brief = String(body.brief || '').slice(0, 20000);
      const note = String(body.note || '').slice(0, 200);
      const store = await readStore();
      const approved = items.filter((x) => x.status === 'approved').length;
      store.strategy = { items, brief, updatedAt: new Date().toISOString() };
      if (items.length && approved === items.length) {
        store.workflow = store.workflow || {};
        store.workflow.done = store.workflow.done || {};
        store.workflow.done['script.strategy'] = true;
        store.workflow.note = 'All strategy items approved — workflow task auto-ticked.';
        store.workflow.updatedAt = store.strategy.updatedAt;
      }
      const detail = note
        ? `${note} · ${approved}/${items.length} approved`
        : `${approved}/${items.length} pre-production items approved`;
      store.activity.push({ id: randomUUID(), at: store.strategy.updatedAt, action: 'strategy', detail });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.strategy);
    }

    // ---------- OKR progress + line deletions (/okr) ----------
    if (path === '/api/okr' && req.method === 'GET') {
      const store = await readStore();
      const p = (store.okr && store.okr.progress) || {};
      return send(res, 200, {
        hidden: store.okrHidden || [],
        progress: { ticks: p.ticks || {}, status: p.status || {}, rounds: Number(p.rounds) || 0, notes: p.notes || {}, total: Number(p.total) || 0, updatedAt: p.updatedAt || null },
      });
    }

    if (path === '/api/okr' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 128 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const store = await readStore();
      if (Array.isArray(body.hidden)) {
        store.okrHidden = body.hidden
          .map((id) => String(id).replace(/[^\w.-]/g, '').slice(0, 40))
          .filter(Boolean)
          .slice(0, 200);
      }
      if (body.progress && typeof body.progress === 'object') {
        const prev = (store.okr && store.okr.progress) || {};
        const ticks = {};
        const rawTicks = body.progress.ticks && typeof body.progress.ticks === 'object' ? body.progress.ticks : prev.ticks || {};
        for (const [k, v] of Object.entries(rawTicks).slice(0, 400)) {
          const key = String(k).replace(/[^\w.-]/g, '').slice(0, 80);
          if (key && (v === true || v)) ticks[key] = true;
        }
        const OKR_STATUSES = ['Not started', 'In progress', 'Done', 'Blocked'];
        const rawStatus = body.progress.status && typeof body.progress.status === 'object' ? body.progress.status : prev.status || {};
        const okrStatus = {};
        for (const [k, v] of Object.entries(rawStatus).slice(0, 400)) {
          const key = String(k).replace(/[^\w.-]/g, '').slice(0, 80);
          if (key && OKR_STATUSES.includes(v)) okrStatus[key] = v;
        }
        store.okr = {
          progress: {
            ticks,
            status: okrStatus,
            rounds: Math.max(0, Math.min(999, Math.round(Number(body.progress.rounds ?? prev.rounds ?? 0)) || 0)),
            notes: cleanKeyMap(body.progress.notes ?? prev.notes, 100, 2000),
            total: Math.max(0, Math.min(400, Math.round(Number(body.progress.total ?? prev.total ?? 0)) || 0)),
            updatedAt: new Date().toISOString(),
          },
        };
        store.activity.push({ id: randomUUID(), at: store.okr.progress.updatedAt, action: 'okr', detail: `okr progress: ${Object.keys(ticks).length} tick(s) · ${store.okr.progress.rounds} round(s)` });
        store.activity = store.activity.slice(-300);
      }
      await writeStore(store);
      const p = store.okr?.progress || {};
      return send(res, 200, { hidden: store.okrHidden || [], progress: { ticks: p.ticks || {}, status: p.status || {}, rounds: Number(p.rounds) || 0, notes: p.notes || {}, total: Number(p.total) || 0, updatedAt: p.updatedAt || null } });
    }

    // ---------- menu manager (/menu) ----------
    if (path === '/api/version' && req.method === 'GET') {
      return send(res, 200, {
        version: APP_VERSION,
        deployedAt: (DEPLOY && DEPLOY.at) || SERVER_STARTED_AT,
        machine: (DEPLOY && DEPLOY.machine) || process.env.FLY_MACHINE_VERSION || 'local',
        host: (DEPLOY && DEPLOY.host) || (process.env.FLY_APP_NAME ? `${process.env.FLY_APP_NAME}.fly.dev` : 'localhost'),
        startedAt: SERVER_STARTED_AT,
        fly: !!process.env.FLY_APP_NAME,
      });
    }

    // MASTER_SPEC §5.6 🎬 Production: the A-roll shoot-day board (day details, gear check, per-scene status/takes).
    if (path === '/api/production' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.production || { day: {}, gear: {}, scenes: {}, updatedAt: null });
    }
    if (path === '/api/production' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const prev = store.production || { day: {}, gear: {}, scenes: {} };
      const STATUS = ['todo', 'shot', 'good', 'reshoot'];
      const str = (v, n) => String(v ?? '').slice(0, n);
      const day = body.day && typeof body.day === 'object' ? { date: str(body.day.date, 20), call: str(body.day.call, 10), location: str(body.day.location, 120), notes: str(body.day.notes, 2000) } : prev.day;
      const gear = {};
      if (body.gear && typeof body.gear === 'object') for (const [k, v] of Object.entries(body.gear).slice(0, 60)) gear[str(k, 40).replace(/[^\w-]/g, '')] = !!v;
      const scenes = {};
      if (body.scenes && typeof body.scenes === 'object') {
        for (const [k, v] of Object.entries(body.scenes).slice(0, 60)) {
          const id = str(k, 20).replace(/[^\w-]/g, '');
          if (!id || !v || typeof v !== 'object') continue;
          scenes[id] = { status: STATUS.includes(v.status) ? v.status : 'todo', takes: Math.max(0, Math.min(99, Number(v.takes) || 0)), best: str(v.best, 40), note: str(v.note, 600) };
        }
      }
      store.production = { day, gear: body.gear ? gear : prev.gear, scenes: body.scenes ? scenes : prev.scenes, updatedAt: new Date().toISOString() };
      if (body.note && !/^flush/.test(String(body.note))) { store.activity.push({ id: randomUUID(), at: store.production.updatedAt, action: 'production', detail: str(body.note, 160) }); store.activity = store.activity.slice(-300); }
      await writeStore(store);
      return send(res, 200, store.production);
    }

    // MASTER_SPEC §21 🧠 Lessons & prevention: gate ticks + the issue inbox. Lessons themselves live in public/data/lessons.json.
    if (path === '/api/lessons' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.lessons || { checks: {}, notes: {}, inbox: [], updatedAt: null });
    }
    if (path === '/api/lessons' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const prev = store.lessons || { checks: {}, notes: {}, inbox: [] };
      const str = (v, n) => String(v ?? '').slice(0, n);
      const key = (k) => str(k, 40).replace(/[^\w-]/g, '');
      const checks = {}, notes = {};
      if (body.checks && typeof body.checks === 'object') for (const [k, v] of Object.entries(body.checks).slice(0, 120)) if (key(k)) checks[key(k)] = !!v;
      if (body.notes && typeof body.notes === 'object') for (const [k, v] of Object.entries(body.notes).slice(0, 120)) if (key(k) && String(v).trim()) notes[key(k)] = str(v, 400);
      const inbox = Array.isArray(body.inbox) ? body.inbox.slice(0, 200).map((x) => ({
        id: key(x && x.id) || randomUUID().slice(0, 8),
        at: str(x && x.at, 30) || new Date().toISOString(),
        area: str(x && x.area, 40),
        text: str(x && x.text, 600),
        done: !!(x && x.done),
      })).filter((x) => x.text.trim()) : prev.inbox;
      store.lessons = { checks: body.checks ? checks : prev.checks, notes: body.notes ? notes : prev.notes, inbox, updatedAt: new Date().toISOString() };
      if (body.note && !/^flush/.test(String(body.note))) { store.activity.push({ id: randomUUID(), at: store.lessons.updatedAt, action: 'lessons', detail: str(body.note, 160) }); store.activity = store.activity.slice(-300); }
      await writeStore(store);
      return send(res, 200, store.lessons);
    }

    if (path === '/api/menu' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.menu || defaultMenu());
    }

    // ---------- UX-30 optional pages per video (/menu) ----------
    if (path === '/api/optional-pages' && req.method === 'GET') {
      const store = await readStore();
      const op = { ...defaultOptionalPages(), ...(store.optionalPages || {}) };
      return send(res, 200, { pages: OPTIONAL_PAGES.map((key) => ({ key, used: !op.skipped[key] })), skipped: op.skipped, updatedAt: op.updatedAt });
    }
    if (path === '/api/optional-pages' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const key = String((body && body.key) || '').replace(/[^\w-]/g, '');
      if (!OPTIONAL_PAGES.includes(key)) return send(res, 400, { error: 'not an optional page' });
      const used = !!(body && body.used);
      const store = await readStore();
      const op = { ...defaultOptionalPages(), ...(store.optionalPages || {}) };
      const skipped = { ...op.skipped };
      if (used) delete skipped[key]; else skipped[key] = true;
      store.optionalPages = { skipped, updatedAt: new Date().toISOString() };
      // a skipped page also leaves both menus (same hidden list as /menu); using it again shows it again
      const menu = store.menu || defaultMenu();
      const hidden = new Set(Array.isArray(menu.hidden) ? menu.hidden : []);
      if (used) hidden.delete(key); else hidden.add(key);
      store.menu = { ...menu, hidden: [...hidden], updatedAt: store.optionalPages.updatedAt };
      store.activity.push({ id: randomUUID(), at: store.optionalPages.updatedAt, action: 'optional-pages', detail: `${key} ${used ? 'used in this video' : 'skipped for this video'}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { pages: OPTIONAL_PAGES.map((k) => ({ key: k, used: !skipped[k] })), skipped, updatedAt: store.optionalPages.updatedAt });
    }

    // ---------- ⚠️ Risk register (/risks, spec §31) ----------
    // Artifact images (spec §16.12): list, upload (images only, ≤ 8 MB, sniffed), retry Azure, edit note, delete.
    if (path === '/api/artifacts' && req.method === 'GET') {
      await artifactOcrReady();
      return send(res, 200, artifactsView(await readStore()));
    }
    if (path === '/api/artifacts' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, Math.ceil(ARTIFACT_MAX_BYTES * 1.4) + 64 * 1024)); } catch (err) { return send(res, err.message === 'payload too large' ? 413 : 400, { error: err.message === 'payload too large' ? 'image must be 8 MB or less' : 'bad json' }); }
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const txt2 = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n); // keeps line breaks
      const store = await readStore();
      store.artifacts = store.artifacts || { items: [] };
      const list = store.artifacts.items;
      const at = new Date().toISOString();
      if (body && body.id) {
        const item = list.find((x) => x.id === String(body.id));
        if (!item) return send(res, 404, { error: 'unknown artifact id' });
        if (body.retry) {
          const buf = await readFile(join(ARTIFACTS_DIR, item.file)).catch(() => null);
          if (!buf) return send(res, 404, { error: 'local copy missing' });
          item.azure = await artifactPushAzure(item, buf);
        }
        if (body.ocr) {
          if (!(await artifactOcrReady())) item.ocr = { ok: false, error: 'tesseract is not installed on this server', at: new Date().toISOString() };
          else item.ocr = await artifactOcr(join(ARTIFACTS_DIR, item.file));
        }
        if (typeof body.ocrText === 'string') item.ocr = { ...(item.ocr || {}), ok: true, text: txt2(body.ocrText, 20000), edited: true, at: new Date().toISOString() };
        if (typeof body.note === 'string') item.note = txt(body.note, 600);
        if (typeof body.before === 'string') item.before = txt2(body.before, 4000);
        if (typeof body.after === 'string') item.after = txt2(body.after, 4000);
        if (typeof body.title === 'string') item.title = txt(body.title, 120) || item.title;
        if (Array.isArray(body.tags)) item.tags = body.tags.slice(0, 8).map((t) => txt(t, 30)).filter(Boolean);
        item.updatedAt = at;
        await writeStore(store);
        return send(res, 200, { ok: true, item: { ...item, img: `/api/artifact-image?id=${item.id}` }, azure: artifactAzureInfo() });
      }
      if (list.length >= ARTIFACT_MAX_COUNT) return send(res, 409, { error: `limit of ${ARTIFACT_MAX_COUNT} images reached; delete some first` });
      const raw = String((body && body.data) || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
      if (!raw || !/^[A-Za-z0-9+/=]+$/.test(raw)) return send(res, 400, { error: 'image data (base64) required' });
      const buf = Buffer.from(raw, 'base64');
      if (!buf.length) return send(res, 400, { error: 'empty image' });
      if (buf.length > ARTIFACT_MAX_BYTES) return send(res, 413, { error: 'image must be 8 MB or less' });
      const ext = artifactSniff(buf);
      if (!ext) return send(res, 415, { error: 'only PNG, JPEG, WebP or GIF images' });
      const id = randomUUID();
      const name = txt(body.name, 120).replace(/[^\w .()-]/g, '_') || `image.${ext}`;
      const item = {
        id, file: `${id}.${ext}`, blob: '', type: ARTIFACT_TYPES[ext], size: buf.length,
        name, title: txt(body.title, 120) || name.replace(/\.[^.]+$/, ''), note: txt(body.note, 600),
        tags: Array.isArray(body.tags) ? body.tags.slice(0, 8).map((t) => txt(t, 30)).filter(Boolean) : [],
        before: txt2(body.before, 4000), after: txt2(body.after, 4000),
        createdAt: at, updatedAt: at,
      };
      item.blob = `${PKG_NAME}/artifacts/${artifactReadable(item)}`;
      await mkdir(ARTIFACTS_DIR, { recursive: true });
      await writeFile(join(ARTIFACTS_DIR, item.file), buf);
      item.azure = await artifactPushAzure(item, buf);
      if (body.ocr !== false && (await artifactOcrReady())) item.ocr = await artifactOcr(join(ARTIFACTS_DIR, item.file));
      list.push(item);
      store.activity.push({ id: randomUUID(), at, action: 'artifacts', detail: `🖼️ artifact uploaded: ${item.title}${item.azure.ok ? ' (Azure ✓)' : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, { ok: true, item: { ...item, img: `/api/artifact-image?id=${id}` }, azure: artifactAzureInfo() });
    }
    if (path === '/api/artifacts' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const list = ((store.artifacts || {}).items || []);
      const item = list.find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'unknown artifact id' });
      if (url.searchParams.get('confirm') !== '1') return send(res, 409, { error: 'confirm=1 required', needsConfirm: true });
      await rm(join(ARTIFACTS_DIR, item.file), { force: true });
      let azure = { ok: false, reason: 'Azure not configured' };
      const blobUrl = artifactBlobUrl(item.blob);
      if (blobUrl) {
        try { const r = await fetch(blobUrl, { method: 'DELETE', signal: AbortSignal.timeout(10000) }); azure = { ok: r.ok || r.status === 404, status: r.status }; } catch (err) { azure = { ok: false, reason: 'Azure delete failed' }; }
      }
      store.artifacts.items = list.filter((x) => x.id !== id);
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'artifacts', detail: `🖼️ artifact deleted: ${item.title}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, removed: id, azure });
    }
    // ⬇️ Bulk download: one zip with the images (readable names), index.md (text above/below, OCR, notes) and artifacts.json.
    if (path === '/api/artifacts.zip' && req.method === 'GET') {
      const store = await readStore();
      let items = ((store.artifacts || {}).items || []).slice();
      const ids = String(url.searchParams.get('ids') || '').split(',').map((s) => s.replace(/[^\w-]/g, '')).filter(Boolean);
      if (ids.length) items = items.filter((x) => ids.includes(x.id));
      if (!items.length) return send(res, 404, { error: 'no images to download' });
      const root = `${PKG_NAME}-artifacts-${new Date().toISOString().slice(0, 10)}`;
      res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${root}.zip"`, 'cache-control': 'no-store' });
      const zip = createZipStream(res);
      const host = req.headers.host ? `${process.env.FLY_APP_NAME ? 'https' : 'http'}://${req.headers.host}` : '';
      const kept = [];
      for (const x of items) {
        const buf = await artifactBytes(x);
        if (!buf) continue;
        zip.add(`${root}/artifacts/${artifactReadable(x)}`, buf, new Date(x.createdAt || Date.now()));
        kept.push(x);
      }
      zip.add(`${root}/index.md`, Buffer.from(artifactMarkdown(kept, host), 'utf8'));
      zip.add(`${root}/artifacts.json`, Buffer.from(JSON.stringify({ video: PKG_NAME, exportedAt: new Date().toISOString(), items: kept.map(({ azure, ...x }) => ({ ...x, file: `artifacts/${artifactReadable(x)}`, inAzure: !!(azure && azure.ok) })) }, null, 2), 'utf8'));
      zip.end();
      return;
    }
    if (path === '/api/artifact-image' && req.method === 'GET') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const item = (((store.artifacts || {}).items) || []).find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'no image' });
      const buf = await artifactBytes(item);
      if (!buf) return send(res, 404, { error: 'image file missing' });
      res.writeHead(200, { 'content-type': item.type, 'content-length': buf.length, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" });
      return res.end(buf);
    }
    // 📼 Media library (spec §16.15): list, upload (raw bytes, type sniffed, ≤ 200 MB), edit + script links, retry Azure, delete, serve.
    if (path === '/api/media' && req.method === 'GET') {
      return send(res, 200, mediaView(await readStore()));
    }
    if (path === '/api/media/upload' && req.method === 'POST') {
      const q = url.searchParams;
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const declared = Number(req.headers['content-length'] || 0);
      if (declared > MEDIA_MAX_BYTES) { req.resume(); return send(res, 413, { error: 'files must be 200 MB or less' }); }
      let store = await readStore();
      if ((((store.media || {}).items) || []).length >= MEDIA_MAX_COUNT) { req.resume(); return send(res, 409, { error: `limit of ${MEDIA_MAX_COUNT} files reached; delete some first` }); }
      if (declared && (await mediaFreeBytes()) - declared < MEDIA_MIN_FREE) { req.resume(); return send(res, 507, { error: 'not enough free space on the server volume for this file' }); }
      const id = randomUUID();
      await mkdir(MEDIA_DIR, { recursive: true });
      const tmp = join(MEDIA_DIR, `.${id}.part`);
      let size = 0;
      let head = Buffer.alloc(0);
      try {
        await new Promise((ok, fail) => {
          const out = createWriteStream(tmp);
          req.on('data', (c) => {
            size += c.length;
            if (head.length < 64) head = Buffer.concat([head, c.subarray(0, 64 - head.length)]);
            if (size > MEDIA_MAX_BYTES) { req.destroy(); out.destroy(); fail(new Error('too large')); return; }
            if (!out.write(c)) { req.pause(); out.once('drain', () => req.resume()); }
          });
          req.on('end', () => out.end(ok));
          req.on('error', fail);
          out.on('error', fail);
        });
      } catch (err) {
        await rm(tmp, { force: true });
        if (err.message === 'too large') return send(res, 413, { error: 'files must be 200 MB or less' });
        return send(res, 400, { error: 'upload interrupted' });
      }
      const name = txt(q.get('name'), 120).replace(/[^\w .()-]/g, '_') || 'file';
      if (!size) { await rm(tmp, { force: true }); return send(res, 400, { error: 'empty file' }); }
      let ext = mediaSniff(head, name);
      if (!ext && size <= 2 * 1024 * 1024) ext = mediaIsText(await readFile(tmp), name);
      if (!ext) { const e = name.toLowerCase().includes('.') ? name.toLowerCase().split('.').pop() : ''; ext = e === 'htm' ? 'html' : MEDIA_SAFE_EXT.test(e) && !MEDIA_TYPES[e] ? e : 'bin'; } // a file whose bytes don't match its claimed media type is kept as a plain download
      const at = new Date().toISOString();
      let links = [];
      try { links = mediaSanitizeLinks(JSON.parse(q.get('links') || '[]')); } catch { links = []; }
      const [type, kind] = mediaTypeOf(ext);
      const item = {
        id, file: `${id}.${ext}`, ext, blob: '', type, kind, size, name,
        title: txt(q.get('title'), 120) || name.replace(/\.[^.]+$/, ''), note: txt(q.get('note'), 600),
        tags: String(q.get('tags') || '').split(',').slice(0, 8).map((t) => txt(t, 30)).filter(Boolean),
        links, createdAt: at, updatedAt: at,
      };
      item.blob = `${PKG_NAME}/media/${mediaReadable(item)}`;
      await rename(tmp, join(MEDIA_DIR, item.file));
      item.azure = await mediaPushAzure(item);
      store = await readStore();
      store.media = store.media || { items: [] };
      store.media.items.push(item);
      store.activity.push({ id: randomUUID(), at, action: 'media', detail: `📼 media uploaded: ${item.title} (${kind})${item.azure.ok ? ' (Azure ✓)' : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, { ok: true, item: { ...item, src: `/api/media-file?id=${id}`, readable: mediaReadable(item) }, azure: mediaView(store).azure });
    }
    if (path === '/api/media' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const store = await readStore();
      const item = (((store.media || {}).items) || []).find((x) => x.id === String((body && body.id) || ''));
      if (!item) return send(res, 404, { error: 'unknown media id' });
      if (body.retry) item.azure = existsSync(join(MEDIA_DIR, item.file)) ? await mediaPushAzure(item) : { ok: false, reason: 'local copy missing', at: new Date().toISOString() };
      if (typeof body.title === 'string') item.title = txt(body.title, 120) || item.title;
      if (typeof body.note === 'string') item.note = txt(body.note, 600);
      if (Array.isArray(body.tags)) item.tags = body.tags.slice(0, 8).map((t) => txt(t, 30)).filter(Boolean);
      if (Array.isArray(body.links)) item.links = mediaSanitizeLinks(body.links);
      item.updatedAt = new Date().toISOString();
      await writeStore(store);
      return send(res, 200, { ok: true, item: { ...item, src: `/api/media-file?id=${item.id}`, readable: mediaReadable(item) } });
    }
    if (path === '/api/media' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const list = ((store.media || {}).items || []);
      const item = list.find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'unknown media id' });
      if (url.searchParams.get('confirm') !== '1') return send(res, 409, { error: 'confirm=1 required', needsConfirm: true });
      await rm(join(MEDIA_DIR, item.file), { force: true });
      let azure = { ok: false, reason: 'Azure not configured' };
      const blobUrl = artifactBlobUrl(item.blob);
      if (blobUrl) {
        try { const r = await fetch(blobUrl, { method: 'DELETE', signal: AbortSignal.timeout(10000) }); azure = { ok: r.ok || r.status === 404, status: r.status }; } catch { azure = { ok: false, reason: 'Azure delete failed' }; }
      }
      store.media.items = list.filter((x) => x.id !== id);
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'media', detail: `📼 media deleted: ${item.title}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, removed: id, azure });
    }
    if (path === '/api/media-file' && req.method === 'GET') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const item = (((store.media || {}).items) || []).find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'no file' });
      const file = await mediaLocalPath(item);
      if (!file) return send(res, 404, { error: 'file missing' });
      const info = await stat(file);
      const head = mediaFileHeaders(item, url.searchParams.get('download') === '1');
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m && (m[1] || m[2])) {
        let a = m[1] ? Number(m[1]) : info.size - Number(m[2]);
        let b = m[1] && m[2] ? Number(m[2]) : info.size - 1;
        a = Math.max(0, a); b = Math.min(b, info.size - 1);
        if (a > b) { res.writeHead(416, { 'content-range': `bytes */${info.size}` }); return res.end(); }
        res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${info.size}`, 'content-length': b - a + 1 });
        return createReadStream(file, { start: a, end: b }).pipe(res);
      }
      res.writeHead(200, { ...head, 'content-length': info.size });
      return createReadStream(file).pipe(res);
    }
    // 🖥️ Screen captures (spec §16.19): upload images / screen recordings, link to script scenes & lines, serve, delete.
    if (path === '/api/screencaptures' && req.method === 'GET') {
      return send(res, 200, screencapturesView(await readStore()));
    }
    if (path === '/api/screencaptures/upload' && req.method === 'POST') {
      const q = url.searchParams;
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const declared = Number(req.headers['content-length'] || 0);
      if (declared > SCREENCAPTURES_MAX_BYTES) { req.resume(); return send(res, 413, { error: 'screen captures must be 200 MB or less' }); }
      let store = await readStore();
      if ((((store.screencaptures || {}).items) || []).length >= SCREENCAPTURES_MAX_COUNT) { req.resume(); return send(res, 409, { error: `limit of ${SCREENCAPTURES_MAX_COUNT} screen captures reached; delete some first` }); }
      if (declared && (await mediaFreeBytes()) - declared < SCREENCAPTURES_MIN_FREE) { req.resume(); return send(res, 507, { error: 'not enough free space on the server volume for this file' }); }
      const id = randomUUID();
      await mkdir(SCREENCAPTURES_DIR, { recursive: true });
      const tmp = join(SCREENCAPTURES_DIR, `.${id}.part`);
      let size = 0;
      let head = Buffer.alloc(0);
      try {
        await new Promise((ok, fail) => {
          const out = createWriteStream(tmp);
          req.on('data', (c) => {
            size += c.length;
            if (head.length < 64) head = Buffer.concat([head, c.subarray(0, 64 - head.length)]);
            if (size > SCREENCAPTURES_MAX_BYTES) { req.destroy(); out.destroy(); fail(new Error('too large')); return; }
            if (!out.write(c)) { req.pause(); out.once('drain', () => req.resume()); }
          });
          req.on('end', () => out.end(ok));
          req.on('error', fail);
          out.on('error', fail);
        });
      } catch (err) {
        await rm(tmp, { force: true });
        if (err.message === 'too large') return send(res, 413, { error: 'screen captures must be 200 MB or less' });
        return send(res, 400, { error: 'upload interrupted' });
      }
      const name = txt(q.get('name'), 120).replace(/[^\w .()-]/g, '_') || 'screencapture';
      if (!size) { await rm(tmp, { force: true }); return send(res, 400, { error: 'empty file' }); }
      const ext = mediaSniff(head, name);
      if (!ext || !SCREENCAPTURES_TYPES[ext]) {
        await rm(tmp, { force: true });
        return send(res, 415, { error: 'only images (PNG, JPEG, WebP, GIF) and screen recordings (MP4, WebM, MOV) are accepted' });
      }
      const at = new Date().toISOString();
      let links = [];
      try { links = mediaSanitizeLinks(JSON.parse(q.get('links') || '[]')); } catch { links = []; }
      const type = SCREENCAPTURES_TYPES[ext];
      const item = {
        id, file: `${id}.${ext}`, ext, type, kind: type.startsWith('image/') ? 'image' : 'video', size, name,
        title: txt(q.get('title'), 120) || name.replace(/\.[^.]+$/, ''), note: txt(q.get('note'), 600), links,
        createdAt: at, updatedAt: at,
      };
      await rename(tmp, join(SCREENCAPTURES_DIR, item.file));
      store = await readStore();
      store.screencaptures = store.screencaptures || defaultScreencaptures();
      store.screencaptures.items.push(item);
      store.screencaptures.updatedAt = at;
      store.activity.push({ id: randomUUID(), at, action: 'screencaptures', detail: `🖥️ screen capture uploaded: ${item.title} (${item.kind})` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, { ok: true, item: { ...item, src: `/api/screencapture-file?id=${id}`, readable: screencapturesReadable(item) } });
    }
    if (path === '/api/screencaptures' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const store = await readStore();
      const item = (((store.screencaptures || {}).items) || []).find((x) => x.id === String((body && body.id) || ''));
      if (!item) return send(res, 404, { error: 'unknown screen capture id' });
      if (typeof body.title === 'string') item.title = txt(body.title, 120) || item.title;
      if (typeof body.note === 'string') item.note = txt(body.note, 600);
      if (Array.isArray(body.links)) item.links = mediaSanitizeLinks(body.links);
      item.updatedAt = new Date().toISOString();
      store.screencaptures.updatedAt = item.updatedAt;
      await writeStore(store);
      return send(res, 200, { ok: true, item: { ...item, src: `/api/screencapture-file?id=${item.id}`, readable: screencapturesReadable(item) }, label: 'screen captures' });
    }
    if (path === '/api/screencaptures' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const list = ((store.screencaptures || {}).items || []);
      const item = list.find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'unknown screen capture id' });
      if (url.searchParams.get('confirm') !== '1') return send(res, 409, { error: 'confirm=1 required', needsConfirm: true });
      await rm(join(SCREENCAPTURES_DIR, item.file), { force: true });
      store.screencaptures.items = list.filter((x) => x.id !== id);
      store.screencaptures.updatedAt = new Date().toISOString();
      store.activity.push({ id: randomUUID(), at: store.screencaptures.updatedAt, action: 'screencaptures', detail: `🖥️ screen capture deleted: ${item.title}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, removed: id });
    }
    if (path === '/api/screencapture-file' && req.method === 'GET') {
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const item = (((store.screencaptures || {}).items) || []).find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'no file' });
      const file = join(SCREENCAPTURES_DIR, item.file);
      if (!existsSync(file)) return send(res, 404, { error: 'file missing' });
      const info = await stat(file);
      const head = screencapturesHeaders(item, url.searchParams.get('download') === '1');
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m && (m[1] || m[2])) {
        let a = m[1] ? Number(m[1]) : info.size - Number(m[2]);
        let b = m[1] && m[2] ? Number(m[2]) : info.size - 1;
        a = Math.max(0, a); b = Math.min(b, info.size - 1);
        if (a > b) { res.writeHead(416, { 'content-range': `bytes */${info.size}` }); return res.end(); }
        res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${info.size}`, 'content-length': b - a + 1 });
        return createReadStream(file, { start: a, end: b }).pipe(res);
      }
      res.writeHead(200, { ...head, 'content-length': info.size });
      return createReadStream(file).pipe(res);
    }
    if (path === '/api/risks' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, await risksView(store));
    }
    if (path === '/api/risks' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const r = { ...defaultRisks(), ...(store.risks || {}) };
      const items = { ...(r.items || {}) };
      let custom = Array.isArray(r.custom) ? r.custom.slice() : [];
      const at = new Date().toISOString();
      const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n);
      const lvl = (v) => { const n = Math.round(Number(v)); return n >= 1 && n <= 5 ? n : null; };
      if (body && body.items && typeof body.items === 'object' && !Array.isArray(body.items)) {
        for (const [k, v] of Object.entries(body.items).slice(0, 60)) {
          const id = String(k).replace(/[^\w-]/g, '').slice(0, 24);
          if (!id || !v || typeof v !== 'object') continue;
          const cur = items[id] || {};
          items[id] = {
            status: RISK_STATUSES.includes(v.status) ? v.status : (cur.status || 'open'),
            likelihood: 'likelihood' in v ? lvl(v.likelihood) : (cur.likelihood ?? null),
            impact: 'impact' in v ? lvl(v.impact) : (cur.impact ?? null),
            note: 'note' in v ? txt(v.note, 2000) : (cur.note || ''),
            updatedAt: at,
          };
        }
      }
      if (body && body.add && typeof body.add === 'object') {
        const a = body.add;
        const title = txt(a.title, 160).trim();
        if (!title) return send(res, 400, { error: 'title required' });
        if (custom.length >= 40) return send(res, 400, { error: 'too many custom risks (40 max)' });
        const id = 'C' + (custom.reduce((m, x) => Math.max(m, Number(String(x.id).slice(1)) || 0), 0) + 1);
        custom.push({ id, emoji: txt(a.emoji, 8) || '⚠️', title, category: txt(a.category, 40) || '🧍 Creator', likelihood: lvl(a.likelihood) || 3, impact: lvl(a.impact) || 3, owner: ['erdem', 'claude', 'both'].includes(a.owner) ? a.owner : 'erdem', source: 'Added on /risks', sign: txt(a.sign, 400), mitigation: txt(a.mitigation, 600), page: /^\/[a-z][\w-]*$/.test(String(a.page || '')) ? a.page : '', createdAt: at });
      }
      if (body && body.remove) {
        const id = String(body.remove);
        if (!/^C\d+$/.test(id)) return send(res, 400, { error: 'only risks you added can be removed' });
        custom = custom.filter((x) => x.id !== id);
        delete items[id];
      }
      store.risks = { items, custom, updatedAt: at };
      store.activity.push({ id: randomUUID(), at, action: 'risks', detail: body && body.add ? `risk added: ${txt(body.add.title, 60)}` : body && body.remove ? `risk removed: ${body.remove}` : 'risk register updated' });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await risksView(store));
    }

    // ---------- Video production maturity matrix (/maturity) ----------
    if (path === '/api/maturity' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, await maturityView(store));
    }
    if (path === '/api/maturity' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const m = { ...defaultMaturity(), ...(store.maturity || {}) };
      const levels = { ...(m.levels || {}) };
      if (body && body.levels && typeof body.levels === 'object' && !Array.isArray(body.levels)) {
        for (const [k, v] of Object.entries(body.levels).slice(0, 40)) {
          const id = String(k).replace(/[^\w-]/g, '').slice(0, 40);
          if (!id) continue;
          const lv = Math.round(Number(v && v.level));
          const note = String((v && v.note) || '').slice(0, 2000);
          if (!v || (!(lv >= 1 && lv <= 5) && !note.trim())) { delete levels[id]; continue; }
          levels[id] = { level: lv >= 1 && lv <= 5 ? lv : null, note, updatedAt: new Date().toISOString() };
        }
      }
      const at = new Date().toISOString();
      let snapshots = Array.isArray(m.snapshots) ? m.snapshots : [];
      store.maturity = { levels, snapshots, updatedAt: at };
      if (body && body.snapshot) {
        const view = await maturityView(store);
        snapshots = [...snapshots, { at, label: String(body.label || '').slice(0, 80), overall: view.overall.current, estimate: view.overall.estimate, levels: Object.fromEntries(view.dimensions.map((d) => [d.id, d.level])) }].slice(-24);
        store.maturity.snapshots = snapshots;
      }
      store.activity.push({ id: randomUUID(), at, action: 'maturity', detail: body && body.snapshot ? `maturity snapshot saved` : `maturity levels: ${Object.keys(levels).length} rated` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await maturityView(store));
    }

    // ---------- UX-25 /review notes + history on the server (images as files under DATA_DIR/review-images) ----------
    if (path === '/api/review-notes' && req.method === 'GET') {
      const store = await readStore();
      const rn = { ...defaultReviewNotes(), ...(store.reviewNotes || {}) };
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      return send(res, 200, { render, notes: render ? (rn.byRender[render] || []) : [], history: rn.history || [], renders: Object.keys(rn.byRender || {}), updatedAt: rn.updatedAt || null });
    }
    if (path === '/api/review-notes' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 12 * 1024 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const render = String((body && body.render) || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!render) return send(res, 400, { error: 'render required' });
      const store = await readStore();
      const rn = { ...defaultReviewNotes(), ...(store.reviewNotes || {}) };
      rn.byRender = { ...(rn.byRender || {}) };
      if (Array.isArray(body.notes)) {
        const clean = [];
        for (const n of body.notes.slice(0, 300)) {
          if (!n || typeof n !== 'object') continue;
          const out = {};
          for (const [k, v] of Object.entries(n).slice(0, 30)) {
            if (k === 'imgs') continue;
            const key = String(k).replace(/[^\w]/g, '').slice(0, 30);
            if (!key) continue;
            if (typeof v === 'string') out[key] = v.slice(0, 4000);
            else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
            else if (typeof v === 'boolean' || v === null) out[key] = v;
          }
          out.imgs = await storeReviewImages(render, n.imgs);
          clean.push(out);
        }
        rn.byRender[render] = clean;
      }
      if (Array.isArray(body.history)) {
        const hist = [];
        for (const h of body.history.slice(0, 50)) {
          if (!h || typeof h !== 'object') continue;
          hist.push({ version: String(h.version || '').slice(0, 40), at: String(h.at || '').slice(0, 40), count: Math.max(0, Math.min(999, Number(h.count) || 0)), items: (Array.isArray(h.items) ? h.items : []).slice(0, 300).map((x) => String(x).slice(0, 600)), imgs: await storeReviewImages(String(h.version || render).replace(/[^\w.-]/g, '').slice(0, 40) || render, h.imgs) });
        }
        rn.history = hist;
      }
      rn.updatedAt = new Date().toISOString();
      store.reviewNotes = rn;
      if (body.note) { store.activity.push({ id: randomUUID(), at: rn.updatedAt, action: 'review', detail: String(body.note).slice(0, 160) }); store.activity = store.activity.slice(-300); }
      await writeStore(store);
      return send(res, 200, { render, notes: rn.byRender[render] || [], history: rn.history, updatedAt: rn.updatedAt });
    }
    if (path === '/api/review-image' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const file = String(url.searchParams.get('file') || '');
      if (!render || !/^[\w-]{8,60}\.(jpg|png|webp)$/.test(file)) return send(res, 404, { error: 'no image' });
      const full = join(REVIEW_IMG_DIR, render, file);
      if (!existsSync(full)) return send(res, 404, { error: 'no image' });
      const buf = await readFile(full);
      const type = file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'private, max-age=86400' });
      return res.end(buf);
    }

    // ---------- Producer UX & Business Audit (/ux-audit) ----------
    if (path === '/api/ux-audit' && req.method === 'GET') {
      const store = await readStore();
      const seed = await readFile(join(PUBLIC, 'data', 'ux-audit.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => ({ items: [] }));
      // Forward-only close: a seed item marked status 'done' (a finished audit round) closes it in the live store too; notes are kept.
      const uxState = store.uxAudit || defaultUxAudit();
      uxState.selections = uxState.selections || {};
      let closed = 0;
      for (const it of seed.items || []) {
        if (it && it.status === 'done' && it.id && (uxState.selections[it.id] || {}).status !== 'done') {
          const prevSel = uxState.selections[it.id] || {};
          uxState.selections[it.id] = { status: 'done', note: String(prevSel.note || ''), updatedAt: new Date().toISOString() };
          closed++;
        }
      }
      const synced = syncAuditKanban(store, seed.items);
      if (closed || synced) {
        const firstOpen = (seed.items || []).findIndex((it) => (uxState.selections[it.id] || {}).status !== 'done');
        if (closed && firstOpen >= 0) uxState.activeIndex = firstOpen;
        uxState.updatedAt = new Date().toISOString();
        store.uxAudit = uxState;
        store.activity.push({ id: randomUUID(), at: uxState.updatedAt, action: 'ux-audit', detail: closed ? `Closed ${closed} audit item(s) from the seed file (finished round)` : `Synced ${synced} audit item(s) with /kanban` });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
      }
      const [telemetry, pages] = await Promise.all([uxAuditTelemetry(store), scanProjectPages()]);
      return send(res, 200, { items: seed.items || [], state: uxState, telemetry, pages });
    }

    if (path === '/api/ux-audit' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      const prev = store.uxAudit || defaultUxAudit();
      const rawSel = (body && body.selections && typeof body.selections === 'object' && !Array.isArray(body.selections)) ? body.selections : prev.selections || {};
      const selections = {};
      const ALLOWED = new Set(['open', 'selected', 'skipped', 'done']);
      for (const [k, v] of Object.entries(rawSel)) {
        const cleanId = String(k).replace(/[^\w-]/g, '').slice(0, 24);
        if (!cleanId || !v || typeof v !== 'object') continue;
        const st = ALLOWED.has(v.status) ? v.status : 'open';
        const note = String(v.note || '').slice(0, 600);
        if (st === 'open' && !note.trim()) continue;
        selections[cleanId] = { status: st, note, updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt.slice(0, 40) : new Date().toISOString() };
      }
      const activeIndex = Math.max(0, Math.min(200, Math.round(Number(body && body.activeIndex !== undefined ? body.activeIndex : prev.activeIndex) || 0)));
      const at = new Date().toISOString();
      store.uxAudit = { selections, activeIndex, updatedAt: at };
      const selectedCount = Object.values(selections).filter((x) => x.status === 'selected').length;
      const doneCount = Object.values(selections).filter((x) => x.status === 'done').length;
      if (body && body.note) {
        store.activity.push({ id: randomUUID(), at, action: 'ux-audit', detail: `${String(body.note).slice(0, 140)} · ${selectedCount} selected, ${doneCount} done` });
        store.activity = store.activity.slice(-300);
      }
      await writeStore(store);
      const azure = await syncJsonToAzure('ux-audit.json', store.uxAudit);
      return send(res, 200, { ok: true, state: store.uxAudit, azure });
    }

    // ⭐ add one page to the menu favorites (idempotent): render tools call it when a render starts
    if (path === '/api/menu/favorite' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 4 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const key = String((body && body.key) || '').replace(/[^\w-]/g, '').slice(0, 40);
      if (!CLEAN_PAGES.has(key)) return send(res, 400, { error: 'unknown page key' });
      return send(res, 200, await autoFavorite(key, String((body && body.reason) || 'requested').slice(0, 120)));
    }

    if (path === '/api/menu' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 32 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const hasOrder = !!(body && typeof body.order === 'object' && body.order);
      const raw = hasOrder ? body.order : {};
      const note = String((body && body.note) || '').slice(0, 200);
      const order = {};
      let count = 0;
      for (const [group, keys] of Object.entries(raw)) {
        const g = String(group).replace(/[^\w-]/g, '').slice(0, 24);
        if (!g || !Array.isArray(keys)) continue;
        order[g] = keys.map((k) => String(k).replace(/[^\w-]/g, '').slice(0, 40)).filter(Boolean).slice(0, 60);
        count += order[g].length;
      }
      const store = await readStore();
      const prev = store.menu || defaultMenu();
      let favorites = Array.isArray(prev.favorites) ? prev.favorites : ['frames'];
      if (Array.isArray(body && body.favorites)) {
        favorites = [...new Set(body.favorites.map((k) => String(k).replace(/[^\w-]/g, '').slice(0, 40)).filter(Boolean))].slice(0, 60);
      }
      // 👁 page visibility (MASTER_SPEC §5): keys hidden from both menus. /menu itself can never be hidden.
      let hidden = Array.isArray(prev.hidden) ? prev.hidden : [];
      if (Array.isArray(body && body.hidden)) {
        hidden = [...new Set(body.hidden.map((k) => String(k).replace(/[^\w-]/g, '').slice(0, 40)).filter((k) => k && k !== 'menu'))].slice(0, 120);
      }
      // ✅ left-menu item state (😴 untouched / ⏳ doing / ✅ done)
      let states = (prev.states && typeof prev.states === 'object' && !Array.isArray(prev.states)) ? { ...prev.states } : {};
      if (body && body.states && typeof body.states === 'object' && !Array.isArray(body.states)) {
        states = {};
        for (const [k, v] of Object.entries(body.states)) {
          const cleanKey = String(k).replace(/[^\w-]/g, '').slice(0, 40);
          if (cleanKey && (v === 'doing' || v === 'done')) states[cleanKey] = v;
        }
      }
      // 👀 Auto "in progress" (spec §5.7.2): opening a page sends {visit: key}; it becomes ⏳ doing unless it already has a state.
      // {patch: {key: 'doing'|'done'|''}} changes one item without replacing the states other browsers saved.
      let patchedDone = null;
      const visitKey = String((body && body.visit) || '').replace(/[^\w-]/g, '').slice(0, 40);
      if (visitKey && !states[visitKey]) states[visitKey] = 'doing';
      if (body && body.patch && typeof body.patch === 'object' && !Array.isArray(body.patch)) {
        patchedDone = {};
        for (const [k, v] of Object.entries(body.patch).slice(0, 60)) {
          const cleanKey = String(k).replace(/[^\w-]/g, '').slice(0, 40);
          if (!cleanKey) continue;
          if (v === 'doing' || v === 'done') states[cleanKey] = v; else delete states[cleanKey];
          patchedDone[cleanKey] = v === 'done';
        }
      }
      let done = (prev.done && typeof prev.done === 'object' && !Array.isArray(prev.done)) ? { ...prev.done } : {};
      if (patchedDone) for (const [k, v] of Object.entries(patchedDone)) { if (v) done[k] = true; else delete done[k]; }
      if (body && body.done && typeof body.done === 'object' && !Array.isArray(body.done)) {
        done = {};
        for (const [k, v] of Object.entries(body.done)) {
          const cleanKey = String(k).replace(/[^\w-]/g, '').slice(0, 40);
          if (cleanKey && v) { done[cleanKey] = true; if (!states[cleanKey]) states[cleanKey] = 'done'; }
        }
      }
      store.menu = { layout: 2, order: hasOrder ? order : (prev.order || {}), favorites, hidden, done, states, updatedAt: new Date().toISOString() };
      const groupsN = Object.keys(store.menu.order).length;
      const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
      const favText = `${favorites.length} favorite${favorites.length === 1 ? '' : 's'}`;
      const detail = note
        ? `${note} · ${plural(count, 'item')} across ${plural(groupsN, 'group')} · ${favText}`
        : hasOrder ? `order saved (${plural(count, 'item')}, ${plural(groupsN, 'group')}) · ${favText}` : `favorites saved (${favorites.join(', ') || 'none'})`;
      store.activity.push({ id: randomUUID(), at: store.menu.updatedAt, action: 'menu', detail });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      const azure = await syncMenuStateToAzure(store.menu);
      return send(res, 200, { ...store.menu, azure });
    }

    // ---------- frame-by-frame feedback (/frames) ----------
    if (path === '/api/frame-feedback' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').slice(0, 40);
      const store = await readStore();
      const all = store.frameFeedback || {};
      return send(res, 200, { render, items: render ? all[render] || {} : {}, renders: Object.keys(all) });
    }

    if (path === '/api/frame-feedback' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 64 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const render = String(body.render || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const key = String(body.key || '').replace(/[^\w.-]/g, '').slice(0, 20);
      if (!render || !key) return send(res, 400, { error: 'render and key required' });
      const TAGS = ['visual', 'text', 'timing', 'voice', 'captions', 'audio', 'keep'];
      const entry = {
        text: String(body.text || '').slice(0, 2000),
        tags: (Array.isArray(body.tags) ? body.tags : []).map(String).filter((t) => TAGS.includes(t)),
        severity: ['P0', 'P1', 'P2', ''].includes(body.severity) ? body.severity : '',
        status: ['open', 'done', 'wont'].includes(body.status) ? body.status : 'open',
        t: Number(body.t) || 0,
        scene: String(body.scene || '').slice(0, 60),
        updatedAt: new Date().toISOString(),
      };
      const store = await readStore();
      store.frameFeedback = store.frameFeedback || {};
      store.frameFeedback[render] = store.frameFeedback[render] || {};
      const empty = !entry.text.trim() && !entry.tags.length && !entry.severity;
      if (empty) delete store.frameFeedback[render][key];
      else store.frameFeedback[render][key] = entry;
      if (!empty) {
        store.activity.push({ id: randomUUID(), at: entry.updatedAt, action: 'frame feedback', detail: `${render} @${entry.t.toFixed(2)}s ${entry.severity} ${entry.text.slice(0, 120)}` });
        store.activity = store.activity.slice(-300);
      }
      await writeStore(store);
      return send(res, 200, { ok: true, key, entry: empty ? null : entry });
    }

    // ---------- page feedback annotations (select text → prompt) ----------
    if (path === '/api/page-feedback' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { items: store.pageFeedback || [] });
    }
    if (path === '/api/page-feedback' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const store = await readStore();
      store.pageFeedback = store.pageFeedback || [];
      const now = new Date().toISOString();
      const STATUS = ['open', 'done', 'wont'];
      const PRI = ['P0', 'P1', 'P2', ''];
      if (body.id) {
        const item = store.pageFeedback.find((x) => x.id === body.id);
        if (!item) return send(res, 404, { error: 'unknown feedback id' });
        if (typeof body.note === 'string') item.note = body.note.slice(0, 2000);
        if (STATUS.includes(body.status)) item.status = body.status;
        if (PRI.includes(body.priority)) item.priority = body.priority;
        item.updatedAt = now;
        await writeStore(store);
        return send(res, 200, { ok: true, item });
      }
      const page = String(body.page || '/').slice(0, 160);
      if (!page.startsWith('/')) return send(res, 400, { error: 'page must be a path' });
      const quote = String(body.quote || '').trim().slice(0, 600);
      const note = String(body.note || '').trim().slice(0, 2000);
      if (!quote && !note) return send(res, 400, { error: 'quote or note required' });
      if (store.pageFeedback.length >= 500) return send(res, 429, { error: 'feedback limit reached (500)' });
      const item = {
        id: randomUUID(),
        page,
        pageLabel: String(body.pageLabel || page).slice(0, 80),
        section: String(body.section || '').slice(0, 160),
        quote,
        note,
        priority: PRI.includes(body.priority) ? body.priority : '',
        status: 'open',
        createdAt: now,
        updatedAt: now,
      };
      store.pageFeedback.unshift(item);
      store.activity.push({ id: randomUUID(), at: now, action: 'page feedback', detail: `${page}: ${(note || quote).replace(/\s+/g, ' ').slice(0, 160)}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, { ok: true, item });
    }
    if (path === '/api/page-feedback' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '');
      const store = await readStore();
      const before = (store.pageFeedback || []).length;
      store.pageFeedback = (store.pageFeedback || []).filter((x) => x.id !== id);
      if (store.pageFeedback.length === before) return send(res, 404, { error: 'unknown feedback id' });
      await writeStore(store);
      return send(res, 200, { ok: true, removed: id });
    }


    // MASTER_SPEC §5.4 Script dependency map: every place the script text feeds, with a live
    // in-sync / stale check against the source (spec/render/screenplay.mjs) and the command that updates it.
    if (path === '/api/dependencies' && req.method === 'GET') {
      const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      const readJson = (f) => readFile(f, 'utf8').then(JSON.parse).catch(() => null);
      let src = [];
      try { src = (await import(pathToFileURL(join(ROOT, 'spec/render/screenplay.mjs')).href)).scenes || []; } catch { src = []; }
      const srcText = new Map(src.map((s) => [s.id, norm((s.vo || []).join(' '))]));
      const all = src.map((s) => srcText.get(s.id)).join('');
      const perScene = (get) => src.map((s) => ({ id: s.id, ok: norm(get(s.id)) === srcText.get(s.id) }));
      const status = (scenes) => (!scenes ? 'missing' : scenes.every((x) => x.ok) ? 'ok' : 'stale');
      const stale = (scenes) => (scenes || []).filter((x) => !x.ok).map((x) => x.id);
      const emo = await loadEmotions();
      const emoScenes = src.map((s) => ({ id: s.id, ok: (s.vo || []).every((v) => (emo[s.id] || []).some((x) => normWords(v).startsWith(normWords(x.at)))) }));
      const seed = await readJson(join(ROOT, 'spec/skills/claude-duet-video/example/script-ours.json'));
      const seedScenes = seed ? perScene((id) => seed.scenes.find((x) => x.id === id)?.vo) : null;
      const store = await readStore();
      const live = (store.ours?.versions || []).at(-1);
      const liveScenes = live ? perScene((id) => live.scenes.find((x) => x.id === id)?.vo) : null;
      const audio = {};
      for (const s of src) audio[s.id] = (await readJson(join(PUBLIC, 'video/assets/audio', `${s.id}.words.json`)))?.text;
      const audioScenes = perScene((id) => audio[id]);
      const renders = [];
      for (const f of (await readdir(join(PUBLIC, 'video/renders')).catch(() => [])).filter((f) => /^initial-format-v\d+\.json$/.test(f))) {
        const id = f.replace(/\.json$/, '');
        const rep = await readJson(join(PUBLIC, 'video/renders', f));
        const cap = await readJson(join(PUBLIC, 'video/renders', `${id}.captions.json`));
        const fr = await readJson(join(PUBLIC, 'video/frames', id, 'frames.json'));
        renders.push({ id, builtAt: rep?.builtAt || '', captionsOk: !!cap && norm((cap.cues || []).map((c) => c.text).join(' ')) === all,
          frames: fr ? perScene((sid) => fr.scenes?.find((x) => String(x.id).toUpperCase() === sid)?.vo) : null, signoff: (store.reviewSignoff || {})[id] || null });
      }
      renders.sort((a, b) => Number(a.id.match(/\d+$/)[0]) - Number(b.id.match(/\d+$/)[0]));
      const latest = renders.at(-1);
      const el = await readJson(join(PUBLIC, 'video/assets/audio/elevenlabs/manifest.json'));
      const elScenes = el ? perScene((id) => el.scenes?.find((x) => x.id === id)?.text) : null;
      const nodes = [
        { key: 'screenplay', label: 'Screenplay (source of truth)', file: 'spec/render/screenplay.mjs', status: src.length ? 'ok' : 'missing', note: `${src.length} scenes`, update: 'Edit the vo sentences here first (keep beat `at` phrases matching).', pages: ['/script?view=play'] },
        { key: 'emotions', label: 'Delivery cues (emoji per sentence)', file: 'spec/render/emotions.json', status: status(emoScenes), stale: stale(emoScenes), update: 'Give every new or changed sentence an {at, e, cue} entry; then node tools/script/render-emoji.mjs for new emoji.', pages: ['/prompter', '/api/prompter.pdf'] },
        { key: 'seed', label: 'Script seed JSON', file: 'spec/skills/claude-duet-video/example/script-ours.json', status: status(seedScenes), stale: stale(seedScenes), update: 'Written by the render script; edit by hand for text-only rounds.', pages: [] },
        { key: 'live', label: 'Live script versions (store)', file: 'GET /api/scripts?doc=ours', status: status(liveScenes), stale: stale(liveScenes), note: live ? `latest ${live.label}` : 'none', update: 'node tools/script/push-script-version.mjs [baseUrl] --notes "why"', pages: ['/script', '/prompter', '/api/prompter.pdf'] },
        { key: 'audio', label: 'Voice-over (Kokoro bm_daniel)', file: 'public/video/assets/audio/<ID>.mp3 + .words.json', status: status(audioScenes), stale: stale(audioScenes), update: 'python3 tools/kokoro/kokoro-onnx-vo.py job.json out --model … --voices … (only the stale scenes)', pages: ['/kokoro'] },
        { key: 'elevenlabs', label: 'ElevenLabs voice-over (listening copy)', file: 'public/video/assets/audio/elevenlabs/<ID>.mp3 + manifest.json', status: status(elScenes), stale: stale(elScenes), note: el ? `${el.voice} · ${String(el.generatedAt || '').slice(0, 10)}` : 'not generated yet', update: 'FAL_KEY=… node tools/fal/elevenlabs-vo.mjs [--scenes S1,S2] (fal-ai/elevenlabs/tts/multilingual-v2; runs on the Mac, key from Key Vault FAL-API-KEY)', pages: ['/prompter'] },
        { key: 'prompter', label: 'Prompter + Prompter PDF', file: '/prompter, /api/prompter.pdf', status: [status(liveScenes), status(emoScenes)].every((x) => x === 'ok') ? 'ok' : 'stale', note: 'reads the live script + cues + voice-over', update: 'Nothing to run: it reads the live script, the cues and the voice-over files.', pages: ['/prompter', '/api/prompter.pdf'] },
        { key: 'render', label: 'Latest draft render', file: latest ? `public/video/renders/${latest.id}.mp4` : '—', status: !latest ? 'missing' : latest.captionsOk ? 'ok' : 'stale', note: latest?.id || '', update: 'node tools/render/initial-format-render.mjs initial-format-vN (new N; never overwrite a reviewed render)', pages: ['/review', '/render', '/player'] },
        { key: 'frames', label: 'Frames + Review PDF', file: latest ? `public/video/frames/${latest.id}/frames.json` : '—', status: !latest ? 'missing' : status(latest.frames), stale: stale(latest?.frames), update: 'node tools/hyperframes/extract-frames.mjs <render> --script spec/skills/claude-duet-video/example/script-ours.json', pages: latest ? [`/frames?v=${latest.id}`, `/api/frames.pdf?render=${latest.id}`] : [] },
        { key: 'signoff', label: 'Review PDF sign-off (online gate)', file: 'POST /api/review-signoff (Erdem only)', status: latest?.signoff?.confirmed ? 'ok' : 'waiting', note: latest?.signoff?.confirmed ? `confirmed ${latest.signoff.at}` : 'not confirmed for the latest render', update: 'Erdem presses “Confirm Review PDF” on /frames. A new render needs a new sign-off.', pages: ['/frames'] },
        { key: 'publish', label: 'Publish (YouTube, Short, Skool, ads)', file: 'public/videos.html, short.html, ads.html', status: latest?.signoff?.confirmed ? 'ok' : 'blocked', note: 'blocked until the sign-off', update: 'Copy titles/descriptions from the signed-off render only.', pages: ['/videos', '/short', '/ads'] },
      ];
      // UML edges (MASTER_SPEC §5.4): from → to with the step that carries the text. Feedback per edge goes to
      // /api/page-feedback with section "connection: <from> → <to>".
      const edges = [
        { from: 'screenplay', to: 'emotions', label: 'cue per sentence (at = first words)' },
        { from: 'screenplay', to: 'seed', label: 'render writes / hand edit' },
        { from: 'seed', to: 'live', label: 'push-script-version.mjs' },
        { from: 'live', to: 'prompter', label: 'latest version' },
        { from: 'emotions', to: 'prompter', label: 'emoji + cue' },
        { from: 'screenplay', to: 'audio', label: 'Kokoro bm_daniel' },
        { from: 'screenplay', to: 'elevenlabs', label: 'fal.ai ElevenLabs' },
        { from: 'elevenlabs', to: 'prompter', label: 'MP3 player' },
        { from: 'audio', to: 'render', label: 'ffmpeg + captions' },
        { from: 'render', to: 'frames', label: 'extract-frames.mjs' },
        { from: 'frames', to: 'signoff', label: 'Review PDF' },
        { from: 'signoff', to: 'publish', label: 'online gate' },
      ];
      return send(res, 200, { checkedAt: new Date().toISOString(), nodes, edges, renders: renders.map(({ frames, ...r }) => ({ ...r, framesOk: frames ? frames.every((x) => x.ok) : null })) });
    }

    if (path === '/api/prompter.pdf' && req.method === 'GET') {
      const store = await readStore();
      const versions = store.ours?.versions || [];
      const version = versions[versions.length - 1];
      if (!version) return send(res, 404, { error: 'no script yet' });
      const only = String(url.searchParams.get('scene') || '').replace(/[^\w-]/g, '').slice(0, 20);
      const pdf = await buildPrompterPdf(version, { dirs: url.searchParams.get('dirs') !== '0', only, emotions: url.searchParams.get('emo') !== '0' });
      res.writeHead(200, {
        'content-type': 'application/pdf',
        'content-length': pdf.length,
        'content-disposition': `${url.searchParams.get('download') === '0' ? 'inline' : 'attachment'}; filename="prompter-${String(version.label || 'latest').replace(/[^\w.-]+/g, '-')}${only ? '-' + only : ''}.pdf"`,
        'cache-control': 'no-store',
      });
      return res.end(pdf);
    }

    if (path === '/api/frames.pdf' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const data = await xsheetData(render);
      if (!data) return send(res, 404, { error: 'no frames for render' });
      const detailed = url.searchParams.get('layout') === 'xsheet';
      const fb = ((await readStore()).frameFeedback || {})[render] || {};
      const { pdf } = detailed ? await buildStoryboardPdf(data) : await buildReviewPdf(data, fb);
      res.writeHead(200, {
        'content-type': 'application/pdf',
        'content-length': pdf.length,
        'content-disposition': `${url.searchParams.get('download') === '1' ? 'attachment' : 'inline'}; filename="${detailed ? 'storyboard' : 'frames-review'}-${render}.pdf"`,
        'cache-control': 'no-store',
      });
      return res.end(pdf);
    }

    // ---------- manually added storyboard frames (/frames) ----------
    if (path === '/api/frames' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const store = await readStore();
      const list = ((store.manualFrames || {})[render] || []).slice().sort((a, b) => a.t - b.t);
      return send(res, 200, { render, items: list.map((m) => ({ ...m, img: `/api/frame-image?render=${encodeURIComponent(render)}&id=${m.id}&v=${encodeURIComponent(m.updatedAt)}` })) });
    }
    if (path === '/api/frames' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const render = String(body.render || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!render) return send(res, 400, { error: 'render required' });
      const t = Math.max(0, Math.min(36000, Number(body.t)));
      if (!Number.isFinite(t)) return send(res, 400, { error: 'valid t required' });
      const line = String(body.line || '').slice(0, 300);
      const store = await readStore();
      store.manualFrames = store.manualFrames || {};
      const list = store.manualFrames[render] = store.manualFrames[render] || [];
      const now = new Date().toISOString();
      let item = body.id ? list.find((x) => x.id === String(body.id)) : null;
      if (body.id && !item) return send(res, 404, { error: 'unknown frame id' });
      let wroteImage = false;
      if (typeof body.image === 'string' && body.image) {
        const raw = body.image.replace(/^data:image\/jpeg;base64,/, '').replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(raw)) return send(res, 400, { error: 'image must be base64 JPEG' });
        const buf = Buffer.from(raw, 'base64');
        if (!buf.length || buf.length > 2.5 * 1024 * 1024) return send(res, 413, { error: 'image must be under 2.5 MB' });
        if (buf[0] !== 0xFF || buf[1] !== 0xD8) return send(res, 400, { error: 'image must be JPEG' });
        if (!item) item = { id: randomUUID(), createdAt: now };
        await mkdir(join(FRAMES_DIR, render), { recursive: true });
        await writeFile(join(FRAMES_DIR, render, `${item.id}.jpg`), buf);
        item.size = buf.length;
        wroteImage = true;
      }
      if (!item) item = { id: randomUUID(), createdAt: now };
      if (!item.size && !wroteImage) return send(res, 400, { error: 'image required' });
      item.t = Math.round(t * 100) / 100;
      item.line = line;
      item.updatedAt = now;
      if (!list.includes(item)) list.push(item);
      list.sort((a, b) => a.t - b.t);
      store.activity.push({ id: randomUUID(), at: now, action: 'frames', detail: `${body.id ? 'frame updated' : 'frame added'} ${render} @${item.t.toFixed(2)}s` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, item: { ...item, img: `/api/frame-image?render=${encodeURIComponent(render)}&id=${item.id}&v=${encodeURIComponent(item.updatedAt)}` } });
    }
    if (path === '/api/frames' && req.method === 'DELETE') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const store = await readStore();
      const list = ((store.manualFrames || {})[render] || []);
      const item = list.find((x) => x.id === id);
      if (!item) return send(res, 404, { error: 'unknown frame id' });
      store.manualFrames[render] = list.filter((x) => x.id !== id);
      await rm(join(FRAMES_DIR, render, `${id}.jpg`), { force: true });
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'frames', detail: `frame removed ${render} @${Number(item.t || 0).toFixed(2)}s` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, removed: id });
    }
    if (path === '/api/frame-image' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const id = String(url.searchParams.get('id') || '').replace(/[^\w-]/g, '');
      const file = join(FRAMES_DIR, render, `${id}.jpg`);
      if (!render || !id || !existsSync(file)) return send(res, 404, { error: 'no image' });
      const buf = await readFile(file);
      res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': buf.length, 'cache-control': 'no-store' });
      return res.end(buf);
    }


    // ---------- animation X-sheet keyframes (/frames) ----------
    if (path === '/api/animation' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const store = await readStore();
      const items = ((store.animations || {})[render]) || {};
      return send(res, 200, { render, items });
    }
    if (path === '/api/animation' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 64 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const render = String(body.render || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const key = String(body.key || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!render || !key) return send(res, 400, { error: 'render and key required' });
      const LAYERS = ['Graphics', 'Captions', 'A-roll', 'B-roll', 'FX'];
      const TWEENS = ['Hold', 'Push in', 'Pull out', 'Pan left', 'Pan right', 'Pop', 'Fade'];
      const store = await readStore();
      store.animations = store.animations || {};
      const items = store.animations[render] = store.animations[render] || {};
      const prev = items[key] || {};
      const item = {
        key,
        exposure: Math.max(1, Math.min(900, Math.round(Number(body.exposure ?? prev.exposure ?? 1)) || 1)),
        layer: LAYERS.includes(body.layer) ? body.layer : (prev.layer || 'Graphics'),
        keyframe: String(body.keyframe ?? prev.keyframe ?? '').slice(0, 80),
        action: String(body.action ?? prev.action ?? '').slice(0, 300),
        tween: TWEENS.includes(body.tween) ? body.tween : (prev.tween || 'Hold'),
        note: String(body.note ?? prev.note ?? '').slice(0, 300),
        updatedAt: new Date().toISOString(),
      };
      // description / motion: null = follow the built plan (public/data/animation-plan.json)
      const desc = body.description === undefined ? prev.description : body.description;
      if (desc !== null && desc !== undefined) item.description = String(desc).slice(0, 800);
      const motion = body.motion === undefined ? prev.motion : sanitizeMotion(body.motion);
      if (motion) item.motion = motion;
      items[key] = item;
      await writeStore(store);
      return send(res, 200, { ok: true, item });
    }


    if (path === '/api/animation/xsheet' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const data = await xsheetData(render);
      if (!data) return send(res, 404, { error: 'no frames for render' });
      return send(res, 200, {
        render, fps: 30, generatedAt: new Date().toISOString(),
        columns: ['frame', 'time', 'exposure', 'layer', 'keyframe', 'action', 'tween', 'note', 'description', 'motion', 'scene'],
        opentoonz: { target: 'OpenToonz', vectorTween: true, handoff: 'Create one cell per row at its X-sheet frame with the exposure, on the named layer, and apply the vector tween for the exposure length.', mcp: 'No OpenToonz MCP is configured on this server.' },
        rows: data.rows,
      });
    }
    // ---------- shoot tracking (/shotlist) ----------
    if (path === '/api/shotlist' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { items: store.shotlist || {}, references: store.shotlistRefs || { picks: {}, notes: {}, edits: {}, general: '', updatedAt: null } });
    }

    if (path === '/api/shotlist' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 128 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      if (body.kind === 'reference') {
        const store = await readStore();
        const picks = cleanKeyMap(body.picks, 80, 200);
        const notes = cleanKeyMap(body.notes, 80, 2000);
        const rawEdits = body.edits && typeof body.edits === 'object' ? body.edits : {};
        const edits = {};
        for (const [k, v] of Object.entries(rawEdits).slice(0, 120)) {
          const key = String(k).replace(/[^\w:.-]/g, '').slice(0, 80);
          if (!key || !v || typeof v !== 'object') continue;
          edits[key] = { caption: cleanText(v.caption, 300), useCase: cleanText(v.useCase, 1000) };
        }
        store.shotlistRefs = { picks, notes, edits, general: cleanText(body.general, 4000), updatedAt: new Date().toISOString() };
        store.activity.push({ id: randomUUID(), at: store.shotlistRefs.updatedAt, action: 'shot refs', detail: `shotlist references: ${Object.keys(picks).length} pick(s), ${Object.keys(notes).length} note(s)` });
        store.activity = store.activity.slice(-300);
        await writeStore(store);
        return send(res, 200, { ok: true, references: store.shotlistRefs });
      }
      const key = String(body.key || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!key) return send(res, 400, { error: 'key required' });
      const entry = {
        status: ['todo', 'shot', 'good', 'redo'].includes(body.status) ? body.status : 'todo',
        takes: Math.max(0, Math.min(99, Math.round(Number(body.takes) || 0))),
        note: String(body.note || '').slice(0, 1000),
        updatedAt: new Date().toISOString(),
      };
      const store = await readStore();
      store.shotlist = store.shotlist || {};
      const empty = entry.status === 'todo' && !entry.takes && !entry.note.trim();
      if (empty) delete store.shotlist[key];
      else store.shotlist[key] = entry;
      store.activity.push({ id: randomUUID(), at: entry.updatedAt, action: 'shot', detail: `${key}: ${entry.status}${entry.takes ? ` (${entry.takes} takes)` : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, key, entry: empty ? null : entry });
    }

    if (path === '/api/activity' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 64 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const detail = String(body.detail || '').trim().slice(0, 1000);
      if (!detail) return send(res, 400, { error: 'detail required' });
      const store = await readStore();
      const entry = { id: randomUUID(), at: new Date().toISOString(), action: String(body.action || 'edit').slice(0, 40), detail };
      store.activity.push(entry);
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, entry);
    }

    if (path === '/api/scripts' && req.method === 'POST') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const scenes = sanitizeScenes(body.scenes);
      if (!scenes) return send(res, 400, { error: 'scenes must be a non-empty array (max 60)' });
      const store = await readStore();
      const versions = store[doc].versions;
      // Autosave keeps ONE rolling version: if replaceId names the latest version and it is an autosave,
      // update it in place (autosave again) or promote it to a normal version (manual save). Otherwise append.
      const last = versions[versions.length - 1];
      const replacing = body.replaceId && last && last.id === body.replaceId && last.autosave;
      const autosave = body.autosave === true;
      const n = replacing ? versions.length : versions.length + 1;
      const version = {
        id: replacing ? last.id : randomUUID(),
        label: String(body.label || `v${n}${autosave ? ' (autosave)' : ''}`).slice(0, 80),
        notes: String(body.notes || (autosave ? 'Autosaved' : '')).slice(0, 2000),
        createdAt: replacing ? last.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...(autosave ? { autosave: true } : {}),
        scenes,
      };
      if (replacing) versions[versions.length - 1] = version; else versions.push(version);
      const action = autosave ? 'autosaved' : replacing ? 'autosave promoted' : 'version saved';
      if (!(autosave && replacing)) store.activity.push({ id: randomUUID(), at: version.updatedAt, action, detail: `${doc}: ${version.label}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      const bytes = (await stat(DATA_FILE)).size;
      const sync = await syncDoc(doc, { force: true }); // push to the shared copy right away
      const azure = await syncJsonToAzure(`script-${doc}.json`, store[doc]);
      return send(res, 201, { ...version, storage: storageInfo(bytes), total: store[doc].versions.length, sync, azure });
    }

    if (path === '/api/notes' && req.method === 'GET') {
      let baseDocs = [];
      try {
        const raw = await readFile(join(PUBLIC, 'data', 'notes.json'), 'utf8');
        baseDocs = JSON.parse(raw).docs || [];
      } catch {}
      const store = await readStore();
      const custom = Array.isArray(store.notes) ? store.notes : [];
      return send(res, 200, { docs: [...custom, ...baseDocs] });
    }

    if (path === '/api/notes' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 256 * 1024)); } catch (err) { return send(res, 400, { error: err.message }); }
      const title = String(body?.title ?? '').trim().slice(0, 160);
      const summary = String(body?.note ?? '').trim().slice(0, 1000);
      const contentRaw = String(body?.content ?? '').trim().slice(0, 50000);
      if (!title) return send(res, 400, { error: 'title is required' });
      const bodyText = contentRaw || summary;
      if (!bodyText) return send(res, 400, { error: 'note or content is required' });
      const tags = (Array.isArray(body?.tags) ? body.tags : String(body?.tags ?? '').split(','))
        .map((t) => String(t).trim().toLowerCase().replace(/[^\w-]/g, '').slice(0, 32))
        .filter(Boolean)
        .slice(0, 12);
      const usedIn = String(body?.usedIn ?? '').trim().slice(0, 200);
      const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'note';
      const file = `${slug}-${randomUUID().slice(0, 6)}.md`;
      const notesDir = join(DATA_DIR, 'notes');
      await mkdir(notesDir, { recursive: true });
      const md = `# ${title}\n\n**Added:** ${new Date().toISOString().slice(0, 10)}${tags.length ? `  \n**Tags:** ${tags.join(', ')}` : ''}${usedIn ? `  \n**Used in:** ${usedIn}` : ''}\n\n${bodyText}\n`;
      await writeFile(join(notesDir, file), md, 'utf8');
      const doc = {
        file,
        title,
        added: new Date().toISOString().slice(0, 10),
        bytes: Buffer.byteLength(md, 'utf8'),
        tags,
        note: summary || bodyText.slice(0, 220),
        usedIn,
        custom: true,
      };
      const store = await readStore();
      store.notes = [doc, ...(Array.isArray(store.notes) ? store.notes : [])].slice(0, 200);
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'note added', detail: title });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, { ok: true, doc });
    }

    if (path === '/' || path === '') return serveFile(res, PUBLIC, 'index.html') || send(res, 404, 'not found', 'text/plain');
    if (path === '/about') return (await serveFile(res, PUBLIC, 'index.html')) || send(res, 404, 'not found', 'text/plain');
    if (path.startsWith('/spec/')) {
      if (await serveFile(res, SPEC, path.slice('/spec/'.length))) return;
      return send(res, 404, 'not found', 'text/plain');
    }
    if (path.startsWith('/docs/')) {
      const sub = path.slice('/docs/'.length).replace('MASTER_SPEC_v3.md', 'MASTER_SPEC.md');
      if (await serveFile(res, SPEC, sub)) return;
      return send(res, 404, 'not found', 'text/plain');
    }
    if (path.startsWith('/skills/')) {
      if (await serveFile(res, SKILLS, path.slice('/skills/'.length))) return;
      return send(res, 404, 'not found', 'text/plain');
    }

    if (path === '/player' || path === '/player/') {
      return (await serveFile(res, PUBLIC, 'video/player.html')) || send(res, 404, 'not found', 'text/plain');
    }
    const clean = path.replace(/^\/+/, '').replace(/\/+$/, '');
    if (CLEAN_PAGES.has(clean)) {
      return (await serveFile(res, PUBLIC, `${clean}.html`)) || send(res, 404, 'not found', 'text/plain');
    }

    if (await serveFile(res, PUBLIC, clean)) return;
    if (path.startsWith('/notes/') && await serveFile(res, join(DATA_DIR, 'notes'), path.slice('/notes/'.length))) return;
    return send(res, 404, '<h1>404</h1><p><a href="/">Home</a></p>', 'text/html; charset=utf-8');
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'internal error' });
  }
});

await recordDeployment();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`forward-deployed-engineer listening on :${PORT} (data: ${DATA_DIR}; sync: ${SYNC_URL || 'off'})`);
});
