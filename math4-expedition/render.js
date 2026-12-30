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
    ['#3c2a35', '#34242f', '#47313d'],
    ['#bfe6ee', '#b2e0ea', '#c8ecf3'],
    ['#f0d2b0', '#ebc9a3', '#f4d8ba'],
    ['#a9d8c2', '#9ed2ba', '#b4dfca'],
    ['#dcd6f7', '#d3ccf4', '#e4dffa']
  ];
  /* 바이옴 기본색 (타일마다 같은 색을 써서 격자·바둑판 무늬가 보이지 않게, 결은 텍스처·큰 색반으로) */
  const TILE_BASE0 = ['#7ed957', '#f2d27c', '#dcebfb', '#3c2a35', '#bfe6ee', '#f0d2b0', '#a9d8c2', '#dcd6f7', '#f5e3a0', '#2a2244'];
  const TILE_BASE = TILE_BASE0.map(c => [c, c, c, c, c, c]);
  const GROUND_GLOW = ['rgba(74,222,128,.10)', 'rgba(251,191,36,.10)', 'rgba(125,211,252,.10)', 'rgba(251,113,133,.10)', 'rgba(34,211,238,.10)', 'rgba(245,158,11,.10)', 'rgba(52,211,153,.10)', 'rgba(167,139,250,.10)', 'rgba(253,224,71,.12)', 'rgba(99,102,241,.14)'];
  const RAR = { common: '#94a3b8', rare: '#38bdf8', epic: '#c084fc', legend: '#fbbf24', mythic: '#ff5fa2' };
  function hexA(hex, a) {
    try { const n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; } catch (e) { return hex; }
  }

  /* ============================================================ 타일·패치 스프라이트 캐시 */
  const TILE_N = 6;
  const tileSprites = {};
  const patchSprites = {};
  function rng32(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function makeTileSprite(bi, v, Q) {
    const S = 80;
    const c = document.createElement('canvas'); c.width = S * Q; c.height = S * Q;
    const g = c.getContext('2d'); g.scale(Q, Q);
    const rnd = rng32(7919 + bi * 1013 + v * 811);
    const base = TILE_BASE[bi][v % 6];
    /* 평평한 바탕 (타일마다 같은 방향 그라데이션을 쓰면 바둑판 무늬가 보여서 금지) */
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    /* 가장자리를 넘어 이어지는 부드러운 얼룩 3개 (이음매 없이) */
    const blob = (x, y, r, col) => {
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const bx = x + ox * S, by = y + oy * S;
        if (bx + r < 0 || bx - r > S || by + r < 0 || by - r > S) continue;
        const bg = g.createRadialGradient(bx, by, 1, bx, by, r);
        bg.addColorStop(0, col); bg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = bg; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
      }
    };
    /* 타일 단위 밝기 얼룩은 넣지 않음 — 타일 경계가 눈에 띄어 격자처럼 보이기 때문. 큰 색반(패치 레이어)이 결을 담당 */
    if (bi === 0) {
      /* 마을: 풀잎 다발 + 들꽃 */
      for (let i = 0; i < 7; i++) {
        const x = 4 + rnd() * 72, y = 8 + rnd() * 68;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(63,154,44,.75)' : 'rgba(132,204,22,.7)'; g.lineWidth = 1.7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 2, y - 5, x - 4 - rnd() * 2, y - 8 - rnd() * 3);
        g.moveTo(x + 2, y); g.quadraticCurveTo(x + 3, y - 5, x + 4 + rnd() * 2, y - 7 - rnd() * 3); g.stroke();
      }
      for (let i = 0; i < 1; i++) {
        if (rnd() < 0.42) {
          const x = 8 + rnd() * 64, y = 8 + rnd() * 64;
          const pet = ['#fff7d6', '#fbcfe8', '#fde68a', '#e9d5ff'][Math.floor(rnd() * 4)];
          g.fillStyle = pet;
          for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + rnd(); g.beginPath(); g.arc(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 1.7, 0, TAU); g.fill(); }
          g.fillStyle = '#facc15'; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill();
        }
      }
    } else if (bi === 1) {
      /* 사막: 모래 물결 + 자갈 + 규사 */
      for (let i = 0; i < 4; i++) {
        const x = 4 + rnd() * 56, y = 10 + rnd() * 60;
        g.strokeStyle = 'rgba(202,150,60,.42)'; g.lineWidth = 1.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.quadraticCurveTo(x + 22, y + 3, x + 28, y); g.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.5 ? 'rgba(180,130,50,.5)' : 'rgba(255,248,220,.65)';
        g.beginPath(); g.ellipse(x, y, 1.2 + rnd() * 1.8, 0.8 + rnd() * 1.2, 0, 0, TAU); g.fill();
      }
      if (rnd() < 0.35) { const x = rnd() * 60 + 10, y = rnd() * 60 + 10; g.strokeStyle = 'rgba(160,110,40,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y + 5); g.lineTo(x + 16, y + 2); g.lineTo(x + 22, y + 9); g.stroke(); }
    } else if (bi === 2) {
      /* 서리 숲: 눈더미 + 얼음 굽힐 + 반짝임 */
      for (let i = 0; i < 3; i++) {
        const x = rnd() * 80, y = rnd() * 80, r = 14 + rnd() * 16;
        const bg = g.createRadialGradient(x, y, 1, x, y, r);
        bg.addColorStop(0, 'rgba(255,255,255,.16)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
      if (rnd() < 0.6) {
        const x = 8 + rnd() * 52, y = 8 + rnd() * 52;
        g.strokeStyle = 'rgba(147,197,253,.65)'; g.lineWidth = 1.5; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y - 4); g.lineTo(x + 13, y + 3); g.lineTo(x + 22, y - 2); g.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.4 ? 'rgba(186,230,253,.9)' : 'rgba(255,255,255,.95)';
        g.beginPath(); g.arc(x, y, 1 + rnd() * 1.6, 0, TAU); g.fill();
        if (rnd() < 0.4) { starPath(g, x + 3, y - 3, 3.2, rnd() * 2, 0.3); g.fill(); }
      }
    } else if (bi === 3) {
      /* 용암 성: 현무암 굽힐 + 불티 */
      g.strokeStyle = 'rgba(15,12,18,.55)'; g.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const x = 6 + rnd() * 54, y = 6 + rnd() * 54;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y + 5); g.lineTo(x + 15, y - 2); g.lineTo(x + 26, y + 6); g.stroke();
      }
      for (let i = 0; i < 2; i++) {
        if (rnd() < 0.5) {
          const x = 10 + rnd() * 54, y = 10 + rnd() * 54;
          g.strokeStyle = 'rgba(249,115,22,.55)'; g.lineWidth = 2.2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y + 4); g.lineTo(x + 13, y - 2); g.stroke();
          g.strokeStyle = 'rgba(253,224,71,.8)'; g.lineWidth = 0.9; g.stroke();
        }
      }
      for (let i = 0; i < 5; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = 'rgba(251,146,60,.35)'; g.beginPath(); g.arc(x, y, 0.9 + rnd() * 1.4, 0, TAU); g.fill();
      }
    } else if (bi === 4) {
      /* 별빛 과학 연구소: 반들반들한 실험실 바닥 + 회로 무늬 + 청록 반짝임 */
      for (let i = 0; i < 2; i++) {
        const x = 8 + rnd() * 50, y = 8 + rnd() * 56;
        g.strokeStyle = 'rgba(14,116,144,.28)'; g.lineWidth = 1.6; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.lineTo(x + 14, y + 12); g.lineTo(x + 26, y + 12); g.stroke();
        g.fillStyle = 'rgba(14,116,144,.45)'; g.beginPath(); g.arc(x + 26, y + 12, 2, 0, TAU); g.fill();
      }
      for (let i = 0; i < 5; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.4 ? 'rgba(165,243,252,.85)' : 'rgba(255,255,255,.8)';
        g.beginPath(); g.arc(x, y, 0.9 + rnd() * 1.5, 0, TAU); g.fill();
        if (rnd() < 0.3) { g.strokeStyle = 'rgba(103,232,249,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); }
      }
    } else if (bi === 5) {
      /* 헤리티지 왕국: 따뜻한 사암 바닥 + 고운 돌결 + 금빛 반짝임 */
      for (let i = 0; i < 3; i++) {
        const x = 6 + rnd() * 58, y = 8 + rnd() * 60;
        g.strokeStyle = 'rgba(170,110,70,.26)'; g.lineWidth = 1.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y + 4); g.lineTo(x + 17, y); g.lineTo(x + 24, y + 5); g.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.45 ? 'rgba(253,230,138,.9)' : 'rgba(255,247,237,.85)';
        g.beginPath(); g.arc(x, y, 0.9 + rnd() * 1.5, 0, TAU); g.fill();
      }
    } else if (bi === 6) {
      /* 이이기 도서관 숲: 이끼 낀 숲 바닥 + 종이 조각 + 초록 반짝임 */
      for (let i = 0; i < 3; i++) {
        const x = 6 + rnd() * 58, y = 8 + rnd() * 60;
        g.strokeStyle = 'rgba(22,101,52,.22)'; g.lineWidth = 1.6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 7, y - 4, x + 15, y); g.stroke();
      }
      for (let i = 0; i < 2; i++) {
        if (rnd() < 0.6) {
          const x = 8 + rnd() * 56, y = 8 + rnd() * 56;
          g.save(); g.translate(x, y); g.rotate(rnd() * 1.2);
          g.fillStyle = 'rgba(255,253,240,.9)'; g.fillRect(-5, -6, 10, 12);
          g.strokeStyle = 'rgba(180,160,120,.6)'; g.lineWidth = 0.9; g.strokeRect(-5, -6, 10, 12);
          g.restore();
        }
      }
      for (let i = 0; i < 5; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.5 ? 'rgba(167,243,208,.9)' : 'rgba(255,255,255,.8)';
        g.beginPath(); g.arc(x, y, 0.9 + rnd() * 1.4, 0, TAU); g.fill();
      }
    } else if (bi === 7) {
      /* 낱말 구름 성: 구름결 바닥 + 보랏빛 반짝임 */
      for (let i = 0; i < 4; i++) {
        const x = 4 + rnd() * 64, y = 10 + rnd() * 58, r = 12 + rnd() * 16;
        const bg = g.createRadialGradient(x, y, 1, x, y, r);
        bg.addColorStop(0, 'rgba(255,255,255,.22)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
      for (let i = 0; i < 6; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        if (rnd() < 0.4) { starPath(g, x, y, 3 + rnd() * 2, rnd() * 2, 0.35); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); }
        else { g.fillStyle = 'rgba(196,181,253,.75)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      }
    } else if (bi === 8) {
      /* v20 천공의 별빛 성채: 금빛 구름결 + 별가루 */
      for (let i = 0; i < 4; i++) {
        const x = 4 + rnd() * 64, y = 10 + rnd() * 58, r = 12 + rnd() * 16;
        const bg = g.createRadialGradient(x, y, 1, x, y, r);
        bg.addColorStop(0, 'rgba(255,251,235,.30)'); bg.addColorStop(1, 'rgba(255,251,235,0)');
        g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
      for (let i = 0; i < 7; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        if (rnd() < 0.55) { starPath(g, x, y, 3 + rnd() * 2, rnd() * 2, 0.35); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill(); }
        else { g.fillStyle = 'rgba(253,230,138,.85)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      }
    } else {
      /* v20 심연의 어둠 요새: 어두운 균열 + 보랏빛 룬 불씨 */
      for (let i = 0; i < 3; i++) {
        const x = 6 + rnd() * 58, y = 8 + rnd() * 60;
        g.strokeStyle = 'rgba(10,8,24,.55)'; g.lineWidth = 1.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + rnd() * 8, y - 5 + rnd() * 10); g.lineTo(x + 18, y + 2); g.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72;
        g.fillStyle = rnd() < 0.5 ? 'rgba(167,139,250,.8)' : 'rgba(99,102,241,.7)';
        g.beginPath(); g.arc(x, y, 1 + rnd() * 1.5, 0, TAU); g.fill();
      }
    }
    /* 촘촘한 결 (경계선 없이 자연스럽게 이어지도록 모서리 선은 넣지 않음) */
    return c;
  }
  function getTileSprite(bi, v) {
    /* 화면에 실제로 그려지는 배율(dpr×scale)이 높을 때만 2배 스프라이트(선명), 아니면 1배(가벼움) */
    const eff = (global.devicePixelRatio || 1) * ((M4.view && M4.view.scale) || 1);
    const Q = eff >= 1.5 ? 2 : 1;
    const key = bi * 8 + v + ':' + Q;
    return tileSprites[key] || (tileSprites[key] = makeTileSprite(bi, v, Q));
  }

  /* 큰 단위(6타일=480px) 부드러운 색반 패치로 타일 반복감 제거 */
  function makePatchSprite(bi, v) {
    const S = 240;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const rnd = rng32(31013 + bi * 733 + v * 197);
    /* 얼룩을 9번(상하좌우 이음) 그려 캔버스 경계에서도 끊김 없이 이어지게 */
    const blob = (x, y, r, col0) => {
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const bx = x + ox * S, by = y + oy * S;
        if (bx + r < 0 || bx - r > S || by + r < 0 || by - r > S) continue;
        const bg = g.createRadialGradient(bx, by, 1, bx, by, r);
        bg.addColorStop(0, col0); bg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = bg; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
      }
    };
    for (let i = 0; i < 7; i++) {
      const x = rnd() * S, y = rnd() * S, r = 42 + rnd() * 44;
      const kind = rnd();
      let col0;
      if (bi === 0) col0 = kind < 0.5 ? 'rgba(220,255,170,.13)' : 'rgba(34,120,60,.075)';
      else if (bi === 1) col0 = kind < 0.5 ? 'rgba(255,245,200,.13)' : 'rgba(200,140,50,.075)';
      else if (bi === 2) col0 = kind < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(120,180,230,.07)';
      else if (bi === 3) col0 = kind < 0.5 ? 'rgba(255,140,60,.075)' : 'rgba(10,8,14,.13)';
      else if (bi === 4) col0 = kind < 0.5 ? 'rgba(220,250,255,.15)' : 'rgba(20,120,150,.06)';
      else if (bi === 5) col0 = kind < 0.5 ? 'rgba(255,240,210,.15)' : 'rgba(170,105,60,.06)';
      else if (bi === 6) col0 = kind < 0.5 ? 'rgba(220,255,235,.15)' : 'rgba(20,90,60,.07)';
      else if (bi === 7) col0 = kind < 0.5 ? 'rgba(245,240,255,.18)' : 'rgba(120,90,200,.06)';
      else if (bi === 8) col0 = kind < 0.5 ? 'rgba(255,250,220,.20)' : 'rgba(200,150,40,.07)';
      else col0 = kind < 0.5 ? 'rgba(139,92,246,.10)' : 'rgba(5,4,16,.22)';
      blob(x, y, r, col0);
    }
    for (let i = 0; i < (bi === 1 || bi === 2 || bi === 4 || bi === 5 || bi === 6 || bi === 7 || bi === 8 || bi === 9 ? 26 : 18); i++) {
      const x = rnd() * S, y = rnd() * S;
      if (bi === 0) { g.strokeStyle = 'rgba(63,154,44,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y - 5 - rnd() * 4); g.stroke(); }
      else if (bi === 1) { g.fillStyle = 'rgba(200,150,60,.35)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.5, 0, TAU); g.fill(); }
      else if (bi === 2) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else if (bi === 3) { g.fillStyle = rnd() < 0.5 ? 'rgba(251,146,60,.35)' : 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.6, 0, TAU); g.fill(); }
      else if (bi === 4) { g.fillStyle = rnd() < 0.5 ? 'rgba(103,232,249,.5)' : 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else if (bi === 5) { g.fillStyle = rnd() < 0.5 ? 'rgba(253,230,138,.6)' : 'rgba(190,120,70,.35)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else if (bi === 6) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,253,240,.8)' : 'rgba(52,211,153,.45)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else if (bi === 7) { g.fillStyle = rnd() < 0.5 ? 'rgba(233,213,255,.75)' : 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else if (bi === 8) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,251,235,.85)' : 'rgba(250,204,21,.55)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
      else { g.fillStyle = rnd() < 0.5 ? 'rgba(167,139,250,.65)' : 'rgba(76,29,149,.85)'; g.beginPath(); g.arc(x, y, 1 + rnd() * 1.4, 0, TAU); g.fill(); }
    }
    return c;
  }
  function getPatchSprite(bi, v) {
    const key = bi * 4 + v;
    return patchSprites[key] || (patchSprites[key] = makePatchSprite(bi, v));
  }

  /* ============================================================ 부드러운 접지 그림자 스프라이트 */
  let shadowSprite = null;
  function softShadow(ctx, x, y, rx, ry, a) {
    if (!shadowSprite) {
      shadowSprite = document.createElement('canvas'); shadowSprite.width = 128; shadowSprite.height = 64;
      const g = shadowSprite.getContext('2d');
      g.translate(64, 32); g.scale(1, 0.5);
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 62);
      gr.addColorStop(0, 'rgba(15,23,42,.9)'); gr.addColorStop(0.55, 'rgba(15,23,42,.5)'); gr.addColorStop(1, 'rgba(15,23,42,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill();
    }
    ctx.save();
    ctx.globalAlpha = a === undefined ? 0.55 : a;
    ctx.drawImage(shadowSprite, x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
  }

  function drawTiles(ctx, x0, y0, x1, y1) {
    const W = D.WORLD, grid = M4.world.grid, T = W.tile;
    const tx0 = Math.max(0, Math.floor(x0 / T)), tx1 = Math.min(W.cols - 1, Math.floor(x1 / T));
    const ty0 = Math.max(0, Math.floor(y0 / T)), ty1 = Math.min(W.rows - 1, Math.floor(y1 / T));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const idx = ty * W.cols + tx;
        const bi = grid[idx];
        const h = hash2(tx, ty);
        const X = tx * T, Y = ty * T;
        /* 바탕을 먼저 칠하고 스프라이트를 정확히 타일 크기로 그려 이음매(밝은 격자선) 방지 */
        ctx.fillStyle = TILE_BASE0[bi]; ctx.fillRect(X, Y, T + 1, T + 1);
        ctx.drawImage(getTileSprite(bi, h % TILE_N), X, Y, T, T);
        /* 바이옴 경계 부드러운 페더링 */
        if (tx > 0 && grid[idx - 1] !== bi) blendEdge(ctx, X, Y, T, 'left', grid[idx - 1]);
        if (tx < W.cols - 1 && grid[idx + 1] !== bi) blendEdge(ctx, X + T, Y, T, 'right', grid[idx + 1]);
        if (ty > 0 && grid[idx - W.cols] !== bi) blendEdge(ctx, X, Y, T, 'top', grid[idx - W.cols]);
        if (ty < W.rows - 1 && grid[idx + W.cols] !== bi) blendEdge(ctx, X, Y + T, T, 'bottom', grid[idx + W.cols]);
      }
    }
    /* 6타일 단위의 큰 색반 패치 (반복감 제거) — 화면 안 부분만 잘라 그려 비용 절감 */
    const CELL = T * 6;
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL), cy0 = Math.floor(y0 / CELL), cy1 = Math.floor(y1 / CELL);
    const k = CELL / 240;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const hh = hash2(cx * 5 + 3, cy * 7 + 1);
      const v = hh % 3; if (v === 2) continue;
      const px = cx * CELL, py = cy * CELL;
      const sx0 = Math.max(0, x0 - px) / k, sy0 = Math.max(0, y0 - py) / k;
      const sx1 = Math.min(CELL, x1 - px) / k, sy1 = Math.min(CELL, y1 - py) / k;
      if (sx1 <= sx0 || sy1 <= sy0) continue;
      const gx = clamp(Math.floor((px + CELL / 2) / T), 0, W.cols - 1), gy = clamp(Math.floor((py + CELL / 2) / T), 0, W.rows - 1);
      ctx.drawImage(getPatchSprite(grid[gy * W.cols + gx], v), sx0, sy0, sx1 - sx0, sy1 - sy0, px + sx0 * k, py + sy0 * k, (sx1 - sx0) * k, (sy1 - sy0) * k);
    }
  }
  function blendEdge(ctx, X, Y, T, side, nbi) {
    const FE = 70;
    const c = TILE_BASE[nbi][0];
    let g;
    if (side === 'left') g = ctx.createLinearGradient(X, 0, X + FE, 0);
    else if (side === 'right') g = ctx.createLinearGradient(X, 0, X - FE, 0);
    else if (side === 'top') g = ctx.createLinearGradient(0, Y, 0, Y + FE);
    else g = ctx.createLinearGradient(0, Y, 0, Y - FE);
    g.addColorStop(0, hexA(c, 0.55)); g.addColorStop(0.3, hexA(c, 0.34)); g.addColorStop(0.65, hexA(c, 0.13)); g.addColorStop(1, hexA(c, 0));
    ctx.fillStyle = g;
    if (side === 'left') ctx.fillRect(X, Y, FE, T + 1);
    else if (side === 'right') ctx.fillRect(X - FE, Y, FE, T + 1);
    else if (side === 'top') ctx.fillRect(X, Y, T + 1, FE);
    else ctx.fillRect(X, Y - FE, T + 1, FE);
  }

  /* ============================================================ v19 지도 연출: 오솔길 · 이정표 · 바이옴 랜드마크 */
  const ROAD_COL = { village: '#e9dfc3', desert: '#f4d893', frost: '#eef7ff', volcano: '#6b4149', science: '#a9e7f2', heritage: '#f1d2a8', library: '#b8e2cd', wordcloud: '#d9d2f6', skycastle: '#fbf0b4', abyss: '#47407a' };
  const ROAD_EDGE = { village: '#b9a97f', desert: '#c9a25a', frost: '#b6d4ec', volcano: '#2a1b22', science: '#6cc4d6', heritage: '#c19a63', library: '#7fb9a0', wordcloud: '#a79edb', skycastle: '#c9a227', abyss: '#1e1b4b' };
  function roadCurves() {
    const P = D.POI, pad = id => P.pads.find(x => x.id === id) || { x: 0, y: 0 };
    const c = [];
    const add = (biome, x1, y1, x2, y2, bend) => {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, nx = -(y2 - y1), ny = (x2 - x1), l = Math.hypot(nx, ny) || 1;
      c.push({ biome, x1, y1, cx: mx + nx / l * (bend || 0), cy: my + ny / l * (bend || 0), x2, y2 });
    };
    const pl = P.plaza;
    [['pad-desert', 120], ['pad-frost', -120], ['pad-volcano', 110], ['pad-science', -90], ['pad-heritage', 100], ['pad-library', -70], ['pad-wordcloud', 80], ['pad-skycastle', 60], ['pad-abyss', -60]].forEach(([id, bend]) => {
      const q = pad(id); add('village', pl.x, pl.y, q.x, q.y, bend);
    });
    add('desert', 1800, 2480, 2500, 2450, 60); add('desert', 2500, 2450, 3400, 2600, -70);
    add('frost', 1800, 800, 2500, 740, -60); add('frost', 2500, 740, 3400, 620, 70);
    add('volcano', 3960, 1650, 4480, 1650, 50);
    add('science', 5460, 790, 5820, 790, 40);
    add('heritage', 5460, 2410, 5820, 2410, -40);
    add('library', 7020, 790, 7420, 790, 40);
    add('wordcloud', 7020, 2410, 7420, 2410, -40);
    /* v20 신규 바이옴 길 */
    add('skycastle', 8300, 900, 8760, 900, 50); add('skycastle', 8760, 900, 9180, 900, -40);
    add('abyss', 8300, 2840, 8760, 2840, -50); add('abyss', 8760, 2840, 9180, 2840, 40);
    return c;
  }
  function drawRoads(ctx) {
    const vw = M4.view.w / M4.view.scale, vh = M4.view.h / M4.view.scale;
    const cx = M4.cam.x, cy = M4.cam.y;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const r of roadCurves()) {
      const minx = Math.min(r.x1, r.cx, r.x2) - 140, maxx = Math.max(r.x1, r.cx, r.x2) + 140;
      const miny = Math.min(r.y1, r.cy, r.y2) - 140, maxy = Math.max(r.y1, r.cy, r.y2) + 140;
      if (maxx < cx - vw / 2 || minx > cx + vw / 2 || maxy < cy - vh / 2 || miny > cy + vh / 2) continue;
      /* 길 가장자리(흙 테두리) → 바이옴 색 길 → 가운데 밝은 흙길 */
      ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.quadraticCurveTo(r.cx, r.cy, r.x2, r.y2);
      ctx.strokeStyle = hexA(ROAD_EDGE[r.biome] || '#b9a97f', 0.55); ctx.lineWidth = 58; ctx.stroke();
      ctx.strokeStyle = hexA(ROAD_COL[r.biome] || '#e9dfc3', 0.82); ctx.lineWidth = 46; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 20; ctx.stroke();
      ctx.setLineDash([14, 26]); ctx.strokeStyle = hexA(ROAD_EDGE[r.biome] || '#b9a97f', 0.5); ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function drawSignposts(ctx, t) {
    const sps = (M4.world && M4.world.signposts) || [];
    const vw = M4.view.w / M4.view.scale, vh = M4.view.h / M4.view.scale;
    for (const sp of sps) {
      if (Math.abs(sp.x - M4.cam.x) > vw / 2 + 200 || Math.abs(sp.y - M4.cam.y) > vh / 2 + 200) continue;
      const s2 = sp.biome || 'village';
      ctx.save(); ctx.translate(sp.x, sp.y);
      softShadow(ctx, 0, 6, 26, 10, 0.3);
      /* 기둥 */
      rr(ctx, -5, -64, 10, 70, 3); ctx.fillStyle = lg(ctx, -5, 0, 5, 0, [[0, '#a16207'], [0.5, '#78350f'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3; ctx.stroke();
      /* 나무 팻말 */
      ctx.save(); ctx.translate(0, -64);
      rr(ctx, -74, -22, 148, 44, 10); ctx.fillStyle = lg(ctx, 0, -22, 0, 22, [[0, '#f5deb3'], [1, '#d6b27a']]); ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 3.5; ctx.stroke();
      rr(ctx, -66, -15, 132, 30, 6); ctx.fillStyle = hexA(sp.color || '#4ade80', 0.30); ctx.fill();
      emoji(ctx, sp.icon || '🪧', -48, 0, 26);
      text(ctx, sp.label || '', 14, 0, 16, '#3b2412', 'center', false);
      /* v20: 권장 레벨 · 강화 배지 — 이 지역의 위험도를 한눈에 */
      if (sp.lv) {
        rr(ctx, -78, 26, 156, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.9)'; ctx.fill(); ctx.strokeStyle = sp.color || '#fde047'; ctx.lineWidth = 2; ctx.stroke();
        text(ctx, '⚠ ' + sp.lv + (sp.enh ? ' · ' + sp.enh : ''), 0, 38, 12.5, '#fde047', 'center', true);
      }
      ctx.restore();
      /* 깃발 */
      ctx.beginPath(); ctx.moveTo(5, -116); ctx.lineTo(5 + 26 + Math.sin(t * 4 + sp.x) * 4, -108); ctx.lineTo(5, -98); ctx.closePath(); ctx.fillStyle = sp.color || '#4ade80'; ctx.fill(); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
  }
  function drawLandmarks(ctx, t) {
    const lms = (M4.world && M4.world.landmarks) || [];
    const vw = M4.view.w / M4.view.scale, vh = M4.view.h / M4.view.scale;
    for (const lm of lms) {
      if (Math.abs(lm.x - M4.cam.x) > vw / 2 + 420 || Math.abs(lm.y - M4.cam.y) > vh / 2 + 420) continue;
      ctx.save(); ctx.translate(lm.x, lm.y);
      if (lm.kind === 'oasis') {
        /* 사막 오아시스: 물가 + 야자수 그림자 + 반짝임 */
        ell(ctx, 0, 0, 150, 96); ctx.fillStyle = 'rgba(250,236,190,.75)'; ctx.fill();
        ell(ctx, 0, 0, 128, 78); ctx.fillStyle = 'rgba(56,189,248,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.stroke();
        ell(ctx, -30, -18, 44, 18); ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fill();
        for (let i = 0; i < 5; i++) { const a = t * 0.8 + i * 1.26; starPath(ctx, Math.cos(a) * 78, Math.sin(a) * 44, 4, a, 0.4); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill(); }
        emoji(ctx, '🌴', -150, -70, 44); emoji(ctx, '🌴', 148, -62, 40);
      } else if (lm.kind === 'frozenLake') {
        ell(ctx, 0, 0, 160, 100); ctx.fillStyle = 'rgba(186,230,253,.62)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.stroke();
        ell(ctx, 0, 0, 112, 66); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-90 + i * 40, -24); ctx.lineTo(-50 + i * 40, 18); ctx.stroke(); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const a = t * 1.4 + i * 1.57; starPath(ctx, Math.cos(a) * 100, Math.sin(a) * 62, 5, a, 0.4); ctx.fillStyle = '#ffffff'; ctx.fill(); } ctx.restore();
      } else if (lm.kind === 'lavaRiver') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          for (let i = 0; i <= 20; i++) { const px = -220 + i * 22; const py = (k ? 70 : -80) + Math.sin(i * 0.55 + t * 0.9 + k) * 26; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
          ctx.strokeStyle = 'rgba(249,115,22,.35)'; ctx.lineWidth = 30; ctx.lineCap = 'round'; ctx.stroke();
          ctx.strokeStyle = 'rgba(253,224,71,.55)'; ctx.lineWidth = 8; ctx.stroke();
        }
        ctx.restore();
      } else if (lm.kind === 'holoPad') {
        /* 연구소: 회전하는 홀로그램 원판 + 스캔 링 */
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(34,211,238,' + (0.45 - i * 0.1) + ')'; ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = t * (30 + i * 12) * (i % 2 ? -1 : 1); ell(ctx, 0, 0, 170 - i * 42, 104 - i * 26); ctx.stroke(); }
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.5; starPath(ctx, Math.cos(a) * 120, Math.sin(a) * 72, 4, a, 0.42); ctx.fillStyle = 'rgba(103,232,249,.75)'; ctx.fill(); }
        ctx.restore();
      } else if (lm.kind === 'palace') {
        /* 왕국: 금빛 모자이크 광장 */
        circle(ctx, 0, 0, 170); ctx.fillStyle = 'rgba(245,158,11,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(253,224,71,.65)'; ctx.lineWidth = 5; ctx.stroke();
        circle(ctx, 0, 0, 124); ctx.strokeStyle = 'rgba(253,224,71,.45)'; ctx.lineWidth = 3; ctx.stroke();
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 0.08; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 124, Math.sin(a) * 124); ctx.lineTo(Math.cos(a) * 170, Math.sin(a) * 170); ctx.strokeStyle = 'rgba(253,224,71,.4)'; ctx.lineWidth = 2; ctx.stroke(); }
        starPath(ctx, 0, 0, 46, Math.PI / 2, 0.42); ctx.fillStyle = 'rgba(251,191,36,.30)'; ctx.fill();
      } else if (lm.kind === 'bigBook') {
        /* 도서관: 펼친 큰 책 그림자 + 잉크빛 링 */
        ctx.save(); ctx.translate(0, 0);
        rr(ctx, -120, -70, 120, 140, 10); ctx.fillStyle = 'rgba(255,253,240,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,100,70,.5)'; ctx.lineWidth = 3; ctx.stroke();
        rr(ctx, 0, -70, 120, 140, 10); ctx.fillStyle = 'rgba(255,253,240,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,100,70,.5)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, 70); ctx.stroke();
        for (let i = 0; i < 5; i++) { ctx.strokeStyle = 'rgba(120,100,70,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-102, -44 + i * 22); ctx.lineTo(-20, -44 + i * 22); ctx.moveTo(20, -44 + i * 22); ctx.lineTo(102, -44 + i * 22); ctx.stroke(); }
        ctx.restore();
      } else if (lm.kind === 'letterRing') {
        /* 낱말 구름 성: 글자 마법진 링 */
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(167,139,250,.5)'; ctx.lineWidth = 3; ell(ctx, 0, 0, 175, 108); ctx.stroke();
        ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 26; ctx.strokeStyle = 'rgba(233,213,255,.55)'; ell(ctx, 0, 0, 132, 80); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = 'bold 22px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const CH = ['가', '나', '다', '별', '꿈', '빛'];
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.3; ctx.fillStyle = 'rgba(233,213,255,.75)'; ctx.fillText(CH[i], Math.cos(a) * 152, Math.sin(a) * 92); }
        ctx.restore();
      } else if (lm.kind === 'skySpire') {
        /* v20 천공의 별빛 성채: 황금 별자리 마법진 */
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(253,224,71,' + (0.5 - i * 0.12) + ')'; ctx.lineWidth = 4; ctx.setLineDash([20, 14]); ctx.lineDashOffset = t * (20 + i * 10) * (i % 2 ? -1 : 1); ell(ctx, 0, 0, 210 - i * 50, 120 - i * 28); ctx.stroke(); }
        ctx.setLineDash([]);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.4; starPath(ctx, Math.cos(a) * 150, Math.sin(a) * 86, 7, a, 0.4); ctx.fillStyle = '#fef9c3'; ctx.fill(); }
        ctx.restore();
        emoji(ctx, '🏰', 0, -80, 72);
      } else if (lm.kind === 'darkFortress') {
        /* v20 심연의 어둠 요새: 보랏빛 소용돌이 마법진 */
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(124,58,237,.5)'; ctx.lineWidth = 4; ell(ctx, 0, 0, 210, 124); ctx.stroke();
        ctx.setLineDash([12, 12]); ctx.lineDashOffset = t * 30; ctx.strokeStyle = 'rgba(167,139,250,.55)'; ell(ctx, 0, 0, 150, 88); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.3; circle(ctx, Math.cos(a) * 180, Math.sin(a) * 104, 6 + 2 * Math.sin(t * 3 + i)); ctx.fillStyle = 'rgba(139,92,246,.8)'; ctx.fill(); }
        ctx.restore();
        emoji(ctx, '🕳️', 0, -80, 66);
      } else if (lm.kind === 'plaza') {
        /* 마을: 광장 가장자리 꽃 테두리 (이미 drawGround의 돌바닥 위에 은은하게) */
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(253,224,71,.22)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, 412, t * 0.2, t * 0.2 + 2.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 412, t * 0.2 + Math.PI, t * 0.2 + Math.PI + 2.2); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
    }
  }

  /* ============================================================ 지면 데칼 */
  function drawGround(ctx, t) {
    const POI = D.POI, world = M4.world;
    /* v19: 오솔길 → 랜드마크 → 이정표 (지면 데칼 아래 깔리도록 먼저 그림) */
    drawRoads(ctx);
    drawLandmarks(ctx, t);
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
    drawSignposts(ctx, t);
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
    /* 회복 장판 (초록빛 마법진 + 상승 빛입자) */
    for (const z of M4.zones) {
      ctx.save();
      const al = Math.min(1, (z.dur - z.t) / 0.6);
      ctx.globalAlpha = al;
      ctx.globalCompositeOperation = 'lighter';
      const zr = z.r * (1 + 0.03 * Math.sin(t * 4));
      const gz = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, zr);
      gz.addColorStop(0, 'rgba(134,239,172,.20)'); gz.addColorStop(0.75, 'rgba(74,222,128,.14)'); gz.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = gz; circle(ctx, z.x, z.y, zr); ctx.fill();
      ctx.save(); ctx.translate(z.x, z.y); ctx.scale(1, 0.62);
      ctx.strokeStyle = 'rgba(134,239,172,.9)'; ctx.lineWidth = 4; circle(ctx, 0, 0, zr); ctx.stroke();
      ctx.setLineDash([12, 8]); ctx.lineDashOffset = t * 30; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(220,252,231,.9)'; circle(ctx, 0, 0, zr * 0.8); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU + t * 0.7; starPath(ctx, Math.cos(aa) * zr * 0.9, Math.sin(aa) * zr * 0.9, 5, aa, 0.42); ctx.fillStyle = 'rgba(253,224,71,.85)'; ctx.fill(); }
      ctx.restore();
      /* 상승 빛입자 */
      for (let i = 0; i < 7; i++) {
        const ph = ((t * 0.9 + i * 0.37 + z.x * 0.01) % 1);
        const aa = i * 1.7 + z.x;
        const px = z.x + Math.cos(aa) * zr * 0.55 * (0.4 + 0.6 * ((i * 3) % 5) / 5), py = z.y - ph * 90;
        ctx.globalAlpha = al * (1 - ph) * 0.9;
        starPath(ctx, px, py, 4, t * 2 + i, 0.4); ctx.fillStyle = i % 2 ? '#86efac' : '#fef08a'; ctx.fill();
      }
      ctx.restore();
    }
    /* 텔레그래프 (적 공격 예고) + 메테오 마법진 */
    for (const tg of M4.telegraphs) {
      const p = Math.min(1, tg.t / tg.dur);
      ctx.save();
      const tc = tg.color || (tg.dmgR ? '#f97316' : '#fb7185');
      circle(ctx, tg.x, tg.y, tg.r);
      if (tg.dmgR) { ctx.fillStyle = 'rgba(249,115,22,' + (0.10 + 0.18 * p) + ')'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = tc; ctx.stroke(); circle(ctx, tg.x, tg.y, tg.r * p); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(244,63,94,' + (0.10 + 0.2 * p) + ')'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = tc; ctx.stroke(); circle(ctx, tg.x, tg.y, tg.r * p); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.stroke(); }
      if (tg.slam) {
        /* v18: 점프 강타 예고 — 안쪽으로 모이는 화살표 + 위에서 내려오는 그림자 */
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 + 0.35 * p;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          const rr0 = tg.r * (1.25 - 0.65 * p);
          ctx.beginPath(); ctx.moveTo(tg.x + Math.cos(a) * rr0, tg.y + Math.sin(a) * rr0);
          ctx.lineTo(tg.x + Math.cos(a) * (rr0 - 16), tg.y + Math.sin(a) * (rr0 - 16));
          ctx.strokeStyle = tc; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
        }
        ctx.globalAlpha = 0.24 + 0.3 * p; ctx.fillStyle = 'rgba(15,23,42,.7)';
        ell(ctx, tg.x, tg.y, tg.r * (0.2 + 0.45 * p), tg.r * (0.12 + 0.24 * p)); ctx.fill();
      }
      if (tg.bolt) {
        /* v18: 낙뢰 예고 — 위에서 번쩍이는 지그재그 + 오므라드는 링 */
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 + 0.45 * Math.abs(Math.sin(t * 30 + tg.x));
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(tg.x - tg.r * 0.4, tg.y - tg.r * 1.4);
        ctx.lineTo(tg.x + tg.r * 0.15, tg.y - tg.r * 0.7); ctx.lineTo(tg.x - tg.r * 0.2, tg.y - tg.r * 0.35); ctx.lineTo(tg.x, tg.y); ctx.stroke();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = tc; ctx.lineWidth = 2.5; circle(ctx, tg.x, tg.y, tg.r * (1 - 0.5 * p)); ctx.stroke();
      }
      if (tg.meteor) {
        /* 회전 마법진 + 낙하 그림자 */
        ctx.globalCompositeOperation = 'lighter';
        ctx.save(); ctx.translate(tg.x, tg.y); ctx.scale(1, 0.6);
        ctx.strokeStyle = tc; ctx.lineWidth = 3.5; circle(ctx, 0, 0, tg.r * 0.85); ctx.stroke();
        ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 50; ctx.lineWidth = 2.5; circle(ctx, 0, 0, tg.r); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath();
        for (let i = 0; i < 5; i++) { const aa = i * 2 * Math.PI / 5 - Math.PI / 2 + t * 1.2; const px = Math.cos(aa) * tg.r * 0.8, py = Math.sin(aa) * tg.r * 0.8; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.closePath(); ctx.lineWidth = 2.4; ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 0.35 + 0.35 * p; ctx.fillStyle = 'rgba(15,23,42,.7)'; ell(ctx, tg.x, tg.y, tg.r * (0.14 + 0.3 * p), tg.r * (0.08 + 0.16 * p)); ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ============================================================ 적 공격 예고 표시 + 환경 입자 */
  function drawEnemyWarnings(ctx, t) {
    for (const e of M4.enemies) {
      if (e.dead || e.passive) continue;
      /* 근접 공격 예고: 부채반 경고 */
      if (e.windupT > 0 && e.windupMax > 0 && e.windupKind === 'melee') {
        const p = 1 - clamp(e.windupT / e.windupMax, 0, 1);
        const reach = (e.def.range || 60) + e.r + 20;
        const ang = e.windupAng !== undefined ? e.windupAng : (e.facing > 0 ? 0 : Math.PI);
        ctx.save();
        ctx.translate(e.x, e.y); ctx.scale(1, 0.62);
        ctx.globalAlpha = 0.5 + 0.3 * p;
        const gr = ctx.createRadialGradient(0, 0, e.r * 0.5, 0, 0, reach);
        gr.addColorStop(0, 'rgba(248,113,113,0)'); gr.addColorStop(0.65, 'rgba(248,113,113,' + (0.30 + 0.3 * p) + ')'); gr.addColorStop(1, 'rgba(248,113,113,0.08)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, reach, ang - 0.95, ang + 0.95); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = e.def.color || '#fb7185'; ctx.lineWidth = 4; ctx.globalAlpha = 0.65 + 0.3 * p;
        ctx.beginPath(); ctx.arc(0, 0, reach * (0.45 + 0.55 * p), ang - 0.95, ang + 0.95); ctx.stroke();
        ctx.restore();
      }
      /* v18: 부채꼴 탄막 예고 — 길쭉한 부채꼴 + 탄 수별 사선 */
      if (e.windupT > 0 && e.windupMax > 0 && e.windupKind === 'fan') {
        const p = 1 - clamp(e.windupT / e.windupMax, 0, 1);
        const reach = (e.def.range || 260) * 0.95;
        const ang = e.windupAng !== undefined ? e.windupAng : 0;
        const n = e.def.fanN || 3, sp = e.def.fanSpread || 0.3;
        const half = sp * (n - 1) / 2 + 0.14;
        ctx.save();
        ctx.translate(e.x, e.y); ctx.scale(1, 0.62);
        ctx.globalAlpha = 0.45 + 0.35 * p;
        const gr = ctx.createRadialGradient(0, 0, e.r * 0.5, 0, 0, reach);
        gr.addColorStop(0, 'rgba(253,224,71,0)'); gr.addColorStop(0.55, 'rgba(253,224,71,' + (0.16 + 0.16 * p) + ')'); gr.addColorStop(1, 'rgba(253,224,71,0.06)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, reach, ang - half, ang + half); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = e.def.color || '#fde047'; ctx.lineWidth = 3.4;
        for (let i = 0; i < n; i++) {
          const a = ang + (i - (n - 1) / 2) * sp;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * e.r * 0.7, Math.sin(a) * e.r * 0.7); ctx.lineTo(Math.cos(a) * reach * (0.5 + 0.5 * p), Math.sin(a) * reach * (0.5 + 0.5 * p)); ctx.stroke();
        }
        ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(0, 0, reach * (0.4 + 0.6 * p), ang - half, ang + half); ctx.stroke();
        ctx.restore();
      }
      /* v18: 회전 소용돌이 예고 — 원형 경고 + 회전하는 칼날 호 */
      if (e.windupT > 0 && e.windupMax > 0 && e.windupKind === 'spin') {
        const p = 1 - clamp(e.windupT / e.windupMax, 0, 1);
        const rad = e.r + 130;
        ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.62);
        ctx.globalAlpha = 0.35 + 0.3 * p;
        ctx.fillStyle = 'rgba(251,113,133,' + (0.10 + 0.2 * p) + ')';
        circle(ctx, 0, 0, rad); ctx.fill();
        ctx.strokeStyle = e.def.color || '#fb7185'; ctx.lineWidth = 4;
        circle(ctx, 0, 0, rad); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4;
        circle(ctx, 0, 0, rad * p); ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = t * 7 + i * Math.PI / 2;
          ctx.beginPath(); ctx.arc(0, 0, rad * (0.45 + 0.4 * p), a, a + 0.9);
          ctx.strokeStyle = i % 2 ? '#fde047' : e.def.color || '#fb7185'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
        }
        ctx.restore();
      }
      /* 돌진 예고: 점선 경로 표시 + 화살촉 */
      if (e.chargeWind > 0) {
        const len = e.spd * (e.chargeMul || 2.6) * 0.34;
        const a = e.chargeAng || 0;
        const p = 1 - clamp(e.chargeWind / 0.5, 0, 1);
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a);
        ctx.globalAlpha = 0.7 + 0.3 * p;
        const grd = ctx.createLinearGradient(e.r, 0, len, 0);
        grd.addColorStop(0, 'rgba(248,113,113,.42)'); grd.addColorStop(1, 'rgba(248,113,113,.06)');
        ctx.fillStyle = grd;
        ctx.fillRect(e.r * 0.6, -e.r * 0.55, len, e.r * 1.1);
        ctx.strokeStyle = e.def.color || '#fb7185'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40;
        ctx.strokeRect(e.r * 0.6, -e.r * 0.55, len, e.r * 1.1);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(248,113,113,.75)';
        ctx.beginPath(); ctx.moveTo(e.r * 0.6 + len + 26, 0); ctx.lineTo(e.r * 0.6 + len, -e.r * 0.6); ctx.lineTo(e.r * 0.6 + len, e.r * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawAmbient(ctx, t, x0, y0, x1, y1, bi) {
    const vw = x1 - x0, vh = y1 - y0;
    const wrap = (v, m) => ((v % m) + m) % m;
    /* 작은 화면(모바일)은 입자 수를 줄여 프레임 유지 */
    const dens = (M4.view && M4.view.w <= 860) ? 0.62 : 1;
    const N = n => Math.max(4, Math.round(n * dens));
    ctx.save();
    if (bi === 0) {
      /* 마을: 날아다니는 꽃가루 + 나비 */
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(16); i < n; i++) {
        const sx = (hash2(i, 11) % 1000) / 1000, sy = (hash2(i, 29) % 1000) / 1000;
        const sp = 12 + (i % 5) * 5;
        const px = x0 + wrap(sx * vw + t * sp + Math.sin(t * 0.9 + i) * 26, vw);
        const py = y0 + wrap(sy * vh - t * sp * 0.5 + Math.sin(t * 1.3 + i * 2) * 18, vh);
        ctx.globalAlpha = 0.32 + 0.28 * Math.sin(t * 2 + i * 1.7);
        ctx.fillStyle = i % 3 ? '#fef9c3' : '#fbcfe8';
        circle(ctx, px, py, 1.8 + (i % 3) * 0.7); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0, n = N(3); i < n; i++) {
        const bx = x0 + wrap((hash2(i, 77) % 1000) / 1000 * vw + Math.sin(t * 0.35 + i * 2.1) * 120 + t * 22, vw);
        const by = y0 + wrap((hash2(i, 91) % 1000) / 1000 * vh + Math.cos(t * 0.5 + i) * 60, vh);
        const flap = Math.abs(Math.sin(t * 11 + i * 1.9));
        ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t * 0.6 + i) * 0.4);
        ctx.fillStyle = ['#f9a8d4', '#fde047', '#93c5fd', '#c4b5fd'][i];
        ell(ctx, -4 * flap - 2, 0, 4.5 * flap + 1.5, 4); ctx.fill();
        ell(ctx, 4 * flap + 2, 0, 4.5 * flap + 1.5, 4); ctx.fill();
        ctx.restore();
      }
    } else if (bi === 1) {
      /* 사막: 모래바람 줄기 + 반짝이는 규사 */
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(18); i < n; i++) {
        const sy = (hash2(i, 5) % 1000) / 1000;
        const sp = 160 + (i % 4) * 40;
        const px = x0 + wrap((hash2(i, 13) % 1000) / 1000 * vw + t * sp, vw + 120) - 60;
        const py = y0 + sy * vh + Math.sin(t * 1.2 + i) * 10;
        ctx.globalAlpha = 0.10 + 0.07 * Math.sin(t * 2 + i);
        ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 26, py + 4); ctx.stroke();
      }
      for (let i = 0, n = N(16); i < n; i++) {
        const sp = 20 + (i % 4) * 12;
        const px = x0 + wrap((hash2(i, 41) % 1000) / 1000 * vw + t * sp, vw);
        const py = y0 + wrap((hash2(i, 57) % 1000) / 1000 * vh - t * sp * 0.2 + Math.sin(t + i) * 12, vh);
        ctx.globalAlpha = 0.28 + 0.28 * Math.sin(t * 3 + i * 2); ctx.fillStyle = '#fef9c3'; circle(ctx, px, py, 1.6); ctx.fill();
      }
    } else if (bi === 2) {
      /* 서리 숲: 흗날리는 눈송이 + 반짝임 */
      for (let i = 0, n = N(30); i < n; i++) {
        const sx = (hash2(i, 3) % 1000) / 1000, sy = (hash2(i, 17) % 1000) / 1000;
        const sp = 28 + (i % 5) * 14;
        const px = x0 + wrap(sx * vw + Math.sin(t * 0.8 + i * 1.3) * 30 + t * 14, vw);
        const py = y0 + wrap(sy * vh + t * sp, vh);
        const sz = 1.4 + (i % 4) * 0.9;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 2 + i);
        ctx.fillStyle = i % 6 === 0 ? '#bae6fd' : '#ffffff';
        circle(ctx, px, py, sz); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(8); i < n; i++) {
        const px = x0 + wrap((hash2(i, 23) % 1000) / 1000 * vw + Math.sin(t * 0.6 + i) * 40 + t * 18, vw);
        const py = y0 + wrap((hash2(i, 31) % 1000) / 1000 * vh + t * (20 + i * 3), vh);
        ctx.globalAlpha = 0.5 * Math.abs(Math.sin(t * 1.6 + i * 1.1));
        starPath(ctx, px, py, 4 + (i % 3), t + i, 0.3); ctx.fillStyle = '#e0f2fe'; ctx.fill();
      }
    } else if (bi === 3) {
      /* 용암 성: 화산재 + 떠오르는 불티 */
      for (let i = 0, n = N(24); i < n; i++) {
        const sp = 22 + (i % 5) * 10;
        const px = x0 + wrap((hash2(i, 7) % 1000) / 1000 * vw + Math.sin(t * 0.7 + i) * 30 + t * sp, vw);
        const py = y0 + wrap((hash2(i, 19) % 1000) / 1000 * vh + t * sp * 0.5, vh);
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#94a3b8'; circle(ctx, px, py, 1.6 + (i % 3) * 0.6); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(20); i < n; i++) {
        const sx = (hash2(i, 53) % 1000) / 1000, sy = (hash2(i, 61) % 1000) / 1000;
        const sp = 30 + (i % 5) * 16;
        const px = x0 + wrap(sx * vw + Math.sin(t * 1.4 + i * 2) * 18, vw);
        const py = y0 + wrap(sy * vh - t * sp, vh);
        ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 3 + i * 1.7));
        ctx.fillStyle = i % 3 ? '#fb923c' : '#fde047';
        circle(ctx, px, py, 1.5 + (i % 3) * 0.8); ctx.fill();
      }
    } else if (bi === 4) {
      /* 별빛 과학 연구소: 떠오르는 수포(버블) + 반짝이는 데이터 불꽃 */
      for (let i = 0, n = N(18); i < n; i++) {
        const sx = (hash2(i, 5) % 1000) / 1000;
        const sp = 26 + (i % 5) * 14;
        const px = x0 + wrap(sx * vw + Math.sin(t * 1.1 + i) * 22, vw);
        const py = y0 + wrap((hash2(i, 17) % 1000) / 1000 * vh - t * sp, vh);
        ctx.globalAlpha = 0.30 + 0.28 * Math.abs(Math.sin(t * 2 + i * 1.3));
        ctx.strokeStyle = i % 3 ? '#a5f3fc' : '#e0f2fe'; ctx.lineWidth = 1.5;
        circle(ctx, px, py, 2.2 + (i % 4) * 1.1); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(10); i < n; i++) {
        const px = x0 + wrap((hash2(i, 23) % 1000) / 1000 * vw + Math.sin(t * 0.6 + i) * 40 + t * 12, vw);
        const py = y0 + wrap((hash2(i, 31) % 1000) / 1000 * vh - t * (16 + i * 3), vh);
        ctx.globalAlpha = 0.5 * Math.abs(Math.sin(t * 1.5 + i * 0.9));
        starPath(ctx, px, py, 4 + (i % 3), t * 0.5 + i, 0.32); ctx.fillStyle = i % 2 ? '#67e8f9' : '#e0f2fe'; ctx.fill();
      }
    } else if (bi === 5) {
      /* 헤리티지 왕국: 바람에 날리는 금빛 꽃잎·티끌 + 반짝이는 모래 반점 */
      for (let i = 0, n = N(18); i < n; i++) {
        const sx = (hash2(i, 13) % 1000) / 1000;
        const sp = 18 + (i % 4) * 9;
        const px = x0 + wrap(sx * vw + t * sp + Math.sin(t * 0.8 + i * 1.7) * 26, vw);
        const py = y0 + wrap((hash2(i, 37) % 1000) / 1000 * vh + Math.sin(t * 1.1 + i) * 14 + t * 6, vh);
        ctx.globalAlpha = 0.36 + 0.3 * Math.sin(t * 2 + i);
        ctx.fillStyle = i % 3 ? '#fde68a' : '#fbcfe8';
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 0.5 + i);
        ell(ctx, 0, 0, 3.2 + (i % 3), 1.6 + (i % 2)); ctx.fill(); ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(9); i < n; i++) {
        const px = x0 + wrap((hash2(i, 47) % 1000) / 1000 * vw + Math.sin(t * 0.5 + i) * 30, vw);
        const py = y0 + wrap((hash2(i, 59) % 1000) / 1000 * vh - t * (14 + i * 2), vh);
        ctx.globalAlpha = 0.5 * Math.abs(Math.sin(t * 1.8 + i * 1.2));
        starPath(ctx, px, py, 3.4 + (i % 3), t * 0.4 + i, 0.3); ctx.fillStyle = '#fef08a'; ctx.fill();
      }
    } else if (bi === 6) {
      /* 이이기 도서관 숲: 팔랑팔랑 나는 종이 + 반딧불 반짝임 */
      for (let i = 0, n = N(10); i < n; i++) {
        const sx = (hash2(i, 11) % 1000) / 1000, sy = (hash2(i, 29) % 1000) / 1000;
        const px = x0 + wrap(sx * vw + Math.sin(t * 0.5 + i) * 40 + t * 10, vw);
        const py = y0 + wrap(sy * vh + Math.sin(t * 0.9 + i * 1.3) * 22 - t * 8, vh);
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2 + i);
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(t * 1.4 + i) * 0.8);
        ctx.fillStyle = i % 3 ? '#fffdf0' : '#e7f8ee'; ctx.fillRect(-5, -6, 10, 12);
        ctx.strokeStyle = 'rgba(150,130,95,.35)'; ctx.lineWidth = 0.9; ctx.strokeRect(-5, -6, 10, 12);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(12); i < n; i++) {
        const px = x0 + wrap((hash2(i, 41) % 1000) / 1000 * vw + Math.sin(t * 0.8 + i) * 34, vw);
        const py = y0 + wrap((hash2(i, 57) % 1000) / 1000 * vh - t * (12 + i * 2), vh);
        ctx.globalAlpha = 0.55 * Math.abs(Math.sin(t * 1.5 + i * 1.1));
        circle(ctx, px, py, 2 + (i % 3) * 0.8); ctx.fillStyle = i % 2 ? '#a7f3d0' : '#fef9c3'; ctx.fill();
      }
    } else if (bi === 7) {
      /* 낱말 구름 성: 둥실거리는 단어 방울 + 반짝이는 별빛 */
      for (let i = 0, n = N(12); i < n; i++) {
        const sx = (hash2(i, 7) % 1000) / 1000, sy = (hash2(i, 19) % 1000) / 1000;
        const px = x0 + wrap(sx * vw + Math.sin(t * 0.6 + i * 1.5) * 26 + t * 8, vw);
        const py = y0 + wrap(sy * vh - t * (10 + (i % 4) * 6), vh);
        ctx.globalAlpha = 0.30 + 0.22 * Math.sin(t * 1.6 + i);
        ctx.strokeStyle = i % 3 ? '#ddd6fe' : '#e0f2fe'; ctx.lineWidth = 1.6;
        circle(ctx, px, py, 7 + (i % 4) * 3); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(12); i < n; i++) {
        const px = x0 + wrap((hash2(i, 23) % 1000) / 1000 * vw + Math.sin(t * 0.7 + i) * 30, vw);
        const py = y0 + wrap((hash2(i, 31) % 1000) / 1000 * vh - t * (14 + i * 2), vh);
        ctx.globalAlpha = 0.5 * Math.abs(Math.sin(t * 1.7 + i * 1.3));
        starPath(ctx, px, py, 3.6 + (i % 3), t * 0.4 + i, 0.32); ctx.fillStyle = i % 2 ? '#e9d5ff' : '#ffffff'; ctx.fill();
      }
    } else if (bi === 8) {
      /* v20 천공의 별빛 성채: 흐르는 별가루 + 황금 구름 조각 */
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(18); i < n; i++) {
        const px = x0 + wrap((hash2(i, 23) % 1000) / 1000 * vw + t * (16 + (i % 5) * 6), vw);
        const py = y0 + wrap((hash2(i, 31) % 1000) / 1000 * vh - t * (10 + (i % 4) * 4), vh);
        ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + i);
        starPath(ctx, px, py, 3 + (i % 3), t * 0.5 + i, 0.36); ctx.fillStyle = i % 2 ? '#fef08a' : '#ffffff'; ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0, n = N(4); i < n; i++) {
        const px = x0 + wrap((hash2(i, 53) % 1000) / 1000 * vw + t * 14, vw + 160) - 80;
        const py = y0 + wrap((hash2(i, 67) % 1000) / 1000 * vh + Math.sin(t * 0.4 + i) * 20, vh);
        ctx.globalAlpha = 0.22; ctx.fillStyle = '#fff7d6';
        ell(ctx, px, py, 54, 18); ctx.fill(); ell(ctx, px + 30, py - 8, 34, 14); ctx.fill();
      }
    } else if (bi === 9) {
      /* v20 심연의 어둠 요새: 어둠 장막 + 보랏빛 불씨가 피어오름 */
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0, n = N(16); i < n; i++) {
        const px = x0 + wrap((hash2(i, 19) % 1000) / 1000 * vw + Math.sin(t * 0.6 + i) * 26, vw);
        const py = y0 + wrap((hash2(i, 37) % 1000) / 1000 * vh - t * (14 + (i % 4) * 6), vh);
        ctx.globalAlpha = 0.3 + 0.25 * Math.sin(t * 1.8 + i * 1.3);
        circle(ctx, px, py, 2.2 + (i % 3) * 0.8); ctx.fillStyle = i % 2 ? '#8b5cf6' : '#c4b5fd'; ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.10; ctx.fillStyle = '#0b0a1f'; ctx.fillRect(x0, y0, vw, vh); ctx.globalAlpha = 1;
    }
    /* v19: 바이옴별 추가 분위기 레이어 — 오로라 리본 · 홀로그램 스캔 · 궁궐 등불 · 떠다니는 한글 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (bi === 2) {
      for (let k = 0; k < 2; k++) {
        ctx.globalAlpha = 0.10 + 0.05 * Math.sin(t * 0.8 + k);
        ctx.strokeStyle = k ? '#a5f3fc' : '#c4b5fd'; ctx.lineWidth = 26; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const px = x0 + (i / 24) * vw; const py = y0 + vh * (0.16 + k * 0.12) + Math.sin(i * 0.5 + t * 0.7 + k * 2) * 26; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke();
      }
    } else if (bi === 4) {
      const ly = y0 + wrap(t * 120, vh);
      ctx.globalAlpha = 0.14; ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x1, ly); ctx.stroke();
      ctx.globalAlpha = 0.05; ctx.fillStyle = '#67e8f9'; ctx.fillRect(x0, ly - 26, vw, 26);
    } else if (bi === 5) {
      for (let i = 0; i < N(8); i++) {
        const px = x0 + wrap((hash2(i, 71) % 1000) / 1000 * vw + Math.sin(t * 0.4 + i) * 20, vw);
        const py = y0 + wrap((hash2(i, 83) % 1000) / 1000 * vh - t * (8 + i), vh);
        const r = 14 + 6 * Math.sin(t * 1.6 + i);
        ctx.globalAlpha = 0.12 + 0.07 * Math.sin(t * 2 + i);
        ctx.fillStyle = '#fbbf24'; circle(ctx, px, py, Math.max(2, r)); ctx.fill();
      }
    } else if (bi === 8) {
      /* 천공 성채: 위에서 내려오는 별빛 기둥 */
      for (let i = 0; i < N(4); i++) {
        const px = x0 + wrap((hash2(i, 89) % 1000) / 1000 * vw + t * 6, vw);
        ctx.globalAlpha = 0.07 + 0.05 * Math.sin(t * 0.9 + i);
        ctx.fillStyle = '#fef9c3'; ctx.fillRect(px - 22, y0, 44, vh);
      }
    } else if (bi === 9) {
      /* 심연 요새: 아래에서 번지는 보랏빛 안개 */
      const gy = y0 + vh * 0.72 + Math.sin(t * 0.5) * 20;
      const g = ctx.createLinearGradient(0, gy, 0, gy + vh * 0.3);
      g.addColorStop(0, 'rgba(76,29,149,0)'); g.addColorStop(1, 'rgba(76,29,149,.32)');
      ctx.fillStyle = g; ctx.fillRect(x0, gy, vw, vh * 0.3);
    } else if (bi === 7) {
      const CH = ['가', '나', '별', '글', '꿈', '빛'];
      ctx.font = 'bold 18px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < N(10); i++) {
        const px = x0 + wrap((hash2(i, 29) % 1000) / 1000 * vw + Math.sin(t * 0.3 + i) * 30, vw);
        const py = y0 + wrap((hash2(i, 43) % 1000) / 1000 * vh - t * (12 + (i % 4) * 5), vh);
        ctx.globalAlpha = 0.14 + 0.10 * Math.abs(Math.sin(t * 1.1 + i));
        ctx.fillStyle = i % 2 ? '#e9d5ff' : '#ffffff';
        ctx.fillText(CH[i % CH.length], px, py);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  /* ============================================================ 소품 */
  function drawProp(ctx, p, t) {
    const s = p.seed || 0.5, sw = Math.sin(t * 1.5 + s * 20) * 2.8 + Math.sin(t * 2.9 + s * 11) * 1.2;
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
        /* 수면 반짝임 */
        for (let i = 0; i < 6; i++) { const aa = t * 0.8 + i * 1.05, rr4 = 24 + (i % 3) * 11; ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 3 + i)); starPath(ctx, Math.cos(aa) * rr4, -8 + Math.sin(aa) * rr4 * 0.3, 3.4, t + i, 0.4); ctx.fillStyle = '#ffffff'; ctx.fill(); }
        ctx.globalAlpha = 1;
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
      /* ================= 🔬 별빛 과학 연구소 소품 ================= */
      case 'serverrack': {
        ell(ctx, 0, 3, 30, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -24, -78, 48, 80, 7); fs(ctx, '#334155', 3);
        ctx.fillStyle = '#1e293b'; ctx.fillRect(-17, -68, 34, 12); ctx.fillRect(-17, -50, 34, 12); ctx.fillRect(-17, -32, 34, 12);
        for (let i = 0; i < 3; i++) {
          const on = Math.sin(t * 4 + i * 2 + s * 9) > 0;
          circle(ctx, -11, -62 + i * 18, 3.4); ctx.fillStyle = on ? '#22d3ee' : '#0e7490'; ctx.fill();
          circle(ctx, -1, -62 + i * 18, 3.4); ctx.fillStyle = on ? '#4ade80' : '#166534'; ctx.fill();
        }
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -64); ctx.lineTo(8, -54); ctx.moveTo(8, -46); ctx.lineTo(8, -36); ctx.stroke();
        break;
      }
      case 'hologram': {
        ell(ctx, 0, 4, 30, 10); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        ell(ctx, 0, 0, 24, 9); fs(ctx, '#94a3b8', 2.4);
        const hb = 1 + Math.sin(t * 3 + s * 12) * 0.08;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22; ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(22, -2); ctx.lineTo(14, -56); ctx.lineTo(-14, -56); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.translate(0, -58); ctx.scale(hb, hb);
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.4; circle(ctx, 0, 0, 16); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, 26, 8, -0.4, 0, TAU); ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2; ctx.stroke();
        circle(ctx, 0, 0, 7); ctx.fillStyle = 'rgba(103,232,249,.8)'; ctx.fill();
        for (let i = 0; i < 3; i++) { const a = t * 1.4 + i * 2.09; starPath(ctx, Math.cos(a) * 24, Math.sin(a) * 10, 4, t + i, 0.35); ctx.fillStyle = '#e0f2fe'; ctx.fill(); }
        ctx.restore();
        break;
      }
      case 'beaker': {
        ell(ctx, 0, 3, 22, 7); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10, -56); ctx.lineTo(10, -56); ctx.lineTo(10, -40); ctx.lineTo(22, -8); ctx.quadraticCurveTo(24, 0, 14, 0); ctx.lineTo(-14, 0); ctx.quadraticCurveTo(-24, 0, -22, -8); ctx.lineTo(-10, -40); ctx.closePath();
        fs(ctx, 'rgba(224,242,254,.92)', 3);
        ctx.save(); ctx.beginPath(); ctx.moveTo(-17, -18); ctx.lineTo(17, -18); ctx.lineTo(21, -7); ctx.quadraticCurveTo(22, -2, 14, -2); ctx.lineTo(-14, -2); ctx.quadraticCurveTo(-22, -2, -21, -7); ctx.closePath(); ctx.fillStyle = '#22d3ee'; ctx.fill(); ctx.restore();
        for (let i = 0; i < 3; i++) { const by = -6 - ((t * 22 + i * 22 + s * 30) % 34); const bx = Math.sin(t * 2 + i * 2) * 8; circle(ctx, bx, by, 2.6 + i * 0.5); ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 1.6; ctx.stroke(); }
        rr(ctx, -12, -62, 24, 7, 3); fs(ctx, '#cbd5e1', 2.4);
        break;
      }
      case 'teslacoil': {
        ell(ctx, 0, 3, 26, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -18, -14, 36, 14, 4); fs(ctx, '#475569', 2.6);
        for (let i = 0; i < 4; i++) { rr(ctx, -12 + i, -22 - i * 9, 24 - i * 2, 8, 4); fs(ctx, i % 2 ? '#c2842a' : '#b45309', 2.2); }
        circle(ctx, 0, -60, 12); fs(ctx, '#94a3b8', 2.6);
        const fl = 0.5 + 0.5 * Math.sin(t * 14 + s * 20);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.5 * fl;
        ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2.4;
        for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(Math.cos(a) * 16, -74 + Math.sin(a) * 6); ctx.lineTo(Math.cos(a + 0.5) * 26, -70 + Math.sin(a + 0.5) * 12); ctx.stroke(); }
        circle(ctx, 0, -72, 5 + fl * 4); ctx.fillStyle = 'rgba(103,232,249,.7)'; ctx.fill();
        ctx.restore();
        break;
      }
      case 'antenna': {
        ell(ctx, 0, 3, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -5, -52, 10, 54, 4); fs(ctx, '#64748b', 2.6);
        ctx.save(); ctx.translate(0, -56); ctx.rotate(-0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 28, 18, 0, 0, TAU); ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 2, 20, 11, 0, 0, Math.PI, true); ctx.fillStyle = '#94a3b8'; ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(16, -12); ctx.stroke();
        circle(ctx, 16, -12, 4); ctx.fillStyle = '#22d3ee'; ctx.fill();
        ctx.restore();
        const pu = 0.5 + 0.5 * Math.sin(t * 3 + s * 8);
        ctx.globalAlpha = 0.35 + 0.35 * pu; ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, -60, 22 + pu * 6, -2.3, -0.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -60, 32 + pu * 6, -2.3, -0.8); ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'dataflower': {
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + s * 16);
        ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * 0.4, -16); ctx.stroke();
        ctx.globalAlpha = 0.35 + 0.3 * pulse; circle(ctx, sw * 0.4, -20, 16); ctx.fillStyle = '#67e8f9'; ctx.fill(); ctx.globalAlpha = 1;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + t * 0.6; ctx.save(); ctx.translate(sw * 0.4 + Math.cos(a) * 7, -20 + Math.sin(a) * 7); ctx.rotate(a); rr(ctx, -4, -3, 8, 6, 2); ctx.fillStyle = '#a5f3fc'; ctx.fill(); ctx.restore(); }
        circle(ctx, sw * 0.4, -20, 4); ctx.fillStyle = '#f0fdff'; ctx.fill();
        break;
      }
      /* ================= 🏛️ 헤리티지 왕국 소품 ================= */
      case 'pagoda': {
        ell(ctx, 0, 4, 34, 11); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -28, -8, 56, 12, 3); fs(ctx, '#b09a7a', 3);
        for (let i = 0; i < 3; i++) {
          const w = 42 - i * 10, y0 = -14 - i * 26;
          rr(ctx, -w * 0.42, y0 - 16, w * 0.84, 16, 3); fs(ctx, '#e7d8c0', 2.8);
          ctx.beginPath(); ctx.moveTo(-w * 0.75, y0); ctx.lineTo(w * 0.75, y0); ctx.lineTo(w * 0.5, y0 - 8); ctx.lineTo(-w * 0.5, y0 - 8); ctx.closePath(); fs(ctx, i % 2 ? '#9f7f5a' : '#b08d63', 2.8);
        }
        rr(ctx, -2.5, -98, 5, 18, 2); fs(ctx, '#fbbf24', 2);
        circle(ctx, 0, -102, 4.5); ctx.fillStyle = '#fde047'; ctx.fill();
        break;
      }
      case 'statue': {
        ell(ctx, 0, 4, 28, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -20, -12, 40, 16, 4); fs(ctx, '#b9a58a', 3);
        rr(ctx, -12, -52, 24, 42, 8); fs(ctx, '#d4af37', 3);
        circle(ctx, 0, -62, 14); fs(ctx, '#f0c94a', 3);
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-6, -64); ctx.lineTo(-2, -61); ctx.moveTo(6, -64); ctx.lineTo(2, -61); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -59, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-12, -58); ctx.lineTo(-18, -80); ctx.lineTo(-8, -70); ctx.lineTo(0, -86); ctx.lineTo(8, -70); ctx.lineTo(18, -80); ctx.lineTo(12, -58); ctx.closePath(); fs(ctx, '#fbbf24', 2.4);
        ctx.save(); ctx.translate(-18, -36); ctx.fillStyle = '#fbbf24'; rr(ctx, -2, -20, 4, 22, 2); ctx.fill(); circle(ctx, 0, 2, 4); ctx.fill(); ctx.restore();
        break;
      }
      case 'scrollpillar': {
        ell(ctx, 0, 4, 30, 10); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -24, -10, 48, 14, 4); fs(ctx, '#c7b190', 3);
        rr(ctx, -16, -86, 32, 78, 5); fs(ctx, '#efe1cb', 3);
        ctx.strokeStyle = 'rgba(160,110,70,.55)'; ctx.lineWidth = 2.2;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-9, -74 + i * 16); ctx.quadraticCurveTo(0, -80 + i * 16, 9, -74 + i * 16); ctx.stroke(); }
        rr(ctx, -22, -98, 44, 12, 4); fs(ctx, '#d6c1a1', 3);
        rr(ctx, -20, -4, 40, 8, 3); fs(ctx, '#b9a17f', 2.4);
        break;
      }
      case 'lantern': {
        ell(ctx, 0, 3, 16, 6); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -3, -46, 6, 48, 2); fs(ctx, '#5b4636', 2.4);
        const lg2 = ctx.createRadialGradient(0, -54, 2, 0, -54, 34); lg2.addColorStop(0, 'rgba(254,240,138,.55)'); lg2.addColorStop(1, 'rgba(254,240,138,0)');
        ctx.fillStyle = lg2; circle(ctx, 0, -54, 34); ctx.fill();
        rr(ctx, -13, -66, 26, 26, 8); fs(ctx, '#dc2626', 2.8);
        rr(ctx, -10, -60, 20, 14, 5); ctx.fillStyle = '#fde68a'; ctx.fill();
        rr(ctx, -16, -70, 32, 6, 3); fs(ctx, '#fbbf24', 2.2); rr(ctx, -12, -42, 24, 5, 2); fs(ctx, '#fbbf24', 2.2);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(0, -32); ctx.stroke();
        break;
      }
      case 'banner': {
        ell(ctx, 0, 3, 14, 5); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -3, -96, 6, 98, 2); fs(ctx, '#5b4636', 2.4);
        circle(ctx, 0, -98, 5); ctx.fillStyle = '#fbbf24'; ctx.fill();
        const wv = Math.sin(t * 2 + s * 10) * 4;
        ctx.beginPath(); ctx.moveTo(3, -88); ctx.lineTo(44 + wv, -84); ctx.lineTo(52 + wv, -66); ctx.lineTo(44 + wv, -48); ctx.lineTo(3, -52); ctx.closePath(); fs(ctx, '#be123c', 2.8);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, -70); ctx.lineTo(40 + wv * 0.8, -67); ctx.stroke();
        circle(ctx, 26 + wv * 0.4, -76, 5); ctx.fillStyle = '#fde047'; ctx.fill();
        break;
      }
      case 'oldtree': {
        ell(ctx, 0, 3, 34, 11); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -10, -46, 20, 48, 6); fs(ctx, '#7c4a1e', 3);
        ctx.save(); ctx.translate(sw * 0.6, 0);
        circle(ctx, -22, -60, 24); fs(ctx, '#d97706', 3);
        circle(ctx, 22, -60, 24); fs(ctx, '#d97706', 3);
        circle(ctx, 0, -82, 30); fs(ctx, '#f59e0b', 3);
        circle(ctx, -10, -88, 11); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill();
        for (let i = 0; i < 4; i++) { circle(ctx, -20 + i * 13, -66 - (i % 2) * 14, 4.5); ctx.fillStyle = i % 2 ? '#fde68a' : '#fca5a5'; ctx.fill(); }
        ctx.restore();
        break;
      }
      /* ================= 📚 이야기 도서관 숲 소품 ================= */
      case 'bookshelf': {
        ell(ctx, 0, 3, 30, 9); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -26, -84, 52, 86, 6); fs(ctx, '#8b5e3c', 3);
        rr(ctx, -20, -76, 40, 30, 3); fs(ctx, '#6b4429', 2.4);
        rr(ctx, -20, -42, 40, 30, 3); fs(ctx, '#6b4429', 2.4);
        const bc = ['#ef4444', '#3b82f6', '#f59e0b', '#22c55e', '#a855f7', '#f97316'];
        for (let s = 0; s < 2; s++) {
          let bx = -18 + s * 2;
          for (let i = 0; i < 5; i++) {
            const w = 5 + ((i + s) % 3), h = 16 + ((i * 3 + s) % 8);
            ctx.fillStyle = bc[(i + s * 3) % bc.length];
            ctx.fillRect(bx, -46 - h + s * 34, w, h);
            bx += w + 2;
          }
        }
        break;
      }
      case 'paperlamp': {
        ell(ctx, 0, 3, 18, 6); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        rr(ctx, -3, -48, 6, 50, 2); fs(ctx, '#8b5e3c', 2.4);
        const lg = ctx.createRadialGradient(0, -56, 2, 0, -56, 36); lg.addColorStop(0, 'rgba(254,249,195,.55)'); lg.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = lg; circle(ctx, 0, -56, 36); ctx.fill();
        rr(ctx, -12, -68, 24, 24, 5); fs(ctx, '#fffbeb', 2.6);
        ctx.strokeStyle = 'rgba(180,150,90,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-12, -62); ctx.lineTo(12, -62); ctx.moveTo(-12, -56); ctx.lineTo(12, -56); ctx.stroke();
        rr(ctx, -15, -72, 30, 5, 2); fs(ctx, '#b45309', 2);
        break;
      }
      case 'inkwell': {
        ell(ctx, 0, 3, 20, 7); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        const bg2 = ctx.createLinearGradient(0, -18, 0, 0); bg2.addColorStop(0, '#64748b'); bg2.addColorStop(1, '#334155');
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(-16, -16, -8, -18); ctx.lineTo(8, -18); ctx.quadraticCurveTo(16, -16, 12, 0); ctx.closePath();
        ctx.fillStyle = bg2; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ell(ctx, -5, -11, 3.5, 4); ctx.fill();
        ell(ctx, 0, -16, 8, 3.4); fs(ctx, '#0f172a', 1.8);
        ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(3, -18); ctx.quadraticCurveTo(11, -34, 17, -44); ctx.stroke();
        ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.moveTo(17, -46); ctx.quadraticCurveTo(28, -40, 19, -34); ctx.quadraticCurveTo(20, -40, 17, -46); ctx.fill();
        break;
      }
      case 'storytree': {
        ell(ctx, 0, 3, 34, 11); ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fill();
        rr(ctx, -9, -44, 18, 46, 5); fs(ctx, '#7c4a1e', 3);
        ctx.save(); ctx.translate(sw * 0.5, 0);
        circle(ctx, -20, -58, 22); fs(ctx, '#15803d', 3);
        circle(ctx, 20, -58, 22); fs(ctx, '#15803d', 3);
        circle(ctx, 0, -78, 28); fs(ctx, '#22c55e', 3);
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + 0.5, bx = Math.cos(a) * 20, by = -62 + Math.sin(a) * 12;
          ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t + i) * 0.6);
          ctx.fillStyle = '#fffdf0'; ctx.fillRect(-6, -7, 12, 14);
          ctx.strokeStyle = 'rgba(160,140,100,.5)'; ctx.lineWidth = 1; ctx.strokeRect(-6, -7, 12, 14);
          ctx.restore();
        }
        ctx.restore();
        break;
      }
      case 'quill': {
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(4, -30 + sw, 18, -58); ctx.stroke();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(6, -28); ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(18, -58); ctx.quadraticCurveTo(30, -46, 14, -42); ctx.closePath(); ctx.fill();
        break;
      }
      case 'bookstack': {
        ell(ctx, 0, 3, 26, 9); ctx.fillStyle = 'rgba(15,23,42,.2)'; ctx.fill();
        const bc2 = ['#ef4444', '#3b82f6', '#f59e0b', '#22c55e'];
        for (let i = 0; i < 4; i++) {
          const w = 40 - i * 3, h = 11;
          rr(ctx, -w / 2 + (i % 2 ? 2 : -2), -h * (i + 1) - 2, w, h, 2.5); fs(ctx, bc2[i % bc2.length], 2.4);
          ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-w / 2 + (i % 2 ? 2 : -2) + 3, -h * (i + 1) + 2, w - 8, 2);
        }
        ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(7, -50); ctx.lineTo(0, -42); ctx.lineTo(-7, -50); ctx.closePath(); ctx.fill();
        break;
      }
      /* ================= ☁️ 낱말 구름 성 소품 ================= */
      case 'cloudtower': {
        ell(ctx, 0, 3, 30, 10); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        rr(ctx, -20, -70, 40, 72, 12); fs(ctx, '#f8fafc', 3);
        for (let i = 0; i < 3; i++) { circle(ctx, -24 + i * 22, -74, 15); fs(ctx, '#ffffff', 2.4); }
        circle(ctx, 0, -88, 18); fs(ctx, '#ffffff', 2.8);
        ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, -58); ctx.lineTo(12, -58); ctx.moveTo(-12, -44); ctx.lineTo(12, -44); ctx.stroke();
        rr(ctx, -8, -34, 16, 20, 4); ctx.fillStyle = '#ddd6fe'; ctx.fill(); ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2; ctx.stroke();
        const pu = 0.5 + 0.5 * Math.sin(t * 2 + s * 9);
        ctx.globalAlpha = 0.4 + 0.4 * pu; circle(ctx, 0, -96, 8); ctx.fillStyle = '#fde68a'; ctx.fill(); ctx.globalAlpha = 1;
        break;
      }
      case 'wordballoon': {
        const rise = Math.sin(t * 1.2 + s * 11) * 4;
        ctx.strokeStyle = 'rgba(124,58,237,.45)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -20, 0, -34); ctx.stroke();
        ctx.save(); ctx.translate(0, -44 + rise);
        const wg = ctx.createRadialGradient(-6, -6, 2, 0, 0, 24); wg.addColorStop(0, '#ffffff'); wg.addColorStop(1, s < 0.5 ? '#c4b5fd' : '#bae6fd');
        ctx.fillStyle = wg; circle(ctx, 0, 0, 20); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.stroke();
        text(ctx, ['가', '나', '글', '말'][Math.floor(s * 4) % 4], 0, 1, 17, '#4338ca', 'center', false);
        ctx.restore();
        break;
      }
      case 'hangulblock': {
        ell(ctx, 0, 3, 24, 8); ctx.fillStyle = 'rgba(15,23,42,.18)'; ctx.fill();
        rr(ctx, -20, -54, 40, 56, 8); fs(ctx, '#a78bfa', 3.2);
        rr(ctx, -14, -48, 28, 28, 5); ctx.fillStyle = '#f5f3ff'; ctx.fill();
        text(ctx, ['가', '한', '글', '말'][Math.floor(s * 4) % 4], 0, -27, 20, '#6d28d9', 'center', false);
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.stroke();
        break;
      }
      case 'starflower': {
        ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * 0.4, -16); ctx.stroke();
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + s * 14);
        ctx.globalAlpha = 0.35 + 0.3 * pulse; circle(ctx, sw * 0.4, -22, 18); ctx.fillStyle = '#ddd6fe'; ctx.fill(); ctx.globalAlpha = 1;
        starPath(ctx, sw * 0.4, -22, 9, t * 0.8 + s * 3, 0.42); ctx.fillStyle = '#fde68a'; ctx.fill();
        starPath(ctx, sw * 0.4, -22, 4.5, t * 0.8 + s * 3, 0.42); ctx.fillStyle = '#fff7ed'; ctx.fill();
        break;
      }
      case 'rainbowarc': {
        const cols = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#a78bfa'];
        for (let i = 0; i < cols.length; i++) {
          ctx.beginPath(); ctx.arc(0, 0, 74 - i * 6, Math.PI, 0); ctx.strokeStyle = cols[i]; ctx.globalAlpha = 0.55; ctx.lineWidth = 6; ctx.stroke();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'cloudpuff': {
        const bob = Math.sin(t * 0.8 + s * 8) * 5;
        ctx.save(); ctx.translate(0, -34 + bob);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = 'rgba(167,139,250,.55)'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        circle(ctx, -22, 0, 14); ctx.fill(); ctx.stroke();
        circle(ctx, 22, 0, 14); ctx.fill(); ctx.stroke();
        circle(ctx, 0, -10, 20); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0e7ff'; ctx.beginPath(); ctx.ellipse(0, 6, 30, 10, 0, 0, Math.PI); ctx.fill();
        ctx.restore();
        break;
      }
      /* v20: 천공의 별빛 성채 · 심연의 어둠 요새 소품 */
      case 'skyobelisk': {
        rr(ctx, -9, -78, 18, 78, 5); ctx.fillStyle = lg(ctx, -9, -78, 9, 0, [[0, '#fef9c3'], [1, '#f59e0b']]); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.6; ctx.stroke();
        starPath(ctx, 0, -90, 8 + Math.sin(t * 2 + s * 9) * 1.5, t * 0.8, 0.42); ctx.fillStyle = 'rgba(255,250,205,.95)'; ctx.fill();
        break;
      }
      case 'starlamp': {
        rr(ctx, -4, -64, 8, 64, 3); ctx.fillStyle = '#78350f'; ctx.fill(); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        circle(ctx, 0, -70 + Math.sin(t * 2 + s * 5) * 2, 11); ctx.fillStyle = 'rgba(254,240,138,.95)'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 0, -70, 24); ctx.fillStyle = 'rgba(253,224,71,.25)'; ctx.fill(); ctx.restore();
        break;
      }
      case 'cloudpillar': {
        for (let i = 0; i < 3; i++) { circle(ctx, 0, -24 - i * 30, 20 - i * 2); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(148,163,184,.5)'; ctx.lineWidth = 2; ctx.stroke(); }
        break;
      }
      case 'stargate': {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(253,224,71,.55)'; ctx.lineWidth = 5; ell(ctx, 0, 0, 70, 42); ctx.stroke();
        ctx.setLineDash([10, 8]); ctx.lineDashOffset = t * 24; ell(ctx, 0, 0, 52, 30); ctx.stroke(); ctx.restore();
        break;
      }
      case 'holystatue': {
        rr(ctx, -16, -70, 32, 70, 8); ctx.fillStyle = lg(ctx, -16, -70, 16, 0, [[0, '#e2e8f0'], [1, '#94a3b8']]); ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6; ctx.stroke();
        circle(ctx, 0, -82, 14); ctx.fillStyle = '#f1f5f9'; ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6; ctx.stroke();
        break;
      }
      case 'abysspillar': {
        rr(ctx, -11, -84, 22, 84, 4); ctx.fillStyle = lg(ctx, -11, -84, 11, 0, [[0, '#312e81'], [1, '#0f0a24']]); ctx.fill(); ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(167,139,250,' + (0.4 + 0.3 * Math.sin(t * 3 + s * 9)) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-4, -70); ctx.lineTo(3, -50); ctx.lineTo(-2, -30); ctx.lineTo(4, -10); ctx.stroke();
        break;
      }
      case 'voidcrystal': {
        ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(16, -34); ctx.lineTo(8, -4); ctx.lineTo(-8, -4); ctx.lineTo(-16, -34); ctx.closePath();
        ctx.fillStyle = lg(ctx, -16, -66, 16, 0, [[0, '#c4b5fd'], [0.5, '#7c3aed'], [1, '#312e81']]); ctx.fill(); ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 2.4; ctx.stroke();
        break;
      }
      case 'doomtorch': {
        rr(ctx, -4, -56, 8, 56, 3); ctx.fillStyle = '#1e1b4b'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 0, -66 + Math.sin(t * 9 + s * 7) * 2, 9); ctx.fillStyle = 'rgba(139,92,246,.95)'; ctx.fill(); circle(ctx, 0, -70, 16); ctx.fillStyle = 'rgba(124,58,237,.25)'; ctx.fill(); ctx.restore();
        break;
      }
      case 'darkthrone': {
        rr(ctx, -34, -78, 68, 48, 6); ctx.fillStyle = '#1e1b4b'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.stroke();
        rr(ctx, -34, -30, 68, 30, 6); ctx.fillStyle = '#0f172a'; ctx.fill();
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 20 - 8, -78); ctx.lineTo(i * 20, -98); ctx.lineTo(i * 20 + 8, -78); ctx.closePath(); ctx.fillStyle = '#4c1d95'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke(); }
        break;
      }
      case 'shadowvine': {
        ctx.strokeStyle = 'rgba(76,29,149,.85)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 10, 0); ctx.quadraticCurveTo(-20 + i * 12 + Math.sin(t * 1.6 + i + s * 5) * 8, -22, -4 + i * 8, -40); ctx.stroke(); }
        break;
      }
      case 'runeStone': {
        rr(ctx, -14, -34, 28, 34, 7); ctx.fillStyle = '#3b3563'; ctx.fill(); ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 2.6; ctx.stroke();
        starPath(ctx, 0, -18, 7, t * 0.6 + s * 6, 0.42); ctx.fillStyle = 'rgba(196,181,253,' + (0.55 + 0.35 * Math.sin(t * 2.4 + s * 11)) + ')'; ctx.fill();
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

  /* ============================================================ 영웅 (하이퀄 치비 렌더러 v2) */
  const SKIN_OUT = '#5b3a29';
  const NAVY_OUT = '#1e293b';
  function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]); return g; }
  function rg(ctx, x, y, r0, r1, stops) { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]); return g; }
  function starPath(ctx, x, y, r, rot, inner) {
    ctx.beginPath();
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * TAU;
      const rr2 = (i % 2) ? r * (inner || 0.42) : r;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function shadeCol(hex, f) {
    try {
      const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      r = clamp(Math.round(r * f), 0, 255); g = clamp(Math.round(g * f), 0, 255); b = clamp(Math.round(b * f), 0, 255);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    } catch (e) { return hex; }
  }

  /* v20 신규 펫 24종 아트 스펙 — 스타일(blob/beast/bird/golem/fish/serpent/spirit) + 팔레트 */
  const GEN_PET_ART = {
    chipmunk: { style: 'beast', c1: '#d97706', c2: '#fde68a', ear: 'round', tail: 'bushy' },
    tadpole: { style: 'fish', c1: '#38bdf8', c2: '#e0f2fe' },
    pebble: { style: 'golem', c1: '#94a3b8', c2: '#cbd5e1' },
    gecko: { style: 'beast', c1: '#f59e0b', c2: '#fde68a', ear: 'none', tail: 'long' },
    snowfox: { style: 'beast', c1: '#bae6fd', c2: '#ffffff', ear: 'point', tail: 'bushy' },
    bot: { style: 'golem', c1: '#22d3ee', c2: '#cffafe', antenna: true },
    hanokcat: { style: 'beast', c1: '#d97706', c2: '#fef3c7', ear: 'point', tail: 'long' },
    octopus: { style: 'blob', c1: '#4338ca', c2: '#a5b4fc', tentacles: true },
    cotton: { style: 'blob', c1: '#fbcfe8', c2: '#ffffff', fluffy: true },
    lantern: { style: 'golem', c1: '#fbbf24', c2: '#fef9c3', glow: true },
    sparrow: { style: 'bird', c1: '#38bdf8', c2: '#e0f2fe' },
    stardeer: { style: 'beast', c1: '#818cf8', c2: '#e0e7ff', antlers: true },
    lavalizard: { style: 'beast', c1: '#f97316', c2: '#fde047', ear: 'none', tail: 'flame' },
    frostpenguin: { style: 'bird', c1: '#7dd3fc', c2: '#ffffff' },
    sparkchip: { style: 'beast', c1: '#fde047', c2: '#fef9c3', ear: 'round', tail: 'bushy' },
    mooncat: { style: 'beast', c1: '#c4b5fd', c2: '#ede9fe', ear: 'point', tail: 'long', crescent: true },
    foreststag: { style: 'beast', c1: '#4ade80', c2: '#dcfce7', antlers: true },
    steamrobot: { style: 'golem', c1: '#bae6fd', c2: '#f1f5f9', antenna: true },
    skyfalcon: { style: 'bird', c1: '#fbbf24', c2: '#fef3c7', wings: true },
    abysswolf: { style: 'beast', c1: '#6366f1', c2: '#c7d2fe', ear: 'point', tail: 'bushy' },
    aurorafox: { style: 'beast', c1: '#f9a8d4', c2: '#e0f2fe', ear: 'point', tail: 'bushy' },
    guardianwyrm: { style: 'serpent', c1: '#38bdf8', c2: '#e0f2fe', wings: true },
    sunlion: { style: 'beast', c1: '#f59e0b', c2: '#fde68a', mane: true },
    voidfairy: { style: 'spirit', c1: '#7c3aed', c2: '#c4b5fd', wings: true }
  };
  function drawGenPetArt(ctx, sp, t) {
    ctx.save();
    const bob = Math.sin(t * 3.4) * 3.5;
    ctx.translate(0, bob);
    const L = 0.5 + 0.5 * Math.sin(t * 5);
    const blink = ((t * 0.7 + 0.3) % 1) > 0.9;
    const c1 = sp.c1, c2 = sp.c2 || '#ffffff';
    const eyes = (y, dx) => {
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * dx, y, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * dx, y, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * dx - 0.7, y - 0.8, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
    };
    if (sp.style === 'beast') {
      if (sp.tail === 'bushy') { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(22, 2 + Math.sin(t * 6) * 4, 19, -9 + Math.sin(t * 6) * 3); ctx.stroke(); ctx.strokeStyle = c1; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(22, 2 + Math.sin(t * 6) * 4, 19, -9 + Math.sin(t * 6) * 3); ctx.stroke(); }
      else if (sp.tail === 'long' || sp.tail === 'flame') { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 5); ctx.quadraticCurveTo(20, 8, 18, 0 + Math.sin(t * 6) * 2); ctx.stroke(); ctx.strokeStyle = sp.tail === 'flame' ? '#fde047' : c1; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(9, 5); ctx.quadraticCurveTo(20, 8, 18, 0 + Math.sin(t * 6) * 2); ctx.stroke(); if (sp.tail === 'flame') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 19, -3 + Math.sin(t * 7) * 2, 4 + L * 2); ctx.fillStyle = '#f97316'; ctx.fill(); ctx.restore(); } }
      ell(ctx, 0, 1, 12, 9.5); ctx.fillStyle = rg(ctx, -4, -4, 1, 18, [[0, c2], [1, c1]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6.5, 5); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
      if (sp.ear === 'point') { for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -5); ctx.lineTo(sx * 8.5, -18); ctx.lineTo(sx * 1.5, -9); ctx.closePath(); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke(); } }
      else if (sp.ear === 'round') { for (const sx of [-1, 1]) { circle(ctx, sx * 8, -8, 4.2); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); } }
      else if (sp.ear === 'none') { circle(ctx, 0, -8, 8.5); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke(); }
      if (sp.antlers) { ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 5, -11); ctx.lineTo(sx * 8, -22); ctx.moveTo(sx * 6.5, -16); ctx.lineTo(sx * 11, -19); ctx.moveTo(sx * 5.6, -13); ctx.lineTo(sx * 1.5, -19); ctx.stroke(); } }
      if (sp.mane) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t * 0.6; circle(ctx, Math.cos(a) * 14, -3 + Math.sin(a) * 11, 5); ctx.fillStyle = 'rgba(251,146,60,.7)'; ctx.fill(); } ctx.restore(); }
      if (sp.crescent) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, 12, -13 + Math.sin(t * 4) * 2, 4, t, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.restore(); }
      eyes(-1.5, 4.6);
      ctx.fillStyle = '#f472b6'; ell(ctx, 0, 1.6, 1.6, 1.1); ctx.fill();
    } else if (sp.style === 'blob') {
      if (sp.fluffy) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; circle(ctx, Math.cos(a) * 11, Math.sin(a) * 9 + 2, 7); ctx.fillStyle = c2; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke(); } }
      ell(ctx, 0, 2, 13, 11 + Math.sin(t * 4) * 1); ctx.fillStyle = rg(ctx, -4, -6, 1, 20, [[0, c2], [1, c1]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      if (sp.tentacles) { for (let i = -2; i <= 2; i++) { ctx.strokeStyle = c1; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(i * 4.5, 9); ctx.quadraticCurveTo(i * 6 + Math.sin(t * 4 + i) * 3, 15, i * 6.5, 19 + Math.sin(t * 5 + i) * 1.5); ctx.stroke(); } }
      eyes(-1, 4.2);
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 3.2, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (sp.style === 'bird') {
      const flap = Math.sin(t * 9) * 0.5;
      for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 9, -2); ctx.rotate(sx * (0.2 + flap * 0.5)); ell(ctx, sx * 5, 0, 8, 4.5); ctx.fillStyle = c2; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      ell(ctx, 0, 2, 10, 10); ctx.fillStyle = rg(ctx, -3, -5, 1, 16, [[0, c2], [1, c1]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      circle(ctx, 0, -7, 8); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(0, -2); ctx.lineTo(3, -6); ctx.closePath(); ctx.fillStyle = '#fbbf24'; ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.stroke();
      eyes(-8, 3.4);
      if (sp.wings) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; starPath(ctx, Math.cos(a) * 15, -8 + Math.sin(a * 1.2) * 7, 2.6, a, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); } ctx.restore(); }
    } else if (sp.style === 'golem') {
      rr(ctx, -9, -16, 7, 16, 3); fs(ctx, c2, 2.2); rr(ctx, 2, -16, 7, 16, 3); fs(ctx, c2, 2.2);
      rr(ctx, -12, -36, 24, 22, 7); fs(ctx, c1, 2.6);
      rr(ctx, -8, -46, 16, 12, 5); fs(ctx, c2, 2.4);
      for (const sx of [-1, 1]) { circle(ctx, sx * 4, -40, 2.4); ctx.fillStyle = '#0f172a'; ctx.fill(); }
      if (sp.antenna) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -54); ctx.stroke(); circle(ctx, 0, -56, 3 + L * 1.2); ctx.fillStyle = '#fde047'; ctx.fill(); }
      if (sp.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 0, -22, 14 + L * 3); ctx.fillStyle = 'rgba(253,224,71,.4)'; ctx.fill(); ctx.restore(); }
    } else if (sp.style === 'fish') {
      const sw = Math.sin(t * 5) * 2;
      ell(ctx, 0, 2, 11, 8.5); ctx.fillStyle = rg(ctx, -3, -4, 1, 16, [[0, c2], [1, c1]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-19, -2 + sw); ctx.lineTo(-19, 7 + sw); ctx.closePath(); ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -5, 6, 4, 0, 0, Math.PI); ctx.fillStyle = c2; ctx.fill();
      eyes(0, 4);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { circle(ctx, 12 + i * 4 + Math.sin(t * 3 + i) * 2, -6 - i * 5, 2.2 - i * 0.5); ctx.fillStyle = 'rgba(186,230,253,.85)'; ctx.fill(); } ctx.restore();
    } else if (sp.style === 'serpent') {
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? c1 : NAVY_OUT; ctx.lineWidth = pass ? 5.5 : 9; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) { const px = -16 + i * 3, py = 6 + Math.sin(t * 3 + i * 0.7) * 5 - i * 0.7; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke();
      }
      circle(ctx, 20, -6, 8.5); ctx.fillStyle = c2; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      eyes(-8, 3.2);
      if (sp.wings) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { const a = t * 2.4 + i * 2.8; ell(ctx, Math.cos(a) * 10, -14 + Math.sin(a) * 6, 9, 5); ctx.fillStyle = 'rgba(186,230,253,.6)'; ctx.fill(); } ctx.restore(); }
    } else {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3); circle(ctx, 0, -2, 15); ctx.fillStyle = c1; ctx.fill(); ctx.restore();
      circle(ctx, 0, -2, 9.5); ctx.fillStyle = rg(ctx, -2, -5, 1, 13, [[0, c2], [1, c1]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      eyes(-3, 3.4);
      if (sp.wings) { for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 6, -2); ctx.quadraticCurveTo(sx * 18, -14 - L * 3, sx * 18, -1); ctx.quadraticCurveTo(sx * 12, 3, sx * 6, 2); ctx.closePath(); ctx.fillStyle = 'rgba(167,139,250,.7)'; ctx.fill(); } }
      for (let i = 0; i < 3; i++) { const a = t * 2.2 + i * 2.1; circle(ctx, Math.cos(a) * 13, -6 + Math.sin(a * 1.3) * 7, 1.8); ctx.fillStyle = '#e9d5ff'; ctx.fill(); }
    }
    ctx.restore();
  }
  function drawPetArt(ctx, art, t) {
    if (GEN_PET_ART[art]) { drawGenPetArt(ctx, GEN_PET_ART[art], t); return; }
    ctx.save();
    const bob = Math.sin(t * 3.4) * 4;
    ctx.translate(0, bob);
    const L = 0.5 + 0.5 * Math.sin(t * 5);
    const blink = ((t * 0.7 + 0.3) % 1) > 0.9;
    if (art === 'cat') {
      ell(ctx, 0, 1, 12, 9.5); ctx.fillStyle = lg(ctx, -10, -8, 10, 10, [[0, '#fdba74'], [1, '#ea580c']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6.5, 5); ctx.fillStyle = 'rgba(255,247,237,.85)'; ctx.fill();
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(20, 2 + Math.sin(t * 6) * 4, 18, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(20, 2 + Math.sin(t * 6) * 4, 18, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 8, -5); ctx.lineTo(sx * 8.5, -17); ctx.lineTo(sx * 1.5, -9); ctx.closePath(); ctx.fillStyle = '#fb923c'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx * 7, -7); ctx.lineTo(sx * 7.4, -14); ctx.lineTo(sx * 3.4, -9); ctx.closePath(); ctx.fillStyle = '#fecaca'; ctx.fill();
      }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4.5, -1, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4.6, -1.5, 2.5); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4.6 - 0.9, -2.4, 1); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.fillStyle = '#f472b6'; ell(ctx, 0, 1.6, 1.7, 1.2); ctx.fill();
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-2, 3.2, 2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(2, 3.2, 2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      circle(ctx, -8.4, 1.5, 2); ctx.fillStyle = 'rgba(251,113,133,.5)'; ctx.fill(); circle(ctx, 8.4, 1.5, 2); ctx.fill();
      ell(ctx, -3.5, -6, 4, 2.2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    } else if (art === 'fairy') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7 + L * 0.25;
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 5, -3); ctx.quadraticCurveTo(sx * 20, -18 - L * 3, sx * 22, -3); ctx.quadraticCurveTo(sx * 16, 2, sx * 5, 2); ctx.closePath();
        ctx.fillStyle = 'rgba(186,230,253,.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx * 5, 2); ctx.quadraticCurveTo(sx * 16, 8, sx * 14, 13); ctx.quadraticCurveTo(sx * 8, 9, sx * 5, 5); ctx.closePath(); ctx.fillStyle = 'rgba(216,180,254,.7)'; ctx.fill();
      }
      ctx.restore();
      circle(ctx, 0, 1, 9); ctx.fillStyle = rg(ctx, -3, -3, 1, 12, [[0, '#fbcfe8'], [1, '#f472b6']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      circle(ctx, 0, -9, 8); ctx.fillStyle = rg(ctx, -2, -12, 1, 11, [[0, '#fff1f2'], [1, '#fda4af']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(-5, -22); ctx.lineTo(-2, -18.5); ctx.lineTo(0, -23); ctx.lineTo(2, -18.5); ctx.lineTo(5, -22); ctx.lineTo(6, -16); ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.2, -9.5, 1.9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.2, -9.6, 2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.2 - 0.7, -10.3, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -6.6, 1.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * 2.1; circle(ctx, Math.cos(a) * 15, -6 + Math.sin(a * 1.3) * 8, 2.2); ctx.fillStyle = '#fef08a'; ctx.fill(); }
      ctx.restore();
    } else if (art === 'dragon') {
      // 꼬리
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(7, 5); ctx.quadraticCurveTo(16, 8, 14, -2 + Math.sin(t * 5) * 2); ctx.stroke();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(7, 5); ctx.quadraticCurveTo(16, 8, 14, -2 + Math.sin(t * 5) * 2); ctx.stroke();
      // 날개
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 4, -4); ctx.quadraticCurveTo(sx * 20, -16 - Math.sin(t * 8) * 3, sx * 18, -2); ctx.quadraticCurveTo(sx * 10, -2, sx * 4, 0); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, -16, 0, 2, [[0, '#fca5a5'], [1, '#dc2626']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      }
      // 몸통
      ell(ctx, 0, 2, 10.5, 9.5); ctx.fillStyle = rg(ctx, -3, -2, 1, 14, [[0, '#f87171'], [1, '#b91c1c']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 5, 6, 5); ctx.fillStyle = 'rgba(254,226,226,.8)'; ctx.fill();
      // 머리
      circle(ctx, 0, -8, 9.5); ctx.fillStyle = rg(ctx, -3, -11, 1, 12, [[0, '#fca5a5'], [1, '#dc2626']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      // 뿔
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 5, -14); ctx.lineTo(sx * 7, -22); ctx.lineTo(sx * 1.5, -16); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -22, 0, -14, [[0, '#fef9c3'], [1, '#f59e0b']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.6, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.6, -8.2, 2.2); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, sx * 3.6, -8.2, 1.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.6 - 0.8, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      // 콧김 불꽃
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + L * 0.35;
      circle(ctx, 13, -4 + Math.sin(t * 9) * 1.4, 4 + L * 2); ctx.fillStyle = '#fbbf24'; ctx.fill();
      circle(ctx, 15 + L * 3, -7 + Math.sin(t * 9) * 1.4, 2.4); ctx.fillStyle = '#f97316'; ctx.fill();
      ctx.restore();
    } else if (art === 'unicorn') {
      // 꼬리 (무지개)
      const rc = ['#f472b6', '#fbbf24', '#4ade80', '#38bdf8'];
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rc[i]; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(8, 2); ctx.quadraticCurveTo(18, 2 + i * 2, 16 - i, 10 + Math.sin(t * 5 + i) * 2); ctx.stroke(); }
      // 몸통
      ell(ctx, 0, 2, 10, 9); ctx.fillStyle = rg(ctx, -3, -3, 1, 13, [[0, '#ffffff'], [1, '#cbd5e1']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.3; ctx.stroke();
      // 머리
      circle(ctx, 0, -8, 9); ctx.fillStyle = rg(ctx, -3, -11, 1, 12, [[0, '#ffffff'], [1, '#e2e8f0']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.3; ctx.stroke();
      // 갈기
      for (let i = 0; i < 4; i++) { circle(ctx, -5 + i * 3.4, -15.5 - (i % 2), 3.2); ctx.fillStyle = rc[i]; ctx.fill(); }
      // 뿔
      ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(1, -26); ctx.lineTo(4, -15); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -26, 0, -15, [[0, '#fef9c3'], [1, '#f59e0b']]); ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.4, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.4, -8.2, 2.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.4 - 0.7, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      circle(ctx, -6.6, -5, 1.8); ctx.fillStyle = 'rgba(251,113,133,.5)'; ctx.fill(); circle(ctx, 6.6, -5, 1.8); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      starPath(ctx, 11, -12 + Math.sin(t * 4) * 2, 3.4, t * 2, 0.4); ctx.fillStyle = '#fde047'; ctx.fill();
      ctx.restore();
    } else if (art === 'slime') {
      ell(ctx, 0, 2, 14, 11 + Math.sin(t * 4) * 1.2); ctx.fillStyle = rg(ctx, -4, -6, 1, 22, [[0, '#bbf7d0'], [0.6, '#4ade80'], [1, '#16a34a']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, -4, -3, 6, 3.4); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4.4, -0.5, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4.4, -1, 2.4); ctx.fillStyle = '#0f172a'; ctx.fill(); circle(ctx, sx * 4.4 - 0.8, -1.8, 0.9); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 3.4, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, 11, -12 + Math.sin(t * 4) * 2, 2.6, t, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.restore();
    } else if (art === 'fox') {
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(8, 4); ctx.quadraticCurveTo(20, 4 + Math.sin(t * 6) * 3, 19, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, 4); ctx.quadraticCurveTo(20, 4 + Math.sin(t * 6) * 3, 19, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 19, -10 + Math.sin(t * 6) * 3, 4 + L * 1.5); ctx.fillStyle = 'rgba(253,224,71,.8)'; ctx.fill(); ctx.restore();
      ell(ctx, 0, 1, 12, 9.5); ctx.fillStyle = lg(ctx, -10, -8, 10, 10, [[0, '#fdba74'], [1, '#ea580c']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6.5, 5); ctx.fillStyle = 'rgba(255,247,237,.85)'; ctx.fill();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -5); ctx.lineTo(sx * 8.5, -18); ctx.lineTo(sx * 1.5, -9); ctx.closePath(); ctx.fillStyle = '#fb923c'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx * 7, -7); ctx.lineTo(sx * 7.4, -15); ctx.lineTo(sx * 3.4, -9); ctx.closePath(); ctx.fillStyle = '#fef08a'; ctx.fill(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4.5, -1, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4.6, -1.5, 2.5); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4.6 - 0.9, -2.4, 1); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.fillStyle = '#1e293b'; ell(ctx, 0, 1.6, 1.7, 1.2); ctx.fill();
    } else if (art === 'cloudpup') {
      for (const c of [[-10, 0, 8], [10, 0, 8], [-5, -7, 8], [5, -7, 8], [0, -10, 9]]) { circle(ctx, c[0], c[1] + Math.sin(t * 3 + c[0]) * 0.6, c[2]); ctx.fillStyle = rg(ctx, c[0] - 2, c[1] - 4, 1, c[2] * 2, [[0, '#ffffff'], [1, '#e0f2fe']]); ctx.fill(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.stroke(); }
      ell(ctx, 0, 2, 9, 7); ctx.fillStyle = '#ffffff'; ctx.fill();
      for (const sx of [-1, 1]) { ell(ctx, sx * 10, -2, 3.4, 6.5); ctx.fillStyle = '#bae6fd'; ctx.fill(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.8; ctx.stroke(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4, -2, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4, -2.4, 2.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4 - 0.7, -3.1, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ell(ctx, 0, 0.6, 1.8, 1.3); ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-2, 2.4, 2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(2, 2.4, 2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    } else if (art === 'owl') {
      ell(ctx, 0, 2, 11, 11); ctx.fillStyle = rg(ctx, -4, -8, 1, 22, [[0, '#c4b5fd'], [1, '#6d28d9']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6, 6); ctx.fillStyle = 'rgba(237,233,254,.8)'; ctx.fill();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 7, -8); ctx.lineTo(sx * 10, -17); ctx.lineTo(sx * 2, -11); ctx.closePath(); ctx.fillStyle = '#a78bfa'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); circle(ctx, sx * 4.4, -5, 4.2); ctx.fillStyle = '#fef9c3'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke(); circle(ctx, sx * 4.4, -5, 2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4.4 - 0.7, -5.7, 0.7); ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-2.6, -2); ctx.lineTo(0, 0.8); ctx.lineTo(2.6, -2); ctx.closePath(); ctx.fillStyle = '#fbbf24'; ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = t * 2.2 + i * 2.1; starPath(ctx, Math.cos(a) * 15, -8 + Math.sin(a * 1.3) * 7, 2.4, t * 2 + i, 0.42); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.restore();
    } else if (art === 'treasurecat') {
      ell(ctx, 0, 1, 12, 9.5); ctx.fillStyle = lg(ctx, -10, -8, 10, 10, [[0, '#fef3c7'], [1, '#f59e0b']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6.5, 5); ctx.fillStyle = 'rgba(255,251,235,.9)'; ctx.fill();
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(20, 2 + Math.sin(t * 6) * 4, 18, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(9, 4); ctx.quadraticCurveTo(20, 2 + Math.sin(t * 6) * 4, 18, -8 + Math.sin(t * 6) * 3); ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -5); ctx.lineTo(sx * 8.5, -17); ctx.lineTo(sx * 1.5, -9); ctx.closePath(); ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4.5, -1, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4.6, -1.5, 2.5); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4.6 - 0.9, -2.4, 1); ctx.fillStyle = '#fff'; ctx.fill(); } }
      circle(ctx, 0, 7.6, 3.4); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, 11, -12 + Math.sin(t * 4) * 2, 3, t * 1.5, 0.42); ctx.fillStyle = '#fef9c3'; ctx.fill(); ctx.restore();
    } else if (art === 'tiger') {
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 3); ctx.quadraticCurveTo(21, 2 + Math.sin(t * 6) * 4, 18, -10); ctx.stroke();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(9, 3); ctx.quadraticCurveTo(21, 2 + Math.sin(t * 6) * 4, 18, -10); ctx.stroke();
      ell(ctx, 0, 2, 12, 10); ctx.fillStyle = lg(ctx, -10, -8, 10, 12, [[0, '#fde68a'], [1, '#f59e0b']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      for (let i = -1; i <= 1; i++) { ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(i * 6 - 3, -5); ctx.lineTo(i * 6 + 3, -5); ctx.stroke(); }
      for (const sx of [-1, 1]) { circle(ctx, sx * 8.6, -12, 4.4); ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); circle(ctx, sx * 8.6, -12, 2); ctx.fillStyle = '#fecaca'; ctx.fill(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4.4, -1, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4.4, -1.4, 2.4); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4.4 - 0.8, -2.2, 0.9); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.fillStyle = '#f472b6'; ell(ctx, 0, 2.2, 1.8, 1.3); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-8, -10); ctx.lineTo(-12, -9); ctx.lineTo(-6, -3); ctx.stroke(); ctx.restore();
    } else if (art === 'stardragon') {
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 4, -4); ctx.quadraticCurveTo(sx * 22, -18 - Math.sin(t * 8) * 3, sx * 20, -2); ctx.quadraticCurveTo(sx * 10, -2, sx * 4, 0); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -18, 0, 2, [[0, '#fef9c3'], [1, '#a855f7']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); }
      ell(ctx, 0, 2, 10.5, 9.5); ctx.fillStyle = rg(ctx, -3, -2, 1, 14, [[0, '#c4b5fd'], [1, '#5b21b6']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 5, 6, 5); ctx.fillStyle = 'rgba(254,249,195,.85)'; ctx.fill();
      circle(ctx, 0, -8, 9.5); ctx.fillStyle = rg(ctx, -3, -11, 1, 12, [[0, '#ede9fe'], [1, '#7c3aed']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 5, -14); ctx.lineTo(sx * 7, -23); ctx.lineTo(sx * 1.5, -16); ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.stroke(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.6, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.6, -8.2, 2.2); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, sx * 3.6, -8.2, 1.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.6 - 0.8, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = t * 2.6 + i * 2.1; starPath(ctx, Math.cos(a) * 14, -8 + Math.sin(a * 1.2) * 8, 2.4, t + i, 0.42); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.restore();
    } else if (art === 'phoenix') {
      for (const sx of [-1, 1]) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath(); ctx.moveTo(sx * 4, -2); ctx.quadraticCurveTo(sx * 24, -26 - L * 4, sx * 30, -6); ctx.quadraticCurveTo(sx * 20, -2, sx * 10, 4); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, -24, sx * 28, 2, [[0, '#fef08a'], [0.5, '#fb923c'], [1, 'rgba(220,38,38,.7)']]); ctx.fill();
        ctx.restore();
      }
      ell(ctx, 0, 2, 9.5, 9); ctx.fillStyle = rg(ctx, -3, -4, 1, 14, [[0, '#fef08a'], [0.6, '#fb923c'], [1, '#dc2626']]); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.2; ctx.stroke();
      circle(ctx, 0, -9, 8); ctx.fillStyle = rg(ctx, -2, -12, 1, 11, [[0, '#fff7ed'], [1, '#fb923c']]); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(0, -25 - Math.sin(t * 6) * 1.5); ctx.lineTo(2, -16); ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill();
      if (blink) { ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.2, -9, 1.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.2, -9.2, 2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.2 - 0.7, -10, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { circle(ctx, 12 + i * 4, -8 - i * 5 + Math.sin(t * 8 + i) * 2, 3.4 - i * 0.6); ctx.fillStyle = i % 2 ? '#fde047' : '#fb923c'; ctx.fill(); }
      ctx.restore();
    } else if (art === 'bunny') {
      /* 아기 토끼 콩이 */
      for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 4.5, -14); ctx.rotate(sx * 0.18 + Math.sin(t * 3 + sx) * 0.05); ell(ctx, 0, -9, 3.6, 10.5); ctx.fillStyle = '#fff7fb'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); ell(ctx, 0, -8, 1.7, 7); ctx.fillStyle = '#f9a8d4'; ctx.fill(); ctx.restore(); }
      ell(ctx, 0, 2, 11, 10); ctx.fillStyle = rg(ctx, -3, -6, 1, 18, [[0, '#ffffff'], [1, '#fbcfe8']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      circle(ctx, 0, -8, 9.5); ctx.fillStyle = rg(ctx, -3, -11, 1, 12, [[0, '#ffffff'], [1, '#fbcfe8']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.6, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.6, -8.2, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.6 - 0.8, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ell(ctx, 0, -5.6, 1.5, 1.1); ctx.fillStyle = '#f472b6'; ctx.fill();
      circle(ctx, -6.8, -5.4, 1.7); ctx.fillStyle = 'rgba(251,113,133,.45)'; ctx.fill(); circle(ctx, 6.8, -5.4, 1.7); ctx.fill();
      circle(ctx, 9.5, 4, 3.4); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (art === 'penguin') {
      /* 펭귄 기사 펭펭 */
      ell(ctx, 0, 2, 11.5, 11); ctx.fillStyle = lg(ctx, -8, -8, 8, 12, [[0, '#60a5fa'], [1, '#1d4ed8']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 3, 7, 8); ctx.fillStyle = '#f8fafc'; ctx.fill();
      for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 11, 0); ctx.rotate(sx * (0.25 + Math.sin(t * 6) * 0.12)); ell(ctx, sx * 4, 2, 4.4, 7.5); ctx.fillStyle = '#1d4ed8'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      circle(ctx, 0, -9, 8.8); ctx.fillStyle = lg(ctx, -3, -13, 3, -4, [[0, '#60a5fa'], [1, '#1e40af']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, -6.4, 5.4, 4); ctx.fillStyle = '#f8fafc'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-2.6, -6); ctx.lineTo(0, -3.4); ctx.lineTo(2.6, -6); ctx.closePath(); ctx.fillStyle = '#fb923c'; ctx.fill(); ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.2; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.2, -9, 1.9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.2, -9.2, 2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.2 - 0.7, -9.9, 0.7); ctx.fillStyle = '#fff'; ctx.fill(); } }
      /* 얼음 방패 조각 */
      ctx.save(); ctx.translate(-12, -4); starPath(ctx, 0, 0, 6.5, t * 0.6, 0.45); ctx.fillStyle = 'rgba(186,230,253,.9)'; ctx.fill(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    } else if (art === 'turtle') {
      /* 거북 마법사 꼬북 */
      ell(ctx, 0, 3, 14, 10); ctx.fillStyle = rg(ctx, -4, -4, 1, 20, [[0, '#6ee7b7'], [1, '#047857']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(6,78,59,.6)'; ctx.lineWidth = 1.6; for (const p of [[-6, 1], [0, -1], [6, 1], [-3, 6], [3, 6]]) { ctx.beginPath(); ctx.arc(p[0], p[1] + 3, 4.2, 0, TAU); ctx.stroke(); }
      circle(ctx, 11, 3, 5.6); ctx.fillStyle = '#86efac'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(12.5, 1.6, 1.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      else { circle(ctx, 13, 1.6, 1.9); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, 12.4, 1, 0.7); ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(0, -19); ctx.lineTo(4, -7); ctx.closePath(); ctx.fillStyle = '#34d399'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, 0, -20, 4 + L * 2); ctx.fillStyle = 'rgba(110,231,183,.85)'; ctx.fill(); ctx.restore();
    } else if (art === 'jelly') {
      /* 해파리 루나 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 + L * 0.2;
      circle(ctx, 0, -6, 22); ctx.fillStyle = 'rgba(196,181,253,.35)'; ctx.fill(); ctx.restore();
      for (let i = 0; i < 5; i++) { const tx = -8 + i * 4; ctx.strokeStyle = i % 2 ? '#c4b5fd' : '#e9d5ff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, 1); ctx.quadraticCurveTo(tx + Math.sin(t * 4 + i) * 4, 7, tx + Math.sin(t * 4 + i + 1) * 3, 13); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, -5, 11, 10, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = rg(ctx, -4, -14, 1, 20, [[0, '#ede9fe'], [1, '#a78bfa']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.6, -6, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.6, -6.4, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.6 - 0.8, -7.2, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -3.6, 1.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; starPath(ctx, Math.cos(a) * 16, -10 + Math.sin(a * 1.3) * 9, 2.4, a, 0.42); ctx.fillStyle = '#fde047'; ctx.fill(); } ctx.restore();
    } else if (art === 'ghostcat') {
      /* 유령 고양이 보보 */
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -6); ctx.lineTo(sx * 8.5, -17); ctx.lineTo(sx * 1.5, -10); ctx.closePath(); ctx.fillStyle = '#c7d2fe'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, -4, 10, Math.PI, 0); ctx.lineTo(10, 8);
      for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(8 - i * 5, 13 + Math.sin(t * 5 + i) * 2, 5 - i * 5, 8);
      ctx.lineTo(-10, 8); ctx.closePath();
      ctx.fillStyle = rg(ctx, -3, -12, 1, 22, [[0, '#e0e7ff'], [0.6, '#a5b4fc'], [1, 'rgba(165,180,252,.55)']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.8, -5, 2.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.8, -5.2, 2.4); ctx.fillStyle = '#312e81'; ctx.fill(); circle(ctx, sx * 3.8 - 0.8, -6, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -2, 1.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { const a = t * 2.4 + i * 3.1; starPath(ctx, Math.cos(a) * 15, -8 + Math.sin(a * 1.2) * 8, 2.2, a, 0.42); ctx.fillStyle = '#e9d5ff'; ctx.fill(); } ctx.restore();
    } else if (art === 'bear') {
      /* 작은 곰 곰순이 */
      for (const sx of [-1, 1]) { circle(ctx, sx * 8, -14, 4.2); ctx.fillStyle = '#b45309'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); circle(ctx, sx * 8, -14, 2); ctx.fillStyle = '#fcd34d'; ctx.fill(); }
      ell(ctx, 0, 2, 11.5, 10.5); ctx.fillStyle = lg(ctx, -8, -8, 8, 12, [[0, '#fbbf24'], [1, '#b45309']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 4, 6.5, 6); ctx.fillStyle = 'rgba(254,243,199,.85)'; ctx.fill();
      circle(ctx, 0, -7, 9); ctx.fillStyle = lg(ctx, -3, -11, 3, -3, [[0, '#fcd34d'], [1, '#b45309']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, -5, 4.4, 3.4); ctx.fillStyle = '#fef3c7'; ctx.fill();
      ell(ctx, 0, -6.2, 1.7, 1.2); ctx.fillStyle = '#1e293b'; ctx.fill();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 4, -9, 1.9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 4, -9.2, 2.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 4 - 0.7, -10, 0.7); ctx.fillStyle = '#fff'; ctx.fill(); } }
      /* 꿀단지 */
      rr(ctx, 8, 6, 9, 8, 3); ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (art === 'moonrabbit') {
      /* 달빛 토끼 세레나 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75;
      circle(ctx, 0, -10, 24); ctx.fillStyle = rg(ctx, -4, -14, 2, 28, [[0, 'rgba(253,224,71,.5)'], [1, 'rgba(253,224,71,0)']]); ctx.fill(); ctx.restore();
      for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 5, -15); ctx.rotate(sx * 0.22 + Math.sin(t * 2.5 + sx) * 0.06); ell(ctx, 0, -11, 4, 12); ctx.fillStyle = lg(ctx, 0, -22, 0, 0, [[0, '#fef9c3'], [1, '#c4b5fd']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      ell(ctx, 0, 2, 11, 10); ctx.fillStyle = rg(ctx, -3, -6, 1, 18, [[0, '#ffffff'], [1, '#c4b5fd']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      circle(ctx, 0, -8, 9.5); ctx.fillStyle = rg(ctx, -3, -11, 1, 12, [[0, '#ffffff'], [1, '#c4b5fd']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.6, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.6, -8.2, 2.3); ctx.fillStyle = '#4c1d95'; ctx.fill(); circle(ctx, sx * 3.6 - 0.8, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      /* 이마의 초승달 */
      ctx.beginPath(); ctx.arc(0, -14, 3.2, 0.3, Math.PI * 1.7); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const a = t * 1.8 + i * 1.57; starPath(ctx, Math.cos(a) * 18, -10 + Math.sin(a * 1.2) * 10, 2.6, a, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); } ctx.restore();
    } else if (art === 'whale') {
      /* 구름 고래 몽글이 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8;
      for (let i = 0; i < 3; i++) { circle(ctx, -2 + i * 3, -22 - ((t * 8 + i * 5) % 14), 3.4 - i * 0.7); ctx.fillStyle = 'rgba(224,242,254,.85)'; ctx.fill(); }
      ctx.restore();
      ell(ctx, 0, 3, 15, 11); ctx.fillStyle = lg(ctx, -10, -8, 10, 12, [[0, '#bae6fd'], [0.6, '#60a5fa'], [1, '#3b82f6']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 7, 10, 5); ctx.fillStyle = 'rgba(240,249,255,.85)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(12, 2); ctx.quadraticCurveTo(22, -2 + Math.sin(t * 4) * 3, 20, 8); ctx.quadraticCurveTo(16, 5, 12, 6); ctx.closePath(); ctx.fillStyle = '#60a5fa'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-5, -1, 2.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      else { circle(ctx, -5, -1.4, 2.3); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, -5.8, -2.2, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(-8, 3, 2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      circle(ctx, -10, 1.6, 1.6); ctx.fillStyle = 'rgba(251,113,133,.5)'; ctx.fill();
    } else if (art === 'astraldragon') {
      /* 태초의 별룡 아스트라 (신화) */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + L * 0.2;
      circle(ctx, 0, -6, 30); ctx.fillStyle = rg(ctx, -4, -12, 2, 34, [[0, 'rgba(255,95,162,.55)'], [0.6, 'rgba(168,85,247,.28)'], [1, 'rgba(168,85,247,0)']]); ctx.fill(); ctx.restore();
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 4, -4); ctx.quadraticCurveTo(sx * 26, -22 - Math.sin(t * 7) * 4, sx * 25, -1); ctx.quadraticCurveTo(sx * 13, -2, sx * 4, 0); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, -22, 0, 2, [[0, '#fdf2f8'], [0.5, '#f472b6'], [1, '#7c3aed']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      }
      ell(ctx, 0, 2, 11, 10); ctx.fillStyle = rg(ctx, -3, -2, 1, 16, [[0, '#fbcfe8'], [0.6, '#c084fc'], [1, '#6d28d9']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ell(ctx, 0, 5, 6, 5); ctx.fillStyle = 'rgba(253,242,248,.85)'; ctx.fill();
      circle(ctx, 0, -8, 9.8); ctx.fillStyle = rg(ctx, -3, -11, 1, 13, [[0, '#ffffff'], [0.5, '#f9a8d4'], [1, '#9333ea']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 5, -14); ctx.lineTo(sx * 8, -25); ctx.lineTo(sx * 1.5, -17); ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.stroke(); }
      if (blink) { ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.8, -8, 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
      else { for (const sx of [-1, 1]) { circle(ctx, sx * 3.8, -8.2, 2.3); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, sx * 3.8, -8.2, 1.1); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, sx * 3.8 - 0.8, -9, 0.8); ctx.fillStyle = '#fff'; ctx.fill(); } }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) { const a = t * 2.4 + i * 1.26; starPath(ctx, Math.cos(a) * 17, -10 + Math.sin(a * 1.2) * 10, 2.8, t + i, 0.42); ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
  }

  /* v18: 영웅 레벨 오라 스프라이트 캐시 (blue Lv.10 / purple Lv.20 / gold Lv.35) */
  const heroRingCache = {};
  function getHeroRing(kind) {
    if (heroRingCache[kind]) return heroRingCache[kind];
    const c = document.createElement('canvas'); c.width = 140; c.height = 140;
    const g = c.getContext('2d'); g.translate(70, 70);
    const col = kind === 'gold' ? '#fde047' : kind === 'purple' ? '#c084fc' : '#38bdf8';
    const starCol = kind === 'gold' ? '#fef08a' : kind === 'purple' ? '#e9d5ff' : '#bae6fd';
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = col; g.lineWidth = 3.2; g.globalAlpha = 0.85; g.beginPath(); g.arc(0, 0, 60, 0, TAU); g.stroke();
    g.setLineDash([9, 7]); g.globalAlpha = 0.65; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.stroke(); g.setLineDash([]);
    if (kind !== 'blue') { g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeStyle = '#fde047'; g.beginPath(); g.arc(0, 0, 69, 0, TAU); g.stroke(); }
    const an = kind === 'gold' ? 8 : kind === 'purple' ? 6 : 4;
    g.globalAlpha = 1;
    for (let i = 0; i < an; i++) {
      const a = i * (TAU / an);
      starPath(g, Math.cos(a) * 60, Math.sin(a) * 60, 5.4 + (i % 2) * 2, a, 0.42);
      g.fillStyle = i % 2 ? col : starCol; g.fill();
    }
    heroRingCache[kind] = c;
    return c;
  }
  const heroGlowCache = {};
  function getHeroGlow(kind) {
    if (heroGlowCache[kind]) return heroGlowCache[kind];
    const c = document.createElement('canvas'); c.width = 140; c.height = 140;
    const g = c.getContext('2d'); g.translate(70, 70);
    const acol = kind === 'gold' ? 'rgba(253,224,71,' : kind === 'purple' ? 'rgba(192,132,252,' : 'rgba(56,189,248,';
    const gr = g.createRadialGradient(0, 0, 5, 0, 0, 66);
    gr.addColorStop(0, acol + '0.85)'); gr.addColorStop(0.45, acol + '0.32)'); gr.addColorStop(1, acol + '0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill();
    heroGlowCache[kind] = c;
    return c;
  }

  function drawHeroFigure(ctx, x, y, o) {
    const cls = D.CLASSES[o.cls] || D.CLASSES.knight;
    const eq = o.eq || {};
    const sc = o.scale || 1, t = o.t || 0;
    const seed = o.seed !== undefined ? o.seed : 0.37;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    const face = o.face === undefined ? -Math.PI / 2 : o.face;
    const flip = Math.cos(face) < 0 ? -1 : 1;
    /* 그림자 (부드러운 타원 접지 그림자) */
    softShadow(ctx, 0, 3, 32, 11, 0.55);
    if (o.alive === false) {
      ctx.globalAlpha *= 0.55;
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(-20, -6); ctx.quadraticCurveTo(-24, -40, 0, -44); ctx.quadraticCurveTo(24, -40, 20, -6); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '💫', 0, -30, 26, '#fff', 'center', false);
      ctx.restore();
      return;
    }
    /* 미세한 스쿼시&스트레치 (이동·대시에 따라 몸이 살짝 늘고 줄어듦) */
    if (o.sx !== undefined || o.sy !== undefined) ctx.scale(o.sx || 1, o.sy || 1);
    const lvH = Math.max(1, Number(o.level) || 1);
    const runH = o.run || 0;
    /* ---------- v18: 레벨 오라 (Lv.10 / Lv.20 / Lv.35) — 캐시 스프라이트로 가볍게 ---------- */
    if (lvH >= 10) {
      const kind = lvH >= 35 ? 'gold' : lvH >= 20 ? 'purple' : 'blue';
      const ar = 40 + (lvH >= 20 ? 8 : 0) + (lvH >= 35 ? 8 : 0) + Math.sin(t * 2.4 + seed * 5) * 2;
      const spr = getHeroRing(kind);
      ctx.save();
      ctx.translate(0, 2); ctx.scale(1, 0.42); ctx.rotate(t * 0.55 + seed * 6);
      ctx.globalAlpha = 0.7;
      const scR = ar / 60;
      ctx.drawImage(spr, -scR * 70, -scR * 70, scR * 140, scR * 140);
      ctx.restore();
      if (o.active !== false) {
        const gs = getHeroGlow(kind);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 + 0.12 * Math.sin(t * 3 + seed * 4);
        ctx.drawImage(gs, -70, -38 - 70, 140, 140);
        ctx.restore();
      }
      if (lvH >= 20 && o.active && M4 && M4.world && M4.particles && M4.particles.length < 200 && Math.random() < 0.10) {
        M4.particles.push({ x: x + (Math.random() - 0.5) * 44, y: y - 6, vx: (Math.random() - 0.5) * 16, vy: -40 - Math.random() * 30, life: 0, max: 0.6, size: 4, color: lvH >= 35 ? '#fef08a' : '#e9d5ff', grav: -30, shape: 'star' });
      }
    }
    const _cIt = D.COSMETICS.color.find(i => i.id === eq.color) || {};
    const _rb = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
    const col = _cIt.art === 'rainbow' ? _rb[Math.floor(t * 3) % _rb.length] : (_cIt.hex || cls.color);
    const colDark = shadeCol(col, 0.62), colLight = 'rgba(255,255,255,.28)';
    const cape = D.COSMETICS.cape.find(i => i.id === eq.cape) || {};
    const capeArt = cape.art || 'none';
    const atk = o.attack || 0;
    const moving = !!o.moving;
    const hurt = !!o.hurt || (o.flash || 0) > 0.05;
    const walkPh = o.walk || 0;
    const bob = moving ? Math.abs(Math.sin(walkPh * 10)) * 4.5 : Math.sin(t * 2.4) * 1.4;
    const swing = moving ? Math.sin(walkPh * 10) : 0;
    const blink = ((t * 0.85 + seed * 3.1) % 1) > 0.93;
    const lunge = atk > 0 ? Math.sin(atk * Math.PI) * 4 : 0;

    ctx.save();
    ctx.scale(flip, 1);
    ctx.translate(0, -bob);
    /* v18: 이동 방향으로 몸을 살짝 기울이는 달리기 리버 */
    if (o.tilt) ctx.rotate(o.tilt);
    const atkK = (atk > 0 && atk < 0.4) ? (1 - atk / 0.4) : 0;
    if (atkK > 0) ctx.scale(1 + 0.05 * atkK, 1 - 0.04 * atkK);

    /* ---------- 오라(뒤) ---------- */
    if (capeArt === 'staraura' || capeArt === 'fireaura') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = rg(ctx, 0, -36, 4, 66, [[0, capeArt === 'staraura' ? 'rgba(192,132,252,.55)' : 'rgba(251,146,60,.6)'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillStyle = g; circle(ctx, 0, -36, 64 + Math.sin(t * 5) * 4); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = t * 2.2 + i * 1.05; const rr2 = 40 + Math.sin(t * 3 + i) * 4;
        starPath(ctx, Math.cos(a) * rr2, -38 + Math.sin(a * 1.3) * 26, 3.4 + (i % 2), a, 0.4);
        ctx.fillStyle = capeArt === 'staraura' ? (i % 2 ? '#fde047' : '#e9d5ff') : (i % 2 ? '#fdba74' : '#fde047'); ctx.fill();
      }
      ctx.restore();
    }
    /* ---------- 망토 · 날개 (뒤) ---------- */
    if (capeArt === 'basic' || capeArt === 'wind' || capeArt === 'dragonwing') {
      const cc = cape.color || '#ef4444';
      const wave = Math.sin(t * (6 + runH * 5) + (moving ? swing * 2 : 0)) * (4 + runH * 5) + swing * 5 + runH * 6;
      if (capeArt === 'dragonwing') {
        for (const sx of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(sx * 8, -48);
          ctx.quadraticCurveTo(sx * 40, -76 + wave, sx * 58, -40 + wave);
          ctx.quadraticCurveTo(sx * 44, -46, sx * 40, -32 + wave * 0.4);
          ctx.quadraticCurveTo(sx * 30, -40, sx * 24, -26);
          ctx.quadraticCurveTo(sx * 16, -38, sx * 9, -30);
          ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -70, 0, -24, [[0, '#8b5cf6'], [0.6, cc], [1, '#312e81']]); ctx.fill();
          ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.strokeStyle = 'rgba(196,181,253,.75)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(sx * 12, -48); ctx.lineTo(sx * 50, -42 + wave); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx * 12, -42); ctx.lineTo(sx * 38, -34 + wave * 0.5); ctx.stroke();
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
        circle(ctx, 0, -42, 46); ctx.fillStyle = 'rgba(139,92,246,.35)'; ctx.fill(); ctx.restore();
      } else if (capeArt === 'wind') {
        ctx.beginPath(); ctx.moveTo(-13, -50); ctx.quadraticCurveTo(-34 - wave, -42, -44 - wave * 1.4, -16 + wave * 0.5); ctx.quadraticCurveTo(-26, -22, -18, -20); ctx.lineTo(-8, -44); ctx.closePath();
        ctx.fillStyle = lg(ctx, -44, -50, -8, -18, [[0, 'rgba(186,230,253,.9)'], [1, cc]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-12, -44); ctx.quadraticCurveTo(-28 - wave, -28, -36 - wave * 1.2, -4 + wave * 0.4); ctx.quadraticCurveTo(-20, -10, -12, -16); ctx.closePath();
        ctx.fillStyle = 'rgba(125,211,252,.75)'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-17, -48); ctx.lineTo(17, -48); ctx.quadraticCurveTo(22 + wave, -26, 15 + wave * 1.6, -7); ctx.lineTo(-15 + wave * 1.6, -7); ctx.quadraticCurveTo(-22 + wave, -26, -17, -48); ctx.closePath();
        ctx.fillStyle = lg(ctx, 0, -48, 0, -7, [[0, cc], [1, shadeCol(cc, 0.55)]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -42); ctx.quadraticCurveTo(-14 + wave * 0.5, -24, -10 + wave, -12); ctx.stroke();
      }
    }

    if (capeArt === 'rainbowcape' || capeArt === 'thundercape' || capeArt === 'galaxycape' || capeArt === 'phoenixcape') {
      const wave2 = Math.sin(t * (6 + runH * 5) + (moving ? swing * 2 : 0)) * (4 + runH * 5) + swing * 5 + runH * 6;
      ctx.beginPath(); ctx.moveTo(-18, -48); ctx.lineTo(18, -48); ctx.quadraticCurveTo(23 + wave2, -26, 16 + wave2 * 1.6, -5); ctx.lineTo(-16 + wave2 * 1.6, -5); ctx.quadraticCurveTo(-23 + wave2, -26, -18, -48); ctx.closePath();
      if (capeArt === 'rainbowcape') {
        const rcs = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
        ctx.save(); ctx.clip();
        for (let i = 0; i < 6; i++) { ctx.fillStyle = rcs[i]; ctx.globalAlpha = 0.88; ctx.fillRect(-24 + i * 8, -50, 8, 50); }
        ctx.restore(); ctx.globalAlpha = 1; ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.5; ctx.stroke();
      } else if (capeArt === 'thundercape') {
        ctx.fillStyle = lg(ctx, 0, -48, 0, -5, [[0, '#fef08a'], [0.5, cape.color || '#fde047'], [1, '#92400e']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-6, -42); ctx.lineTo(3, -30); ctx.lineTo(-3, -29); ctx.lineTo(6, -14); ctx.stroke();
        ctx.restore();
      } else if (capeArt === 'galaxycape') {
        ctx.fillStyle = lg(ctx, 0, -48, 0, -5, [[0, '#4338ca'], [0.55, '#6d28d9'], [1, '#1e1b4b']]); ctx.fill(); ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 9; i++) { const sx2 = -15 + (i * 4.1) % 30, sy2 = -44 + (i * 9.3) % 36; circle(ctx, sx2 + Math.sin(t * 2 + i) * 1.6, sy2, 1.4 + (i % 2)); ctx.fillStyle = i % 3 ? '#a5f3fc' : '#fde047'; ctx.fill(); }
        ctx.restore();
      } else {
        ctx.fillStyle = lg(ctx, 0, -50, 0, -4, [[0, '#fef08a'], [0.4, '#fb923c'], [1, '#b91c1c']]); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) { const fx = -14 + i * 7, fh = 10 + Math.sin(t * 8 + i * 1.3) * 4; ctx.beginPath(); ctx.moveTo(fx - 4, -5); ctx.quadraticCurveTo(fx + Math.sin(t * 6 + i) * 4, -5 - fh, fx + 4, -5); ctx.closePath(); ctx.fillStyle = i % 2 ? 'rgba(253,224,71,.85)' : 'rgba(251,146,60,.85)'; ctx.fill(); }
        ctx.restore();
      }
    }

    /* ---------- 오라 (새 꾸미기 슬롯) ---------- */
    const auraIt = (D.COSMETICS.aura || []).find(i => i.id === eq.aura) || {};
    const auraArt = auraIt.art || 'none';
    if (auraArt !== 'none') {
      const ac = auraIt.color || '#4ade80';
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ga = rg(ctx, 0, -38, 6, 60, [[0, ac + 'cc'], [0.55, ac + '44'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillStyle = ga; circle(ctx, 0, -38, 56 + Math.sin(t * 4) * 5); ctx.fill();
      if (auraArt === 'rainbow') {
        const cols = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
        for (let i = 0; i < cols.length; i++) {
          ctx.globalAlpha = 0.42; ctx.strokeStyle = cols[i]; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, -40, 34 + i * 3.4 + Math.sin(t * 3 + i) * 2, t * 1.2 + i * 0.4, t * 1.2 + i * 0.4 + 4.4); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else {
        for (let i = 0; i < 8; i++) {
          const a = t * 2 + i * 0.9, rr2 = 30 + Math.sin(t * 2.6 + i) * 6;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 3 + i);
          if (auraArt === 'flame' || auraArt === 'lava') {
            ctx.fillStyle = i % 2 ? '#fdba74' : (auraArt === 'lava' ? '#f87171' : '#fde047');
            ell(ctx, Math.cos(a) * rr2 * 0.7, -28 + Math.sin(a) * 18 - (i % 3) * 6, 4, 7); ctx.fill();
          } else if (auraArt === 'star') {
            starPath(ctx, Math.cos(a) * rr2, -34 + Math.sin(a * 1.3) * 22, 3 + (i % 2), t * 2 + i, 0.42); ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill();
          } else if (auraArt === 'ocean') {
            ctx.strokeStyle = i % 2 ? ac : '#ffffff'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(Math.cos(a) * rr2, -28 + Math.sin(a * 1.2) * 20, 4 + (i % 3) * 2.4, 0, TAU); ctx.stroke();
          } else {
            ctx.fillStyle = i % 2 ? ac : '#ffffff';
            circle(ctx, Math.cos(a) * rr2, -34 + Math.sin(a * 1.3) * 22, 2.6 + (i % 2)); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        if (auraArt === 'gold') {
          ctx.globalAlpha = 0.55; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, -40, 42 + Math.sin(t * 3) * 3, 0, TAU); ctx.stroke();
          ctx.globalAlpha = 0.3; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, -40, 50 - Math.sin(t * 2) * 2, t, t + 2.4); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }
    /* ---------- 날개 (뒤) ---------- */
    const wingIt = (D.COSMETICS.wings || []).find(i => i.id === eq.wings) || {};
    const wingArt = wingIt.art || 'none';
    if (wingArt !== 'none') {
      const wc = wingIt.color || '#e0f2fe';
      const flapW = Math.sin(t * (moving ? 9 : 4)) * 6;
      for (const sx of [-1, 1]) {
        ctx.save(); ctx.translate(sx * 10, -46);
        if (wingArt === 'butterfly') {
          ctx.rotate(sx * (0.25 + flapW * 0.02));
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sx * 30, -34 - flapW, sx * 44, -4); ctx.quadraticCurveTo(sx * 30, 8, 0, 4); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -20, sx * 40, 0, [[0, '#fdf2f8'], [1, wc]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(sx * 24, 6 + flapW * 0.4, sx * 32, 22); ctx.quadraticCurveTo(sx * 16, 16, 0, 8); ctx.closePath();
          ctx.fillStyle = shadeCol(wc, 0.9); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke();
        } else if (wingArt === 'angel') {
          ctx.rotate(sx * (0.18 + flapW * 0.015));
          ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(sx * 34, -30 - flapW, sx * 52, -2);
          for (let i = 0; i < 3; i++) ctx.quadraticCurveTo(sx * (40 - i * 9), 6 + i * 4, sx * (34 - i * 10), 14 + i * 3);
          ctx.quadraticCurveTo(sx * 14, 12, 0, 6); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -24, sx * 50, 4, [[0, '#ffffff'], [1, wc]]); ctx.fill(); ctx.strokeStyle = 'rgba(148,163,184,.85)'; ctx.lineWidth = 2; ctx.stroke();
        } else if (wingArt === 'firewing') {
          ctx.rotate(sx * (0.2 + flapW * 0.02));
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(sx * 30, -40 - flapW, sx * 56, -4); ctx.quadraticCurveTo(sx * 34, 0, sx * 22, 18); ctx.quadraticCurveTo(sx * 12, 8, 0, 8); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -30, sx * 54, 10, [[0, '#fef08a'], [0.5, '#fb923c'], [1, 'rgba(220,38,38,.65)']]); ctx.fill();
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
          for (let i = 0; i < 4; i++) { const fx = sx * (14 + i * 10), fh = 10 + Math.sin(t * 9 + i) * 4; ell(ctx, fx, -14 - i * 2 - fh * 0.4, 3.4, fh * 0.8); ctx.fillStyle = i % 2 ? '#fde047' : '#fb923c'; ctx.fill(); }
          ctx.restore();
        } else if (wingArt === 'icewing') {
          ctx.rotate(sx * (0.2 + flapW * 0.015));
          ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(sx * 26, -24 - flapW * 0.6); ctx.lineTo(sx * 52, -6); ctx.lineTo(sx * 32, 2); ctx.lineTo(sx * 40, 18); ctx.lineTo(sx * 18, 10); ctx.lineTo(0, 10); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -24, sx * 50, 12, [[0, '#ffffff'], [0.5, '#bae6fd'], [1, '#38bdf8']]); ctx.fill(); ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 2; ctx.stroke();
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, sx * 26, -12, 3.4, t, 0.45); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
        } else if (wingArt === 'rainbowwing') {
          ctx.rotate(sx * (0.22 + flapW * 0.018));
          const rw = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
          for (let i = 0; i < 6; i++) {
            ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(sx * (24 + i * 5), -34 - flapW + i * 4, sx * (54 - i * 3), -2 + i * 4); ctx.quadraticCurveTo(sx * 30, 6 + i * 2, sx * 8, 8 + i * 1.4); ctx.closePath();
            ctx.fillStyle = rw[i]; ctx.globalAlpha = 0.8; ctx.fill(); ctx.globalAlpha = 1;
          }
          ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(sx * 34, -26 - flapW, sx * 52, 4); ctx.stroke();
        } else if (wingArt === 'goldwing') {
          ctx.rotate(sx * (0.2 + flapW * 0.02));
          ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(sx * 36, -42 - flapW, sx * 58, -8);
          for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(sx * (44 - i * 8), 4 + i * 4, sx * (36 - i * 8), 14 + i * 3);
          ctx.quadraticCurveTo(sx * 14, 12, 0, 8); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -30, sx * 54, 14, [[0, '#fff7d6'], [0.45, '#fbbf24'], [1, '#b45309']]); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 4; i++) { starPath(ctx, sx * (16 + i * 9), -14 + Math.sin(t * 3 + i) * 5, 3 + (i % 2), t + i, 0.4); ctx.fillStyle = '#fef3c7'; ctx.fill(); }
          ctx.restore();
        } else {
          ctx.rotate(sx * (0.22 + flapW * 0.02));
          ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(sx * 38, -34 - flapW, sx * 54, 0);
          ctx.quadraticCurveTo(sx * 30, 2, sx * 20, 16); ctx.quadraticCurveTo(sx * 10, 8, 0, 8); ctx.closePath();
          ctx.fillStyle = lg(ctx, 0, -20, sx * 50, 10, [[0, 'rgba(233,213,255,.95)'], [1, wc]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 4; i++) {
            starPath(ctx, sx * (16 + i * 9), -14 + Math.sin(t * 3 + i) * 6, 3 + (i % 2), t + i, 0.4);
            ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    /* ---------- 다리 · 장화 ---------- */
    const legDx = swing * 8;
    const legLift = Math.max(0, swing) * 3, legLift2 = Math.max(0, -swing) * 3;
    const bootCol = cls.id === 'mage' ? ['#6d28d9', '#3b0764'] : ['#92400e', '#451a03'];
    for (const L of [{ sx: -1, dx: legDx, lift: legLift, back: true }, { sx: 1, dx: -legDx, lift: legLift2, back: false }]) {
      ctx.save(); ctx.translate(L.dx, -L.lift);
      ctx.fillStyle = lg(ctx, 0, -20, 0, -4, [[0, '#334155'], [1, '#1e293b']]);
      rr(ctx, L.sx * 8 - 6, -19, 12, 14, 5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      // 장화
      ctx.fillStyle = lg(ctx, 0, -9, 0, 0, [[0, bootCol[0]], [1, bootCol[1]]]);
      rr(ctx, L.sx * 8 - 7.5, -8, 15, 9, 4.5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, L.sx * 8 - 5, -6.5, 5, 2, 1); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, L.sx * 8 - 7, 0, 14, 2.2, 1); ctx.fill();
      ctx.restore();
    }

    /* ---------- 뒤팔 ---------- */
    ctx.save();
    ctx.translate(-19, -45); ctx.rotate(-swing * 0.5 - 0.15);
    ctx.fillStyle = lg(ctx, 0, 0, 8, 20, [[0, shadeCol(col, 0.75)], [1, colDark]]);
    rr(ctx, -5.5, -6, 11, 20, 5.5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
    circle(ctx, 0, 17, 5.4); ctx.fillStyle = rg(ctx, -1.5, 15.5, 1, 6, [[0, '#ffe8cf'], [1, '#f3c193']]); ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    /* ---------- 몸통 (직업별) ---------- */
    ctx.save();
    ctx.translate(lunge, 0);
    if (cls.id === 'knight') {
      /* 사슬/천 옷 아래단 */
      ctx.fillStyle = lg(ctx, 0, -30, 0, -12, [[0, col], [1, colDark]]);
      rr(ctx, -20, -28, 40, 16, 6); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      // 옆 자락
      rr(ctx, -23, -26, 10, 16, 4); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      rr(ctx, 13, -26, 10, 16, 4); ctx.fill(); ctx.stroke();
      /* 금속 흉갑 */
      rr(ctx, -21, -54, 42, 30, 12); ctx.fillStyle = lg(ctx, -14, -54, 14, -24, [[0, '#f1f5f9'], [0.45, '#94a3b8'], [1, '#475569']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      // 가슴 하이라이트 & 흠집
      ctx.save(); ctx.beginPath(); rr(ctx, -21, -54, 42, 30, 12); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ell(ctx, -9, -47, 12, 4); ctx.fill();
      ctx.fillStyle = 'rgba(15,23,42,.22)'; ctx.fillRect(-21, -32, 42, 8);
      ctx.restore();
      // 문장 (별)
      starPath(ctx, 0, -41, 6.5, Math.PI / 2, 0.45); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.4; ctx.stroke();
      // 리벳
      for (const sx of [-15, 15]) { circle(ctx, sx, -49, 1.8); ctx.fillStyle = '#e2e8f0'; ctx.fill(); circle(ctx, sx, -35, 1.8); ctx.fill(); }
      // 벨트 + 버클
      rr(ctx, -21, -27, 42, 6.5, 3); ctx.fillStyle = lg(ctx, 0, -27, 0, -20, [[0, '#92400e'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      circle(ctx, 0, -23.6, 4.2); ctx.fillStyle = rg(ctx, -1.2, -25, 0.5, 5, [[0, '#fef08a'], [1, '#d97706']]); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; ctx.stroke();
      circle(ctx, 0, -23.6, 1.6); ctx.fillStyle = '#78350f'; ctx.fill();
      // 어깨 견갑
      for (const sx of [-1, 1]) {
        circle(ctx, sx * 21.5, -49, 10.5); ctx.fillStyle = rg(ctx, sx * 21.5 - 3, -53, 1, 14, [[0, '#f8fafc'], [0.5, '#94a3b8'], [1, '#475569']]); ctx.fill();
        ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
        circle(ctx, sx * 21.5, -49, 10.5); ctx.strokeStyle = cls.trim; ctx.lineWidth = 1.6; ctx.stroke();
        circle(ctx, sx * 21.5 - 2.5, -52.5, 1.7); ctx.fillStyle = '#fff'; ctx.fill();
      }
    } else if (cls.id === 'mage') {
      /* 로브 몸통 */
      ctx.beginPath();
      ctx.moveTo(-19, -53); ctx.quadraticCurveTo(-26, -32, -25, -8); ctx.quadraticCurveTo(0, -3, 25, -8); ctx.quadraticCurveTo(26, -32, 19, -53); ctx.quadraticCurveTo(0, -58, -19, -53); ctx.closePath();
      ctx.fillStyle = lg(ctx, -10, -56, 10, -6, [[0, shadeCol(col, 1.15)], [0.55, col], [1, colDark]]); ctx.fill();
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      // 앞 여밈(밝은 패널) + 금실 자수
      ctx.beginPath(); ctx.moveTo(-7, -52); ctx.quadraticCurveTo(-10, -30, -9, -8); ctx.lineTo(9, -8); ctx.quadraticCurveTo(10, -30, 7, -52); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -52, 0, -8, [[0, shadeCol(col, 1.3)], [1, shadeCol(col, 0.9)]]); ctx.fill(); ctx.strokeStyle = 'rgba(253,224,71,.85)'; ctx.lineWidth = 1.8; ctx.stroke();
      // 별 자수
      starPath(ctx, -14, -34, 3.4, 0.4, 0.4); ctx.fillStyle = '#fde047'; ctx.fill();
      starPath(ctx, 14, -30, 3.4, 1.1, 0.4); ctx.fill();
      starPath(ctx, 12, -44, 2.6, 0.2, 0.4); ctx.fill();
      starPath(ctx, 0, -46, 4.6, Math.PI / 2, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.2; ctx.stroke();
      // 밑단 금장식
      ctx.beginPath(); ctx.moveTo(-24, -12); ctx.quadraticCurveTo(0, -7, 24, -12); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, -12); ctx.quadraticCurveTo(0, -7, 24, -12); ctx.strokeStyle = 'rgba(120,53,15,.6)'; ctx.lineWidth = 1; ctx.stroke();
      // 카라
      ctx.beginPath(); ctx.moveTo(-12, -54); ctx.lineTo(0, -42); ctx.lineTo(12, -54); ctx.lineTo(7, -58); ctx.lineTo(0, -48); ctx.lineTo(-7, -58); ctx.closePath();
      ctx.fillStyle = cls.trim; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      // 허리 끈
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-21, -27); ctx.quadraticCurveTo(0, -22, 21, -27); ctx.stroke();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-21, -27); ctx.quadraticCurveTo(0, -22, 21, -27); ctx.stroke();
      circle(ctx, 0, -25, 3.6); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.stroke();
      // 늘어진 끈
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(3, -23); ctx.quadraticCurveTo(7 + swing * 2, -15, 5 + swing * 3, -9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -23); ctx.quadraticCurveTo(-4 + swing * 2, -16, -6 + swing * 3, -11); ctx.stroke();
    } else {
      /* 궁수: 가죽 조끼 + 후드 */
      ctx.fillStyle = lg(ctx, 0, -30, 0, -12, [[0, shadeCol(col, 0.95)], [1, colDark]]);
      rr(ctx, -19, -28, 38, 17, 7); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      // 가죽 조끼
      rr(ctx, -19, -53, 38, 29, 10); ctx.fillStyle = lg(ctx, -14, -53, 12, -25, [[0, '#d97706'], [0.5, '#92400e'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      // 조끼 밝은 면
      rr(ctx, -12, -50, 12, 22, 5); ctx.fillStyle = 'rgba(254,243,199,.25)'; ctx.fill();
      // 대각선 가슴끈 + 버클
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-17, -49); ctx.lineTo(15, -27); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-17, -49); ctx.lineTo(15, -27); ctx.stroke();
      rr(ctx, -3, -41, 7, 5, 1.5); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.stroke();
      // 벨트 + 주머니
      rr(ctx, -19, -27, 38, 6, 3); ctx.fillStyle = '#451a03'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      rr(ctx, -17, -25, 8, 9, 2.5); ctx.fillStyle = '#b45309'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke();
      circle(ctx, 2, -24, 3); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.3; ctx.stroke();
      // 후드 카라
      ctx.beginPath(); ctx.moveTo(-15, -52); ctx.quadraticCurveTo(-8, -62, 0, -58); ctx.quadraticCurveTo(8, -62, 15, -52); ctx.quadraticCurveTo(0, -46, -15, -52); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -60, 0, -48, [[0, shadeCol(col, 1.2)], [1, col]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      // 화살통 (등 뒤로 화살촉 보이게)
      ctx.save(); ctx.translate(-17, -42); ctx.rotate(-0.45);
      rr(ctx, -5.5, -16, 11, 28, 4); ctx.fillStyle = lg(ctx, -5, -16, 5, 12, [[0, '#92400e'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const ax = -3 + i * 3;
        ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax, -14); ctx.lineTo(ax - 1, -24); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ax - 1, -24); ctx.lineTo(ax + 2.5, -21); ctx.lineTo(ax - 2.5, -20.5); ctx.closePath(); ctx.fillStyle = i % 2 ? '#f87171' : '#38bdf8'; ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    /* ---------- 얼굴 · 머리 ---------- */
    ctx.save();
    ctx.translate(lunge, 0);
    // 목
    rr(ctx, -5.5, -58, 11, 8, 3); ctx.fillStyle = '#f3c193'; ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 1.8; ctx.stroke();
    // 귀
    circle(ctx, -22.5, -69, 4.6); ctx.fillStyle = '#ffd9b3'; ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2; ctx.stroke();
    // 머리
    circle(ctx, 0, -72, 24); ctx.fillStyle = rg(ctx, -7, -80, 3, 34, [[0, '#fff3e0'], [0.55, '#ffe0c2'], [1, '#f0b98a']]); ctx.fill();
    ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 3; ctx.stroke();
    // 헤어 뒤 레이어
    const hairIt = D.COSMETICS.hair.find(i => i.id === eq.hair) || {};
    const hairArt = hairIt.art || 'basic';
    const hairCol = cls.hair;
    if (hairArt === 'long' || hairArt === 'twin' || hairArt === 'rainbowtwin' || hairArt === 'galaxyhair') {
      ctx.fillStyle = lg(ctx, 0, -92, 0, -44, [[0, shadeCol(hairCol, 1.15)], [1, shadeCol(hairCol, 0.7)]]);
      if (hairArt === 'long' || hairArt === 'galaxyhair') {
        for (const sx of [-1, 1]) { const sway = Math.sin(t * 3 + (moving ? swing * 2 : 0) + sx) * 2.5; ctx.beginPath(); ctx.moveTo(sx * 20, -84); ctx.quadraticCurveTo(sx * 34 + sway, -66, sx * 28 + sway, -40); ctx.quadraticCurveTo(sx * 22 + sway, -44, sx * 20, -58); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke(); }
      } else {
        for (const sx of [-1, 1]) { const sway = Math.sin(t * 4 + (moving ? swing * 2 : 0) + sx) * 3; circle(ctx, sx * 30, -72, 9.5); ctx.fillStyle = hairArt === 'rainbowtwin' ? '#f9a8d4' : hairCol; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke(); circle(ctx, sx * 27, -73.5, 3); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill(); }
      }
    }
    if (hairArt === 'rainbowtwin') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8;
      const rc2 = ['#f87171', '#fbbf24', '#4ade80', '#60a5fa'];
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { ctx.strokeStyle = rc2[i]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx * 30, -72, 9.5 - i * 2, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    if (hairArt === 'galaxyhair') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { circle(ctx, sx * (27 + Math.sin(t * 2 + i) * 2), -74 + i * 8, 1.6 + (i % 2)); ctx.fillStyle = i % 2 ? '#a5f3fc' : '#f0abfc'; ctx.fill(); }
      ctx.restore();
    }
    /* ---------- 얼굴 ---------- */
    if (!blink) {
      for (const sx of [-1, 1]) {
        // 눈 흰자/홍채
        ell(ctx, sx * 9.4, -68.5, 4.9, 6.4); ctx.fillStyle = '#1e293b'; ctx.fill();
        ell(ctx, sx * 9.4, -67.2, 3.5, 4.4); ctx.fillStyle = lg(ctx, 0, -72, 0, -63, [[0, '#334155'], [1, cls.trim]]); ctx.fill();
        circle(ctx, sx * 9.4, -67.6, 2.2); ctx.fillStyle = '#0f172a'; ctx.fill();
        // 하이라이트 2개
        circle(ctx, sx * 9.4 - 1.6, -70.4, 1.9); ctx.fillStyle = '#ffffff'; ctx.fill();
        circle(ctx, sx * 9.4 + 1.5, -65.6, 0.95); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
        // 속눈썹 라인
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(sx * 9.4, -69, 5.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 9.4, -68.5, 5.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    }
    // 눈썹
    ctx.strokeStyle = shadeCol(hairCol, 0.75); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      if (hurt) { ctx.moveTo(sx * 5.6, -79.5); ctx.lineTo(sx * 13.6, -76.6); }
      else if (atk > 0) { ctx.moveTo(sx * 5.4, -77.2); ctx.lineTo(sx * 13.6, -80.2); }
      else { ctx.moveTo(sx * 5.6, -78.6); ctx.quadraticCurveTo(sx * 9.4, -80.6, sx * 13.4, -78.8); }
      ctx.stroke();
    }
    /* ---------- 눈빛·표정 (꾸미기) ---------- */
    const eyeIt = (D.COSMETICS.eyes || []).find(i => i.id === eq.eyes) || {};
    const eyeArt = eyeIt.art || 'none';
    if (eyeArt !== 'none' && !blink) {
      for (const sx of [-1, 1]) {
        const ex = sx * 9.4, ey = -67.2;
        if (eyeArt === 'sparkle') {
          circle(ctx, ex - 1.6, ey - 2.6, 2.2); ctx.fillStyle = '#ffffff'; ctx.fill();
          starPath(ctx, ex + 2.2, ey + 2, 2.2, t * 2 + sx, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill();
        } else if (eyeArt === 'star') {
          starPath(ctx, ex, ey, 4.4, t * 1.6 + sx, 0.45); ctx.fillStyle = '#fde047'; ctx.fill();
          starPath(ctx, ex, ey, 1.9, t * 1.6 + sx, 0.45); ctx.fillStyle = '#ffffff'; ctx.fill();
        } else if (eyeArt === 'cat') {
          ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(ex - 4, ey - 3); ctx.lineTo(ex, ey + 2.6); ctx.lineTo(ex + 4, ey - 3); ctx.stroke();
          ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(ex, ey + 3.2, 2.4, 1.6, 0, 0, TAU); ctx.fill();
        } else if (eyeArt === 'flame') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(251,146,60,.95)';
          ctx.beginPath(); ctx.moveTo(ex, ey + 5); ctx.quadraticCurveTo(ex - 4, ey - 1, ex, ey - 5); ctx.quadraticCurveTo(ex + 4, ey - 1, ex, ey + 5); ctx.fill();
          ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(ex, ey + 1.5, 1.6, 2.6, 0, 0, TAU); ctx.fill();
          ctx.restore();
        } else if (eyeArt === 'rainbow') {
          const cols = ['#f87171', '#fde047', '#4ade80', '#60a5fa'];
          for (let i = 0; i < cols.length; i++) {
            ctx.strokeStyle = cols[(i + Math.floor(t * 3)) % cols.length]; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(ex, ey, 2 + i * 1.2, 0, TAU); ctx.stroke();
          }
        } else if (eyeArt === 'heart') {
          ctx.fillStyle = '#fb7185';
          ctx.beginPath(); ctx.moveTo(ex, ey + 4.6); ctx.bezierCurveTo(ex - 6, ey - 0.5, ex - 4.2, ey - 5.4, ex, ey - 2.2); ctx.bezierCurveTo(ex + 4.2, ey - 5.4, ex + 6, ey - 0.5, ex, ey + 4.6); ctx.fill();
          circle(ctx, ex - 1.5, ey - 1.5, 1.1); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
        } else if (eyeArt === 'dragon') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ell(ctx, ex, ey, 3.2, 4); ctx.fillStyle = '#fb923c'; ctx.fill();
          ctx.restore();
          ell(ctx, ex, ey, 1.4, 4); ctx.fillStyle = '#0f172a'; ctx.fill();
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 4.5, ey - 4.2); ctx.lineTo(ex + 4.5, ey - 4.2); ctx.stroke();
        } else if (eyeArt === 'galaxy') {
          const gcols = ['#a5f3fc', '#f0abfc', '#fde047', '#ffffff'];
          for (let i = 0; i < 4; i++) { const a = t * 2.4 + i * 1.57; circle(ctx, ex + Math.cos(a) * 2.2, ey + Math.sin(a) * 2.6, 1.2); ctx.fillStyle = gcols[i]; ctx.fill(); }
          starPath(ctx, ex, ey, 1.9, t * 2, 0.42); ctx.fillStyle = '#ffffff'; ctx.fill();
        }
      }
    }
    /* v18: 공격 순간 눈빛 반짝임 */
    if (atk > 0.25) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
      for (const sx of [-1, 1]) { starPath(ctx, sx * 9.4 + 3.6, -72.6, 3.8, t * 4, 0.4); ctx.fillStyle = '#fff7cc'; ctx.fill(); }
      ctx.restore();
    }
    // 볼터치
    circle(ctx, -15.5, -60.5, 4.2); ctx.fillStyle = 'rgba(251,113,133,.42)'; ctx.fill();
    circle(ctx, 15.5, -60.5, 4.2); ctx.fill();
    // 입
    if (atk > 0 && atk < 0.85) {
      ell(ctx, 0, -57, 3.4, 4.2); ctx.fillStyle = '#7f1d1d'; ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 1.8; ctx.stroke();
      ell(ctx, 0, -55.4, 2, 1.4); ctx.fillStyle = '#fb7185'; ctx.fill();
    } else if (hurt) {
      ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -57); ctx.quadraticCurveTo(-1.5, -59.4, 0, -57); ctx.quadraticCurveTo(1.5, -54.6, 4, -57); ctx.stroke();
    } else {
      ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -58.6, 4.6, 0.16 * Math.PI, 0.84 * Math.PI); ctx.stroke();
    }
    /* ---------- 앞머리 ---------- */
    ctx.fillStyle = lg(ctx, 0, -100, 0, -70, [[0, shadeCol(hairCol, 1.25)], [1, hairCol]]);
    if (hairArt === 'spiky') {
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 9 - 7, -84); ctx.lineTo(i * 9 - 1, -104 - (i === 0 ? 7 : Math.abs(i) === 1 ? 3 : 0)); ctx.lineTo(i * 9 + 7, -84); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, -76, 24, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hairArt === 'buzz') {
      ctx.beginPath(); ctx.arc(0, -77, 23, Math.PI * 1.02, TAU + 0.02); ctx.lineTo(21, -74); ctx.lineTo(13, -82); ctx.lineTo(5, -76); ctx.lineTo(-5, -84); ctx.lineTo(-15, -76); ctx.lineTo(-22, -73); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
    } else if (hairArt === 'star') {
      ctx.beginPath(); ctx.arc(0, -75, 24.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const sx2 = -16 + i * 11, sy2 = -88 - (i % 2) * 5; starPath(ctx, sx2, sy2, 4.2 + (i % 2), t * 1.5 + i, 0.42); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.restore();
    } else if (hairArt === 'flamehair') {
      ctx.beginPath(); ctx.arc(0, -75, 24.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = -2; i <= 2; i++) {
        const fx = i * 9, fh = 16 + Math.abs(i) * 2 + Math.sin(t * 9 + i) * 3;
        ctx.beginPath(); ctx.moveTo(fx - 6, -86); ctx.quadraticCurveTo(fx + Math.sin(t * 7 + i) * 4, -86 - fh, fx + 6, -86); ctx.closePath();
        ctx.fillStyle = i % 2 ? 'rgba(253,224,71,.85)' : 'rgba(251,146,60,.85)'; ctx.fill();
      }
      ctx.restore();
    } else if (hairArt === 'galaxyhair') {
      ctx.beginPath(); ctx.arc(0, -75, 24.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const a = t * 1.1 + i * 1.05; circle(ctx, Math.cos(a) * 15, -86 + Math.sin(a * 1.2) * 9, 1.8 + (i % 2)); ctx.fillStyle = i % 2 ? '#a5f3fc' : '#f0abfc'; ctx.fill(); }
      ctx.restore();
    } else if (hairArt === 'rainbowtwin') {
      ctx.beginPath(); ctx.arc(0, -75, 24.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const rcW = ['#f87171', '#fde047', '#4ade80', '#60a5fa'];
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rcW[i]; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -76, 20 - i * 2.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(0, -75, 24.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      // 앞머리 갈라짐
      ctx.beginPath(); ctx.moveTo(-24, -75); ctx.quadraticCurveTo(-16, -64, -7, -76); ctx.quadraticCurveTo(0, -65, 8, -76); ctx.quadraticCurveTo(16, -64, 24, -75); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
    }
    // 헤어 하이라이트
    ctx.save(); ctx.beginPath(); ctx.arc(0, -79, 22, Math.PI * 1.08, Math.PI * 1.5); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 4.2; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();

    /* ---------- 모자 ---------- */
    const hatIt = D.COSMETICS.hat.find(i => i.id === eq.hat) || {};
    const hatArt = hatIt.art || 'none';
    if (hatArt === 'band') {
      const hc = hatIt.color || '#ef4444';
      rr(ctx, -24, -88, 48, 8, 4); ctx.fillStyle = lg(ctx, 0, -88, 0, -80, [[0, shadeCol(hc, 1.25)], [1, hc]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-21, -85); ctx.lineTo(-33 - Math.sin(t * 5) * 2, -77); ctx.lineTo(-25, -75); ctx.lineTo(-19, -82); ctx.closePath(); ctx.fillStyle = hc; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -83); ctx.lineTo(-31, -70 + Math.sin(t * 5) * 2); ctx.lineTo(-24, -71); ctx.lineTo(-18, -80); ctx.closePath(); ctx.fillStyle = shadeCol(hc, 0.8); ctx.fill(); ctx.stroke();
    } else if (hatArt === 'helm') {
      ctx.beginPath(); ctx.arc(0, -76, 25, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = rg(ctx, -9, -92, 2, 34, [[0, '#f8fafc'], [0.45, '#94a3b8'], [1, '#475569']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 3; ctx.stroke();
      // 챙
      rr(ctx, -26, -79, 52, 7, 3.5); ctx.fillStyle = lg(ctx, 0, -79, 0, -72, [[0, '#cbd5e1'], [1, '#64748b']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      // 콧등 가드 + 리벳
      rr(ctx, -2.6, -80, 5.2, 16, 2.4); ctx.fillStyle = '#cbd5e1'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.8; ctx.stroke();
      circle(ctx, -12, -86, 2); ctx.fillStyle = '#e2e8f0'; ctx.fill(); circle(ctx, 12, -86, 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, -95); ctx.quadraticCurveTo(0, -100, 14, -95); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    } else if (hatArt === 'wizhat') {
      ell(ctx, 0, -86, 33, 8.5); ctx.fillStyle = lg(ctx, 0, -94, 0, -78, [[0, '#8b5cf6'], [1, '#5b21b6']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, -87); ctx.quadraticCurveTo(-8, -112, 10 + Math.sin(t * 2) * 3, -132); ctx.quadraticCurveTo(14, -112, 19, -87); ctx.closePath();
      ctx.fillStyle = lg(ctx, -14, -120, 14, -86, [[0, '#a78bfa'], [0.5, '#7c3aed'], [1, '#4c1d95']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      // 모자 띠 + 별
      ctx.beginPath(); ctx.moveTo(-18, -93); ctx.quadraticCurveTo(0, -99, 18, -93); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
      starPath(ctx, 1, -106, 4.2, t * 1.4, 0.42); ctx.fillStyle = '#fde047'; ctx.fill();
      starPath(ctx, -9, -99, 2.6, 0.5, 0.42); ctx.fillStyle = '#fef9c3'; ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      circle(ctx, 10 + Math.sin(t * 2) * 3, -132, 7 + Math.sin(t * 6) * 2); ctx.fillStyle = 'rgba(253,224,71,.6)'; ctx.fill();
      ctx.restore();
    } else if (hatArt === 'feather') {
      ctx.beginPath(); ctx.arc(0, -75, 25.5, Math.PI * 0.92, TAU + 0.12); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -98, 0, -75, [[0, '#22c55e'], [1, '#14532d']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      // 깃털
      ctx.save(); ctx.translate(17, -96); ctx.rotate(0.55 + Math.sin(t * 3) * 0.08);
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.quadraticCurveTo(-2, -2, 10, -16); ctx.quadraticCurveTo(16, -2, 0, 12); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -16, 0, 12, [[0, '#fed7aa'], [1, '#fb923c']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(4, -2, 10, -14); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fde047'; rr(ctx, -1.5, -93, 5, 6, 2); ctx.fill();
    } else if (hatArt === 'hornhelm') {
      // 뿔 (뒤)
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 20, -84); ctx.quadraticCurveTo(sx * 38, -96, sx * 43, -114 + Math.sin(t * 2) * 1.5); ctx.quadraticCurveTo(sx * 30, -102, sx * 12, -96); ctx.closePath();
        ctx.fillStyle = lg(ctx, sx * 12, -100, sx * 43, -114, [[0, '#fef3c7'], [0.6, '#e2e8f0'], [1, '#94a3b8']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, -76, 25, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = rg(ctx, -8, -92, 2, 32, [[0, '#64748b'], [0.5, '#334155'], [1, '#0f172a']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 3; ctx.stroke();
      rr(ctx, -26, -79, 52, 7, 3.5); ctx.fillStyle = '#475569'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      // 룬 눈
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const sx of [-1, 1]) { ell(ctx, sx * 10, -86, 3.2, 4); ctx.fillStyle = '#fb923c'; ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -95); ctx.quadraticCurveTo(0, -99, 12, -95); ctx.stroke();
    } else if (hatArt === 'crown') {
      ctx.beginPath(); ctx.moveTo(-19, -86); ctx.lineTo(-22, -108); ctx.lineTo(-11, -97); ctx.lineTo(0, -116); ctx.lineTo(11, -97); ctx.lineTo(22, -108); ctx.lineTo(19, -86); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -116, 0, -86, [[0, '#fef08a'], [0.5, '#fbbf24'], [1, '#d97706']]); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.6; ctx.stroke();
      rr(ctx, -19, -91, 38, 5, 2); ctx.fillStyle = 'rgba(120,53,15,.35)'; ctx.fill();
      // 보석
      const gems = [[-11, -96, '#38bdf8'], [0, -100, '#ef4444'], [11, -96, '#22c55e'], [-6, -106, '#f472b6'], [6, -106, '#a78bfa']];
      for (const g of gems) { circle(ctx, g[0], g[1], 3); ctx.fillStyle = g[2]; ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.stroke(); circle(ctx, g[0] - 1, g[1] - 1, 1); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl = 0.5 + 0.5 * Math.sin(t * 4 + seed * 9);
      starPath(ctx, 0, -100, 5 + gl * 3, t, 0.35); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
      ctx.restore();
    } else if (hatArt === 'tiara') {
      ctx.beginPath(); ctx.moveTo(-17, -88); ctx.lineTo(-19, -104); ctx.lineTo(-10, -95); ctx.lineTo(0, -112); ctx.lineTo(10, -95); ctx.lineTo(19, -104); ctx.lineTo(17, -88); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -112, 0, -88, [[0, '#ffffff'], [0.5, '#c4b5fd'], [1, '#7c3aed']]); ctx.fill(); ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2.2; ctx.stroke();
      for (const g of [[-9, -95, '#38bdf8'], [0, -102, '#fdf2f8'], [9, -95, '#f472b6']]) { circle(ctx, g[0], g[1], 2.6); ctx.fillStyle = g[2]; ctx.fill(); ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      starPath(ctx, 0, -108, 4 + Math.sin(t * 5) * 1.6, t, 0.4); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
      ctx.restore();
    } else if (hatArt === 'rainhat') {
      const rcols = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
      for (let i = 0; i < rcols.length; i++) {
        ctx.fillStyle = rcols[(i + Math.floor(t * 1.2)) % rcols.length]; ctx.globalAlpha = 0.82;
        ctx.beginPath(); ctx.moveTo(-25 + i * 3.2, -85); ctx.quadraticCurveTo(0, -108 - i * 0.4, 25 - i * 3.2, -85); ctx.quadraticCurveTo(0, -82, -25 + i * 3.2, -85); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-26, -86); ctx.quadraticCurveTo(0, -112, 26, -86); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -76, 25, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, 0, -112, 4.5, t * 1.5, 0.42); ctx.fillStyle = '#fef9c3'; ctx.fill(); ctx.restore();
    } else if (hatArt === 'dragoncrown') {
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 18, -92); ctx.quadraticCurveTo(sx * 34, -108, sx * 30, -128 + Math.sin(t * 2) * 2); ctx.quadraticCurveTo(sx * 24, -108, sx * 8, -98); ctx.closePath();
        ctx.fillStyle = lg(ctx, sx * 10, -100, sx * 30, -128, [[0, '#fde68a'], [0.6, '#f59e0b'], [1, '#7c2d12']]); ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.4; ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-19, -86); ctx.lineTo(-22, -106); ctx.lineTo(-11, -96); ctx.lineTo(0, -116); ctx.lineTo(11, -96); ctx.lineTo(22, -106); ctx.lineTo(19, -86); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, -116, 0, -86, [[0, '#fef08a'], [0.5, '#f59e0b'], [1, '#92400e']]); ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.6; ctx.stroke();
      for (const g of [[-11, -95, '#ef4444'], [0, -102, '#22d3ee'], [11, -95, '#22c55e']]) { circle(ctx, g[0], g[1], 3); ctx.fillStyle = g[2]; ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.2; ctx.stroke(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl2 = 0.5 + 0.5 * Math.sin(t * 4);
      starPath(ctx, 0, -104, 5 + gl2 * 3, t, 0.35); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
      ctx.restore();
    } else if (hatArt === 'galaxyhat') {
      ell(ctx, 0, -86, 34, 9); ctx.fillStyle = lg(ctx, 0, -95, 0, -78, [[0, '#312e81'], [1, '#1e1b4b']]); ctx.fill(); ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -87); ctx.quadraticCurveTo(-8, -114, 12 - Math.sin(t * 1.8) * 3, -134); ctx.quadraticCurveTo(14, -112, 20, -87); ctx.closePath();
      ctx.fillStyle = lg(ctx, -14, -122, 14, -86, [[0, '#4338ca'], [0.5, '#6d28d9'], [1, '#1e1b4b']]); ctx.fill(); ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const a = t * 1.3 + i * 0.63, rr3 = 6 + (i % 4) * 4.2;
        circle(ctx, Math.cos(a) * rr3 * 0.8, -102 + Math.sin(a) * rr3 * 0.9, 1.6 + (i % 2)); ctx.fillStyle = i % 3 === 0 ? '#fde047' : (i % 3 === 1 ? '#a5f3fc' : '#f0abfc'); ctx.fill();
      }
      starPath(ctx, 0, -104, 4.6 + Math.sin(t * 4) * 1.2, t, 0.42); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.restore();
    }

    /* ---------- 무기 (앞손) ---------- */
    const swingAng = moving ? -swing * 0.45 : Math.sin(t * 2.2) * 0.05;
    /* v18: 무기 등급(일반→신화) + 강화 단계별 오라 — 등급이 높고 강화할수록 화려해짐 */
    /* v19: 강화 +30 · +5/+10/+15/+20/+25/+30 마다 광채 등급이 한 단계씩 올라감 */
    const enhCap = (D.ENHANCE && D.ENHANCE.max) || 30;
    const enhW = Math.max(0, Math.min(enhCap, Number((o.enh || {}).weapon) || 0));
    const eTier = enhW >= 30 ? 6 : enhW >= 25 ? 5 : enhW >= 20 ? 4 : enhW >= 15 ? 3 : enhW >= 10 ? 2 : enhW >= 5 ? 1 : 0;
    const wDef = D.EQUIPMENT.weapon.find(i => i.id === eq.weapon) || { rarity: 'common' };
    const wTier = wDef.rarity === 'mythic' ? 4 : wDef.rarity === 'legend' ? 3 : wDef.rarity === 'epic' ? 2 : wDef.rarity === 'rare' ? 1 : 0;
    if (wTier >= 2 || enhW >= 3) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const tierRgb = ['147,197,253', '56,189,248', '253,224,71', '251,146,60', '244,114,182', '192,132,252', '255,95,162'][eTier];
      const gc = (eTier >= 4 && wTier < 4) ? 'rgba(' + tierRgb + ',' : wTier >= 4 ? 'rgba(255,95,162,' : wTier === 3 ? 'rgba(253,224,71,' : eTier >= 2 ? 'rgba(' + tierRgb + ',' : wTier === 2 ? 'rgba(192,132,252,' : 'rgba(147,197,253,';
      const rad = 26 + wTier * 5 + eTier * 2.4;
      const gg = rg(ctx, 19, -60, 2, rad + Math.sin(t * 5) * 2, [[0, gc + '0.62)'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillStyle = gg; circle(ctx, 19, -60, rad + Math.sin(t * 5) * 2); ctx.fill();
      const ns = (wTier >= 3 || eTier >= 2) ? Math.min(9, 4 + eTier) : 2;
      for (let i = 0; i < ns; i++) {
        const a = t * (2.4 + eTier * 0.25) + i * (TAU / ns) + seed * 3;
        const px = 19 + Math.cos(a) * (14 + wTier * 3 + eTier * 1.6), py = -58 + Math.sin(a * 1.3) * (18 + eTier * 2);
        starPath(ctx, px, py, 3 + (i % 2) * 1.6 + (eTier >= 2 ? 1 : 0) + (eTier >= 4 ? 1 : 0), a, 0.42);
        ctx.fillStyle = eTier >= 5 ? '#ffd6e7' : wTier >= 4 ? '#ffd6e7' : wTier === 3 ? '#fef3c7' : eTier >= 3 ? '#fdba74' : eTier >= 2 ? '#fef08a' : '#e0f2fe'; ctx.fill();
      }
      if (eTier >= 1) {
        /* +5부터: 무기 둘레에 빛 고리 (등급마다 고리 수·색이 달라짐) */
        const ringCols = ['#bae6fd', '#7dd3fc', '#fde047', '#fb923c', '#f472b6', '#c084fc'];
        for (let i = 0; i < Math.min(eTier, 5); i++) {
          ctx.globalAlpha = 0.5; ctx.strokeStyle = ringCols[i]; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(19, -58, 20 + i * 3.2, t * (1.2 + i * 0.2) + i * 0.7, t * (1.2 + i * 0.2) + i * 0.7 + 3.6); ctx.stroke();
        }
      }
      if (enhW >= 30) {
        /* +30 신화 MAX: 무지개 오라 링 */
        const cols = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#c084fc'];
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.7; ctx.strokeStyle = cols[i]; ctx.beginPath(); ctx.arc(19, -58, 28 + i * 2.2, t * 1.6 + i * 0.5, t * 1.6 + i * 0.5 + 3.4); ctx.stroke(); }
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; circle(ctx, 19, -58, 8 + Math.sin(t * 6) * 1.5); ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    if (cls.weapon === 'sword') {
      const armRot = atk > 0 ? (-2.05 + atk * 2.95) : (swingAng - 0.25);
      ctx.translate(19, -44); ctx.rotate(armRot * 0.35 - 0.2);
      // 앞팔 소매
      ctx.fillStyle = lg(ctx, 0, 0, 8, 18, [[0, '#94a3b8'], [1, '#475569']]);
      rr(ctx, -5, -4, 10.5, 17, 5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      circle(ctx, 0.5, 14, 5.3); ctx.fillStyle = rg(ctx, -1, 12.5, 1, 6, [[0, '#ffe8cf'], [1, '#f3c193']]); ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2; ctx.stroke();
      // 검
      ctx.translate(0.5, 14); ctx.rotate(armRot + 0.45);
      const wItem = D.EQUIPMENT.weapon.find(i => i.id === eq.weapon) || {};
      const wCol = wItem.id === 'w0' ? '#b45309' : (RAR[wItem.rarity] || '#cbd5e1');
      // 손잡이
      rr(ctx, -3.2, -7, 6.4, 15, 3); ctx.fillStyle = lg(ctx, 0, -7, 6, 8, [[0, '#92400e'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(253,224,71,.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-3, -4 + i * 4); ctx.lineTo(3, -2 + i * 4); ctx.stroke(); }
      circle(ctx, 0, 9.5, 3.3); ctx.fillStyle = rg(ctx, -1, 8, 0.5, 4, [[0, '#fef08a'], [1, '#d97706']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.stroke();
      // 가드
      rr(ctx, -11.5, -11, 23, 5.5, 2.7); ctx.fillStyle = lg(ctx, 0, -11, 0, -5.5, [[0, '#fef08a'], [1, '#d97706']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2; ctx.stroke();
      // 검신
      ctx.beginPath(); ctx.moveTo(-6.5, -12); ctx.lineTo(-7, -50); ctx.lineTo(0, -62); ctx.lineTo(8.5, -50); ctx.lineTo(6.5, -12); ctx.closePath();
      ctx.fillStyle = lg(ctx, -6, -30, 8, -30, [[0, '#ffffff'], [0.35, wCol], [1, shadeCol(wCol.length === 7 ? wCol : '#94a3b8', 0.6)]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(-2.6, -16); ctx.lineTo(-3.2, -48); ctx.lineTo(-0.6, -54); ctx.lineTo(-0.4, -16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(0, -14); ctx.stroke();
      // 검 광택 반짝
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl2 = 0.5 + 0.5 * Math.sin(t * 5 + seed * 7);
      starPath(ctx, 1, -58, 4 + gl2 * 3, t * 2, 0.3); ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + gl2 * 0.4) + ')'; ctx.fill();
      ctx.restore();
    } else if (cls.weapon === 'staff') {
      const armRot = atk > 0 ? (-0.9 - Math.sin(atk * Math.PI) * 0.5) : (swingAng - 0.15);
      ctx.translate(19, -44); ctx.rotate(armRot * 0.3);
      // 넓은 소매 끝
      ctx.fillStyle = lg(ctx, 0, 0, 8, 20, [[0, shadeCol(col, 1.15)], [1, colDark]]);
      rr(ctx, -6, -4, 12, 18, 5.5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, 10); ctx.lineTo(8, 10); ctx.lineTo(11, 18); ctx.lineTo(-9, 18); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      circle(ctx, 0.5, 16, 5); ctx.fillStyle = '#ffe0c2'; ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.translate(0.5, 16); ctx.rotate(armRot + 0.35);
      // 지팡이 자루
      rr(ctx, -3.2, -52, 6.4, 76, 3); ctx.fillStyle = lg(ctx, -3, 0, 3, 0, [[0, '#b45309'], [0.5, '#78350f'], [1, '#451a03']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-3, -44 + i * 8); ctx.lineTo(3, -47 + i * 8); ctx.stroke(); }
      // 오브
      const glowR = atk > 0 ? 26 : 17;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rg(ctx, 0, -58, 1, glowR + 10, [[0, 'rgba(255,255,255,.95)'], [0.35, 'rgba(216,180,254,.85)'], [1, 'rgba(168,85,247,0)']]);
      circle(ctx, 0, -58, glowR + 10); ctx.fill();
      for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; starPath(ctx, Math.cos(a) * 14, -58 + Math.sin(a * 1.4) * 8, 2.6, a, 0.4); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.restore();
      circle(ctx, 0, -58, 8); ctx.fillStyle = rg(ctx, -2.5, -61, 1, 10, [[0, '#ffffff'], [0.5, '#c4b5fd'], [1, '#7c3aed']]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.2; ctx.stroke();
      circle(ctx, -2.4, -60.4, 2.2); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
      // 룬 링
      ctx.strokeStyle = 'rgba(253,224,71,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -58, 12, t * 2, t * 2 + 4.4); ctx.stroke();
    } else {
      // 활
      const armRot = atk > 0 ? (-0.55 - Math.sin(atk * Math.PI) * 0.25) : (swingAng - 0.2);
      ctx.translate(19, -44); ctx.rotate(armRot * 0.25 - 0.1);
      ctx.fillStyle = lg(ctx, 0, 0, 8, 18, [[0, '#b45309'], [1, '#78350f']]);
      rr(ctx, -5, -4, 10, 17, 5); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.4; ctx.stroke();
      circle(ctx, 0.5, 14, 5.3); ctx.fillStyle = rg(ctx, -1, 12.5, 1, 6, [[0, '#ffe8cf'], [1, '#f3c193']]); ctx.fill(); ctx.strokeStyle = SKIN_OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.translate(2, 12); ctx.rotate(armRot + 0.55);
      // 활 몸체 (복합궁)
      ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 8.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-4, -6, 27, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = lg(ctx, -30, -30, 4, 20, [[0, '#fde68a'], [0.5, '#b45309'], [1, '#78350f']]); ctx.lineWidth = 5.2; ctx.beginPath(); ctx.arc(-4, -6, 27, -1.25, 1.25); ctx.stroke();
      // 휘어진 팁 장식
      circle(ctx, 22 - 4, -6 - 25.5, 3); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 1.6; ctx.stroke();
      circle(ctx, 22 - 4, -6 + 25.5, 3); ctx.fill();
      // 시위
      const pull = atk > 0 ? (1 - atk) * 9 : 0;
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(21.6, -31.2); ctx.lineTo(2 - pull, -6); ctx.lineTo(21.6, 19.2); ctx.stroke();
      if (atk > 0) {
        // 빛나는 화살촉
        ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(2 - pull, -6); ctx.lineTo(24, -6); ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rg(ctx, 26, -6, 0.5, 12, [[0, '#ffffff'], [0.4, '#86efac'], [1, 'rgba(74,222,128,0)']]); circle(ctx, 26, -6, 12); ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(30, -6); ctx.lineTo(21, -10.5); ctx.lineTo(23.5, -6); ctx.lineTo(21, -1.5); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#15803d'; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
    ctx.restore();

    /* ---------- 방패 (기사 · 왼손 앞쪽) ---------- */
    if (eq.shield && eq.shield !== 'sh0') {
      const sh = D.EQUIPMENT.shield.find(i => i.id === eq.shield) || {};
      const sc2 = RAR[sh.rarity] || '#94a3b8';
      const sx = -22 + swing * 4, sy = -40;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.12 + swing * 0.12);
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(13, -11); ctx.quadraticCurveTo(13, 6, 0, 15); ctx.quadraticCurveTo(-13, 6, -13, -11); ctx.closePath();
      ctx.fillStyle = lg(ctx, -10, -15, 10, 15, [[0, '#f8fafc'], [0.45, sc2], [1, shadeCol(sc2, 0.55)]]); ctx.fill(); ctx.strokeStyle = NAVY_OUT; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -10.5); ctx.lineTo(8.5, -8); ctx.quadraticCurveTo(8.5, 4, 0, 10.5); ctx.quadraticCurveTo(-8.5, 4, -8.5, -8); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
      starPath(ctx, 0, -1.5, 5, Math.PI / 2, 0.45); ctx.fillStyle = cls.trim; ctx.fill(); ctx.strokeStyle = 'rgba(15,23,42,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ell(ctx, -5, -9, 4, 2); ctx.fill();
      ctx.restore();
    }

    /* ---------- v18: 직업별 개성 디테일 ---------- */
    if (cls.id === 'mage') {
      /* 별빛 마법사: 꿀고 도는 별 오브 2개 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const a = t * 1.7 + i * Math.PI, ox = Math.cos(a) * 34, oy = -46 + Math.sin(a) * 12;
        ctx.globalAlpha = 0.45; ctx.fillStyle = '#c084fc'; circle(ctx, ox, oy, 12); ctx.fill();
        ctx.globalAlpha = 0.92; circle(ctx, ox, oy, 3.6); ctx.fillStyle = i ? '#fde047' : '#e9d5ff'; ctx.fill();
      }
      ctx.restore();
    } else if (cls.id === 'knight') {
      /* 수호 기사: 방패 문양을 감싸는 황금 빛링 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34 + 0.14 * Math.sin(t * 3);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-22, -40, 20, 0, TAU); ctx.stroke(); ctx.restore();
    } else if (cls.id === 'archer') {
      /* 바람 궁수: 발밑 바람 소용돌이 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) { const a = t * 4 + i * Math.PI; ctx.beginPath(); ctx.arc(0, -8, 28 - i * 6, a, a + 1.1); ctx.stroke(); }
      ctx.restore();
    }

    /* ---------- 피격 플래시 ---------- */
    if (o.flash > 0) { ctx.globalAlpha = Math.min(0.6, o.flash * 4); ctx.fillStyle = '#fff'; circle(ctx, 0, -50, 36); ctx.fill(); }

    ctx.restore();
    ctx.restore();
    ctx.restore();
  }

  function drawPetEntity(ctx, h, t) {
    const eq = h.eq || M4.save.equipped || {};
    const pid = eq.pet;
    if (!pid || pid === 'p0') return;
    const def = (D.COSMETICS.pet || []).find(i => i.id === pid);
    if (!def || !def.art || def.art === 'none') return;
    const lv = h.remote ? Math.max(1, Math.min((D.PET_LV && D.PET_LV.max) || 20, Number(h.petLv) || 1)) : ((M4.petLvOf && M4.petLvOf(pid)) || 1);
    const st = h.petE || { x: h.x - 36, y: h.y + 8, moving: false };
    const stage = M4.petStage ? M4.petStage(lv) : (lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0);
    const sc = (0.82 + lv * 0.028) * (1 + stage * 0.085);
    const bob = Math.sin(t * 4.2 + h.slot) * 3 + (st.moving ? Math.abs(Math.sin(t * 10)) * 3 : 0);
    const px = st.x, py = st.y + bob;
    /* v19 진화 오라: Lv.5 진화(은은한 빛) · Lv.10 각성(화려한 오라+별가루) · Lv.15 초월(회전 마법진+날개빛) */
    if (stage >= 1) {
      const ac = def.color || '#fde047';
      const ar = stage >= 3 ? 58 : stage === 2 ? 44 : 30;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const grd = rg(ctx, px, py - 10, 2, ar, [[0, ac + (stage >= 2 ? 'aa' : '66')], [1, 'rgba(0,0,0,0)']]);
      ctx.fillStyle = grd; circle(ctx, px, py - 10, ar); ctx.fill();
      if (stage === 2) {
        for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.26; starPath(ctx, px + Math.cos(a) * 26, py - 12 + Math.sin(a * 1.3) * 16, 2.6 + (i % 2), a, 0.42); ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill(); }
      } else if (stage >= 3) {
        /* 초월: 돌아가는 마법진 링 + 별가루 8개 + 무지개 날개빛 */
        ctx.strokeStyle = ac; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(px, py - 4, 34, t * 1.2, t * 1.2 + 4.6); ctx.stroke();
        ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(px, py - 4, 42, -t * 0.9, -t * 0.9 + 5.2); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 8; i++) { const a = t * 2.2 + i * 0.785; starPath(ctx, px + Math.cos(a) * 34, py - 12 + Math.sin(a * 1.3) * 20, 3 + (i % 2), a, 0.42); ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#ffffff' : ac; ctx.fill(); }
      }
      ctx.restore();
    }
    /* 진화 직후 반짝임 */
    if (h.petEvoFx > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, h.petEvoFx);
      for (let i = 0; i < 8; i++) { const a = i * 0.785 + t * 3; starPath(ctx, px + Math.cos(a) * (18 + (1.2 - h.petEvoFx) * 40), py - 12 + Math.sin(a) * 22, 3.4, a, 0.42); ctx.fillStyle = '#fef08a'; ctx.fill(); }
      ctx.restore();
    }
    softShadow(ctx, px, py + 4, 16 * sc, 6 * sc, 0.45);
    ctx.save(); ctx.translate(px, py - 6); ctx.scale(sc, sc);
    if (h.face !== undefined && Math.cos(h.face) < -0.2) ctx.scale(-1, 1);
    drawPetArt(ctx, def.art, t + h.slot);
    ctx.restore();
  }

  function drawHeroEntity(ctx, h, t) {
    const active = h.slot === M4.active;
    const atkP = h.atkAnim > 0 ? 1 - (h.atkAnim / (h.atkDur || 0.24)) : 0;
    const eq = h.eq || M4.save.equipped;
    /* 대시 잔상 (Afterimage) — v18: 대시 중에는 무지개빛, 평상시에는 직업색 틴트 */
    const lvlH = h.remote ? (h.level || 1) : ((M4.save && M4.save.level) || 1);
    if (h.after && h.after.length) {
      const rbA = ['#f87171', '#fde047', '#4ade80', '#60a5fa'];
      for (let i = 0; i < h.after.length; i++) {
        const a = h.after[i];
        const k = Math.max(0, a.t / (a.max || 0.28));
        drawHeroFigure(ctx, a.x, a.y, {
          cls: a.cls, eq: a.eq || eq, enh: h.enh || M4.save.enh, level: lvlH, scale: (active ? 1.06 : 0.98) * (1 - (1 - k) * 0.04), t: t, walk: h.walkT, moving: false,
          attack: 0, face: a.face, flash: 0, alive: true, alpha: k * 0.32, seed: h.slot * 1.37
        });
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.3;
        ctx.fillStyle = (h.dashT > 0) ? rbA[i % 4] : ((h.clsDef && h.clsDef.trim) || '#93c5fd');
        ell(ctx, a.x, a.y - 46, 24, 36); ctx.fill(); ctx.restore();
      }
    }
    const spdMax = Math.max(1, h.st ? h.st.spd : 250);
    const run = clamp(Math.hypot(h.vx || 0, h.vy || 0) / spdMax, 0, 1.25), r1 = Math.min(1, run);
    const bounce = h.moving ? Math.abs(Math.sin(h.walkT * 10)) : 0;
    let sx = 1 - 0.035 * r1 + bounce * 0.045 * r1, sy = 1 + 0.055 * r1 - bounce * 0.06 * r1;
    if (h.dashT > 0 && h.alive) { sx = 1.14; sy = 0.9; }
    if (atkP > 0 && atkP < 0.3 && h.alive) { const ak = 1 - atkP / 0.3; sx += 0.05 * ak; sy -= 0.04 * ak; }
    drawHeroFigure(ctx, h.x, h.y, {
      cls: h.cls, eq, enh: h.enh || M4.save.enh, level: lvlH, active, run: r1, tilt: clamp((h.vx || 0) / spdMax, -1, 1) * 0.10, scale: active ? 1.06 : 0.98, t: t + h.slot * 1.7, walk: h.walkT, moving: h.moving,
      attack: atkP, face: h.face, flash: h.flash, alive: h.alive, alpha: h.iframe > 0 && h.alive && h.dashT > 0 ? 0.65 : 1,
      seed: h.slot * 1.37 + (h.x % 17) * 0.011, hurt: (h.flash || 0) > 0.06, sx, sy
    });
    if (h.alive) drawPetEntity(ctx, h, t);
    /* v19: 펫 보호막이 켜져 있으면 영웅을 감싸는 반투명 수정막 표시 */
    if (h.alive && h.petShieldT > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const pa = 0.42 + 0.22 * Math.sin(t * 6);
      ctx.strokeStyle = 'rgba(125,211,252,' + pa + ')'; ctx.lineWidth = 3;
      ell(ctx, h.x, h.y - 42, 36, 52); ctx.stroke();
      ctx.fillStyle = 'rgba(125,211,252,.09)'; ctx.fill();
      ctx.restore();
    }
    /* 꾸미기: 발자국 이펙트 */
    const trIt = (D.COSMETICS.trail || []).find(i => i.id === ((h.eq || M4.save.equipped || {}).trail)) || {};
    if (trIt.art && trIt.art !== 'none' && (h.moving || (h.dashT > 0))) {
      h.trailT = (h.trailT || 0) - 1;
      if (h.trailT <= 0) {
        h.trailT = 3;
        const tc = trIt.color || '#fde047';
        const isRb = trIt.art === 'rainbow' || trIt.art === 'rainbowcomet';
        if (M4.burst) M4.burst(h.x + (Math.random() - 0.5) * 16, h.y - 2, {
          count: isRb ? 2 : 1, colors: isRb ? ['#f87171', '#fde047', '#4ade80', '#60a5fa'] : [tc, '#ffffff'],
          speed: 26, life: 0.5, size: (trIt.art === 'comet' || trIt.art === 'rainbowcomet') ? 5.5 : 4, grav: trIt.art === 'petal' ? -18 : (trIt.art === 'starfeather' ? -26 : -6),
          shape: trIt.art === 'petal' ? 'dot' : 'star'
        });
      }
    }
    /* 대시 속도선 */
    if (h.dashT > 0 && h.alive) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7;
      ctx.strokeStyle = h.clsDef.trim; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      const aa = h.face + Math.PI;
      for (let i = 0; i < 6; i++) {
        const off = (i - 2.5) * 0.22; const r1 = 34 + (i % 2) * 12, r2 = r1 + 30;
        ctx.beginPath(); ctx.moveTo(h.x + Math.cos(aa + off) * r1, h.y - 26 + Math.sin(aa + off) * r1); ctx.lineTo(h.x + Math.cos(aa + off) * r2, h.y - 26 + Math.sin(aa + off) * r2); ctx.stroke();
      }
      ctx.restore();
    }
    /* 체력바 + 이름 + 조종 표시 */
    const bw = 62, bx = h.x - bw / 2, by = h.y - 124;
    if (h.alive) {
      rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(15,23,42,.78)'; ctx.fill();
      const hr = Math.max(0, h.hp / h.maxHp);
      rr(ctx, bx + 1, by + 1, (bw - 2) * hr, 6, 3); ctx.fillStyle = hr > 0.5 ? '#4ade80' : hr > 0.25 ? '#fbbf24' : '#f87171'; ctx.fill();
      rr(ctx, bx + 1, by + 1, (bw - 2) * hr, 3, 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
      const isRemoteHuman = h.remote && h.cid;
      text(ctx, (isRemoteHuman ? '🎮 ' : '') + h.name, h.x, by - (active ? 12 : 9), active ? 15 : 12, active ? '#fde047' : (isRemoteHuman ? '#7dd3fc' : '#e2e8f0'));
      /* 칭호 (장착한 경우 이름 위에 작게) */
      const eqH = h.eq || M4.save.equipped || {};
      const tiIt = (D.COSMETICS.title || []).find(i => i.id === eqH.title) || {};
      if (tiIt.label && (active || isRemoteHuman)) {
        ctx.save();
        ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(tiIt.label).width + 10;
        rr(ctx, h.x - tw / 2, by - (active ? 30 : 27) - 16, tw, 13, 6); ctx.fillStyle = 'rgba(15,23,42,.62)'; ctx.fill();
        text(ctx, tiIt.label, h.x, by - (active ? 30 : 27) - 9, 10, '#fde68a');
        ctx.restore();
      }
      /* 강화 +N 배지 (무기 강화 3 이상) — v19: +10/+15/+20/+25/+30 마다 배지 색이 달라짐 */
      const eW = Math.floor(Number((h.enh || {}).weapon) || 0);
      if (eW >= 3) {
        ctx.save();
        ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const lbl = '+' + eW;
        const bcol = eW >= 30 ? 'rgba(255,95,162,.96)' : eW >= 25 ? 'rgba(192,132,252,.95)' : eW >= 20 ? 'rgba(244,114,182,.95)' : eW >= 15 ? 'rgba(251,146,60,.95)' : eW >= 10 ? 'rgba(249,115,22,.92)' : eW >= 7 ? 'rgba(59,130,246,.92)' : 'rgba(59,130,246,.85)';
        const bwid = eW >= 10 ? 26 : 22;
        rr(ctx, bx + bw + 2, by - 2, bwid, 12, 5); ctx.fillStyle = bcol; ctx.fill();
        if (eW >= 25) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.2; rr(ctx, bx + bw + 2, by - 2, bwid, 12, 5); ctx.stroke(); }
        text(ctx, lbl, bx + bw + 2 + bwid / 2, by + 4, 9.5, '#ffffff');
        ctx.restore();
      }
      if (active) { text(ctx, '▼', h.x, by - 28 + Math.sin(t * 5) * 2, 14, '#fde047'); }
    } else {
      const left = Math.ceil(h.downT);
      rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(15,23,42,.78)'; ctx.fill();
      text(ctx, '부활 ' + left + '초', h.x, by - 11, 15, '#fca5a5');
    }
    /* 쿨타임 링(활성 영웅) */
    if (active && h.alive) {
      if (h.dashCd > 0) { ctx.beginPath(); ctx.arc(h.x - 30, h.y + 12, 7, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - h.dashCd / h.st.dashCd)); ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3; ctx.stroke(); }
    }
  }

  /* ============================================================ 몬스터 */
  function drawGolem(ctx, e, t) {
    const pal = e.kind === 'icegolem' ? { b: '#7dd3fc', b2: '#bae6fd', arm: '#38bdf8', eye: '#0c4a6e', crack: '#f0f9ff' }
      : e.kind === 'goldgolem' ? { b: '#eab308', b2: '#facc15', arm: '#ca8a04', eye: '#22d3ee', crack: '#fef08a' }
      : e.kind === 'lavagolem' ? { b: '#52525b', b2: '#3f3f46', arm: '#3f3f46', eye: '#fb923c', crack: '#f97316' }
      : e.kind === 'magnetgolem' ? { b: '#64748b', b2: '#94a3b8', arm: '#475569', eye: '#22d3ee', crack: '#38bdf8' }
      : e.kind === 'brushgolem' ? { b: '#475569', b2: '#334155', arm: '#1e293b', eye: '#fbbf24', crack: '#f8fafc' }
      : { b: '#d6b25e', b2: '#e3c172', arm: '#c49a45', eye: '#fb923c', crack: '#a16207' };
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
    if (e.kind === 'magnetgolem') {
      rr(ctx, -24, -90, 13, 22, 4); fs(ctx, '#ef4444', 2.4); rr(ctx, 11, -90, 13, 22, 4); fs(ctx, '#3b82f6', 2.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', -17.5, -81); ctx.fillText('S', 17.5, -81);
      const sp = 0.5 + 0.5 * Math.sin(t * 9 + e.uid);
      ctx.globalAlpha = 0.5 + 0.5 * sp; ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-24, -86); ctx.lineTo(-36, -92); ctx.lineTo(-40, -82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, -86); ctx.lineTo(36, -92); ctx.lineTo(40, -82); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (e.kind === 'brushgolem') {
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, -98); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -98); ctx.quadraticCurveTo(0, -116, 9, -98); ctx.closePath(); fs(ctx, '#f8fafc', 2.4);
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(-5, -104); ctx.lineTo(5, -104); ctx.lineTo(0, -116); ctx.closePath(); ctx.fill();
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
      case 'dunegolem': case 'goldgolem': case 'lavagolem': case 'magnetgolem': case 'brushgolem': case 'icegolem':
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
      /* ================= 🔬 별빛 과학 연구소 몬스터 ================= */
      case 'magnetbot': {
        const bob = Math.sin(t * 7 + e.uid) * 2;
        circle(ctx, -15, -6, 8); fs(ctx, '#334155', 2.6); circle(ctx, 15, -6, 8); fs(ctx, '#334155', 2.6);
        circle(ctx, -15, -6, 3); ctx.fillStyle = '#94a3b8'; ctx.fill(); circle(ctx, 15, -6, 3); ctx.fill();
        rr(ctx, -22, -54 + bob, 44, 42, 12); fs(ctx, '#38bdf8', 3.2);
        rr(ctx, -14, -48 + bob, 28, 14, 5); ctx.fillStyle = '#0f172a'; ctx.fill();
        circle(ctx, -7, -41 + bob, 4); ctx.fillStyle = '#67e8f9'; ctx.fill(); circle(ctx, 7, -41 + bob, 4); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-6, -24 + bob); ctx.lineTo(6, -24 + bob); ctx.stroke();
        rr(ctx, -19, -76 + bob, 12, 26, 4); fs(ctx, '#ef4444', 2.4); rr(ctx, 7, -76 + bob, 12, 26, 4); fs(ctx, '#3b82f6', 2.4);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', -13, -70 + bob); ctx.fillText('S', 13, -70 + bob);
        const sp = Math.sin(t * 12 + e.uid);
        if (sp > 0.4) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-7, -76 + bob); ctx.lineTo(0, -84 + bob); ctx.lineTo(7, -76 + bob); ctx.stroke(); }
        break;
      }
      case 'steamjelly': {
        const sq = 1 + Math.sin(t * 6 + e.uid) * 0.06;
        ctx.save(); ctx.scale(1 / Math.sqrt(sq), sq);
        const g = ctx.createLinearGradient(0, -50, 0, 0); g.addColorStop(0, '#f0f9ff'); g.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.bezierCurveTo(-36, -36, -22, -48, 0, -48); ctx.bezierCurveTo(22, -48, 36, -36, 30, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(ctx, -11, -35, 8, 4.4); ctx.fill();
        circle(ctx, -10, -24, 6); ctx.fillStyle = '#fff'; ctx.fill(); circle(ctx, 10, -24, 6); ctx.fill();
        circle(ctx, -9, -23, 3); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 11, -23, 3); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -14, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.restore();
        for (let i = 0; i < 3; i++) {
          const ph = (t * 0.7 + i * 0.33 + e.uid * 0.13) % 1;
          ctx.globalAlpha = 0.55 * (1 - ph);
          circle(ctx, -16 + i * 16 + Math.sin(t * 2 + i) * 4, -52 - ph * 26, 6 + ph * 6); ctx.fillStyle = '#e0f2fe'; ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'circuitbat': {
        const flap = Math.sin(t * 18 + e.uid) * 0.5 + 0.5;
        ctx.strokeStyle = '#0e7490'; ctx.fillStyle = 'rgba(103,232,249,.8)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-9, -30); ctx.quadraticCurveTo(-44, -58 - flap * 10, -40, -20); ctx.quadraticCurveTo(-26, -28, -9, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(9, -30); ctx.quadraticCurveTo(44, -58 - flap * 10, 40, -20); ctx.quadraticCurveTo(26, -28, 9, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(-26, -34); ctx.lineTo(-32, -28); ctx.moveTo(14, -30); ctx.lineTo(26, -34); ctx.lineTo(32, -28); ctx.stroke();
        circle(ctx, 0, -30, 14); fs(ctx, '#0e7490', 3);
        ctx.beginPath(); ctx.moveTo(-9, -40); ctx.lineTo(-10, -52); ctx.lineTo(-2, -42); ctx.closePath(); fs(ctx, '#0e7490', 2.2);
        ctx.beginPath(); ctx.moveTo(9, -40); ctx.lineTo(10, -52); ctx.lineTo(2, -42); ctx.closePath(); fs(ctx, '#0e7490', 2.2);
        circle(ctx, -5, -32, 3.4); ctx.fillStyle = '#e0f2fe'; ctx.fill(); circle(ctx, 5, -32, 3.4); ctx.fill();
        circle(ctx, -5, -32, 1.6); ctx.fillStyle = '#0f172a'; ctx.fill(); circle(ctx, 5, -32, 1.6); ctx.fill();
        break;
      }
      /* ================= 🏛️ 헤리티지 왕국 몬스터 ================= */
      case 'mappixie': {
        const bob = Math.sin(t * 3.5 + e.uid) * 4;
        ctx.translate(0, bob);
        const g = ctx.createRadialGradient(0, -36, 2, 0, -36, 40); g.addColorStop(0, 'rgba(251,207,232,.6)'); g.addColorStop(1, 'rgba(251,207,232,0)');
        ctx.fillStyle = g; circle(ctx, 0, -36, 40); ctx.fill();
        ctx.fillStyle = 'rgba(253,240,138,.8)'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-24, -42, 16, 8, -0.6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(24, -42, 16, 8, 0.6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(18, -2); ctx.lineTo(-18, -2); ctx.closePath(); fs(ctx, '#f472b6', 3);
        circle(ctx, 0, -46, 14); fs(ctx, '#fde68a', 3);
        circle(ctx, -5, -47, 3.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -47, 3.4); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -43, 3.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-10, -54); ctx.lineTo(-14, -66); ctx.lineTo(-4, -58); ctx.lineTo(0, -70); ctx.lineTo(4, -58); ctx.lineTo(14, -66); ctx.lineTo(10, -54); ctx.closePath(); fs(ctx, '#fbbf24', 2.2);
        ctx.save(); ctx.translate(22, -24); ctx.rotate(-0.4);
        rr(ctx, -9, -14, 18, 26, 3); fs(ctx, '#fef3c7', 2.2);
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.moveTo(-4, 0); ctx.lineTo(5, 0); ctx.moveTo(-4, 6); ctx.lineTo(2, 6); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'terracotta': {
        const st = Math.sin(t * 5 + e.uid) * 1.5;
        rr(ctx, -16, -14, 13, 14, 4); fs(ctx, '#8b4a2b', 2.6); rr(ctx, 3, -14, 13, 14, 4); fs(ctx, '#8b4a2b', 2.6);
        rr(ctx, -19, -50, 38, 38, 7); fs(ctx, '#c2703d', 3.2);
        ctx.strokeStyle = 'rgba(80,40,20,.55)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-19, -36); ctx.lineTo(19, -36); ctx.stroke();
        rr(ctx, -12, -46, 24, 8, 3); ctx.fillStyle = '#9a4f2c'; ctx.fill();
        ctx.fillStyle = '#c2703d'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; circle(ctx, -24, -34 + st, 9); ctx.fill(); ctx.stroke(); circle(ctx, 24, -34 - st, 9); ctx.fill(); ctx.stroke();
        circle(ctx, 0, -64, 14); fs(ctx, '#d98b5a', 3);
        rr(ctx, -14, -76, 28, 8, 4); fs(ctx, '#8b4a2b', 2.4); circle(ctx, 0, -80, 6); fs(ctx, '#8b4a2b', 2.2);
        circle(ctx, -5, -65, 2.8); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -65, 2.8); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, -57); ctx.lineTo(5, -57); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(28, -8); ctx.lineTo(28, -88); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(28, -88); ctx.lineTo(22, -76); ctx.lineTo(28, -80); ctx.lineTo(34, -76); ctx.closePath(); fs(ctx, '#cbd5e1', 2);
        break;
      }
      case 'mapguardian': {
        const bob = Math.sin(t * 2.2 + e.uid) * 5;
        ctx.translate(0, -8 + bob);
        const g = ctx.createRadialGradient(0, -34, 4, 0, -34, 56); g.addColorStop(0, 'rgba(253,230,138,.5)'); g.addColorStop(1, 'rgba(253,230,138,0)');
        ctx.fillStyle = g; circle(ctx, 0, -34, 56); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-20, -58); ctx.lineTo(20, -58); ctx.quadraticCurveTo(34, -24, 22, 0); ctx.lineTo(-22, 0); ctx.quadraticCurveTo(-34, -24, -20, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(14, -40); ctx.moveTo(-16, -28); ctx.lineTo(16, -28); ctx.stroke();
        circle(ctx, 0, -62, 26); fs(ctx, '#fbbf24', 3.6);
        circle(ctx, 0, -62, 19); ctx.fillStyle = '#fffbeb'; ctx.fill(); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.4; ctx.stroke();
        const a = t * 1.4 + e.uid;
        ctx.save(); ctx.translate(0, -62); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fillStyle = '#dc2626'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fillStyle = '#2563eb'; ctx.fill();
        ctx.restore();
        circle(ctx, 0, -62, 4); ctx.fillStyle = '#1e293b'; ctx.fill();
        circle(ctx, -9, -66, 3.2); ctx.fillStyle = '#0f172a'; ctx.fill(); circle(ctx, 9, -66, 3.2); ctx.fill();
        for (let i = 0; i < 2; i++) { const aa = t * 1.1 + i * Math.PI; const sx2 = Math.cos(aa) * 44, sy2 = -44 + Math.sin(aa) * 10; rr(ctx, sx2 - 9, sy2 - 13, 18, 26, 3); fs(ctx, '#fde68a', 2.2); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx2 - 4, sy2 - 6); ctx.lineTo(sx2 + 4, sy2 - 6); ctx.moveTo(sx2 - 4, sy2); ctx.lineTo(sx2 + 5, sy2); ctx.stroke(); }
        break;
      }
      case 'moondragon': {
        const bob = Math.sin(t * 2 + e.uid) * 4;
        const flap = Math.sin(t * 3) * 14;
        const g0 = ctx.createRadialGradient(0, -50, 10, 0, -50, 120); g0.addColorStop(0, 'rgba(167,139,250,.4)'); g0.addColorStop(1, 'rgba(167,139,250,0)');
        ctx.fillStyle = g0; circle(ctx, 0, -50, 120); ctx.fill();
        ctx.fillStyle = '#a78bfa'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(-16, -66 + bob); ctx.quadraticCurveTo(-82, -128 - flap, -72, -34 + bob); ctx.quadraticCurveTo(-46, -54, -14, -42 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(16, -66 + bob); ctx.quadraticCurveTo(82, -128 - flap, 72, -34 + bob); ctx.quadraticCurveTo(46, -54, 14, -42 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-44, -70 - flap * 0.4, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.arc(-39, -73 - flap * 0.4, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(44, -70 - flap * 0.4, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.arc(49, -73 - flap * 0.4, 9, 0, TAU); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-20, -20 + bob); ctx.quadraticCurveTo(-66, -10, -60, -48); ctx.stroke();
        ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 13; ctx.stroke();
        ell(ctx, 0, -42 + bob, 36, 34); fs(ctx, '#ddd6fe', 4);
        ell(ctx, 0, -34 + bob, 22, 20); ctx.fillStyle = '#f5f3ff'; ctx.fill();
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 10, -74 + bob - i * 2); ctx.lineTo(-8 + i * 10, -94 + bob - i * 2); ctx.lineTo(-2 + i * 10, -74 + bob - i * 2); ctx.closePath(); fs(ctx, '#8b5cf6', 2.6); }
        rr(ctx, 8, -98 + bob, 26, 40, 10); fs(ctx, '#ddd6fe', 4);
        circle(ctx, 34, -108 + bob, 22); fs(ctx, '#ede9fe', 4);
        ctx.beginPath(); ctx.moveTo(46, -108 + bob); ctx.lineTo(70, -100 + bob); ctx.lineTo(46, -94 + bob); ctx.closePath(); fs(ctx, '#c4b5fd', 3);
        ctx.beginPath(); ctx.moveTo(22, -124 + bob); ctx.lineTo(14, -150 + bob); ctx.lineTo(32, -130 + bob); ctx.closePath(); fs(ctx, '#f5f3ff', 3);
        ctx.beginPath(); ctx.moveTo(38, -126 + bob); ctx.lineTo(40, -152 + bob); ctx.lineTo(50, -126 + bob); ctx.closePath(); fs(ctx, '#f5f3ff', 3);
        circle(ctx, 34, -112 + bob, 5.4); ctx.fillStyle = '#7c3aed'; ctx.fill(); circle(ctx, 35, -113 + bob, 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(34, -134 + bob); ctx.lineTo(40, -140 + bob); ctx.lineTo(46, -132 + bob); ctx.lineTo(40, -124 + bob); ctx.lineTo(34, -130 + bob); ctx.closePath(); fs(ctx, '#fde68a', 2.4);
        rr(ctx, -24, -14, 18, 14, 5); fs(ctx, '#c4b5fd', 3); rr(ctx, 8, -14, 18, 14, 5); fs(ctx, '#c4b5fd', 3);
        const ob = Math.sin(t * 4) * 2;
        circle(ctx, 70, -64 + bob + ob, 12); ctx.fillStyle = 'rgba(253,230,138,.4)'; ctx.fill();
        circle(ctx, 70, -64 + bob + ob, 7); fs(ctx, '#fde68a', 2.4);
        break;
      }
      case 'chronoknight': {
        const pulse = Math.sin(t * 3 + e.uid) * 3;
        ctx.fillStyle = '#3b0764'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-24, -56); ctx.lineTo(24, -56); ctx.quadraticCurveTo(36 + pulse, -22, 22 + pulse, 2); ctx.lineTo(-22 + pulse, 2); ctx.quadraticCurveTo(-36 + pulse, -22, -24, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
        rr(ctx, -21, -16, 18, 16, 5); fs(ctx, '#1e1b4b', 3); rr(ctx, 3, -16, 18, 16, 5); fs(ctx, '#1e1b4b', 3);
        rr(ctx, -24, -62, 48, 46, 12); fs(ctx, '#92400e', 3.8);
        rr(ctx, -16, -56, 32, 22, 8); ctx.fillStyle = '#f59e0b'; ctx.fill();
        const ga = t * 2; ctx.save(); ctx.translate(0, -45); ctx.rotate(ga); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -11); ctx.stroke(); } ctx.restore();
        circle(ctx, 0, -45, 4); ctx.fillStyle = '#fef3c7'; ctx.fill();
        circle(ctx, -32, -44 + pulse * 0.5, 12); fs(ctx, '#78350f', 3.4);
        ctx.save(); ctx.translate(38, -48); ctx.rotate(Math.sin(t * 1.5) * 0.08);
        circle(ctx, 0, 0, 22); fs(ctx, '#fbbf24', 3.6);
        circle(ctx, 0, 0, 16); ctx.fillStyle = '#fffbeb'; ctx.fill(); ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -11); ctx.moveTo(0, 0); ctx.lineTo(8, 3); ctx.stroke();
        for (let i = 0; i < 4; i++) { const aa = i * Math.PI / 2; circle(ctx, Math.cos(aa) * 13, Math.sin(aa) * 13, 1.5); ctx.fillStyle = '#92400e'; ctx.fill(); }
        circle(ctx, 0, 0, 2.6); ctx.fillStyle = '#1e293b'; ctx.fill();
        ctx.restore();
        circle(ctx, 0, -80, 22); fs(ctx, '#b45309', 3.8);
        rr(ctx, -22, -90, 44, 14, 6); fs(ctx, '#fbbf24', 3);
        rr(ctx, -15, -82, 30, 9, 4); ctx.fillStyle = '#0f172a'; ctx.fill();
        circle(ctx, -7, -78, 3.4); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 7, -78, 3.4); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-4, -94); ctx.quadraticCurveTo(-24, -122, -50, -112); ctx.quadraticCurveTo(-24, -112, -4, -100); ctx.closePath(); fs(ctx, '#fef3c7', 2.6);
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(0, -98); ctx.lineTo(14, -112); ctx.lineTo(8, -96); ctx.closePath(); fs(ctx, '#fbbf24', 2.4);
        ctx.save(); ctx.translate(-40, -56); ctx.rotate(-0.16 + Math.sin(t * 1.8) * 0.06);
        ctx.fillStyle = '#78350f'; rr(ctx, -3.5, -78, 7, 102, 3); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-16, -78); ctx.lineTo(0, -104); ctx.lineTo(16, -78); ctx.lineTo(8, -78); ctx.lineTo(0, -92); ctx.lineTo(-8, -78); ctx.closePath(); fs(ctx, '#fbbf24', 2.8);
        circle(ctx, 0, -112, 8); fs(ctx, '#fde047', 2.4);
        ctx.restore();
        break;
      }
      /* ================= 📚 이야기 도서관 숲 몬스터 ================= */
      case 'bookworm': {
        const squirm = Math.sin(t * 8 + e.uid) * 3;
        ctx.strokeStyle = '#065f46'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const y = -10 - i * 12;
          circle(ctx, -14 + squirm * 0.4, y, 13 - i); fs(ctx, i % 2 ? '#34d399' : '#6ee7b7', 2.6);
        }
        circle(ctx, 14 + squirm, -38, 15); fs(ctx, '#34d399', 3);
        ctx.fillStyle = '#ffffff'; circle(ctx, 18 + squirm, -42, 5); ctx.fill(); circle(ctx, 19 + squirm, -42, 2.4); ctx.fillStyle = OUT; ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(18 + squirm, -33, 4, 0.2 * Math.PI, 0.9 * Math.PI); ctx.stroke();
        rr(ctx, -10, -30, 20, 14, 3); fs(ctx, '#fffbeb', 2.2);
        ctx.strokeStyle = 'rgba(150,130,95,.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(6, -26); ctx.moveTo(-6, -22); ctx.lineTo(3, -22); ctx.stroke();
        break;
      }
      case 'storyfox': {
        const bob = Math.sin(t * 10 + e.uid) * 1.6;
        ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-20, -26); ctx.quadraticCurveTo(-42, -34, -34, -10); ctx.stroke();
        ctx.fillStyle = '#7c2d12'; [-18, -6, 6, 16].forEach((lx, i) => { rr(ctx, lx, -14 - (i % 2) * 2, 8, 14, 3); ctx.fill(); });
        ell(ctx, 0, -26 + bob, 27, 17); fs(ctx, '#fb923c', 3);
        ell(ctx, 0, -20 + bob, 16, 8); ctx.fillStyle = '#fed7aa'; ctx.fill();
        circle(ctx, 20, -36 + bob, 14); fs(ctx, '#fdba74', 3);
        ctx.beginPath(); ctx.moveTo(10, -46 + bob); ctx.lineTo(12, -60 + bob); ctx.lineTo(21, -48 + bob); ctx.closePath(); fs(ctx, '#f97316', 2.4);
        ctx.beginPath(); ctx.moveTo(26, -46 + bob); ctx.lineTo(30, -60 + bob); ctx.lineTo(34, -46 + bob); ctx.closePath(); fs(ctx, '#f97316', 2.4);
        ctx.beginPath(); ctx.moveTo(31, -32 + bob); ctx.lineTo(42, -28 + bob); ctx.lineTo(31, -24 + bob); ctx.closePath(); fs(ctx, '#fff7ed', 2);
        circle(ctx, 23, -38 + bob, 3); ctx.fillStyle = OUT; ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(20, -28 + bob, 4, 0.1 * Math.PI, 0.8 * Math.PI); ctx.stroke();
        break;
      }
      case 'pageowl': {
        const flap = Math.sin(t * 12 + e.uid) * 0.5 + 0.5;
        ctx.translate(0, Math.sin(t * 4 + e.uid) * 3);
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-12, -38); ctx.quadraticCurveTo(-44, -50 - flap * 8, -36, -18); ctx.quadraticCurveTo(-24, -28, -10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, -38); ctx.quadraticCurveTo(44, -50 - flap * 8, 36, -18); ctx.quadraticCurveTo(24, -28, 10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
        ell(ctx, 0, -30, 20, 22); fs(ctx, '#fffbeb', 3);
        ctx.strokeStyle = 'rgba(180,160,110,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-14, -38); ctx.lineTo(14, -38); ctx.moveTo(-16, -30); ctx.lineTo(16, -30); ctx.moveTo(-14, -22); ctx.lineTo(14, -22); ctx.stroke();
        circle(ctx, -7, -40, 6); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 7, -40, 6); ctx.fill();
        circle(ctx, -7, -40, 2.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 7, -40, 2.6); ctx.fill();
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(4, -28); ctx.lineTo(-4, -28); ctx.closePath(); ctx.fill();
        rr(ctx, -8, -58, 16, 6, 3); fs(ctx, '#1e293b', 2.2);
        break;
      }
      case 'storykeeper': {
        const bob = Math.sin(t * 2.2 + e.uid) * 5;
        ctx.translate(0, -6 + bob);
        const g = ctx.createRadialGradient(0, -34, 4, 0, -34, 58); g.addColorStop(0, 'rgba(52,211,153,.45)'); g.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = g; circle(ctx, 0, -34, 58); ctx.fill();
        ctx.fillStyle = '#065f46'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-22, -56); ctx.lineTo(22, -56); ctx.quadraticCurveTo(34, -24, 22, 0); ctx.lineTo(-22, 0); ctx.quadraticCurveTo(-34, -24, -22, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#047857'; rr(ctx, -14, -48, 28, 34, 6); ctx.fill();
        ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-9, -42 + i * 10); ctx.lineTo(9, -42 + i * 10); ctx.stroke(); }
        circle(ctx, 0, -66, 26); fs(ctx, '#fbbf24', 3.6);
        circle(ctx, 0, -66, 19); ctx.fillStyle = '#fffbeb'; ctx.fill(); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -70); ctx.lineTo(8, -66); ctx.moveTo(-8, -62); ctx.lineTo(8, -64); ctx.stroke();
        ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(10, -80); ctx.lineTo(0, -68); ctx.lineTo(-10, -80); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 2; i++) {
          const aa = t * 1.2 + i * Math.PI; const bx = Math.cos(aa) * 46, by = -40 + Math.sin(aa) * 12;
          ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t + i) * 0.5);
          ctx.setLineDash([3, 2]); ctx.strokeStyle = 'rgba(52,211,153,.5)'; ctx.lineWidth = 1.2;
          ctx.fillStyle = '#fffbeb'; ctx.fillRect(-9, -11, 18, 22); ctx.strokeRect(-9, -11, 18, 22); ctx.setLineDash([]);
          ctx.restore();
        }
        break;
      }
      /* ================= ☁️ 낱말 구름 성 몬스터 ================= */
      case 'wordpuff': {
        const sq = 1 + Math.sin(t * 5 + e.uid) * 0.06;
        ctx.save(); ctx.scale(1 / Math.sqrt(sq), sq);
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath();
        circle(ctx, -18, -12, 14); ctx.fill(); ctx.stroke();
        circle(ctx, 18, -12, 14); ctx.fill(); ctx.stroke();
        circle(ctx, 0, -24, 20); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0e7ff'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI); ctx.fill();
        circle(ctx, -7, -20, 5); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 7, -20, 5); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -12, 4, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
        ctx.restore();
        text(ctx, ['가', '나', '글'][Math.floor(e.uid) % 3], 0, -44 - Math.sin(t * 3) * 3, 15, '#7c3aed', 'center', false);
        break;
      }
      case 'hangulbee': {
        const flap = Math.sin(t * 30 + e.uid) * 0.5 + 0.5;
        ctx.fillStyle = 'rgba(224,242,254,.8)'; ell(ctx, -6, -46 - flap * 5, 14, 7); ctx.fill(); ell(ctx, 8, -46 - flap * 5, 14, 7); ctx.fill();
        ell(ctx, 0, -26, 20, 16); ctx.fillStyle = '#fbbf24'; ctx.fill();
        ctx.save(); ell(ctx, 0, -26, 20, 16); ctx.clip(); ctx.fillStyle = '#7c3aed'; ctx.fillRect(-8, -46, 5, 42); ctx.fillRect(3, -46, 5, 42); ctx.restore();
        ell(ctx, 0, -26, 20, 16); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(0, 1); ctx.lineTo(5, -10); ctx.closePath(); fs(ctx, '#7c3aed', 2);
        circle(ctx, -6, -30, 4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 6, -30, 4); ctx.fill();
        break;
      }
      case 'spellspirit': {
        const bob = Math.sin(t * 3 + e.uid) * 3;
        ctx.translate(0, bob);
        const g = ctx.createRadialGradient(0, -30, 3, 0, -30, 40); g.addColorStop(0, 'rgba(196,181,253,.55)'); g.addColorStop(1, 'rgba(196,181,253,0)');
        ctx.fillStyle = g; circle(ctx, 0, -30, 40); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(20, -34, 14, -6); ctx.lineTo(-14, -6); ctx.quadraticCurveTo(-20, -34, 0, -58); ctx.closePath(); fs(ctx, '#c4b5fd', 3);
        circle(ctx, -6, -36, 3.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 6, -36, 3.4); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -28, 4, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
        ctx.save(); ctx.translate(-20, -46); ctx.rotate(-0.3); ctx.fillStyle = '#7c3aed'; ctx.fillRect(-2, -2, 4, 16); ctx.fillStyle = '#fde047'; circle(ctx, 0, -4, 4); ctx.fill(); ctx.restore();
        break;
      }
      case 'wordqueen': {
        const pulse = Math.sin(t * 3 + e.uid) * 3;
        ctx.fillStyle = '#4c1d95'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-24, -56); ctx.lineTo(24, -56); ctx.quadraticCurveTo(36 + pulse, -22, 22 + pulse, 2); ctx.lineTo(-22 + pulse, 2); ctx.quadraticCurveTo(-36 + pulse, -22, -24, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a78bfa'; rr(ctx, -16, -50, 32, 30, 8); ctx.fill();
        text(ctx, '한', 0, -28, 18, '#f5f3ff', 'center', false);
        circle(ctx, -32, -40 + pulse * 0.5, 12); fs(ctx, '#6d28d9', 3.4); circle(ctx, 32, -40 - pulse * 0.5, 12); fs(ctx, '#6d28d9', 3.4);
        circle(ctx, 0, -74, 24); fs(ctx, '#c4b5fd', 3.6);
        circle(ctx, -8, -78, 3.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 8, -78, 3.6); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -70, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-16, -92); ctx.lineTo(-20, -110); ctx.lineTo(-6, -98); ctx.lineTo(0, -114); ctx.lineTo(6, -98); ctx.lineTo(20, -110); ctx.lineTo(16, -92); ctx.closePath(); fs(ctx, '#fde047', 2.6);
        for (let i = 0; i < 3; i++) { const a = t * 1.3 + i * 2.09; starPath(ctx, Math.cos(a) * 34, -60 + Math.sin(a) * 14, 4, t + i, 0.35); ctx.fillStyle = '#fef08a'; ctx.fill(); }
        break;
      }
      case 'bookwyrm': {
        const bob = Math.sin(t * 2 + e.uid) * 4;
        const flap = Math.sin(t * 2.6) * 16;
        const g0 = ctx.createRadialGradient(0, -50, 10, 0, -50, 120); g0.addColorStop(0, 'rgba(52,211,153,.35)'); g0.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = g0; circle(ctx, 0, -50, 120); ctx.fill();
        ctx.fillStyle = '#6ee7b7'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.6;
        for (const sgn of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(sgn * 14, -66 + bob); ctx.quadraticCurveTo(sgn * 78, -126 - flap, sgn * 70, -34 + bob); ctx.quadraticCurveTo(sgn * 44, -54, sgn * 12, -42 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(-46 + i * 4, -72 - flap * 0.4 + i * 9); ctx.rotate(-0.3 + i * 0.3); ctx.fillRect(-10, -12, 20, 24); ctx.strokeRect(-10, -12, 20, 24); ctx.restore(); }
        for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(46 - i * 4, -72 - flap * 0.4 + i * 9); ctx.rotate(0.3 - i * 0.3); ctx.fillRect(-10, -12, 20, 24); ctx.strokeRect(-10, -12, 20, 24); ctx.restore(); }
        ctx.strokeStyle = OUT; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-18, -20 + bob); ctx.quadraticCurveTo(-60, -8, -54, -44); ctx.stroke();
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 13; ctx.stroke();
        ell(ctx, 0, -42 + bob, 36, 34); fs(ctx, '#a7f3d0', 4);
        ell(ctx, 0, -34 + bob, 22, 20); ctx.fillStyle = '#f0fdf4'; ctx.fill();
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 10, -74 + bob - i * 2); ctx.lineTo(-8 + i * 10, -92 + bob - i * 2); ctx.lineTo(-2 + i * 10, -74 + bob - i * 2); ctx.closePath(); fs(ctx, '#10b981', 2.6); }
        rr(ctx, 8, -98 + bob, 26, 40, 10); fs(ctx, '#a7f3d0', 4);
        circle(ctx, 34, -108 + bob, 22); fs(ctx, '#d1fae5', 4);
        ctx.beginPath(); ctx.moveTo(46, -108 + bob); ctx.lineTo(70, -100 + bob); ctx.lineTo(46, -94 + bob); ctx.closePath(); fs(ctx, '#6ee7b7', 3);
        ctx.beginPath(); ctx.moveTo(22, -124 + bob); ctx.lineTo(14, -148 + bob); ctx.lineTo(32, -130 + bob); ctx.closePath(); fs(ctx, '#fffbeb', 3);
        ctx.beginPath(); ctx.moveTo(38, -126 + bob); ctx.lineTo(40, -150 + bob); ctx.lineTo(50, -126 + bob); ctx.closePath(); fs(ctx, '#fffbeb', 3);
        circle(ctx, 34, -112 + bob, 5.4); ctx.fillStyle = '#059669'; ctx.fill(); circle(ctx, 35, -113 + bob, 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.save(); ctx.translate(-34, -104 + bob); ctx.rotate(-0.2); ctx.fillStyle = '#fffbeb'; ctx.fillRect(-13, -16, 26, 32); ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2; ctx.strokeRect(-13, -16, 26, 32);
        ctx.strokeStyle = 'rgba(180,150,90,.7)'; ctx.lineWidth = 1.2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-8, -8 + i * 8); ctx.lineTo(8, -8 + i * 8); ctx.stroke(); } ctx.restore();
        rr(ctx, -24, -14, 18, 14, 5); fs(ctx, '#6ee7b7', 3); rr(ctx, 8, -14, 18, 14, 5); fs(ctx, '#6ee7b7', 3);
        break;
      }
      case 'hangeulking': {
        const pulse = Math.sin(t * 4 + e.uid) * 4;
        const g = ctx.createRadialGradient(0, -52, 12, 0, -52, 104); g.addColorStop(0, 'rgba(167,139,250,.45)'); g.addColorStop(1, 'rgba(167,139,250,0)');
        ctx.fillStyle = g; circle(ctx, 0, -52, 104 + pulse); ctx.fill();
        ctx.fillStyle = '#5b21b6'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(-28, -60); ctx.lineTo(28, -60); ctx.quadraticCurveTo(40 + pulse, -24, 26 + pulse, 2); ctx.lineTo(-26 + pulse, 2); ctx.quadraticCurveTo(-40 + pulse, -24, -28, -60); ctx.closePath(); ctx.fill(); ctx.stroke();
        rr(ctx, -24, -18, 20, 18, 6); fs(ctx, '#3b0764', 3); rr(ctx, 4, -18, 20, 18, 6); fs(ctx, '#3b0764', 3);
        rr(ctx, -28, -66, 56, 50, 14); fs(ctx, '#7c3aed', 4);
        text(ctx, '한글', 0, -42, 17, '#f5f3ff', 'center', false);
        circle(ctx, -38, -50 + pulse * 0.5, 14); fs(ctx, '#6d28d9', 3.4); circle(ctx, 38, -50 - pulse * 0.5, 14); fs(ctx, '#6d28d9', 3.4);
        circle(ctx, 0, -92, 28); fs(ctx, '#c4b5fd', 4);
        ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.moveTo(-20, -112); ctx.lineTo(-24, -136); ctx.lineTo(-8, -120); ctx.lineTo(0, -140); ctx.lineTo(8, -120); ctx.lineTo(24, -136); ctx.lineTo(20, -112); ctx.closePath(); fs(ctx, '#fbbf24', 3);
        circle(ctx, -9, -94, 6); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 9, -94, 6); ctx.fill();
        ctx.fillStyle = OUT; rr(ctx, -13, -98, 9, 5, 2); ctx.fill(); rr(ctx, 4, -98, 9, 5, 2); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11, -82); ctx.quadraticCurveTo(0, -74, 11, -82); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-8, -80); ctx.lineTo(-5, -72); ctx.lineTo(-2, -79); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, -80); ctx.lineTo(5, -72); ctx.lineTo(2, -79); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 4; i++) {
          const a = t * 1.1 + i * 1.57;
          ctx.save(); ctx.translate(Math.cos(a) * 54, -70 + Math.sin(a) * 20);
          ctx.fillStyle = 'rgba(233,213,255,.95)'; rr(ctx, -10, -10, 20, 20, 4); ctx.fill();
          text(ctx, ['가', '글', '말', '힘'][i], 0, 1, 13, '#4c1d95', 'center', false);
          ctx.restore();
        }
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
      /* ================= v18 신규 몬스터 17종 (고유 실루엣) ================= */
      case 'goblin': {
        const bob = Math.sin(t * 9 + e.uid) * 1.6;
        rr(ctx, -13, -16, 9, 16, 4); fs(ctx, '#3f6212', 2.6); rr(ctx, 4, -16, 9, 16, 4); fs(ctx, '#3f6212', 2.6);
        rr(ctx, -15, -42 + bob, 30, 28, 9); fs(ctx, '#65a30d', 3);
        rr(ctx, -15, -30 + bob, 30, 7, 3); ctx.fillStyle = '#365314'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-16, -58 + bob); ctx.lineTo(-34, -70 + bob); ctx.lineTo(-14, -66 + bob); ctx.closePath(); fs(ctx, '#84cc16', 2.6);
        ctx.beginPath(); ctx.moveTo(16, -58 + bob); ctx.lineTo(34, -70 + bob); ctx.lineTo(14, -66 + bob); ctx.closePath(); fs(ctx, '#84cc16', 2.6);
        circle(ctx, 0, -60 + bob, 16); fs(ctx, '#84cc16', 3);
        ell(ctx, -6, -62 + bob, 4.2, 3.4); ctx.fillStyle = '#fde047'; ctx.fill(); ell(ctx, 6, -62 + bob, 4.2, 3.4); ctx.fill();
        circle(ctx, -5.5, -62 + bob, 1.7); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 6.5, -62 + bob, 1.7); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, -52 + bob); ctx.lineTo(7, -52 + bob); ctx.stroke();
        ctx.save(); ctx.translate(16, -34 + bob); ctx.rotate(-0.5 + Math.sin(t * 6 + e.uid) * 0.15);
        rr(ctx, -2.5, -2, 5, 12, 2); ctx.fillStyle = '#78350f'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(0, -32); ctx.lineTo(5, -2); ctx.closePath(); fs(ctx, '#e2e8f0', 2.2);
        ctx.restore();
        break;
      }
      case 'mushroom': {
        const bob = Math.sin(t * 3 + e.uid) * 2;
        rr(ctx, -13, -30, 26, 30, 10); fs(ctx, '#f5f3ff', 2.8);
        circle(ctx, -5.5, -16, 3.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5.5, -16, 3.4); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -10, 4, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-28, -28 + bob); ctx.quadraticCurveTo(-26, -60 + bob, 0, -62 + bob); ctx.quadraticCurveTo(26, -60 + bob, 28, -28 + bob); ctx.quadraticCurveTo(0, -22 + bob, -28, -28 + bob); ctx.closePath();
        fs(ctx, '#c026d3', 3.2);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        circle(ctx, -13, -44 + bob, 5); ctx.fill(); circle(ctx, 9, -50 + bob, 6.4); ctx.fill(); circle(ctx, 17, -35 + bob, 3.6); ctx.fill(); circle(ctx, -3, -33 + bob, 3); ctx.fill();
        for (let i = 0; i < 3; i++) { const a = t * 1.4 + i * 2.1; circle(ctx, Math.cos(a) * 20, -66 + Math.sin(a * 1.3) * 6, 3.2 + (i % 2)); ctx.fillStyle = 'rgba(233,213,255,.75)'; ctx.fill(); ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.4; ctx.stroke(); }
        break;
      }
      case 'cactusfairy': {
        const bob = Math.sin(t * 4 + e.uid) * 3;
        ctx.translate(0, bob * 0.5);
        ctx.fillStyle = 'rgba(134,239,172,.7)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-10, -34); ctx.quadraticCurveTo(-34, -52 - bob, -26, -30); ctx.quadraticCurveTo(-18, -30, -10, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -34); ctx.quadraticCurveTo(34, -52 - bob, 26, -30); ctx.quadraticCurveTo(18, -30, 10, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
        rr(ctx, -12, -44, 24, 44, 12); fs(ctx, '#22c55e', 3);
        rr(ctx, -5, -44, 4, 44, 2); ctx.fillStyle = 'rgba(187,247,208,.5)'; ctx.fill();
        rr(ctx, -26, -30, 14, 8, 4); fs(ctx, '#16a34a', 2.6); rr(ctx, 12, -34, 14, 8, 4); fs(ctx, '#16a34a', 2.6);
        ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-12, -38 + i * 8); ctx.lineTo(-19, -40 + i * 8); ctx.moveTo(12, -38 + i * 8); ctx.lineTo(19, -40 + i * 8); ctx.stroke(); }
        circle(ctx, -5, -26, 3); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -26, 3); ctx.fill();
        circle(ctx, -4, -27, 1.1); ctx.fillStyle = '#fff'; ctx.fill(); circle(ctx, 6, -27, 1.1); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -19, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; circle(ctx, Math.cos(a) * 8, -48 + Math.sin(a) * 4, 4.6); ctx.fillStyle = '#f472b6'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.stroke(); }
        circle(ctx, 0, -48, 4.4); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.stroke();
        break;
      }
      case 'sandscorpion': {
        ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-14, -12 + i * 5); ctx.lineTo(-32, -4 + i * 7); ctx.moveTo(14, -12 + i * 5); ctx.lineTo(32, -4 + i * 7); ctx.stroke(); }
        ell(ctx, 0, -16, 18, 12); fs(ctx, '#ea580c', 3);
        ell(ctx, 0, -26, 13, 10); fs(ctx, '#f97316', 2.8);
        const tw = Math.sin(t * 4 + e.uid) * 4;
        ctx.strokeStyle = OUT; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, -32); ctx.quadraticCurveTo(18, -58, 4 + tw, -72); ctx.stroke();
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(0, -32); ctx.quadraticCurveTo(18, -58, 4 + tw, -72); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4 + tw, -72); ctx.lineTo(-2 + tw, -86); ctx.lineTo(10 + tw, -76); ctx.closePath(); fs(ctx, '#dc2626', 2.2);
        ell(ctx, -24, -28, 10, 7); fs(ctx, '#f97316', 2.6); ell(ctx, 24, -28, 10, 7); fs(ctx, '#f97316', 2.6);
        ctx.beginPath(); ctx.moveTo(-34, -28); ctx.lineTo(-24, -34); ctx.lineTo(-22, -28); ctx.closePath(); fs(ctx, '#fdba74', 1.8);
        ctx.beginPath(); ctx.moveTo(34, -28); ctx.lineTo(24, -34); ctx.lineTo(22, -28); ctx.closePath(); fs(ctx, '#fdba74', 1.8);
        circle(ctx, -5, -30, 3); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 5, -30, 3); ctx.fill(); circle(ctx, -5, -30, 1.2); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 5, -30, 1.2); ctx.fill();
        break;
      }
      case 'snowwolf': {
        const bob = Math.sin(t * 11 + e.uid) * 1.5;
        ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-22, -28); ctx.quadraticCurveTo(-46, -40, -34, -12); ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-22, -28); ctx.quadraticCurveTo(-46, -40, -34, -12); ctx.stroke();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7.4; ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; [-18, -6, 6, 17].forEach((lx, i) => { rr(ctx, lx, -15 - (i % 2) * 2, 8, 15, 3); ctx.fill(); });
        ell(ctx, 0, -27 + bob, 27, 16); fs(ctx, '#f8fafc', 3);
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-12 + i * 9, -40 + bob); ctx.lineTo(-8 + i * 9, -54 + bob); ctx.lineTo(-3 + i * 9, -40 + bob); ctx.closePath(); fs(ctx, '#7dd3fc', 2.2); }
        circle(ctx, 19, -36 + bob, 14); fs(ctx, '#f1f5f9', 3);
        ctx.beginPath(); ctx.moveTo(26, -32 + bob); ctx.lineTo(40, -28 + bob); ctx.lineTo(26, -24 + bob); ctx.closePath(); fs(ctx, '#e2e8f0', 2.2);
        ctx.beginPath(); ctx.moveTo(10, -46 + bob); ctx.lineTo(10, -60 + bob); ctx.lineTo(19, -49 + bob); ctx.closePath(); fs(ctx, '#bae6fd', 2.2);
        ctx.beginPath(); ctx.moveTo(23, -47 + bob); ctx.lineTo(27, -60 + bob); ctx.lineTo(32, -46 + bob); ctx.closePath(); fs(ctx, '#bae6fd', 2.2);
        circle(ctx, 22, -38 + bob, 3.2); ctx.fillStyle = '#0ea5e9'; ctx.fill(); circle(ctx, 23, -39 + bob, 1.2); ctx.fillStyle = '#fff'; ctx.fill();
        break;
      }
      case 'magmaslime': {
        const sq = 1 + Math.sin(t * 6 + e.uid) * 0.08;
        ctx.save(); ctx.scale(1 / Math.sqrt(sq), sq);
        ctx.fillStyle = '#f97316'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.bezierCurveTo(-36, -36, -22, -50, 0, -50); ctx.bezierCurveTo(22, -50, 36, -36, 30, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(253,186,116,.75)'; ell(ctx, -10, -38, 12, 7); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-16, -34); ctx.lineTo(-8, -22); ctx.lineTo(-14, -10); ctx.moveTo(12, -40); ctx.lineTo(6, -26); ctx.stroke();
        circle(ctx, -10, -26, 5.6); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, 10, -26, 5.6); ctx.fill(); circle(ctx, -9, -25, 2.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 11, -25, 2.6); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -14, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-10, -48); ctx.quadraticCurveTo(-4, -66 - Math.abs(Math.sin(t * 12)) * 6, 4, -50); ctx.quadraticCurveTo(0, -54, -10, -48); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(6, -48); ctx.quadraticCurveTo(14, -64, 12, -46); ctx.closePath(); ctx.fill();
        ctx.restore();
        break;
      }
      case 'flamepriest': {
        const bob = Math.sin(t * 4 + e.uid) * 2;
        ctx.translate(0, bob);
        ctx.beginPath(); ctx.moveTo(-16, -46); ctx.quadraticCurveTo(-24, -20, -22, 0); ctx.lineTo(22, 0); ctx.quadraticCurveTo(24, -20, 16, -46); ctx.quadraticCurveTo(0, -52, -16, -46); ctx.closePath();
        fs(ctx, '#7f1d1d', 3);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-21, -6); ctx.lineTo(21, -6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -8); ctx.stroke();
        circle(ctx, 0, -52, 15); fs(ctx, '#b91c1c', 3);
        ell(ctx, 0, -50, 9, 8); ctx.fillStyle = '#1c1917'; ctx.fill();
        circle(ctx, -4, -51, 2.6); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 4, -51, 2.6); ctx.fill();
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-12, -62); ctx.quadraticCurveTo(-4, -84 - Math.abs(Math.sin(t * 10 + e.uid)) * 8, 6, -64); ctx.quadraticCurveTo(0, -70, -12, -62); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(2, -64); ctx.quadraticCurveTo(12, -80, 14, -62); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.translate(22, -26); ctx.rotate(0.15 + Math.sin(t * 3) * 0.06);
        rr(ctx, -2.4, -28, 4.8, 44, 2); ctx.fillStyle = '#78350f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(253,224,71,.45)'; circle(ctx, 0, -34, 16); ctx.fill(); ctx.fillStyle = '#fde047'; circle(ctx, 0, -34, 8); ctx.fill();
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-7, -28); ctx.quadraticCurveTo(0, -46, 7, -28); ctx.quadraticCurveTo(0, -32, -7, -28); ctx.fill();
        ctx.restore();
        break;
      }
      case 'researchdrone': {
        const spin = t * 22 + e.uid;
        for (const rr2 of [[-22, -44], [22, -44], [-16, -22], [16, -22]]) {
          ctx.save(); ctx.translate(rr2[0], rr2[1]);
          ctx.fillStyle = 'rgba(186,230,253,.55)'; ell(ctx, 0, -4, 11, 3.2); ctx.fill();
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(Math.cos(spin) * 10, -4); ctx.lineTo(-Math.cos(spin) * 10, -4); ctx.stroke();
          ctx.restore();
        }
        ell(ctx, 0, -30, 20, 16); fs(ctx, '#e2e8f0', 3);
        ell(ctx, 0, -30, 13, 10); ctx.fillStyle = '#cbd5e1'; ctx.fill();
        circle(ctx, 0, -30, 7.4); ctx.fillStyle = '#22d3ee'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.stroke();
        circle(ctx, -2, -32, 2.6); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -56); ctx.stroke();
        circle(ctx, 0, -58, 3.4); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 7 + e.uid);
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -58, 7 + (t * 10 % 8), 0, TAU); ctx.stroke(); ctx.restore();
        break;
      }
      case 'plasmabot': {
        const pulse = 0.5 + 0.5 * Math.sin(t * 8 + e.uid);
        rr(ctx, -16, -16, 13, 16, 5); fs(ctx, '#334155', 3); rr(ctx, 3, -16, 13, 16, 5); fs(ctx, '#334155', 3);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.3 * pulse;
        for (const sx of [-1, 1]) { circle(ctx, sx * 30, -44, 9 + pulse * 2); ctx.fillStyle = 'rgba(129,140,248,.65)'; ctx.fill(); circle(ctx, sx * 30, -44, 4.4); ctx.fillStyle = '#e0e7ff'; ctx.fill(); }
        ctx.restore();
        rr(ctx, -24, -58, 48, 44, 14); fs(ctx, '#475569', 3.4);
        circle(ctx, 0, -36, 17); ctx.fillStyle = 'rgba(129,140,248,.55)'; ctx.fill();
        circle(ctx, 0, -36, 10); ctx.fillStyle = '#c7d2fe'; ctx.fill(); circle(ctx, -3, -39, 4.2); ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.strokeStyle = '#c7d2fe'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -36, 11, t * 5, t * 5 + 4.2); ctx.stroke();
        rr(ctx, -13, -76, 26, 18, 7); fs(ctx, '#64748b', 3);
        ctx.fillStyle = '#0f172a'; rr(ctx, -9, -72, 18, 6, 3); ctx.fill();
        circle(ctx, -4, -69, 2.2); ctx.fillStyle = '#a5b4fc'; ctx.fill(); circle(ctx, 4, -69, 2.2); ctx.fill();
        break;
      }
      case 'relicguard': {
        const bob = Math.sin(t * 5 + e.uid) * 1.6;
        rr(ctx, -16, -20, 12, 20, 4); fs(ctx, '#78350f', 3); rr(ctx, 4, -20, 12, 20, 4); fs(ctx, '#78350f', 3);
        rr(ctx, -22, -58 + bob, 44, 42, 12); fs(ctx, '#d97706', 3.2);
        rr(ctx, -14, -50 + bob, 28, 22, 6); ctx.fillStyle = '#fbbf24'; ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -46 + bob); ctx.lineTo(0, -34 + bob); ctx.moveTo(-7, -40 + bob); ctx.lineTo(7, -40 + bob); ctx.stroke();
        rr(ctx, -16, -84 + bob, 32, 26, 10); fs(ctx, '#f59e0b', 3);
        rr(ctx, -16, -72 + bob, 32, 6, 3); ctx.fillStyle = '#1c1917'; ctx.fill();
        circle(ctx, -6, -69 + bob, 2.8); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, 6, -69 + bob, 2.8); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-4, -82 + bob); ctx.quadraticCurveTo(0, -102 + bob, 10, -84 + bob); ctx.closePath(); fs(ctx, '#ef4444', 2.2);
        ctx.save(); ctx.translate(28, -20); ctx.rotate(0.12 + Math.sin(t * 2) * 0.04);
        rr(ctx, -2.6, -70, 5.2, 90, 2); ctx.fillStyle = '#92400e'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(-7, -64); ctx.lineTo(0, -92); ctx.lineTo(7, -64); ctx.closePath(); fs(ctx, '#fde68a', 2.2);
        ctx.restore();
        break;
      }
      case 'celadongoblin': {
        const bob = Math.sin(t * 8 + e.uid) * 1.8;
        rr(ctx, -14, -14, 10, 14, 4); fs(ctx, '#0f766e', 2.6); rr(ctx, 4, -14, 10, 14, 4); fs(ctx, '#0f766e', 2.6);
        ell(ctx, 0, -26 + bob, 22, 20); fs(ctx, '#5eead4', 3.2);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(ctx, -8, -34 + bob, 6, 4); ctx.fill();
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -24 + bob, 12, 0.2, Math.PI - 0.2); ctx.stroke();
        circle(ctx, 0, -50 + bob, 15); fs(ctx, '#2dd4bf', 3);
        ctx.beginPath(); ctx.moveTo(-5, -62 + bob); ctx.quadraticCurveTo(0, -80 + bob, 7, -63 + bob); ctx.closePath(); fs(ctx, '#fde047', 2.2);
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-6, -50 + bob, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(6, -50 + bob, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -44 + bob, 6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fillStyle = '#7f1d1d'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.save(); ctx.translate(20, -30 + bob); ctx.rotate(-0.4 + Math.sin(t * 7) * 0.2);
        rr(ctx, -2.4, -22, 4.8, 26, 2); ctx.fillStyle = '#78350f'; ctx.fill();
        rr(ctx, -6, -34, 12, 18, 5); fs(ctx, '#94a3b8', 2.2); ctx.restore();
        break;
      }
      case 'inkripper': {
        const bob = Math.sin(t * 7 + e.uid) * 2;
        ctx.fillStyle = 'rgba(30,27,75,.85)';
        for (let i = 0; i < 3; i++) { const d = (t * 1.6 + i * 0.33) % 1; circle(ctx, -18 + i * 18, -6 - d * 20, 5 * (1 - d) + 1.4); ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(-22, -6 + bob);
        ctx.quadraticCurveTo(-28, -44 + bob, -6, -50 + bob); ctx.quadraticCurveTo(6, -58 + bob, 16, -46 + bob);
        ctx.quadraticCurveTo(30, -34 + bob, 22, -6 + bob); ctx.quadraticCurveTo(0, 2 + bob, -22, -6 + bob); ctx.closePath();
        fs(ctx, '#312e81', 3.2);
        ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.moveTo(-14, -8 + bob); ctx.quadraticCurveTo(-12, 2 + bob, -8, -8 + bob); ctx.fill();
        ctx.beginPath(); ctx.moveTo(8, -6 + bob); ctx.quadraticCurveTo(11, 4 + bob, 14, -7 + bob); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const sx of [-1, 1]) { ell(ctx, sx * 8, -34 + bob, 5, 2.8); ctx.fillStyle = '#c7d2fe'; ctx.fill(); }
        ctx.restore();
        circle(ctx, -7, -34 + bob, 1.6); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 9, -34 + bob, 1.6); ctx.fill();
        ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-22, -22 + bob); ctx.lineTo(-34, -26 + bob); ctx.moveTo(-22, -16 + bob); ctx.lineTo(-34, -12 + bob); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(22, -22 + bob); ctx.lineTo(34, -26 + bob); ctx.moveTo(22, -16 + bob); ctx.lineTo(34, -12 + bob); ctx.stroke();
        break;
      }
      case 'paperdragon': {
        const bob = Math.sin(t * 4 + e.uid) * 4;
        ctx.translate(0, bob);
        const flap = Math.sin(t * 5) * 6;
        ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(-50, -64 - flap); ctx.lineTo(-40, -30); ctx.lineTo(-14, -26); ctx.closePath(); fs(ctx, '#fef3c7', 2.6);
        ctx.beginPath(); ctx.moveTo(8, -40); ctx.lineTo(50, -64 - flap); ctx.lineTo(40, -30); ctx.lineTo(14, -26); ctx.closePath(); fs(ctx, '#fef3c7', 2.6);
        ctx.strokeStyle = 'rgba(180,120,40,.6)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-10, -38); ctx.lineTo(-42, -52 - flap); ctx.moveTo(10, -38); ctx.lineTo(42, -52 - flap); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(0, -46); ctx.lineTo(18, -22); ctx.lineTo(0, -14); ctx.closePath(); fs(ctx, '#fde68a', 3);
        ctx.strokeStyle = 'rgba(180,120,40,.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(18, -22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(6, -44); ctx.lineTo(34, -40); ctx.lineTo(12, -28); ctx.lineTo(0, -36); ctx.closePath(); fs(ctx, '#fef9c3', 2.8);
        ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(8, -38); ctx.lineTo(30, -39); ctx.stroke();
        circle(ctx, 20, -38, 2.4); ctx.fillStyle = '#dc2626'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-16, -24); ctx.lineTo(-38, -12); ctx.lineTo(-20, -14); ctx.closePath(); fs(ctx, '#fde68a', 2.4);
        text(ctx, '글', 0, -28, 11, '#b45309', 'center', false);
        break;
      }
      case 'cloudslime': {
        const sq = 1 + Math.sin(t * 5 + e.uid) * 0.07;
        ctx.save(); ctx.scale(1 / Math.sqrt(sq), sq);
        ctx.fillStyle = '#e0e7ff'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-18, -20, 15, Math.PI * 0.85, Math.PI * 1.9); ctx.arc(-2, -34, 17, Math.PI * 1.05, Math.PI * 1.95); ctx.arc(17, -22, 16, Math.PI * 1.15, Math.PI * 2.1);
        ctx.quadraticCurveTo(24, -2, 0, -2); ctx.quadraticCurveTo(-24, -2, -18, -20); ctx.closePath();
        fs(ctx, '#e0e7ff', 3.2);
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ell(ctx, -6, -38, 8, 4); ctx.fill();
        circle(ctx, -8, -22, 4.6); ctx.fillStyle = '#4f46e5'; ctx.fill(); circle(ctx, 8, -22, 4.6); ctx.fill();
        circle(ctx, -9, -24, 2); ctx.fillStyle = '#fff'; ctx.fill(); circle(ctx, 7, -24, 2); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -14, 4.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        for (let i = 0; i < 3; i++) { const d = (t * 0.9 + i * 0.33) % 1; ctx.fillStyle = 'rgba(125,211,252,.85)'; circle(ctx, -14 + i * 14, -4 + d * 14, 3); ctx.fill(); }
        ctx.restore();
        break;
      }
      case 'starsiren': {
        const bob = Math.sin(t * 2.6 + e.uid) * 4;
        ctx.translate(0, bob);
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(-14, -2, -4, 6); ctx.quadraticCurveTo(0, 0, 6, 8); ctx.quadraticCurveTo(14, -4, 4, -18); ctx.closePath(); fs(ctx, '#818cf8', 2.6);
        ell(ctx, 0, -34, 14, 20); fs(ctx, '#c4b5fd', 3);
        ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-12, -56); ctx.quadraticCurveTo(-26, -46 + Math.sin(t * 3) * 4, -22, -30); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, -56); ctx.quadraticCurveTo(26, -46 + Math.sin(t * 3 + 1) * 4, 22, -30); ctx.stroke();
        circle(ctx, 0, -56, 14); fs(ctx, '#ede9fe', 3);
        ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(-5, -57, 3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(5, -57, 3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
        ell(ctx, 0, -50, 3, 3.6); ctx.fillStyle = '#7c3aed'; ctx.fill();
        for (let i = 0; i < 3; i++) { const a = t * 1.4 + i * 2.1; starPath(ctx, Math.cos(a) * 15, -74 + Math.sin(a) * 5, 3.6, a, 0.42); ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill(); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5);
        ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(20, -52 + Math.sin(t * 4) * 3, 6, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(26, -56 + Math.sin(t * 4 + 1) * 3, 8, -0.5, 0.5); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'thunderraven': {
        const flap = Math.sin(t * 20 + e.uid) * 0.6;
        ctx.translate(0, Math.sin(t * 8 + e.uid) * 2);
        ctx.fillStyle = '#1e1b4b'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-8, -30); ctx.quadraticCurveTo(-44, -52 - flap * 14, -38, -18); ctx.quadraticCurveTo(-24, -24, -8, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -30); ctx.quadraticCurveTo(44, -52 - flap * 14, 38, -18); ctx.quadraticCurveTo(24, -24, 8, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ell(ctx, 0, -26, 17, 19); fs(ctx, '#312e81', 3);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(2, -26); ctx.lineTo(-3, -22); ctx.lineTo(5, -12); ctx.stroke();
        circle(ctx, 0, -48, 12); fs(ctx, '#1e1b4b', 2.8);
        ctx.beginPath(); ctx.moveTo(9, -50); ctx.lineTo(24, -44); ctx.lineTo(9, -38); ctx.closePath(); fs(ctx, '#facc15', 2.2);
        circle(ctx, -4, -50, 3); ctx.fillStyle = '#fde047'; ctx.fill(); circle(ctx, -4, -50, 1.3); ctx.fillStyle = OUT; ctx.fill();
        ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-14, 0); ctx.lineTo(-4, -6); ctx.closePath(); ctx.fillStyle = '#312e81'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(14, 0); ctx.lineTo(4, -6); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 12 + e.uid));
        starPath(ctx, 16, -56, 4.4, t * 4, 0.36); ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.restore();
        break;
      }
      /* ================= v18 필드 보스 4종 (Lv.15~45) ================= */
      case 'cactustitan': {
        const bob = Math.sin(t * 2.4 + e.uid) * 3;
        rr(ctx, -30, -100 + bob, 60, 100, 24); fs(ctx, '#16a34a', 4);
        rr(ctx, -12, -100 + bob, 10, 100, 5); ctx.fillStyle = 'rgba(187,247,208,.4)'; ctx.fill();
        rr(ctx, -74, -74 + bob, 46, 20, 10); fs(ctx, '#15803d', 3.6);
        rr(ctx, 28, -86 + bob, 46, 20, 10); fs(ctx, '#15803d', 3.6);
        rr(ctx, -74, -74 + bob, 18, 46, 9); fs(ctx, '#15803d', 3.6);
        rr(ctx, 56, -86 + bob, 18, 50, 9); fs(ctx, '#15803d', 3.6);
        ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-30, -88 + i * 12 + bob); ctx.lineTo(-42, -92 + i * 12 + bob); ctx.moveTo(30, -88 + i * 12 + bob); ctx.lineTo(42, -92 + i * 12 + bob); ctx.stroke(); }
        ell(ctx, -13, -70 + bob, 9, 5); ctx.fillStyle = '#fde047'; ctx.fill(); ell(ctx, 13, -70 + bob, 9, 5); ctx.fill();
        circle(ctx, -11, -70 + bob, 3.4); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 15, -70 + bob, 3.4); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, -80 + bob); ctx.lineTo(-6, -75 + bob); ctx.moveTo(20, -80 + bob); ctx.lineTo(6, -75 + bob); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-16, -58 + bob); ctx.lineTo(16, -58 + bob); ctx.stroke();
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-12 + i * 6, -58 + bob); ctx.lineTo(-9 + i * 6, -52 + bob); ctx.lineTo(-6 + i * 6, -58 + bob); ctx.closePath(); fs(ctx, '#fef3c7', 1.4); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + t * 0.4; circle(ctx, Math.cos(a) * 18, -108 + bob + Math.sin(a) * 8, 9); ctx.fillStyle = i % 2 ? '#f472b6' : '#fb7185'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.stroke(); }
        circle(ctx, 0, -108 + bob, 9); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.stroke();
        break;
      }
      case 'frostbehemoth': {
        const bob = Math.sin(t * 2.6 + e.uid) * 3;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-28 + i * 16, -90 + bob); ctx.lineTo(-18 + i * 16, -128 + bob - (i % 2) * 10); ctx.lineTo(-8 + i * 16, -90 + bob); ctx.closePath(); fs(ctx, i % 2 ? '#7dd3fc' : '#bae6fd', 3); }
        circle(ctx, -56, -46 + bob, 20); fs(ctx, '#38bdf8', 3.6); circle(ctx, 56, -46 + bob, 20); fs(ctx, '#38bdf8', 3.6);
        rr(ctx, -40, -100 + bob, 80, 88, 26); fs(ctx, '#7dd3fc', 4);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; rr(ctx, -26, -86 + bob, 24, 34, 10); ctx.fill();
        ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -86 + bob); ctx.lineTo(2, -64 + bob); ctx.lineTo(-6, -48 + bob); ctx.lineTo(8, -24 + bob); ctx.stroke();
        rr(ctx, -26, -132 + bob, 52, 38, 16); fs(ctx, '#bae6fd', 4);
        ell(ctx, -11, -116 + bob, 8, 6); ctx.fillStyle = '#0ea5e9'; ctx.fill(); ell(ctx, 11, -116 + bob, 8, 6); ctx.fill();
        circle(ctx, -11, -116 + bob, 3); ctx.fillStyle = '#ffffff'; ctx.fill(); circle(ctx, 11, -116 + bob, 3); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-16, -100 + bob); ctx.lineTo(-12, -86 + bob); ctx.lineTo(-6, -100 + bob); ctx.closePath(); fs(ctx, '#f0f9ff', 2.4);
        ctx.beginPath(); ctx.moveTo(6, -100 + bob); ctx.lineTo(12, -86 + bob); ctx.lineTo(16, -100 + bob); ctx.closePath(); fs(ctx, '#f0f9ff', 2.4);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
        circle(ctx, 0, -96 + bob, 40 + Math.sin(t * 3) * 6); ctx.fillStyle = 'rgba(186,230,253,.35)'; ctx.fill(); ctx.restore();
        break;
      }
      case 'magmaoverlord': {
        const pulse = Math.sin(t * 4 + e.uid) * 3;
        const g0 = ctx.createRadialGradient(0, -60, 10, 0, -60, 120); g0.addColorStop(0, 'rgba(249,115,22,.42)'); g0.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = g0; circle(ctx, 0, -60, 122); ctx.fill();
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 22, -116); ctx.quadraticCurveTo(sx * 54, -128, sx * 42, -160 + pulse); ctx.quadraticCurveTo(sx * 36, -130, sx * 8, -122); ctx.closePath(); fs(ctx, '#450a0a', 3.4); }
        circle(ctx, -52, -52 + pulse, 20); fs(ctx, '#b91c1c', 4); circle(ctx, 52, -52 - pulse, 20); fs(ctx, '#b91c1c', 4);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-64, -56); ctx.lineTo(-46, -44); ctx.moveTo(-60, -42); ctx.lineTo(-44, -54); ctx.moveTo(46, -56); ctx.lineTo(64, -44); ctx.stroke();
        rr(ctx, -38, -104, 76, 90, 22); fs(ctx, '#7f1d1d', 4.4);
        circle(ctx, 0, -62, 20); ctx.fillStyle = rg(ctx, 0, -62, 2, 22, [[0, '#fff7ed'], [0.4, '#fde047'], [0.8, '#f97316'], [1, 'rgba(220,38,38,.2)']]); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -62, 28, t * 2, t * 2 + 4.2); ctx.stroke();
        for (let i = 0; i < 4; i++) { const h = 14 + Math.sin(t * 5 + i) * 5; ctx.fillStyle = i % 2 ? '#fb923c' : '#fde047'; ctx.beginPath(); ctx.moveTo(-30 + i * 16, -26); ctx.quadraticCurveTo(-26 + i * 16, -26 + h, -22 + i * 16, -26); ctx.fill(); }
        rr(ctx, -24, -140, 48, 40, 16); fs(ctx, '#991b1b', 4);
        ell(ctx, -10, -124, 8, 5); ctx.fillStyle = '#fde047'; ctx.fill(); ell(ctx, 10, -124, 8, 5); ctx.fill();
        circle(ctx, -10, -124, 3); ctx.fillStyle = OUT; ctx.fill(); circle(ctx, 10, -124, 3); ctx.fill();
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-12 + i * 8, -108); ctx.lineTo(-8 + i * 8, -98); ctx.lineTo(-4 + i * 8, -108); ctx.closePath(); fs(ctx, '#fef3c7', 1.6); }
        break;
      }
      case 'tempestqueen': {
        const bob = Math.sin(t * 2.2 + e.uid) * 6;
        ctx.translate(0, bob);
        ctx.fillStyle = 'rgba(76,29,149,.85)'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-30, -70); ctx.quadraticCurveTo(-84, -70, -74, -28); ctx.quadraticCurveTo(-52, -44, -26, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(30, -70); ctx.quadraticCurveTo(84, -70, 74, -28); ctx.quadraticCurveTo(52, -44, 26, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-24, -76); ctx.quadraticCurveTo(-42, -30, -34, 0); ctx.lineTo(34, 0); ctx.quadraticCurveTo(42, -30, 24, -76); ctx.quadraticCurveTo(0, -84, -24, -76); ctx.closePath();
        fs(ctx, '#6d28d9', 4);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-33, -8); ctx.lineTo(33, -8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(0, -10); ctx.stroke();
        circle(ctx, 0, -100, 22); fs(ctx, '#ede9fe', 4);
        ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-8, -100, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.beginPath(); ctx.arc(8, -100, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        for (let i = 0; i < 3; i++) { const cx2 = -16 + i * 16; ctx.beginPath(); ctx.moveTo(cx2 - 5, -116); ctx.lineTo(cx2, -140 - (i === 1 ? 10 : 0)); ctx.lineTo(cx2 + 5, -116); ctx.closePath(); fs(ctx, '#fde047', 2.6); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 9));
        starPath(ctx, 0, -134, 7, t * 3, 0.36); ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.restore();
        for (let i = 0; i < 2; i++) { const a = t * 1.6 + i * Math.PI; const cx3 = Math.cos(a) * 54, cy3 = -74 + Math.sin(a) * 16; ell(ctx, cx3, cy3, 18, 10); ctx.fillStyle = 'rgba(167,139,250,.75)'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke(); }
        break;
      }
      default: {
        if (e.def && e.def.art && drawMonsterV20(ctx, e, t)) break;
        circle(ctx, 0, -24, e.r * 0.8); fs(ctx, e.def.color || '#f87171', 3);
      }
    }
  }

  /* v20: 엔드게임 바이옴(천공 성채 · 심연 요새) 몬스터 — art 키로 종류별 실루엣을 그린다 */
  function drawMonsterV20(ctx, e, t) {
    /* drawMonster 가 이미 e.r/26 배율로 스케일해 준다 — 여기서는 추가 배율 없이(1x) 도형만 그린다 */
    const art = e.def.art, col = e.def.color || '#fde047';
    const bob = Math.sin(t * 3 + e.uid) * 2;
    ctx.save();
    if (art === 'knight') {
      rr(ctx, -13, -20, 10, 20, 4); fs(ctx, '#334155', 3); rr(ctx, 3, -20, 10, 20, 4); fs(ctx, '#334155', 3);
      rr(ctx, -17, -52, 34, 34, 9); fs(ctx, col, 3.4);
      ctx.fillStyle = 'rgba(15,23,42,.35)'; rr(ctx, -9, -46, 18, 9, 4); ctx.fill();
      circle(ctx, 0, -64, 15); fs(ctx, '#e2e8f0', 3.2);
      ctx.fillStyle = '#0f172a'; rr(ctx, -10, -68, 20, 7, 3); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const sx of [-1, 1]) { circle(ctx, sx * 5, -65, 2.4); ctx.fillStyle = col; ctx.fill(); }
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(-5, -78); ctx.lineTo(0, -94); ctx.lineTo(5, -78); ctx.closePath(); fs(ctx, col, 2.4);
      ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(14, -36); ctx.lineTo(26, -70); ctx.stroke();
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, -36); ctx.lineTo(26, -70); ctx.stroke();
    } else if (art === 'beast') {
      ell(ctx, 0, -22 + bob * 0.4, 22, 15); fs(ctx, col, 3.2);
      circle(ctx, 16, -34 + bob * 0.4, 12); fs(ctx, col, 3);
      rr(ctx, -14, -14, 8, 16, 4); fs(ctx, '#334155', 2.6); rr(ctx, 8, -14, 8, 16, 4); fs(ctx, '#334155', 2.6);
      for (const sx of [-10, 10]) { ctx.beginPath(); ctx.moveTo(sx - 4, -40); ctx.lineTo(sx, -54); ctx.lineTo(sx + 4, -40); ctx.closePath(); fs(ctx, col, 2.4); }
      for (const sx of [12, 19]) { circle(ctx, sx, -37 + bob * 0.4, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill(); }
      ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-34, -30 + Math.sin(t * 6 + e.uid) * 5, -30, -42); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-34, -30 + Math.sin(t * 6 + e.uid) * 5, -30, -42); ctx.stroke();
    } else if (art === 'bird') {
      const flap = Math.sin(t * 12 + e.uid) * 0.5;
      ctx.translate(0, bob);
      for (const sx of [-1, 1]) {
        ctx.save(); ctx.translate(sx * 6, -12); ctx.rotate(sx * (0.4 + flap * 0.6));
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sx * 26, -18, sx * 30, 2); ctx.quadraticCurveTo(sx * 14, 8, 0, 6); ctx.closePath(); fs(ctx, col, 2.8); ctx.restore();
      }
      ell(ctx, 0, -8, 14, 16); fs(ctx, col, 3.2);
      circle(ctx, 0, -26, 11); fs(ctx, col, 3);
      ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(22, -22); ctx.lineTo(8, -19); ctx.closePath(); fs(ctx, '#fbbf24', 2.2);
      circle(ctx, 4, -28, 2.4); ctx.fillStyle = '#1e293b'; ctx.fill();
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 4 - 3, -35); ctx.lineTo(i * 4, -46); ctx.lineTo(i * 4 + 3, -35); ctx.closePath(); fs(ctx, '#fde047', 2); }
    } else if (art === 'wheel') {
      const spin = t * 3 + e.uid;
      ctx.translate(0, -30 + bob);
      for (let i = 0; i < 6; i++) { const a = spin + i / 6 * TAU; circle(ctx, Math.cos(a) * 24, Math.sin(a) * 24, 7); fs(ctx, col, 2.6); }
      circle(ctx, 0, 0, 18); fs(ctx, '#fb923c', 3.2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      circle(ctx, 0, 0, 10 + Math.sin(t * 8) * 3); ctx.fillStyle = 'rgba(253,224,71,.8)'; ctx.fill();
      ctx.restore();
      circle(ctx, -5, -3, 2.4); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, 5, -3, 2.4); ctx.fillStyle = '#1e293b'; ctx.fill();
    } else if (art === 'mage') {
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(-14, -44, 0, -50); ctx.quadraticCurveTo(14, -44, 20, 0); ctx.closePath(); fs(ctx, col, 3.2);
      circle(ctx, 0, -56 + bob, 13); fs(ctx, '#ede9fe', 3);
      ctx.beginPath(); ctx.moveTo(-12, -64); ctx.lineTo(0, -90); ctx.lineTo(12, -64); ctx.closePath(); fs(ctx, col, 2.8);
      circle(ctx, -4, -56, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill(); circle(ctx, 4, -56, 2.2); ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      circle(ctx, 20, -34 + Math.sin(t * 5 + e.uid) * 3, 7 + Math.sin(t * 7) * 2); ctx.fillStyle = col; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(20, -30); ctx.stroke();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(20, -30); ctx.stroke();
    } else if (art === 'spirit') {
      ctx.translate(0, -14 + bob * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.65 + 0.25 * Math.sin(t * 4 + e.uid);
      circle(ctx, 0, 0, 22); ctx.fillStyle = col; ctx.fill(); ctx.restore();
      circle(ctx, 0, 0, 15); fs(ctx, col, 2.6);
      for (const sx of [-1, 1]) { circle(ctx, sx * 5, -2, 2.8); ctx.fillStyle = '#ffffff'; ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 5, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 2; i++) { const a = t * 1.8 + i * Math.PI + e.uid; circle(ctx, Math.cos(a) * 22, Math.sin(a) * 8, 3.4); ctx.fillStyle = '#c4b5fd'; ctx.fill(); }
    } else if (art === 'dragon' || art === 'boss') {
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 8, -28); ctx.quadraticCurveTo(sx * 44, -58 - Math.sin(t * 5) * 6, sx * 40, -16); ctx.quadraticCurveTo(sx * 24, -14, sx * 8, -8); ctx.closePath(); fs(ctx, col, 3.2);
      }
      ell(ctx, 0, -20, 22, 20); fs(ctx, col, 3.4);
      ell(ctx, 0, -14, 12, 11); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
      circle(ctx, 0, -46, 18); fs(ctx, col, 3.4);
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 9, -60); ctx.lineTo(sx * 15, -80); ctx.lineTo(sx * 3, -64); ctx.closePath(); fs(ctx, '#fde047', 2.6); }
      for (const sx of [-1, 1]) { circle(ctx, sx * 7, -48, 3.4); ctx.fillStyle = '#fef08a'; ctx.fill(); circle(ctx, sx * 7, -48, 1.7); ctx.fillStyle = '#1e293b'; ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1 + e.uid; starPath(ctx, Math.cos(a) * 30, -40 + Math.sin(a * 1.3) * 14, 4.5, a, 0.4); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.restore();
    } else { ctx.restore(); return false; }
    ctx.restore();
    return true;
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

  /* v18: 고레벨 몬스터 발밑 마법진 스프라이트 캐시 (매 프레임 벡터 드로잉 대신 drawImage → FPS 절약) */
  const lvRingCache = {};
  function getLvRing(kind) {
    if (lvRingCache[kind]) return lvRingCache[kind];
    const c = document.createElement('canvas'); c.width = 160; c.height = 160;
    const g = c.getContext('2d'); g.translate(80, 80);
    const col = kind === 'gold' ? '#fde047' : kind === 'pink' ? '#f472b6' : kind === 'cyan' ? '#67e8f9' : '#f97316';
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = col; g.lineWidth = 4.5; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.stroke();
    g.setLineDash([12, 10]); g.globalAlpha = 0.8; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.stroke(); g.setLineDash([]);
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      starPath(g, Math.cos(a) * 62, Math.sin(a) * 62, 6, a, 0.42);
      g.fillStyle = i % 2 ? col : '#ffffff'; g.fill();
    }
    lvRingCache[kind] = c;
    return c;
  }
  function ringColOf(kind) { return kind === 'gold' ? '#fde047' : kind === 'pink' ? '#f472b6' : kind === 'cyan' ? '#67e8f9' : '#fb923c'; }
  function ringKindOf(e, def) {
    if (e.named) return 'pink';
    if (e.elite || e.boss) return 'gold';
    if ((e.lv || 1) >= 30) return 'gold';
    const c = (def && def.color) || '';
    if (c === '#22d3ee' || c === '#67e8f9' || c === '#38bdf8' || c === '#7dd3fc' || c === '#bae6fd' || c === '#818cf8' || c === '#c4b5fd') return 'cyan';
    return 'orange';
  }
  /* v18: 몬스터 레벨 배지 스프라이트 캐시 (매 프레임 둥근사각형+텍스트 대신 drawImage) */
  const badgeCache = {};
  function getBadge(txt, color, dum, digits) {
    const key = txt + '|' + color + '|' + (dum ? 1 : 0);
    if (badgeCache[key]) return badgeCache[key];
    const w = Math.ceil((dum ? 16 : 0) + 15 + digits * 6.6);
    const c = document.createElement('canvas'); c.width = w * 2; c.height = 34;
    const g = c.getContext('2d'); g.scale(2, 2);
    g.fillStyle = 'rgba(15,23,42,.74)'; rr(g, 0.5, 1, w - 1, 15, 7.5); g.fill();
    g.strokeStyle = color; g.lineWidth = dum ? 2 : 1.4; g.stroke();
    g.font = 'bold 11px Jua, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.fillText(txt, w / 2, 9);
    const sp = { c, w, h: 17 };
    badgeCache[key] = sp; return sp;
  }
  /* v18: 내 레벨 대비 몬스터 위험도 색 (초록=쉬움 · 노랑=적정 · 주황=주의 · 빨강+💀=위험) */
  function lvDanger(e) {
    const diff = (e.lv || 1) - ((M4.save && M4.save.level) || 1);
    if (diff <= -3) return { c: '#86efac', dum: false };
    if (diff <= 1) return { c: '#fde047', dum: false };
    if (diff <= 4) return { c: '#fb923c', dum: false };
    return { c: '#f87171', dum: true };
  }

  /* v18: 신규 필드 보스 아트 최고 높이(로컬 단위) — 이름표가 거대한 몸 위에 겹치지 않도록 위로 올림 */
  const BOSS_ART_TOP = { cactustitan: 128, frostbehemoth: 144, magmaoverlord: 166, tempestqueen: 152 };
  function drawMonster(ctx, e, t) {
    const hopH = e.hopH || 0;
    const hovH = e.hoverH || 0;
    const airH = hopH + hovH;
    const def = e.def || {};
    const spawnP = e.spawnT > 0 ? 1 - e.spawnT / 0.45 : 1;
    const s = (e.r / 26) * (0.25 + spawnP * 0.75);
    const hlv = e.lv || 1;
    const danger = lvDanger(e);
    /* v18: 고레벨(18+)·네임드 몬스터 발밑 회전 마법진 — 캐시 스프라이트 회전 드로잉 (성능) · 네임드/엘리트/보스만 글로우 추가 */
    if (!e.passive && (hlv >= 18 || e.named) && e._auraOn !== false) {
      const pulse = 0.55 + 0.25 * Math.sin(t * 3 + e.uid);
      const mr = e.r * (1.72 + 0.08 * Math.sin(t * 2.4 + e.uid));
      if (e.named || e.elite || e.boss) {
        /* 엘리트·네임드·보스: 회전 마법진 스프라이트 + 오라 글로우 */
        const spr = getLvRing(ringKindOf(e, def));
        ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.52); ctx.rotate(t * 0.55 + e.uid);
        ctx.globalAlpha = 0.72 * pulse; const sR = mr * 1.18;
        ctx.drawImage(spr, -sR * 0.775, -sR * 0.775, sR * 1.55, sR * 1.55); ctx.restore();
      } else {
        /* 일반 고레벨 몹: 가벼운 타원 링 하나 (소프트웨어 렌더 성능 위해) */
        ctx.save();
        ctx.globalAlpha = 0.5 * pulse;
        ctx.strokeStyle = ringColOf(ringKindOf(e, def));
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, mr, mr * 0.52, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      if (e.named || e.elite || e.boss) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.26 + 0.12 * Math.sin(t * 4 + e.uid);
        const gcol = e.named ? 'rgba(244,114,182,' : 'rgba(253,224,71,';
        const gr = rg(ctx, e.x, e.y - e.r - airH, 2, e.r * 2.2, [[0, gcol + '0.8)'], [1, 'rgba(0,0,0,0)']]);
        ctx.fillStyle = gr; circle(ctx, e.x, e.y - e.r - airH, e.r * 2.2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    /* 부드러운 접지 그림자: 호핑·점프·부유 높이에 따라 크기·진하기 변화 */
    const shR = e.r * (1.08 - Math.min(0.4, airH / 230));
    softShadow(ctx, 0, 3, shR, shR * 0.38, 0.62 - Math.min(0.34, airH / 260));
    /* v18: 돌진 잔상(고스트 트레일) */
    if (e.ghosts && e.ghosts.length) {
      for (let i = 0; i < e.ghosts.length; i++) {
        const g = e.ghosts[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, g.t / 0.26) * 0.42;
        ctx.translate(g.x - e.x, g.y - e.y);
        ctx.scale(s * 0.98, s * 0.98);
        drawMonsterFigure(ctx, e, t);
        ctx.restore();
      }
    }
    /* 예고 동작·호핑·피격 반동 스쿼시&스트레치 */
    let sx = 1, sy = 1;
    if (e.windupT > 0 && e.windupMax > 0) {
      const w = 1 - clamp(e.windupT / e.windupMax, 0, 1);
      if (e.windupKind === 'shoot' || e.windupKind === 'fan') { sy = 1 + 0.11 * w; sx = 1 - 0.06 * w; }
      else if (e.windupKind === 'spin') { const sw = 1 + 0.1 * w; sx = sw * (1 + Math.sin(t * 34) * 0.05 * w); sy = 1 - 0.1 * w; }
      else { sx = 1 + 0.15 * w + Math.sin(t * 40) * 0.015 * w; sy = 1 - 0.15 * w; }
    } else if (e.chargeWind > 0) {
      sx = 1.1; sy = 0.85 + Math.sin(t * 36) * 0.02;
    } else if (e.aiType === 'hop' || e.kind === 'slime' || e.kind === 'slimeking') {
      const hp = e.hopPhase !== undefined ? e.hopPhase : (t * 6 + e.uid);
      const al = Math.max(0, Math.sin(hp)), gr = Math.max(0, -Math.sin(hp));
      sx = 1 + 0.14 * gr - 0.07 * al; sy = 1 - 0.14 * gr + 0.12 * al;
    } else if ((e.flash || 0) > 0.03) {
      /* 피격 반동: 살짝 찌그러듬 */
      sy = 1 - 0.06; sx = 1 + 0.04;
    }
    const lean = clamp((e.vx || 0) * 0.0006, -0.13, 0.13);
    ctx.save();
    if (airH > 0.5) ctx.translate(0, -airH);
    if (lean) ctx.rotate(lean);
    ctx.scale(s * sx, s * sy);
    drawMonsterFigure(ctx, e, t);
    ctx.restore();
    /* 피격 시 흰색 플래시 (형태 위에 덧입힘) */
    if (e.flash > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(0.7, e.flash * 5);
      ctx.fillStyle = '#fff';
      ell(ctx, 0, -airH - e.r * 1.15, e.r * 0.9 * sx, e.r * 1.18 * sy); ctx.fill();
      ctx.restore();
      /* 미세한 피격 충격 링 */
      if (e.flash > 0.05) {
        ctx.save(); ctx.globalAlpha = Math.min(0.6, e.flash * 2.6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        ell(ctx, 0, -airH - e.r * 0.9, e.r * (1.05 + (0.16 - e.flash) * 3.5), e.r * (1.2 + (0.16 - e.flash) * 3)); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    /* 탄막 피격용 작은 히트박스 표시 없음 */
    if (e.shielded) drawShield(ctx, e.x, e.y - e.r * 0.95 - airH * 0.4, e.r * 1.35, t);
    if (e.freeze > 0) {
      ctx.save(); circle(ctx, e.x, e.y - e.r * 0.8 - airH * 0.4, e.r * 1.0); ctx.fillStyle = 'rgba(125,211,252,.30)'; ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,.9)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x - 8, e.y - e.r * 0.8 - airH * 0.4); ctx.lineTo(e.x + 8, e.y - e.r * 0.8 - airH * 0.4); ctx.moveTo(e.x, e.y - e.r * 0.8 - 8 - airH * 0.4); ctx.lineTo(e.x, e.y - e.r * 0.8 + 8 - airH * 0.4); ctx.stroke();
      ctx.restore();
    }
    if (e.stun > 0.05) {
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.09; circle(ctx, e.x + Math.cos(a) * e.r * 0.8, e.y - e.r * 2.3 + Math.sin(a) * 6, 4.2); ctx.fillStyle = '#fde047'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    /* 적 체력바: 지연 감소 바(흰/노랑) + 현재 체력 바 */
    if (!e.boss && !e.passive && (e.hp < e.maxHp || (e.hpLag !== undefined && e.hpLag > e.hp))) {
      const bw = Math.max(46, e.r * 2.1), bx = e.x - bw / 2, by = e.y - e.r * 2.35 - 10;
      rr(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4.5); ctx.fillStyle = 'rgba(15,23,42,.85)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
      const lagR = clamp((e.hpLag !== undefined ? e.hpLag : e.hp) / e.maxHp, 0, 1);
      if (lagR > 0) { rr(ctx, bx + 1, by + 1, Math.max(0, (bw - 2) * lagR), 5, 2.5); ctx.fillStyle = '#fef08a'; ctx.fill(); }
      const hr = clamp(e.hp / e.maxHp, 0, 1);
      if (hr > 0) { rr(ctx, bx + 1, by + 1, Math.max(0, (bw - 2) * hr), 5, 2.5); ctx.fillStyle = e.elite ? '#a855f7' : '#ef4444'; ctx.fill(); }
      rr(ctx, bx + 2, by + 1.6, Math.max(0, (bw - 4) * hr), 1.7, 1); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
    }
    /* v18: 레벨 배지 — 엘리트·보스는 이름표에 Lv 포함, 일반 몹은 머리 위 배지(위험 색 코딩) */
    if (!e.passive) {
      if (e.elite || e.boss) {
        let ly = e.y - e.r * 2.5 - 12;
        if (e.boss && BOSS_ART_TOP[e.kind]) ly = e.y - BOSS_ART_TOP[e.kind] * (e.r / 26) - 14;
        const label = (e.boss ? '👑 ' : '⭐ ') + e.name + ' Lv.' + hlv + (e.shielded ? ' 🛡' : '');
        text(ctx, label, e.x, ly, e.boss ? 20 : 17, e.boss ? '#fbbf24' : (e.named ? '#f9a8d4' : '#e9d5ff'));
      } else {
        const by = e.y - e.r * 2.35 - 20;
        const txt = (danger.dum ? '💀 ' : '') + 'Lv.' + hlv;
        const spb = getBadge(txt, danger.c, danger.dum, ('' + hlv).length);
        ctx.drawImage(spb.c, e.x - spb.w / 2, by - 9, spb.w, spb.h);
      }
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
    } else if (d.type === 'gear') {
      /* v18: 장비 보물상자 드롭 (분홍빛 광채) */
      const gg = ctx.createRadialGradient(d.x, y, 2, d.x, y, 24); gg.addColorStop(0, 'rgba(255,95,162,.55)'); gg.addColorStop(1, 'rgba(255,95,162,0)');
      ctx.fillStyle = gg; circle(ctx, d.x, y, 24); ctx.fill();
      rr(ctx, d.x - 11, y - 8, 22, 16, 4); fs(ctx, '#b45309', 2.4);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(d.x - 11, y - 2, 22, 3.4);
      rr(ctx, d.x - 12, y - 12, 24, 6, 3); fs(ctx, '#d97706', 2.2);
      circle(ctx, d.x, y - 1, 3.2); ctx.fillStyle = '#ff5fa2'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; starPath(ctx, d.x + 7, y - 13, 4, t * 3, 0.42); ctx.fillStyle = '#ffd6e7'; ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  /* ============================================================ 이펙트 (VFX v2) */
  function drawProjectiles(ctx, t) {
    for (const p of M4.projectiles) {
      const ang = Math.atan2(p.vy || 0, p.vx || 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalCompositeOperation = 'lighter';
      if (p.kind === 'arrow') {
        const spd = Math.hypot(p.vx, p.vy) || 800;
        const len = 30 + spd * 0.028;
        const tx = -Math.cos(ang) * len, ty = -Math.sin(ang) * len;
        const g = ctx.createLinearGradient(tx, ty, 0, 0);
        g.addColorStop(0, 'rgba(187,247,208,0)'); g.addColorStop(0.6, (p.color || '#bbf7d0') + 'aa'); g.addColorStop(1, '#ffffff');
        ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(0, 0); ctx.stroke();
        ctx.rotate(ang);
        ctx.fillStyle = p.color || '#bbf7d0'; rr(ctx, -26, -2.8, 34, 5.6, 2.8); ctx.fill();
        ctx.fillStyle = '#ffffff'; rr(ctx, -18, -1.1, 24, 2.2, 1.1); ctx.fill();
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(8, -7); ctx.lineTo(11, 0); ctx.lineTo(8, 7); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
        circle(ctx, 18, 0, 10); ctx.fillStyle = 'rgba(134,239,172,.35)'; ctx.fill();
      } else if (p.kind === 'orb') {
        const c = p.color || '#d8b4fe';
        const tx = -(p.vx || 0) * 0.085, ty = -(p.vy || 0) * 0.085;
        const g0 = ctx.createLinearGradient(0, 0, tx, ty);
        g0.addColorStop(0, c); g0.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.strokeStyle = g0; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = rg(ctx, 0, 0, 1, 28, [[0, '#ffffff'], [0.35, c], [1, 'rgba(168,85,247,0)']]);
        circle(ctx, 0, 0, 28); ctx.fill();
        ctx.fillStyle = '#ffffff'; starPath(ctx, 0, 0, 9 + Math.sin(t * 14) * 1.5, t * 6, 0.45); ctx.fill();
        circle(ctx, 0, 0, 14); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1; circle(ctx, Math.cos(a) * 14, Math.sin(a) * 14, 2.2); ctx.fillStyle = '#fde047'; ctx.fill(); }
      } else if (p.kind === 'fireball') {
        const bx = -(p.vx || 0) * 0.05, by = -(p.vy || 0) * 0.05;
        for (let i = 3; i >= 0; i--) {
          const fx = bx * (i + 1) * 0.8 + Math.sin(t * 22 + i * 1.7) * 5, fy = by * (i + 1) * 0.8 + Math.cos(t * 19 + i * 1.3) * 5;
          circle(ctx, fx, fy, 20 - i * 3.6); ctx.fillStyle = i % 2 ? 'rgba(251,146,60,.7)' : 'rgba(253,224,71,.75)'; ctx.fill();
        }
        ctx.fillStyle = rg(ctx, 0, 0, 2, 36, [[0, '#fff7ed'], [0.3, '#fde047'], [0.6, '#fb923c'], [1, 'rgba(220,38,38,0)']]);
        circle(ctx, 0, 0, 36); ctx.fill();
        ctx.fillStyle = '#ffffff'; circle(ctx, 0, 0, 9 + Math.sin(t * 20) * 1.5); ctx.fill();
      } else {
        const col = p.kind === 'ice' ? '#7dd3fc' : p.kind === 'fire' ? '#fb7185' : p.kind === 'sting' ? '#facc15' : p.kind === 'magic' ? '#c4b5fd' : p.kind === 'spore' ? '#e879f9' : p.kind === 'needle' ? '#4ade80' : p.kind === 'laser' ? '#22d3ee' : p.kind === 'plasma' ? '#818cf8' : (p.color || '#d6b25e');
        const tx = -(p.vx || 0) * 0.07, ty = -(p.vy || 0) * 0.07;
        ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = rg(ctx, 0, 0, 1, 22, [[0, '#ffffff'], [0.4, col], [1, 'rgba(0,0,0,0)']]); circle(ctx, 0, 0, 22); ctx.fill();
        ctx.save(); ctx.rotate(ang); ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -5); ctx.lineTo(-4, 0); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; circle(ctx, 6, 0, 3); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawEffect(ctx, ef, t) {
    const p = Math.min(1, ef.t / ef.dur);
    const a = 1 - p;
    const ease = 1 - Math.pow(1 - p, 2);
    ctx.save();
    if (ef.kind === 'slash' && ef.heroSide) {
      /* 화려한 초승달 검기: 외곽 글로우 + 코어 + 잔상 + 끝단 스파크 */
      const reach = ef.range || 96;
      const sweep = 1.2;
      const base = ef.ang - sweep + p * 0.85;
      const r0 = reach * (0.6 + 0.44 * ease);
      const col = ef.color || '#93c5fd';
      const heavy = !!ef.heavy;
      ctx.globalCompositeOperation = 'lighter';
      for (let g = 2; g >= 0; g--) {
        const rr2 = r0 * (1 - g * 0.085);
        ctx.globalAlpha = a * (g === 0 ? 1 : g === 1 ? 0.55 : 0.3);
        ctx.beginPath(); ctx.arc(ef.x, ef.y, rr2, base, base + sweep * 2);
        ctx.lineCap = 'round';
        ctx.strokeStyle = g === 0 ? (heavy ? '#fde047' : col) : (g === 1 ? '#ffffff' : col);
        ctx.lineWidth = (heavy ? 26 : 18) * a + 3; ctx.stroke();
      }
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, r0, base + 0.14, base + sweep * 2 - 0.14);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (heavy ? 8 : 5) * a + 1.5; ctx.stroke();
      ctx.globalAlpha = a * 0.85; ctx.fillStyle = heavy ? '#fbbf24' : col;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, r0 * 1.02, base, base + sweep * 2); ctx.arc(ef.x, ef.y, r0 * 0.86, base + sweep * 2, base, true); ctx.closePath(); ctx.fill();
      for (let k = 0; k < 5; k++) {
        const aa = base + sweep * 2 + (k - 2) * 0.07; const sp = r0 * (1 + 0.04 * (k % 2));
        ctx.fillStyle = '#ffffff'; starPath(ctx, ef.x + Math.cos(aa) * sp, ef.y + Math.sin(aa) * sp, 5 * a + 2, t * 9 + k, 0.38); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'slash' || ef.kind === 'eslash') {
      const col = ef.kind === 'slash' ? '#ffffff' : (ef.color || '#fb7185');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.95;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, (ef.range || 90) * (0.72 + 0.3 * p), ef.ang - 1.15 + p * 0.4, ef.ang + 1.15 + p * 0.4);
      ctx.lineWidth = 16 * a + 4; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.stroke();
      ctx.lineWidth = 6 * a + 1; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'comboRing') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 140) * (0.5 + 0.55 * ease);
      ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) {
        const st = t * 16 + i * Math.PI / 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, R, st, st + 0.95); ctx.lineCap = 'round';
        ctx.strokeStyle = i % 2 ? '#fde047' : (ef.color || '#93c5fd'); ctx.lineWidth = 16 * a + 4; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * a + 1.5; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(ef.x, ef.y, R * 1.12, 0, TAU); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * a + 1; ctx.stroke();
      ctx.globalAlpha = a * 0.6; circle(ctx, ef.x, ef.y, R * 0.95); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'crack') {
      const R = (ef.r || 120) * (0.5 + 0.5 * ease);
      ctx.globalAlpha = a * 0.9;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const sd = ef.seed || 0.5;
      for (let i = 0; i < 7; i++) {
        const a0 = (i / 7) * TAU + sd * 6.28;
        ctx.beginPath(); ctx.moveTo(ef.x, ef.y);
        let ang = a0, d = 0;
        for (let k = 0; k < 4; k++) {
          d += R * 0.26; ang += Math.sin(i * 3.7 + k * 2.3 + sd * 10) * 0.5;
          const x = ef.x + Math.cos(a0) * d + Math.cos(ang) * R * 0.08, y = ef.y + Math.sin(a0) * d * 0.62 + Math.sin(ang) * R * 0.05;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(15,23,42,.55)'; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = 'rgba(253,224,71,.85)'; ctx.lineWidth = 2.2; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'impact') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 44) * (0.45 + 0.7 * ease);
      ctx.globalAlpha = a;
      circle(ctx, ef.x, ef.y, R); ctx.strokeStyle = ef.color || '#fff'; ctx.lineWidth = 8 * a + 2; ctx.stroke();
      circle(ctx, ef.x, ef.y, R * 0.55); ctx.fillStyle = ef.color || '#fff'; ctx.fill();
      const n = ef.crit ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const aa = i / n * TAU + (ef.x % 1);
        ctx.beginPath(); ctx.moveTo(ef.x + Math.cos(aa) * R * 0.35, ef.y + Math.sin(aa) * R * 0.35); ctx.lineTo(ef.x + Math.cos(aa) * R * 1.15, ef.y + Math.sin(aa) * R * 1.15);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = ef.crit ? 4 : 2.5; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'crit') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 70) * (0.6 + 0.5 * ease);
      ctx.globalAlpha = a;
      ctx.fillStyle = rg(ctx, ef.x, ef.y, 2, R, [[0, 'rgba(255,255,255,.95)'], [0.35, 'rgba(255,224,102,.75)'], [1, 'rgba(251,191,36,0)']]);
      circle(ctx, ef.x, ef.y, R); ctx.fill();
      ctx.fillStyle = '#fff7cc'; starPath(ctx, ef.x, ef.y, R * (0.55 + 0.25 * Math.sin(p * Math.PI)), t * 8, 0.32); ctx.fill();
      ctx.fillStyle = '#ffe066'; starPath(ctx, ef.x, ef.y, R * 0.36, -t * 6, 0.4); ctx.fill();
      for (let i = 0; i < 10; i++) {
        const aa = i / 10 * TAU + p * 0.6;
        ctx.beginPath(); ctx.moveTo(ef.x + Math.cos(aa) * R * 0.45, ef.y + Math.sin(aa) * R * 0.45); ctx.lineTo(ef.x + Math.cos(aa) * R * (1.1 + (i % 2) * 0.25), ef.y + Math.sin(aa) * R * (1.1 + (i % 2) * 0.25));
        ctx.strokeStyle = i % 2 ? '#ffffff' : '#fde047'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'starBurst') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 70) * (0.35 + 0.65 * ease);
      ctx.globalAlpha = a;
      ctx.fillStyle = rg(ctx, ef.x, ef.y, 2, R, [[0, 'rgba(255,255,255,.9)'], [0.45, (ef.color || '#c084fc') + '99'], [1, 'rgba(192,132,252,0)']]);
      circle(ctx, ef.x, ef.y, R); ctx.fill();
      ctx.globalAlpha = a * 0.95; ctx.strokeStyle = ef.color || '#e9d5ff'; ctx.lineWidth = 3;
      circle(ctx, ef.x, ef.y, R * 0.72); ctx.stroke();
      ctx.setLineDash([8, 6]); ctx.lineDashOffset = t * 30; circle(ctx, ef.x, ef.y, R * 0.9); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU + t * 1.4; starPath(ctx, ef.x + Math.cos(aa) * R * 0.82, ef.y + Math.sin(aa) * R * 0.82, 5.5, aa, 0.45); ctx.fillStyle = '#fde047'; ctx.fill(); }
      ctx.fillStyle = '#ffffff'; starPath(ctx, ef.x, ef.y, R * 0.5, t * 2, 0.3); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'magicCircle') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 110) * (0.55 + 0.45 * ease);
      ctx.save(); ctx.translate(ef.x, ef.y); ctx.scale(1, 0.55);
      ctx.globalAlpha = a * 0.95;
      ctx.strokeStyle = ef.color || '#e9d5ff'; ctx.lineWidth = 4;
      circle(ctx, 0, 0, R); ctx.stroke();
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40; ctx.lineWidth = 3;
      circle(ctx, 0, 0, R * 0.78); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) { const aa = i * 2 * Math.PI / 5 - Math.PI / 2 + t * 0.6; const px = Math.cos(aa) * R * 0.74, py = Math.sin(aa) * R * 0.74; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.lineWidth = 2.5; ctx.stroke();
      for (let i = 0; i < 8; i++) { const aa = i / 8 * TAU - t * 0.8; circle(ctx, Math.cos(aa) * R * 0.88, Math.sin(aa) * R * 0.88, 5); ctx.fillStyle = '#ffffff'; ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (ef.kind === 'fireRing') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 100) * (0.35 + 0.75 * ease);
      ctx.globalAlpha = a * 0.95;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, R, 0, TAU); ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 26 * a + 6; ctx.stroke();
      ctx.beginPath(); ctx.arc(ef.x, ef.y, R * 0.96, 0, TAU); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 10 * a + 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(ef.x, ef.y, R * 0.92, 0, TAU); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * a + 1; ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const aa = i / 10 * TAU + (ef.x % 1);
        const fx = ef.x + Math.cos(aa) * R, fy = ef.y + Math.sin(aa) * R * 0.8 - p * 26;
        circle(ctx, fx, fy, (16 + 8 * Math.sin(t * 22 + i)) * a * 0.6);
        ctx.fillStyle = i % 2 ? 'rgba(251,146,60,.75)' : 'rgba(253,224,71,.8)'; ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'iceShards') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 100) * (0.4 + 0.65 * ease);
      ctx.globalAlpha = a;
      for (let i = 0; i < 12; i++) {
        const aa = i / 12 * TAU + (ef.x % 1) * 3; const d = R * (0.7 + 0.3 * ((i * 7) % 5) / 5);
        const sx = ef.x + Math.cos(aa) * d, sy = ef.y + Math.sin(aa) * d * 0.75;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(aa);
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -7); ctx.lineTo(0, 0); ctx.lineTo(-4, 7); ctx.closePath();
        ctx.fillStyle = '#e0f2fe'; ctx.fill(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'shieldBreak') {
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 80) * (0.5 + 0.7 * ease);
      ctx.globalAlpha = a;
      for (let i = 0; i < 14; i++) {
        const aa = i / 14 * TAU + 0.2; const d = R * (0.5 + 0.5 * ((i * 3) % 7) / 7);
        const sx = ef.x + Math.cos(aa) * d, sy = ef.y + Math.sin(aa) * d;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(aa + p * 4);
        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 4); ctx.lineTo(-7, 7); ctx.closePath();
        ctx.fillStyle = 'rgba(186,230,253,.9)'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'firework') {
      ctx.globalCompositeOperation = 'lighter';
      const sd = ef.seed || 0.5;
      const R = (110 + sd * 70) * (0.2 + 0.8 * ease);
      ctx.globalAlpha = Math.min(1, a * 1.4);
      for (let i = 0; i < 16; i++) {
        const aa = i / 16 * TAU + sd * 6; const d = R * (0.6 + 0.45 * ((i * 5) % 7) / 7);
        const px = ef.x + Math.cos(aa) * d, py = ef.y + Math.sin(aa) * d * 0.9 + p * p * 40;
        circle(ctx, px, py, Math.max(1, 5 * a)); ctx.fillStyle = i % 3 ? (ef.color || '#fde047') : '#ffffff'; ctx.fill();
        ctx.strokeStyle = ef.color || '#fde047'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(aa) * 14 * (0.5 + p), py - Math.sin(aa) * 14 * (0.5 + p)); ctx.stroke();
      }
      circle(ctx, ef.x, ef.y, 10 * a + 3); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'speedLines') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.strokeStyle = ef.color || '#93c5fd'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const aa = ef.ang + Math.PI + (i - 4) * 0.2;
        const r1 = 26 + p * 40, r2 = r1 + 26 + (i % 3) * 10;
        ctx.beginPath(); ctx.moveTo(ef.x + Math.cos(aa) * r1, ef.y + Math.sin(aa) * r1); ctx.lineTo(ef.x + Math.cos(aa) * r2, ef.y + Math.sin(aa) * r2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'arrowFan') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const n = ef.count || 11;
      for (let i = 0; i < n; i++) {
        const aa = ef.ang + (i / (n - 1) - 0.5) * 1.0;
        const r1 = 34 + p * 130, r2 = r1 + 110;
        const g = ctx.createLinearGradient(ef.x + Math.cos(aa) * r1, ef.y + Math.sin(aa) * r1, ef.x + Math.cos(aa) * r2, ef.y + Math.sin(aa) * r2);
        g.addColorStop(0, 'rgba(134,239,172,0)'); g.addColorStop(1, ef.color || '#86efac');
        ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ef.x + Math.cos(aa) * r1, ef.y + Math.sin(aa) * r1); ctx.lineTo(ef.x + Math.cos(aa) * r2, ef.y + Math.sin(aa) * r2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'ring') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a; circle(ctx, ef.x, ef.y, ef.r0 + (ef.r1 - ef.r0) * (1 - Math.pow(1 - p, 2)));
      ctx.lineWidth = 8 * a + 2; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
      ctx.globalAlpha = a * 0.5; circle(ctx, ef.x, ef.y, ef.r0 + (ef.r1 - ef.r0) * (1 - Math.pow(1 - p, 2)) * 0.86);
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'spin') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) {
        const r = ef.r * (0.45 + 0.55 * p);
        ctx.beginPath(); ctx.arc(ef.x, ef.y, r, i * 1.57 + p * 11, i * 1.57 + p * 11 + 1.3); ctx.lineWidth = 13 * a + 3; ctx.strokeStyle = i % 2 ? '#ffffff' : ef.color; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'nova') {
      const r = ef.r * (1 - Math.pow(1 - p, 2));
      ctx.globalCompositeOperation = 'lighter';
      const g = rg(ctx, ef.x, ef.y, r * 0.3, r, [[0, 'rgba(255,255,255,0)'], [0.8, (ef.color || '#c084fc') + 'aa'], [1, 'rgba(255,255,255,0)']]);
      ctx.globalAlpha = a; ctx.fillStyle = g; circle(ctx, ef.x, ef.y, r); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.globalAlpha = a * 0.8; circle(ctx, ef.x, ef.y, r); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'pillar') {
      const w = 46 * (1 - p * 0.45);
      ctx.globalCompositeOperation = 'lighter';
      const g = lg(ctx, 0, ef.y - 250, 0, ef.y, [[0, 'rgba(255,255,255,0)'], [0.5, (ef.color || '#fde047') + 'cc'], [1, 'rgba(255,255,255,0)']]);
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(ef.x - w / 2, ef.y - 260, w, 262);
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = ef.color || '#fde047'; ctx.fillRect(ef.x - w * 0.15, ef.y - 260, w * 0.3, 262);
      ctx.globalAlpha = a * 0.5;
      for (let i = 0; i < 5; i++) { const ox = ef.x + Math.sin(t * 9 + i * 1.3) * w * 0.9; ctx.fillRect(ox - 2, ef.y - 230, 4, 230); }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'lightning') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1);
        const segs = 7;
        for (let i = 1; i <= segs; i++) {
          const f = i / segs, bx = ef.x1 + (ef.x2 - ef.x1) * f, by = ef.y1 + (ef.y2 - ef.y1) * f;
          const off = i === segs ? 0 : Math.sin(i * 7.3 + Math.floor(t * 40) + (ef.seed || 0) * 10) * 20;
          ctx.lineTo(bx + off, by + Math.cos(i * 5.1 + Math.floor(t * 40)) * 14);
        }
        ctx.strokeStyle = pass === 0 ? (ef.color || '#fde047') : '#ffffff'; ctx.lineWidth = pass === 0 ? 12 * a + 3 : 4; ctx.stroke();
      }
      /* 가지 번개 */
      const mx = (ef.x1 + ef.x2) / 2, my = (ef.y1 + ef.y2) / 2;
      ctx.strokeStyle = ef.color || '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 26, my - 16); ctx.lineTo(mx + 34, my + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 22, my + 18); ctx.lineTo(mx - 32, my + 2); ctx.stroke();
      if (ef.bolt) { circle(ctx, ef.x1, ef.y1, 26 * a + 6); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill(); circle(ctx, ef.x1, ef.y1, 40 * a + 10); ctx.fillStyle = (ef.color || '#fde047'); ctx.globalAlpha = a * 0.4; ctx.fill(); }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'tornado') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, a * 2);
      for (let i = 0; i < 11; i++) {
        const yy = ef.y - 6 - i * 15, rr2 = ef.r * (1 - i / 12) * 0.98;
        ctx.beginPath(); ctx.ellipse(ef.x + Math.sin(t * 7 + i * 0.7) * 8, yy, rr2, rr2 * 0.3, 0, t * 11 + i, t * 11 + i + 1.7);
        ctx.lineWidth = 7; ctx.strokeStyle = i % 2 ? '#ffffff' : (ef.color || '#a5f3fc'); ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'spawn') {
      ctx.globalAlpha = a; ell(ctx, ef.x, ef.y, ef.r * (1.4 - p * 0.8), ef.r * 0.5 * (1.4 - p * 0.8)); ctx.lineWidth = 5; ctx.strokeStyle = ef.color || '#fff'; ctx.stroke();
      ctx.globalAlpha = a * 0.4; ctx.fillStyle = ef.color || '#fff'; ell(ctx, ef.x, ef.y, ef.r * (1.2 - p * 0.7), ef.r * 0.4 * (1.2 - p * 0.7)); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'pop') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a; circle(ctx, ef.x, ef.y, ef.r * (0.6 + p * 1.4)); ctx.fillStyle = ef.color || '#fff'; ctx.fill();
      circle(ctx, ef.x, ef.y, ef.r * (0.4 + p * 1.0)); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'smoke') {
      /* 소멸 잔여 연출: 위로 피어오르며 퍼지는 부드러운 연기 구름 + 반짝임 */
      const sd = ef.seed || 0.5, R0 = ef.r || 26;
      for (let i = 0; i < 7; i++) {
        const ph = Math.min(1, (p + i * 0.09) % 1);
        const ang = i * 1.9 + sd * 6.28;
        const px = ef.x + Math.cos(ang) * R0 * 0.75 * (0.4 + ph), py = ef.y - ph * R0 * 2.1 - Math.sin(ang) * R0 * 0.3;
        const rr2 = R0 * (0.35 + ph * 0.85) * (0.7 + (i % 3) * 0.15);
        ctx.globalAlpha = (1 - ph) * 0.4 * a;
        ctx.fillStyle = i % 2 ? (ef.color || '#e2e8f0') : '#ffffff';
        circle(ctx, px, py, rr2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const ph = Math.min(1, (p * 1.2 + i * 0.25) % 1), ang = sd * 9 + i * 1.57;
        ctx.globalAlpha = (1 - p) * (1 - ph) * 0.9;
        starPath(ctx, ef.x + Math.cos(ang) * R0 * (0.6 + ph), ef.y - ph * R0 * 2.3 - 6, 5 * (1 - ph * 0.5), t * 6 + i, 0.4);
        ctx.fillStyle = i % 2 ? '#ffffff' : (ef.color || '#fde047'); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'boom') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const g = rg(ctx, ef.x, ef.y, 2, ef.r * (0.6 + p * 0.6), [[0, '#ffffff'], [0.4, (ef.color || '#fb923c') + 'ee'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillStyle = g; circle(ctx, ef.x, ef.y, ef.r * (0.6 + p * 0.6)); ctx.fill();
      ctx.globalAlpha = a * 0.5; circle(ctx, ef.x, ef.y, ef.r * (0.9 + p * 0.5)); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'muzzle') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a; ctx.fillStyle = ef.color || '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const ang = i / 8 * TAU; const r = (i % 2 ? 6 : 18) * (0.7 + p * 0.5); ctx.lineTo(ef.x + Math.cos(ang) * r, ef.y + Math.sin(ang) * r); }
      ctx.closePath(); ctx.fill();
      circle(ctx, ef.x, ef.y, 8 * (1 - p)); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.globalAlpha = 1;
    } else if (ef.kind === 'meteorFall') {
      const sx = ef.x + 280, sy = ef.y - 460;
      const f = Math.min(1, p / 0.92);
      const mx = sx + (ef.x - sx) * f, my = sy + (ef.y - sy) * f;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      const g = lg(ctx, mx, my, mx + (sx - ef.x) * 0.25, my + (sy - ef.y) * 0.25, [[0, '#ffffff'], [0.35, '#fde047'], [0.7, ef.color || '#f97316'], [1, 'rgba(0,0,0,0)']]);
      ctx.strokeStyle = g; ctx.lineWidth = 26; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + (sx - ef.x) * 0.22, my + (sy - ef.y) * 0.22); ctx.stroke();
      ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + (sx - ef.x) * 0.14, my + (sy - ef.y) * 0.14); ctx.stroke();
      const mr = ef.slim ? 16 : 24;
      ctx.fillStyle = rg(ctx, mx, my, 1, mr + 8, [[0, '#ffffff'], [0.45, '#fde047'], [1, ef.color || '#f97316']]); circle(ctx, mx, my, mr); ctx.fill();
      circle(ctx, mx - mr * 0.3, my - mr * 0.3, mr * 0.3); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
      /* 지면 예고 링 */
      ctx.globalAlpha = a * 0.8; ell(ctx, ef.x, ef.y, 40 + f * 60, (40 + f * 60) * 0.4); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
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
    /* 현재 바이옴 (활성 영웅 발밑 타일 기준) */
    let bi = M4.regionIdx >= 0 ? M4.regionIdx : 0;
    const ah0 = M4.heroes[M4.active] || M4.heroes[0];
    if (ah0) {
      const bgx = clamp(Math.floor(ah0.x / D.WORLD.tile), 0, D.WORLD.cols - 1), bgy = clamp(Math.floor(ah0.y / D.WORLD.tile), 0, D.WORLD.rows - 1);
      bi = M4.world.grid[bgy * D.WORLD.cols + bgx];
    }
    ctx.fillStyle = GROUND_GLOW[bi]; ctx.fillRect(x0, y0, vw, vh);
    drawGround(ctx, t);
    /* 적 공격 예고 표시 (윈드업 부채반 · 돌진 경로) */
    drawEnemyWarnings(ctx, t);
    drawWalls(ctx, t);

    /* v18 성능: 고레벨 몬스터 마법진은 카메라에서 가장 가까운 14마리까지만 (나머지는 레벨 배지·오라 글로우만) */
    (() => {
      const cand = [];
      for (const e of M4.enemies) { if (e.dead || e.passive) continue; if ((e.lv || 1) >= 18 || e.named) cand.push(e); }
      if (cand.length <= 12) { for (const e of cand) e._auraOn = true; }
      else {
        cand.sort((a, b) => (Math.abs(a.x - M4.cam.x) + Math.abs(a.y - M4.cam.y)) - (Math.abs(b.x - M4.cam.x) + Math.abs(b.y - M4.cam.y)));
        for (let i = 0; i < cand.length; i++) cand[i]._auraOn = i < 12;
      }
    })();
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
        softShadow(ctx, it.x, it.y + 3, 26, 10, 0.5);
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
        softShadow(ctx, it.x, it.y + 3, 34, 12, 0.5);
        rr(ctx, it.x - 24, it.y - 34 + bob, 48, 34, 7); fs(ctx, open ? '#78716c' : '#b45309', 3.2);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(it.x - 24, it.y - 22 + bob, 48, 6);
        if (open) { rr(ctx, it.x - 26, it.y - 54, 52, 20, 6); fs(ctx, '#78716c', 3); }
        else { rr(ctx, it.x - 26, it.y - 42, 52, 14, 6); fs(ctx, '#b45309', 3); circle(ctx, it.x, it.y - 26, 5); fs(ctx, '#fde047', 2.2); }
        if (!open && it.cd > 0 && it.cd < 2.5) { text(ctx, '🔒', it.x, it.y - 54, 20, '#fff', 'center', false); }
      } else if (it.biome !== undefined && it.cd !== undefined) {
        // 제단
        const ok = it.cd <= 0;
        const bob = Math.sin(t * 2 + it.t) * 3;
        softShadow(ctx, it.x, it.y + 3, 34, 12, 0.5);
        rr(ctx, it.x - 26, it.y - 20, 52, 20, 5); fs(ctx, '#475569', 3.2);
        rr(ctx, it.x - 18, it.y - 44, 36, 26, 6); fs(ctx, '#64748b', 3);
        ctx.strokeStyle = ok ? '#c084fc' : '#475569'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(it.x, it.y - 40); ctx.lineTo(it.x, it.y - 26); ctx.moveTo(it.x - 7, it.y - 34); ctx.lineTo(it.x + 7, it.y - 30); ctx.stroke();
        const orbY = it.y - 64 + bob;
        if (ok) { const g = ctx.createRadialGradient(it.x, orbY, 2, it.x, orbY, 26); g.addColorStop(0, 'rgba(233,213,255,.95)'); g.addColorStop(1, 'rgba(192,132,252,0)'); ctx.fillStyle = g; circle(ctx, it.x, orbY, 26); ctx.fill(); }
        circle(ctx, it.x, orbY, 11); fs(ctx, ok ? '#c084fc' : '#64748b', 2.6);
        if (!ok) text(ctx, Math.ceil(it.cd) + '초', it.x, it.y - 72, 14, '#cbd5e1');
      }
    }

    /* 투사체 (화려한 빛나는 궤적) */
    drawProjectiles(ctx, t);
    /* 이펙트 (엔티티 위) */
    for (const ef of M4.effects) drawEffect(ctx, ef, t);
    /* 파티클 */
    for (const p of M4.particles) {
      const a2 = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a2);
      if (p.shape === 'star') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        starPath(ctx, p.x, p.y, p.size * 0.9, p.life * 6 + p.x, 0.42); ctx.fillStyle = p.color; ctx.fill();
        ctx.restore();
      } else if (p.shape === 'sq') { ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      else { ctx.fillStyle = p.color; circle(ctx, p.x, p.y, p.size / 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    /* 데미지 숫자 · 텍스트 */
    for (const tx of M4.texts) {
      const f = tx.t / tx.dur;
      const pop = tx.crit ? 1 + Math.max(0, 0.6 - f * 2.2) * 1.0 : 1 + Math.max(0, 0.25 - f) * 1.6;
      ctx.globalAlpha = Math.min(1, (1 - f) * 2.5);
      if (tx.crit) {
        ctx.save();
        const tcx = tx.x, tcy = tx.y;
        ctx.font = 'bold ' + Math.round(tx.size * pop) + 'px Jua, "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(5, tx.size * 0.3); ctx.strokeStyle = '#7c2d12'; ctx.lineJoin = 'round'; ctx.strokeText(tx.text, tcx, tcy);
        const tg2 = ctx.createLinearGradient(tcx, tcy - 20, tcx, tcy + 20);
        tg2.addColorStop(0, '#fffbe6'); tg2.addColorStop(0.5, '#fde047'); tg2.addColorStop(1, '#f59e0b');
        ctx.fillStyle = tg2; ctx.fillText(tx.text, tcx, tcy);
        /* 황금빛 반짝임 */
        ctx.globalCompositeOperation = 'lighter';
        starPath(ctx, tcx - tx.size * 1.4, tcy - 6, 5 * pop, t * 7, 0.35); ctx.fillStyle = '#fff7cc'; ctx.fill();
        starPath(ctx, tcx + tx.size * 1.5, tcy + 4, 4 * pop, -t * 8, 0.35); ctx.fill();
        ctx.restore();
      } else {
        text(ctx, tx.text, tx.x, tx.y, tx.size * pop, tx.color);
      }
      ctx.globalAlpha = 1;
    }
    /* 액티브 영웅 발밑 링 */
    const ah = M4.heroes[M4.active];
    if (ah && ah.alive) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85;
      ell(ctx, ah.x, ah.y + 2, 30 + Math.sin(t * 5) * 2, 11); ctx.lineWidth = 3.5; ctx.strokeStyle = '#fde047'; ctx.stroke();
      ctx.globalAlpha = 0.35; ell(ctx, ah.x, ah.y + 2, 36, 14); ctx.lineWidth = 6; ctx.strokeStyle = '#fde047'; ctx.stroke();
      ctx.restore();
    }

    /* 환경 입자 (바이옴별 꽃가루·나비 / 모래바람 / 눈송이 / 화산재·불티) */
    drawAmbient(ctx, t, x0, y0, x1, y1, bi);

    /* 화면 가장자리: 바이옴 색감 비네트 + 햇살 오버레이 (캐시된 합성 이미지 1회 드로잉) */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(getAtmoSprite(W, H, bi, dpr), 0, 0);
  }

  /* 바이옴 분위기 오버레이(비네트 + 햇살) 캐시 — 화면 크기·DPR·바이옴별 1:1 픽셀로 그려 필터링 비용 없음 */
  const atmoCache = {};
  const ATMO_KEYS = [];
  function getAtmoSprite(W, H, bi, dpr) {
    const key = W + 'x' + H + '@' + dpr + ':' + bi;
    if (atmoCache[key]) return atmoCache[key];
    const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const BI_TINT = ['rgba(74,222,128,', 'rgba(251,191,36,', 'rgba(125,211,252,', 'rgba(251,113,133,', 'rgba(34,211,238,', 'rgba(245,158,11,', 'rgba(52,211,153,', 'rgba(167,139,250,', 'rgba(253,224,71,', 'rgba(76,29,149,'];
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.44, W / 2, H / 2, Math.max(W, H) * 0.80);
    vg.addColorStop(0, 'rgba(15,23,42,0)');
    vg.addColorStop(0.7, BI_TINT[bi] + '0.05)');
    vg.addColorStop(1, BI_TINT[bi] + ((bi === 3 || bi === 9) ? '0.30)' : '0.20)'));
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const sg = g.createLinearGradient(0, 0, W * 0.62, H * 0.72);
    const sunCol = bi === 3 ? 'rgba(255,130,80,' : bi === 2 ? 'rgba(205,235,255,' : bi === 1 ? 'rgba(255,240,190,' : bi === 4 ? 'rgba(160,245,255,' : bi === 5 ? 'rgba(255,225,170,' : bi === 6 ? 'rgba(200,255,225,' : bi === 7 ? 'rgba(225,215,255,' : bi === 8 ? 'rgba(255,248,200,' : bi === 9 ? 'rgba(140,120,220,' : 'rgba(255,255,220,';
    sg.addColorStop(0, sunCol + (bi === 3 ? '0.06)' : '0.10)'));
    sg.addColorStop(0.45, sunCol + '0.025)');
    sg.addColorStop(1, sunCol + '0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    atmoCache[key] = c; ATMO_KEYS.push(key);
    while (ATMO_KEYS.length > 10) delete atmoCache[ATMO_KEYS.shift()];
    return c;
  }

  /* ============================================================ 미니맵 */
  function prepareMinimap() {
    const W = D.WORLD;
    const bg = document.createElement('canvas'); bg.width = W.cols * 4; bg.height = W.rows * 4;
    const c = bg.getContext('2d');
    const cols = ['#5fbf4a', '#e3bf62', '#cfe6fb', '#4a2f3a', '#7fd6e8', '#e8b88a', '#7fcfa6', '#c3b9ef', '#e9d27a', '#3b3563'];
    for (let y = 0; y < W.rows; y++) for (let x = 0; x < W.cols; x++) {
      c.fillStyle = cols[M4.world.grid[y * W.cols + x]];
      c.fillRect(x * 4, y * 4, 4, 4);
    }
    /* v19: 미니맵에 오솔길(밝은 길)과 바이옴 중심 표시를 미리 그려 둠 */
    const sxm = bg.width / W.w, sym = bg.height / W.h;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of roadCurves()) {
      c.beginPath(); c.moveTo(r.x1 * sxm, r.y1 * sym); c.quadraticCurveTo(r.cx * sxm, r.cy * sym, r.x2 * sxm, r.y2 * sym);
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = hexA(ROAD_COL[r.biome] || '#fff', 0.75); c.lineWidth = 2.4; c.stroke();
    }
    for (const k of ['desert', 'frost', 'volcano', 'science', 'heritage', 'library', 'wordcloud', 'skycastle', 'abyss']) {
      const b = D.BIOMES[k];
      c.strokeStyle = hexA(b.color, 0.85); c.lineWidth = 2; c.setLineDash([5, 4]);
      c.beginPath(); c.ellipse(b.cx * sxm, b.cy * sym, b.rx * sxm, b.ry * sym, 0, 0, TAU); c.stroke();
      c.setLineDash([]);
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
    // v19: 지역 이정표(깃발 점) + 큰 지도에서는 바이옴 이름표
    for (const sp of (M4.world.signposts || [])) {
      const px = sp.x * sx, py = sp.y * sy;
      ctx.fillStyle = sp.color || '#fde047'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px, py - dr * 1.8); ctx.lineTo(px + dr * 1.4, py); ctx.lineTo(px, py + dr * 1.1); ctx.lineTo(px - dr * 1.4, py); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (big) {
      ctx.font = 'bold 13px Jua, "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const k of ['village', 'desert', 'frost', 'volcano', 'science', 'heritage', 'library', 'wordcloud', 'skycastle', 'abyss']) {
        const b = D.BIOMES[k];
        const tx = b.cx * sx, ty = (b.cy - (b.ry || 150) * 0.72) * sy;
        const lbl = b.icon + ' ' + b.short + (b.recLv ? ' Lv.' + b.recLv : '');
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,23,42,.9)'; ctx.strokeText(lbl, tx, ty);
        ctx.fillStyle = '#ffffff'; ctx.fillText(lbl, tx, ty);
      }
    }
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
    /* 회전 마법진 링 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 26;
    ell(ctx, w / 2, h * 0.83, w * 0.3, 22); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    const presets = [
      { hat: 'h2', hair: 'hr0', cape: 'c2', pet: 'p1', color: 'sc0', weapon: 'w4', shield: 'sh3', boots: 'bt3', ring: 'r3' },
      { hat: 'h3', hair: 'hr5', cape: 'c3', pet: 'p2', color: 'sc0', weapon: 'w6', shield: 'sh0', boots: 'bt4', ring: 'r3' },
      { hat: 'h4', hair: 'hr1', cape: 'c1', pet: 'p3', color: 'sc3', weapon: 'w5', shield: 'sh0', boots: 'bt2', ring: 'r2' }
    ];
    const classes = ['knight', 'mage', 'archer'];
    const names = ['지우', '민준', '서연'];
    const pos = [[w * 0.21, h * 0.76], [w * 0.5, h * 0.82], [w * 0.79, h * 0.76]];
    // 반짝이
    for (let i = 0; i < 22; i++) {
      const sx = (i * 97 + t * 14) % w, sy = (i * 53) % (h * 0.62);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = i % 3 ? '#fde047' : '#e0f2fe';
      starPath(ctx, sx, sy, 3 + (i % 3) * 1.6, t + i, 0.4); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // 가운데 마법사 → 양옆 기사·궁수
    const order = [0, 2, 1];
    for (const i of order) {
      const bob = Math.sin(t * 2.2 + i * 1.4) * 5;
      const cyc = (t * 0.55 + i * 0.83) % 2.4;
      const atk = cyc < 0.36 ? cyc / 0.36 : 0;
      drawHeroFigure(ctx, pos[i][0], pos[i][1] + bob, {
        cls: classes[i], eq: presets[i], enh: { weapon: [3, 10, 7][i] }, level: [20, 35, 10][i], run: 0.18, scale: i === 1 ? 2.2 : 1.9, t: t + i * 1.8, walk: t * 2 + i, moving: false,
        attack: atk, face: 0.12, flash: 0, alive: true, seed: i * 0.7 + 0.3
      });
      const pdefT = D.COSMETICS.pet.find(x => x.id === presets[i].pet);
      if (pdefT && pdefT.art && pdefT.art !== 'none') {
        softShadow(ctx, pos[i][0] + 74, pos[i][1] - 14 + bob, 26, 9, 0.4);
        ctx.save(); ctx.translate(pos[i][0] + 74, pos[i][1] - 44 + bob); ctx.scale(1.5, 1.5); drawPetArt(ctx, pdefT.art, t + i); ctx.restore();
      }
      text(ctx, names[i], pos[i][0], pos[i][1] - 248 + bob, 24, i === 1 ? '#fde047' : '#e2e8f0');
    }
  }

  function drawShopPreview(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.55);
    g.addColorStop(0, 'rgba(99,102,241,.45)'); g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ell(ctx, w / 2, h * 0.87, 76, 19); ctx.fillStyle = 'rgba(15,23,42,.5)'; ctx.fill();
    ell(ctx, w / 2, h * 0.87, 60, 14); ctx.fillStyle = 'rgba(99,102,241,.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(196,181,253,.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 22;
    ell(ctx, w / 2, h * 0.87, 54, 12); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    const hero = M4.heroes[M4.active];
    const prof = M4.save.profiles[hero ? hero.slot : 0] || M4.save.profiles[0];
    const cyc = t % 4.5;
    /* 천천히 제자리에서 돌아보기 + 걷기 모션 + 가끔 공격 모션 */
    const atk = cyc > 3.2 ? Math.min(1, (cyc - 3.2) / 0.45) : 0;
    const moving = cyc > 1.4 && cyc < 3.2;
    const face = Math.sin(t * 0.9) * 0.55 + 0.1;
    /* 착용 중인 아이템 중 가장 높은 희귀도로 바닥 링 색 */
    const order = { common: 0, rare: 1, epic: 2, legend: 3 };
    let best = 'common', bestItem = null;
    for (const cat of D.COS_KEYS.concat(D.EQUIP_KEYS)) {
      const id = (M4.save.equipped || {})[cat];
      const list = D.COSMETICS[cat] || D.EQUIPMENT[cat] || [];
      const it = list.find(x => x.id === id);
      if (it && (order[it.rarity] || 0) >= (order[best] || 0)) { best = it.rarity; bestItem = it; }
    }
    const rc = (D.RARITY[best] || D.RARITY.common).color;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 3);
    const rgc = ctx.createRadialGradient(w / 2, h * 0.84, 4, w / 2, h * 0.84, 96);
    rgc.addColorStop(0, rc); rgc.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rgc; ell(ctx, w / 2, h * 0.84, 96, 34); ctx.fill();
    ctx.restore();
    drawHeroFigure(ctx, w / 2, h * 0.845, {
      cls: prof.cls, eq: M4.save.equipped, enh: M4.save.enh, level: (M4.save && M4.save.level) || 1, run: moving ? 0.8 : 0.1, scale: 2.75, t, walk: moving ? t * 6 : t * 1.4, moving, attack: atk,
      face, flash: 0, alive: true, seed: 0.42
    });
    /* 착용 펫 미리보기 (레벨·진화 모습 그대로) */
    (function () {
      const pid = (M4.save.equipped || {}).pet;
      if (!pid || pid === 'p0') return;
      const pdef = (D.COSMETICS.pet || []).find(i => i.id === pid);
      if (!pdef || !pdef.art || pdef.art === 'none') return;
      const lv = (M4.petLvOf && M4.petLvOf(pid)) || 1;
      const stage = lv >= 10 ? 2 : lv >= 5 ? 1 : 0;
      const psc = (2.0 + lv * 0.07) * (stage === 2 ? 1.14 : 1);
      const px = w * 0.74 + Math.sin(t * 2) * 4, py = h * 0.845 - 10 + Math.sin(t * 4) * 4;
      if (stage >= 1) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const ac = pdef.color || '#fde047';
        const grd = ctx.createRadialGradient(px, py - 30, 4, px, py - 30, stage === 2 ? 110 : 70);
        grd.addColorStop(0, ac + (stage === 2 ? 'aa' : '66')); grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(px, py - 30, stage === 2 ? 110 : 70, 0, TAU); ctx.fill();
        if (stage === 2) { for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.26; starPath(ctx, px + Math.cos(a) * 58, py - 32 + Math.sin(a * 1.3) * 34, 5 + (i % 2) * 2, a, 0.42); ctx.fillStyle = i % 2 ? '#fde047' : '#ffffff'; ctx.fill(); } }
        ctx.restore();
      }
      softShadow(ctx, px, py + 8, 32, 10, 0.5);
      ctx.save(); ctx.translate(px, py - 14); ctx.scale(psc, psc); drawPetArt(ctx, pdef.art, t); ctx.restore();
    })();
    /* 전설·영웅 아이템 장착 시 반짝임 */
    if (best === 'epic' || best === 'legend') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const a = t * 1.6 + i * 1.05, rr3 = 62 + Math.sin(t * 2 + i) * 8;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3 + i);
        starPath(ctx, w / 2 + Math.cos(a) * rr3, h * 0.55 + Math.sin(a) * 52, 3.4 + (i % 2) * 1.6, a, 0.42);
        ctx.fillStyle = best === 'legend' ? '#fde047' : '#e9d5ff'; ctx.fill();
      }
      ctx.restore();
    }
  }

  global.M4R = { render, prepareMinimap, drawMinimap, drawTitleHeroes, drawShopPreview, drawHeroFigure, drawPetEntity, drawPetArt };
})(window);
