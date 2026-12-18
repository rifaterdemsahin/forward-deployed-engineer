// Shared Launch Readiness bar for /videos, /short and /pinned-comment (spec §6.6).
// Shows every G3 / launch gate from GET /api/launch-readiness, live from the server.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function mount(el) {
    const box = typeof el === 'string' ? document.querySelector(el) : el;
    if (!box) return;
    box.innerHTML = '<div class="card"><span class="stat">Checking launch readiness…</span></div>';
    fetch('/api/launch-readiness', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const pct = d.total ? Math.round((d.passed / d.total) * 100) : 0;
      const ready = d.ok;
      box.innerHTML = `
        <div class="card" id="launchReadinessCard" style="border-left:4px solid ${ready ? 'var(--ok)' : 'var(--brand)'};margin-bottom:18px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
            <h2 style="margin:0">${ready ? '🚀 Ready to Go Public' : '🚦 Launch Readiness'}</h2>
            <span class="pill ${ready ? 'green' : 'gold'}">${esc(d.passed)}/${esc(d.total)} gates · ${pct}%</span>
            ${d.latestRender ? `<span class="stat">Latest render: <code>${esc(d.latestRender.id)}</code></span>` : '<span class="stat">No render yet</span>'}
            <span style="flex:1"></span>
            <a class="btn" href="/checkpoints">🚦 Checkpoints</a>
          </div>
          <div style="height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin-bottom:10px"><div style="height:100%;width:${pct}%;background:${ready ? 'var(--ok)' : 'var(--brand)'}"></div></div>
          <div class="grid cols-2" style="gap:8px">
            ${(d.checks || []).map((c) => `<div style="display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid var(--line);border-radius:8px">
              <span style="font-weight:800;color:${c.ok ? 'var(--ok)' : 'var(--bad)'}">${c.ok ? '✓' : '✗'}</span>
              <div style="flex:1"><div><a href="${esc(c.href || '#')}"><b>${esc(c.label)}</b></a></div><div class="stat">${esc(c.detail)}</div></div>
            </div>`).join('')}
          </div>
        </div>`;
      window.dispatchEvent(new CustomEvent('duet-launch-readiness', { detail: d }));
    }).catch((err) => {
      box.innerHTML = `<div class="card"><span class="stat flag">Could not load launch readiness: ${esc(err.message)}</span></div>`;
    });
  }

  window.DuetLaunchReadiness = { mount };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('launchReadiness');
    if (el && !el.dataset.manual) mount(el);
  });
})();
