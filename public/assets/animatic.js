// Animatic: X-sheet cells played as a moving storyboard, plus the same motion as stills.
//
//   DuetAnimatic.open({ title, audio, total, cells, captions, from, to })   → full-screen player
//   const v = DuetAnimatic.createView(el); DuetAnimatic.drawView(v, cell, t) → one pose, anywhere
//   DuetAnimatic.motionSvg(cell)                                            → annotated motion still (SVG)
//   DuetAnimatic.moveList(cell)                                             → [{ n, type, time, what }]
//
// A cell: { key, start, end, frame, exposure, img, layer, tween, keyframe, description, scene,
//   camera: [[x, y, s], [x, y, s]],                 // viewport start → end (0–1, s = scale)
//   fx: [{ type, at (0–1 of cell), dur (s), box?: [x,y,w,h], from?, to?, pos?, text?, dir? }] }
// fx types: reveal (wipe in), pop (scale in), highlight (amber glow), dim (spotlight), arrow (draws),
// label (chip), fadeout, clip (video footage, seeked to t), link (a connector that draws in with its node, no arrowhead). Without camera/fx a cell falls back to its tween (Hold, Push in, Pull out,
// Pan left/right, Pop, Fade). Every pose is a pure function of (cell, t), so scrubbing, pausing and the
// stills show exactly what plays. Sound comes from the render; a silent clock takes over if it can't play.
(function () {
  const CSS = `
  .anx { position: fixed; inset: 0; z-index: 2147483000; background: rgba(3,6,14,.94); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 14px; }
  .anx[hidden] { display: none; }
  .anx-head { width: var(--anx-w); display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 13px; }
  .anx-head b { color: var(--text); font-size: 15px; }
  .anx-view { position: relative; aspect-ratio: 16 / 9; overflow: hidden; background: #000; container-type: inline-size; }
  .anx-stage { width: var(--anx-w); border-radius: 12px; border: 1px solid var(--line); }
  .anx-cam { position: absolute; inset: 0; transform-origin: 0 0; will-change: transform; }
  .anx-cam > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .anx-fx { position: absolute; inset: 0; pointer-events: none; }
  .anx-fx .m { position: absolute; background: rgba(11,16,32,.97); }
  .anx-fx .cv { position: absolute; background-repeat: no-repeat; }
  .anx-fx .c { position: absolute; background-repeat: no-repeat; transform-origin: 50% 50%; box-shadow: 0 1.2cqw 3cqw rgba(0,0,0,.55); border-radius: .4cqw; }
  .anx-fx .h { position: absolute; border: .28cqw solid var(--brand); border-radius: .7cqw; box-shadow: 0 0 1.6cqw rgba(245,158,11,.75), inset 0 0 1cqw rgba(245,158,11,.35); }
  .anx-fx .d { position: absolute; box-shadow: 0 0 0 300cqw rgba(3,6,14,.4); border-radius: 1cqw; }
  .anx-fx .l { position: absolute; transform-origin: 0 50%; white-space: nowrap; font: 800 1.45cqw/1 Arial, Helvetica, sans-serif; color: #111; background: linear-gradient(135deg,#fbbf24,#f59e0b); border: .12cqw solid rgba(255,255,255,.35); border-radius: 99px; padding: .55cqw 1.15cqw; box-shadow: 0 .6cqw 1.8cqw rgba(0,0,0,.55); }
  .anx-fx .f { position: absolute; inset: 0; background: #000; }
  .anx-fx .l.lg { font-size: 3.2cqw; padding: .9cqw 2cqw; letter-spacing: .02em; }
  .anx-fx .bx { position: absolute; display: flex; align-items: flex-end; gap: 1.2%; box-sizing: border-box; padding: 3cqw 1.8cqw 0; background: linear-gradient(180deg,rgba(15,23,42,.92),rgba(9,13,26,.96)); border: .14cqw solid rgba(143,163,196,.24); border-radius: 1cqw; box-shadow: 0 1.6cqw 4cqw rgba(0,0,0,.55); }
  .anx-fx .bx > div { position: relative; flex: 1; height: 0; border-radius: .5cqw .5cqw 0 0; background: linear-gradient(var(--accent), rgba(56,189,248,.45)); transform-origin: 50% 100%; }
  .anx-fx .bx > div.last { background: linear-gradient(var(--brand), rgba(245,158,11,.55)); box-shadow: 0 0 2.4cqw rgba(245,158,11,.75); }
  .anx-fx .bx > div span { position: absolute; left: 50%; bottom: 100%; transform: translate(-50%, -.5cqw); white-space: nowrap; font: 800 1.15cqw Arial, sans-serif; color: var(--text); text-shadow: 0 .2cqw .5cqw #000; }
  .anx-fx .bx > div.last span { color: var(--brand); font-size: 1.45cqw; }
  .anx-fx .chipsx { position: absolute; display: flex; align-items: center; gap: 1cqw; }
  .anx-fx .chipsx > div { flex: 0 0 auto; font: 800 1.35cqw/1 Arial, sans-serif; color: var(--text); background: rgba(19,26,48,.96); border: .15cqw solid var(--line); border-radius: 99px; padding: .8cqw 1.3cqw; box-shadow: 0 .5cqw 1.4cqw rgba(0,0,0,.5); }
  .anx-fx .chipsx > div.last { color: #111; background: var(--brand); border-color: var(--brand); font-size: 1.7cqw; box-shadow: 0 0 0 .4cqw rgba(245,158,11,.25), 0 0 3cqw rgba(245,158,11,.9); }
  .anx-fx .ins { position: absolute; border-radius: 1cqw; border: .2cqw solid var(--accent); background-repeat: no-repeat; box-shadow: 0 2cqw 5cqw rgba(0,0,0,.78), 0 0 0 1px rgba(255,255,255,.08); overflow: hidden; }
  .anx-fx .ins.bare { border: 0; border-radius: 0; box-shadow: none; overflow: visible; background-size: contain !important; background-position: center !important; }
  .anx-fx .ins.flat { border: 0; border-radius: 0; box-shadow: none; }
  .anx-fx .ins.mat { padding: .7cqw; background-color: #0b1226; background-origin: content-box; background-clip: content-box; border-color: var(--brand); background-size: contain !important; background-position: center !important; }
  .anx-fx .clp { position: absolute; border-radius: .8cqw; border: .2cqw solid var(--accent); box-shadow: 0 1.6cqw 4cqw rgba(0,0,0,.7); overflow: hidden; background: #000; }
  .anx-fx .clp canvas { width: 100%; height: 100%; display: block; }
  .anx-fx .clp b { position: absolute; left: 0; top: 0; font: 800 1.1cqw Arial, sans-serif; color: #111; background: var(--accent); padding: .35cqw .8cqw; border-radius: 0 0 .6cqw 0; }
  .anx-fx .ins b { position: absolute; left: 0; right: 0; top: 0; font: 800 1.1cqw Arial, sans-serif; color: #111; background: var(--accent); padding: .35cqw .8cqw; }
  .anx-fx .cnt { position: absolute; transform: translateY(-50%); font: 900 3.6cqw/1 Arial, sans-serif; color: var(--brand); text-shadow: 0 .3cqw 1cqw rgba(0,0,0,.8); white-space: nowrap; }
  .anx-fx .cnt small { font-size: 1.5cqw; color: var(--text); margin-left: .6cqw; }
  .anx-fx .bub { position: absolute; display: flex; gap: .8cqw; align-items: flex-start; transform-origin: 0 100%; max-width: 34cqw; }
  .anx-fx .bub i { flex: 0 0 auto; width: 3.2cqw; height: 3.2cqw; border-radius: 50%; background: var(--brand); color: #111; font: 900 1.5cqw/3.2cqw Arial, sans-serif; text-align: center; font-style: normal; }
  .anx-fx .bub div { background: #f4f6fb; color: #111; border-radius: 1.2cqw 1.2cqw 1.2cqw .2cqw; padding: .9cqw 1.2cqw; font: 700 1.35cqw/1.35 Arial, sans-serif; box-shadow: 0 .6cqw 1.6cqw rgba(0,0,0,.5); }
  .anx-fx .bub div em { font-style: normal; display: block; font-size: 1cqw; color: #64748b; margin-bottom: .2cqw; }
  .anx-fx .race { position: absolute; display: flex; flex-direction: column; justify-content: space-between; gap: .7cqw; padding: 1.1cqw 1.4cqw; border-radius: 1.1cqw; background: rgba(11,16,32,.86); border: .2cqw solid var(--line); box-shadow: 0 1.4cqw 3.4cqw rgba(0,0,0,.55); overflow: hidden; }
  .anx-fx .race-lane { position: relative; flex: 1; display: flex; align-items: center; border-radius: .7cqw; background: rgba(255,255,255,.04); border: 1px dashed rgba(143,163,196,.25); padding: 0 .8cqw; }
  .anx-fx .race-fin { position: absolute; right: 2.2cqw; top: 0; bottom: 0; width: .5cqw; background: repeating-linear-gradient(180deg,#fff 0 .5cqw,#111 .5cqw 1cqw); opacity: .75; }
  .anx-fx .race-flag { position: absolute; right: .5cqw; top: 50%; transform: translateY(-50%); font-size: 1.3cqw; }
  .anx-fx .race-racer { position: absolute; left: 2%; display: inline-flex; align-items: center; gap: .5cqw; background: #17223d; border: .16cqw solid var(--accent); color: var(--text); font: 800 1.35cqw/1 Arial, sans-serif; padding: .48cqw 1cqw; border-radius: 999px; white-space: nowrap; box-shadow: 0 .4cqw 1cqw rgba(0,0,0,.45); }
  .anx-fx .race-racer.win { background: var(--brand); border-color: #fff; color: #111; font-weight: 900; }
  .anx-fx .burn { position: absolute; overflow: hidden; border-radius: 1cqw; pointer-events: none; background: radial-gradient(circle at 50% 85%, rgba(249,115,22,.36), rgba(239,68,68,.18) 48%, transparent 78%); border: .22cqw solid #f97316; box-shadow: 0 0 2.2cqw rgba(249,115,22,.55), inset 0 0 1.6cqw rgba(239,68,68,.4); }
  .anx-fx .burn-item { position: absolute; font-size: 2.3cqw; line-height: 1; will-change: transform, opacity; }
  .anx-fx svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .anx-hud { position: absolute; top: 1.6cqw; right: 1.6cqw; display: flex; gap: .6cqw; font: 700 max(10px, 1.05cqw) ui-monospace, monospace; }
  .anx-hud span { background: rgba(7,11,22,.78); border: 1px solid var(--line); color: var(--text); border-radius: 999px; padding: .3cqw .9cqw; }
  .anx-hud .tw { color: var(--brand); }
  .anx-cap { position: absolute; left: 0; right: 0; bottom: 0; min-height: 12.5cqw; display: flex; align-items: center; justify-content: center; padding: 1.6cqw 13cqw 2.2cqw; background: linear-gradient(rgba(7,11,22,0), rgb(7,11,22) 34%); text-align: center; }
  .anx-cap div { font: 800 3.15cqw/1.22 Arial, Helvetica, sans-serif; color: var(--text); text-shadow: 0 .25cqw .5cqw rgba(0,0,0,.7); }
  .anx-cap div.pop { animation: anxpop .21s ease-out; }
  .anx-cap span.on { color: var(--brand); }
  .anx-cap.off { display: none; }
  @keyframes anxpop { 0% { transform: scale(.94); opacity: 0; } 55% { transform: scale(1.06); opacity: 1; } 100% { transform: scale(1); } }
  .anx-desc { width: var(--anx-w); color: var(--text); font-size: 13.5px; line-height: 1.45; min-height: 2.9em; user-select: text; cursor: text; }
  .anx-desc b { color: var(--brand); }
  .anx-bar { width: var(--anx-w); position: relative; height: 26px; background: #070b16; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; overflow: hidden; }
  .anx-bar i { position: absolute; top: 0; bottom: 0; border-right: 1px solid #070b16; opacity: .55; }
  .anx-bar i.cur { opacity: 1; }
  .anx-bar .range { position: absolute; top: 0; bottom: 0; border: 2px solid var(--text); border-radius: 6px; pointer-events: none; }
  .anx-bar .ph { position: absolute; top: -2px; bottom: -2px; width: 2px; background: var(--text); pointer-events: none; }
  .anx-ctl { width: var(--anx-w); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; color: var(--muted); font-size: 12.5px; }
  .anx-ctl .tc { font: 700 13px ui-monospace, monospace; color: var(--accent); min-width: 150px; }
  .anx-ctl .act { flex: 1; min-width: 160px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .anx-leg { display: flex; gap: 8px; }
  .anx-leg em { font-style: normal; display: inline-flex; align-items: center; gap: 4px; }
  .anx-leg em::before { content: ''; width: 9px; height: 9px; border-radius: 3px; background: var(--c); }
  `;
  const LAYER_COLOR = { Graphics: 'var(--accent)', Captions: 'var(--brand)', 'A-roll': 'var(--ok)', 'B-roll': 'var(--muted)', FX: 'var(--bad)' };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FPS = 30;
  const tc = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60), f = Math.floor((t % 1) * FPS + 1e-6); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`; };
  const clamp01 = (p) => Math.min(1, Math.max(0, p));
  const ease = (p) => 0.5 - Math.cos(Math.PI * clamp01(p)) / 2;
  const backOut = (p) => { const c = 1.9; p = clamp01(p) - 1; return 1 + (c + 1) * p * p * p + c * p * p; };
  const pct = (n) => `${(n * 100).toFixed(3)}%`;
  let styled = false;
  function injectCss() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

  /** Tween-only pose (cells without a camera): { scale, x (%), opacity }. */
  function pose(cell, t) {
    const dur = Math.max(1 / FPS, cell.end - cell.start), dt = Math.max(0, t - cell.start), p = ease(dt / dur);
    switch (cell.tween) {
      case 'Push in': return { scale: 1 + 0.12 * p, x: 0, opacity: 1 };
      case 'Pull out': return { scale: 1.12 - 0.12 * p, x: 0, opacity: 1 };
      case 'Pan left': return { scale: 1.12, x: 4 - 8 * p, opacity: 1 };
      case 'Pan right': return { scale: 1.12, x: -4 + 8 * p, opacity: 1 };
      case 'Pop': return { scale: 0.82 + 0.18 * backOut(dt / 0.35), x: 0, opacity: Math.min(1, dt / 0.12) };
      case 'Fade': return { scale: 1, x: 0, opacity: Math.min(1, dt / 0.6) };
      default: return { scale: 1, x: 0, opacity: 1 };
    }
  }
  /** Camera transform for the cam layer at t. */
  function camTransform(cell, t) {
    const cam = cell.camera;
    if (!cam || cam.length < 2) {
      const p = pose(cell, t);
      return { css: `translateX(${p.x}%) scale(${p.scale})`, origin: '50% 50%', opacity: p.opacity };
    }
    const p = ease((t - cell.start) / Math.max(1 / FPS, cell.end - cell.start));
    const [a, b] = cam;
    const x = a[0] + (b[0] - a[0]) * p, y = a[1] + (b[1] - a[1]) * p, s = a[2] + (b[2] - a[2]) * p;
    return { css: `scale(${1 / s}) translate(${-x * 100}%, ${-y * 100}%)`, origin: '0 0', opacity: 1 };
  }

  // ---------- one view: image + camera + fx, drawn as a pure function of (cell, t) ----------
  function createView(el) {
    injectCss();
    el.classList.add('anx-view');
    el.innerHTML = '<div class="anx-cam"><img class="anx-b" alt=""><img class="anx-a" alt=""><div class="anx-fx"></div></div>';
    return { el, cam: el.querySelector('.anx-cam'), a: el.querySelector('.anx-a'), b: el.querySelector('.anx-b'), fx: el.querySelector('.anx-fx'), cell: null, nodes: [] };
  }
  function buildFx(v, cell) {
    v.fx.innerHTML = '';
    v.nodes = (cell.fx || []).map((f) => {
      const n = { f };
      const place = (el, b) => { el.style.left = pct(b[0]); el.style.top = pct(b[1]); el.style.width = pct(b[2]); el.style.height = pct(b[3]); v.fx.appendChild(el); return el; };
      if ((f.type === 'reveal' || f.type === 'pop') && f.box) {
        n.mask = place(Object.assign(document.createElement('div'), { className: 'm' }), f.box);
        if (f.type === 'pop') {
          const c = place(Object.assign(document.createElement('div'), { className: 'c' }), f.box);
          const [x, y, w, h] = f.box;
          c.style.backgroundImage = `url("${cell.img}")`;
          c.style.backgroundSize = `${100 / w}% ${100 / h}%`;
          c.style.backgroundPosition = `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%`;
          n.crop = c;
        }
      } else if (f.type === 'cover' && f.box && f.src) {
        // build-in: the plate (slide without its components) hides this box until the word is spoken
        const c = place(Object.assign(document.createElement('div'), { className: 'cv' }), f.box);
        const [x, y, w, h] = f.box;
        c.style.backgroundImage = `url("${f.src}")`;
        c.style.backgroundSize = `${100 / w}% ${100 / h}%`;
        c.style.backgroundPosition = `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%`;
        n.el = c;
      } else if (f.type === 'highlight' && f.box) n.el = place(Object.assign(document.createElement('div'), { className: 'h' }), f.box);
      else if (f.type === 'dim' && f.box) { const d = Object.assign(document.createElement('div'), { className: 'd' }); if (f.alpha != null) d.style.boxShadow = `0 0 0 300cqw rgba(3,6,14,${f.alpha})`; n.el = place(d, f.box); }
      else if (f.type === 'label') {
        const l = Object.assign(document.createElement('div'), { className: f.size === 'lg' ? 'l lg' : 'l', textContent: f.text || '' });
        l.style.left = pct(f.pos[0]); l.style.top = pct(f.pos[1]);
        v.fx.appendChild(l); n.el = l;
      } else if (f.type === 'arrow' && f.from && f.to) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 1000 562.5');
        svg.setAttribute('preserveAspectRatio', 'none');
        const [x1, y1] = [f.from[0] * 1000, f.from[1] * 562.5], [x2, y2] = [f.to[0] * 1000, f.to[1] * 562.5];
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ang = Math.atan2(y2 - y1, x2 - x1), hx = 14 * Math.cos(ang), hy = 14 * Math.sin(ang);
        svg.innerHTML = `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="var(--brand)" stroke-width="4" stroke-linecap="round" fill="none" stroke-dasharray="${len}" stroke-dashoffset="${len}" style="filter:drop-shadow(0 0 4px rgba(245,158,11,.7))"/><path d="M${x2 - hx - hy * 0.6} ${y2 - hy + hx * 0.6} L${x2} ${y2} L${x2 - hx + hy * 0.6} ${y2 - hy - hx * 0.6}" stroke="var(--brand)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0"/>`;
        v.fx.appendChild(svg);
        n.line = svg.children[0]; n.head = svg.children[1]; n.len = len;
      } else if (f.type === 'link' && f.from && f.to) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 1000 562.5');
        svg.setAttribute('preserveAspectRatio', 'none');
        const [x1, y1] = [f.from[0] * 1000, f.from[1] * 562.5], [x2, y2] = [f.to[0] * 1000, f.to[1] * 562.5];
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        svg.innerHTML = `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="rgba(143,163,196,.75)" stroke-width="2.2" stroke-linecap="round" fill="none" stroke-dasharray="${len}" stroke-dashoffset="${len}"/><circle cx="${x2}" cy="${y2}" r="3.2" fill="rgba(143,163,196,.9)" opacity="0"/>`;
        v.fx.appendChild(svg);
        n.line = svg.children[0]; n.head = svg.children[1]; n.len = len;
      } else if (f.type === 'fadeout') n.el = Object.assign(v.fx.appendChild(document.createElement('div')), { className: 'f' });
      else if (f.type === 'bars' && f.box) {
        const wrap = place(Object.assign(document.createElement('div'), { className: 'bx' }), f.box);
        const vals = f.values && f.values.length ? f.values : [0.2, 0.35, 0.55, 0.8, 1];
        n.bars = vals.map((val, i) => {
          const b = document.createElement('div');
          if (i === vals.length - 1) b.className = 'last';
          const lab = (f.labels || [])[i];
          if (lab) b.innerHTML = `<span>${esc(lab)}</span>`;
          wrap.appendChild(b);
          return { b, val };
        });
      } else if (f.type === 'curve' && f.box) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 1000 562.5');
        svg.setAttribute('preserveAspectRatio', 'none');
        const [x, y, w, h] = f.box, X = (u) => (x + u * w) * 1000, Y = (u) => (y + h - u * h) * 562.5;
        let d = '';
        for (let i = 0; i <= 40; i++) { const u = i / 40, val = (Math.exp(3.2 * u) - 1) / (Math.exp(3.2) - 1); d += `${i ? 'L' : 'M'}${X(u).toFixed(1)} ${Y(val).toFixed(1)} `; }
        svg.innerHTML = `<path d="M${X(0)} ${Y(0)} L${X(1)} ${Y(0)} M${X(0)} ${Y(0)} L${X(0)} ${Y(1)}" stroke="rgba(231,236,247,.35)" stroke-width="2" fill="none"/><path d="${d}" stroke="var(--brand)" stroke-width="5" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" style="filter:drop-shadow(0 0 6px rgba(245,158,11,.8))"/>${f.text ? `<text x="${X(0.02)}" y="${Y(0.92)}" fill="var(--text)" font-size="20" font-weight="800" font-family="Arial,sans-serif">${esc(f.text)}</text>` : ''}`;
        v.fx.appendChild(svg);
        n.line = svg.children[1];
      } else if (f.type === 'chips' && f.box) {
        const wrap = place(Object.assign(document.createElement('div'), { className: 'chipsx' }), f.box);
        const items = f.items || [];
        n.chips = items.map((t, i) => { const c = document.createElement('div'); c.textContent = t; if (i === items.length - 1) c.className = 'last'; wrap.appendChild(c); return c; });
      } else if (f.type === 'inset' && f.box && f.src) {
        const c = place(Object.assign(document.createElement('div'), { className: 'ins' }), f.box);
        const [x, y, w, h] = f.crop || [0, 0, 1, 1];
        c.style.backgroundImage = `url("${f.src}")`;
        c.style.backgroundSize = `${100 / w}% ${100 / h}%`;
        c.style.backgroundPosition = `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%`;
        if (f.bare) c.classList.add('bare');
        if (f.flat) c.classList.add('flat'); // no frame: paints a plate crop over a slide component to hide it
        if (f.mat) c.classList.add('mat');   // navy mat inside the border: illustrations sit on brand cards
        if (f.text) c.innerHTML = `<b>${esc(f.text)}</b>`;
        n.el = c;
      } else if (f.type === 'clip' && f.box && f.src) {
        // footage: a muted video seeked to the cell's time (pure function of t; the capture awaits the seek)
        const c = place(Object.assign(document.createElement('div'), { className: 'clp' }), f.box);
        // frames are painted into a canvas: headless Chrome screenshots a <video> layer at the wrong size
        const cw = 1280, ch = Math.max(2, Math.round((cw * f.box[3] * 9) / (f.box[2] * 16)));
        c.innerHTML = `<canvas width="${cw}" height="${ch}"></canvas>${f.text ? `<b>${esc(f.text)}</b>` : ''}`;
        n.el = c; n.cv = c.querySelector('canvas');
        n.vid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: f.src });
        n.paint = () => {
          const vd = n.vid, w = vd.videoWidth, h = vd.videoHeight; if (!w || !h) return;
          const s = Math.max(cw / w, ch / h), g = n.cv.getContext('2d');
          g.drawImage(vd, (cw - w * s) / 2, (ch - h * s) / 2, w * s, h * s);
        };
      } else if (f.type === 'counter' && f.pos) {
        const c = Object.assign(document.createElement('div'), { className: 'cnt' });
        c.style.left = pct(f.pos[0]); c.style.top = pct(f.pos[1]);
        c.innerHTML = `<span></span>${f.text ? `<small>${esc(f.text)}</small>` : ''}`;
        v.fx.appendChild(c); n.el = c; n.num = c.querySelector('span');
      } else if (f.type === 'fill' && f.box) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 100 140');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.style.left = pct(f.box[0]); svg.style.top = pct(f.box[1]); svg.style.width = pct(f.box[2]); svg.style.height = pct(f.box[3]); svg.style.right = 'auto'; svg.style.bottom = 'auto';
        svg.innerHTML = `<defs><clipPath id="cyl${n.id = Math.random().toString(36).slice(2, 8)}"><path d="M8 22 A42 12 0 0 1 92 22 L92 112 A42 12 0 0 1 8 112 Z"/></clipPath></defs>
          <path d="M8 22 A42 12 0 0 1 92 22 L92 112 A42 12 0 0 1 8 112 Z" fill="rgba(19,26,48,.95)" stroke="var(--accent)" stroke-width="2"/>
          <g clip-path="url(#cyl${n.id})"><rect class="lvl" x="0" y="124" width="100" height="124" fill="var(--ok)" opacity=".75"/></g>
          <ellipse cx="50" cy="22" rx="42" ry="12" fill="none" stroke="var(--accent)" stroke-width="2"/>
          ${f.text ? `<text x="50" y="136" text-anchor="middle" fill="var(--text)" font-size="9" font-weight="800" font-family="Arial,sans-serif">${esc(f.text)}</text>` : ''}`;
        v.fx.appendChild(svg); n.lvl = svg.querySelector('.lvl');
      } else if (f.type === 'flywheel' && f.box) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 200 200');
        svg.style.left = pct(f.box[0]); svg.style.top = pct(f.box[1]); svg.style.width = pct(f.box[2]); svg.style.height = pct(f.box[3]); svg.style.right = 'auto'; svg.style.bottom = 'auto';
        const labels = f.labels && f.labels.length ? f.labels : ['build', 'fix', 'adapt'];
        const pts = labels.map((t, i) => { const a = -Math.PI / 2 + (i / labels.length) * Math.PI * 2; return { t, x: 100 + 82 * Math.cos(a), y: 100 + 82 * Math.sin(a) }; });
        svg.innerHTML = `<circle cx="100" cy="100" r="82" fill="none" stroke="rgba(56,189,248,.35)" stroke-width="10"/>
          <g class="spin"><circle cx="100" cy="100" r="82" fill="none" stroke="var(--brand)" stroke-width="10" stroke-dasharray="78 437" stroke-linecap="round"/></g>
          ${pts.map((p) => { const w = Math.max(40, [...p.t].length * 5.2 + 14); return `<g class="lab" opacity=".3"><rect x="${(p.x - w / 2).toFixed(1)}" y="${(p.y - 12).toFixed(1)}" width="${w.toFixed(1)}" height="24" rx="12" fill="#131a30" stroke="var(--brand)" stroke-width="2"/><text x="${p.x.toFixed(1)}" y="${(p.y + 3.5).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="9.5" font-weight="800" font-family="Arial,sans-serif">${esc(p.t)}</text></g>`; }).join('')}
          ${(() => {
            if (!f.text) return '';
            const lines = String(f.text).split('\n');
            const y0 = lines.length > 1 ? 94 : 104;
            return `<text class="ctr" x="100" y="${y0}" text-anchor="middle" fill="var(--brand)" font-weight="900" font-family="Arial,sans-serif" opacity="0">${lines.map((ln, li) => {
              const isEmoji = li === 0 && lines.length > 1 && [...ln.trim()].length <= 2;
              return `<tspan x="100" dy="${li === 0 ? 0 : (isEmoji ? 20 : 19)}" font-size="${isEmoji ? 26 : 15}">${esc(ln)}</tspan>`;
            }).join('')}</text>`;
          })()}`;
        svg.style.overflow = 'visible';
        v.fx.appendChild(svg); n.svg = svg; n.spin = svg.querySelector('.spin'); n.labs = [...svg.querySelectorAll('.lab')]; n.ctr = svg.querySelector('.ctr');
      } else if (f.type === 'race' && f.box) {
        const el = Object.assign(document.createElement('div'), { className: 'race' });
        el.style.left = pct(f.box[0]); el.style.top = pct(f.box[1]); el.style.width = pct(f.box[2]); el.style.height = pct(f.box[3]);
        const racers = f.items && f.items.length ? f.items : ['🤖 Grok bot', '💬 ChatGPT Dots', '🎨 Muse', '✨ Forward Deployed Engineer'];
        el.innerHTML = racers.map((r, i) => `<div class="race-lane"><div class="race-fin"></div><span class="race-flag">🏁</span><span class="race-racer${i === racers.length - 1 ? ' win' : ''}">${esc(r)}</span></div>`).join('');
        v.fx.appendChild(el); n.el = el; n.racers = [...el.querySelectorAll('.race-racer')];
      } else if (f.type === 'burn' && f.box) {
        const el = Object.assign(document.createElement('div'), { className: 'burn' });
        el.style.left = pct(f.box[0]); el.style.top = pct(f.box[1]); el.style.width = pct(f.box[2]); el.style.height = pct(f.box[3]);
        const icons = ['💵', '🔥', '💸', '🔥', '💵', '🔥'];
        el.innerHTML = icons.map((ic, i) => `<span class="burn-item" style="left:${10 + i * 14}%;bottom:6%">${ic}</span>`).join('');
        v.fx.appendChild(el); n.el = el; n.items = [...el.querySelectorAll('.burn-item')];
      } else if (f.type === 'bubble' && f.pos) {
        const b = Object.assign(document.createElement('div'), { className: 'bub' });
        b.style.left = pct(f.pos[0]); b.style.top = pct(f.pos[1]);
        b.innerHTML = `<i>${esc((f.who || 'D').slice(0, 1))}</i><div><em>${esc(f.who || 'Duet')}</em><span></span></div>`;
        v.fx.appendChild(b); n.el = b; n.txt = b.querySelector('span');
      }
      return n;
    });
  }
  function drawFx(v, cell, t) {
    const dur = Math.max(1 / FPS, cell.end - cell.start), tl = t - cell.start;
    for (const n of v.nodes) {
      const f = n.f, t0 = (f.at || 0) * dur, d = Math.max(0.05, f.dur || 0.5), q = clamp01((tl - t0) / d);
      switch (f.type) {
        case 'reveal': {
          const k = ease(q) * 100;
          n.mask.style.clipPath = { up: `inset(0 0 ${k}% 0)`, down: `inset(${k}% 0 0 0)`, left: `inset(0 ${k}% 0 0)` }[f.dir] || `inset(0 0 0 ${k}%)`;
          n.mask.style.display = q >= 1 ? 'none' : '';
          break;
        }
        case 'cover': {
          const qc = (f.dur || 0) <= 0.05 && tl >= t0 ? 1 : q;
          const k = ease(qc) * 100;
          n.el.style.clipPath = { up: `inset(0 0 ${k}% 0)`, down: `inset(${k}% 0 0 0)`, left: `inset(0 ${k}% 0 0)` }[f.dir] || `inset(0 0 0 ${k}%)`;
          n.el.style.display = qc >= 1 ? 'none' : '';
          break;
        }
        case 'pop': {
          const on = tl >= t0;
          n.mask.style.display = on ? 'none' : '';
          n.crop.style.display = on ? '' : 'none';
          const s = 0.8 + 0.2 * backOut(q);
          n.crop.style.transform = `scale(${s})`;
          n.crop.style.opacity = Math.min(1, q * 3);
          n.crop.style.boxShadow = q >= 1 ? 'none' : '';
          break;
        }
        case 'highlight': {
          const fade = tl < t0 ? 0 : Math.min(1, (tl - t0) / 0.15) * (tl > t0 + d ? Math.max(0.3, 1 - (tl - t0 - d) / 0.4) : 1);
          n.el.style.opacity = fade;
          n.el.style.transform = `scale(${1 + 0.025 * Math.sin((tl - t0) * 7) * (tl < t0 + d ? 1 : 0)})`;
          break;
        }
        case 'dim': n.el.style.opacity = ease(q); break;
        case 'label': {
          const on = tl >= t0;
          const qc = (f.dur || 0) <= 0.05 && on ? 1 : q;
          n.el.style.opacity = on ? Math.min(1, qc * 3) : 0;
          n.el.style.transform = `translateY(-50%) scale(${on ? 0.7 + 0.3 * backOut(qc) : 0.7})`;
          break;
        }
        case 'arrow': {
          if (n.line) { n.line.setAttribute('stroke-dashoffset', String(n.len * (1 - ease(q)))); n.head.setAttribute('opacity', q > 0.92 ? '1' : '0'); }
          break;
        }
        case 'link': {
          const ql = (f.dur || 0) <= 0.05 ? 1 : q; // drawn by an earlier cell: already there, no flicker at the cut
          if (n.line) { n.line.setAttribute('stroke-dashoffset', String(n.len * (1 - ease(ql)))); n.head.setAttribute('opacity', ql > 0.9 ? '1' : '0'); }
          break;
        }
        case 'clip': {
          const on = tl >= t0;
          const off = f.until != null && f.until < 1 ? clamp01((tl - f.until * dur) / 0.35) : 0;
          n.el.style.opacity = on ? Math.min(1, q * 2.5) * (1 - off) : 0;
          n.el.style.transform = `scale(${0.94 + 0.06 * ease(q)})`;
          const vd = n.vid.duration || 0;
          const want = Math.max(0, (f.from || 0) + Math.max(0, tl - t0) * (f.rate || 1));
          const target = vd ? Math.min(want, vd - 0.05) : want;
          if (Math.abs((n.vid.currentTime || 0) - target) > 0.02) {
            const seek = new Promise((ok) => { const done = () => ok(); n.vid.addEventListener('seeked', done, { once: true }); setTimeout(done, 3000); });
            try { n.vid.currentTime = target; (v.pending || (v.pending = [])).push(seek.then(n.paint)); if (v.pending.length > 60) v.pending.splice(0, 30); /* the live player never awaits them */ } catch { /* not loaded yet */ }
          } else n.paint();
          break;
        }
        case 'fadeout': n.el.style.opacity = ease(q); break;
        case 'bars': {
          const k = n.bars.length;
          n.bars.forEach(({ b, val }, i) => {
            const last = i === k - 1;
            const seg = last ? [0.62, 1] : [(i / k) * 0.6, (i / k) * 0.6 + 0.6 / k + 0.1];
            const qi = clamp01((q - seg[0]) / (seg[1] - seg[0]));
            b.style.height = `${(val * (last ? backOut(qi) : ease(qi)) * 100).toFixed(2)}%`;
            b.style.opacity = qi > 0 ? 1 : 0;
          });
          break;
        }
        case 'curve': if (n.line) n.line.setAttribute('stroke-dashoffset', String(1 - ease(q))); break;
        case 'chips': {
          const k = n.chips.length;
          n.chips.forEach((c, i) => {
            const last = i === k - 1;
            const seg = last ? [0.6, 1] : [(i / k) * 0.55, (i / k) * 0.55 + 0.2];
            const qi = clamp01((q - seg[0]) / (seg[1] - seg[0]));
            c.style.opacity = qi > 0 ? Math.min(1, qi * 2.5) : 0;
            c.style.transform = last ? `scale(${qi > 0 ? 0.3 + 0.7 * backOut(qi) : 0.3}) rotate(${(1 - ease(qi)) * -8}deg)` : `translateX(${(1 - ease(qi)) * 6}cqw)`;
          });
          break;
        }
        case 'inset': {
          const on = tl >= t0;
          const qc = (f.dur || 0) <= 0.05 && on ? 1 : q;
          const off = f.until != null && f.until < 1 ? clamp01((tl - f.until * dur) / 0.35) : 0; // leaves on its cue
          n.el.style.opacity = on ? Math.min(1, qc * 2) * (1 - off) : 0;
          n.el.style.transform = `translateY(${(1 - ease(qc)) * 6}cqw) scale(${0.92 + 0.08 * ease(qc)})`;
          break;
        }
        case 'counter': {
          const on = tl >= t0;
          n.el.style.opacity = on ? 1 : 0;
          const a = Number(f.n0) || 0, b = Number(f.n1) || 100;
          n.num.textContent = Math.round(a + (b - a) * ease(q)).toLocaleString();
          break;
        }
        case 'fill': {
          const on = tl >= t0 - 0.0001;
          n.lvl.setAttribute('y', String(124 - 102 * ease(q)));
          n.lvl.parentNode.parentNode.style.opacity = on || q > 0 ? 1 : 0.35;
          break;
        }
        case 'flywheel': {
          const k = n.labs.length;
          const qc = (f.dur || 0) <= 0.05 && tl >= t0 ? 1 : q;
          n.svg.style.opacity = tl >= t0 ? String(Math.min(1, qc * 4)) : '0'; // nothing before its cue
          n.spin.setAttribute('transform', `rotate(${(Math.max(0, tl - t0) * 140 + ease(qc) * 360).toFixed(1)} 100 100)`);
          n.labs.forEach((g, i) => g.setAttribute('opacity', qc >= (i + 0.5) / (k + 1) ? '1' : '.3'));
          if (n.ctr) n.ctr.setAttribute('opacity', String(clamp01((qc - k / (k + 1)) * (k + 1))));
          break;
        }
        case 'race': {
          const on = tl >= t0;
          n.el.style.opacity = on ? Math.min(1, q * 3) : 0;
          const k = n.racers.length;
          n.racers.forEach((r, i) => {
            const win = i === k - 1;
            const target = win ? 68 : 36 + ((i * 11) % 20);
            const qi = clamp01((q - i * 0.06) / Math.max(0.2, 1 - i * 0.06));
            r.style.left = `${(2 + target * (win ? backOut(qi) : ease(qi))).toFixed(1)}%`;
          });
          break;
        }
        case 'burn': {
          const on = tl >= t0;
          const off = f.until != null && f.until < 1 ? clamp01((tl - f.until * dur) / 0.35) : 0;
          const op = on ? Math.min(1, q * 3) * (1 - off) : 0;
          n.el.style.opacity = op;
          if (on) {
            const elapsed = Math.max(0, tl - t0);
            n.items.forEach((it, i) => {
              const cyc = (elapsed * 1.15 + i * 0.19) % 1;
              const y = -cyc * 5.2;
              const sway = Math.sin(elapsed * 9 + i * 2) * 0.6;
              const sc = 0.85 + 0.35 * Math.sin(cyc * Math.PI);
              it.style.transform = `translate(${sway.toFixed(2)}cqw, ${y.toFixed(2)}cqw) scale(${sc.toFixed(2)})`;
              it.style.opacity = String((1 - cyc * 0.85).toFixed(2));
            });
          }
          break;
        }
        case 'bubble': {
          const on = tl >= t0;
          n.el.style.opacity = on ? Math.min(1, q * 4) : 0;
          n.el.style.transform = `scale(${on ? 0.75 + 0.25 * backOut(q * 2) : 0.75})`;
          n.txt.textContent = q < 0.3 ? '• • •' : (f.text || '');
          break;
        }
      }
    }
  }
  /** Draw cell at time t into view v. prevCell (player only) keeps the outgoing picture for a dissolve. */
  function drawView(v, cell, t, prevCell) {
    if (!cell) return;
    if (v.cell !== cell) {
      if (prevCell && prevCell.img !== cell.img) { v.b.src = prevCell.img; v.b.style.opacity = 1; } else v.b.style.opacity = 0;
      v.a.src = cell.img;
      buildFx(v, cell);
      v.cell = cell;
    }
    const ct = camTransform(cell, t);
    v.cam.style.transformOrigin = ct.origin;
    v.cam.style.transform = ct.css;
    const dissolve = prevCell && prevCell.img !== cell.img && !(cell.tween === 'Pop' || cell.tween === 'Fade') ? Math.min(1, (t - cell.start) / 0.15) : 1;
    v.a.style.opacity = ct.opacity * dissolve;
    if (dissolve >= 1) v.b.style.opacity = 0;
    drawFx(v, cell, t);
  }

  /** Annotated motion still: camera start (dashed) → end (solid), numbered moves, arrows, labels. */
  function motionSvg(cell) {
    const W = 1000, H = 562.5, X = (n) => (n * W).toFixed(1), Y = (n) => (n * H).toFixed(1);
    const parts = [];
    const cam = cell.camera;
    if (cam && cam.length === 2) {
      const [a, b] = cam;
      const box = (c, dash, col) => `<rect x="${X(c[0])}" y="${Y(c[1])}" width="${X(c[2])}" height="${Y(c[2])}" fill="none" stroke="${col}" stroke-width="3" ${dash ? 'stroke-dasharray="10 8"' : ''} rx="6"/>`;
      const same = a.every((n, i) => Math.abs(n - b[i]) < 0.005);
      if (!(same && a[2] >= 0.999)) {
        parts.push(box(a, true, '#9aa6c4'));
        if (!same) {
          parts.push(box(b, false, '#38bdf8'));
          const ca = [a[0] + a[2] / 2, a[1] + a[2] / 2], cb = [b[0] + b[2] / 2, b[1] + b[2] / 2];
          parts.push(`<path d="M${X(ca[0])} ${Y(ca[1])} L${X(cb[0])} ${Y(cb[1])}" stroke="#38bdf8" stroke-width="3" marker-end="url(#mh)" stroke-dasharray="2 7" stroke-linecap="round"/>`);
          parts.push(`<text x="${(+X(b[0]) + 8).toFixed(1)}" y="${(+Y(b[1]) + 20).toFixed(1)}" fill="#38bdf8" font-size="15" font-weight="700" font-family="ui-monospace,monospace">CAM END</text>`);
        }
        parts.push(`<text x="${(+X(a[0]) + 8).toFixed(1)}" y="${(+Y(a[1] + a[2]) - 8).toFixed(1)}" fill="#9aa6c4" font-size="15" font-weight="700" font-family="ui-monospace,monospace">CAM START</text>`);
      }
    }
    shownFx(cell).forEach((f, i) => {
      const n = i + 1;
      let bx = null, by = null;
      if (f.box) {
        const [x, y, w, h] = f.box;
        const col = f.type === 'dim' ? '#e7ecf7' : f.type === 'cover' ? '#34d399' : '#f59e0b';
        const dash = f.type === 'reveal' || f.type === 'cover' ? 'stroke-dasharray="8 6"' : f.type === 'dim' ? 'stroke-dasharray="3 5"' : '';
        if (f.type !== 'fadeout') parts.push(`<rect x="${X(x)}" y="${Y(y)}" width="${X(w)}" height="${Y(h)}" fill="${f.type === 'highlight' ? 'rgba(245,158,11,.10)' : ['bars', 'curve', 'chips', 'inset', 'fill', 'flywheel', 'race', 'burn'].includes(f.type) ? 'rgba(11,16,32,.55)' : 'none'}" stroke="${col}" stroke-width="2.5" ${dash} rx="5"/>`);
        const hint = { bars: `▮▮▮ ${(f.labels || []).join(' · ')}`, curve: `⤴ ${f.text || 'exponential'}`, chips: `${(f.items || []).join(' → ')}`, inset: `▣ ${f.text || 'inset'}`, fill: `⛁ ${f.text || 'fills up'}`, flywheel: `⟳ ${(f.labels || []).join(' → ')}${f.text ? ` ⇒ ${f.text}` : ''}`, race: `🏁 ${(f.items || []).join(' · ')}`, burn: `🔥 ${f.text || 'money burning'}` }[f.type];
        if (hint) parts.push(`<text x="${(+X(x) + 24).toFixed(1)}" y="${(+Y(y + h / 2) + 5).toFixed(1)}" fill="#e7ecf7" font-size="14" font-weight="800" font-family="Arial,sans-serif">${esc(hint.slice(0, 70))}</text>`);
        if (f.type === 'reveal') {
          const cx = x + w / 2, cy = y + h / 2, dx = { left: -1, right: 1 }[f.dir || 'right'] || 0, dy = { up: -1, down: 1 }[f.dir] || 0;
          const L = 0.035;
          parts.push(`<path d="M${X(cx - dx * L)} ${Y(cy - dy * L * 1.6)} L${X(cx + dx * L)} ${Y(cy + dy * L * 1.6)}" stroke="#f59e0b" stroke-width="3" marker-end="url(#mb)"/>`);
        }
        bx = x; by = y;
      } else if (f.type === 'link' && f.from && f.to) {
        parts.push(`<path d="M${X(f.from[0])} ${Y(f.from[1])} L${X(f.to[0])} ${Y(f.to[1])}" stroke="#8fa3c4" stroke-width="2.5" stroke-dasharray="5 4"/>`);
        bx = (f.from[0] + f.to[0]) / 2; by = (f.from[1] + f.to[1]) / 2;
      } else if (f.type === 'arrow' && f.from && f.to) {
        parts.push(`<path d="M${X(f.from[0])} ${Y(f.from[1])} L${X(f.to[0])} ${Y(f.to[1])}" stroke="#f59e0b" stroke-width="3.5" marker-end="url(#mb)"/>`);
        bx = f.from[0]; by = f.from[1];
      } else if (f.type === 'label' && f.pos) {
        const tw = Math.max(60, (f.text || '').length * 8.6 + 22);
        parts.push(`<rect x="${X(f.pos[0])}" y="${(+Y(f.pos[1]) - 13).toFixed(1)}" width="${tw}" height="26" rx="13" fill="#f59e0b"/><text x="${(+X(f.pos[0]) + 11).toFixed(1)}" y="${(+Y(f.pos[1]) + 5).toFixed(1)}" fill="#111" font-size="14" font-weight="800" font-family="Arial,sans-serif">${esc(f.text)}</text>`);
        bx = f.pos[0]; by = f.pos[1] - 0.025;
      } else if ((f.type === 'counter' || f.type === 'bubble') && f.pos) {
        const tw = Math.max(70, (f.text || '').length * 7.5 + 40);
        parts.push(`<rect x="${X(f.pos[0])}" y="${(+Y(f.pos[1]) - 15).toFixed(1)}" width="${Math.min(tw, 360)}" height="30" rx="${f.type === 'bubble' ? 14 : 6}" fill="${f.type === 'bubble' ? 'rgba(244,246,251,.92)' : 'rgba(245,158,11,.18)'}" stroke="#f59e0b" stroke-width="2"/><text x="${(+X(f.pos[0]) + 10).toFixed(1)}" y="${(+Y(f.pos[1]) + 5).toFixed(1)}" fill="${f.type === 'bubble' ? '#111' : '#f59e0b'}" font-size="13" font-weight="800" font-family="Arial,sans-serif">${esc(f.type === 'counter' ? `${f.n0 ?? 0} → ${f.n1 ?? 100} ${f.text || ''}` : `${f.who || 'Duet'}: ${f.text || ''}`).slice(0, 60)}</text>`);
        bx = f.pos[0]; by = f.pos[1] - 0.03;
      } else if (f.type === 'fadeout') { bx = 0.94; by = 0.06; }
      if (bx !== null) parts.push(`<circle cx="${X(bx)}" cy="${Y(by)}" r="13" fill="#111" stroke="#f59e0b" stroke-width="2.5"/><text x="${X(bx)}" y="${(+Y(by) + 5).toFixed(1)}" text-anchor="middle" fill="#f59e0b" font-size="14" font-weight="800" font-family="Arial,sans-serif">${n}</text>`);
    });
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs><marker id="mh" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#38bdf8"/></marker><marker id="mb" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#f59e0b"/></marker></defs>${parts.join('')}</svg>`;
  }
  /** Moves worth showing: covers that stay shut for the whole cell (component not spoken yet) are left out. */
  // hidden covers (at ≥ 1) and links already drawn by an earlier cell (instant at 0) are not moves of this cell
  function shownFx(cell) { return (cell.fx || []).filter((f) => !(f.type === 'cover' && (f.at || 0) >= 1) && !(f.type === 'link' && (f.dur || 0) <= 0.05)); }
  const FX_WORD = { cover: 'builds in', reveal: 'wipe in', pop: 'pop in', highlight: 'glow', dim: 'spotlight', arrow: 'arrow draws', link: 'connects', clip: 'footage plays', label: 'chip', fadeout: 'fade to black', bars: 'bars grow', curve: 'curve draws', chips: 'chips arrive', inset: 'inset slides in', counter: 'counter ticks', fill: 'fills up', flywheel: 'flywheel spins', bubble: 'assistant asks', race: 'bot race', burn: 'money burning' };
  /** Numbered move list for the still's legend. */
  function moveList(cell) {
    const dur = Math.max(1 / FPS, cell.end - cell.start);
    const out = [];
    const cam = cell.camera;
    if (cam && cam.length === 2 && !cam[0].every((n, i) => Math.abs(n - cam[1][i]) < 0.005)) out.push({ n: '🎥', type: 'camera', time: `0.0–${dur.toFixed(1)} s`, what: cam[1][2] < cam[0][2] - 0.01 ? 'push in' : cam[1][2] > cam[0][2] + 0.01 ? 'pull out' : 'pan' });
    shownFx(cell).forEach((f, i) => out.push({ n: i + 1, type: f.type, time: `${((f.at || 0) * dur).toFixed(1)} s`, what: `${FX_WORD[f.type] || f.type}${f.items ? ` ${f.items.join(' → ')}` : ''}${f.text ? ` “${f.text}”` : ''}${f.type === 'reveal' && f.dir ? ` (${f.dir})` : ''}` }));
    return out;
  }

  // ---------- full-screen player ----------
  let root, st = null;
  function build() {
    if (root) return;
    injectCss();
    root = document.createElement('div');
    root.className = 'anx';
    root.hidden = true;
    root.innerHTML = `
      <div class="anx-head"><b class="anx-title">Animatic</b><span class="anx-sub"></span><span style="flex:1"></span>
        <span class="anx-leg">${Object.entries(LAYER_COLOR).map(([l, c]) => `<em style="--c:${c}">${l}</em>`).join('')}</span>
        <button class="btn-sm anx-x" type="button" title="Close (Esc)">✕ Close</button></div>
      <div class="anx-stage"></div>
      <div class="anx-desc" data-feedback="Animation description (animatic)"></div>
      <div class="anx-bar"><div class="ph"></div></div>
      <div class="anx-ctl">
        <button class="btn-sm anx-prev" type="button" title="Previous cell (←)">⏮</button>
        <button class="btn-sm anx-play" type="button" title="Play / pause (Space)">▶ Play</button>
        <button class="btn-sm anx-next" type="button" title="Next cell (→)">⏭</button>
        <span class="tc"></span><span class="act"></span>
        <label><input type="checkbox" class="anx-capt" checked> Captions</label>
        <label><input type="checkbox" class="anx-hudt" checked> X-sheet HUD</label>
        <label><input type="checkbox" class="anx-all"> Whole video</label>
      </div>`;
    document.body.appendChild(root);
    const q = (c) => root.querySelector(c);
    const stage = q('.anx-stage');
    const view = createView(stage);
    stage.insertAdjacentHTML('beforeend', '<div class="anx-hud"><span class="sc"></span><span class="ly"></span><span class="tw"></span><span class="fr"></span></div><div class="anx-cap"><div></div></div>');
    st = { view, cap: q('.anx-cap'), capText: q('.anx-cap div'), bar: q('.anx-bar'), ph: q('.ph'), hud: q('.anx-hud'), tcEl: q('.tc'), act: q('.act'), desc: q('.anx-desc'), play: q('.anx-play') };
    q('.anx-x').onclick = close;
    st.desc.addEventListener('mousedown', () => { if (st.playing) pause(); }); // selecting text for feedback holds the picture
    st.play.onclick = toggle;
    q('.anx-prev').onclick = () => stepCell(-1);
    q('.anx-next').onclick = () => stepCell(1);
    q('.anx-capt').onchange = (e) => st.cap.classList.toggle('off', !e.target.checked);
    q('.anx-hudt').onchange = (e) => { st.hud.style.display = e.target.checked ? '' : 'none'; };
    q('.anx-all').onchange = (e) => { st.range = e.target.checked ? [0, st.total] : st.ownRange; drawBar(); seek(st.range[0]); };
    st.bar.onclick = (e) => { const r = st.bar.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * st.total); };
    window.addEventListener('keydown', (e) => {
      if (root.hidden) return;
      // leave typing alone: feedback composer, inputs, anything editable
      if (document.getElementById('duetFbOverlay') || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) return;
      if (e.key === 'Escape') close();
      else if (e.key === ' ') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepCell(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepCell(-1); }
    });
    const size = () => root.style.setProperty('--anx-w', `${Math.floor(Math.min(1280, window.innerWidth - 40, (window.innerHeight - 240) * 16 / 9))}px`);
    window.addEventListener('resize', size);
    size();
  }
  function drawBar() {
    const T = st.total || 1;
    st.bar.querySelectorAll('i, .range').forEach((x) => x.remove());
    const frag = document.createDocumentFragment();
    st.cells.forEach((c, n) => {
      const i = document.createElement('i');
      i.style.left = `${(c.start / T) * 100}%`;
      i.style.width = `${(Math.max(0.05, c.end - c.start) / T) * 100}%`;
      i.style.background = LAYER_COLOR[c.layer] || 'var(--muted)';
      i.title = `${c.frame} · ${c.layer} · ${c.tween} · ${c.keyframe}`;
      i.dataset.n = n;
      frag.appendChild(i);
    });
    if (st.range[0] > 0 || st.range[1] < T) {
      const r = document.createElement('div');
      r.className = 'range';
      r.style.left = `${(st.range[0] / T) * 100}%`;
      r.style.width = `${((st.range[1] - st.range[0]) / T) * 100}%`;
      frag.appendChild(r);
    }
    st.bar.appendChild(frag);
  }
  const now = () => (st.useAudio && st.audio.readyState >= 1 ? st.audio.currentTime : st.clockT + (st.playing ? (performance.now() - st.clockAt) / 1000 : 0));
  function cellAt(t) {
    let lo = 0, hi = st.cells.length - 1, best = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (st.cells[m].start <= t + 1e-6) { best = m; lo = m + 1; } else hi = m - 1; }
    return best;
  }
  function seek(t) {
    t = Math.max(0, Math.min(st.total, t));
    if (st.useAudio) { try { st.audio.currentTime = t; } catch {} }
    st.clockT = t; st.clockAt = performance.now();
    draw(t);
  }
  function stepCell(d) {
    const n = Math.max(0, Math.min(st.cells.length - 1, cellAt(now()) + d));
    seek(st.cells[n].start + 0.001);
  }
  async function play() {
    if (now() >= st.range[1] - 0.02) seek(st.range[0]);
    st.playing = true;
    st.clockT = now(); st.clockAt = performance.now();
    st.play.textContent = '⏸ Pause';
    if (st.useAudio) {
      try { await st.audio.play(); } catch { st.useAudio = false; st.clockAt = performance.now(); }
    }
    loop();
  }
  function pause() {
    st.clockT = now();
    st.playing = false;
    if (st.useAudio) st.audio.pause();
    st.play.textContent = '▶ Play';
  }
  function toggle() { st.playing ? pause() : play(); }
  function loop() {
    if (!st.playing || root.hidden) return;
    const t = now();
    if (t >= st.range[1]) { pause(); seek(st.range[1] - 0.001); return; }
    draw(t);
    requestAnimationFrame(loop);
  }
  function draw(t) {
    const n = cellAt(t), c = st.cells[n];
    if (!c) return;
    if (n !== st.cur) {
      const prev = st.cells[st.cur];
      st.cur = n;
      st.prev = prev && Math.abs(prev.end - c.start) < 0.05 ? prev : null;
      st.hud.querySelector('.sc').textContent = c.scene || '';
      st.hud.querySelector('.ly').textContent = c.layer;
      st.hud.querySelector('.tw').textContent = c.tween;
      st.desc.innerHTML = `<b>${esc(c.keyframe)}</b> · ${esc(c.description || c.action || '')}`;
      st.desc.dataset.fbSection = `${c.key} · ${tc(c.start)} · ${c.scene || ''}`;
      st.act.textContent = moveList(c).map((m) => `${m.n} ${m.what} @${m.time}`).join(' · ');
      st.bar.querySelectorAll('i.cur').forEach((x) => x.classList.remove('cur'));
      st.bar.querySelector(`i[data-n="${n}"]`)?.classList.add('cur');
    }
    drawView(st.view, c, t, st.prev);
    const fr = Math.floor(t * FPS + 1e-6) + 1;
    st.hud.querySelector('.fr').textContent = `X ${String(fr).padStart(4, '0')} · ${fr - c.frame + 1}/${c.exposure}f`;
    st.tcEl.textContent = `${tc(t)} / ${tc(st.total)}`;
    st.ph.style.left = `${(t / (st.total || 1)) * 100}%`;
    const cue = st.captions.find((x) => t >= x.start && t < x.end);
    if (cue !== st.cue) {
      st.cue = cue;
      st.capText.className = '';
      st.capText.innerHTML = cue ? cue.words.map((w) => `<span>${esc(w.w)}</span>`).join(' ') : '';
      if (cue) { void st.capText.offsetWidth; st.capText.className = 'pop'; }
    }
    if (cue) st.capText.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', cue.words[i].s <= t));
  }
  function open(opts) {
    build();
    if (st.audio) { st.audio.pause(); st.audio.removeAttribute('src'); }
    const cells = (opts.cells || []).slice().sort((a, b) => a.start - b.start);
    Object.assign(st, {
      cells, captions: opts.captions || [], total: Number(opts.total) || (cells.length ? cells[cells.length - 1].end : 0),
      cur: -1, prev: null, cue: undefined, playing: false, clockT: 0, clockAt: performance.now(), useAudio: false,
    });
    st.view.cell = null;
    st.ownRange = [Math.max(0, opts.from ?? 0), Math.min(st.total, opts.to ?? st.total)];
    st.range = st.ownRange;
    root.querySelector('.anx-all').checked = st.range[0] <= 0 && st.range[1] >= st.total;
    root.querySelector('.anx-title').textContent = opts.title || 'Animatic';
    root.querySelector('.anx-sub').textContent = `${cells.length} cells · ${st.captions.length ? `${st.captions.length} caption cues` : 'no caption timings'} · ←/→ cell · Space play`;
    cells.forEach((c) => { const im = new Image(); im.src = c.img; });
    st.audio = new Audio();
    st.audio.preload = 'auto';
    if (opts.audio) {
      st.audio.src = opts.audio;
      st.useAudio = true;
      st.audio.onloadedmetadata = () => { try { st.audio.currentTime = st.clockT; } catch {} };
      st.audio.onerror = () => { const t = now(); st.useAudio = false; st.clockT = t; st.clockAt = performance.now(); };
    }
    root.hidden = false;
    drawBar();
    seek(st.range[0] + 0.001);
    if (opts.autoplay !== false) play();
  }
  function close() {
    if (!st) return;
    pause();
    root.hidden = true;
  }

  window.DuetAnimatic = { open, close, pose, createView, drawView, motionSvg, moveList };
})();
