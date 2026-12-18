#!/usr/bin/env node
// Write Kokoro word timings for every scene of the latest script:
//   public/video/assets/audio/<ID>.words.json  { scene, text, voice, audioDuration, words: [{ w, start, end }] }
//
// Kokoro is deterministic for the same text + voice, so the timings match the committed <ID>.mp3.
// The MP3 is never replaced unless its duration differs AND you pass --write-audio.
//
// Usage: node tools/kokoro/word-timings.mjs [--script path|url] [--voice bm_daniel] [--write-audio]
// Needs Kokoro on :8880 (bash tools/kokoro/start.sh). Local only, free.
import { writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const AUDIO = join(ROOT, 'public/video/assets/audio');
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const VOICE = flag('--voice') || 'bm_daniel';
const KOKORO = process.env.KOKORO_URL || 'http://127.0.0.1:8880';
const clean = (s) => String(s ?? '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();

async function latestScript() {
  const src = flag('--script') || process.env.SCRIPT_URL || 'http://localhost:8080/api/scripts?doc=ours';
  const data = /^https?:/.test(src) ? await fetch(src).then((r) => r.json()) : JSON.parse(await readFile(src, 'utf8'));
  return data.versions ? data.versions[data.versions.length - 1] : data;
}
const duration = (p) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { encoding: 'utf8' }).trim());

const script = await latestScript();
const tmp = await mkdtemp(join(tmpdir(), 'kokoro-words-'));
let mismatch = 0;
try {
  for (const s of script.scenes || []) {
    const id = String(s.id).toUpperCase();
    const text = clean(s.vo);
    const res = await fetch(`${KOKORO}/dev/captioned_speech`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'kokoro', input: text, voice: VOICE, speed: 1.0, response_format: 'mp3', stream: false }),
      signal: AbortSignal.timeout(180000),
    }).then((r) => { if (!r.ok) throw new Error(`Kokoro ${r.status}`); return r.json(); });
    const fresh = join(tmp, `${id}.mp3`);
    await writeFile(fresh, Buffer.from(res.audio, 'base64'));
    const freshDur = duration(fresh);
    const mp3 = join(AUDIO, `${id}.mp3`);
    const haveDur = existsSync(mp3) ? duration(mp3) : null;
    const same = haveDur !== null && Math.abs(haveDur - freshDur) < 0.05;
    if (!same) {
      mismatch++;
      if (args.includes('--write-audio')) await writeFile(mp3, await readFile(fresh));
      console.warn(`${id}: committed MP3 ${haveDur ?? 'missing'}s vs fresh ${freshDur.toFixed(2)}s — ${args.includes('--write-audio') ? 'MP3 replaced' : 'timings follow the FRESH audio; re-run with --write-audio and re-render'}`);
    }
    const words = (res.timestamps || []).map((t) => ({ w: t.word, start: Number(t.start_time.toFixed(3)), end: Number(t.end_time.toFixed(3)) }));
    await writeFile(join(AUDIO, `${id}.words.json`), JSON.stringify({ scene: id, script: script.label || '', text, voice: VOICE, audioDuration: Number(freshDur.toFixed(3)), words }, null, 1));
    console.log(`${id}: ${words.length} words, ${freshDur.toFixed(2)}s${same ? ' (matches committed MP3)' : ''}`);
  }
} finally { await rm(tmp, { recursive: true, force: true }); }
process.exit(mismatch && !args.includes('--write-audio') ? 2 : 0);
