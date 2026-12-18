// Kokoro TTS controls shared by every page (loaded by nav.js).
// Works with the local Kokoro API through /api/kokoro/speak; fails soft on Fly.io.
// Also renders a bottom "Kokoro network" panel so every request, cache hit and error is visible.
(function () {
  const DEFAULT_VOICE = 'bm_daniel';
  const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const cache = new Map();
  const state = { audio: null, key: null, token: 0, playing: false, label: '' };

  // ---------- network debug panel ----------
  const net = { entries: [], open: false, requests: 0, bytes: 0, errors: 0, hits: 0, base: '' };
  const NET_LIMIT = 120;
  const fmtBytes = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n > 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function netPush(kind, label, detail = {}) {
    if (kind === 'request') net.requests += 1;
    if (kind === 'response') net.bytes += Number(detail.bytes) || 0;
    if (kind === 'error') net.errors += 1;
    if (kind === 'cache') net.hits += 1;
    net.entries.push({ at: new Date(), kind, label, detail });
    if (net.entries.length > NET_LIMIT) net.entries.shift();
    renderNet();
    if (!net.open && (kind === 'request' || kind === 'error')) setNetOpen(true);
  }

  function ensureNetDom() {
    if (document.getElementById('kokoro-net-toggle')) return;
    const style = document.createElement('style');
    style.textContent = `
      #kokoro-net-toggle { position: fixed; right: 16px; bottom: 16px; z-index: 80; background: #101a33; color: #e6edf7; border: 1px solid #2a3a5c; border-radius: 999px; padding: 8px 13px; font: 700 12px/1 ui-monospace, monospace; cursor: pointer; box-shadow: 0 8px 25px rgba(0,0,0,.45); }
      #kokoro-net-toggle:hover { border-color: #f59e0b; color: #fff; }
      #kokoro-net { display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: 79; background: #070c17; color: #cdd8ea; border-top: 1px solid #2a3a5c; box-shadow: 0 -12px 40px rgba(0,0,0,.55); font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; }
      #kokoro-net.open { display: block; }
      #kokoro-net header { display: flex; gap: 10px; align-items: center; padding: 7px 12px; background: #0c1526; border-bottom: 1px solid #1d2b45; }
      #kokoro-net header b { color: #f59e0b; }
      #kokoro-net .net-sum { color: #8fa3c4; }
      #kokoro-net .net-btn { background: #16213a; color: #cdd8ea; border: 1px solid #2a3a5c; border-radius: 6px; padding: 3px 8px; font: 700 11px/1 ui-monospace, monospace; cursor: pointer; }
      #kokoro-net .net-body { max-height: 230px; overflow: auto; padding: 6px 12px 12px; }
      #kokoro-net .entry { border-bottom: 1px solid #131f33; padding: 3px 0; }
      #kokoro-net .entry summary { cursor: pointer; list-style: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #kokoro-net .entry summary::-webkit-details-marker { display: none; }
      #kokoro-net .t { color: #64748b; }
      #kokoro-net .k { display: inline-block; min-width: 62px; font-weight: 800; }
      #kokoro-net .k.request { color: #38bdf8; }
      #kokoro-net .k.response { color: #34d399; }
      #kokoro-net .k.cache { color: #f59e0b; }
      #kokoro-net .k.error { color: #f87171; }
      #kokoro-net .k.play, #kokoro-net .k.status { color: #a78bfa; }
      #kokoro-net pre { white-space: pre-wrap; word-break: break-all; margin: 4px 0 6px 74px; color: #9fb0cc; }
    `;
    document.head.appendChild(style);

    const toggle = document.createElement('button');
    toggle.id = 'kokoro-net-toggle';
    toggle.type = 'button';
    toggle.title = 'Show how the Kokoro requests travel';
    toggle.textContent = '🌐 Kokoro network';
    toggle.addEventListener('click', () => setNetOpen(!net.open));
    document.body.appendChild(toggle);

    const panel = document.createElement('section');
    panel.id = 'kokoro-net';
    panel.setAttribute('aria-label', 'Kokoro network debugger');
    panel.innerHTML = `
      <header>
        <b>🌐 Kokoro network</b>
        <span class="net-sum" id="kokoro-net-sum"></span>
        <span style="flex:1"></span>
        <button class="net-btn" type="button" id="kokoro-net-copy">📋 Copy log</button>
        <button class="net-btn" type="button" id="kokoro-net-clear">Clear</button>
        <button class="net-btn" type="button" id="kokoro-net-close">Close</button>
      </header>
      <div class="net-body" id="kokoro-net-body"></div>`;
    document.body.appendChild(panel);
    panel.querySelector('#kokoro-net-close').addEventListener('click', () => setNetOpen(false));
    panel.querySelector('#kokoro-net-clear').addEventListener('click', () => {
      net.entries = []; net.requests = 0; net.bytes = 0; net.errors = 0; net.hits = 0; renderNet();
    });
    panel.querySelector('#kokoro-net-copy').addEventListener('click', async () => {
      const text = JSON.stringify({
        page: location.href,
        base: net.base || 'unknown',
        summary: { requests: net.requests, bytes: net.bytes, errors: net.errors, cacheHits: net.hits },
        entries: net.entries.map((e) => ({ at: e.at.toISOString(), kind: e.kind, label: e.label, detail: e.detail })),
      }, null, 2);
      try { await navigator.clipboard.writeText(text); panel.querySelector('#kokoro-net-copy').textContent = '✅ Copied'; }
      catch { console.log(text); panel.querySelector('#kokoro-net-copy').textContent = '⚠️ See console'; }
      setTimeout(() => { panel.querySelector('#kokoro-net-copy').textContent = '📋 Copy log'; }, 1500);
    });
    renderNet();
  }

  function renderNet() {
    ensureNetDom();
    const panel = document.getElementById('kokoro-net');
    if (!panel) return;
    panel.classList.toggle('open', net.open);
    panel.querySelector('#kokoro-net-sum').textContent = `${net.requests} req · ${fmtBytes(net.bytes)} · ${net.hits} cache · ${net.errors} err${net.base ? ` · ${net.base}` : ''}`;
    panel.querySelector('#kokoro-net-body').innerHTML = net.entries.slice().reverse().map((e) => `
      <details class="entry">
        <summary><span class="t">${e.at.toLocaleTimeString()}</span> <span class="k ${e.kind}">${e.kind.toUpperCase()}</span> ${esc(e.label)}</summary>
        <pre>${esc(JSON.stringify(e.detail, null, 2))}</pre>
      </details>`).join('') || '<div class="t" style="padding:6px 0">No Kokoro traffic yet. Click a 🔊 Listen button.</div>';
  }

  function setNetOpen(open) {
    net.open = open;
    try { localStorage.setItem('dp-kokoro-net-open', open ? '1' : '0'); } catch (e) {}
    renderNet();
  }

  const emit = (name, detail = {}) => {
    state.playing = name === 'playing';
    window.dispatchEvent(new CustomEvent('kokoro-state', { detail: { state: name, ...detail } }));
  };
  const keyFor = (text, voice, speed) => `${voice}|${speed}|${text}`;

  async function fetchAudio(text, voice, speed) {
    const key = keyFor(text, voice, speed);
    if (cache.has(key)) {
      netPush('cache', 'hit — replaying from memory, no request', { chars: text.length, voice, speed });
      return cache.get(key);
    }
    const body = { text, voice, speed };
    const t0 = performance.now();
    netPush('request', 'POST /api/kokoro/speak', {
      method: 'POST',
      url: `${location.origin}/api/kokoro/speak`,
      body: { ...body, text: `${text.slice(0, 120)}${text.length > 120 ? '…' : ''}` },
      chars: text.length,
      note: net.base ? `workspace proxies to ${net.base}/v1/audio/speech` : 'workspace proxies to KOKORO_BASE/v1/audio/speech',
    });
    let res;
    try {
      res = await fetch('/api/kokoro/speak', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      netPush('error', `network error after ${ms} ms`, { error: err.message, url: '/api/kokoro/speak', ms });
      throw err;
    }
    if (!res.ok) {
      const ms = Math.round(performance.now() - t0);
      let message = `HTTP ${res.status}`;
      try { const j = await res.json(); if (j && j.error) message = j.error; } catch (e) {}
      netPush('error', `${message} · ${ms} ms`, { status: res.status, error: message, ms, url: '/api/kokoro/speak' });
      throw new Error(message);
    }
    const blob = await res.blob();
    const ms = Math.round(performance.now() - t0);
    netPush('response', `200 · ${fmtBytes(blob.size)} · ${ms} ms`, {
      status: res.status,
      type: res.headers.get('content-type') || 'audio/mpeg',
      bytes: blob.size,
      ms,
      voice,
      speed,
      hop: 'this page → workspace /api/kokoro/speak → KOKORO_BASE/v1/audio/speech',
    });
    const url = URL.createObjectURL(blob);
    cache.set(key, url);
    if (cache.size > 40) {
      const [oldKey, oldUrl] = cache.entries().next().value;
      cache.delete(oldKey);
      URL.revokeObjectURL(oldUrl);
    }
    return url;
  }

  function stop() {
    state.token += 1;
    if (state.audio) {
      try { state.audio.pause(); state.audio.currentTime = 0; } catch (e) {}
    }
    const label = state.label;
    state.audio = null;
    state.key = null;
    state.label = '';
    if (label) netPush('play', `stopped ${label}`, { label });
    emit('idle');
  }

  async function speak(text, opts = {}) {
    const clean = String(text || '').trim();
    if (!clean) throw new Error('Nothing to read');
    const voice = opts.voice || DEFAULT_VOICE;
    const speed = Number(opts.speed) || 1;
    stop();
    const token = state.token;
    state.label = opts.label || '';
    netPush('play', `speak ${state.label || 'line'} (${voice}, ${speed}×, ${clean.length} chars)`, { label: state.label, voice, speed, chars: clean.length });
    emit('synth', { label: state.label });
    try {
      const url = await fetchAudio(clean, voice, speed);
      if (token !== state.token) return false;
      const audio = new Audio(url);
      state.audio = audio;
      state.key = keyFor(clean, voice, speed);
      emit('playing', { label: state.label });
      netPush('play', `playing ${state.label || 'line'}`, { src: 'blob:', label: state.label });
      await new Promise((resolve, reject) => {
        audio.onended = resolve;
        audio.onerror = () => reject(new Error('Audio playback failed'));
        audio.play().catch(reject);
      });
      if (token === state.token) {
        netPush('play', `finished ${state.label || 'line'}`, { label: state.label });
        emit('idle');
      }
      return true;
    } catch (err) {
      const blocked = /NotAllowed|interact|autoplay/i.test(err.message || '');
      const message = blocked
        ? 'Chrome blocked autoplay — click 🔊 again'
        : IS_LOCAL ? err.message : `${err.message} — Kokoro runs on your Mac: open localhost:8080 or use the Send to Kokoro TTS extension`;
      netPush(blocked ? 'play' : 'error', message, { label: state.label, error: err.message });
      if (token === state.token) emit('error', { label: state.label, error: message });
      throw new Error(message);
    }
  }

  let statusCache = { at: 0, value: null };
  async function status(force = false) {
    if (!IS_LOCAL) {
      const hosted = { ok: false, hosted: true, docker: false, container: false, detail: 'hosted page: open localhost:8080, or use the Send to Kokoro TTS extension which calls your Mac directly' };
      netPush('status', 'hosted page — using the local/extension path', hosted);
      return hosted;
    }
    if (!force && statusCache.value && Date.now() - statusCache.at < 20000) {
      netPush('status', 'cached readiness', statusCache.value);
      return statusCache.value;
    }
    const t0 = performance.now();
    netPush('status', 'GET /api/prereq-status', { url: `${location.origin}/api/prereq-status` });
    try {
      const res = await fetch('/api/prereq-status', { cache: 'no-store' });
      const j = await res.json();
      const value = {
        ok: Boolean(j.kokoro && j.kokoro.ok),
        detail: (j.kokoro && j.kokoro.detail) || 'unknown',
        docker: j.docker && j.docker.ok,
        container: j.container && j.container.ok,
      };
      net.base = value.detail && /on (http[^ ]+)/.exec(value.detail) ? /on (http[^ ]+)/.exec(value.detail)[1] : net.base;
      statusCache = { at: Date.now(), value };
      netPush('status', `${value.ok ? 'ready' : 'offline'} · ${Math.round(performance.now() - t0)} ms`, { ...value, base: net.base, ms: Math.round(performance.now() - t0) });
      return value;
    } catch (e) {
      const value = { ok: false, detail: 'backend unreachable', docker: false, container: false };
      statusCache = { at: Date.now(), value };
      netPush('error', 'GET /api/prereq-status failed', { error: e.message, ms: Math.round(performance.now() - t0) });
      return value;
    }
  }

  window.KokoroCtl = {
    speak,
    stop,
    status,
    voice: DEFAULT_VOICE,
    get playing() { return state.playing; },
    get label() { return state.label; },
    isSpeaking: (label) => state.playing && state.label === label,
  };
  window.KokoroNet = { open: () => setNetOpen(true), close: () => setNetOpen(false), get entries() { return net.entries.slice(); } };

  // Remember the panel state across page loads.
  try { net.open = localStorage.getItem('dp-kokoro-net-open') === '1'; } catch (e) {}
  ensureNetDom();

  // Any element with data-kokoro="text" or data-kokoro-from="selector" becomes a listen button.
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-kokoro], [data-kokoro-from]');
    if (!el) return;
    e.preventDefault();
    const text = el.dataset.kokoro || (el.dataset.kokoroFrom ? (document.querySelector(el.dataset.kokoroFrom) || {}).value : '');
    const label = el.dataset.kokoroLabel || 'line';
    if (window.KokoroCtl.isSpeaking(label)) { window.KokoroCtl.stop(); return; }
    const old = el.textContent;
    try {
      el.textContent = '⏳ …';
      await window.KokoroCtl.speak(text, { label });
    } catch (err) {
      el.textContent = old;
      el.title = `Kokoro: ${err.message}`;
      return;
    }
    el.textContent = old;
  });
})();
