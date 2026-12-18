// X-sheet cell plan shared by /frames (browser) and server.mjs (CSV/JSON/PDF exports).
// A cell starts where its line starts, not at the frame's sample time:
//   - the first sentence of a scene starts at the scene start (covers the cut + pre-roll)
//   - the very first cell starts at frame 1
//   - other sentences start at lineStart; manual frames and the end card at their own time
// Exposure runs to the next cell, so the cells tile the whole timeline with no gaps.

export const FPS = 30;

export function cellStart(f) {
  // the end card starts at lineStart when that is earlier (an outro hold appended after the last line), else at t
  if (f.kind === 'end' && Number.isFinite(Number(f.lineStart)) && Number(f.lineStart) < Number(f.t)) return Number(f.lineStart);
  if (f.manual || f.kind === 'manual' || f.kind === 'end') return Number(f.t) || 0;
  if (f.first || f.kind === 'scene-start') return Number(f.sceneStart ?? f.lineStart ?? f.t) || 0;
  return Number(f.lineStart ?? f.t) || 0;
}

/** Map key → { frame (1-based), start (s), exposure (frames), end (s), order }. */
export function cellPlan(frames, totalDuration, fps = FPS) {
  const list = frames.map((f, i) => ({ f, i, s: cellStart(f) }))
    .sort((a, b) => a.s - b.s || a.i - b.i);
  const lastFrame = Math.max(1, Math.round((Number(totalDuration) || 0) * fps));
  const out = new Map();
  let prev = 0;
  const starts = list.map((x, n) => {
    let fr = n === 0 ? 1 : Math.round(x.s * fps) + 1;
    fr = Math.max(fr, prev + 1);
    prev = fr;
    return fr;
  });
  list.forEach((x, n) => {
    const next = n + 1 < list.length ? starts[n + 1] : lastFrame + 1;
    const exposure = Math.max(1, next - starts[n]);
    out.set(x.f.key, { frame: starts[n], start: (starts[n] - 1) / fps, exposure, end: (starts[n] - 1 + exposure) / fps, order: n });
  });
  return out;
}
