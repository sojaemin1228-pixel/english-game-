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

  const R = {
    protractor, angle: angleType, angleSplit, triangle, quad, polygon, bargraph, linegraph, transform: transformGrid, table, dotPattern, fraction: fractionBar, decimal: decimalStrips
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
      default: return '';
    }
  }

  global.MathSVG = { render, transformPoints, T_SHAPES };
})(typeof window !== 'undefined' ? window : this);
