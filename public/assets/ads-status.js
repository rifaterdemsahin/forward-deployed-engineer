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
      ${todo(d)}
      <table class="table" style="width:100%"><thead><tr><th>Step</th><th>Who</th><th>Status</th></tr></thead>
      <tbody>${d.checks.filter((c) => c.kind === 'auto').map(row).join('')}${d.checks.filter((c) => c.kind === 'manual').map(row).join('')}</tbody></table>`;
  }

  // UX-28: the failing checks as a to-do list with an owner, the page that fixes it, and a push to /kanban.
  const FIX_PAGE = { plan: '/ads', cap: '/ads', cold: '/ads', targeting: '/ads', copy: '/ads', video: '/videos', guard: '/ads', signoff: '/checkpoints' };
  const failing = (d) => (d.checks || []).filter((c) => !c.ok);
  function todo(d) {
    const list = failing(d);
    if (!list.length) return '<p class="stat" style="color:var(--ok)">✅ Nothing left to do before the ad test.</p>';
    return `<div class="card" style="margin:0 0 10px;border-left:4px solid var(--brand)">
      <div class="toolbar" style="margin:0 0 6px"><b>🧾 To-do before the ad test (${list.length} left)</b>
        <button class="btn" type="button" data-ads-kanban="1">🗂️ Push all to Kanban</button><span class="status" data-ads-kanban-msg></span></div>
      <ol style="margin:0 0 0 18px;font-size:13.5px;line-height:1.6">${list.map((c) => `<li>${esc(c.label)} · <b>${c.kind === 'manual' ? '✋ you' : '🤖 Claude/auto'}</b> · <span class="stat">${esc(c.detail)}</span> · <a href="${esc(c.link || FIX_PAGE[c.id] || '/ads')}"${/^https?:/.test(c.link || '') ? ' target="_blank" rel="noopener"' : ''}>fix it ↗</a></li>`).join('')}</ol></div>`;
  }
  async function pushKanban(el, d) {
    const msg = el.querySelector('[data-ads-kanban-msg]');
    try {
      const cur = await fetch('/api/kanban', { cache: 'no-store' }).then((r) => r.json());
      const cards = Array.isArray(cur.cards) ? cur.cards.slice() : [];
      let added = 0;
      failing(d).forEach((c) => {
        const id = `ADS_${String(c.id).replace(/[^\w]/g, '')}`;
        if (cards.some((x) => x.id === id)) return;
        cards.push({ id, title: `📣 Ads: ${c.label}`, status: 'todo', owner: c.kind === 'manual' ? 'erdem' : 'claude', note: `${c.detail} (${c.link || FIX_PAGE[c.id] || '/ads'})`, order: cards.length });
        added++;
      });
      if (!added) { msg.textContent = 'Already on /kanban.'; return; }
      const r = await fetch('/api/kanban', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cards, deleted: [] }) });
      if (!r.ok) throw new Error(r.status);
      msg.innerHTML = `✅ Added ${added} card(s) to <a href="/kanban">/kanban</a>.`;
    } catch (e) { msg.textContent = 'Could not push: ' + e.message; }
  }

  async function refresh(el) {
    try { const d = await (await fetch('/api/ads/status', { cache: 'no-store' })).json(); el.__adsData = d; paint(el, d); }
    catch { el.innerHTML = '<span class="stat">❌ ads readiness unavailable</span>'; }
  }

  async function mount(el) {
    if (!el) return;
    el.innerHTML = '<span class="stat">📣 checking YouTube ads readiness…</span>';
    await refresh(el);
    if (el.dataset.adsBound) return;
    el.dataset.adsBound = '1';
    el.addEventListener('click', (e) => { if (e.target.closest('[data-ads-kanban]') && el.__adsData) pushKanban(el, el.__adsData); });
    el.addEventListener('change', async (e) => {
      const id = e.target.dataset && e.target.dataset.adsPrereq;
      if (!id) return;
      e.target.disabled = true;
      try {
        const r = await fetch('/api/ads/prereqs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, done: e.target.checked }) });
        if (!r.ok) throw new Error(r.status);
        el.__adsData = await r.json(); paint(el, el.__adsData);
      } catch { e.target.checked = !e.target.checked; e.target.disabled = false; }
    });
  }

  window.AdsStatus = { mount, refresh };
})();
