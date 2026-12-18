// MASTER_SPEC §21 Lessons & prevention: shared client for /checkpoints and /lessons.
(function () {
  // MASTER_SPEC §21: state = GET/POST /api/lessons {checks{id:bool}, notes{id:text}, inbox[{id,at,area,text,done}]}.
  // Shared by /checkpoints (gates) and /lessons (inbox + register): each part renders only if its container exists.
  const $ = (id) => document.getElementById(id) || null;
  const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const STATUS = { prevented: '🟢 prevented', partly: '🟡 partly', open: '🔴 open' };
  let data = { gates: [], checks: [], lessons: [] };
  let state = { checks: {}, notes: {}, inbox: [] };
  let timer = null, pending = false;
  const LOCAL = 'lessons-state';
  const body = (note) => JSON.stringify({ checks: state.checks, notes: state.notes, inbox: state.inbox, note });

  function save(note) {
    clearTimeout(timer); pending = true;
    try { localStorage.setItem(LOCAL, JSON.stringify({ ...state, savedAt: new Date().toISOString() })); } catch (e) {}
    $('status').textContent = 'Saving…';
    timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/lessons', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body(note) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        pending = false; $('status').textContent = `✅ Saved ${new Date().toLocaleTimeString()}`;
      } catch (e) { $('status').textContent = `⚠️ Saved on this device only (${e.message})`; }
    }, 300);
  }
  addEventListener('pagehide', () => { if (pending) navigator.sendBeacon('/api/lessons', new Blob([body('flush on leave')], { type: 'application/json' })); });

  const lessonLink = (id) => `<a href="${$('reg') ? '' : '/lessons'}#${esc(id)}" title="${esc((data.lessons.find((l) => l.id === id) || {}).title || '')}">📚 ${esc(id)}</a>`;
  function renderGates() {
    if (!$('gates')) return;
    let done = 0;
    $('gates').innerHTML = data.gates.map((g) => {
      const list = data.checks.filter((c) => c.gate === g.id);
      const n = list.filter((c) => state.checks[c.id]).length; done += n;
      return `<div class="card gate"><h2>${esc(g.emoji)} ${esc(g.id)} · ${esc(g.name)}</h2><div class="when">🕒 ${esc(g.when)}</div>
        <div class="status">${n === list.length ? '✅' : '⏳'} ${n}/${list.length} ${n === list.length ? '✅ gate passed' : 'to go'}</div><div class="bar"><i style="width:${list.length ? Math.round(n / list.length * 100) : 0}%"></i></div>
        ${list.map((c) => `<label class="chk ${state.checks[c.id] ? 'on' : ''}"><input type="checkbox" data-c="${esc(c.id)}" ${state.checks[c.id] ? 'checked' : ''}>
          <span style="flex:1"><span class="t">${esc(c.text)}</span>${c.page ? ` <a href="${esc(c.page)}" target="_blank" rel="noopener">🔗 open ↗</a>` : ''}
          <span class="refs">${c.lessons.map(lessonLink).join(' ')}</span>
          <details ${state.notes[c.id] ? 'open' : ''}><summary>📝 note / skipped because…</summary><input class="note" data-n="${esc(c.id)}" value="${esc(state.notes[c.id] || '')}" maxlength="400"></details></span></label>`).join('')}</div>`;
    }).join('');
    if ($('total')) $('total').textContent = `📊 ${done}/${data.checks.length} gate checks done`;
  }
  function renderInbox() {
    if (!$('inList')) return;
    const open = state.inbox.filter((x) => !x.done).length;
    $('inCount').textContent = `${open} open · ${state.inbox.length - open} turned into lessons`;
    $('inList').innerHTML = state.inbox.map((x, i) => `<div class="inbox-row ${x.done ? 'done' : ''}"><input type="checkbox" data-i="${i}" ${x.done ? 'checked' : ''} title="Turned into a lesson">
      <span class="meta">${esc(String(x.at).slice(0, 10))}</span><span class="meta">${esc(x.area)}</span><span class="t" style="flex:1">${esc(x.text)}</span><button class="btn" data-del="${i}" title="Remove">✕</button></div>`).join('') || '<p class="status">No open issues.</p>';
  }
  function renderReg() {
    if (!$('reg')) return;
    const q = $('lsFilter').value.trim().toLowerCase();
    const rows = data.lessons.filter((l) => !q || JSON.stringify(l).toLowerCase().includes(q));
    const byStatus = (s) => data.lessons.filter((l) => l.status === s).length;
    $('regCount').textContent = `${data.lessons.length} lessons · ${byStatus('prevented')} prevented · ${byStatus('partly')} partly · ${byStatus('open')} open`;
    $('reg').innerHTML = rows.map((l) => `<tr id="${esc(l.id)}"><td><b>${esc(l.id)}</b></td><td>${esc(l.area)}</td><td><b>${esc(l.title)}</b><br><span class="status">${esc(l.since)}</span></td>
      <td>${esc(l.symptom)}</td><td>${esc(l.cause)}</td><td>${esc(l.prevention)}</td><td>${l.enforcedIn.map((f) => `<code>${esc(f)}</code>`).join('<br>')}</td><td>${STATUS[l.status] || esc(l.status)}</td></tr>`).join('');
  }
  function render() { renderGates(); renderInbox(); renderReg(); }

  on('gates', 'change', (e) => {
    const c = e.target.dataset.c; if (!c) return;
    state.checks[c] = e.target.checked; renderGates(); save(`${c} ${e.target.checked ? 'done' : 'undone'}`);
  });
  on('gates', 'input', (e) => { const n = e.target.dataset.n; if (!n) return; state.notes[n] = e.target.value; save(); });
  on('inForm', 'submit', (e) => {
    e.preventDefault(); const text = $('inText').value.trim(); if (!text) return;
    state.inbox.unshift({ id: Math.random().toString(36).slice(2, 10), at: new Date().toISOString(), area: $('inArea').value, text, done: false });
    $('inText').value = ''; renderInbox(); save(`inbox: ${text.slice(0, 80)}`);
  });
  on('inList', 'click', (e) => {
    const d = e.target.dataset.del; if (d === undefined) return;
    if (!confirm('Remove this issue?')) return;
    state.inbox.splice(Number(d), 1); renderInbox(); save('inbox item removed');
  });
  on('inList', 'change', (e) => { const i = e.target.dataset.i; if (i === undefined) return; state.inbox[i].done = e.target.checked; renderInbox(); save(); });
  on('lsFilter', 'input', renderReg);
  on('newVideo', 'click', () => {
    if (!confirm('Untick every gate and clear the gate notes for the next video? The inbox is kept.')) return;
    state.checks = {}; state.notes = {}; render(); save('new video: gates reset');
  });
  const copy = async (text, btn) => { try { await navigator.clipboard.writeText(text); const t = btn.textContent; btn.textContent = '✅ Copied'; setTimeout(() => { btn.textContent = t; }, 1500); } catch (e) { prompt('Copy:', text); } };
  on('copyReport', 'click', (e) => {
    const lines = ['# Gate report', ''];
    for (const g of data.gates) {
      lines.push(`## ${g.id} · ${g.name}`);
      for (const c of data.checks.filter((x) => x.gate === g.id)) lines.push(`- [${state.checks[c.id] ? 'x' : ' '}] ${c.text}${state.notes[c.id] ? ` — _${state.notes[c.id]}_` : ''}`);
      lines.push('');
    }
    copy(lines.join('\n'), e.target);
  });
  on('copyInbox', 'click', (e) => {
    const open = state.inbox.filter((x) => !x.done);
    copy(['Turn these production issues into lessons in public/data/lessons.json (MASTER_SPEC §21): for each, write symptom, root cause, prevention, the file that enforces it (enforcedIn) and status; prefer a default over a gate check over a note; add a gate check for anything not fully prevented; run node tools/spec/lessons.mjs write and npm run check.', '',
      ...open.map((x) => `- ${x.at.slice(0, 10)} ${x.area} ${x.text}`)].join('\n'), e.target);
  });

  if (document.getElementById('releaseCard')) {
    let activeRender = '';
    const renderRelease = async () => {
      const [pub, signoff, az] = await Promise.all([
        fetch('/api/publish').then((r) => r.json()).catch(() => ({})),
        fetch('/api/review-signoff').then((r) => r.json()).catch(() => ({ items: {} })),
        fetch('/api/azure/backup').then((r) => r.json()).catch(() => ({})),
      ]);
      activeRender = pub.render || '';
      if (activeRender) $('cpOpenPdf').href = `/api/frames.pdf?render=${encodeURIComponent(activeRender)}`;
      const item = activeRender && signoff.items ? signoff.items[activeRender] : signoff.latest;
      const ok = !!(item && item.confirmed);
      $('releaseMeta').innerHTML = activeRender
        ? `🎬 Render <code>${esc(activeRender)}</code> · ${ok ? `✅ Signed off by ${esc(item.by || 'Erdem')} (${new Date(item.at).toLocaleString()})` : '🔒 Waiting for your Review PDF sign-off'}`
        : '⚠️ No extracted render frames yet.';
      const sb = $('cpSignoffBtn');
      sb.textContent = ok ? `✅ Confirmed (${esc(activeRender)}) — click to withdraw` : '⏳ Confirm Review PDF (Sign off)';
      sb.className = ok ? 'btn' : 'btn primary';

      if (az && az.savedAt) {
        $('cpAzureMeta').innerHTML = `☁️ Saved <b>${az.count}</b> release blobs to <code>${esc(az.account)}/${esc(az.container)}/${esc(az.prefix)}</code> at ${esc(new Date(az.savedAt).toLocaleString())} (signed off: ${az.reviewSignedOff ? 'yes' : 'no'}).`;
      } else {
        $('cpAzureMeta').textContent = '☁️ Not saved to Azure Storage for this release yet.';
      }
    };
    $('cpSignoffBtn').onclick = async () => {
      if (!activeRender) return;
      const cur = await fetch('/api/review-signoff').then((r) => r.json()).catch(() => ({ items: {} }));
      const ok = !!(cur.items && cur.items[activeRender] && cur.items[activeRender].confirmed);
      if (!ok && !confirm(`Confirm that you reviewed the Review PDF for ${activeRender} and clear it to go online?`)) return;
      const r = await fetch('/api/review-signoff', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ render: activeRender, confirmed: !ok }) });
      if (r.ok) {
        state.checks['g3-pdf'] = !ok;
        renderGates();
        await renderRelease();
      }
    };
    $('cpAzureBtn').onclick = async () => {
      $('cpAzureMeta').textContent = '☁️ Uploading store, packaging, checkpoints, thumbnail & Review PDF to Azure Storage…';
      const r = await fetch('/api/azure/backup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ render: activeRender }) }).then((x) => x.json()).catch((e) => ({ ok: false, error: e.message }));
      if (r.ok) {
        state.checks['g3-azure'] = true;
        renderGates();
        await renderRelease();
      } else {
        $('cpAzureMeta').textContent = `⚠️ ${r.error || 'Azure upload unavailable here (run node tools/azure/save-release.mjs on Mac).'}`;
      }
    };
    renderRelease();
  }

  Promise.all([
    fetch('/data/lessons.json', { cache: 'no-store' }).then((r) => r.json()),
    fetch('/api/lessons').then((r) => r.ok ? r.json() : null).catch(() => null),
  ]).then(([d, s]) => {
    data = d;
    let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL) || 'null'); } catch (e) {}
    const server = s || {};
    const src = local && (!server.updatedAt || (local.savedAt && local.savedAt > server.updatedAt)) ? local : server;
    state = { checks: src.checks || {}, notes: src.notes || {}, inbox: src.inbox || [] };
    const areas = [...new Set(data.lessons.map((l) => l.area))];
    if ($('inArea')) $('inArea').innerHTML = areas.map((a) => `<option>${esc(a)}</option>`).join('') + '<option>❔ Other</option>';
    render();
    $('status').textContent = s ? '✅ Loaded' : '⚠️ Server state unavailable; ticks are kept on this device';
    if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView({ block: 'center' }); }
  }).catch((e) => { $('status').textContent = `⚠️ ${e.message}`; });
})();
