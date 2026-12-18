// Local, dependency-free markdown renderer (spec §16.10).
// Replaces the old jsDelivr `marked` CDN on /script, /spec and /ads-runbook.
// Exposes window.DuetMarkdown.parse(md) and a compatible window.marked.parse(md).
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function inline(text) {
    let s = esc(text);
    // inline code first so ** inside code is not touched
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (_, code) => { codes.push(`<code>${code}</code>`); return `\u0000C${codes.length - 1}\u0000`; });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img alt="${alt}" src="${src}" style="max-width:100%">`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${href}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\u0000C(\d+)\u0000/g, (_, i) => codes[Number(i)] || '');
    return s;
  }

  function parse(md) {
    const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    let inCode = false;
    let codeLang = '';
    let code = [];
    let list = null; // 'ul' | 'ol'
    let para = [];
    let quote = [];

    const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`</${list}>`); list = null; } };
    const flushQuote = () => { if (quote.length) { out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`); quote = []; } };
    const flushAll = () => { flushPara(); flushList(); flushQuote(); };

    while (i < lines.length) {
      const line = lines[i];
      const fence = /^```(.*)$/.exec(line);
      if (fence) {
        if (!inCode) { flushAll(); inCode = true; codeLang = fence[1].trim(); code = []; }
        else {
          out.push(`<pre><code${codeLang ? ` class="lang-${esc(codeLang)}"` : ''}>${esc(code.join('\n'))}</code></pre>`);
          inCode = false; code = [];
        }
        i++; continue;
      }
      if (inCode) { code.push(line); i++; continue; }

      // table: header row followed by separator row
      if (/^\s*\|.+\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        flushAll();
        const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const head = cells(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|.+\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        out.push(`<div style="overflow-x:auto"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }

      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) { flushAll(); const lvl = h[1].length; out.push(`<h${lvl}>${inline(h[2].replace(/\s+#+\s*$/, ''))}</h${lvl}>`); i++; continue; }
      if (/^\s*(?:---|\*\*\*|___)\s*$/.test(line)) { flushAll(); out.push('<hr>'); i++; continue; }
      const q = /^\s*>\s?(.*)$/.exec(line);
      if (q) { flushPara(); flushList(); quote.push(q[1]); i++; continue; }
      flushQuote();
      const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
      const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (ul || ol) {
        flushPara();
        const want = ul ? 'ul' : 'ol';
        if (list !== want) { flushList(); list = want; out.push(`<${list}>`); }
        out.push(`<li>${inline((ul || ol)[1])}</li>`);
        i++; continue;
      }
      if (!line.trim()) { flushAll(); i++; continue; }
      para.push(line.trim());
      i++;
    }
    if (inCode) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    flushAll();
    return out.join('\n');
  }

  window.DuetMarkdown = { parse, inline };
  window.marked = { parse };
})();
