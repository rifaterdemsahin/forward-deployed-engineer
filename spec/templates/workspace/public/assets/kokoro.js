// Read-aloud controls shared by every page (loaded by nav.js), spec §17 + §17.1.
// Three voices through /api/tts/speak: Kokoro (local, Mac only, fails soft on Fly.io),
// Fish Audio S3 Pro (free) and HeyGen Voice Turbo (free) (keys on the server, from Azure Key Vault).
// While a voice reads highlighted page text, the word being spoken is highlighted (CSS Custom Highlight API).
// Also renders a bottom "Kokoro network" panel so every request, cache hit and error is visible.
(function () {
  const DEFAULT_VOICE = 'bm_daniel';
  const PROVIDERS = {
    kokoro: { label: '🔊 Kokoro', short: 'Kokoro' },
    fish: { label: '🐟 Fish Audio S3 Pro (free)', short: 'Fish Audio' },
    heygen: { label: '🎙️ HeyGen Voice Turbo (free)', short: 'HeyGen' },
  };
  const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const cache = new Map();
  const state = { audio: null, key: null, token: 0, playing: false, label: '', provider: 'kokoro', hl: null };
  // The chosen voice is a UI preference (spec §16.11 allows it in the browser).
  try { const p = localStorage.getItem('dp-tts-provider'); if (PROVIDERS[p]) state.provider = p; } catch (e) {}
  function setProvider(p) {
    if (!PROVIDERS[p]) return state.provider;
    state.provider = p;
    try { localStorage.setItem('dp-tts-provider', p); } catch (e) {}
    window.dispatchEvent(new CustomEvent('tts-provider', { detail: { provider: p } }));
    return p;
  }

  // ---------- word highlight while reading ----------
  // Ranges for each word inside the DOM Range that was selected; painted with ::highlight(tts-word).
  const HL_OK = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
  function wordRanges(range) {
    if (!range || !HL_OK) return [];
    const root = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentNode;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (range.intersectsNode(n) && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const out = [];
    for (let n = walker.nextNode(); n && out.length < 3000; n = walker.nextNode()) {
      const from = n === range.startContainer ? range.startOffset : 0;
      const to = n === range.endContainer ? range.endOffset : n.nodeValue.length;
      const re = /\S+/g; let m;
      const text = n.nodeValue;
      while ((m = re.exec(text))) {
        const a = m.index, b = m.index + m[0].length;
        if (b <= from || a >= to) continue;
        const r = document.createRange();
        r.setStart(n, Math.max(a, from)); r.setEnd(n, Math.min(b, to));
        out.push({ r, w: m[0] });
      }
    }
    return out;
  }
  // Spread the audio over the words by length (+ a pause after punctuation) unless the voice gave timings.
  function wordTimes(words, duration, timed) {
    if (timed && timed.length && Math.abs(timed.length - words.length) <= Math.max(2, words.length * 0.1)) {
      return words.map((_, i) => { const t = timed[Math.min(i, timed.length - 1)]; return { start: t.start, end: t.end }; });
    }
    const weight = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2 + (/[.!?;:]$/.test(w) ? 4 : /,$/.test(w) ? 2 : 0);
    const total = words.reduce((s, x) => s + weight(x.w), 0) || 1;
    let at = 0;
    return words.map((x) => { const d = (weight(x.w) / total) * duration; const t = { start: at, end: at + d }; at += d; return t; });
  }
  function ensureHlStyle() {
    if (document.getElementById('tts-hl-style')) return;
    const st = document.createElement('style');
    st.id = 'tts-hl-style';
    st.textContent = '::highlight(tts-word){background:#f59e0b;color:#111}::highlight(tts-span){background:rgba(167,139,250,.22)}';
    document.head.appendChild(st);
  }
  function clearHighlight() {
    if (state.hl) { cancelAnimationFrame(state.hl.raf); state.hl = null; }
    if (HL_OK) { CSS.highlights.delete('tts-word'); CSS.highlights.delete('tts-span'); }
  }
  function startHighlight(audio, range, timed) {
    clearHighlight();
    const words = wordRanges(range);
    if (!words.length) return;
    ensureHlStyle();
    try { window.getSelection()?.removeAllRanges(); } catch (e) {}
    CSS.highlights.set('tts-span', new Highlight(range));
    const hl = { raf: 0, idx: -1, times: null };
    state.hl = hl;
    const tick = () => {
      if (state.hl !== hl) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      if (dur && !hl.times) hl.times = wordTimes(words, dur, timed);
      if (hl.times) {
        const t = audio.currentTime;
        let i = hl.idx < 0 ? 0 : hl.idx;
        while (i < hl.times.length - 1 && t >= hl.times[i].end) i++;
        if (i !== hl.idx) {
          hl.idx = i;
          CSS.highlights.set('tts-word', new Highlight(words[i].r));
          const rect = words[i].r.getBoundingClientRect();
          if (rect.top < 60 || rect.bottom > innerHeight - 60) words[i].r.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }
      hl.raf = requestAnimationFrame(tick);
    };
    hl.raf = requestAnimationFrame(tick);
  }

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
  const keyFor = (text, voice, speed, provider = 'kokoro') => `${provider}|${voice}|${speed}|${text}`;

  async function fetchAudio(text, voice, speed, provider = 'kokoro') {
    const key = keyFor(text, voice, speed, provider);
    if (cache.has(key)) {
      netPush('cache', 'hit — replaying from memory, no request', { chars: text.length, voice, speed, provider });
      return cache.get(key);
    }
    const body = { text, voice, speed, provider };
    const t0 = performance.now();
    netPush('request', `POST /api/tts/speak (${PROVIDERS[provider].short})`, {
      method: 'POST',
      url: `${location.origin}/api/tts/speak`,
      body: { ...body, text: `${text.slice(0, 120)}${text.length > 120 ? '…' : ''}` },
      chars: text.length,
      note: provider !== 'kokoro' ? `workspace calls ${PROVIDERS[provider].label} with the server's key (free tier)`
        : net.base ? `workspace proxies to ${net.base}/v1/audio/speech` : 'workspace proxies to KOKORO_BASE/v1/audio/speech',
    });
    let res;
    try {
      res = await fetch('/api/tts/speak', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      netPush('error', `network error after ${ms} ms`, { error: err.message, url: '/api/tts/speak', ms, provider });
      throw err;
    }
    if (!res.ok) {
      const ms = Math.round(performance.now() - t0);
      let message = `HTTP ${res.status}`;
      try { const j = await res.json(); if (j && j.error) message = j.error; } catch (e) {}
      netPush('error', `${message} · ${ms} ms`, { status: res.status, error: message, ms, url: '/api/tts/speak', provider });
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
      provider,
      route: res.headers.get('x-tts-route') || '',
      model: res.headers.get('x-tts-model') || '',
      hop: provider === 'kokoro' ? 'this page → workspace /api/tts/speak → KOKORO_BASE/v1/audio/speech' : `this page → workspace /api/tts/speak → ${res.headers.get('x-tts-route') || 'provider'}`,
    });
    let words = null;
    try { const w = res.headers.get('x-tts-words'); if (w) words = JSON.parse(atob(w)); } catch (e) {}
    const entry = { url: URL.createObjectURL(blob), words };
    cache.set(key, entry);
    if (cache.size > 40) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      URL.revokeObjectURL(old.url);
    }
    return entry;
  }

  function stop() {
    state.token += 1;
    clearHighlight();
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
    const provider = PROVIDERS[opts.provider] ? opts.provider : state.provider;
    const voice = opts.voice || (provider === 'kokoro' ? DEFAULT_VOICE : '');
    const speed = Number(opts.speed) || 1;
    stop();
    const token = state.token;
    state.label = opts.label || '';
    netPush('play', `speak ${state.label || 'line'} (${PROVIDERS[provider].short}${voice ? `, ${voice}` : ''}, ${speed}×, ${clean.length} chars)`, { label: state.label, provider, voice, speed, chars: clean.length });
    emit('synth', { label: state.label, provider });
    try {
      const { url, words } = await fetchAudio(clean, voice, speed, provider);
      if (token !== state.token) return false;
      const audio = new Audio(url);
      state.audio = audio;
      state.key = keyFor(clean, voice, speed, provider);
      emit('playing', { label: state.label, provider });
      netPush('play', `playing ${state.label || 'line'}`, { src: 'blob:', label: state.label, provider, timedWords: words ? words.length : 0 });
      await new Promise((resolve, reject) => {
        audio.onended = resolve;
        audio.onerror = () => reject(new Error('Audio playback failed'));
        audio.onplaying = () => { if (opts.range && token === state.token) startHighlight(audio, opts.range, words); };
        audio.play().catch(reject);
      });
      if (token === state.token) {
        clearHighlight();
        netPush('play', `finished ${state.label || 'line'}`, { label: state.label });
        emit('idle');
      }
      return true;
    } catch (err) {
      if (token === state.token) clearHighlight();
      const blocked = /NotAllowed|interact|autoplay/i.test(err.message || '');
      const message = blocked
        ? 'Chrome blocked autoplay — click 🔊 again'
        : IS_LOCAL || provider !== 'kokoro' ? err.message : `${err.message} — Kokoro runs on your Mac: open localhost:8080, use the Send to Kokoro TTS extension, or pick 🐟 Fish Audio / 🎙️ HeyGen`;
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
    providers: PROVIDERS,
    get provider() { return state.provider; },
    setProvider,
    providerStatus: async () => { try { return (await (await fetch('/api/tts/providers', { cache: 'no-store' })).json()).providers; } catch (e) { return []; } },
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
