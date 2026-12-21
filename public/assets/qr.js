/* Zero-dependency pure-JS QR Code Model 2 encoder (Byte mode, Versions 1–10, ECC M).
 * Exposes window.DuetQR = { encode, toSvg, downloadSvg, downloadPng }.
 * No external CDN or npm packages (MASTER_SPEC §16.25).
 */
(function (root) {
  'use strict';

  // Version 1..10 tables for ECC Level M: [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
  const ECC_M = [
    null,
    [26, 10, 1, 16, 0, 0],
    [44, 16, 1, 28, 0, 0],
    [70, 26, 1, 44, 0, 0],
    [100, 18, 2, 32, 0, 0],
    [134, 24, 2, 43, 0, 0],
    [172, 16, 4, 27, 0, 0],
    [196, 18, 4, 31, 0, 0],
    [242, 22, 2, 38, 2, 39],
    [292, 22, 3, 36, 2, 37],
    [346, 26, 4, 43, 1, 44],
  ];

  // Alignment pattern centers per version 1..10
  const ALIGN = [
    null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
  ];

  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return res;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        c = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const spec = ECC_M[v];
      const dataCw = spec[2] * spec[3] + spec[4] * spec[5];
      const countBits = v <= 9 ? 8 : 16;
      const capBytes = Math.floor((dataCw * 8 - 4 - countBits) / 8);
      if (byteLen <= capBytes) return v;
    }
    throw new Error('URL too long for QR v1–v10 (max ~213 bytes). Shorten the URL.');
  }

  function buildCodewords(bytes, version) {
    const spec = ECC_M[version];
    const ecLen = spec[1];
    const g1b = spec[2], g1d = spec[3], g2b = spec[4], g2d = spec[5];
    const totalData = g1b * g1d + g2b * g2d;

    const bits = [];
    const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    // Byte mode indicator (0100) + length
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);
    // Terminator (up to 4 zeros)
    const rem = totalData * 8 - bits.length;
    pushBits(0, Math.min(4, rem));
    while (bits.length % 8 !== 0) bits.push(0);

    const data = new Uint8Array(totalData);
    for (let i = 0; i < bits.length / 8; i++) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
      data[i] = v;
    }
    const pad = [0xec, 0x11];
    for (let i = bits.length / 8, p = 0; i < totalData; i++, p ^= 1) data[i] = pad[p];

    // Split into blocks + RS ECC
    const blocks = [];
    const ecs = [];
    let off = 0;
    for (let i = 0; i < g1b; i++) {
      const slice = data.subarray(off, off + g1d);
      blocks.push(slice); ecs.push(rsEncode(slice, ecLen)); off += g1d;
    }
    for (let i = 0; i < g2b; i++) {
      const slice = data.subarray(off, off + g2d);
      blocks.push(slice); ecs.push(rsEncode(slice, ecLen)); off += g2d;
    }

    const out = [];
    const maxData = Math.max(g1d, g2d);
    for (let i = 0; i < maxData; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < ecLen; i++) for (const e of ecs) out.push(e[i]);
    return out;
  }

  function bchRemainder(val, poly, bits) {
    let d = val << bits;
    const msb = (n) => 31 - Math.clz32(n);
    const pMsb = msb(poly);
    while (d >= (1 << bits)) d ^= poly << (msb(d) - pMsb);
    return d;
  }

  function formatBits(mask) {
    // ECC level M = 00
    const data = (0b00 << 3) | mask;
    const bch = (data << 10) | bchRemainder(data, 0b10100110111, 10);
    return bch ^ 0b101010000010010;
  }

  function versionBits(version) {
    return (version << 12) | bchRemainder(version, 0b1111100100101, 12);
  }

  function makeMatrix(version) {
    const size = version * 4 + 17;
    const mod = Array.from({ length: size }, () => new Uint8Array(size));
    const func = Array.from({ length: size }, () => new Uint8Array(size));
    const set = (r, c, v, isFunc = true) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mod[r][c] = v ? 1 : 0;
      if (isFunc) func[r][c] = 1;
    };

    // Finder patterns + separators
    const finder = (tr, tc) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inB = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark = inB && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          set(tr + r, tc + c, dark);
        }
      }
    };
    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const centers = ALIGN[version];
    for (const r of centers) {
      for (const c of centers) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            set(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Dark module + reserve format info
    set(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!func[8][i]) set(8, i, 0);
      if (!func[i][8]) set(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      set(8, size - 1 - i, 0);
      if (i < 7) set(size - 1 - i, 8, 0);
    }

    // Version info for >= 7
    if (version >= 7) {
      const vb = versionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        set(b, a, bit);
        set(a, b, bit);
      }
    }

    return { size, mod, func };
  }

  function applyFormat(mod, size, mask) {
    const bits = formatBits(mask);
    for (let i = 0; i <= 5; i++) mod[8][i] = (bits >> i) & 1;
    mod[8][7] = (bits >> 6) & 1;
    mod[8][8] = (bits >> 7) & 1;
    mod[7][8] = (bits >> 8) & 1;
    for (let i = 9; i < 15; i++) mod[14 - i][8] = (bits >> i) & 1;
    for (let i = 0; i < 8; i++) mod[size - 1 - i][8] = (bits >> i) & 1;
    for (let i = 8; i < 15; i++) mod[8][size - 15 + i] = (bits >> i) & 1;
  }

  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  function penalty(mod, size) {
    let score = 0;
    const evalLine = (get) => {
      let run = 1, last = get(0);
      for (let i = 1; i < size; i++) {
        const v = get(i);
        if (v === last) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; last = v; }
      }
      if (run >= 5) score += 3 + (run - 5);
    };
    for (let r = 0; r < size; r++) evalLine((c) => mod[r][c]);
    for (let c = 0; c < size; c++) evalLine((r) => mod[r][c]);
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) score += 3;
      }
    }
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += mod[r][c];
    score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    return score;
  }

  function encode(text) {
    const bytes = utf8Bytes(String(text || ''));
    const version = pickVersion(bytes.length);
    const codewords = buildCodewords(bytes, version);
    const { size, mod, func } = makeMatrix(version);

    // Place data bits in zig-zag order
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!func[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            mod[r][c] = bit;
          }
        }
      }
    }

    // Choose lowest-penalty mask
    let bestMask = 0, bestScore = Infinity, bestMod = null;
    for (let m = 0; m < 8; m++) {
      const test = mod.map((row) => new Uint8Array(row));
      const fn = maskFn[m];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!func[r][c] && fn(r, c)) test[r][c] ^= 1;
        }
      }
      applyFormat(test, size, m);
      const s = penalty(test, size);
      if (s < bestScore) { bestScore = s; bestMask = m; bestMod = test; }
    }
    return { version, size, mask: bestMask, modules: bestMod };
  }

  function toSvg(text, opts = {}) {
    const { quiet = 4, dark = '#0b1020', light = '#ffffff', size = 220, label = '' } = opts;
    const qr = encode(text);
    const total = qr.size + quiet * 2;
    let d = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) d += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
    const aria = String(label || text).replace(/"/g, '&quot;');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" role="img" aria-label="QR code for ${aria}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }

  function downloadSvg(text, filename, opts = {}) {
    const svg = toSvg(text, { ...opts, size: 1024 });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || 'qr.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function downloadPng(text, filename, opts = {}) {
    const px = opts.px || 1024;
    const quiet = opts.quiet ?? 4;
    const dark = opts.dark || '#0b1020';
    const light = opts.light || '#ffffff';
    const qr = encode(text);
    const total = qr.size + quiet * 2;
    const scale = Math.max(4, Math.floor(px / total));
    const dim = total * scale;
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = dark;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename || 'qr.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }, 'image/png');
  }

  root.DuetQR = { encode, toSvg, downloadSvg, downloadPng };
})(typeof window !== 'undefined' ? window : globalThis);
