/* ==========================================================================
   battle.js — 4학년 수학 원정대 턴제 RPG 전투 엔진
   문제 정답 → 공격(콤보 크리티컬·필살기·MP) · 오답 → 몬스터 반격 + 약점 노트
   ========================================================================== */
(function () {
  'use strict';
  const App = window.App;
  const { $, $$, esc } = App;
  const { UNITS, UNIT_MAP, ALL_QUESTIONS, Q_MAP, GENERATORS, shuffle } = window.M4Q;
  const { CLASSES, findItem, STAGE_MAP, stagesOfDay, DAYS, DIFFS, TIER_LABEL } = window.M4G;
  const Snd = App.Snd, FX = App.FX, Art = window.MathArt, SVG = window.MathSVG;

  const activePlayer = () => App.battle.players[App.battle.active];
  function centerOf(el) { if (!el) return { x: window.innerWidth / 2, y: 220 }; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  /* --------------------------------------------------- 문제 조립 */
  function sampleQuestions(pool, count) {
    const byUnit = {};
    pool.forEach(q => { (byUnit[q.unit] = byUnit[q.unit] || []).push(q); });
    const unitIds = shuffle(Object.keys(byUnit));
    const picked = [];
    let guard = 0;
    while (picked.length < count && guard++ < 300) {
      let added = false;
      for (const u of shuffle(unitIds)) {
        if (picked.length >= count) break;
        const arr = byUnit[u].filter(q => !picked.includes(q));
        if (arr.length) { picked.push(arr[Math.floor(Math.random() * arr.length)]); added = true; }
      }
      if (!added) break;
    }
    return picked;
  }
  function weakToQuestion(note) {
    return { id: note.qid, unit: note.unit, tier: note.tier || 2, type: note.type, text: note.text, choices: note.choices, answer: note.answer, answerText: note.answerText, explain: note.explain, hints: note.hints, svg: note.svg || null, widget: note.widget || null };
  }
  function buildWeakQuestions(slots, count) {
    const notes = [];
    const seen = new Set();
    slots.forEach(sl => {
      Object.values(sl.weak || {}).forEach(n => {
        if (seen.has(n.qid)) { const e = notes.find(x => x.qid === n.qid); if (e) e.count += (n.count || 1); return; }
        seen.add(n.qid); notes.push(Object.assign({}, n));
      });
    });
    notes.sort((a, b) => (b.count || 0) - (a.count || 0));
    const out = [];
    notes.forEach(n => { if (out.length < count) out.push(Q_MAP[n.qid] ? Object.assign({}, Q_MAP[n.qid]) : weakToQuestion(n)); });
    const weakUnits = Array.from(new Set(notes.map(n => n.unit).filter(Boolean)));
    let pool = weakUnits.length ? ALL_QUESTIONS.filter(q => weakUnits.includes(q.unit) && !out.includes(q)) : ALL_QUESTIONS.slice();
    if (pool.length < count - out.length) pool = ALL_QUESTIONS.filter(q => !out.includes(q));
    return out.concat(sampleQuestions(pool, count - out.length));
  }
  function buildQuestions(stage, slots) {
    const Qn = stage.qCount;
    if (stage.kind === 'unit') {
      const u = UNIT_MAP[stage.unit];
      const staticCount = Qn - (stage.gen || 0);
      const list = u.questions.slice(stage.qFrom, stage.qFrom + staticCount).map(q => Object.assign({}, q));
      if (stage.gen) list.push(GENERATORS[u.id]());
      return list;
    }
    if (stage.kind === 'weak') return buildWeakQuestions(slots, Qn);
    const pool = ALL_QUESTIONS.filter(q => !stage.tierFilter || stage.tierFilter.includes(q.tier));
    return sampleQuestions(pool, Qn);
  }

  /** 난이도 직접 선택 모드(쉬움/보통/어려움)일 때 그 난이도의 문항으로 채우기 */
  function questionsForDiff(stage, diffId, slots) {
    const def = DIFFS[diffId];
    if (!def || diffId === 'all') return null;
    const Qn = stage.qCount, tier = def.tier;
    const out = [];
    if (stage.kind === 'weak') {
      // 약점 던전은 약점 문제 우선 + 부족분을 선택 난이도로 채워요
      const wq = buildWeakQuestions(slots, Qn);
      return wq.filter(q => q.tier === tier).concat(sampleQuestions(ALL_QUESTIONS.filter(q => q.tier === tier), Qn)).slice(0, Qn);
    }
    if (stage.unit) {
      const u = UNIT_MAP[stage.unit];
      const statics = shuffle(u.questions.filter(q => q.tier === tier)).map(q => Object.assign({}, q));
      statics.forEach(q => out.push(q));
      if (out.length < Qn) {
        if (tier === 3) { const g = GENERATORS[u.id](); g.tier = 3; out.push(g); }
        let i = 0; const base = u.questions.filter(q => q.tier === tier);
        while (out.length < Qn) out.push(Object.assign({}, base[(i++) % base.length]));
      }
      return out.slice(0, Qn);
    }
    const pool = ALL_QUESTIONS.filter(q => q.tier === tier);
    const picked = sampleQuestions(pool, Qn);
    return picked;
  }

  /* --------------------------------------------------- 전투 시작 */
  App.startStage = function (stageId) {
    const stage = STAGE_MAP[stageId];
    if (!stage) return;
    App.ensureToday();
    const st = App.state;
    const relay = st.mode === 'relay';
    const slotIdxs = relay ? [0, 1, 2] : [st.activeSlot];
    const slots = slotIdxs.map(i => st.slots[i]);
    const diffId = st.slots[st.activeSlot].diff || 'all';
    const diffDef = DIFFS[diffId] || DIFFS.all;
    const diffQs = questionsForDiff(stage, diffId, slots);
    const questions = diffQs || buildQuestions(stage, slots);
    if (stage.kind === 'weak' && Object.keys(st.slots[st.activeSlot].weak || {}).length === 0 && !relay) {
      App.toast('📒 약점 노트가 비어 있어요! 아무 단원이나 골고루 복습해요.');
    }
    const players = slotIdxs.map(slotIdx => {
      const slot = st.slots[slotIdx]; const hs = App.heroStats(slot);
      return { slotIdx, name: slot.name, cls: slot.cls, stats: hs, hp: hs.maxHp, maxHp: hs.maxHp, mp: 0, shield: hs.startShield, alive: true, correct: 0, firstCorrect: 0, answered: 0, damage: 0, skillUse: 0 };
    });
    const Qn = questions.length, n = players.length;
    let D = 0;
    for (let i = 0; i < Qn; i++) D += players[i % n].stats.atk * (i < 2 ? 1 : 1.6);
    const factor = Qn <= 6 ? 0.82 : Qn <= 8 ? 0.88 : 0.90;
    const enemyMaxHp = Math.max(12, Math.round(D * factor));
    const enemy = { name: stage.enemy.name, spec: stage.enemy, boss: !!stage.boss, elite: !!stage.elite, hp: enemyMaxHp, maxHp: enemyMaxHp, atk: stage.enemyAtk };
    App.battle = {
      stage, questions, qi: 0, players, active: 0, enemy, relay,
      combo: 0, maxCombo: 0, skillArmed: false, retrying: false, hintLevel: 0,
      phase: 'question', answeredCount: 0, firstCorrectCount: 0, totalCorrect: 0,
      xpGain: 0, goldGain: 0, goldPenalty: 0, chest: 0, startedAt: Date.now(),
      rewardsSheet: players.map(() => ({ xp: 0, gold: 0 })), weakOnStage: {},
      shieldBlocked: 0, skillUsed: 0,
      diffId, diffDef, xpMul: diffDef.xpMul, goldMul: diffDef.goldMul,
      tierStats: { 1: { c: 0, a: 0 }, 2: { c: 0, a: 0 }, 3: { c: 0, a: 0 } }
    };
    App.view.stageReturn = true;
    App.showScreen('battle');
    renderField();
    App.renderQuestion();
  };

  /* --------------------------------------------------- 전장 렌더 */
  function decoFor(stage) {
    if (stage.day === 1) return '<div class="sun"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="hill h1"></div><div class="hill h2"></div><div class="tree t1"></div><div class="tree t2"></div>';
    if (stage.day === 2) return '<div class="sun moon"></div><div class="cloud c1"></div><div class="wave w1"></div><div class="wave w2"></div><div class="island"></div>';
    return '<div class="moon crimson"></div><div class="castle"></div><div class="spark s1"></div><div class="spark s2"></div><div class="spark s3"></div><div class="lava"></div>';
  }
  function renderField() {
    const b = App.battle, stage = b.stage;
    $('#field').className = 'field theme-d' + stage.day + (b.enemy.boss ? ' bossfield' : '') + (b.relay ? ' relayfield' : '');
    $('#fieldDeco').innerHTML = decoFor(stage);
    $('#enemySide').innerHTML = `
      <div class="enemy-tags">${b.enemy.boss ? '<span class="etag boss">👑 보스</span>' : b.enemy.elite ? '<span class="etag elite">⭐ 엘리트</span>' : ''}<span class="etag party">${b.relay ? '🤝 3인 파티' : '🧍 개인 도전'}</span></div>
      <div class="enemy-art ${b.enemy.boss ? 'is-boss' : ''}" id="enemyArt">${Art.monster(b.enemy.spec)}</div>
      <div class="enemy-plate">
        <div class="enemy-name"><b>${esc(b.enemy.name)}</b><span class="enemy-hpnum" id="enemyHpText"></span></div>
        <div class="hpbar enemy"><i id="enemyHpFill"></i></div>
      </div>`;
    $('#partySide').innerHTML = b.players.map((p, i) => {
      const slot = App.state.slots[p.slotIdx];
      return `<div class="hero-unit ${i === b.active ? 'active' : ''}" data-idx="${i}" id="heroUnit${i}">
        <div class="turn-tag"></div>
        <div class="hero-sprite" id="heroArt${i}">${App.heroArt(slot)}</div>
        <div class="hero-plate">
          <div class="hero-name"><b>${esc(p.name)}</b><span class="hero-cls">${CLASSES[p.cls].icon} Lv.${slot.level}</span></div>
          <div class="hpbar sm"><i id="pHpFill${i}"></i></div>
          <div class="mpbar sm"><i id="pMpFill${i}"></i></div>
          <div class="hero-nums" id="pNums${i}"></div>
        </div>
      </div>`;
    }).join('');
    const day = DAYS.find(d => d.day === stage.day);
    const dd = b.diffDef || DIFFS.all;
    const dTxt = dd.id === 'all' ? '🎯 전체 모드' : `${dd.icon} ${dd.name} 모드` + (dd.xpMul > 1 ? ` · 보상 +${Math.round((dd.xpMul - 1) * 100)}%` : '');
    $('#btTitle').innerHTML = `<span class="btt-day">${day.icon} ${esc(stage.tierName)}</span> · <b>${esc(stage.name)}</b>${b.stage.unit ? ` <span class="btt-unit">${UNIT_MAP[stage.unit].name}</span>` : ''} <span class="btt-diff" style="--dc:${dd.color}">${dTxt}</span>`;
  }

  App.updateBattleHud = function () {
    const b = App.battle; if (!b) return;
    const e = b.enemy;
    const fill = $('#enemyHpFill'); if (fill) { fill.style.width = Math.max(0, e.hp / e.maxHp * 100) + '%'; fill.classList.toggle('low', e.hp / e.maxHp <= 0.3); }
    const et = $('#enemyHpText'); if (et) et.textContent = `${Math.max(0, Math.round(e.hp))} / ${e.maxHp}`;
    b.players.forEach((p, i) => {
      const hp = $('#pHpFill' + i); if (hp) { hp.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%'; hp.classList.toggle('low', p.hp / p.maxHp <= 0.3); }
      const mp = $('#pMpFill' + i); if (mp) mp.style.width = Math.min(100, p.mp) + '%';
      const nums = $('#pNums' + i); if (nums) nums.innerHTML = `<span>❤️ ${Math.max(0, p.hp)}/${p.maxHp}</span><span>⚡ ${Math.round(p.mp)}%</span>${p.shield > 0 ? `<span class="sh">🛡 ${p.shield}</span>` : ''}`;
      const unit = $('#heroUnit' + i); if (unit) { unit.classList.toggle('active', i === b.active); unit.classList.toggle('down', !p.alive); const tag = unit.querySelector('.turn-tag'); if (tag) tag.textContent = b.relay ? (i === b.active ? (p.alive ? '🎯 이번 턴!' : '💫 기절') : '') : ''; }
    });
    const p = activePlayer(); if (!p) return;
    const skillBtn = $('#btnSkill');
    const armed = b.skillArmed && p.mp >= 100 && p.alive;
    if (armed) { skillBtn.className = 'bbtn bbtn-skill armed'; skillBtn.innerHTML = `⚡ <b>${esc(p.stats.cls.skill.name)}</b><small>발동 대기! 정답을 맞히면 터져요</small>`; skillBtn.disabled = false; }
    else if (p.mp >= 100 && p.alive) { skillBtn.className = 'bbtn bbtn-skill ready'; skillBtn.innerHTML = `⚡ <b>필살기 준비 완료!</b><small>${esc(p.stats.cls.skill.name)} — 눌러서 발동</small>`; skillBtn.disabled = false; }
    else { skillBtn.className = 'bbtn bbtn-skill'; skillBtn.innerHTML = `⚡ 필살기 <small>MP ${Math.round(p.mp)}/100</small>`; skillBtn.disabled = true; }
    const slot = App.state.slots[p.slotIdx];
    $('#btnHeal').innerHTML = `🧪 회복 물약 <b>×${slot.potions.heal}</b>`;
    $('#btnHeal').disabled = slot.potions.heal <= 0 || p.hp <= 0;
    $('#btnMana').innerHTML = `🔮 마나 물약 <b>×${slot.potions.mana}</b>`;
    $('#btnMana').disabled = slot.potions.mana <= 0 || !p.alive;
    const hintCost = b.hintLevel === 0 ? (p.stats.freeHint ? 0 : 5) : 10;
    $('#btnHint').innerHTML = `💡 힌트 ${b.hintLevel}/2 <b>${b.hintLevel >= 2 ? '모두 봄' : hintCost === 0 ? '무료!' : hintCost + '🪙'}</b>`;
    $('#btnHint').disabled = b.hintLevel >= 2 || b.phase !== 'question';
    $('#btProgress').textContent = `문제 ${Math.min(b.qi + 1, b.questions.length)} / ${b.questions.length}`;
    $('#turnBanner').innerHTML = b.relay ? `<span class="tb-ic">${CLASSES[p.cls].icon}</span> 지금은 <b>${esc(p.name)}</b> 차례!` : '';
    $('#turnBanner').style.display = b.relay ? '' : 'none';
    $('#btnSoundB').textContent = App.state.sound ? '🔊' : '🔇';
  };

  /* --------------------------------------------------- 문제 표시 */
  function renderHints() {
    const b = App.battle, q = b.questions[b.qi];
    if (!b.hintLevel) { $('#qhints').innerHTML = ''; return; }
    $('#qhints').innerHTML = `<div class="hint-title">💡 힌트 카드</div>` + q.hints.slice(0, b.hintLevel).map((h, i) => `<div class="hint-card"><span class="hc-no">힌트 ${i + 1}</span>${esc(h)}</div>`).join('');
  }
  function disableControls() {
    $$('#qchoices .choice-btn').forEach(btn => { btn.disabled = true; });
    const inp = $('#ansInput'); if (inp) inp.disabled = true;
    const sb = $('#btnSubmit'); if (sb) sb.disabled = true;
  }

  /* --------------------------------------------------- 큰 수 게임 위젯 (숫자 키패드 · 금고) */
  function setupWidget(q, wid) {
    const box = $('#qwidget'); if (!box || !wid) return;
    if ((wid === 'vault' || wid === 'keypad') && q.type === 'input') {
      const displayLen = String(q.answer).length;
      box.style.display = 'block';
      box.innerHTML = `<div class="pad-digits" id="padDigits" aria-hidden="true"></div>
        <div class="pad-keys" role="group" aria-label="숫자 키패드">
          ${[1, 2, 3].map(n => `<button class="pad-key" type="button" data-k="${n}">${n}</button>`).join('')}
          <button class="pad-key pad-fn" type="button" data-k="C">C</button>
          ${[4, 5, 6].map(n => `<button class="pad-key" type="button" data-k="${n}">${n}</button>`).join('')}
          <button class="pad-key pad-fn" type="button" data-k="B">⌫</button>
          ${[7, 8, 9, 0].map(n => `<button class="pad-key" type="button" data-k="${n}">${n}</button>`).join('')}
        </div>`;
      const inp = $('#ansInput');
      const sync = () => {
        const v = inp.value.replace(/[^0-9]/g, '');
        const n = Math.max(displayLen, v.length);
        let h = '';
        for (let i = 0; i < n; i++) h += `<span class="pad-cell ${i < v.length ? 'on' : ''}">${i < v.length ? esc(v[i]) : '·'}</span>`;
        const pd = $('#padDigits'); if (pd) pd.innerHTML = h;
      };
      box.querySelectorAll('.pad-key').forEach(btn => btn.addEventListener('click', () => {
        if (!App.battle || App.battle.phase !== 'question') return;
        Snd.init();
        const k = btn.dataset.k;
        let v = inp.value.replace(/[^0-9]/g, '');
        if (k === 'C') v = '';
        else if (k === 'B') v = v.slice(0, -1);
        else if (v.length < 15) v += k;
        inp.value = v; sync();
        Snd.play(k === 'B' || k === 'C' ? 'padDel' : 'pad');
        btn.classList.remove('tap'); void btn.offsetWidth; btn.classList.add('tap');
        if (wid === 'vault') {
          const card = $('#qcard');
          if (card) { card.classList.remove('dialing'); void card.offsetWidth; card.classList.add('dialing'); }
        }
      }));
      inp.addEventListener('input', sync);
      sync();
      const sb = $('#btnSubmit');
      if (sb) sb.innerHTML = wid === 'vault' ? '🗝️ 금고 열기!' : '⚔️ 공격!';
    }
  }

  /* 선택형 큰 수 위젯 — 손맛 나는 클릭 연출 + 효과음 */
  function widgetPickFx(q, btn) {
    const w = q.widget;
    if (w === 'bounty') { Snd.play('clash'); btn.classList.add('clash'); }
    else if (w === 'stones') { Snd.play('jump'); btn.classList.add('jump'); }
    else if (w === 'bubble') { Snd.play('stamp'); btn.classList.add('stamp'); }
    else { Snd.play('card'); btn.classList.add('pick'); }
  }

  /* 콤보 배지 (2 COMBO! · 3 COMBO! · FEVER! ) */
  function showCombo(n) {
    const field = $('#field'); if (!field) return;
    const el = document.createElement('div');
    el.className = 'combo-badge' + (n >= 5 ? ' fever' : n >= 3 ? ' hot' : '');
    el.textContent = n >= 5 ? `${n} COMBO! FEVER!` : `${n} COMBO!`;
    field.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }
  function hitFlash() {
    const fl = $('#hitFlash');
    if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
  }

  App.renderQuestion = function () {
    const b = App.battle; if (!b) return;
    const q = b.questions[b.qi], p = activePlayer();
    const unit = q.unit && UNIT_MAP[q.unit];
    $('#qtag').innerHTML = `<span class="qt-unit">${unit ? unit.icon + ' ' + esc(unit.name) : esc(b.stage.tierName)}</span><span class="qt-turn">${b.relay ? CLASSES[p.cls].icon + ' ' + esc(p.name) + ' 차례' : (b.retrying ? '🔁 다시 도전' : '⚔️ ' + esc(p.name) + '의 차례')}</span>`;
    const tl = TIER_LABEL[q.tier] || TIER_LABEL[2];
    $('#qdiff').innerHTML = `<span class="qd-badge" style="--dc:${tl.color}">${tl.icon} ${tl.name}</span><span class="qd-stars">${'★'.repeat(q.tier)}${'☆'.repeat(3 - q.tier)}</span>`;
    $('#qtext').innerHTML = esc(q.text);
    $('#qsvg').innerHTML = q.svg ? SVG.render(q.svg) : '';
    $('#qsvg').style.display = q.svg ? '' : 'none';
    const wid = q.widget || null;
    $('#qcard').className = 'qcard' + (q.svg ? ' has-svg' : '') + (wid ? ' widget-' + wid : '') + (q.type === 'choice' ? ' qtype-choice' : ' qtype-input');
    const qw = $('#qwidget');
    if (qw) { qw.innerHTML = ''; qw.style.display = 'none'; qw.className = 'qwidget'; }
    if (q.type === 'choice') {
      $('#qchoices').innerHTML = q.choices.map((c, i) => `<button class="choice-btn" data-i="${i}" type="button"><span class="cb-no">${'①②③④⑤'[i] || (i + 1)}</span><span class="cb-txt">${esc(c)}</span></button>`).join('');
      $('#qchoices').style.display = '';
      $('#qinput').innerHTML = ''; $('#qinput').style.display = 'none';
      $$('#qchoices .choice-btn').forEach(btn => btn.addEventListener('click', () => { if (App.battle.phase !== 'question') return; widgetPickFx(q, btn); submitAnswer(+btn.dataset.i, btn); }));
    } else {
      $('#qchoices').innerHTML = ''; $('#qchoices').style.display = 'none';
      $('#qinput').innerHTML = `<div class="input-row"><input id="ansInput" type="text" inputmode="decimal" autocomplete="off" placeholder="답을 입력하세요 (숫자만)" aria-label="정답 입력"><button class="btn-primary btn-atk" id="btnSubmit" type="button">⚔️ 공격!</button></div>`;
      $('#qinput').style.display = '';
      const go = () => { if (App.battle.phase !== 'question') return; const v = $('#ansInput').value; if (String(v).trim() === '') { $('#ansInput').focus(); App.toast('답을 입력해 주세요!'); return; } Snd.play('click'); submitAnswer(v, $('#btnSubmit')); };
      $('#btnSubmit').addEventListener('click', go);
      $('#ansInput').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      setupWidget(q, wid);
    }
    renderHints();
    $('#qfeedback').innerHTML = ''; $('#qfeedback').className = 'qfeedback';
    b.phase = 'question';
    App.updateBattleHud();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { }
  };

  /* --------------------------------------------------- 힌트/스킬/물약 */
  function useHint() {
    const b = App.battle; if (!b || b.phase !== 'question' || b.hintLevel >= 2) return;
    const p = activePlayer(), slot = App.state.slots[p.slotIdx];
    const cost = b.hintLevel === 0 ? (p.stats.freeHint ? 0 : 5) : 10;
    if (cost > 0) {
      if (slot.gold >= cost) { slot.gold -= cost; App.toast(`💡 힌트 ${b.hintLevel + 1}단계 공개! (-${cost}🪙)`); }
      else { b.goldPenalty += cost; App.toast(`💡 힌트 공개! (코인이 부족해 이번 보상에서 ${cost}🪙 차감)`); }
    } else App.toast('🔮 현자의 수정 효과! 힌트 1단계 무료');
    b.hintLevel++; App.save(); Snd.play('hint'); renderHints(); App.updateBattleHud();
  }
  function armSkill() {
    const b = App.battle; if (!b || b.phase !== 'question') return;
    const p = activePlayer(); if (p.mp < 100 || b.skillArmed || !p.alive) return;
    b.skillArmed = true; Snd.play('skill');
    App.toast(`⚡ <b>${esc(p.stats.cls.skill.name)}</b> 발동 준비! 다음 정답 공격이 강력해져요!`, 'good');
    const c = centerOf($('#heroArt' + b.active)); FX.burst(c.x, c.y, { count: 18, colors: ['#fde047', '#c084fc', '#38bdf8'], speed: 5, size: 6 });
    App.updateBattleHud();
  }
  function useHeal() {
    const b = App.battle; if (!b || b.phase !== 'question') return;
    const p = activePlayer(), slot = App.state.slots[p.slotIdx];
    if (slot.potions.heal <= 0 || p.hp <= 0) return;
    slot.potions.heal--;
    const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.4));
    Snd.play('shield'); App.popAt($('#heroArt' + b.active), `+${p.hp - before}`, 'heal');
    App.toast(`🧪 회복 물약! HP +${p.hp - before}`); App.save(); App.updateBattleHud();
  }
  function useMana() {
    const b = App.battle; if (!b || b.phase !== 'question') return;
    const p = activePlayer(), slot = App.state.slots[p.slotIdx];
    if (slot.potions.mana <= 0 || !p.alive) return;
    slot.potions.mana--; p.mp = Math.min(100, p.mp + 50);
    Snd.play('hint'); App.popAt($('#heroArt' + b.active), 'MP +50', 'mana');
    App.toast('🔮 마나 물약! MP +50'); App.save(); App.updateBattleHud();
  }

  /* --------------------------------------------------- 약점 노트 */
  function recordWeak(slot, q) {
    const prev = slot.weak[q.id];
    slot.weak[q.id] = {
      qid: q.id, unit: q.unit, tier: q.tier, type: q.type, text: q.text, choices: q.choices || null,
      answer: q.answer, answerText: q.answerText, explain: q.explain, hints: q.hints, svg: q.svg || null, widget: q.widget || null,
      count: (prev ? prev.count : 0) + 1, ts: Date.now()
    };
  }
  function clearWeakEverywhere(qid) {
    App.state.slots.forEach(sl => { if (sl.weak && sl.weak[qid]) delete sl.weak[qid]; });
  }
  function summarizeWeak(b) {
    const map = {};
    Object.keys(b.weakOnStage).forEach(u => { map[u] = (map[u] || 0) + b.weakOnStage[u]; });
    return Object.keys(map).map(u => ({ unit: u, name: UNIT_MAP[u] ? UNIT_MAP[u].name : '혼합', count: map[u] })).sort((a, c) => c.count - a.count);
  }

  /* --------------------------------------------------- 턴 진행 */
  function advanceTurn() {
    const b = App.battle, n = b.players.length;
    if (n === 1) { b.active = 0; return; }
    for (let k = 1; k <= n; k++) { const j = (b.active + k) % n; if (b.players[j].alive) { b.active = j; if (b.players[j].mp < 100) b.skillArmed = false; return; } }
  }
  function levelUpEffect(p, res) {
    const slot = App.state.slots[p.slotIdx];
    const oldMax = p.maxHp;
    p.stats = App.heroStats(slot); p.maxHp = p.stats.maxHp;
    p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - oldMax) + 4);
    Snd.play('levelup');
    App.popAt($('#heroArt' + p.slotIdx), 'LEVEL UP!', 'levelup', -30);
    App.toast(`🎉 <b>${esc(p.name)}</b> Lv.${res.to} 레벨 업! 공격력·체력이 올랐어요!`, 'good');
    const c = centerOf($('#heroArt' + p.slotIdx)); FX.burst(c.x, c.y, { count: 26, colors: ['#fde047', '#fef08a', '#38bdf8', '#c084fc'], speed: 6 });
  }

  function submitAnswer(value, el) {
    const b = App.battle; if (!b) return;
    const q = b.questions[b.qi], p = activePlayer();
    if (b.phase !== 'question' || !p.alive) return;
    let correct;
    if (q.type === 'choice') correct = Number(value) === q.answer;
    else { const raw = String(value).trim().replace(/,/g, ''); const num = Number(raw); correct = raw !== '' && isFinite(num) && Math.abs(num - Number(q.answer)) < 1e-9; }
    if (correct) handleCorrect(q, p, el); else handleWrong(q, p, el);
  }
  App._debugAnswer = (correct) => { const b = App.battle, q = b.questions[b.qi]; if (q.type === 'choice') submitAnswer(correct ? q.answer : (q.answer + 1) % q.choices.length); else submitAnswer(correct ? q.answer : String(Number(q.answer) + 7)); };

  /* --------------------------------------------------- 정답 처리 */
  function handleCorrect(q, p, el) {
    const b = App.battle, slot = App.state.slots[p.slotIdx];
    const enemyEl = $('#enemyArt'), heroUnit = $('#heroUnit' + b.active), heroEl = $('#heroArt' + b.active);
    const isRetry = b.retrying;
    let dmg, isCrit = false, isSkill = false, comboCrit = false, xp = 0, gold = 0, leveled = null, clearedWeak = false;

    if (isRetry) {
      dmg = Math.max(1, Math.round(p.stats.atk * 0.5));
      p.correct++; p.answered++; b.totalCorrect++;
      xp = Math.round(4 * b.xpMul); gold = Math.round(4 * b.goldMul);
      const res = App.awardSlot(slot, xp, gold); b.xpGain += xp; b.goldGain += gold; b.rewardsSheet[b.active].xp += xp; b.rewardsSheet[b.active].gold += gold;
      if (res.leveled) leveled = res;
    } else {
      if (slot.weak && slot.weak[q.id]) { clearWeakEverywhere(q.id); clearedWeak = true; }
      const comboNow = b.combo + 1;
      comboCrit = comboNow >= 3;
      const randCrit = Math.random() < p.stats.crit;
      isCrit = comboCrit || randCrit;
      isSkill = b.skillArmed && p.mp >= 100;
      if (isSkill) { dmg = Math.round(p.stats.atk * p.stats.cls.skill.mult); isCrit = false; }
      else dmg = Math.round(p.stats.atk * (isCrit ? 1.6 : 1));
      p.mp = Math.min(100, p.mp + Math.round(34 * p.stats.mpGain));
      b.combo = comboNow; b.maxCombo = Math.max(b.maxCombo, comboNow);
      p.correct++; p.firstCorrect++; p.answered++; b.totalCorrect++; b.firstCorrectCount++; b.answeredCount++;
      slot.stats.correct++; slot.stats.answered++;
      slot.today.correct = (slot.today.correct || 0) + 1;
      slot.today.maxCombo = Math.max(slot.today.maxCombo || 0, b.maxCombo);
      slot.stats.maxCombo = Math.max(slot.stats.maxCombo || 0, b.maxCombo);
      xp = Math.round((10 + q.tier * 3) * (1 + p.stats.xpBonus) * b.xpMul);
      const goldBase = 6 + q.tier * 2 + Math.min(comboNow, 5) * 2 + (isCrit ? 4 : 0) + (isSkill ? 8 : 0);
      gold = Math.round(goldBase * (1 + p.stats.goldBonus) * b.goldMul);
      if (b.tierStats && b.tierStats[q.tier]) { b.tierStats[q.tier].a++; b.tierStats[q.tier].c++; }
      const res = App.awardSlot(slot, xp, gold); b.xpGain += xp; b.goldGain += gold; b.rewardsSheet[b.active].xp += xp; b.rewardsSheet[b.active].gold += gold;
      if (res.leveled) leveled = res;
      if (isSkill) {
        const sk = p.stats.cls.skill;
        if (sk.heal) p.hp = Math.min(p.maxHp, p.hp + sk.heal);
        if (sk.shield) p.shield += sk.shield;
        b.skillArmed = false; p.mp = 0; p.skillUse++; b.skillUsed++;
      }
    }
    p.damage += dmg;
    b.enemy.hp = Math.max(0, b.enemy.hp - dmg);

    /* ---- 타격 연출 ---- */
    if (el && el.classList) el.classList.add('right');
    if (heroUnit) { heroUnit.classList.remove('attacking'); void heroUnit.offsetWidth; heroUnit.classList.add('attacking'); setTimeout(() => heroUnit.classList.remove('attacking'), 520); }
    const ec = centerOf(enemyEl);
    setTimeout(() => {
      if (enemyEl) { enemyEl.classList.remove('hit'); void enemyEl.offsetWidth; enemyEl.classList.add('hit'); setTimeout(() => enemyEl.classList.remove('hit'), 620); }
      hitFlash();
      const slash = document.createElement('div'); slash.className = 'slash' + (isSkill ? ' skill' : isCrit ? ' crit' : '');
      $('#fxPop').appendChild(slash); setTimeout(() => slash.remove(), 460);
      App.popText(`-${dmg}`, ec.x + (Math.random() - 0.5) * 40, ec.y - 20, 'dmg' + (isSkill ? ' skill' : isCrit ? ' crit' : '') + (b.combo >= 3 && !isSkill ? ' big' : ''));
      if (isCrit) App.popText('CRITICAL!', ec.x, ec.y - 60, 'critlabel');
      if (isSkill) App.popText(p.stats.cls.skill.name + '!', ec.x, ec.y - 66, 'skilllabel');
      FX.burst(ec.x, ec.y, { count: isSkill ? 42 : isCrit ? 30 : 18, colors: isSkill ? ['#c084fc', '#fde047', '#38bdf8', '#f0abfc', '#ffffff'] : ['#fde047', '#fb923c', '#fb7185', '#ffffff'], speed: isSkill ? 9.5 : 7, size: isSkill ? 8 : 6.5 });
      if (isCrit || isSkill) FX.burst(ec.x, ec.y, { count: 10, colors: ['#fef08a', '#ffffff'], speed: 3.5, size: 5, gravity: 0.05 });
      if (dmg >= b.enemy.maxHp * 0.25 || isCrit || isSkill) { $('#field').classList.remove('shake'); void $('#field').offsetWidth; $('#field').classList.add('shake'); setTimeout(() => $('#field').classList.remove('shake'), 420); }
      if (b.enemy.hp <= 0) { FX.confetti(96); if (enemyEl) enemyEl.classList.add('defeated'); App.popText('K.O.!', ec.x, ec.y - 92, 'ko'); Snd.play(b.enemy.boss ? 'bossDown' : 'ko'); }
    }, 170);
    if (isSkill) { Snd.play('skill'); setTimeout(() => Snd.play('hit'), 250); }
    else if (isCrit) { Snd.play('crit'); setTimeout(() => Snd.play('hit'), 150); }
    else { Snd.play('correct'); setTimeout(() => Snd.play('hit'), 150); }
    if (q.widget === 'vault' || (q.svg && q.svg.kind === 'vault')) { $('#qcard').classList.add('solved'); setTimeout(() => Snd.play('unlock'), 230); }
    if (!isRetry && b.combo >= 2) { showCombo(b.combo); setTimeout(() => Snd.play(b.combo >= 5 ? 'fever' : 'comboUp', b.combo), 120); }
    $('#field').classList.toggle('fever', b.combo >= 4);
    if (leveled) levelUpEffect(p, leveled);

    /* ---- 피드백 UI ---- */
    b.phase = 'feedback';
    const dead = b.enemy.hp <= 0;
    const last = b.qi + 1 >= b.questions.length;
    const fb = $('#qfeedback');
    fb.className = 'qfeedback show good';
    let head;
    if (isRetry) head = `<b>복습 정답! 👏</b> 절반의 위력으로 공격! <span class="fb-dmg">-${dmg}</span>`;
    else if (isSkill) head = `<b>⚡ ${esc(p.stats.cls.skill.name)} 발동!!</b> <span class="fb-dmg skill">-${dmg}</span>`;
    else if (isCrit) head = `<b>💥 크리티컬!</b>${comboCrit ? ' (콤보 크리티컬)' : ''} <span class="fb-dmg crit">-${dmg}</span>`;
    else head = `<b>정답! ⚔️ 공격 성공!</b> <span class="fb-dmg">-${dmg}</span>`;
    const rewardTxt = isRetry ? `+${xp} XP · +${gold}🪙` : `+${xp} XP · +${gold}🪙${b.combo >= 2 ? ` · 🔥 ${b.combo}콤보` : ''}`;
    fb.innerHTML = `
      <div class="fb-head">${head}<span class="fb-reward">${rewardTxt}</span></div>
      ${clearedWeak ? '<div class="fb-note good">📒 약점 노트에서 이 문제를 지웠어요!</div>' : ''}
      <div class="fb-explain"><span class="fb-label">해설</span>${esc(q.explain)}</div>
      <div class="fb-actions">
        ${dead ? `<button class="btn-primary fb-next" id="btnNextQ" type="button">🏆 승리! 보상 받기</button>`
      : last ? `<button class="btn-primary fb-next" id="btnNextQ" type="button">📜 결과 보기</button>`
        : `<button class="btn-primary fb-next" id="btnNextQ" type="button">다음 문제 ▶</button>`}
      </div>`;
    $('#btnNextQ').addEventListener('click', () => { Snd.play('click'); nextQuestion(); });
    disableControls();
    App.save(); App.updateBattleHud();
    setTimeout(() => { try { fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }, 120);
  }

  /* --------------------------------------------------- 오답 처리 */
  function handleWrong(q, p, el) {
    const b = App.battle, slot = App.state.slots[p.slotIdx];
    const isRetryWrong = b.retrying;
    let dmgTaken = 0, blocked = false;
    if (!isRetryWrong) {
      b.combo = 0;
      $('#field').classList.remove('fever');
      p.answered++; b.answeredCount++; slot.stats.answered++;
      recordWeak(slot, q);
      b.weakOnStage[q.unit] = (b.weakOnStage[q.unit] || 0) + 1;
      if (b.tierStats && b.tierStats[q.tier]) b.tierStats[q.tier].a++;
      // 몬스터 반격
      const atk = Math.max(1, b.enemy.atk - p.stats.dmgReduce);
      if (p.shield > 0) { p.shield--; blocked = true; b.shieldBlocked++; }
      else { p.hp = Math.max(0, p.hp - atk); dmgTaken = atk; }
      if (p.hp <= 0) p.alive = false;
    }
    b.phase = 'feedback';
    b.retrying = true;
    const enemyEl = $('#enemyArt'), heroUnit = $('#heroUnit' + b.active), heroEl = $('#heroArt' + b.active);

    if (el && el.classList) { el.classList.add('wrong'); }
    if (!isRetryWrong) {
      Snd.play('wrong');
      setTimeout(() => {
        if (enemyEl) { enemyEl.classList.remove('attacking'); void enemyEl.offsetWidth; enemyEl.classList.add('attacking'); setTimeout(() => enemyEl.classList.remove('attacking'), 520); }
        setTimeout(() => {
          const hc = centerOf(heroEl);
          App.popText('휙!', hc.x + 54, hc.y - 10, 'block');
          if (blocked) { App.popText('🛡 실드 방어!', hc.x, hc.y - 20, 'block'); Snd.play('shield'); FX.burst(hc.x, hc.y, { count: 14, colors: ['#38bdf8', '#bae6fd', '#ffffff'], speed: 5 }); }
          else {
            App.popText(`-${dmgTaken}`, hc.x, hc.y - 20, 'hurt'); Snd.play('hurt');
            if (heroUnit) { heroUnit.classList.add('hurt'); setTimeout(() => heroUnit.classList.remove('hurt'), 520); }
            $('#field').classList.remove('shake'); void $('#field').offsetWidth; $('#field').classList.add('shake'); setTimeout(() => $('#field').classList.remove('shake'), 420);
            FX.burst(hc.x, hc.y, { count: 12, colors: ['#f87171', '#fecaca', '#fbbf24'], speed: 5 });
          }
          if (!p.alive) App.popText('💫 기절!', hc.x, hc.y - 56, 'hurt');
        }, 240);
      }, 120);
    }
    const allDead = b.players.every(x => !x.alive);
    const last = b.qi + 1 >= b.questions.length;
    const ansTxt = q.type === 'choice' ? q.choices[q.answer] : q.answerText;
    const fb = $('#qfeedback');
    fb.className = 'qfeedback show bad';
    fb.innerHTML = `
      <div class="fb-head"><b>아쉬워요! ${blocked ? '🛡 실드가 공격을 막았어요!' : dmgTaken ? `💥 몬스터의 반격! -${dmgTaken} HP` : ''}</b><span class="fb-answer">정답은 <b>${esc(ansTxt)}</b></span></div>
      <div class="fb-explain"><span class="fb-label">해설</span>${esc(q.explain)}</div>
      ${(q.hints && q.hints[0]) ? `<div class="fb-hint-bubble">힌트: ${esc(q.hints[0])}</div>` : ''}
      ${isRetryWrong ? '' : '<div class="fb-note">📒 이 문제는 <b>약점 노트</b>에 저장됐어요. 다음에 다시 풀어 봐요!</div>'} 
      <div class="fb-actions">
        ${allDead ? `<button class="btn-primary fb-next" id="btnNextQ" type="button">📜 결과 보기</button>`
      : `${p.alive ? `<button class="btn-ghost fb-retry" id="btnRetry" type="button">🔁 다시 도전</button>` : ''}
          ${last ? `<button class="btn-primary fb-next" id="btnNextQ" type="button">📜 결과 보기</button>` : `<button class="btn-ghost fb-next" id="btnNextQ" type="button">다음 문제 ▶</button>`}`}
      </div>`;
    if ($('#btnRetry')) $('#btnRetry').addEventListener('click', () => { Snd.play('click'); retrySame(); });
    $('#btnNextQ').addEventListener('click', () => { Snd.play('click'); nextQuestion(); });
    disableControls();
    App.save(); App.updateBattleHud();
    setTimeout(() => { try { fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }, 120);
  }

  function retrySame() {
    const b = App.battle;
    if (!b.players[b.active].alive) advanceTurn();
    b.retrying = true;
    App.renderQuestion();
  }
  function nextQuestion() {
    const b = App.battle;
    if (b.enemy.hp <= 0) { App.victory(); return; }
    if (b.qi + 1 >= b.questions.length) { App.defeat(); return; }
    b.qi++; b.retrying = false; b.hintLevel = 0;
    advanceTurn();
    if (!b.players[b.active].alive) { App.defeat(); return; }
    App.renderQuestion();
  }

  /* --------------------------------------------------- 승리/패배 */
  App.victory = function () {
    const b = App.battle; if (!b) return;
    b.phase = 'done';
    const st = App.state, stage = b.stage;
    const answered = b.answeredCount, firstCorrect = b.firstCorrectCount;
    const acc = answered ? Math.round(firstCorrect / answered * 100) : 0;
    const stars = (answered > 0 && firstCorrect === answered) ? 3 : acc >= 70 ? 2 : 1;
    const perfect = answered > 0 && firstCorrect === answered;
    const chest = 8 + Math.floor(Math.random() * 20);
    b.chest = chest;
    const penalty = b.goldPenalty || 0;
    const activeSlotObj = st.slots[b.players[0].slotIdx];
    if (penalty > 0) activeSlotObj.gold = Math.max(0, activeSlotObj.gold - penalty);
    const newBadges = [], levels = [];
    const results = b.players.map((p, i) => {
      const sl = st.slots[p.slotIdx];
      const xpV = Math.round((stage.xp + b.questions.length * 2) * (1 + p.stats.xpBonus) * b.xpMul);
      const goldV = Math.round((stage.gold + (i === 0 ? chest : Math.round(chest / 2))) * (1 + p.stats.goldBonus) * b.goldMul);
      const resV = App.awardSlot(sl, xpV, goldV);
      b.xpGain += xpV; b.goldGain += goldV;
      if (resV.leveled) levels.push({ slotIdx: p.slotIdx, name: sl.name, from: resV.from, to: resV.to });
      const prev = sl.stages[stage.id] || { stars: 0, best: 0, cleared: false };
      sl.stages[stage.id] = {
        stars: Math.max(prev.stars || 0, stars), best: Math.max(prev.best || 0, acc), cleared: true,
        perfect: !!(prev.perfect || perfect), relay: !!(prev.relay || b.relay), boss: !!stage.boss, ts: Date.now()
      };
      sl.today.cleared = (sl.today.cleared || 0) + 1;
      sl.stats.wins = (sl.stats.wins || 0) + 1;
      if (b.skillUsed > 0) sl.stats.skillWins = (sl.stats.skillWins || 0) + 1;
      const got = App.checkBadges(sl);
      got.forEach(id => newBadges.push({ slotIdx: p.slotIdx, name: sl.name, id }));
      const run = {
        ts: Date.now(), stageId: stage.id, stageName: stage.name, day: stage.day, tierName: stage.tierName,
        stars, acc, firstCorrect, answered, xp: b.rewardsSheet[i].xp + xpV, gold: b.rewardsSheet[i].gold + goldV,
        combo: b.maxCombo, mode: b.relay ? 'relay' : 'solo', cleared: true, members: b.players.map(x => x.name)
      };
      sl.today.runs.push(run);
      if (sl.today.runs.length > 80) sl.today.runs = sl.today.runs.slice(-80);
      return { slotIdx: p.slotIdx, name: sl.name, cls: sl.cls, correct: p.correct, firstTry: p.firstCorrect, answered: p.answered, damage: p.damage, level: sl.level, clsName: CLASSES[sl.cls].name };
    });
    App.save();
    Snd.play('victory'); FX.confetti(90);
    App.showResult({
      victory: true, stage, stars, perfect, acc, firstCorrect, answered: Math.max(answered, 1), maxCombo: b.maxCombo,
      xpGain: b.xpGain, goldGain: Math.max(0, b.goldGain - penalty), chest, goldPenalty: penalty, levels, newBadges, results,
      weakUnits: summarizeWeak(b), relay: b.relay, skillUsed: b.skillUsed, questions: b.questions.length,
      tierStats: b.tierStats, diffId: b.diffId, diffDef: b.diffDef
    });
  };

  App.defeat = function () {
    const b = App.battle; if (!b) return;
    b.phase = 'done';
    const stage = b.stage;
    const answered = b.answeredCount, firstCorrect = b.firstCorrectCount;
    const acc = answered ? Math.round(firstCorrect / answered * 100) : 0;
    const penalty = b.goldPenalty || 0;
    b.players.forEach((p, i) => {
      const sl = App.state.slots[p.slotIdx];
      sl.today.runs.push({
        ts: Date.now(), stageId: stage.id, stageName: stage.name, day: stage.day, tierName: stage.tierName,
        stars: 0, acc, firstCorrect, answered, xp: b.rewardsSheet[i].xp, gold: Math.max(0, b.rewardsSheet[i].gold - (i === 0 ? penalty : 0)),
        combo: b.maxCombo, mode: b.relay ? 'relay' : 'solo', cleared: false, members: b.players.map(x => x.name)
      });
    });
    App.save();
    Snd.play('defeat');
    App.showResult({
      victory: false, stage, stars: 0, acc, firstCorrect, answered: Math.max(answered, 1), maxCombo: b.maxCombo,
      xpGain: b.xpGain, goldGain: Math.max(0, b.goldGain - penalty), chest: 0, goldPenalty: penalty, levels: [], newBadges: [],
      results: b.players.map(p => ({ slotIdx: p.slotIdx, name: p.name, cls: p.cls, correct: p.correct, firstTry: p.firstCorrect, answered: p.answered, damage: p.damage, level: App.state.slots[p.slotIdx].level, clsName: CLASSES[p.cls].name })),
      weakUnits: summarizeWeak(b), relay: b.relay, skillUsed: b.skillUsed, questions: b.questions.length,
      tierStats: b.tierStats, diffId: b.diffId, diffDef: b.diffDef
    });
  };

  App.flee = function () {
    App.battle = null;
    App.closeResult && App.closeResult();
    App.showScreen('map'); App.renderMap();
  };

  /* --------------------------------------------------- 이벤트 바인딩 */
  document.addEventListener('DOMContentLoaded', bind);
  if (document.readyState !== 'loading') bind();
  let bound = false;
  function bind() {
    if (bound) return; bound = true;
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', () => { Snd.init(); fn(); }); };
    on('#btnSkill', () => armSkill());
    on('#btnHint', () => useHint());
    on('#btnHeal', () => useHeal());
    on('#btnMana', () => useMana());
    on('#btnFlee', () => App.flee());
    on('#btnSoundB', () => { App.state.sound = !App.state.sound; Snd.on = App.state.sound; App.save(); App.updateBattleHud(); });
  }
})();
