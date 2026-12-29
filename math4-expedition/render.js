/* ==========================================================================
   render.js — 2D Canvas 렌더러: 바이옴 타일 · 소품 · 치비 영웅 · 몬스터 · 보스 · 이펙트
   ========================================================================== */
(function (global) {
  'use strict';
  const D = global.M4D;
  const TAU = Math.PI * 2;
  const OUT = '#1e293b';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let minimapBg = null;

  function hash2(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); }
  function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); }
  function fs(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.stroke(); } }
  function emoji(ctx, txt, x, y, size) { ctx.font = size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y); }
  function text(ctx, txt, x, y, size, color, align, stroke) {
    ctx.font = 'bold ' + size + 'px Jua, "Noto Sans KR", sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (stroke !== false) { ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = 'rgba(15,23,42,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(txt, x, y); }
    ctx.fillStyle = color || '#fff'; ctx.fillText(txt, x, y);
  }

  /* ============================================================ 바이옴 색 */
  const TILE_COL = [
    ['#7ed957', '#77d24f', '#86de60'],
    ['#f2d27c', '#eeca6d', '#f7d98b'],
    ['#dcebfb', '#e5f1fd', '#d2e4f7'],
    ['#3c2a35', '#34242f', '#47313d']
  ];
  const GROUND_GLOW = ['rgba(74,222,128,.10)', 'rgba(251,191,36,.10)', 'rgba(125,211,252,.10)', 'rgba(251,113,133,.10)'];
  const RAR = { common: '#94a3b8', rare: '#38bdf8', epic: '#c084fc', legend: '#fbbf24' };

  function drawTiles(ctx, x0, y0, x1, y1) {
    const W = D.WORLD, grid = M4.world.grid, T = W.tile;
    const tx0 = Math.max(0, Math.floor(x0 / T)), tx1 = Math.min(W.cols - 1, Math.floor(x1 / T));
    const ty0 = Math.max(0, Math.floor(y0 / T)), ty1 = Math.min(W.rows - 1, Math.floor(y1 / T));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const bi = grid[ty * W.cols + tx];
        const h = hash2(tx, ty), h2 = hash2(tx * 3 + 1, ty * 5 + 2);
        const X = tx * T, Y = ty * T;
        ctx.fillStyle = TILE_COL[bi][h % 3];
        ctx.fillRect(X, Y, T + 1, T + 1);
        const ox = X + (h2 % 60), oy = Y + ((h2 >> 4) % 60);
        if (bi === 0) {
          if (h2 % 5 === 0) {
            ctx.fillStyle = h2 % 2 ? '#fff7d6' : '#fbcfe8'; circle(ctx, ox, oy, 3.4); ctx.fill();
            ctx.fillStyle = '#facc15'; circle(ctx, ox, oy, 1.5); ctx.fill();
          } else if (h2 % 3 === 0) {
            ctx.strokeStyle = '#4fae35'; ctx.lineWidth = 2; ctx.beginPath();
            ctx.moveTo(ox, oy); ctx.lineTo(ox - 4, oy - 7); ctx.moveTo(ox + 4, oy + 3); ctx.lineTo(ox + 4, oy - 6); ctx.moveTo(ox + 8, oy); ctx.lineTo(ox + 12, oy - 5); ctx.stroke();
          }
        } else if (bi === 1) {
          if (h2 % 4 === 0) {
            ctx.strokeStyle = 'rgba(202,150,60,.5)'; ctx.lineWidth = 2; ctx.beginPath();
            ctx.arc(ox, oy, 13, 0.2, 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(ox + 16, oy + 12, 9, 0.2, 1.5); ctx.stroke();
          } else if (h2 % 7 === 0) { ctx.fillStyle = 'rgba(180,130,50,.45)'; circle(ctx, ox, oy, 2.2); ctx.fill(); }
        } else if (bi === 2) {
          if (h2 % 4 === 0) { ctx.fillStyle = 'rgba(255,255,255,.85)'; circle(ctx, ox, oy, 2.4); ctx.fill(); ctx.fillStyle = 'rgba(186,230,253,.7)'; circle(ctx, ox + 10, oy + 8, 3.2); ctx.fill(); }
          else if (h2 % 9 === 0) { ctx.strokeStyle = 'rgba(147,197,253,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox - 6, oy); ctx.lineTo(ox, oy - 6); ctx.lineTo(ox + 6, oy); ctx.stroke(); }
        } else {
          if (h2 % 4 === 0) {
            ctx.strokeStyle = 'rgba(249,115,22,.55)'; ctx.lineWidth = 2.4; ctx.beginPath();
            ctx.moveTo(ox - 14, oy - 6); ctx.lineTo(ox - 4, oy + 2); ctx.lineTo(ox + 3, oy - 5); ctx.lineTo(ox + 12, oy + 6); ctx.stroke();
            ctx.fillStyle = 'rgba(251,146,60,.6)'; circle(ctx, ox + 3, oy - 5, 2); ctx.fill();
          }
        }
        // 은은한 블록 격자 (로블록스 느낌)
        ctx.strokeStyle = 'rgba(15,23,42,.045)'; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
      }
    }
  }

  /* ============================================================ 지면 데칼 */
  function drawGround(ctx, t) {
    const POI = D.POI, world = M4.world;
    /* 광장 돌바닥 */
    const pl = POI.plaza;
    ctx.save();
    circle(ctx, pl.x, pl.y, 420); ctx.fillStyle = '#e2dccd'; ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = '#b8ab93'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,110,90,.35)';
    circle(ctx, pl.x, pl.y, 330); ctx.stroke(); circle(ctx, pl.x, pl.y, 230); ctx.stroke(); circle(ctx, pl.x, pl.y, 120); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      ctx.beginPath(); ctx.moveTo(pl.x + Math.cos(a) * 120, pl.y + Math.sin(a) * 120); ctx.lineTo(pl.x + Math.cos(a) * 420, pl.y + Math.sin(a) * 420); ctx.stroke();
    }
    circle(ctx, pl.x, pl.y, 110); ctx.fillStyle = '#e9d8a6'; ctx.fill(); ctx.strokeStyle = '#c9b37a'; ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();

    /* 포탈 패드 */
    for (const p of world.pads) {
      ctx.save();
      const pulse = 0.5 + Math.sin(t * 4 + p.x) * 0.5;
      ell(ctx, p.x, p.y, 52, 32); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
      ell(ctx, p.x, p.y, 48, 28); ctx.fillStyle = p.color + '44'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = p.color; ctx.stroke();
      ell(ctx, p.x, p.y, 32 + pulse * 5, 18 + pulse * 3); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
      emoji(ctx, p.icon, p.x, p.y - 6, 26);
      text(ctx, p.label, p.x, p.y + 28, 15, '#fff');
      if (p.charge > 0) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 58, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p.charge)); ctx.lineWidth = 7; ctx.strokeStyle = p.color; ctx.stroke();
      }
      ctx.restore();
    }
    /* 제단 */
    for (const a of world.altars) {
      const ok = a.cd <= 0;
      ctx.save();
      circle(ctx, a.x, a.y, 74); ctx.fillStyle = ok ? 'rgba(192,132,252,.18)' : 'rgba(100,116,139,.15)'; ctx.fill();
      ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = ok ? '#c084fc' : '#64748b'; circle(ctx, a.x, a.y, 74); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    /* 회복 샘 빛 */
    ctx.save();
    const sg = ctx.createRadialGradient(POI.spring.x, POI.spring.y, 20, POI.spring.x, POI.spring.y, 150);
    sg.addColorStop(0, 'rgba(125,211,252,.35)'); sg.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = sg; circle(ctx, POI.spring.x, POI.spring.y, 150); ctx.fill();
    ctx.restore();
    /* 보상자 빛 */
    for (const c of world.chests) {
      if (c.opened) continue;
      ctx.save();
      const gg = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 62);
      gg.addColorStop(0, 'rgba(253,224,71,.35)'); gg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = gg; circle(ctx, c.x, c.y, 62); ctx.fill();
      ctx.restore();
    }
    /* 엘리트 소굴 링 */
    for (const e of D.POI.elites) {
      ctx.save(); ctx.setLineDash([8, 10]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(192,132,252,.55)';
      circle(ctx, e.x, e.y, 105); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    /* 보스 아레나 */
    for (const b of D.POI.bosses) {
      ctx.save(); ctx.setLineDash([16, 12]); ctx.lineWidth = 5; ctx.strokeStyle = D.BIOMES[b.biome].color + 'aa';
      circle(ctx, b.x, b.y, b.arena); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.35; ctx.lineWidth = 2; circle(ctx, b.x, b.y, b.arena * 0.55); ctx.stroke();
      ctx.restore();
    }
    /* 회복 장판 */
    for (const z of M4.zones) {
      ctx.save();
      const al = Math.min(1, (z.dur - z.t) / 0.6);
      ctx.globalAlpha = al;
      circle(ctx, z.x, z.y, z.r); ctx.fillStyle = 'rgba(74,222,128,.16)'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(134,239,172,.8)'; ctx.stroke();
      ctx.restore();
    }
    /* 텔레그래프 (적 공격 예고) */
    for (const tg of M4.telegraphs) {
      const p = Math.min(1, tg.t / tg.dur);
      ctx.save();
      circle(ctx, tg.x, tg.y, tg.r);
      if (tg.dmgR) { ctx.fillStyle = 'rgba(249,115,22,' + (0.10 + 0.18 * p) + ')'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = tg.color || '#f97316'; ctx.stroke(); circle(ctx, tg.x, tg.y, tg.r * p); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(244,63,94,' + (0.10 + 0.2 * p) + ')'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = tg.color || '#fb7185'; ctx.stroke(); circle(ctx, tg.x, tg.y, tg.r * p); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.restore();
    }
  }

  /* ============================================================ 소품 */
  function drawProp(ctx, p, t) {
    const s = p.seed || 0.5, sw = Math.sin(t * 1.5 + s * 20) * 2.4;
    ctx.save(); ctx.translate(p.x, p.y);
    switch (p.type) {
      case 'fountain': {
        ell(ctx, 0, 6, 80, 26); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        ell(ctx, 0, 0, 74, 26); fs(ctx, '#cbd5e1', 4);
        ell(ctx, 0, -8, 62, 19); fs(ctx, '#7dd3fc', 3);
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) { const rr2 = 16 + ((t * 26 + i * 26) % 44); ctx.globalAlpha = 1 - rr2 / 60; ell(ctx, 0, -8, rr2, rr2 * 0.3); ctx.stroke(); }
        ctx.globalAlpha = 1;
        rr(ctx, -11, -58, 22, 50, 6); fs(ctx, '#e2e8f0', 3);
        ell(ctx, 0, -60, 30, 10); fs(ctx, '#e2e8f0', 3);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; const rr3 = 18 + Math.sin(t * 3 + i) * 4; circle(ctx, Math.cos(a) * rr3, -66 - Math.abs(Math.sin(a)) * 12 + Math.sin(t * 4 + i) * 6, 4); ctx.fillStyle = 'rgba(191,219,254,.9)'; ctx.fill(); }
        circle(ctx, 0, -82, 10); fs(ctx, '#60a5fa', 3);
        break;
      }
      case 'stall': {
        ell(ctx, 0, 4, 56, 18); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -46, -58, 92, 62, 8); fs(ctx, '#fef3c7', 3.4);
        // 줄무늬 차양
        for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fb923c' : '#fff7ed'; ctx.fillRect(-50 + i * 17, -72, 17, 20); }
        rr(ctx, -52, -74, 104, 12, 6); ctx.fillStyle = '#f97316'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        rr(ctx, -30, -40, 60, 26, 6); fs(ctx, '#fde68a', 2.5);
        emoji(ctx, '🪙', -14, -27, 18); emoji(ctx, '💎', 14, -27, 18);
        break;
      }
      case 'forge': {
        ell(ctx, 0, 4, 56, 18); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -44, -60, 88, 64, 8); fs(ctx, '#57534e', 3.4);
        rr(ctx, -22, -40, 44, 40, 6); fs(ctx, '#1c1917', 3);
        const fg = ctx.createRadialGradient(0, -14, 2, 0, -14, 26); fg.addColorStop(0, '#fde047'); fg.addColorStop(0.5, '#f97316'); fg.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = fg; const fl = 16 + Math.sin(t * 9) * 3; ell(ctx, 0, -12, fl, fl * 0.9); ctx.fill();
        rr(ctx, -56, -40, 26, 14, 4); fs(ctx, '#94a3b8', 2.5); rr(ctx, -50, -52, 14, 12, 3); fs(ctx, '#64748b', 2.5);
        break;
      }
      case 'spring': {
        ell(ctx, 0, 0, 58, 30); fs(ctx, '#cbd5e1', 4);
        ell(ctx, 0, -4, 46, 22); ctx.fillStyle = 'rgba(56,189,248,.85)'; ctx.fill(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 3; ctx.stroke();
        for (let i = 0; i < 3; i++) { const rr2 = 8 + ((t * 22 + i * 14) % 36); ctx.globalAlpha = 1 - rr2 / 44; ell(ctx, 0, -4, rr2, rr2 * 0.46); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.globalAlpha = 1;
        emoji(ctx, '💧', 0, -26 + Math.sin(t * 3) * 3, 20);
        break;
      }
      case 'scarecrow': {
        ell(ctx, 0, 2, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.fillRect(-4, -76, 8, 76);
        ctx.fillRect(-34, -52, 68, 8);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-34, -50); ctx.lineTo(-46 - i * 3, -46 + i * 5); ctx.moveTo(34, -50); ctx.lineTo(46 + i * 3, -46 + i * 5); ctx.stroke(); }
        circle(ctx, 0, -82, 17); fs(ctx, '#fde68a', 3);
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-9, -88); ctx.lineTo(-3, -82); ctx.moveTo(-3, -88); ctx.lineTo(-9, -82); ctx.moveTo(3, -88); ctx.lineTo(9, -82); ctx.moveTo(9, -88); ctx.lineTo(3, -82); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, -74); ctx.lineTo(6, -74); ctx.stroke();
        ell(ctx, 0, -94, 26, 8); fs(ctx, '#d97706', 3); ctx.beginPath(); ctx.moveTo(-12, -94); ctx.lineTo(0, -114); ctx.lineTo(12, -94); ctx.closePath(); fs(ctx, '#f59e0b', 3);
        break;
      }
      case 'lamp': {
        ell(ctx, 4, 2, 12, 5); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        rr(ctx, -3, -64, 6, 64, 2); fs(ctx, '#475569', 2.4);
        circle(ctx, 0, -70, 13); ctx.fillStyle = 'rgba(253,224,71,.35)'; ctx.fill();
        circle(ctx, 0, -70, 8); fs(ctx, '#fde047', 2.4);
        break;
      }
      case 'tree': {
        ell(ctx, 0, 2, 30, 10); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -8, -40, 16, 42, 5); fs(ctx, '#92400e', 3);
        ctx.save(); ctx.translate(sw, 0);
        circle(ctx, -18, -56, 22); fs(ctx, '#15803d', 3);
        circle(ctx, 18, -56, 22); fs(ctx, '#15803d', 3);
        circle(ctx, 0, -76, 28); fs(ctx, '#22c55e', 3);
        circle(ctx, -8, -82, 10); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
        if (p.seed > 0.55) { circle(ctx, -12, -70, 4); ctx.fillStyle = '#f87171'; ctx.fill(); circle(ctx, 12, -64, 4); ctx.fill(); circle(ctx, 2, -84, 4); ctx.fill(); }
        ctx.restore();
        break;
      }
      case 'bush': {
        ell(ctx, 0, 2, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        circle(ctx, -10, -12, 14); fs(ctx, '#16a34a', 2.8); circle(ctx, 10, -12, 14); fs(ctx, '#16a34a', 2.8); circle(ctx, 0, -20, 16); fs(ctx, '#22c55e', 2.8);
        if (p.seed > 0.5) { circle(ctx, -6, -14, 3); ctx.fillStyle = '#f472b6'; ctx.fill(); circle(ctx, 8, -18, 3); ctx.fill(); }
        break;
      }
      case 'rock': {
        ell(ctx, 0, 2, 26, 9); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-18, -24); ctx.lineTo(2, -34); ctx.lineTo(20, -22); ctx.lineTo(24, 0); ctx.closePath(); fs(ctx, '#94a3b8', 3);
        ctx.fillStyle = '#16a34a'; ell(ctx, -6, -26, 10, 4); ctx.fill();
        break;
      }
      case 'flower': {
        ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * 0.5, -14); ctx.stroke();
        ctx.fillStyle = ['#f472b6', '#fbbf24', '#a78bfa', '#fb7185', '#38bdf8'][Math.floor(p.seed * 5) % 5];
        circle(ctx, sw * 0.5, -16, 5); ctx.fill(); ctx.fillStyle = '#fef08a'; circle(ctx, sw * 0.5, -16, 2); ctx.fill();
        break;
      }
      case 'palm': {
        ell(ctx, 0, 2, 28, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(2, -34, 10 + sw, -66); ctx.strokeStyle = OUT; ctx.lineWidth = 14; ctx.stroke(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 8; ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI + i * 0.78;
          ctx.beginPath(); ctx.moveTo(10 + sw, -66); ctx.quadraticCurveTo(10 + sw + Math.cos(a) * 26, -70 + Math.sin(a) * 14, 10 + sw + Math.cos(a) * 42, -52 + Math.sin(a) * 20 + Math.abs(Math.cos(a)) * 8);
          ctx.strokeStyle = OUT; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 6; ctx.stroke();
        }
        circle(ctx, 6 + sw, -62, 5); ctx.fillStyle = '#78350f'; ctx.fill(); circle(ctx, 15 + sw, -60, 5); ctx.fill();
        break;
      }
      case 'cactus': {
        ell(ctx, 0, 2, 20, 7); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -10, -52, 20, 52, 10); fs(ctx, '#16a34a', 3);
        rr(ctx, -26, -38, 16, 10, 5); fs(ctx, '#16a34a', 3); rr(ctx, -26, -46, 10, 20, 5); fs(ctx, '#16a34a', 3);
        rr(ctx, 10, -30, 16, 10, 5); fs(ctx, '#16a34a', 3); rr(ctx, 16, -42, 10, 22, 5); fs(ctx, '#16a34a', 3);
        ctx.fillStyle = '#86efac'; ctx.fillRect(-6, -46, 3, 40);
        if (p.seed > 0.5) { circle(ctx, 0, -54, 6); ctx.fillStyle = '#f472b6'; ctx.fill(); }
        break;
      }
      case 'sandrock': {
        ell(ctx, 0, 2, 28, 9); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-18, -26); ctx.lineTo(4, -36); ctx.lineTo(22, -20); ctx.lineTo(26, 0); ctx.closePath(); fs(ctx, '#d6b25e', 3);
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ell(ctx, -4, -26, 10, 4); ctx.fill();
        break;
      }
      case 'pillar': {
        ell(ctx, 0, 2, 30, 9); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -22, -8, 44, 10, 3); fs(ctx, '#c9a94f', 3);
        rr(ctx, -15, -70, 30, 64, 4); fs(ctx, '#e3c47a', 3);
        ctx.fillStyle = 'rgba(120,90,30,.35)'; ctx.fillRect(-15, -52, 30, 4); ctx.fillRect(-15, -34, 30, 4);
        rr(ctx, -22, -84, 44, 12, 3); fs(ctx, '#d6b25e', 3);
        break;
      }
      case 'obelisk': {
        ell(ctx, 0, 2, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-10, -78); ctx.lineTo(0, -96); ctx.lineTo(10, -78); ctx.lineTo(16, 0); ctx.closePath(); fs(ctx, '#8b7355', 3);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -30); ctx.moveTo(-6, -60); ctx.lineTo(6, -52); ctx.moveTo(6, -60); ctx.lineTo(-6, -52); ctx.stroke();
        break;
      }
      case 'bones': {
        ctx.strokeStyle = '#f5f5f4'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(14, -12); ctx.moveTo(-10, -14); ctx.lineTo(12, -2); ctx.stroke();
        circle(ctx, 20, -10, 8); ctx.fillStyle = '#f5f5f4'; ctx.fill(); ctx.fillStyle = OUT; circle(ctx, 18, -11, 2); ctx.fill(); circle(ctx, 23, -11, 2); ctx.fill();
        break;
      }
      case 'pine': {
        ell(ctx, 0, 2, 26, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -7, -26, 14, 28, 4); fs(ctx, '#78350f', 3);
        ctx.save(); ctx.translate(sw * 0.6, 0);
        for (let i = 0; i < 3; i++) { const y0 = -22 - i * 24, w = 34 - i * 7; ctx.beginPath(); ctx.moveTo(-w, y0); ctx.lineTo(0, y0 - 34); ctx.lineTo(w, y0); ctx.closePath(); fs(ctx, i === 2 ? '#15803d' : '#166534', 3); ctx.beginPath(); ctx.moveTo(-w * 0.5, y0 - 16); ctx.lineTo(0, y0 - 34); ctx.lineTo(w * 0.5, y0 - 16); ctx.closePath(); ctx.fillStyle = 'rgba(240,249,255,.85)'; ctx.fill(); }
        ctx.restore();
        break;
      }
      case 'crystal': {
        ell(ctx, 0, 2, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        const pulse = 0.5 + Math.sin(t * 3 + p.seed * 10) * 0.5;
        ctx.fillStyle = 'rgba(56,189,248,' + (0.14 + pulse * 0.14) + ')'; circle(ctx, 0, -30, 46); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-10, -52); ctx.lineTo(0, -70); ctx.lineTo(10, -48); ctx.lineTo(18, 0); ctx.closePath(); ctx.fillStyle = '#38bdf8'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-2, -42); ctx.lineTo(4, -58); ctx.lineTo(9, -36); ctx.lineTo(12, 0); ctx.closePath(); ctx.fillStyle = '#bae6fd'; ctx.fill(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 2; ctx.stroke();
        break;
      }
      case 'snowrock': {
        ell(ctx, 0, 2, 26, 9); ctx.fillStyle = 'rgba(15,23,42,.16)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-18, -22); ctx.lineTo(2, -32); ctx.lineTo(20, -20); ctx.lineTo(24, 0); ctx.closePath(); fs(ctx, '#94a3b8', 3);
        ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(2, -32); ctx.lineTo(20, -20); ctx.lineTo(0, -20); ctx.closePath(); ctx.fillStyle = '#f8fafc'; ctx.fill();
        break;
      }
      case 'ice': {
        ell(ctx, 0, 0, 40, 18); ctx.fillStyle = 'rgba(186,230,253,.65)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-2, 2); ctx.lineTo(10, -5); ctx.stroke();
        break;
      }
      case 'obsidian': {
        ell(ctx, 0, 2, 26, 9); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-12, -42); ctx.lineTo(-2, -64); ctx.lineTo(10, -44); ctx.lineTo(18, 0); ctx.closePath(); fs(ctx, '#312e81', 3);
        ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-4, -46); ctx.lineTo(2, -56); ctx.lineTo(6, -40); ctx.closePath(); ctx.fillStyle = 'rgba(129,140,248,.5)'; ctx.fill();
        break;
      }
      case 'volcanorock': {
        ell(ctx, 0, 2, 26, 9); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-18, -24); ctx.lineTo(0, -34); ctx.lineTo(20, -22); ctx.lineTo(24, 0); ctx.closePath(); fs(ctx, '#4b5563', 3);
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-2, -14); ctx.lineTo(4, -8); ctx.lineTo(10, -18); ctx.stroke();
        break;
      }
      case 'lavapool': {
        const r = p.r;
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        g.addColorStop(0, '#fde047'); g.addColorStop(0.45, '#f97316'); g.addColorStop(1, 'rgba(220,38,38,.85)');
        ell(ctx, 0, 0, r, r * 0.62); ctx.fillStyle = g; ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = '#7f1d1d'; ctx.stroke();
        ctx.strokeStyle = 'rgba(254,240,138,.8)'; ctx.lineWidth = 3;
        ell(ctx, Math.sin(t * 1.5 + p.seed * 9) * 10, 0, r * 0.35, r * 0.18); ctx.stroke();
        const bb = (t * 12 + p.seed * 30) % 30;
        ctx.globalAlpha = 1 - bb / 30; circle(ctx, Math.sin(p.seed * 20) * r * 0.4, -bb * 0.4, 4 + p.seed * 4); ctx.fillStyle = '#fb923c'; ctx.fill(); ctx.globalAlpha = 1;
        break;
      }
      case 'skull': {
        circle(ctx, 0, -10, 12); ctx.fillStyle = '#e7e5e4'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = OUT; circle(ctx, -4, -12, 2.6); ctx.fill(); circle(ctx, 4, -12, 2.6); ctx.fill();
        ctx.fillStyle = '#e7e5e4'; ctx.fillRect(-6, -2, 12, 6);
        ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-12, -4); ctx.moveTo(24, 0); ctx.lineTo(12, -4); ctx.stroke();
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  /* ============================================================ 벽 (용암 성) */
  function drawWalls(ctx, t) {
    for (const w of D.POI.walls) {
      rr(ctx, w.x, w.y, w.w, w.h, 6); fs(ctx, '#3f3a52', 4);
      ctx.fillStyle = '#57526e';
      if (w.w > w.h) { for (let x = w.x + 6; x < w.x + w.w - 20; x += 44) { ctx.fillRect(x, w.y - 10, 26, 14); } }
      else { for (let y = w.y + 6; y < w.y + w.h - 20; y += 44) { ctx.fillRect(w.x - 10, y, 14, 26); } }
      ctx.fillStyle = 'rgba(249,115,22,.5)';
      for (let x = w.x + 20; x < w.x + w.w; x += 90) ctx.fillRect(x, w.y + w.h - 8, 26, 4);
    }
  }

  /* ============================================================ 영웅 */
  function drawPetArt(ctx, art, t) {
    ctx.save();
    const bob = Math.sin(t * 3.2) * 4;
    ctx.translate(0, bob);
    if (art === 'cat') {
      ell(ctx, 0, 0, 11, 9); fs(ctx, '#fb923c', 2.4);
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-7, -16); ctx.lineTo(-1, -8); ctx.closePath(); fs(ctx, '#fb923c', 2.2);
      ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(7, -16); ctx.lineTo(1, -8); ctx.closePath(); fs(ctx, '#fb923c', 2.2);
      circle(ctx, -4, -1, 1.8); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 4, -1, 1.8); ctx.fill();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(12, 4, 6, -1.2, 0.8); ctx.stroke();
    } else if (art === 'fairy') {
      ctx.fillStyle = 'rgba(224,242,254,.8)'; ell(ctx, -10, -4, 9, 5); ctx.fill(); ell(ctx, 10, -4, 9, 5); ctx.fill();
      circle(ctx, 0, 0, 8); fs(ctx, '#f9a8d4', 2.2);
      circle(ctx, -3, -1, 1.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 3, -1, 1.6); ctx.fill();
      circle(ctx, 0, -14, 3); ctx.fillStyle = '#fde047'; ctx.fill();
    } else if (art === 'dragon') {
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-18, -10 - Math.sin(t * 8) * 3); ctx.lineTo(-10, 4); ctx.closePath(); fs(ctx, '#fca5a5', 2);
      circle(ctx, 0, 0, 10); fs(ctx, '#ef4444', 2.4);
      ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-2, -15); ctx.lineTo(2, -8); ctx.closePath(); fs(ctx, '#fde68a', 1.8);
      circle(ctx, -4, -1, 2); ctx.fillStyle = '#fff'; ctx.fill(); circle(ctx, -4, -1, 1); ctx.fillStyle = OUT; ctx.fill();
      emoji(ctx, '🔥', 12, 2, 10);
    } else if (art === 'unicorn') {
      circle(ctx, 0, 0, 10); fs(ctx, '#f8fafc', 2.4);
      ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(0, -20); ctx.lineTo(5, -8); ctx.closePath(); fs(ctx, '#fbbf24', 1.8);
      ctx.fillStyle = '#f472b6'; rr(ctx, 4, -8, 5, 12, 2); ctx.fill();
      circle(ctx, -3, -1, 1.8); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 3, -1, 1.8); ctx.fill();
      circle(ctx, 12, -10 + Math.sin(t * 4) * 2, 2.4); ctx.fillStyle = '#fde047'; ctx.fill();
    }
    ctx.restore();
  }

  function drawHeroFigure(ctx, x, y, o) {
    const cls = D.CLASSES[o.cls] || D.CLASSES.knight;
    const eq = o.eq || {};
    const sc = o.scale || 1, t = o.t || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    const face = o.face === undefined ? -Math.PI / 2 : o.face;
    const flip = Math.cos(face) < 0 ? -1 : 1;
    ell(ctx, 0, 0, 25, 8.5); ctx.fillStyle = 'rgba(15,23,42,.28)'; ctx.fill();
    if (o.alive === false) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(-20, -6); ctx.quadraticCurveTo(-24, -40, 0, -44); ctx.quadraticCurveTo(24, -40, 20, -6); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '💫', 0, -30, 26, '#fff', 'center', false);
      ctx.restore();
      return;
    }
    const col = (D.COSMETICS.color.find(i => i.id === eq.color) || {}).hex || cls.color;
    const cape = D.COSMETICS.cape.find(i => i.id === eq.cape) || {};
    const capeArt = cape.art || 'none';
    const bob = o.moving ? Math.abs(Math.sin(o.walk * 11)) * 5 : Math.sin(t * 2.4) * 1.2;
    ctx.save();
    ctx.scale(flip, 1);
    ctx.translate(0, -bob);

    /* 오라 · 뒤 망토 */
    if (capeArt === 'staraura' || capeArt === 'fireaura') {
      const g = ctx.createRadialGradient(0, -34, 6, 0, -34, 62);
      g.addColorStop(0, capeArt === 'staraura' ? 'rgba(192,132,252,.55)' : 'rgba(251,146,60,.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; circle(ctx, 0, -34, 60 + Math.sin(t * 5) * 4); ctx.fill();
      for (let i = 0; i < 4; i++) { const a = t * 2.2 + i * 1.57; circle(ctx, Math.cos(a) * 38, -36 + Math.sin(a * 1.3) * 24, 3.2); ctx.fillStyle = capeArt === 'staraura' ? '#fde047' : '#fdba74'; ctx.fill(); }
    }
    if (capeArt === 'basic' || capeArt === 'wind' || capeArt === 'dragonwing') {
      const cc = cape.color || '#ef4444', wave = Math.sin(t * 7) * 3;
      if (capeArt === 'dragonwing') {
        ctx.fillStyle = cc; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-8, -46); ctx.quadraticCurveTo(-46, -72 + wave, -54, -30 + wave); ctx.quadraticCurveTo(-30, -36, -10, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -46); ctx.quadraticCurveTo(46, -72 + wave, 54, -30 + wave); ctx.quadraticCurveTo(30, -36, 10, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = cc; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-16, -44); ctx.lineTo(16, -44); ctx.quadraticCurveTo(20 + wave, -24, 14 + wave * 2, -9); ctx.lineTo(-14 + wave * 2, -9); ctx.quadraticCurveTo(-20 + wave, -24, -16, -44); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    /* 다리 */
    const step = o.moving ? Math.sin(o.walk * 11) * 5 : 0;
    ctx.fillStyle = '#1e293b';
    rr(ctx, -14 + step * 0.6, -16, 11, 16, 4); ctx.fill();
    rr(ctx, 3 - step * 0.6, -16, 11, 16, 4); ctx.fill();
    ctx.fillStyle = col;
    rr(ctx, -15 + step * 0.6, -8, 13, 8, 3); ctx.fill();
    rr(ctx, 2 - step * 0.6, -8, 13, 8, 3); ctx.fill();
    /* 몸통 */
    rr(ctx, -20, -48, 40, 37, 12); fs(ctx, col, 3.2);
    ctx.fillStyle = cls.trim; ctx.fillRect(-20, -23, 40, 6);
    circle(ctx, 0, -36, 7.5); fs(ctx, cls.trim, 2.2);
    /* 팔 */
    circle(ctx, -22, -35, 8.5); fs(ctx, col, 2.6);
    circle(ctx, 22, -35, 8.5); fs(ctx, col, 2.6);
    /* 방패 */
    if (eq.shield && eq.shield !== 'sh0') {
      const sh = D.EQUIPMENT.shield.find(i => i.id === eq.shield);
      circle(ctx, -27, -32, 13); fs(ctx, RAR[sh ? sh.rarity : 'common'], 3);
      circle(ctx, -27, -32, 6); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
    }
    /* 머리 */
    circle(ctx, 0, -68, 23); fs(ctx, '#ffe0c2', 3.2);
    /* 헤어 */
    const hairIt = D.COSMETICS.hair.find(i => i.id === eq.hair) || {};
    const hairArt = hairIt.art || 'basic';
    const hairCol = cls.hair;
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.8; ctx.fillStyle = hairCol;
    if (hairArt === 'spiky') {
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10 - 7, -82); ctx.lineTo(i * 10, -102 - (i === 0 ? 6 : 0)); ctx.lineTo(i * 10 + 7, -82); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, -74, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hairArt === 'long') {
      ctx.beginPath(); ctx.arc(0, -74, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      rr(ctx, -27, -78, 10, 40, 5); ctx.fill(); ctx.stroke();
      rr(ctx, 17, -78, 10, 40, 5); ctx.fill(); ctx.stroke();
    } else if (hairArt === 'twin') {
      ctx.beginPath(); ctx.arc(0, -74, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      circle(ctx, -28, -70, 10); ctx.fill(); ctx.stroke(); circle(ctx, 28, -70, 10); ctx.fill(); ctx.stroke();
      circle(ctx, -28, -58, 5); ctx.fillStyle = '#fde047'; ctx.fill();
      circle(ctx, 28, -58, 5); ctx.fillStyle = '#fde047'; ctx.fill();
    } else if (hairArt === 'buzz') {
      ctx.beginPath(); ctx.arc(0, -76, 23, Math.PI * 1.05, TAU - 0.05); ctx.lineTo(22, -74); ctx.lineTo(14, -82); ctx.lineTo(6, -76); ctx.lineTo(-4, -84); ctx.lineTo(-14, -76); ctx.lineTo(-22, -74); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hairArt === 'star') {
      ctx.beginPath(); ctx.arc(0, -74, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) { const sx = -14 + i * 14, sy = -88 - (i === 1 ? 6 : 0); ctx.fillStyle = '#fde047'; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + t; ctx.lineTo(sx + Math.cos(a) * (k % 2 ? 2 : 5), sy + Math.sin(a) * (k % 2 ? 2 : 5)); } ctx.closePath(); ctx.fill(); }
    } else {
      ctx.beginPath(); ctx.arc(0, -74, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, -74); ctx.quadraticCurveTo(-14, -66, -4, -76); ctx.quadraticCurveTo(8, -64, 24, -74); ctx.stroke();
    }
    /* 얼굴 */
    ctx.fillStyle = OUT;
    ell(ctx, -8.5, -67, 3.4, 4.8); ctx.fill(); ell(ctx, 8.5, -67, 3.4, 4.8); ctx.fill();
    ctx.fillStyle = '#fff'; circle(ctx, -9.6, -69, 1.4); ctx.fill(); circle(ctx, 7.4, -69, 1.4); ctx.fill();
    ctx.fillStyle = 'rgba(251,113,133,.45)'; circle(ctx, -15, -60, 3.6); ctx.fill(); circle(ctx, 15, -60, 3.6); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -60, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* 모자 */
    const hatIt = D.COSMETICS.hat.find(i => i.id === eq.hat) || {};
    const hatArt = hatIt.art || 'none';
    if (hatArt === 'band') {
      rr(ctx, -23, -86, 46, 7, 3); fs(ctx, hatIt.color || '#ef4444', 2.4);
      ctx.beginPath(); ctx.moveTo(-20, -84); ctx.lineTo(-30, -78); ctx.lineTo(-20, -78); ctx.closePath(); fs(ctx, hatIt.color || '#ef4444', 2);
    } else if (hatArt === 'helm') {
      ctx.beginPath(); ctx.arc(0, -76, 24, Math.PI, TAU); ctx.closePath(); fs(ctx, '#94a3b8', 3);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-18, -88, 8, 10);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-23, -76); ctx.lineTo(23, -76); ctx.stroke();
    } else if (hatArt === 'wizhat') {
      ell(ctx, 0, -85, 31, 8); fs(ctx, '#6d28d9', 3);
      ctx.beginPath(); ctx.moveTo(-19, -86); ctx.lineTo(19, -86); ctx.lineTo(6, -130); ctx.closePath(); fs(ctx, '#7c3aed', 3);
      circle(ctx, 2, -100, 4); ctx.fillStyle = '#fde047'; ctx.fill();
      circle(ctx, 0, -132, 5); ctx.fillStyle = '#fde047'; ctx.fill();
    } else if (hatArt === 'feather') {
      ctx.beginPath(); ctx.arc(0, -74, 25, Math.PI * 0.95, TAU + 0.1); ctx.closePath(); fs(ctx, '#166534', 3);
      ctx.save(); ctx.translate(16, -98); ctx.rotate(0.5); ell(ctx, 0, 0, 5, 13); fs(ctx, '#fb923c', 2.2); ctx.restore();
    } else if (hatArt === 'hornhelm') {
      ctx.beginPath(); ctx.arc(0, -76, 24, Math.PI, TAU); ctx.closePath(); fs(ctx, '#475569', 3);
      ctx.beginPath(); ctx.moveTo(-22, -84); ctx.lineTo(-42, -106); ctx.lineTo(-14, -96); ctx.closePath(); fs(ctx, '#e2e8f0', 2.6);
      ctx.beginPath(); ctx.moveTo(22, -84); ctx.lineTo(42, -106); ctx.lineTo(14, -96); ctx.closePath(); fs(ctx, '#e2e8f0', 2.6);
      ctx.fillStyle = '#f97316'; circle(ctx, -8, -72, 2.6); ctx.fill(); circle(ctx, 8, -72, 2.6); ctx.fill();
    } else if (hatArt === 'crown') {
      ctx.beginPath(); ctx.moveTo(-20, -88); ctx.lineTo(-22, -108); ctx.lineTo(-11, -96); ctx.lineTo(0, -114); ctx.lineTo(11, -96); ctx.lineTo(22, -108); ctx.lineTo(20, -88); ctx.closePath(); fs(ctx, '#fbbf24', 3);
      circle(ctx, 0, -98, 3.4); ctx.fillStyle = '#ef4444'; ctx.fill(); circle(ctx, -12, -96, 2.6); ctx.fillStyle = '#38bdf8'; ctx.fill(); circle(ctx, 12, -96, 2.6); ctx.fill();
    }
    /* 무기 (오른손) */
    const atk = o.attack || 0;
    const swing = atk > 0 ? (-1.25 + atk * 2.3) : 0;
    ctx.save();
    ctx.translate(24, -35);
    ctx.rotate(swing + 0.15);
    const wItem = D.EQUIPMENT.weapon.find(i => i.id === eq.weapon) || {};
    const wCol = wItem.id === 'w0' ? '#b45309' : (RAR[wItem.rarity] || '#cbd5e1');
    if (cls.weapon === 'sword') {
      ctx.fillStyle = OUT; rr(ctx, -3, -8, 6, 24, 3); ctx.fill();
      ctx.fillStyle = '#78350f'; rr(ctx, -4, 6, 8, 12, 3); ctx.fill();
      ctx.fillStyle = '#fbbf24'; rr(ctx, -11, -8, 22, 6, 3); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(-8, -52); ctx.lineTo(0, -60); ctx.lineTo(12, -52); ctx.lineTo(8, -10); ctx.closePath(); fs(ctx, wCol, 2.8);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-3, -46, 3, 30);
    } else if (cls.weapon === 'staff') {
      ctx.fillStyle = '#78350f'; rr(ctx, -3.5, -48, 7, 68, 3); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.stroke();
      const glowR = atk > 0 ? 15 : 10;
      const g = ctx.createRadialGradient(0, -56, 2, 0, -56, glowR + 8); g.addColorStop(0, 'rgba(216,180,254,.95)'); g.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = g; circle(ctx, 0, -56, glowR + 8); ctx.fill();
      circle(ctx, 0, -56, 8); fs(ctx, wCol, 2.4);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; circle(ctx, -2, -58, 2.4); ctx.fill();
    } else {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -10, 24, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(9.5, -32); ctx.lineTo(9.5, 12); ctx.stroke();
      if (atk > 0) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(20, -10); ctx.stroke(); }
      ctx.fillStyle = wCol; circle(ctx, 0, -10, 5); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    /* 펫 */
    const petArt = (D.COSMETICS.pet.find(i => i.id === eq.pet) || {}).art || 'none';
    if (petArt !== 'none') { ctx.save(); ctx.translate(-36, -50); ctx.scale(1.1, 1.1); drawPetArt(ctx, petArt, t + 1); ctx.restore(); }
    /* 피격 플래시 */
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.75, o.flash * 4); ctx.fillStyle = '#fff'; circle(ctx, 0, -50, 34); ctx.fill(); }
    ctx.restore();
    ctx.restore();
  }

  function drawHeroEntity(ctx, h, t) {
    const active = h.slot === M4.active;
    const atkP = h.atkAnim > 0 ? 1 - (h.atkAnim / (h.atkDur || 0.24)) : 0;
    const eq = M4.save.equipped;
    drawHeroFigure(ctx, h.x, h.y, {
      cls: h.cls, eq, scale: active ? 1.06 : 0.98, t: t + h.slot * 1.7, walk: h.walkT, moving: h.moving,
      attack: atkP, face: h.face, flash: h.flash, alive: h.alive, alpha: h.iframe > 0 && h.alive && h.dashT > 0 ? 0.6 : 1
    });
    /* 체력바 + 이름 + 조종 표시 */
    const bw = 62, bx = h.x - bw / 2, by = h.y - 118;
    if (h.alive) {
      rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(15,23,42,.75)'; ctx.fill();
      const hr = Math.max(0, h.hp / h.maxHp);
      rr(ctx, bx + 1, by + 1, (bw - 2) * hr, 6, 3); ctx.fillStyle = hr > 0.5 ? '#4ade80' : hr > 0.25 ? '#fbbf24' : '#f87171'; ctx.fill();
      text(ctx, h.name, h.x, by - (active ? 12 : 9), active ? 15 : 11, active ? '#fde047' : '#e2e8f0');
      if (active) { text(ctx, '▼', h.x, by - 27 + Math.sin(t * 5) * 2, 14, '#fde047'); }
    } else {
      const left = Math.ceil(h.downT);
      rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(15,23,42,.75)'; ctx.fill();
      text(ctx, '부활 ' + left + '초', h.x, by - 11, 15, '#fca5a5');
    }
    /* 쿨타임 링(활성 영웅) */
    if (active && h.alive) {
      if (h.dashCd > 0) { ctx.beginPath(); ctx.arc(h.x - 30, h.y + 12, 7, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - h.dashCd / h.st.dashCd)); ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3; ctx.stroke(); }
    }
  }

  /* ============================================================ 몬스터 */
  function drawGolem(ctx, e, t) {
    const pal = e.kind === 'goldgolem' ? { b: '#eab308', b2: '#facc15', arm: '#ca8a04', eye: '#22d3ee', crack: '#fef08a' } : e.kind === 'lavagolem' ? { b: '#52525b', b2: '#3f3f46', arm: '#3f3f46', eye: '#fb923c', crack: '#f97316' } : { b: '#d6b25e', b2: '#e3c172', arm: '#c49a45', eye: '#fb923c', crack: '#a16207' };
    const st = Math.sin(t * 3 + e.uid) * 1.5;
    // legs
    rr(ctx, -20, -16, 17, 16, 5); fs(ctx, pal.arm, 3); rr(ctx, 3, -16, 17, 16, 5); fs(ctx, pal.arm, 3);
    // arms
    circle(ctx, -31, -34 + st, 12); fs(ctx, pal.arm, 3); circle(ctx, 31, -34 - st, 12); fs(ctx, pal.arm, 3);
    // body
    rr(ctx, -26, -54, 52, 40, 12); fs(ctx, pal.b, 3.4);
    ctx.fillStyle = pal.b2; rr(ctx, -18, -48, 36, 14, 6); ctx.fill();
    // cracks
    ctx.strokeStyle = pal.crack; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(-4, -26); ctx.lineTo(4, -32); ctx.lineTo(14, -24); ctx.stroke();
    // head
    rr(ctx, -17, -80, 34, 27, 9); fs(ctx, pal.b2, 3.2);
    circle(ctx, -8, -66, 4.4); ctx.fillStyle = pal.eye; ctx.fill(); circle(ctx, 8, -66, 4.4); ctx.fill();
    circle(ctx, -8, -66, 1.8); ctx.fillStyle = '#fff'; ctx.fill();
    if (e.kind === 'goldgolem' || e.kind === 'slimeking') {
      ctx.beginPath(); ctx.moveTo(-14, -80); ctx.lineTo(-16, -96); ctx.lineTo(-6, -88); ctx.lineTo(0, -102); ctx.lineTo(6, -88); ctx.lineTo(16, -96); ctx.lineTo(14, -80); ctx.closePath(); fs(ctx, '#fbbf24', 2.6);
      circle(ctx, 0, -89, 3); ctx.fillStyle = '#ef4444'; ctx.fill();
    }
  }

  function drawMonsterFigure(ctx, e, t) {
    switch (e.kind) {
      case 'slime': case 'slimeking': {
        const sq = 1 + Math.sin(t * 6 + e.uid) * 0.06;
        ctx.save(); ctx.scale(1 / Math.sqrt(sq), sq);
        const isKing = e.kind === 'slimeking';
        const g = ctx.createLinearGradient(0, -50, 0, 0);
        if (isKing) { g.addColorStop(0, '#fef08a'); g.addColorStop(1, '#ca8a04'); } else { g.addColorStop(0, '#86efac'); g.addColorStop(1, '#22c55e'); }
        ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.bezierCurveTo(-36, -36, -22, -48, 0, -48); ctx.bezierCurveTo(22, -48, 36, -36, 30, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ell(ctx, -11, -35, 8, 4.4); ctx.fill();
        circle(ctx, -10, -24, 6.4); ctx.fillStyle = '#fff'; ctx.fill(); circle(ctx, 10, -24, 6.4); ctx.fill();
        circle(ctx, -9, -23, 3.2); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 11, -23, 3.2); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, -13, 5.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        if (isKing) {
          ctx.beginPath(); ctx.moveTo(-16, -46); ctx.lineTo(-18, -62); ctx.lineTo(-8, -54); ctx.lineTo(0, -68); ctx.lineTo(8, -54); ctx.lineTo(18, -62); ctx.lineTo(16, -46); ctx.closePath(); fs(ctx, '#fbbf24', 2.6);
          ctx.fillStyle = '#78350f'; rr(ctx, -10, -10, 20, 5, 2); ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'boar': {
        const bob = Math.sin(t * 10 + e.uid) * 1.4;
        ctx.fillStyle = '#78350f'; [-18, -6, 6, 16].forEach((lx, i) => { rr(ctx, lx, -14 - (i % 2) * 2, 8, 14, 3); ctx.fill(); });
        ell(ctx, 0, -30 + bob, 30, 20); fs(ctx, '#a16207', 3);
        ctx.beginPath(); ctx.moveTo(-28, -34); ctx.quadraticCurveTo(-38, -48, -30, -46); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        circle(ctx, 18, -32 + bob, 15); fs(ctx, '#b45309', 3);
        ell(ctx, 28, -27 + bob, 8, 6); fs(ctx, '#f9a8d4', 2.4);
        circle(ctx, 27, -28 + bob, 1.5); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 31, -28 + bob, 1.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(22, -20); ctx.lineTo(18, -12); ctx.lineTo(26, -18); ctx.closePath(); fs(ctx, '#fff7ed', 1.8);
        circle(ctx, 18, -38 + bob, 3.2); ctx.fillStyle = OUT; ctx.fill();
        ctx.beginPath(); ctx.moveTo(10, -42); ctx.lineTo(12, -54); ctx.lineTo(20, -45); ctx.closePath(); fs(ctx, '#92400e', 2.4);
        break;
      }
      case 'wasp': {
        const flap = Math.sin(t * 30 + e.uid) * 0.5 + 0.5;
        ctx.fillStyle = 'rgba(224,242,254,.75)'; ell(ctx, -6, -46 - flap * 5, 15, 8); ctx.fill(); ell(ctx, 8, -46 - flap * 5, 15, 8); ctx.fill();
        ell(ctx, 0, -26, 21, 17); ctx.fillStyle = '#facc15'; ctx.fill();
        ctx.save(); ell(ctx, 0, -26, 21, 17); ctx.clip(); ctx.fillStyle = '#1e293b'; ctx.fillRect(-9, -46, 6, 42); ctx.fillRect(3, -46, 6, 42); ctx.restore();
        ell(ctx, 0, -26, 21, 17); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-5, -9); ctx.lineTo(0, 2); ctx.lineTo(5, -9); ctx.closePath(); fs(ctx, '#1e293b', 2);
        circle(ctx, -6, -32, 4.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 6, -32, 4.4); ctx.fill();
        ctx.fillStyle = '#fff'; circle(ctx, -7, -33, 1.4); ctx.fill(); circle(ctx, 5, -33, 1.4); ctx.fill();
        break;
      }
      case 'scarab': {
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-18, -24 + i * 8); ctx.lineTo(-32, -16 + i * 9); ctx.moveTo(18, -24 + i * 8); ctx.lineTo(32, -16 + i * 9); ctx.stroke(); }
        ell(ctx, 0, -22, 24, 18); fs(ctx, '#0d9488', 3);
        ctx.strokeStyle = '#134e4a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, -6); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ell(ctx, -10, -28, 6, 4); ctx.fill();
        circle(ctx, 0, -40, 11); fs(ctx, '#115e59', 2.8);
        ctx.beginPath(); ctx.moveTo(-4, -48); ctx.lineTo(0, -62); ctx.lineTo(4, -48); ctx.closePath(); fs(ctx, '#0f172a', 2.2);
        circle(ctx, -5, -42, 2.8); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 5, -42, 2.8); ctx.fill();
        break;
      }
      case 'mummy': {
        const st = Math.sin(t * 4 + e.uid) * 2;
        rr(ctx, -17, -48, 34, 48, 9); fs(ctx, '#e7e5e4', 3);
        ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-17, -36); ctx.lineTo(17, -30); ctx.moveTo(-17, -24); ctx.lineTo(17, -18); ctx.moveTo(-17, -12); ctx.lineTo(17, -6); ctx.stroke();
        rr(ctx, -32, -40 + st, 16, 10, 4); fs(ctx, '#e7e5e4', 2.6); rr(ctx, 16, -38 - st, 16, 10, 4); fs(ctx, '#e7e5e4', 2.6);
        circle(ctx, 0, -54, 15); fs(ctx, '#e7e5e4', 3);
        rr(ctx, -9, -59, 18, 9, 4); ctx.fillStyle = '#1c1917'; ctx.fill();
        circle(ctx, -4.5, -55, 2.6); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 4.5, -55, 2.6); ctx.fill();
        ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -64); ctx.lineTo(12, -62); ctx.stroke();
        break;
      }
      case 'dunegolem': case 'goldgolem': case 'lavagolem':
        drawGolem(ctx, e, t);
        break;
      case 'icewolf': {
        const bob = Math.sin(t * 9 + e.uid) * 1.5;
        ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-22, -28); ctx.quadraticCurveTo(-44, -40, -36, -14); ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-22, -28); ctx.quadraticCurveTo(-44, -40, -36, -14); ctx.stroke(); ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 7; ctx.stroke();
        ctx.fillStyle = '#60a5fa'; [-20, -8, 8, 18].forEach((lx, i) => { rr(ctx, lx, -14 - (i % 2) * 2, 8, 14, 3); ctx.fill(); });
        ell(ctx, 0, -26 + bob, 28, 17); fs(ctx, '#bfdbfe', 3);
        ell(ctx, 0, -20 + bob, 18, 9); ctx.fillStyle = '#e0f2fe'; ctx.fill();
        circle(ctx, 20, -36 + bob, 14); fs(ctx, '#dbeafe', 3);
        ctx.beginPath(); ctx.moveTo(12, -46 + bob); ctx.lineTo(13, -58 + bob); ctx.lineTo(21, -48 + bob); ctx.closePath(); fs(ctx, '#93c5fd', 2.4);
        ctx.beginPath(); ctx.moveTo(26, -46 + bob); ctx.lineTo(29, -58 + bob); ctx.lineTo(33, -46 + bob); ctx.closePath(); fs(ctx, '#93c5fd', 2.4);
        ell(ctx, 31, -31 + bob, 7, 4.6); fs(ctx, '#93c5fd', 2.2);
        circle(ctx, 23, -38 + bob, 3); ctx.fillStyle = OUT; ctx.fill(); ctx.fillStyle = '#38bdf8'; circle(ctx, 23, -38 + bob, 1.4); ctx.fill();
        break;
      }
      case 'snowman': {
        circle(ctx, 0, -22, 22); fs(ctx, '#f8fafc', 3.4);
        circle(ctx, 0, -52, 15); fs(ctx, '#ffffff', 3.2);
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-18, -36); ctx.lineTo(-36, -48); ctx.moveTo(-26, -42); ctx.lineTo(-30, -54); ctx.moveTo(18, -36); ctx.lineTo(36, -48); ctx.moveTo(26, -42); ctx.lineTo(30, -54); ctx.stroke();
        circle(ctx, -5, -55, 2.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -55, 2.6); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -51); ctx.lineTo(15, -47); ctx.lineTo(0, -45); ctx.closePath(); fs(ctx, '#fb923c', 1.8);
        circle(ctx, 0, -24, 2.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 0, -15, 2.4); ctx.fill();
        rr(ctx, -12, -74, 24, 10, 2); fs(ctx, '#1e293b', 2.4); rr(ctx, -17, -67, 34, 5, 2); fs(ctx, '#1e293b', 2.2);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, -78); ctx.moveTo(-4, -84); ctx.lineTo(4, -84); ctx.stroke();
        break;
      }
      case 'frostsprite': case 'frostart': {
        const bob = Math.sin(t * 3 + e.uid) * 4;
        ctx.translate(0, bob);
        const g = ctx.createRadialGradient(0, -34, 4, 0, -34, 40); g.addColorStop(0, 'rgba(103,232,249,.5)'); g.addColorStop(1, 'rgba(103,232,249,0)');
        ctx.fillStyle = g; circle(ctx, 0, -34, 40); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(20, -34); ctx.lineTo(0, -6); ctx.lineTo(-20, -34); ctx.closePath(); fs(ctx, '#67e8f9', 3);
        ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(10, -34); ctx.lineTo(0, -14); ctx.lineTo(-10, -34); ctx.closePath(); ctx.fillStyle = 'rgba(224,242,254,.7)'; ctx.fill();
        circle(ctx, -6, -36, 3.2); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 6, -36, 3.2); ctx.fill();
        if (e.kind === 'frostart') {
          ctx.beginPath(); ctx.moveTo(-12, -60); ctx.lineTo(-14, -74); ctx.lineTo(-5, -66); ctx.lineTo(0, -80); ctx.lineTo(5, -66); ctx.lineTo(14, -74); ctx.lineTo(12, -60); ctx.closePath(); fs(ctx, '#fbbf24', 2.4);
          for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.57; circle(ctx, Math.cos(a) * 30, -34 + Math.sin(a) * 14, 3.6); ctx.fillStyle = '#bae6fd'; ctx.fill(); }
        }
        break;
      }
      case 'imp': {
        const bob = Math.sin(t * 6 + e.uid) * 2;
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, -16); ctx.quadraticCurveTo(-34, -14, -28, -32 + bob); ctx.stroke();
        circle(ctx, 0, -26 + bob, 19); fs(ctx, '#f87171', 3);
        ctx.beginPath(); ctx.moveTo(-13, -40 + bob); ctx.lineTo(-19, -56 + bob); ctx.lineTo(-5, -44 + bob); ctx.closePath(); fs(ctx, '#fde047', 2.4);
        ctx.beginPath(); ctx.moveTo(13, -40 + bob); ctx.lineTo(19, -56 + bob); ctx.lineTo(5, -44 + bob); ctx.closePath(); fs(ctx, '#fde047', 2.4);
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-6, -44 + bob); ctx.quadraticCurveTo(0, -66 - Math.abs(Math.sin(t * 12)) * 8 + bob, 6, -44 + bob); ctx.quadraticCurveTo(0, -50 + bob, -6, -44 + bob); ctx.fill();
        circle(ctx, -7, -28 + bob, 4.4); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 7, -28 + bob, 4.4); ctx.fill();
        circle(ctx, -7, -28 + bob, 1.8); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 7, -28 + bob, 1.8); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -17 + bob); ctx.lineTo(6, -17 + bob); ctx.stroke();
        break;
      }
      case 'firebat': {
        const flap = Math.sin(t * 16 + e.uid) * 0.5 + 0.5;
        ctx.fillStyle = '#a855f7'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-10, -34); ctx.quadraticCurveTo(-46, -58 - flap * 10, -40, -22); ctx.quadraticCurveTo(-28, -30, -10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -34); ctx.quadraticCurveTo(46, -58 - flap * 10, 40, -22); ctx.quadraticCurveTo(28, -30, 10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
        circle(ctx, 0, -32, 14); fs(ctx, '#6b21a8', 3);
        ctx.beginPath(); ctx.moveTo(-10, -42); ctx.lineTo(-10, -54); ctx.lineTo(-2, -44); ctx.closePath(); fs(ctx, '#6b21a8', 2.2);
        ctx.beginPath(); ctx.moveTo(10, -42); ctx.lineTo(10, -54); ctx.lineTo(2, -44); ctx.closePath(); fs(ctx, '#6b21a8', 2.2);
        circle(ctx, -5, -34, 3.2); ctx.fillStyle = '#fb923c'; ctx.fill(); circle(ctx, 5, -34, 3.2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(-2, -18); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(4, -24); ctx.lineTo(2, -18); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
        break;
      }
      case 'scorpionqueen': {
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-16, -14 + i * 6); ctx.lineTo(-34, -4 + i * 8); ctx.moveTo(16, -14 + i * 6); ctx.lineTo(34, -4 + i * 8); ctx.stroke(); }
        ell(ctx, 0, -18, 18, 14); fs(ctx, '#b45309', 3);
        ell(ctx, 0, -32, 15, 12); fs(ctx, '#d97706', 3);
        circle(ctx, 0, -46, 12); fs(ctx, '#f59e0b', 3);
        // 집게
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-16, -42); ctx.lineTo(-34, -50); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(16, -42); ctx.lineTo(34, -50); ctx.stroke();
        ell(ctx, -40, -54, 11, 8); fs(ctx, '#b45309', 3); ell(ctx, 40, -54, 11, 8); fs(ctx, '#b45309', 3);
        // 꼬리
        const tail = Math.sin(t * 3 + e.uid) * 6;
        ctx.strokeStyle = OUT; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(26, -84, 4 + tail, -96); ctx.stroke();
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(26, -84, 4 + tail, -96); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4 + tail, -96); ctx.lineTo(-4 + tail, -112); ctx.lineTo(12 + tail, -100); ctx.closePath(); fs(ctx, '#dc2626', 2.6);
        circle(ctx, -5, -48, 3.6); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, 5, -48, 3.6); ctx.fill();
        circle(ctx, -5, -48, 1.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -48, 1.6); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-14, -60); ctx.lineTo(-5, -52); ctx.lineTo(0, -66); ctx.lineTo(5, -52); ctx.lineTo(14, -60); ctx.lineTo(12, -46); ctx.closePath(); fs(ctx, '#fbbf24', 2.4);
        break;
      }
      case 'flameknight': {
        const pulse = Math.sin(t * 8 + e.uid) * 2;
        // 망토
        ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-22, -50); ctx.lineTo(22, -50); ctx.quadraticCurveTo(30 + pulse, -24, 20 + pulse * 2, -4); ctx.lineTo(-20 + pulse * 2, -4); ctx.quadraticCurveTo(-30 + pulse, -24, -22, -50); ctx.closePath(); ctx.fill(); ctx.stroke();
        rr(ctx, -20, -16, 17, 16, 5); fs(ctx, '#450a0a', 3); rr(ctx, 3, -16, 17, 16, 5); fs(ctx, '#450a0a', 3);
        rr(ctx, -22, -54, 44, 40, 11); fs(ctx, '#991b1b', 3.4);
        ctx.fillStyle = '#dc2626'; rr(ctx, -14, -48, 28, 18, 6); ctx.fill();
        circle(ctx, 0, -38, 7); ctx.fillStyle = '#fde047'; ctx.fill();
        circle(ctx, -29, -36, 11); fs(ctx, '#7f1d1d', 3); circle(ctx, 29, -36 - pulse, 11); fs(ctx, '#7f1d1d', 3);
        circle(ctx, 0, -70, 18); fs(ctx, '#b91c1c', 3.2);
        rr(ctx, -12, -74, 24, 8, 3); ctx.fillStyle = '#1c1917'; ctx.fill();
        circle(ctx, -6, -70, 3.2); ctx.fillStyle = '#fb923c'; ctx.fill(); circle(ctx, 6, -70, 3.2); ctx.fill();
        // 불꽃 투구 장식
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-12, -84); ctx.quadraticCurveTo(-2, -108 - Math.abs(Math.sin(t * 10)) * 8, 6, -86); ctx.quadraticCurveTo(0, -92, -12, -84); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6, -86); ctx.quadraticCurveTo(16, -104, 16, -84); ctx.closePath(); ctx.fill();
        // 대검
        ctx.save(); ctx.translate(31, -36); ctx.rotate(0.5 + Math.sin(t * 2) * 0.08);
        ctx.fillStyle = '#78350f'; rr(ctx, -3, -4, 6, 16, 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(-8, -52); ctx.lineTo(0, -60); ctx.lineTo(10, -52); ctx.lineTo(7, -6); ctx.closePath(); fs(ctx, '#e2e8f0', 2.6);
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -48); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'icedragon': {
        const bob = Math.sin(t * 2 + e.uid) * 4;
        // 날개
        const flap = Math.sin(t * 3) * 14;
        ctx.fillStyle = '#7dd3fc'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-16, -66 + bob); ctx.quadraticCurveTo(-76, -120 - flap, -66, -34 + bob); ctx.quadraticCurveTo(-44, -52, -14, -42 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(16, -66 + bob); ctx.quadraticCurveTo(76, -120 - flap, 66, -34 + bob); ctx.quadraticCurveTo(44, -52, 14, -42 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        // 꼬리
        ctx.strokeStyle = OUT; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-20, -20 + bob); ctx.quadraticCurveTo(-64, -10, -58, -46); ctx.stroke();
        ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 13; ctx.stroke();
        ell(ctx, 0, -42 + bob, 36, 34); fs(ctx, '#bae6fd', 4);
        ell(ctx, 0, -34 + bob, 22, 20); ctx.fillStyle = '#e0f2fe'; ctx.fill();
        // 등 가시
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 10, -74 + bob - i * 2); ctx.lineTo(-8 + i * 10, -94 + bob - i * 2); ctx.lineTo(-2 + i * 10, -74 + bob - i * 2); ctx.closePath(); fs(ctx, '#38bdf8', 2.6); }
        // 목 + 머리
        rr(ctx, 8, -98 + bob, 26, 40, 10); fs(ctx, '#bae6fd', 4);
        circle(ctx, 34, -108 + bob, 22); fs(ctx, '#dbeafe', 4);
        ctx.beginPath(); ctx.moveTo(46, -108 + bob); ctx.lineTo(70, -100 + bob); ctx.lineTo(46, -94 + bob); ctx.closePath(); fs(ctx, '#93c5fd', 3);
        ctx.beginPath(); ctx.moveTo(22, -124 + bob); ctx.lineTo(14, -150 + bob); ctx.lineTo(32, -130 + bob); ctx.closePath(); fs(ctx, '#f8fafc', 3);
        ctx.beginPath(); ctx.moveTo(38, -126 + bob); ctx.lineTo(40, -152 + bob); ctx.lineTo(50, -126 + bob); ctx.closePath(); fs(ctx, '#f8fafc', 3);
        circle(ctx, 34, -112 + bob, 5.4); ctx.fillStyle = '#0ea5e9'; ctx.fill(); circle(ctx, 35, -113 + bob, 2); ctx.fillStyle = '#fff'; ctx.fill();
        // 발
        rr(ctx, -24, -14, 18, 14, 5); fs(ctx, '#93c5fd', 3); rr(ctx, 8, -14, 18, 14, 5); fs(ctx, '#93c5fd', 3);
        break;
      }
      case 'demonking': {
        const pulse = Math.sin(t * 5 + e.uid) * 4;
        // 배경 화염 오라
        const g = ctx.createRadialGradient(0, -50, 10, 0, -50, 96);
        g.addColorStop(0, 'rgba(244,63,94,.45)'); g.addColorStop(0.6, 'rgba(249,115,22,.2)'); g.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = g; circle(ctx, 0, -50, 96 + pulse); ctx.fill();
        // 날개
        ctx.fillStyle = '#450a0a'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-20, -70); ctx.quadraticCurveTo(-88, -128, -78, -30); ctx.quadraticCurveTo(-50, -52, -16, -44); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(20, -70); ctx.quadraticCurveTo(88, -128, 78, -30); ctx.quadraticCurveTo(50, -52, 16, -44); ctx.closePath(); ctx.fill(); ctx.stroke();
        // 망토
        ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.moveTo(-26, -56); ctx.lineTo(26, -56); ctx.quadraticCurveTo(38 + pulse, -22, 24 + pulse, 2); ctx.lineTo(-24 + pulse, 2); ctx.quadraticCurveTo(-38 + pulse, -22, -26, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
        // 다리
        rr(ctx, -22, -16, 19, 16, 5); fs(ctx, '#450a0a', 3); rr(ctx, 3, -16, 19, 16, 5); fs(ctx, '#450a0a', 3);
        // 몸통
        rr(ctx, -27, -62, 54, 48, 14); fs(ctx, '#991b1b', 4);
        circle(ctx, 0, -42, 11); ctx.fillStyle = '#f97316'; ctx.fill(); circle(ctx, 0, -42, 6 + Math.sin(t * 8) * 1.4); ctx.fillStyle = '#fde047'; ctx.fill();
        // 팔
        circle(ctx, -34, -44 + pulse * 0.5, 13); fs(ctx, '#7f1d1d', 3.4); circle(ctx, 34, -44 - pulse * 0.5, 13); fs(ctx, '#7f1d1d', 3.4);
        // 삼지창
        ctx.save(); ctx.translate(44, -48); ctx.rotate(0.2);
        ctx.fillStyle = '#7f1d1d'; rr(ctx, -3, -70, 6, 96, 2); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-14, -70); ctx.lineTo(-14, -92); ctx.lineTo(-5, -76); ctx.lineTo(0, -98); ctx.lineTo(5, -76); ctx.lineTo(14, -92); ctx.lineTo(14, -70); ctx.closePath(); fs(ctx, '#fbbf24', 2.8);
        ctx.restore();
        // 머리
        circle(ctx, 0, -84, 25); fs(ctx, '#b91c1c', 4);
        // 뿔
        ctx.beginPath(); ctx.moveTo(-18, -98); ctx.quadraticCurveTo(-52, -112, -34, -140); ctx.quadraticCurveTo(-34, -116, -8, -104); ctx.closePath(); fs(ctx, '#e7e5e4', 3.2);
        ctx.beginPath(); ctx.moveTo(18, -98); ctx.quadraticCurveTo(52, -112, 34, -140); ctx.quadraticCurveTo(34, -116, 8, -104); ctx.closePath(); fs(ctx, '#e7e5e4', 3.2);
        // 불꽃 왕관
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 12 - 6, -106); ctx.quadraticCurveTo(i * 12, -130 - Math.abs(Math.sin(t * 9 + i)) * 10, i * 12 + 6, -106); ctx.closePath(); fs(ctx, i === 0 ? '#fde047' : '#fb923c', 2.2); }
        // 눈
        circle(ctx, -9, -86, 5.4); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 9, -86, 5.4); ctx.fill();
        ctx.fillStyle = OUT; rr(ctx, -12, -90, 8, 4, 2); ctx.fill(); rr(ctx, 4, -90, 8, 4, 2); ctx.fill();
        // 입 + 송곳니
        ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -72); ctx.quadraticCurveTo(0, -64, 10, -72); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-8, -70); ctx.lineTo(-5, -62); ctx.lineTo(-2, -69); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, -70); ctx.lineTo(5, -62); ctx.lineTo(2, -69); ctx.closePath(); ctx.fill();
        break;
      }
      case 'dummy': {
        ctx.fillStyle = '#78350f'; ctx.fillRect(-4, -78, 8, 78); ctx.fillRect(-32, -54, 64, 8);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-32, -52); ctx.lineTo(-46 - i * 3, -48 + i * 5); ctx.moveTo(32, -52); ctx.lineTo(46 + i * 3, -48 + i * 5); ctx.stroke(); }
        circle(ctx, 0, -84, 17); fs(ctx, '#fde68a', 3);
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-9, -90); ctx.lineTo(-3, -84); ctx.moveTo(-3, -90); ctx.lineTo(-9, -84); ctx.moveTo(3, -90); ctx.lineTo(9, -84); ctx.moveTo(9, -90); ctx.lineTo(3, -84); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, -76); ctx.lineTo(6, -76); ctx.stroke();
        ell(ctx, 0, -98, 27, 8); fs(ctx, '#d97706', 3); ctx.beginPath(); ctx.moveTo(-13, -98); ctx.lineTo(0, -118); ctx.lineTo(13, -98); ctx.closePath(); fs(ctx, '#f59e0b', 3);
        break;
      }
      default: {
        circle(ctx, 0, -24, e.r * 0.8); fs(ctx, e.def.color || '#f87171', 3);
      }
    }
  }

  function drawShield(ctx, x, y, r, t) {
    ctx.save();
    const pulse = 0.5 + Math.sin(t * 6) * 0.5;
    const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.12);
    g.addColorStop(0, 'rgba(56,189,248,.05)'); g.addColorStop(0.75, 'rgba(56,189,248,' + (0.16 + pulse * 0.1) + ')'); g.addColorStop(1, 'rgba(125,211,252,.75)');
    ctx.fillStyle = g; circle(ctx, x, y, r * 1.12); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(186,230,253,.95)'; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 40;
    circle(ctx, x, y, r * 1.08); ctx.stroke(); ctx.setLineDash([]);
    // 육각 무늬
    ctx.strokeStyle = 'rgba(186,230,253,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); ctx.lineTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98); ctx.stroke(); }
    ctx.restore();
  }

  function drawMonster(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ell(ctx, 0, 0, e.r * 1.02, e.r * 0.36); ctx.fillStyle = 'rgba(15,23,42,.28)'; ctx.fill();
    const spawnP = e.spawnT > 0 ? 1 - e.spawnT / 0.45 : 1;
    const s = (e.r / 26) * (0.25 + spawnP * 0.75);
    ctx.scale(s, s);
    drawMonsterFigure(ctx, e, t);
    if (e.flash > 0) { ctx.globalAlpha = Math.min(0.8, e.flash * 5); ctx.fillStyle = '#fff'; ell(ctx, 0, -(e.r / s) * 1.2, (e.r / s) * 0.9, (e.r / s) * 1.25); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();

    /* 탄막 피격용 작은 히트박스 표시 없음 */
    if (e.shielded) drawShield(ctx, e.x, e.y - e.r * 0.95, e.r * 1.35, t);
    if (e.freeze > 0) {
      ctx.save(); circle(ctx, e.x, e.y - e.r * 0.8, e.r * 1.0); ctx.fillStyle = 'rgba(125,211,252,.30)'; ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,.9)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x - 8, e.y - e.r * 0.8); ctx.lineTo(e.x + 8, e.y - e.r * 0.8); ctx.moveTo(e.x, e.y - e.r * 0.8 - 8); ctx.lineTo(e.x, e.y - e.r * 0.8 + 8); ctx.stroke();
      ctx.restore();
    }
    if (e.stun > 0.05) {
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.09; circle(ctx, e.x + Math.cos(a) * e.r * 0.8, e.y - e.r * 2.3 + Math.sin(a) * 6, 4.2); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    if (!e.boss && e.hp < e.maxHp && !e.passive) {
      const bw = Math.max(44, e.r * 2.0), bx = e.x - bw / 2, by = e.y - e.r * 2.35 - 8;
      rr(ctx, bx, by, bw, 7, 3.5); ctx.fillStyle = 'rgba(15,23,42,.75)'; ctx.fill();
      rr(ctx, bx + 1, by + 1, (bw - 2) * clamp(e.hp / e.maxHp, 0, 1), 5, 2.5); ctx.fillStyle = e.elite ? '#c084fc' : '#ef4444'; ctx.fill();
    }
    if (e.elite || e.boss) {
      const label = (e.boss ? '👑 ' : '⭐ ') + e.name + (e.shielded ? ' 🛡' : '');
      text(ctx, label, e.x, e.y - e.r * 2.5 - 12, e.boss ? 20 : 17, e.boss ? '#fbbf24' : '#e9d5ff');
    }
  }

  /* ============================================================ 드롭 */
  function drawDrop(ctx, d, t) {
    const y = d.y - d.z + Math.sin(t * 5 + d.x * 0.05) * 2;
    ctx.save();
    const tw = d.t > d.life - 4 ? (Math.sin(t * 14) > 0 ? 0.4 : 1) : 1;
    ctx.globalAlpha = tw;
    ctx.fillStyle = 'rgba(15,23,42,.2)'; ell(ctx, d.x, d.y, 8, 3); ctx.fill();
    if (d.type === 'coin') {
      circle(ctx, d.x, y, 10); fs(ctx, '#fbbf24', 2.4);
      circle(ctx, d.x, y, 5.5); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ell(ctx, d.x - 3, y - 4, 2.6, 1.8); ctx.fill();
    } else if (d.type === 'gem') {
      ctx.beginPath(); ctx.moveTo(d.x, y - 13); ctx.lineTo(d.x + 10, y - 2); ctx.lineTo(d.x, y + 12); ctx.lineTo(d.x - 10, y - 2); ctx.closePath(); fs(ctx, '#22d3ee', 2.4);
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(d.x - 3, y - 8); ctx.lineTo(d.x + 1, y - 2); ctx.lineTo(d.x - 3, y + 3); ctx.closePath(); ctx.fill();
    } else if (d.type === 'xp') {
      const g = ctx.createRadialGradient(d.x, y, 1, d.x, y, 12); g.addColorStop(0, 'rgba(134,239,172,.95)'); g.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = g; circle(ctx, d.x, y, 12); ctx.fill(); circle(ctx, d.x, y, 5.4); ctx.fillStyle = '#4ade80'; ctx.fill(); ctx.strokeStyle = '#166534'; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (d.type === 'heart') {
      ctx.fillStyle = '#f87171'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.x, y + 9); ctx.bezierCurveTo(d.x - 14, y - 2, d.x - 8, y - 12, d.x, y - 5); ctx.bezierCurveTo(d.x + 8, y - 12, d.x + 14, y - 2, d.x, y + 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (d.type === 'mana') {
      ctx.fillStyle = '#60a5fa'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.x, y - 11); ctx.quadraticCurveTo(d.x + 9, y + 2, d.x, y + 9); ctx.quadraticCurveTo(d.x - 9, y + 2, d.x, y - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  /* ============================================================ 이펙트 */
  function drawEffect(ctx, ef, t) {
    const p = Math.min(1, ef.t / ef.dur);
    const a = 1 - p;
    ctx.save();
    if (ef.kind === 'ring') {
      ctx.globalAlpha = a; circle(ctx, ef.x, ef.y, ef.r0 + (ef.r1 - ef.r0) * (1 - Math.pow(1 - p, 2)));
      ctx.lineWidth = 8 * a + 2; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
    } else if (ef.kind === 'spin') {
      ctx.globalAlpha = a;
      for (let i = 0; i < 3; i++) {
        const r = ef.r * (0.45 + 0.55 * p);
        ctx.beginPath(); ctx.arc(ef.x, ef.y, r, i * 2.09 + p * 9, i * 2.09 + p * 9 + 1.5); ctx.lineWidth = 12 * a + 3; ctx.strokeStyle = i % 2 ? '#fff' : ef.color; ctx.lineCap = 'round'; ctx.stroke();
      }
    } else if (ef.kind === 'nova') {
      const r = ef.r * (1 - Math.pow(1 - p, 2));
      const g = ctx.createRadialGradient(ef.x, ef.y, r * 0.3, ef.x, ef.y, r);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, (ef.color || '#c084fc') + 'aa'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = a; ctx.fillStyle = g; circle(ctx, ef.x, ef.y, r); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.globalAlpha = a * 0.8; circle(ctx, ef.x, ef.y, r); ctx.stroke();
    } else if (ef.kind === 'slash' || ef.kind === 'eslash') {
      ctx.globalAlpha = a * 0.95;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, (ef.range || 90) * (0.72 + 0.3 * p), ef.ang - 1.15 + p * 0.4, ef.ang + 1.15 + p * 0.4);
      ctx.lineWidth = 16 * a + 4; ctx.lineCap = 'round'; ctx.strokeStyle = ef.kind === 'slash' ? '#ffffff' : (ef.color || '#fb7185'); ctx.stroke();
      ctx.lineWidth = 6 * a + 1; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
    } else if (ef.kind === 'pillar') {
      const w = 46 * (1 - p * 0.45);
      const g = ctx.createLinearGradient(0, ef.y - 250, 0, ef.y);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, (ef.color || '#fde047') + 'cc'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(ef.x - w / 2, ef.y - 260, w, 262);
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = ef.color || '#fde047'; ctx.fillRect(ef.x - w * 0.15, ef.y - 260, w * 0.3, 262);
    } else if (ef.kind === 'lightning') {
      ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1);
        const segs = 6;
        for (let i = 1; i <= segs; i++) {
          const f = i / segs, bx = ef.x1 + (ef.x2 - ef.x1) * f, by = ef.y1 + (ef.y2 - ef.y1) * f;
          const off = i === segs ? 0 : Math.sin(i * 7.3 + Math.floor(t * 40)) * 18;
          ctx.lineTo(bx + off, by + Math.cos(i * 5.1 + Math.floor(t * 40)) * 12);
        }
        ctx.strokeStyle = pass === 0 ? ef.color || '#fde047' : '#ffffff'; ctx.lineWidth = pass === 0 ? 10 * a + 2 : 3.5; ctx.stroke();
      }
    } else if (ef.kind === 'tornado') {
      ctx.globalAlpha = Math.min(1, a * 2);
      for (let i = 0; i < 9; i++) {
        const yy = ef.y - 8 - i * 16, rr2 = ef.r * (1 - i / 10) * 0.95;
        ctx.beginPath(); ctx.ellipse(ef.x, yy, rr2, rr2 * 0.32, 0, t * 10 + i, t * 10 + i + 1.7);
        ctx.lineWidth = 7; ctx.strokeStyle = i % 2 ? '#ffffff' : (ef.color || '#a5f3fc'); ctx.lineCap = 'round'; ctx.stroke();
      }
    } else if (ef.kind === 'spawn') {
      ctx.globalAlpha = a; ell(ctx, ef.x, ef.y, ef.r * (1.4 - p * 0.8), ef.r * 0.5 * (1.4 - p * 0.8)); ctx.lineWidth = 5; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
      ctx.globalAlpha = a * 0.4; ctx.fillStyle = ef.color || '#fff'; ell(ctx, ef.x, ef.y, ef.r * (1.2 - p * 0.7), ef.r * 0.4 * (1.2 - p * 0.7)); ctx.fill();
    } else if (ef.kind === 'pop') {
      ctx.globalAlpha = a; circle(ctx, ef.x, ef.y, ef.r * (0.6 + p * 1.4)); ctx.fillStyle = ef.color || '#fff'; ctx.fill();
      circle(ctx, ef.x, ef.y, ef.r * (0.4 + p * 1.0)); ctx.fillStyle = '#ffffff'; ctx.fill();
    } else if (ef.kind === 'boom') {
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(ef.x, ef.y, 2, ef.x, ef.y, ef.r * (0.6 + p * 0.6));
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, (ef.color || '#fb923c') + 'ee'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; circle(ctx, ef.x, ef.y, ef.r * (0.6 + p * 0.6)); ctx.fill();
    } else if (ef.kind === 'muzzle') {
      ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const ang = i / 8 * TAU; const r = (i % 2 ? 6 : 16) * (0.7 + p * 0.5); ctx.lineTo(ef.x + Math.cos(ang) * r, ef.y + Math.sin(ang) * r); }
      ctx.closePath(); ctx.fill();
    } else if (ef.kind === 'meteorFall') {
      const sx = ef.x + 280, sy = ef.y - 460;
      const f = Math.min(1, p / 0.92);
      const mx = sx + (ef.x - sx) * f, my = sy + (ef.y - sy) * f;
      ctx.globalAlpha = 1;
      const g = ctx.createLinearGradient(mx, my, mx + (sx - ef.x) * 0.25, my + (sy - ef.y) * 0.25);
      g.addColorStop(0, '#fde047'); g.addColorStop(0.4, ef.color || '#f97316'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + (sx - ef.x) * 0.22, my + (sy - ef.y) * 0.22); ctx.stroke();
      circle(ctx, mx, my, 24); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, mx, my, 14); ctx.fillStyle = '#fff'; ctx.fill();
    }
    ctx.restore();
  }

  /* ============================================================ 메인 렌더 */
  function render(ctx) {
    const V = M4.view, W = V.w, H = V.h, sc = V.scale, dpr = V.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
    if (!M4.world) return;
    const t = M4.time;
    const shx = M4.cam.shake > 0 ? (Math.random() - 0.5) * M4.cam.shake : 0;
    const shy = M4.cam.shake > 0 ? (Math.random() - 0.5) * M4.cam.shake : 0;
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, (W / 2 - M4.cam.x * sc + shx) * dpr, (H / 2 - M4.cam.y * sc + shy) * dpr);
    const vw = W / sc, vh = H / sc;
    const x0 = M4.cam.x - vw / 2, y0 = M4.cam.y - vh / 2, x1 = M4.cam.x + vw / 2, y1 = M4.cam.y + vh / 2;

    drawTiles(ctx, x0, y0, x1, y1);
    /* 바이옴 경계 부드러운 빛 */
    const bi = M4.regionIdx >= 0 ? M4.regionIdx : 0;
    ctx.fillStyle = GROUND_GLOW[bi]; ctx.fillRect(x0, y0, vw, vh);
    drawGround(ctx, t);
    drawWalls(ctx, t);

    /* Y-정렬 엔티티 */
    const items = [];
    for (const p of M4.world.props) if (p.x > x0 - 200 && p.x < x1 + 200 && p.y > y0 - 100 && p.y < y1 + 260) items.push(p);
    for (const e of M4.enemies) if (e.x > x0 - 220 && e.x < x1 + 220 && e.y > y0 - 120 && e.y < y1 + 300) items.push(e);
    for (const h of M4.heroes) items.push(h);
    for (const n of M4.world.npcs) items.push(n);
    for (const c of M4.world.chests) items.push(c);
    for (const a of M4.world.altars) items.push(a);
    function sortY(o) { return o.def ? o.y : o.y; }
    items.sort((a, b) => sortY(a) - sortY(b));

    /* 드롭 먼저 (지면 레벨) */
    for (const d of M4.drops) if (d.x > x0 - 30 && d.x < x1 + 30 && d.y > y0 - 30 && d.y < y1 + 30) drawDrop(ctx, d, t);

    for (const it of items) {
      if (it.slot !== undefined) { drawHeroEntity(ctx, it, t); }
      else if (it.def && (it.kind)) { drawMonster(ctx, it, t); }
      else if (it.type) { drawProp(ctx, it, t); }
      else if (it.kind === 'shop' || it.kind === 'forge') {
        // NPC
        const bob = Math.sin(t * 3 + it.x) * 2;
        ell(ctx, it.x, it.y, 20, 7); ctx.fillStyle = 'rgba(15,23,42,.25)'; ctx.fill();
        rr(ctx, it.x - 16, it.y - 48 + bob, 32, 48, 12); fs(ctx, it.kind === 'shop' ? '#f59e0b' : '#ef4444', 3);
        circle(ctx, it.x, it.y - 66 + bob, 19); fs(ctx, '#ffe0c2', 3);
        circle(ctx, it.x - 6, it.y - 68 + bob, 2.8); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, it.x + 6, it.y - 68 + bob, 2.8); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(it.x, it.y - 61 + bob, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        if (it.kind === 'shop') { rr(ctx, it.x - 21, it.y - 86 + bob, 42, 12, 5); fs(ctx, '#fde68a', 2.6); } else { ctx.beginPath(); ctx.arc(it.x, it.y - 70 + bob, 20, Math.PI, TAU); fs(ctx, '#475569', 3); }
        text(ctx, it.name, it.x, it.y - 108 + bob, 16, '#fff');
        emoji(ctx, it.icon, it.x + 26, it.y - 90 + bob, 20);
        if (M4.nearNpc === it) { text(ctx, 'B · 상점', it.x, it.y - 128, 16, '#fde047'); }
      } else if (it.seed !== undefined && it.x !== undefined && it.opened !== undefined) {
        // 상자
        const open = it.opened, bob = open ? 0 : Math.sin(t * 4 + it.x) * 2;
        ell(ctx, it.x, it.y, 28, 9); ctx.fillStyle = 'rgba(15,23,42,.25)'; ctx.fill();
        rr(ctx, it.x - 24, it.y - 34 + bob, 48, 34, 7); fs(ctx, open ? '#78716c' : '#b45309', 3.2);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(it.x - 24, it.y - 22 + bob, 48, 6);
        if (open) { rr(ctx, it.x - 26, it.y - 54, 52, 20, 6); fs(ctx, '#78716c', 3); }
        else { rr(ctx, it.x - 26, it.y - 42, 52, 14, 6); fs(ctx, '#b45309', 3); circle(ctx, it.x, it.y - 26, 5); fs(ctx, '#fde047', 2.2); }
        if (!open && it.cd > 0 && it.cd < 2.5) { text(ctx, '🔒', it.x, it.y - 54, 20, '#fff', 'center', false); }
      } else if (it.biome !== undefined && it.cd !== undefined) {
        // 제단
        const ok = it.cd <= 0;
        const bob = Math.sin(t * 2 + it.t) * 3;
        ell(ctx, it.x, it.y, 30, 10); ctx.fillStyle = 'rgba(15,23,42,.25)'; ctx.fill();
        rr(ctx, it.x - 26, it.y - 20, 52, 20, 5); fs(ctx, '#475569', 3.2);
        rr(ctx, it.x - 18, it.y - 44, 36, 26, 6); fs(ctx, '#64748b', 3);
        ctx.strokeStyle = ok ? '#c084fc' : '#475569'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(it.x, it.y - 40); ctx.lineTo(it.x, it.y - 26); ctx.moveTo(it.x - 7, it.y - 34); ctx.lineTo(it.x + 7, it.y - 30); ctx.stroke();
        const orbY = it.y - 64 + bob;
        if (ok) { const g = ctx.createRadialGradient(it.x, orbY, 2, it.x, orbY, 26); g.addColorStop(0, 'rgba(233,213,255,.95)'); g.addColorStop(1, 'rgba(192,132,252,0)'); ctx.fillStyle = g; circle(ctx, it.x, orbY, 26); ctx.fill(); }
        circle(ctx, it.x, orbY, 11); fs(ctx, ok ? '#c084fc' : '#64748b', 2.6);
        if (!ok) text(ctx, Math.ceil(it.cd) + '초', it.x, it.y - 72, 14, '#cbd5e1');
      }
    }

    /* 이펙트 (엔티티 위) */
    for (const ef of M4.effects) drawEffect(ctx, ef, t);
    /* 파티클 */
    for (const p of M4.particles) {
      const a2 = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a2);
      ctx.fillStyle = p.color;
      if (p.shape === 'sq') { ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      else { circle(ctx, p.x, p.y, p.size / 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    /* 데미지 숫자 · 텍스트 */
    for (const tx of M4.texts) {
      const f = tx.t / tx.dur;
      const pop = tx.crit ? 1 + Math.max(0, 0.5 - f * 2) * 0.9 : 1;
      ctx.globalAlpha = Math.min(1, (1 - f) * 2.5);
      text(ctx, tx.text, tx.x, tx.y, tx.size * pop, tx.color);
      ctx.globalAlpha = 1;
    }
    /* 액티브 영웅 발밑 링 */
    const ah = M4.heroes[M4.active];
    if (ah && ah.alive) {
      ctx.save(); ctx.globalAlpha = 0.8;
      ell(ctx, ah.x, ah.y + 2, 30, 11); ctx.lineWidth = 3; ctx.strokeStyle = '#fde047'; ctx.stroke();
      ctx.restore();
    }

    /* 화면 가장자리 비네트 */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(15,23,42,0)'); vg.addColorStop(1, 'rgba(15,23,42,.38)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  /* ============================================================ 미니맵 */
  function prepareMinimap() {
    const W = D.WORLD;
    const bg = document.createElement('canvas'); bg.width = W.cols * 4; bg.height = W.rows * 4;
    const c = bg.getContext('2d');
    const cols = ['#5fbf4a', '#e3bf62', '#cfe6fb', '#4a2f3a'];
    for (let y = 0; y < W.rows; y++) for (let x = 0; x < W.cols; x++) {
      c.fillStyle = cols[M4.world.grid[y * W.cols + x]];
      c.fillRect(x * 4, y * 4, 4, 4);
    }
    // 광장
    c.fillStyle = '#d6cfbd'; c.beginPath(); c.arc(D.POI.plaza.x / W.w * bg.width, D.POI.plaza.y / W.h * bg.height, 420 / W.w * bg.width, 0, TAU); c.fill();
    minimapBg = bg;
  }
  function drawMinimap(cv) {
    if (!minimapBg || !M4.world) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const sx = w / D.WORLD.w, sy = h / D.WORLD.h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(minimapBg, 0, 0, w, h);
    const big = M4.flags.bigMap;
    const dr = big ? 4 : 2.6;
    // 상자 (노란 점)
    for (const c of M4.world.chests) if (!c.opened) { ctx.fillStyle = '#fde047'; ctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4); }
    // 제단
    for (const a of M4.world.altars) { ctx.fillStyle = a.cd <= 0 ? '#c084fc' : '#64748b'; ctx.beginPath(); ctx.arc(a.x * sx, a.y * sy, dr * 0.8, 0, TAU); ctx.fill(); }
    // 포탈
    for (const p of M4.world.pads) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, dr * 0.8, 0, TAU); ctx.fill(); }
    // 적
    for (const e of M4.enemies) {
      if (e.passive) continue;
      if (e.boss) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(e.x * sx, e.y * sy, dr * 1.8, 0, TAU); ctx.fill(); }
      else if (e.elite) { ctx.fillStyle = '#c084fc'; ctx.beginPath(); ctx.arc(e.x * sx, e.y * sy, dr * 1.4, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = '#f87171'; ctx.beginPath(); ctx.arc(e.x * sx, e.y * sy, dr * 0.75, 0, TAU); ctx.fill(); }
    }
    // 영웅
    for (const hh of M4.heroes) {
      if (!hh.alive) continue;
      ctx.fillStyle = hh.slot === M4.active ? '#fde047' : '#ffffff';
      ctx.beginPath(); ctx.arc(hh.x * sx, hh.y * sy, hh.slot === M4.active ? dr * 1.5 : dr, 0, TAU); ctx.fill();
      if (hh.slot === M4.active) { ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    // 카메라 사각형
    const vw = M4.view.w / M4.view.scale, vh = M4.view.h / M4.view.scale;
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5;
    ctx.strokeRect((M4.cam.x - vw / 2) * sx, (M4.cam.y - vh / 2) * sy, vw * sx, vh * sy);
  }

  /* ============================================================ 타이틀 · 상점 미리보기 */
  function drawTitleHeroes(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h * 0.62, w * 0.62);
    g.addColorStop(0, 'rgba(124,58,237,.55)'); g.addColorStop(0.5, 'rgba(56,189,248,.22)'); g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 발판
    ell(ctx, w / 2, h * 0.84, w * 0.36, 34); ctx.fillStyle = 'rgba(15,23,42,.45)'; ctx.fill();
    ell(ctx, w / 2, h * 0.83, w * 0.34, 28); ctx.fillStyle = 'rgba(99,102,241,.35)'; ctx.fill();
    ctx.strokeStyle = 'rgba(196,181,253,.6)'; ctx.lineWidth = 3; ctx.stroke();
    const eq = M4.save.equipped;
    const classes = ['knight', 'mage', 'archer'];
    const names = ['지우', '민준', '서연'];
    const pos = [[w * 0.22, h * 0.72], [w * 0.5, h * 0.78], [w * 0.78, h * 0.72]];
    // 반짝이
    for (let i = 0; i < 16; i++) {
      const sx = (i * 97 + t * 14) % w, sy = (i * 53) % (h * 0.6);
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = i % 3 ? '#fde047' : '#e0f2fe';
      ctx.beginPath(); ctx.arc(sx, sy, 2 + (i % 3), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 가운데 마법사 → 양옆 기사·궁수
    const order = [0, 2, 1];
    for (const i of order) {
      const bob = Math.sin(t * 2.2 + i * 1.4) * 5;
      drawHeroFigure(ctx, pos[i][0], pos[i][1] + bob, {
        cls: classes[i], eq, scale: i === 1 ? 2.15 : 1.85, t: t + i * 1.8, walk: t * 2 + i, moving: false,
        attack: 0, face: 0, flash: 0, alive: true
      });
      text(ctx, names[i], pos[i][0], pos[i][1] - 250 + bob, 22, i === 1 ? '#fde047' : '#e2e8f0');
    }
  }

  function drawShopPreview(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.55);
    g.addColorStop(0, 'rgba(99,102,241,.45)'); g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ell(ctx, w / 2, h * 0.86, 70, 18); ctx.fillStyle = 'rgba(15,23,42,.5)'; ctx.fill();
    const hero = M4.heroes[M4.active];
    const prof = M4.save.profiles[hero ? hero.slot : 0] || M4.save.profiles[0];
    drawHeroFigure(ctx, w / 2, h * 0.84, {
      cls: prof.cls, eq: M4.save.equipped, scale: 2.7, t, walk: t * 2, moving: true, attack: (t % 3) < 0.25 ? (t % 3) / 0.25 : 0,
      face: 0, flash: 0, alive: true
    });
  }

  global.M4R = { render, prepareMinimap, drawMinimap, drawTitleHeroes, drawShopPreview, drawHeroFigure };
})(window);
