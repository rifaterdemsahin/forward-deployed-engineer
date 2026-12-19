// UX-22 + /maturity: one small card with the Co-Producer Learn score and the maturity matrix overall level.
// Mounted on /coproducer and /retro (any page with <div id="maturityCard"></div>). Reads GET /api/maturity (public, counts only).
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function mount(el) {
    const box = typeof el === 'string' ? document.querySelector(el) : el;
    if (!box) return;
    box.innerHTML = '<div class="card"><span class="stat">Loading maturity…</span></div>';
    fetch('/api/maturity', { cache: 'no-store' }).then((r) => r.json()).then((m) => {
      const L = m.learn || {};
      const o = m.overall || {};
      const ai = (m.contexts || []).find((c) => c.id === 'AI') || {};
      const lastSnap = (m.snapshots || []).slice(-1)[0];
      box.innerHTML = `<div class="card" style="border-left:4px solid var(--ok);margin-bottom:12px">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>🎓 Maturity</b>
          <span class="pill gold">Matrix ${esc(o.current)}/5</span>
          <span class="pill">🤖 AI ${esc(ai.level ?? '–')}/5</span>
          <span class="pill green">Learn ${esc(L.overallPct ?? 0)}%</span>
          <span class="stat">🎯 Subject ${esc(L.subjectDone ?? 0)}/${esc(L.subjectTotal ?? 0)} · 🎬 Production ${esc(L.productionDone ?? 0)}/${esc(L.productionTotal ?? 0)}${lastSnap ? ` · last snapshot ${esc(lastSnap.label || lastSnap.at.slice(0, 10))}: ${esc(lastSnap.overall)}/5` : ''}</span>
          <span style="flex:1"></span><a class="btn" href="/maturity">📶 Open the maturity matrix</a></div>
        <div style="height:8px;background:#0d1426;border:1px solid var(--line);border-radius:999px;margin-top:8px;overflow:hidden"><div style="height:100%;width:${Math.min(100, L.overallPct || 0)}%;background:var(--ok)"></div></div>
      </div>`;
    }).catch((err) => { box.innerHTML = `<div class="card"><span class="stat flag">Could not load maturity: ${esc(err.message)}</span></div>`; });
  }
  window.DuetMaturityCard = { mount };
  document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('maturityCard'); if (el) mount(el); });
})();
