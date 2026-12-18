// Live Page Readiness & Critic strip (spec §16.9).
// Every score and gap now comes from GET /api/readiness (server-calculated from the saved store),
// replacing the old hardcoded percentages and stale template notes.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let PAGES = [];
  let loaded = false;

  function apply(pages) {
    PAGES = Array.isArray(pages) ? pages : [];
    window.DUET_CRITIC_PAGES = PAGES;
    window.DP_CRITIC_PAGES = PAGES;
    if (window.applyDuetMenuScores) window.applyDuetMenuScores(PAGES);
    window.dispatchEvent(new CustomEvent('duet-critic-ready', { detail: { pages: PAGES } }));
    mountStrip();
  }

  function mountStrip() {
    const main = document.querySelector('main');
    if (!main || !PAGES.length) return;
    const pageKey = document.body.dataset.page || 'index';
    let idx = Math.max(0, PAGES.findIndex((p) => p.key === pageKey));
    let strip = document.getElementById('criticPageStrip');
    if (!strip) {
      strip = document.createElement('details');
      strip.id = 'criticPageStrip';
      strip.style.cssText = 'margin-bottom:16px;background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:14px;padding:10px 16px;';
      strip.addEventListener('toggle', () => { localStorage.setItem('dp-critic-strip-open', strip.open ? '1' : '0'); });
      main.prepend(strip);
    }
    strip.open = localStorage.getItem('dp-critic-strip-open') === '1';

    function render() {
      const p = PAGES[idx] || PAGES[0];
      if (!p) return;
      const gaps = Array.isArray(p.gaps) ? p.gaps : [];
      const hasGaps = gaps.length > 0;
      const color = p.score >= 85 ? 'var(--ok)' : p.score >= 50 ? 'var(--brand)' : 'var(--bad)';
      strip.innerHTML = `
        <summary style="list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="font-weight:800;font-size:13px">🎭 Live readiness (${idx + 1}/${PAGES.length}):</span>
            <a href="${esc(p.href)}" style="font-weight:700;text-decoration:none;font-size:13px">${esc(p.title)}</a>
            <span style="background:${color};color:#111;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800">${esc(p.score)}/100 · ${esc(p.readiness)}</span>
            ${hasGaps ? `<span style="background:rgba(248,113,113,0.18);color:var(--bad);border:1px solid rgba(248,113,113,0.5);border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800">🔴 ${gaps.length} live gap(s)</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="btn" id="csPrev" style="padding:3px 9px;font-size:12px">◀</button>
            <button type="button" class="btn" id="csNext" style="padding:3px 9px;font-size:12px">▶</button>
            <a class="btn primary" href="/critic" style="padding:3px 9px;font-size:12px;text-decoration:none">Critic &amp; EDL</a>
            <span class="stat" style="font-size:12px">▾</span>
          </div>
        </summary>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
          <div class="stat" style="font-size:13px">${esc(p.strengths || '')} <b>Next:</b> ${esc(p.next || '')}</div>
          ${hasGaps ? `<div style="margin-top:6px;color:var(--bad);font-size:13px"><b>🔴 Gaps:</b> ${gaps.map(esc).join(' · ')}</div>` : '<div style="margin-top:6px;color:var(--ok);font-size:13px"><b>✓ No blocking gaps</b></div>'}
        </div>`;
      strip.querySelector('#csPrev').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx - 1 + PAGES.length) % PAGES.length; render(); };
      strip.querySelector('#csNext').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx + 1) % PAGES.length; render(); };
    }
    render();
  }

  async function load() {
    try {
      const res = await fetch('/api/readiness', { cache: 'no-store' });
      const data = await res.json();
      loaded = true;
      apply(data.pages || []);
    } catch (err) {
      if (!loaded) {
        const main = document.querySelector('main');
        if (main && !document.getElementById('criticPageStrip')) {
          const note = document.createElement('div');
          note.className = 'card';
          note.innerHTML = `<span class="stat flag">Could not load live readiness: ${esc(err.message)}</span>`;
          main.prepend(note);
        }
      }
    }
  }

  window.DuetReadiness = { load, apply };
  window.addEventListener('duet-readiness-refresh', load);
  window.addEventListener('duet-iteration-changed', load);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
