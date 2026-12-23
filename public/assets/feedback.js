// Page feedback: select any text on any page → 💬 Feedback on this → saved annotation.
// A dock collects annotations; "Collect prompt" turns every open item into one paste-ready block.
// The existing bottom-of-page card saves a whole-page note into the same collection.
// Data lives on /api/page-feedback so every page and device sees the same list.
(function () {
  const path = location.pathname;
  const draftKey = 'duet-page-feedback:' + path;
  const pageKey = (document.body.dataset.page || path.replace(/^\//, '') || 'index');
  const navItem = document.querySelector(`.nav-menu a[data-key="${pageKey}"] .nav-label`);
  const pageLabel = (navItem && navItem.textContent.trim()) || pageKey;
  const pageTitle = document.title.split('·')[0].trim() || pageLabel;
  const API = '/api/page-feedback';
  let items = [];
  let selTimer = null;
  let pop = null;
  let lastSel = null;
  let escHandler = null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const openItems = () => items.filter((i) => i.status === 'open');
  const pageItems = () => items.filter((i) => i.page === path);

  const FB_CSS = `
  #duetFbDock{position:fixed;left:18px;bottom:18px;z-index:8500;font:13px/1.45 system-ui,-apple-system,sans-serif;color:#e5e7eb;display:flex;align-items:center;gap:8px}
  #duetFbToggle,#duetNoteBtn,#duetReadBtn{display:inline-flex;align-items:center;gap:7px;background:#0f1830;border:1px solid #24345e;color:#e5e7eb;border-radius:999px;padding:8px 13px;font:inherit;font-weight:800;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.4);text-decoration:none}
  #duetFbToggle:hover,#duetNoteBtn:hover,#duetReadBtn:hover{border-color:#f59e0b;color:#fff}
  #duetFbToggle .n{background:#f59e0b;color:#111;border-radius:999px;padding:0 7px;font-size:11px}
  #duetFbPanel{position:fixed;left:18px;bottom:68px;width:min(390px,calc(100vw - 36px));max-height:72vh;display:none;flex-direction:column;background:#0f1830;border:1px solid #24345e;border-radius:14px;box-shadow:0 24px 70px rgba(0,0,0,.6);overflow:hidden;z-index:8501}
  #duetFbPanel.show{display:flex}
  .duet-fb-hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #24345e;font-weight:800}
  .duet-fb-hd button{margin-left:auto;background:none;border:0;color:#94a3b8;font-size:15px;cursor:pointer}
  .duet-fb-sub{padding:8px 14px;color:#94a3b8;font-size:12px}
  .duet-fb-row{display:flex;gap:8px;padding:0 14px 10px;flex-wrap:wrap;align-items:center}
  .duet-fb-row button,.duet-fb-row a{background:#12203c;border:1px solid #24345e;color:#e5e7eb;border-radius:8px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;text-decoration:none}
  .duet-fb-row button:hover,.duet-fb-row a:hover{border-color:#f59e0b;color:#fff}
  #duetFbList{overflow:auto;padding:0 14px 6px;display:flex;flex-direction:column;gap:8px}
  .duet-fb-empty{color:#7f8ea8;font-size:12.5px;padding:4px 0 10px;line-height:1.5}
  .duet-fb-item{background:#0b1427;border:1px solid #1f2f52;border-radius:10px;padding:8px 10px;font-size:12.5px}
  .duet-fb-item .q{color:#fbbf24;font-style:italic;line-height:1.4;margin-bottom:3px;overflow-wrap:anywhere}
  .duet-fb-item .n{line-height:1.45;overflow-wrap:anywhere}
  .duet-fb-item .m{display:flex;gap:6px;align-items:center;margin-top:7px;color:#7f8ea8;font-size:11px;flex-wrap:wrap}
  .duet-fb-item .m button{background:none;border:1px solid #24345e;color:#94a3b8;border-radius:6px;padding:1px 6px;font-size:11px;cursor:pointer}
  .duet-fb-item .m button:hover{color:#fff;border-color:#f59e0b}
  .duet-fb-item.done{opacity:.62}
  .duet-fb-hint{padding:8px 14px 12px;color:#7f8ea8;font-size:11.5px;line-height:1.45;border-top:1px solid #1c2a4a}
  #duetFbPop{position:fixed;z-index:2147483100;display:none;gap:6px;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 16px)}
  #duetFbPop button{background:#f59e0b;color:#111;border:0;border-radius:9px;padding:8px 12px;font:800 12.5px system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.45);white-space:nowrap}
  #duetFbPop button:hover{background:#fbbf24}
  #duetFbPop button.script-btn{background:#38bdf8;color:#08101f}
  #duetFbPop button.script-btn:hover{background:#7dd3fc}
  #duetFbPop button.kokoro-btn{background:#a78bfa;color:#140b2e}
  #duetFbPop button.kokoro-btn:hover{background:#c4b5fd}
  #duetFbPop .read-grp{display:inline-flex;gap:0;border-radius:9px;box-shadow:0 10px 30px rgba(0,0,0,.45)}
  #duetFbPop .read-grp button{box-shadow:none;border-radius:0;padding:8px 10px}
  #duetFbPop .read-grp button:first-child{border-radius:9px 0 0 9px}
  #duetFbPop .read-grp button:last-child{border-radius:0 9px 9px 0}
  #duetFbPop .read-grp button+button{border-left:1px solid rgba(20,11,46,.35)}
  #duetFbPop .read-grp button.on{background:#ede9fe}
  #duetReadSel{background:#0f1830;color:#e5e7eb;border:1px solid #24345e;border-radius:8px;font:700 11.5px system-ui,sans-serif;padding:4px 4px;max-width:150px}
  #duetFbOverlay{position:fixed;inset:0;z-index:2147483200;background:rgba(3,6,14,.82);display:flex;align-items:center;justify-content:center;padding:20px}
  .duet-fb-card{width:min(640px,100%);max-height:88vh;overflow:auto;background:#0f1830;border:1px solid #24345e;border-radius:16px;padding:18px 20px;color:#e5e7eb;box-shadow:0 30px 90px rgba(0,0,0,.65)}
  .duet-fb-card h3{margin:0 0 10px;font-size:17px}
  .duet-fb-quote{background:#0b1427;border-left:3px solid #f59e0b;border-radius:6px;padding:8px 10px;color:#fbbf24;font-style:italic;line-height:1.5;margin:6px 0 8px;overflow-wrap:anywhere}
  .duet-fb-sec{color:#94a3b8;font-size:12px;margin-bottom:8px}
  .duet-fb-card label{display:block;font-size:12px;color:#94a3b8;margin:8px 0 4px;font-weight:700}
  .duet-fb-card select,.duet-fb-card textarea{width:100%;background:#0b1427;border:1px solid #24345e;border-radius:8px;color:#e5e7eb;padding:8px;font:inherit;font-size:13px}
  .duet-fb-card textarea{min-height:96px;resize:vertical}
  .duet-fb-card .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px}
  .duet-fb-card .row button{background:#12203c;border:1px solid #24345e;color:#e5e7eb;border-radius:8px;padding:7px 12px;font:inherit;font-weight:800;font-size:13px;cursor:pointer}
  .duet-fb-card .row button.primary{background:#f59e0b;border-color:#f59e0b;color:#111}
  .duet-fb-card .row button:hover{border-color:#fbbf24}
  .duet-fb-card .status{font-size:12px;color:#94a3b8}
  .duet-fb-card .hint{color:#7f8ea8;font-size:11.5px;margin-top:10px;line-height:1.5}
  #duetFbToast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483300;background:#064e3b;border:1px solid #065f46;color:#d1fae5;border-radius:10px;padding:9px 14px;font:700 13px system-ui,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.5)}
  ::highlight(duet-feedback){background:rgba(245,158,11,.3);text-decoration:underline;text-decoration-color:rgba(245,158,11,.75)}
  `;
  const style = document.createElement('style');
  style.textContent = FB_CSS;
  document.head.appendChild(style);

  async function fetchItems() {
    const res = await fetch(API, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    items = data.items || [];
    return items;
  }
  async function createItem(payload) {
    const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    items = [data.item, ...items.filter((x) => x.id !== data.item.id)];
    afterChange();
    return data.item;
  }
  async function updateItem(id, patch) {
    const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, ...patch }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    items = items.map((x) => (x.id === id ? data.item : x));
    afterChange();
    return data.item;
  }
  async function removeItem(id) {
    const res = await fetch(`${API}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    items = items.filter((x) => x.id !== id);
    afterChange();
  }
  function afterChange() {
    renderDock();
    applyHighlights();
    window.dispatchEvent(new CustomEvent('duet-feedback-changed'));
  }
  async function refresh() {
    await fetchItems();
    renderDock();
    applyHighlights();
    window.dispatchEvent(new CustomEvent('duet-feedback-changed'));
    return items;
  }

  function formatPrompt(list = items) {
    const open = list.filter((i) => i.status === 'open');
    const byPage = new Map();
    open.forEach((i) => {
      if (!byPage.has(i.page)) byPage.set(i.page, []);
      byPage.get(i.page).push(i);
    });
    const out = ['# Forward Deployed Engineer — page feedback to implement', ''];
    out.push(`${open.length} open annotation${open.length === 1 ? '' : 's'} across ${byPage.size} page${byPage.size === 1 ? '' : 's'}. Collected ${new Date().toISOString()}.`);
    out.push('');
    [...byPage.keys()].sort().forEach((page) => {
      const group = byPage.get(page).slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      out.push(`## ${group[0].pageLabel || page} — ${location.origin}${page}`);
      group.forEach((i, n) => {
        const bits = [];
        if (i.priority) bits.push(`[${i.priority}]`);
        if (i.quote) bits.push(`“${i.quote}”`);
        if (i.section) bits.push(`(${i.section})`);
        out.push(`${n + 1}. ${bits.length ? bits.join(' ') + ' — ' : ''}${i.note || '(no note)'}`);
      });
      out.push('');
    });
    out.push(open.length ? 'Apply these page changes in bulk, then mark each item done on /feedback.' : '(No open annotations yet. Select text on any page and press 💬 Feedback on this.)');
    return out.join('\n');
  }

  function toast(text) {
    document.getElementById('duetFbToast')?.remove();
    const el = document.createElement('div');
    el.id = 'duetFbToast';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { return false; }
  }

  function closeOverlay() {
    document.getElementById('duetFbOverlay')?.remove();
    if (escHandler) { document.removeEventListener('keydown', escHandler); escHandler = null; }
  }
  function textModal(title, text) {
    closeOverlay();
    const ov = document.createElement('div');
    ov.id = 'duetFbOverlay';
    ov.innerHTML = `<div class="duet-fb-card" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3>
      <label>Prompt (review, then copy or download)</label>
      <textarea id="duetFbPromptText" readonly style="min-height:260px;font:12px ui-monospace,monospace">${esc(text)}</textarea>
      <div class="row">
        <button class="primary" id="duetFbPromptCopy">📋 Copy prompt</button>
        <button id="duetFbPromptDl">⬇ Download .md</button>
        <button id="duetFbPromptClose">Close</button>
        <span class="status" id="duetFbPromptMsg"></span>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeOverlay(); });
    ov.querySelector('#duetFbPromptClose').onclick = closeOverlay;
    ov.querySelector('#duetFbPromptCopy').onclick = async () => {
      const ok = await copyText(text);
      ov.querySelector('#duetFbPromptMsg').textContent = ok ? 'Copied.' : 'Clipboard blocked — select and copy.';
    };
    ov.querySelector('#duetFbPromptDl').onclick = () => {
      const blob = new Blob([text], { type: 'text/markdown' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'page-feedback-prompt.md';
      a.click();
    };
    escHandler = (e) => { if (e.key === 'Escape') closeOverlay(); };
    document.addEventListener('keydown', escHandler);
  }

  function composer({ quote = '', section = '' } = {}) {
    closeOverlay();
    const ov = document.createElement('div');
    ov.id = 'duetFbOverlay';
    ov.innerHTML = `<div class="duet-fb-card" role="dialog" aria-modal="true">
      <h3>💬 Feedback ${quote ? 'on this text' : 'on this page'}</h3>
      ${quote ? `<div class="duet-fb-quote">“${esc(quote)}”</div>` : ''}
      ${section ? `<div class="duet-fb-sec">Section: ${esc(section)}</div>` : ''}
      <label for="duetFbPri">Priority</label>
      <select id="duetFbPri"><option value="">—</option><option>P0</option><option>P1</option><option>P2</option></select>
      <label for="duetFbNote">What should change?</label>
      <textarea id="duetFbNote" placeholder="Be specific: wording, number, missing link, layout…"></textarea>
      <div class="row">
        <button class="primary" id="duetFbSave">💾 Save feedback</button>
        <button id="duetFbToScript" type="button" title="Send highlighted text directly to a script scene">✍️ Add to script</button>
        <button id="duetFbCancel">Cancel</button>
        <span class="status" id="duetFbMsg"></span>
      </div>
      <div class="hint">Saved to the workspace. Collect every open item from 💬 Feedback → 📋 Collect prompt, or manage them on <b>/feedback</b>.</div>
    </div>`;
    document.body.appendChild(ov);
    const note = ov.querySelector('#duetFbNote');
    const msg = ov.querySelector('#duetFbMsg');
    note.focus();
    note.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        ov.querySelector('#duetFbSave').click();
      }
    });
    ov.addEventListener('click', (e) => { if (e.target === ov) closeOverlay(); });
    ov.querySelector('#duetFbCancel').onclick = closeOverlay;
    ov.querySelector('#duetFbToScript').onclick = () => {
      const extra = note.value.trim();
      openAddToScriptModal({ quote: extra ? `${quote}\n${extra}` : quote, section });
    };
    ov.querySelector('#duetFbSave').onclick = async () => {
      const text = note.value.trim();
      if (!text) { msg.textContent = 'Write the change first.'; note.focus(); return; }
      const btn = ov.querySelector('#duetFbSave');
      btn.disabled = true;
      msg.textContent = 'Saving…';
      try {
        await createItem({ page: path, pageLabel, quote, section, note: text, priority: ov.querySelector('#duetFbPri').value });
        closeOverlay();
        toast('Feedback saved — collect it from 💬 Feedback.');
      } catch (err) {
        msg.textContent = `Could not save: ${err.message}`;
        btn.disabled = false;
      }
    };
    escHandler = (e) => { if (e.key === 'Escape') closeOverlay(); };
    document.addEventListener('keydown', escHandler);
  }

  function openQuickNoteModal() {
    closeOverlay();
    const ov = document.createElement('div');
    ov.id = 'duetFbOverlay';
    ov.innerHTML = `<div class="duet-fb-card" role="dialog" aria-label="Take a quick note">
      <h3>🗒️ Take a note <a href="/notes" style="float:right;font-size:12px;font-weight:600;color:#38bdf8;text-decoration:none">Open /notes →</a></h3>
      <label for="duetNoteTitle">Title</label>
      <input id="duetNoteTitle" type="text" placeholder="Short title…" style="width:100%;background:#0b1427;border:1px solid #24345e;border-radius:8px;color:#e5e7eb;padding:8px;font:inherit;font-size:13px">
      <label for="duetNoteBody">Note (Enter to save, Shift+Enter for newline)</label>
      <textarea id="duetNoteBody" placeholder="Write your note here…"></textarea>
      <div class="row">
        <button class="primary" id="duetNoteSave">💾 Save note</button>
        <button id="duetNoteCancel">Cancel</button>
        <span class="status" id="duetNoteMsg"></span>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const titleEl = ov.querySelector('#duetNoteTitle');
    const bodyEl = ov.querySelector('#duetNoteBody');
    const msgEl = ov.querySelector('#duetNoteMsg');
    titleEl.focus();
    ov.addEventListener('click', (e) => { if (e.target === ov) closeOverlay(); });
    ov.querySelector('#duetNoteCancel').onclick = closeOverlay;
    async function saveNote() {
      const title = titleEl.value.trim();
      const content = bodyEl.value.trim();
      if (!title) { msgEl.textContent = 'Write a title first.'; titleEl.focus(); return; }
      if (!content) { msgEl.textContent = 'Write the note first.'; bodyEl.focus(); return; }
      const btn = ov.querySelector('#duetNoteSave');
      btn.disabled = true;
      msgEl.textContent = 'Saving…';
      try {
        const res = await fetch('/api/notes', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ title, content, usedIn: path }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
        closeOverlay();
        toast('Note saved to /notes.');
      } catch (err) {
        msgEl.textContent = `Could not save: ${err.message}`;
        btn.disabled = false;
      }
    }
    ov.querySelector('#duetNoteSave').onclick = saveNote;
    bodyEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveNote(); }
    });
    escHandler = (e) => { if (e.key === 'Escape') closeOverlay(); };
    document.addEventListener('keydown', escHandler);
  }

  // ---- dock ----
  function mountDock() {
    if (document.getElementById('duetFbDock')) return;
    const dock = document.createElement('div');
    dock.id = 'duetFbDock';
    dock.innerHTML = `<button id="duetFbToggle" type="button" title="Page feedback">💬 Feedback <span class="n" id="duetFbN">0</span></button>
      <button id="duetNoteBtn" type="button" title="Take a quick note (saved to /notes)">🗒️ Note</button>
      <button id="duetReadBtn" type="button" title="Read the highlighted text out loud with the chosen voice">🔊 Read</button>
      <select id="duetReadSel" title="Read-aloud voice"><option value="kokoro">🔊 Kokoro</option><option value="fish">🐟 Fish Audio S3 Pro (free)</option><option value="heygen">🎙️ HeyGen Voice Turbo (free)</option></select>
      <div id="duetFbPanel" role="dialog" aria-label="Page feedback">
        <div class="duet-fb-hd">💬 Page feedback <button id="duetFbClose" type="button" title="Close">✕</button></div>
        <div class="duet-fb-sub" id="duetFbSub"></div>
        <div class="duet-fb-row">
          <button id="duetFbPrompt" type="button">📋 Collect prompt</button>
          <a href="/feedback">Feedback hub →</a>
        </div>
        <div id="duetFbList"></div>
        <div class="duet-fb-hint">Select any text on the page, then press <b>💬 Feedback on this</b> to annotate it or a voice (<b>🔊 Kokoro</b>, <b>🐟 Fish</b> or <b>🎙️ HeyGen</b>) to hear it with the words highlighted as they are read. Open items go into the bulk prompt.</div>
      </div>`;
    document.body.appendChild(dock);
    dock.querySelector('#duetFbToggle').onclick = () => dock.querySelector('#duetFbPanel').classList.toggle('show');
    dock.querySelector('#duetNoteBtn').onclick = openQuickNoteModal;
    // Keep the selection's Range when the dock button is pressed, so the words can be highlighted while read.
    let dockRange = null;
    dock.querySelector('#duetReadBtn').addEventListener('mousedown', () => {
      const s = window.getSelection();
      dockRange = s && !s.isCollapsed && s.rangeCount ? s.getRangeAt(0).cloneRange() : null;
    });
    dock.querySelector('#duetReadBtn').onclick = () => readSelectionWithKokoro(selectionText(), 'selection', { range: dockRange });
    const readSel = dock.querySelector('#duetReadSel');
    const syncSel = () => { if (window.KokoroCtl) readSel.value = window.KokoroCtl.provider; };
    syncSel(); setTimeout(syncSel, 400);
    window.addEventListener('tts-provider', syncSel);
    readSel.onchange = () => window.KokoroCtl && window.KokoroCtl.setProvider(readSel.value);
    dock.querySelector('#duetFbClose').onclick = () => dock.querySelector('#duetFbPanel').classList.remove('show');
    dock.querySelector('#duetFbPrompt').onclick = async () => {
      try {
        await fetchItems();
        renderDock();
        const text = formatPrompt(items);
        const ok = await copyText(text);
        if (ok) toast('Bulk prompt copied — paste it to your agent.');
        else textModal('Bulk feedback prompt', text);
      } catch (err) { toast(`Could not collect feedback: ${err.message}`); }
    };
    dock.querySelector('#duetFbList').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      const id = btn.dataset.id;
      try {
        if (btn.dataset.act === 'del') { await removeItem(id); }
        else if (btn.dataset.act === 'toggle') {
          const it = items.find((x) => x.id === id);
          await updateItem(id, { status: it && it.status === 'open' ? 'done' : 'open' });
        }
      } catch (err) { toast(`Could not update: ${err.message}`); }
    });
  }

  function renderDock() {
    const n = document.getElementById('duetFbN');
    if (!n) return;
    const openAll = openItems().length;
    const local = pageItems();
    n.textContent = String(openAll);
    document.getElementById('duetFbSub').textContent = `${local.filter((i) => i.status === 'open').length} open on this page · ${openAll} open in the workspace`;
    const list = document.getElementById('duetFbList');
    if (!local.length) {
      list.innerHTML = '<div class="duet-fb-empty">No annotations on this page yet. Select text to add the first one, or use the note box at the bottom of the page.</div>';
      return;
    }
    list.innerHTML = local.map((i) => `<div class="duet-fb-item ${i.status !== 'open' ? 'done' : ''}">
      ${i.quote ? `<div class="q">“${esc(i.quote)}”</div>` : ''}
      <div class="n">${esc(i.note || '(no note)')}</div>
      <div class="m"><span>${i.priority ? esc(i.priority) : '—'}</span>${i.section ? `<span>${esc(i.section)}</span>` : ''}<span>${i.status === 'open' ? 'open' : i.status === 'done' ? 'done' : "won't do"}</span>
        <span style="margin-left:auto"></span>
        <button type="button" data-act="toggle" data-id="${i.id}">${i.status === 'open' ? '✓ Done' : '↩ Reopen'}</button>
        <button type="button" data-act="del" data-id="${i.id}" title="Delete">🗑</button>
      </div>
    </div>`).join('');
  }

  // ---- highlight the saved quotes on this page (Chrome Custom Highlight API) ----
  function findRange(root, quote) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const at = node.nodeValue.indexOf(quote);
      if (at >= 0) {
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + quote.length);
        return range;
      }
    }
    return null;
  }
  function applyHighlights() {
    if (!(window.CSS && window.CSS.highlights && typeof window.Highlight === 'function')) return;
    const main = document.querySelector('main');
    if (!main) return;
    const ranges = [];
    pageItems().forEach((i) => {
      if (i.status !== 'open' || !i.quote) return;
      const r = findRange(main, i.quote);
      if (r) ranges.push(r);
    });
    try {
      if (!ranges.length) window.CSS.highlights.delete('duet-feedback');
      else window.CSS.highlights.set('duet-feedback', new window.Highlight(...ranges));
    } catch (e) {}
  }

  // ---- selection popover ----
  function clearPop() {
    if (pop) pop.style.display = 'none';
    lastSel = null;
  }
  async function openAddToScriptModal({ quote, section }) {
    closeOverlay();
    const ov = document.createElement('div');
    ov.id = 'duetFbOverlay';
    ov.innerHTML = `<div class="duet-fb-card" role="dialog" aria-label="Add to script">
      <h3>✍️ Add highlight to script <a href="/script" style="float:right;font-size:12px;font-weight:600;color:#38bdf8;text-decoration:none">Open /script →</a></h3>
      ${section ? `<div class="duet-fb-sec">From: ${esc(section)}</div>` : ''}
      <label for="duetScSel">Target scene</label>
      <select id="duetScSel"><option value="">Loading scenes…</option></select>
      <label for="duetScField">Field</label>
      <select id="duetScField">
        <option value="vo">🎙️ Voiceover (append)</option>
        <option value="onscreen">🔤 On-screen text (append)</option>
        <option value="visual">🎨 Visual / shot (append)</option>
      </select>
      <label for="duetScText">Text to add (Enter to save, Shift+Enter for newline)</label>
      <textarea id="duetScText">${esc(quote)}</textarea>
      <div class="row">
        <button class="primary" id="duetScSave">💾 Save to script</button>
        <button id="duetScCancel">Cancel</button>
        <span class="status" id="duetScMsg"></span>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const selEl = ov.querySelector('#duetScSel');
    const fieldEl = ov.querySelector('#duetScField');
    const txtEl = ov.querySelector('#duetScText');
    const msgEl = ov.querySelector('#duetScMsg');
    txtEl.focus();
    ov.addEventListener('click', (e) => { if (e.target === ov) closeOverlay(); });
    ov.querySelector('#duetScCancel').onclick = closeOverlay;

    let latestVersion = null;
    try {
      const d = await fetch('/api/scripts?doc=ours', { cache: 'no-store' }).then((r) => r.json());
      latestVersion = d && d.versions && d.versions[d.versions.length - 1];
      const scs = (latestVersion && latestVersion.scenes) || [];
      selEl.innerHTML = scs.map((s, i) => `<option value="${i}">${esc(s.id)} · ${esc(s.name)}</option>`).join('') + '<option value="__new__">➕ New scene</option>';
    } catch (err) {
      msgEl.textContent = `Could not load script: ${err.message}`;
    }

    async function saveToScript() {
      const text = txtEl.value.trim();
      if (!text) { msgEl.textContent = 'Write text first.'; txtEl.focus(); return; }
      if (!latestVersion) { msgEl.textContent = 'Script not loaded yet.'; return; }
      const btn = ov.querySelector('#duetScSave');
      btn.disabled = true;
      msgEl.textContent = 'Saving…';
      try {
        const scenes = JSON.parse(JSON.stringify(latestVersion.scenes || []));
        const field = fieldEl.value;
        let targetId = '';
        if (selEl.value === '__new__') {
          targetId = `S${scenes.length + 1}`;
          scenes.push({
            id: targetId,
            time: '',
            name: 'New scene from highlight',
            path: 'Core',
            framing: '',
            vo: field === 'vo' ? text : '',
            onscreen: field === 'onscreen' ? text : '',
            visual: field === 'visual' ? text : '',
          });
        } else {
          const idx = Number(selEl.value);
          const sc = scenes[idx];
          if (!sc) throw new Error('Select a scene');
          targetId = sc.id;
          const sep = field === 'vo' ? ' ' : ', ';
          sc[field] = sc[field] ? `${sc[field]}${sep}${text}` : text;
        }
        const res = await fetch('/api/scripts?doc=ours', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            doc: 'ours',
            label: `Added to ${targetId} from ${pageLabel}`,
            notes: `Highlighted on ${path}${section ? ` (${section})` : ''}`,
            scenes,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        closeOverlay();
        toast(`Added to ${targetId} in /script.`);
      } catch (err) {
        msgEl.textContent = `Could not save: ${err.message}`;
        btn.disabled = false;
      }
    }
    ov.querySelector('#duetScSave').onclick = saveToScript;
    txtEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveToScript(); }
    });
    escHandler = (e) => { if (e.key === 'Escape') closeOverlay(); };
    document.addEventListener('keydown', escHandler);
  }

  function selectionText() {
    const fs = fieldSelection();
    if (fs && fs.quote) return fs.quote.replace(/\s+/g, ' ').trim();
    const sel = window.getSelection();
    return sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').trim() : '';
  }
  let lastKokoroText = '';
  async function readSelectionWithKokoro(text, label = 'selection', opts = {}) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) {
      if (window.KokoroCtl && window.KokoroCtl.isSpeaking(label)) { window.KokoroCtl.stop(); lastKokoroText = ''; toast('Stopped.'); return true; }
      toast('Select or highlight some text first.');
      return false;
    }
    if (!window.KokoroCtl) { toast('Read-aloud helper still loading — try again.'); return false; }
    const provider = opts.provider || window.KokoroCtl.provider;
    if (opts.provider) window.KokoroCtl.setProvider(opts.provider);
    const name = (window.KokoroCtl.providers[provider] || {}).label || '🔊 Kokoro';
    if (window.KokoroCtl.isSpeaking(label) && clean + '|' + provider === lastKokoroText) {
      window.KokoroCtl.stop(); lastKokoroText = ''; toast('Stopped.'); return true;
    }
    lastKokoroText = clean + '|' + provider;
    try {
      toast(`${name}: reading the highlighted text…`);
      await window.KokoroCtl.speak(clean, { label, provider, range: opts.range || null });
      return true;
    } catch (err) {
      lastKokoroText = '';
      toast(`${name}: ${err.message}`);
      return false;
    }
  }
  function showPop(rect, quote, section, range = null) {
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'duetFbPop';
      pop.innerHTML = `<button type="button" id="duetFbBtnPop">💬 Feedback on this</button><button type="button" class="script-btn" id="duetAddScriptPop">✍️ Add to script</button><span class="read-grp" title="Read the highlighted text out loud; each word lights up as it is read"><button type="button" class="kokoro-btn" data-tts="kokoro" title="Kokoro (local voice on the Mac)">🔊 Kokoro</button><button type="button" class="kokoro-btn" data-tts="fish" title="Fish Audio S3 Pro (free)">🐟 Fish</button><button type="button" class="kokoro-btn" data-tts="heygen" title="HeyGen Voice Turbo (free)">🎙️ HeyGen</button></span>`;
      pop.addEventListener('mousedown', (e) => e.preventDefault());
      pop.querySelector('#duetFbBtnPop').addEventListener('click', () => {
        const sel = lastSel || { quote, section };
        clearPop();
        composer(sel);
      });
      pop.querySelector('#duetAddScriptPop').addEventListener('click', () => {
        const sel = lastSel || { quote, section };
        clearPop();
        openAddToScriptModal(sel);
      });
      pop.querySelectorAll('[data-tts]').forEach((b) => b.addEventListener('click', () => {
        const sel = lastSel || { quote, section };
        readSelectionWithKokoro(sel.quote, 'selection', { provider: b.dataset.tts, range: sel.range || null });
        clearPop();
      }));
      document.body.appendChild(pop);
    }
    lastSel = { quote, section, range };
    const cur = window.KokoroCtl ? window.KokoroCtl.provider : 'kokoro';
    pop.querySelectorAll('[data-tts]').forEach((b) => b.classList.toggle('on', b.dataset.tts === cur));
    pop.style.display = 'flex';
    const width = Math.min(pop.offsetWidth || 420, window.innerWidth - 16);
    const height = pop.offsetHeight || 40;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + Math.min(rect.width / 2, 120) - width / 2));
    const below = rect.bottom + 8;
    const top = below + height + 8 < window.innerHeight ? below : Math.max(8, rect.top - height - 8);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }
  // Opt-in fields: a textarea/input with [data-feedback="Label"] (and anything inside a [data-feedback]
  // container, even outside <main>, e.g. a player overlay) takes selection feedback too.
  // [data-fb-section] on an ancestor names the note's section (e.g. a storyboard frame).
  const fieldSelection = () => {
    const ae = document.activeElement;
    if (!ae || !ae.matches || !ae.matches('textarea[data-feedback],input[data-feedback]')) return null;
    if (ae.selectionEnd == null || ae.selectionEnd <= ae.selectionStart) return null;
    return { el: ae, quote: ae.value.slice(ae.selectionStart, ae.selectionEnd), rect: ae.getBoundingClientRect() };
  };
  function sectionFor(el) {
    const tagged = el.closest('[data-fb-section]');
    let section = tagged ? tagged.dataset.fbSection : '';
    if (!section) {
      const card = el.closest('section,.card,.scene-head,.frame');
      const h = card && card.querySelector('h1,h2,h3');
      if (h) section = h.textContent.trim();
    }
    if (!section) {
      const h1 = document.querySelector('main h1');
      if (h1) section = h1.textContent.trim();
    }
    const field = el.closest('[data-feedback]');
    const label = field && field.dataset.feedback;
    return (label ? `${section}${section ? ' › ' : ''}${label}` : section).slice(0, 160);
  }
  function handleSelection() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (document.getElementById('duetFbOverlay')) return;
      const fs = fieldSelection();
      let quote, el, rect, liveRange = null;
      if (fs) {
        ({ el, rect } = fs);
        quote = fs.quote;
      } else {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return clearPop();
        quote = sel.toString();
        const range = sel.getRangeAt(0);
        const start = range.startContainer;
        el = start.nodeType === 1 ? start : start.parentElement;
        rect = range.getBoundingClientRect();
        liveRange = range.cloneRange();
      }
      quote = quote.replace(/\s+/g, ' ').trim();
      if (quote.length < 3 || quote.length > 600) return clearPop();
      if (!el) return clearPop();
      const optIn = !!el.closest('[data-feedback]');
      const main = document.querySelector('main');
      if (!optIn && (!main || !main.contains(el))) return clearPop();
      if (!optIn && el.closest('input,textarea,select,button,[contenteditable],#nav,footer,#duetFbDock,#duetFbPanel,#duetFbOverlay,#page-feedback,.ss-wrap,.lightbox,.sl-modal,.anx')) return clearPop();
      if (!rect || (!rect.width && !rect.height)) return clearPop();
      showPop(rect, quote, sectionFor(el), liveRange);
    }, 130);
  }
  document.addEventListener('mouseup', handleSelection);
  document.addEventListener('touchend', handleSelection);
  document.addEventListener('keyup', (e) => { if (['Shift', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) handleSelection(); });
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if ((!sel || sel.isCollapsed) && !fieldSelection()) {
      clearTimeout(selTimer);
      setTimeout(() => { const s = window.getSelection(); if ((!s || s.isCollapsed) && !fieldSelection()) clearPop(); }, 10);
    }
  });
  window.addEventListener('scroll', clearPop, { passive: true });
  document.addEventListener('input', () => { if (!fieldSelection()) clearPop(); }, true);
  document.addEventListener('mousedown', (e) => { if (!e.target.closest || !e.target.closest('#duetFbPop')) clearPop(); });

  // ---- bottom-of-page card: whole-page note into the same collection ----
  function mountPageCard() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('page-feedback')) return;
    const section = document.createElement('section');
    section.className = 'card';
    section.id = 'page-feedback';
    section.style.marginTop = '24px';
    section.innerHTML = `
      <h2 style="margin-top:0">📝 Feedback on this page</h2>
      <p class="stat" style="margin-top:0">A whole-page note on <b>${esc(pageTitle)}</b>. Select specific text anywhere for line-level notes or to read it with Kokoro; everything open is collected by <b>💬 Feedback → Collect prompt</b> and on <a href="/feedback">/feedback</a>.</p>
      <label class="stat" style="display:block"><b>Your feedback</b></label>
      <textarea id="pageFeedbackText" style="width:100%;min-height:110px" placeholder="What should change on this page? Be specific: section, wording, number, missing link…"></textarea>
      <div class="toolbar" style="margin-top:10px">
        <button class="btn primary" type="button" id="pageFeedbackSave">💾 Save feedback</button>
        <button class="btn" type="button" id="pageFeedbackCopy">📋 Copy this note</button>
        <button class="btn" type="button" id="pageFeedbackClear">🗑 Clear</button>
        <span class="status" id="pageFeedbackStatus"></span>
      </div>`;
    main.appendChild(section);

    const box = section.querySelector('#pageFeedbackText');
    const status = section.querySelector('#pageFeedbackStatus');
    try { box.value = localStorage.getItem(draftKey) || ''; } catch (e) {}
    box.addEventListener('input', () => { try { localStorage.setItem(draftKey, box.value); } catch (e) {} });

    section.querySelector('#pageFeedbackSave').onclick = async () => {
      const text = box.value.trim();
      if (!text) { status.textContent = 'Write something first.'; return; }
      status.textContent = 'Saving…';
      try {
        await createItem({ page: path, pageLabel, quote: '', section: 'Whole page', note: text, priority: '' });
        status.textContent = 'Saved — collect it from 💬 Feedback.';
        toast('Page feedback saved.');
      } catch (err) { status.textContent = `Could not save: ${err.message}`; }
    };
    section.querySelector('#pageFeedbackCopy').onclick = async () => {
      const text = box.value.trim();
      if (!text) { status.textContent = 'Write something first.'; return; }
      const block = [`# Feedback on ${pageTitle}`, `Page: ${location.origin}${path}`, `Saved: ${new Date().toISOString()}`, '', text].join('\n');
      status.textContent = (await copyText(block)) ? 'Copied.' : 'Clipboard blocked — text selected.';
      if (status.textContent !== 'Copied.') { box.focus(); box.select(); }
    };
    section.querySelector('#pageFeedbackClear').onclick = () => {
      box.value = '';
      try { localStorage.removeItem(draftKey); } catch (e) {}
      status.textContent = 'Cleared.';
    };
  }

  window.DuetFeedback = {
    composer,
    formatPrompt,
    refresh,
    update: updateItem,
    remove: removeItem,
    applyHighlights,
    all: () => items.slice(),
    openCount: () => openItems().length,
  };

  mountDock();
  mountPageCard();
  refresh().then(() => window.dispatchEvent(new CustomEvent('duet-feedback-ready'))).catch((err) => {
    const sub = document.getElementById('duetFbSub');
    if (sub) sub.textContent = `Feedback not loaded: ${err.message}`;
    window.dispatchEvent(new CustomEvent('duet-feedback-ready'));
  });
})();
