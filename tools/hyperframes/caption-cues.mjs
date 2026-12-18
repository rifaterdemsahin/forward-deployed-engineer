// Shared caption + sentence timing helpers (zero dependencies).
//
// Input: Kokoro word timings per scene (public/video/assets/audio/<ID>.words.json, written by
// tools/kokoro/word-timings.mjs). Used by extract-frames.mjs (real sentence times for /frames and
// the animatic) and build-captions.mjs (the burned-in .ass subtitles).
//
// Caption rules (MASTER_SPEC §2): 8–12 words per beat, a cue never crosses a sentence end,
// punctuation stays on its word, short whole sentences may share one cue up to 12 words.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const MIN_WORDS = 8;
export const MAX_WORDS = 12;

const isPunct = (w) => !/[\p{L}\p{N}]/u.test(w);
const endsSentence = (w) => /[.!?]["'”’)]*$/.test(w);
const softBreak = (w) => /[,;:—–-]["'”’)]*$/.test(w) || /^[—–]$/.test(w);

/** Merge Kokoro's punctuation tokens (".", ",", "—") onto the word before them. */
export function mergePunctuation(tokens) {
  const out = [];
  for (const t of tokens) {
    const w = String(t.w ?? t.word ?? '').trim();
    if (!w) continue;
    const start = Number(t.start ?? t.start_time) || 0;
    const end = Number(t.end ?? t.end_time) || start;
    if (isPunct(w) && out.length) {
      const prev = out[out.length - 1];
      prev.w += /^[—–]$/.test(w) ? ` ${w}` : w;
      prev.end = Math.max(prev.end, end);
    } else out.push({ w, start, end });
  }
  return out;
}

/** Group words into sentences (a word ending in . ! ? closes one). */
export function sentencesOf(words) {
  const out = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    if (endsSentence(w.w) || i === words.length - 1) { out.push(cur); cur = []; }
  });
  return out;
}

/** Split one sentence's words into chunks of 8–12 words, preferring breaks after , ; : — */
export function chunkSentence(words) {
  const n = words.length;
  if (n <= MAX_WORDS) return [words];
  const lo = 4; // short pieces only win when they end on a clause break (cost below)
  const best = new Array(n + 1).fill(Infinity);
  const prev = new Array(n + 1).fill(-1);
  best[0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let size = lo; size <= MAX_WORDS && size <= i; size++) {
      const j = i - size;
      if (best[j] === Infinity) continue;
      const bonus = i < n && softBreak(words[i - 1].w) ? 16 : 0;
      const cost = best[j] + (size - 10) ** 2 - bonus + 4;
      if (cost < best[i]) { best[i] = cost; prev[i] = j; }
    }
  }
  if (best[n] === Infinity) { // fallback: even split
    const k = Math.ceil(n / MAX_WORDS), size = Math.ceil(n / k), out = [];
    for (let i = 0; i < n; i += size) out.push(words.slice(i, i + size));
    return out;
  }
  const cuts = [];
  for (let i = n; i > 0; i = prev[i]) cuts.unshift([prev[i], i]);
  return cuts.map(([a, b]) => words.slice(a, b));
}

/** Caption cues for one scene, in scene-audio time. Short whole sentences share a cue (≤ 12 words). */
export function sceneCues(words) {
  const chunks = [];
  for (const s of sentencesOf(words)) {
    const parts = chunkSentence(s);
    const last = chunks[chunks.length - 1];
    if (parts.length === 1 && last && last.whole && last.words.length + s.length <= MAX_WORDS && s[0].start - last.words[last.words.length - 1].end < 0.6) {
      last.words.push(...s);
    } else parts.forEach((p) => chunks.push({ words: p.slice(), whole: parts.length === 1 }));
  }
  return chunks.map((c, i) => {
    const next = chunks[i + 1];
    const start = c.words[0].start;
    let end = c.words[c.words.length - 1].end + 0.08;
    if (next && next.words[0].start - end < 0.3) end = next.words[0].start;
    return { start, end, text: c.words.map((w) => w.w).join(' '), words: c.words.map((w) => ({ w: w.w, s: w.start, e: w.end })) };
  });
}

const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

/**
 * Put the script's own words back on Kokoro's timings. Kokoro reads numbers aloud
 * ("150-plus" → "one hundred and fifty-plus"), so a script word with digits takes the
 * whole run of spoken words up to the next word that matches again.
 */
export function alignToScript(spoken, scriptText) {
  const script = mergePunctuation(String(scriptText).split(/\s+/).filter(Boolean).map((w) => ({ w, start: 0, end: 0 }))).map((x) => x.w);
  if (!script.length || !spoken.length) return spoken;
  const out = [];
  let k = 0;
  for (let i = 0; i < script.length && k < spoken.length; i++) {
    const w = script[i];
    if (norm(w) === norm(spoken[k].w) || !/\d/.test(w)) {
      out.push({ w, start: spoken[k].start, end: spoken[k].end });
      k++;
      continue;
    }
    const nextNorm = i + 1 < script.length ? norm(script[i + 1]) : null;
    let j = k + 1;
    if (nextNorm === null) j = spoken.length;
    else while (j < spoken.length && j - k <= 8 && norm(spoken[j].w) !== nextNorm) j++;
    if (j >= spoken.length && nextNorm !== null) j = k + 1;
    out.push({ w, start: spoken[k].start, end: spoken[j - 1].end });
    k = j;
  }
  return out;
}

/** Load <ID>.words.json for a scene id (S1…), or null. */
export async function loadWords(audioDir, sceneId) {
  const p = join(audioDir, `${String(sceneId).toUpperCase()}.words.json`);
  if (!existsSync(p)) return null;
  const data = JSON.parse(await readFile(p, 'utf8'));
  const spoken = mergePunctuation(data.words || []);
  return data.text ? alignToScript(spoken, data.text) : spoken;
}

/** Shift cues/word times by an offset (scene start + audio delay) into video time. */
export function shiftCues(cues, offset, r = (n) => Number(n.toFixed(3))) {
  return cues.map((c) => ({ start: r(c.start + offset), end: r(c.end + offset), text: c.text, words: c.words.map((w) => ({ w: w.w, s: r(w.s + offset), e: r(w.e + offset) })) }));
}
