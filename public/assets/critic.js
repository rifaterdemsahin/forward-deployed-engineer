// Shared Page Readiness & Critic Score Registry + per-page Critic Slideshow Strip.
// Automatically mounts on every page via nav.js and powers /critic.
(function () {
  const PAGES = [
    { key: 'index', href: '/', title: '🏠 About', score: 90, readiness: 'Ready', strengths: 'Premise: ask the AI what you will do in the future with AI.', gaps: [], next: 'Keep synced with the script.' },
    { key: 'inspiration', href: '/inspiration', title: '💡 Script inspiration', score: 80, readiness: 'In Review', strengths: 'Original vs mine, side by side, editable, versioned.', gaps: ['Script feedback round 1'], next: 'Give feedback, save v2.' },
    { key: 'emojis', href: '/emojis', title: '😀 Emojis', score: 80, readiness: 'Ready', strengths: 'Emoji dictionary (one concept = one emoji, autosaved), every emoji used in the plan, script and menu, and a consistency check (one emoji many words, one word many emojis, on-screen strings without an emoji).', gaps: ['Fixes are made in the source files; the page edits only the dictionary'], next: 'Agree the dictionary, then fix the clashes in spec/animation/plan.json.' },
    { key: 'questions', href: '/questions', title: '❔ Questions', score: 80, readiness: 'Ready', strengths: 'Three columns: questions with starters generated from the script, infographics (timeline, pace, words, question heat, honesty tags, research numbers), the live script.', gaps: ['Answers are typed or pasted back; no model is called'], next: 'Ask 10 questions, copy the AI prompt, paste answers back, then edit the script.' },
    { key: 'ads', href: '/ads', title: '📣 YouTube Ads', score: 75, readiness: 'Ready', strengths: 'Cold-audience test plan (£3.90 GBP cap ≈ $5), readiness card, launch log, hourly spend guard.', gaps: ['Video not published yet: the readiness check fails until it is public'], next: 'Publish the video, set its link on /ads, then follow /ads-runbook.' },
    { key: 'ads-runbook', href: '/ads-runbook', title: '📘 Ad runbook', score: 80, readiness: 'Ready', strengths: 'Step-by-step Google Ads launch through Claude in Chrome, owner-only steps marked, lessons from the first launch.', gaps: [], next: 'Follow it on launch day and record each step in ads-launch.json.' },
    { key: 'retro', href: '/retro', title: '🔁 Retro', score: 70, readiness: 'Waiting', strengths: 'Performance (organic + paid) vs the Why goals, guided questions, tagged learnings, verdict, copyable AI-analysis prompt.', gaps: ['Waits for the ad test to end'], next: 'Fill in after the ad end date.' },
    { key: 'short', href: '/short', title: '📱 Short', score: 85, readiness: 'Ready', strengths: 'v2: 39.5 s cards Short, only voice-over items on their words, hook first, CTA end card, vertical thumbnail, copyable title/description.', gaps: [], next: 'Upload v2 as a YouTube Short linking the full video.' },
    { key: 'pinned-comment', href: '/pinned-comment', title: '📌 Pinned comment', score: 88, readiness: 'Ready', strengths: 'Pinned comment templates & tracker for both main video and Short pointing to Skool Delivery Pilot, one-click copy, Studio /comments links, and G3 checkpoint sync.', gaps: ['YouTube API cannot click Pin (⋮ → Pin must be clicked in Studio after posting)'], next: 'Post and pin the Skool Delivery Pilot comment on tdOr_fLd_84 and 0MnWa7aAZFs.' },
    { key: 'why', href: '/why', title: '❓ Why', score: 90, readiness: 'Ready', strengths: 'Rationale + weighted go/no-go score, planned vs actual.', gaps: ['Actual score waits for a week of views'], next: 'Score the actual column a week after publishing.' },
    { key: 'okr', href: '/okr', title: '🎯 OKRs', score: 92, readiness: 'Ready', strengths: '3-minute delivery OKRs; one-click delete logs the line to feedback.', gaps: [], next: 'Tick O1.KR2 as prices are verified.' },
    { key: 'script', href: '/script', title: '✍️ Script', score: 85, readiness: 'In Review', strengths: 'v1: 10 scenes, ~9:00, real-problem format, Build → Fix → Adapt test case.', gaps: ['[CONFIRM] Rifat role list and result', 'Run the real agent interview'], next: 'Confirm S3/S8 facts, then record.' },
    { key: 'design', href: '/design', title: '🎨 Design', score: 95, readiness: 'Ready', strengths: 'Dark-cockpit palette, 1920x1080 zones, GSAP motion & subtitle rules documented.', gaps: [], next: 'Keep aligned with final edit.' },
    { key: 'canva', href: '/canva', title: '📄 Canva', score: 90, readiness: 'Ready', strengths: 'Import a Canva PDF, preview it, write per-scene direction, export source and direction PDFs.', gaps: [], next: 'Drop the latest Canva export and save the scene direction.' },
    { key: 'competitor', href: '/competitor', title: '🆚 Competitor', score: 90, readiness: 'Ready', strengths: 'Trafiksiz İstanbul beat sheet (8 beats) mapped to our scenes.', gaps: [], next: 'Reference only.' },
    { key: 'changes', href: '/changes', title: '🔀 Changes', score: 95, readiness: 'Ready', strengths: 'Curated log plus live script versions and activity.', gaps: [], next: 'Log every user-visible change here.' },
    { key: 'feedback', href: '/feedback', title: '🗨️ Feedback hub', score: 92, readiness: 'New', strengths: 'Select text on any page → 💬 annotation; collect all open items as one bulk prompt.', gaps: [], next: 'Highlight the next pass and copy the prompt.' },
    { key: 'menu', href: '/menu', title: '🧭 Menu manager', score: 93, readiness: 'Ready', strengths: 'Reorder and move menu items; order saved server-side.', gaps: [], next: 'Reorder Plan & Script once feedback is in.' },
    { key: 'kanban', href: '/kanban', title: '🗂️ Kanban', score: 94, readiness: 'In use', strengths: 'Drag-and-drop todo list saved in the workspace with copy board.', gaps: [], next: 'Close the two blocked cards (subtitles, Azure).' },
    { key: 'framework', href: '/framework', title: '🧭 Framework', score: 88, readiness: 'New', strengths: '20-question self-assessment: odds score, top 3 archetypes, weakest layer, AI interview prompt.', gaps: ['Test with 3 real people'], next: 'Record the walkthrough for S8.' },
    { key: 'prompter', href: '/prompter', title: '🎙️ Prompter', score: 75, readiness: 'In Review', strengths: 'Teleprompter on the latest script version: wpm speed, size, mirror, full screen, scene jumps.', gaps: ['Try it on the real shoot screen'], next: 'Set the wpm to match the voice-over pace.' },
    { key: 'studio', href: '/studio', title: '🟩 Studio', score: 70, readiness: 'In Review', strengths: '2m × 4m green screen room planner: drag/rotate gear, lens FOV cone, diagnostics, export feedback; layout kept in the browser.', gaps: ['Layout lives in one browser only (localStorage)'], next: 'Set the room to the real positions and export the feedback before the shoot.' },
    { key: 'production', href: '/production', title: '🎬 Production', score: 70, readiness: 'In Review', strengths: 'A-roll shoot-day board: day details, gear check, per-scene status, takes and best take, synced to the store.', gaps: ['No take timecodes from the camera yet'], next: 'Fill the day details and tick the gear before the shoot.' },
    { key: 'dependencies', href: '/dependencies', title: '🕸️ Script dependencies', score: 75, readiness: 'In Review', strengths: 'Live map of every place the script feeds, with in-sync / stale checks and the update command per box.', gaps: ['Does not yet check the legacy hyperframes scenes.json'], next: 'Walk it top to bottom after every script edit.' },
    { key: 'checkpoints', href: '/checkpoints', title: '🚦 Checkpoints', score: 75, readiness: 'In Review', strengths: 'Four checkpoints every video passes (before script, before shoot, after shoot, before online), each check tied to the lesson it prevents; ticks and skip notes saved to the site; copyable gate report.', gaps: ['Ticks are per workspace, not per video version'], next: 'Tick G0 before the next video is scripted.' },
    { key: 'spec-updates', href: '/spec-updates', title: '📜 Spec updates', score: 80, readiness: 'In Review', strengths: 'Every spec version with what changed, why and what prompted it; filter by kind, search, copy as markdown; npm run check fails when a version has no reason.', gaps: ['Entries are written by hand'], next: 'Add the entry in the same PR as each spec change.' },
    { key: 'lessons', href: '/lessons', title: '🧠 Lessons', score: 70, readiness: 'In Review', strengths: 'Every issue from past videos with its root cause, prevention and the file that enforces it; an issue inbox for new ones.', gaps: ['L14 spill at 0.55 m is a room limit'], next: 'Add issues to the inbox while you work; turn them into lessons at G3.' },
    { key: 'notes', href: '/notes', title: '🗒️ Notes', score: 70, readiness: 'In Review', strengths: 'Erdem’s working docs in one place, with a note on what each is for and where it is used, previewed in the browser.', gaps: ['Fill in each doc’s note and usedIn'], next: 'Link each doc to the scene it feeds.' },
    { key: 'research', href: '/research', title: '🔎 Research', score: 90, readiness: 'In Review', strengths: 'WEF, ILO, Stanford, Yale, PwC, McKinsey, Anthropic, Microsoft, LinkedIn with labels and disagreements.', gaps: ['Re-verify figures on publish day'], next: 'Open each report on publish day.' },
    { key: 'strategy', href: '/strategy', title: '✳️ Strategy', score: 95, readiness: 'In Review', strengths: 'Pre-production changes, per-item go-ahead, editable copyable brief.', gaps: ['Prices and dates still [CONFIRM]'], next: 'Approve the list and start recording.' },
    { key: 'storyboard', href: '/storyboard', title: '🎞️ Storyboard', score: 88, readiness: 'Ready', strengths: 'Reference frames mapped from existing samples.', gaps: [], next: 'Match camera framing during shoot.' },
    { key: 'format', href: '/format', title: '🖼️ Format', score: 96, readiness: 'Ready', strengths: '1920x1080 zones locked (stage, title, visual, presenter).', gaps: [], next: 'Use as final edit template.' },
    { key: 'broll', href: '/broll', title: '🎞️ B-roll', score: 74, readiness: 'Needs Shoot', strengths: '11/11 previs visuals ready (8 Flux + 3 footage).', gaps: ['S2 GitHub/Skool capture', 'S5 Roadmap capture', 'S6 Udemy/LinkedIn/Gateway/HUD', 'S11 Dramatic change footage'], next: 'Capture real screens & B-roll clips.' },
    { key: 'previs', href: '/previs', title: '🎬 Previs', score: 94, readiness: 'Ready', strengths: 'All 11 frames + Kokoro bm_daniel VO autoplay + PDF export.', gaps: ['Replace Kokoro VO with real voice in final'], next: 'Use for pacing sign-off.' },
    { key: 'player', href: '/player', title: '▶️ Player', score: 92, readiness: 'Ready', strengths: 'HyperFrames seekable player with v3 MP4 download.', gaps: [], next: 'Review v3 cut end-to-end.' },
    { key: 'review', href: '/review', title: '📝 Review', score: 90, readiness: 'In Review', strengths: 'Versioned review notes, red gap callouts, Clear/Download/Implement.', gaps: ['Own VO needed (11/11)', 'Face-cam A-Roll needed (10/11)'], next: 'Watch v3 and log any final notes.' },
    { key: 'render', href: '/render', title: '🎬 Render', score: 92, readiness: 'Ready', strengths: 'Status of every render (draft, animated, live capture progress, frames, plates, captions, plan/critic pointers), player with scene jumps, storyboard stills, copyable pipeline, search across all of it.', gaps: [], next: 'Watch the live bar during the next capture.' },
    { key: 'critic', href: '/critic', title: '🎭 Critic', score: 95, readiness: 'Ready', strengths: 'Keynote-style critique of the latest animated render: verdict per scene, live scene loops, motion numbers computed from the plan.', gaps: [], next: 'Apply the top three fixes, re-capture, re-critique.' },
    { key: 'ai-studio-feedback', href: '/ai-studio-feedback', title: '🤖 AI Studio', score: 92, readiness: 'Ready', strengths: 'Kit page kept from the spec (Skool notes).', gaps: ['Not yet adapted'], next: 'Log script-stage feedback here. Pick final title.' },
    { key: 'videos', href: '/videos', title: '🎬 Videos', score: 85, readiness: 'Ready', strengths: 'Reference embed + render v1.', gaps: ['Render v2 from comedy script'], next: 'Render after script sign-off.' },
    { key: 'sanity', href: '/sanity', title: '🩺 Sanity', score: 95, readiness: 'Ready', strengths: 'Live 200 OK checks for images, Kokoro MP3s & WPM pacing.', gaps: [], next: 'Re-run after swapping real footage.' },
    { key: 'cost', href: '/cost', title: '💸 Cost', score: 85, readiness: 'Ready', strengths: 'Five-category ledger: 📣 ads (live from /ads), ⏳ time (hours × rate), 🎨 AI generation, 🤖 AI subscriptions (price × months × share), 🏗️ infrastructure; estimate vs actual, GBP→USD, markdown.', gaps: ['Hours, rate and subscription prices are [CONFIRM] until entered'], next: 'Enter your hours and plan prices; mark lines actual from bills after publish.' },
    { key: 'workflow', href: '/workflow', title: '🔄 Workflow', score: 95, readiness: 'Ready', strengths: 'UML Activity, Sequence & Component diagrams + 8-stage live step tracker.', gaps: [], next: 'Keep current step updated.' },
    { key: 'ux-audit', href: '/ux-audit', title: '🧭 UX & Business Audit', score: 94, readiness: 'Ready', strengths: 'One-by-one selectable producer UX, business layer & backend state audit backed by /api/ux-audit.', gaps: [], next: 'Select the UX improvements you want to build next.' },
    { key: 'spec', href: '/spec', title: '📐 Master spec', score: 96, readiness: 'Ready', strengths: 'Reusable spec/MASTER_SPEC.md reflecting v3.26.0.', gaps: [], next: 'Copy spec/ for future videos.' },
    { key: 'prerequisites', href: '/prerequisites', title: '✅ Prerequisites', score: 94, readiness: 'Ready', strengths: 'macOS, Linux, Kokoro+Docker, Ollama/mflux, DeepInfra & Fly.io.', gaps: [], next: 'Check off before new machine setup.' },
    { key: 'kokoro', href: '/kokoro', title: '🔊 Kokoro guide & alerts', score: 90, readiness: 'Ready', strengths: 'Live Docker/container/API/voice stages, what-to-do-next reminder, browser notifications, try-it TTS.', gaps: [], next: 'Enable notifications before a VO session.' },
    { key: 'tools', href: '/tools', title: '🧰 Tools', score: 92, readiness: 'Ready', strengths: 'Kokoro Docker + Samsung drive scripts documented.', gaps: [], next: 'Run start.sh when re-voicing.' },
    { key: 'skills', href: '/skills', title: '🧩 Skills', score: 92, readiness: 'Ready', strengths: 'Spec kit skill folder reused as-is.', gaps: [], next: 'Reuse in future projects.' },
  ];

  window.DP_CRITIC_PAGES = PAGES;

  function mountStrip() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('criticPageStrip')) return;
    const pageKey = document.body.dataset.page || 'index';
    let idx = Math.max(0, PAGES.findIndex((p) => p.key === pageKey));

    const strip = document.createElement('details');
    strip.id = 'criticPageStrip';
    strip.open = localStorage.getItem('dp-critic-strip-open') === '1';
    strip.style.cssText = 'margin-bottom:16px;background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:14px;padding:10px 16px;';
    strip.addEventListener('toggle', () => {
      localStorage.setItem('dp-critic-strip-open', strip.open ? '1' : '0');
    });
    main.prepend(strip);

    function render() {
      const p = PAGES[idx];
      const hasGaps = p.gaps.length > 0;
      const color = p.score >= 90 ? 'var(--ok)' : p.score >= 80 ? 'var(--brand)' : 'var(--bad)';
      const gapsHtml = hasGaps
        ? `<div style="margin-top:6px;color:var(--bad);font-size:13px"><b>🔴 Gaps:</b> ${p.gaps.join(' · ')}</div>`
        : `<div style="margin-top:6px;color:var(--ok);font-size:13px"><b>✓ No blocking gaps</b></div>`;

      strip.innerHTML = `
        <summary style="list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="font-weight:800;font-size:13px">🎭 Readiness (${idx + 1}/${PAGES.length}):</span>
            <a href="${p.href}" style="font-weight:700;text-decoration:none;font-size:13px">${p.title}</a>
            <span style="background:${color};color:#111;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800">${p.score}/100 · ${p.readiness}</span>
            ${hasGaps ? `<span style="background:rgba(248,113,113,0.18);color:var(--bad);border:1px solid rgba(248,113,113,0.5);border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800">🔴 ${p.gaps.length} gap(s)</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="btn" id="csPrev" style="padding:3px 9px;font-size:12px">◀</button>
            <button type="button" class="btn" id="csNext" style="padding:3px 9px;font-size:12px">▶</button>
            <a class="btn primary" href="/critic" style="padding:3px 9px;font-size:12px;text-decoration:none">Critic &amp; EDL</a>
            <span class="stat" style="font-size:12px">▾</span>
          </div>
        </summary>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
          <div class="stat" style="font-size:13px">${p.strengths} <b>Next:</b> ${p.next}</div>
          ${gapsHtml}
        </div>
      `;
      strip.querySelector('#csPrev').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx - 1 + PAGES.length) % PAGES.length; render(); };
      strip.querySelector('#csNext').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx + 1) % PAGES.length; render(); };
    }
    render();
  }

  window.DUET_CRITIC_PAGES = PAGES;
  if (window.applyDuetMenuScores) window.applyDuetMenuScores(PAGES);
  window.dispatchEvent(new CustomEvent('duet-critic-ready', { detail: { pages: PAGES } }));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountStrip);
  else mountStrip();
})();
