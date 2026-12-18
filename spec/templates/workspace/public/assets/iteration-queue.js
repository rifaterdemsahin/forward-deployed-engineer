// One shared server-saved iteration / fix queue for /review, /recommendations and /critic (spec §16.10).
// Linked to the render version the note was written against. GET/POST /api/iteration.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function mount(el, opts = {}) {
    const box = typeof el === 'string' ? document.querySelector(el) : el;
    if (!box) return;
    const source = opts.source || 'review';
    const render = opts.render || '';
    const scene = opts.scene || '';
    let state = { items: [], latestRender: null };
    let busy = false;

    function renderUI() {
      const open = state.items.filter((x) => x.status !== 'done').length;
      const done = state.items.filter((x) => x.status === 'done').length;
      box.innerHTML = `
        <div class="card" id="iterationQueue" style="border-left:4px solid var(--accent);margin-bottom:18px">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
            <h2 style="margin:0">🧾 Shared iteration / fix queue</h2>
            <span class="pill ${open ? 'gold' : 'green'}">${open} open · ${done} done</span>
            <span class="stat">One queue for /review, /recommendations and /critic</span>
            <span style="flex:1"></span>
            <span class="stat">Render: <code>${esc(opts.render || state.latestRender || 'no render yet')}</code></span>
            <span class="status" id="iterationQueueStatus"></span>
          </div>
          <p class="stat" style="margin-top:0">Every item is saved on the server and linked to the render version, so all three review pages show the same fixes.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <input id="iqTitle" type="text" placeholder="What needs fixing?" style="flex:1;min-width:220px">
            <input id="iqScene" type="text" placeholder="Scene (e.g. S2)" value="${esc(scene)}" style="width:110px">
            <button class="btn primary" id="iqAdd" type="button">＋ Add fix</button>
          </div>
          <div id="iqList">
            ${state.items.length ? state.items.map((it) => `
              <div class="iq-item" data-id="${esc(it.id)}" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)">
                <input type="checkbox" data-iq-toggle ${it.status === 'done' ? 'checked' : ''} title="Mark done">
                <div style="flex:1;min-width:0">
                  <div style="${it.status === 'done' ? 'opacity:.55;text-decoration:line-through' : ''}"><b>${esc(it.title)}</b> ${it.scene ? `<span class="pill">${esc(it.scene)}</span>` : ''} <span class="pill">${esc(it.source || 'review')}</span> ${it.render ? `<span class="stat">render <code>${esc(it.render)}</code></span>` : ''}</div>
                  ${it.note ? `<div class="stat" style="margin-top:3px">${esc(it.note)}</div>` : ''}
                  <div class="stat">Updated ${esc((it.updatedAt || '').replace('T', ' ').slice(0, 16))}</div>
                </div>
                <button class="btn" type="button" data-iq-del title="Delete fix">🗑️</button>
              </div>`).join('') : '<p class="stat">No fix items yet. Add the first one above.</p>'}
          </div>
        </div>`;
      const status = box.querySelector('#iterationQueueStatus');
      const setStatus = (msg, cls = '') => { status.textContent = msg; status.className = 'status ' + cls; };
      const refresh = async () => {
        const res = await fetch('/api/iteration', { cache: 'no-store' });
        state = await res.json();
        renderUI();
      };
      box.querySelector('#iqAdd').onclick = async () => {
        if (busy) return;
        const titleEl = box.querySelector('#iqTitle');
        const sceneEl = box.querySelector('#iqScene');
        const title = titleEl.value.trim();
        if (!title) { titleEl.focus(); return; }
        busy = true;
        try {
          const renderNow = box.dataset.render || opts.render || state.latestRender || '';
          const res = await fetch('/api/iteration', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item: { title, scene: sceneEl.value.trim(), source, render: renderNow, status: 'open' } }) });
          if (!res.ok) throw new Error((await res.json()).error || 'save failed');
          await refresh();
          window.dispatchEvent(new CustomEvent('duet-iteration-changed'));
        } catch (err) { setStatus('✗ ' + err.message, 'err'); }
        busy = false;
      };
      box.querySelectorAll('[data-iq-toggle]').forEach((cb) => {
        cb.onchange = async () => {
          const id = cb.closest('[data-id]').dataset.id;
          const items = state.items.map((x) => x.id === id ? { ...x, status: cb.checked ? 'done' : 'open' } : x);
          const res = await fetch('/api/iteration', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items }) });
          if (res.ok) { state = { ...state, ...(await res.json()) }; renderUI(); window.dispatchEvent(new CustomEvent('duet-iteration-changed')); }
        };
      });
      box.querySelectorAll('[data-iq-del]').forEach((b) => {
        b.onclick = async () => {
          const id = b.closest('[data-id]').dataset.id;
          const res = await fetch('/api/iteration', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ remove: id }) });
          if (res.ok) { state = { ...state, ...(await res.json()) }; renderUI(); window.dispatchEvent(new CustomEvent('duet-iteration-changed')); }
        };
      });
    }

    fetch('/api/iteration', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      state = d;
      renderUI();
    }).catch((err) => {
      box.innerHTML = `<div class="card"><span class="stat flag">Could not load the shared fix queue: ${esc(err.message)}</span></div>`;
    });
    window.addEventListener('duet-iteration-changed', async () => {
      try {
        const res = await fetch('/api/iteration', { cache: 'no-store' });
        if (!res.ok) return;
        state = await res.json();
        renderUI();
      } catch (e) {}
    });
  }

  window.DuetIteration = { mount };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('iterationQueueMount');
    if (el && !el.dataset.manual) mount(el, { source: el.dataset.source || 'review', render: el.dataset.render || '', scene: el.dataset.scene || '' });
  });
})();
