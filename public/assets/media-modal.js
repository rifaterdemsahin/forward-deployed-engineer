// Media modal (MASTER_SPEC §5 "Media opens in a modal"): any click on a link to an image or video,
// or on an <img data-modal> / <video data-modal>, opens the media in a popup on the same page
// instead of a new tab. Esc, ✕ or a click on the backdrop closes it; ◀ ▶ step through the other
// media links in the same group ([data-modal-group] ancestor, else the page). Opt out with data-no-modal.
(function () {
  const IMG = /\.(jpe?g|png|gif|webp|avif|svg)(\?|#|$)/i, VID = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;
  const css = `.mm{position:fixed;inset:0;z-index:2147483000;background:rgba(3,7,18,.92);display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px}
.mm.show{display:flex}.mm img,.mm video{max-width:94vw;max-height:80vh;border-radius:10px;border:1px solid #1f2937;background:#0B1120}
.mm .mcap{color:#e5e7eb;font:14px Inter,system-ui,sans-serif;text-align:center;max-width:1000px}
.mm .mbar{display:flex;gap:8px}.mm button,.mm a.mbtn{background:#111827;color:#e5e7eb;border:1px solid #334155;border-radius:8px;padding:6px 12px;font:13px Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.className = 'mm'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<div class="mstage"></div><div class="mcap"></div><div class="mbar"><button type="button" data-mm="prev">◀ Prev</button><a class="mbtn" target="_blank" rel="noopener" data-mm="open">↗ Open file</a><button type="button" data-mm="next">Next ▶</button><button type="button" data-mm="close">✕ Close (Esc)</button></div>';
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(box));
  if (document.body) document.body.appendChild(box);
  let list = [], idx = 0;
  const srcOf = (el) => el.dataset.modalSrc || (el.tagName === 'A' ? el.href : el.currentSrc || el.src);
  const capOf = (el) => el.dataset.modalCaption || el.title || el.getAttribute('aria-label') || (el.querySelector && el.querySelector('img')?.alt) || el.alt || '';
  const isMedia = (el) => { const s = srcOf(el) || ''; return IMG.test(s) || VID.test(s); };
  function show(i) {
    idx = (i + list.length) % list.length; const el = list[idx], src = srcOf(el);
    const stage = box.querySelector('.mstage'); stage.innerHTML = '';
    const m = document.createElement(VID.test(src) ? 'video' : 'img');
    if (m.tagName === 'VIDEO') { m.controls = true; m.autoplay = true; m.playsInline = true; } else m.alt = capOf(el);
    m.src = src; stage.appendChild(m);
    box.querySelector('.mcap').textContent = capOf(el);
    const op = box.querySelector('[data-mm="open"]'); op.href = src; op.style.display = '';
    box.querySelectorAll('[data-mm="prev"],[data-mm="next"]').forEach((b) => { b.style.display = list.length > 1 ? '' : 'none'; });
    box.classList.add('show');
  }
  function close() { box.classList.remove('show'); const v = box.querySelector('video'); if (v) v.pause(); box.querySelector('.mstage').innerHTML = ''; }
  // openNode: show a live DOM node (e.g. an animatic pose view) instead of a file; ◀ ▶ call step(±1) when given.
  let stepFn = null;
  function openNode(node, caption, step) {
    list = []; stepFn = step || null;
    const stage = box.querySelector('.mstage'); stage.innerHTML = ''; stage.appendChild(node);
    box.querySelector('.mcap').textContent = caption || '';
    box.querySelector('[data-mm="open"]').style.display = 'none';
    box.querySelectorAll('[data-mm="prev"],[data-mm="next"]').forEach((b) => { b.style.display = stepFn ? '' : 'none'; });
    box.classList.add('show');
  }
  window.MediaModal = { open: (src, caption) => { const a = document.createElement('a'); a.href = src; a.dataset.modalCaption = caption || ''; list = [a]; stepFn = null; show(0); }, openNode, close };
  document.addEventListener('click', (e) => {
    if (e.target.closest('.mm')) {
      const b = e.target.closest('[data-mm]'); if (!b) { if (e.target === box) close(); return; }
      if (b.dataset.mm === 'open') return;
      e.preventDefault(); ({ prev: () => (stepFn ? stepFn(-1) : show(idx - 1)), next: () => (stepFn ? stepFn(1) : show(idx + 1)), close })[b.dataset.mm]();
      return;
    }
    const el = e.target.closest('a[href], img[data-modal], video[data-modal]');
    if (!el || el.closest('[data-no-modal]') || e.metaKey || e.ctrlKey || e.shiftKey || !isMedia(el)) return;
    e.preventDefault(); e.stopPropagation();
    const scope = el.closest('[data-modal-group]') || document;
    list = [...scope.querySelectorAll('a[href], img[data-modal], video[data-modal]')].filter((x) => !x.closest('[data-no-modal]') && !x.closest('.mm') && isMedia(x));
    show(Math.max(0, list.indexOf(el)));
  }, true);
  document.addEventListener('keydown', (e) => {
    if (!box.classList.contains('show')) return;
    if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') (stepFn ? stepFn(-1) : list.length && show(idx - 1)); if (e.key === 'ArrowRight') (stepFn ? stepFn(1) : list.length && show(idx + 1));
  });
})();
