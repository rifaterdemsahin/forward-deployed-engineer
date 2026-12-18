// Shared top menu with logical groups. Every page has <div id="nav"></div> and this fills it in.
(function () {
  // Menu layout 2 (v0.7.23, MASTER_SPEC §5): groups in production order, items by how often the creator used them
  // in the first video (most used first). Rarely used pages sit at the end of their group or in 📐 Spec & Ops.
  const groups = [
    {
      id: 'research',
      label: '🔎 Research & topic',
      items: [
        { href: '/research', label: '🔎 Research', key: 'research' },
        { href: '/questions', label: '❔ Questions', key: 'questions' },
        { href: '/inspiration', label: '💡 Script inspiration', key: 'inspiration' },
        { href: '/competitor', label: '🆚 Competitor', key: 'competitor' },
        { href: '/framework', label: '💎 Value Proposition', key: 'framework' },
      ],
    },
    {
      id: 'plan',
      label: '✍️ Plan & Script',
      items: [
        { href: 'https://reverse-response-marketing.fly.dev/', label: '🎯 Reverse response: what to shoot ↗', key: 'reverse-response', external: true },
        { href: '/script', label: '✍️ Script', key: 'script' },
        { href: '/script?view=play', label: '🎞️ Screenplay', key: 'screenplay' },
        { href: '/why', label: '❓ Why', key: 'why' },
        { href: '/shotlist', label: '🎥 Shotlist', key: 'shotlist' },
        { href: '/strategy', label: '✳️ Strategy', key: 'strategy' },
        { href: '/okr', label: '🎯 OKRs', key: 'okr' },
        { href: '/design', label: '🎨 Design', key: 'design' },
        { href: '/emojis', label: '😀 Emojis', key: 'emojis' },
        { href: '/canva', label: '📄 Canva', key: 'canva' },
        { href: '/about', label: '🏠 About', key: 'index' },
      ],
    },
    {
      id: 'previs',
      label: '🎥 Shoot & Previs',
      items: [
        { href: '/prompter', label: '🎙️ Prompter', key: 'prompter' },
        { href: '/production', label: '🎬 Production', key: 'production' },
        { href: '/studio', label: '🟩 Studio', key: 'studio' },
        { href: '/storyboard', label: '🎞️ Storyboard', key: 'storyboard' },
        { href: '/broll', label: '🎞️ B-roll', key: 'broll' },
        { href: '/previs', label: '🎬 Previs', key: 'previs' },
        { href: '/format', label: '🖼️ Format', key: 'format' },
        { href: '/avatar', label: '🧑‍🎤 Avatar', key: 'avatar' },
      ],
    },
    {
      id: 'video',
      label: '▶️ Video & Review',
      items: [
        { href: '/frames', label: '🖼️ Frames', key: 'frames' },
        { href: '/generations', label: '✨ Generations', key: 'generations' },
        { href: '/review', label: '📝 Review', key: 'review' },
        { href: '/render', label: '🎬 Render', key: 'render' },
        { href: '/player', label: '▶️ Player', key: 'player' },
        { href: '/critic', label: '🎭 Critic & EDL', key: 'critic' },
        { href: '/recommendations', label: '💡 Recommendations', key: 'recommendations' },
        { href: '/ai-studio-feedback', label: '🤖 AI Studio', key: 'ai-studio-feedback' },
      ],
    },
    {
      id: 'publish',
      label: '🚀 Publish',
      items: [
        { href: '/videos', label: '📺 YouTube Publish', key: 'videos' },
        { href: '/short', label: '📱 Short', key: 'short' },
        { href: '/pinned-comment', label: '📌 Pinned comment', key: 'pinned-comment' },
        { href: '/ads', label: '📣 YouTube Ads', key: 'ads' },
        { href: '/ads-runbook', label: '📘 Ad runbook', key: 'ads-runbook' },
        { href: '/retro', label: '🔁 Retro', key: 'retro' },
      ],
    },
    {
      id: 'spec',
      label: '📐 Spec & Ops',
      items: [
        { href: '/checkpoints', label: '🚦 Checkpoints', key: 'checkpoints' },
        { href: '/lessons', label: '🧠 Lessons', key: 'lessons' },
        { href: '/dependencies', label: '🕸️ Script dependencies', key: 'dependencies' },
        { href: '/spec-updates', label: '📜 Spec updates', key: 'spec-updates' },
        { href: '/spec', label: '📐 Master spec', key: 'spec' },
        { href: '/tools', label: '🧰 Tools', key: 'tools' },
        { href: '/prerequisites', label: '✅ Prerequisites', key: 'prerequisites' },
        { href: '/workflow', label: '🔄 Workflow', key: 'workflow' },
        { href: '/ux-audit', label: '🧭 UX & Business Audit', key: 'ux-audit' },
        { href: '/feedback', label: '🗨️ Feedback hub', key: 'feedback' },
        { href: '/changes', label: '🔀 Changes', key: 'changes' },
        { href: '/kanban', label: '🗂️ Kanban', key: 'kanban' },
        { href: '/menu', label: '🧭 Menu manager', key: 'menu' },
        { href: '/sanity', label: '🩺 Sanity', key: 'sanity' },
        { href: '/cost', label: '💸 Cost', key: 'cost' },
        { href: '/kokoro', label: '🔊 Kokoro guide & alerts', key: 'kokoro' },
        { href: '/skills', label: '🧩 Skills', key: 'skills' },
        { href: 'https://github.com/rifaterdemsahin/forward-deployed-engineer', label: '🐙 GitHub Repo ↗', key: 'github', external: true },
      ],
    },
  ];

  window.DUET_NAV = { groups };

  let page = document.body.dataset.page || 'index';
  if (page === 'script' && new URLSearchParams(location.search).get('view') === 'play') {
    page = 'screenplay';
  }
  const nav = document.getElementById('nav');
  if (!nav) return;

  const groupHtml = groups.map((g) => {
    const isActiveGroup = g.items.some((i) => i.key === page);
    const itemsHtml = g.items
      .map((l) => `<a href="${l.href}" data-key="${l.key}" class="${l.key === page ? 'active' : ''}"${l.external ? ' target="_blank" rel="noopener"' : ''}><span class="nav-label">${l.label}</span></a>`)
      .join('');
    return `
      <div class="nav-group" data-group="${g.id}">
        <button type="button" class="nav-drop-btn ${isActiveGroup ? 'active' : ''}" aria-expanded="false">${g.label} ▾</button>
        <div class="nav-menu">${itemsHtml}</div>
      </div>`;
  }).join('');

  nav.innerHTML = `
    <header class="nav"><div class="nav-inner">
      <a class="brand" href="/">🎬 🎬 Forward Deployed Engineer · video workspace</a>
      ${groupHtml}
      <a class="link" id="whereNowPill" href="/review" title="Jump to the marked current workflow page" style="border-color:var(--ok);color:var(--ok);font-size:12px">📍 Here: …</a>
      <button type="button" class="nav-drop-btn" id="markHereBtn" title="Mark this page as your current workflow step" style="border-color:var(--line);font-size:12px">📌 Mark current</button>
      <button type="button" class="nav-drop-btn" id="pdfExportBtn" title="Export this page as a PDF (print dialog → Save as PDF)" style="border-color:var(--line);font-size:12px">📄 Export PDF</button>
      <a class="link" href="https://www.youtube.com/watch?v=3fHMwRqD8Mo" target="_blank" rel="noopener">Source video ↗</a>
      <select id="themePicker" title="Switch workspace theme" aria-label="Workspace theme" style="width:auto;padding:4px 8px;font-size:12px;border-radius:8px;background:var(--panel);color:var(--text);border:1px solid var(--line);margin-left:auto">
        <option value="fde-midnight">🚀 FDE Midnight</option>
        <option value="studio-gold">🎬 Studio Gold</option>
        <option value="palantir-obsidian">🛰️ Palantir Obsidian</option>
        <option value="pilot-amber">🧪 Pilot Amber</option>
        <option value="daylight">🌅 Daylight</option>
      </select>
    </div></header>`;

  // ---------- 🎨 Per-video unique theme switcher (top-right) ----------
  (function mountThemePicker() {
    const KEY = 'duet-theme:' + (location.host || 'local');
    const saved = localStorage.getItem(KEY) || 'fde-midnight';
    document.documentElement.dataset.theme = saved;
    const sel = document.getElementById('themePicker');
    if (!sel) return;
    sel.value = saved;
    sel.addEventListener('change', () => {
      document.documentElement.dataset.theme = sel.value;
      localStorage.setItem(KEY, sel.value);
    });
  })();

  // ---------- 🧭 Production flow bar (spec §5.7, v0.7.23) ----------
  // Every page on the production path shows ← previous step · next step → and its related pages.
  // FLOW is one ordered chain and RELATED is a list of pairs; both are made two-way here, so a link
  // from A to B always has a link back from B to A. Change the chain or the pairs, never one page.
  (function mountFlowBar() {
    const FLOW = ['research', 'why', 'script', 'dependencies', 'prompter', 'shotlist', 'checkpoints', 'studio', 'production', 'frames', 'review', 'videos', 'short', 'pinned-comment', 'retro', 'lessons'];
    const RELATED = [
      ['research', 'inspiration'], ['research', 'questions'], ['research', 'competitor'],
      ['why', 'strategy'], ['why', 'checkpoints'], ['why', 'okr'],
      ['script', 'screenplay'], ['script', 'inspiration'], ['script', 'emojis'],
      ['dependencies', 'frames'], ['dependencies', 'spec'],
      ['prompter', 'production'], ['prompter', 'frames'], ['prompter', 'screenplay'],
      ['shotlist', 'broll'], ['shotlist', 'storyboard'], ['shotlist', 'frames'],
      ['checkpoints', 'production'], ['checkpoints', 'frames'], ['checkpoints', 'videos'], ['checkpoints', 'pinned-comment'], ['checkpoints', 'lessons'],
      ['studio', 'tools'], ['production', 'tools'], ['production', 'prerequisites'],
      ['frames', 'render'], ['frames', 'feedback'], ['review', 'render'], ['review', 'feedback'], ['review', 'critic'], ['review', 'recommendations'],
      ['videos', 'pinned-comment'], ['videos', 'ads'], ['ads', 'ads-runbook'], ['ads', 'retro'], ['retro', 'cost'],
      ['lessons', 'spec-updates'], ['spec-updates', 'spec'], ['spec-updates', 'changes'], ['spec', 'workflow'],
      ['ux-audit', 'workflow'], ['ux-audit', 'menu'], ['ux-audit', 'cost'],
      ['review', 'generations'], ['frames', 'generations'],
      ['tools', 'prerequisites'], ['prerequisites', 'kokoro'], ['feedback', 'changes'],
    ];
    const byKey = new Map(groups.flatMap((g) => g.items).filter((i) => !i.external).map((i) => [i.key, i]));
    const rel = new Map();
    for (const [a, b] of RELATED) { if (!rel.has(a)) rel.set(a, []); if (!rel.has(b)) rel.set(b, []); rel.get(a).push(b); rel.get(b).push(a); }
    const at = FLOW.indexOf(page);
    const related = [...new Set(rel.get(page) || [])].filter((k) => byKey.has(k) && (at < 0 || (k !== FLOW[at - 1] && k !== FLOW[at + 1])));
    if (at < 0 && !related.length) return;
    const link = (k, txt) => { const i = byKey.get(k); return i ? `<a href="${i.href}" data-key="${k}">${txt || i.label}</a>` : ''; };
    const bar = document.createElement('nav');
    bar.className = 'flow-bar';
    bar.setAttribute('aria-label', 'Production flow');
    bar.innerHTML = [
      at > 0 ? `<span class="flow-prev">← ${link(FLOW[at - 1])}</span>` : '',
      at >= 0 ? `<span class="flow-step" title="Step ${at + 1} of ${FLOW.length} on the production path">🧭 Step ${at + 1}/${FLOW.length}</span>` : '',
      at >= 0 && at < FLOW.length - 1 ? `<span class="flow-next">${link(FLOW[at + 1])} →</span>` : '',
      related.length ? `<span class="flow-rel">🔗 ${related.map((k) => link(k)).join(' · ')}</span>` : '',
    ].filter(Boolean).join('');
    nav.after(bar);
    window.DUET_FLOW = { FLOW, RELATED };
  })();

  // ---------- 📄 Export PDF (spec §5.1) ----------
  // Every page: the browser's print dialog → "Save as PDF", with the light print theme in site.css.
  // Menus, overlays and fixed popups are hidden; scroll panes expand; the file is named
  // "<page title> · <YYYY-MM-DD>". beforeprint/afterprint also cover Cmd/Ctrl+P.
  (function mountPdfExport() {
    let savedTitle = null;
    window.addEventListener('beforeprint', () => {
      document.body.classList.add('pdf-export');
      document.querySelectorAll('body *').forEach((el) => {
        if (el.closest('main') || el.closest('footer')) return;
        if (getComputedStyle(el).position === 'fixed') el.classList.add('pdf-hide');
      });
      savedTitle = document.title;
      document.title = `${document.title.replace(/\s*·\s*\d{4}-\d{2}-\d{2}$/, '')} · ${new Date().toISOString().slice(0, 10)}`;
    });
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('pdf-export');
      document.querySelectorAll('.pdf-hide').forEach((el) => el.classList.remove('pdf-hide'));
      if (savedTitle !== null) document.title = savedTitle;
    });
    const btn = document.getElementById('pdfExportBtn');
    if (btn) btn.addEventListener('click', () => { document.querySelectorAll('.nav-group.open').forEach((g) => g.classList.remove('open')); window.print(); });
  })();


  // ---- Left vertical menu (spec §5): the same groups, collapsible per group and as a whole. ----
  // State in localStorage: duet-side = open|closed (default open on wide screens), duet-side-groups = {id: true=open}.
  (function mountSideNav() {
    if (document.getElementById('sideNav')) return;
    let groupOpen = {};
    try { groupOpen = JSON.parse(localStorage.getItem('duet-side-groups') || '{}'); } catch { groupOpen = {}; }
    let menuStates = {};
    try {
      menuStates = JSON.parse(localStorage.getItem('duet-menu-states') || '{}');
      const legacyDone = JSON.parse(localStorage.getItem('duet-menu-done') || '{}');
      for (const [k, v] of Object.entries(legacyDone)) if (v && !menuStates[k]) menuStates[k] = 'done';
    } catch { menuStates = {}; }
    // Untouched pages default to 😴; visiting a page marks it 'doing' (⏳) unless already 'done' (✅).
    let autoTouched = false;
    if (page && !menuStates[page]) {
      menuStates[page] = 'doing';
      localStorage.setItem('duet-menu-states', JSON.stringify(menuStates));
      autoTouched = true;
    }
    window.__duetMenuStates = menuStates;
    const stateIcon = (st) => st === 'done' ? '✅' : st === 'doing' ? '⏳' : '😴';
    const nextState = (st) => !st ? 'doing' : st === 'doing' ? 'done' : '';
    const saved = localStorage.getItem('duet-side');
    const open = saved ? saved === 'open' : window.innerWidth >= 1200;
    const aside = document.createElement('aside');
    aside.id = 'sideNav';
    aside.setAttribute('aria-label', 'Workspace menu');
    aside.innerHTML = `<button type="button" class="side-toggle" title="Collapse or expand the side menu (\\)">☰</button>
      <nav class="side-body">${groups.map((g) => {
        const active = g.items.some((i) => i.key === page);
        const isOpen = g.id in groupOpen ? groupOpen[g.id] : active;
        return `<div class="side-group${isOpen ? ' open' : ''}${active ? ' active' : ''}" data-sgroup="${g.id}">
          <button type="button" class="side-head"><span class="side-head-lbl">${g.label}</span><span class="menu-progress" data-prog="${g.id}"><span class="menu-count">0/${g.items.length}</span><span class="menu-battery"><span class="menu-battery-fill"></span></span></span><span class="side-caret">▸</span></button>
          <div class="side-items">${g.items.map((l) => {
            const st = menuStates[l.key] || '';
            const hideBtn = l.key === 'menu' ? '' : `<button type="button" class="side-hide" data-hide-key="${l.key}" aria-label="Hide ${l.label}" title="Hide from menu (unhide anytime at bottom or on /menu)">👁️</button>`;
            return `<div class="side-item-row" data-key="${l.key}" draggable="true"><span class="side-drag" title="Drag to reorder in menu" aria-hidden="true">⠿</span><button type="button" class="side-state${st === 'done' ? ' done' : ''}" data-state-key="${l.key}" aria-label="Toggle status for ${l.label}" title="State: 😴 untouched → ⏳ in progress → ✅ done (click to cycle)">${stateIcon(st)}</button><a href="${l.href}" data-key="${l.key}" class="${l.key === page ? 'active' : ''}"${l.external ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a>${hideBtn}</div>`;
          }).join('')}</div>
        </div>`;
      }).join('')}<div class="side-save-msg" id="sideSaveMsg" aria-live="polite"></div><div class="side-footer" id="sideFooter"><button type="button" class="side-unhide" id="sideUnhideAll">👁️ Show hidden items (<span id="sideHiddenCount">0</span>)</button></div></nav>`;
    document.body.prepend(aside);

    function paintMenuProgress() {
      aside.querySelectorAll('.side-state').forEach((btn) => {
        const st = menuStates[btn.dataset.stateKey] || '';
        btn.textContent = stateIcon(st);
        btn.classList.toggle('done', st === 'done');
      });
      groups.forEach((g) => {
        const total = g.items.length;
        const doneCount = g.items.filter((i) => menuStates[i.key] === 'done').length;
        const pct = total ? Math.round((doneCount / total) * 100) : 0;
        const full = total > 0 && doneCount === total;
        aside.querySelectorAll(`.menu-progress[data-prog="${g.id}"]`).forEach((el) => {
          el.classList.toggle('full', full);
          el.title = `${doneCount} of ${total} completed (${pct}%)`;
          const cnt = el.querySelector('.menu-count');
          if (cnt) cnt.textContent = `${doneCount}/${total}`;
          const fill = el.querySelector('.menu-battery-fill');
          if (fill) fill.style.width = `${pct}%`;
        });
        const topBtn = nav.querySelector(`.nav-group[data-group="${g.id}"] .nav-drop-btn`);
        if (topBtn) {
          let prog = topBtn.querySelector('.menu-progress');
          if (!prog) {
            prog = document.createElement('span');
            prog.className = 'menu-progress';
            prog.innerHTML = `<span class="menu-count"></span><span class="menu-battery"><span class="menu-battery-fill"></span></span>`;
            topBtn.appendChild(prog);
          }
          prog.classList.toggle('full', full);
          prog.title = `${doneCount} of ${total} completed (${pct}%)`;
          prog.querySelector('.menu-count').textContent = `${doneCount}/${total}`;
          prog.querySelector('.menu-battery-fill').style.width = `${pct}%`;
        }
      });
    }
    window.paintDuetMenuProgress = paintMenuProgress;
    paintMenuProgress();

    function persistStates(note) {
      const doneMap = {};
      for (const [k, v] of Object.entries(menuStates)) if (v === 'done') doneMap[k] = true;
      localStorage.setItem('duet-menu-states', JSON.stringify(menuStates));
      localStorage.setItem('duet-menu-done', JSON.stringify(doneMap));
      fetch('/api/menu', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ states: menuStates, done: doneMap, note }),
      }).catch(() => {});
    }
    if (autoTouched) persistStates(`visited ${page}`);

    let hiddenSet = new Set();
    window.__duetHiddenSet = hiddenSet;

    aside.addEventListener('click', (e) => {
      const hideBtn = e.target.closest('.side-hide');
      if (hideBtn) {
        e.preventDefault();
        e.stopPropagation();
        const k = hideBtn.dataset.hideKey;
        if (k && k !== 'menu') {
          hiddenSet.add(k);
          const arr = [...hiddenSet];
          applyHidden(arr);
          fetch('/api/menu', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hidden: arr, note: `hide ${k}` }),
          }).catch(() => {});
        }
        return;
      }
      const unhideAll = e.target.closest('#sideUnhideAll');
      if (unhideAll) {
        e.preventDefault();
        hiddenSet.clear();
        applyHidden([]);
        fetch('/api/menu', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ hidden: [], note: 'unhide all from sidebar' }),
        }).catch(() => {});
        return;
      }
      const btn = e.target.closest('.side-state');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const k = btn.dataset.stateKey;
      const nxt = nextState(menuStates[k] || '');
      if (nxt) menuStates[k] = nxt;
      else delete menuStates[k];
      paintMenuProgress();
      persistStates(`toggle ${k} -> ${nxt || 'untouched'}`);
    });
    let dragRow = null;
    const clearDragMarks = () => {
      aside.querySelectorAll('.side-item-row').forEach((r) => r.classList.remove('drag-over-top', 'drag-over-bottom'));
    };
    const sideSaveMsg = document.getElementById('sideSaveMsg');
    let sideMsgTimer = null;
    function flashSideMsg(txt, persist = false) {
      if (!sideSaveMsg) return;
      clearTimeout(sideMsgTimer);
      sideSaveMsg.textContent = txt;
      sideSaveMsg.classList.toggle('show', Boolean(txt));
      if (!persist && txt) {
        sideMsgTimer = setTimeout(() => { sideSaveMsg.classList.remove('show'); }, 2200);
      }
    }
    function readSideOrder() {
      const order = {};
      aside.querySelectorAll('.side-group[data-sgroup]').forEach((gEl) => {
        const gid = gEl.dataset.sgroup;
        order[gid] = [...gEl.querySelectorAll('.side-item-row[data-key]')].map((r) => r.dataset.key).filter(Boolean);
      });
      return order;
    }

    aside.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.side-item-row');
      if (!row || e.target.closest('button')) { e.preventDefault(); return; }
      dragRow = row;
      row.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', row.dataset.key || '');
      }
    });
    aside.addEventListener('dragover', (e) => {
      if (!dragRow) return;
      const row = e.target.closest('.side-item-row');
      if (!row || row === dragRow || row.parentElement !== dragRow.parentElement) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      clearDragMarks();
      const rect = row.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      row.classList.add(before ? 'drag-over-top' : 'drag-over-bottom');
    });
    aside.addEventListener('dragleave', (e) => {
      const row = e.target.closest('.side-item-row');
      if (row && !row.contains(e.relatedTarget)) row.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    aside.addEventListener('drop', (e) => {
      if (!dragRow) return;
      const row = e.target.closest('.side-item-row');
      if (!row || row === dragRow || row.parentElement !== dragRow.parentElement) return;
      e.preventDefault();
      const rect = row.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      row.parentElement.insertBefore(dragRow, before ? row : row.nextSibling);
      clearDragMarks();
      const order = readSideOrder();
      if (window.applyDuetMenuOrder) window.applyDuetMenuOrder(order);
      window.dispatchEvent(new CustomEvent('duet-menu-order-changed', { detail: { order } }));
      const gid = dragRow.closest('.side-group')?.dataset.sgroup || '';
      const lbl = dragRow.querySelector('a')?.textContent?.trim() || dragRow.dataset.key;
      flashSideMsg('Saving order…', true);
      fetch('/api/menu', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ order, note: `drag-reordered ${lbl} in ${gid}` }),
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then(() => flashSideMsg('✓ Order saved'))
        .catch(() => flashSideMsg('⚠️ Could not save order'));
    });
    aside.addEventListener('dragend', () => {
      if (dragRow) dragRow.classList.remove('dragging');
      dragRow = null;
      clearDragMarks();
    });

    const setOpen = (v) => {
      document.body.classList.toggle('side-open', v);
      document.body.classList.toggle('side-closed', !v);
      localStorage.setItem('duet-side', v ? 'open' : 'closed');
    };
    setOpen(open);
    aside.querySelector('.side-toggle').onclick = () => setOpen(!document.body.classList.contains('side-open'));
    aside.querySelectorAll('.side-head').forEach((b) => {
      b.onclick = () => {
        const g = b.parentElement;
        g.classList.toggle('open');
        groupOpen[g.dataset.sgroup] = g.classList.contains('open');
        localStorage.setItem('duet-side-groups', JSON.stringify(groupOpen));
      };
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== '\\' || /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
      setOpen(!document.body.classList.contains('side-open'));
    });
  })();

  const allItems = groups.flatMap((g) => g.items);
  const currentMeta = allItems.find((i) => i.key === page) || { href: location.pathname, label: document.title.split('·')[0].trim() };

  // ---- ⭐ favorites: a pinned group in the top menu, saved with the menu state ----
  let favoriteKeys = ['frames'];
  const favByKey = new Map(allItems.filter((i) => !i.external).map((i) => [i.key, i]));
  function paintNavStars() {
    nav.querySelectorAll('.nav-menu a[data-key]').forEach((a) => {
      const key = a.dataset.key;
      let s = a.querySelector('.nav-star');
      if (!s) { s = document.createElement('span'); s.className = 'nav-star'; a.appendChild(s); }
      const on = favoriteKeys.includes(key);
      s.dataset.fav = key;
      s.textContent = on ? '⭐' : '☆';
      s.classList.toggle('on', on);
      s.title = on ? 'Remove from favorites' : 'Add to favorites';
      s.setAttribute('role', 'button');
      s.setAttribute('aria-label', s.title);
      s.tabIndex = 0;
    });
  }
  function paintFavGroup() {
    const inner = nav.querySelector('.nav-inner');
    let group = document.getElementById('navFavGroup');
    if (!group && inner) {
      group = document.createElement('div');
      group.className = 'nav-group';
      group.id = 'navFavGroup';
      group.dataset.group = 'favorites';
      group.innerHTML = '<button type="button" class="nav-drop-btn" aria-expanded="false">⭐ Favorites ▾</button><div class="nav-menu"></div>';
      inner.insertBefore(group, nav.querySelector('.nav-group'));
    }
    if (!group) return;
    const items = favoriteKeys.map((k) => favByKey.get(k)).filter(Boolean);
    group.style.display = items.length ? '' : 'none';
    group.querySelector('.nav-menu').innerHTML = items.map((it) => `<a href="${it.href}" data-key="${it.key}" class="${it.key === page ? 'active' : ''}"><span class="nav-label">${it.label}</span></a>`).join('');
    paintNavStars();
  }
  function applyFavorites(keys) {
    if (Array.isArray(keys)) favoriteKeys = [...new Set(keys.map(String).filter(Boolean))];
    paintFavGroup();
  }
  window.applyDuetFavorites = applyFavorites;
  window.paintNavStars = paintNavStars;
  paintFavGroup();

  async function toggleFavorite(key) {
    if (!key) return;
    const before = favoriteKeys.slice();
    favoriteKeys = favoriteKeys.includes(key) ? favoriteKeys.filter((k) => k !== key) : [...favoriteKeys, key];
    paintFavGroup();
    try {
      const res = await fetch('/api/menu', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ favorites: favoriteKeys }) });
      if (!res.ok) throw new Error('save failed');
      const m = await res.json();
      if (Array.isArray(m.favorites)) favoriteKeys = m.favorites;
      paintFavGroup();
    } catch {
      favoriteKeys = before;
      paintFavGroup();
    }
  }
  nav.addEventListener('click', (e) => {
    const star = e.target.closest('.nav-star');
    if (!star) return;
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(star.dataset.fav);
  });
  nav.addEventListener('keydown', (e) => {
    if (!e.target.classList || !e.target.classList.contains('nav-star')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleFavorite(e.target.dataset.fav); }
  });

  function applyCurrentPageUI(cp) {
    if (!cp || !cp.path) return;
    const pillEl = document.getElementById('whereNowPill');
    const markBtn = document.getElementById('markHereBtn');
    const herePath = location.pathname + (location.search === '?view=play' ? '?view=play' : '');
    const isHere = cp.path === herePath || (cp.path === location.pathname && !location.search);
    if (pillEl) {
      pillEl.href = cp.path;
      pillEl.textContent = `📍 Here: ${cp.label}`;
      pillEl.title = cp.note ? `${cp.label} — ${cp.note}` : `Current workflow page: ${cp.path}`;
    }
    if (markBtn) {
      markBtn.textContent = isHere ? '📍 Current step ✓' : '📌 Mark current';
      markBtn.style.borderColor = isHere ? 'var(--ok)' : 'var(--line)';
      markBtn.style.color = isHere ? 'var(--ok)' : 'var(--muted)';
    }
    nav.querySelectorAll('.nav-menu a').forEach((a) => {
      const href = a.getAttribute('href');
      const mark = a.querySelector('.nav-here');
      if (href === cp.path) {
        if (!mark) {
          const m = document.createElement('span');
          m.className = 'nav-here';
          m.textContent = '📍';
          a.appendChild(m);
        }
      } else if (mark) {
        mark.remove();
      }
    });
  }

  fetch('/api/current-page').then((r) => r.json()).then(applyCurrentPageUI).catch(() => {});

  document.getElementById('markHereBtn')?.addEventListener('click', async () => {
    const herePath = location.pathname + (location.search === '?view=play' ? '?view=play' : '');
    const payload = { path: herePath, label: currentMeta.label };
    try {
      const res = await fetch('/api/current-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) applyCurrentPageUI(await res.json());
    } catch {}
  });

  // Apply a saved menu order (set on /menu or via left-menu drag & drop). Unknown items keep their place at the end.
  function applyMenuOrder(order) {
    if (!order || typeof order !== 'object') return;
    groups.forEach((g) => {
      const hrefToKey = Object.fromEntries(g.items.map((i) => [i.href, i.key]));
      const saved = Array.isArray(order[g.id]) ? order[g.id] : [];
      // Top menu and the left side menu share one order.
      document.querySelectorAll(`.nav-group[data-group="${g.id}"] .nav-menu, #sideNav [data-sgroup="${g.id}"] .side-items`).forEach((container) => [...container.children]
        .map((node, idx) => {
          const a = node.matches('a') ? node : node.querySelector('a');
          const k = (node.dataset && node.dataset.key) || (a && a.dataset && a.dataset.key) || (a ? hrefToKey[a.getAttribute('href')] : '') || '';
          const i = k ? saved.indexOf(k) : -1;
          return { node, r: i === -1 ? saved.length + idx : i };
        })
        .sort((x, y) => x.r - y.r)
        .forEach(({ node }) => container.appendChild(node)));
    });
  }
  window.applyDuetMenuOrder = applyMenuOrder;
  // 👁 Page visibility (set on /menu): hidden pages leave both menus and the favorites; their URLs still work.
  // A group whose items are all hidden disappears too. The menu manager itself is never hidden.
  function applyHidden(keys) {
    const clean = (Array.isArray(keys) ? keys : []).filter((k) => k && k !== 'menu');
    const hide = new Set(clean);
    if (window.__duetHiddenSet) {
      window.__duetHiddenSet.clear();
      clean.forEach((k) => window.__duetHiddenSet.add(k));
    }
    const sideFooter = document.getElementById('sideFooter');
    const sideHiddenCount = document.getElementById('sideHiddenCount');
    if (sideFooter && sideHiddenCount) {
      sideHiddenCount.textContent = String(hide.size);
      sideFooter.classList.toggle('show', hide.size > 0);
    }
    document.querySelectorAll('#nav a[data-key], #sideNav a[data-key]').forEach((a) => {
      const target = a.closest('.side-item-row') || a;
      target.style.display = hide.has(a.dataset.key) ? 'none' : '';
    });
    groups.forEach((g) => {
      const allHidden = g.items.length > 0 && g.items.every((i) => hide.has(i.key));
      document.querySelectorAll(`.nav-group[data-group="${g.id}"], #sideNav [data-sgroup="${g.id}"]`).forEach((el) => { el.style.display = allHidden ? 'none' : ''; });
    });
  }
  window.applyDuetHidden = applyHidden;
  fetch('/api/menu').then((r) => r.json()).then((m) => {
    applyMenuOrder(m && m.order);
    applyFavorites(m && m.favorites);
    applyHidden(m && m.hidden);
    if (m && window.__duetMenuStates) {
      if (m.states && typeof m.states === 'object') Object.assign(window.__duetMenuStates, m.states);
      if (m.done && typeof m.done === 'object') {
        for (const [k, v] of Object.entries(m.done)) if (v && !window.__duetMenuStates[k]) window.__duetMenuStates[k] = 'done';
      }
      localStorage.setItem('duet-menu-states', JSON.stringify(window.__duetMenuStates));
      if (window.paintDuetMenuProgress) window.paintDuetMenuProgress();
    }
  }).catch(() => applyFavorites(['frames']));

  // Completion percentages (page readiness) from critic.js on the group buttons and items.
  function applyMenuScores(pages) {
    if (!Array.isArray(pages) || !pages.length) return;
    const byKey = new Map(pages.map((p) => [p.key, p]));
    const pct = (n) => `${Math.round(n)}%`;
    groups.forEach((g) => {
      let sum = 0;
      let count = 0;
      g.items.forEach((it) => {
        const p = byKey.get(it.key);
        const a = nav.querySelector(`.nav-group[data-group="${g.id}"] .nav-menu a[data-key="${it.key}"]`);
        if (!p || !a) return;
        sum += Number(p.score) || 0;
        count += 1;
        let s = a.querySelector('.nav-score');
        if (!s) {
          s = document.createElement('span');
          s.className = 'nav-score';
          a.appendChild(s);
        }
        s.textContent = pct(p.score);
        s.title = `${p.readiness || ''} · ${p.score}/100 — ${p.next || ''}`.trim();
      });
      const btn = nav.querySelector(`.nav-group[data-group="${g.id}"] .nav-drop-btn`);
      if (btn && count) {
        let s = btn.querySelector('.nav-score');
        if (!s) {
          s = document.createElement('span');
          s.className = 'nav-score';
          btn.appendChild(s);
        }
        s.textContent = pct(sum / count);
        s.title = `Average completion of ${count} pages in this group`;
      }
    });
  }
  window.applyDuetMenuScores = applyMenuScores;
  if (window.DUET_CRITIC_PAGES) applyMenuScores(window.DUET_CRITIC_PAGES);
  window.addEventListener('duet-critic-ready', (e) => applyMenuScores(e.detail && e.detail.pages));


  nav.querySelectorAll('.nav-drop-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrap = btn.closest('.nav-group');
      const wasOpen = wrap.classList.contains('open');
      nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
      if (!wasOpen) wrap.classList.add('open');
    });
  });
  document.addEventListener('click', () => {
    nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
  });

  // Feedback badge on the OKRs menu item: count of items with collected feedback.
  window.refreshNavBadge = function () {
    const link = nav.querySelector('a[href="/okr"]');
    if (!link) return;
    let notes = {};
    try { notes = JSON.parse(localStorage.getItem('dp-okr-notes-v2') || '{}'); } catch (e) {}
    const items = Object.values(notes.items || {}).filter((v) => v && v.trim()).length;
    const general = notes.general && notes.general.trim() ? 1 : 0;
    const total = items + general;
    link.innerHTML = '🎯 OKRs' + (total ? ` <span style="background:#22c55e;color:#06210f;border-radius:999px;padding:0 7px;font-size:12px;font-weight:800">✓ ${total}</span>` : '');
    if (window.paintNavStars) window.paintNavStars();
  };
  window.refreshNavBadge();

  const pill = (text, title) => `<span title="${title}" style="margin-left:6px;background:var(--brand);color:#111;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:800;white-space:nowrap">${text}</span>`;
  fetch('/api/scripts?doc=ours').then((r) => r.json()).then((s) => {
    const latest = (s.versions || []).slice(-1)[0];
    const b = nav.querySelector('.brand');
    if (b && latest) b.insertAdjacentHTML('beforeend', pill('Script ' + latest.label.split(' ')[0], latest.label));
  }).catch(() => {});
  fetch('/healthz').then((r) => r.json()).then((d) => {
    const b = nav.querySelector('.brand');
    if (b && d.version) b.insertAdjacentHTML('beforeend', pill('App v' + d.version, 'App version'));
    window.APP_VERSION = d.version;
    document.querySelectorAll('[data-app-version]').forEach((el) => { el.textContent = 'v' + d.version; });
  }).catch(() => {});

  // ---- footer: app version + last deployment (from the persisted deploy stamp) ----
  (function mountFootMeta() {
    let foot = document.querySelector('footer');
    if (!foot) { foot = document.createElement('footer'); document.body.appendChild(foot); }
    let meta = foot.querySelector('.foot-meta');
    if (!meta) { meta = document.createElement('span'); meta.className = 'foot-meta'; foot.appendChild(meta); }
    const v0 = document.querySelector('meta[name="app-version"]')?.content || '';
    if (v0) meta.textContent = `App v${v0}`;
    // 🌐 The hosted (Fly.io) link for this page, on every page (the focus view adds the local link too).
    if (!foot.querySelector('.foot-link')) {
      const FLY = 'https://forward-deployed-engineer.fly.dev';
      const here = location.pathname + location.search;
      const link = document.createElement('span');
      link.className = 'foot-link';
      link.innerHTML = ` · 🌐 <a href="${FLY}${here}" target="_blank" rel="noopener">${FLY.replace(/^https:\/\//, '')}${here}</a>`;
      foot.appendChild(link);
    }
    fetch('/api/version', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const local = d.fly === false || d.host === 'localhost';
      const when = d.deployedAt ? new Date(d.deployedAt) : null;
      const stamp = when ? when.toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      const parts = [`App v${d.version || v0}`];
      if (local) parts.push('local server');
      else if (stamp) parts.push(`deployed ${stamp}`);
      if (!local && d.machine && d.machine !== 'local') parts.push(`machine ${String(d.machine).slice(-6)}`);
      // "Deployed 14 minutes ago" (MASTER_SPEC §5.1 footer), refreshed every minute.
      const ago = () => {
        const m = Math.max(0, Math.round((Date.now() - when.getTime()) / 60000));
        if (m < 1) return 'just now';
        if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
        const h = Math.floor(m / 60);
        if (h < 24) return `${h} hour${h === 1 ? '' : 's'}${m % 60 ? ` ${m % 60} min` : ''} ago`;
        const dd = Math.floor(h / 24); return `${dd} day${dd === 1 ? '' : 's'} ago`;
      };
      const paint = () => { meta.textContent = parts.join(' · ') + (!local && when ? ` : Deployed ${ago()}` : ''); };
      paint(); if (!local && when) setInterval(paint, 60000);
      meta.title = [`App v${d.version}`, `last deployment ${d.deployedAt || 'unknown'}`, d.machine ? `machine ${d.machine}` : '', d.host || ''].filter(Boolean).join(' · ');
    }).catch(() => {});
  })();

  if (!document.querySelector('script[src*="/assets/bell.js"]')) {
    const bs = document.createElement('script');
    bs.src = '/assets/bell.js?v=' + (document.querySelector('meta[name="app-version"]')?.content || '');
    document.body.appendChild(bs);
  }

  if (!document.querySelector('script[src*="/assets/critic.js"]')) {
    const cs = document.createElement('script');
    cs.src = '/assets/critic.js';
    document.body.appendChild(cs);
  }

  if (!document.querySelector('script[src*="/assets/feedback.js"]')) {
    const fs = document.createElement('script');
    fs.src = '/assets/feedback.js?v=' + (document.querySelector('meta[name="app-version"]')?.content || '');
    document.body.appendChild(fs);
  }

  if (!document.querySelector('script[src*="/assets/kokoro.js"]')) {
    const ks = document.createElement('script');
    ks.src = '/assets/kokoro.js?v=' + (document.querySelector('meta[name="app-version"]')?.content || '');
    document.body.appendChild(ks);
  }
})();
