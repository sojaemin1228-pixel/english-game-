/* ==========================================================================
   world.js — 오픈월드 생성 · 실시간 전투 · 파티 · 퀴즈 트리거 · 성장/상점
   ========================================================================== */
(function (global) {
  'use strict';
  const D = global.M4D, Q = global.M4Q, Snd = global.M4Snd;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rand = Math.random;
  const pick = a => a[Math.floor(rand() * a.length)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const BIOME_KEYS = ['village', 'desert', 'frost', 'volcano', 'science', 'heritage', 'library', 'wordcloud', 'skycastle', 'abyss'];
  const BIDX = { village: 0, desert: 1, frost: 2, volcano: 3, science: 4, heritage: 5, library: 6, wordcloud: 7, skycastle: 8, abyss: 9 };
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash2(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0); }

  /* ============================================================ 저장 */
  const SAVE_KEY = 'm4brawl-save-v1';
  function defaultSave() {
    return {
      v: 1,
      profiles: [{ name: '지우', cls: 'knight' }, { name: '민준', cls: 'mage' }, { name: '서연', cls: 'archer' }],
      activeSlot: 0, partySize: 3, partyAI: true, sound: true, unitFilter: 'all',
      level: 1, xp: 0, coins: 150, gems: 8, shards: 0,
      owned: {
        hat: ['h0'], hair: ['hr0'], eyes: ['ey0'], cape: ['c0'], wings: ['wg0'], aura: ['au0'], pet: ['p0', 'p5'], trail: ['tr0'], title: ['ti0'], color: ['sc0'],
        weapon: ['w0'], shield: ['sh0'], boots: ['bt0'], ring: ['r0'], skills: []
      },
      equipped: { hat: 'h0', hair: 'hr0', eyes: 'ey0', cape: 'c0', wings: 'wg0', aura: 'au0', pet: 'p5', trail: 'tr0', title: 'ti0', color: 'sc0', weapon: 'w0', shield: 'sh0', boots: 'bt0', ring: 'r0' },
      skillSlot: null,
      /* ---- 강화·성장 (새 필드는 항상 기본값으로 마이그레이션) ---- */
      enh: { weapon: 0, shield: 0, boots: 0, ring: 0 },
      enhPity: { weapon: 0, shield: 0, boots: 0, ring: 0 },
      skillLv: {},
      statPts: 0, alloc: { atk: 0, hp: 0, spd: 0, luck: 0 },
      boxCount: 0, boxPity: 0, boxTotal: 0, starCount: 0, freePullDay: '',
      petLv: {}, petEggPity: 0, petEggTotal: 0,
      stats: { units: {}, answered: 0, correct: 0, bestStreak: 0, monsters: 0, bosses: 0, elites: 0, chests: 0 },
      dailyClaimed: '', streakClaimed: 0,
      qBag: null,   /* v19: 문제 셔플 백(같은 문제 반복 출제 방지) */
      created: Date.now(), savedAt: 0
    };
  }
  function loadSave() {
    try {
      const raw = global.localStorage && localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1) return null;
      const d = defaultSave();
      const merged = Object.assign(d, s);
      merged.owned = Object.assign(d.owned, s.owned || {});
      merged.equipped = Object.assign(d.equipped, s.equipped || {});
      merged.stats = Object.assign(d.stats, s.stats || {});
      merged.stats.units = (s.stats && s.stats.units) || {};
      /* 새 시스템 필드 마이그레이션 (예전 세이브 호환) */
      merged.owned = Object.assign({}, d.owned, merged.owned || {});
      for (const c of Object.keys(d.owned)) if (!Array.isArray(merged.owned[c])) merged.owned[c] = d.owned[c].slice();
      merged.equipped = Object.assign({}, d.equipped, merged.equipped || {});
      for (const c of Object.keys(d.equipped)) {
        const id = merged.equipped[c];
        if (!merged.owned[c] || !merged.owned[c].includes(id)) merged.owned[c] = (merged.owned[c] || []).concat([id]);
      }
      merged.enh = Object.assign({}, d.enh, s.enh || {});
      merged.enhPity = Object.assign({}, d.enhPity, s.enhPity || {});
      merged.skillLv = Object.assign({}, s.skillLv || {});
      merged.alloc = Object.assign({}, d.alloc, s.alloc || {});
      merged.statPts = Math.max(0, Math.floor(Number(s.statPts) || 0));
      merged.shards = Math.max(0, Math.floor(Number(s.shards) || 0));
      /* v19: 재화는 항상 0 이상의 정수(자연수) — 소수점이 섞인 옛 세이브도 정리 */
      merged.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
      merged.gems = Math.max(0, Math.floor(Number(s.gems) || 0));
      merged.xp = Math.max(0, Math.floor(Number(s.xp) || 0));
      merged.level = Math.max(1, Math.min((D.MAX_LEVEL || 99), Math.floor(Number(s.level) || 1)));
      for (const cat of ['weapon', 'shield', 'boots', 'ring']) {
        merged.enh[cat] = Math.max(0, Math.min((D.ENHANCE && D.ENHANCE.max) || 30, Math.floor(Number(merged.enh[cat]) || 0)));
        merged.enhPity[cat] = Math.max(0, Math.floor(Number(merged.enhPity[cat]) || 0));
      }
      for (const id in merged.petLv) merged.petLv[id] = Math.max(1, Math.min((D.PET_LV && D.PET_LV.max) || 20, Math.floor(Number(merged.petLv[id]) || 1)));
      for (const k in (merged.skillLv || {})) merged.skillLv[k] = Math.max(1, Math.min((D.SKILL_LV && D.SKILL_LV.max) || 10, Math.floor(Number(merged.skillLv[k]) || 1)));
      if (!merged.qBag || typeof merged.qBag !== 'object' || !Array.isArray(merged.qBag.bag)) merged.qBag = null;
      merged.boxPity = Math.max(0, Number(s.boxPity) || 0);
      merged.boxTotal = Math.max(0, Number(s.boxTotal) || 0);
      merged.starCount = Math.max(0, Number(s.starCount) || 0);
      merged.freePullDay = typeof s.freePullDay === 'string' ? s.freePullDay : '';
      /* ---- 펫 시스템 마이그레이션 (예전 세이브 호환) ---- */
      merged.petLv = (s && s.petLv && typeof s.petLv === 'object') ? Object.assign({}, s.petLv) : {};
      /* v21: 펫 레벨도 1~최고 레벨 정수로 정리 (위의 클램프가 아래 재할당에 덮여 무효가 되던 순서 버그 수정) */
      for (const id in merged.petLv) merged.petLv[id] = Math.max(1, Math.min((D.PET_LV && D.PET_LV.max) || 20, Math.floor(Number(merged.petLv[id]) || 1)));
      merged.petEggPity = Math.max(0, Number(s.petEggPity) || 0);
      merged.petEggTotal = Math.max(0, Number(s.petEggTotal) || 0);
      if (!Array.isArray(merged.owned.pet)) merged.owned.pet = ['p0', 'p5'];
      /* 없어진/알 수 없는 아이템 id 정리 */
      for (const cat of Object.keys(merged.owned)) {
        const list = D.COSMETICS[cat] || D.EQUIPMENT[cat] || [];
        if (list.length) merged.owned[cat] = merged.owned[cat].filter(id => list.some(x => x.id === id));
      }
      if (!merged.owned.pet.includes('p0')) merged.owned.pet.unshift('p0');
      if (!merged.owned.pet.includes('p5')) merged.owned.pet.push('p5');   /* 무료 기본 펫 지급 */
      for (const cat of Object.keys(merged.owned)) {
        const list = D.COSMETICS[cat] || D.EQUIPMENT[cat] || [];
        if (!list.length) continue;
        const eid = merged.equipped[cat];
        if (!list.some(x => x.id === eid)) merged.equipped[cat] = d.equipped[cat];
        if (!merged.owned[cat].includes(merged.equipped[cat])) merged.owned[cat].push(merged.equipped[cat]);
      }
      /* 예전에 '펫 없음'이었으면 무료 기본 펫을 장착시켜 펫을 바로 체험 */
      if (merged.equipped.pet === 'p0') merged.equipped.pet = 'p5';
      for (const id of merged.owned.pet) { if (id !== 'p0' && !merged.petLv[id]) merged.petLv[id] = 1; }
      if (!Array.isArray(merged.profiles) || merged.profiles.length !== 3) merged.profiles = d.profiles;
      merged.partySize = [1, 2, 3].includes(Number(s.partySize)) ? Number(s.partySize) : 3;
      return merged;
    } catch (e) { return null; }
  }

  /* ============================================================ 상태 */
  const M4 = {
    screen: 'start',
    netRole: null,      /* null | 'host' | 'guest' — 멀티 플레이 역할 */
    hitstop: 0,         /* 크리티컬 히트스톱(초) */
    time: 0,
    view: { w: 1280, h: 800, scale: 1, dpr: 1 },
    cam: { x: D.START.x, y: D.START.y, shake: 0, vx: 0, vy: 0 },
    save: loadSave() || defaultSave(),
    hadSave: false,
    world: null,
    heroes: [], active: 0,
    enemies: [], projectiles: [], particles: [], texts: [], drops: [], effects: [], telegraphs: [], zones: [], buffs: [],
    boss: null, nearNpc: null, regionIdx: -1,
    mp: 100, quizGauge: 0, superReady: false, quizQueue: [], recentQ: [],
    quizStreak: 0, wipeT: 0, spawnTimer: 0, fadeT: 0,
    in: { mx: 0, my: 0, attackHeld: false, aim: null, pointer: null },
    flags: {}
  };
  M4.hadSave = !!loadSave();

  function save() {
    try {
      M4.save.savedAt = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(M4.save));
    } catch (e) { /* 저장 불가 환경 무시 */ }
  }
  M4.persist = save;
  M4.resetSave = function () {
    M4.save = defaultSave();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    save();
    return M4.save;
  };

  /* ============================================================ 월드 생성 */
  function biomeIdxAtPoint(px, py) {
    const T = D.WORLD.tile;
    const gx = Math.floor(px / T), gy = Math.floor(py / T);
    const n = ((hash2(gx * 7 + 11, gy * 13 + 5) % 1000) / 1000 - 0.5) * 0.09;
    let best = 0, bd = 1;
    for (const k of ['volcano', 'desert', 'frost', 'science', 'heritage', 'library', 'wordcloud', 'skycastle', 'abyss']) {
      const b = D.BIOMES[k];
      const d = Math.hypot((px - b.cx) / b.rx, (py - b.cy) / b.ry) + n;
      if (d < 1 && d < bd) { bd = d; best = BIDX[k]; }
    }
    return best;
  }

  function buildWorld() {
    const W = D.WORLD, POI = D.POI;
    const world = {
      grid: new Uint8Array(W.cols * W.rows),
      props: [], circles: [], rects: [], colGrid: new Map(),
      spawns: { village: [], desert: [], frost: [], volcano: [], science: [], heritage: [], library: [], wordcloud: [], skycastle: [], abyss: [] },
      chests: [], altars: [], pads: [], npcs: [], elites: [], bosses: [], fieldBosses: []
    };
    for (let ty = 0; ty < W.rows; ty++) for (let tx = 0; tx < W.cols; tx++) {
      world.grid[ty * W.cols + tx] = biomeIdxAtPoint((tx + 0.5) * W.tile, (ty + 0.5) * W.tile);
    }

    function indexCol(c) {
      const CELL = 160;
      const x0 = c.w !== undefined ? c.x : c.x - c.r, y0 = c.w !== undefined ? c.y : c.y - c.r;
      const x1 = c.w !== undefined ? c.x + c.w : c.x + c.r, y1 = c.h !== undefined ? c.y + c.h : c.y + c.r;
      for (let cy = Math.floor((y0 - 60) / CELL); cy <= Math.floor((y1 + 60) / CELL); cy++)
        for (let cx = Math.floor((x0 - 60) / CELL); cx <= Math.floor((x1 + 60) / CELL); cx++) {
          const key = cx + ',' + cy;
          let l = world.colGrid.get(key); if (!l) { l = []; world.colGrid.set(key, l); }
          l.push(c);
        }
    }
    function addCircleCol(x, y, r) { const c = { x, y, r }; world.circles.push(c); indexCol(c); return c; }
    function addRectCol(x, y, w, h) { const c = { x, y, w, h }; world.rects.push(c); indexCol(c); return c; }

    POI.walls.forEach(w => addRectCol(w.x, w.y, w.w, w.h));

    /* ---- 특별 지점 회피 구역 ---- */
    const avoid = [];
    const A = (x, y, r) => avoid.push({ x, y, r });
    A(POI.plaza.x, POI.plaza.y, 470);
    A(POI.spring.x, POI.spring.y, 120);
    A(POI.dummy.x, POI.dummy.y, 110);
    A(POI.shopNpc.x + 30, POI.shopNpc.y, 130);
    A(POI.forgeNpc.x + 30, POI.forgeNpc.y, 130);
    POI.pads.forEach(p => A(p.x, p.y, 100));
    POI.chests.forEach(p => A(p.x, p.y, 95));
    POI.altars.forEach(p => A(p.x, p.y, 105));
    POI.elites.forEach(p => A(p.x, p.y, 175));
    POI.bosses.forEach(p => A(p.x, p.y, p.arena + 70));
    (POI.fieldBosses || []).forEach(p => A(p.x, p.y, (p.arena || 160) + 60));
    function inAvoid(x, y, pad) {
      for (let i = 0; i < avoid.length; i++) { const a = avoid[i]; if (Math.hypot(x - a.x, y - a.y) < a.r + (pad || 0)) return true; }
      return false;
    }

    /* ---- 수동 배치 소품 (마을 광장) ---- */
    const addProp = (type, x, y, r, biome, extra) => {
      const p = Object.assign({ type, x, y, r: r || 0, biome: biome || 'village', seed: (hash2(Math.round(x), Math.round(y)) % 1000) / 1000 }, extra || {});
      world.props.push(p);
      if (p.r > 0) addCircleCol(x, y, p.r);
      return p;
    };
    addProp('fountain', POI.fountain.x, POI.fountain.y, 72, 'village');
    addProp('stall', POI.shopNpc.x + 48, POI.shopNpc.y - 6, 42, 'village');
    addProp('forge', POI.forgeNpc.x + 48, POI.forgeNpc.y + 2, 42, 'village');
    addProp('spring', POI.spring.x, POI.spring.y, 46, 'village');
    addProp('scarecrow', POI.dummy.x, POI.dummy.y + 6, 16, 'village');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.39;
      addProp('lamp', POI.plaza.x + Math.cos(a) * 430, POI.plaza.y + Math.sin(a) * 400, 10, 'village');
    }

    /* ---- 랜덤 소품 ---- */
    const plan = {
      village: [['tree', 44], ['bush', 24], ['rock', 12], ['flower', 30]],
      desert: [['palm', 22], ['cactus', 24], ['sandrock', 24], ['pillar', 16], ['obelisk', 6], ['bones', 12]],
      frost: [['pine', 42], ['crystal', 24], ['snowrock', 16], ['ice', 10]],
      volcano: [['obsidian', 26], ['volcanorock', 18], ['lavapool', 10], ['skull', 10]],
      science: [['serverrack', 14], ['hologram', 14], ['beaker', 16], ['teslacoil', 8], ['antenna', 10], ['dataflower', 16]],
      heritage: [['pagoda', 10], ['statue', 12], ['scrollpillar', 14], ['lantern', 16], ['banner', 14], ['oldtree', 12]],
      library: [['bookshelf', 16], ['paperlamp', 14], ['inkwell', 14], ['storytree', 14], ['quill', 8], ['bookstack', 14]],
      wordcloud: [['cloudtower', 12], ['wordballoon', 16], ['hangulblock', 14], ['starflower', 16], ['rainbowarc', 6], ['cloudpuff', 14]],
      skycastle: [['skyobelisk', 14], ['starlamp', 16], ['cloudpillar', 14], ['stargate', 8], ['holystatue', 10], ['starflower', 18]],
      abyss: [['abysspillar', 14], ['voidcrystal', 14], ['doomtorch', 16], ['darkthrone', 8], ['shadowvine', 14], ['runeStone', 14]]
    };
    const remain = {};
    for (const k of BIOME_KEYS) { remain[k] = {}; plan[k].forEach(([t, n]) => remain[k][t] = n); }
    const R = mulberry32(20261229);
    const rnd = (a, b) => a + R() * (b - a);
    for (let tries = 0; tries < 13000; tries++) {
      const x = rnd(120, W.w - 120), y = rnd(120, W.h - 120);
      const bi = world.grid[Math.floor(y / W.tile) * W.cols + Math.floor(x / W.tile)];
      const bk = BIOME_KEYS[bi];
      const opts = plan[bk].filter(([t]) => remain[bk][t] > 0);
      if (!opts.length) continue;
      const type = opts[Math.floor(R() * opts.length)][0];
      const rTable = { tree: 28, bush: 18, rock: 22, flower: 0, palm: 24, cactus: 20, sandrock: 26, pillar: 28, obelisk: 24, bones: 0, pine: 26, crystal: 24, snowrock: 24, ice: 0, obsidian: 26, volcanorock: 24, lavapool: 62, skull: 0, lamp: 10,
        serverrack: 26, hologram: 0, beaker: 18, teslacoil: 24, antenna: 20, dataflower: 0, pagoda: 30, statue: 22, scrollpillar: 26, lantern: 14, banner: 12, oldtree: 24,
        bookshelf: 26, paperlamp: 14, inkwell: 16, storytree: 28, quill: 0, bookstack: 20, cloudtower: 26, wordballoon: 0, hangulblock: 22, starflower: 0, rainbowarc: 0, cloudpuff: 0,
        skyobelisk: 24, starlamp: 12, cloudpillar: 24, stargate: 0, holystatue: 22, abysspillar: 24, voidcrystal: 22, doomtorch: 12, darkthrone: 0, shadowvine: 0, runeStone: 22 };
      const r = rTable[type];
      if (inAvoid(x, y, r + 30)) continue;
      const minD = type === 'lavapool' ? 190 : (r === 0 ? 60 : 112);
      let tooClose = false;
      for (const p of world.props) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < minD + (p.r > 40 || r > 40 ? 40 : 0)) { tooClose = true; break; }
      }
      if (tooClose) continue;
      addProp(type, x, y, r, bk, type === 'lavapool' ? { r: Math.round(rnd(54, 74)) } : null);
      remain[bk][type]--;
    }

    /* ---- 포탈 패드 · 상자 · 제단 · NPC ---- */
    world.pads = POI.pads.map(p => ({ id: p.id, x: p.x, y: p.y, to: p.to, label: p.label, icon: p.icon, color: p.color, charge: 0, cd: 0 }));
    /* v19: 지역 표지판(이정표)과 바이옴 대표 랜드마크 — 지도에 어디로 가는 길인지 또렷하게 */
    world.signposts = [
      { x: 760, y: 1530, biome: 'village', label: '슬라임 마을 광장', icon: '🌿', color: '#4ade80', lv: 'Lv.1~3', enh: '기본 장비' },
      { x: 1870, y: 2440, biome: 'desert', label: '황금 사막 유적', icon: '🏜️', color: '#fbbf24', lv: 'Lv.6~10', enh: '강화 +3~+5' },
      { x: 1870, y: 840, biome: 'frost', label: '서리 크리스탈 숲', icon: '❄️', color: '#38bdf8', lv: 'Lv.10~15', enh: '강화 +5~+8' },
      { x: 3890, y: 1650, biome: 'volcano', label: '용암 마왕의 성', icon: '🌋', color: '#fb7185', lv: 'Lv.16~25', enh: '강화 +8~+12' },
      { x: 5520, y: 860, biome: 'science', label: '별빛 과학 연구소', icon: '🔬', color: '#22d3ee', lv: 'Lv.22~31', enh: '강화 +12~+15' },
      { x: 5520, y: 2360, biome: 'heritage', label: '헤리티지 왕국', icon: '🏛️', color: '#f59e0b', lv: 'Lv.26~36', enh: '강화 +14~+18' },
      { x: 7080, y: 860, biome: 'library', label: '이야기 도서관 숲', icon: '📚', color: '#34d399', lv: 'Lv.30~40', enh: '강화 +16~+20' },
      { x: 7080, y: 2360, biome: 'wordcloud', label: '낱말 구름 성', icon: '☁️', color: '#a78bfa', lv: 'Lv.34~45', enh: '강화 +18~+22' },
      { x: 8150, y: 900, biome: 'skycastle', label: '천공의 별빛 성채', icon: '🏰', color: '#fde047', lv: 'Lv.46~58', enh: '강화 +22~+26' },
      { x: 8150, y: 2840, biome: 'abyss', label: '심연의 어둠 요새', icon: '🕳️', color: '#6366f1', lv: 'Lv.58~74', enh: '강화 +26~+30' }
    ];
    world.landmarks = [
      { kind: 'plaza', biome: 'village', x: 760, y: 1800 },
      { kind: 'oasis', biome: 'desert', x: 2500, y: 2450 },
      { kind: 'frozenLake', biome: 'frost', x: 2500, y: 740 },
      { kind: 'lavaRiver', biome: 'volcano', x: 4480, y: 1650 },
      { kind: 'holoPad', biome: 'science', x: 5820, y: 790 },
      { kind: 'palace', biome: 'heritage', x: 5820, y: 2410 },
      { kind: 'bigBook', biome: 'library', x: 7420, y: 790 },
      { kind: 'letterRing', biome: 'wordcloud', x: 7420, y: 2410 },
      { kind: 'skySpire', biome: 'skycastle', x: 8760, y: 900 },
      { kind: 'darkFortress', biome: 'abyss', x: 8760, y: 2840 }
    ];
    world.chests = POI.chests.map((c, i) => ({ x: c.x, y: c.y, opened: false, cd: 1.5, respawnT: 0, seed: i * 0.37 }));
    world.altars = POI.altars.map((a, i) => ({ x: a.x, y: a.y, biome: a.biome, cd: 0, t: i * 1.3 }));
    world.npcs = [
      { kind: 'shop', x: POI.shopNpc.x, y: POI.shopNpc.y, name: '상인 토토', icon: '🛒', color: '#f59e0b' },
      { kind: 'forge', x: POI.forgeNpc.x, y: POI.forgeNpc.y, name: '대장장이 불꽃', icon: '🔨', color: '#ef4444' }
    ];

    /* ---- 몬스터 스폰 지점 ---- */
    function freeSpot(x, y, r) {
      if (x < 100 || y < 100 || x > W.w - 100 || y > W.h - 100) return false;
      if (inAvoid(x, y, r)) return false;
      for (const p of world.props) {
        if (p.r > 0 && Math.hypot(p.x - x, p.y - y) < p.r + r + 24) return false;
      }
      return true;
    }
    world.spawns.village = [
      { x: 1160, y: 2290 }, { x: 470, y: 2330 }, { x: 1250, y: 1500 }, { x: 300, y: 2440 },
      { x: 1330, y: 1760 }, { x: 980, y: 2460 }
    ];
    for (let i = 0; i < 22; i++) {
      const a = R() * TAU, rr = rnd(600, 1150);
      const x = clamp(POI.plaza.x + Math.cos(a) * rr, 120, 1560), y = clamp(POI.plaza.y + Math.sin(a) * rr, 1000, 2980);
      if (world.grid[Math.floor(y / W.tile) * W.cols + Math.floor(x / W.tile)] === 0 && freeSpot(x, y, 50)) world.spawns.village.push({ x, y });
    }
    /* v20: 바이옴당 20 → 30개 스폰 지점 (18개 안쪽 · 12개 심연 고리 deep) — 밀도·긴장감 상승 */
    const SPAWN_N = 30, DEEP_N = 12;
    for (const key of ['desert', 'frost', 'volcano', 'science', 'heritage', 'library', 'wordcloud', 'skycastle', 'abyss']) {
      const b = D.BIOMES[key];
      let got = 0, deepGot = 0, tries = 0;
      while (got < SPAWN_N && tries < 2200) {
        tries++;
        const wantDeep = got >= (SPAWN_N - DEEP_N) && deepGot < DEEP_N;
        const a = R() * TAU;
        const rr = wantDeep ? (0.58 + R() * 0.28) : Math.sqrt(R()) * 0.56;
        const x = b.cx + Math.cos(a) * rr * b.rx, y = b.cy + Math.sin(a) * rr * b.ry;
        if (x < 120 || y < 120 || x > W.w - 120 || y > W.h - 120) continue;
        if (world.grid[Math.floor(y / W.tile) * W.cols + Math.floor(x / W.tile)] !== BIDX[key]) continue;
        if (!freeSpot(x, y, 50)) continue;
        world.spawns[key].push({ x, y, deep: wantDeep }); got++; if (wantDeep) deepGot++;
      }
      /* 넉넉하게 못 채운 아주 작은 구역은 일반 포인트로 보충 (항상 SPAWN_N 유지) */
      tries = 0;
      while (got < SPAWN_N && tries < 1200) {
        tries++;
        const a = R() * TAU, rr = Math.sqrt(R()) * 0.82;
        const x = b.cx + Math.cos(a) * rr * b.rx, y = b.cy + Math.sin(a) * rr * b.ry;
        if (x < 120 || y < 120 || x > W.w - 120 || y > W.h - 120) continue;
        if (world.grid[Math.floor(y / W.tile) * W.cols + Math.floor(x / W.tile)] !== BIDX[key]) continue;
        if (!freeSpot(x, y, 50)) continue;
        world.spawns[key].push({ x, y, deep: false }); got++;
      }
    }

    world.elites = POI.elites.map(e => ({ def: e, enemy: null, respawnT: 0 }));
    world.bosses = POI.bosses.map(b => ({ def: b, enemy: null, respawnT: 0 }));
    world.fieldBosses = (POI.fieldBosses || []).map(b => ({ def: b, enemy: null, respawnT: 0 }));
    return world;
  }

  /* 바이옴별 발자국/먼지 색 */
  const FOOT_COL = {
    village: ['#e9f7d3', '#bbf7d0', '#a7f3d0'],
    desert: ['#fde68a', '#fcd34d', '#fef3c7'],
    frost: ['#e0f2fe', '#ffffff', '#bae6fd'],
    volcano: ['#fdba74', '#f97316', '#fecaca'],
    science: ['#cffafe', '#a5f3fc', '#67e8f9'],
    heritage: ['#fde2c8', '#fbcfe8', '#fef3c7'],
    library: ['#d1fae5', '#a7f3d0', '#ecfdf5'],
    wordcloud: ['#ede9fe', '#ddd6fe', '#f5f3ff'],
    skycastle: ['#fef9c3', '#fde68a', '#ffffff'],
    abyss: ['#c4b5fd', '#4c1d95', '#1e1b4b']
  };
  /* 속도 스티어링: 목표 속도로 부드럽게 가속/감속 */
  function steerVel(o, tvx, tvy, dt, accel) {
    const k = 1 - Math.exp(-accel * dt);
    o.vx += (tvx - o.vx) * k; o.vy += (tvy - o.vy) * k;
  }
  function footDust(x, y, biomeKey, strong) {
    const bk = biomeKey || M4.regionKey || 'village';
    const cols = FOOT_COL[bk] || FOOT_COL.village;
    if (bk === 'volcano') burst(x, y - 2, { count: strong ? 3 : 1, colors: cols, speed: strong ? 95 : 42, life: 0.45, size: strong ? 5 : 3.6, grav: -75, shape: 'dot' });
    else if (bk === 'frost') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 110 : 46, life: 0.42, size: strong ? 5 : 3.6, grav: 28, shape: 'star' });
    else if (bk === 'desert') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 100 : 46, life: 0.42, size: strong ? 6 : 4, grav: 18, shape: 'dot' });
    else if (bk === 'science') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 100 : 44, life: 0.42, size: strong ? 5 : 3.6, grav: -30, shape: 'star' });
    else if (bk === 'heritage') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 95 : 42, life: 0.42, size: strong ? 5 : 3.6, grav: 12, shape: 'dot' });
    else if (bk === 'library') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 95 : 44, life: 0.44, size: strong ? 5 : 3.6, grav: -22, shape: 'star' });
    else if (bk === 'wordcloud') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 95 : 44, life: 0.46, size: strong ? 5 : 3.6, grav: -30, shape: 'dot' });
    else if (bk === 'skycastle') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 100 : 46, life: 0.5, size: strong ? 5 : 3.6, grav: -40, shape: 'star' });
    else if (bk === 'abyss') burst(x, y - 2, { count: strong ? 4 : 1, colors: cols, speed: strong ? 100 : 46, life: 0.5, size: strong ? 5 : 3.6, grav: -50, shape: 'dot' });
    else burst(x, y - 2, { count: strong ? 3 : 1, colors: cols, speed: strong ? 80 : 36, life: 0.32, size: strong ? 5 : 3.6, grav: 8, shape: 'dot' });
  }

  function resolveCircle(world, e) {
    const CELL = 160;
    const cx = Math.floor(e.x / CELL), cy = Math.floor(e.y / CELL);
    for (let gy = cy - 1; gy <= cy + 1; gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) {
      const list = world.colGrid.get(gx + ',' + gy); if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.w !== undefined) {
          const nx = clamp(e.x, c.x, c.x + c.w), ny = clamp(e.y, c.y, c.y + c.h);
          const dx = e.x - nx, dy = e.y - ny, d2 = dx * dx + dy * dy;
          if (d2 < e.r * e.r) {
            if (d2 > 0.0001) { const d = Math.sqrt(d2); const push = e.r - d; e.x += dx / d * push; e.y += dy / d * push; }
            else {
              const dl = e.x - c.x, dr = c.x + c.w - e.x, dt = e.y - c.y, db = c.y + c.h - e.y;
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) e.x = c.x - e.r; else if (m === dr) e.x = c.x + c.w + e.r; else if (m === dt) e.y = c.y - e.r; else e.y = c.y + c.h + e.r;
            }
          }
        } else {
          const dx = e.x - c.x, dy = e.y - c.y, rr = e.r + c.r, d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 > 0.0001) { const d = Math.sqrt(d2); const push = rr - d; e.x += dx / d * push; e.y += dy / d * push; }
        }
      }
    }
    e.x = clamp(e.x, e.r, D.WORLD.w - e.r); e.y = clamp(e.y, e.r, D.WORLD.h - e.r);
  }

  /* ============================================================ 파티 · 스탯 */
  function computeStatsFor(prof, eq, lvl) {
    prof = prof || M4.save.profiles[0];
    const cls = D.CLASSES[prof.cls] || D.CLASSES.knight;
    eq = eq || M4.save.equipped || {};
    const agg = { atk: 0, hp: 0, def: 0, spd: 0, crit: 0, magnet: 0, dashCd: 0, critDmg: 0, fire: 0, chain: 0, lifesteal: 0, thorns: 0, bossDmg: 0, atkSpd: 0, cdr: 0, xpBonus: 0, coinBonus: 0 };
    for (const cat of D.EQUIP_KEYS) {
      const it = (D.EQUIPMENT[cat] || []).find(x => x.id === eq[cat]);
      if (it && it.stats) for (const k in it.stats) agg[k] = (agg[k] || 0) + it.stats[k];
    }
    /* 강화(+N) 보너스 — 착용 중인 장비에만 적용 */
    const enh = M4.save.enh || {};
    const enhBonus = { atk: 0, hp: 0, def: 0, spd: 0, crit: 0, magnet: 0 };
    for (const cat of D.EQUIP_KEYS) {
      const lv = Math.max(0, Math.min((D.ENHANCE && D.ENHANCE.max) || 30, Number(enh[cat]) || 0));
      if (!lv) continue;
      const per = (D.ENHANCE && D.ENHANCE.per && D.ENHANCE.per[cat]) || {};
      for (const k in per) enhBonus[k] += per[k] * lv;
    }
    /* 스탠 포인트 투자 보너스 */
    const al = M4.save.alloc || {};
    const S = D.STATS || {};
    const alAtk = (Number(al.atk) || 0) * (S.atk || 1.5);
    const alHp = (Number(al.hp) || 0) * (S.hp || 12);
    const alSpd = (Number(al.spd) || 0) * (S.spd || 5);
    const alCrit = (Number(al.luck) || 0) * (S.crit || 0.006);
    /* 착용 펫 보너스 (자석·속도·코인·경험치·크리티컬) — 펫 능력치가 실제 스탯에 반영 */
    let petMagnet = 0, petSpdAdd = 0, petCoinPct = 0, petXpPct = 0, petCritAdd = 0;
    try {
      const petIt = (D.COSMETICS.pet || []).find(x => x.id === eq.pet);
      if (petIt && petIt.ability && petIt.id !== 'p0') {
        const P = D.PET_LV;
        const plv = Math.max(1, Math.min((P && P.max) || 20, Number((M4.save.petLv || {})[petIt.id]) || 1));
        const evo = P.evoMult ? P.evoMult(plv) : (plv >= 10 ? 1.35 : plv >= 5 ? 1.15 : 1);
        if (petIt.ability === 'magnet') petMagnet = Math.round(P.magnetPer * plv * evo);
        else if (petIt.ability === 'speed') petSpdAdd = Math.round(cls.spd * P.spdPctPer * plv * evo);
        else if (petIt.ability === 'coin' || petIt.ability === 'quiz') petCoinPct = P.coinPctPer * plv * evo;
        else if (petIt.ability === 'xp') petXpPct = P.xpPctPer * plv * evo;
        else if (petIt.ability === 'crit') petCritAdd = P.critPer * plv * evo;
      }
    } catch (e) { }
    lvl = Math.max(1, Number(lvl) || 1);
    return {
      maxHp: Math.round(cls.hp + (lvl - 1) * 20 + agg.hp + enhBonus.hp + alHp),
      atk: Math.round((cls.atk + (lvl - 1) * 2.4 + agg.atk + enhBonus.atk + alAtk) * 10) / 10,
      spd: Math.min(460, cls.spd + agg.spd + enhBonus.spd + alSpd + petSpdAdd),
      crit: Math.min(0.9, cls.crit + agg.crit + enhBonus.crit + alCrit + petCritAdd),
      def: Math.min(0.6, agg.def + enhBonus.def),
      magnet: 135 + agg.magnet + enhBonus.magnet + petMagnet,
      dashCd: 2.2 * (1 - Math.min(0.5, agg.dashCd)),
      range: cls.range, atkCd: cls.atkCd,
      coinMul: 1 + (Number(al.luck) || 0) * (S.coin || 0.02) + petCoinPct + agg.coinBonus,
      /* v18 장비 특수효과 (전투에 실제 반영) */
      critDmg: 1.85 + agg.critDmg,
      fire: agg.fire, chain: agg.chain,
      lifesteal: Math.min(0.15, agg.lifesteal),
      thorns: Math.min(0.6, agg.thorns),
      bossDmg: agg.bossDmg,
      atkSpd: Math.min(0.6, agg.atkSpd),
      cdr: Math.min(0.45, agg.cdr),
      xpBonus: agg.xpBonus + petXpPct
    };
  }
  function computeStats(slot) {
    return computeStatsFor(M4.save.profiles[slot] || M4.save.profiles[0], M4.save.equipped, M4.save.level);
  }
  function refreshStats(heal) {
    M4.heroes.forEach(h => {
      if (!h || h.noAutoStats) return;
      if (!h.remote) h.level = M4.save.level;
      h.enh = Object.assign({}, M4.save.enh || {});
      const st = computeStats(h.slot);
      const oldMax = h.maxHp;
      h.st = st; h.maxHp = st.maxHp;
      if (heal) h.hp = h.maxHp;
      else h.hp = Math.min(h.maxHp, h.hp + Math.max(0, st.maxHp - oldMax));
    });
  }
  M4.computeStats = computeStats;
  M4.computeStatsFor = computeStatsFor;
  M4.refreshStats = refreshStats;

  function makeHero(i, prof) {
    const cls = D.CLASSES[prof.cls] || D.CLASSES.knight;
    return {
      slot: i, name: prof.name || ['지우', '민준', '서연'][i], cls: cls.id, clsDef: cls,
      x: D.START.x + (i === 0 ? 0 : i === 1 ? -72 : 72), y: D.START.y + (i === 0 ? 0 : 44), r: 20, face: -Math.PI / 2, moving: false,
      walkT: 0, stepT: 0, petT: rand() * 6, hp: 100, maxHp: 100, alive: true, downT: 0,
      atkCd: 0, atkAnim: 0, atkDur: 0.24, atkDir: 0, dashCd: 0, dashT: 0, dashVx: 0, dashVy: 0,
      vx: 0, vy: 0,
      iframe: 0, flash: 0, skillCd: [0, 0], st: null, combo: 0, comboT: 0, after: [], gauge: 0,
      remote: false, takeover: false, eq: null, noAutoStats: false, cid: null, level: 1
    };
  }
  M4.makeHero = makeHero;

  /* ============================================================ 파티클 · 텍스트 · 이펙트 */
  function netFx(o) {
    if (global.M4Net && global.M4Net.isHostGame && global.M4Net.isHostGame()) global.M4Net.pushFx(o);
  }
  function addText(x, y, text, color, size, crit) {
    if (M4.texts.length > 70) M4.texts.shift();
    M4.texts.push({ x, y, text: String(text), color: color || '#fff', size: size || 20, crit: !!crit, t: 0, dur: crit ? 0.95 : 0.8, vy: crit ? -60 : -46, vx: (rand() - 0.5) * 26 });
    netFx({ e: 't', x: Math.round(x), y: Math.round(y), tx: String(text), c: color || '#fff', z: size || 20, cr: crit ? 1 : 0 });
  }
  function burst(x, y, o) {
    o = o || {};
    const n = o.count || 8, cols = o.colors || ['#fff', '#fde047'];
    for (let i = 0; i < n; i++) {
      if (M4.particles.length > 420) break;
      const a = o.ang !== undefined ? o.ang + (rand() - 0.5) * (o.spread || 0.9) : rand() * TAU;
      const sp = (o.speed || 200) * (0.4 + rand() * 0.8);
      M4.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (o.life || 0.5) * (0.7 + rand() * 0.6), size: (o.size || 5) * (0.6 + rand() * 0.8), color: cols[Math.floor(rand() * cols.length)], grav: o.grav === undefined ? 260 : o.grav, shape: o.shape || (rand() < 0.4 ? 'sq' : 'dot') });
    }
    netFx({ e: 'b', x: Math.round(x), y: Math.round(y), o: n ? { count: n, colors: o.colors || null, speed: o.speed || null, life: o.life || null, size: o.size || null, grav: o.grav === undefined ? null : o.grav, ang: o.ang === undefined ? null : o.ang, spread: o.spread === undefined ? null : o.spread, shape: o.shape || null } : null });
  }
  function addEffect(e) {
    e.t = 0; M4.effects.push(e);
    if (e.kind !== 'slash' && e.kind !== 'muzzle') netFx({ e: 'f', f: e });
    else {
      /* 슬래시/머즐은 발사한 본인 화면에서 이미 즉시 그렸으므로 좌표로 중복 필터 */
      netFx({ e: 'f', f: e });
    }
    return e;
  }
  function netBanner(txt, color) {
    if (global.M4UI) M4UI.banner(txt, color);
    netFx({ e: 'bn', tx: txt, c: color || null });
  }
  function netToast(txt) {
    if (global.M4UI) M4UI.toast(txt);
    netFx({ e: 'ts', tx: txt });
  }
  M4.addText = addText; M4.burst = burst; M4.addEffect = addEffect;
  M4.netBanner = netBanner; M4.netToast = netToast;
  M4.netFx = netFx;

  /* ============================================================ 버프 */
  function addBuff(name, type, mult, dur, icon, color) {
    const ex = M4.buffs.find(b => b.type === type && b.name === name);
    if (ex) { ex.t = Math.max(ex.t, dur); } else M4.buffs.push({ name, type, mult: mult || 1, t: dur, dur, icon: icon || '✨', color: color || '#fde047' });
    addText(M4.heroes[M4.active].x, M4.heroes[M4.active].y - 96, icon + ' ' + name, color || '#fde047', 22);
  }
  function buffMult(type) { let m = 1; for (const b of M4.buffs) if (b.type === type) m *= b.mult; return m; }
  function buffAdd(type) { let a = 0; for (const b of M4.buffs) if (b.type === type) a += b.mult; return a; }
  function hasBuff(type) { return M4.buffs.some(b => b.type === type); }
  function updateBuffs(dt) {
    for (let i = M4.buffs.length - 1; i >= 0; i--) { M4.buffs[i].t -= dt; if (M4.buffs[i].t <= 0) M4.buffs.splice(i, 1); }
  }
  M4.addBuff = addBuff;

  /* ============================================================ 퀴즈 */
  function gaugeAdd(n, slot) {
    const hero = slot !== undefined && slot !== null ? M4.heroes[slot] : null;
    const isLocalHero = !hero || !hero.remote;
    if (isLocalHero) {
      if (M4.superReady || M4.quizGauge >= 100) return;
      M4.quizGauge = Math.min(100, M4.quizGauge + n);
      if (M4.quizGauge >= 100) {
        /* 갑자기 팝업을 띄우지 않고, 반짝이는 도전 버튼을 활성화만 해 둔다 (R 또는 버튼 클릭) */
        M4.quizGauge = 100; M4.superReady = true;
        netBanner('⚡ 슈퍼 퀴즈 준비 완료! R 키·버튼으로 도전!', '#fde047');
        Snd.play('quiz');
        if (global.M4UI && M4UI.updateSuperBtn) M4UI.updateSuperBtn();
      }
    } else {
      /* 멀티: 게스트 몫의 게이지는 호스트가 쌓고, 가득 차면 준비 완료만 알린다 */
      hero.gauge = Math.min(100, (hero.gauge || 0) + n);
    }
  }
  M4.triggerSuperQuiz = function () {
    if (!M4.superReady) return false;
    /* 문제가 밀려 있을 때는 게이지를 소모하지 않고 잠시 기다려요 (도전 기회 유실 방지) */
    if (M4.quizQueue.length >= 2) { if (global.M4UI) M4UI.toast('문제가 밀려 있어요 — 잠시 후 다시 도전!'); return false; }
    M4.superReady = false; M4.quizGauge = 0;
    queueQuiz('super', {});
    Snd.play('ui');
    if (global.M4UI && M4UI.updateSuperBtn) M4UI.updateSuperBtn();
    return true;
  };
  function queueQuiz(trigger, ctx) {
    if (M4.quizQueue.length >= 2) { if (ctx && ctx.enemy) ctx.enemy.shieldQuizCd = 5; return false; }
    if (ctx && ctx.enemy) ctx.enemy.shieldQuizCd = Math.max(ctx.enemy.shieldQuizCd, 6);
    M4.quizQueue.push(Object.assign({ trigger }, ctx || {}));
    Snd.play('quiz');
    return true;
  }
  function requestShieldQuiz(e, slot) {
    if (e.shieldQuizCd > 0 || e.shieldQuizPending) return;
    e.shieldQuizPending = true;
    e.shieldQuizCd = 6;
    const hero = slot !== undefined && slot !== null ? M4.heroes[slot] : null;
    let sent = false;
    if (hero && hero.remote && hero.cid && global.M4Net) {
      /* 친구 화면에 퀴즈가 뜨도록 전송. 그 친구가 방에 없으면(연결 끊김) 방장 화면에서 직접 풀어요 */
      sent = !!global.M4Net.sendQuizTo(hero.cid, { tr: 'shield', eu: e.uid });
    }
    if (!sent && !queueQuiz('shield', { enemy: e })) {
      /* 줄이 밀려 이번 요청을 못 넣었으면 대기 표시를 풀어 둠 (안 풀면 방어막 몬스터가 영구 무적) */
      e.shieldQuizPending = false; e.shieldQuizCd = 1.0;
    }
  }
  M4.queueQuiz = queueQuiz; M4.gaugeAdd = gaugeAdd;

  function unitsForFilter(filter) {
    if (!filter || filter === 'all') return Q.UNITS;
    if (filter === 'math' || filter === 'social' || filter === 'science' || filter === 'korean') {
      const list = Q.UNITS.filter(u => ((u.subject || 'math') === filter));
      return list.length ? list : Q.UNITS;
    }
    const one = Q.UNITS.filter(u => u.id === filter);
    return one.length ? one : Q.UNITS;
  }
  /* v19: 문제 셔플 백(덱) — 과목/단원 범위마다 문항 id를 한 번씩 섞어 뽑고,
     다 뽑을 때까지 같은 문제가 다시 나오지 않아요. 백은 세이브에 저장돼 새로고침해도 이어져요. */
  function buildQuestionBag(pool) {
    const bag = [];
    for (const u of pool) {
      const qs = (u && u.questions) || [];
      for (let i = 0; i < qs.length; i++) if (qs[i] && qs[i].id) bag.push(qs[i].id);
    }
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
    return bag;
  }
  function pickQuestion() {
    const filter = M4.save.unitFilter || 'all';
    let pool = unitsForFilter(filter);
    if (!pool.length) pool = Q.UNITS;
    const key = filter || 'all';
    let st = M4.save.qBag;
    if (!st || st.key !== key || !Array.isArray(st.bag)) st = M4.save.qBag = { key, bag: [], last: [] };
    if (!Array.isArray(st.last)) st.last = [];
    let bag = st.bag.filter(id => { const q = Q.Q_MAP[id]; if (!q) return false; const u = Q.UNIT_MAP[q.unit]; return !!(u && pool.indexOf(u) >= 0); });
    /* 동적 생성기는 id가 매번 달라 반복이 없으므로 22% 확률로 섞어 출제 (v19: 단원별 변형 생성기까지 합쳐 고름) */
    const genUnits = pool.filter(u => Q.GENERATORS && Q.GENERATORS[u.id]);
    let qd = null;
    if (genUnits.length && rand() < 0.22) {
      const u = genUnits[Math.floor(rand() * genUnits.length)];
      const gList = [Q.GENERATORS[u.id]].concat((Q.GENERATORS_V19 && Q.GENERATORS_V19[u.id]) || []);
      const g = gList[Math.floor(rand() * gList.length)](Math.random);
      qd = Object.assign({}, g, { id: 'gen-' + u.id + '-' + Math.floor(rand() * 1e9), unit: u.id });
    }
    if (!qd) {
      if (!bag.length) {
        bag = buildQuestionBag(pool);
        /* 백이 새로 시작될 때 직전에 본 문제가 맨 뒤에 몰리지 않게 섞어 경계 반복을 막아요 */
        if (st.last.length && bag.length > st.last.length + 1) {
          const lastSet = new Set(st.last);
          for (let i = 0; i < Math.min(40, bag.length); i++) {
            if (lastSet.has(bag[i])) {
              const j = Math.min(bag.length - 1, i + 1 + Math.floor(rand() * Math.max(1, bag.length - i - 1)));
              const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
            }
          }
        }
      }
      const id = bag.pop();
      const base = Q.Q_MAP[id] || { id, text: '', type: 'choice', choices: ['', '', ''], answer: 0 };
      qd = Object.assign({}, base, { unit: base.unit || 'u11' });
      st.last.push(id); if (st.last.length > 16) st.last.shift();
    }
    st.bag = bag;
    M4.recentQ.push(qd.id); if (M4.recentQ.length > 12) M4.recentQ.shift();
    return qd;
  }
  M4.nextQuizQuestion = pickQuestion;

  /* ============================================================ 전투 공통 */
  function rollDamage(hero, mult) {
    const st = hero.st;
    const atk = st.atk * buffMult('atk');
    let dmg = atk * mult * (0.92 + rand() * 0.16);
    const crit = rand() < Math.min(0.9, st.crit + buffAdd('crit'));
    if (crit) dmg *= (st.critDmg || 1.85);
    return { dmg: Math.max(1, Math.round(dmg)), crit };
  }

  /* v18: 처치 경험치 — 몹 레벨과 내 레벨 차이 보정 (높은 몹 +최대 45% · 너무 낮은 몹은 서서히 감소) */
  function xpForKill(e) {
    const base = e.xp !== undefined ? e.xp : ((e.def && e.def.xp) || 0);
    if (!base) return 0;
    const diff = (e.lv || 1) - (M4.save.level || 1);
    let k = 1;
    if (diff >= 0) k = 1 + Math.min(0.45, diff * 0.05);
    else if (diff <= -2) k = Math.max(0.25, 1 + diff * 0.15);
    return Math.max(1, Math.round(base * k));
  }
  M4.xpForKill = xpForKill;

  function killEnemy(e, slot) {
    if (e.dead) return;
    if (e.passive) { e.hp = e.maxHp; return; }
    e.dead = true; e.hp = 0;
    const def = e.def;
    addEffect({ kind: 'pop', x: e.x, y: e.y - e.r * 0.5, r: e.r, color: def.color, dur: e.boss ? 0.6 : 0.35 });
    addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * (e.boss ? 3.2 : 1.7), color: def.color, dur: e.boss ? 0.55 : 0.3, crit: e.boss || e.elite ? 1 : 0 });
    /* 잔여 소멸 연출: 부드럽게 피어오르는 연기 + 충격 링 */
    addEffect({ kind: 'smoke', x: e.x, y: e.y - e.r * 0.4, r: e.r, color: def.color, dur: e.boss ? 0.95 : e.elite ? 0.7 : 0.5, seed: rand() });
    addEffect({ kind: 'ring', x: e.x, y: e.y - 6, r0: e.r * 0.4, r1: e.r * (e.boss ? 4.2 : e.elite ? 3 : 2.1), color: def.color, dur: e.boss ? 0.6 : 0.34 });
    burst(e.x, e.y - e.r * 0.6, { count: e.boss ? 90 : e.elite ? 36 : 14, colors: e.boss ? ['#fde047', '#fb923c', '#f43f5e', '#ffffff', '#c084fc'] : [def.color, '#ffffff', '#fde047'], speed: e.boss ? 520 : e.elite ? 360 : 250, life: e.boss ? 1.4 : 0.55, size: e.boss ? 8 : 6, grav: e.boss ? 120 : 300 });
    burst(e.x, e.y - e.r * 0.5, { count: e.boss ? 30 : e.elite ? 14 : 7, colors: [def.color, '#ffffff'], speed: 150, life: 0.85, size: 5, grav: -110, shape: 'star' });
    if (e.boss) {
      /* 보스 처치: 대형 폭발 + 폭죽 샤워 */
      addEffect({ kind: 'boom', x: e.x, y: e.y - e.r * 0.5, r: e.r * 3.4, color: '#fde047', dur: 0.6 });
      addEffect({ kind: 'ring', x: e.x, y: e.y - 8, r0: 30, r1: 520, color: '#fde047', dur: 0.8 });
      addEffect({ kind: 'ring', x: e.x, y: e.y - 8, r0: 20, r1: 360, color: '#fb923c', dur: 0.6 });
      for (let i = 0; i < 7; i++) addEffect({ kind: 'firework', x: e.x + (rand() - 0.5) * 420, y: e.y - 60 - rand() * 220, color: ['#fde047', '#fb7185', '#38bdf8', '#a3e635', '#c084fc', '#fb923c'][i % 6], dur: 1.1 + i * 0.12, seed: rand() });
    } else if (e.elite) {
      addEffect({ kind: 'ring', x: e.x, y: e.y - 8, r0: 16, r1: 240, color: '#c084fc', dur: 0.5 });
    }
    Snd.play('ko');
    const stats = M4.save.stats;
    if (!M4.netRole || M4.netRole === 'host') { stats.monsters++; }
    gaugeAdd(e.boss ? 12 : e.elite ? 9 : 3.5, slot);
    M4.cam.shake = Math.max(M4.cam.shake, e.boss ? 16 : e.elite ? 9 : 3);

    if (e.boss) {
      if (!M4.netRole || M4.netRole === 'host') stats.bosses++;
      netBanner('🏆 ' + e.name + ' 격파!!', '#fde047');
      Snd.play('levelup');
      /* v19 보상 밸런스: 보스 코인·보석·별조각 -35~50% (정수만) */
      const bossCoin = Math.max(1, Math.round((e.coin !== undefined ? e.coin : def.coin) * 0.72));
      const bossGem = Math.max(1, Math.round((def.gem || 0) * ((D.DIFF && D.DIFF.gem) || 0.6)));
      const bossShards = e.lv >= 30 ? 8 : 5;
      M4.grantCoins(bossCoin); M4.grantGems(bossGem); M4.grantShards(bossShards);
      addText(e.x, e.y - e.r - 40, '+' + bossCoin + '🪙  +' + bossGem + '💎  +⭐', '#fde047', 28);
      addXp(xpForKill(e));
      for (let i = 0; i < 6; i++) spawnDrop('coin', e.x + (rand() - 0.5) * 120, e.y + (rand() - 0.5) * 80, Math.max(1, Math.round(bossCoin * 0.06)));
      for (let i = 0; i < 2; i++) spawnDrop('heart', e.x + (rand() - 0.5) * 100, e.y + (rand() - 0.5) * 60, 1);
      /* v18: 보스는 장비 보물상자를 확정 드롭 (고급일수록 보장 등급↑) */
      spawnDrop('gear', e.x - 30, e.y + 20, e.lv || 1);
      spawnDrop('gear', e.x + 34, e.y + 20, e.lv || 1);
      const bState = M4.world.bosses.find(b => b.enemy === e); if (bState) { bState.enemy = null; bState.respawnT = 150; }
      const fbState = (M4.world.fieldBosses || []).find(b => b.enemy === e); if (fbState) { fbState.enemy = null; fbState.respawnT = 180; }
      if (M4.boss === e) M4.boss = null;
      save();
      return;
    }
    if (e.elite) {
      if (!M4.netRole || M4.netRole === 'host') stats.elites++;
      const elCoin = Math.max(1, Math.round((e.coin !== undefined ? e.coin : def.coin) * 0.72));
      const elGem = Math.max(1, Math.round((def.gem || 0) * ((D.DIFF && D.DIFF.gem) || 0.6)));
      const elShards = e.named ? 3 : 2;
      M4.grantCoins(elCoin); M4.grantGems(elGem); M4.grantShards(elShards);
      addText(e.x, e.y - e.r - 36, '+' + elCoin + '🪙  +' + elGem + '💎  +⭐', '#fde047', 24);
      Snd.play('gem');
      netBanner('⭐ 엘리트 ' + e.name + ' 격파!', '#c084fc');
      addXp(xpForKill(e));
      for (let i = 0; i < 3; i++) spawnDrop('coin', e.x + (rand() - 0.5) * 60, e.y + (rand() - 0.5) * 40, Math.max(1, Math.round(elCoin * 0.04)));
      spawnDrop('heart', e.x, e.y, 1);
      spawnDrop('gear', e.x, e.y + 18, e.lv || 1);
      if (e.named) spawnDrop('gear', e.x + 30, e.y + 10, e.lv || 1);
      const s = M4.world.elites.find(x => x.enemy === e); if (s) { s.enemy = null; s.respawnT = 80; }
      save();
      return;
    }
    /* 일반 몬스터: 드롭 */
    const coinMul = (M4.heroes[M4.active] && M4.heroes[M4.active].st && M4.heroes[M4.active].st.coinMul) || 1;
    const killer = M4.heroes[slot] || M4.heroes[M4.active];
    const dropMul = (killer && killer.st && killer.st.coinMul) || 1;
    const monCoin = e.coin !== undefined ? e.coin : def.coin;
    const orbs = 1 + (rand() < 0.35 ? 1 : 0);
    const totalXp = xpForKill(e);
    for (let i = 0; i < orbs; i++) spawnDrop('xp', e.x, e.y, Math.max(1, Math.round(totalXp / orbs)));
    const coins = 1 + (rand() < 0.4 ? 1 : 0);
    for (let i = 0; i < coins; i++) spawnDrop('coin', e.x, e.y, Math.max(1, Math.round(monCoin / coins * 0.8 * dropMul)));
    if (rand() < def.gem * ((D.DIFF && D.DIFF.gem) || 0.6)) spawnDrop('gem', e.x, e.y, 1);
    if (rand() < 0.05) spawnDrop('heart', e.x, e.y, 1);
    if (rand() < 0.08) spawnDrop('mana', e.x, e.y, 12);
    /* v19: 고레벨 몬스터는 장비 보물상자를 낮은 확률로 드롭 */
    const gearChance = (e.lv >= 30 ? 0.045 : e.lv >= 18 ? 0.028 : 0.012);
    if (e.lv >= 8 && rand() < gearChance) spawnDrop('gear', e.x, e.y, e.lv || 1);
  }

  function hitEnemy(e, dmg, crit, opts) {
    if (!e || e.dead) return 0;
    if (M4.netRole === 'guest') return 0;   /* 게스트 화면은 호스트 판정만 미러링 */
    opts = opts || {};
    const slot = opts.slot !== undefined ? opts.slot : M4.active;
    if (e.passive) {
      addText(e.x + (rand() - 0.5) * 24, e.y - 74, String(Math.round(dmg)), crit ? '#fde047' : '#ffffff', crit ? 26 : 20, crit);
      burst(e.x, e.y - 40, { count: crit ? 9 : 4, colors: ['#fde047', '#ffffff', '#fbbf24'], speed: 190, life: 0.3, size: 4 });
      addEffect({ kind: 'impact', x: e.x, y: e.y - 44, r: crit ? 52 : 34, color: '#fde047', dur: 0.22, crit: crit ? 1 : 0 });
      Snd.play(crit ? 'crit' : 'hit');
      gaugeAdd(dmg * 0.03, slot);
      return 0;
    }
    if (e.invulnT > 0) { addText(e.x, e.y - e.r - 30, '무적!', '#93c5fd', 17); return 0; }
    if (e.shielded) {
      addText(e.x + (rand() - 0.5) * 20, e.y - e.r - 34, '🛡 방어막!', '#93c5fd', 18);
      addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.8, r: e.r * 1.3, color: '#93c5fd', dur: 0.26 });
      burst(e.x, e.y - e.r * 0.6, { count: 5, colors: ['#93c5fd', '#e0f2fe'], speed: 220, life: 0.3, size: 5 });
      Snd.play('shield');
      if (e.shieldQuizCd <= 0) requestShieldQuiz(e, slot);
      return 0;
    }
    const attacker = M4.heroes[slot];
    const stx = attacker && attacker.st;
    /* v18 장비 특수효과: 보스·엘리트 추가 피해 */
    if (stx && stx.bossDmg > 0 && (e.boss || e.elite || e.named)) dmg = Math.round(dmg * (1 + stx.bossDmg));
    e.hp -= dmg; e.flash = 0.14; e.aggroed = true;
    if (!e.boss || !e.target) e.target = (attacker && attacker.alive ? attacker : M4.heroes[M4.active]) || null;
    addText(e.x + (rand() - 0.5) * 26, e.y - e.r - 18, (crit ? 'CRIT! ' : '') + Math.round(dmg), crit ? '#ffe066' : '#ffffff', crit ? 31 : 21, crit);
    addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.62, r: e.r * (crit ? 2.3 : 1.45), color: crit ? '#ffe066' : '#ffffff', dur: crit ? 0.3 : 0.22, crit: crit ? 1 : 0 });
    if (crit) {
      addEffect({ kind: 'crit', x: e.x, y: e.y - e.r * 0.62, r: e.r * 2.1, dur: 0.34 });
      M4.hitstop = Math.max(M4.hitstop, 0.045);
      M4.cam.shake = Math.max(M4.cam.shake, 6);
    }
    burst(e.x, e.y - e.r * 0.7, { count: crit ? 16 : 6, colors: crit ? ['#ffe066', '#fde047', '#fb923c', '#ffffff'] : ['#ffffff', '#fde047', '#fca5a5', e.def.color], speed: crit ? 420 : 240, life: crit ? 0.5 : 0.34, size: crit ? 7 : 5, grav: crit ? 90 : 260, shape: crit ? 'star' : null });
    Snd.play(crit ? 'crit' : 'hit');
    gaugeAdd(Math.min(16, dmg * 0.035), slot);
    /* v18 장비 특수효과: 화염 추가타 · 번개 연쇄 · 흡혈 (실제 전투에 반영) */
    if (stx && !e.passive) {
      if (stx.fire > 0 && e.hp > 0) {
        const fd = Math.max(1, Math.round(dmg * stx.fire));
        e.hp -= fd;
        addText(e.x + (rand() - 0.5) * 34, e.y - e.r - 44, '🔥' + fd, '#fb923c', 18, false);
        burst(e.x, e.y - e.r * 0.6, { count: 5, colors: ['#fb923c', '#fde047', '#ffedd5'], speed: 260, life: 0.34, size: 5, shape: 'star' });
      }
      if (stx.chain > 0 && e.hp > 0 && M4.time >= (attacker.chainAt || 0)) {
        attacker.chainAt = M4.time + 0.45;
        let target2 = null, bd2 = 260;
        for (const o of M4.enemies) { if (o === e || o.dead || o.passive) continue; const dd = Math.hypot(o.x - e.x, o.y - e.y); if (dd < bd2) { bd2 = dd; target2 = o; } }
        if (target2) {
          const cd2 = Math.max(1, Math.round(dmg * stx.chain));
          addEffect({ kind: 'lightning', x1: e.x, y1: e.y - e.r * 0.6, x2: target2.x, y2: target2.y - target2.r * 0.6, color: '#fde047', dur: 0.28, seed: rand(), bolt: 1 });
          hitEnemy(target2, cd2, false, { slot });
          addText(target2.x, target2.y - target2.r - 24, '⚡' + cd2, '#fde047', 17, false);
        }
      }
      if (stx.lifesteal > 0 && attacker && attacker.alive && attacker.hp < attacker.maxHp) {
        const hl = Math.max(1, Math.round(dmg * stx.lifesteal));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + hl);
      }
    }
    if (e.boss && e.phaseIdx + 1 < e.def.phases.length && e.hp <= e.maxHp * e.def.phases[e.phaseIdx + 1]) {
      triggerBossPhase(e, slot);
      return dmg;
    }
    if (e.hp <= 0) killEnemy(e, slot);
    return dmg;
  }

  function triggerBossPhase(e, slot) {
    e.phaseIdx++;
    e.hp = Math.max(1, Math.ceil(e.maxHp * e.def.phases[e.phaseIdx]));
    e.shielded = true; e.invulnT = 1.0; e.shieldQuizCd = 0; e.stun = 1.0; e.windupT = 0;
    e.specialCd = Math.min(e.specialCd, 1.4);
    const hero = (slot !== undefined && slot !== null) ? M4.heroes[slot] : null;
    const sent = (hero && hero.remote && hero.cid && global.M4Net) ? !!global.M4Net.sendQuizTo(hero.cid, { tr: 'shield', eu: e.uid, bp: 1 }) : false;
    if (!sent) queueQuiz('shield', { enemy: e, bossPhase: true });
    netBanner('🛡️ ' + e.name + ' 방어막 등장! 문제를 맞혀 브레이크!', '#38bdf8');
    Snd.play('boss');
    addEffect({ kind: 'ring', x: e.x, y: e.y - e.r * 0.5, r0: 20, r1: e.r * 2.4, color: '#38bdf8', dur: 0.5 });
    burst(e.x, e.y - e.r * 0.5, { count: 26, colors: ['#38bdf8', '#e0f2fe', '#ffffff'], speed: 360, life: 0.6, size: 6 });
    M4.cam.shake = Math.max(M4.cam.shake, 10);
  }

  function breakShield(e, mult, slot) {
    if (!e || e.dead) return;
    e.shielded = false; e.shieldQuizCd = 0; e.shieldQuizPending = false;
    e.stun = Math.max(e.stun, 2.2); e.invulnT = 0; e.flash = 0.3;
    addEffect({ kind: 'ring', x: e.x, y: e.y - e.r * 0.5, r0: e.r * 0.4, r1: e.r * 2.8, color: '#fde047', dur: 0.5 });
    addEffect({ kind: 'shieldBreak', x: e.x, y: e.y - e.r * 0.8, r: e.r * 1.8, dur: 0.55 });
    burst(e.x, e.y - e.r * 0.5, { count: 34, colors: ['#38bdf8', '#fde047', '#ffffff'], speed: 440, life: 0.75, size: 7, shape: 'star' });
    addText(e.x, e.y - e.r - 46, '💥 방어막 브레이크!', '#fde047', 26, true);
    Snd.play('crit');
    M4.cam.shake = Math.max(M4.cam.shake, 10);
    const hero = (slot !== undefined && slot !== null ? M4.heroes[slot] : null) || M4.heroes[M4.active];
    if (hero) { const r = rollDamage(hero, mult || 2.5); hitEnemy(e, r.dmg, true, { slot: hero.slot }); }
  }
  M4.breakShield = breakShield;

  function aoe(x, y, radius, mult, opts, heroSrc) {
    opts = opts || {};
    const hero = heroSrc || M4.heroes[M4.active];
    let n = 0;
    for (const e of M4.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) > radius + e.r) continue;
      const r = rollDamage(hero, mult);
      hitEnemy(e, r.dmg, r.crit || !!opts.crit, { slot: hero.slot });
      if (opts.freeze && !e.boss) e.freeze = Math.max(e.freeze, opts.freeze);
      if (opts.stun) e.stun = Math.max(e.stun, opts.stun * (e.boss ? 0.4 : 1));
      if (opts.knock && !e.boss && !e.elite && !e.passive) { const a = Math.atan2(e.y - y, e.x - x); e.x += Math.cos(a) * opts.knock * 0.4; e.y += Math.sin(a) * opts.knock * 0.4; e.vx = (e.vx || 0) + Math.cos(a) * opts.knock * 5; e.vy = (e.vy || 0) + Math.sin(a) * opts.knock * 5; }
      n++;
    }
    return n;
  }
  function explodeAt(x, y, radius, dmgR, color, opts) {
    opts = opts || {};
    for (const e of M4.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) > radius + e.r) continue;
      hitEnemy(e, dmgR.dmg, dmgR.crit, { slot: opts.slot });
      if (opts.freeze && !e.boss) e.freeze = Math.max(e.freeze, opts.freeze);
      if (opts.stun) e.stun = Math.max(e.stun, opts.stun * (e.boss ? 0.4 : 1));
    }
    addEffect({ kind: 'ring', x, y: y - 10, r0: 16, r1: radius, color: color || '#fb923c', dur: 0.42 });
    addEffect({ kind: 'boom', x, y: y - 14, r: radius * 0.9, color: color || '#fb923c', dur: 0.4 });
    if (opts.style === 'fire') {
      addEffect({ kind: 'fireRing', x, y: y - 12, r: radius, color: '#fb923c', dur: 0.5 });
      addEffect({ kind: 'magicCircle', x, y, r: radius * 1.05, color: '#fb923c', dur: 0.42 });
    } else if (opts.style === 'star') {
      addEffect({ kind: 'starBurst', x, y: y - 10, r: radius * 1.05, color: color || '#c084fc', dur: 0.46 });
    }
    burst(x, y - 12, { count: 28, colors: [color || '#fb923c', '#fde047', '#ffffff'], speed: 460, life: 0.6, size: 7, grav: 140, shape: 'star' });
    Snd.play('boom');
    M4.cam.shake = Math.max(M4.cam.shake, 8);
  }

  /* ============================================================ v18: 장비 보물상자 드롭 → 레벨에 맞는 장비 획득 */
  M4.grantGearDrop = function (lv) {
    lv = Math.max(1, Math.min(90, Math.round(Number(lv) || M4.save.level || 1)));
    const rarW = { common: 5, rare: 4, epic: 2.4, legend: 1.0, mythic: 0.35 };
    const pool = [];
    for (const c of D.EQUIP_KEYS) for (const it of (D.EQUIPMENT[c] || [])) {
      if (Object.keys(it.price || {}).length === 0) continue;      /* 기본 장비 제외 */
      if ((it.lv || 1) > lv + 1) continue;                          /* 지금 레벨보다 훨씬 높은 장비는 제외 */
      let w = rarW[it.rarity] || 1;
      if ((it.lv || 1) > lv - 3) w *= 1.6;                         /* 현재 레벨대 장비 우대 */
      if (it.lv < lv - 14) w *= 0.3;                               /* 너무 낡은 장비는 낮게 */
      if (!M4.save.owned[c].includes(it.id)) w *= 1.9;             /* 미보유 우선 */
      pool.push({ c, it, w });
    }
    if (!pool.length) {
      M4.grantCoins(90); M4.grantShards(2);
      if (global.M4UI) M4UI.toast('🎁 장비 상자 → 🪙90 · ⭐2', 'good');
      save(); return null;
    }
    let tot = 0; for (const p of pool) tot += p.w;
    let r = rand() * tot, sel = pool[0];
    for (const p of pool) { r -= p.w; if (r <= 0) { sel = p; break; } }
    const it = sel.it, rar = D.RARITY[it.rarity] || D.RARITY.common;
    if (!M4.save.owned[sel.c].includes(it.id)) {
      M4.save.owned[sel.c].push(it.id);
      const hero = M4.heroes[M4.active];
      if (hero) addText(hero.x, hero.y - 116, '🎁 ' + rar.name + ' ' + it.name + ' 획득!', rar.color, 22, true);
      if (global.M4UI) M4UI.toast('🎁 장비 보물상자! <b style="color:' + rar.color + '">' + it.icon + ' ' + it.name + '</b> (' + rar.name + ' · Lv.' + (it.lv || 1) + ' 필요) 획득! 상점 › ⚔️ 장비에서 장착하세요', 'good');
      Snd.play('levelup');
      save(); if (global.M4UI) M4UI.updateHud();
      return { cat: sel.c, id: it.id, isNew: true };
    }
    const dsh = Math.max(1, Math.round(D.GACHA.dupShards[it.rarity] || 4));
    const dco = Math.max(1, Math.round(D.GACHA.dupCoins[it.rarity] || 50));
    M4.grantCoins(dco); M4.grantShards(dsh);
    if (global.M4UI) M4UI.toast('🎁 장비 상자 → 중복 ' + it.name + ' · ⭐' + dsh + ' · 🪙' + dco, 'good');
    save(); if (global.M4UI) M4UI.updateHud();
    return { cat: sel.c, id: it.id, isNew: false };
  };

  function spawnDrop(type, x, y, value) {
    const a = rand() * TAU, sp = 70 + rand() * 150;
    const cols = { coin: '#fbbf24', gem: '#22d3ee', xp: '#4ade80', heart: '#f87171', mana: '#60a5fa', gear: '#ff5fa2' };
    M4.drops.push({ id: dropSeq++, type, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 0, vz: 180 + rand() * 170, value: value || 1, t: 0, life: type === 'gear' ? 60 : 30, r: type === 'gem' || type === 'gear' ? 14 : 11, color: cols[type] || '#fff', pulled: false });
  }

  /* ============================================================ 영웅 행동 */
  let dropSeq = 1;
  function pushAfter(hero) {
    if (!hero.after) hero.after = [];
    if (hero.after.length > 7) hero.after.shift();
    hero.after.push({ x: hero.x, y: hero.y, face: hero.face, cls: hero.cls, t: 0.28, max: 0.28 });
  }
  function updateAfter(dt) {
    for (const h of M4.heroes) {
      if (!h || !h.after) continue;
      for (let i = h.after.length - 1; i >= 0; i--) { h.after[i].t -= dt; if (h.after[i].t <= 0) h.after.splice(i, 1); }
      if (h.dashT > 0 && rand() < 0.85) pushAfter(h);
    }
  }
  function guestAttackVisual(hero, cls, ang, dm) {
    if (cls.ranged) {
      const spd = cls.proj === 'arrow' ? 880 : 650;
      M4.projectiles.push({ from: 'hero', ghost: true, owner: hero, kind: cls.proj, x: hero.x + Math.cos(ang) * 26, y: hero.y - 26 + Math.sin(ang) * 18, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: cls.proj === 'arrow' ? 9 : 13, dmg: 0, crit: false, life: cls.range / spd + 0.14, color: cls.trim, trail: true, pierce: 0, hitSet: null });
      addEffect({ kind: 'muzzle', x: hero.x + Math.cos(ang) * 32, y: hero.y - 26 + Math.sin(ang) * 22, color: cls.trim, dur: 0.16 });
      Snd.play(cls.proj === 'arrow' ? 'arrow' : 'magic');
    } else {
      addEffect({ kind: 'slash', x: hero.x, y: hero.y - 24, ang, color: cls.trim, range: cls.range, dur: 0.26, combo: 1, seed: rand(), heroSide: 1 });
      burst(hero.x + Math.cos(ang) * cls.range * 0.6, hero.y - 24 + Math.sin(ang) * cls.range * 0.6, { count: 7, colors: ['#ffffff', '#fde047', cls.trim], speed: 260, life: 0.28, size: 4, ang, spread: 1.6 });
      Snd.play('slash');
    }
  }
  function aimAngleFor(hero, explicit) {
    if (explicit !== undefined && explicit !== null) return explicit;
    let best = null, bd = 1e9;
    const maxR = Math.max((hero.st.range || 100) * 1.5, 380);
    for (const e of M4.enemies) {
      if (e.dead) continue;
      const d = dist(hero, e);
      if (d < bd && d < maxR + e.r) { bd = d; best = e; }
    }
    if (best) return Math.atan2(best.y - hero.y, best.x - hero.x);
    return hero.face;
  }

  function doAttack(hero, explicitAngle, mult, isAlly) {
    if (!hero || !hero.alive || hero.atkCd > 0 || hero.dashT > 0) return false;
    const cls = hero.clsDef;
    const ang = aimAngleFor(hero, explicitAngle);
    const dm = mult || 1;
    if (M4.netRole === 'guest' && !isAlly) {
      hero.face = ang; hero.atkCd = hero.st.atkCd; hero.atkAnim = 0.26; hero.atkDur = 0.26; hero.atkDir = ang;
      guestAttackVisual(hero, cls, ang, dm);
      if (global.M4Net) M4Net.guestAtk(explicitAngle === undefined || explicitAngle === null ? null : explicitAngle);
      return true;
    }
    /* 콤보 (기사 3타 콤보 → 360° 회오리 검기) */
    if (!(hero.comboT > 0)) hero.combo = 0;
    hero.combo = (hero.combo || 0) % 3 + 1;
    hero.comboT = 1.25;
    const heavy = cls.weapon === 'sword' && hero.combo === 3;
    hero.face = ang; hero.atkCd = hero.st.atkCd / (1 + (hero.st.atkSpd || 0)) * (isAlly ? 1.25 : 1); hero.atkAnim = 0.26; hero.atkDur = 0.26; hero.atkDir = ang;
    const dmgMult = dm * (heavy ? 1.3 : 1);
    if (cls.ranged) {
      const spd = cls.proj === 'arrow' ? 880 : 650;
      const r = rollDamage(hero, (cls.proj === 'arrow' ? 0.95 : 1.05) * dmgMult);
      M4.projectiles.push({
        from: isAlly ? 'ally' : 'hero', owner: hero, kind: cls.proj, x: hero.x + Math.cos(ang) * 26, y: hero.y - 26 + Math.sin(ang) * 18,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: cls.proj === 'arrow' ? 9 : 13, dmg: r.dmg, crit: r.crit,
        life: cls.range / spd + 0.14, color: cls.trim, trail: true, pierce: 0, hitSet: null
      });
      addEffect({ kind: 'muzzle', x: hero.x + Math.cos(ang) * 32, y: hero.y - 26 + Math.sin(ang) * 22, color: cls.trim, dur: 0.18, seed: rand() });
      if (cls.proj === 'orb') addEffect({ kind: 'ring', x: hero.x + Math.cos(ang) * 30, y: hero.y - 26 + Math.sin(ang) * 20, r0: 4, r1: 40, color: cls.trim, dur: 0.25 });
      burst(hero.x + Math.cos(ang) * 30, hero.y - 26 + Math.sin(ang) * 22, { count: 6, colors: ['#ffffff', cls.trim, '#fde047'], speed: 200, life: 0.3, size: 4, ang, spread: 1.0, shape: 'star' });
      Snd.play(cls.proj === 'arrow' ? 'arrow' : 'magic');
      return true;
    }
    const reach = cls.range * (heavy ? 1.4 : 1) + 6;
    addEffect({ kind: 'slash', x: hero.x, y: hero.y - 24, ang, color: cls.trim, range: reach, dur: heavy ? 0.36 : 0.27, heavy: heavy ? 1 : 0, combo: hero.combo, seed: rand(), heroSide: 1 });
    if (heavy) {
      addEffect({ kind: 'comboRing', x: hero.x, y: hero.y - 20, r: reach * 1.45, color: '#fde047', dur: 0.52 });
      addEffect({ kind: 'crack', x: hero.x, y: hero.y, r: reach * 1.5, dur: 0.72, seed: rand() });
      addEffect({ kind: 'ring', x: hero.x, y: hero.y, r0: 20, r1: reach * 1.9, color: '#fde047', dur: 0.46 });
      addEffect({ kind: 'nova', x: hero.x, y: hero.y - 18, r: reach * 1.2, color: '#93c5fd', dur: 0.4 });
      burst(hero.x, hero.y - 20, { count: 28, colors: ['#fde047', '#ffffff', '#93c5fd', '#fb923c'], speed: 500, life: 0.55, size: 6, shape: 'star' });
      M4.cam.shake = Math.max(M4.cam.shake, 8);
      Snd.play('crit');
    } else {
      burst(hero.x + Math.cos(ang) * reach * 0.62, hero.y - 24 + Math.sin(ang) * reach * 0.62, { count: 9, colors: ['#ffffff', '#fde047', '#93c5fd', cls.trim], speed: 300, life: 0.32, size: 5, ang, spread: 1.7 });
    }
    let hitAny = false;
    for (const e of M4.enemies) {
      if (e.dead) continue;
      const dx = e.x - hero.x, dy = e.y - hero.y, d = Math.hypot(dx, dy);
      if (d > (heavy ? reach * 0.88 + e.r : cls.range + e.r)) continue;
      if (!heavy && Math.abs(angDiff(Math.atan2(dy, dx), ang)) > 1.15) continue;
      const r = rollDamage(hero, dmgMult);
      hitEnemy(e, r.dmg, r.crit, { slot: hero.slot });
      if (!e.boss && !e.elite && !e.passive) { const a = Math.atan2(dy, dx); const push = heavy ? 250 : 115; e.vx = (e.vx || 0) + Math.cos(a) * push; e.vy = (e.vy || 0) + Math.sin(a) * push; }
      hitAny = true;
    }
    Snd.play('slash');
    if (hitAny) M4.cam.shake = Math.max(M4.cam.shake, heavy ? 8 : 2.5);
    return true;
  }

  function heroDash(hero) {
    if (!hero || !hero.alive || hero.dashCd > 0 || hero.dashT > 0) return;
    let ang = Math.atan2(M4.in.my, M4.in.mx);
    if (Math.hypot(M4.in.mx, M4.in.my) < 0.12) ang = hero.face;
    hero.dashT = 0.17; hero.dashVx = Math.cos(ang) * 780; hero.dashVy = Math.sin(ang) * 780;
    hero.vx = hero.dashVx; hero.vy = hero.dashVy;
    hero.dashCd = hero.st.dashCd; hero.iframe = Math.max(hero.iframe, 0.30); hero.face = ang;
    Snd.play('dash');
    addEffect({ kind: 'speedLines', x: hero.x, y: hero.y - 26, ang, color: hero.clsDef.trim, dur: 0.24 });
    burst(hero.x, hero.y - 20, { count: 12, colors: [hero.clsDef.trim, '#ffffff'], speed: 220, life: 0.35, size: 6, ang: ang + Math.PI, spread: 1.4 });
  }

  function moveHeroBy(hero, dx, dy, dt, spd) {
    hero.x += dx * spd * dt; hero.y += dy * spd * dt;
    resolveCircle(M4.world, hero);
    hero.moving = true; hero.walkT += dt;
  }

  function updateActive(dt) {
    const hero = M4.heroes[M4.active];
    if (!hero) return;
    hero.atkCd = Math.max(0, hero.atkCd - dt); hero.atkAnim = Math.max(0, hero.atkAnim - dt);
    hero.skillCd[0] = Math.max(0, hero.skillCd[0] - dt); hero.skillCd[1] = Math.max(0, hero.skillCd[1] - dt);
    hero.iframe = Math.max(0, hero.iframe - dt); hero.flash = Math.max(0, hero.flash - dt);
    hero.petShieldT = Math.max(0, (hero.petShieldT || 0) - dt);
    hero.dashCd = Math.max(0, hero.dashCd - dt); hero.petT += dt; hero.comboT = Math.max(0, (hero.comboT || 0) - dt);
    if (!hero.alive) { hero.vx = 0; hero.vy = 0; hero.moving = false; return; }
    const spd = hero.st.spd * buffMult('spd');
    if (hero.dashT > 0) {
      hero.dashT -= dt;
      /* 대시 감속 곡선: 시작은 빠르고 끝으로 갈수록 부드럽게 미끄러짐 */
      const dk = Math.exp(-dt * 3.4);
      hero.dashVx *= dk; hero.dashVy *= dk;
      hero.x += hero.dashVx * dt; hero.y += hero.dashVy * dt;
      resolveCircle(M4.world, hero);
      hero.vx = hero.dashVx; hero.vy = hero.dashVy;
      hero.moving = true; hero.walkT += dt * 1.5;
      hero.stepT -= dt;
      if (hero.stepT <= 0) { hero.stepT = 0.05; footDust(hero.x, hero.y, M4.regionKey, false); }
      if (rand() < 0.7) burst(hero.x, hero.y - 20, { count: 1, colors: [hero.clsDef.trim, '#ffffff'], speed: 30, life: 0.28, size: 8 });
      if (hero.dashT <= 0) {
        /* 대시 종료 → 남은 속도를 이어받아 자연스럽게 감속 */
        hero.vx = hero.dashVx * 0.4; hero.vy = hero.dashVy * 0.4;
        footDust(hero.x, hero.y, M4.regionKey, true);
      }
    } else {
      let mx = M4.in.mx, my = M4.in.my;
      const len = Math.hypot(mx, my);
      let tvx = 0, tvy = 0;
      if (len > 0.06) {
        const mag = Math.min(1, len);
        tvx = mx / len * mag * spd; tvy = my / len * mag * spd;
      }
      /* 부드러운 가속·감속 (방향 전환 관성 포함) */
      const accel = (tvx !== 0 || tvy !== 0) ? 15 : 19;
      steerVel(hero, tvx, tvy, dt, accel);
      const spNow = Math.hypot(hero.vx, hero.vy);
      if (spNow > 4) {
        hero.x += hero.vx * dt; hero.y += hero.vy * dt;
        resolveCircle(M4.world, hero);
        /* 이동 방향으로 부드럽게 몸을 돌림 */
        hero.face += angDiff(Math.atan2(hero.vy, hero.vx), hero.face) * Math.min(1, dt * 16);
      }
      if (spNow > 26) {
        hero.moving = true;
        const sr = clamp(spNow / spd, 0.5, 1.3);
        hero.walkT += dt * sr;
        hero.stepT -= dt * sr;
        if (hero.stepT <= 0) { hero.stepT = 0.27; Snd.play('step'); footDust(hero.x - hero.vx * 0.03, hero.y, M4.regionKey, false); }
      } else { hero.moving = false; }
      if (M4.in.attackHeld && hero.atkCd <= 0) doAttack(hero, M4.in.aim, 1, false);
    }
  }

  function updateAlly(hero, dt) {
    hero.atkCd = Math.max(0, hero.atkCd - dt); hero.atkAnim = Math.max(0, hero.atkAnim - dt);
    hero.iframe = Math.max(0, hero.iframe - dt); hero.flash = Math.max(0, hero.flash - dt);
    hero.skillCd[0] = Math.max(0, hero.skillCd[0] - dt); hero.skillCd[1] = Math.max(0, hero.skillCd[1] - dt);
    hero.petT += dt; hero.comboT = Math.max(0, (hero.comboT || 0) - dt);
    if (!hero.alive) {
      hero.downT -= dt; hero.vx = 0; hero.vy = 0; hero.moving = false;
      if (hero.downT <= 0) reviveHero(hero);
      return;
    }
    if (hero.remote) { hero.moving = false; hero.vx = 0; hero.vy = 0; return; }      /* 게스트가 직접 조종 중 */
    if (!M4.save.partyAI && !hero.takeover) { hero.moving = false; hero.vx = 0; hero.vy = 0; return; }
    const leader = M4.heroes[M4.active] || hero;
    if (leader === hero) return;
    if (!leader.alive) { hero.moving = false; hero.vx = 0; hero.vy = 0; return; }
    let tgt = null, bd = 440;
    for (const e of M4.enemies) {
      if (e.dead || e.passive) continue;
      const d = dist(hero, e);
      if (d < bd) { bd = d; tgt = e; }
    }
    const cls = hero.clsDef;
    const spd = hero.st.spd;
    let tvx = 0, tvy = 0, tAng = null;
    if (tgt) {
      const ang = Math.atan2(tgt.y - hero.y, tgt.x - hero.x);
      tAng = ang;
      hero.face += angDiff(ang, hero.face) * Math.min(1, dt * 15);
      const want = cls.ranged ? Math.min(cls.range * 0.72, 290) : (58 + tgt.r * 0.5);
      let mvx = 0, mvy = 0;
      if (bd > want + 6) { mvx = Math.cos(ang); mvy = Math.sin(ang); }
      else if (cls.ranged && bd < want * 0.45) { mvx = -Math.cos(ang); mvy = -Math.sin(ang); }
      /* 원거리 동료: 거리 유지하며 약하게 원형 선회 */
      if (cls.ranged && Math.abs(bd - want) < 70) {
        const orb = hero.slot === 1 ? 1 : -1, st = Math.sin(M4.time * 0.8 + hero.slot * 2.3) * 0.32;
        mvx += -Math.sin(ang) * orb * st; mvy += Math.cos(ang) * orb * st;
      }
      const ml = Math.hypot(mvx, mvy);
      if (ml > 0.02) { const f = Math.min(1, ml) / ml; tvx = mvx * f * spd * 0.95; tvy = mvy * f * spd * 0.95; }
    } else {
      const side = hero.slot === 1 ? -1 : 1;
      /* 리더의 실제 이동 방향(없으면 바라보는 방향) 기준 뒤쪽 포메이션 */
      const lvx = leader.vx || 0, lvy = leader.vy || 0, ls = Math.hypot(lvx, lvy);
      const back = (ls > 30 ? Math.atan2(lvy, lvx) : leader.face) + Math.PI;
      const fx = leader.x + Math.cos(back) * 86 + Math.cos(back + Math.PI / 2) * 80 * side;
      const fy = leader.y + Math.sin(back) * 86 + Math.sin(back + Math.PI / 2) * 80 * side;
      if (dist(hero, leader) > 720) {
        hero.x = leader.x + side * 36; hero.y = leader.y + 44; hero.vx = 0; hero.vy = 0; resolveCircle(M4.world, hero); hero.moving = false; return;
      }
      const dxf = fx - hero.x, dyf = fy - hero.y, d = Math.hypot(dxf, dyf);
      if (d > 10) {
        /* 도착 지점에 가까울수록 부드럽게 감속 (arrival) */
        const arrive = clamp((d - 10) / 120, 0, 1);
        const fspd = spd * (d > 210 ? 1.24 : 1.0) * arrive;
        tvx = dxf / d * fspd; tvy = dyf / d * fspd;
      }
    }
    /* 동료끼리 분리(separation) 반발력 — 겹치지 않고 자연스럽게 자리잡음 */
    for (const o of M4.heroes) {
      if (o === hero || !o.alive) continue;
      const dx = hero.x - o.x, dy = hero.y - o.y, dd = Math.hypot(dx, dy), minD = 50;
      if (dd < minD && dd > 0.01) {
        const push = (minD - dd) / minD;
        tvx += dx / dd * spd * 1.35 * push; tvy += dy / dd * spd * 1.35 * push;
      }
    }
    /* 적과도 겹치지 않도록 약하게 밀어냄 */
    for (const en of M4.enemies) {
      if (en.dead || en.passive) continue;
      const dx = hero.x - en.x, dy = hero.y - en.y, dd = Math.hypot(dx, dy), minD = hero.r + en.r + 8;
      if (dd < minD && dd > 0.01) {
        const push = (minD - dd) / minD;
        tvx += dx / dd * spd * 1.5 * push; tvy += dy / dd * spd * 1.5 * push;
      }
    }
    steerVel(hero, tvx, tvy, dt, 12);
    const sNow = Math.hypot(hero.vx, hero.vy);
    if (sNow > 5) { hero.x += hero.vx * dt; hero.y += hero.vy * dt; resolveCircle(M4.world, hero); }
    if (!tgt && sNow > 26) hero.face += angDiff(Math.atan2(hero.vy, hero.vx), hero.face) * Math.min(1, dt * 10);
    if (sNow > 26) {
      hero.moving = true;
      const sr = clamp(sNow / spd, 0.5, 1.3);
      hero.walkT += dt * sr;
      hero.stepT = (hero.stepT === undefined ? 0 : hero.stepT) - dt * sr;
      if (hero.stepT <= 0) { hero.stepT = 0.30; footDust(hero.x, hero.y, M4.regionKey, false); }
    } else { hero.moving = false; }
    if (tgt && hero.atkCd <= 0 && bd <= cls.range + tgt.r + 6) doAttack(hero, tAng, 0.72, true);
  }

  function reviveHero(hero) {
    const leader = M4.heroes[M4.active];
    hero.vx = 0; hero.vy = 0;
    hero.alive = true; hero.hp = Math.round(hero.maxHp * 0.45); hero.downT = 0; hero.iframe = 1.0;
    hero.x = (leader ? leader.x : D.START.x) + (hero.slot - 1) * 40; hero.y = (leader ? leader.y : D.START.y) + 40;
    resolveCircle(M4.world, hero);
    addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 0.7, color: '#86efac' });
    addText(hero.x, hero.y - 90, hero.name + ' 부활!', '#86efac', 22);
    Snd.play('heal');
  }

  function hurtHero(hero, dmg, src) {
    if (!hero || !hero.alive) return;
    if (hero.iframe > 0 || hasBuff('invincible')) return;
    let d = Math.max(1, Math.round(dmg * (1 - hero.st.def)));
    /* v19 펫 보호막: 보호막이 켜져 있는 동안 받는 피해가 크게 줄어요 */
    if (hero.petShieldT > 0) {
      const red = (D.PET_LV && D.PET_LV.shieldReduce) || 0.55;
      d = Math.max(1, Math.round(d * (1 - red)));
      addText(hero.x, hero.y - 104, '🛡 보호막 -' + d, '#7dd3fc', 17, false);
    }
    hero.hp -= d; hero.flash = 0.18; hero.iframe = 0.35;
    addText(hero.x, hero.y - 84, '-' + d, '#f87171', 22);
    addEffect({ kind: 'impact', x: hero.x, y: hero.y - 40, r: 46, color: '#fb7185', dur: 0.2 });
    Snd.play('hurt');
    M4.cam.shake = Math.max(M4.cam.shake, 5);
    /* v18 장비 특수효과: 가시 반사 — 맞은 피해의 일부를 적에게 되돌려 준다 */
    if (hero.st && hero.st.thorns > 0 && src && src.uid !== undefined && src.def && !src.dead && !src.passive && src.hp > 0) {
      const rf = Math.max(1, Math.round(d * Math.min(1, hero.st.thorns)));
      hitEnemy(src, rf, false, { slot: hero.slot });
      addText(hero.x, hero.y - 104, '🌵 반사 ' + rf, '#86efac', 16, false);
    }
    if (hero.hp <= 0) { hero.hp = 0; downHero(hero); }
  }

  function downHero(hero) {
    if (!hero.alive) return;
    hero.alive = false; hero.downT = 8; hero.hp = 0;
    addText(hero.x, hero.y - 86, '기절!', '#fca5a5', 26);
    addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 10, r1: 110, color: '#fca5a5', dur: 0.45 });
    burst(hero.x, hero.y - 30, { count: 16, colors: ['#fca5a5', '#ffffff', '#94a3b8'], speed: 240, life: 0.6, size: 6 });
    Snd.play('wrong');
    if (hero.slot === M4.active) {
      const next = M4.heroes.find(h => h.alive && !h.remote);
      if (next) {
        M4.active = next.slot; M4.save.activeSlot = next.slot;
        if (global.M4UI) { M4UI.banner('🔄 ' + next.name + '(' + next.clsDef.name + ')에게 교대!', '#fde047'); M4UI.updateHud(); }
      } else partyWipe();
    }
  }
  function partyWipe() {
    M4.wipeT = 1.5;
    netBanner('💀 파티가 쓰러졌다… 마을에서 부활!', '#fca5a5');
  }
  function reviveParty() {
    const lost = Math.floor(M4.save.coins * 0.08);
    M4.save.coins = Math.max(0, M4.save.coins - lost);
    const n = M4.heroes.length;
    M4.heroes.forEach((h, i) => {
      h.x = D.START.x + (i - (n - 1) / 2) * 46; h.y = D.START.y + i * 24; h.alive = true; h.hp = Math.round(h.maxHp * 0.6); h.iframe = 1.5; h.downT = 0;
      addEffect({ kind: 'pillar', x: h.x, y: h.y, dur: 0.8, color: '#86efac' });
    });
    const firstLocal = M4.heroes.findIndex(h => !h.remote);
    M4.active = firstLocal >= 0 ? firstLocal : 0; M4.save.activeSlot = M4.active;
    M4.telegraphs.length = 0; M4.projectiles.length = 0;
    if (M4.boss) { M4.boss.aggroed = false; M4.boss.target = null; M4.boss = null; }
    M4.cam.x = D.START.x; M4.cam.y = D.START.y; M4.cam.vx = 0; M4.cam.vy = 0;
    if (lost > 0) addText(D.START.x, D.START.y - 90, '-' + lost + '🪙', '#fca5a5', 22);
    Snd.play('heal');
    save();
    if (global.M4UI) M4UI.updateHud();
  }

  /* ============================================================ 스킬 */
  function castSkill(hero, sk) {
    /* 마법 레벨업 반영: 배율·범위가 커지고 색이 화려해짐 */
    if (sk && sk.id && M4.skillStats) sk = Object.assign({}, sk, M4.skillStats(sk.id));
    const ang = aimAngleFor(hero, null);
    hero.face = ang;
    const fx = sk.fx;
    const G = M4.netRole === 'guest';
    const lvGlow = (sk && sk.lv > 1) ? sk.lv : 1;
    if (lvGlow > 1) addEffect({ kind: 'ring', x: hero.x, y: hero.y - 20, r0: 12, r1: (sk.radius || 120) * 0.9, color: sk.color, dur: 0.45 });
    /* v20: 마법 레벨이 높을수록 연출이 한 단계씩 화려해짐 (Lv.5+ 별폭발 · Lv.9+ 빛기둥+화면 진동) */
    if (lvGlow >= 5) addEffect({ kind: 'starBurst', x: hero.x, y: hero.y - 20, r: (sk.radius || 140) * 1.05, color: sk.color, dur: 0.5 });
    if (lvGlow >= 9) { addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 0.7, color: sk.color }); M4.cam.shake = Math.max(M4.cam.shake, 5); }
    if (fx === 'spin') {
      addEffect({ kind: 'spin', x: hero.x, y: hero.y - 24, r: sk.radius, color: sk.color, dur: 0.5 });
      addEffect({ kind: 'comboRing', x: hero.x, y: hero.y - 20, r: sk.radius * 1.15, color: '#fde047', dur: 0.55 });
      addEffect({ kind: 'crack', x: hero.x, y: hero.y, r: sk.radius * 1.2, dur: 0.75, seed: rand() });
      addEffect({ kind: 'ring', x: hero.x, y: hero.y, r0: 24, r1: sk.radius * 1.5, color: sk.color, dur: 0.45 });
      burst(hero.x, hero.y - 24, { count: 30, colors: ['#fde047', '#93c5fd', '#ffffff'], speed: 460, life: 0.55, size: 6, shape: 'star' });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { stun: 0.35, knock: 30 }, hero);
      Snd.play('slash'); Snd.play('crit');
      M4.cam.shake = Math.max(M4.cam.shake, 9);
    } else if (fx === 'burst') {
      addEffect({ kind: 'nova', x: hero.x, y: hero.y - 22, r: sk.radius, color: sk.color, dur: 0.55 });
      addEffect({ kind: 'starBurst', x: hero.x, y: hero.y - 18, r: sk.radius * 0.95, color: sk.color, dur: 0.55 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius * 1.05, color: '#e9d5ff', dur: 0.6 });
      for (let i = 0; i < 5; i++) addEffect({ kind: 'meteorFall', x: hero.x + (rand() - 0.5) * sk.radius * 1.3, y: hero.y + (rand() - 0.5) * sk.radius * 0.9, dur: 0.42 + i * 0.05, color: i % 2 ? '#e9d5ff' : '#c084fc', slim: 1 });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { knock: 24 }, hero);
      burst(hero.x, hero.y - 30, { count: 40, colors: ['#e9d5ff', '#c084fc', '#fde047', '#ffffff'], speed: 480, life: 0.7, size: 6, shape: 'star' });
      Snd.play('magic'); Snd.play('crit');
      M4.cam.shake = Math.max(M4.cam.shake, 9);
    } else if (fx === 'volley') {
      const n = sk.count || 11;
      addEffect({ kind: 'arrowFan', x: hero.x, y: hero.y - 30, ang, count: n, range: 420, color: '#86efac', dur: 0.35 });
      for (let i = 0; i < n; i++) {
        const a = ang + (i / (n - 1) - 0.5) * 1.0;
        const r = rollDamage(hero, sk.mult);
        M4.projectiles.push({ from: 'hero', ghost: G, owner: hero, kind: 'arrow', x: hero.x + Math.cos(a) * 26, y: hero.y - 26 + Math.sin(a) * 16, vx: Math.cos(a) * 860, vy: Math.sin(a) * 860, r: 9, dmg: r.dmg, crit: r.crit, life: 0.66, color: '#bbf7d0', trail: true, pierce: 1, hitSet: null });
      }
      burst(hero.x + Math.cos(ang) * 30, hero.y - 28 + Math.sin(ang) * 20, { count: 12, colors: ['#ffffff', '#86efac', '#fde047'], speed: 320, life: 0.35, size: 5, ang, spread: 1.2 });
      Snd.play('arrow');
    } else if (fx === 'fireball') {
      const r = rollDamage(hero, sk.mult);
      M4.projectiles.push({ from: 'hero', ghost: G, owner: hero, kind: 'fireball', x: hero.x + Math.cos(ang) * 30, y: hero.y - 28 + Math.sin(ang) * 20, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, r: 20, dmg: 0, crit: false, life: 0.95, color: '#fb923c', trail: true, pierce: 0, hitSet: null, explode: { r: sk.radius, dmgR: r, style: 'fire' } });
      addEffect({ kind: 'ring', x: hero.x + Math.cos(ang) * 30, y: hero.y - 28 + Math.sin(ang) * 20, r0: 6, r1: 54, color: '#fb923c', dur: 0.3 });
      Snd.play('magic');
    } else if (fx === 'nova') {
      addEffect({ kind: 'nova', x: hero.x, y: hero.y - 22, r: sk.radius, color: sk.color, dur: 0.6 });
      addEffect({ kind: 'iceShards', x: hero.x, y: hero.y - 20, r: sk.radius, color: '#bae6fd', dur: 0.6 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius * 0.95, color: '#7dd3fc', dur: 0.6 });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { freeze: 3 }, hero);
      burst(hero.x, hero.y - 26, { count: 34, colors: ['#bae6fd', '#e0f2fe', '#7dd3fc', '#ffffff'], speed: 400, life: 0.75, size: 6, grav: 40, shape: 'star' });
      Snd.play('magic');
    } else if (fx === 'lightning') {
      const list = M4.enemies.filter(e => !e.dead && dist(hero, e) < 620).sort((a, b) => dist(hero, a) - dist(hero, b)).slice(0, sk.chain || 6);
      let px = hero.x, py = hero.y - 40;
      const lightSrc = hero.y - 420;
      addEffect({ kind: 'lightning', x1: px, y1: lightSrc, x2: px, y2: py, color: sk.color, dur: 0.3, seed: rand(), bolt: 1 });
      for (const e of list) {
        addEffect({ kind: 'lightning', x1: px, y1: py, x2: e.x, y2: e.y - e.r * 0.6, color: sk.color, dur: 0.34, seed: rand() });
        addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 1.8, color: sk.color, dur: 0.28, crit: 1 });
        const r = rollDamage(hero, sk.mult);
        hitEnemy(e, r.dmg, r.crit, { slot: hero.slot });
        e.stun = Math.max(e.stun, e.boss ? 0.15 : 0.35);
        burst(e.x, e.y - e.r * 0.6, { count: 10, colors: ['#fef08a', '#ffffff', '#fde047'], speed: 340, life: 0.35, size: 5, shape: 'star' });
        px = e.x; py = e.y - e.r * 0.6;
      }
      if (!list.length) addEffect({ kind: 'lightning', x1: hero.x, y1: hero.y - 40, x2: hero.x + Math.cos(ang) * 220, y2: hero.y - 40 + Math.sin(ang) * 220, color: sk.color, dur: 0.3, seed: rand() });
      Snd.play('crit');
      M4.cam.shake = Math.max(M4.cam.shake, 7);
    } else if (fx === 'heal') {
      M4.heroes.forEach(h => { if (h.alive) { const add = Math.round(h.maxHp * 0.35); h.hp = Math.min(h.maxHp, h.hp + add); if (h === hero || !h.remote) addText(h.x, h.y - 84, '+' + add, '#4ade80', 24); } });
      M4.zones.push({ x: hero.x, y: hero.y, r: sk.radius, t: 0, dur: 4, per: 0.035, color: '#4ade80' });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#4ade80', dur: 0.8 });
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 10, r0: 12, r1: sk.radius, color: '#4ade80', dur: 0.55 });
      addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 0.8, color: '#4ade80' });
      burst(hero.x, hero.y - 30, { count: 30, colors: ['#86efac', '#4ade80', '#ffffff'], speed: 200, life: 0.9, size: 6, grav: -90, shape: 'star' });
      Snd.play('heal');
    } else if (fx === 'tornado') {
      addEffect({ kind: 'tornado', x: hero.x + Math.cos(ang) * 150, y: hero.y + Math.sin(ang) * 150, r: sk.radius, color: sk.color, dur: 2.4, tick: 0, mult: sk.mult, slot: hero.slot });
      addEffect({ kind: 'ring', x: hero.x + Math.cos(ang) * 150, y: hero.y + Math.sin(ang) * 150, r0: 10, r1: sk.radius * 1.3, color: sk.color, dur: 0.45 });
      Snd.play('magic');
    } else if (fx === 'meteor') {
      const targets = [];
      const near = M4.enemies.filter(e => !e.dead && dist(hero, e) < 640).sort((a, b) => dist(hero, a) - dist(hero, b));
      for (let i = 0; i < near.length && targets.length < 2; i++) targets.push({ x: near[i].x, y: near[i].y });
      targets.push({ x: hero.x + Math.cos(ang) * 200, y: hero.y + Math.sin(ang) * 200 });
      for (const t of targets) {
        M4.telegraphs.push({ x: t.x, y: t.y, r: sk.radius, t: 0, dur: 0.72, dmgR: rollDamage(hero, sk.mult), color: '#f97316', meteor: true, stun: 0.25, slot: hero.slot });
        addEffect({ kind: 'meteorFall', x: t.x, y: t.y, dur: 0.72, color: '#f97316' });
      }
      Snd.play('magic');
    } else if (fx === 'flamewave') {
      const cx = hero.x + Math.cos(ang) * 150, cy = hero.y + Math.sin(ang) * 150;
      addEffect({ kind: 'fireRing', x: cx, y: cy - 10, r: sk.radius, color: '#fb923c', dur: 0.55 });
      addEffect({ kind: 'ring', x: cx, y: cy - 8, r0: 20, r1: sk.radius * 1.15, color: '#f97316', dur: 0.45 });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.9, color: '#fb923c', dur: 0.5 });
      for (let i = 0; i < 6; i++) addEffect({ kind: 'meteorFall', x: cx + (rand() - 0.5) * sk.radius * 1.4, y: cy + (rand() - 0.5) * sk.radius * 0.8, dur: 0.3 + i * 0.04, color: i % 2 ? '#fb923c' : '#fde047', slim: 1 });
      aoe(cx, cy, sk.radius, sk.mult, { knock: 30 }, hero);
      burst(cx, cy - 20, { count: 36, colors: ['#fb923c', '#fde047', '#ef4444', '#ffffff'], speed: 440, life: 0.6, size: 7, shape: 'star' });
      Snd.play('boom'); M4.cam.shake = Math.max(M4.cam.shake, 8);
    } else if (fx === 'blizzard') {
      const cx = hero.x + Math.cos(ang) * 165, cy = hero.y + Math.sin(ang) * 165;
      addEffect({ kind: 'nova', x: cx, y: cy - 12, r: sk.radius, color: sk.color, dur: 0.6 });
      addEffect({ kind: 'iceShards', x: cx, y: cy - 12, r: sk.radius, color: '#bae6fd', dur: 0.65 });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.95, color: '#7dd3fc', dur: 0.6 });
      aoe(cx, cy, sk.radius, sk.mult, { freeze: 3, knock: 10 }, hero);
      burst(cx, cy - 22, { count: 46, colors: ['#e0f2fe', '#bae6fd', '#7dd3fc', '#ffffff'], speed: 420, life: 0.8, size: 6, grav: 30, shape: 'star' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 6);
    } else if (fx === 'storm') {
      const list = M4.enemies.filter(e => !e.dead && dist(hero, e) < 640).sort((a, b) => dist(hero, a) - dist(hero, b)).slice(0, sk.chain || 5);
      for (const e of list) {
        addEffect({ kind: 'lightning', x1: e.x + (rand() - 0.5) * 40, y1: e.y - 460, x2: e.x, y2: e.y - e.r * 0.6, color: sk.color, dur: 0.32, seed: rand(), bolt: 1 });
        addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 2.0, color: sk.color, dur: 0.3, crit: 1 });
        const r = rollDamage(hero, sk.mult);
        hitEnemy(e, r.dmg, r.crit, { slot: hero.slot });
        e.stun = Math.max(e.stun, e.boss ? 0.25 : 0.8);
        burst(e.x, e.y - e.r * 0.6, { count: 12, colors: ['#fef08a', '#ffffff', '#fde047'], speed: 360, life: 0.4, size: 5, shape: 'star' });
      }
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: 150, color: '#fde047', dur: 0.5 });
      Snd.play('crit'); M4.cam.shake = Math.max(M4.cam.shake, 8);
    } else if (fx === 'shield') {
      M4.heroes.forEach(h => {
        if (!h.alive) return;
        h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.15));
        addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 12, r1: 150, color: sk.color, dur: 0.55 });
        addEffect({ kind: 'magicCircle', x: h.x, y: h.y, r: 100, color: sk.color, dur: 0.7 });
        addEffect({ kind: 'pillar', x: h.x, y: h.y, dur: 0.8, color: sk.color });
        addText(h.x, h.y - 92, '🛡 ' + sk.name + '!', '#fde68a', 20);
      });
      addBuff('신성한 방패', 'invincible', 1, 3.0, '🛡️', '#fde68a');
      addBuff('용기의 가호', 'atk', 1.25, 8, '⚔️', '#fde047');
      netFx({ e: 'buff', b: { name: '신성한 방패', type: 'invincible', mult: 1, dur: 3.0, icon: '🛡️', color: '#fde68a' } });
      netFx({ e: 'buff', b: { name: '용기의 가호', type: 'atk', mult: 1.25, dur: 8, icon: '⚔️', color: '#fde047' } });
      burst(hero.x, hero.y - 30, { count: 30, colors: ['#fde68a', '#fef3c7', '#ffffff'], speed: 220, life: 0.9, size: 6, grav: -80, shape: 'star' });
      Snd.play('heal');
    } else if (fx === 'blackhole') {
      const cx = hero.x + Math.cos(ang) * 190, cy = hero.y + Math.sin(ang) * 190;
      addEffect({ kind: 'tornado', x: cx, y: cy, r: sk.radius, color: sk.color, dur: 3.0, tick: 0, mult: sk.mult, slot: hero.slot });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.95, color: '#7c3aed', dur: 3.0 });
      addEffect({ kind: 'ring', x: cx, y: cy - 10, r0: sk.radius * 1.2, r1: 14, color: sk.color, dur: 0.55 });
      addEffect({ kind: 'boom', x: cx, y: cy - 14, r: sk.radius * 0.8, color: '#7c3aed', dur: 0.45 });
      burst(cx, cy - 20, { count: 34, colors: ['#7c3aed', '#a78bfa', '#ffffff', '#1e1b4b'], speed: 420, life: 0.75, size: 6, shape: 'star' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 9);
    } else if (fx === 'starrain') {
      const pts = [];
      const near = M4.enemies.filter(e => !e.dead && !e.passive && dist(hero, e) < 640).sort((a, b) => dist(hero, a) - dist(hero, b));
      for (let i = 0; i < near.length && pts.length < 3; i++) pts.push({ x: near[i].x, y: near[i].y });
      while (pts.length < 5) pts.push({ x: hero.x + Math.cos(ang) * (80 + pts.length * 60) + (rand() - 0.5) * 240, y: hero.y + Math.sin(ang) * (80 + pts.length * 60) + (rand() - 0.5) * 200 });
      for (let i = 0; i < pts.length; i++) {
        M4.telegraphs.push({ x: pts[i].x, y: pts[i].y, r: sk.radius, t: 0, dur: 0.55 + i * 0.07, dmgR: rollDamage(hero, sk.mult), color: i % 2 ? '#fde047' : '#f0abfc', meteor: true, stun: 0.3, slot: hero.slot });
        addEffect({ kind: 'meteorFall', x: pts[i].x, y: pts[i].y, dur: 0.55 + i * 0.07, color: i % 2 ? '#fde047' : '#f0abfc' });
      }
      Snd.play('magic');
    } else if (fx === 'aquawave') {
      /* v20: 물의 파도 — 전방 넓은 물결 + 빙결 */
      const cx = hero.x + Math.cos(ang) * 150, cy = hero.y + Math.sin(ang) * 150;
      addEffect({ kind: 'nova', x: cx, y: cy - 12, r: sk.radius, color: sk.color, dur: 0.55 });
      addEffect({ kind: 'iceShards', x: cx, y: cy - 10, r: sk.radius, color: '#bae6fd', dur: 0.6 });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.92, color: '#38bdf8', dur: 0.5 });
      aoe(cx, cy, sk.radius, sk.mult, { knock: 40, freeze: 1.5 }, hero);
      burst(cx, cy - 20, { count: 40, colors: ['#38bdf8', '#7dd3fc', '#e0f2fe', '#ffffff'], speed: 430, life: 0.7, size: 6, shape: 'dot' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 6);
    } else if (fx === 'earthspike') {
      /* v20: 대지의 가시 — 땅에서 바위 기둥이 솟아 기절 */
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + rand() * 0.3, rr = sk.radius * (0.45 + rand() * 0.4);
        addEffect({ kind: 'pillar', x: hero.x + Math.cos(a) * rr, y: hero.y + Math.sin(a) * rr, dur: 0.5, color: sk.color });
        addEffect({ kind: 'crack', x: hero.x + Math.cos(a) * rr, y: hero.y + Math.sin(a) * rr, r: 70, dur: 0.7, seed: rand() });
      }
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 20, r1: sk.radius * 1.15, color: sk.color, dur: 0.45 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#d97706', dur: 0.55 });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { stun: 0.6, knock: 20 }, hero);
      burst(hero.x, hero.y - 16, { count: 34, colors: ['#a16207', '#fbbf24', '#fde68a', '#ffffff'], speed: 380, life: 0.65, size: 7, grav: 150, shape: 'dot' });
      Snd.play('boom'); M4.cam.shake = Math.max(M4.cam.shake, 8);
    } else if (fx === 'windblade') {
      /* v20: 바람 칼날 — 관통하는 5연속 칼날 */
      const n = 5;
      addEffect({ kind: 'arrowFan', x: hero.x, y: hero.y - 28, ang, count: n, range: 460, color: sk.color, dur: 0.3 });
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.16;
        const r = rollDamage(hero, sk.mult);
        M4.projectiles.push({ from: 'hero', ghost: G, owner: hero, kind: 'orb', x: hero.x + Math.cos(a) * 26, y: hero.y - 26 + Math.sin(a) * 16, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, r: 14, dmg: r.dmg, crit: r.crit, life: 0.62, color: sk.color, trail: true, pierce: 2, hitSet: null });
      }
      burst(hero.x + Math.cos(ang) * 30, hero.y - 26, { count: 14, colors: ['#99f6e4', '#ccfbf1', '#ffffff'], speed: 300, life: 0.3, size: 5, ang, spread: 0.8 });
      Snd.play('arrow');
    } else if (fx === 'poison') {
      /* v20: 독 늪 — 4초간 0.5초마다 독 피해 장판 */
      const cx = hero.x + Math.cos(ang) * 150, cy = hero.y + Math.sin(ang) * 150;
      M4.zones.push({ x: cx, y: cy, r: sk.radius, t: 0, dur: 4, dmgMult: sk.mult, slow: 0.8, color: sk.color, slot: hero.slot });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius, color: sk.color, dur: 3.2 });
      addEffect({ kind: 'ring', x: cx, y: cy - 8, r0: 14, r1: sk.radius * 1.1, color: sk.color, dur: 0.5 });
      burst(cx, cy - 10, { count: 30, colors: ['#84cc16', '#bef264', '#3f6212', '#ffffff'], speed: 220, life: 0.9, size: 6, grav: -40, shape: 'dot' });
      Snd.play('magic');
    } else if (fx === 'sandstorm') {
      /* v20: 모래 폭풍 — 회전하는 모래 회오리 + 빙결 */
      const cx = hero.x + Math.cos(ang) * 160, cy = hero.y + Math.sin(ang) * 160;
      addEffect({ kind: 'tornado', x: cx, y: cy, r: sk.radius, color: sk.color, dur: 1.4, tick: 0, mult: sk.mult, slot: hero.slot });
      addEffect({ kind: 'fireRing', x: cx, y: cy - 8, r: sk.radius, color: '#fbbf24', dur: 0.55 });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.9, color: '#f59e0b', dur: 0.6 });
      aoe(cx, cy, sk.radius, sk.mult, { freeze: 2 }, hero);
      burst(cx, cy - 16, { count: 44, colors: ['#fbbf24', '#fde68a', '#d97706', '#ffffff'], speed: 440, life: 0.75, size: 6, shape: 'dot' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 6);
    } else if (fx === 'vine') {
      /* v20: 가시 덩굴 — 주위를 옭아매 기절 */
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; addEffect({ kind: 'pillar', x: hero.x + Math.cos(a) * sk.radius * 0.72, y: hero.y + Math.sin(a) * sk.radius * 0.72, dur: 0.6, color: '#22c55e' }); }
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 16, r1: sk.radius, color: sk.color, dur: 0.5 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#16a34a', dur: 0.8 });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { stun: 2.0 }, hero);
      burst(hero.x, hero.y - 20, { count: 34, colors: ['#22c55e', '#86efac', '#bbf7d0', '#ffffff'], speed: 360, life: 0.7, size: 6, grav: 20, shape: 'star' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 5);
    } else if (fx === 'sunbeam') {
      /* v20: 태양 광선 — 전방 직선 위의 모든 적을 꿰뚫는 광선 */
      const range = 560, halfW = sk.radius;
      addEffect({ kind: 'arrowFan', x: hero.x, y: hero.y - 26, ang, count: 3, range, color: '#fbbf24', dur: 0.25 });
      addEffect({ kind: 'ring', x: hero.x + Math.cos(ang) * 30, y: hero.y - 26 + Math.sin(ang) * 20, r0: 8, r1: 70, color: sk.color, dur: 0.3 });
      const ux = Math.cos(ang), uy = Math.sin(ang), sx0 = hero.x, sy0 = hero.y - 24;
      for (const e of M4.enemies) {
        if (e.dead || e.passive) continue;
        const dx = e.x - sx0, dy = e.y - e.r * 0.5 - sy0;
        const along = dx * ux + dy * uy, perp = Math.abs(dx * uy - dy * ux);
        if (along < -20 || along > range || perp > halfW + e.r) continue;
        const r = rollDamage(hero, sk.mult);
        hitEnemy(e, r.dmg, r.crit, { slot: hero.slot });
        if (!e.boss) e.stun = Math.max(e.stun, 0.3);
        addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 1.9, color: sk.color, dur: 0.28, crit: 1 });
        addEffect({ kind: 'starBurst', x: e.x, y: e.y - e.r * 0.6, r: e.r * 1.6, color: '#fde047', dur: 0.3 });
        burst(e.x, e.y - e.r * 0.6, { count: 12, colors: ['#fbbf24', '#fde68a', '#ffffff'], speed: 340, life: 0.4, size: 6, shape: 'star' });
      }
      for (let i = 0; i < 5; i++) addEffect({ kind: 'lightning', x1: sx0, y1: sy0, x2: sx0 + ux * range * (0.5 + i * 0.1), y2: sy0 + uy * range * (0.5 + i * 0.1), color: '#fbbf24', dur: 0.28, seed: rand() });
      M4.cam.shake = Math.max(M4.cam.shake, 8);
      Snd.play('crit');
    } else if (fx === 'gravity') {
      /* v20: 달의 중력 — 적을 중심으로 끌어당기며 폭발 */
      const cx = hero.x + Math.cos(ang) * 170, cy = hero.y + Math.sin(ang) * 170;
      for (const e of M4.enemies) {
        if (e.dead || e.passive || e.boss) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d > sk.radius * 2.2 || d < 1) continue;
        e.x += (cx - e.x) * 0.42; e.y += (cy - e.y) * 0.42;
        e.vx = (e.vx || 0) * 0.2; e.vy = (e.vy || 0) * 0.2;
      }
      addEffect({ kind: 'tornado', x: cx, y: cy, r: sk.radius, color: sk.color, dur: 1.6, tick: 0, mult: sk.mult, slot: hero.slot });
      addEffect({ kind: 'magicCircle', x: cx, y: cy, r: sk.radius * 0.95, color: '#c4b5fd', dur: 1.6 });
      addEffect({ kind: 'ring', x: cx, y: cy - 8, r0: sk.radius * 1.3, r1: 14, color: sk.color, dur: 0.6 });
      addEffect({ kind: 'nova', x: cx, y: cy - 14, r: sk.radius, color: sk.color, dur: 0.5 });
      aoe(cx, cy, sk.radius, sk.mult, {}, hero);
      burst(cx, cy - 16, { count: 36, colors: ['#c4b5fd', '#e9d5ff', '#ffffff', '#4c1d95'], speed: 320, life: 0.8, size: 6, grav: -30, shape: 'star' });
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 8);
    } else if (fx === 'timestop') {
      /* v20: 시간 정지 — 주위 모든 적을 4초 빙결 (보스 1.5초) */
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 14, r1: sk.radius, color: '#bae6fd', dur: 0.7 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#bae6fd', dur: 1.0 });
      addEffect({ kind: 'starBurst', x: hero.x, y: hero.y - 24, r: sk.radius * 0.95, color: '#e0f2fe', dur: 0.7 });
      addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 0.9, color: '#bae6fd' });
      for (const e of M4.enemies) {
        if (e.dead || e.passive) continue;
        if (Math.hypot(e.x - hero.x, e.y - hero.y) > sk.radius + e.r) continue;
        e.freeze = Math.max(e.freeze, e.boss ? 1.5 : 4.0);
        e.stun = Math.max(e.stun, e.boss ? 0.4 : 1.2);
        addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 1.5, color: '#bae6fd', dur: 0.3 });
      }
      aoe(hero.x, hero.y, sk.radius, sk.mult, {}, hero);
      burst(hero.x, hero.y - 26, { count: 40, colors: ['#bae6fd', '#e0f2fe', '#ffffff', '#7dd3fc'], speed: 360, life: 1.0, size: 6, grav: -20, shape: 'star' });
      addText(hero.x, hero.y - 112, '⏳ 시간 정지!', '#bae6fd', 24, true);
      Snd.play('magic'); M4.cam.shake = Math.max(M4.cam.shake, 7);
    } else if (fx === 'shadowstrike') {
      /* v20: 그림자 일격 — 전방으로 순간이동 후 착지점에 큰 일격 */
      const distDash = 230;
      const nx = clamp(hero.x + Math.cos(ang) * distDash, 60, D.WORLD.w - 60), ny = clamp(hero.y + Math.sin(ang) * distDash, 60, D.WORLD.h - 60);
      addEffect({ kind: 'boom', x: hero.x, y: hero.y - 14, r: 46, color: '#312e81', dur: 0.3 });
      for (let i = 1; i <= 4; i++) { const t2 = i / 4; addEffect({ kind: 'ring', x: hero.x + (nx - hero.x) * t2, y: hero.y + (ny - hero.y) * t2 - 14, r0: 8, r1: 46, color: sk.color, dur: 0.25 }); }
      hero.x = nx; hero.y = ny; resolveCircle(M4.world, hero);
      hero.iframe = Math.max(hero.iframe || 0, 0.5);
      addEffect({ kind: 'boom', x: hero.x, y: hero.y - 16, r: sk.radius * 0.8, color: '#312e81', dur: 0.4 });
      addEffect({ kind: 'crack', x: hero.x, y: hero.y, r: sk.radius * 1.1, dur: 0.7, seed: rand() });
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 16, r1: sk.radius * 1.15, color: sk.color, dur: 0.45 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#4f46e5', dur: 0.7 });
      aoe(hero.x, hero.y, sk.radius, sk.mult, { knock: 26, stun: 0.4 }, hero);
      burst(hero.x, hero.y - 20, { count: 40, colors: ['#312e81', '#6366f1', '#a5b4fc', '#ffffff'], speed: 460, life: 0.65, size: 7, shape: 'star' });
      Snd.play('crit'); Snd.play('slash'); M4.cam.shake = Math.max(M4.cam.shake, 11);
    } else if (fx === 'aurora') {
      /* v20: 오로라 — 넓은 오로라 폭발 + 아군 회복 */
      addEffect({ kind: 'nova', x: hero.x, y: hero.y - 22, r: sk.radius, color: sk.color, dur: 0.7 });
      addEffect({ kind: 'starBurst', x: hero.x, y: hero.y - 20, r: sk.radius * 0.95, color: '#f9a8d4', dur: 0.7 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius, color: '#a78bfa', dur: 0.9 });
      addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 1.0, color: '#f9a8d4' });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; addEffect({ kind: 'meteorFall', x: hero.x + Math.cos(a) * sk.radius * 0.7, y: hero.y + Math.sin(a) * sk.radius * 0.5, dur: 0.4 + i * 0.04, color: ['#f9a8d4', '#c4b5fd', '#7dd3fc', '#86efac'][i % 4], slim: 1 }); }
      aoe(hero.x, hero.y, sk.radius, sk.mult, { freeze: 1.5, knock: 16 }, hero);
      M4.heroes.forEach(h => { if (h.alive) { const add = Math.round(h.maxHp * 0.2); h.hp = Math.min(h.maxHp, h.hp + add); if (!h.remote) addText(h.x, h.y - 88, '+' + add, '#4ade80', 22); } });
      burst(hero.x, hero.y - 28, { count: 60, colors: ['#f9a8d4', '#c4b5fd', '#7dd3fc', '#86efac', '#fde047', '#ffffff'], speed: 460, life: 0.9, size: 7, grav: -40, shape: 'star' });
      Snd.play('magic'); Snd.play('heal'); M4.cam.shake = Math.max(M4.cam.shake, 9);
    } else if (fx === 'genesis') {
      /* v20: 천공의 심판 — 번개 6연발 + 운석 3개 + 주변 폭발 */
      const list = M4.enemies.filter(e => !e.dead && !e.passive && dist(hero, e) < 680).sort((a, b) => dist(hero, a) - dist(hero, b)).slice(0, 6);
      for (const e of list) {
        addEffect({ kind: 'lightning', x1: e.x + (rand() - 0.5) * 40, y1: e.y - 480, x2: e.x, y2: e.y - e.r * 0.6, color: '#fef08a', dur: 0.34, seed: rand(), bolt: 1 });
        addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 2.1, color: '#fde047', dur: 0.3, crit: 1 });
        const r = rollDamage(hero, sk.mult * 0.7);
        hitEnemy(e, r.dmg, r.crit, { slot: hero.slot });
        e.stun = Math.max(e.stun, e.boss ? 0.4 : 1.1);
      }
      const pts = [];
      for (let i = 0; i < list.length && pts.length < 3; i++) pts.push({ x: list[i].x, y: list[i].y });
      while (pts.length < 3) { const a = rand() * TAU, rr = 90 + rand() * sk.radius; pts.push({ x: hero.x + Math.cos(a) * rr, y: hero.y + Math.sin(a) * rr }); }
      for (let i = 0; i < pts.length; i++) {
        M4.telegraphs.push({ x: pts[i].x, y: pts[i].y, r: sk.radius * 0.62, t: 0, dur: 0.6 + i * 0.06, dmgR: rollDamage(hero, sk.mult), color: i % 2 ? '#fde047' : '#fef08a', meteor: true, stun: 0.5, slot: hero.slot });
        addEffect({ kind: 'meteorFall', x: pts[i].x, y: pts[i].y, dur: 0.6 + i * 0.06, color: i % 2 ? '#fde047' : '#fef08a' });
      }
      addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 30, r1: sk.radius * 1.5, color: '#fef08a', dur: 0.8 });
      addEffect({ kind: 'starBurst', x: hero.x, y: hero.y - 24, r: sk.radius, color: '#fef08a', dur: 0.8 });
      addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: sk.radius * 1.1, color: '#fde047', dur: 1.0 });
      addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 1.1, color: '#fef08a' });
      aoe(hero.x, hero.y, sk.radius, sk.mult * 0.6, { stun: 0.6 }, hero);
      burst(hero.x, hero.y - 30, { count: 64, colors: ['#fef08a', '#fde047', '#ffffff', '#fbbf24', '#a78bfa'], speed: 520, life: 1.0, size: 7, shape: 'star' });
      Snd.play('boom'); Snd.play('crit'); M4.cam.shake = Math.max(M4.cam.shake, 13);
    }
  }

  M4.useSkill = function (idx) {
    const hero = M4.heroes[M4.active];
    if (!hero || !hero.alive) return;
    if (hero.skillCd[idx] > 0) { if (global.M4UI) M4UI.toast('아직 쿨타임이에요 (' + hero.skillCd[idx].toFixed(1) + '초)'); return; }
    let sk = null;
    if (idx === 0) sk = D.SKILLS[hero.clsDef.skill.id];
    else {
      const sid = M4.save.skillSlot;
      if (!sid) { if (global.M4UI) M4UI.toast('🔮 상점 [마법] 탭에서 마법을 사서 E 슬롯에 장착해 보세요!'); Snd.play('ui'); return; }
      sk = D.SKILLS[sid];
    }
    if (!sk) return;
    if (M4.mp < sk.mana) { if (global.M4UI) M4UI.toast('💧 마나가 부족해요!'); Snd.play('wrong'); return; }
    M4.mp -= sk.mana;
    hero.skillCd[idx] = sk.cd * (1 - Math.min(0.45, (hero.st && hero.st.cdr) || 0));
    castSkill(hero, sk);
    addText(hero.x, hero.y - 100, sk.icon + ' ' + sk.name + '!', sk.color, 22);
    if (M4.netRole === 'guest' && global.M4Net) M4Net.guestSkill(idx, sk.id);
  };
  M4.activeAttack = function (angle) { const h = M4.heroes[M4.active]; if (h && h.alive && h.atkCd <= 0 && h.dashT <= 0) doAttack(h, angle === undefined ? null : angle, 1, false); };
  M4.heroDash = function () { heroDash(M4.heroes[M4.active]); };

  /* ============================================================ 적 */
  let uidSeq = 1;
  function enemyAiType(kind, def) {
    if (def.boss) return 'boss';
    if (def.ai) return def.ai;
    if (kind === 'slime' || kind === 'slimeking') return 'hop';
    if (kind === 'boar' || kind === 'icewolf' || kind === 'firebat' || kind === 'circuitbat' || kind === 'storyfox') return 'charger';
    if (def.ranged) return 'ranged';
    if (def.elite) return 'elite';
    return 'brute';
  }
  /* v18: 몹 레벨(lv) — 기본 레벨(def.lv)보다 높으면 체력·공격·속도·보상이 함께 커진다 */
  function spawnEnemy(kind, x, y, biome, opts) {
    const def = D.MONSTERS[kind];
    if (!def) return null;
    opts = opts || {};
    const baseLv = def.lv || 1;
    const lv = Math.max(1, Math.min((D.MAX_LEVEL || 99), opts.lv !== undefined ? opts.lv : baseLv));
    const ds = Math.max(0, lv - baseLv);
    const named = !!opts.named;
    const hpM = (1 + 0.17 * ds + 0.006 * ds * ds) * (named ? 2.6 : 1);
    const atkM = (1 + 0.11 * ds) * (named ? 1.25 : 1);
    const xpM = (1 + 0.14 * ds) * (named ? 3.2 : 1);
    const coinM = (1 + 0.10 * ds) * (named ? 2.5 : 1);
    const hp = Math.max(1, Math.round(def.hp * hpM));
    const e = {
      uid: uidSeq++, kind, def, name: named ? '우두머리 ' + def.name : def.name, x, y,
      lv, baseLv, named, xp: Math.max(0, Math.round((def.xp || 0) * xpM)), coin: Math.max(0, Math.round((def.coin || 0) * coinM)),
      homeX: opts.homeX !== undefined ? opts.homeX : x, homeY: opts.homeY !== undefined ? opts.homeY : y,
      r: def.r, hp, maxHp: hp, hpLag: hp, atk: Math.max(0, Math.round(def.atk * atkM)), spd: def.spd * Math.min(1.3, 1 + 0.018 * ds), biome: biome || 'village',
      elite: !!(def.elite || named), boss: !!def.boss, passive: !!def.passive,
      shielded: !!(def.shield || named), phaseIdx: 0, shieldQuizCd: 0, invulnT: 0,
      stun: 0, freeze: 0, flash: 0, atkCd: 0.6 + rand() * 0.7, windupT: 0, windupMax: 0, windupKind: null, windupTarget: null, windupAng: 0,
      target: null, aggroed: false, specialCd: 2.4, patCd: 1.4 + rand() * 2.2, blinkCd: 1.5 + rand() * 2.5, healCd: 3 + rand() * 3,
      animT: rand() * 10, facing: 1, spawnT: 0.45,
      wanderT: 0, wanderA: rand() * TAU, wdx: 0, wdy: 0, lookT: 0, dead: false,
      /* ---- 부드러운 움직임·유형별 AI 상태 ---- */
      vx: 0, vy: 0, aiType: enemyAiType(kind, def),
      hopPhase: rand() * TAU, hopH: 0, hoverH: 0, stepT: rand() * 0.3, ghosts: [], ghostPush: 0,
      orbitDir: rand() < 0.5 ? 1 : -1, chargeT: 0, chargeCd: 1.0 + rand() * 1.8, chargeWind: 0, chargeAng: 0, chargeMul: 2.6, chargeHit: false,
      jumpT: 0, jumpDur: 0.75, jumpX: 0, jumpY: 0, jumpTX: 0, jumpTY: 0,
      px: x, py: y, stuckT: 0
    };
    M4.enemies.push(e);
    addEffect({ kind: 'spawn', x, y: y - 8, r: def.r, color: def.color, dur: 0.45 });
    return e;
  }
  M4.spawnEnemy = spawnEnemy;

  function moveEnemy(e, dx, dy, dt, spd) {
    e.x += dx * spd * dt; e.y += dy * spd * dt;
    resolveCircle(M4.world, e);
  }
  function projKindFor(e) {
    const k = e.kind;
    if (k === 'wasp' || k === 'circuitbat' || k === 'mappixie' || k === 'hangulbee' || k === 'thunderraven') return 'sting';
    if (k === 'snowman' || k === 'frostsprite' || k === 'frostart' || k === 'icedragon' || k === 'steamjelly' || k === 'moondragon' || k === 'frostbehemoth') return 'ice';
    if (k === 'imp' || k === 'demonking' || k === 'chronoknight' || k === 'flamepriest' || k === 'magmaoverlord') return 'fire';
    if (k === 'pageowl' || k === 'storykeeper' || k === 'bookwyrm' || k === 'paperdragon') return 'orb';
    if (k === 'wordqueen' || k === 'hangeulking' || k === 'spellspirit' || k === 'starsiren' || k === 'tempestqueen') return 'magic';
    if (k === 'mushroom' || k === 'cactustitan') return 'spore';
    if (k === 'cactusfairy') return 'needle';
    if (k === 'researchdrone') return 'laser';
    if (k === 'plasmabot') return 'plasma';
    return 'rock';
  }
  function enemyShot(e, tx, ty, spd, dmg) {
    const ang = Math.atan2(ty - (e.y - 22), tx - e.x);
    M4.projectiles.push({ from: 'enemy', kind: projKindFor(e), x: e.x, y: e.y - e.r * 0.7, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: e.boss ? 12 : 10, dmg, life: 2.8, color: e.def.color });
    Snd.play('magic');
  }
  function radialShot(e, n, spd, dmg) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rand() * 0.2;
      M4.projectiles.push({ from: 'enemy', kind: projKindFor(e), x: e.x, y: e.y - e.r * 0.7, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: e.boss ? 12 : 10, dmg, life: 3.0, color: e.def.color });
    }
    Snd.play('magic');
  }
  /* v18: 부채꼴 탄막 (3발·5발) — 마법진을 펼치고 그 색의 탄을 부채꼴로 발사 */
  function enemyFan(e, tgt, n, spread, spd, dmg) {
    const k = n || 3, sp = spread || 0.3;
    const ang = Math.atan2((tgt.y - 22) - (e.y - e.r * 0.7), tgt.x - e.x);
    addEffect({ kind: 'magicCircle', x: e.x, y: e.y, r: e.r * 1.9, color: e.def.color, dur: 0.35 });
    addEffect({ kind: 'ring', x: e.x, y: e.y - e.r * 0.6, r0: 8, r1: 48, color: e.def.color, dur: 0.3 });
    for (let i = 0; i < k; i++) {
      const a = ang + (i - (k - 1) / 2) * sp;
      M4.projectiles.push({ from: 'enemy', kind: projKindFor(e), x: e.x, y: e.y - e.r * 0.7, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 10, dmg, life: 2.8, color: e.def.color });
    }
    burst(e.x + Math.cos(ang) * 20, e.y - e.r * 0.7 + Math.sin(ang) * 14, { count: 8, colors: [e.def.color, '#ffffff'], speed: 200, life: 0.3, size: 5, ang, spread: k * sp + 0.3, shape: 'star' });
    Snd.play('magic');
  }
  function summonMinions(e, kind, n) {
    for (let i = 0; i < n; i++) {
      if (M4.enemies.length > 70) break;
      const a = rand() * TAU, d = e.r + 70;
      const m = spawnEnemy(kind, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, e.biome, { homeX: e.x, homeY: e.y });
      if (m) { m.aggroed = true; m.target = e.target; }
    }
  }
  function addTelegraph(x, y, r, dur, dmg, color, extra) {
    M4.telegraphs.push(Object.assign({ x, y, r, t: 0, dur, dmg, color, t0: 0 }, extra || {}));
  }
  function bossSpecial(e, tgt) {
    const k = e.kind;
    if (k === 'goldgolem') {
      addTelegraph(tgt.x, tgt.y, 150, 0.95, e.atk * 1.15, '#fbbf24');
      for (let i = 0; i < 3; i++) enemyShot(e, tgt.x + (rand() - 0.5) * 180, tgt.y + (rand() - 0.5) * 180, 300, e.atk * 0.7);
      if (e.phaseIdx >= 1) summonMinions(e, 'scarab', 2);
    } else if (k === 'icedragon') {
      const n = e.phaseIdx >= 1 ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const h = M4.heroes[Math.floor(rand() * Math.max(1, M4.heroes.length))];
        const bx = h && h.alive ? h.x : e.x, by = h && h.alive ? h.y : e.y;
        addTelegraph(clamp(bx + (rand() - 0.5) * 220, 60, D.WORLD.w - 60), clamp(by + (rand() - 0.5) * 220, 60, D.WORLD.h - 60), 115, 1.0, e.atk * 0.9, '#7dd3fc');
      }
      radialShot(e, e.phaseIdx >= 1 ? 12 : 8, 300, e.atk * 0.65);
    } else if (k === 'demonking') {
      if (e.phaseIdx === 0) {
        radialShot(e, 10, 320, e.atk * 0.6);
        addTelegraph(tgt.x, tgt.y, 140, 0.85, e.atk * 1.0, '#f43f5e');
      } else if (e.phaseIdx === 1) {
        for (let i = 0; i < 5; i++) addTelegraph(tgt.x + (rand() - 0.5) * 440, tgt.y + (rand() - 0.5) * 440, 120, 1.0, e.atk * 0.9, '#fb923c');
        summonMinions(e, 'imp', 2);
      } else {
        radialShot(e, 14, 350, e.atk * 0.65);
        for (let i = 0; i < 6; i++) addTelegraph(tgt.x + (rand() - 0.5) * 500, tgt.y + (rand() - 0.5) * 500, 125, 0.95, e.atk * 0.95, '#f43f5e');
        summonMinions(e, 'imp', 3);
      }
      Snd.play('boss');
    } else if (k === 'moondragon') {
      /* 달빛 드래곤: 달빛 폭포(예고 원) + 원형 탄막, 2페이즈부터 회로 박쥐 소환 */
      const n = e.phaseIdx >= 1 ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const h = M4.heroes[Math.floor(rand() * Math.max(1, M4.heroes.length))];
        const bx = h && h.alive ? h.x : e.x, by = h && h.alive ? h.y : e.y;
        addTelegraph(clamp(bx + (rand() - 0.5) * 220, 60, D.WORLD.w - 60), clamp(by + (rand() - 0.5) * 220, 60, D.WORLD.h - 60), 115, 1.0, e.atk * 0.9, '#c4b5fd');
      }
      radialShot(e, e.phaseIdx >= 1 ? 12 : 8, 300, e.atk * 0.65);
      if (e.phaseIdx >= 2) summonMinions(e, 'circuitbat', 2);
      Snd.play('boss');
    } else if (k === 'chronoknight') {
      /* 시간의 기사: 시계바늘 돌진 예고 + 탄막, 2페이즈부터 토기 병사 소환 */
      if (e.phaseIdx === 0) {
        radialShot(e, 8, 320, e.atk * 0.6);
        addTelegraph(tgt.x, tgt.y, 140, 0.85, e.atk * 1.05, '#fbbf24');
      } else if (e.phaseIdx === 1) {
        for (let i = 0; i < 4; i++) addTelegraph(tgt.x + (rand() - 0.5) * 420, tgt.y + (rand() - 0.5) * 420, 120, 1.0, e.atk * 0.9, '#f59e0b');
        summonMinions(e, 'terracotta', 2);
      } else {
        radialShot(e, 14, 350, e.atk * 0.65);
        for (let i = 0; i < 5; i++) addTelegraph(tgt.x + (rand() - 0.5) * 480, tgt.y + (rand() - 0.5) * 480, 125, 0.95, e.atk * 0.95, '#fbbf24');
        summonMinions(e, 'terracotta', 3);
      }
      Snd.play('boss');
    } else if (k === 'bookwyrm') {
      /* 책의 용: 쏟아지는 페이지(예고 원) + 원형 탄막, 2페이즈부터 책벌레 소환 */
      const n = e.phaseIdx >= 1 ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const h = M4.heroes[Math.floor(rand() * Math.max(1, M4.heroes.length))];
        const bx = h && h.alive ? h.x : e.x, by = h && h.alive ? h.y : e.y;
        addTelegraph(clamp(bx + (rand() - 0.5) * 220, 60, D.WORLD.w - 60), clamp(by + (rand() - 0.5) * 220, 60, D.WORLD.h - 60), 115, 1.0, e.atk * 0.9, '#6ee7b7');
      }
      radialShot(e, e.phaseIdx >= 1 ? 12 : 8, 300, e.atk * 0.65);
      if (e.phaseIdx >= 2) summonMinions(e, 'bookworm', 2);
      Snd.play('boss');
    } else if (k === 'hangeulking') {
      /* 한글 대왕: 자모 탄막 + 내리치는 글자 예고, 2페이즈부터 맞춤법 정령 소환 */
      if (e.phaseIdx === 0) {
        radialShot(e, 9, 320, e.atk * 0.6);
        addTelegraph(tgt.x, tgt.y, 145, 0.85, e.atk * 1.05, '#c4b5fd');
      } else if (e.phaseIdx === 1) {
        for (let i = 0; i < 5; i++) addTelegraph(tgt.x + (rand() - 0.5) * 440, tgt.y + (rand() - 0.5) * 440, 120, 1.0, e.atk * 0.9, '#a78bfa');
        summonMinions(e, 'spellspirit', 2);
      } else {
        radialShot(e, 14, 350, e.atk * 0.65);
        for (let i = 0; i < 6; i++) addTelegraph(tgt.x + (rand() - 0.5) * 500, tgt.y + (rand() - 0.5) * 500, 125, 0.95, e.atk * 0.95, '#c4b5fd');
        summonMinions(e, 'spellspirit', 3);
      }
      Snd.play('boss');
    } else if (k === 'cactustitan') {
      /* 선인장 거인왕: 가시 폭풍(부채꼴 5~7발) + 내리찍기 예고 + 2페이즈부터 선인장 요정 소환 */
      enemyFan(e, tgt, e.phaseIdx >= 1 ? 7 : 5, 0.22, 320, e.atk * 0.7);
      addTelegraph(tgt.x, tgt.y, 150, 0.9, e.atk * 1.1, '#22c55e', { slam: 1 });
      if (e.phaseIdx >= 1) summonMinions(e, 'cactusfairy', 2);
      Snd.play('boss');
    } else if (k === 'frostbehemoth') {
      /* 빙하 괴수: 얼음 파도(예고 원 5개) + 원형 냉기 탄막 + 2페이즈부터 눈늑대 소환 */
      for (let i = 0; i < (e.phaseIdx >= 1 ? 5 : 4); i++) addTelegraph(tgt.x + (rand() - 0.5) * 380, tgt.y + (rand() - 0.5) * 380, 125, 1.0, e.atk * 0.9, '#7dd3fc');
      radialShot(e, e.phaseIdx >= 1 ? 14 : 10, 300, e.atk * 0.62);
      if (e.phaseIdx >= 1) summonMinions(e, 'snowwolf', 2);
      Snd.play('boss');
    } else if (k === 'magmaoverlord') {
      /* 용암 대군주: 불기둥 예고 + 화염 부채꼴 + 2페이즈부터 불꽃 주술사·용암 슬라임 소환 */
      if (e.phaseIdx === 0) {
        radialShot(e, 12, 320, e.atk * 0.6);
        addTelegraph(tgt.x, tgt.y, 150, 0.85, e.atk * 1.05, '#f97316');
      } else if (e.phaseIdx === 1) {
        for (let i = 0; i < 5; i++) addTelegraph(tgt.x + (rand() - 0.5) * 440, tgt.y + (rand() - 0.5) * 440, 125, 1.0, e.atk * 0.9, '#fb923c');
        enemyFan(e, tgt, 5, 0.24, 330, e.atk * 0.65);
        summonMinions(e, 'flamepriest', 1);
      } else {
        radialShot(e, 16, 350, e.atk * 0.65);
        for (let i = 0; i < 6; i++) addTelegraph(tgt.x + (rand() - 0.5) * 500, tgt.y + (rand() - 0.5) * 500, 130, 0.95, e.atk * 0.95, '#f43f5e');
        enemyFan(e, tgt, 7, 0.2, 350, e.atk * 0.7);
        summonMinions(e, 'magmaslime', 2);
      }
      Snd.play('boss');
    } else if (k === 'tempestqueen') {
      /* 폭풍의 여왕: 번개 폭풍(예고 원 다수) + 원형 탄막 + 순간이동 + 2페이즈부터 번개 까마귀 소환 */
      if (e.phaseIdx >= 1) {
        const nx = clamp(tgt.x + (rand() < 0.5 ? 210 : -210), 80, D.WORLD.w - 80), ny = clamp(tgt.y - 120, 80, D.WORLD.h - 80);
        addEffect({ kind: 'starBurst', x: e.x, y: e.y - e.r * 0.5, r: 130, color: '#a78bfa', dur: 0.35 });
        addEffect({ kind: 'smoke', x: e.x, y: e.y - e.r * 0.4, r: e.r, color: '#a78bfa', dur: 0.4, seed: rand() });
        e.x = nx; e.y = ny; e.spawnT = 0.2;
        addEffect({ kind: 'ring', x: e.x, y: e.y - 10, r0: 130, r1: 16, color: '#fde047', dur: 0.35 });
      }
      for (let i = 0; i < (e.phaseIdx >= 2 ? 7 : e.phaseIdx >= 1 ? 5 : 4); i++) {
        const h = M4.heroes[Math.floor(rand() * Math.max(1, M4.heroes.length))];
        const bx = h && h.alive ? h.x : e.x, by = h && h.alive ? h.y : e.y;
        addTelegraph(clamp(bx + (rand() - 0.5) * 260, 60, D.WORLD.w - 60), clamp(by + (rand() - 0.5) * 260, 60, D.WORLD.h - 60), 110, 0.95, e.atk * 0.85, '#fde047', { bolt: 1 });
      }
      radialShot(e, e.phaseIdx >= 1 ? 14 : 10, 320, e.atk * 0.6);
      if (e.phaseIdx >= 2) summonMinions(e, 'thunderraven', 2);
      Snd.play('boss');
    }
  }

  function resolveEnemyAttack(e, tgt) {
    if (e.windupKind === 'shoot') {
      const t = e.windupTarget && e.windupTarget.alive ? e.windupTarget : tgt;
      if (t) enemyShot(e, t.x + (rand() - 0.5) * 30, t.y + (rand() - 0.5) * 30, e.def.projSpd || 300, e.atk);
      /* 반동으로 살짝 뒤로 밀리는 킥 */
      if (t) { const a = Math.atan2(t.y - e.y, t.x - e.x); e.vx -= Math.cos(a) * e.spd * 0.6; e.vy -= Math.sin(a) * e.spd * 0.6; }
    } else if (e.windupKind === 'fan') {
      /* v18: 부채꼴 탄막 (3발·5발) */
      const t = e.windupTarget && e.windupTarget.alive ? e.windupTarget : tgt;
      if (t) enemyFan(e, t, e.def.fanN || 3, e.def.fanSpread || 0.3, e.def.projSpd || 300, e.atk);
      if (t) { const a = Math.atan2(t.y - e.y, t.x - e.x); e.vx -= Math.cos(a) * e.spd * 0.5; e.vy -= Math.sin(a) * e.spd * 0.5; }
    } else if (e.windupKind === 'spin') {
      /* v18: 회전 소용돌이 — 몸 주변을 휘몰아치는 범위 공격 */
      const rad = e.r + 130;
      addEffect({ kind: 'spin', x: e.x, y: e.y - e.r * 0.45, r: rad, color: e.def.color, dur: 0.5 });
      addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 20, r1: rad, color: e.def.color, dur: 0.4 });
      burst(e.x, e.y - e.r * 0.5, { count: 18, colors: [e.def.color, '#ffffff', '#fde047'], speed: 320, life: 0.45, size: 6, shape: 'star' });
      for (const h of M4.heroes) { if (!h.alive) continue; if (Math.hypot(h.x - e.x, h.y - e.y) < rad + 12) hurtHero(h, e.atk * 1.05, e); }
      M4.cam.shake = Math.max(M4.cam.shake, 6);
      Snd.play('slash');
    } else {
      let t = e.windupTarget; if (!t || !t.alive) t = e.target;
      const ang = e.windupAng !== undefined && e.windupT > -1 ? e.windupAng : (t ? Math.atan2(t.y - e.y, t.x - e.x) : e.facing > 0 ? 0 : Math.PI);
      const a2 = t ? Math.atan2(t.y - e.y, t.x - e.x) : ang;
      addEffect({ kind: 'eslash', x: e.x, y: e.y - e.r * 0.5, ang: a2, range: e.def.range + e.r + 10, color: e.def.color, dur: 0.2 });
      /* 공격과 동시에 앞으로 파고드는 런지 */
      if (t) { e.vx += Math.cos(a2) * e.spd * 1.2; e.vy += Math.sin(a2) * e.spd * 1.2; }
      if (t && t.alive && dist(e, t) < e.def.range + e.r + 36) hurtHero(t, e.atk, e);
      Snd.play('slash');
    }
    e.windupKind = null; e.windupTarget = null; e.windupMax = 0;
  }

  function startEnemyWindup(e, kind, tgt, ai) {
    const def = e.def;
    let w = def.windup || 0.3;
    if (ai === 'charger') w = 0.42;
    if (kind === 'fan') w = (def.windup || 0.3) + 0.16;
    if (kind === 'spin') w = 0.7;
    const wk = (D.DIFF && D.DIFF.windup) || 0.9;   /* v19: 공격 예고가 10% 빨라짐 */
    w *= wk;
    e.windupT = w; e.windupMax = w; e.windupKind = kind; e.windupTarget = tgt;
    e.windupAng = tgt ? Math.atan2(tgt.y - e.y, tgt.x - e.x) : (e.facing > 0 ? 0 : Math.PI);
    e.atkCd = def.atkCd * (e.shielded ? 1.5 : 1) * ((D.DIFF && D.DIFF.atkCd) || 0.9) * (0.9 + rand() * 0.2);
  }

  function updateEnemy(e, dt) {
    if (e.dead) return;
    e.px = e.x; e.py = e.y;
    e.animT += dt; e.flash = Math.max(0, e.flash - dt); e.atkCd = Math.max(0, e.atkCd - dt);
    e.shieldQuizCd = Math.max(0, e.shieldQuizCd - dt); e.invulnT = Math.max(0, e.invulnT - dt);
    if (e.patCd > 0) e.patCd -= dt;
    if (e.blinkCd > 0) e.blinkCd -= dt;
    if (e.healCd > 0) e.healCd -= dt;
    if (e.ghosts && e.ghosts.length) { for (const g of e.ghosts) g.t -= dt; if (e.ghosts[0].t <= 0) e.ghosts = e.ghosts.filter(g => g.t > 0); }
    /* 지연 감소 체력바(잔상) */
    if (e.hpLag === undefined) e.hpLag = e.hp;
    if (e.hpLag < e.hp) e.hpLag = e.hp;
    else if (e.hpLag > e.hp) e.hpLag = Math.max(e.hp, e.hpLag - (e.maxHp * 0.16 + 24) * dt - (e.hpLag - e.hp) * Math.min(1, dt * 2.4));
    if (e.chargeCd > 0) e.chargeCd -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; return; }
    if (e.passive) { e.hp = e.maxHp; e.hpLag = e.maxHp; return; }
    if (e.stun > 0) { e.stun -= dt; e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt); e.hopH = Math.max(0, (e.hopH || 0) - 120 * dt); return; }
    if (e.freeze > 0) { e.freeze -= dt; e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt); return; }
    const def = e.def;
    const ai = e.aiType || 'brute';
    if (def.hover) e.hoverH = Math.sin(M4.time * 2.2 + e.uid * 1.3) * 5;
    let tgt = e.target;
    if (tgt && !tgt.alive) { tgt = null; e.target = null; }
    /* 리쉬: 너무 멀어진 대상은 놓치고 자기 자리로 돌아간다 */
    if (tgt && dist(e, tgt) > (e.boss ? 1250 : e.elite ? 1000 : 900)) {
      tgt = null; e.target = null; e.aggroed = false; e.windupT = 0; e.windupMax = 0;
      e.chargeWind = 0; e.chargeT = 0; e.jumpT = 0; e.hopH = 0;
      if (e.boss && M4.boss === e) M4.boss = null;
    }
    if (!tgt) {
      let bd = (e.boss ? def.aggro * 1.4 : (e.elite ? def.aggro * 1.3 : def.aggro)) * ((D.DIFF && D.DIFF.aggro) || 1.08);
      for (const h of M4.heroes) {
        if (!h.alive) continue;
        const d = dist(e, h);
        if (d < bd) { bd = d; tgt = h; }
      }
      if (tgt) {
        e.target = tgt; e.aggroed = true;
        if (e.boss && M4.boss !== e) { M4.boss = e; if (global.M4UI) M4UI.banner('⚠️ ' + e.name + ' 전투 시작!', '#fb7185'); Snd.play('boss'); }
      }
    }
    if (!tgt && e.aggroed) {
      const anyNear = M4.heroes.some(h => h.alive && dist(e, h) < 950);
      if (anyNear) { tgt = M4.heroes.find(h => h.alive); e.target = tgt || null; }
      else { e.aggroed = false; if (e.boss && M4.boss === e) M4.boss = null; }
    }
    /* ---- 비전투: 곡선 배회 + 정지-두리번 ---- */
    if (!tgt) {
      if (!e.passive) {
        const dh = Math.hypot(e.homeX - e.x, e.homeY - e.y);
        let tvx = 0, tvy = 0;
        if (dh > (e.boss || e.elite ? 70 : 90)) {
          const hs = e.spd * (e.boss || e.elite ? 0.8 : 0.5);
          tvx = (e.homeX - e.x) / dh * hs; tvy = (e.homeY - e.y) / dh * hs;
        } else if (!e.boss && !e.elite) {
          e.wanderT -= dt;
          if (e.wanderT <= 0) {
            e.wanderT = 1.8 + rand() * 2.8;
            if (rand() < 0.42) { e.wdx = 0; e.wdy = 0; e.lookT = 1.0 + rand() * 1.2; }
            else { e.wanderA = (e.wanderA === undefined ? rand() * TAU : e.wanderA) + (rand() - 0.5) * 2.4; e.wdx = Math.cos(e.wanderA); e.wdy = Math.sin(e.wanderA); e.lookT = 0; }
          }
          if (e.lookT > 0) {
            e.lookT -= dt; e.wdx = 0; e.wdy = 0;
            e.facing = Math.sin(e.wanderT * 5.5 + e.uid) > 0 ? 1 : -1;   /* 두리번 */
          } else if (e.wdx || e.wdy) {
            /* 곡선 배회: 진행 방향에 사인파를 더해 부드럽게 휘어짐 */
            const cur = Math.atan2(e.wdy, e.wdx) + Math.sin(M4.time * 1.3 + e.homeX * 0.01) * 0.55;
            tvx = Math.cos(cur) * e.spd * 0.34; tvy = Math.sin(cur) * e.spd * 0.34;
            if (dh > 90) { tvx += (e.homeX - e.x) / dh * e.spd * 0.25; tvy += (e.homeY - e.y) / dh * e.spd * 0.25; }
          }
        }
        steerVel(e, tvx, tvy, dt, 4.5);
        const sp = Math.hypot(e.vx, e.vy);
        if (sp > 4) { e.x += e.vx * dt; e.y += e.vy * dt; resolveCircle(M4.world, e); }
        if (ai === 'hop' && sp > 6) { e.hopPhase += dt * 5.2; e.hopH = Math.max(0, Math.sin(e.hopPhase)) * 10; } else if (ai === 'hop') e.hopH = 0;
      }
      return;
    }
    e.aggroed = true; e.facing = tgt.x < e.x ? -1 : 1;
    const d = dist(e, tgt);
    if (e.boss) M4.boss = e;

    /* ---- v18 순간이동(블링크): 반짝 사라져 대상 옆·뒤로 재등장 ---- */
    if (def.blink && !e.boss && e.blinkCd <= 0 && d > 90 && e.windupT <= 0 && e.chargeT <= 0 && e.jumpT <= 0 && e.chargeWind <= 0) {
      e.blinkCd = 4.5 + rand() * 1.8;
      const back = Math.atan2(e.y - tgt.y, e.x - tgt.x) + (rand() < 0.5 ? 0.85 : -0.85) + (rand() - 0.5) * 0.5;
      const dd = 62 + rand() * 30;
      const nx = clamp(tgt.x + Math.cos(back) * dd, 40, D.WORLD.w - 40), ny = clamp(tgt.y + Math.sin(back) * dd, 40, D.WORLD.h - 40);
      addEffect({ kind: 'ring', x: e.x, y: e.y - e.r * 0.5, r0: e.r * 0.5, r1: e.r * 2.4, color: def.color, dur: 0.35 });
      addEffect({ kind: 'smoke', x: e.x, y: e.y - e.r * 0.4, r: e.r, color: def.color, dur: 0.4, seed: rand() });
      addEffect({ kind: 'starBurst', x: e.x, y: e.y - e.r * 0.5, r: e.r * 2, color: def.color, dur: 0.3 });
      burst(e.x, e.y - e.r * 0.5, { count: 10, colors: [def.color, '#ffffff'], speed: 220, life: 0.4, size: 5, shape: 'star' });
      e.x = nx; e.y = ny; e.vx = 0; e.vy = 0; e.spawnT = 0.22;
      addEffect({ kind: 'magicCircle', x: e.x, y: e.y, r: e.r * 2.0, color: def.color, dur: 0.35 });
      addEffect({ kind: 'ring', x: e.x, y: e.y - e.r * 0.5, r0: e.r * 2.3, r1: e.r * 0.5, color: '#ffffff', dur: 0.3 });
      Snd.play('teleport');
    }
    /* ---- v18 회복 펄스 (별빛 세이렌·구름 슬라임): 주변 몹 체력 회복 ---- */
    if (def.healPulse && e.healCd <= 0) {
      e.healCd = 6.5;
      let healed = 0;
      for (const o of M4.enemies) {
        if (o.dead || o === e || o.passive || o.hp >= o.maxHp) continue;
        if (Math.hypot(o.x - e.x, o.y - e.y) < 260) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.12); healed++;
          addEffect({ kind: 'ring', x: o.x, y: o.y - 8, r0: 8, r1: 58, color: '#4ade80', dur: 0.5 });
        }
      }
      if (healed) {
        addEffect({ kind: 'ring', x: e.x, y: e.y - 10, r0: 24, r1: 250, color: '#4ade80', dur: 0.6 });
        addEffect({ kind: 'pillar', x: e.x, y: e.y, dur: 0.6, color: '#86efac' });
        addText(e.x, e.y - e.r - 34, '💚 회복의 노래', '#86efac', 18);
        Snd.play('heal');
      }
    }
    /* ---- v18 낙뢰(번개 까마귀): 대상 뒤로 이어지는 3연 낙뢰 예고 ---- */
    if (def.pattern === 'bolt' && e.patCd <= 0 && d < 440 && d > 60 && e.windupT <= 0 && e.chargeT <= 0 && e.jumpT <= 0 && e.chargeWind <= 0) {
      e.patCd = 4.4 + rand() * 1.6;
      const ang0 = Math.atan2(tgt.y - e.y, tgt.x - e.x);
      for (let i = 0; i < 3; i++) {
        const dd = d * (0.55 + i * 0.2) + 10;
        addTelegraph(clamp(e.x + Math.cos(ang0) * dd, 30, D.WORLD.w - 30), clamp(e.y + Math.sin(ang0) * dd, 30, D.WORLD.h - 30), 62, 0.62 + i * 0.08, e.atk * 0.8, '#fde047', { bolt: 1 });
      }
      addEffect({ kind: 'lightning', x1: e.x, y1: e.y - e.r, x2: tgt.x, y2: tgt.y - 20, color: '#fde047', dur: 0.22, seed: rand() });
      burst(e.x, e.y - e.r * 0.6, { count: 8, colors: ['#fde047', '#ffffff'], speed: 240, life: 0.35, size: 5, shape: 'star' });
      Snd.play('magic');
    }

    /* ---- 엘리트 점프 슬램: 도약 중 ---- */
    if (e.jumpT > 0) {
      e.jumpT -= dt;
      const jp = 1 - Math.max(0, e.jumpT) / (e.jumpDur || 0.75);
      e.x = e.jumpX + (e.jumpTX - e.jumpX) * jp;
      e.y = e.jumpY + (e.jumpTY - e.jumpY) * jp;
      e.hopH = Math.sin(jp * Math.PI) * 95;
      e.vx = 0; e.vy = 0;
      if (e.jumpT <= 0) {
        e.hopH = 0; resolveCircle(M4.world, e);
        burst(e.x, e.y, { count: 18, colors: ['#e2e8f0', '#fde047', def.color], speed: 300, life: 0.5, size: 6 });
        addEffect({ kind: 'crack', x: e.x, y: e.y, r: e.r * 2.2, dur: 0.6, seed: rand() });
        addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 12, r1: e.r * 3.4, color: def.color, dur: 0.36 });
        M4.cam.shake = Math.max(M4.cam.shake, 7);
      }
      return;
    }
    /* ---- 돌진(차지): 예고 후 직선 돌파 (잔상 + 충돌 충격파) ---- */
    if (e.chargeT > 0) {
      e.chargeT -= dt;
      e.vx = Math.cos(e.chargeAng) * e.spd * e.chargeMul;
      e.vy = Math.sin(e.chargeAng) * e.spd * e.chargeMul;
      e.x += e.vx * dt; e.y += e.vy * dt; resolveCircle(M4.world, e);
      /* 잔상 트레일 */
      e.ghostPush -= dt;
      if (e.ghostPush <= 0) { e.ghostPush = 0.045; e.ghosts.push({ x: e.x, y: e.y, t: 0.26 }); if (e.ghosts.length > 6) e.ghosts.shift(); }
      if (rand() < dt * 26) footDust(e.x, e.y, e.biome, true);
      if (!e.chargeHit && tgt.alive && dist(e, tgt) < e.r + tgt.r + 16) {
        e.chargeHit = true;
        addEffect({ kind: 'eslash', x: e.x, y: e.y - e.r * 0.5, ang: e.chargeAng, range: e.r + 34, color: def.color, dur: 0.2 });
        addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 12, r1: e.r * 2.6, color: def.color, dur: 0.3 });
        burst(e.x, e.y - e.r * 0.4, { count: 14, colors: [def.color, '#ffffff', '#fde047'], speed: 360, life: 0.4, size: 6 });
        hurtHero(tgt, e.atk * 1.12, e);
        M4.cam.shake = Math.max(M4.cam.shake, 6);
        Snd.play('slash');
      }
      if (e.chargeT <= 0) {
        e.vx *= 0.2; e.vy *= 0.2; e.chargeCd = 2.4 + rand() * 1.6;
        addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 10, r1: e.r * 2.4, color: def.color, dur: 0.3 });
        burst(e.x, e.y - 6, { count: 8, colors: [def.color, '#ffffff'], speed: 200, life: 0.35, size: 5, grav: 120 });
      }
      return;
    }
    /* ---- 충전 중: 돌진 전 웅크림(예고) ---- */
    if (e.chargeWind > 0) {
      e.chargeWind -= dt;
      e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt);
      if (rand() < dt * 18) burst(e.x + (rand() - 0.5) * e.r * 2, e.y - 2, { count: 1, colors: [def.color, '#ffffff'], speed: 55, life: 0.3, size: 4, grav: -90 });
      if (tgt.alive) e.chargeAng += angDiff(Math.atan2(tgt.y - e.y, tgt.x - e.x), e.chargeAng) * Math.min(1, dt * 6);
      if (e.chargeWind <= 0) { e.chargeT = 0.34; e.chargeHit = false; e.chargeMul = e.elite ? 3.0 : 2.65; Snd.play('dash'); }
      return;
    }
    /* ---- 공격 예고(윈드업) ---- */
    if (e.windupT > 0) {
      e.windupT -= dt;
      e.vx *= Math.pow(0.04, dt); e.vy *= Math.pow(0.04, dt);
      if (e.windupT <= 0) resolveEnemyAttack(e, tgt);
      return;
    }
    /* ---- v18 회전 소용돌이형: 몸을 둘러싸고 회전 예고 후 광역 타격 ---- */
    if (def.pattern === 'spin' && e.patCd <= 0 && d < e.r + 150) {
      e.patCd = 4.2 + rand() * 1.5;
      startEnemyWindup(e, 'spin', tgt, ai);
      return;
    }
    const sm = e.shielded ? 0.5 : 1;
    let tx = 0, ty = 0, accel = 6;
    const ux = (tgt.x - e.x) / (d || 1), uy = (tgt.y - e.y) / (d || 1);

    if (ai === 'hop') {
      /* 슬라임: 깡충깡충 호핑 (바닥 박차기 → 포물선 점프) */
      e.hopPhase += dt * (e.elite ? 5.4 : 6.2);
      const s = Math.sin(e.hopPhase);
      const air = Math.max(0, s);
      e.hopH = air * (e.elite ? 20 : 14);
      if (d > def.range * 0.68 + e.r) {
        const hopSpd = e.spd * (0.35 + 1.15 * air) * sm;
        tx = ux * hopSpd; ty = uy * hopSpd;
      }
      accel = 18;
      if (e.atkCd <= 0 && d <= def.range + e.r + 10) startEnemyWindup(e, 'melee', tgt, ai);
    } else if (ai === 'charger') {
      /* 돌진형 (멧돼지·얼음늑대·화염박쥐·눈늑대·번개까마귀): 중거리에서 웅크림 → 돌진, zigzag 형은 사인 궤적 */
      if (e.chargeCd <= 0 && d < 310 && d > 70) {
        e.chargeWind = 0.5 * ((D.DIFF && D.DIFF.windup) || 0.9); e.chargeAng = Math.atan2(tgt.y - e.y, tgt.x - e.x); e.chargeCd = 2.9 + rand() * 1.5;
        return;
      }
      const wz = def.zigzag ? Math.sin(M4.time * 6 + e.uid * 1.9) * 0.62 : 0;
      if (d > 140) { tx = (ux - uy * wz) * e.spd * 0.82 * sm; ty = (uy + ux * wz) * e.spd * 0.82 * sm; }
      else { tx = (-uy * e.orbitDir - ux * wz * 0.5) * e.spd * 0.35; ty = (ux * e.orbitDir + uy * wz * 0.5) * e.spd * 0.35; }
      accel = 6.5;
      if (e.atkCd <= 0 && d <= def.range + e.r + 10) startEnemyWindup(e, 'melee', tgt, ai);
    } else if (ai === 'strafe') {
      /* v18: 스트레이프형 (고블린·모래 전갈·청자 도깨비) — 빠른 좌우 회전 + 파고들기 돌진 */
      const want = def.range + e.r + 30;
      if (e.chargeCd <= 0 && def.pattern === 'dash' && d < 240 && d > 80) {
        e.chargeCd = 2.4 + rand() * 1.3; e.chargeWind = 0.34 * ((D.DIFF && D.DIFF.windup) || 0.9); e.chargeAng = Math.atan2(tgt.y - e.y, tgt.x - e.x);
        return;
      }
      if (d > want) { tx = (ux - uy * e.orbitDir * 0.8) * e.spd * 0.95; ty = (uy + ux * e.orbitDir * 0.8) * e.spd * 0.95; }
      else { tx = -uy * e.orbitDir * e.spd * 0.95 - ux * e.spd * 0.1; ty = ux * e.orbitDir * e.spd * 0.95 - uy * e.spd * 0.1; }
      accel = 11;
      if (e.atkCd <= 0 && d <= def.range + e.r + 14) startEnemyWindup(e, 'melee', tgt, ai);
    } else if (ai === 'ranged' || (ai === 'boss' && def.ranged)) {
      /* 원거리·마법형: 거리 유지 + 원형 선회(부유감) */
      const near = def.range * 0.4, far = def.range * 0.82;
      const orbit = e.orbitDir * (0.34 + 0.16 * Math.sin(M4.time * 0.8 + e.uid * 1.3));
      let mvx = 0, mvy = 0;
      if (d > far) { mvx += ux; mvy += uy; }
      else if (d < near) { mvx -= ux * 1.15; mvy -= uy * 1.15; }
      mvx += -uy * orbit; mvy += ux * orbit;
      const ml = Math.hypot(mvx, mvy) || 1;
      tx = mvx / ml * e.spd * 0.86 * sm; ty = mvy / ml * e.spd * 0.86 * sm;
      accel = 4.2;
      /* 벽에 막혀 제자리면 선회 방향 전환 */
      const moved = Math.hypot(e.x - (e.px !== undefined ? e.px : e.x), e.y - (e.py !== undefined ? e.py : e.y));
      if (moved < 0.3 && Math.hypot(e.vx, e.vy) > 10) e.orbitDir *= -1;
      if (e.atkCd <= 0 && d < def.range + 70) startEnemyWindup(e, def.pattern === 'fan' ? 'fan' : 'shoot', tgt, ai);
    } else {
      /* 근접 브루트·엘리트·보스: 약한 사인 위빙으로 접근 */
      const want = def.range * 0.72 + e.r;
      const weave = (e.elite || e.boss) ? 0 : Math.sin(M4.time * 1.5 + e.uid * 1.7) * 0.26;
      if (d > want) { tx = (ux - uy * weave) * e.spd * sm; ty = (uy + ux * weave) * e.spd * sm; }
      else if (d < want * 0.55 && !e.boss) { tx = -ux * e.spd * 0.5; ty = -uy * e.spd * 0.5; }
      accel = e.boss ? 3.4 : 5.5;
      /* 엘리트(근접)·점프 강타형: 일정 간격으로 점프 슬램 예고 → 도약 → 착지 충격파 */
      if (!def.ranged && d > 55 && d < 380 && ((e.elite && e.specialCd <= 0) || (def.pattern === 'slam' && e.patCd <= 0))) {
        if (e.elite) e.specialCd = 4.4 + rand() * 1.6; else e.patCd = 4.6 + rand() * 1.5;
        const lx = tgt.x, ly = tgt.y;
        addTelegraph(lx, ly, e.elite ? 105 : 114, 0.75, e.atk * 0.95, def.color, { slam: 1 });
        e.jumpT = 0.75; e.jumpDur = 0.75; e.jumpX = e.x; e.jumpY = e.y; e.jumpTX = lx; e.jumpTY = ly;
        Snd.play('dash');
        return;
      }
      if (e.atkCd <= 0 && d <= def.range + e.r + 10) startEnemyWindup(e, 'melee', tgt, ai);
    }
    if (e.elite) e.specialCd -= dt;

    /* 부드러운 스티어링 이동 */
    steerVel(e, tx, ty, dt, accel);
    const spNow = Math.hypot(e.vx, e.vy);
    if (spNow > 3) { e.x += e.vx * dt; e.y += e.vy * dt; resolveCircle(M4.world, e); }
    /* v18: 묵직한 발구름 — 골렘·기사·거인류가 걸을 때 먼지 이펙트 */
    if (def.heavy && spNow > 24) {
      e.stepT -= dt;
      if (e.stepT <= 0) {
        e.stepT = 0.34;
        footDust(e.x, e.y, e.biome, false);
        burst(e.x + (rand() - 0.5) * e.r, e.y - 2, { count: 2, colors: ['#e2e8f0', '#94a3b8', def.color], speed: 60, life: 0.4, size: 5, grav: 40 });
      }
    }
    if (e.boss) {
      e.specialCd -= dt;
      if (e.specialCd <= 0) {
        e.specialCd = e.phaseIdx >= 2 ? 3.4 : e.phaseIdx === 1 ? 4.6 : 5.4;
        bossSpecial(e, tgt);
      }
    }
  }

  function separateEnemies() {
    const list = M4.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]; if (a.dead || a.passive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]; if (b.dead || b.passive) continue;
        const dx = b.x - a.x, dy = b.y - a.y, rr = (a.r + b.r) * 1.06;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 1) {
          const d = Math.sqrt(d2), ux = dx / d, uy = dy / d;
          const overlap = rr - d;
          /* 부드러운 반발 속도 + 약한 위치 보정 (한 점에 겹치지 않고 에워쌈) */
          if (!a.boss) { a.x -= ux * overlap * 0.22; a.y -= uy * overlap * 0.22; a.vx = (a.vx || 0) - ux * overlap * 4.6; a.vy = (a.vy || 0) - uy * overlap * 4.6; }
          if (!b.boss) { b.x += ux * overlap * 0.22; b.y += uy * overlap * 0.22; b.vx = (b.vx || 0) + ux * overlap * 4.6; b.vy = (b.vy || 0) + uy * overlap * 4.6; }
        }
      }
    }
  }

  /* ============================================================ 스폰 · 월드 오브젝트 */
  function updateSpawns(dt) {
    const world = M4.world;
    world.elites.forEach(s => {
      if (s.enemy && (s.enemy.dead || M4.enemies.indexOf(s.enemy) < 0)) { s.enemy = null; }
      if (!s.enemy) {
        s.respawnT -= dt;
        if (s.respawnT <= 0) {
          const near = M4.heroes.some(h => h.alive && Math.hypot(h.x - s.def.x, h.y - s.def.y) < 2200);
          if (near) {
            s.enemy = spawnEnemy(s.def.kind, s.def.x, s.def.y, s.def.biome, { homeX: s.def.x, homeY: s.def.y });
            s.respawnT = 80;
          }
        }
      }
    });
    world.bosses.forEach(b => {
      if (b.enemy && (b.enemy.dead || M4.enemies.indexOf(b.enemy) < 0)) { b.enemy = null; }
      if (!b.enemy) {
        b.respawnT -= dt;
        if (b.respawnT <= 0) {
          let near = false;
          for (const h of M4.heroes) { if (h.alive && Math.hypot(h.x - b.def.x, h.y - b.def.y) < 780) { near = true; break; } }
          if (near) {
            b.enemy = spawnEnemy(b.def.kind, b.def.x, b.def.y, b.def.biome, { homeX: b.def.x, homeY: b.def.y });
            if (global.M4UI) M4UI.banner('⚠️ ' + b.enemy.name + ' 등장!', '#fb7185');
            Snd.play('boss');
          }
        }
      }
    });
    /* v18: 고레벨 필드 보스 (심연 구역 · Lv.15~45) */
    (world.fieldBosses || []).forEach(b => {
      if (b.enemy && (b.enemy.dead || M4.enemies.indexOf(b.enemy) < 0)) { b.enemy = null; }
      if (!b.enemy) {
        b.respawnT -= dt;
        if (b.respawnT <= 0) {
          let near = false;
          for (const h of M4.heroes) { if (h.alive && Math.hypot(h.x - b.def.x, h.y - b.def.y) < 820) { near = true; break; } }
          if (near) {
            b.enemy = spawnEnemy(b.def.kind, b.def.x, b.def.y, b.def.biome, { homeX: b.def.x, homeY: b.def.y });
            if (global.M4UI) M4UI.banner('⚠️ 필드 보스 ' + b.enemy.name + ' Lv.' + b.enemy.lv + ' 등장!', '#fb7185');
            Snd.play('boss');
          }
        }
      }
    });
    M4.spawnTimer -= dt;
    if (M4.spawnTimer > 0) return;
    M4.spawnTimer = 1.5;   /* v20: 스폰 주기 소폭 단축 (밀도 상승) */
    for (const k of BIOME_KEYS) {
      let live = 0, namedLive = 0;
      for (const e of M4.enemies) { if (!e.dead && !e.elite && !e.boss && !e.passive && e.biome === k) live++; if (!e.dead && e.named && e.biome === k) namedLive++; }
      const bdef = D.BIOMES[k];
      const cap = bdef.cap;
      if (live >= cap) continue;
      const pts = world.spawns[k]; if (!pts.length) continue;
      /* v18: 심연 구역 포인트(deep) — 고레벨 몹 · 가끔 우두머리(네임드) */
      const deepPts = pts.filter(p => p.deep), normPts = pts.filter(p => !p.deep);
      const canDeep = deepPts.length > 0 && bdef.deepLv > 0;
      /* 작은 구역(연구소·왕국)은 구역 크기에 맞춰 영웅과의 최소 간격을 줄여 몬스터가 계속 채워지게 */
      const minHeroD = (bdef.rx && bdef.rx < 900 && bdef.ry < 900) ? Math.max(220, Math.min(bdef.rx, bdef.ry) * 0.55) : 540;
      const namedCap = (bdef.deepLv || 0) >= 7 ? 2 : 1;   /* v20: 엔드게임 바이옴은 심연 우두머리 최대 2마리 */
      for (let n = 0; n < 2 && live + n < cap; n++) {
        const wantDeep = canDeep && rand() < 0.55;   /* v20: 심연 구역 출현 확률 0.45 → 0.55 */
        const src = wantDeep ? deepPts : (normPts.length ? normPts : pts);
        let pt = null;
        for (let tries = 0; tries < 14; tries++) {
          const c = pick(src);
          let ok = true;
          let minD = 1e9;
          for (const h of M4.heroes) { if (!h.alive) continue; const d = Math.hypot(h.x - c.x, h.y - c.y); if (d < minD) minD = d; if (d < minHeroD) { ok = false; break; } }
          if (!ok || minD > 2200) continue;
          pt = c; break;
        }
        if (!pt) continue;
        const deep = !!pt.deep && canDeep;
        const kind = pick(deep && bdef.deep && bdef.deep.length ? bdef.deep : bdef.enemies);
        const baseL = (D.MONSTERS[kind] && D.MONSTERS[kind].lv) || 1;
        const lv = deep ? baseL + (bdef.deepLv || 5) + (rand() < 0.35 ? 1 : 0) : baseL;
        const named = deep && namedLive < namedCap && live > 2 && rand() < 0.16;
        const sx = pt.x + (rand() - 0.5) * 90, sy = pt.y + (rand() - 0.5) * 90;
        if (named) { namedLive++; live++; }
        spawnEnemy(kind, sx, sy, k, { homeX: pt.x, homeY: pt.y, lv: named ? lv + 2 : lv, named });
      }
    }
    /* 너무 먼 일반 몬스터 정리 */
    for (let i = M4.enemies.length - 1; i >= 0; i--) {
      const e = M4.enemies[i];
      if (e.boss || e.elite || e.passive) continue;
      if (e.aggroed) continue;
      let far = true;
      for (const h of M4.heroes) { if (h.alive && dist(h, e) < 2500) { far = false; break; } }
      if (far) M4.enemies.splice(i, 1);
    }
  }

  function updateWorldObjects(dt) {
    const world = M4.world;
    const active = M4.heroes[M4.active];
    const POI = D.POI;
    /* 상자 */
    for (const c of world.chests) {
      if (c.opened) { c.respawnT -= dt; if (c.respawnT <= 0) { c.opened = false; c.cd = 1.5; addEffect({ kind: 'ring', x: c.x, y: c.y - 10, r0: 8, r1: 60, color: '#fde047', dur: 0.5 }); } }
      else if (c.cd > 0) c.cd -= dt;
      else if (active && active.alive && Math.hypot(active.x - c.x, active.y - c.y) < 64) { c.cd = 2.5; if (!queueQuiz('chest', { chest: c })) c.cd = 0.6; }
    }
    /* 제단 */
    for (const a of world.altars) {
      a.t += dt;
      if (a.cd > 0) a.cd -= dt;
      else if (active && active.alive && Math.hypot(active.x - a.x, active.y - a.y) < 68) { a.cd = 3; if (!queueQuiz('altar', { altar: a })) a.cd = 0.8; }
    }
    /* 포탈 패드 */
    for (const p of world.pads) {
      p.cd = Math.max(0, p.cd - dt);
      const on = active && active.alive && Math.hypot(active.x - p.x, active.y - p.y) < 50;
      if (on && p.cd <= 0) {
        p.charge += dt;
        if (rand() < 0.5) burst(p.x + (rand() - 0.5) * 70, p.y - 4 + (rand() - 0.5) * 24, { count: 1, colors: [p.color, '#ffffff'], speed: 60, life: 0.5, size: 5, grav: -60 });
        if (p.charge >= 1.0) { teleportParty(p); p.charge = 0; }
      } else if (!on) p.charge = Math.max(0, p.charge - dt * 2.5);
    }
    /* 회복 샘 */
    const springD = active && active.alive ? Math.hypot(active.x - POI.spring.x, active.y - POI.spring.y) : 999;
    if (springD < 140) {
      M4.heroes.forEach(h => { if (h.alive && h.hp < h.maxHp) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.05 * dt); } });
      if (rand() < dt * 8) burst(POI.spring.x + (rand() - 0.5) * 70, POI.spring.y - 10 + (rand() - 0.5) * 30, { count: 1, colors: ['#7dd3fc', '#e0f2fe'], speed: 60, life: 0.7, size: 5, grav: -80 });
    }
    /* NPC 근접 */
    M4.nearNpc = null;
    for (const n of world.npcs) {
      if (active && active.alive && Math.hypot(active.x - n.x, active.y - n.y) < 115) { M4.nearNpc = n; break; }
    }
    /* 지역 판정 */
    updateRegion();
  }

  /* 현재 서 있는 타일의 바이옴(지역)을 갱신 — 호스트·게스트 모두 사용 */
  function updateRegion() {
    const active = M4.heroes[M4.active];
    if (!active || !active.alive || !M4.world) return;
    const W = D.WORLD;
    const gx = clamp(Math.floor(active.x / W.tile), 0, W.cols - 1), gy = clamp(Math.floor(active.y / W.tile), 0, W.rows - 1);
    const idx = M4.world.grid[gy * W.cols + gx];
    if (idx !== M4.regionIdx) {
      const first = M4.regionIdx === -1;
      M4.regionIdx = idx;
      M4.regionKey = BIOME_KEYS[idx];
      if (!first && global.M4UI) M4UI.regionBanner(D.BIOMES[BIOME_KEYS[idx]]);
    }
  }

  function teleportParty(pad) {
    const world = M4.world;
    M4.heroes.forEach((h, i) => {
      if (!h.alive) return;
      h.x = pad.to.x + (i - 1) * 44; h.y = pad.to.y + i * 26;
      resolveCircle(world, h);
      addEffect({ kind: 'ring', x: h.x, y: h.y - 10, r0: 6, r1: 70, color: pad.color, dur: 0.5 });
      addEffect({ kind: 'pillar', x: h.x, y: h.y, dur: 0.6, color: pad.color });
    });
    for (let i = 0; i < 18; i++) burst(pad.to.x + (rand() - 0.5) * 80, pad.to.y - 20 + (rand() - 0.5) * 40, { count: 1, colors: [pad.color, '#ffffff'], speed: 160, life: 0.6, size: 6 });
    world.pads.forEach(pp => { pp.cd = 3.2; pp.charge = 0; });
    M4.cam.x = pad.to.x; M4.cam.y = pad.to.y; M4.cam.vx = 0; M4.cam.vy = 0;
    M4.heroes.forEach(h => { h.vx = 0; h.vy = 0; });
    M4.telegraphs.length = 0;
    if (M4.boss) { M4.boss.aggroed = false; M4.boss.target = null; M4.boss = null; }
    Snd.play('teleport');
    if (global.M4UI) M4UI.banner('✨ ' + pad.label + '로 이동!', pad.color);
  }

  /* ============================================================ 투사체 · 텔레그래프 · 존 · 드롭 */
  function updateProjectiles(dt) {
    const list = M4.projectiles;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      /* 꼬리(트레일) 파티클 */
      if (p.trail && !p.ghost && M4.particles.length < 360) {
        const cols = p.kind === 'fireball' ? ['#fb923c', '#fde047', '#ef4444'] : p.kind === 'arrow' ? ['#bbf7d0', '#86efac', '#ffffff'] : p.kind === 'orb' ? ['#d8b4fe', '#ffffff', '#fde047'] : [p.color || '#fbbf24', '#ffffff'];
        M4.particles.push({ x: p.x + (rand() - 0.5) * 6, y: p.y + (rand() - 0.5) * 6, vx: -p.vx * 0.06 + (rand() - 0.5) * 30, vy: -p.vy * 0.06 + (rand() - 0.5) * 30, life: 0, max: 0.22 + rand() * 0.18, size: p.kind === 'fireball' ? 9 : 5, color: cols[Math.floor(rand() * cols.length)], grav: p.kind === 'fireball' ? -60 : 10, shape: rand() < 0.5 ? 'star' : 'dot' });
      }
      let dead = false;
      if (p.life <= 0 || p.x < 0 || p.y < 0 || p.x > D.WORLD.w || p.y > D.WORLD.h) dead = true;
      if (!dead && !p.ghost) {
        if (p.from === 'enemy') {
          for (const h of M4.heroes) {
            if (!h.alive) continue;
            if (Math.hypot(p.x - h.x, p.y - (h.y - 22)) < p.r + 20) {
              hurtHero(h, p.dmg, p);
              addEffect({ kind: 'impact', x: p.x, y: p.y, r: 38, color: p.color || '#fb7185', dur: 0.2 });
              burst(p.x, p.y, { count: 8, colors: [p.color || '#fb7185', '#ffffff'], speed: 220, life: 0.32, size: 5 });
              dead = true; break;
            }
          }
        } else {
          if (!p.hitSet) p.hitSet = {};
          const slot = p.owner ? p.owner.slot : M4.active;
          for (const e of M4.enemies) {
            if (e.dead || p.hitSet[e.uid]) continue;
            if (Math.hypot(p.x - e.x, p.y - (e.y - e.r * 0.55)) < p.r + e.r) {
              p.hitSet[e.uid] = 1;
              if (p.explode) { dead = true; break; }
              hitEnemy(e, p.dmg, p.crit, { slot });
              addEffect({ kind: 'impact', x: p.x, y: p.y, r: 40, color: p.color || '#ffffff', dur: 0.22, crit: p.crit ? 1 : 0 });
              if (p.kind === 'orb') addEffect({ kind: 'starBurst', x: p.x, y: p.y, r: 58, color: '#e9d5ff', dur: 0.3 });
              burst(p.x, p.y, { count: 9, colors: [p.color || '#ffffff', '#ffffff', '#fde047'], speed: 240, life: 0.3, size: 5, shape: 'star' });
              if (p.pierce > 0) p.pierce--; else { dead = true; }
              break;
            }
          }
        }
      }
      if (dead) {
        if (p.explode !== undefined && p.explode) explodeAt(p.x, p.y, p.explode.r, p.explode.dmgR, p.color, { slot: p.owner ? p.owner.slot : M4.active, style: p.explode.style });
        list.splice(i, 1);
      }
    }
  }

  function updateTelegraphs(dt) {
    for (let i = M4.telegraphs.length - 1; i >= 0; i--) {
      const tg = M4.telegraphs[i];
      tg.t += dt;
      if (tg.t >= tg.dur) {
        if (tg.dmgR) {
          for (const e of M4.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - tg.x, e.y - tg.y) < tg.r + e.r) {
              hitEnemy(e, tg.dmgR.dmg, tg.dmgR.crit, { slot: tg.slot });
              if (tg.stun) e.stun = Math.max(e.stun, tg.stun * (e.boss ? 0.35 : 1));
            }
          }
          addEffect({ kind: 'ring', x: tg.x, y: tg.y - 8, r0: 20, r1: tg.r, color: tg.color || '#fb923c', dur: 0.4 });
          addEffect({ kind: 'boom', x: tg.x, y: tg.y - 12, r: tg.r * 0.9, color: tg.color || '#fb923c', dur: 0.36 });
          if (tg.meteor) {
            addEffect({ kind: 'fireRing', x: tg.x, y: tg.y - 8, r: tg.r, color: tg.color || '#f97316', dur: 0.55 });
            addEffect({ kind: 'crack', x: tg.x, y: tg.y, r: tg.r * 1.15, dur: 0.8, seed: rand() });
            addEffect({ kind: 'ring', x: tg.x, y: tg.y, r0: 24, r1: tg.r * 1.55, color: '#fde047', dur: 0.5 });
            M4.cam.shake = Math.max(M4.cam.shake, 12);
          } else M4.cam.shake = Math.max(M4.cam.shake, 8);
          burst(tg.x, tg.y - 10, { count: 30, colors: [tg.color || '#fb923c', '#fde047', '#ffffff'], speed: 460, life: 0.55, size: 7, grav: 140, shape: 'star' });
          Snd.play('boom');
        } else {
          for (const h of M4.heroes) {
            if (!h.alive) continue;
            if (Math.hypot(h.x - tg.x, h.y - 16 - tg.y) < tg.r + 12) hurtHero(h, tg.dmg, tg);
          }
          addEffect({ kind: 'boom', x: tg.x, y: tg.y - 10, r: tg.r, color: tg.color || '#fb7185', dur: 0.38 });
          addEffect({ kind: 'fireRing', x: tg.x, y: tg.y - 6, r: tg.r * 0.9, color: tg.color || '#fb7185', dur: 0.45 });
          addEffect({ kind: 'magicCircle', x: tg.x, y: tg.y, r: tg.r * 0.9, color: tg.color || '#fb7185', dur: 0.4 });
          burst(tg.x, tg.y - 8, { count: 18, colors: [tg.color || '#fb7185', '#fde047', '#ffffff'], speed: 340, life: 0.5, size: 6, grav: 120 });
          Snd.play('ko');
          M4.cam.shake = Math.max(M4.cam.shake, 7);
        }
        M4.telegraphs.splice(i, 1);
      }
    }
  }

  function updateZones(dt) {
    for (let i = M4.zones.length - 1; i >= 0; i--) {
      const z = M4.zones[i];
      z.t += dt;
      if (z.per) {
        for (const h of M4.heroes) {
          if (!h.alive) continue;
          if (Math.hypot(h.x - z.x, h.y - z.y) < z.r) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * z.per * dt);
        }
      }
      /* v20: 독 늪 같은 피해 장판 — 0.5초마다 범위 안 적에게 피해 */
      if (z.dmgMult) {
        z.tick = (z.tick === undefined ? 0.15 : z.tick) - dt;
        if (z.tick <= 0) {
          z.tick = 0.5;
          const heroZ = M4.heroes[z.slot] || M4.heroes[M4.active];
          const hitN = aoe(z.x, z.y, z.r, z.dmgMult, z.slow ? { freeze: z.slow } : {}, heroZ);
          if (hitN) addEffect({ kind: 'ring', x: z.x, y: z.y - 6, r0: z.r * 0.3, r1: z.r, color: z.color || '#84cc16', dur: 0.4 });
        }
      }
      if (rand() < dt * 16) {
        const zc = z.dmgMult ? [z.color || '#84cc16', '#bef264', '#365314'] : ['#86efac', '#4ade80'];
        burst(z.x + (rand() - 0.5) * z.r * 1.6, z.y - 10 + (rand() - 0.5) * z.r * 0.7, { count: 1, colors: zc, speed: 40, life: 0.8, size: 5, grav: z.dmgMult ? -30 : -70 });
      }
      if (z.t >= z.dur) M4.zones.splice(i, 1);
    }
  }

  function updatePets(dt) {
    for (const h of M4.heroes) {
      if (!h || !h.alive) continue;
      const eq = h.eq || M4.save.equipped || {};
      const pid = eq.pet;
      if (!pid || pid === 'p0') continue;
      const def = M4.petDef(pid); if (!def || !def.ability) continue;
      const lv = h.remote ? Math.max(1, Math.min(D.PET_LV.max, Number(h.petLv) || 1)) : M4.petLvOf(pid);
      if (!lv) continue;
      if (!h.petE) h.petE = { x: h.x - 36, y: h.y + 6, vx: 0, vy: 0, atkCd: 1.0, healCd: 2.5 };
      const st = h.petE;
      /* 부드러운 추종(스프링) — 영웅 뒤쪽 옆자리로 통통 따라옴 */
      const back = h.face + Math.PI;
      const side = Math.sin(M4.time * 1.3 + h.slot * 1.7) * 16;
      const tx = h.x + Math.cos(back) * 38 + Math.cos(back + Math.PI / 2) * side;
      const ty = h.y + Math.sin(back) * 28 + Math.sin(back + Math.PI / 2) * side + 8;
      const dx = tx - st.x, dy = ty - st.y;
      st.vx += (dx * 90 - st.vx * 14) * dt; st.vy += (dy * 90 - st.vy * 14) * dt;
      const vl = Math.hypot(st.vx, st.vy), vmax = 540;
      if (vl > vmax) { st.vx *= vmax / vl; st.vy *= vmax / vl; }
      st.x += st.vx * dt; st.y += st.vy * dt;
      st.moving = vl > 40;
      if (Math.hypot(dx, dy) > 640) { st.x = tx; st.y = ty; st.vx = 0; st.vy = 0; }
      if (h.remote) continue;                         /* 원격 친구 펫은 시각만 따라옴 */
      if (h.petEvoFx > 0) h.petEvoFx = Math.max(0, h.petEvoFx - dt);
      const P = D.PET_LV;
      const evo = P.evoMult ? P.evoMult(lv) : (lv >= 10 ? 1.35 : lv >= 5 ? 1.15 : 1);
      if (def.ability === 'attack') {
        st.atkCd -= dt;
        if (st.atkCd <= 0) {
          let tgt = null, bd = 440;
          for (const e of M4.enemies) { if (e.dead || e.passive || e.invulnT > 0) continue; const dd = Math.hypot(e.x - st.x, e.y - st.y); if (dd < bd) { bd = dd; tgt = e; } }
          if (tgt) {
            st.atkCd = Math.max(P.atkCdMin, P.atkCdBase - P.atkCdPer * lv) * (def.rarity === 'mythic' ? 0.7 : def.rarity === 'legend' ? 0.8 : 1);
            const mult = (P.atkMultBase + P.atkMultPer * lv) * evo * (def.rarity === 'mythic' ? 1.65 : def.rarity === 'legend' ? 1.5 : def.rarity === 'epic' ? 1.2 : 1);
            const ang = Math.atan2(tgt.y - tgt.r * 0.5 - (st.y - 14), tgt.x - st.x);
            const spd = 640, col = def.color || '#fde047';
            M4.projectiles.push({ from: 'hero', owner: h, kind: 'pet', petShot: true, x: st.x, y: st.y - 14, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 12, dmg: Math.max(1, Math.round(rollDamage(h, mult).dmg)), crit: false, life: Math.max(0.5, bd / spd + 0.25), color: col, trail: true, pierce: 0, hitSet: null });
            addEffect({ kind: 'muzzle', x: st.x + Math.cos(ang) * 10, y: st.y - 14 + Math.sin(ang) * 8, color: col, dur: 0.16 });
            Snd.play('magic');
          } else st.atkCd = 0.3;
        }
      } else if (def.ability === 'heal') {
        st.healCd -= dt;
        if (st.healCd <= 0) {
          st.healCd = Math.max(P.healCdMin, P.healCdBase - P.healCdPer * lv) * (def.rarity === 'legend' ? 0.85 : 1);
          const pct = (P.healPctBase + P.healPctPer * lv) * evo * (def.rarity === 'mythic' ? 1.5 : def.rarity === 'legend' ? 1.25 : 1);
          let healed = 0;
          for (const hh of M4.heroes) {
            if (!hh.alive || hh.hp >= hh.maxHp) continue;
            hh.hp = Math.min(hh.maxHp, hh.hp + Math.round(hh.maxHp * pct)); healed++;
          }
          if (healed) {
            addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 14, r1: 110, color: '#4ade80', dur: 0.5 });
            burst(h.x, h.y - 24, { count: 12, colors: ['#4ade80', '#bbf7d0', '#ffffff'], speed: 110, life: 0.55, size: 5, grav: -60 });
            addText(h.x, h.y - 108, '💚 ' + (def.abilityName || '회복') + '!', '#86efac', 18);
            Snd.play('heal');
          } else st.healCd = 1.5;
        }
      } else if (def.ability === 'shield') {
        /* v19 신규 펫: 보호막 — 일정 주기마다 파티를 감싸 받는 피해를 크게 줄여요 */
        if (st.pulseCd === undefined) st.pulseCd = 1.2 + rand() * 0.8;
        st.pulseCd -= dt;
        if (st.pulseCd <= 0) {
          st.pulseCd = Math.max(P.pulseCdMin, P.pulseCdBase + 2.5 - P.pulseCdPer * lv) * (def.rarity === 'mythic' ? 0.7 : def.rarity === 'legend' ? 0.8 : 1);
          const dur = (P.shieldDur + Math.floor(lv / 4)) * evo;
          for (const hh of M4.heroes) if (hh.alive) hh.petShieldT = Math.max(hh.petShieldT || 0, dur);
          addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 14, r1: 120, color: def.color || '#7dd3fc', dur: 0.5 });
          addEffect({ kind: 'magicCircle', x: h.x, y: h.y, r: 90, color: def.color || '#7dd3fc', dur: 0.6 });
          addText(h.x, h.y - 108, '🛡 ' + (def.abilityName || '보호막') + '!', '#7dd3fc', 18);
          Snd.play('shield');
        }
      } else if (def.ability === 'stun' || def.ability === 'slow') {
        /* v19 신규 펫: 감전 기절 / 냉기 감속 — 주변 적에게 주기적으로 발동 */
        if (st.pulseCd === undefined) st.pulseCd = 1.6 + rand() * 1.0;
        st.pulseCd -= dt;
        if (st.pulseCd <= 0) {
          st.pulseCd = Math.max(P.pulseCdMin, P.pulseCdBase - P.pulseCdPer * lv) * (def.rarity === 'mythic' ? 0.7 : def.rarity === 'legend' ? 0.8 : 1);
          const rad = 200 + lv * 6;
          let hit = 0;
          for (const e of M4.enemies) {
            if (e.dead || e.passive || e.invulnT > 0) continue;
            if (Math.hypot(e.x - h.x, e.y - h.y) > rad + e.r) continue;
            if (def.ability === 'stun') e.stun = Math.max(e.stun, (e.boss ? 0.3 : 1.0) * Math.min(1.5, evo));
            else e.freeze = Math.max(e.freeze, (e.boss ? 0.4 : 1.6) * Math.min(1.5, evo));
            hit++;
          }
          if (hit) {
            addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 18, r1: rad, color: def.color || '#c4b5fd', dur: 0.45 });
            addEffect({ kind: 'magicCircle', x: h.x, y: h.y, r: rad * 0.7, color: def.color || '#c4b5fd', dur: 0.5 });
            burst(h.x, h.y - 26, { count: 18, colors: [def.color || '#c4b5fd', '#ffffff'], speed: 300, life: 0.45, size: 5, shape: 'star' });
            addText(h.x, h.y - 108, (def.ability === 'stun' ? '⚡ ' : '❄ ') + (def.abilityName || ''), def.color || '#c4b5fd', 18);
            Snd.play('magic');
          } else st.pulseCd = 0.8;
        }
      } else if (def.ability === 'chain') {
        /* v20 신규 펫: 번개 연쇄 — 가까운 적 여러 명에게 번개를 연쇄로 내려요 */
        if (st.pulseCd === undefined) st.pulseCd = 1.5 + rand() * 1.0;
        st.pulseCd -= dt;
        if (st.pulseCd <= 0) {
          st.pulseCd = Math.max(P.chainCdMin, P.chainCdBase - P.chainCdPer * lv) * (def.rarity === 'mythic' ? 0.65 : def.rarity === 'legend' ? 0.78 : 1);
          const list = M4.enemies.filter(e => !e.dead && !e.passive && e.invulnT <= 0 && Math.hypot(e.x - st.x, e.y - st.y) < 480).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y)).slice(0, P.chainCount || 4);
          if (list.length) {
            const mult = (P.chainMultBase + P.chainMultPer * lv) * evo * (def.rarity === 'mythic' ? 1.6 : def.rarity === 'legend' ? 1.4 : 1);
            let px = st.x, py = st.y - 16;
            const col = def.color || '#fde047';
            for (const e of list) {
              addEffect({ kind: 'lightning', x1: px, y1: py, x2: e.x, y2: e.y - e.r * 0.6, color: col, dur: 0.3, seed: rand() });
              addEffect({ kind: 'impact', x: e.x, y: e.y - e.r * 0.6, r: e.r * 1.7, color: col, dur: 0.26 });
              const rr = rollDamage(h, mult);
              hitEnemy(e, rr.dmg, rr.crit, { slot: h.slot });
              e.stun = Math.max(e.stun, e.boss ? 0.12 : 0.3);
              burst(e.x, e.y - e.r * 0.6, { count: 8, colors: [col, '#ffffff', '#fde047'], speed: 300, life: 0.32, size: 5, shape: 'star' });
              px = e.x; py = e.y - e.r * 0.6;
            }
            addText(h.x, h.y - 108, '⚡ ' + (def.abilityName || '번개 연쇄') + '!', col, 18);
            Snd.play('crit');
          } else st.pulseCd = 0.8;
        }
      } else if (def.ability === 'meteor') {
        /* v19 신규 펫: 별똥별/불꽃 폭발 — 가장 가까운 적에게 예고 후 폭발 */
        if (st.pulseCd === undefined) st.pulseCd = 1.4 + rand() * 1.0;
        st.pulseCd -= dt;
        if (st.pulseCd <= 0) {
          st.pulseCd = Math.max(P.pulseCdMin, P.pulseCdBase - P.pulseCdPer * lv) * (def.rarity === 'mythic' ? 0.7 : def.rarity === 'legend' ? 0.8 : 1);
          let tgt = null, bd = 460;
          for (const e of M4.enemies) { if (e.dead || e.passive || e.invulnT > 0) continue; const dd = Math.hypot(e.x - st.x, e.y - st.y); if (dd < bd) { bd = dd; tgt = e; } }
          if (tgt) {
            const mult = (P.meteorMultBase + P.meteorMultPer * lv) * evo * (def.rarity === 'mythic' ? 1.6 : def.rarity === 'legend' ? 1.35 : 1);
            const r = rollDamage(h, mult);
            M4.telegraphs.push({ x: tgt.x, y: tgt.y, r: 115, t: 0, dur: 0.5, dmgR: r, color: def.color || '#fb923c', meteor: true, stun: 0.5, slot: h.slot });
            addEffect({ kind: 'meteorFall', x: tgt.x, y: tgt.y, dur: 0.5, color: def.color || '#fb923c' });
            Snd.play('magic');
          } else st.pulseCd = 0.8;
        }
      }
    }
  }

  function updateDrops(dt) {
    const hero = M4.heroes[M4.active];
    const magR = hero && hero.alive ? hero.st.magnet * buffMult('magnet') : 0;
    for (let i = M4.drops.length - 1; i >= 0; i--) {
      const d = M4.drops[i];
      d.t += dt;
      /* 포물선 튀기 */
      if (d.z > 0 || d.vz > 0) { d.z += d.vz * dt; d.vz -= 620 * dt; if (d.z < 0) { d.z = 0; d.vz = 0; } }
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= Math.pow(0.02, dt); d.vy *= Math.pow(0.02, dt);
      let collect = false;
      if (hero && hero.alive && d.t > 0.25) {
        const hx = hero.x, hy = hero.y - 18;
        const dd = Math.hypot(hx - d.x, hy - (d.y - d.z));
        if (dd < magR || d.pulled) {
          d.pulled = true;
          const acc = 1500 + (magR - dd) * 6;
          d.vx += (hx - d.x) / (dd || 1) * acc * dt;
          d.vy += (hy - (d.y - d.z)) / (dd || 1) * acc * dt;
          d.vz = 0; d.z = 0;
          if (dd < 30) collect = true;
        }
      }
      if (collect) {
        if (d.type === 'coin') { const cv = Math.max(1, Math.round(d.value)); M4.grantCoins(cv); addText(hero.x + (rand() - 0.5) * 20, hero.y - 76, '+' + cv + '🪙', '#fde047', 17); Snd.play('coin'); }
        else if (d.type === 'gem') { const gv = Math.max(1, Math.round(d.value)); M4.grantGems(gv); addText(hero.x + (rand() - 0.5) * 20, hero.y - 80, '+' + gv + '💎', '#67e8f9', 20); Snd.play('gem'); }
        else if (d.type === 'xp') { addXp(d.value); addText(hero.x + (rand() - 0.5) * 20, hero.y - 68, '+' + d.value + 'XP', '#86efac', 15); Snd.play('xp'); }
        else if (d.type === 'heart') { const add = Math.round(hero.maxHp * 0.14); hero.hp = Math.min(hero.maxHp, hero.hp + add); addText(hero.x, hero.y - 80, '+' + add, '#4ade80', 20); Snd.play('heal'); }
        else if (d.type === 'mana') { M4.mp = Math.min(100, M4.mp + d.value); addText(hero.x, hero.y - 80, '+' + d.value + '💧', '#60a5fa', 17); Snd.play('xp'); }
        else if (d.type === 'gear') { if (M4.grantGearDrop) M4.grantGearDrop(d.value || M4.save.level || 1); Snd.play('chest'); }
        M4.drops.splice(i, 1); continue;
      }
      if (d.t > d.life) M4.drops.splice(i, 1);
    }
  }

  function updateEffects(dt) {
    for (let i = M4.effects.length - 1; i >= 0; i--) {
      const ef = M4.effects[i];
      ef.t += dt;
      if (ef.kind === 'tornado') {
        ef.tick -= dt;
        if (rand() < dt * 22) burst(ef.x + (rand() - 0.5) * ef.r * 1.3, ef.y - 6 + (rand() - 0.5) * 18, { count: 1, colors: ['#e2e8f0', ef.color || '#a5f3fc', '#94a3b8'], speed: 60, life: 0.5, size: 5, grav: -30 });
        if (ef.tick <= 0) {
          ef.tick = 0.4;
          const hero = ef.slot !== undefined && M4.heroes[ef.slot] ? M4.heroes[ef.slot] : M4.heroes[M4.active];
          if (hero) {
            for (const e of M4.enemies) {
              if (e.dead) continue;
              const dx = ef.x - e.x, dy = ef.y - e.y, d = Math.hypot(dx, dy);
              if (d < ef.r * 1.45 && d > 4) { const pull = e.boss ? 14 : e.elite ? 20 : 42; e.x += dx / d * pull; e.y += dy / d * pull; }
              if (d < ef.r + e.r) { const r = rollDamage(hero, ef.mult * 0.28); hitEnemy(e, r.dmg, r.crit, { slot: hero.slot }); }
            }
          }
          burst(ef.x + (rand() - 0.5) * ef.r, ef.y - 30 + (rand() - 0.5) * 30, { count: 3, colors: [ef.color, '#ffffff'], speed: 140, life: 0.4, size: 5 });
        }
      }
      if (ef.t >= ef.dur) M4.effects.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    for (let i = M4.particles.length - 1; i >= 0; i--) {
      const p = M4.particles[i];
      p.life += dt;
      if (p.life >= p.max) { M4.particles.splice(i, 1); continue; }
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.15, dt);
    }
    for (let i = M4.texts.length - 1; i >= 0; i--) {
      const t = M4.texts[i];
      t.t += dt; t.y += t.vy * dt; t.x += t.vx * dt; t.vy *= Math.pow(0.1, dt);
      if (t.t >= t.dur) M4.texts.splice(i, 1);
    }
  }

  /* ============================================================ 경험치 */
  /* 퀴즈 보상도 현재 레벨 필요 경험치에 비례 (예전과 같은 비율 유지 · 1~2문제로 폭렙하지 않게) */
  function quizXp(kind, streak) {
    const need = D.XP_NEED(M4.save.level) || 100;
    const pct = kind === 'super' ? 0.10 + Math.min(0.05, (streak || 0) * 0.005)
      : kind === 'altar' ? 0.07 : kind === 'shield' ? 0.06 : kind === 'chest' ? 0.05 : 0.01;
    return Math.max(1, Math.round(need * pct));
  }
  M4.quizXp = quizXp;
  /* v20: 퀴즈 정답 코인 보상 — 마법·펫·장비를 사는 코인의 확실한 주 수입원 (몬스터 드롭은 대폭 줄임) */
  function quizCoinOf(trigger, streak) {
    const L = Number(M4.save.level) || 1;
    const base = trigger === 'super' ? 30 + L * 2 : trigger === 'altar' ? 24 + L * 1.6 : trigger === 'chest' ? 22 + L * 1.5 : 18 + L * 1.2;
    const st = Math.min(1.5, 1 + Math.max(0, (streak || 1) - 1) * 0.05);
    let bonus = 1; try { const h = M4.heroes[M4.active]; bonus = 1 + ((h && h.st && h.st.coinBonus) || 0); } catch (e) { }
    return Math.max(1, Math.round(base * st * bonus));
  }
  M4.quizCoinOf = quizCoinOf;

  function addXp(n) {
    if (n <= 0) return;
    M4._dirty = true;
    const hero = M4.heroes[M4.active];
    const bonus = 1 + ((hero && hero.st && hero.st.xpBonus) || 0);
    const MAXL = (D.MAX_LEVEL || 99);
    if (M4.save.level >= MAXL) { M4.save.xp = 0; if (global.M4UI) M4UI.updateHud(); return; }
    M4.save.xp += Math.round(n * buffMult('xp') * bonus);
    let leveled = false;
    while (M4.save.level < MAXL && M4.save.xp >= D.XP_NEED(M4.save.level)) {
      M4.save.xp -= D.XP_NEED(M4.save.level); M4.save.level++; leveled = true;
    }
    if (M4.save.level >= MAXL) M4.save.xp = 0;
    if (leveled) { M4.heroes.forEach(hh => { hh.level = M4.save.level; }); levelUp(); }
    if (global.M4UI) M4UI.updateHud();
  }
  function levelUp() {
    try { M4.save.statPts = (Number(M4.save.statPts) || 0) + ((D.STATS && D.STATS.perLevel) || 3); } catch (e) { }
    refreshStats(true);
    const h = M4.heroes[M4.active] || M4.heroes[0];
    addEffect({ kind: 'pillar', x: h.x, y: h.y, dur: 1.2, color: '#fde047' });
    addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 10, r1: 170, color: '#fde047', dur: 0.7 });
    addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 10, r1: 240, color: '#ffffff', dur: 0.9 });
    addEffect({ kind: 'starBurst', x: h.x, y: h.y - 40, r: 150, color: '#fde047', dur: 0.7 });
    addEffect({ kind: 'magicCircle', x: h.x, y: h.y, r: 120, color: '#fde047', dur: 0.9 });
    burst(h.x, h.y - 30, { count: 48, colors: ['#fde047', '#fef08a', '#ffffff', '#38bdf8', '#c084fc'], speed: 360, life: 1.1, size: 7, shape: 'star' });
    addText(h.x, h.y - 118, 'LEVEL UP!', '#fde047', 36, true);
    Snd.play('levelup');
    M4.cam.shake = Math.max(M4.cam.shake, 6);
    /* v18: 이 레벨에 새로 열린 장비 안내 */
    const unlocks = [];
    for (const c of D.EQUIP_KEYS) for (const it of (D.EQUIPMENT[c] || [])) if (it.lv === M4.save.level && Object.keys(it.price || {}).length) unlocks.push(it.name);
    const auraLv = (D.AURA_TIERS || []).includes(M4.save.level);
    if (global.M4UI) {
      M4UI.banner('🎉 LEVEL UP! Lv.' + M4.save.level + ' — 스탯 +' + ((D.STATS && D.STATS.perLevel) || 3)
        + (unlocks.length ? ' · 새 장비 ' + unlocks.slice(0, 2).join(', ') + (unlocks.length > 2 ? ' 외' : '') : '')
        + (auraLv ? ' · ✨ 새 영웅 오라 해금!' : ''), '#fde047');
      M4UI.toast('⭐ 레벨업! 스탠 포인트 <b>+' + ((D.STATS && D.STATS.perLevel) || 3) + '</b> — 상점 › 🧬 성장에서 투자하세요', 'good');
    }
    M4.heroes.forEach(hh => { if (hh.alive) hh.hp = hh.maxHp; });
    save();
  }
  M4.addXp = addXp;

  /* ============================================================ 퀴즈 결과 처리 */
  function applyQuizResult(res, slot, fromGuest) {
    const q = res.q || {}, ctx = res.ctx || {};
    const hero = M4.heroes[slot] || M4.heroes[M4.active] || M4.heroes[0];
    const stats = M4.save.stats;
    const tr = res.trigger;
    if (!fromGuest) {
      const unitId = q.unit || 'u11';
      if (!stats.units[unitId]) stats.units[unitId] = { a: 0, c: 0 };
      stats.units[unitId].a++; stats.answered++;
      if (res.correct) {
        stats.correct++; stats.units[unitId].c++; M4.quizStreak++; if (M4.quizStreak > stats.bestStreak) stats.bestStreak = M4.quizStreak;
        /* 정답 → 별조각 (강화·뽑기 재화) + v20: 정답 코인 보상 (연승할수록 보너스) */
        M4.grantShards(res.trigger === 'super' ? 2 : 1);
        const qCoin = quizCoinOf(res.trigger, M4.quizStreak);
        M4.grantCoins(qCoin);
        try { const hq = M4.heroes[slot] || M4.heroes[M4.active]; if (hq && !hq.remote) addText(hq.x, hq.y - 122, '🪙 +' + qCoin + ' 정답 보너스!', '#fde047', 20); } catch (e) { }
        /* 펫 퀴즈 보너스 (별빛 부엉이 등) */
        try {
          const pinfo = M4.petAbilityInfo((M4.save.equipped || {}).pet);
          if (pinfo && pinfo.type === 'quiz') {
            M4.grantCoins(Math.round(pinfo.coin)); addXp(pinfo.xp);
            const hh = M4.heroes[slot] || M4.heroes[M4.active];
            if (hh) addText(hh.x, hh.y - 104, '🦉 +' + pinfo.coin + '🪙 +' + pinfo.xp + 'XP', '#c4b5fd', 17);
          }
        } catch (e) { }
      }
      else { M4.quizStreak = 0; M4.save.streakClaimed = 0; }
    }
    const chestOf = () => (ctx.chest && typeof ctx.chest === 'object') ? ctx.chest : (ctx.chestIdx !== undefined ? M4.world.chests[ctx.chestIdx] : null);
    const altarOf = () => (ctx.altar && typeof ctx.altar === 'object') ? ctx.altar : (ctx.altarIdx !== undefined ? M4.world.altars[ctx.altarIdx] : null);
    const enemyOf = () => ctx.enemy || (ctx.enemyUid !== undefined ? M4.enemies.find(x => x.uid === ctx.enemyUid) : null);
    if (res.correct) {
      if (tr === 'super') {
        /* 슈퍼 퀴즈 보상: 화면 전체 메테오 폭발! */
        const targets = M4.enemies.filter(e => !e.dead && !e.passive).map(e => ({ e, d: dist(hero, e) })).sort((a, b) => a.d - b.d);
        for (const e of M4.enemies) { if (!e.dead && !e.passive && e.shielded && dist(hero, e) < 680) { e.shielded = false; e.stun = Math.max(e.stun, 2.2); e.shieldQuizCd = 0; e.shieldQuizPending = false; if (e.boss) e.invulnT = 0; } }
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const t = targets[i < targets.length ? i : -1];
          if (t) pts.push({ x: t.e.x, y: t.e.y });
          else pts.push({ x: hero.x + (rand() - 0.5) * 620, y: hero.y + (rand() - 0.5) * 480 });
        }
        for (let i = 0; i < pts.length; i++) {
          addEffect({ kind: 'meteorFall', x: pts[i].x, y: pts[i].y, dur: 0.5 + i * 0.06, color: i % 2 ? '#f97316' : '#a855f7' });
          const r = rollDamage(hero, 4.5);
          M4.telegraphs.push({ x: pts[i].x, y: pts[i].y, r: 170, t: 0, dur: 0.5 + i * 0.06, dmgR: { dmg: r.dmg, crit: true }, color: i % 2 ? '#f97316' : '#a855f7', meteor: true, stun: 1.5, slot: hero ? hero.slot : slot });
        }
        addEffect({ kind: 'ring', x: hero.x, y: hero.y, r0: 30, r1: 520, color: '#fde047', dur: 0.85 });
        for (let i = 0; i < 10; i++) spawnDrop('coin', hero.x + (rand() - 0.5) * 220, hero.y + (rand() - 0.5) * 160, 3 + Math.floor(rand() * 3));
        for (let i = 0; i < 1; i++) spawnDrop('gem', hero.x + (rand() - 0.5) * 160, hero.y + (rand() - 0.5) * 120, 1);
        M4.heroes.forEach(h => { if (h.alive) { const add = Math.round(h.maxHp * 0.25); h.hp = Math.min(h.maxHp, h.hp + add); } });
        addEffect({ kind: 'pillar', x: hero.x, y: hero.y, dur: 1.0, color: '#fde047' });
        addEffect({ kind: 'magicCircle', x: hero.x, y: hero.y, r: 150, color: '#fde047', dur: 0.8 });
        if (!fromGuest) addXp(quizXp('super', M4.quizStreak));
        netBanner('💥 정답! 메테오 폭발!! 🪙+' + quizCoinOf('super', M4.quizStreak), '#fde047');
        Snd.play('boom'); Snd.play('levelup');
        M4.cam.shake = Math.max(M4.cam.shake, 12);
      } else if (tr === 'chest') {
        const c = chestOf();
        if (c) { c.opened = true; c.respawnT = 170; addEffect({ kind: 'pillar', x: c.x, y: c.y, dur: 0.9, color: '#fde047' }); addEffect({ kind: 'ring', x: c.x, y: c.y - 8, r0: 10, r1: 110, color: '#fde047', dur: 0.5 }); addEffect({ kind: 'magicCircle', x: c.x, y: c.y, r: 90, color: '#fde047', dur: 0.7 }); }
        const bx = c ? c.x : hero.x, by = c ? c.y : hero.y;
        for (let i = 0; i < 6; i++) spawnDrop('coin', bx, by, 3 + Math.floor(rand() * 4));
        if (rand() < 0.6) spawnDrop('gem', bx, by, 1);
        spawnDrop('heart', bx, by, 1); spawnDrop('mana', bx, by, 15);
        const buffs = [['전설의 힘', 'atk', 1.5, 22, '⚔️', '#fb7185'], ['바람의 가호', 'spd', 1.35, 25, '🌬️', '#38bdf8'], ['자석 폭발', 'magnet', 2.4, 25, '🧲', '#c084fc']];
        const bf = buffs[Math.floor(rand() * buffs.length)];
        addBuff(bf[0], bf[1], bf[2], bf[3], bf[4], bf[5]);
        netFx({ e: 'buff', b: { name: bf[0], type: bf[1], mult: bf[2], dur: bf[3], icon: bf[4], color: bf[5] } });
        if (!fromGuest) { M4.save.stats.chests++; addXp(quizXp('chest')); }
        Snd.play('chest');
        netBanner('🎁 보물상자 열림! 대량 코인·보석 + ' + bf[4] + ' ' + bf[0] + '!', '#fde047');
      } else if (tr === 'altar') {
        const a = altarOf(); if (a) a.cd = 60;
        M4.heroes.forEach(h => { if (h.alive) { const add = Math.round(h.maxHp * 0.35); h.hp = Math.min(h.maxHp, h.hp + add); } });
        const buffs = [['제단의 축복', 'atk', 2.0, 25, '⚔️', '#fde047'], ['무적의 성벽', 'invincible', 1, 10, '🛡️', '#93c5fd'], ['정밀의 눈', 'crit', 0.3, 25, '🎯', '#c084fc']];
        const bf = buffs[Math.floor(rand() * buffs.length)];
        addBuff(bf[0], bf[1], bf[2], bf[3], bf[4], bf[5]);
        netFx({ e: 'buff', b: { name: bf[0], type: bf[1], mult: bf[2], dur: bf[3], icon: bf[4], color: bf[5] } });
        if (a) { addEffect({ kind: 'pillar', x: a.x, y: a.y, dur: 1.0, color: bf[5] }); addEffect({ kind: 'magicCircle', x: a.x, y: a.y, r: 110, color: bf[5], dur: 0.8 }); }
        if (!fromGuest) addXp(quizXp('altar'));
        Snd.play('correct');
        netBanner('🔮 마법 제단의 시험 통과! ' + bf[4] + ' ' + bf[0] + '!', bf[5]);
      } else if (tr === 'shield') {
        const e = enemyOf();
        if (e) { e.shieldQuizPending = false; breakShield(e, ctx.bossPhase ? 3.0 : 2.5, hero ? hero.slot : slot); }
        if (!fromGuest) addXp(quizXp('shield'));
        netBanner('🛡️ 정답! 방어막 브레이크!!', '#fde047');
        Snd.play('correct');
      }
    } else {
      if (tr === 'chest') { const c = chestOf(); if (c) c.cd = 8; }
      else if (tr === 'altar') { const a = altarOf(); if (a) a.cd = 30; }
      else if (tr === 'shield') { const e = enemyOf(); if (e) { e.shieldQuizCd = 7; e.shieldQuizPending = false; } }
      if (!fromGuest) addXp(quizXp('wrong'));
      if (global.M4UI) M4UI.toast('아쉽다! 다음 찬스에 다시 도전!', 'warn');
    }
    save();
    if (global.M4UI) M4UI.updateHud();
    return true;
  }
  M4.applyQuizResult = applyQuizResult;
  M4.onQuizResult = function (res) {
    if (M4.netRole === 'guest') { if (global.M4Net) M4Net.guestQuizResult(res); return; }
    applyQuizResult(res, M4.active, false);
  };
  M4.applyGuestQuizResult = function (res, slot) { return applyQuizResult(res, slot, true); };

  /* ============================================================ 상점 동작 */
  /* v19: 재화는 언제나 0 이상의 자연수 — 모든 증감은 이 도우미를 거친다 */
  const nat = v => Math.max(0, Math.floor(Number(v) || 0));
  M4.nat = nat;
  /* v20: 뽑기 잠금은 별도 플래그가 아니라 '결과 화면(#gachaStage)이 실제로 열려 있는지'로 판단 —
     플래그가 남아 버튼이 영영 먹통이 되는 일을 원천 차단 (iOS Safari 버그 수정의 핵심) */
  function gachaBusy() {
    try { const st = global.document && document.getElementById('gachaStage'); return !!(st && !st.classList.contains('hidden')); }
    catch (e) { return false; }
  }
  M4.gachaBusy = gachaBusy;
  M4.grantGems = function (n) { const g = Math.round(Number(n) || 0); if (g <= 0) return 0; M4.save.gems = nat(M4.save.gems) + g; M4._dirty = true; return g; };
  M4.grantCoins = function (n) { const c = Math.round(Number(n) || 0); if (c <= 0) return 0; M4.save.coins = nat(M4.save.coins) + c; M4._dirty = true; return c; };
  M4.grantShards = function (n) { const sh = Math.round(Number(n) || 0); if (sh <= 0) return 0; M4.save.shards = nat(M4.save.shards) + sh; M4._dirty = true; return sh; };
  M4.afford = function (price) { price = price || {}; return nat(M4.save.coins) >= Math.round(price.coins || 0) && nat(M4.save.gems) >= Math.round(price.gems || 0) && nat(M4.save.shards) >= Math.round(price.shards || 0); };
  /* v21: 부족한 재화를 '현재 X / 필요 Y'로 정확히 알려 주는 문구 — 상점 버튼·뽑기 토스트 공용 */
  M4.lackText = function (price) {
    price = price || {};
    const c = nat(M4.save.coins), g = nat(M4.save.gems), sh = nat(M4.save.shards);
    const parts = [];
    if (price.coins && c < Math.round(price.coins)) parts.push(['🪙 코인', c, Math.round(price.coins)]);
    if (price.gems && g < Math.round(price.gems)) parts.push(['💎 보석', g, Math.round(price.gems)]);
    if (price.shards && sh < Math.round(price.shards)) parts.push(['⭐ 별조각', sh, Math.round(price.shards)]);
    if (!parts.length) return '';
    if (parts.length === 1) return parts[0][0] + '이 부족해요! (현재 ' + parts[0][1] + ' / 필요 ' + parts[0][2] + ')';
    return parts.map(a => a[0] + ' ' + a[1] + '/' + a[2]).join(' · ') + '이 부족해요!';
  };
  M4.pay = function (price) {
    if (gachaBusy()) return false;
    if (!M4.afford(price)) return false;
    M4.save.coins = nat(nat(M4.save.coins) - Math.round(price.coins || 0));
    M4.save.gems = nat(nat(M4.save.gems) - Math.round(price.gems || 0));
    M4.save.shards = nat(nat(M4.save.shards) - Math.round(price.shards || 0));
    return true;
  };

  M4.findItem = function (cat, id) {
    const list = D.COSMETICS[cat] || D.EQUIPMENT[cat] || (cat === 'skills' ? D.SHOP_SKILLS.map(s => D.SKILLS[s]) : []);
    return list.find(x => x.id === id) || null;
  };
  /* 오늘의 특가: 하루마다 바뀌는 영웅·전설 4종 15% 할인 */
  let _dealCache = { key: '', list: null };
  M4.dailyDeals = function () {
    const key = M4.todayKey();
    if (_dealCache.key === key && _dealCache.list) return _dealCache.list;
    let seed = 2166136261; for (let i = 0; i < key.length; i++) seed = Math.imul(seed ^ key.charCodeAt(i), 16777619) >>> 0;
    const rnd = mulberry32(seed || 7);
    const pool = [];
    for (const c of D.COS_KEYS.concat(D.EQUIP_KEYS)) {
      const list = D.COSMETICS[c] || D.EQUIPMENT[c];
      for (const it of list) {
        if (Object.keys(it.price || {}).length === 0) continue;
        if (it.rarity !== 'legend' && it.rarity !== 'epic') continue;
        if (c === 'pet' && it.id !== 'p11' && it.id !== 'p12') continue;
        pool.push({ cat: c, id: it.id, rarity: it.rarity });
      }
    }
    const chosen = []; const used = new Set();
    let guard = 0;
    while (chosen.length < 4 && guard++ < 200) {
      const p = pool[Math.floor(rnd() * pool.length)];
      const k = p.cat + ':' + p.id;
      if (used.has(k)) continue;
      used.add(k); chosen.push({ cat: p.cat, id: p.id, off: 15 });
    }
    _dealCache = { key, list: chosen };
    return chosen;
  };
  M4.dealOf = function (cat, id) { return M4.dailyDeals().find(d => d.cat === cat && d.id === id) || null; };
  M4.priceOf = function (cat, id) {
    const it = M4.findItem(cat, id); if (!it) return null;
    const price = Object.assign({}, it.price || {});
    const dl = M4.dealOf(cat, id);
    if (dl && M4.save.owned[cat] && !M4.save.owned[cat].includes(id)) {
      for (const k of ['coins', 'gems', 'shards']) if (price[k]) price[k] = Math.max(1, Math.round(price[k] * (100 - dl.off) / 100));   /* 할인가도 정수 */
    }
    return price;
  };
  M4.buyItem = function (cat, id) {
    const it = M4.findItem(cat, id); if (!it) return false;
    const owned = M4.save.owned[cat]; if (!owned) return false;
    if (owned.includes(id)) { return M4.equipItem(cat, id); }
    if (it.lv && (Number(M4.save.level) || 1) < it.lv) {
      if (global.M4UI) M4UI.toast('🔒 <b>Lv.' + it.lv + '</b> 이상이어야 구매할 수 있어요! (지금 Lv.' + M4.save.level + ')', 'warn');
      Snd.play('wrong'); return false;
    }
    const price = M4.priceOf(cat, id);
    if (!M4.pay(price)) { if (global.M4UI) M4UI.toast(M4.lackText(price) || '🪙 코인이나 💎 보석이 부족해요!', 'warn'); Snd.play('wrong'); return false; }
    owned.push(id);
    if (cat === 'pet') { M4.save.petLv = M4.save.petLv || {}; if (!M4.save.petLv[id]) M4.save.petLv[id] = 1; }
    M4.equipItem(cat, id, true);
    Snd.play('buy');
    if (global.M4UI) { M4UI.toast('🛍️ ' + it.icon + ' ' + it.name + ' 구매 & 장착 완료!' + (cat === 'pet' ? ' 🐾' : ''), 'good'); M4UI.refreshShop(); }
    save();
    return true;
  };
  M4.equipItem = function (cat, id, silent) {
    if (!M4.save.owned[cat] || !M4.save.owned[cat].includes(id)) return false;
    M4.save.equipped[cat] = id;
    refreshStats(false);
    if (!silent) { Snd.play('ui'); if (global.M4UI) { M4UI.refreshShop(); } }
    save(); if (global.M4UI) M4UI.updateHud();
    return true;
  };
  M4.buySkill = function (id) {
    const sk = D.SKILLS[id]; if (!sk || sk.free) return false;
    if (M4.save.owned.skills.includes(id)) { return M4.equipSkill(id); }
    if (!M4.pay(sk.price)) { if (global.M4UI) M4UI.toast(M4.lackText(sk.price) || '🪙 코인이나 💎 보석이 부족해요!', 'warn'); Snd.play('wrong'); return false; }
    M4.save.owned.skills.push(id); M4.save.skillSlot = id;
    Snd.play('buy');
    if (global.M4UI) { M4UI.toast('🔮 ' + sk.icon + ' ' + sk.name + ' 습득 & E 슬롯 장착!', 'good'); M4UI.refreshShop(); }
    save(); return true;
  };
  M4.equipSkill = function (id) {
    if (!M4.save.owned.skills.includes(id)) return false;
    M4.save.skillSlot = id; Snd.play('ui');
    if (global.M4UI) { M4UI.refreshShop(); M4UI.updateHud(); }
    save(); return true;
  };

  /* ============================================================ 강화 · 성장시스템 */
  M4.enhanceCost = function (cat) {
    const lv = Math.max(0, Math.min(D.ENHANCE.max, Number((M4.save.enh || {})[cat]) || 0));
    return D.ENHANCE.cost(lv);
  };
  /* 다음 단계 성공 확률 = 기본 + 쌓인 보너스 (실패해도 파괴 없음) */
  M4.enhanceChance = function (cat) {
    const lv = Math.max(0, Math.min(D.ENHANCE.max, Number((M4.save.enh || {})[cat]) || 0));
    if (lv >= D.ENHANCE.max) return 0;
    const pity = Math.max(0, Number((M4.save.enhPity || {})[cat]) || 0);
    return Math.min(1, Math.round((D.ENHANCE.baseChance(lv) + pity * D.ENHANCE.pityStep) * 1000) / 1000);
  };
  M4.enhance = function (cat) {
    if (!D.EQUIP_KEYS.includes(cat)) return null;
    const lv = Math.max(0, Math.min(D.ENHANCE.max, Number((M4.save.enh || {})[cat]) || 0));
    if (lv >= D.ENHANCE.max) { if (global.M4UI) M4UI.toast('✨ 이미 최고 강화(+' + D.ENHANCE.max + ')예요!', 'good'); return null; }
    const cost = D.ENHANCE.cost(lv);
    if (nat(M4.save.coins) < cost.coins || nat(M4.save.shards) < cost.shards) {
      if (global.M4UI) M4UI.toast(M4.lackText(cost) || ('🪙 코인(필요 ' + cost.coins + ')이나 ⭐ 별조각(필요 ' + cost.shards + ')이 부족해요!'), 'warn');
      Snd.play('wrong'); return null;
    }
    M4.save.coins = nat(M4.save.coins) - cost.coins; M4.save.shards = nat(M4.save.shards) - cost.shards;
    const chance = M4.enhanceChance(cat);
    const ok = rand() < chance;
    M4.save.enhPity = M4.save.enhPity || { weapon: 0, shield: 0, boots: 0, ring: 0 };
    if (ok) {
      M4.save.enh[cat] = lv + 1;
      M4.save.enhPity[cat] = 0;
      Snd.play('levelup');
      refreshStats(true); save();
      if (global.M4UI) { M4UI.updateHud(); M4UI.refreshShop(); }
      return { ok: true, level: lv + 1, chance: chance };
    }
    M4.save.enhPity[cat] = (Number(M4.save.enhPity[cat]) || 0) + 1;
    Snd.play('wrong');
    save();
    if (global.M4UI) { M4UI.updateHud(); M4UI.refreshShop(); }
    return { ok: false, level: lv, chance: chance, next: M4.enhanceChance(cat) };
  };

  M4.skillLvOf = function (id) { return Math.max(1, Math.min(D.SKILL_LV.max, Number((M4.save.skillLv || {})[id]) || 1)); };
  M4.skillUpCost = function (id) { return D.SKILL_LV.cost(M4.skillLvOf(id) - 1); };
  M4.skillUp = function (id) {
    const sk = D.SKILLS[id]; if (!sk) return null;
    if (!M4.save.owned.skills.includes(id)) { if (global.M4UI) M4UI.toast('먼저 이 마법을 구매해 주세요!', 'warn'); return null; }
    const lv = M4.skillLvOf(id);
    if (lv >= D.SKILL_LV.max) { if (global.M4UI) M4UI.toast('✨ 이미 최고 레벨(Lv.' + D.SKILL_LV.max + ')이에요!', 'good'); return null; }
    const cost = D.SKILL_LV.cost(lv - 1);
    if (nat(M4.save.coins) < cost.coins || nat(M4.save.shards) < cost.shards) {
      if (global.M4UI) M4UI.toast(M4.lackText(cost) || ('🪙 코인(필요 ' + cost.coins + ')이나 ⭐ 별조각(필요 ' + cost.shards + ')이 부족해요!'), 'warn');
      Snd.play('wrong'); return null;
    }
    M4.save.coins = nat(M4.save.coins) - cost.coins; M4.save.shards = nat(M4.save.shards) - cost.shards;
    M4.save.skillLv = M4.save.skillLv || {};
    M4.save.skillLv[id] = lv + 1;
    Snd.play('levelup'); save();
    if (global.M4UI) { M4UI.updateHud(); M4UI.refreshShop(); }
    return { ok: true, level: lv + 1 };
  };
  /* 마법 레벨 보정 (배율·범위·색) */
  M4.skillStats = function (id) {
    const sk = D.SKILLS[id]; if (!sk) return null;
    const lv = M4.skillLvOf(id);
    const mult = (sk.mult || 0) * (1 + (lv - 1) * D.SKILL_LV.multPer);
    const radius = sk.radius ? Math.round(sk.radius * (1 + (lv - 1) * D.SKILL_LV.radiusPer)) : sk.radius;
    const color = lv > 1 ? D.SKILL_LV.colors[Math.min(D.SKILL_LV.colors.length - 1, lv - 1)] : sk.color;
    return Object.assign({}, sk, { mult, radius, color, lv });
  };

  M4.allocStat = function (key) {
    if (!D.STATS.keys.includes(key)) return false;
    if ((Number(M4.save.statPts) || 0) <= 0) { if (global.M4UI) M4UI.toast('남은 스탠 포인트가 없어요 — 레벨업으로 모아 보세요!', 'warn'); return false; }
    M4.save.alloc = M4.save.alloc || { atk: 0, hp: 0, spd: 0, luck: 0 };
    if ((Number(M4.save.alloc[key]) || 0) >= D.STATS.maxEach) { if (global.M4UI) M4UI.toast('이 스탠은 최대치예요!', 'warn'); return false; }
    M4.save.alloc[key] = (Number(M4.save.alloc[key]) || 0) + 1;
    M4.save.statPts = (Number(M4.save.statPts) || 0) - 1;
    refreshStats(true); Snd.play('buy'); save();
    if (global.M4UI) { M4UI.updateHud(); M4UI.refreshShop(); }
    return true;
  };
  M4.resetAlloc = function () {
    const al = M4.save.alloc || {};
    const used = D.STATS.keys.reduce((a, k) => a + (Number(al[k]) || 0), 0);
    if (!used) return 0;
    const cost = used * 12;
    if ((Number(M4.save.coins) || 0) < cost) { if (global.M4UI) M4UI.toast(M4.lackText({ coins: cost }) || ('🪙 포인트 반환에는 ' + cost + ' 코인이 필요해요'), 'warn'); return 0; }
    M4.save.coins = nat(M4.save.coins) - cost;
    M4.save.statPts = (Number(M4.save.statPts) || 0) + used;
    M4.save.alloc = { atk: 0, hp: 0, spd: 0, luck: 0 };
    refreshStats(true); save();
    if (global.M4UI) { M4UI.updateHud(); M4UI.refreshShop(); }
    return used;
  };

  function weightedPick(weights) {
    const keys = Object.keys(weights); let total = 0;
    for (const k of keys) total += Number(weights[k]) || 0;
    let r = rand() * total;
    for (const k of keys) { r -= Number(weights[k]) || 0; if (r < 0) return k; }
    return keys[0];
  }
  function itemPoolFor(rarity, preferUnowned) {
    const cats = D.COS_KEYS.concat(D.EQUIP_KEYS);
    const pool = [];
    for (const c of cats) {
      const list = D.COSMETICS[c] || D.EQUIPMENT[c];
      for (const it of list) {
        if (Object.keys(it.price || {}).length === 0) continue;
        if (c === 'pet') continue;                       /* 펫은 펫 알 뽑기에서 */
        if (it.rarity !== rarity) continue;
        pool.push({ c, it });
      }
    }
    if (preferUnowned) { const un = pool.filter(p => !M4.save.owned[p.c].includes(p.it.id)); if (un.length) return un; }
    return pool;
  }
  /* v19 뽑기 전면 수정:
     - 천장 카운터(boxPity/petEggPity)는 '전설이 나온 뒤' 0으로 — 10번째에 강제 전설, 자연 전설이 먼저 나와도 리셋
     - 5회마다 '희귀+' 확정: 5의 배수 회차에서 coin/gem/rare가 나와도 epic 이상으로 승격(예전엔 rare가 그대로 나옴)
     - 모든 보석·별조각·코인 증감은 정수(내림/반올림)만 사용
     - 결과 연출 중에는 _gachaLock으로 중복 뽑기(연타) 차단 */
  function grantBox(boxId, free) {
    const gem = boxId === 'gemBox', star = boxId === 'starBox';
    const rates = D.BOX_RATES[boxId] || D.BOX_RATES.coinBox;
    if (!free) M4.save.boxTotal = nat(M4.save.boxTotal) + 1;
    let kind = weightedPick(rates);
    if (star) {
      M4.save.starCount = nat(M4.save.starCount) + 1;
      M4.save.boxPity = nat(M4.save.boxPity) + 1;
      const legendPity = M4.save.boxPity >= D.GACHA.starLegendPity;
      const rareEvery = (M4.save.starCount % D.GACHA.starRareEvery) === 0;
      if (legendPity) kind = 'legend';
      else if (rareEvery && kind !== 'legend' && kind !== 'epic') kind = 'epic';
      if (kind === 'legend') M4.save.boxPity = 0;
    }
    if (kind === 'coin') {
      const amt = gem ? 110 + Math.floor(rand() * 200) : 70 + Math.floor(rand() * 140);
      M4.grantCoins(amt);
      return { icon: '🪙', title: '코인 잔뜩!', desc: '+' + amt + ' 코인', rarity: gem ? 'epic' : 'rare' };
    }
    if (kind === 'gem') {
      const amt = gem ? 5 + Math.floor(rand() * 8) : 2 + Math.floor(rand() * 3);
      M4.grantGems(amt);
      return { icon: '💎', title: '보석 발견!', desc: '+' + amt + ' 보석', rarity: gem ? 'legend' : 'epic' };
    }
    let pool = itemPoolFor(kind, true);
    if (!pool.length) {
      for (const r of ['legend', 'epic', 'rare', 'common']) { pool = itemPoolFor(r, true); if (pool.length) { kind = r; break; } }
    }
    if (!pool.length) { M4.grantCoins(90); return { icon: '🪙', title: '코인 잔뜩!', desc: '+90 코인', rarity: 'rare' }; }
    const sel = pool[Math.floor(rand() * pool.length)];
    if (!M4.save.owned[sel.c].includes(sel.it.id)) {
      M4.save.owned[sel.c].push(sel.it.id); M4.equipItem(sel.c, sel.it.id, true);
      const rar = D.RARITY[sel.it.rarity] || D.RARITY.common;
      return { icon: sel.it.icon, title: sel.it.name, desc: rar.name + ' · 새 아이템 획득 & 장착!', rarity: sel.it.rarity, item: sel.it.id, cat: sel.c, isNew: true };
    }
    /* 중복 → 별조각 + 코인 환급 (정수) */
    const dsh = Math.max(1, Math.round(D.GACHA.dupShards[sel.it.rarity] || 4));
    const dco = Math.max(1, Math.round(D.GACHA.dupCoins[sel.it.rarity] || 50));
    M4.grantCoins(dco); M4.grantShards(dsh);
    return { icon: '⭐', title: '중복! 별조각 대환급', desc: '+' + dsh + ' 별조각 · +' + dco + ' 코인', rarity: sel.it.rarity, isNew: false, shards: dsh, item: sel.it.id, cat: sel.c };
  }
  M4.openBox = function (boxId) {
    const box = D.BOXES[boxId]; if (!box) return null;
    if (gachaBusy()) return null;
    if (!M4.pay(box.price)) { if (global.M4UI) M4UI.toast(M4.lackText(box.price) || '🪙 코인이나 💎 보석이 부족해요!', 'warn'); Snd.play('wrong'); return null; }
    const res = grantBox(boxId, false);
    Snd.play('chest');
    save(); if (global.M4UI) M4UI.updateHud();
    return res;
  };
  /* 무료 일일 뽑기 1회 (별빛 뽑기 1회 무료 · 천장 카운터에도 반영) */
  M4.canFreePull = function () { return M4.save.freePullDay !== M4.todayKey(); };
  M4.claimFreePull = function () {
    if (gachaBusy()) return null;
    if (!M4.canFreePull()) return null;
    M4.save.freePullDay = M4.todayKey();
    const res = grantBox('starBox', true);
    Snd.play('chest'); save(); if (global.M4UI) M4UI.updateHud();
    return res;
  };

  /* ------------------------------------------------------------ 펫 시스템 */
  M4.petDef = function (id) { return (D.COSMETICS.pet || []).find(x => x.id === id) || null; };
  M4.petLvOf = function (id) {
    if (!id || id === 'p0') return 0;
    return Math.max(1, Math.min((D.PET_LV && D.PET_LV.max) || 20, Number((M4.save.petLv || {})[id]) || 1));
  };
  M4.petStageName = function (st) { return st >= 3 ? '초월' : st === 2 ? '각성' : st === 1 ? '진화' : ''; };
  M4.petStage = function (lv) { return lv >= 15 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0; };
  M4.petAbilityInfo = function (id) {
    const it = M4.petDef(id); if (!it || !it.ability) return null;
    const lv = M4.petLvOf(id); if (!lv) return null;
    const P = D.PET_LV;
    const evo = P.evoMult ? P.evoMult(lv) : (lv >= 10 ? 1.35 : lv >= 5 ? 1.15 : 1);
    const rMult = it.rarity === 'mythic' ? 1.6 : it.rarity === 'legend' ? 1.35 : 1;
    if (it.ability === 'magnet') { const v = Math.round(P.magnetPer * lv * evo); return { type: 'magnet', name: it.abilityName, value: v, text: '코인 자석 반경 +' + v }; }
    if (it.ability === 'speed') { const v = P.spdPctPer * lv * evo; return { type: 'speed', name: it.abilityName, value: v, text: '이동속도 +' + Math.round(v * 100) + '%' }; }
    if (it.ability === 'attack') { const cd = Math.max(P.atkCdMin, P.atkCdBase - P.atkCdPer * lv); const mult = (P.atkMultBase + P.atkMultPer * lv) * evo * (it.rarity === 'mythic' ? 1.65 : it.rarity === 'legend' ? 1.5 : it.rarity === 'epic' ? 1.2 : 1); return { type: 'attack', name: it.abilityName, cd, mult, text: cd.toFixed(1) + '초마다 자동 공격 · 위력 ' + Math.round(mult * 100) + '%' }; }
    if (it.ability === 'heal') { const cd = Math.max(P.healCdMin, P.healCdBase - P.healCdPer * lv); const pct = (P.healPctBase + P.healPctPer * lv) * evo * (it.rarity === 'mythic' ? 1.5 : it.rarity === 'legend' ? 1.25 : 1); return { type: 'heal', name: it.abilityName, cd, pct, text: cd.toFixed(1) + '초마다 파티 체력 +' + (pct * 100).toFixed(1) + '%' }; }
    if (it.ability === 'quiz') { const coin = Math.round((P.quizCoinBase + P.quizCoinPer * lv) * evo), xp = Math.round(4 * lv * evo); return { type: 'quiz', name: it.abilityName, coin, xp, text: '퀴즈 정답 시 +' + coin + '코인 · +' + xp + 'XP' }; }
    if (it.ability === 'coin') { const pct = P.coinPctPer * lv * evo; return { type: 'coin', name: it.abilityName, pct, text: '코인 획득 +' + Math.round(pct * 100) + '%' }; }
    if (it.ability === 'xp') { const pct = P.xpPctPer * lv * evo; return { type: 'xp', name: it.abilityName, pct, text: '경험치 획득 +' + Math.round(pct * 100) + '%' }; }
    if (it.ability === 'crit') { const c = P.critPer * lv * evo; return { type: 'crit', name: it.abilityName, c, text: '크리티컬 확률 +' + (c * 100).toFixed(1) + '%' }; }
    if (it.ability === 'shield') { const cd = Math.max(P.pulseCdMin, P.pulseCdBase + 2.5 - P.pulseCdPer * lv); const dur = (P.shieldDur + Math.floor(lv / 4)) * evo; return { type: 'shield', name: it.abilityName, cd, dur, text: cd.toFixed(1) + '초마다 ' + dur.toFixed(1) + '초 보호막 (피해 -' + Math.round(P.shieldReduce * 100) + '%)' }; }
    if (it.ability === 'stun') { const cd = Math.max(P.pulseCdMin, P.pulseCdBase - P.pulseCdPer * lv); return { type: 'stun', name: it.abilityName, cd, text: cd.toFixed(1) + '초마다 주변 적 감전·기절' }; }
    if (it.ability === 'slow') { const cd = Math.max(P.pulseCdMin, P.pulseCdBase - P.pulseCdPer * lv); return { type: 'slow', name: it.abilityName, cd, text: cd.toFixed(1) + '초마다 주변 적 빙결·감속' }; }
    if (it.ability === 'meteor') { const cd = Math.max(P.pulseCdMin, P.pulseCdBase - P.pulseCdPer * lv); const mult = (P.meteorMultBase + P.meteorMultPer * lv) * evo * rMult; return { type: 'meteor', name: it.abilityName, cd, mult, text: cd.toFixed(1) + '초마다 별똥별 폭발 · 위력 ' + Math.round(mult * 100) + '%' }; }
    if (it.ability === 'chain') { const cd = Math.max(P.chainCdMin, P.chainCdBase - P.chainCdPer * lv); const mult = (P.chainMultBase + P.chainMultPer * lv) * evo * rMult; return { type: 'chain', name: it.abilityName, cd, mult, text: cd.toFixed(1) + '초마다 번개 연쇄 ' + (P.chainCount || 4) + '명 · 위력 ' + Math.round(mult * 100) + '%' }; }
    return null;
  };
  M4.feedPetCost = function (id) { return D.PET_LV.feedCost(M4.petLvOf(id) || 1); };
  M4.feedPet = function (id) {
    const it = M4.petDef(id); if (!it || it.id === 'p0') return null;
    if (!M4.save.owned.pet.includes(id)) { if (global.M4UI) M4UI.toast('먼저 이 펫을 입양해 주세요!', 'warn'); return null; }
    const lv = M4.petLvOf(id);
    if (lv >= D.PET_LV.max) { if (global.M4UI) M4UI.toast('✨ 이미 최고 레벨(Lv.' + D.PET_LV.max + ')이에요!', 'good'); return null; }
    const cost = D.PET_LV.feedCost(lv);
    if (nat(M4.save.coins) < cost.coins || nat(M4.save.shards) < cost.shards) {
      if (global.M4UI) M4UI.toast(M4.lackText(cost) || ('🪙 코인(필요 ' + cost.coins + ')이나 ⭐ 별조각(필요 ' + cost.shards + ')이 부족해요!'), 'warn');
      Snd.play('wrong'); return null;
    }
    M4.save.coins = nat(M4.save.coins) - cost.coins; M4.save.shards = nat(M4.save.shards) - cost.shards;
    M4.save.petLv = M4.save.petLv || {};
    M4.save.petLv[id] = lv + 1;
    const evo = D.PET_LV.evoLevels.includes(lv + 1);
    if (M4.heroes[M4.active]) M4.heroes[M4.active].petEvoFx = evo ? 1.2 : 0.6;
    refreshStats(true); Snd.play(evo ? 'levelup' : 'buy'); save();
    if (global.M4UI) {
      M4UI.updateHud(); M4UI.refreshShop();
      const stName = M4.petStageName(M4.petStage(lv + 1));
      M4UI.toast((evo ? '🌈 ' + it.name + ' ' + stName + '!! ' : '🍖 ' + it.name + ' ') + '<b>Lv.' + (lv + 1) + '</b>' + (evo ? ' — 크기·오라·능력이 크게 강해졌어요!' : ' — 능력치가 올라갔어요!'), 'good');
    }
    return { ok: true, level: lv + 1, evolved: evo };
  };
  M4.equipPet = function (id) {
    if (!M4.save.owned.pet.includes(id)) return false;
    M4.save.equipped.pet = id;
    if (M4.heroes[M4.active]) M4.heroes[M4.active].petE = null;
    refreshStats(false); Snd.play('ui'); save();
    if (global.M4UI) { M4UI.refreshShop(); M4UI.updateHud(); }
    return true;
  };
  function grantPetEgg() {
    M4.save.petEggTotal = nat(M4.save.petEggTotal) + 1;
    M4.save.petEggPity = nat(M4.save.petEggPity) + 1;
    const legendPity = M4.save.petEggPity >= D.GACHA.petLegendPity;
    const epicEvery = (M4.save.petEggTotal % D.GACHA.petEpicEvery) === 0;
    let rar = weightedPick(D.PET_EGG.rates);
    if (legendPity) rar = 'legend';
    else if (rar === 'rare' && epicEvery) rar = 'epic';
    /* v20: 전설·신화가 나오면 천장 카운터 리셋 (자연 신화도 포함) */
    if (rar === 'legend' || rar === 'mythic') M4.save.petEggPity = 0;
    let pool = D.PET_EGG.pool.map(id => M4.petDef(id)).filter(it => it && it.rarity === rar);
    if (!pool.length) pool = D.PET_EGG.pool.map(id => M4.petDef(id)).filter(Boolean);
    const un = pool.filter(it => !M4.save.owned.pet.includes(it.id));
    const pickPool = un.length ? un : pool;
    const sel = pickPool[Math.floor(rand() * pickPool.length)];
    if (!M4.save.owned.pet.includes(sel.id)) {
      M4.save.owned.pet.push(sel.id);
      M4.save.petLv = M4.save.petLv || {}; if (!M4.save.petLv[sel.id]) M4.save.petLv[sel.id] = 1;
      M4.equipItem('pet', sel.id, true);
      if (M4.heroes[M4.active]) M4.heroes[M4.active].petE = null;
      const r = D.RARITY[sel.rarity] || D.RARITY.common;
      return { icon: sel.icon, title: sel.name, desc: r.name + ' 펫 · 새 친구 획득 & 장착!', rarity: sel.rarity, isNew: true, pet: sel.id };
    }
    const dsh = Math.max(1, Math.round(D.GACHA.petDupShards[sel.rarity] || 5));
    const dco = Math.max(1, Math.round(D.GACHA.petDupCoins[sel.rarity] || 35));
    M4.grantCoins(dco); M4.grantShards(dsh);
    return { icon: '⭐', title: '중복 펫! 별조각 대환급', desc: sel.name + ' 중복 · +' + dsh + ' 별조각 · +' + dco + ' 코인', rarity: sel.rarity, isNew: false, shards: dsh, pet: sel.id };
  }
  M4.openPetEgg = function () {
    if (gachaBusy()) return null;
    if (!M4.pay(D.PET_EGG.price)) { if (global.M4UI) M4UI.toast(M4.lackText(D.PET_EGG.price) || '🪙 코인이나 ⭐ 별조각이 부족해요!', 'warn'); Snd.play('wrong'); return null; }
    const res = grantPetEgg();
    Snd.play('chest'); save(); if (global.M4UI) M4UI.updateHud();
    return res;
  };
  M4.todayKey = function () { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  M4.claimDaily = function () {
    const key = M4.todayKey();
    if (M4.save.dailyClaimed === key) return null;
    M4.save.dailyClaimed = key;
    const coins = 60, gems = 1;
    M4.grantCoins(coins); M4.grantGems(gems);
    Snd.play('buy'); save(); if (global.M4UI) M4UI.updateHud();
    return { coins, gems };
  };
  M4.canClaimStreak = function () { return M4.quizStreak - (M4.save.streakClaimed || 0) >= 3; };
  M4.claimStreak = function () {
    if (!M4.canClaimStreak()) return null;
    const bundles = Math.floor((M4.quizStreak - M4.save.streakClaimed) / 3);
    const gems = bundles * 1, coins = bundles * 35;
    M4.save.streakClaimed = (M4.save.streakClaimed || 0) + bundles * 3;
    M4.grantGems(gems); M4.grantCoins(coins);
    Snd.play('buy'); save(); if (global.M4UI) M4UI.updateHud();
    return { gems, coins, bundles };
  };
  /* v19: 소모품 사용 — 구매 즉시 효과 발동(회복 물약·버프 스크롤) */
  M4.useConsumable = function (id) {
    const c = (D.CONSUMABLES || []).find(x => x.id === id); if (!c) return null;
    if (!M4.pay(c.price)) { if (global.M4UI) M4UI.toast(M4.lackText(c.price) || '🪙 코인이 부족해요!', 'warn'); Snd.play('wrong'); return null; }
    const ef = c.effect || {};
    const hero = M4.heroes[M4.active] || M4.heroes[0];
    if (ef.heal) {
      let healed = 0;
      M4.heroes.forEach(h => { if (h.alive && h.hp < h.maxHp) { h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * ef.heal)); healed++; } });
      if (hero) { addText(hero.x, hero.y - 100, c.icon + ' +' + Math.round(ef.heal * 100) + '%', '#4ade80', 20); addEffect({ kind: 'ring', x: hero.x, y: hero.y - 8, r0: 12, r1: 100, color: '#4ade80', dur: 0.45 }); }
      if (!healed && global.M4UI) M4UI.toast('이미 체력이 가득해요!', 'warn');
    }
    if (ef.buff) {
      addBuff(ef.buff[0], ef.buff[1], ef.buff[2], ef.buff[3], ef.buff[4], ef.buff[5]);
      netFx({ e: 'buff', b: { name: ef.buff[0], type: ef.buff[1], mult: ef.buff[2], dur: ef.buff[3], icon: ef.buff[4], color: ef.buff[5] } });
    }
    Snd.play('buy'); save(); if (global.M4UI) M4UI.updateHud();
    return { ok: true, name: c.name, icon: c.icon };
  };

  /* ============================================================ 시작 / 업데이트 */
  function fillInitial() {
    for (let i = 0; i < 12; i++) { M4.spawnTimer = 0; updateSpawns(0); }
  }

  M4.startGame = function (profiles, opts) {
    opts = opts || {};
    const partySize = [1, 2, 3].includes(Number(opts.partySize)) ? Number(opts.partySize) : 3;
    const src = Array.isArray(profiles) ? profiles.slice(0, 3) : [];
    while (src.length < 3) src.push({ name: ['지우', '민준', '서연'][src.length], cls: ['knight', 'mage', 'archer'][src.length] });
    M4.save.profiles = src.map((p, i) => ({ name: (p.name || '').trim().slice(0, 8) || ['지우', '민준', '서연'][i], cls: D.CLASSES[p.cls] ? p.cls : 'knight' }));
    M4.save.partySize = partySize;
    M4.save.unitFilter = opts.unitFilter || 'all';
    M4.save.partyAI = opts.partyAI !== false && partySize > 1;
    M4.save.sound = opts.sound !== false;
    M4.save.activeSlot = 0;
    M4.hitstop = 0;
    M4.world = buildWorld();
    M4.heroes = M4.save.profiles.slice(0, partySize).map((p, i) => makeHero(i, p));
    M4.heroes.forEach(h => { h.level = M4.save.level; });
    refreshStats(true);
    M4.active = 0;
    M4.enemies = []; M4.projectiles = []; M4.particles = []; M4.texts = []; M4.drops = []; M4.effects = []; M4.telegraphs = []; M4.zones = []; M4.buffs = [];
    M4.boss = null; M4.nearNpc = null; M4.mp = 100; M4.quizGauge = 0; M4.superReady = false; M4.quizQueue = []; M4.recentQ = [];
    M4.quizStreak = 0; M4.wipeT = 0; M4.spawnTimer = 0.3; M4.regionIdx = -1; M4.regionKey = 'village'; M4.time = 0;
    M4.world.pads.forEach(p => { p.cd = 0; p.charge = 0; });
    M4.heroes.forEach(h => { h.petE = null; h.petEvoFx = 0; });
    spawnEnemy('dummy', D.POI.dummy.x, D.POI.dummy.y, 'village', {});
    fillInitial();
    M4.cam.x = D.START.x; M4.cam.y = D.START.y; M4.cam.shake = 0; M4.cam.vx = 0; M4.cam.vy = 0;
    M4.screen = 'play';
    M4.flags.started = true;
    save();
  };

  M4.setActive = function (i) {
    if (M4.netRole === 'guest') return;
    if (i === M4.active || !M4.heroes[i] || !M4.heroes[i].alive || M4.heroes[i].remote) return;
    M4.active = i; M4.save.activeSlot = i;
    const h = M4.heroes[i];
    addEffect({ kind: 'ring', x: h.x, y: h.y - 8, r0: 8, r1: 70, color: h.clsDef.trim, dur: 0.4 });
    addText(h.x, h.y - 96, '🔄 ' + h.name + ' 차례!', h.clsDef.trim, 22);
    Snd.play('ui');
    if (global.M4UI) M4UI.updateHud();
    save();
  };

  M4.exitToTitle = function () { M4.screen = 'start'; save(); };

  M4.updateCamera = function (dt) {
    const hero = M4.heroes[M4.active] || M4.heroes[0];
    if (!hero) return;
    const cam = M4.cam;
    if (cam.vx === undefined) { cam.vx = 0; cam.vy = 0; }
    /* 이동 방향 약한 look-ahead (최대 70px) */
    const lx = clamp((hero.vx || 0) * 0.16, -70, 70);
    const ly = clamp((hero.vy || 0) * 0.12, -50, 50);
    const tx = hero.x + lx, ty = hero.y - 30 + ly;
    /* 임계 감쇠 스프링 팔로우 (부드럽게 따라오며 미세한 관성) */
    const stiff = 130, damp = 23;
    cam.vx += ((tx - cam.x) * stiff - cam.vx * damp) * dt;
    cam.vy += ((ty - cam.y) * stiff - cam.vy * damp) * dt;
    cam.x += cam.vx * dt; cam.y += cam.vy * dt;
    const W = D.WORLD, vw = M4.view.w / M4.view.scale / 2, vh = M4.view.h / M4.view.scale / 2;
    cam.x = vw * 2 >= W.w ? W.w / 2 : clamp(cam.x, vw, W.w - vw);
    cam.y = vh * 2 >= W.h ? W.h / 2 : clamp(cam.y, vh, W.h - vh);
    /* 화면 흔들림: 지수 감쇠 곡선으로 잦아듦 */
    if (cam.shake > 0) { cam.shake *= Math.exp(-dt * 8.5); if (cam.shake < 0.2) cam.shake = 0; }
  };

  function updateGuest(dt) {
    M4.time += dt;
    M4.mp = Math.min(100, M4.mp + 8.5 * dt);
    const hero = M4.heroes[M4.active];
    if (hero && !hero.alive) hero.flash = Math.max(0, hero.flash - dt);
    updateActive(dt);
    updateRegion();
    if (global.M4Net) { M4Net.guestUpdate(dt); M4Net.tick(dt); }
    updateAfter(dt);
    updateEffects(dt);
    updateParticles(dt);
    updateBuffs(dt);
    /* 로컬 고스트 투사체 이동 */
    for (let i = M4.projectiles.length - 1; i >= 0; i--) {
      const p = M4.projectiles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.trail && M4.particles.length < 340 && rand() < 0.8) {
        const cols = p.kind === 'fireball' ? ['#fb923c', '#fde047', '#ef4444'] : p.kind === 'arrow' ? ['#bbf7d0', '#86efac', '#ffffff'] : ['#d8b4fe', '#ffffff', '#fde047'];
        M4.particles.push({ x: p.x + (rand() - 0.5) * 6, y: p.y + (rand() - 0.5) * 6, vx: -p.vx * 0.05, vy: -p.vy * 0.05, life: 0, max: 0.24, size: p.kind === 'fireball' ? 9 : 5, color: cols[Math.floor(rand() * cols.length)], grav: -40, shape: rand() < 0.5 ? 'star' : 'dot' });
      }
      if (p.life <= 0 || p.x < 0 || p.y < 0 || p.x > D.WORLD.w || p.y > D.WORLD.h) M4.projectiles.splice(i, 1);
    }
    if (M4.wipeT > 0) M4.wipeT -= dt;
    if (M4._dirty) { M4._saveAcc = (M4._saveAcc || 0) + dt; if (M4._saveAcc >= 1.2) { M4._saveAcc = 0; M4._dirty = false; save(); } }
  }

  M4.update = function (dt) {
    if (!M4.world) return;
    if (M4.netRole === 'guest') { updateGuest(dt); return; }
    M4.time += dt;
    if (M4.wipeT > 0) { M4.wipeT -= dt; if (M4.wipeT <= 0) reviveParty(); }
    M4.mp = Math.min(100, M4.mp + 8.5 * dt);
    updateActive(dt);
    for (const h of M4.heroes) if (h.slot !== M4.active) updateAlly(h, dt);
    updatePets(dt);
    updateAfter(dt);
    updateSpawns(dt);
    for (const e of M4.enemies) updateEnemy(e, dt);
    separateEnemies();
    updateProjectiles(dt);
    updateTelegraphs(dt);
    updateZones(dt);
    updateDrops(dt);
    updateEffects(dt);
    updateParticles(dt);
    updateBuffs(dt);
    updateWorldObjects(dt);
    if (M4.enemies.some(e => e.dead)) M4.enemies = M4.enemies.filter(e => !e.dead);
    if (M4.boss && M4.boss.dead) M4.boss = null;
    if (global.M4Net) M4Net.tick(dt);
    /* 변경사항 자동 저장 (1.2초 간격) */
    if (M4._dirty) { M4._saveAcc = (M4._saveAcc || 0) + dt; if (M4._saveAcc >= 1.2) { M4._saveAcc = 0; M4._dirty = false; save(); } }
  };

  /* ============================================================ 디버그 (테스트용) */
  M4.debug = {
    teleport(x, y) { const n = M4.heroes.length; M4.heroes.forEach((h, i) => { if (h.alive) { h.x = x + (i - (n - 1) / 2) * 48; h.y = y + (i % 2) * 38; h.vx = 0; h.vy = 0; } }); M4.cam.x = x; M4.cam.y = y; M4.cam.vx = 0; M4.cam.vy = 0; },
    spawn(kind, dx, dy, lv, named) { const h = M4.heroes[M4.active]; return spawnEnemy(kind || 'slime', h.x + (dx || 120), h.y + (dy || 0), M4.regionKey || 'village', { lv: lv === undefined ? undefined : lv, named: !!named }); },
    triggerQuiz(trigger) { M4.quizQueue.push({ trigger: trigger || 'super' }); },
    setGauge(v) { M4.quizGauge = v; },
    addCoins(n) { M4.grantCoins(n); if (global.M4UI) M4UI.updateHud(); },
    addGems(n) { M4.grantGems(n); if (global.M4UI) M4UI.updateHud(); },
    addShards(n) { M4.grantShards(n); if (global.M4UI) M4UI.updateHud(); },
    addXp(n) { addXp(n); },
    equip(cat, id) { if (M4.save.owned[cat] && !M4.save.owned[cat].includes(id)) M4.save.owned[cat].push(id); M4.equipItem(cat, id, true); },
    giveSkill(id) { if (!M4.save.owned.skills.includes(id)) M4.save.owned.skills.push(id); M4.equipSkill(id); },
    state() {
      return {
        screen: M4.screen, level: M4.save.level, xp: M4.save.xp, coins: M4.save.coins, gems: M4.save.gems,
        active: M4.active, enemies: M4.enemies.length, boss: M4.boss ? M4.boss.name : null,
        region: M4.regionKey, gauge: Math.round(M4.quizGauge), mp: Math.round(M4.mp), queue: M4.quizQueue.length,
        heroes: M4.heroes.map(h => ({ name: h.name, cls: h.cls, hp: Math.round(h.hp), max: h.maxHp, alive: h.alive, x: Math.round(h.x), y: Math.round(h.y) })),
        drops: M4.drops.length, projectiles: M4.projectiles.length, effects: M4.effects.length
      };
    }
  };

  M4.WORLD_KEYS = BIOME_KEYS;
  M4.BIDX = BIDX;
  M4.teleportParty = teleportParty;
  M4.doAttack = doAttack;
  M4.castSkill = castSkill;
  M4.resolveCircle = resolveCircle;
  M4.spawnDrop = spawnDrop;
  M4.addTelegraph = addTelegraph;
  M4.hurtHero = hurtHero;
  M4.killEnemy = killEnemy;
  M4.hitEnemy = hitEnemy;
  M4.explodeAt = explodeAt;
  M4.aoe = aoe;
  global.M4 = M4;
})(window);
