/* ==========================================================================
   qr.js — 작은 QR 코드 생성기 (byte 모드, ECC M, 버전 자동 1~40)
   외부 라이브러리 없이 오프라인에서도 QR 조각을 만들 수 있도록 자체 구현.
   ========================================================================== */
(function (global) {
  'use strict';

  const ECC_CODEWORDS_PER_BLOCK = {
    L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  };
  const NUM_ECC_BLOCKS = {
    L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  };
  const ALIGN_POS = [
    [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
    [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94],
    [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122],
    [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146],
    [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166],
    [6, 30, 58, 86, 114, 142, 170]
  ];
  const ECC_LEVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  function numRawDataModules(ver) {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }
  function getNumDataCodewords(ver, ecl) {
    return Math.floor(numRawDataModules(ver) / 8) - ECC_CODEWORDS_PER_BLOCK[ecl][ver - 1] * NUM_ECC_BLOCKS[ecl][ver - 1];
  }
  function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }
  function rsDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (let k = 0; k < data.length; k++) {
      const factor = data[k] ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) result[i] ^= gfMul(divisor[i], factor);
    }
    return result;
  }
  function addEccAndInterleave(data, ver, ecl) {
    const numBlocks = NUM_ECC_BLOCKS[ecl][ver - 1];
    const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecl][ver - 1];
    const rawCodewords = Math.floor(numRawDataModules(ver) / 8);
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const blocks = [];
    const div = rsDivisor(blockEccLen);
    for (let i = 0, k = 0; i < numBlocks; i++) {
      const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      const dat = data.slice(k, k + datLen);
      k += datLen;
      const ecc = rsRemainder(dat, div);
      if (i < numShortBlocks) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(blocks[j][i]);
      }
    }
    return result;
  }

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  function makeQR(text, ecl) {
    ecl = ecl || 'M';
    const bytes = new TextEncoder().encode(String(text));
    let ver = 1;
    for (; ver <= 40; ver++) {
      const capBits = getNumDataCodewords(ver, ecl) * 8;
      const ccBits = ver <= 9 ? 8 : 16;
      if (4 + ccBits + bytes.length * 8 <= capBits) break;
    }
    if (ver > 40) throw new Error('QR로 담기에 글이 너무 길어요');
    const dataCapacityBits = getNumDataCodewords(ver, ecl) * 8;
    const bits = [];
    function appendBits(val, len) { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    appendBits(4, 4); // byte mode
    appendBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) appendBits(bytes[i], 8);
    appendBits(0, Math.min(4, dataCapacityBits - bits.length));
    appendBits(0, (8 - (bits.length % 8)) % 8);
    for (let padByte = 0xEC; bits.length < dataCapacityBits; padByte ^= 0xEC ^ 0x11) appendBits(padByte, 8);
    const dataCodewords = new Array(bits.length / 8).fill(0);
    bits.forEach(function (b, i) { dataCodewords[i >>> 3] |= b << (7 - (i & 7)); });
    const allCodewords = addEccAndInterleave(dataCodewords, ver, ecl);

    const size = ver * 4 + 17;
    const modules = new Uint8Array(size * size);
    const isFn = new Uint8Array(size * size);
    function setFn(x, y, dark) { if (x < 0 || y < 0 || x >= size || y >= size) return; modules[y * size + x] = dark ? 1 : 0; isFn[y * size + x] = 1; }
    function setMod(x, y, dark) { modules[y * size + x] = dark ? 1 : 0; }

    // timing
    for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    // finders + separators
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(c[0] + dx, c[1] + dy, dist !== 2 && dist !== 4);
      }
    });
    // alignment
    const pos = ALIGN_POS[ver - 1];
    for (let i = 0; i < pos.length; i++) for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        setFn(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    // reserve format areas
    for (let i = 0; i <= 8; i++) { if (i !== 6) { setFn(8, i, false); setFn(i, 8, false); } }
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, false);
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, false);
    setFn(8, size - 8, true);
    // version bits
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const vbits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = getBit(vbits, i);
        const a = size - 11 + i % 3, b = Math.floor(i / 3);
        setFn(a, b, bit); setFn(b, a, bit);
      }
    }
    // data modules
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFn[y * size + x] && bitIdx < allCodewords.length * 8) {
            setMod(x, y, ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0);
            bitIdx++;
          }
        }
      }
    }

    function maskBit(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
        case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
    }
    function applyMask(mask) {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (!isFn[y * size + x] && maskBit(mask, x, y)) modules[y * size + x] ^= 1;
      }
    }
    function drawFormat(mask) {
      const data = (ECC_LEVEL_BITS[ecl] << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const fbits = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) setFn(8, i, getBit(fbits, i));
      setFn(8, 7, getBit(fbits, 6));
      setFn(8, 8, getBit(fbits, 7));
      setFn(7, 8, getBit(fbits, 8));
      for (let i = 9; i < 15; i++) setFn(14 - i, 8, getBit(fbits, i));
      for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, getBit(fbits, i));
      for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, getBit(fbits, i));
      setFn(8, size - 8, true);
    }
    function penalty() {
      let score = 0;
      // N1 runs
      for (let y = 0; y < size; y++) {
        let runColor = 0, runLen = 0;
        for (let x = 0; x < size; x++) {
          const c = modules[y * size + x];
          if (c === runColor) { runLen++; if (runLen === 5) score += 3; else if (runLen > 5) score += 1; }
          else { runColor = c; runLen = 1; }
        }
      }
      for (let x = 0; x < size; x++) {
        let runColor = 0, runLen = 0;
        for (let y = 0; y < size; y++) {
          const c = modules[y * size + x];
          if (c === runColor) { runLen++; if (runLen === 5) score += 3; else if (runLen > 5) score += 1; }
          else { runColor = c; runLen = 1; }
        }
      }
      // N2 2x2 blocks
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
        const c = modules[y * size + x];
        if (c === modules[y * size + x + 1] && c === modules[(y + 1) * size + x] && c === modules[(y + 1) * size + x + 1]) score += 3;
      }
      // N4 dark ratio
      let dark = 0;
      for (let i = 0; i < modules.length; i++) dark += modules[i];
      const ratio = dark / modules.length;
      score += Math.floor(Math.abs(ratio * 100 - 50) / 5) * 10;
      return score;
    }

    // 8개 마스크 중 벌점 최소 선택
    let bestMask = 0, bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m);
      drawFormat(m);
      const s = penalty();
      if (s < bestScore) { bestScore = s; bestMask = m; }
      applyMask(m); // 되돌리기
    }
    applyMask(bestMask);
    drawFormat(bestMask);

    return { size: size, version: ver, modules: modules };
  }

  function drawToCanvas(text, canvas, opts) {
    opts = opts || {};
    const qr = makeQR(text, opts.ecl || 'M');
    const quiet = 4;
    const total = qr.size + quiet * 2;
    const px = opts.pixels || 720;
    canvas.width = px; canvas.height = px;
    const ctx = canvas.getContext('2d');
    const dark = opts.dark || '#231a12';
    const light = opts.light || '#ffffff';
    ctx.fillStyle = light; ctx.fillRect(0, 0, px, px);
    const cell = px / total;
    ctx.fillStyle = dark;
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
      if (qr.modules[y * qr.size + x]) ctx.fillRect(Math.floor((x + quiet) * cell), Math.floor((y + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
    }
    return qr;
  }

  function toSvg(text, opts) {
    opts = opts || {};
    const qr = makeQR(text, opts.ecl || 'M');
    const quiet = 4;
    const total = qr.size + quiet * 2;
    let d = '';
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
      if (qr.modules[y * qr.size + x]) d += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges"><rect width="' + total + '" height="' + total + '" fill="' + (opts.light || '#ffffff') + '"/><path d="' + d + '" fill="' + (opts.dark || '#231a12') + '"/></svg>';
  }

  global.QR = { make: makeQR, drawToCanvas: drawToCanvas, toSvg: toSvg };
})(typeof window !== 'undefined' ? window : this);
