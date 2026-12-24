// Shared top menu with logical groups. Every page has <div id="nav"></div> and this fills it in.
(function () {
  // Menu layout 2 (v0.7.23, MASTER_SPEC §5): groups in production order, items by how often the creator used them
  // in the first video (most used first). Rarely used pages sit at the end of their group or in 📐 Spec & Ops.
  const PHASES = {
    preprod: { label: 'Pre-prod', badge: 'PRE', emoji: '📝' },
    prod: { label: 'Prod', badge: 'PROD', emoji: '🎥' },
    postprod: { label: 'Post-prod', badge: 'POST', emoji: '✂️' },
    ops: { label: 'Ops', badge: 'OPS', emoji: '🛠️' },
  };
  const groups = [
    {
      id: 'research',
      phase: 'preprod',
      label: '🔎 Research & topic',
      items: [
        { href: '/research', label: '🔎 Research', key: 'research' },
        { href: '/questions', label: '❔ Questions', key: 'questions' },
        { href: '/inspiration', label: '💡 Inspiration', key: 'inspiration' },
        { href: '/competitor', label: '🆚 Competitor', key: 'competitor' },
        { href: '/framework', label: '💎 Value Proposition', key: 'framework' },
        { href: '/artifacts', label: '🖼️ Artifact images', key: 'artifacts' },
        { href: 'https://google-images-slideshow.fly.dev/', label: '🖼️ Google Images slideshow ↗', key: 'images-slideshow', external: true },
      ],
    },
    {
      id: 'plan',
      phase: 'preprod',
      label: '✍️ Plan & Script',
      items: [
        { href: 'https://reverse-response-marketing.fly.dev/', label: '🎯 Reverse response: what to shoot ↗', key: 'reverse-response', external: true },
        { href: '/script', label: '✍️ Script', key: 'script' },
        { href: '/script?view=play', label: '🎞️ Screenplay', key: 'screenplay' },
        { href: '/why', label: '❓ Why', key: 'why' },
        { href: '/character', label: '🧑‍💼 Character', key: 'character' },
        { href: '/core-message', label: '✈️ Core message', key: 'core-message' },
        { href: '/shotlist', label: '🎥 Shotlist', key: 'shotlist' },
        { href: '/strategy', label: '✳️ Strategy', key: 'strategy' },
        { href: '/sponsors', label: '🤝 Sponsors', key: 'sponsors' },
        { href: '/okr', label: '🎯 OKRs', key: 'okr' },
        { href: '/design', label: '🎨 Design', key: 'design' },
        { href: '/canva', label: '📄 Canva', key: 'canva' },
        { href: '/about', label: '🏠 About', key: 'index' },
      ],
    },
    {
      id: 'previs',
      phase: 'prod',
      label: '🎥 Shoot & Previs',
      items: [
        { href: '/prompter', label: '🎙️ Prompter', key: 'prompter' },
        { href: '/production', label: '🎬 Production', key: 'production' },
        { href: '/studio', label: '🟩 Studio', key: 'studio' },
        { href: '/storyboard', label: '🎞️ Storyboard', key: 'storyboard' },
        { href: '/broll', label: '🎞️ B-roll', key: 'broll' },
        { href: '/previs', label: '🎬 Previs', key: 'previs' },
        { href: '/format', label: '🖼️ Format', key: 'format' },
        { href: '/graphics', label: '🖌️ Graphics fit', key: 'graphics' },
        { href: '/animations', label: '💫 Animations', key: 'animations' },
        { href: '/lower-thirds', label: '🏷️ Lower thirds', key: 'lower-thirds' },
        { href: '/qrcodes', label: '📱 QR codes', key: 'qrcodes' },
        { href: '/sound', label: '🎵 Sound & music', key: 'sound' },
        { href: '/media', label: '📼 Media', key: 'media' },
        { href: '/emojis', label: '😀 Emojis', key: 'emojis' },
        { href: '/avatar', label: '🧑‍🎤 Avatar', key: 'avatar' },
        { href: '/side-actors', label: '🗣️ Side actors', key: 'side-actors' },
        { href: '/voice-clone', label: '🗣️ Voice clone', key: 'voice-clone' },
        { href: '/screencaptures', label: '🖥️ Screen captures', key: 'screencaptures' },
      ],
    },
    {
      id: 'video',
      phase: 'postprod',
      label: '▶️ Video & Review',
      items: [
        { href: '/frames', label: '🖼️ Frames', key: 'frames' },
        { href: '/generations', label: '✨ Generations', key: 'generations' },
        { href: '/review', label: '📝 Review', key: 'review' },
        { href: '/master-assets', label: '🎬 Master asset review', key: 'master-assets' },
        { href: '/render', label: '🎬 Render', key: 'render' },
        { href: '/player', label: '▶️ Player', key: 'player' },
        { href: '/critic', label: '🎭 Critic & EDL', key: 'critic' },
        { href: '/recommendations', label: '💡 Recommendations', key: 'recommendations' },
        { href: '/ai-studio-feedback', label: '🤖 AI Studio', key: 'ai-studio-feedback' },
      ],
    },
    {
      id: 'publish',
      phase: 'postprod',
      label: '🚀 Publish',
      items: [
        { href: '/videos', label: '📺 YouTube Publish', key: 'videos' },
        { href: '/subtitles', label: '🌐 Subtitles', key: 'subtitles' },
        { href: '/multilang', label: '🌍 Multi-lang video', key: 'multilang' },
        { href: '/short', label: '📱 Short', key: 'short' },
        { href: '/pinned-comment', label: '📌 Pinned comment', key: 'pinned-comment' },
        { href: '/ads', label: '📣 YouTube Ads', key: 'ads' },
        { href: '/ads-runbook', label: '📘 Ad runbook', key: 'ads-runbook' },
        { href: '/retro', label: '🔁 Retro', key: 'retro' },
      ],
    },
    {
      id: 'producer',
      phase: 'ops',
      label: '🎛️ Producer Controls',
      items: [
        { href: '/workflow', label: '🔄 Workflow', key: 'workflow' },
        { href: '/checkpoints', label: '🚦 Checkpoints', key: 'checkpoints' },
        { href: '/sanity', label: '🩺 Sanity', key: 'sanity' },
        { href: '/cost', label: '💸 Cost', key: 'cost' },
        { href: '/feedback', label: '🗨️ Feedback hub', key: 'feedback' },
        { href: '/slideshow', label: '▶ Slideshow', key: 'slideshow' },
        { href: '/ux-audit', label: '🧭 UX & Business Audit', key: 'ux-audit' },
        { href: '/maturity', label: '📶 Maturity matrix', key: 'maturity' },
        { href: '/risks', label: '⚠️ Risks', key: 'risks' },
        { href: '/kanban', label: '🗂️ Kanban', key: 'kanban' },
        { href: '/menu', label: '🧭 Menu manager', key: 'menu' },
        { href: '/changes', label: '🔀 Changes', key: 'changes' },
      ],
    },
    {
      id: 'setup',
      phase: 'ops',
      label: '📚 Setup & Reference',
      items: [
        { href: '/lessons', label: '🧠 Lessons', key: 'lessons' },
        { href: '/dependencies', label: '🕸️ Script dependencies', key: 'dependencies' },
        { href: '/spec-updates', label: '📜 Spec updates', key: 'spec-updates' },
        { href: '/spec', label: '📐 Master spec', key: 'spec' },
        { href: '/tools', label: '🧰 Tools', key: 'tools' },
        { href: '/prerequisites', label: '✅ Prerequisites', key: 'prerequisites' },
        { href: '/kokoro', label: '🔊 Kokoro guide & alerts', key: 'kokoro' },
        { href: '/coproducer', label: '🤝 Co-Producer setup & tests', key: 'coproducer' },
        { href: '/skills', label: '🧩 Skills', key: 'skills' },
        { href: 'https://github.com/rifaterdemsahin/forward-deployed-engineer', label: '🐙 GitHub Repo ↗', key: 'github', external: true },
      ],
    },
  ];

  window.DUET_NAV = { groups };
  if (document.body.dataset.page === "slideshow") return;

  // ---- Ⓞ Optional pages (spec §16.11, v0.7.92): a badge in both menus and on the page itself ----
  // The list comes from GET /api/optional-pages (server OPTIONAL_PAGES); this copy only avoids a flash before it loads.
  const optionalKeys = new Set(['avatar', 'studio', 'short', 'canva', 'animatic-render', 'ads', 'ads-runbook', 'previs', 'broll', 'graphics', 'animations', 'lower-thirds', 'sound', 'side-actors', 'screencaptures', 'emojis', 'generations', 'ai-studio-feedback', 'competitor', 'prompter', 'kokoro', 'sponsors', 'multilang', 'qrcodes']);
  const optBadge = (k) => (optionalKeys.has(k) ? '<span class="opt-badge" title="Optional page: not every video needs it. Use or skip it per video on /menu.">O</span>' : '');
  function paintOptional(skipped) {
    document.querySelectorAll('#nav .nav-menu a[data-key], #sideNav .side-item-row > a[data-key]').forEach((a) => {
      const want = optionalKeys.has(a.dataset.key);
      const has = a.querySelector('.opt-badge');
      if (want && !has) a.insertAdjacentHTML('beforeend', optBadge(a.dataset.key));
      if (!want && has) has.remove();
    });
    const h1 = document.querySelector('main h1');
    const old = document.getElementById('optBanner');
    if (!optionalKeys.has(page) || !h1) { if (old) old.remove(); return; }
    const used = !(skipped || {})[page];
    const html = `<div id="optBanner" class="opt-banner"><span class="opt-badge big">O</span><span><b>Optional page.</b> Not every video needs it. ${used ? 'This video uses it.' : 'Skipped for this video: it is hidden from the menu.'}</span><button type="button" class="btn" id="optToggle">${used ? '⏭️ Skip it for this video' : '✅ Use it in this video'}</button><a class="stat" href="/menu#optionalPages">All optional pages</a></div>`;
    if (old) old.outerHTML = html; else h1.insertAdjacentHTML('afterend', html);
    document.getElementById('optToggle').addEventListener('click', async (e) => {
      e.target.disabled = true;
      const r = await fetch('/api/optional-pages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: page, used: !used }) }).catch(() => null);
      const out = r && r.ok ? await r.json() : null;
      if (out) paintOptional(out.skipped); else e.target.disabled = false;
    });
  }
  fetch('/api/optional-pages', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
    if (Array.isArray(d.pages)) { optionalKeys.clear(); d.pages.forEach((p) => optionalKeys.add(p.key)); }
    paintOptional(d.skipped || {});
  }).catch(() => paintOptional({}));
  window.DuetOptional = { keys: optionalKeys, paint: paintOptional };

  let page = document.body.dataset.page || 'index';
  if (page === 'script' && new URLSearchParams(location.search).get('view') === 'play') {
    page = 'screenplay';
  }
  const nav = document.getElementById('nav');
  if (!nav) return;

  const groupHtml = groups.map((g) => {
    const isActiveGroup = g.items.some((i) => i.key === page);
    const ph = PHASES[g.phase] || null;
    const phBadge = ph ? `<span class="phase-tag phase-${g.phase}" title="Production phase: ${ph.label}">${ph.badge}</span>` : '';
    const itemsHtml = g.items
      .map((l) => `<a href="${l.href}" data-key="${l.key}" class="${l.key === page ? 'active' : ''}"${l.external ? ' target="_blank" rel="noopener"' : ''}><span class="nav-label">${l.label}</span>${optBadge(l.key)}</a>`)
      .join('');
    return `
      <div class="nav-group" data-group="${g.id}" data-phase="${g.phase || ''}">
        <button type="button" class="nav-drop-btn ${isActiveGroup ? 'active' : ''}" aria-expanded="false">${phBadge}${g.label} ▾</button>
        <div class="nav-menu">${itemsHtml}</div>
      </div>`;
  }).join('');

  nav.innerHTML = `
    <header class="nav"><div class="nav-inner">
      <a class="brand" href="/">🎬 🎬 Forward Deployed Engineer · video workspace</a>
      ${groupHtml}
      <button type="button" class="nav-drop-btn" id="navSearchBtn" title="Search every page (/ or Ctrl+K)" aria-label="Search pages" style="border-color:var(--line);font-size:12px">🔍 Search</button>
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
      ['artifacts', 'research'], ['artifacts', 'shotlist'],
      ['why', 'strategy'], ['why', 'checkpoints'], ['why', 'okr'], ['why', 'character'], ['character', 'core-message'], ['core-message', 'script'], ['core-message', 'framework'], ['sponsors', 'strategy'], ['sponsors', 'core-message'], ['sponsors', 'cost'],
      ['script', 'screenplay'], ['script', 'inspiration'], ['script', 'emojis'], ['graphics', 'emojis'], ['graphics', 'storyboard'], ['graphics', 'shotlist'], ['animations', 'graphics'], ['animations', 'frames'], ['animations', 'emojis'], ['lower-thirds', 'animations'], ['lower-thirds', 'script'], ['lower-thirds', 'shotlist'], ['sound', 'lower-thirds'], ['sound', 'animations'], ['sound', 'script'], ['media', 'script'], ['media', 'broll'], ['media', 'artifacts'], ['side-actors', 'script'], ['side-actors', 'previs'], ['screencaptures', 'script'], ['screencaptures', 'shotlist'], ['screencaptures', 'media'],
      ['voice-clone', 'tools'], ['voice-clone', 'production'], ['voice-clone', 'cost'], ['design', 'script'], ['design', 'storyboard'],
      ['dependencies', 'frames'], ['dependencies', 'spec'],
      ['prompter', 'production'], ['prompter', 'frames'], ['prompter', 'screenplay'],
      ['shotlist', 'broll'], ['shotlist', 'storyboard'], ['shotlist', 'frames'],
      ['checkpoints', 'production'], ['checkpoints', 'frames'], ['checkpoints', 'videos'], ['checkpoints', 'pinned-comment'], ['checkpoints', 'lessons'],
      ['studio', 'tools'], ['production', 'tools'], ['production', 'prerequisites'],
      ['frames', 'render'], ['frames', 'feedback'], ['review', 'render'], ['review', 'feedback'], ['review', 'critic'], ['review', 'recommendations'], ['master-assets', 'review'], ['master-assets', 'frames'], ['master-assets', 'render'],
      ['videos', 'pinned-comment'], ['videos', 'ads'], ['ads', 'ads-runbook'], ['ads', 'retro'], ['retro', 'cost'],
      ['subtitles', 'videos'], ['subtitles', 'frames'], ['subtitles', 'kokoro'], ['subtitles', 'multilang'],
      ['multilang', 'videos'], ['multilang', 'kokoro'], ['multilang', 'voice-clone'], ['multilang', 'sound'],
      ['qrcodes', 'script'], ['qrcodes', 'lower-thirds'], ['qrcodes', 'frames'], ['qrcodes', 'videos'], ['qrcodes', 'pinned-comment'],
      ['lessons', 'spec-updates'], ['spec-updates', 'spec'], ['spec-updates', 'changes'], ['spec', 'workflow'],
      ['ux-audit', 'workflow'], ['ux-audit', 'menu'], ['ux-audit', 'cost'], ['maturity', 'ux-audit'], ['maturity', 'retro'], ['maturity', 'coproducer'], ['risks', 'maturity'], ['risks', 'kanban'], ['risks', 'lessons'],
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

  // ---------- ℹ️ Page dependency tooltip on EVERY page (spec §16.10 producer note) ----------
  // Names the pages this page depends on and what must happen before you can move on to it,
  // plus the pages it unlocks. Shown as a hover tooltip and an expandable details panel.
  (function mountPageHelp() {
    const HELP = window.DUET_HELP = {
      index: { needs: 'Nothing — this is the workspace front door.', before: 'Start by reading the Business Health card and current workflow stage.', unlocks: '/workflow, /research, /why' },
      research: { needs: '/why topic decision and the source list.', before: 'Re-check every fact and tick ✅ Verified today on /research.', unlocks: '/competitor, /inspiration, /framework, /script' },
      questions: { needs: '/script latest version and /research facts.', before: 'Answer the open viewer questions before locking the script.', unlocks: '/script, /why' },
      inspiration: { needs: '/research and /competitor attention map.', before: 'Analyse topic, spirit, visual style, talking style and animations, then save beat notes and the general direction on /inspiration.', unlocks: '/script, /competitor' },
      competitor: { needs: '/script latest version and competitor-attention.json.', before: 'Make sure D1–D7 each have a live counter-line in the script.', unlocks: '/script, /why' },
      artifacts: { needs: 'Images you collect while researching (screenshots, diagrams, slides).', before: 'Give each image a title and note; check it says ☁️ In Azure.', unlocks: '/research, /notes, /shotlist' },
      framework: { needs: '/research audience evidence.', before: 'Pick a viewer type and carry it into /why and /ads.', unlocks: '/why, /ads' },
      script: { needs: '/research, /why planned score ≥ 80, /strategy approval and delivery length.', before: 'Resolve [CONFIRM]/[PROOF] markers and save a named version.', unlocks: '/screenplay, /shotlist, /storyboard, /dependencies, /prompter, /broll, /previs' },
      screenplay: { needs: 'Latest /script version and server-saved script notes.', before: 'Read it once and save screenplay/rehearsal notes.', unlocks: '/prompter, /shotlist, /storyboard' },
      why: { needs: '/framework audience, /research facts and /competitor gaps.', before: 'Score the planned column to 80+ before locking the script.', unlocks: '/script, /strategy, /okr, /retro' },
      character: { needs: '/why, /research and the creator\'s public CV and LinkedIn.', before: 'Check the roles, skills and talking style against the public CV/LinkedIn, then save your edits.', unlocks: '/script, /core-message, /prompter' },
      sponsors: { needs: 'The topic from /why and /core-message, the latest /script scenes.', before: 'Score the sponsor ideas, try the tools, shortlist the ones that fit and fill every [CONFIRM].', unlocks: 'the sponsor read in /script, /cost, the disclosure on upload' },
      'core-message': { needs: '/character, /why and /framework.', before: 'Agree the one-sentence message, shortest line and slogan, then carry them into the script.', unlocks: '/script, /why, /strategy' },
      shotlist: { needs: 'Latest /script scenes and public/data/shotlist.json references.', before: 'Mark shots and save reference picks/notes on /shotlist.', unlocks: '/broll, /storyboard, /previs, /frames' },
      strategy: { needs: '/why rationale and /framework audience.', before: 'Approve every strategy item and choose the delivery length/format.', unlocks: '/script, /okr, /workflow' },
      okr: { needs: '/why goals and /strategy.', before: 'Save ticks, round counts and notes on /okr.', unlocks: '/workflow, /retro' },
      design: { needs: 'Latest /script scene count and the chosen theme.', before: 'Plan the abstract novel twist, jokes, interrupts and surprise ending; confirm swatches match the theme.', unlocks: '/script, /storyboard, /format, /canva' },
      media: { needs: 'The latest /script (its scenes and lines) and, for Azure copies, the AZURE_ARTIFACTS_SAS_URL Fly secret.', before: 'Upload the files, then link each one to the scenes or lines it belongs to.', unlocks: 'the shot list, /frames, the edit' },
      'lower-thirds': { needs: 'The latest /script, /research for names and sources, the 🏷️ style on /animations.', before: 'Select the strips to use, edit the words, fill every [CONFIRM].', unlocks: 'the animation plan, /frames, /render' },
      'master-assets': { needs: 'The local master video and the ./sources/ clips.', before: 'Seek each segment, write Keep or Cut feedback and copy the prompt.', unlocks: '/review, /render, /frames' },
      sound: { needs: 'The latest /script; the sound recipes in tools/render/mix-audio.mjs.', before: 'Listen, give your own fit score and select the music beds and effects to use.', unlocks: 'the audio mix, /render' },
      animations: { needs: 'Draft SVGs from /graphics and the latest /script.', before: 'Pick styles, then select an animation for each graphic.', unlocks: 'the animation plan, /frames, /render' },
      graphics: { needs: 'Latest /script, the shot list and /emojis.', before: 'Pick use / try / skip for each graphic type; fix any red cue.', unlocks: '/storyboard, /frames, the animation plan' },
      emojis: { needs: 'Latest /script, animation plan and menu labels.', before: 'Agree one concept = one emoji and fix clashes.', unlocks: '/storyboard, /canva, /format' },
      canva: { needs: '/design, /emojis and the latest script.', before: 'Import the Canva PDF and write per-scene direction.', unlocks: '/storyboard, /frames, /videos' },
      prompter: { needs: 'Latest named /script version.', before: 'Set the wpm to match the voice-over pace.', unlocks: '/production, /frames, /shotlist' },
      production: { needs: '/shotlist, /prompter and the shoot-day plan.', before: 'Record day details, gear checks and takes on /production.', unlocks: '/frames, /checkpoints' },
      studio: { needs: 'Optional room plan and the camera framing from /shotlist.', before: 'Save the studio layout to the server if this video uses the green screen.', unlocks: '/storyboard, /production' },
      storyboard: { needs: 'Latest /script, /shotlist and previs references.', before: 'Save storyboard notes on the server automatically.', unlocks: '/frames, /format, /previs' },
      broll: { needs: 'Latest /script, /shotlist B-roll and the previs manifest.', before: 'Mark B-roll ready or capture the missing footage.', unlocks: '/shotlist, /frames, /storyboard' },
      previs: { needs: 'Latest /script and public/previs/manifest.json frames.', before: 'Source the frames and save previs notes on /previs.', unlocks: '/storyboard, /frames, /broll' },
      format: { needs: '/design, /storyboard and /emojis.', before: 'Save the format sketches/notes to the server automatically.', unlocks: '/storyboard, /render, /frames' },
      avatar: { needs: 'Optional talking-presenter script lines.', before: 'Mark finished avatar clips on /avatar (optional, not used in every video).', unlocks: '/generations, /frames' },
      'side-actors': { needs: 'The latest /script scenes and, for previews, Kokoro on the Mac.', before: 'Add each secondary voice and its lines, assign scenes, and mark lines recorded (optional, not used in every video).', unlocks: '/previs, /frames, /render' },
      'voice-clone': { needs: 'The A-roll edit log showing skipped or unusable lines (optional, fixes only — never voice a whole video).', before: 'Re-record first if possible; log only missing lines, keep each under 1,500 chars, and cover patched audio with a slide or B-roll.', unlocks: '/cost, /frames, /review' },
      screencaptures: { needs: 'The latest /script scenes and lines, plus the screen captures from the shoot or screen recorder.', before: 'Upload the captures, then link each one to the scene or lines it belongs to (optional, not used in every video).', unlocks: '/script, /shotlist, /frames, /render' },
      frames: { needs: 'An MP4 render in public/video/renders or /render.', before: 'Extract frames from the latest MP4, then review them on /frames.', unlocks: '/review, /critic, /videos, /checkpoints' },
      generations: { needs: '/frames, /avatar and the asset ledger.', before: 'Log generated assets and finish optional avatar clips.', unlocks: '/frames, /review, /cost' },
      review: { needs: '/frames and the latest render.', before: 'Add notes to the shared server fix queue and mark fixes done.', unlocks: '/critic, /recommendations, /videos' },
      render: { needs: '/script, /storyboard and the render pipeline.', before: 'Run a draft or animated render and watch the live progress.', unlocks: '/frames, /player, /review, /critic' },
      player: { needs: 'At least one MP4 render in public/video/renders.', before: 'Download the latest render from the live render list.', unlocks: '/review, /videos' },
      critic: { needs: '/frames, the latest render and the shared fix queue.', before: 'Resolve critic fixes in the shared server queue.', unlocks: '/recommendations, /review, /render' },
      recommendations: { needs: '/critic and the shared fix queue.', before: 'Resolve the shared fix queue linked to the render version.', unlocks: '/review, /render' },
      'ai-studio-feedback': { needs: 'Latest /script version and scene count.', before: 'Read the live version and add any final editorial notes.', unlocks: '/review, /critic' },
      'animatic-render': { needs: '/storyboard, /format and the latest render.', before: 'Build the animatic preview.', unlocks: '/frames, /render' },
      videos: { needs: 'Signed Review PDF, latest render and launch readiness gates.', before: 'Clear every Launch Readiness gate before going public.', unlocks: '/short, /pinned-comment, /ads, /retro' },
      short: { needs: 'Latest render and the launch readiness bar.', before: 'Build the vertical Short and clear its G3 gate.', unlocks: '/videos, /pinned-comment' },
      'pinned-comment': { needs: 'Published video/Short IDs and the launch readiness bar.', before: 'Prepare and pin every comment.', unlocks: '/videos, /short, /retro' },
      ads: { needs: 'Published video, launch readiness and the spend cap.', before: 'Set the hard ad cap and finish the readiness checks.', unlocks: '/ads-runbook, /retro, /cost' },
      'ads-runbook': { needs: '/ads plan and the exact cap/dates.', before: 'Tick every launch-day step on /ads-runbook.', unlocks: '/ads, /retro' },
      retro: { needs: '/ads results, /why goals and /cost totals.', before: 'Fill the retro and choose a verdict.', unlocks: '/cost, /lessons, /spec-updates' },
      checkpoints: { needs: 'Gate G0–G3 evidence from the script, shoot, render and launch pages.', before: 'Tick each gate when its evidence is real.', unlocks: '/videos, /short, /pinned-comment, /ads' },
      lessons: { needs: '/feedback, /retro and the issue inbox.', before: 'Turn repeated issues into lessons with an enforcedIn file.', unlocks: '/spec-updates, /spec' },
      dependencies: { needs: 'Latest /script and every downstream consumer.', before: 'Update every stale consumer until /dependencies is green.', unlocks: '/script, /frames, /videos' },
      'spec-updates': { needs: 'A version entry in spec/CHANGELOG.md.', before: 'Add the matching change/why/trigger entry.', unlocks: '/spec, /changes' },
      spec: { needs: 'The current MASTER_SPEC.md and CHANGELOG.', before: 'Keep the spec alive with every shipped feature.', unlocks: '/spec-updates, /workflow, /skills' },
      tools: { needs: 'A Mac with the project checked out.', before: 'Run the command for the step you need.', unlocks: '/prerequisites, /kokoro, /render' },
      prerequisites: { needs: 'A Mac for local-only tools (Fly badges them as Mac-only).', before: 'Fix missing local tools on the Mac; Fly checks fail soft.', unlocks: '/tools, /kokoro, /production' },
      workflow: { needs: 'The saved state from every production page.', before: 'Finish the current stage tasks to move on.', unlocks: '/index, /checkpoints, /menu' },
      'ux-audit': { needs: 'Live telemetry from /api/ux-audit.', before: 'Review the audit list and pick the next fixes.', unlocks: '/kanban, /workflow' },
      risks: { needs: '/maturity analysis, /kanban owners and the rules in /lessons.', before: 'Score each risk, set its status and write what you are doing about it.', unlocks: '/kanban, /lessons, /retro' },
      maturity: { needs: '/workflow, /retro and the Co-Producer Learn answers.', before: 'Rate each row, write where you are now and save a snapshot.', unlocks: '/retro, /ux-audit, /spec-updates' },
      coproducer: { needs: 'The Co-Producer keys (local or Fly token).', before: 'Run the setup tests until the required checks are green.', unlocks: '/maturity, /workflow' },
      feedback: { needs: 'Selections saved from any page.', before: 'Close open feedback items.', unlocks: '/changes, /lessons' },
      changes: { needs: 'spec/CHANGELOG.md and the live activity log.', before: 'Keep every user-visible change logged.', unlocks: '/spec-updates, /kanban' },
      kanban: { needs: 'public/data/kanban.json and the current work.', before: 'Move cards forward and add PR numbers.', unlocks: '/workflow, /changes' },
      menu: { needs: 'The menu groups in public/assets/nav.js.', before: 'Move pages between Producer Controls and Setup & Reference and save.', unlocks: 'every menu page' },
      sanity: { needs: 'Live /script and /api/renders.', before: 'Resolve live script markers and render gaps.', unlocks: '/review, /frames, /videos' },
      cost: { needs: '/ads spend, ledger lines, /generations assets and the live script length.', before: 'Fill real hours, rate and prices; opportunity cost follows the script length.', unlocks: '/retro, /workflow, /index' },
      kokoro: { needs: 'Docker and Kokoro running on the Mac.', before: 'Start Kokoro locally for TTS.', unlocks: '/script, /previs, /prompter' },
      subtitles: { needs: 'Final master English captions from /frames or /render, plus /kokoro timing anchor.', before: 'Lock glossary terms, translate cue-for-cue .srt files, QC line lengths, and upload in YouTube Studio.', unlocks: '/videos, /multilang' },
      multilang: { needs: 'Clean voice + music/SFX stems and /subtitles demand data from YouTube Analytics.', before: 'Ship subtitles first; then time-fit translate and dub only the winning languages via Fish S3 Pro (OpenRouter) or Kokoro.', unlocks: '/videos, /subtitles' },
      qrcodes: { needs: 'Live /script scenes and target companion URLs.', before: 'Add short http(s) links per scene, export SVG/PNG, keep above y < 0.81, hold ≥ 5–8 s, and scan-test on a phone.', unlocks: '/frames, /videos, /pinned-comment' },
      skills: { needs: 'spec/skills/ docs.', before: 'Read the skill before running the pipeline.', unlocks: '/tools, /workflow' },
      notes: { needs: 'Working docs in public/notes and public/data/notes.json.', before: 'Link each note to the scene it feeds.', unlocks: '/research, /script' },
    };
    const main = document.querySelector('main');
    if (!main) return;
    const key = page === 'screenplay' ? 'script' : page === 'about' ? 'index' : page;
    const info = HELP[key] || { needs: 'The previous workflow stage.', before: 'Complete the upstream page and save your work.', unlocks: 'The next workflow stage on /workflow.' };
    const el = document.createElement('details');
    el.className = 'page-help';
    el.style.cssText = 'margin:0 0 14px;background:var(--panel);border:1px dashed var(--line);border-radius:10px;padding:7px 12px;font-size:12.5px;color:var(--muted)';
    el.innerHTML = `<summary style="cursor:pointer;list-style:none;display:flex;gap:8px;align-items:center;flex-wrap:wrap" title="Needs: ${info.needs} | Before moving on: ${info.before} | Unlocks: ${info.unlocks}"><span>ℹ️ <b style="color:var(--text)">Page dependencies</b></span><span>Needs: ${info.needs}</span><span>· Unlocks: ${info.unlocks}</span><span style="margin-left:auto">▾</span></summary><div style="margin-top:6px;line-height:1.5"><b>Before you can move on to this page:</b> ${info.before}<br><b>Depends on:</b> ${info.needs}<br><b>Feeds:</b> ${info.unlocks}</div>`;
    const h1 = main.querySelector('h1');
    if (h1 && h1.nextSibling) main.insertBefore(el, h1.nextSibling);
    else main.prepend(el);
    // UX-24: live "Before this page" strip: each upstream page from `needs` with its live readiness (✅ ≥ 85, ⏳ below).
    const ups = [...new Set((info.needs.match(/\/[a-z][\w-]*/g) || []).map((x) => x.slice(1)).filter((k) => k !== key && !/^api$|^assets$/.test(k)))].slice(0, 6);
    if (!ups.length) return;
    const strip = document.createElement('div');
    strip.className = 'page-before';
    strip.style.cssText = 'margin:-8px 0 14px;font-size:12.5px;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    strip.innerHTML = '<b style="color:var(--text)">🔒 Before this page:</b> <span>checking…</span>';
    el.after(strip);
    const paint = (pages) => {
      const byKey = new Map((pages || []).map((p) => [p.key, p]));
      const rows = ups.map((k) => byKey.get(k)).filter(Boolean);
      if (!rows.length) { strip.remove(); return; }
      const open = rows.filter((p) => p.score < 85);
      const pill = (p) => `<a href="${p.href}" title="${String(p.next || '').replace(/"/g, '&quot;')}" style="text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:1px 8px;color:${p.score >= 85 ? 'var(--ok)' : 'var(--brand)'}">${p.score >= 85 ? '✅' : '⏳'} /${p.key === 'index' ? '' : p.key} ${p.score}</a>`;
      strip.innerHTML = `<b style="color:var(--text)">🔒 Before this page:</b> ${rows.map(pill).join(' ')}${open.length ? ` <span>· Next: ${open[0].next || 'finish ' + open[0].href}</span>` : ' <span style="color:var(--ok)">· all upstream pages ready</span>'}`;
    };
    if (window.DUET_CRITIC_PAGES && window.DUET_CRITIC_PAGES.length) paint(window.DUET_CRITIC_PAGES);
    window.addEventListener('duet-critic-ready', (e) => paint(e.detail && e.detail.pages));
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
      <nav class="side-body"><div class="side-search" role="search"><input type="search" id="menuSearch" placeholder="🔍 Search pages…" aria-label="Search the menu" title="Search every page by name, group or what it does (/ or Ctrl+K)" autocomplete="off" spellcheck="false"><kbd class="side-search-kbd" aria-hidden="true">/</kbd></div><div class="side-search-results" id="menuSearchResults" role="listbox" aria-label="Search results" hidden></div>${(() => { let lastPhase = ''; return groups.map((g) => {
        const active = g.items.some((i) => i.key === page);
        const isOpen = g.id in groupOpen ? groupOpen[g.id] : active;
        const ph = PHASES[g.phase] || null;
        const phHeader = ph && g.phase !== lastPhase ? `<div class="side-phase-hdr phase-${g.phase}" data-phase-hdr="${g.phase}">${ph.emoji} ${ph.label}</div>` : '';
        lastPhase = g.phase || '';
        const phBadge = ph ? `<span class="phase-tag phase-${g.phase}" title="Production phase: ${ph.label}">${ph.badge}</span>` : '';
        return `${phHeader}<div class="side-group${isOpen ? ' open' : ''}${active ? ' active' : ''}" data-sgroup="${g.id}" data-phase="${g.phase || ''}">
          <button type="button" class="side-head"><span class="side-head-lbl">${phBadge}${g.label}</span><span class="menu-progress" data-prog="${g.id}"><span class="menu-count">0/${g.items.length}</span><span class="menu-battery"><span class="menu-battery-fill"></span></span></span><span class="side-caret">▸</span></button>
          <div class="side-items">${g.items.map((l) => {
            const st = menuStates[l.key] || '';
            const hideBtn = l.key === 'menu' ? '' : `<button type="button" class="side-hide" data-hide-key="${l.key}" aria-label="Hide ${l.label}" title="Hide from menu (unhide anytime at bottom or on /menu)">👁️</button>`;
            return `<div class="side-item-row" data-key="${l.key}" draggable="true"><span class="side-drag" title="Drag to reorder in menu" aria-hidden="true">⠿</span><button type="button" class="side-state${st === 'done' ? ' done' : ''}" data-state-key="${l.key}" aria-label="Toggle status for ${l.label}" title="State: 😴 untouched → ⏳ in progress → ✅ done (click to cycle)">${stateIcon(st)}</button><a href="${l.href}" data-key="${l.key}" class="${l.key === page ? 'active' : ''}"${l.external ? ' target="_blank" rel="noopener"' : ''}>${l.label}${optBadge(l.key)}</a>${hideBtn}</div>`;
          }).join('')}</div>
        </div>`;
      }).join(''); })()}<div class="side-save-msg" id="sideSaveMsg" aria-live="polite"></div><div class="side-footer" id="sideFooter"><button type="button" class="side-unhide" id="sideUnhideAll">👁️ Show hidden items (<span id="sideHiddenCount">0</span>)</button></div></nav>`;
    document.body.prepend(aside);

    function paintMenuProgress() {
      aside.querySelectorAll('.side-state').forEach((btn) => {
        const st = menuStates[btn.dataset.stateKey] || '';
        btn.textContent = stateIcon(st);
        btn.classList.toggle('done', st === 'done');
      });
      groups.forEach((g) => {
        const keys = [...aside.querySelectorAll(`[data-sgroup="${g.id}"] .side-item-row[data-key]`)].map((r) => r.dataset.key);
        const total = keys.length;
        const doneCount = keys.filter((k) => menuStates[k] === 'done').length;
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

    function persistStates(note, patch) {
      const doneMap = {};
      for (const [k, v] of Object.entries(menuStates)) if (v === 'done') doneMap[k] = true;
      localStorage.setItem('duet-menu-states', JSON.stringify(menuStates));
      localStorage.setItem('duet-menu-done', JSON.stringify(doneMap));
      fetch('/api/menu', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // A patch changes only the clicked item, so another browser's states are never replaced.
        body: JSON.stringify(patch ? { patch, note } : { states: menuStates, done: doneMap, note }),
      }).catch(() => {});
    }
    // Auto ⏳ in progress (spec §5.7.2): opening a page marks it on the server too, as a one-key visit, so a fresh
    // browser (or the desktop browser pane) never overwrites the states saved elsewhere.
    // (sent from the /api/menu load below, only when the server has no state for this page yet)
    window.__duetMarkVisit = (states) => {
      if (!page || (states && states[page])) return;
      fetch('/api/menu', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visit: page, note: `visited ${page}` }) }).catch(() => {});
    };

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
      persistStates(`toggle ${k} -> ${nxt || 'untouched'}`, { [k]: nxt || '' });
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
      if (!row || row === dragRow) return;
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
      if (!row || row === dragRow) return;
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

    // ↔️ Resizable side menu (spec §5.7.3, v0.7.93): drag the right edge (or focus it and use ←/→), double-click resets.
    // The width is a UI-only preference, kept in localStorage `duet-side-w` (180–480 px, default 232).
    const SIDE_MIN = 180, SIDE_MAX = 480, SIDE_DEF = 232;
    const clampW = (w) => Math.max(SIDE_MIN, Math.min(SIDE_MAX, Math.round(Number(w) || SIDE_DEF)));
    const applyW = (w, save) => { const v = clampW(w); document.documentElement.style.setProperty('--side-w', `${v}px`); grip.setAttribute('aria-valuenow', String(v)); if (save) localStorage.setItem('duet-side-w', String(v)); return v; };
    const grip = document.createElement('div');
    grip.className = 'side-resize';
    grip.setAttribute('role', 'separator');
    grip.setAttribute('aria-orientation', 'vertical');
    grip.setAttribute('aria-label', 'Resize the side menu');
    grip.setAttribute('aria-valuemin', String(SIDE_MIN));
    grip.setAttribute('aria-valuemax', String(SIDE_MAX));
    grip.tabIndex = 0;
    grip.title = 'Drag to resize the menu (double-click to reset, ← → when focused)';
    document.body.appendChild(grip);
    applyW(localStorage.getItem('duet-side-w') || SIDE_DEF, false);
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      document.body.classList.add('side-resizing');
      const move = (ev) => applyW(ev.clientX, false);
      const up = (ev) => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); document.body.classList.remove('side-resizing'); applyW(ev.clientX, true); };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('dblclick', () => applyW(SIDE_DEF, true));
    grip.addEventListener('keydown', (e) => {
      const cur = clampW(getComputedStyle(document.documentElement).getPropertyValue('--side-w'));
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); applyW(cur + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 40 : 10), true); }
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); applyW(e.key === 'Home' ? SIDE_MIN : SIDE_MAX, true); }
    });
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

    // ---- 🔍 Menu search (spec §5.7): find any page by its label, key, group or what it does ----
    // Searches the same `groups` plus the page-dependency HELP text, ranks label hits first,
    // ↑/↓ move, Enter opens, Esc clears. "/" or Ctrl/Cmd+K focuses it from anywhere (opening the
    // side menu if it is closed); the 🔍 button in the top bar does the same. Hidden pages still
    // show, marked 👁️, so a page hidden on /menu can always be found.
    const sInput = aside.querySelector('#menuSearch');
    const sBox = aside.querySelector('#menuSearchResults');
    const norm = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9/ -]+/g, ' ').replace(/\s+/g, ' ').trim();
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const index = groups.flatMap((g) => g.items.map((it) => ({ it, group: g, label: norm(it.label), key: norm(it.key.replace(/-/g, ' ')), path: norm(it.external ? '' : it.href), glabel: norm(g.label) })));
    // How many pages the search covers, shown before anything is typed (v0.7.91).
    const sPages = new Set(index.filter((r) => !r.it.external).map((r) => r.it.key)).size;
    const sLinks = index.filter((r) => r.it.external).length;
    sInput.placeholder = `🔍 Search ${sPages} pages…`;
    sInput.title = `Search all ${sPages} pages${sLinks ? ` and ${sLinks} external link${sLinks === 1 ? '' : 's'}` : ''} by name, group or what it does (/ or Ctrl+K)`;
    { const tb = document.getElementById('navSearchBtn'); if (tb) { tb.textContent = `🔍 Search ${sPages}`; tb.title = `Search all ${sPages} pages (/ or Ctrl+K)`; } }
    let sHits = [];
    let sActive = 0;
    function searchHelp(it) {
      const h = (window.DUET_HELP || {})[it.key];
      return h ? `${h.needs} ${h.before} ${h.unlocks}` : '';
    }
    function runSearch() {
      const q = norm(sInput.value);
      aside.classList.toggle('searching', Boolean(q));
      if (!q) { sBox.hidden = true; sBox.innerHTML = ''; sHits = []; return; }
      const words = q.split(' ').filter(Boolean);
      sHits = index.map((row) => {
        const help = norm(searchHelp(row.it));
        let score = 0;
        for (const w of words) {
          let s = 0;
          if (row.label.startsWith(w) || row.key.startsWith(w)) s = 100;
          else if ((' ' + row.label).includes(' ' + w) || (' ' + row.key).includes(' ' + w)) s = 80;
          else if (row.label.includes(w) || row.key.includes(w) || row.path.includes(w)) s = 60;
          else if (row.glabel.includes(w)) s = 25;
          else if (help.includes(w)) s = 10;
          if (!s) return null;
          score += s;
        }
        if (row.label === q || row.key === q) score += 50;
        const why = help && words.some((w) => help.includes(w)) && !words.every((w) => row.label.includes(w) || row.key.includes(w)) ? searchHelp(row.it) : '';
        return { ...row, score, why };
      }).filter(Boolean).sort((a, b) => b.score - a.score || a.label.localeCompare(b.label)).slice(0, 12);
      sActive = 0;
      paintSearch(words);
    }
    function snippet(text, words) {
      const low = text.toLowerCase();
      const at = Math.max(0, ...words.map((w) => low.indexOf(w)).filter((i) => i >= 0).slice(0, 1));
      const start = Math.max(0, at - 30);
      return (start ? '…' : '') + text.slice(start, start + 90) + (start + 90 < text.length ? '…' : '');
    }
    function paintSearch(words) {
      sBox.hidden = false;
      if (!sHits.length) { sBox.innerHTML = `<div class="side-search-empty">None of the ${sPages} pages matches “${esc(sInput.value.trim())}”. Try a word like script, render or cost.</div>`; return; }
      const hidden = window.__duetHiddenSet || new Set();
      sBox.innerHTML = sHits.map((h, i) => `<a role="option" href="${esc(h.it.href)}" data-i="${i}" data-key="${esc(h.it.key)}" class="side-search-hit${i === sActive ? ' on' : ''}${h.it.key === page ? ' here' : ''}" aria-selected="${i === sActive}"${h.it.external ? ' target="_blank" rel="noopener"' : ''}><span class="ssh-label">${esc(h.it.label)}${hidden.has(h.it.key) ? ' <span title="Hidden from the menu (unhide on /menu)">👁️</span>' : ''}${h.it.key === page ? ' <span class="ssh-here">you are here</span>' : ''}</span><span class="ssh-group" data-sgroup="${esc(h.group.id)}">${esc(h.group.label)}</span>${h.why ? `<span class="ssh-why">${esc(snippet(h.why, words))}</span>` : ''}</a>`).join('') + `<div class="side-search-foot">${sHits.length} match${sHits.length === 1 ? '' : 'es'} in ${sPages} pages · ↑↓ move · Enter open · Esc clear</div>`;
    }
    function moveSearch(d) {
      if (!sHits.length) return;
      sActive = (sActive + d + sHits.length) % sHits.length;
      sBox.querySelectorAll('.side-search-hit').forEach((a, i) => { a.classList.toggle('on', i === sActive); a.setAttribute('aria-selected', String(i === sActive)); if (i === sActive) a.scrollIntoView({ block: 'nearest' }); });
    }
    function clearSearch() { sInput.value = ''; runSearch(); }
    sInput.addEventListener('input', runSearch);
    sInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveSearch(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveSearch(-1); }
      else if (e.key === 'Enter') {
        const hit = sHits[sActive];
        if (!hit) return;
        e.preventDefault();
        if (hit.it.external) window.open(hit.it.href, '_blank', 'noopener');
        else location.href = hit.it.href;
      } else if (e.key === 'Escape') { e.preventDefault(); if (sInput.value) clearSearch(); else sInput.blur(); }
    });
    sBox.addEventListener('mousemove', (e) => {
      const a = e.target.closest('.side-search-hit');
      if (a && Number(a.dataset.i) !== sActive) { sActive = Number(a.dataset.i); moveSearch(0); }
    });
    function focusSearch() {
      if (!document.body.classList.contains('side-open')) setOpen(true);
      sInput.focus();
      sInput.select();
    }
    window.DuetMenuSearch = { focus: focusSearch, clear: clearSearch };
    document.addEventListener('keydown', (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); focusSearch(); return; }
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); focusSearch(); }
    });
    const topSearch = document.getElementById('navSearchBtn');
    if (topSearch) topSearch.addEventListener('click', () => { document.querySelectorAll('.nav-group.open').forEach((g) => g.classList.remove('open')); focusSearch(); });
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

  // Apply a saved menu order (set on /menu or via left-menu drag & drop). Supports moving an item
  // between groups (e.g. Producer Controls ↔ Setup & Reference), not only reordering within a group.
  // Unknown items keep their place at the end of their default group.
  function applyMenuOrder(order) {
    if (!order || typeof order !== 'object') return;
    const desired = new Map(); // key -> { gid, rank }
    for (const [gid, keys] of Object.entries(order)) {
      if (!Array.isArray(keys)) continue;
      keys.forEach((k, i) => desired.set(String(k), { gid, rank: i }));
    }
    if (!desired.size) groups.forEach((g) => g.items.forEach((it, i) => desired.set(it.key, { gid: g.id, rank: i })));
    const groupIds = new Set(groups.map((g) => g.id));
    // ---- top menu anchors ----
    const topAnchors = new Map();
    nav.querySelectorAll('.nav-menu a[data-key]').forEach((a) => topAnchors.set(a.dataset.key, a));
    groups.forEach((g) => {
      const menu = nav.querySelector(`.nav-group[data-group="${g.id}"] .nav-menu`);
      if (!menu) return;
      // Build final list from the order keys assigned to this group, then this menu's unassigned anchors.
      const assignedKeys = [...desired.entries()]
        .filter(([k, v]) => v.gid === g.id && topAnchors.has(k))
        .sort((a, b) => a[1].rank - b[1].rank)
        .map(([k]) => k);
      const current = [...menu.querySelectorAll('a[data-key]')];
      const keepKeys = current.map((a) => a.dataset.key).filter((k) => {
        const d = desired.get(k);
        return !d || !groupIds.has(d.gid) || d.gid === g.id;
      });
      const finalKeys = [...new Set([...assignedKeys, ...keepKeys])];
      finalKeys.forEach((k) => { const a = topAnchors.get(k); if (a) menu.appendChild(a); });
    });
    // ---- left side menu rows ----
    const sideRows = new Map();
    document.querySelectorAll('#sideNav .side-item-row[data-key]').forEach((r) => sideRows.set(r.dataset.key, r));
    groups.forEach((g) => {
      const container = document.querySelector(`#sideNav [data-sgroup="${g.id}"] .side-items`);
      if (!container) return;
      const assignedKeys = [...desired.entries()]
        .filter(([k, v]) => v.gid === g.id && sideRows.has(k))
        .sort((a, b) => a[1].rank - b[1].rank)
        .map(([k]) => k);
      const current = [...container.querySelectorAll('.side-item-row[data-key]')];
      const keepKeys = current.map((r) => r.dataset.key).filter((k) => {
        const d = desired.get(k);
        return !d || !groupIds.has(d.gid) || d.gid === g.id;
      });
      const finalKeys = [...new Set([...assignedKeys, ...keepKeys])];
      finalKeys.forEach((k) => { const r = sideRows.get(k); if (r) container.appendChild(r); });
    });
    if (window.paintDuetMenuProgress) window.paintDuetMenuProgress();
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
      if (window.__duetMarkVisit) window.__duetMarkVisit(m.states || {});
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
      if (!wrap) return; // 🔍 Search, 📌 Mark current and 📄 Export PDF share the button style but are not menus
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
    fetch('/api/okr', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const p = d.progress || {};
      const total = Object.keys(p.ticks || {}).filter((k) => p.ticks[k]).length + Object.values(p.notes || {}).filter((v) => String(v || '').trim()).length;
      link.innerHTML = '🎯 OKRs' + (total ? ` <span style="background:#22c55e;color:#06210f;border-radius:999px;padding:0 7px;font-size:12px;font-weight:800">✓ ${total}</span>` : '');
      if (window.paintNavStars) window.paintNavStars();
    }).catch(() => {});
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

  // Co-Producer right-hand panel (MASTER_SPEC §29): local-only, removes itself on the public Fly site.
  const v = document.querySelector('meta[name="app-version"]')?.content || '';
  if (!document.querySelector('link[href*="/assets/coproducer.css"]')) {
    const cl = document.createElement('link');
    cl.rel = 'stylesheet';
    cl.href = '/assets/coproducer.css?v=' + v;
    document.head.appendChild(cl);
  }
  if (!document.querySelector('script[src*="/assets/coproducer.js"]')) {
    const cs = document.createElement('script');
    cs.src = '/assets/coproducer.js?v=' + v;
    document.body.appendChild(cs);
  }
})();
