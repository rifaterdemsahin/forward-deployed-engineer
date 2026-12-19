// Script workshop v2: our script (editable, versioned) beside the competitor reference (read only, versioned).
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WPM = 150;
  const NOTE_KEY = 'dp-script-notes-v2';

  let ours = { versions: [], selectedId: null };
  let scenes = [];
  let meta = {};
  let comp = { versions: [] };
  let notes = JSON.parse(localStorage.getItem(NOTE_KEY) || '{"general":"","scenes":{}}');
  notes.scenes = notes.scenes || {};
  notes.general = notes.general || '';

  const setStatus = (msg, cls = '') => { const el = $('status'); el.textContent = msg; el.className = 'status ' + cls; };
  const wordCount = (t) => ((t || '').match(/\b[\w’'-]+\b/g) || []).length;
  let notesTimer = null;
  async function saveNotes(immediate = false) {
    localStorage.setItem(NOTE_KEY, JSON.stringify(notes));
    const n = Object.values(notes.scenes).filter(v => v && v.trim()).length + (notes.general.trim() ? 1 : 0);
    $('notesCount').textContent = n + ' feedback note(s) · saving to server…';
    clearTimeout(notesTimer);
    const run = async () => {
      try {
        const res = await fetch('/api/script-notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ general: notes.general, scenes: notes.scenes }) });
        if (!res.ok) throw new Error('save failed');
        $('notesCount').textContent = n + ' feedback note(s) · ✓ saved on server';
      } catch (e) { $('notesCount').textContent = n + ' feedback note(s) · ✗ ' + e.message; }
    };
    if (immediate) return run();
    notesTimer = setTimeout(run, 600);
  }
  async function loadNotes() {
    try {
      const res = await fetch('/api/script-notes', { cache: 'no-store' });
      const d = await res.json();
      if (d.updatedAt && ((d.general && d.general.trim()) || Object.keys(d.scenes || {}).length)) {
        notes = { general: d.general || '', scenes: d.scenes || {} };
        localStorage.setItem(NOTE_KEY, JSON.stringify(notes));
      } else if (notes.general.trim() || Object.keys(notes.scenes).length) {
        saveNotes(true);
      }
    } catch (e) { /* keep local notes if offline */ }
  }

  // ---------- activity log (your updates, stored on the server) ----------
  let actBuf = [];
  let actTimer = null;
  async function flushActivity() {
    clearTimeout(actTimer);
    actTimer = null;
    if (!actBuf.length) return;
    const detail = actBuf.join('; ');
    actBuf = [];
    try {
      await fetch('/api/activity', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'edit', detail }), keepalive: true });
      loadActivity();
    } catch (e) { /* offline: the next edit will retry with new text */ }
  }
  function logActivity(text) {
    actBuf.push(text);
    if (!actTimer) actTimer = setTimeout(flushActivity, 2500);
  }
  window.addEventListener('beforeunload', () => { if (actBuf.length) flushActivity(); });
  async function loadActivity() {
    try {
      const { activity } = await (await fetch('/api/activity')).json();
      $('activity').innerHTML = activity.length
        ? activity.map(a => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="stat">${new Date(a.at).toLocaleString()}</span> <span class="pill ${a.action === 'version saved' ? 'gold' : ''}">${esc(a.action)}</span><div style="margin-top:4px;font-size:14px">${esc(a.detail)}</div></div>`).join('')
        : '<p class="stat">No updates yet.</p>';
    } catch (e) {
      $('activity').innerHTML = '<p class="stat flag">Could not load activity.</p>';
    }
  }

  // ---------- our script ----------
  async function loadOurs(keepSelection) {
    const res = await fetch('/api/scripts?doc=ours');
    if (!res.ok) throw new Error('load failed: ' + res.status);
    const data = await res.json();
    ours.versions = data.versions;
    if (!keepSelection || !ours.versions.find(v => v.id === ours.selectedId)) {
      ours.selectedId = ours.versions[ours.versions.length - 1].id;
    }
    meta = data.meta || {};
    selectVersion(ours.selectedId, false);
    renderVersionSelect();
    loadActivity();
  }

  function selectVersion(id, announce = true) {
    const v = ours.versions.find(x => x.id === id);
    if (!v) return;
    ours.selectedId = id;
    scenes = JSON.parse(JSON.stringify(v.scenes));
    $('docTitle').textContent = meta.title || 'Our script';
    $('docFormat').textContent = `${v.label} · ${new Date(v.createdAt).toLocaleString()} · ${meta.format || ''}`;
    $('generalNote').value = notes.general;
    render();
    renderVersions();
    renderVersionSelect();
    if (announce) { setStatus(`Showing ${v.label}. Edits stay local until you save a version.`, 'ok'); logActivity(`opened ${v.label}`); }
  }

  function renderVersionSelect() {
    $('versionSelect').innerHTML = [...ours.versions].reverse().map(v =>
      `<option value="${esc(v.id)}" ${v.id === ours.selectedId ? 'selected' : ''}>${esc(v.label)} · ${new Date(v.createdAt).toLocaleDateString()}</option>`).join('');
  }

  // ---------- sanity checks (run on the editor's current scenes) ----------
  const CLAIM_RE = /six-figure|guarantee|guaranteed|100%|usual price|only \d+ (spots|seats)|limited (time|spots|seats)|promoted directly|\$\s?\d|£\s?\d/i;
  function runSanity() {
    const out = []; // [level, text]: ok | warn | fail
    const all = scenes.map(s => `${s.vo} ${s.onscreen} ${s.visual} ${s.path} ${s.name}`).join(' ').toLowerCase();
    const words = scenes.reduce((n, s) => n + wordCount(s.vo), 0);
    const secs = Math.round((words / WPM) * 60);
    if (!scenes.length) { out.push(['fail', 'No scenes in the editor']); }
    // length
    if (secs >= 390 && secs <= 450) out.push(['ok', `Runtime ${secs}s (${words} words) is inside the 6.5–7.5 min target (7 min)`]);
    else if (secs < 390) out.push(['warn', `Runtime ${secs}s (${words} words). Target is about 7 min (420 s). Add about ${Math.round((390 - secs) / 60 * 150)} words.`]);
    else out.push(['warn', `Runtime ${secs}s (${words} words). Target is about 7 min (420 s). Trim about ${Math.round((secs - 450) / 60 * 150)} words.`]);
    // per scene
    const ids = scenes.map(s => s.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dup.length) out.push(['fail', `Duplicate scene ids: ${[...new Set(dup)].join(', ')}`]);
    for (const s of scenes) {
      const w = wordCount(s.vo);
      if (!w) out.push(['fail', `${s.id} has no voiceover`]);
      else if (w > 60) out.push(['warn', `${s.id} ${s.name}: ${w} words (~${Math.round(w / WPM * 60)} s). Split or trim.`]);
      if (!s.visual) out.push(['warn', `${s.id} has no visual/shot`]);
      if (!s.onscreen) out.push(['warn', `${s.id} has no on-screen text`]);
    }
    // placeholders
    const ph = scenes.filter(s => /\[[^\]]*\]/.test(`${s.vo} ${s.onscreen} ${s.visual}`));
    if (ph.length) out.push(['warn', `Placeholders still open: ${ph.map(s => s.id).join(', ')}`]);
    else out.push(['ok', 'No bracketed placeholders left']);
    // unsourced claims
    const claims = scenes.filter(s => CLAIM_RE.test(`${s.vo} ${s.onscreen}`));
    if (claims.length) out.push(['warn', `Claim needs a source or removal (rate, guarantee, urgency or outcome): ${claims.map(s => s.id).join(', ')}`]);
    else out.push(['ok', 'No unsourced claims, rates or urgency in the text']);
    // must-have content
    const musts = [
      ['the question (future with AI)', 'future with ai'], ['skills', 'skills'], ['traits', 'traits'],
      ['Build → Fix → Adapt', 'build, fix'], ['the agent council', 'agent'], ['a sourced statistic', 'percent'],
      ['the /framework tool', 'framework'], ['the 90-day loop', 'ninety days'], ['a caveat (not a prediction)', 'not a prediction'],
    ];
    for (const [label, key] of musts) {
      out.push(all.includes(key) ? ['ok', `Mentions ${label}`] : ['warn', `Missing: ${label}`]);
    }
    // inspiration-video gap checklist (reference structure, generic)
    const first = scenes[0];
    out.push(first && /score|result|came back/i.test(first.vo) ? ['ok', 'Inspiration format: hook previews the result'] : ['warn', 'Inspiration format: hook does not preview the result']);
    const last = scenes[scenes.length - 1];
    out.push(last && /comment|your turn|tell me/i.test(`${last.vo} ${last.onscreen}`) ? ['ok', 'Inspiration format: ends on a question for the viewer'] : ['warn', 'Inspiration format: no closing question for the viewer']);
    out.push(/guarantee|promise you/i.test(all) ? ['warn', 'Guarantee or promise mentioned: remove it'] : ['ok', 'No guarantee or promise claimed']);
    out.push(scenes.some(s => /caveat|honest part|can't tell/i.test(`${s.name} ${s.vo}`)) ? ['ok', 'Inspiration format: a stress-test / caveat scene exists'] : ['warn', 'Inspiration format: no stress-test scene']);
    return out;
  }
  function renderSanity() {
    const icon = { ok: '✓', warn: '⚠', fail: '✗' };
    const color = { ok: 'var(--ok)', warn: 'var(--brand)', fail: 'var(--bad)' };
    const res = runSanity();
    const count = (l) => res.filter(r => r[0] === l).length;
    $('sanityList').innerHTML =
      `<div class="stat" style="margin-bottom:8px">✓ ${count('ok')} · ⚠ ${count('warn')} · ✗ ${count('fail')}</div>` +
      res.map(([l, t]) => `<div style="padding:3px 0"><span style="color:${color[l]};font-weight:800">${icon[l]}</span> ${esc(t)}</div>`).join('');
  }

  function stats() {
    const words = scenes.reduce((n, s) => n + wordCount(s.vo), 0);
    $('sceneCount').textContent = scenes.length;
    $('wordCount').textContent = words;
    $('runtime').textContent = `${Math.round((words / WPM) * 60)}s`;
    const ph = scenes.filter(s => /\[[^\]]*\]/.test((s.vo || '') + ' ' + (s.onscreen || ''))).length;
    $('flags').textContent = ph ? `⚠ ${ph} scene(s) still have [placeholders]` : '';
    renderSanity();
  }

  function render() {
    $('scenes').innerHTML = scenes.map((s, i) => `
      <div class="scene" id="scene-${esc(s.id)}" data-i="${i}">
        <div class="scene-head">
          <input type="text" data-f="id" value="${esc(s.id)}" style="max-width:70px">
          <input type="text" data-f="name" value="${esc(s.name)}">
          <input type="text" data-f="time" value="${esc(s.time)}" style="max-width:130px">
          <button class="btn" data-act="listen" title="Listen to this scene with Kokoro">🔊</button>
          <button class="btn" data-act="up" title="Move up">↑</button>
          <button class="btn" data-act="down" title="Move down">↓</button>
          <button class="btn" data-act="dup" title="Duplicate">⧉</button>
          <button class="btn danger" data-act="del" title="Delete">🗑</button>
        </div>
        <div class="scene-head">
          <input type="text" data-f="path" value="${esc(s.path)}" placeholder="Path" style="min-width:180px">
          <input type="text" data-f="framing" value="${esc(s.framing)}" placeholder="Framing" style="max-width:170px">
        </div>
        <label>Voiceover <span class="stat">(${wordCount(s.vo)} words)</span></label>
        <textarea data-f="vo">${esc(s.vo)}</textarea>
        <label>On-screen text</label>
        <textarea data-f="onscreen" style="min-height:44px">${esc(s.onscreen)}</textarea>
        <label>Visual / shot</label>
        <textarea data-f="visual" style="min-height:44px">${esc(s.visual)}</textarea>
        <div class="toolbar" style="margin:8px 0 4px"><span class="stat">🎨 Visual refs:</span><a class="pill gold" href="/graphics#scene-${esc(s.id)}" style="text-decoration:none">🖌️ Graphics for ${esc(s.id)}</a> <a class="pill gold" href="/emojis#script-${esc(s.id)}" style="text-decoration:none">😀 Emojis for ${esc(s.id)}</a> <a class="pill gold" href="/media#scene-${esc(s.id)}" style="text-decoration:none">📼 Media for ${esc(s.id)}</a></div>
        ${(s.researchRefs && s.researchRefs.length) ? `<div class="toolbar" style="margin:8px 0 4px"><span class="stat">🔎 Research refs:</span>${s.researchRefs.map(r => `<a class="pill green" href="/research#${esc(r.anchor)}" style="text-decoration:none">${esc(r.label || r.anchor)}</a>`).join(' ')}</div>` : ''}
        <label>Feedback on this scene <span class="stat">(not saved into the script)</span></label>
        <textarea class="scene-note" data-note="${esc(s.id)}" placeholder="Feedback for ${esc(s.id)}…" style="min-height:48px">${esc(notes.scenes[s.id] || '')}</textarea>
      </div>`).join('');
    stats();
    saveNotes();
    // Deep links such as /script#scene-S3 (from /research, /graphics, /emojis): the cards render after load, so scroll once here.
    if (!render.scrolled && /^#scene-/.test(location.hash)) { render.scrolled = true; document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: 'start' }); }
  }

  $('scenes').addEventListener('input', (e) => {
    if (e.target.dataset.note) {
      notes.scenes[e.target.dataset.note] = e.target.value;
      saveNotes();
      logActivity(`feedback note on ${e.target.dataset.note}`);
      return;
    }
    const card = e.target.closest('.scene');
    if (!card || !e.target.dataset.f) return;
    const s = scenes[Number(card.dataset.i)];
    s[e.target.dataset.f] = e.target.value;
    const f = e.target.dataset.f;
    logActivity(`edited ${s.id} ${f}: "${String(e.target.value).slice(0, 120)}"`);
    if (e.target.dataset.f === 'vo') card.querySelector('label').innerHTML = `Voiceover <span class="stat">(${wordCount(s.vo)} words)</span>`;
    stats();
  });

  $('scenes').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const i = Number(btn.closest('.scene').dataset.i);
    const act = btn.dataset.act;
    if (act === 'listen') {
      listenScene(i);
      return;
    }
    logActivity(`${act === 'del' ? 'deleted' : act === 'dup' ? 'duplicated' : 'moved'} scene ${scenes[i].id} (${act})`);
    if (act === 'del') scenes.splice(i, 1);
    if (act === 'dup') scenes.splice(i + 1, 0, JSON.parse(JSON.stringify(scenes[i])));
    if (act === 'up' && i > 0) [scenes[i - 1], scenes[i]] = [scenes[i], scenes[i - 1]];
    if (act === 'down' && i < scenes.length - 1) [scenes[i + 1], scenes[i]] = [scenes[i], scenes[i + 1]];
    render();
  });

  $('generalNote').addEventListener('input', (e) => { notes.general = e.target.value; saveNotes(); logActivity('general feedback edited'); });
  $('versionSelect').addEventListener('change', (e) => selectVersion(e.target.value));
  $('addScene').onclick = () => {
    const n = scenes.length + 1;
    scenes.push({ id: `S${n}`, time: '', name: 'New scene', path: 'Core', framing: '', vo: '', onscreen: '', visual: '' });
    logActivity(`added scene S${n}`);
    render();
  };

  function versionsText() {
    return scenes.map(s => `${s.id} · ${s.time} · ${s.name}\nVO: ${s.vo}\nON-SCREEN: ${s.onscreen}\nVISUAL: ${s.visual}`).join('\n\n');
  }

  // ---------- screenplay download (plain text, screenplay layout) ----------
  function wrapText(text, width) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > width) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function screenplayText() {
    const v = ours.versions.find(x => x.id === ours.selectedId);
    const label = v ? v.label : 'current';
    const CUE = ' '.repeat(22);     // character name column
    const DLG = ' '.repeat(10);     // dialogue column
    const out = [];
    const center = (t) => ' '.repeat(Math.max(0, Math.floor((60 - t.length) / 2))) + t;
    out.push('', '', center(String(meta.title || 'FORWARD DEPLOYED ENGINEER VIDEO').toUpperCase()), center('Screenplay for review'), '',
      center(`Script version: ${label}`), center(`Scenes: ${scenes.length} · Words: ${scenes.reduce((n, s) => n + wordCount(s.vo), 0)}`),
      center('Draft. Source: the script editor. Review notes appear in brackets.'), '', '', '');
    for (const s of scenes) {
      const onCam = /face/i.test(s.framing || '');
      out.push('', `${onCam ? 'INT. STUDIO - DAY' : 'INSERT - SCREEN'} (${s.id} · ${s.time || 'no time set'} · ${s.name})`.toUpperCase(), '');
      if (s.visual) wrapText(`Visual: ${s.visual}`, 60).forEach(l => out.push(l));
      if (s.framing) wrapText(`Framing: ${s.framing}`, 60).forEach(l => out.push(l));
      if (s.onscreen) wrapText(`ON SCREEN: ${s.onscreen}`, 60).forEach(l => out.push(l));
      if (s.vo) {
        out.push('', CUE + (onCam ? 'RIFAT (ON CAMERA)' : 'RIFAT (V.O.)'));
        wrapText(s.vo, 35).forEach(l => out.push(DLG + l));
      }
      const note = (notes.scenes[s.id] || '').trim();
      if (note) { out.push('', ...wrapText(`[REVIEW NOTE: ${note}]`, 60)); }
    }
    const general = (notes.general || '').trim();
    out.push('', 'FADE OUT.', 'END.', '');
    if (general) out.push('', '[GENERAL REVIEW NOTE: ' + general + ']');
    return out.join('\n');
  }

  $('downloadScreenplay').onclick = () => {
    const v = ours.versions.find(x => x.id === ours.selectedId);
    const slug = (v ? v.label : 'current').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'current';
    const blob = new Blob([screenplayText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delivery-pilot-intro-screenplay-${slug}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Screenplay downloaded.', 'ok');
    logActivity('downloaded screenplay');
  };

  $('copyText').onclick = async () => {
    try { await navigator.clipboard.writeText(versionsText()); setStatus('Copied script text.', 'ok'); logActivity('copied script text'); }
    catch { setStatus('Clipboard blocked by the browser.', 'err'); }
  };

  $('copyFeedback').onclick = async () => {
    const v = ours.versions.find(x => x.id === ours.selectedId);
    const lines = ['# Script feedback', `Script: ${v ? v.label : 'current'}`, `Scenes: ${scenes.length} · ${$('wordCount').textContent} words · ${$('runtime').textContent}`, ''];
    if (notes.general.trim()) lines.push('## General', notes.general.trim(), '');
    const withNotes = scenes.filter(s => (notes.scenes[s.id] || '').trim());
    if (withNotes.length) {
      lines.push('## Scenes');
      for (const s of withNotes) lines.push(`- **${s.id} ${s.name}** (${s.time}, ${s.path || 'Core'}): ${notes.scenes[s.id].trim()}`);
    }
    if (!notes.general.trim() && !withNotes.length) { setStatus('No feedback notes to copy yet.', 'err'); return; }
    try { await navigator.clipboard.writeText(lines.join('\n')); setStatus('Feedback copied. Paste it to Claude.', 'ok'); logActivity(`copied feedback (${withNotes.length} scene notes)`); flushActivity(); }
    catch { setStatus('Clipboard blocked by the browser.', 'err'); }
  };

  // Field-level changes against the selected version, so visual/shot and other edits are recorded in the version.
  function changesSinceSelected() {
    const base = ours.versions.find(v => v.id === ours.selectedId);
    if (!base) return [];
    const fields = ['time', 'name', 'path', 'framing', 'vo', 'onscreen', 'visual'];
    const out = [];
    const baseById = Object.fromEntries(base.scenes.map(s => [s.id, s]));
    const curIds = new Set(scenes.map(s => s.id));
    for (const s of scenes) {
      const b = baseById[s.id];
      if (!b) { out.push(`${s.id} added`); continue; }
      for (const f of fields) {
        if ((b[f] || '') !== (s[f] || '')) out.push(f === 'visual' ? `${s.id} visual/shot → "${(s[f] || '').slice(0, 160)}"` : `${s.id} ${f}`);
      }
    }
    for (const b of base.scenes) if (!curIds.has(b.id)) out.push(`${b.id} removed`);
    return out;
  }

  $('save').onclick = async () => {
    await flushActivity();
    const label = $('label').value.trim() || `v${ours.versions.length + 1}`;
    const changes = changesSinceSelected();
    const userNotes = $('notes').value.trim();
    const autoNotes = changes.length ? `Changes: ${changes.join('; ')}` : '';
    const body = JSON.stringify({ label, notes: [userNotes, autoNotes].filter(Boolean).join(' · '), scenes });
    $('save').disabled = true;
    try {
      const res = await fetch('/api/scripts?doc=ours', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      if (!res.ok) throw new Error((await res.json()).error || res.status);
      const created = await res.json();
      $('label').value = '';
      $('notes').value = '';
      await loadOurs(false);
      ours.selectedId = created.id;
      selectVersion(created.id, false);
      setStatus(`Saved as ${label}.`, 'ok');
    } catch (err) {
      setStatus('Save failed: ' + err.message, 'err');
    } finally {
      $('save').disabled = false;
    }
  };

  $('reset').onclick = () => selectVersion(ours.selectedId);

  function renderVersions() {
    $('versions').innerHTML = [...ours.versions].reverse().map(v => `
      <div class="card">
        <div><span class="pill ${v.id === ours.selectedId ? 'green' : 'gold'}">${esc(v.label)}</span><span class="stat">${new Date(v.createdAt).toLocaleString()}</span></div>
        <p class="stat" style="margin:8px 0">${esc(v.notes) || '<i>no notes</i>'}</p>
        <p class="stat">${v.scenes.length} scenes · ${v.scenes.reduce((n, s) => n + wordCount(s.vo), 0)} words</p>
        <button class="btn" data-restore="${esc(v.id)}">Open this version</button>
      </div>`).join('');
  }
  $('versions').addEventListener('click', (e) => {
    const id = e.target.dataset.restore;
    if (id) selectVersion(id);
  });

  // ---------- competitor reference (right side) ----------
  async function loadComp() {
    const res = await fetch('/api/scripts?doc=competitor');
    const cdata = await res.json();
    comp.versions = cdata.versions || [];
    const cmeta = cdata.meta || {};
    $('compTitle').textContent = cmeta.title || 'Reference video';
    $('compFormat').textContent = cmeta.format || '';
    if ($('compHeadingTitle')) $('compHeadingTitle').textContent = cmeta.title || 'Reference video';
    $('compVersion').innerHTML = [...comp.versions].reverse().map(v =>
      `<option value="${esc(v.id)}">${esc(v.label)} · ${new Date(v.createdAt).toLocaleDateString()}</option>`).join('');
    showComp(comp.versions[comp.versions.length - 1]);
  }
  function showComp(v) {
    if (!v) return;
    $('compScenes').innerHTML = v.scenes.map(s => `
      <div class="scene">
        <div class="scene-head"><span class="pill">${esc(s.id)}</span><b>${esc(s.name)}</b><span class="stat">${esc(s.time)}</span></div>
        <p style="margin:6px 0">${esc(s.vo)}</p>
        <div class="stat" style="font-size:13px">ON-SCREEN: ${esc(s.onscreen)}</div>
        <div class="stat" style="font-size:13px;margin-top:4px">OUR ANSWER: ${esc(s.visual)}</div>
      </div>`).join('');
  }
  $('compVersion').addEventListener('change', (e) => showComp(comp.versions.find(v => v.id === e.target.value)));


  // ---------- Kokoro listen buttons ----------
  const TTS_PREF_KEY = 'dp-kokoro-prefs';
  const ttsPrefs = (() => { try { return JSON.parse(localStorage.getItem(TTS_PREF_KEY) || '{}'); } catch (e) { return {}; } })();
  let ttsStopAll = false;
  function ttsVoice() { return ($('ttsVoice') && $('ttsVoice').value) || ttsPrefs.voice || 'bm_daniel'; }
  function ttsSpeed() { return Number(($('ttsSpeed') && $('ttsSpeed').value) || ttsPrefs.speed || 1); }
  function saveTtsPrefs() {
    try { localStorage.setItem(TTS_PREF_KEY, JSON.stringify({ voice: ttsVoice(), speed: ttsSpeed() })); } catch (e) {}
  }
  window.addEventListener('kokoro-state', (e) => {
    const d = e.detail || {};
    if (d.state === 'synth' && d.label) setStatus(`⏳ synthesizing ${d.label}…`);
    if (d.state === 'playing' && d.label) setStatus(`🔊 playing ${d.label}`);
    if (d.state === 'idle') setStatus('');
    if (d.state === 'error') setStatus(`Kokoro: ${d.error} — start it on /kokoro`, 'err');
  });
  async function kokoroReady() {
    if (!window.KokoroCtl) { setStatus('Kokoro helper still loading, try again.', 'err'); return false; }
    const s = await window.KokoroCtl.status();
    const pill = $('kokoroPill');
    if (pill) {
      pill.textContent = s.ok ? '🔊 Kokoro ready' : '🔊 Kokoro offline';
      pill.title = s.detail;
      pill.style.borderColor = s.ok ? 'var(--ok)' : 'var(--brand)';
    }
    if (!s.ok) setStatus(`Kokoro offline (${s.detail}). Start it with tools/kokoro/start.sh or on /kokoro.`, 'err');
    return s.ok;
  }
  async function listenScene(i) {
    const s = scenes[i];
    if (!s) return;
    if (!window.KokoroCtl) { setStatus('Kokoro helper still loading, try again.', 'err'); return; }
    if (window.KokoroCtl.isSpeaking(s.id)) { window.KokoroCtl.stop(); return; }
    if (!(await kokoroReady())) return;
    try { await window.KokoroCtl.speak(s.vo, { label: s.id, voice: ttsVoice(), speed: ttsSpeed() }); }
    catch (err) { setStatus(`Kokoro: ${err.message}`, 'err'); }
  }
  async function listenAllScenes() {
    if (!(await kokoroReady())) return;
    ttsStopAll = false;
    for (const s of scenes) {
      if (ttsStopAll) break;
      try { await window.KokoroCtl.speak(s.vo, { label: s.id, voice: ttsVoice(), speed: ttsSpeed() }); }
      catch (err) { setStatus(`Kokoro: ${err.message}`, 'err'); break; }
    }
    if (!ttsStopAll) setStatus('Finished reading the script.', 'ok');
  }

  // ---------- teleprompter (our script) ----------
  let tpIndex = 0;
  function showTeleprompter(i) {
    if (!scenes.length) return;
    tpIndex = Math.max(0, Math.min(scenes.length - 1, i));
    const s = scenes[tpIndex];
    $('tpScene').textContent = `${s.id} · ${s.name} · ${s.time}`;
    $('tpText').textContent = s.vo || '(empty voiceover)';
    $('tpFraming').textContent = s.framing ? `Framing: ${s.framing}` : '';
    $('tpCount').textContent = `${tpIndex + 1} / ${scenes.length}`;
    $('tp').style.display = 'flex';
  }
  $('teleprompt').onclick = () => showTeleprompter(0);
  $('tpPrev').onclick = () => showTeleprompter(tpIndex - 1);
  $('tpNext').onclick = () => showTeleprompter(tpIndex + 1);
  $('tpClose').onclick = () => { $('tp').style.display = 'none'; };
  document.addEventListener('keydown', (e) => {
    if ($('tp').style.display !== 'flex') return;
    if (e.key === 'ArrowRight') showTeleprompter(tpIndex + 1);
    if (e.key === 'ArrowLeft') showTeleprompter(tpIndex - 1);
    if (e.key === 'Escape') $('tp').style.display = 'none';
  });

  fetch('/spec/reviews/script-review-v3.md')
    .then(r => r.ok ? r.text() : Promise.reject(r.status))
    .then(md => { $('review').innerHTML = window.marked ? marked.parse(md) : '<pre>' + esc(md) + '</pre>'; })
    .catch(() => { $('review').innerHTML = '<p class="stat flag">Could not load the review.</p>'; });

  if ($('ttsVoice')) $('ttsVoice').value = ttsPrefs.voice || 'bm_daniel';
  if ($('ttsSpeed')) $('ttsSpeed').value = String(ttsPrefs.speed || 1);
  if ($('ttsVoice')) $('ttsVoice').addEventListener('change', saveTtsPrefs);
  if ($('ttsSpeed')) $('ttsSpeed').addEventListener('change', saveTtsPrefs);
  if ($('listenAll')) $('listenAll').addEventListener('click', listenAllScenes);
  if ($('listenStop')) $('listenStop').addEventListener('click', () => { ttsStopAll = true; if (window.KokoroCtl) window.KokoroCtl.stop(); setStatus('Stopped.', ''); });
  kokoroReady();

  loadNotes().then(() => Promise.all([loadOurs(false), loadComp()]))
    .then(() => setStatus(`Loaded ${ours.versions.length} version(s) of ours and ${comp.versions.length} of the reference.`, 'ok'))
    .catch(err => setStatus(err.message, 'err'));
})();
