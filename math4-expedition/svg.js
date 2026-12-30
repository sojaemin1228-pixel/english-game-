/* ==========================================================================
   svg.js — 4학년 수학 원정대 문제용 SVG 다이어그램 생성기
   각도기·각·삼각형·사각형·다각형·막대그래프·꺾은선그래프·평면도형 이동·
   표·도형 패턴·분수 막대·소수 막대를 선명한 인라인 SVG로 그립니다.
   ========================================================================== */
(function (global) {
  'use strict';

  const f = n => Math.round(n * 100) / 100;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pt = (cx, cy, r, deg) => { const a = deg * Math.PI / 180; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const L = (x1, y1, x2, y2, attrs) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" ${attrs}/>`;
  const T = (x, y, s, attrs) => `<text x="${f(x)}" y="${f(y)}" ${attrs}>${esc(s)}</text>`;
  let _uid = 0;
  const uid = () => 's' + (++_uid);

  function arcPath(cx, cy, r, a1, a2) {
    // a1 → a2 반시계(위쪽) 호
    const [x1, y1] = pt(cx, cy, r, a1), [x2, y2] = pt(cx, cy, r, a2);
    const large = (a2 - a1) > 180 ? 1 : 0;
    return `M ${f(x1)} ${f(y1)} A ${r} ${r} 0 ${large} 0 ${f(x2)} ${f(y2)}`;
  }
  const wrap = (kind, vb, inner, label) =>
    `<svg class="diagram diagram-${kind}" viewBox="${vb}" role="img" aria-label="${esc(label || '수학 그림')}" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;

  /* ------------------------------------------------------------------ 각도기 */
  function protractor(deg) {
    const cx = 210, cy = 218, R = 184;
    let s = `<path d="M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="2.5"/>`;
    s += `<path d="M ${cx - R + 24} ${cy} A ${R - 24} ${R - 24} 0 0 1 ${cx + R - 24} ${cy}" fill="none" stroke="#e2e8f0" stroke-width="1.5"/>`;
    for (let d = 0; d <= 180; d += 5) {
      const major = d % 10 === 0;
      const [x1, y1] = pt(cx, cy, R - 1, d), [x2, y2] = pt(cx, cy, R - (major ? 17 : 10), d);
      s += L(x1, y1, x2, y2, `stroke="${major ? '#475569' : '#94a3b8'}" stroke-width="${major ? 1.8 : 1}"`);
    }
    for (let d = 0; d <= 180; d += 10) {
      const [x, y] = pt(cx, cy, R - 32, d);
      s += T(x, y + 4, d, `font-size="11.5" font-weight="700" fill="#64748b" text-anchor="middle"`);
    }
    s += L(cx, cy, cx + R - 8, cy, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
    const [ex, ey] = pt(cx, cy, R - 8, deg);
    s += L(cx, cy, ex, ey, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
    s += `<path d="${arcPath(cx, cy, 46, 0, deg)}" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/>`;
    const [qx, qy] = pt(cx, cy, 72, deg / 2);
    s += T(qx, qy + 8, '?', `font-size="25" font-weight="900" fill="#b45309" text-anchor="middle"`);
    s += `<circle cx="${cx}" cy="${cy}" r="6.5" fill="#1e293b"/>`;
    return wrap('protractor', '0 0 420 264', s, '각도기로 각의 크기를 재는 그림');
  }

  /* ------------------------------------------------------------------ 각의 종류 */
  function angleType(deg) {
    const vx = 78, vy = 198, len = 236;
    const [ex, ey] = pt(vx, vy, len, deg);
    let s = '';
    const [a1x, a1y] = pt(vx, vy, 54, 0), [a2x, a2y] = pt(vx, vy, 54, deg);
    s += `<path d="M ${vx} ${vy} L ${f(a1x)} ${f(a1y)} A 54 54 0 0 0 ${f(a2x)} ${f(a2y)} Z" fill="rgba(245,158,11,.20)"/>`;
    s += L(vx, vy, vx + len, vy, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
    s += L(vx, vy, ex, ey, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
    if (Math.abs(deg - 90) < 0.01) {
      s += `<path d="M ${vx + 20} ${vy - 20} L ${vx + 20} ${vy} L ${vx} ${vy - 20}" fill="none" stroke="#b45309" stroke-width="4" stroke-linejoin="round"/>`;
    } else {
      s += `<path d="${arcPath(vx, vy, 54, 0, deg)}" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/>`;
    }
    s += `<circle cx="${vx}" cy="${vy}" r="6.5" fill="#1e293b"/>`;
    s += T(vx + len + 2, vy + 6, 'ㄴ', `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
    s += T(ex + 12 * Math.cos(deg * Math.PI / 180) + 4, ey - 12 * Math.sin(deg * Math.PI / 180) + 4, 'ㄱ', `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
    s += T(vx - 16, vy + 6, 'ㄷ', `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
    return wrap('angle', '0 0 360 240', s, `각의 그림`);
  }

  /* ------------------------------------------------------------- 나누어진 각 */
  function angleSplit(kind, given) {
    let s = '';
    if (kind === 'straight') {
      const vx = 212, vy = 190, len = 172;
      s += L(vx - len - 26, vy, vx + len + 26, vy, `stroke="#334155" stroke-width="4" stroke-linecap="round"`);
      const [mx, my] = pt(vx, vy, len, given);
      s += L(vx, vy, mx, my, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
      s += `<path d="${arcPath(vx, vy, 54, 0, given)}" fill="none" stroke="#f59e0b" stroke-width="4.5"/>`;
      const [gx, gy] = pt(vx, vy, 76, given / 2);
      s += T(gx, gy + 6, given + '°', `font-size="18" font-weight="900" fill="#b45309" text-anchor="middle"`);
      s += `<path d="${arcPath(vx, vy, 54, given, 180)}" fill="none" stroke="#e11d48" stroke-width="4.5" stroke-dasharray="7 5"/>`;
      const [ux, uy] = pt(vx, vy, 76, (given + 180) / 2);
      s += T(ux, uy + 8, '?', `font-size="24" font-weight="900" fill="#be123c" text-anchor="middle"`);
      s += `<circle cx="${vx}" cy="${vy}" r="6.5" fill="#1e293b"/>`;
      s += `<circle cx="${vx - len - 26}" cy="${vy}" r="4.5" fill="#334155"/><circle cx="${vx + len + 26}" cy="${vy}" r="4.5" fill="#334155"/>`;
      return wrap('angle-split', '0 0 420 230', s, '직선 위의 각');
    }
    // right
    const vx = 86, vy = 204;
    s += L(vx, vy, vx + 226, vy, `stroke="#334155" stroke-width="4" stroke-linecap="round"`);
    s += L(vx, vy, vx, vy - 190, `stroke="#334155" stroke-width="4" stroke-linecap="round"`);
    s += `<path d="M ${vx + 18} ${vy - 18} L ${vx + 18} ${vy} L ${vx} ${vy - 18}" fill="none" stroke="#334155" stroke-width="3.5"/>`;
    const [mx, my] = pt(vx, vy, 166, given);
    s += L(vx, vy, mx, my, `stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"`);
    s += `<path d="${arcPath(vx, vy, 50, 0, given)}" fill="none" stroke="#f59e0b" stroke-width="4.5"/>`;
    const [gx, gy] = pt(vx, vy, 72, given / 2);
    s += T(gx, gy + 6, given + '°', `font-size="18" font-weight="900" fill="#b45309" text-anchor="middle"`);
    s += `<path d="${arcPath(vx, vy, 50, given, 90)}" fill="none" stroke="#e11d48" stroke-width="4.5" stroke-dasharray="7 5"/>`;
    const [ux, uy] = pt(vx, vy, 74, (given + 90) / 2);
    s += T(ux, uy + 8, '?', `font-size="24" font-weight="900" fill="#be123c" text-anchor="middle"`);
    s += `<circle cx="${vx}" cy="${vy}" r="6.5" fill="#1e293b"/>`;
    return wrap('angle-split', '0 0 340 260', s, '직각을 나눈 각');
  }

  /* ------------------------------------------------------------------ 삼각형 */
  // angles: [A(꼭대기), B(왼쪽 밑), C(오른쪽 밑)]
  function triangle(o) {
    const [A, B, C] = o.angles;
    const base = 200;
    const AB = base * Math.sin(C * Math.PI / 180) / Math.sin(A * Math.PI / 180);
    const raw = { B: [0, 0], A: [AB * Math.cos(B * Math.PI / 180), AB * Math.sin(B * Math.PI / 180)], C: [base, 0] };
    const W = 320, H = 250, padX = 40, padY = 38;
    const xs = Object.values(raw).map(p => p[0]), ys = Object.values(raw).map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min((W - padX * 2) / (maxX - minX), (H - padY * 2) / (maxY - minY));
    const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
    const P = {};
    for (const k of ['A', 'B', 'C']) {
      const [x, y] = raw[k];
      P[k] = [ox + (x - minX) * sc, H - (oy + (y - minY) * sc)];
    }
    const cx = (P.A[0] + P.B[0] + P.C[0]) / 3, cy = (P.A[1] + P.B[1] + P.C[1]) / 3;
    let s = `<polygon points="${P.A.map(f).join(',')} ${P.B.map(f).join(',')} ${P.C.map(f).join(',')}" fill="rgba(59,130,246,.13)" stroke="#1e3a8a" stroke-width="3.8" stroke-linejoin="round"/>`;
    // 직각 표시
    const ang = { A, B, C };
    for (const k of ['A', 'B', 'C']) {
      if (Math.abs(ang[k] - 90) < 0.01) {
        const v = P[k], others = ['A', 'B', 'C'].filter(x => x !== k);
        const u = others.map(o2 => { const dx = P[o2][0] - v[0], dy = P[o2][1] - v[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; });
        const z = 15;
        const p1 = [v[0] + u[0][0] * z, v[1] + u[0][1] * z], p2 = [v[0] + u[1][0] * z, v[1] + u[1][1] * z];
        const p3 = [v[0] + (u[0][0] + u[1][0]) * z, v[1] + (u[0][1] + u[1][1]) * z];
        s += `<path d="M ${f(p1[0])} ${f(p1[1])} L ${f(p3[0])} ${f(p3[1])} L ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="#1e3a8a" stroke-width="2.6"/>`;
      }
    }
    // 같은 변 표시
    (o.ticks || []).forEach(side => {
      const [a, b] = [P[side[0]], P[side[1]]];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      const nx = -dy / l, ny = dx / l;
      s += L(mx - nx * 7, my - ny * 7, mx + nx * 7, my + ny * 7, `stroke="#1e3a8a" stroke-width="3" stroke-linecap="round"`);
    });
    // 꼭짓점 이름
    if (!o.labels) {
      const lab = { A: 'ㄱ', B: 'ㄴ', C: 'ㄷ' };
      for (const k of ['A', 'B', 'C']) {
        const dx = P[k][0] - cx, dy = P[k][1] - cy, l = Math.hypot(dx, dy);
        s += T(P[k][0] + dx / l * 22, P[k][1] + dy / l * 22 + 5, lab[k], `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
      }
    } else {
      for (const k of Object.keys(o.labels)) {
        const dx = P[k][0] - cx, dy = P[k][1] - cy, l = Math.hypot(dx, dy) || 1;
        const off = o.labelOff || 24;
        s += T(P[k][0] + dx / l * off, P[k][1] + dy / l * off + 5, o.labels[k], `font-size="16" font-weight="900" fill="#b45309" text-anchor="middle"`);
      }
    }
    return wrap('triangle', `0 0 ${W} ${H}`, s, '삼각형 그림');
  }

  /* ------------------------------------------------------------------ 사각형 */
  const QUAD_PTS = {
    trapezoid: [[0, 0], [2.3, 0], [1.72, 1], [0.58, 1]],
    parallelogram: [[0, 0], [1.5, 0], [2.02, 1], [0.52, 1]],
    rhombus: [[0, 0], [1, 0], [1.5, 0.866], [0.5, 0.866]],
    rectangle: [[0, 0], [1.66, 0], [1.66, 1], [0, 1]],
    square: [[0, 0], [1, 0], [1, 1], [0, 1]]
  };
  function chevron(a, b, count) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let s = '';
    const offsets = count === 2 ? [-5, 5] : [0];
    offsets.forEach(off => {
      const c = [mx + ux * off, my + uy * off];
      const p1 = [c[0] - ux * 7 + nx * 6, c[1] - uy * 7 + ny * 6];
      const tip = [c[0] + ux * 3, c[1] + uy * 3];
      const p2 = [c[0] - ux * 7 - nx * 6, c[1] - uy * 7 - ny * 6];
      s += `<path d="M ${f(p1[0])} ${f(p1[1])} L ${f(tip[0])} ${f(tip[1])} L ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="#1e3a8a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
    return s;
  }
  function quad(type, o) {
    o = o || {};
    const raw = QUAD_PTS[type];
    const W = 340, H = 240, padX = 46, padY = 40;
    const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min((W - padX * 2) / (maxX - minX), (H - padY * 2) / (maxY - minY));
    const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
    const P = raw.map(([x, y]) => [ox + (x - minX) * sc, H - (oy + (y - minY) * sc)]);
    const cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4;
    let s = `<polygon points="${P.map(p => p.map(f).join(',')).join(' ')}" fill="rgba(59,130,246,.13)" stroke="#1e3a8a" stroke-width="3.8" stroke-linejoin="round"/>`;
    if (type === 'trapezoid') { s += chevron(P[0], P[1], 1) + chevron(P[2], P[3], 1); }
    if (type === 'parallelogram') { s += chevron(P[0], P[1], 1) + chevron(P[2], P[3], 1) + chevron(P[3], P[0], 2) + chevron(P[1], P[2], 2); }
    if (type === 'rhombus') {
      for (let i = 0; i < 4; i++) {
        const a = P[i], b = P[(i + 1) % 4];
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
        s += L(mx + dy / l * 7, my - dx / l * 7, mx - dy / l * 7, my + dx / l * 7, `stroke="#1e3a8a" stroke-width="3" stroke-linecap="round"`);
      }
    }
    if (type === 'rectangle' || type === 'square') {
      for (let i = 0; i < 4; i++) {
        const v = P[i], a = P[(i + 3) % 4], b = P[(i + 1) % 4];
        const ua = [a[0] - v[0], a[1] - v[1]], ub = [b[0] - v[0], b[1] - v[1]];
        const la = Math.hypot(...ua), lb = Math.hypot(...ub);
        const z = 14;
        const p1 = [v[0] + ua[0] / la * z, v[1] + ua[1] / la * z], p2 = [v[0] + ub[0] / lb * z, v[1] + ub[1] / lb * z];
        const p3 = [p1[0] + p2[0] - v[0], p1[1] + p2[1] - v[1]];
        s += `<path d="M ${f(p1[0])} ${f(p1[1])} L ${f(p3[0])} ${f(p3[1])} L ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="#1e3a8a" stroke-width="2.4"/>`;
      }
    }
    if (o.angleLabel) {
      const i = o.angleLabel.i, v = P[i], a = P[(i + 3) % 4], b = P[(i + 1) % 4];
      const ang1 = Math.atan2(a[1] - v[1], a[0] - v[0]);
      const ang2 = Math.atan2(b[1] - v[1], b[0] - v[0]);
      // svg 각도(화면 기준)로 호 그리기: 두 방향 중 짧은 쪽
      let d1 = ang1 - ang2; while (d1 > Math.PI) d1 -= 2 * Math.PI; while (d1 < -Math.PI) d1 += 2 * Math.PI;
      const pA = [v[0] + Math.cos(ang1) * 26, v[1] + Math.sin(ang1) * 26], pB = [v[0] + Math.cos(ang2) * 26, v[1] + Math.sin(ang2) * 26];
      const sweep = d1 > 0 ? 0 : 1;
      s += `<path d="M ${f(pA[0])} ${f(pA[1])} A 26 26 0 0 ${sweep} ${f(pB[0])} ${f(pB[1])}" fill="none" stroke="#f59e0b" stroke-width="4"/>`;
      const mid = (ang1 + ang2) / 2 + (Math.abs(ang1 - ang2) > Math.PI ? Math.PI : 0);
      const bis = Math.atan2(Math.sin(ang1) + Math.sin(ang2), Math.cos(ang1) + Math.cos(ang2));
      const lx = v[0] + Math.cos(bis) * 46, ly = v[1] + Math.sin(bis) * 46 + 6;
      s += T(lx, ly, o.angleLabel.text, `font-size="16" font-weight="900" fill="#b45309" text-anchor="middle"`);
    }
    return wrap('quad', `0 0 ${W} ${H}`, s, '사각형 그림');
  }

  /* ------------------------------------------------------------------ 다각형 */
  function polygon(n, o) {
    o = o || {};
    const W = 340, H = 280, cx = 170, cy = 142, R = 110;
    const start = -90 + (n % 2 === 0 ? 180 / n : 0);
    const P = [];
    for (let i = 0; i < n; i++) {
      const a = (start + 360 * i / n) * Math.PI / 180;
      P.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
    }
    let s = `<polygon points="${P.map(p => p.map(f).join(',')).join(' ')}" fill="rgba(59,130,246,.13)" stroke="#1e3a8a" stroke-width="3.8" stroke-linejoin="round"/>`;
    const edges = new Set();
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; edges.add(Math.min(i, j) + '-' + Math.max(i, j)); }
    const diag = [];
    if (o.allDiagonals) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!edges.has(i + '-' + j)) diag.push([i, j]);
    } else if (typeof o.diagonalsFrom === 'number') {
      const i = o.diagonalsFrom;
      for (let j = 0; j < n; j++) {
        if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
        if (i < j) diag.push([i, j]); else diag.push([j, i]);
      }
    }
    diag.forEach(([i, j]) => {
      s += L(P[i][0], P[i][1], P[j][0], P[j][1], `stroke="#e11d48" stroke-width="2.4" stroke-dasharray="7 5" stroke-linecap="round"`);
    });
    P.forEach((p, i) => {
      s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="5" fill="#1e3a8a"/>`;
      if (o.vertexLabels !== false) {
        const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy);
        s += T(p[0] + dx / l * 20, p[1] + dy / l * 20 + 5, String.fromCharCode(65 + i), `font-size="14" font-weight="800" fill="#475569" text-anchor="middle"`);
      }
    });
    return wrap('polygon', `0 0 ${W} ${H}`, s, `다각형 그림`);
  }

  /* ------------------------------------------------------------ 막대그래프 */
  function bargraph(o) {
    const W = 580, H = 340, Lm = 58, Rm = 18, Tm = 30, Bm = 56;
    const pw = W - Lm - Rm, ph = H - Tm - Bm;
    const yv = v => Tm + ph - (v / o.max) * ph;
    const id = uid();
    let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color || '#38bdf8'}"/><stop offset="1" stop-color="${o.color2 || '#2563eb'}"/></linearGradient></defs>`;
    for (let v = 0; v <= o.max + 1e-9; v += o.step) {
      s += L(Lm, yv(v), W - Rm, yv(v), `stroke="${v === 0 ? '#334155' : '#e2e8f0'}" stroke-width="${v === 0 ? 2.4 : 1.4}"`);
      s += T(Lm - 9, yv(v) + 4.5, v, `font-size="13" font-weight="700" fill="#475569" text-anchor="end"`);
    }
    s += L(Lm, Tm - 8, Lm, Tm + ph, `stroke="#334155" stroke-width="2.2"`);
    s += T(12, 18, `(단위: ${o.unit})`, `font-size="12.5" font-weight="700" fill="#64748b"`);
    const band = pw / o.cats.length;
    const bw = Math.min(72, band * 0.52);
    o.cats.forEach((c, i) => {
      const x = Lm + band * (i + 0.5) - bw / 2;
      const yTop = yv(o.vals[i]);
      const h = yv(0) - yTop;
      s += `<rect x="${f(x)}" y="${f(yTop)}" width="${f(bw)}" height="${f(h)}" rx="8" fill="url(#${id})" stroke="#1e40af" stroke-width="1.5"/>`;
      s += `<rect x="${f(x + 5)}" y="${f(yTop + 5)}" width="${f(bw * 0.28)}" height="${f(Math.max(4, h - 10))}" rx="4" fill="rgba(255,255,255,.28)"/>`;
      s += T(x + bw / 2, Tm + ph + 26, c, `font-size="15" font-weight="800" fill="#334155" text-anchor="middle"`);
    });
    return wrap('bargraph', `0 0 ${W} ${H}`, s, '막대그래프 그림');
  }

  /* ------------------------------------------------------------ 꺾은선그래프 */
  function linegraph(o) {
    const W = 580, H = 340, Lm = 58, Rm = 22, Tm = 30, Bm = 56;
    const pw = W - Lm - Rm, ph = H - Tm - Bm;
    const yv = v => Tm + ph - ((v - o.yMin) / (o.yMax - o.yMin)) * ph;
    const id = uid();
    const n = o.labels.length;
    const xs = i => Lm + pw * (i + 0.5) / n;
    let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color || '#a855f7'}" stop-opacity=".28"/><stop offset="1" stop-color="${o.color || '#a855f7'}" stop-opacity="0"/></linearGradient></defs>`;
    for (let v = o.yMin; v <= o.yMax + 1e-9; v += o.step) {
      s += L(Lm, yv(v), W - Rm, yv(v), `stroke="${v === o.yMin ? '#334155' : '#e2e8f0'}" stroke-width="${v === o.yMin ? 2.4 : 1.4}"`);
      s += T(Lm - 9, yv(v) + 4.5, v, `font-size="13" font-weight="700" fill="#475569" text-anchor="end"`);
    }
    s += L(Lm, Tm - 8, Lm, Tm + ph, `stroke="#334155" stroke-width="2.2"`);
    s += T(12, 18, `(단위: ${o.unit})`, `font-size="12.5" font-weight="700" fill="#64748b"`);
    const pts = o.vals.map((v, i) => [xs(i), yv(v)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join(' ');
    s += `<path d="${line} L ${f(pts[n - 1][0])} ${f(yv(o.yMin))} L ${f(pts[0][0])} ${f(yv(o.yMin))} Z" fill="url(#${id})"/>`;
    s += `<path d="${line}" fill="none" stroke="${o.color || '#a855f7'}" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach((p, i) => {
      s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="7" fill="#fff" stroke="${o.color || '#a855f7'}" stroke-width="4"/>`;
      s += T(p[0], Tm + ph + 26, o.labels[i], `font-size="15" font-weight="800" fill="#334155" text-anchor="middle"`);
    });
    return wrap('linegraph', `0 0 ${W} ${H}`, s, '꺾은선그래프 그림');
  }

  /* ------------------------------------------------------- 평면도형의 이동 */
  const T_SHAPES = {
    arrow: [[0, 0], [2, 0], [2, -1], [4, 1], [2, 3], [2, 2], [0, 2]],
    L: [[0, 0], [1, 0], [1, 3], [3, 3], [3, 4], [0, 4]],
    flag: [[0, 0], [3, 1], [0, 2]]
  };
  function transformPoints(o) {
    const basePts = T_SHAPES[o.shape || 'arrow'].map(([x, y]) => [o.base[0] + x, o.base[1] + y]);
    let img;
    if (o.move === 'slide') img = basePts.map(([x, y]) => [x + o.dx, y + o.dy]);
    else if (o.move === 'flip') img = basePts.map(([x, y]) => o.axis === 'h' ? [2 * o.axisAt - x, y] : [x, 2 * o.axisAt - y]);
    else if (o.move === 'rotate') {
      const [px, py] = o.pivot;
      img = basePts.map(([x, y]) => {
        const dx = x - px, dy = y - py;
        if (o.deg === 90) return [px - dy, py + dx];
        if (o.deg === 180) return [px - dx, py - dy];
        if (o.deg === 270) return [px + dy, py - dx];
        return [x, y];
      });
    } else img = basePts;
    return { basePts, img };
  }
  function transformGrid(o) {
    const cols = 10, rows = 8, cell = 34, pad = 20;
    const W = pad * 2 + cols * cell, H = pad * 2 + rows * cell;
    const gx = x => pad + x * cell, gy = y => pad + y * cell;
    let s = `<rect x="${pad}" y="${pad}" width="${cols * cell}" height="${rows * cell}" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>`;
    for (let i = 1; i < cols; i++) s += L(gx(i), gy(0), gx(i), gy(rows), `stroke="#dbe3ef" stroke-width="1.2"`);
    for (let j = 1; j < rows; j++) s += L(gx(0), gy(j), gx(cols), gy(j), `stroke="#dbe3ef" stroke-width="1.2"`);
    if (o.move === 'flip') {
      if (o.axis === 'h') s += L(gx(o.axisAt), gy(0), gx(o.axisAt), gy(rows), `stroke="#f59e0b" stroke-width="2.8" stroke-dasharray="8 6"`);
      else s += L(gx(0), gy(o.axisAt), gx(cols), gy(o.axisAt), `stroke="#f59e0b" stroke-width="2.8" stroke-dasharray="8 6"`);
    }
    const { basePts, img } = transformPoints(o);
    const toPx = p => [gx(p[0]), gy(p[1])];
    if (o.move === 'slide') {
      const c1 = basePts.reduce((a, p) => [a[0] + p[0] / basePts.length, a[1] + p[1] / basePts.length], [0, 0]);
      const c2 = img.reduce((a, p) => [a[0] + p[0] / img.length, a[1] + p[1] / img.length], [0, 0]);
      s += L(gx(c1[0]), gy(c1[1]), gx(c2[0]), gy(c2[1]), `stroke="#94a3b8" stroke-width="2" stroke-dasharray="3 5"`);
    }
    if (o.move === 'rotate') s += `<circle cx="${f(gx(o.pivot[0]))}" cy="${f(gy(o.pivot[1]))}" r="5" fill="#f59e0b" stroke="#92400e" stroke-width="1.5"/>`;
    s += `<polygon points="${basePts.map(p => toPx(p).map(f).join(',')).join(' ')}" fill="rgba(37,99,235,.30)" stroke="#1d4ed8" stroke-width="3.2" stroke-linejoin="round"/>`;
    s += `<polygon points="${img.map(p => toPx(p).map(f).join(',')).join(' ')}" fill="rgba(244,63,94,.28)" stroke="#e11d48" stroke-width="3.2" stroke-linejoin="round"/>`;
    return wrap('transform', `0 0 ${W} ${H}`, s, '격자 위의 도형 이동 그림');
  }

  /* ------------------------------------------------------------------ 표 */
  function table(o) {
    const cols = o.cols, rows = o.rows;
    const cw0 = 126, cw = 64, rh = 46, pad = 10;
    const W = cw0 + (cols.length - 1) * cw + pad * 2;
    const H = (rows.length + 1) * rh + pad * 2;
    let s = `<rect x="${pad}" y="${pad}" width="${W - pad * 2}" height="${H - pad * 2}" rx="12" fill="#fff" stroke="#94a3b8" stroke-width="2"/>`;
    s += `<path d="M ${pad + 12} ${pad} H ${W - pad - 12} a 12 12 0 0 1 12 12 V ${pad + rh} H ${pad} V ${pad + 12} a 12 12 0 0 1 12 -12 Z" fill="#e0e7ff"/>`;
    cols.forEach((c, i) => {
      const x = pad + (i === 0 ? 0 : cw0 + (i - 1) * cw);
      const w = i === 0 ? cw0 : cw;
      s += T(x + w / 2, pad + rh / 2 + 6, c, `font-size="16" font-weight="900" fill="#3730a3" text-anchor="middle"`);
      if (i > 0) s += L(x, pad, x, H - pad, `stroke="#94a3b8" stroke-width="1.6"`);
    });
    rows.forEach((row, r) => {
      const y = pad + (r + 1) * rh;
      s += L(pad, y, W - pad, y, `stroke="#94a3b8" stroke-width="1.6"`);
      row.forEach((c, i) => {
        const x = pad + (i === 0 ? 0 : cw0 + (i - 1) * cw);
        const w = i === 0 ? cw0 : cw;
        const miss = o.missing && o.missing[0] === r && o.missing[1] === i;
        if (miss) {
          s += `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${rh - 10}" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.2" stroke-dasharray="6 4"/>`;
          s += T(x + w / 2, y + rh / 2 + 8, '?', `font-size="22" font-weight="900" fill="#b45309" text-anchor="middle"`);
        } else {
          s += T(x + w / 2, y + rh / 2 + 6, c, `font-size="${i === 0 ? 14.5 : 17}" font-weight="${i === 0 ? 800 : 800}" fill="${i === 0 ? '#334155' : '#0f172a'}" text-anchor="middle"`);
        }
      });
    });
    for (let i = 1; i < cols.length; i++) {
      const x = pad + cw0 + (i - 1) * cw;
      s += L(x, pad, x, H - pad, `stroke="#94a3b8" stroke-width="1.6"`);
    }
    return wrap('table', `0 0 ${W} ${H}`, s, '규칙을 나타낸 표');
  }

  /* ------------------------------------------------------------ 도형 패턴 */
  function dotPattern(o) {
    const figs = o.figures; // 예: [3, 6, 9, '?']
    const n = figs.length;
    const boxW = 124, W = n * boxW + 16, H = 150;
    let s = '';
    figs.forEach((v, i) => {
      const cx = 8 + boxW * i + boxW / 2;
      if (v === '?') {
        s += `<rect x="${cx - 40}" y="34" width="80" height="80" rx="14" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.6" stroke-dasharray="8 6"/>`;
        s += T(cx, 88, '?', `font-size="38" font-weight="900" fill="#b45309" text-anchor="middle"`);
      } else {
        const rows = Math.ceil(v / 3);
        const totalH = rows * 22;
        const y0 = 74 - totalH / 2 + 10;
        for (let k = 0; k < v; k++) {
          const r = Math.floor(k / 3), c = k % 3;
          const rowCount = Math.min(3, v - r * 3);
          const x = cx + (c - (rowCount - 1) / 2) * 23;
          s += `<circle cx="${f(x)}" cy="${f(y0 + r * 22)}" r="7.5" fill="#6366f1" stroke="#312e81" stroke-width="2"/>`;
        }
      }
      s += T(cx, 138, ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째'][i] || '', `font-size="14" font-weight="800" fill="#475569" text-anchor="middle"`);
    });
    return wrap('pattern', `0 0 ${W} ${H}`, s, '도형이 늘어나는 규칙');
  }

  /* ------------------------------------------------------------ 분수 막대 */
  function fractionBar(o) {
    const terms = o.terms; // [{n,d},{op,n,d}]
    const bw = 190, bh = 46, gap = 46, pad = 20;
    const W = terms.length * bw + (terms.length - 1) * gap + pad * 2;
    const H = 128;
    let s = '';
    const colors = ['#60a5fa', '#fb923c', '#34d399'];
    terms.forEach((t, i) => {
      const x0 = pad + i * (bw + gap), y0 = 22;
      const cw = bw / t.d;
      for (let k = 0; k < t.d; k++) {
        const shaded = k < t.n;
        s += `<rect x="${f(x0 + k * cw)}" y="${y0}" width="${f(cw)}" height="${bh}" fill="${shaded ? colors[i % colors.length] : '#ffffff'}" stroke="#1e3a8a" stroke-width="2"/>`;
      }
      s += T(x0 + bw / 2, y0 + bh + 30, `${t.n}/${t.d}`, `font-size="19" font-weight="900" fill="#1e3a8a" text-anchor="middle"`);
      if (t.op) s += T(x0 - gap / 2, y0 + bh / 2 + 11, t.op, `font-size="32" font-weight="900" fill="#b45309" text-anchor="middle"`);
    });
    return wrap('fraction', `0 0 ${W} ${H}`, s, '분수 막대 그림');
  }

  /* ------------------------------------------------------------ 소수 막대 */
  function decimalStrips(o) {
    const terms = o.terms; // [{t:4},{op:'+',t:3}] tenths
    const sw = 220, sh = 36, gap = 46, pad = 20;
    const W = terms.length * sw + (terms.length - 1) * gap + pad * 2;
    const H = 118;
    let s = '';
    const colors = ['#38bdf8', '#fb923c'];
    terms.forEach((t, i) => {
      const x0 = pad + i * (sw + gap), y0 = 20;
      const cw = sw / 10;
      for (let k = 0; k < 10; k++) {
        s += `<rect x="${f(x0 + k * cw)}" y="${y0}" width="${f(cw)}" height="${sh}" fill="${k < t.t ? colors[i % 2] : '#ffffff'}" stroke="#0369a1" stroke-width="1.8"/>`;
      }
      s += T(x0 + sw / 2, y0 + sh + 28, (t.t / 10).toFixed(1), `font-size="19" font-weight="900" fill="#0369a1" text-anchor="middle"`);
      if (t.op) s += T(x0 - gap / 2, y0 + sh / 2 + 10, t.op, `font-size="30" font-weight="900" fill="#b45309" text-anchor="middle"`);
    });
    return wrap('decimal', `0 0 ${W} ${H}`, s, '소수 막대 그림');
  }

  /* ==================================================================
     큰 수 — 색깔 자릿값 블록 카드 · 현상금 배틀 · 징검다리 · 말풍선 · 금고
     ================================================================== */
  const BIG_UNITS = ['일', '만', '억', '조'];
  const BIG_PAL = {
    '조': { a: '#c084fc', b: '#7c3aed', dark: '#4c1d95', light: '#f3e8ff' },
    '억': { a: '#fcd34d', b: '#e08a05', dark: '#92400e', light: '#fef3c7' },
    '만': { a: '#7dd3fc', b: '#2563eb', dark: '#1e3a8a', light: '#e0f2fe' },
    '일': { a: '#6ee7b7', b: '#059669', dark: '#065f46', light: '#d1fae5' }
  };
  function bigGroups(v) {
    if (Array.isArray(v)) return v.map(g => ({ unit: String(g.unit), digits: String(g.digits) }));
    let s = String(Math.round(Number(v)));
    if (!/^\d+$/.test(s)) s = '0';
    s = s.replace(/^0+(?=\d)/, '');
    while (s.length % 4 !== 0) s = '0' + s;
    const raw = [];
    for (let i = 0; i < s.length; i += 4) raw.push(s.slice(i, i + 4));
    raw[0] = raw[0].replace(/^0+(?=\d)/, '');
    const n = raw.length;
    return raw.map((d, i) => ({ unit: BIG_UNITS[Math.min(3, n - 1 - i)], digits: d }));
  }

  /* ---- 색깔 자릿값 블록 카드 (조=보라 · 억=골드 · 만=하늘 · 일=민트) ---- */
  function placeBlocks(spec) {
    const groups = bigGroups(spec.groups !== undefined ? spec.groups : spec.number);
    const n = groups.length;
    const cardW = 128, gap = 12, pad = 16;
    const caption = spec.caption || '';
    const W = n * cardW + (n - 1) * gap + pad * 2;
    const H = caption ? 204 : 178;
    const y0 = 24, cardH = 126;
    let s = '';
    groups.forEach((g, bi) => {
      const x = pad + bi * (cardW + gap);
      const pal = BIG_PAL[g.unit] || BIG_PAL['일'];
      const gid = uid();
      s += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.a}"/><stop offset="1" stop-color="${pal.b}"/></linearGradient></defs>`;
      s += `<rect x="${x}" y="${y0 + 6}" width="${cardW}" height="${cardH}" rx="18" fill="rgba(15,23,42,.20)"/>`;
      s += `<rect class="bn-card" x="${x}" y="${y0}" width="${cardW}" height="${cardH}" rx="18" fill="url(#${gid})" stroke="rgba(255,255,255,.85)" stroke-width="2.5"/>`;
      s += `<path d="M ${x + 16} ${y0 + 2} H ${x + cardW - 16} a 16 16 0 0 1 16 16 V ${y0 + 30} Q ${x + cardW / 2} ${y0 + 44} ${x + 16} ${y0 + 30} V ${y0 + 18} a 16 16 0 0 1 16 -16 Z" fill="rgba(255,255,255,.18)"/>`;
      // 보석 아이콘
      const gx = x + cardW - 19, gy = y0 + 19;
      s += `<polygon points="${gx},${gy - 7} ${gx + 7},${gy} ${gx},${gy + 7} ${gx - 7},${gy}" fill="rgba(255,255,255,.92)" stroke="${pal.dark}" stroke-width="1.2"/>`;
      // 단위 리본
      s += `<rect x="${x + cardW / 2 - 28}" y="${y0 - 15}" width="56" height="30" rx="15" fill="#ffffff" stroke="${pal.b}" stroke-width="2.6"/>`;
      s += T(x + cardW / 2, y0 + 7, g.unit, `font-size="19" font-weight="900" fill="${pal.dark}" text-anchor="middle"`);
      const cols = ['천', '백', '십', ''];
      const cellW = 24, cellGap = 4;
      const x0 = x + (cardW - (4 * cellW + 3 * cellGap)) / 2;
      const len = g.digits.length, startCol = 4 - len;
      for (let c = 0; c < 4; c++) {
        const cx = x0 + c * (cellW + cellGap);
        if (cols[c]) s += T(cx + cellW / 2, y0 + 51, cols[c], `font-size="11.5" font-weight="800" fill="rgba(255,255,255,.95)" text-anchor="middle"`);
        const has = c >= startCol, di = c - startCol;
        const isHide = has && (spec.mask || (spec.hide && spec.hide[0] === bi && spec.hide[1] === di));
        const isHl = has && !isHide && spec.highlight && spec.highlight[0] === bi && spec.highlight[1] === di;
        const ty = y0 + 58, th = 56;
        if (!has) {
          s += `<rect x="${cx}" y="${ty}" width="${cellW}" height="${th}" rx="8" fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.45)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
        } else if (isHide) {
          s += `<rect x="${cx - 2}" y="${ty - 2}" width="${cellW + 4}" height="${th + 4}" rx="10" fill="#fde047" stroke="#b45309" stroke-width="2.4"/>`;
          s += `<rect x="${cx}" y="${ty}" width="${cellW}" height="${th}" rx="8" fill="#1e293b"/>`;
          s += T(cx + cellW / 2, ty + th / 2 + 10, '?', `font-size="30" font-weight="900" fill="#fde047" text-anchor="middle"`);
        } else {
          s += `<rect x="${cx}" y="${ty}" width="${cellW}" height="${th}" rx="8" fill="${isHl ? '#fef08a' : '#ffffff'}" stroke="${isHl ? '#e11d48' : 'rgba(15,23,42,.15)'}" stroke-width="${isHl ? 3 : 1.4}"/>`;
          s += T(cx + cellW / 2, ty + th / 2 + 10, g.digits[di], `font-size="29" font-weight="900" fill="#0f172a" text-anchor="middle"`);
          if (isHl) s += `<polygon points="${cx + cellW / 2 - 7},${ty - 6} ${cx + cellW / 2 + 7},${ty - 6} ${cx + cellW / 2},${ty - 18}" fill="#e11d48"/>`;
        }
      }
    });
    if (caption) {
      const bw = Math.min(W - 24, 44 + caption.length * 13.2);
      s += `<rect x="${(W - bw) / 2}" y="${H - 42}" width="${bw}" height="30" rx="15" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.6"/>`;
      s += T(W / 2, H - 21, caption, `font-size="15.5" font-weight="800" fill="#334155" text-anchor="middle"`);
    }
    return wrap('placeblocks', `0 0 ${W} ${H}`, s, '색깔 자릿값 블록 카드');
  }

  /* ---- 귀여운 몬스터 얼굴 ---- */
  function faceSvg(type, cx, cy, r, color) {
    const dark = '#0f172a';
    let s = '';
    if (type === 'goblin') {
      s += `<polygon points="${cx - r + 5},${cy - 5} ${cx - r - 15},${cy - 17} ${cx - r + 3},${cy + 10}" fill="${color}" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/>`;
      s += `<polygon points="${cx + r - 5},${cy - 5} ${cx + r + 15},${cy - 17} ${cx + r - 3},${cy + 10}" fill="${color}" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/>`;
    }
    if (type === 'dragon') {
      s += `<polygon points="${cx - r * 0.55},${cy - r * 0.74} ${cx - r * 0.3},${cy - r * 1.24} ${cx - r * 0.12},${cy - r * 0.78}" fill="#fde047" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>`;
      s += `<polygon points="${cx + r * 0.55},${cy - r * 0.74} ${cx + r * 0.3},${cy - r * 1.24} ${cx + r * 0.12},${cy - r * 0.78}" fill="#fde047" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/>`;
    }
    if (type === 'alien') {
      s += `<line x1="${cx - 10}" y1="${cy - r + 6}" x2="${cx - 15}" y2="${cy - r - 11}" stroke="${dark}" stroke-width="2.5"/><circle cx="${cx - 15}" cy="${cy - r - 13}" r="5" fill="#fde047" stroke="${dark}" stroke-width="2"/>`;
      s += `<line x1="${cx + 10}" y1="${cy - r + 6}" x2="${cx + 15}" y2="${cy - r - 11}" stroke="${dark}" stroke-width="2.5"/><circle cx="${cx + 15}" cy="${cy - r - 13}" r="5" fill="#fde047" stroke="${dark}" stroke-width="2"/>`;
    }
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="${dark}" stroke-width="2.6"/>`;
    if (type === 'octopus') {
      [-0.58, -0.2, 0.2, 0.58].forEach(dx => { s += `<circle cx="${cx + dx * r}" cy="${cy + r - 2}" r="${r * 0.26}" fill="${color}" stroke="${dark}" stroke-width="2.2"/>`; });
    }
    const ey = cy - r * 0.12, ex = r * 0.34;
    if (type === 'alien') {
      s += `<ellipse cx="${cx - ex}" cy="${ey}" rx="${r * 0.2}" ry="${r * 0.3}" fill="${dark}" transform="rotate(-18 ${cx - ex} ${ey})"/>`;
      s += `<ellipse cx="${cx + ex}" cy="${ey}" rx="${r * 0.2}" ry="${r * 0.3}" fill="${dark}" transform="rotate(18 ${cx + ex} ${ey})"/>`;
      s += `<circle cx="${cx - ex - 3}" cy="${ey - 5}" r="2.5" fill="#fff"/><circle cx="${cx + ex - 3}" cy="${ey - 5}" r="2.5" fill="#fff"/>`;
      s += `<path d="M ${cx - 7} ${cy + r * 0.38} q 7 6 14 0" fill="none" stroke="${dark}" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (type === 'goblin') {
      s += `<ellipse cx="${cx - ex}" cy="${ey}" rx="${r * 0.22}" ry="${r * 0.16}" fill="#fde047" stroke="${dark}" stroke-width="2"/><circle cx="${cx - ex + 2}" cy="${ey}" r="3.5" fill="${dark}"/>`;
      s += `<ellipse cx="${cx + ex}" cy="${ey}" rx="${r * 0.22}" ry="${r * 0.16}" fill="#fde047" stroke="${dark}" stroke-width="2"/><circle cx="${cx + ex - 2}" cy="${ey}" r="3.5" fill="${dark}"/>`;
      s += `<path d="M ${cx - 11} ${cy + r * 0.35} l 5 5 l 5 -5 l 5 5 l 5 -5" fill="none" stroke="${dark}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (type === 'dragon') {
      s += `<circle cx="${cx - ex}" cy="${ey}" r="${r * 0.13}" fill="#fff" stroke="${dark}" stroke-width="2"/><circle cx="${cx - ex}" cy="${ey}" r="${r * 0.055}" fill="${dark}"/>`;
      s += `<circle cx="${cx + ex}" cy="${ey}" r="${r * 0.13}" fill="#fff" stroke="${dark}" stroke-width="2"/><circle cx="${cx + ex}" cy="${ey}" r="${r * 0.055}" fill="${dark}"/>`;
      s += `<circle cx="${cx - 5}" cy="${cy + r * 0.3}" r="2.2" fill="${dark}"/><circle cx="${cx + 5}" cy="${cy + r * 0.3}" r="2.2" fill="${dark}"/>`;
    } else {
      s += `<circle cx="${cx - ex}" cy="${ey}" r="${r * 0.16}" fill="#fff" stroke="${dark}" stroke-width="2"/><circle cx="${cx - ex + 1}" cy="${ey + 1}" r="${r * 0.075}" fill="${dark}"/>`;
      s += `<circle cx="${cx + ex}" cy="${ey}" r="${r * 0.16}" fill="#fff" stroke="${dark}" stroke-width="2"/><circle cx="${cx + ex - 1}" cy="${ey + 1}" r="${r * 0.075}" fill="${dark}"/>`;
      s += `<path d="M ${cx - r * 0.25} ${cy + r * 0.28} q ${r * 0.25} ${r * 0.25} ${r * 0.5} 0" fill="none" stroke="${dark}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    return s;
  }

  /* ---- 자릿값 미니 블록 칩 (현상금 카드 · 말풍선 상단) ---- */
  function bigChips(groups, x, y, maxW, h) {
    const n = groups.length, gap = 7;
    const cw = Math.min(128, (maxW - gap * (n - 1)) / n);
    let s = '';
    groups.forEach((g, i) => {
      const pal = BIG_PAL[g.unit] || BIG_PAL['일'];
      const cx = x + i * (cw + gap);
      s += `<rect x="${f(cx)}" y="${y}" width="${f(cw)}" height="${h}" rx="12" fill="${pal.light}" stroke="${pal.b}" stroke-width="2.4"/>`;
      s += `<rect x="${f(cx + 6)}" y="${y + 5}" width="27" height="17" rx="8" fill="${pal.b}"/>`;
      s += T(cx + 19.5, y + 17.5, g.unit, `font-size="11.5" font-weight="900" fill="#ffffff" text-anchor="middle"`);
      const fs = g.digits.length >= 4 ? (cw < 78 ? 18 : 21) : 25;
      s += T(cx + cw / 2, y + h - 8, g.digits, `font-size="${fs}" font-weight="900" fill="${pal.dark}" text-anchor="middle"`);
    });
    return s;
  }

  /* ---- 현상금 수배서 대결 (누가 더 큰 수인가?) ---- */
  function bounty(o) {
    const W = 600, H = 214;
    const cards = [o.left, o.right];
    const maxNum = Math.max(cards[0].num, cards[1].num);
    let s = '';
    cards.forEach((c, i) => {
      const x = i === 0 ? 12 : 316, y = 12, cw = 272, ch = 190;
      const col = c.color || (i === 0 ? '#0ea5e9' : '#a855f7');
      const gid = uid();
      s += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#fde68a"/></linearGradient></defs>`;
      s += `<rect x="${x}" y="${y + 5}" width="${cw}" height="${ch}" rx="20" fill="rgba(15,23,42,.20)"/>`;
      s += `<rect class="bounty-card" x="${x}" y="${y}" width="${cw}" height="${ch}" rx="20" fill="url(#${gid})" stroke="${col}" stroke-width="3.5"/>`;
      s += `<rect x="${x + cw / 2 - 48}" y="${y - 11}" width="96" height="24" rx="10" fill="${col}"/>`;
      s += T(x + cw / 2, y + 6, i === 0 ? '현상금 A' : '현상금 B', `font-size="13.5" font-weight="900" fill="#ffffff" text-anchor="middle"`);
      s += faceSvg(c.face || (i === 0 ? 'octopus' : 'alien'), x + 46, y + 54, 30, col);
      s += T(x + 86, y + 46, c.name || (i === 0 ? '수배자 A' : '수배자 B'), `font-size="19" font-weight="900" fill="#7c2d12" text-anchor="start"`);
      s += T(x + 86, y + 68, '수배 중!', `font-size="12.5" font-weight="800" fill="#b45309" text-anchor="start"`);
      s += bigChips(bigGroups(c.num), x + 14, y + 82, cw - 28, 52);
      if (o.gauge) {
        const bx = x + 56, bw = cw - 56 - 16, by = y + 150, bh = 14;
        s += T(x + 16, by + 13, '파워', `font-size="13" font-weight="900" fill="#92400e"`);
        s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>`;
        const fw = Math.max(10, (c.num / maxNum) * (bw - 4));
        s += `<rect x="${bx + 2}" y="${by + 2}" width="${f(fw)}" height="${bh - 4}" rx="5" fill="${i === 0 ? '#38bdf8' : '#f59e0b'}"/>`;
      }
    });
    const vx = 300, vy = 114;
    s += `<circle cx="${vx}" cy="${vy}" r="32" fill="#dc2626" stroke="#ffffff" stroke-width="4.5"/>`;
    s += `<circle cx="${vx}" cy="${vy}" r="25" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2"/>`;
    s += T(vx, vy + 9, 'VS', `font-size="25" font-weight="900" fill="#ffffff" text-anchor="middle"`);
    [[-56, -42], [56, -42], [-56, 42], [56, 42]].forEach(([dx, dy]) => {
      s += `<polygon points="${vx + dx},${vy + dy - 7} ${vx + dx + 8},${vy + dy + 5} ${vx + dx - 8},${vy + dy + 5}" fill="#fde047" opacity=".9"/>`;
    });
    return wrap('bounty', `0 0 ${W} ${H}`, s, '현상금 수배서 대결');
  }

  /* ---- 만/억 점프 징검다리 ---- */
  function stones(o) {
    const st = o.stones || [], ops = o.ops || [];
    const n = st.length;
    const W = 600, H = 196;
    const bg = uid();
    let s = `<defs><linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#bae6fd"/></linearGradient></defs>`;
    s += `<rect x="6" y="8" width="${W - 12}" height="${H - 16}" rx="20" fill="url(#${bg})" stroke="#7dd3fc" stroke-width="2"/>`;
    [[30, 166], [150, 178], [330, 170], [470, 180], [520, 40], [90, 36]].forEach(([wx, wy]) => {
      s += `<path d="M ${wx} ${wy} q 11 -7 22 0 t 22 0" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="3" stroke-linecap="round"/>`;
    });
    const gapG = n > 1 ? Math.min(74, (W - 44 - n * 92) / (n - 1)) : 0;
    const sw = n > 1 ? Math.min(134, (W - 44 - (n - 1) * gapG) / n) : 220;
    const totalW = n * sw + (n - 1) * gapG;
    const x0 = (W - totalW) / 2;
    const yFor = i => (i % 2 === 0 ? 122 : 86);
    st.forEach((txt, i) => {
      const cx = x0 + i * (sw + gapG) + sw / 2;
      const cy = yFor(i);
      const isQ = String(txt).indexOf('?') >= 0;
      const pal = isQ ? { a: '#fde047', b: '#f59e0b', d: '#92400e' } : { a: '#f8fafc', b: '#94a3b8', d: '#334155' };
      s += `<ellipse cx="${f(cx)}" cy="${cy + 32}" rx="${f(sw / 2)}" ry="9" fill="rgba(30,64,175,.20)"/>`;
      s += `<rect x="${f(cx - sw / 2)}" y="${cy - 22}" width="${f(sw)}" height="52" rx="26" fill="${pal.b}"/>`;
      s += `<rect x="${f(cx - sw / 2)}" y="${cy - 30}" width="${f(sw)}" height="52" rx="26" fill="${pal.a}" stroke="${pal.d}" stroke-width="2.2"/>`;
      s += `<rect x="${f(cx - sw / 2 + 14)}" y="${cy - 24}" width="${f(sw / 2 - 18)}" height="8" rx="4" fill="rgba(255,255,255,.65)"/>`;
      const len = String(txt).length;
      const fs = isQ ? 30 : len <= 4 ? 23 : len <= 7 ? 18 : 15.5;
      s += T(cx, cy + (isQ ? 10 : 7), txt, `font-size="${fs}" font-weight="900" fill="${isQ ? '#92400e' : '#1e293b'}" text-anchor="middle"`);
      if (i === 0) s += T(cx, cy - 44, '출발', `font-size="13" font-weight="900" fill="#0369a1" text-anchor="middle"`);
      if (i < n - 1) {
        const ax1 = cx + sw / 2 + 5, ax2 = cx + sw / 2 + gapG - 7;
        const ay1 = cy, ay2 = yFor(i + 1);
        const mx = (ax1 + ax2) / 2, my = (ay1 + ay2) / 2;
        s += `<path d="M ${f(ax1)} ${f(ay1)} Q ${f(mx)} ${f(my - 16)} ${f(ax2)} ${f(ay2)}" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>`;
        s += `<path d="M ${f(ax2 - 11)} ${f(ay2 - 7)} L ${f(ax2)} ${f(ay2)} L ${f(ax2 - 11)} ${f(ay2 + 7)}" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
        const opTxt = ops[i] || '';
        if (opTxt) {
          const bw = Math.max(52, opTxt.length * 11.5 + 16);
          s += `<rect x="${f(mx - bw / 2)}" y="${f(my - 14)}" width="${f(bw)}" height="26" rx="13" fill="#ffffff" stroke="#f59e0b" stroke-width="2.2"/>`;
          s += T(mx, my + 4.5, opTxt, `font-size="15" font-weight="900" fill="#b45309" text-anchor="middle"`);
        }
      }
    });
    return wrap('stones', `0 0 ${W} ${H}`, s, '만·억 점프 징검다리');
  }

  /* ---- 거짓말쟁이 말풍선 오독 잡기 ---- */
  function bubble(o) {
    const groups = bigGroups(o.number);
    const W = 600, H = 222;
    let s = '';
    const panelW = 470, px = (W - panelW) / 2;
    s += `<rect x="${px}" y="8" width="${panelW}" height="76" rx="18" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>`;
    s += bigChips(groups, px + 10, 20, panelW - 20, 54);
    const sp = o.speaker || 'goblin';
    const col = sp === 'goblin' ? '#4ade80' : sp === 'slime' ? '#60a5fa' : sp === 'dragon' ? '#f87171' : '#c084fc';
    s += faceSvg(sp, 74, 158, 40, col);
    const bx = 130, by = 100, bw = 452, bh = 106;
    s += `<polygon points="${bx + 6},${by + 42} ${bx - 20},${by + 64} ${bx + 10},${by + 76}" fill="#ffffff" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round"/>`;
    s += T(74, 114, sp === 'goblin' ? '고블린' : sp === 'slime' ? '슬라임' : sp === 'dragon' ? '드래곤' : '수수께끼 상인', `font-size="13" font-weight="900" fill="#475569" text-anchor="middle"`);
    s += `<rect class="bubble-box" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="26" fill="#ffffff" stroke="#f59e0b" stroke-width="3"/>`;
    s += `<rect x="${bx + 2}" y="${by + 42}" width="9" height="34" fill="#ffffff"/>`;
    const chunks = o.chunks || [o.reading || ''];
    const txt = chunks.join(' ');
    const len = txt.length;
    const fs = len <= 10 ? 30 : len <= 15 ? 26 : len <= 20 ? 23 : len <= 26 ? 20 : 17.5;
    s += T(bx + bw / 2, by + bh / 2 + fs * 0.34, txt, `font-size="${fs}" font-weight="900" fill="#7c2d12" text-anchor="middle"`);
    return wrap('bubble', `0 0 ${W} ${H}`, s, '거짓말쟁이 말풍선');
  }

  /* ---- 보물 금고 비밀번호 퍼즐 ---- */
  function vault(o) {
    const clues = o.clues || [];
    const digits = o.digits || 0;
    const W = 600, H = 228;
    let s = '';
    s += `<rect x="8" y="8" width="584" height="212" rx="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
    const vx = 26, vy = 36, vw = 148, vh = 158;
    const vg = uid(), dg = uid();
    s += `<defs><linearGradient id="${vg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#64748b"/><stop offset="1" stop-color="#334155"/></linearGradient><radialGradient id="${dg}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#d97706"/></radialGradient></defs>`;
    s += `<ellipse cx="${vx + 34}" cy="${vy - 5}" rx="17" ry="8" fill="#fde047" stroke="#b45309" stroke-width="2"/>`;
    s += `<ellipse cx="${vx + 34}" cy="${vy - 11}" rx="17" ry="8" fill="#fcd34d" stroke="#b45309" stroke-width="2"/>`;
    s += `<ellipse cx="${vx + 68}" cy="${vy - 4}" rx="17" ry="8" fill="#fde047" stroke="#b45309" stroke-width="2"/>`;
    s += `<rect x="${vx}" y="${vy + 6}" width="${vw}" height="${vh}" rx="16" fill="rgba(15,23,42,.25)"/>`;
    s += `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="16" fill="url(#${vg})" stroke="#1e293b" stroke-width="3"/>`;
    s += `<rect x="${vx + 10}" y="${vy + 10}" width="${vw - 20}" height="${vh - 20}" rx="10" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`;
    s += `<circle class="vault-light" cx="${vx + 22}" cy="${vy + 22}" r="6" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5"/>`;
    const dcx = vx + vw / 2, dcy = vy + vh / 2 + 3;
    s += `<g class="vault-door" style="transform-box:fill-box;transform-origin:8% 50%">`;
    s += `<circle cx="${dcx}" cy="${dcy}" r="42" fill="url(#${dg})" stroke="#78350f" stroke-width="3"/>`;
    for (let k = 0; k < 12; k++) {
      const a = k * 30 * Math.PI / 180;
      s += `<line x1="${f(dcx + Math.cos(a) * 33)}" y1="${f(dcy + Math.sin(a) * 33)}" x2="${f(dcx + Math.cos(a) * 40)}" y2="${f(dcy + Math.sin(a) * 40)}" stroke="#78350f" stroke-width="${k % 3 === 0 ? 3 : 1.6}"/>`;
    }
    s += `<circle cx="${dcx}" cy="${dcy}" r="12" fill="#fef3c7" stroke="#78350f" stroke-width="2.5"/>`;
    s += `<line x1="${dcx}" y1="${dcy}" x2="${dcx}" y2="${dcy - 24}" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>`;
    s += `</g>`;
    const cxx = 202, cw = 374, ch = 42, cgap = 8;
    clues.forEach((c, i) => {
      const pal = BIG_PAL[c.unit] || BIG_PAL['만'];
      const y = 20 + i * (ch + cgap);
      s += `<rect x="${cxx}" y="${y + 3}" width="${cw}" height="${ch}" rx="12" fill="rgba(15,23,42,.10)"/>`;
      s += `<rect class="vault-clue" x="${cxx}" y="${y}" width="${cw}" height="${ch}" rx="12" fill="${pal.light}" stroke="${pal.b}" stroke-width="2.3"/>`;
      s += `<rect x="${cxx + 8}" y="${y + 7}" width="36" height="28" rx="8" fill="${pal.b}"/>`;
      s += T(cxx + 26, y + 26, c.unit, `font-size="16" font-weight="900" fill="#ffffff" text-anchor="middle"`);
      s += T(cxx + 56, y + 28, c.label, `font-size="20" font-weight="900" fill="${pal.dark}" text-anchor="start"`);
      s += T(cxx + cw - 14, y + 28, `× ${c.count}장`, `font-size="20" font-weight="900" fill="#0f172a" text-anchor="end"`);
    });
    const boxY = Math.min(172, 20 + clues.length * (ch + cgap) + 8);
    s += T(cxx + 4, boxY + 24, '비밀번호', `font-size="15" font-weight="900" fill="#334155" text-anchor="start"`);
    const startX = cxx + 82, avail = cw - 82, bw2 = 26, bgp = 5;
    const step = Math.min(bw2 + bgp, digits > 1 ? (avail - bw2) / (digits - 1) : 0);
    for (let k = 0; k < digits; k++) {
      const x = startX + k * step;
      s += `<rect class="vault-code-box" x="${f(x)}" y="${boxY}" width="${bw2}" height="36" rx="7" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 3"/>`;
      s += T(x + bw2 / 2, boxY + 26, '?', `font-size="22" font-weight="900" fill="#b45309" text-anchor="middle"`);
    }
    return wrap('vault', `0 0 ${W} ${H}`, s, '보물 금고 비밀번호 퍼즐');
  }

  /* ==================================================================
     사회·과학 시각 카드 (방위표 · 자석 · 물의 상태 변화 · 달의 모양 · 먹이사슬 · 축척)
     ================================================================== */
  function compassCard(dir) {
    const cx = 130, cy = 108, R = 78;
    let s = `<rect x="8" y="8" width="244" height="200" rx="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff" stroke="#94a3b8" stroke-width="3"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R - 10}" fill="none" stroke="#e2e8f0" stroke-width="2"/>`;
    for (let d = 0; d < 360; d += 45) {
      const [x1, y1] = pt(cx, cy, R - 4, d), [x2, y2] = pt(cx, cy, R - (d % 90 === 0 ? 18 : 11), d);
      s += L(x1, y1, x2, y2, `stroke="${d % 90 === 0 ? '#475569' : '#cbd5e1'}" stroke-width="${d % 90 === 0 ? 3 : 1.6}"`);
    }
    const dirs = [['N', 90, '#ef4444'], ['E', 0, '#475569'], ['S', 270, '#475569'], ['W', 180, '#475569']];
    dirs.forEach(([t, a]) => {
      const [x, y] = pt(cx, cy, R + 18, a);
      const on = (dir || 'N') === t;
      s += T(x, y + 6, t, `font-size="20" font-weight="900" fill="${on ? '#dc2626' : '#475569'}" text-anchor="middle"`);
    });
    const map = { N: 90, E: 0, S: 270, W: 180, NE: 45, SE: 315, SW: 225, NW: 135 };
    const ang = map[dir || 'N'];
    const [nx, ny] = pt(cx, cy, R - 30, ang), [sx, sy] = pt(cx, cy, R - 30, ang + 180);
    s += `<path d="M ${f(nx)} ${f(ny)} L ${f(cx + (sx - cx) * 0.16 - (ny - cy) * 0.14)} ${f(cy + (sy - cy) * 0.16 + (nx - cx) * 0.14)} L ${f(cx + (sx - cx) * 0.16 + (ny - cy) * 0.14)} ${f(cy + (sy - cy) * 0.16 - (nx - cx) * 0.14)} Z" fill="#dc2626"/>`;
    s += `<path d="M ${f(sx)} ${f(sy)} L ${f(cx - (nx - cx) * 0.2 - (ny - cy) * 0.14)} ${f(cy - (ny - cy) * 0.2 + (nx - cx) * 0.14)} L ${f(cx - (nx - cx) * 0.2 + (ny - cy) * 0.14)} ${f(cy - (ny - cy) * 0.2 - (nx - cx) * 0.14)} Z" fill="#3b82f6"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="6" fill="#1e293b"/>`;
    s += T(cx, 194, '방위표', `font-size="14" font-weight="800" fill="#475569" text-anchor="middle"`);
    return wrap('compass', '0 0 260 216', s, '방위표 그림');
  }

  function magnetCard(left, right) {
    const opp = p => p === 'N' ? 'S' : 'N';
    const col = p => p === 'N' ? '#ef4444' : '#3b82f6';
    const y = 52, h = 70, wl = 150, wr = 150;
    let s = `<rect x="8" y="8" width="564" height="184" rx="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
    /* 왼쪽 자석: 왼끝(반대 극) — 오른끝(left 극) */
    s += `<rect x="40" y="${y}" width="${wl}" height="${h}" rx="10" fill="${col(opp(left))}" stroke="#1e293b" stroke-width="3"/>`;
    s += `<rect x="${40 + wl - 46}" y="${y}" width="46" height="${h}" rx="8" fill="${col(left)}" stroke="#1e293b" stroke-width="3"/>`;
    s += T(40 + wl / 2 - 24, y + h / 2 + 10, opp(left), `font-size="32" font-weight="900" fill="#fff" text-anchor="middle"`);
    s += T(40 + wl - 23, y + h / 2 + 10, left, `font-size="32" font-weight="900" fill="#fff" text-anchor="middle"`);
    /* 오른쪽 자석: 왼끝(right 극) — 오른끝(반대 극) */
    const rx0 = 352;
    s += `<rect x="${rx0}" y="${y}" width="${wr}" height="${h}" rx="10" fill="${col(opp(right))}" stroke="#1e293b" stroke-width="3"/>`;
    s += `<rect x="${rx0}" y="${y}" width="46" height="${h}" rx="8" fill="${col(right)}" stroke="#1e293b" stroke-width="3"/>`;
    s += T(rx0 + 23, y + h / 2 + 10, right, `font-size="32" font-weight="900" fill="#fff" text-anchor="middle"`);
    s += T(rx0 + wr / 2 + 24, y + h / 2 + 10, opp(right), `font-size="32" font-weight="900" fill="#fff" text-anchor="middle"`);
    /* 사이의 빈틈: ? */
    s += `<circle cx="290" cy="${y + h / 2}" r="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="3" stroke-dasharray="7 5"/>`;
    s += T(290, y + h / 2 + 13, '?', `font-size="36" font-weight="900" fill="#b45309" text-anchor="middle"`);
    s += T(115, y + h + 30, '자석 1', `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
    s += T(427, y + h + 30, '자석 2', `font-size="15" font-weight="800" fill="#475569" text-anchor="middle"`);
    return wrap('magnet', '0 0 580 200', s, '두 자석의 극 그림');
  }

  function waterStatesCard(spec) {
    const steps = spec.steps || [];
    const arrows = spec.arrows || [];
    const n = steps.length; if (!n) return '';
    const boxW = 150, gap = 82, totalW = n * boxW + (n - 1) * gap;
    const W = Math.max(420, totalW + 60), H = 206, x0 = (W - totalW) / 2;
    let s = `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
    steps.forEach((st, i) => {
      const bx = x0 + i * (boxW + gap);
      s += `<rect x="${bx}" y="28" width="${boxW}" height="140" rx="18" fill="#ffffff" stroke="#94a3b8" stroke-width="2.5"/>`;
      s += `<text x="${bx + boxW / 2}" y="88" font-size="48" text-anchor="middle">${esc(st.icon || '')}</text>`;
      s += T(bx + boxW / 2, 122, st.label || '', `font-size="20" font-weight="900" fill="#1e293b" text-anchor="middle"`);
      const pillW = 62;
      s += `<rect x="${bx + boxW / 2 - pillW / 2}" y="134" width="${pillW}" height="24" rx="12" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.5"/>`;
      s += T(bx + boxW / 2, 151, st.state || '', `font-size="14" font-weight="800" fill="#0369a1" text-anchor="middle"`);
      if (i < n - 1) {
        const ax = bx + boxW, ex = ax + gap - 6, ay = 98;
        s += `<line x1="${ax + 6}" y1="${ay}" x2="${ex - 8}" y2="${ay}" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>`;
        s += `<path d="M ${ex} ${ay} L ${ex - 14} ${ay - 10} L ${ex - 14} ${ay + 10} Z" fill="#f59e0b"/>`;
        const lab = arrows[i] || '?';
        s += T(ax + gap / 2, ay - 18, lab, `font-size="${lab === '?' ? 26 : 17}" font-weight="900" fill="#b45309" text-anchor="middle"`);
      }
    });
    return wrap('waterStates', `0 0 ${W} ${H}`, s, '물의 상태 변화 그림');
  }

  function moonPhasesCard(spec) {
    const phases = spec.phases || [];
    const labels = spec.labels || [];
    const n = phases.length; if (!n) return '';
    const cell = 104, W = n * cell + 32, H = 146, r = 36;
    const OFF = { full: null, new: 0, crescent: -0.55, firstQuarter: -1.0, waxingGibbous: -1.45, lastQuarter: 1.0, waningCrescent: 0.55, waningGibbous: 1.45 };
    let s = `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="20" fill="#0f172a" stroke="#334155" stroke-width="2"/>`;
    phases.forEach((ph, i) => {
      const cx = 16 + cell / 2 + i * cell, cy = 62;
      const cid = uid();
      s += `<defs><clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r + 3}" fill="none" stroke="rgba(253,224,71,.35)" stroke-width="2"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fde047"/>`;
      const off = OFF[ph];
      if (off !== null && off !== undefined) {
        s += `<g clip-path="url(#${cid})"><circle cx="${f(cx + off * r)}" cy="${cy}" r="${r}" fill="#0f172a"/></g>`;
      }
      s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#fbbf24" stroke-width="2.5"/>`;
      const lab = labels[i] !== undefined ? labels[i] : ('①②③④⑤⑥'[i] || String(i + 1));
      s += T(cx, cy + r + 28, lab, `font-size="17" font-weight="900" fill="#fef08a" text-anchor="middle"`);
    });
    return wrap('moonPhases', `0 0 ${W} ${H}`, s, '달의 모양 그림');
  }

  function foodChainCard(spec) {
    const items = spec.items || [];
    const n = items.length; if (!n) return '';
    const cell = 112, W = n * cell + 24, H = 142;
    let s = `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="20" fill="#f0fdf4" stroke="#86efac" stroke-width="2"/>`;
    items.forEach((it, i) => {
      const cx = 12 + cell / 2 + i * cell, cy = 66;
      s += `<circle cx="${cx}" cy="${cy}" r="34" fill="#ffffff" stroke="#22c55e" stroke-width="2.5"/>`;
      s += `<text x="${cx}" y="${cy + 12}" font-size="36" text-anchor="middle">${esc(it.e || '')}</text>`;
      s += T(cx, cy + 58, it.n || '', `font-size="17" font-weight="900" fill="#166534" text-anchor="middle"`);
      if (i < n - 1) s += T(cx + cell / 2, cy + 9, '→', `font-size="26" font-weight="900" fill="#16a34a" text-anchor="middle"`);
    });
    return wrap('foodChain', `0 0 ${W} ${H}`, s, '먹이사슬 그림');
  }

  function scaleBarCard(spec) {
    const ratio = spec.ratio || 25000, cm = spec.cm || 1;
    const W = 520, H = 180;
    let s = `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`;
    s += `<rect x="30" y="30" width="190" height="112" rx="14" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2"/>`;
    s += `<path d="M 48 118 Q 90 70 122 104 T 200 62" fill="none" stroke="#0ea5e9" stroke-width="4" stroke-dasharray="8 6" stroke-linecap="round"/>`;
    s += `<circle cx="48" cy="118" r="7" fill="#ef4444"/><circle cx="200" cy="62" r="7" fill="#ef4444"/>`;
    s += T(48, 140, 'A', `font-size="15" font-weight="900" fill="#0f172a" text-anchor="middle"`);
    s += T(200, 56, 'B', `font-size="15" font-weight="900" fill="#0f172a" text-anchor="middle"`);
    s += T(125, 160, `지도 위 : ${cm}cm`, `font-size="17" font-weight="900" fill="#0f172a" text-anchor="middle"`);
    s += `<rect x="248" y="32" width="240" height="50" rx="14" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.5"/>`;
    s += T(368, 65, `축척 1 : ${ratio.toLocaleString('en-US')}`, `font-size="22" font-weight="900" fill="#b45309" text-anchor="middle"`);
    s += T(368, 118, '실제 거리', `font-size="17" font-weight="800" fill="#475569" text-anchor="middle"`);
    s += `<rect x="278" y="130" width="180" height="34" rx="12" fill="#ffffff" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 4"/>`;
    s += T(368, 154, '? m', `font-size="22" font-weight="900" fill="#b45309" text-anchor="middle"`);
    return wrap('scaleBar', `0 0 ${W} ${H}`, s, '축척 지도 그림');
  }

  const R = {
    protractor, angle: angleType, angleSplit, triangle, quad, polygon, bargraph, linegraph, transform: transformGrid, table, dotPattern, fraction: fractionBar, decimal: decimalStrips,
    placeBlocks, bounty, stones, bubble, vault,
    compass: compassCard, magnet: magnetCard, waterStates: waterStatesCard, moonPhases: moonPhasesCard, foodChain: foodChainCard, scaleBar: scaleBarCard
  };

  function render(spec) {
    if (!spec || !spec.kind) return '';
    const fn = R[spec.kind];
    if (!fn) return '';
    const o = Object.assign({}, spec);
    delete o.kind;
    switch (spec.kind) {
      case 'protractor': return protractor(spec.deg);
      case 'angle': return angleType(spec.deg);
      case 'angleSplit': return angleSplit(spec.type, spec.given);
      case 'triangle': return triangle(spec);
      case 'quad': return quad(spec.type, spec);
      case 'polygon': return polygon(spec.n, spec);
      case 'bargraph': return bargraph(spec);
      case 'linegraph': return linegraph(spec);
      case 'transform': return transformGrid(spec);
      case 'table': return table(spec);
      case 'dotPattern': return dotPattern(spec);
      case 'fraction': return fractionBar(spec);
      case 'decimal': return decimalStrips(spec);
      case 'placeBlocks': return placeBlocks(spec);
      case 'bounty': return bounty(spec);
      case 'stones': return stones(spec);
      case 'bubble': return bubble(spec);
      case 'vault': return vault(spec);
      case 'compass': return compassCard(spec.dir);
      case 'magnet': return magnetCard(spec.left, spec.right);
      case 'waterStates': return waterStatesCard(spec);
      case 'moonPhases': return moonPhasesCard(spec);
      case 'foodChain': return foodChainCard(spec);
      case 'scaleBar': return scaleBarCard(spec);
      default: return '';
    }
  }

  global.MathSVG = { render, transformPoints, T_SHAPES };
})(typeof window !== 'undefined' ? window : this);
