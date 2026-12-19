// Delivery length / format selector (spec §5.3 producer note): long short, 3, 6, 12 or 45 minutes.
// Saves through /api/delivery so /script, /strategy, /okr, /cost and /workflow all read the same choice.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FORMATS = [
    ['long-short', 'Long short (vertical ≤60s)'],
    ['3-minute', '3-minute video'],
    ['6-minute', '6-minute video'],
    ['12-minute', '12-minute video'],
    ['45-minute', '45-minute video'],
  ];

  function mount(el) {
    const box = typeof el === 'string' ? document.querySelector(el) : el;
    if (!box) return;
    box.innerHTML = '<span class="stat">Loading delivery format…</span>';
    Promise.all([
      fetch('/api/delivery', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({})),
      fetch('/api/scripts?doc=ours', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ versions: [] })),
    ]).then(([d, scripts]) => {
      const latest = (scripts.versions || [])[(scripts.versions || []).length - 1];
      const words = latest ? latest.scenes.reduce((n, s) => n + ((s.vo || '').match(/\b[\w’'-]+\b/g) || []).length, 0) : 0;
      const mins = Math.round((words / 150) * 10) / 10;
      box.innerHTML = `
        <div class="card" id="deliveryFormatCard" style="margin-bottom:14px">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <b>📏 Delivery length &amp; format</b>
            <select id="deliveryFormatSelect" style="width:auto;min-width:240px">
              ${FORMATS.map(([id, label]) => `<option value="${id}"${d.format === id ? ' selected' : ''}>${esc(label)}</option>`).join('')}
            </select>
            <span class="pill" id="deliveryFormatPill">${esc(d.label || '6-minute video')}</span>
            <span class="stat">Live script: ${esc(latest?.label || 'none')} · ${esc(words)} words ≈ ${esc(mins)} min at 150 wpm</span>
            <span class="status" id="deliveryFormatStatus"></span>
          </div>
          <div id="deliveryTarget" style="margin-top:8px"></div>
        </div>`;
      // UX-23: words now vs the target for the chosen format (server-calculated, 150 wpm).
      const paintTarget = (t) => {
        const el = box.querySelector('#deliveryTarget');
        if (!el || !t) return;
        const color = t.state === 'green' ? 'var(--ok)' : t.state === 'red' ? 'var(--bad)' : 'var(--brand)';
        const pct = t.targetWords ? Math.min(150, Math.round((t.words / t.targetWords) * 100)) : 0;
        el.innerHTML = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>⏱️ Length target</b><span style="color:${color};font-weight:800">${esc(t.words)} / ${esc(t.targetWords)} words (${pct}%)</span><span class="stat">${esc(t.advice)}</span></div>
          <div style="height:8px;background:#0d1426;border:1px solid var(--line);border-radius:999px;margin-top:6px;overflow:hidden"><div style="height:100%;width:${Math.min(100, pct)}%;background:${color}"></div></div>`;
      };
      paintTarget(d.target);
      const sel = box.querySelector('#deliveryFormatSelect');
      const pill = box.querySelector('#deliveryFormatPill');
      const status = box.querySelector('#deliveryFormatStatus');
      sel.onchange = async () => {
        status.textContent = 'Saving…';
        try {
          const res = await fetch('/api/delivery', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: sel.value }) });
          const saved = await res.json();
          if (!res.ok) throw new Error(saved.error || 'save failed');
          pill.textContent = saved.label;
          fetch('/api/delivery', { cache: 'no-store' }).then((r) => r.json()).then((x) => paintTarget(x.target)).catch(() => {});
          status.textContent = '✓ saved';
          status.className = 'status ok';
          window.dispatchEvent(new CustomEvent('duet-delivery-changed', { detail: saved }));
        } catch (err) {
          status.textContent = '✗ ' + err.message;
          status.className = 'status err';
        }
      };
    });
  }

  window.DuetDeliveryFormat = { mount };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('deliveryFormat');
    if (el && !el.dataset.manual) mount(el);
  });
})();
