// Co-Producer right-hand panel (MASTER_SPEC §29). Loaded by nav.js on every page.
// Local-first: on Fly.io the API returns localOnly and this panel removes itself.
(function () {
  if (window.__duetCoProducer) return;
  window.__duetCoProducer = true;

  const h = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'style') n.setAttribute('style', v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid === undefined || kid === null || kid === false) continue;
      n.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    }
    return n;
  };
  const fmtBytes = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? (b / 1024).toFixed(1) + ' KB' : b + ' B');
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString(); } catch { return iso || ''; } };

  async function api(path, opts = {}) {
    const headers = { 'content-type': 'application/json', ...(opts.headers || {}) };
    const token = sessionStorage.getItem('dp_cp_token') || '';
    if (token) headers['x-coproducer-token'] = token;
    const res = await fetch(path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && data.needsToken && !opts._retry) {
        const t = window.prompt('Co-Producer token (Key Vault coproducer-token):');
        if (t) { sessionStorage.setItem('dp_cp_token', t); return api(path, { ...opts, _retry: true }); }
      }
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }

  let state = null;
  let messages = [];
  let filePath = '';
  let currentFile = null;
  let jobs = [];
  let activeTab = 'stage';
  let learnTrack = localStorage.getItem('dp_cp_learn_track') || 'all';
  let chatPending = false;
  let chatError = '';
  let filesEditor = null;

  const toggle = h('button', { id: 'cpToggle', type: 'button', 'aria-label': 'Open Co-Producer panel' }, h('span', { class: 'cp-dot' }), '🤝 Co-Producer');
  const stagePill = h('span', { class: 'cp-pill', text: 'loading…' });
  const closeBtn = h('button', { class: 'cp-icon', type: 'button', 'aria-label': 'Close Co-Producer panel', text: '✕' });
  const tabs = [
    ['stage', '📍 Stage'], ['chat', '💬 Chat'], ['files', '📁 Files'], ['runs', '▶️ Runs'], ['learn', '🧠 Learn'],
  ].map(([id, label]) => {
    const b = h('button', { class: 'cp-tab' + (id === activeTab ? ' cp-active' : ''), type: 'button', 'data-tab': id, text: label });
    b.addEventListener('click', () => setTab(id));
    return b;
  });
  const tabBar = h('div', { class: 'cp-tabs' }, tabs);
  const panes = {};
  for (const [id] of [['stage'], ['chat'], ['files'], ['runs'], ['learn']]) panes[id] = h('section', { class: 'cp-pane' + (id === activeTab ? ' cp-active' : ''), 'data-pane': id });
  const body = h('div', { class: 'cp-body' }, Object.values(panes));
  const footDot = h('span', { class: 'cp-dot' });
  const footText = h('span', { text: 'local Mac workspace' });
  const panel = h('aside', { id: 'cpPanel', 'aria-label': 'Co-Producer panel', 'aria-hidden': 'true' },
    h('div', { class: 'cp-head' }, h('h2', { text: '🤝 Co-Producer' }), stagePill, closeBtn),
    tabBar, body,
    h('div', { class: 'cp-foot' }, footDot, footText)
  );

  function setTab(id) {
    activeTab = id;
    for (const t of tabs) t.classList.toggle('cp-active', t.dataset.tab === id);
    for (const [k, p] of Object.entries(panes)) p.classList.toggle('cp-active', k === id);
    if (id === 'files') loadDir(filePath);
    if (id === 'runs') refreshJobs();
    if (id === 'learn') renderLearn();
  }
  function openPanel() {
    panel.classList.add('cp-open'); panel.setAttribute('aria-hidden', 'false');
    toggle.setAttribute('aria-expanded', 'true');
    localStorage.setItem('dp_cp_open', '1');
    if (!state) loadState();
  }
  function closePanel() {
    panel.classList.remove('cp-open'); panel.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    localStorage.setItem('dp_cp_open', '0');
  }
  // Public hook for the /coproducer setup page (and any future page CTA).
  window.CoProducer = {
    open(tab) {
      if (!document.body.contains(panel)) return false;
      if (tab && ['stage', 'chat', 'files', 'runs', 'learn'].includes(tab)) setTab(tab);
      openPanel();
      return true;
    },
    close: closePanel,
    setTab,
    // UX-21: open Chat with a prompt in the box (send:true also sends it). Returns false when the panel is unavailable.
    ask(text, opts = {}) {
      if (!document.body.contains(panel)) return false;
      openPanel(); setTab('chat');
      const put = () => { const ta = panes.chat.querySelector('textarea'); if (!ta) return false; ta.value = String(text || ''); ta.focus(); if (opts.send) { const btn = [...panes.chat.querySelectorAll('button')].find((b) => b.textContent === 'Send'); if (btn) btn.click(); } return true; };
      if (!put()) setTimeout(put, 400);
      return true;
    },
    available: () => document.body.contains(panel),
  };
  toggle.addEventListener('click', () => (panel.classList.contains('cp-open') ? closePanel() : openPanel()));
  closeBtn.addEventListener('click', closePanel);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('cp-open')) closePanel(); });

  function setStatus(node, text, kind) {
    node.textContent = text || '';
    node.className = 'cp-status' + (kind ? ' cp-' + kind : '');
  }

  const auditPrompt = (a) => `Work on UX audit item ${a.id}: ${a.title}\nPage: ${a.page || ''}\nFix: ${a.fix || ''}${a.note ? `\nMy note: ${a.note}` : ''}\nPlan the smallest change, list the files you will touch, then make it and tell me how to check it.`;
  window.CoProducerAuditPrompt = auditPrompt;
  // ---------- Stage ----------
  function renderStage() {
    const p = panes.stage; p.textContent = '';
    if (!state) { p.appendChild(h('div', { class: 'cp-muted', text: 'Loading stage…' })); return; }
    const st = state.stage || {};
    stagePill.textContent = `${st.emoji || ''} ${st.name || state.current}`.trim();
    const pct = st.total ? Math.round((st.progress / st.total) * 100) : 0;
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: `${st.emoji || ''} ${st.name || state.current}` }),
      h('div', { class: 'cp-muted', text: st.goal || '' }),
      h('div', { class: 'cp-bar' }, h('div', { class: 'cp-bar-fill', style: `width:${pct}%` })),
      h('div', { class: 'cp-muted', text: `${st.progress ?? 0}/${st.total ?? 0} tasks done · ${pct}%` }),
      st.doneWhen ? h('div', { class: 'cp-muted', style: 'margin-top:6px', text: 'Done when: ' + st.doneWhen }) : null
    ));
    const next = state.next;
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '🎯 Next task' }),
      next ? h('div', { text: next.t }) : h('div', { class: 'cp-muted', text: 'All tasks in this stage are done — move to the next stage.' }),
      next && next.detail ? h('div', { class: 'cp-muted', text: next.detail }) : null,
      next && next.page ? h('a', { class: 'cp-btn', href: next.page, text: 'Open ' + next.page }) : null
    ));
    if (state.script) {
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: '📜 Latest script' }),
        h('div', { class: 'cp-muted', text: `${state.script.label} · ${state.script.scenes} scenes · ${state.script.words} words` })
      ));
    }
    if (state.openCards && state.openCards.length) {
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: `🗂️ Open kanban (${state.openCards.length})` }),
        h('div', { class: 'cp-list' }, ...state.openCards.slice(0, 8).map((c) => h('div', { class: 'cp-entry', style: 'cursor:default' },
          h('span', { class: 'cp-name', text: `${c.status === 'doing' ? '🔄' : '⬜'} ${c.title}` }),
          h('span', { class: 'cp-size', text: c.owner || '' })
        )))
      ));
    }
    // UX-21: open UX audit items (selected first) with a one-click hand-off to Chat.
    if (state.audit && state.audit.length) {
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: `🧭 Open UX audit items (${state.audit.length})` }),
        h('div', { class: 'cp-list' }, ...state.audit.slice(0, 8).map((a) => h('div', { class: 'cp-entry', style: 'cursor:default' },
          h('span', { class: 'cp-name', text: `${a.status === 'selected' ? '✅' : '○'} ${a.id} ${a.title}` }),
          h('button', { class: 'cp-btn', type: 'button', text: '🤝 Ask', onclick: () => window.CoProducer.ask(auditPrompt(a)) })
        ))),
        h('a', { class: 'cp-btn', href: '/ux-audit', text: 'Open /ux-audit' })
      ));
    }
    if (state.learnRollup) {
      const L = state.learnRollup;
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: `🎓 Maturity: Learn ${L.overallPct}%` }),
        h('div', { class: 'cp-bar' }, h('div', { class: 'cp-bar-fill', style: `width:${L.overallPct}%` })),
        h('div', { class: 'cp-muted', text: `🎯 Subject ${L.subjectDone}/${L.subjectTotal} (${L.subjectPct}%) · 🎬 Production ${L.productionDone}/${L.productionTotal} (${L.productionPct}%)` }),
        h('a', { class: 'cp-btn', href: '/maturity', text: 'Open /maturity' })
      ));
    }
    const sb = state.sandbox || {};
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '☁️ E2B sandbox' }),
      h('div', { class: 'cp-muted', text: sb.sandboxId ? `${sb.sandboxId} · ${sb.running ? 'running' : 'not running'} · template ${sb.template}` : `No sandbox yet · template ${sb.template || 'fde-coproducer'}` }),
      h('div', { class: 'cp-muted', text: `CLI: ${sb.cli ? 'ok' : 'unavailable'} · E2B key: ${sb.keySet ? 'set' : 'missing'}` }),
      h('div', { class: 'cp-row', style: 'margin-top:8px' },
        h('button', { class: 'cp-btn', type: 'button', text: '🔄 Refresh', onclick: () => loadState(true) }),
        h('button', { class: 'cp-btn', type: 'button', text: '💬 Ask what’s next', onclick: () => { setTab('chat'); sendChat('What is the next concrete step for this stage?'); } }),
        h('button', { class: 'cp-btn', type: 'button', text: '🧠 Learn checkpoint', onclick: () => { setTab('learn'); } })
      )
    ));
    if (state.stages) {
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: '🧭 All stages' }),
        h('div', { class: 'cp-list' }, ...state.stages.map((s) => h('div', { class: 'cp-entry', style: 'cursor:default' },
          h('span', { class: 'cp-name', text: `${s.status === 'done' ? '✅' : s.status === 'now' ? '🟡' : '⬜'} ${s.emoji} ${s.name}` }),
          h('span', { class: 'cp-size', text: `${s.progress}/${s.total}` })
        )))
      ));
    }
  }

  async function loadState(force) {
    try {
      const s = await api('/api/co-producer/state' + (force ? '?t=' + Date.now() : ''));
      state = s; messages = s.messages || []; jobs = s.jobs || [];
      footDot.className = 'cp-dot ' + (s.sandbox && s.sandbox.running ? 'cp-on' : 'cp-off');
      footText.textContent = s.sandbox && s.sandbox.keySet ? `local Mac · E2B ${s.sandbox.running ? 'running' : 'ready to start'}` : 'local Mac · E2B key not set';
      renderStage(); renderChat(); renderRuns(); renderLearn();
    } catch (err) {
      if (err.data && err.data.localOnly) { toggle.remove(); panel.remove(); return; }
      state = null;
      panes.stage.textContent = '';
      panes.stage.appendChild(h('div', { class: 'cp-muted', text: 'Could not reach the Co-Producer API: ' + err.message }));
    }
  }

  // ---------- Chat ----------
  function renderChat() {
    const p = panes.chat; p.textContent = '';
    const msgs = h('div', { class: 'cp-msgs' });
    for (const m of messages) {
      msgs.appendChild(h('div', { class: 'cp-msg ' + (m.role === 'assistant' ? 'assistant' : 'user') },
        m.text,
        m.role === 'assistant' && m.provider ? h('span', { class: 'cp-provider', text: 'via ' + m.provider }) : null
      ));
    }
    const input = h('textarea', { class: 'cp-textarea', placeholder: 'Ask the co-producer… (Enter to send, Shift+Enter for a new line)', rows: '3' });
    const send = async (preset) => {
      const text = (preset !== undefined ? preset : input.value).trim();
      if (!text || chatPending) return;
      messages.push({ role: 'user', text, at: new Date().toISOString() });
      chatPending = true; chatError = '';
      renderChat();
      try {
        const r = await api('/api/co-producer/chat', { method: 'POST', body: JSON.stringify({ message: text }) });
        messages = r.messages || messages;
      } catch (err) {
        chatError = err.message;
      }
      chatPending = false;
      renderChat();
      body.scrollTop = body.scrollHeight;
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    p.appendChild(h('div', { class: 'cp-chips' },
      ...[['What’s next?', 'What is the next concrete step?'], ['Explain this stage', 'Explain the current stage and why it matters.'], ['Teach me the subject', 'Teach me one concept about Forward Deployed Engineers from the current scene in plain words.'], ['Self-learning checkpoint', 'Give me one self-learning checkpoint for this stage.']].map(([label, prompt]) =>
        h('button', { class: 'cp-chip', type: 'button', text: label, onclick: () => send(prompt) })
      )
    ));
    p.appendChild(msgs);
    p.appendChild(h('div', { class: 'cp-compose' }, input, h('div', { class: 'cp-row' },
      h('button', { class: 'cp-btn cp-primary', type: 'button', text: 'Send', disabled: chatPending, onclick: () => send() }),
      h('button', { class: 'cp-btn', type: 'button', text: '↻ Reload history', onclick: () => loadState(true) })
    ), h('div', { class: 'cp-status' + (chatError ? ' cp-bad' : ''), text: chatPending ? 'Thinking…' : chatError })));
  }
  function sendChat(text) { setTab('chat'); const ta = panes.chat.querySelector('textarea'); if (ta) ta.value = text; const btn = [...panes.chat.querySelectorAll('button')].find((b) => b.textContent === 'Send'); if (btn) btn.click(); }

  // ---------- Files ----------
  async function loadDir(path) {
    filePath = path || '';
    const p = panes.files; p.textContent = '';
    const pathInput = h('input', { class: 'cp-input cp-mono', value: filePath, placeholder: 'folder path, e.g. spec' });
    const status = h('div', { class: 'cp-status' });
    const list = h('div', { class: 'cp-list' });
    const refresh = async (dir) => {
      try {
        const r = await api('/api/co-producer/files?path=' + encodeURIComponent(dir || ''));
        filePath = r.path || '';
        pathInput.value = filePath;
        list.textContent = '';
        if (filePath) list.appendChild(h('button', { class: 'cp-entry', type: 'button', onclick: () => refresh(filePath.split('/').slice(0, -1).join('/')) }, h('span', { class: 'cp-name', text: '⬆️ ..' })));
        for (const e of r.entries) {
          list.appendChild(h('button', { class: 'cp-entry', type: 'button', onclick: () => (e.dir ? refresh(e.path) : openFile(e.path)) },
            h('span', { class: 'cp-name', text: (e.dir ? '📁 ' : '📄 ') + e.name }),
            h('span', { class: 'cp-size', text: e.dir ? 'dir' : fmtBytes(e.bytes) })
          ));
        }
        setStatus(status, `${r.entries.length} entries in ${filePath || '.'}`, 'ok');
      } catch (err) { setStatus(status, err.message, 'bad'); }
    };
    const editor = h('div');
    filesEditor = editor;
    p.appendChild(h('div', { class: 'cp-card' },
      h('div', { class: 'cp-row' }, pathInput,
        h('button', { class: 'cp-btn', type: 'button', text: 'Load', onclick: () => refresh(pathInput.value.trim()) }),
        h('button', { class: 'cp-btn', type: 'button', text: '➕ New', onclick: () => newFile(editor) })
      ), status, list
    ));
    p.appendChild(editor);
    refresh(filePath);
  }
  function newFile(editor) {
    const path = window.prompt('New file path (relative to repo root):');
    if (!path) return;
    currentFile = { path: path.trim(), exists: false };
    renderEditor(editor, '', path.trim());
  }
  async function openFile(path) {
    const editor = filesEditor || panes.files;
    try {
      const r = await api('/api/co-producer/file?path=' + encodeURIComponent(path));
      currentFile = { path: r.path, exists: true };
      renderEditor(editor, r.content, r.path);
    } catch (err) {
      editor.appendChild(h('div', { class: 'cp-status cp-bad', text: err.message }));
    }
  }
  function renderEditor(editor, content, path) {
    editor.textContent = '';
    const pathInput = h('input', { class: 'cp-input cp-mono', value: path, placeholder: 'file path' });
    const ta = h('textarea', { class: 'cp-textarea cp-mono', rows: '14', text: content });
    const status = h('div', { class: 'cp-status' });
    const save = async () => {
      const target = pathInput.value.trim();
      if (!target) return setStatus(status, 'path required', 'bad');
      setStatus(status, 'Saving…');
      try {
        let r;
        try {
          r = await api('/api/co-producer/file', { method: 'POST', body: JSON.stringify({ path: target, content: ta.value, confirm: false }) });
        } catch (err) {
          if (err.status === 409 && err.data && err.data.needsConfirm) {
            if (!window.confirm(`Overwrite existing file?\n\n${target}`)) return setStatus(status, 'Overwrite cancelled.', '');
            r = await api('/api/co-producer/file', { method: 'POST', body: JSON.stringify({ path: target, content: ta.value, confirm: true }) });
          } else throw err;
        }
        setStatus(status, `${r.created ? 'Created' : 'Saved'} ${r.path} (${fmtBytes(r.bytes)})`, 'ok');
        loadDir(filePath);
      } catch (err) { setStatus(status, err.message, 'bad'); }
    };
    const del = async () => {
      const target = pathInput.value.trim();
      if (!target) return;
      if (!window.confirm(`Delete this file permanently?\n\n${target}`)) return;
      try {
        await api('/api/co-producer/file', { method: 'DELETE', body: JSON.stringify({ path: target, confirm: true }) });
        setStatus(status, `Deleted ${target}`, 'ok');
        currentFile = null; editor.textContent = '';
        loadDir(filePath);
      } catch (err) { setStatus(status, err.message, 'bad'); }
    };
    editor.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '✏️ Editor' }),
      h('div', { class: 'cp-row', style: 'margin-bottom:6px' }, pathInput),
      ta,
      h('div', { class: 'cp-row', style: 'margin-top:6px' },
        h('button', { class: 'cp-btn cp-primary', type: 'button', text: '💾 Save', onclick: save }),
        h('button', { class: 'cp-btn cp-danger', type: 'button', text: '🗑️ Delete', onclick: del }),
        h('span', { class: 'cp-muted', text: 'Protected paths are blocked; overwrite/delete asks first.' })
      ), status
    ));
  }

  // ---------- Runs ----------
  async function refreshJobs() {
    try { const r = await api('/api/co-producer/jobs'); jobs = r.jobs || []; renderRuns(); } catch { /* ignore */ }
  }
  function renderRuns() {
    const p = panes.runs; p.textContent = '';
    const sb = (state && state.sandbox) || {};
    const sbStatus = h('div', { class: 'cp-status' });
    const act = async (action, extra) => {
      setStatus(sbStatus, action + '…');
      try {
        const r = await api('/api/co-producer/sandbox', { method: 'POST', body: JSON.stringify({ action, ...(extra || {}) }) });
        setStatus(sbStatus, `${action} ok${r.sandboxId ? ' · ' + r.sandboxId : ''}`, 'ok');
        await loadState(true);
      } catch (err) { setStatus(sbStatus, err.message, 'bad'); }
    };
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '☁️ E2B sandbox' }),
      h('div', { class: 'cp-muted', text: sb.sandboxId ? `ID: ${sb.sandboxId} · ${sb.running ? 'running' : 'not running'}` : 'No sandbox yet.' }),
      h('div', { class: 'cp-muted', text: `template: ${sb.template || 'fde-coproducer'} · CLI ${sb.cli ? 'ok' : 'unavailable'} · key ${sb.keySet ? 'set' : 'missing'}` }),
      h('div', { class: 'cp-row', style: 'margin-top:8px' },
        h('button', { class: 'cp-btn cp-primary', type: 'button', text: 'Create / ensure sandbox', onclick: () => act('create') }),
        h('button', { class: 'cp-btn', type: 'button', text: '▶️ Resume', onclick: () => act('resume') }),
        h('button', { class: 'cp-btn', type: 'button', text: '⏸️ Pause', onclick: () => act('pause') }),
        h('button', { class: 'cp-btn', type: 'button', text: '📸 Snapshot', onclick: () => act('snapshot') }),
        h('button', { class: 'cp-btn', type: 'button', text: '🔄 Status', onclick: () => loadState(true) })
      ), sbStatus,
      h('div', { class: 'cp-muted', text: 'Create keeps the sandbox paused on timeout and auto-resumes it. Agent keys come from the local server environment, never from the browser.' })
    ));
    const cmd = h('textarea', { class: 'cp-textarea cp-mono', rows: '2', placeholder: 'Command to run inside the E2B sandbox, e.g. git status' });
    const cwd = h('input', { class: 'cp-input cp-mono', value: '/home/user/forward-deployed-engineer', placeholder: 'working directory' });
    const runStatus = h('div', { class: 'cp-status' });
    const run = async () => {
      const c = cmd.value.trim(); if (!c) return;
      setStatus(runStatus, 'Running in E2B…');
      try {
        const r = await api('/api/co-producer/exec', { method: 'POST', body: JSON.stringify({ cmd: c, cwd: cwd.value.trim() }) });
        setStatus(runStatus, r.ok ? 'Done' : 'Command exited non-zero', r.ok ? 'ok' : 'bad');
        await refreshJobs();
      } catch (err) { setStatus(runStatus, err.message, 'bad'); }
    };
    cmd.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } });
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '▶️ Run in E2B' }),
      cwd, h('div', { style: 'height:6px' }), cmd,
      h('div', { class: 'cp-row', style: 'margin-top:6px' },
        h('button', { class: 'cp-btn cp-primary', type: 'button', text: 'Run command', onclick: run }),
        h('button', { class: 'cp-btn', type: 'button', text: '🔄 Refresh jobs', onclick: refreshJobs })
      ), runStatus
    ));
    if (jobs.length) {
      p.appendChild(h('div', { class: 'cp-card' },
        h('h3', { text: `🕘 Recent jobs (${jobs.length})` }),
        ...jobs.slice(0, 8).map((j) => h('div', { style: 'margin-bottom:8px' },
          h('div', { class: 'cp-muted', text: `${j.ok ? '✅' : '❌'} ${fmtTime(j.at)} · ${j.cwd || ''}` }),
          h('div', { class: 'cp-mono', style: 'font-size:11px', text: '$ ' + j.cmd }),
          h('div', { class: 'cp-output', text: [j.stdout, j.stderr].filter(Boolean).join('\n') || j.error || '(no output)' })
        ))
      ));
    }
  }

  // ---------- Learn ----------
  function renderLearn() {
    const p = panes.learn; p.textContent = '';
    const cps = (state && state.learn) || [];
    const groups = [
      { id: 'subject', title: '🎯 Subject · Forward Deployed Engineer', note: 'Learn the ideas in the video: what FDEs do, how they work, and why the role exists.' },
      { id: 'production', title: '🎬 Video production', note: 'Learn the production craft: research, script, previs, shoot, review, publish.' },
    ];
    const setTrack = (id) => { learnTrack = id; localStorage.setItem('dp_cp_learn_track', id); renderLearn(); };
    p.appendChild(h('div', { class: 'cp-card' },
      h('h3', { text: '🧠 Self-learning checkpoints' }),
      h('div', { class: 'cp-muted', text: 'Choose a track: the subject (Forward Deployed Engineer) or video production. Answers save with the project.' }),
      h('div', { class: 'cp-row', style: 'margin-top:8px;flex-wrap:wrap' },
        ...[['all', 'All'], ['subject', '🎯 Subject'], ['production', '🎬 Video production']].map(([id, label]) =>
          h('button', { class: 'cp-btn' + (learnTrack === id ? ' cp-primary' : ''), type: 'button', text: label, onclick: () => setTrack(id) })
        )
      )
    ));
    const shown = cps.filter((cp) => learnTrack === 'all' || (cp.track || 'production') === learnTrack);
    if (!shown.length) p.appendChild(h('div', { class: 'cp-muted', text: 'No checkpoints for this track yet.' }));
    for (const g of groups) {
      const list = shown.filter((cp) => (cp.track || 'production') === g.id);
      if (!list.length) continue;
      p.appendChild(h('div', { class: 'cp-muted', style: 'margin:12px 0 4px;font-weight:700', text: g.title }));
      p.appendChild(h('div', { class: 'cp-muted', style: 'margin-bottom:6px', text: g.note }));
      for (const cp of list) {
        const ta = h('textarea', { class: 'cp-textarea', rows: '3', placeholder: 'Your answer…', text: cp.answer || '' });
        const status = h('div', { class: 'cp-status' });
        const done = h('input', { type: 'checkbox' });
        done.checked = !!cp.done;
        const save = async () => {
          try {
            const r = await api('/api/co-producer/learn', { method: 'POST', body: JSON.stringify({ id: cp.id, answer: ta.value, done: done.checked }) });
            if (state) state.learn = r.checkpoints;
            cp.answer = ta.value; cp.done = done.checked;
            setStatus(status, 'Saved', 'ok');
          } catch (err) { setStatus(status, err.message, 'bad'); }
        };
        p.appendChild(h('div', { class: 'cp-card' },
          h('h3', { text: (cp.done ? '✅ ' : '⬜ ') + cp.question }),
          ta,
          h('div', { class: 'cp-row', style: 'margin-top:6px' },
            h('label', { class: 'cp-muted', style: 'display:flex;gap:5px;align-items:center' }, done, 'I can explain this'),
            h('button', { class: 'cp-btn cp-primary', type: 'button', text: '💾 Save answer', onclick: save })
          ), status
        ));
      }
    }
  }

  document.body.appendChild(toggle);
  document.body.appendChild(panel);
  // Probe without prompting for a token; on the public Fly site the API says localOnly and we disappear.
  fetch('/api/co-producer/state', { headers: { 'content-type': 'application/json' } })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.localOnly) { toggle.remove(); panel.remove(); return; }
      if (res.ok) {
        state = data; messages = data.messages || []; jobs = data.jobs || [];
        const where = data.config && data.config.cloud ? 'Fly' : 'local Mac';
        footDot.className = 'cp-dot ' + (data.sandbox && data.sandbox.running ? 'cp-on' : 'cp-off');
        footText.textContent = data.sandbox && data.sandbox.keySet ? `${where} · E2B ${data.sandbox.running ? 'running' : 'ready to start'}` : `${where} · E2B key not set`;
        renderStage(); renderChat(); renderRuns(); renderLearn();
        if (localStorage.getItem('dp_cp_open') === '1') openPanel();
      } else if (res.status === 401) {
        footDot.className = 'cp-dot cp-off';
        footText.textContent = 'token required';
        if (localStorage.getItem('dp_cp_open') === '1') openPanel();
      } else {
        toggle.remove(); panel.remove();
      }
    })
    .catch(() => { toggle.remove(); panel.remove(); });
})();
