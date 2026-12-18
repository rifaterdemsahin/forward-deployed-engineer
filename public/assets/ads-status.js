// 📣 YouTube ads readiness (spec §6.2): one status card shared by /ads and /prerequisites.
// Usage: <div id="adsStatus"></div> + AdsStatus.mount(document.getElementById('adsStatus')).
// Reads GET /api/ads/status; ticking a manual step POSTs /api/ads/prereqs and repaints from the reply.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (c) => (c.ok ? '✅' : c.ok === null ? '⚠️' : '❌');

  function paint(el, d) {
    const row = (c) => `<tr>
      <td>${c.kind === 'manual'
        ? `<label style="cursor:pointer"><input type="checkbox" data-ads-prereq="${esc(c.id)}" ${c.ok ? 'checked' : ''}> ${esc(c.label)}</label>`
        : esc(c.label)}${c.link ? ` <a href="${esc(c.link)}" target="_blank" rel="noopener">↗</a>` : ''}</td>
      <td class="stat">${c.kind === 'manual' ? '✋ you' : '🤖 auto'}</td>
      <td>${icon(c)} <span class="stat">${esc(c.detail)}</span></td></tr>`;
    el.innerHTML = `
      <div class="toolbar" style="margin:0 0 6px"><b>📣 YouTube ads readiness</b>
        <span class="pill ${d.ok ? 'green' : 'gold'}">${d.ok ? '✅ ready to launch' : `⏳ ${d.done}/${d.total} done`}</span>
        <a class="btn" href="/ads">📣 Open YouTube Ads</a></div>
      <p class="stat">Everything that must be true before the capped test can run. 🤖 checks read the saved plan and YouTube; ✋ steps happen in your Google Ads account, so tick them here when done (saved on the server). Campaign name to use: <code>${esc(d.campaignName)}</code>.</p>
      <table class="table" style="width:100%"><thead><tr><th>Step</th><th>Who</th><th>Status</th></tr></thead>
      <tbody>${d.checks.filter((c) => c.kind === 'auto').map(row).join('')}${d.checks.filter((c) => c.kind === 'manual').map(row).join('')}</tbody></table>`;
  }

  async function refresh(el) {
    try { paint(el, await (await fetch('/api/ads/status', { cache: 'no-store' })).json()); }
    catch { el.innerHTML = '<span class="stat">❌ ads readiness unavailable</span>'; }
  }

  async function mount(el) {
    if (!el) return;
    el.innerHTML = '<span class="stat">📣 checking YouTube ads readiness…</span>';
    await refresh(el);
    if (el.dataset.adsBound) return;
    el.dataset.adsBound = '1';
    el.addEventListener('change', async (e) => {
      const id = e.target.dataset && e.target.dataset.adsPrereq;
      if (!id) return;
      e.target.disabled = true;
      try {
        const r = await fetch('/api/ads/prereqs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, done: e.target.checked }) });
        if (!r.ok) throw new Error(r.status);
        paint(el, await r.json());
      } catch { e.target.checked = !e.target.checked; e.target.disabled = false; }
    });
  }

  window.AdsStatus = { mount, refresh };
})();
