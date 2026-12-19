// One live Business Health card (spec §16.10, §18): Why score, Total Cost, Ad Readiness and Retro verdict.
// Mounted on / and /workflow. Reads /api/business-health so the numbers are calculated on the server.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const verdictLabel = (v) => ({ scale: '🚀 Scale', iterate: '🔁 Iterate', stop: '⛔ Stop' }[v] || '⏳ Not set');

  function mount(el, opts = {}) {
    const box = typeof el === 'string' ? document.querySelector(el) : el;
    if (!box) return;
    box.innerHTML = '<div class="card"><span class="stat">Loading business health…</span></div>';
    fetch('/api/business-health', { cache: 'no-store' }).then((r) => r.json()).then((h) => {
      const why = h.why || {};
      const cost = h.cost || {};
      const ads = h.ads || {};
      const retro = h.retro || {};
      const adsPct = ads.total ? Math.round((ads.passed / ads.total) * 100) : 0;
      const adClass = ads.ok ? 'green' : adsPct >= 50 ? 'gold' : 'red';
      const whyClass = (why.planned || 0) >= 80 ? 'green' : (why.planned || 0) >= 50 ? 'gold' : 'red';
      const tgt = h.target || {};
      const learn = h.learn || {};
      const tgtColor = tgt.state === 'green' ? 'var(--ok)' : tgt.state === 'red' ? 'var(--bad)' : 'var(--brand)';
      const costNote = `incl. ${usd(cost.opportunityCostUsd || 0)} opportunity cost (${cost.estimatedHours || 0} h${cost.hourlyRate ? ` @ $${cost.hourlyRate}/h` : ''})`;
      box.innerHTML = `
        <div class="card" id="businessHealthCard" style="border-left:4px solid var(--brand);margin-bottom:18px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
            <h2 style="margin:0">💼 Business Health</h2>
            <span class="pill ${whyClass}">Why ${esc(why.planned ?? '–')}/100</span>
            <span class="pill">${usd(cost.totalUsd)} total</span>
            <span class="pill ${adClass}">Ads ${esc(ads.passed ?? 0)}/${esc(ads.total ?? 0)}</span>
            <span class="pill ${retro.verdict ? 'gold' : ''}">Retro: ${esc(verdictLabel(retro.verdict))}</span>
            <span style="flex:1"></span>
            <span class="stat">Live · ${esc((h.script || {}).label || 'no script')} · ${esc((h.script || {}).scenes || 0)} scenes · ${esc((h.delivery || {}).label || '')}</span>
          </div>
          <div class="grid cols-4" style="gap:10px">
            <div class="card" style="margin:0"><div class="stat">WHY SCORE</div><div style="font-size:26px;font-weight:800;color:${(why.planned || 0) >= 80 ? 'var(--ok)' : 'var(--brand)'}">${esc(why.planned ?? '–')}/100</div><div class="stat">Actual ${esc(why.actual ?? '–')} · <a href="/why">open /why</a></div></div>
            <div class="card" style="margin:0"><div class="stat">TOTAL COST</div><div style="font-size:26px;font-weight:800">${usd(cost.totalUsd)}</div><div class="stat">${esc(costNote)}</div></div>
            <div class="card" style="margin:0"><div class="stat">AD READINESS</div><div style="font-size:26px;font-weight:800;color:${ads.ok ? 'var(--ok)' : 'var(--brand)'}">${esc(ads.passed ?? 0)}/${esc(ads.total ?? 0)}</div><div class="stat">Cap ${esc(ads.cap ?? '–')} ${esc(ads.currency || '')} · <a href="/ads">open /ads</a></div></div>
            <div class="card" style="margin:0"><div class="stat">RETRO VERDICT</div><div style="font-size:26px;font-weight:800">${esc(verdictLabel(retro.verdict))}</div><div class="stat">${esc(retro.filled ?? 0)}/${esc(retro.totalQuestions ?? 0)} answers · <a href="/retro">open /retro</a></div></div>
          </div>
          <div class="grid cols-2" style="gap:10px;margin-top:10px">
            <div class="card" style="margin:0"><div class="stat">⏱️ SCRIPT VS FORMAT</div><div style="font-size:20px;font-weight:800;color:${tgtColor}">${esc(tgt.words ?? 0)} / ${esc(tgt.targetWords ?? 0)} words</div><div class="stat">${esc(tgt.advice || '')} · <a href="/strategy">change format</a></div></div>
            <div class="card" style="margin:0"><div class="stat">🎓 CO-PRODUCER MATURITY (LEARN)</div><div style="font-size:20px;font-weight:800">${esc(learn.overallPct ?? 0)}%</div><div class="stat">🎯 Subject ${esc(learn.subjectPct ?? 0)}% · 🎬 Production ${esc(learn.productionPct ?? 0)}% · <a href="/maturity">open /maturity</a></div></div>
          </div>
          <div class="stat" style="margin-top:8px">Script length drives cost: ${esc((h.script || {}).words || 0)} words ≈ ${esc((h.script || {}).minutes || 0)} min at 150 wpm → ${esc(cost.estimatedHours || 0)} estimated production hours. ${opts.extra || ''}</div>
        </div>`;
      window.dispatchEvent(new CustomEvent('duet-business-health', { detail: h }));
    }).catch((err) => {
      box.innerHTML = `<div class="card"><span class="stat flag">Could not load business health: ${esc(err.message)}</span></div>`;
    });
  }

  window.DuetBusinessHealth = { mount };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('businessHealth');
    if (el && !el.dataset.manual) mount(el);
  });
})();
