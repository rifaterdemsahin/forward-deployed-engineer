#!/usr/bin/env node
// Final mix for an animated render (spec §6): voice + a composed music bed ducked under speech + subtle sound
// effects on the moves the viewer sees, normalised to -14 LUFS / -1 dBTP. Nothing is downloaded or paid for:
// the music and every effect are synthesised by ffmpeg, so the mix is reproducible and royalty-free.
//
//   node tools/render/mix-audio.mjs <render-id> [--music 0|1] [--sfx 0|1] [--bed -20]
//
// In:  public/video/renders/<id>-animated.mp4 (picture + voice from capture-animatic.mjs),
//      public/video/frames/<id>/frames.json + public/data/animation-plan.json (when things happen).
// Out: <id>-animated.mp4 rewritten with the mixed track (video stream copied); the dry voice is kept once as
//      <id>-animated.dry.m4a so a re-mix never stacks music on music; <id>-mix.json lists every effect + time.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { cellPlan } from '../../public/assets/xsheet-plan.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const id = args[0] && !args[0].startsWith('--') ? args[0] : '';
if (!id) { console.error('usage: mix-audio.mjs <render-id> [--music 0|1] [--sfx 0|1] [--bed -20]'); process.exit(2); }
const R = join(ROOT, 'public/video/renders');
const video = join(R, `${id}-animated.mp4`), dry = join(R, `${id}-animated.dry.m4a`);
if (!existsSync(video)) { console.error(`missing ${video}: capture first`); process.exit(1); }
const MUSIC = opt('--music', '1') !== '0', SFX = opt('--sfx', '1') !== '0';
const BED = Number(opt('--bed', '-20')); // music under speech, dB relative to the voice (ducking adds ~6 dB more while talking)
const ff = (a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
const tmp = mkdtempSync(join(tmpdir(), 'duet-mix-'));

// a fresh capture replaces the video, so take the voice from it again; otherwise reuse the kept dry voice
const mixed = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags=comment', '-of', 'csv=p=0', video]).toString().trim() === 'duet-mix';
if (mixed && !existsSync(dry)) { console.error(`${video} is already mixed and ${dry} is gone: re-capture first (never mix a mix)`); process.exit(1); }
if (!mixed) ff(['-i', video, '-vn', '-c:a', 'copy', dry]);
const total = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dry]).toString()) || 0;

// ---- when things happen: scene cuts, cards landing, big labels, the end card ----
const fd = JSON.parse(readFileSync(join(ROOT, 'public/video/frames', id, 'frames.json'), 'utf8'));
const plan = JSON.parse(readFileSync(join(ROOT, 'public/data/animation-plan.json'), 'utf8'));
const cells = cellPlan(fd.frames, fd.totalDuration);
const events = [];
for (const s of fd.scenes || []) if (s.start > 0.5) events.push({ t: s.start - 0.18, kind: 'whoosh', why: `cut to ${s.id}` });
for (const f of fd.frames) {
  const c = cells.get(f.key), p = plan.frames?.[f.key];
  if (!c || !p) continue;
  for (const x of p.fx || []) {
    if ((x.dur ?? 1) <= 0.06) continue; // carried across a cut: it was announced in the cell before
    const t = c.start + (x.at || 0) * (c.end - c.start);
    if (x.type === 'inset' || x.type === 'clip' || x.type === 'bubble') events.push({ t, kind: 'pop', why: `${f.key} ${x.type} ${(x.src || x.text || '').split('/').pop()}`.trim() });
    else if (x.type === 'label' && x.size === 'lg') events.push({ t, kind: 'click', why: `${f.key} “${x.text}”` });
  }
}
const end = fd.frames.find((f) => f.kind === 'end');
if (end && end.lineStart < total) events.push({ t: end.lineStart - 0.05, kind: 'hit', why: 'end card' });
events.sort((a, b) => a.t - b.t);
const fx = [];
for (const e of events) if (e.t >= 0 && e.t < total - 0.3 && !fx.some((p) => Math.abs(p.t - e.t) < 0.35)) fx.push(e); // never two at once

// ---- synthesised effects: short, soft, mono ----
const SRC = {
  whoosh: 'anoisesrc=d=0.55:c=pink:a=0.5',
  pop: 'aevalsrc=0.6*sin(2*PI*t*(420+700*exp(-t*28)))*exp(-t*16):d=0.3:s=48000',
  click: 'aevalsrc=0.5*sin(2*PI*1900*t)*exp(-t*90)+0.15*sin(2*PI*3800*t)*exp(-t*140):d=0.08:s=48000',
  hit: 'aevalsrc=0.8*sin(2*PI*t*(70+60*exp(-t*9)))*exp(-t*3.2)+0.15*sin(2*PI*220*t)*exp(-t*5):d=1.4:s=48000',
};
const SHAPE = { whoosh: 'highpass=f=500,lowpass=f=4500,afade=t=in:d=0.3,afade=t=out:st=0.3:d=0.25', pop: 'anull', click: 'anull', hit: 'lowpass=f=900' };
for (const k of Object.keys(SRC)) ff(['-f', 'lavfi', '-i', SRC[k], '-af', SHAPE[k], '-ac', '1', '-ar', '48000', join(tmp, `${k}.wav`)]);

