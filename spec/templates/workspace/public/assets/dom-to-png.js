// Rasterise a DOM node to a PNG Blob with no library (MASTER_SPEC §5.5): clone it with every computed
// style inlined, wrap the clone in an SVG <foreignObject>, draw that on a canvas. Works for nodes in a
// same-origin iframe too. Web fonts that are not inlined fall back to system fonts.
(function () {
  function inline(src, dst) {
    const win = src.ownerDocument.defaultView;
    const cs = win.getComputedStyle(src);
    let css = '';
    for (let i = 0; i < cs.length; i++) { const p = cs[i]; css += `${p}:${cs.getPropertyValue(p)};`; }
    dst.setAttribute('style', css);
    // form state lives in properties, not attributes: copy it so inputs, sliders and selects show what you see
    if (src.tagName === 'INPUT') { if (src.type === 'checkbox' || src.type === 'radio') { if (src.checked) dst.setAttribute('checked', ''); else dst.removeAttribute('checked'); } else dst.setAttribute('value', src.value); }
    else if (src.tagName === 'TEXTAREA') dst.textContent = src.value;
    else if (src.tagName === 'SELECT') [...dst.options].forEach((o, i) => { if (src.options[i] && src.options[i].selected) o.setAttribute('selected', ''); else o.removeAttribute('selected'); });
    const a = src.children, b = dst.children;
    for (let i = 0; i < a.length; i++) if (b[i]) inline(a[i], b[i]);
  }
  async function domToPng(node, { scale = 2, background = '#0b0f19', pad = 16 } = {}) {
    const r = node.getBoundingClientRect();
    const w = Math.ceil(Math.max(r.width, node.scrollWidth)) + pad * 2, h = Math.ceil(Math.max(r.height, node.scrollHeight)) + pad * 2;
    const clone = node.cloneNode(true);
    inline(node, clone);
    clone.style.margin = '0';
    const html = new XMLSerializer().serializeToString(clone);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="${pad}" y="${pad}" width="${w - pad * 2}" height="${h - pad * 2}"><div xmlns="http://www.w3.org/1999/xhtml">${html}</div></foreignObject></svg>`;
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('could not render the image')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const c = document.createElement('canvas');
    c.width = w * scale; c.height = h * scale;
    const g = c.getContext('2d');
    g.fillStyle = background; g.fillRect(0, 0, c.width, c.height);
    g.scale(scale, scale); g.drawImage(img, 0, 0);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  window.domToPng = domToPng;
})();
