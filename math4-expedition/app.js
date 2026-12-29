/* ==========================================================================
   app.js — 4학년 수학 원정대 코어 (상태 저장, 시작 화면, 월드맵 HUD, 사운드, FX)
   ========================================================================== */
(function () {
  'use strict';
  const { UNITS, UNIT_MAP, ALL_QUESTIONS, GENERATORS, shuffle } = window.M4Q;
  const { CLASSES, FREE_CLASSES, SHOP, SLOT_KEYS, SLOT_INFO, ALL_SHOP_ITEMS, findItem, findAnyItem, RARITY, SETS, CHEST_COST, CHEST_WEIGHTS, dealForDate, dealPrice, DIFFS, DIFF_KEYS, TIER_LABEL, BADGES, DAYS, STAGES, STAGE_MAP, DAY3_STAGES, stagesOfDay, chaptersOfDay } = window.M4G;
  const DEFAULT_EQUIP = { weapon: 'w0', offhand: 'o0', armor: 'a0', head: 'h0', cape: 'c0', pet: 'p0', title: 't0' };

  const LS_KEY = 'math4expedition.v2';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const App = window.App = window.App || {};
  App.$ = $; App.$$ = $$; App.esc = esc;

  /* ------------------------------------------------------------ 날짜/상태 */
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  App.todayStr = todayStr;

  function newSlot(i) {
    return {
      name: ['1번 탐험가', '2번 탐험가', '3번 탐험가'][i],
      cls: ['knight', 'mage', 'archer'][i],
      level: 1, xp: 0, gold: 80, diff: 'all',
      equip: Object.assign({}, DEFAULT_EQUIP),
      owned: { weapon: ['w0'], offhand: ['o0'], armor: ['a0'], head: ['h0'], cape: ['c0'], pet: ['p0'], title: ['t0'], cls: ['knight', 'mage', 'archer'] },
      potions: { heal: 2, mana: 1 },
      stages: {}, weak: {}, badges: [],
      today: { date: todayStr(), runs: [], maxCombo: 0, correct: 0, cleared: 0, questsClaimed: [] },
      stats: { correct: 0, answered: 0, battles: 0, wins: 0, maxCombo: 0, goldEarned: 0, skillWins: 0 }
    };
  }
  function defaultState() {
    return { ver: 2, activeSlot: 0, sound: true, mode: 'solo', day: 1, slots: [newSlot(0), newSlot(1), newSlot(2)] };
  }
  function loadState() {
    const d = defaultState();
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return d;
      const s = JSON.parse(raw);
      const out = Object.assign(d, s);
      out.slots = d.slots.map((base, i) => {
        const old = s.slots && s.slots[i] ? s.slots[i] : {};
        const sl = Object.assign({}, base, old);
        sl.equip = Object.assign({}, DEFAULT_EQUIP, old.equip || {});
        sl.owned = Object.assign({}, base.owned, old.owned || {});
        SLOT_KEYS.concat(['cls']).forEach(k => { if (!Array.isArray(sl.owned[k])) sl.owned[k] = base.owned[k].slice(); });
        FREE_CLASSES.forEach(c => { if (!sl.owned.cls.includes(c)) sl.owned.cls.push(c); });
        sl.potions = Object.assign({ heal: 0, mana: 0 }, old.potions || {});
        sl.stages = old.stages || {}; sl.weak = old.weak || {}; sl.badges = old.badges || [];
        sl.today = Object.assign({ date: todayStr(), runs: [], maxCombo: 0, correct: 0, cleared: 0, questsClaimed: [] }, old.today || {});
        sl.stats = Object.assign(base.stats, old.stats || {});
        sl.level = Math.max(1, sl.level | 0);
        if (!DIFFS[sl.diff]) sl.diff = 'all';
        return sl;
      });
      if (![0, 1, 2].includes(out.activeSlot)) out.activeSlot = 0;
      if (![1, 2, 3].includes(out.day)) out.day = 1;
      if (!['solo', 'relay'].includes(out.mode)) out.mode = 'solo';
      return out;
    } catch (e) { return d; }
  }
  App.save = function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(App.state)); } catch (e) { } };
  App.state = loadState();
  App.view = { screen: 'start', modal: null };
  App.battle = null;
  App.activeSlot = () => App.state.slots[App.state.activeSlot];
  App.slotByIndex = i => App.state.slots[i];

  App.ensureToday = function () {
    const t = todayStr();
    App.state.slots.forEach(sl => {
      if (!sl.today || sl.today.date !== t) sl.today = { date: t, runs: [], maxCombo: 0, correct: 0, cleared: 0, questsClaimed: [] };
    });
  };
  App.ensureToday();

  /* ------------------------------------------------------- 스탯/성장/배지 */
  App.xpNeed = level => 50 + (level - 1) * 35;

  App.computeStats = function (slot, equip) {
    equip = equip || slot.equip;
    const c = CLASSES[slot.cls] || CLASSES.knight;
    const lv = slot.level;
    const acc = { hp: 0, atk: 0, crit: 0, mp: 0, gold: 0, xp: 0, shield: 0, freeHint: 0 };
    SLOT_KEYS.forEach(k => {
      const it = findItem(k, equip[k]);
      ['hp', 'atk', 'crit', 'mp', 'gold', 'xp', 'shield', 'freeHint'].forEach(s => { if (it[s]) acc[s] += it[s]; });
    });
    const setInfo = [];
    Object.values(SETS).forEach(set => {
      const count = set.items.filter(id => Object.values(equip).includes(id)).length;
      if (count >= 3) { const bn = set.bonus3; ['hp', 'atk', 'crit', 'mp', 'gold', 'xp', 'shield', 'freeHint'].forEach(s => { if (bn[s]) acc[s] += bn[s]; }); }
      if (count >= 5) { const bn = set.bonus5; ['hp', 'atk', 'crit', 'mp', 'gold', 'xp', 'shield', 'freeHint'].forEach(s => { if (bn[s]) acc[s] += bn[s]; }); }
      if (count >= 3) setInfo.push({ set, count, tier: count >= 5 ? 5 : 3, desc: count >= 5 ? set.desc5 : set.desc3 });
    });
    const maxHp = c.hp + (lv - 1) * 4 + acc.hp;
    const atk = c.atk + (lv - 1) * 1 + acc.atk;
    const crit = Math.min(0.75, c.crit + (lv - 1) * 0.01 + acc.crit);
    const mpGain = c.mpGain + acc.mp;
    const startShield = (c.startShield || 0) + acc.shield;
    const dmgReduce = c.dmgReduce || 0;
    return { cls: c, maxHp, atk, crit, mpGain, startShield, dmgReduce, goldBonus: acc.gold, xpBonus: acc.xp, freeHint: acc.freeHint, sets: setInfo };
  };
  App.heroStats = slot => App.computeStats(slot, slot.equip);

  App.artParts = function (equip, cls) {
    const w = findItem('weapon', equip.weapon), o = findItem('offhand', equip.offhand), a = findItem('armor', equip.armor), h = findItem('head', equip.head), cp = findItem('cape', equip.cape), p = findItem('pet', equip.pet);
    const sparkle = [w, o, a, h, cp, p].some(it => it.rarity === 'legend');
    return { cls: cls || 'knight', w: w.art || 'wood', o: o.art || 'none', a: a.art || 'tunic', h: h.art || 'base', c: cp.art || 'none', p: p.petType || 'none', sparkle };
  };
  App.heroArtForEquip = (equip, cls) => window.MathArt.hero(App.artParts(equip, cls));
  App.heroArtArgs = slot => App.artParts(slot.equip, slot.cls);
  App.heroArt = slot => window.MathArt.hero(App.artParts(slot.equip, slot.cls));

  /* 오늘의 특가 (날짜 기반 고정) */
  let _dealsDate = null, _deals = [];
  App.deals = function () { const t = todayStr(); if (_dealsDate !== t) { _dealsDate = t; _deals = dealForDate(t); } return _deals; };
  App.dealOf = item => App.deals().find(d => d.id === item.id) || null;
  App.priceOf = item => dealPrice(item, App.deals());

  /** 슬롯에 XP/골드 지급. level-up이 일어나면 {leveled:n, from, to} 반환 */
  App.awardSlot = function (slot, xp, gold) {
    let leveled = 0; const from = slot.level;
    if (xp > 0) {
      slot.xp += Math.round(xp);
      while (slot.xp >= App.xpNeed(slot.level)) { slot.xp -= App.xpNeed(slot.level); slot.level++; leveled++; }
    }
    if (gold > 0) { slot.gold += Math.round(gold); slot.stats.goldEarned += Math.round(gold); }
    return { leveled, from, to: slot.level };
  };

  App.totalStars = slot => Object.values(slot.stages).reduce((a, r) => a + (r.stars || 0), 0);
  App.clearedCount = slot => Object.values(slot.stages).filter(r => r.cleared).length;
  App.dayStars = (slot, day) => stagesOfDay(day).reduce((a, st) => a + ((slot.stages[st.id] && slot.stages[st.id].stars) || 0), 0);
  App.weakList = slot => Object.values(slot.weak || {}).sort((a, b) => (b.count || 0) - (a.count || 0));

  App.DAILY_QUESTS = [
    { id: 'q1', name: '오늘 문제 5개 맞히기', need: 5, cur: s => s.today.correct, reward: 30 },
    { id: 'q2', name: '오늘 스테이지 2개 클리어', need: 2, cur: s => s.today.cleared, reward: 40 },
    { id: 'q3', name: '오늘 3콤보 달성', need: 3, cur: s => s.today.maxCombo, reward: 20 }
  ];

  App.checkBadges = function (slot) {
    const got = [];
    const add = id => { if (!slot.badges.includes(id)) { slot.badges.push(id); got.push(id); } };
    const st = slot.stages || {};
    const cleared = App.clearedCount(slot);
    if (cleared >= 1) add('first_win');
    if (cleared >= 5) add('stage_5');
    if (cleared >= 15) add('stage_15');
    if (cleared >= 30) add('stage_30');
    if (Object.values(st).some(x => x.perfect)) add('perfect');
    if ((slot.stats.maxCombo || 0) >= 5) add('combo_5');
    if ((slot.stats.maxCombo || 0) >= 10) add('combo_10');
    if (UNITS.some(u => ['1', '2', '3'].every(i => st[u.id + '-' + i] && st[u.id + '-' + i].stars === 3))) add('unit_master');
    if (st['u16-3'] && st['u16-3'].cleared) add('day1_clear');
    if (st['u26-3'] && st['u26-3'].cleared) add('day2_clear');
    if (st['d3-4'] && st['d3-4'].cleared && st['d3-5'] && st['d3-5'].cleared) add('dragon_slayer');
    if (st['d3-6'] && st['d3-6'].cleared) add('demon_king');
    if (Object.values(st).some(x => x.relay && x.cleared && x.boss)) add('party_hero');
    if (slot.gold >= 300) add('rich');
    const ownedCount = ['weapon', 'offhand', 'armor', 'head', 'cape', 'pet'].reduce((a, k) => a + (slot.owned[k] || []).filter(id => !['w0', 'o0', 'a0', 'h0', 'c0', 'p0'].includes(id)).length, 0);
    if (ownedCount >= 8) add('collector');
    if ((slot.stats.correct || 0) >= 100) add('scholar');
    if ((slot.stats.skillWins || 0) >= 1) add('skill_master');
    if (st['d3-3'] && st['d3-3'].cleared) add('weak_clear');
    return got;
  };

  /* ---------------------------------------------------------------- 토스트 */
  App.toast = function (msg, kind) {
    const layer = $('#toastLayer');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.innerHTML = msg;
    layer.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 320); }, 2400);
  };

  /* ---------------------------------------------------------------- 사운드 */
  const Snd = App.Snd = {
    ctx: null, on: true,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { }); return; }
      try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); } catch (e) { }
    },
    tone(freq, dur, type, vol, delay, slideTo) {
      if (!this.on || !this.ctx) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(t0); o.stop(t0 + dur + 0.03);
      } catch (e) { }
    },
    noise(dur, vol) {
      if (!this.on || !this.ctx) return;
      try {
        const len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
        src.buffer = buf; g.gain.value = vol || 0.12; src.connect(g); g.connect(this.ctx.destination); src.start();
      } catch (e) { }
    },
    play(name, n) {
      this.init();
      switch (name) {
        case 'click': this.tone(520, 0.06, 'triangle', 0.07); break;
        case 'correct': this.tone(660, 0.1, 'triangle', 0.14); this.tone(880, 0.14, 'triangle', 0.14, 0.08); break;
        case 'crit': this.tone(880, 0.1, 'square', 0.1); this.tone(1175, 0.12, 'square', 0.1, 0.07); this.tone(1568, 0.18, 'square', 0.1, 0.14); break;
        case 'combo': this.tone(523, 0.08, 'triangle', 0.12); this.tone(659, 0.08, 'triangle', 0.12, 0.06); this.tone(784 + Math.min(6, n || 0) * 40, 0.14, 'triangle', 0.13, 0.12); break;
        case 'wrong': this.tone(240, 0.22, 'sawtooth', 0.1, 0, 110); this.noise(0.15, 0.08); break;
        case 'hit': this.noise(0.12, 0.14); this.tone(160, 0.16, 'square', 0.1, 0, 70); break;
        case 'hurt': this.tone(300, 0.2, 'sawtooth', 0.12, 0, 90); break;
        case 'shield': this.tone(900, 0.1, 'sine', 0.12); this.tone(1300, 0.16, 'sine', 0.1, 0.06); break;
        case 'skill': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.13, i * 0.055)); this.noise(0.3, 0.07); break;
        case 'levelup': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.2, 'square', 0.08, i * 0.08)); break;
        case 'coin': this.tone(1200, 0.06, 'square', 0.07); this.tone(1600, 0.1, 'square', 0.07, 0.05); break;
        case 'hint': this.tone(700, 0.08, 'sine', 0.1); this.tone(900, 0.1, 'sine', 0.1, 0.07); break;
        case 'victory': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, i * 0.12)); break;
        case 'defeat': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.08, i * 0.18)); break;
        case 'boss': this.tone(110, 0.4, 'sawtooth', 0.12, 0, 60); this.noise(0.3, 0.1); break;
        case 'pad': this.tone(880, 0.045, 'square', 0.05); break;
        case 'padDel': this.tone(420, 0.06, 'triangle', 0.06); break;
        case 'card': this.tone(600, 0.05, 'triangle', 0.06); this.tone(760, 0.07, 'triangle', 0.06, 0.045); break;
        case 'jump': this.tone(420, 0.1, 'sine', 0.11, 0, 820); break;
        case 'stamp': this.noise(0.08, 0.16); this.tone(180, 0.1, 'square', 0.12, 0, 90); break;
        case 'clash': this.noise(0.1, 0.14); this.tone(320, 0.1, 'square', 0.1, 0, 130); break;
        case 'comboUp': [659, 880, 1175].forEach((f, i) => this.tone(f, 0.09, 'triangle', 0.11, i * 0.05)); break;
        case 'fever': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.12, 'square', 0.07, i * 0.045)); break;
        case 'unlock': this.tone(500, 0.05, 'square', 0.08); this.tone(700, 0.05, 'square', 0.08, 0.07); this.tone(1100, 0.24, 'triangle', 0.13, 0.14); break;
        case 'ko': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.12, i * 0.07)); this.noise(0.2, 0.1); break;
        case 'bossDown': [196, 262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.24, 'square', 0.08, i * 0.1)); this.noise(0.5, 0.12); break;
      }
    }
  };
  Snd.on = !!App.state.sound;
  document.addEventListener('pointerdown', () => Snd.init(), { once: true });

  /* ---------------------------------------------------------------- FX */
  const FX = App.FX = {
    cv: null, ctx: null, parts: [], running: false, dpr: 1,
    init() {
      if (this.cv) return;
      this.cv = $('#fxCanvas'); this.ctx = this.cv.getContext('2d');
      this.resize(); window.addEventListener('resize', () => this.resize());
    },
    resize() {
      if (!this.cv) return;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = Math.floor(window.innerWidth * this.dpr); this.cv.height = Math.floor(window.innerHeight * this.dpr);
      this.cv.style.width = window.innerWidth + 'px'; this.cv.style.height = window.innerHeight + 'px';
    },
    burst(x, y, o) {
      this.init(); o = o || {};
      const n = o.count || 18, colors = o.colors || ['#fde047', '#fb7185', '#38bdf8', '#4ade80', '#c084fc', '#fb923c'];
      for (let i = 0; i < n; i++) {
        const a = (o.angle !== undefined ? o.angle : 0) + (Math.random() - 0.5) * (o.spread !== undefined ? o.spread : Math.PI * 2);
        const sp = (o.speed || 6) * (0.35 + Math.random() * 0.9);
        this.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 1.5), g: o.gravity !== undefined ? o.gravity : 0.22,
          size: (o.size || 7) * (0.6 + Math.random() * 0.8), color: colors[Math.floor(Math.random() * colors.length)],
          life: 1, decay: 0.016 + Math.random() * 0.012, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
          shape: o.shape || (Math.random() < 0.5 ? 'rect' : 'circle')
        });
      }
      this.start();
    },
    confetti(n) {
      this.init(); n = n || 70;
      const colors = ['#fde047', '#fb7185', '#38bdf8', '#4ade80', '#c084fc', '#fb923c', '#f472b6'];
      for (let i = 0; i < n; i++) {
        this.parts.push({
          x: Math.random() * window.innerWidth, y: -20 - Math.random() * window.innerHeight * 0.3,
          vx: (Math.random() - 0.5) * 2.4, vy: 2 + Math.random() * 3.4, g: 0.06,
          size: 5 + Math.random() * 7, color: colors[Math.floor(Math.random() * colors.length)],
          life: 1, decay: 0.005 + Math.random() * 0.004, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.35, shape: 'rect'
        });
      }
      this.start();
    },
    start() { if (!this.running) { this.running = true; requestAnimationFrame(() => this.loop()); } },
    loop() {
      const c = this.ctx, dpr = this.dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.99; p.rot += p.vr; p.life -= p.decay;
        if (p.life <= 0 || p.y > window.innerHeight + 40) { this.parts.splice(i, 1); continue; }
        c.save(); c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color;
        if (p.shape === 'rect') c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        else { c.beginPath(); c.arc(0, 0, p.size / 2, 0, 6.283); c.fill(); }
        c.restore();
      }
      if (this.parts.length) requestAnimationFrame(() => this.loop());
      else { this.running = false; c.clearRect(0, 0, window.innerWidth, window.innerHeight); }
    }
  };

  /** 화면 좌표에 떠오르는 글자(데미지·힐·코인 등) */
  App.popText = function (text, x, y, cls) {
    const el = document.createElement('div');
    el.className = 'pop ' + (cls || '');
    el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    $('#popLayer').appendChild(el);
    setTimeout(() => el.remove(), 1200);
  };
  App.popAt = function (el, text, cls, dy) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    App.popText(text, r.left + r.width / 2 + (Math.random() - 0.5) * 30, r.top + r.height * 0.3 + (dy || 0), cls);
  };

  /* ---------------------------------------------------------- 화면 전환 */
  App.showScreen = function (name) {
    App.view.screen = name;
    $$('.screen').forEach(el => el.classList.toggle('active', el.id === 'scr-' + name));
    window.scrollTo({ top: 0 });
  };

  /* ---------------------------------------------------- 시작 화면 렌더 */
  function bindClick(el, fn) { if (el) el.addEventListener('click', e => { Snd.play('click'); fn(e); }); }

  App.renderStart = function () {
    App.ensureToday();
    const st = App.state, s = App.activeSlot();
    // 영웅 라인업
    const lu = $('#heroLineup');
    if (lu && !lu.dataset.done) {
      lu.innerHTML = ['knight', 'mage', 'archer'].map((c, i) => `<div class="lu-hero lu-${i}">${MathArt.hero(i === 0 ? { cls: c, w: 'steel', o: 'woodshield', a: 'leather', h: 'base', c: 'basic', p: 'fairy' } : i === 1 ? { cls: c, w: 'starstaff', o: 'book', a: 'robe', h: 'wizhat', c: 'staraura', p: 'cat' } : { cls: c, w: 'bow', o: 'none', a: 'leather', h: 'hood', c: 'wind', p: 'unicorn' })}</div>`).join('');
      lu.dataset.done = '1';
    }
    $('#slotCards').innerHTML = st.slots.map((sl, i) => `
      <div class="slot-card ${i === st.activeSlot ? 'on' : ''}" data-slot="${i}" role="button" tabindex="0">
        <div class="slot-sprite">${App.heroArt(sl)}</div>
        <div class="slot-meta">
          <div class="slot-name"><b>${esc(sl.name)}</b><span class="mini-edit" data-edit="${i}" title="이름 바꾸기">✏️</span></div>
          <div class="slot-sub">${CLASSES[sl.cls].icon} ${CLASSES[sl.cls].name} · Lv.${sl.level}</div>
          <div class="slot-sub2">🪙 ${sl.gold} · 🏅 ${sl.badges.length} · ⭐ ${App.totalStars(sl)}</div>
          <div class="slot-diff" style="--dc:${DIFFS[sl.diff || 'all'].color}">난이도 <b>${DIFFS[sl.diff || 'all'].icon} ${DIFFS[sl.diff || 'all'].name}</b></div>
        </div>
        ${i === st.activeSlot ? '<span class="slot-check">✔</span>' : ''}
      </div>`).join('');
    $$('#slotCards .slot-card').forEach(card => {
      card.addEventListener('click', e => {
        const ed = e.target.closest('[data-edit]');
        if (ed) { e.stopPropagation(); App.openProfileModal(+ed.dataset.edit); return; }
        App.state.activeSlot = +card.dataset.slot; App.save(); Snd.play('click'); App.renderStart();
      });
    });

    $('#classCards').innerHTML = Object.values(CLASSES).map(c => {
      const owned = s.owned.cls.includes(c.id);
      const on = s.cls === c.id;
      return `<div class="class-card ${on ? 'on' : ''} ${owned ? '' : 'locked'}" data-cls="${c.id}" role="button" tabindex="0">
        <div class="class-sprite">${MathArt.hero({ cls: c.id })}</div>
        <div class="class-info">
          <div class="class-name">${c.icon} ${c.name} <span class="class-tag">${esc(c.tag)}</span></div>
          <div class="class-stats"><span>❤️ ${c.hp}</span><span>⚔️ ${c.atk}</span><span>💥 ${Math.round(c.crit * 100)}%</span><span>🔋 ×${c.mpGain}</span></div>
          <div class="class-skill">⚡ ${c.skill.name} — ${esc(c.skill.desc)}</div>
          <div class="class-passive">🧩 ${esc(c.passive)}</div>
          ${owned ? '' : `<div class="class-lock">🔒 ${c.price}🪙 해금하려면 누르세요 (보유 ${s.gold}🪙)</div>`}
        </div>
        ${on ? '<span class="slot-check">✔</span>' : ''}
      </div>`;
    }).join('');
    $$('#classCards .class-card').forEach(card => {
      card.addEventListener('click', () => {
        const c = CLASSES[card.dataset.cls], sl = App.activeSlot();
        if (sl.owned.cls.includes(c.id)) { sl.cls = c.id; App.save(); Snd.play('click'); App.renderStart(); return; }
        if (sl.gold >= c.price) {
          sl.gold -= c.price; sl.owned.cls.push(c.id); sl.cls = c.id; App.save(); Snd.play('levelup');
          App.toast(`🎉 <b>${c.name}</b> 해금 완료! 바로 착용했어요`, 'good');
        } else {
          Snd.play('wrong'); App.toast(`골드가 부족해요! ${c.name}은 ${c.price}🪙 필요해요 (보유 ${sl.gold}🪙)`, 'bad');
        }
        App.renderStart();
      });
    });

    const ms = $('#modeSwitch');
    ms.innerHTML = `
      <button class="mode-opt ${st.mode === 'solo' ? 'on' : ''}" data-mode="solo" type="button"><span class="mo-ic">🧍</span><span class="mo-txt"><b>개인 모드</b><small>각자 기기로 내 속도에 맞게 도전</small></span></button>
      <button class="mode-opt ${st.mode === 'relay' ? 'on' : ''}" data-mode="relay" type="button"><span class="mo-ic">🤝</span><span class="mo-txt"><b>3인 파티 릴레이</b><small>한 기기에서 3명이 차례로 협동 전투!</small></span></button>`;
    $$('#modeSwitch .mode-opt').forEach(b => b.addEventListener('click', () => {
      App.state.mode = b.dataset.mode; App.save(); Snd.play('click'); App.renderStart();
    }));
  };

  bindClick($('#btnStart'), () => {
    App.ensureToday(); App.showScreen('map'); App.renderMap();
  });

  /* --------------------------------------------------------- 월드맵 */
  function starsHtml(n, max) {
    max = max || 3; let s = '';
    for (let i = 0; i < max; i++) s += `<i class="${i < n ? 'on' : ''}">★</i>`;
    return s;
  }
  App.starsHtml = starsHtml;

  App.renderMap = function () {
    App.ensureToday();
    App.renderHud();
    const st = App.state, s = App.activeSlot();
    // Day tabs
    $('#dayTabs').innerHTML = DAYS.map(d => {
      const list = stagesOfDay(d.day);
      const cleared = list.filter(x => s.stages[x.id] && s.stages[x.id].cleared).length;
      const got = App.dayStars(s, d.day), tot = list.length * 3;
      return `<button class="day-tab theme-${d.theme} ${st.day === d.day ? 'on' : ''}" data-day="${d.day}" type="button">
        <span class="dt-ic">${d.icon}</span>
        <span class="dt-txt"><b>${d.name}</b><small>클리어 ${cleared}/${list.length} · ⭐ ${got}/${tot}</small></span>
      </button>`;
    }).join('');
    $$('#dayTabs .day-tab').forEach(b => b.addEventListener('click', () => { st.day = +b.dataset.day; App.save(); Snd.play('click'); App.renderMap(); }));

    const d = DAYS.find(x => x.day === st.day);
    const list = stagesOfDay(d.day);
    const got = App.dayStars(s, d.day), tot = list.length * 3;
    $('#dayBanner').innerHTML = `
      <div class="db-left">
        <span class="db-ic">${d.icon}</span>
        <div>
          <span class="db-week">${d.day}일차 코스 · ${d.sub}</span>
          <h2>${d.name}</h2>
          <p class="db-desc">${d.desc}</p>
        </div>
      </div>
      <div class="db-right">
        <button class="mode-chip ${st.mode}" id="btnModeToggle" type="button">${st.mode === 'relay' ? '🤝 3인 파티 레이드 모드' : '🧍 개인 모드'} <small>눌러서 바꾸기</small></button>
        <div class="diff-pick" id="diffPick" role="group" aria-label="난이도 선택">
          <span class="dp-label">난이도</span>
          ${DIFF_KEYS.map(k => `<button class="dp-chip ${((s.diff || 'all') === k) ? 'on' : ''}" data-diff="${k}" type="button" style="--dc:${DIFFS[k].color}">${DIFFS[k].icon} ${DIFFS[k].name}</button>`).join('')}
        </div>
        <div class="db-prog"><span>이 섬 별 ⭐ ${got} / ${tot}</span><div class="pbar"><i style="width:${Math.round(got / tot * 100)}%"></i></div></div>
      </div>`;
    $$('#diffPick .dp-chip').forEach(b => b.addEventListener('click', () => {
      const sl = App.activeSlot(); sl.diff = b.dataset.diff; App.save(); Snd.play('click'); App.renderMap();
      const d = DIFFS[b.dataset.diff];
      App.toast(`${d.icon} <b>${d.name}</b> 난이도로 바꿨어요! ${d.id === 'all' ? '스테이지 순서대로 진행해요.' : d.desc + (d.xpMul > 1 ? ` (XP·골드 ×${d.xpMul})` : '')}`);
    }));
    $('#btnModeToggle').addEventListener('click', () => {
      st.mode = st.mode === 'relay' ? 'solo' : 'relay'; App.save(); Snd.play('click');
      App.toast(st.mode === 'relay' ? '🤝 <b>3인 파티 레이드 모드</b>로 바꿨어요! 세 명이 차례로 협동 전투를 해요.' : '🧍 <b>개인 모드</b>로 바꿨어요. 각자 도전해요!');
      App.renderMap();
    });

    const mc = $('#mapContent');
    if (st.day === 1 || st.day === 2) {
      const chapters = chaptersOfDay(st.day);
      const nextStage = list.find(x => !(s.stages[x.id] && s.stages[x.id].cleared));
      mc.innerHTML = `<div class="chapter-grid">${chapters.map(ch => {
        const u = ch.unit;
        const sum = ch.stages.reduce((a, x) => a + ((s.stages[x.id] && s.stages[x.id].stars) || 0), 0);
        return `<section class="chapter" style="--tint:${u.tint}">
          <header class="ch-head">
            <span class="ch-ic">${u.icon}</span>
            <div class="ch-title"><span class="ch-no">${st.day}일차 ${u.order}단원</span><b>${u.name}</b></div>
            <span class="ch-stars">⭐ ${sum}/9</span>
          </header>
          <p class="ch-desc">${u.desc}</p>
          <div class="ch-stages">${ch.stages.map(x => App.stageButton(x, nextStage && nextStage.id === x.id)).join('')}</div>
        </section>`;
      }).join('')}</div>`;
    } else {
      mc.innerHTML = `<div class="d3-grid">${DAY3_STAGES.map(x => App.stageButton(x, !(s.stages[x.id] && s.stages[x.id].cleared) && x.id === (list.find(y => !(s.stages[y.id] && s.stages[y.id].cleared)) || {}).id)).join('')}${App.hallCard()}</div>`;
    }
    $$('#mapContent [data-stage]').forEach(b => b.addEventListener('click', () => { Snd.play('click'); App.openPreBattle(b.dataset.stage); }));
    $$('#mapContent [data-act="hall"]').forEach(b => b.addEventListener('click', () => { Snd.play('click'); App.openHallModal(); }));
  };

  App.stageButton = function (st, isNext) {
    const rec = App.activeSlot().stages[st.id];
    const stars = rec ? rec.stars : 0;
    const acc = rec && rec.best !== undefined ? ` · 최고 ${rec.best}%` : '';
    const t = TIER_LABEL[st.idx] && st.kind === 'unit' ? TIER_LABEL[st.idx] : null;
    const diffChip = t ? `<span class="sn-diff" style="--dc:${t.color}">${t.icon} ${t.name}</span>` : `<span class="sn-diff mixed" style="--dc:#8b5cf6">🎲 ${esc(st.role || st.tierName)}</span>`;
    return `<button class="stage-node ${st.boss ? 'boss' : ''} ${st.elite ? 'elite' : ''} ${st.kind !== 'unit' ? 'special' : ''} ${rec && rec.cleared ? 'cleared' : ''} ${isNext ? 'next' : ''}" data-stage="${st.id}" type="button" style="--tint:${st.tint}">
      <span class="sn-art">${MathArt.monster(st.enemy)}</span>
      <span class="sn-info">
        <span class="sn-tier">${diffChip}<span class="sn-role">${esc(st.role || st.tierName)}${st.qCount && st.kind !== 'unit' ? ` · 문제 ${st.qCount}` : ''}</span></span>
        <b class="sn-name">${st.name}</b>
        <span class="sn-desc">${st.desc || ''}</span>
        <span class="sn-stars">${starsHtml(stars)}<em>${rec && rec.cleared ? '클리어' + acc : '도전 전'}</em></span>
      </span>
      ${isNext ? '<span class="sn-next">추천!</span>' : ''}
      ${st.boss ? '<span class="sn-crown">👑</span>' : st.elite ? '<span class="sn-crown">⭐</span>' : ''}
    </button>`;
  };

  App.hallCard = function () {
    const s = App.activeSlot(), st = s.stages;
    const checks = [
      ['u16-3', '1학기 보스 격파'], ['u26-3', '2학기 보스 격파'], ['d3-4', '불꽃 드래곤'], ['d3-5', '서리 드래곤'], ['d3-6', '최종 마왕']
    ];
    const done = checks.filter(c => st[c[0]] && st[c[0]].cleared).length;
    return `<button class="stage-node hall ${done === checks.length ? 'cleared' : ''}" data-act="hall" type="button">
      <span class="sn-art hall-art">🏆</span>
      <span class="sn-info">
        <span class="sn-tier">수료의 전당 · ${done}/${checks.length} 완료</span>
        <b class="sn-name">3일 수료 배지 &amp; 결과 카드</b>
        <span class="sn-desc">${checks.map(c => (st[c[0]] && st[c[0]].cleared ? '✅ ' : '⬜ ') + c[1]).join(' · ')}</span>
        <span class="sn-stars"><em>눌러서 나의 3일 원정 기록 보기</em></span>
      </span>
      <span class="sn-next">열기 ▶</span>
    </button>`;
  };

  App.renderHud = function () {
    const s = App.activeSlot(), hs = App.heroStats(s);
    const weakN = App.weakList(s).length;
    const pct = Math.min(100, Math.round(s.xp / App.xpNeed(s.level) * 100));
    $('#hud').innerHTML = `
      <div class="hud-left">
        <div class="hud-sprite">${App.heroArt(s)}</div>
        <div class="hud-id">
          <div class="hud-name"><b>${esc(s.name)}</b><span class="hud-title">${esc(findItem('title', s.equip.title).name)}</span><span class="lv-chip">Lv.${s.level}</span></div>
          <div class="hud-sub">${CLASSES[s.cls].icon} ${CLASSES[s.cls].name} · ❤️ ${hs.maxHp} · ⚔️ ${hs.atk} · 💥 ${Math.round(hs.crit * 100)}%</div>
          <div class="xpbar"><i style="width:${pct}%"></i><span>XP ${s.xp}/${App.xpNeed(s.level)}</span></div>
        </div>
      </div>
      <div class="hud-actions">
        <span class="gold-chip">🪙 ${s.gold}</span>
        <button class="hbtn" data-act="shop" type="button">🛒 상점</button>
        <button class="hbtn" data-act="badges" type="button">🏆 배지 <small>${s.badges.length}/${BADGES.length}</small></button>
        <button class="hbtn" data-act="weak" type="button">📒 약점 노트${weakN ? `<i>${weakN}</i>` : ''}</button>
        <button class="hbtn" data-act="today" type="button">📋 오늘 요약</button>
        <button class="hbtn qr" data-act="qr" type="button">📱 선생님 QR</button>
        <button class="hbtn icon" data-act="sound" type="button" title="소리 켜기/끄기">${App.state.sound ? '🔊' : '🔇'}</button>
        <button class="hbtn icon" data-act="home" type="button" title="처음 화면(프로필·직업)">🏠</button>
      </div>`;
    $$('#hud [data-act]').forEach(b => b.addEventListener('click', () => {
      Snd.play('click');
      const a = b.dataset.act;
      if (a === 'shop') App.openShopModal();
      else if (a === 'badges') App.openBadgeModal();
      else if (a === 'weak') App.openWeakModal();
      else if (a === 'today') App.openTodayModal();
      else if (a === 'qr') App.openQrModal();
      else if (a === 'sound') { App.state.sound = !App.state.sound; Snd.on = App.state.sound; App.save(); App.renderHud(); }
      else if (a === 'home') { App.showScreen('start'); App.renderStart(); }
    }));
  };

  /* ------------------------------------------------------------- 모달 */
  App.openModal = function (html, cls) {
    App.view.modal = true;
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-back ${cls || ''}" data-close="1"><div class="modal-card" role="dialog" aria-modal="true">${html}</div></div>`;
    const back = root.querySelector('.modal-back');
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-x]')) App.closeModal(); });
    document.body.classList.add('modal-open');
  };
  App.closeModal = function () {
    App.view.modal = null;
    $('#modalRoot').innerHTML = '';
    document.body.classList.remove('modal-open');
  };

  /* ------------------------------------------------------- 초기 진입 */
  App.init = function () {
    FX.init();
    App.showScreen('start');
    App.renderStart();
    // 해시로 특정 화면/스테이지 바로 열기 지원 (#map, #stage=u12-1)
    try {
      const h = location.hash || '';
      if (h.startsWith('#stage=')) { App.showScreen('map'); App.renderMap(); App.startStage(decodeURIComponent(h.slice(7))); }
      else if (h === '#map') { App.showScreen('map'); App.renderMap(); }
    } catch (e) { }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', App.init);
  else App.init();
})();
