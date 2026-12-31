/* ==========================================================================
   ui.js — 시작 화면 · HUD · 퀴즈 팝업 · 상점 · QR · 토스트
   ========================================================================== */
(function (global) {
  'use strict';
  const D = global.M4D, Q = global.M4Q, M4 = global.M4, Snd = global.M4Snd, M4R = global.M4R;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let el = {};
  const startState = { profiles: [], partySize: 3, subject: 'all', unitFilter: 'all', ai: true, sound: true };
  let quiz = null;
  let shopTab = 'deals', shopNpc = null, lastBox = null, lastPetEgg = null, lastShopTabShown = null;

  /* ============================================================ 작은 도우미 */
  function toast(msg, type) {
    const layer = $('#toastLayer'); if (!layer) return;
    while (layer.children.length >= 3) layer.removeChild(layer.firstChild);
    const d = document.createElement('div');
    d.className = 'toast' + (type ? ' ' + type : '');
    d.innerHTML = msg;
    layer.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2800);
  }
  function banner(text, color) {
    const b = $('#banner'); if (!b) return;
    b.textContent = text; b.style.color = color || '#fde047';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function regionBanner(biome) {
    const r = $('#regionToast'); if (!r || !biome) return;
    r.textContent = (biome.icon || '') + ' ' + biome.name;
    r.classList.remove('show'); void r.offsetWidth; r.classList.add('show');
  }

  /* ============================================================ 시작 화면 */
  function isTouchUI() { return !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches) || global.innerWidth <= 860; }
  function syncToggles() {
    const ai = $('#optAI'), sd = $('#optSound');
    const solo = startState.partySize === 1;
    ai.classList.toggle('on', startState.ai && !solo);
    ai.classList.toggle('off', solo);
    ai.textContent = solo ? '🤝 AI 친구 · 혼자라서 없음' : (startState.ai ? '🤝 AI 친구 동행 · 켜짐' : '🤝 AI 친구 동행 · 꺼짐');
    sd.classList.toggle('on', startState.sound); sd.textContent = '🔊 효과음 · ' + (startState.sound ? '켜짐' : '음소거');
  }
  function syncPartyUI() {
    const size = startState.partySize;
    $$('#partySize .ps-btn').forEach(b => { const on = Number(b.dataset.size) === size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const hint = $('#partySizeHint');
    if (hint) hint.textContent = size === 1 ? '🧍 혼자서 씩씩하게 출격해요 — AI 친구 없음' : size === 2 ? '👥 2명 파티 — 친구 1명과 함께 (방을 만들면 친구 1명 초대)' : '🎉 3명 파티 — 친구 2명과 함께 (방을 만들면 친구 2명 초대)';
    const cr = $('#btnCreateRoom');
    if (cr) { cr.classList.toggle('disabled', size === 1); cr.setAttribute('aria-disabled', size === 1 ? 'true' : 'false'); }
    const btn = $('#btnStart');
    if (btn) {
      if (M4.hadSave) btn.innerHTML = '⚔️ 이어서 모험! <span style="font-size:.62em">Lv.' + M4.save.level + ' · ' + size + '명</span>';
      else btn.innerHTML = size === 1 ? '⚔️ 혼자 모험 시작!' : '⚔️ 모험 시작! <span style="font-size:.62em">' + size + '명 파티</span>';
    }
    syncToggles();
  }
  function setPartySize(size) {
    if (![1, 2, 3].includes(size) || size === startState.partySize) return;
    startState.partySize = size;
    M4.save.partySize = size; M4.persist();
    Snd.init(); Snd.play('ui');
    syncPartyUI(); renderSlotCards();
  }
  function renderSlotCards() {
    const box = $('#slotCards'); if (!box) return;
    box.innerHTML = '';
    const n = startState.partySize;
    box.dataset.count = n;
    startState.profiles.slice(0, n).forEach((p, i) => {
      const cls = D.CLASSES[p.cls] || D.CLASSES.knight;
      const card = document.createElement('div');
      card.className = 'slot-card'; card.dataset.slot = i; card.style.setProperty('--c', cls.color);
      const roleTxt = i === 0 ? (n === 1 ? '⭐ 혼자 출격!' : '⭐ 내가 조종! · 1·2·3으로 교체') : '🤝 AI 친구 동행';
      card.innerHTML = `<div class="sc-top"><span class="sc-no">${i + 1}</span><span class="sc-role">${roleTxt}</span></div>
        <div class="sc-ava">${cls.icon}</div>
        <input class="sc-name" maxlength="8" value="${esc(p.name)}" aria-label="탐험가 ${i + 1} 이름">
        <div class="sc-classes">${D.CLASS_KEYS.map(k => {
        const c = D.CLASSES[k];
        const short = c.name.replace('수호 ', '').replace('별빛 ', '').replace('바람 ', '');
        return `<button type="button" class="cls-btn ${k === p.cls ? 'on' : ''}" data-cls="${k}" style="--c:${c.color}">${c.icon}<span>${short}</span></button>`;
      }).join('')}</div>
        <div class="sc-desc">${esc(cls.desc)}</div>`;
      card.querySelector('.sc-name').addEventListener('input', e => { startState.profiles[i].name = e.target.value; });
      card.querySelectorAll('.cls-btn').forEach(b => b.addEventListener('click', () => {
        startState.profiles[i].cls = b.dataset.cls;
        Snd.init(); Snd.play('ui');
        renderSlotCards();
      }));
      box.appendChild(card);
    });
  }
  /* ============================================================ 과목 선택 · 과목별 정답률 */
  const SUBJ_ORDER = ['math', 'social', 'science', 'korean'];
  const SUBJ_META = { math: { icon: '🔢', name: '수학' }, social: { icon: '🌍', name: '사회' }, science: { icon: '🔬', name: '과학' }, korean: { icon: '📖', name: '국어' } };
  const SUBJ_IDS = ['all', 'math', 'social', 'science', 'korean'];
  function unitSubject(u) { return (u && u.subject) || 'math'; }
  function filterSubject(filter) {
    if (filter === 'math' || filter === 'social' || filter === 'science' || filter === 'korean') return filter;
    const u = Q.UNIT_MAP[filter];
    return u ? unitSubject(u) : 'all';
  }
  function subjectAcc() {
    const out = { math: { a: 0, c: 0 }, social: { a: 0, c: 0 }, science: { a: 0, c: 0 }, korean: { a: 0, c: 0 } };
    const units = (M4.save && M4.save.stats && M4.save.stats.units) || {};
    for (const id in units) {
      const st = units[id]; const s = filterSubject(id);
      if (out[s]) { out[s].a += st.a || 0; out[s].c += st.c || 0; }
    }
    return out;
  }
  function subjectStatsHTML() {
    const acc = subjectAcc(); let ta = 0, tc = 0;
    const cards = SUBJ_ORDER.map(s => {
      const a = acc[s].a, c = acc[s].c; ta += a; tc += c;
      const pct = a ? Math.round(c / a * 100) : null;
      const m = SUBJ_META[s];
        return `<div class="ss-card ${s}" data-subject-stat="${s}"><span class="ss-name">${m.icon} ${m.name}</span><b class="ss-pct">${pct === null ? '—' : pct + '%'}</b><i class="ss-bar"><em style="width:${pct === null ? 0 : pct}%"></em></i><small>${a ? c + '/' + a + '문제' : '아직 기록 없음'}</small></div>`;
    }).join('');
    const tot = ta ? Math.round(tc / ta * 100) + '%' : '—';
    return `<div class="ss-title">📊 내 과목별 정답률 <small>퀴즈를 풀수록 쌓여요 · 전체 ${tot} (${ta ? tc + '/' + ta : '0문제'})</small></div><div class="ss-row">${cards}</div>`;
  }
  function renderSubjectStats() {
    const box = $('#subjectStats'); if (!box) return;
    const html = subjectStatsHTML();
    if (box._html !== html) { box._html = html; box.innerHTML = html; }
  }
  function updateSubjChip() {
    const chip = $('#subjChip'); if (!chip) return;
    const acc = subjectAcc();
    const txt = '📊 ' + SUBJ_ORDER.map(s => SUBJ_META[s].icon + (acc[s].a ? Math.round(acc[s].c / acc[s].a * 100) + '%' : '-')).join(' ');
    if (chip._txt !== txt) { chip._txt = txt; chip.textContent = txt; }
  }
  function rebuildUnitSelect() {
    const sel = $('#optUnit'); if (!sel) return;
    const subj = startState.subject || 'all';
    const units = Q.unitsOfSubject ? Q.unitsOfSubject(subj) : Q.UNITS.filter(u => subj === 'all' || unitSubject(u) === subj);
    const counts = { math: 0, social: 0, science: 0, korean: 0 };
    Q.UNITS.forEach(u => { counts[unitSubject(u)] = (counts[unitSubject(u)] || 0) + 1; });
    const allN = Q.UNITS.length;
    const headLabel = subj === 'all' ? `🌈 전체 믹스 (${allN}단원 · 수학+사회+과학+국어)`
      : subj === 'math' ? `🔢 수학 전체 랜덤 (${counts.math}단원)`
      : subj === 'social' ? `🌍 사회 전체 랜덤 (${counts.social}단원)`
      : subj === 'science' ? `🔬 과학 전체 랜덤 (${counts.science}단원)`
      : `📖 국어 전체 랜덤 (${counts.korean}단원)`;
    let html = `<option value="${subj}">${esc(headLabel)}</option>`;
    if (subj === 'all') {
      const groups = [['math', '🔢 수학 4학년'], ['social', '🌍 사회 4학년'], ['science', '🔬 과학 4학년'], ['korean', '📖 국어 4학년']];
      groups.forEach(([sk, label]) => {
        html += `<optgroup label="${label}">` + units.filter(u => unitSubject(u) === sk).map(u => `<option value="${u.id}">${u.icon} ${esc((u.grade ? u.grade + ' · ' : '') + u.name)}</option>`).join('') + '</optgroup>';
      });
    } else {
      html += units.map(u => `<option value="${u.id}">${u.icon} ${esc((u.grade ? u.grade + ' · ' : '') + u.name)}</option>`).join('');
    }
    sel.innerHTML = html;
    const ids = new Set(units.map(u => u.id));
    if (startState.unitFilter !== subj && !ids.has(startState.unitFilter)) startState.unitFilter = subj;
    sel.value = startState.unitFilter;
    if (!sel.value) { sel.value = subj; startState.unitFilter = subj; }
  }
  function syncSubjectUI() {
    const subj = startState.subject || 'all';
    $$('#subjectSeg .subj-btn').forEach(b => { const on = b.dataset.subject === subj; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const hint = $('#subjectHint');
    if (hint) hint.textContent = subj === 'all' ? '🌈 전체 믹스 — 수학 12 + 사회 6 + 과학 9 + 국어 17 = 44단원 랜덤 출제!'
      : subj === 'math' ? '🔢 수학 12단원 — 큰 수부터 평면도형의 이동까지!'
      : subj === 'social' ? '🌍 사회 6단원 — 지도·국가유산·경제·민주주의·지역 문제·다양한 환경!'
      : subj === 'science' ? '🔬 과학 8단원 + 안전하게 탐구하기 — 자석부터 기후변화까지!'
      : '📖 국어 17단원 — 독서·매체단원까지, 낱말풀이와 상상의 글쓰기 포함!';
  }
  function commitFilter() {
    M4.save.subject = startState.subject;
    M4.save.unitFilter = startState.unitFilter;
    try { M4.persist(); } catch (e) { }
  }
  function setSubject(subj) {
    if (!SUBJ_IDS.includes(subj) || subj === startState.subject) return;
    startState.subject = subj;
    if (subj === 'all') { if (filterSubject(startState.unitFilter) !== 'all') startState.unitFilter = 'all'; }
    else if (filterSubject(startState.unitFilter) !== subj) startState.unitFilter = subj;
    Snd.init(); Snd.play('ui');
    rebuildUnitSelect(); syncSubjectUI(); commitFilter(); syncPartyUI();
  }

  function initStart() {
    startState.profiles = M4.save.profiles.slice(0, 3).map(p => ({ name: p.name, cls: p.cls }));
    while (startState.profiles.length < 3) startState.profiles.push({ name: ['지우', '민준', '서연'][startState.profiles.length], cls: ['knight', 'mage', 'archer'][startState.profiles.length] });
    startState.partySize = [1, 2, 3].includes(Number(M4.save.partySize)) ? Number(M4.save.partySize) : 3;
    startState.unitFilter = M4.save.unitFilter || 'all';
    const subjOk = SUBJ_IDS.includes(M4.save.subject) ? M4.save.subject : filterSubject(startState.unitFilter);
    startState.subject = subjOk || 'all';
    startState.ai = M4.save.partyAI !== false;
    startState.sound = M4.save.sound !== false;
    rebuildUnitSelect();
    syncSubjectUI();
    renderSubjectStats();
    $$('#subjectSeg .subj-btn').forEach(b => { b.onclick = () => setSubject(b.dataset.subject); });
    const sel = $('#optUnit');
    sel.onchange = () => {
      startState.unitFilter = sel.value;
      startState.subject = filterSubject(sel.value);
      rebuildUnitSelect(); syncSubjectUI(); commitFilter(); Snd.play('ui');
    };
    syncToggles();
    renderSlotCards();
    syncPartyUI();
    $$('#partySize .ps-btn').forEach(b => { b.onclick = () => setPartySize(Number(b.dataset.size)); });
    $('#optAI').onclick = () => { startState.ai = !startState.ai; syncToggles(); Snd.init(); Snd.play('ui'); };
    $('#optSound').onclick = () => { startState.sound = !startState.sound; Snd.setMuted(!startState.sound); Snd.init(); syncToggles(); Snd.play('ui'); };
    $('#btnStart').onclick = () => startGame();
    $('#btnReset').onclick = () => {
      if (global.confirm('저장된 레벨·코인·아이템이 모두 사라져요. 새로 시작할까요?')) {
        M4.resetSave(); M4.hadSave = false; initStart(); toast('🔄 새 모험을 준비했어요!');
      }
    };
    const bcr = $('#btnCreateRoom');
    if (bcr) bcr.onclick = () => {
      if (startState.partySize === 1) { toast('🏠 방을 만들려면 <b>2명</b>이나 <b>3명</b>을 먼저 골라 주세요!', 'warn'); Snd.play('ui'); return; }
      Snd.init(); Snd.play('ui');
      if (global.M4Net) global.M4Net.hostRoom({ partySize: startState.partySize, profile: startState.profiles[0], profiles: startState.profiles.slice() });
    };
    const bjr = $('#btnJoinRoom');
    if (bjr) bjr.onclick = () => { Snd.init(); Snd.play('ui'); if (global.M4Net) global.M4Net.openJoin(''); };
    $('#btnQrStart').onclick = openQr;
  }
  function startGame(cfg) {
    cfg = (cfg && typeof cfg === 'object' && !cfg.type) ? cfg : {};
    Snd.init(); Snd.setMuted(!startState.sound);
    const partySize = [1, 2, 3].includes(Number(cfg.partySize)) ? Number(cfg.partySize) : startState.partySize;
    const profiles = cfg.profiles || startState.profiles;
    const unitFilter = cfg.unitFilter || startState.unitFilter;
    const sound = cfg.sound !== undefined ? cfg.sound : startState.sound;
    const partyAI = cfg.partyAI !== undefined ? cfg.partyAI : (startState.ai && partySize > 1);
    el.startScreen.classList.remove('active');
    el.hud.classList.remove('hidden');
    $('#toastLayer').innerHTML = '';
    el.quizOverlay.classList.add('hidden'); el.shopOverlay.classList.add('hidden'); el.qrOverlay.classList.add('hidden');
    quiz = null;
    M4.startGame(profiles, { unitFilter, partyAI, sound, partySize });
    if (global.M4Net && global.M4Net.afterStart) global.M4Net.afterStart(cfg);
    M4R.prepareMinimap();
    buildChips();
    updateHud();
    checkMobile();
    setTimeout(() => regionBanner(D.BIOMES[M4.regionKey || 'village']), 500);
    const n = M4.heroes.length;
    if (cfg.fromRoom) banner('🎮 친구와 함께 출발! ' + n + '명 파티', '#38bdf8');
    else banner(n <= 1 ? '⚔️ 혼자 모험 시작! 씩씩하게 출발!' : '⚔️ 모험 시작! ' + n + '명 파티 출동!', '#fde047');
    toast('💡 몬스터를 잡아 ⚡퀴즈 게이지를 채우면 <b>4학년 랜덤 퀴즈 찬스!</b> 정답을 많이 맞혀 🪙 코인을 모아요', 'good');
  }
  function startGuestPlay(cfg) {
    cfg = cfg || {};
    Snd.init(); Snd.setMuted(!startState.sound);
    el.startScreen.classList.remove('active');
    el.hud.classList.remove('hidden');
    $('#toastLayer').innerHTML = '';
    el.quizOverlay.classList.add('hidden'); el.shopOverlay.classList.add('hidden'); el.qrOverlay.classList.add('hidden');
    quiz = null;
    M4.startGame(startState.profiles, { unitFilter: cfg.unitFilter || startState.unitFilter, partyAI: false, sound: startState.sound, partySize: cfg.partySize });
    if (global.M4Net && global.M4Net.guestAfterStart) global.M4Net.guestAfterStart(cfg);
    M4R.prepareMinimap();
    buildChips(); updateHud(); checkMobile();
    setTimeout(() => regionBanner(D.BIOMES[M4.regionKey || 'village']), 500);
    banner('🎮 친구와 함께 출발! ' + cfg.partySize + '명 파티', '#38bdf8');
    toast('💡 친구와 같은 세상을 탐험해요! 몬스터를 함께 잡아요', 'good');
  }

  /* ============================================================ HUD */
  function buildChips() {
    const box = $('#heroChips'); box.innerHTML = '';
    M4.heroes.forEach(h => {
      const chip = document.createElement('div');
      chip.className = 'hero-chip'; chip.dataset.slot = h.slot; chip.style.setProperty('--c', h.clsDef.color);
      chip.innerHTML = `<div class="hc-ava">${h.clsDef.icon}<span class="hc-lv">${M4.save.level}</span></div><div class="hc-info"><div class="hc-name">${esc(h.name)}</div><div class="hc-hp"><i></i></div></div>`;
      chip.addEventListener('click', () => { if (M4.screen === 'play' && !isBlocking()) { Snd.init(); M4.setActive(h.slot); } });
      box.appendChild(chip);
    });
  }
  function updateSkillButtons() {
    const h = M4.heroes[M4.active]; if (!h) return;
    const sk0 = D.SKILLS[h.clsDef.skill.id];
    const sk1 = M4.save.skillSlot ? D.SKILLS[M4.save.skillSlot] : null;
    const b1 = $('#mSkill1'), b2 = $('#mSkill2');
    if (b1) { b1.querySelector('.mb-ic').textContent = sk0.icon; b1.querySelector('.mb-tx').textContent = sk0.name.slice(0, 5); }
    if (b2) { b2.querySelector('.mb-ic').textContent = sk1 ? sk1.icon : '🔮'; b2.querySelector('.mb-tx').textContent = sk1 ? sk1.name.slice(0, 5) : '마법 없음'; b2.classList.toggle('empty', !sk1); }
  }
  function updateHud() {
    if (!M4.save) return;
    updateSubjChip();
    const s = M4.save;
    const maxLv = (s.level >= (D.MAX_LEVEL || 99));
    $('#lvBadge').textContent = maxLv ? 'Lv.' + D.MAX_LEVEL + ' MAX' : 'Lv.' + Math.floor(s.level);
    $('#lvBadge').classList.toggle('maxed', maxLv);
    const need = D.XP_NEED(s.level);
    $('#xpFill').style.width = maxLv ? '100%' : Math.min(100, (s.xp / need) * 100) + '%';
    $('#xpText').textContent = maxLv ? '✨ 최고 레벨 MAX' : Math.floor(s.xp) + ' / ' + need + ' XP';
    const safeN = v => { const n = Math.floor(Number(v) || 0); return n < 0 ? 0 : n; };
    $('#coinVal').textContent = safeN(s.coins); $('#gemVal').textContent = safeN(s.gems);
    const sv = document.getElementById('shardVal'); if (sv) sv.textContent = safeN(s.shards);
    $$('#heroChips .hero-chip').forEach((chip, i) => {
      const h = M4.heroes[i]; if (!h) return;
      chip.classList.toggle('active', i === M4.active);
      chip.classList.toggle('down', !h.alive);
      const lv = chip.querySelector('.hc-lv'); if (lv) lv.textContent = s.level;
    });
    const sb = $('#btnSound'); if (sb) sb.textContent = s.sound ? '🔊' : '🔇';
    updateSkillButtons();
    tickHud();
  }
  function setCd(btn, cd, max) {
    if (!btn) return;
    if (cd > 0.05 && max > 0) { btn.classList.add('cooling'); const c = btn.querySelector('.mb-cd'); if (c) c.textContent = cd < 1 ? cd.toFixed(1) : Math.ceil(cd); }
    else btn.classList.remove('cooling');
  }
  function tickHud() {
    if (M4.screen !== 'play' || !M4.save) return;
    updateSubjChip();
    const s = M4.save;
    const chips = $$('#heroChips .hero-chip');
    for (let i = 0; i < chips.length; i++) {
      const h = M4.heroes[i]; if (!h) continue;
      const bar = chips[i].querySelector('.hc-hp i');
      const r = h.alive ? Math.max(0, h.hp / h.maxHp) : 0;
      if (bar) bar.style.width = (r * 100) + '%';
      chips[i].classList.toggle('low', r < 0.3);
      chips[i].classList.toggle('down', !h.alive);
      chips[i].classList.toggle('active', i === M4.active);
    }
    const safeN = v => { const n = Math.floor(Number(v) || 0); return n < 0 ? 0 : n; };
    $('#coinVal').textContent = safeN(s.coins); $('#gemVal').textContent = safeN(s.gems);
    const sv = document.getElementById('shardVal'); if (sv) sv.textContent = safeN(s.shards);
    const maxLv = (s.level >= (D.MAX_LEVEL || 99));
    $('#lvBadge').textContent = maxLv ? 'Lv.' + D.MAX_LEVEL + ' MAX' : 'Lv.' + Math.floor(s.level);
    $('#lvBadge').classList.toggle('maxed', maxLv);
    const need = D.XP_NEED(s.level);
    $('#xpFill').style.width = maxLv ? '100%' : Math.min(100, (s.xp / need) * 100) + '%';
    $('#xpText').textContent = maxLv ? '✨ 최고 레벨 MAX' : Math.floor(s.xp) + ' / ' + need + ' XP';
    const sc = $('#streakChip'); sc.textContent = '🔥 ' + M4.quizStreak + '연승'; sc.classList.toggle('on', M4.quizStreak > 0);
    $('#mpFill').style.width = Math.max(0, Math.min(100, M4.mp)) + '%';
    $('#qgFill').style.width = Math.max(0, Math.min(100, M4.quizGauge)) + '%';
    const qgWrap = $('.mini-bar.qg'); if (qgWrap) qgWrap.classList.toggle('full', M4.quizGauge >= 85);
    /* 보스 바 */
    const bb = $('#bossBar');
    if (M4.boss && !M4.boss.dead) {
      bb.classList.remove('hidden');
      $('#bossName').textContent = '👑 ' + M4.boss.name + (M4.boss.shielded ? ' · 방어막!' : '');
      const total = M4.boss.def.phases ? M4.boss.def.phases.length : 1;
      $('#bossPhase').textContent = M4.boss.shielded ? '🛡 문제를 맞혀 방어막 브레이크!' : ('페이즈 ' + (M4.boss.phaseIdx + 1) + ' / ' + total);
      $('#bossFill').style.width = Math.max(0, Math.min(100, M4.boss.hp / M4.boss.maxHp * 100)) + '%';
      $('#bossShield').classList.toggle('hidden', !M4.boss.shielded);
    } else bb.classList.add('hidden');
    /* 버프 */
    const br = $('#buffRow');
    if (br) {
      const bt = M4.buffs.map(b => `<span class="buff" style="--bc:${b.color}">${b.icon} ${Math.ceil(b.t)}초</span>`).join('');
      if (br._html !== bt) { br._html = bt; br.innerHTML = bt; }
    }
    /* NPC 프롬프트 (터치 가능한 버튼) */
    const pr = $('#prompt');
    if (pr) {
      if (M4.nearNpc && !isBlocking()) {
        pr.classList.remove('hidden');
        const touch = isTouchUI();
        pr.innerHTML = '🛒 통합 상점 열기' + (touch ? ' <b>· 탭!</b>' : ' <b>(B)</b>');
      } else pr.classList.add('hidden');
    }
    /* 슈퍼 퀴즈 도전 버튼 (원할 때 눌러서 재오픈) */
    const sbBtn = $('#superBtn');
    if (sbBtn) sbBtn.classList.toggle('hidden', !(M4.superReady && M4.screen === 'play' && !isBlocking()));
    /* 모바일 쿨타임 */
    const h = M4.heroes[M4.active];
    if (h) {
      setCd($('#mDash'), h.dashCd, h.st.dashCd);
      setCd($('#mSkill1'), h.skillCd[0], D.SKILLS[h.clsDef.skill.id].cd);
      const sk1 = M4.save.skillSlot ? D.SKILLS[M4.save.skillSlot] : null;
      if (sk1) setCd($('#mSkill2'), h.skillCd[1], sk1.cd); else { const b = $('#mSkill2'); if (b) b.classList.remove('cooling'); }
    }
  }
  function checkMobile() {
    const m = $('#mctl'); if (!m) return;
    /* 터치 기기 판단: coarse 포인터 + 실제 터치 지원(maxTouchPoints) + 작은 화면
       → 태블릿(가로 1024·1180·1280)에서도 반드시 조이스틱·버튼이 보이게 */
    const coarse = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    const noHover = !!(global.matchMedia && global.matchMedia('(hover: none)').matches);
    const touchPts = navigator.maxTouchPoints || 0;
    const small = global.innerWidth <= 860;
    const touchLike = coarse || noHover || touchPts > 0;
    const show = M4.screen === 'play' && (coarse || noHover || small || (touchPts > 0 && global.innerWidth <= 1280));
    m.classList.toggle('hidden', !show);
    const kh = $('#keyHint');
    if (kh) kh.style.display = touchLike ? 'none' : '';
    if (global.document && document.body) document.body.classList.toggle('touch-ui', touchLike);
  }

  /* ============================================================ 퀴즈 */
  const TRIGGER_INFO = {
    super: { label: '⚡ 슈퍼 퀴즈 찬스!', color: '#d97706', sub: '정답이면 메테오 폭발 + 🪙 코인 잔뚝!' },
    chest: { label: '🎁 보물상자 잠금 해제!', color: '#b45309', sub: '정답이면 🪙 코인·보석·전설 버프!' },
    altar: { label: '🔮 마법 제단의 시험!', color: '#7c3aed', sub: '정답이면 🪙 코인 + 전설의 축복!' },
    shield: { label: '🛡️ 방어막 브레이크 찬스!', color: '#0369a1', sub: '정답이면 방어막을 부수고 🪙 코인 획득!' }
  };

  function setupKeypad(q, box, inp) {
    const displayLen = String(q.answer).length;
    box.style.display = 'block';
    const keys = [1, 2, 3, 'C', 4, 5, 6, 'B', 7, 8, 9, 0];
    box.innerHTML = `<div class="pad-digits" id="padDigits"></div><div class="pad-keys" role="group" aria-label="숫자 키패드">${keys.map(k => `<button type="button" class="pad-key ${k === 'C' || k === 'B' ? 'pad-fn' : ''}" data-k="${k}">${k === 'B' ? '⌫' : k}</button>`).join('')}</div>`;
    const sync = () => {
      const v = inp.value.replace(/[^0-9]/g, '');
      const n = Math.max(displayLen, v.length);
      let h = ''; for (let i = 0; i < n; i++) h += `<span class="pad-cell ${i < v.length ? 'on' : ''}">${i < v.length ? v[i] : '·'}</span>`;
      const pd = $('#padDigits'); if (pd) pd.innerHTML = h;
    };
    box.querySelectorAll('.pad-key').forEach(btn => btn.addEventListener('click', () => {
      if (!quiz || quiz.answered || quiz.locked) return;
      Snd.init();
      let v = inp.value.replace(/[^0-9]/g, ''); const k = btn.dataset.k;
      if (k === 'C') v = ''; else if (k === 'B') v = v.slice(0, -1); else if (v.length < 15) v += k;
      inp.value = v; sync(); Snd.play('ui');
    }));
    inp.addEventListener('input', sync);
    sync();
    const sb = $('#btnSubmit'); if (sb) sb.innerHTML = q.widget === 'vault' ? '🗝️ 금고 열기!' : '⚔️ 공격!';
  }

  function openQuiz(item) {
    const q = item.q;
    quiz = { item, q, answered: false, correct: false, trig: item.trigger, locked: true, pointerOk: false, lockTimer: null };
    const info = TRIGGER_INFO[item.trigger] || TRIGGER_INFO.super;
    $('#qChance').textContent = info.label; $('#qChance').style.color = info.color;
    $('#qSub').textContent = info.sub;
    const st = $('#qStreak'); st.textContent = '🔥 ' + (M4.quizStreak + 1) + '연승 도전'; st.style.display = '';
    const unit = Q.UNIT_MAP[q.unit];
    $('#qUnit').textContent = (unit ? unit.icon + ' ' + unit.name : '4학년') + (String(q.id).startsWith('gen-') ? ' · 변형 문제' : '');
    const tier = q.tier || 2;
    $('#qDiff').textContent = ['', '⭐ 쉬움', '⭐⭐ 보통', '⭐⭐⭐ 도전'][tier] || '⭐⭐ 보통';
    $('#qText').textContent = q.text;
    const svgBox = $('#qSvg');
    if (q.svg) { svgBox.innerHTML = MathSVG.render(q.svg); svgBox.style.display = ''; } else { svgBox.innerHTML = ''; svgBox.style.display = 'none'; }
    const wBox = $('#qWidget'); wBox.innerHTML = ''; wBox.style.display = 'none';
    const choices = $('#qChoices'), input = $('#qInput'), hints = $('#qHints'), fb = $('#qFeedback');
    hints.innerHTML = ''; fb.className = 'q-feedback'; fb.innerHTML = '';
    if (q.type === 'choice') {
      input.innerHTML = ''; input.style.display = 'none';
      choices.style.display = '';
      choices.innerHTML = q.choices.map((c, i) => `<button type="button" class="choice-btn" data-i="${i}"><span class="cb-no">${'①②③④⑤'[i] || (i + 1)}</span><span class="cb-txt">${esc(c)}</span></button>`).join('');
      choices.querySelectorAll('.choice-btn').forEach(btn => btn.addEventListener('click', ev => {
        if (!quiz || quiz.locked || quiz.answered) return;
        /* 퀴즈가 열리기 전부터 누르고 있던 터치/마우스는 무시. 단 키보드로 누른 클릭(e.detail===0)은 그대로 통과 */
        if (!quiz.pointerOk && ev && ev.detail !== 0) return;
        quiz.pointerOk = false;
        submitQuiz(Number(btn.dataset.i), btn);
      }));
    } else {
      choices.innerHTML = ''; choices.style.display = 'none';
      input.style.display = '';
      input.innerHTML = `<div class="input-row"><input id="ansInput" type="text" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="답을 입력하세요" aria-label="정답 입력 (숫자만)"><button type="button" class="btn-primary btn-atk" id="btnSubmit">⚔️ 공격!</button></div>`;
      const inp = $('#ansInput'), sb = $('#btnSubmit');
      const go = () => { if (!quiz || quiz.answered || quiz.locked) return; const v = inp.value; if (!String(v).trim()) { inp.focus(); toast('답을 입력해 주세요!'); return; } submitQuiz(v, sb); };
      sb.addEventListener('click', go);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } });
      /* 숫자만 남기기 (붙여넣은 쉼표·문자 정리) — 키패드 위젯의 자릿수 표시와도 자동 동기화 */
      inp.addEventListener('input', () => { const clean = inp.value.replace(/[^0-9]/g, '').slice(0, 15); if (clean !== inp.value) inp.value = clean; });
      if (q.widget === 'vault' || q.widget === 'keypad') setupKeypad(q, wBox, inp);
      setTimeout(() => { if (global.innerWidth > 860 && quiz && !quiz.locked) { try { inp.focus(); } catch (e) { } } }, 80);
    }
    armQuizLock();
    el.quizOverlay.classList.remove('hidden');
    const card = $('#quizCard'); if (card) card.scrollTop = 0;
    Snd.play('quiz');
    updateHud();
  }

  /* 0.7초 입력 잠금: 공격 연타 중 퀴즈가 열려도 오클릭이 안 되게 */
  const QUIZ_LOCK_MS = 700;
  function armQuizLock() {
    if (!quiz) return;
    quiz.locked = true; quiz.pointerOk = false; quiz.unlockedAt = 0;
    const card = $('#quizCard'); if (card) { card.classList.remove('q-ready'); card.classList.add('q-locked'); }
    const lockEl = $('#qLock'); if (lockEl) lockEl.classList.remove('hidden');
    $$('#qChoices .choice-btn').forEach(b => { b.disabled = true; });
    const inp = $('#ansInput'), sb = $('#btnSubmit');
    if (inp) inp.disabled = true;
    if (sb) sb.disabled = true;
    $$('#qWidget .pad-key').forEach(b => { b.disabled = true; });
    if (quiz.lockTimer) clearTimeout(quiz.lockTimer);
    const myQuiz = quiz;
    quiz.lockTimer = setTimeout(() => {
      if (quiz !== myQuiz) return;
      quiz.locked = false; quiz.pointerOk = false; quiz.unlockedAt = performance.now();
      const c2 = $('#quizCard'); if (c2) { c2.classList.remove('q-locked'); c2.classList.add('q-ready'); setTimeout(() => { if (c2) c2.classList.remove('q-ready'); }, 560); }
      const le = $('#qLock'); if (le) le.classList.add('hidden');
      $$('#qChoices .choice-btn').forEach(b => { b.disabled = false; });
      const inp2 = $('#ansInput'), sb2 = $('#btnSubmit');
      if (inp2) { inp2.disabled = false; if (global.innerWidth > 860) { try { inp2.focus(); } catch (e) { } } }
      if (sb2) sb2.disabled = false;
      $$('#qWidget .pad-key').forEach(b => { b.disabled = false; });
      Snd.init(); Snd.play('ui');
    }, QUIZ_LOCK_MS);
  }

  function submitQuiz(value, btn) {
    if (!quiz || quiz.answered || quiz.locked) return;
    const q = quiz.q;
    let correct;
    if (q.type === 'choice') correct = Number(value) === q.answer;
    else {
      const raw = String(value).trim().replace(/,/g, '').replace(/\s/g, '');
      const ans = String(q.answer).trim().replace(/,/g, '');
      const num = Number(raw), an = Number(ans);
      correct = raw !== '' && (isFinite(num) && isFinite(an) ? Math.abs(num - an) < 1e-9 : raw === ans);
    }
    quiz.answered = true; quiz.correct = correct;
    const item = quiz.item, trig = item.trigger;
    if (q.type === 'choice') {
      $$('#qChoices .choice-btn').forEach(b => {
        b.disabled = true;
        const i = Number(b.dataset.i);
        if (i === q.answer) b.classList.add('correct');
        else if (btn === b) b.classList.add('wrong');
      });
    } else {
      const inp = $('#ansInput'); if (inp) inp.disabled = true;
      const sb = $('#btnSubmit'); if (sb) sb.disabled = true;
      $$('#qWidget .pad-key').forEach(b => b.disabled = true);
    }
    const fb = $('#qFeedback');
    const rewardPreview = trig === 'super' ? '☄️ 메테오 폭발 + 🪙 코인 잔뚝!' : trig === 'chest' ? '🎁 🪙 코인·보석 + 전설 버프!' : trig === 'altar' ? '🔮 🪙 코인 + 전설의 축복!' : '🛡️ 방어막 브레이크 + 🪙 코인!';
    const coinPrev = (M4.quizCoinOf ? M4.quizCoinOf(trig, M4.quizStreak + 1) : 0);
    const hintTxt = (q.hints && q.hints[0]) ? esc(q.hints[0]) : '';
    if (correct) {
      Snd.play('correct');
      fb.className = 'q-feedback show good';
      fb.innerHTML = `<div class="fb-head">🎉 정답! <span class="fb-reward">${rewardPreview}${coinPrev ? ' <b>+🪙' + coinPrev + '</b>' : ''}</span></div>
        <div class="fb-explain"><b>해설</b>${esc(q.explain || '')}</div>
        <div class="fb-actions"><button type="button" class="btn-primary" id="btnQuizNext">전투 복귀 ▶</button></div>`;
    } else {
      Snd.play('wrong');
      fb.className = 'q-feedback show bad';
      fb.innerHTML = `<div class="fb-head">💨 아쉽다! 빗나갔다!</div>
        ${hintTxt ? `<div class="fb-explain"><b>힌트</b>${hintTxt}</div>` : ''}
        <div class="fb-actions"><button type="button" class="btn-primary" id="btnQuizNext">다시 전투로 ▶</button></div>`;
    }
    const nb = $('#btnQuizNext'); if (nb) nb.addEventListener('click', closeQuiz);
    try { fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
    M4.onQuizResult({ correct, trigger: trig, ctx: item, q });
  }

  function closeQuiz() {
    if (!quiz) return;
    if (quiz.lockTimer) clearTimeout(quiz.lockTimer);
    quiz = null;
    const card = $('#quizCard'); if (card) card.classList.remove('q-locked', 'q-ready');
    const lockEl = $('#qLock'); if (lockEl) lockEl.classList.add('hidden');
    el.quizOverlay.classList.add('hidden');
    Snd.play('ui');
  }
  function handleQuizKey(e) {
    if (!quiz) return false;
    if (e.repeat) return true;
    if (quiz.locked) return true;          /* 0.7초 입력 잠금 중에는 어떤 키도 무시 */
    if (e.key === 'Enter') {
      if (quiz.answered) { closeQuiz(); }
      else if (quiz.q.type === 'input') { const sb = $('#btnSubmit'); if (sb && !sb.disabled) sb.click(); }
      else if (quiz.q.type === 'choice') {
        /* 키보드로 보기 버튼에 포커스한 채 Enter → 그 보기 선택 */
        const ae = document.activeElement;
        const ab = ae && ae.closest ? ae.closest('#qChoices .choice-btn') : null;
        if (ab && !ab.disabled) { quiz.pointerOk = false; submitQuiz(Number(ab.dataset.i), ab); }
      }
      return true;
    }
    if (e.key === ' ' || e.code === 'Space') return true;   /* Space 연타로 보기 선택 방지 */
    /* 한글 자판(IME)·숫자패드에서도 보기 번호가 먹히게 e.code 도 함께 확인 */
    const numKey = (/^[1-5]$/.test(e.key) ? e.key : (e.code && /^Digit[1-5]$/.test(e.code) ? e.code.slice(5) : '\0'));
    if (!quiz.answered && quiz.q.type === 'choice' && /^[1-5]$/.test(numKey)) {
      const idx = Number(numKey) - 1;
      const b = document.querySelector(`#qChoices .choice-btn[data-i="${idx}"]`);
      if (b && !b.disabled) submitQuiz(idx, b);
      return true;
    }
    return true; // 퀴즈 중에는 게임 키 입력 차단
  }

  /* ============================================================ 상점 */
  function priceHTML(price) {
    price = price || {};
    const parts = [];
    if (price.coins) parts.push('🪙 ' + price.coins);
    if (price.gems) parts.push('💎 ' + price.gems);
    if (price.shards) parts.push('⭐ ' + price.shards);
    return parts.join(' · ') || '무료';
  }
  function isFree(price) { price = price || {}; return !price.coins && !price.gems && !price.shards; }
  /* v21: 'disabled' 대신 aria-disabled + data-why — 못 누르는 버튼도 탭하면 왜 안 되는지 바로 보여 줘요 (조용히 먹통 X) */
  function lackMsg(price) { return M4.lackText ? M4.lackText(price) : '재화가 부족해요!'; }
  function offAttr(why) { return 'aria-disabled="true" data-why="' + esc(why || '') + '"'; }
  /* 희귀도별 카드 테두리 반짝이 */
  function rarityClass(r) { return 'rar-' + (r || 'common'); }
  function itemCard(cat, it) {
    const owned = M4.save.owned[cat].includes(it.id);
    const equipped = M4.save.equipped[cat] === it.id;
    const rar = D.RARITY[it.rarity] || D.RARITY.common;
    const price = (M4.priceOf ? M4.priceOf(cat, it.id) : it.price) || it.price || {};
    const deal = (!owned && M4.dealOf) ? M4.dealOf(cat, it.id) : null;
    const ok = M4.afford(price);
    const locked = !owned && cat !== 'pet' && !!it.lv && (Number(M4.save.level) || 1) < it.lv;
    let btn;
    if (equipped) btn = `<button type="button" class="ic-btn on" data-act="noop" ${offAttr('✓ 이미 장착 중이에요!')}>✓ 장착 중</button>`;
    else if (owned) btn = `<button type="button" class="ic-btn" data-act="buyItem" data-cat="${cat}" data-id="${it.id}">장착하기</button>`;
    else if (locked) btn = `<button type="button" class="ic-btn poor" data-act="buyItem" data-cat="${cat}" data-id="${it.id}" data-locked="Lv.${it.lv}" ${offAttr('🔒 Lv.' + it.lv + ' 이상이어야 구매할 수 있어요! (지금 Lv.' + (Number(M4.save.level) || 1) + ')')}>🔒 Lv.${it.lv} 필요</button>`;
    else btn = `<button type="button" class="ic-btn ${ok ? '' : 'poor'}" data-act="buyItem" data-cat="${cat}" data-id="${it.id}" ${ok ? '' : offAttr(lackMsg(price))}>구매하기</button>`;
    const petLv = (cat === 'pet' && owned && it.id !== 'p0' && M4.petLvOf) ? M4.petLvOf(it.id) : 0;
    const petStage = petLv ? M4.petStage(petLv) : 0;
    const petStageTxt = petStage ? (' · Lv.' + petLv + ' ' + ({ 1: '🌈진화', 2: '✨각성', 3: '🌟초월' }[petStage] || '')) : '';
    return `<div class="item-card rar-${it.rarity || 'common'} ${equipped ? 'equipped' : ''} ${locked ? 'locked' : ''}" style="--rc:${rar.color}" data-card="${cat}:${it.id}">
      ${equipped ? '<span class="ic-badge">장착 중</span>' : (owned ? '<span class="ic-badge" style="background:#64748b">보유</span>' : (deal ? '<span class="ic-badge" style="background:#f59e0b">오늘 -' + deal.off + '%</span>' : ''))}
      <div class="ic-icon">${it.icon}</div>
      <div class="ic-name">${esc(it.name)}</div>
      <div class="ic-rar">${rar.name}${(cat !== 'pet' && it.lv) ? ' · Lv.' + it.lv : ''}${petStageTxt}</div>
      ${it.desc ? `<div class="ic-desc">${esc(it.desc)}</div>` : ''}
      ${!owned && !isFree(price) ? `<div class="ic-price ${ok ? '' : 'no'}">${deal ? `<s style="opacity:.55">${priceHTML(it.price)}</s> ` : ''}${priceHTML(price)}</div>` : '<div class="ic-price">&nbsp;</div>'}
      ${btn}
    </div>`;
  }
  function htmlDeals() {
    const deals = M4.dailyDeals ? M4.dailyDeals() : [];
    if (!deals.length) return '';
    const cards = deals.map(d => {
      const it = M4.findItem(d.cat, d.id); if (!it) return '';
      const rar = D.RARITY[it.rarity] || D.RARITY.common;
      const owned = M4.save.owned[d.cat].includes(d.id);
      const price = M4.priceOf(d.cat, d.id);
      const ok = M4.afford(price);
      const catName = (D.COS_INFO[d.cat] || D.EQUIP_INFO[d.cat] || {}).name || d.cat;
      return `<div class="deal-card" style="--rc:${rar.color}">
        <div class="dc-icon">${it.icon}</div>
        <div class="dc-main"><div class="dc-name">${esc(it.name)}</div><div class="dc-sub">${catName} · ${rar.name} · <b style="color:#fde047">오늘 -${d.off}%</b> ${owned ? '· 보유' : `<s style="opacity:.55">${priceHTML(it.price)}</s> ${priceHTML(price)}`}</div></div>
        ${owned ? '<span class="dc-owned">✓</span>' : `<button type="button" class="ic-btn ${ok ? '' : 'poor'}" data-act="buyItem" data-cat="${d.cat}" data-id="${d.id}" ${ok ? '' : offAttr(lackMsg(price))}>구매</button>`}
      </div>`;
    }).join('');
    const freeReady = M4.canFreePull ? M4.canFreePull() : false;
    const dailyDone = M4.save.dailyClaimed === M4.todayKey();
    return `<div class="shop-hero-note">🔥 <b>오늘의 특가</b> — 매일 밤 자정에 새로 바뀌는 영웅·전설 장비·꾸미기 4종을 <b>15% 할인</b>해요! (그날만!)</div>
      <div class="shop-sec deals-sec"><div class="sec-title">🔥 오늘의 특가 진열대 <small>${deals.length}종 · 15% 할인</small></div><div class="deal-strip">${cards}</div></div>
      <div class="shop-sec"><div class="sec-title">🎁 무료 혜택 <small>하루 한 번, 공짜로 받아요</small></div>
        <div class="box-wrap">
          <div class="box-card daily"><div class="bc-icon">🎟️</div><div class="bc-name">오늘의 무료 뽑기</div><div class="bc-desc">하루 한 번! 🌟 별빛 뽑기 1회를 <b>공짜로</b>! (천장 카운터에도 쌓여요)</div>
            <button type="button" class="btn-primary" data-act="claimFreePull" ${freeReady ? '' : offAttr('✓ 오늘은 이미 무료로 뽑았어요 — 내일 다시 뽑을 수 있어요!')}>${freeReady ? '🎟️ 무료로 뽑기!' : '✓ 오늘은 이미 뽑았어요'}</button></div>
          <div class="box-card daily"><div class="bc-icon">📅</div><div class="bc-name">오늘의 출석 선물</div><div class="bc-desc">하루 한 번! 🪙 60 코인 + 💎 1 보석</div>
            <button type="button" class="btn-primary" data-act="claimDaily" ${dailyDone ? offAttr('✓ 오늘 출석 선물은 이미 받았어요! 내일 다시 받아요') : ''}>${dailyDone ? '✓ 오늘 받았어요' : '🎁 오늘 선물 받기'}</button></div>
        </div>
      </div>`;
  }
  /* v19: 소모품 — 사면 바로 효과가 나는 아이템 (회복 물약·버프 스크롤) */
  function htmlConsumables() {
    const list = D.CONSUMABLES || [];
    const cards = list.map(c => {
      const ok = M4.afford(c.price);
      const rar = c.id === 'c_potion' ? D.RARITY.common : D.RARITY.rare;
      return `<div class="item-card ${ok ? '' : 'locked'}" style="--rc:${rar.color}" data-card="con:${c.id}">
        <div class="ic-icon">${c.icon}</div>
        <div class="ic-name">${esc(c.name)}</div>
        <div class="ic-rar">${rar.name} · 바로 사용</div>
        <div class="ic-desc">${esc(c.desc)}</div>
        <div class="ic-price ${ok ? '' : 'no'}">${priceHTML(c.price)}</div>
        <button type="button" class="ic-btn ${ok ? '' : 'poor'}" data-act="useConsumable" data-id="${c.id}" ${ok ? '' : offAttr(lackMsg(c.price))}>${ok ? '바로 사용하기' : '코인 부족'}</button>
      </div>`;
    }).join('');
    return `<div class="shop-sec"><div class="sec-title">🧃 소모품 <small>누르면 바로 사용돼요 (물약·스크롤)</small></div><div class="shop-grid">${cards}</div></div>`;
  }
  function htmlCos() {
    const head = `<div class="shop-hero-note">✨ <b>미리보기 캐릭터</b>가 지금 입은 모습 그대로예요. 아이템을 누르면 바로 입어 보여요! 🐾 펫 성장은 <b>펫 탭</b>에서! 🔥 할인 상품은 <b>오늘의 특가</b> 탭에!</div>`;
    return htmlConsumables() + head + D.COS_KEYS.map(k => {
      const info = D.COS_INFO[k];
      const all = D.COSMETICS[k];
      const have = all.filter(it => M4.save.owned[k].includes(it.id)).length;
      return `<div class="shop-sec ${rarityClass('')}"><div class="sec-title">${info.icon} ${info.name} <small>보유 ${have}/${all.length} · 누르면 바로 장착</small></div>
        <div class="shop-grid">${all.map(it => itemCard(k, it)).join('')}</div></div>`;
    }).join('');
  }
  /* ---------------------------------------------------------------- 🔨 강화 */
  function pct(v) { return Math.round(v * 100) + '%'; }
  function htmlForge() {
    const s = M4.save;
    const rows = D.EQUIP_KEYS.map(cat => {
      const info = D.EQUIP_INFO[cat];
      const lv = Number((s.enh || {})[cat]) || 0;
      const maxed = lv >= D.ENHANCE.max;
      const cost = M4.enhanceCost(cat);
      const chance = M4.enhanceChance(cat);
      const pity = Number((s.enhPity || {})[cat]) || 0;
      const ok = M4.afford(cost);
      const per = D.ENHANCE.per[cat] || {};
      const bonusTxt = Object.keys(per).map(key => ({ atk: '공격력 +', hp: '최대HP +', def: '피해감소 +', spd: '속도 +', crit: '크리 +', magnet: '자석 +' }[key] || key) + (key === 'crit' || key === 'def' ? (per[key] * 100).toFixed(1) + '%' : per[key])).join(' · ');
      const tier = (D.ENHANCE.tiers || []).filter(t => lv >= t).length;
      const tierTxt = ['기본', '✨ 빛남', '🔥 불꽃', '⚡ 번개', '🌈 무지개', '👑 황금', '💫 신화'][tier] || '기본';
      const stars = '★'.repeat(Math.min(5, Math.ceil(lv / 6)));
      const cur = D.EQUIPMENT[cat].find(i => i.id === s.equipped[cat]) || {};
      return `<div class="forge-row" data-forge="${cat}">
        <div class="fr-icon">${info.icon}</div>
        <div class="fr-main">
          <div class="fr-name">${esc(cur.icon || '')} ${esc(cur.name || info.name)} <b class="fr-lv">+${lv}</b> <span class="fr-stars">${stars || '☆'}</span> <small style="opacity:.8">${tierTxt}</small></div>
          <div class="fr-sub">한 단계당 ${bonusTxt}${pity ? ' · 실패 보너스 +' + pct(pity * D.ENHANCE.pityStep) : ''}</div>
          <div class="fr-bar"><i style="width:${Math.min(100, (lv / D.ENHANCE.max) * 100)}%"></i></div>
        </div>
        <button type="button" class="ic-btn ${maxed ? 'on' : (ok ? '' : 'poor')}" data-act="enhance" data-cat="${cat}" ${maxed ? offAttr('✨ 이미 최고 강화(+' + D.ENHANCE.max + ')예요!') : (ok ? '' : offAttr(lackMsg(cost)))}>
          ${maxed ? '✓ 최고 강화' : '강화 도전<br><small>성공 ' + pct(chance) + ' · ' + priceHTML(cost) + '</small>'}
        </button>
      </div>`;
    }).join('');
    const skills = (s.owned.skills || []).map(id => {
      const sk = D.SKILLS[id]; if (!sk) return '';
      const lv = M4.skillLvOf(id);
      const maxed = lv >= D.SKILL_LV.max;
      const cost = M4.skillUpCost(id);
      const stt = M4.skillStats(id);
      const ok = M4.afford(cost);
      return `<div class="forja-sk" style="--sk:${stt.color}">
        <div class="fs-icon">${sk.icon}</div>
        <div class="fs-main"><div class="fs-name">${esc(sk.name)} <b>Lv.${lv}</b></div>
          <div class="fs-sub">배율 ×${(stt.mult || 0).toFixed(2)}${stt.radius ? ' · 범위 ' + stt.radius : ''} · 공격색 ${lv > 1 ? '강화됨 ✨' : '기본'}</div></div>
        <button type="button" class="ic-btn ${maxed ? 'on' : (ok ? '' : 'poor')}" data-act="skillUp" data-id="${id}" ${maxed ? offAttr('✨ 이미 최고 레벨(Lv.' + D.SKILL_LV.max + ')이에요!') : (ok ? '' : offAttr(lackMsg(cost)))}>
          ${maxed ? '✓ MAX' : '레벨업<br><small>' + priceHTML(cost) + '</small>'}
        </button>
      </div>`;
    }).join('') || '<div class="shop-empty">🔮 아직 가진 마법이 없어요 — [마법] 탭에서 먼저 배워 보세요!</div>';
    return `<div class="shop-hero-note">🔨 <b>장비 강화 +${D.ENHANCE.max}</b> — 실패해도 장비가 부서지지 않아요! 실패할 때마다 성공 확률이 <b>+${Math.round(D.ENHANCE.pityStep * 100)}%</b>씩 쌓이고, <b>+5·+10·+15·+20·+25·+30</b>마다 무기 광채가 한 단계씩 화려해져요.</div>
      <div class="shop-sec"><div class="sec-title">⚔️ 장비 강화 <small>+${D.ENHANCE.max}까지 · 골드와 ⭐별조각 사용</small></div>${rows}</div>
      <div class="shop-sec"><div class="sec-title">🔮 마법 레벨업 <small>Lv.1~${D.SKILL_LV.max} · 레벨마다 위력·범위가 커지고 색이 화려해져요</small></div>${skills}</div>`;
  }
  /* ---------------------------------------------------------------- 🧬 성장 */
  function htmlStat() {
    const s = M4.save;
    const pts = Number(s.statPts) || 0;
    const al = s.alloc || { atk: 0, hp: 0, spd: 0, luck: 0 };
    const st = M4.computeStats(M4.active);
    const used = D.STATS.keys.reduce((a, k) => a + (Number(al[k]) || 0), 0);
    const cards = D.STATS.keys.map(k => {
      const info = D.STATS.info[k];
      const v = Number(al[k]) || 0;
      return `<div class="stat-card" data-stat="${k}">
        <div class="sc-ic">${info.icon}</div>
        <div class="sc-main"><div class="sc-name">${info.name} <b>${v}</b></div><div class="sc-sub">${esc(info.desc)}</div></div>
        <button type="button" class="stat-plus" data-act="alloc" data-id="${k}" ${pts > 0 ? '' : offAttr('스탠 포인트가 없어요 — 레벨업으로 모아 보세요!')} aria-label="${info.name} 올리기">+</button>
      </div>`;
    }).join('');
    return `<div class="shop-hero-note">🧬 레벨업할 때마다 <b>스탠 포인트 +${D.STATS.perLevel}</b>을 받아요. 남은 포인트: <b class="stat-pts">${pts}</b></div>
      <div class="shop-sec"><div class="sec-title">🧬 스탠 포인트 투자 <small>${used}개 사용 중 · 최대 ${D.STATS.maxEach}개/스탠</small></div>
        <div class="stat-cards">${cards}</div>
        <div class="stat-strip">
          <span class="stat-pill">⚔️ 공격력<b>${st.atk}</b></span>
          <span class="stat-pill">❤️ 최대 HP<b>${st.maxHp}</b></span>
          <span class="stat-pill">👟 이동속도<b>${Math.round(st.spd)}</b></span>
          <span class="stat-pill">💥 크리<b>${Math.round(st.crit * 100)}%</b></span>
          <span class="stat-pill">🍀 코인 보너스<b>+${Math.round(((st.coinMul || 1) - 1) * 100)}%</b></span>
        </div>
        ${used ? `<button type="button" class="btn-ghost" data-act="resetAlloc" ${M4.afford({ coins: used * 12 }) ? '' : offAttr(lackMsg({ coins: used * 12 }))}>♻️ 포인트 모두 돌려받기 (🪙 ${used * 12})</button>` : ''}
      </div>`;
  }
  function htmlEquip() {
    const st = M4.computeStats(M4.active);
    const strip = `<div class="stat-strip">
      <span class="stat-pill">⚔️ 공격력<b>${st.atk}</b></span>
      <span class="stat-pill">❤️ 최대 HP<b>${st.maxHp}</b></span>
      <span class="stat-pill">👟 이동속도<b>${Math.round(st.spd)}</b></span>
      <span class="stat-pill">💥 크리티컬<b>${Math.round(st.crit * 100)}%</b></span>
      <span class="stat-pill">🛡️ 피해 감소<b>${Math.round(st.def * 100)}%</b></span>
      <span class="stat-pill">🧲 자석 범위<b>${Math.round(st.magnet)}</b></span>
      <span class="stat-pill">💨 대시 쿨<b>${st.dashCd.toFixed(1)}초</b></span>
    </div>`;
    const spPills = [];
    if (st.fire) spPills.push(`<span class="stat-pill">🔥 화염 추가타<b>${Math.round(st.fire * 100)}%</b></span>`);
    if (st.chain) spPills.push(`<span class="stat-pill">⚡ 번개 연쇄<b>${Math.round(st.chain * 100)}%</b></span>`);
    if (st.lifesteal) spPills.push(`<span class="stat-pill">🩸 흡혈<b>${Math.round(st.lifesteal * 100)}%</b></span>`);
    if (st.thorns) spPills.push(`<span class="stat-pill">🌵 가시 반사<b>${Math.round(st.thorns * 100)}%</b></span>`);
    if (st.bossDmg) spPills.push(`<span class="stat-pill">👑 보스 피해<b>+${Math.round(st.bossDmg * 100)}%</b></span>`);
    if (st.atkSpd) spPills.push(`<span class="stat-pill">💨 공격속도<b>+${Math.round(st.atkSpd * 100)}%</b></span>`);
    if (st.cdr) spPills.push(`<span class="stat-pill">🌀 쿨감<b>-${Math.round(st.cdr * 100)}%</b></span>`);
    if (st.xpBonus) spPills.push(`<span class="stat-pill">📘 XP 보너스<b>+${Math.round(st.xpBonus * 100)}%</b></span>`);
    if (st.coinBonus) spPills.push(`<span class="stat-pill">🪙 코인 보너스<b>+${Math.round(st.coinBonus * 100)}%</b></span>`);
    const strip2 = spPills.length ? `<div class="stat-strip">${spPills.join('')}</div>` : '';
    const eqTotal = D.EQUIP_KEYS.reduce((a, k) => a + D.EQUIPMENT[k].length, 0);
    const eqMaxLv = Math.max(...D.EQUIP_KEYS.map(k => Math.max(...D.EQUIPMENT[k].map(it => it.lv || 1))));
    return `<div class="shop-hero-note">⚔️ <b>장비 ${eqTotal}종</b> — 일반→신화 5등급 · 요구 레벨 Lv.1~${eqMaxLv} · <b>같은 레벨에도 공격형·체력형·마법형·속도형</b> 선택지가 여러 개! 화염 추가타·번개 연쇄·흡혈·가시 반사·보스 피해↑ 같은 특수효과가 실제 전투에 반영돼요.</div>` + strip + strip2 + D.EQUIP_KEYS.map(k => {
      const info = D.EQUIP_INFO[k];
      const ownedN = D.EQUIPMENT[k].filter(it => M4.save.owned[k].includes(it.id)).length;
      return `<div class="shop-sec"><div class="sec-title">${info.icon} ${info.name} <small>보유 ${ownedN}/${D.EQUIPMENT[k].length} · ${info.statName}이 실제로 올라가요</small></div>
        <div class="shop-grid">${D.EQUIPMENT[k].map(it => itemCard(k, it)).join('')}</div></div>`;
    }).join('') + `<div class="shop-sec" id="statSec"><div class="sec-title">🧬 성장 <small>레벨업 스탠 포인트로 자유롭게 투자</small></div>${htmlStat()}</div>`;
  }
  function htmlMagic() {
    const hero = M4.heroes[M4.active];
    const cls = hero ? hero.clsDef : D.CLASSES.knight;
    const sk0 = D.SKILLS[cls.skill.id];
    const cur = M4.save.skillSlot ? D.SKILLS[M4.save.skillSlot] : null;
    const note = `<div class="cls-skill-note">🌀 <b>Q 필살기 (직업 고유 · 무료)</b> — ${cls.icon} ${cls.name}: <b>${sk0.icon} ${sk0.name}</b> · ${esc(sk0.desc)}<br>🔮 <b>E 마법 슬롯</b> — ${cur ? '<b>' + cur.icon + ' ' + cur.name + '</b> 장착 중' : '아직 비어 있어요! 아래에서 구매해 장착해 보세요.'}<br>📝 <b>마법은 비싸요!</b> 문제를 많이 풀어 🪙 코인을 모아야 살 수 있어요 (정답 1번 = 🪙 보너스!).</div>`;
    const cards = D.SHOP_SKILLS.map(id => {
      const sk = D.SKILLS[id]; const rar = D.RARITY[sk.rarity] || D.RARITY.common;
      const owned = M4.save.owned.skills.includes(id), equipped = M4.save.skillSlot === id;
      const ok = M4.afford(sk.price);
      let btn;
      if (equipped) btn = `<button type="button" class="ic-btn on" data-act="noop" ${offAttr('✓ 이미 E 슬롯에 장착 중이에요!')}>✓ E 슬롯 장착 중</button>`;
      else if (owned) btn = `<button type="button" class="ic-btn" data-act="equipSkill" data-id="${id}">E 슬롯 장착</button>`;
      else btn = `<button type="button" class="ic-btn ${ok ? '' : 'poor'}" data-act="buySkill" data-id="${id}" ${ok ? '' : offAttr(lackMsg(sk.price))}>구매 &amp; 장착</button>`;
      return `<div class="item-card ${equipped ? 'equipped' : ''}" style="--rc:${rar.color}" data-card="skill:${id}">
        ${equipped ? '<span class="ic-badge">장착 중</span>' : (owned ? '<span class="ic-badge" style="background:#64748b">보유</span>' : '')}
        <div class="ic-icon">${sk.icon}</div>
        <div class="ic-name">${esc(sk.name)}</div>
        <div class="ic-rar">${rar.name} · 💧${sk.mana} · ⏱${sk.cd}초</div>
        <div class="ic-desc">${esc(sk.desc)}</div>
        ${!owned ? `<div class="ic-price ${ok ? '' : 'no'}">${priceHTML(sk.price)}</div>` : '<div class="ic-price">&nbsp;</div>'}
        ${btn}
      </div>`;
    }).join('');
    return note + `<div class="shop-sec"><div class="sec-title">🔮 마법 스킬 <small>${D.SHOP_SKILLS.length}종 · E 슬롯 장착 · Lv.1~${D.SKILL_LV.max} 강화</small></div><div class="shop-grid">${cards}</div></div>`;
  }
  function rateLine(id) {
    const r = D.BOX_RATES[id]; if (!r) return '';
    const nm = { coin: '코인', gem: '보석', rare: '희귀', epic: '영웅', legend: '전설', mythic: '신화' };
    return Object.keys(r).map(k => nm[k] + ' ' + r[k] + '%').join(' · ');
  }
  function htmlPet() {
    const s = M4.save;
    const eqId = s.equipped.pet || 'p5';
    const eqDef = M4.petDef(eqId) || {};
    const eqLv = M4.petLvOf(eqId) || 0;
    const info = M4.petAbilityInfo(eqId);
    const egg = D.PET_EGG;
    const pity = D.GACHA.petLegendPity - (Number(s.petEggPity) || 0);
    const nextEpic = D.GACHA.petEpicEvery - ((Number(s.petEggTotal) || 0) % D.GACHA.petEpicEvery);
    const pets = (D.COSMETICS.pet || []).filter(it => it.id !== 'p0');
    const ownedCount = pets.filter(it => s.owned.pet.includes(it.id)).length;
    const cards = pets.map(it => {
      const owned = s.owned.pet.includes(it.id);
      const equipped = eqId === it.id;
      const lv = owned ? M4.petLvOf(it.id) : 0;
      const rar = D.RARITY[it.rarity] || D.RARITY.common;
      const price = M4.priceOf('pet', it.id);
      const ok = M4.afford(price);
      const inf = owned ? M4.petAbilityInfo(it.id) : null;
      const stage = owned ? M4.petStage(lv) : 0;
      const cost = owned ? M4.feedPetCost(it.id) : null;
      const canFeed = owned && lv < D.PET_LV.max && cost && M4.afford(cost);
      let btn;
      if (equipped) btn = `<button type="button" class="ic-btn on" data-act="noop" ${offAttr('✓ 이미 함께하고 있어요!')}>✓ 함께하는 중</button>`;
      else if (owned) btn = `<button type="button" class="ic-btn" data-act="equipPet" data-id="${it.id}">🐾 함께하기</button>`;
      else if (isFree(it.price)) btn = `<button type="button" class="ic-btn" data-act="buyItem" data-cat="pet" data-id="${it.id}">무료로 받기</button>`;
      else btn = `<button type="button" class="ic-btn ${ok ? '' : 'poor'}" data-act="buyItem" data-cat="pet" data-id="${it.id}" ${ok ? '' : offAttr(lackMsg(price))}>입양하기</button>`;
      const feedBtn = (owned && lv < D.PET_LV.max) ? `<button type="button" class="ic-btn feed ${canFeed ? '' : 'poor'}" data-act="feedPet" data-id="${it.id}" ${canFeed ? '' : offAttr(lackMsg(cost))}>🍖 먹이 주기<br><small>Lv.${lv}→${lv + 1} · ${priceHTML(cost)}</small></button>` : (owned ? `<button type="button" class="ic-btn on" data-act="noop" ${offAttr('✨ 이미 최고 레벨(Lv.' + D.PET_LV.max + ')이에요!')}>✓ MAX Lv.${D.PET_LV.max}</button>` : '');
      return `<div class="item-card pet-card ${equipped ? 'equipped' : ''}" style="--rc:${rar.color}" data-card="pet:${it.id}">
        ${equipped ? '<span class="ic-badge">함께하는 중</span>' : (owned ? '<span class="ic-badge" style="background:#64748b">보유</span>' : '')}
        <div class="ic-icon">${it.icon}</div>
        <div class="ic-name">${esc(it.name)}</div>
        <div class="ic-rar">${rar.name}${owned ? ' · Lv.' + lv + (stage === 3 ? ' 🌟초월' : stage === 2 ? ' ✨각성' : stage === 1 ? ' 🌈진화' : '') : ''}</div>
        <div class="ic-desc">${esc(it.abilityName || '')} — ${esc(owned && inf ? inf.text : (it.desc || ''))}</div>
        ${!owned ? `<div class="ic-price ${ok ? '' : 'no'}">${isFree(it.price) ? '무료' : priceHTML(price)}</div>` : '<div class="ic-price">&nbsp;</div>'}
        ${btn}${feedBtn}
      </div>`;
    }).join('');
    return `<div class="shop-hero-note">🐾 <b>${eqDef.icon || ''} ${esc(eqDef.name || '없음')}</b>${eqLv ? ' Lv.' + eqLv + (M4.petStageName ? ' ' + M4.petStageName(M4.petStage(eqLv)) : '') : ''}${info ? ' · ' + esc(info.text) : ''} — 펫은 영웅을 졸졸 따라다니며 싸움을 도와요! <b>Lv.5 진화 · Lv.10 각성 · Lv.15 초월 (최고 Lv.${D.PET_LV.max})</b></div>
      <div class="shop-sec"><div class="sec-title">🥚 펫 알 뽑기 <small>${rateLine('petEgg')} · 전설 확정까지 ${pity}회 · 영웅+ 확정까지 ${nextEpic}회</small></div>
        <div class="box-wrap">
          <div class="box-card star"><div class="bc-icon">🥚</div><div class="bc-name">${egg.name}</div><div class="bc-desc">희귀·영웅·전설·신화 펫이 나와요! 5회마다 영웅+ · 10회째 전설 이상 확정! (중복 펫은 별조각 대환급)<br><span style="opacity:.8">${rateLine('petEgg')}</span></div>
            <button type="button" class="btn-primary" data-act="openPetEgg" ${M4.afford(egg.price) ? '' : offAttr(lackMsg(egg.price))}>${priceHTML(egg.price)}로 알 뽑기</button></div>
          <div class="box-card daily"><div class="bc-icon">🐾</div><div class="bc-name">보유 펫</div><div class="bc-desc">${ownedCount} / ${pets.length}마리 — 아래에서 펫을 고르고 🍖 먹이를 주면 성장해요!</div></div>
        </div>
        ${lastPetEgg ? `<div class="box-result" style="border-color:${(D.RARITY[lastPetEgg.rarity] || D.RARITY.common).color}"><div class="br-icon">${lastPetEgg.icon}</div><div class="br-title">${esc(lastPetEgg.title)}</div><div class="br-desc">${esc(lastPetEgg.desc)}</div></div>` : ''}
      </div>
      <div class="shop-sec"><div class="sec-title">🐾 펫 도감 <small>${pets.length}마리 · 희귀할수록 강하고, 레벨이 오르면 능력이 커져요</small></div><div class="shop-grid pet-grid">${cards}</div></div>`;
  }
  function htmlBox() {
    const s = M4.save;
    const dailyDone = s.dailyClaimed === M4.todayKey();
    const streak = M4.quizStreak, claimed = s.streakClaimed || 0;
    const canStreak = M4.canClaimStreak();
    const remain = Math.max(0, 3 - Math.max(0, streak - claimed));
    const cb = D.BOXES.coinBox, gb = D.BOXES.gemBox, sb = D.BOXES.starBox;
    const pity = D.GACHA.starLegendPity - (Number(s.boxPity) || 0);
    const rareNext = D.GACHA.starRareEvery - ((Number(s.starCount) || 0) % D.GACHA.starRareEvery);
    const freeReady = M4.canFreePull ? M4.canFreePull() : false;
    return `<div class="shop-sec"><div class="sec-title">🎁 뽑기 <small>카드를 뒤집어 새 아이템을 뽑아요!</small></div>
      <div class="box-wrap">
        <div class="box-card star"><div class="bc-icon">🌟</div><div class="bc-name">${sb.name}</div><div class="bc-desc">${sb.desc}<br><b>전설 확정까지 ${pity}회</b> · <b>희귀+ 확정까지 ${rareNext}회</b><br><span style="opacity:.8">${rateLine('starBox')}</span></div>
          <button type="button" class="btn-primary" data-act="openBox" data-id="starBox" ${M4.afford(sb.price) ? '' : offAttr(lackMsg(sb.price))}>${priceHTML(sb.price)}로 뽑기</button></div>
        <div class="box-card daily"><div class="bc-icon">🎟️</div><div class="bc-name">오늘의 무료 뽑기</div><div class="bc-desc">하루 한 번! 🌟 별빛 뽑기 1회를 <b>공짜로</b>! (천장 카운터에도 쌓여요)</div>
          <button type="button" class="btn-primary" data-act="claimFreePull" ${freeReady ? '' : offAttr('✓ 오늘은 이미 무료로 뽑았어요 — 내일 다시 뽑을 수 있어요!')}>${freeReady ? '🎟️ 무료로 뽑기!' : '✓ 오늘은 이미 뽑았어요'}</button></div>
        <div class="box-card"><div class="bc-icon">🎁</div><div class="bc-name">${cb.name}</div><div class="bc-desc">${cb.desc}<br><span style="opacity:.8">${rateLine('coinBox')}</span></div>
          <button type="button" class="btn-primary" data-act="openBox" data-id="coinBox" ${M4.afford(cb.price) ? '' : offAttr(lackMsg(cb.price))}>${priceHTML({ coins: cb.price.coins })} 코인으로 열기</button></div>
        <div class="box-card"><div class="bc-icon">💎</div><div class="bc-name">${gb.name}</div><div class="bc-desc">${gb.desc}<br><span style="opacity:.8">${rateLine('gemBox')}</span></div>
          <button type="button" class="btn-primary" data-act="openBox" data-id="gemBox" ${M4.afford(gb.price) ? '' : offAttr(lackMsg(gb.price))}>${priceHTML({ gems: gb.price.gems })} 보석으로 열기</button></div>
      </div>
      ${lastBox ? `<div class="box-result" style="border-color:${(D.RARITY[lastBox.rarity] || D.RARITY.common).color}"><div class="br-icon">${lastBox.icon}</div><div class="br-title">${esc(lastBox.title)}</div><div class="br-desc">${esc(lastBox.desc)}</div></div>` : ''}
    </div>
    <div class="shop-sec"><div class="sec-title">📅 일일 · 연승 보너스</div>
      <div class="box-wrap">
        <div class="box-card daily"><div class="bc-icon">📅</div><div class="bc-name">오늘의 출석 선물</div><div class="bc-desc">하루 한 번! 🪙 60 코인 + 💎 1 보석</div>
          <button type="button" class="btn-primary" data-act="claimDaily" ${dailyDone ? offAttr('✓ 오늘 출석 선물은 이미 받았어요! 내일 다시 받아요') : ''}>${dailyDone ? '✓ 오늘 받았어요' : '🎁 오늘 선물 받기'}</button></div>
        <div class="box-card streak"><div class="bc-icon">🔥</div><div class="bc-name">퀴즈 연승 보너스</div><div class="bc-desc">퀴즈 3연승마다 🪙 35 코인 + 💎 1 보석!<br>현재 <b>${streak}연승</b> ${canStreak ? '· 받을 수 있어요!' : '· 다음 보상까지 ' + remain + '연승'}</div>
          <button type="button" class="btn-primary" data-act="claimStreak" ${canStreak ? '' : offAttr('🔥 연승 보너스는 퀴즈 3연승마다 받을 수 있어요! (다음 보상까지 ' + remain + '연승)')}>${canStreak ? '🔥 연승 보너스 받기' : '연승을 이어가 보세요'}</button></div>
      </div>
    </div>`;
  }
  function refreshShop(forceScrollTop) {
    if (el.shopOverlay.classList.contains('hidden')) return;
    const s = M4.save;
    const safeN = v => { const n = Math.floor(Number(v) || 0); return n < 0 ? 0 : n; };
    $('#shopCoin').textContent = safeN(s.coins); $('#shopGem').textContent = safeN(s.gems);
    if ($('#shopShard')) $('#shopShard').textContent = safeN(s.shards);
    const hero = M4.heroes[M4.active];
    const prof = s.profiles[hero ? hero.slot : 0] || s.profiles[0];
    const cls = D.CLASSES[prof.cls] || D.CLASSES.knight;
    $('#shopPreviewName').innerHTML = esc(prof.name) + '<br>' + cls.icon + ' ' + cls.name + '<br>Lv.' + s.level;
    $$('#shopTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
    const body = $('#shopBody');
    if (shopTab === 'equip') body.innerHTML = htmlEquip();
    else if (shopTab === 'magic') body.innerHTML = htmlMagic();
    else if (shopTab === 'cos') body.innerHTML = htmlCos();
    else if (shopTab === 'forge') body.innerHTML = htmlForge();
    else if (shopTab === 'box') body.innerHTML = htmlBox();
    else if (shopTab === 'pet') body.innerHTML = htmlPet();
    else { shopTab = 'deals'; body.innerHTML = htmlDeals(); }
    if (forceScrollTop || lastShopTabShown !== shopTab) body.scrollTop = 0;
    lastShopTabShown = shopTab;
    /* 모바일(v20): 활성 탭이 잘려 보이지 않을 때만 ‘최소한’ 옆으로 굴려 보이게 (첫 탭을 cut하지 않음) */
    const actBtn = document.querySelector('#shopTabs button.on');
    const tw0 = $('#shopTabs');
    if (actBtn && tw0) {
      /* 탭이 전부 한 줄에 들어오면 스크롤을 0으로 되돌려 첫 탭이 잘리지 않게 */
      if (tw0.scrollWidth <= tw0.clientWidth + 1) tw0.scrollLeft = 0;
      else {
        const ar = actBtn.getBoundingClientRect(), tr = tw0.getBoundingClientRect();
        if (ar.left < tr.left + 4) tw0.scrollLeft = Math.max(0, tw0.scrollLeft - (tr.left + 4 - ar.left));
        else if (ar.right > tr.right - 4) tw0.scrollLeft += (ar.right - (tr.right - 4));
      }
    }
  }
  /* v19: 상점 일원화 — 상인 토토·대장장이 불꽃 모두 하나의 '통합 상점'을 연다 (탭: 특가·장비·마법·아이템·강화·뽑기·펫) */
  function openShop(tab, npc) {
    shopNpc = npc || null;
    if (tab === 'stat') tab = 'equip';
    shopTab = tab || 'deals';
    if (!document.querySelector('#shopTabs button[data-tab="' + shopTab + '"]')) shopTab = 'deals';
    el.shopOverlay.classList.remove('hidden');
    document.body.classList.add('shop-open');
    $('#shopNpcTitle').textContent = (global.innerWidth <= 560) ? '통합 상점' : '통합 상점 · 상인 토토 & 대장장이 불꽃';
    $('#shopIcon').textContent = '🛒';
    lastShopTabShown = null;
    Snd.init(); Snd.play('ui');
    refreshShop(true);
  }
  function closeShop() { el.shopOverlay.classList.add('hidden'); document.body.classList.remove('shop-open'); M4._gachaLock = false; closeGacha(); Snd.play('ui'); }

  /* ============================================================ QR */
  function openQr() {
    const url = global.location.origin + global.location.pathname;
    $('#qrUrl').textContent = url;
    try { $('#qrBox').innerHTML = (global.QR ? QR.toSvg(url, { ecl: 'M' }) : ''); } catch (e) { $('#qrBox').textContent = url; }
    el.qrOverlay.classList.remove('hidden');
    Snd.play('ui');
  }
  function closeQr() { el.qrOverlay.classList.add('hidden'); }

  /* ============================================================ 초기화 */
  function isBlocking() {
    return M4.screen !== 'play' || !!quiz ||
      (el.shopOverlay && !el.shopOverlay.classList.contains('hidden')) ||
      (el.qrOverlay && !el.qrOverlay.classList.contains('hidden'));
  }

  function init() {
    el = {
      startScreen: $('#startScreen'), hud: $('#hud'), quizOverlay: $('#quizOverlay'), shopOverlay: $('#shopOverlay'), qrOverlay: $('#qrOverlay'),
      quizCard: $('#quizCard')
    };
    initStart();

    $('#btnShop').onclick = (e) => { if (e) e.stopPropagation(); if (M4.screen === 'play' && !quiz && !gachaOpen()) { Snd.init(); openShop('deals', M4.nearNpc); } };
    const prBtn = $('#prompt');
    if (prBtn) prBtn.onclick = (e) => { if (e) e.stopPropagation(); if (M4.screen === 'play' && !quiz && M4.nearNpc) { Snd.init(); openShop(M4.nearNpc.kind === 'forge' ? 'forge' : 'deals', M4.nearNpc); } };
    const supBtn = $('#superBtn');
    if (supBtn) supBtn.onclick = (e) => { if (e) e.stopPropagation(); if (M4.screen === 'play' && !quiz && M4.superReady) { Snd.init(); M4.triggerSuperQuiz(); } };
    const qch = $('#qChoices');
    if (qch) qch.addEventListener('pointerdown', () => { if (quiz && !quiz.locked) quiz.pointerOk = true; }, true);
    $('#btnSound').onclick = () => {
      M4.save.sound = !M4.save.sound; Snd.setMuted(!M4.save.sound); if (M4.save.sound) { Snd.init(); Snd.play('ui'); }
      updateHud(); M4.persist(); toast(M4.save.sound ? '🔊 효과음 켜짐' : '🔇 효과음 꺼짐');
    };
    $('#btnQr').onclick = openQr;
    $('#btnMap').onclick = () => { M4.flags.bigMap = !M4.flags.bigMap; el.hud.classList.toggle('bigmap', M4.flags.bigMap); Snd.play('ui'); };
    $('#shopClose').onclick = closeShop;
    /* v20 뽑기 결과 닫기 — iOS Safari에서 결과 화면이 잠기는 버그 수정:
       ① 확인 버튼은 표준 click으로 동작 (touchstart preventDefault가 click을 삼키지 않게)
       ② 결과 화면(#gachaStage) 어딘가를 눌러도 닫힌다 (열리고 0.4초 뒤부터)
       ③ 400ms마다 lock 일관성 검사 — 결과 화면이 닫혀 있는데 _gachaLock만 남으면 자동 해제 */
    const gok = $('#gachaOk');
    if (gok) gok.onclick = (e) => { if (e) e.stopPropagation(); Snd.play('ui'); closeGacha(); };
    const gst = $('#gachaStage');
    if (gst) gst.addEventListener('click', () => { if (Date.now() - gachaShownAt < 400) return; Snd.play('ui'); closeGacha(); });
    if (global.setInterval) setInterval(() => { if (M4._gachaLock && !gachaOpen()) M4._gachaLock = false; }, 400);
    $('#qrClose').onclick = closeQr;
    $('#qrCopy').onclick = () => {
      const url = global.location.origin + global.location.pathname;
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('🔗 링크를 복사했어요!', 'good')).catch(() => { });
    };
    const tabClick = e => {
      const b = e.target.closest('button[data-tab]'); if (!b) return;
      if (gachaOpen()) return;   /* 결과 연출 중에만 탭 잠금 — 잠금 플래그가 끼어도 탭은 항상 동작 */
      shopTab = b.dataset.tab; lastShopTabShown = null; Snd.play('ui'); refreshShop(true);
    };
    /* v20: 탭도 평범한 click으로 통일 — touchstart preventDefault가 iOS Safari의 탭·스크롤을 막지 않게 */
    const tw = $('#shopTabs');
    tw.addEventListener('click', tabClick);

    $('#shopBody').addEventListener('click', e => {
      if (gachaOpen()) return;   /* 뽑기 결과 화면이 떠 있을 때만 클릭 방지 */
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act;
      Snd.init();
      /* v21: 잠긴 버튼(aria-disabled)도 탭하면 이유를 토스트로 보여 줘요 */
      if (b.getAttribute('aria-disabled') === 'true') {
        const why = b.dataset.why || '';
        if (why) { toast(why, 'warn'); Snd.play('wrong'); }
        return;
      }
      if (act === 'buyItem') {
        const cat = b.dataset.cat, id = b.dataset.id;
        const wasOwned = !!(M4.save.owned[cat] && M4.save.owned[cat].includes(id));
        const r = M4.buyItem(cat, id);
        if (wasOwned && r) { const it = M4.findItem(cat, id); toast('✓ ' + ((it && it.icon) || '') + ' ' + esc((it && it.name) || '아이템') + ' 장착 완료!', 'good'); }
        refreshShop();
      }
      else if (act === 'buySkill') { M4.buySkill(b.dataset.id); refreshShop(); }
      else if (act === 'equipSkill') { if (M4.equipSkill(b.dataset.id)) { const sk = D.SKILLS[b.dataset.id]; toast('🔮 ' + (sk ? sk.icon + ' ' + esc(sk.name) : '마법') + ' — E 슬롯 장착!', 'good'); } refreshShop(); }
      else if (act === 'useConsumable') { const r = M4.useConsumable(b.dataset.id); if (r) toast(r.icon + ' <b>' + r.name + '</b> 사용!', 'good'); refreshShop(); }
      else if (act === 'openBox') { const res = M4.openBox(b.dataset.id); if (res) { lastBox = res; showGacha(res); refreshShop(); } }
      else if (act === 'claimFreePull') { const res = M4.claimFreePull(); if (res) { lastBox = res; showGacha(res); refreshShop(); } }
      else if (act === 'openPetEgg') { const res = M4.openPetEgg(); if (res) { lastPetEgg = res; showGacha(res); refreshShop(); } }
      else if (act === 'feedPet') { M4.feedPet(b.dataset.id); refreshShop(); }
      else if (act === 'equipPet') { if (M4.equipPet(b.dataset.id)) { const pd = M4.petDef(b.dataset.id); toast('🐾 ' + (pd ? pd.icon + ' ' + pd.name : '펫') + '와 함께 출발!', 'good'); } refreshShop(); }
      else if (act === 'enhance') {
        const r = M4.enhance(b.dataset.cat);
        if (r && r.ok) { toast('🔨 강화 성공! <b>+' + r.level + '</b> (' + b.dataset.cat + ') — 능력치가 올라갔어요!', 'good'); }
        else if (r) { toast('아쉽! 강화 실패 — 장비는 그대로이고 성공 확률이 <b>+' + Math.round((r.next - r.chance) * 100) + '%</b> 쌓였어요', 'warn'); }
        refreshShop();
      }
      else if (act === 'skillUp') { const r = M4.skillUp(b.dataset.id); if (r && r.ok) toast('🔮 마법 레벨업! <b>Lv.' + r.level + '</b> — 위력·범위가 커졌어요!', 'good'); refreshShop(); }
      else if (act === 'alloc') { if (M4.allocStat(b.dataset.id)) toast('🧬 스탠 포인트 투자 완료!', 'good'); refreshShop(); }
      else if (act === 'resetAlloc') { const n = M4.resetAlloc(); if (n) toast('♻️ 포인트 ' + n + '개를 돌려받았어요', 'good'); refreshShop(); }
      else if (act === 'claimDaily') { const r = M4.claimDaily(); if (r) { toast('📅 출석 선물 +' + r.coins + '🪙 +' + r.gems + '💎', 'good'); refreshShop(); } }
      else if (act === 'claimStreak') { const r = M4.claimStreak(); if (r) { toast('🔥 연승 보너스 +' + r.coins + '🪙 +' + r.gems + '💎', 'good'); refreshShop(); } }
    });
    // 상점 배경(바깥) 클릭으로 닫기 (상점은 전체 화면이라 해당 없음)

    Snd.setMuted(!M4.save.sound);
    if (M4.hadSave) {
      const btn = $('#btnStart'); if (btn) btn.innerHTML = '⚔️ 이어서 모험! <span style="font-size:.62em">Lv.' + M4.save.level + '</span>';
    }
    checkMobile();
    if (global.M4Net && global.M4Net.init) global.M4Net.init();
  }

  /* ============================================================ 애니메이션 틱 */
  let titleCtx = null, previewCtx = null;
  function tickAnim(t) {
    if (M4.screen === 'start') {
      const cv = $('#titleHeroes');
      if (cv) {
        if (!titleCtx) titleCtx = cv.getContext('2d');
        M4R.drawTitleHeroes(titleCtx, cv.width, cv.height, t);
      }
    } else if (el.shopOverlay && !el.shopOverlay.classList.contains('hidden')) {
      const cv = $('#shopPreview');
      if (cv) {
        if (!previewCtx) previewCtx = cv.getContext('2d');
        M4R.drawShopPreview(previewCtx, cv.width, cv.height, t);
      }
    }
  }

  /* ---------------------------------------------------------------- 뽑기 연출 */
  let gachaTimer = null, gachaShownAt = 0;
  /* 결과 화면이 실제로 떠 있는지 — 잠금은 ‘플래그’가 아니라 ‘화면 상태’가 기준 */
  function gachaOpen() { const s = $('#gachaStage'); return !!(s && !s.classList.contains('hidden')); }
  function showGacha(res) {
    const stage = $('#gachaStage'); if (!stage) return;
    try {
      const rar = D.RARITY[res.rarity] || D.RARITY.common;
      $('#gachaIcon').textContent = res.icon;
      $('#gachaName').textContent = res.title;
      $('#gachaDesc').textContent = res.desc;
      const tag = $('#gachaTag');
      tag.textContent = res.isNew === false ? '중복 → 환급' : rar.name + '!';
      tag.className = 'gacha-tag rar-' + (res.rarity || 'common');
      stage.className = 'gacha-stage rar-' + (res.rarity || 'common');
      stage.classList.remove('flip', 'hidden');
      gachaShownAt = Date.now();
      /* 카드 뒤집기 → 빛기둥 */
      if (gachaTimer) clearTimeout(gachaTimer);
      gachaTimer = setTimeout(() => { try { stage.classList.add('flip'); } catch (e) { } }, 60);
      Snd.play('chest');
      if (res.rarity === 'epic' || res.rarity === 'legend' || res.rarity === 'mythic') setTimeout(() => Snd.play('levelup'), 260);
    } catch (e) {
      /* 연출 중 오류가 나도 결과 화면은 닫아 잠금을 남기지 않는다 */
      stage.classList.add('hidden');
    }
    M4._gachaLock = gachaOpen();
  }
  function closeGacha() { const stage = $('#gachaStage'); if (stage) { stage.classList.add('hidden'); stage.classList.remove('flip'); } M4._gachaLock = false; }

  function closeTopOverlay() {
    if (gachaOpen()) { closeGacha(); return true; }
    if (quiz) return false;
    if (!el.qrOverlay.classList.contains('hidden')) { closeQr(); return true; }
    if (!el.shopOverlay.classList.contains('hidden')) { closeShop(); return true; }
    return false;
  }

  global.M4UI = {
    init, updateHud, tickHud, toast, banner, regionBanner, openQuiz, handleQuizKey, isBlocking, checkMobile,
    refreshShop, openShop, closeShop, tickAnim, closeTopOverlay, openQr,
    buildChips, startGame, startGuestPlay, isTouchUI,
    updateSuperBtn: () => { const b = $('#superBtn'); if (b) b.classList.toggle('hidden', !(M4.superReady && M4.screen === 'play' && !isBlocking())); },
    isQuizOpen: () => !!quiz, getShopTab: () => shopTab, showGacha, closeGacha, gachaOpen,
    subjectAcc: () => { const a = subjectAcc(); return { math: a.math.a ? Math.round(a.math.c / a.math.a * 100) : null, social: a.social.a ? Math.round(a.social.c / a.social.a * 100) : null, science: a.science.a ? Math.round(a.science.c / a.science.a * 100) : null, counts: a }; },
    setSubjectForTest: (s) => { setSubject(s); },
    _debug: {
      openShop, startGame, setStartState: () => startState, renderSubjectStats,
      unlockQuizNow: () => { if (quiz && quiz.lockTimer) { clearTimeout(quiz.lockTimer); quiz.lockTimer = null; quiz.locked = false; $$('#qChoices .choice-btn').forEach(b => b.disabled = false); const i = $('#ansInput'), s = $('#btnSubmit'); if (i) i.disabled = false; if (s) s.disabled = false; $$('#qWidget .pad-key').forEach(b => b.disabled = false); const c = $('#quizCard'); if (c) c.classList.remove('q-locked'); const le = $('#qLock'); if (le) le.classList.add('hidden'); } },
      closeQuizNow: () => { if (quiz && quiz.lockTimer) clearTimeout(quiz.lockTimer); quiz = null; el.quizOverlay.classList.add('hidden'); const c = $('#quizCard'); if (c) c.classList.remove('q-locked', 'q-ready'); const le = $('#qLock'); if (le) le.classList.add('hidden'); },
      getQuiz: () => quiz ? { type: quiz.q.type, answer: quiz.q.answer, choices: quiz.q.choices || null, id: quiz.q.id, text: quiz.q.text, trigger: quiz.item.trigger, unit: quiz.q.unit, answered: quiz.answered, correct: quiz.correct, locked: !!quiz.locked, enemyUid: quiz.item.enemy ? quiz.item.enemy.uid : (quiz.item.enemyUid !== undefined ? quiz.item.enemyUid : null), chestIdx: quiz.item.chestIdx !== undefined ? quiz.item.chestIdx : null, altarIdx: quiz.item.altarIdx !== undefined ? quiz.item.altarIdx : null, enemy: quiz.item.enemy ? { kind: quiz.item.enemy.kind, x: Math.round(quiz.item.enemy.x), y: Math.round(quiz.item.enemy.y) } : null, chest: !!quiz.item.chest, altar: !!quiz.item.altar } : null
    }
  };
})(window);