// ---- composed music: Am–F–C–G pad (4 s a chord) + a soft 70 bpm shimmer; a little brighter from S8 (the ask) ----
const s8 = (fd.scenes || []).find((s) => String(s.id).toUpperCase() === 'S8');
const lift = s8 ? s8.start : total;
const C = 'mod(floor(t/4),4)';
const root = `if(eq(${C},0),110,if(eq(${C},1),87.31,if(eq(${C},2),130.81,98)))`;
const third = `if(eq(${C},0),1.1892,1.2599)`; // minor third on Am, major on F, C, G
const env = '(0.55+0.45*sin(PI*mod(t,4)/4))';
const tone = (m) => `sin(2*PI*${root}*${m}*t)`;
const music = `0.2*${env}*(${tone(1)}+0.7*${tone(1.5)}+0.6*sin(2*PI*${root}*${third}*2*t)+0.35*${tone(2)}+0.25*${tone(3)})`
  + `+0.05*sin(2*PI*${root}*4*t)*exp(-mod(t,30/70)*6)`;
writeFileSync(join(tmp, 'music.txt'), `aevalsrc=${music.replaceAll(',', '\\,')}:s=48000:d=${total.toFixed(2)},lowpass=f=1800,`
  + `aecho=0.8:0.6:180|360:0.25|0.15,volume=volume='if(lt(t\\,${lift.toFixed(2)})\\,1\\,1.25)':eval=frame,`
  + `afade=t=in:d=2.5,afade=t=out:st=${Math.max(0, total - 4).toFixed(2)}:d=4[m]`);
ff(['-/filter_complex', join(tmp, 'music.txt'), '-map', '[m]', '-ac', '1', '-ar', '48000', join(tmp, 'music.wav')]);

// ---- level the bed against the voice: measure, render the ducked bed alone, correct once ----
function measure(file) { // integrated loudness, LUFS (ebur128 prints its summary on stderr)
  const r = spawnSync('ffmpeg', ['-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = [...String(r.stderr).matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  return m ? Number(m[1]) : NaN;
}
const DUCK = 'sidechaincompress=threshold=0.015:ratio=6:attack=40:release=600';
const duckedBed = (gain, file) => { writeFileSync(join(tmp, 'bed.txt'), `[0:a]aformat=sample_rates=48000:channel_layouts=mono[key];[1:a]volume=${gain.toFixed(2)}dB[b0];[b0][key]${DUCK}[bed]`);
  ff(['-i', dry, '-i', join(tmp, 'music.wav'), '-/filter_complex', join(tmp, 'bed.txt'), '-map', '[bed]', '-ar', '48000', file]); return measure(file); };
const voiceI = measure(dry), musicI = measure(join(tmp, 'music.wav'));
let gain = voiceI + BED - musicI;                       // first guess: the raw bed BED dB under the voice
const b1 = duckedBed(gain, join(tmp, 'bed1.wav'));     // ducking pulls it lower while the voice talks
gain += (voiceI + BED) - b1;                           // one correction lands the ducked bed on target
const bedI = duckedBed(gain, join(tmp, 'bed2.wav'));
const bedUnder = Math.round((bedI - voiceI) * 10) / 10;

// ---- mix: input 0 = picture, 1 = voice, 2 = music, 3.. = effects ----
const inputs = ['-i', video, '-i', dry, '-i', join(tmp, 'music.wav')];
const lines = ['[1:a]aformat=sample_rates=48000:channel_layouts=mono,asplit=2[vo][key]',
  `[2:a]volume=${gain.toFixed(2)}dB[bed0]`, `[bed0][key]${DUCK}[bed]`];
const mixIn = ['[vo]'];
if (MUSIC) mixIn.push('[bed]'); else lines.push('[bed]anullsink');
if (SFX) fx.forEach((e, i) => {
  // effects sit well under the voice (relative to its loudness), so none of them can fight a word
  const ms = Math.max(0, Math.round(e.t * 1000)), g = { whoosh: -20, pop: -21, click: -24, hit: -14 }[e.kind] + (voiceI + 14);
  inputs.push('-i', join(tmp, `${e.kind}.wav`));
  lines.push(`[${3 + i}:a]adelay=${ms}|${ms},volume=${g.toFixed(1)}dB[f${i}]`); mixIn.push(`[f${i}]`);
});
lines.push(`${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=first[mix]`, '[mix]loudnorm=I=-14:TP=-1:LRA=11,aresample=48000[out]');
writeFileSync(join(tmp, 'mix.txt'), lines.join(';\n'));
const out = join(tmp, 'out.mp4');
ff([...inputs, '-/filter_complex', join(tmp, 'mix.txt'), '-map', '0:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
  '-metadata', 'comment=duet-mix', '-movflags', '+faststart', out]);
renameSync(out, video);
rmSync(tmp, { recursive: true, force: true });
const finalI = measure(video);

writeFileSync(join(R, `${id}-mix.json`), JSON.stringify({
  render: id, createdAt: new Date().toISOString(),
  music: MUSIC ? `composed Am–F–C–G pad + 70 bpm shimmer, ducked under the voice; lifts at ${lift.toFixed(1)} s (S8); fades in 2.5 s, out 4 s` : 'none',
  measured: { voiceLufs: voiceI, bedLufs: bedI, bedUnderVoiceDb: bedUnder, finalLufs: finalI }, target: { bedUnderVoiceDb: BED, finalLufs: -14, truePeakDb: -1 },
  effects: SFX ? fx.map((e) => ({ t: Math.round(e.t * 100) / 100, kind: e.kind, why: e.why })) : [],
}, null, 2) + '\n');
console.log(`mixed ${id}: voice${MUSIC ? ` + music bed (${bedUnder} dB under the voice)` : ''}${SFX ? ` + ${fx.length} effects` : ''}, ${finalI} LUFS → ${video}`);
