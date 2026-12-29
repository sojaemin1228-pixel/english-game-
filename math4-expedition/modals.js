/* ==========================================================================
   modals.js — 상점·드레싱룸(시착), 배지 도감, 약점 노트, 오늘 요약, QR,
               수료의 전당, 프로필, 전투 준비(난이도 선택), 결과 카드
   ========================================================================== */
(function () {
  'use strict';
  const App = window.App;
  const { $, $$, esc } = App;
  const { UNITS, UNIT_MAP, ALL_QUESTIONS, Q_MAP } = window.M4Q;
  const { CLASSES, SHOP, SLOT_KEYS, SLOT_INFO, ALL_SHOP_ITEMS, findItem, findAnyItem, RARITY, SETS, CHEST_COST, CHEST_WEIGHTS, DIFFS, DIFF_KEYS, TIER_LABEL, BADGES, DAYS, STAGES, STAGE_MAP, DAY3_STAGES, stagesOfDay } = window.M4G;
  const Snd = App.Snd, FX = App.FX, Art = window.MathArt;

  const statRows = [
    ['⚔️ 공격력', 'atk', v => String(v)],
    ['❤️ 최대 HP', 'maxHp', v => String(v)],
    ['💥 크리티컬', 'crit', v => Math.round(v * 100) + '%'],
    ['🔋 MP 충전', 'mpGain', v => '×' + (Math.round(v * 100) / 100)],
    ['🪙 골드 보너스', 'goldBonus', v => '+' + Math.round(v * 100) + '%'],
    ['🏅 XP 보너스', 'xpBonus', v => '+' + Math.round(v * 100) + '%'],
    ['🛡 시작 실드', 'startShield', v => v + '개'],
    ['💡 무료 힌트', 'freeHint', v => v ? '힌트1 무료' : '없음']
  ];

  /* ================================================================ 상점 */
  const shopState = { tab: 'weapon', previewId: null, rotate: false, lastChest: null };

  App.openShopModal = function () { shopState.previewId = null; shopState.lastChest = null; renderShop(); };

  function statDeltaRow(label, getter, fmt, base, prev) {
    const b = getter(base), p = getter(prev);
    const diff = Math.round((p - b) * 1000) / 1000;
    const deltaHtml = diff > 0 ? `<span class="st-up">▲ ${fmt(diff)}</span>` : diff < 0 ? `<span class="st-down">▼ ${fmt(Math.abs(diff))}</span>` : '';
    return `<div class="st-row ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}"><span class="st-l">${label}</span><span class="st-v">${fmt(p)}${diff !== 0 ? ` <small>(원래 ${fmt(b)})</small>` : ''}</span>${deltaHtml}</div>`;
  }

  function renderShop() {
    const slot = App.activeSlot();
    const baseStats = App.computeStats(slot, slot.equip);
    const previewItem = shopState.previewId ? findAnyItem(shopState.previewId) : null;
    const previewEquip = previewItem ? Object.assign({}, slot.equip, { [previewItem.slot]: previewItem.id }) : slot.equip;
    const prevStats = App.computeStats(slot, previewEquip);
    const deals = App.deals();
    const dealStrip = deals.map(d => {
      const it = findAnyItem(d.id);
      return `<span class="deal-chip r-${it.rarity}" data-tab-jump="${it.slot}" data-preview="${it.id}">${it.icon} ${it.name} <b>-${d.discount}%</b> → ${App.priceOf(it)}🪙</span>`;
    }).join('');
    const tabsHtml = SLOT_KEYS.map(k => {
      const ownedN = SHOP[k].filter(it => slot.owned[k].includes(it.id)).length;
      return `<button class="shop-tab ${shopState.tab === k ? 'on' : ''}" data-tab="${k}" type="button">${SLOT_INFO[k].icon} ${SLOT_INFO[k].name}<small>${ownedN}/${SHOP[k].length}</small></button>`;
    }).join('');
    const items = SHOP[shopState.tab].slice().sort((a, b) => RARITY[a.rarity].order - RARITY[b.rarity].order || a.price - b.price);
    const gridHtml = items.map(it => {
      const owned = slot.owned[it.slot].includes(it.id);
      const equipped = slot.equip[it.slot] === it.id;
      const selected = shopState.previewId === it.id;
      const deal = deals.find(d => d.id === it.id);
      const price = App.priceOf(it);
      const r = RARITY[it.rarity];
      return `<button class="shop-item r-${it.rarity} ${equipped ? 'equipped' : ''} ${selected ? 'sel' : ''} ${owned ? 'owned' : ''}" data-item="${it.id}" type="button">
        <span class="si-ic">${it.icon}</span>
        <span class="si-body">
          <span class="si-top"><b>${it.name}</b><span class="rar-badge r-${it.rarity}">${r.name}</span></span>
          <span class="si-desc">${esc(it.desc)}</span>
          <span class="si-foot">${equipped ? '<span class="si-eq">✔ 장착 중</span>' : owned ? '<span class="si-ow">보유 · 눌러서 시착</span>' : `<span class="si-pr ${deal ? 'deal' : ''}">${price}🪙${deal ? `<s>${it.price}</s><i>-${deal.discount}%</i>` : ''}</span>`}</span>
        </span>
      </button>`;
    }).join('');

    const setChips = Object.values(SETS).map(set => {
      const count = set.items.filter(id => Object.values(previewEquip).includes(id)).length;
      const tier = count >= 5 ? 5 : count >= 3 ? 3 : 0;
      return `<div class="set-chip ${tier ? 'on' : ''}" style="--sc:${set.color}">
        <span class="sc-head">${set.icon} ${set.name} <b>${count}/${set.items.length}</b>${tier ? `<em>${tier === 5 ? '5세트 발동!' : '3세트 발동!'}</em>` : ''}</span>
        <span class="sc-desc">${tier === 5 ? set.desc5 : tier === 3 ? set.desc3 : `3개: ${set.desc3} · 5개: ${set.desc5}`}</span>
      </div>`;
    }).join('');

    // 시착 액션
    let actionHtml = '';
    if (previewItem) {
      const it = previewItem, r = RARITY[it.rarity];
      const owned = slot.owned[it.slot].includes(it.id);
      const equipped = slot.equip[it.slot] === it.id;
      const price = App.priceOf(it);
      const deal = deals.find(d => d.id === it.id);
      actionHtml = `
        <div class="da-item r-${it.rarity}"><span class="da-ic">${it.icon}</span><div><b>${it.name}</b> <span class="rar-badge r-${it.rarity}">${r.name}</span><small>${SLOT_INFO[it.slot].name} · ${esc(it.desc)}</small></div></div>
        <div class="da-btns">
          ${equipped ? `<span class="da-equipped">✔ 지금 장착 중이에요</span>`
        : owned ? `<button class="btn-primary" id="btnEquip" type="button">👕 이 장비 장착하기</button>`
          : `<button class="btn-primary ${slot.gold >= price ? '' : 'dis'}" id="btnBuy" type="button">🛒 ${price}🪙에 구매하고 장착${deal ? ` <small>(-${deal.discount}%)</small>` : ''}</button>`}
          <button class="btn-ghost" id="btnUnpreview" type="button">미리보기 해제</button>
        </div>`;
    } else {
      actionHtml = `<div class="da-empty">👈 아이템을 누르면 <b>내 캐릭터에게 바로 입혀 볼 수 있어요</b> (시착 미리보기)<br><small>오른쪽 목록에서 카테고리를 골라 보세요 · 장착한 모습은 전투·월드맵·결과 카드에도 그대로 나타나요</small></div>`;
    }

    const html = `
      <div class="shop-modal">
        <div class="shop-head">
          <div class="sh-title">🛒 <b>모험가 상점</b><span class="sh-sub">드레싱룸 시착 · 오늘의 특가 · 보물상자</span></div>
          <div class="sh-res"><span class="gold-chip">🪙 ${slot.gold}</span><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        </div>
        <div class="deal-strip"><span class="ds-label">🔥 오늘의 특가</span>${dealStrip}</div>
        <div class="shop-body">
          <section class="dressing">
            <div class="dress-stage">
              <div class="dress-pedestal"></div>
              <div class="dress-hero ${shopState.rotate ? 'spin' : ''}" id="dressHero">${App.heroArtForEquip(previewEquip, slot.cls)}</div>
              <div class="dress-nameplate"><b>${esc(slot.name)}</b><span class="dn-cls">${CLASSES[slot.cls].icon} ${CLASSES[slot.cls].name}</span><span class="dn-lv">Lv.${slot.level}</span><span class="dn-title">${esc(findItem('title', previewEquip.title).name)}</span></div>
              <button class="btn-mini btn-spin" id="btnSpin" type="button">🔄 회전 ${shopState.rotate ? 'ON' : 'OFF'}</button>
              ${previewItem ? `<span class="dress-try">시착 중: ${previewItem.name}</span>` : '<span class="dress-try idle">내 캐릭터</span>'}
            </div>
            <div class="dress-stats">
              <div class="ds-title">📊 능력치 ${previewItem ? '(시착 적용 후)' : '(현재 장착)'}</div>
              ${statRows.map(([label, key, fmt]) => statDeltaRow(label, s => s[key], fmt, baseStats, prevStats)).join('')}
            </div>
            <div class="dress-sets"><div class="ds-title">🧩 세트 효과</div>${setChips}</div>
            <div class="dress-actions" id="dressActions">${actionHtml}</div>
          </section>
          <section class="shop-list">
            <nav class="shop-tabs">${tabsHtml}</nav>
            ${shopState.lastChest ? `<div class="chest-result r-${shopState.lastChest.rarity} ${shopState.lastChest.dup ? 'dup' : 'new'}">
              <span class="cres-ic">🎁</span>
              <div><b>${shopState.lastChest.dup ? '중복 아이템!' : '새 장비 획득!'}</b> ${shopState.lastChest.name} <span class="rar-badge r-${shopState.lastChest.rarity}">${RARITY[shopState.lastChest.rarity].name}</span>
              <small>${shopState.lastChest.dup ? `이미 가지고 있어서 ${shopState.lastChest.refund}🪙를 돌려받았어요` : '상점 목록에서 바로 장착할 수 있어요!'}</small></div>
            </div>` : ''}
            <div class="shop-grid">${gridHtml}</div>
            <div class="chest-row">
              <button class="btn-chest" id="btnChest" type="button">🎁 보물상자 뽑기 <b>${CHEST_COST}🪙</b><small>무작위 장비 1종! 중복이면 골드로 환급돼요</small></button>
            </div>
          </section>
        </div>
      </div>`;
    App.openModal(html, 'modal-shop');

    $$('.shop-tab').forEach(b => b.addEventListener('click', () => { Snd.play('click'); shopState.tab = b.dataset.tab; renderShop(); }));
    $$('.shop-item').forEach(b => b.addEventListener('click', () => { Snd.play('click'); shopState.previewId = b.dataset.item; renderShop(); }));
    $$('.deal-chip').forEach(c => c.addEventListener('click', () => { Snd.play('click'); shopState.tab = c.dataset.tabJump; shopState.previewId = c.dataset.preview; renderShop(); }));
    const spin = $('#btnSpin'); if (spin) spin.addEventListener('click', () => { Snd.play('click'); shopState.rotate = !shopState.rotate; renderShop(); });
    const un = $('#btnUnpreview'); if (un) un.addEventListener('click', () => { shopState.previewId = null; renderShop(); });
    const eq = $('#btnEquip'); if (eq) eq.addEventListener('click', () => {
      const it = previewItem; slot.equip[it.slot] = it.id; App.save(); Snd.play('correct');
      App.toast(`👕 <b>${it.name}</b> 장착 완료! 외형과 능력치에 바로 반영됐어요.`, 'good'); shopState.previewId = null; renderShop();
    });
    const buy = $('#btnBuy'); if (buy) buy.addEventListener('click', () => {
      const it = previewItem; const price = App.priceOf(it);
      if (slot.gold < price) { Snd.play('wrong'); App.toast(`골드가 부족해요! ${price}🪙 필요 (보유 ${slot.gold}🪙)`, 'bad'); return; }
      slot.gold -= price; slot.owned[it.slot].push(it.id); slot.equip[it.slot] = it.id; App.save(); Snd.play('levelup');
      const c = $('#dressHero'); if (c) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 30, colors: ['#fde047', '#f472b6', '#38bdf8', '#4ade80'], speed: 7 }); }
      App.toast(`🛒 <b>${it.name}</b> 구매 & 장착 완료!`, 'good'); shopState.previewId = null; renderShop();
    });
    const chest = $('#btnChest'); if (chest) chest.addEventListener('click', () => App.openChest());
    App.renderHud();
  }

  App.openChest = function () {
    const slot = App.activeSlot();
    if (slot.gold < CHEST_COST) { Snd.play('wrong'); App.toast(`골드가 부족해요! 보물상자는 ${CHEST_COST}🪙 (보유 ${slot.gold}🪙)`, 'bad'); return; }
    slot.gold -= CHEST_COST;
    const pool = ALL_SHOP_ITEMS.filter(it => it.price > 0);
    const byR = { common: [], rare: [], epic: [], legend: [] };
    pool.forEach(it => byR[it.rarity].push(it));
    const total = Object.values(CHEST_WEIGHTS).reduce((a, b) => a + b, 0);
    let roll = Math.random() * total, rarity = 'common';
    for (const k of ['common', 'rare', 'epic', 'legend']) { if (roll < CHEST_WEIGHTS[k]) { rarity = k; break; } roll -= CHEST_WEIGHTS[k]; }
    const arr = byR[rarity];
    const it = arr[Math.floor(Math.random() * arr.length)];
    const owned = slot.owned[it.slot].includes(it.id);
    let refund = 0;
    if (owned) { refund = it.price; slot.gold += refund; }
    else slot.owned[it.slot].push(it.id);
    App.checkBadges(slot);
    App.save();
    shopState.lastChest = { name: it.name, icon: it.icon, rarity: it.rarity, dup: owned, refund };
    shopState.tab = it.slot; shopState.previewId = owned ? null : it.id;
    Snd.play(owned ? 'coin' : 'victory');
    FX.confetti(50);
    if (!owned) { FX.burst(window.innerWidth / 2, window.innerHeight / 2, { count: 36, colors: ['#fde047', '#c084fc', '#38bdf8', '#fb7185'], speed: 9 }); }
    renderShop();
    const el = $('.chest-result'); if (el) el.scrollIntoView({ block: 'nearest' });
  };

  /* ============================================================ 배지 도감 */
  App.openBadgeModal = function () {
    const slot = App.activeSlot();
    const owned = slot.badges;
    const html = `
      <div class="badge-modal">
        <div class="mm-head"><h3>🏆 배지 도감 <small>${esc(slot.name)} · ${owned.length}/${BADGES.length} 획득</small></h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        <div class="badge-grid">
          ${BADGES.map(b => `<div class="badge-card ${owned.includes(b.id) ? 'on' : 'off'}" data-badge="${b.id}">
            <span class="bc-ic">${owned.includes(b.id) ? b.icon : '🔒'}</span>
            <div><b>${b.name}</b><small>${esc(b.desc)}</small></div>
          </div>`).join('')}
        </div>
      </div>`;
    App.openModal(html, 'modal-badges');
  };

  /* ============================================================ 약점 노트 */
  App.openWeakModal = function () {
    const slot = App.activeSlot();
    const notes = App.weakList(slot);
    const html = `
      <div class="weak-modal">
        <div class="mm-head"><h3>📒 약점 노트 <small>${esc(slot.name)} · ${notes.length}문제</small></h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        ${notes.length ? `
          <div class="weak-actions"><button class="btn-primary" id="btnWeakGo" type="button">🕯️ 약점 복습 던전 도전 (${Math.min(notes.length, 6)}문제)</button></div>
          <div class="weak-list">
            ${notes.map(n => {
      const u = UNIT_MAP[n.unit];
      return `<div class="weak-item"><div class="wi-head">${u ? u.icon + ' ' + esc(u.name) : '혼합'} <span class="wi-count">${n.count}번 틀림</span></div>
                <div class="wi-text">${esc(n.text)}</div>
                <div class="wi-ans">정답: <b>${esc(n.type === 'choice' ? n.choices[n.answer] : n.answerText)}</b></div>
                <div class="wi-ex">${esc(n.explain)}</div></div>`;
    }).join('')}
          </div>`
        : `<div class="weak-empty">🎉 아직 약점 노트가 비어 있어요!<br><small>전투에서 틀린 문제는 여기에 자동으로 저장되고, 다시 맞히면 지워져요.</small></div>`}
      </div>`;
    App.openModal(html, 'modal-weak');
    const go = $('#btnWeakGo'); if (go) go.addEventListener('click', () => { App.closeModal(); App.openPreBattle('d3-3'); });
  };

  /* ============================================================ 오늘 요약 */
  App.openTodayModal = function () {
    App.ensureToday();
    const st = App.state;
    const slot = App.activeSlot();
    const quests = App.DAILY_QUESTS.map(q => {
      const cur = Math.min(q.need, q.cur(slot) || 0), done = cur >= q.need, claimed = (slot.today.questsClaimed || []).includes(q.id);
      return `<div class="quest-row ${done ? 'done' : ''}">
        <span class="qr-ic">${claimed ? '✅' : done ? '🎁' : '⬜'}</span>
        <div class="qr-body"><b>${q.name}</b><div class="qr-bar"><i style="width:${Math.round(cur / q.need * 100)}%"></i></div><small>${cur}/${q.need} · 보상 ${q.reward}🪙</small></div>
        ${claimed ? '<span class="qr-claimed">받음</span>' : done ? `<button class="btn-primary btn-sm" data-quest="${q.id}" type="button">보상 받기</button>` : ''}
      </div>`;
    }).join('');
    const slotBlocks = st.slots.map((sl, i) => {
      const runs = (sl.today.runs || []).slice().reverse();
      return `<div class="today-slot ${i === st.activeSlot ? 'on' : ''}">
        <div class="ts-head"><span class="ts-av">${App.heroArt(sl)}</span><b>${esc(sl.name)}</b><small>${CLASSES[sl.cls].icon} Lv.${sl.level} · 오늘 ${runs.length}판 · 맞힌 문제 ${sl.today.correct || 0}개</small></div>
        ${runs.length ? `<div class="ts-runs">${runs.slice(0, 8).map(r => {
      const t = new Date(r.ts); const hh = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
      return `<div class="ts-run ${r.cleared ? '' : 'fail'}"><span class="tr-time">${hh}</span><span class="tr-name">${esc(r.stageName)}</span><span class="tr-stars">${r.cleared ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '도전'}</span><span class="tr-acc">${r.firstCorrect}/${r.answered} (${r.acc}%)</span><span class="tr-gain">+${r.xp}XP · +${r.gold}🪙</span>${r.mode === 'relay' ? '<span class="tr-mode">3인</span>' : ''}</div>`;
    }).join('')}</div>` : '<div class="ts-empty">아직 오늘의 기록이 없어요</div>'}
      </div>`;
    }).join('');
    const html = `
      <div class="today-modal">
        <div class="mm-head"><h3>📋 오늘의 활동 요약 <small>${App.todayStr()}</small></h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        <div class="today-quests"><div class="ds-title">🎯 ${esc(slot.name)}의 오늘의 미션</div>${quests}</div>
        <div class="today-slots">${slotBlocks}</div>
      </div>`;
    App.openModal(html, 'modal-today');
    $$('.today-modal [data-quest]').forEach(b => b.addEventListener('click', () => {
      const q = App.DAILY_QUESTS.find(x => x.id === b.dataset.quest);
      if (!q) return;
      slot.today.questsClaimed = slot.today.questsClaimed || [];
      if (slot.today.questsClaimed.includes(q.id)) return;
      slot.today.questsClaimed.push(q.id); App.awardSlot(slot, 0, q.reward); App.save(); Snd.play('coin');
      App.toast(`🎁 미션 완료! +${q.reward}🪙`, 'good'); App.openTodayModal(); App.renderHud();
    }));
  };

  /* ============================================================ QR 모달 */
  App.openQrModal = function () {
    const url = location.href.split('#')[0];
    let qrSvg = '';
    try { qrSvg = window.QR.toSvg(url, { ecl: 'M', dark: '#1e1b4b' }); } catch (e) { qrSvg = '<div>QR 생성 실패</div>'; }
    const html = `
      <div class="qr-modal">
        <div class="mm-head"><h3>📱 선생님용 QR 코드</h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        <div class="qr-box" id="qrBox">${qrSvg}</div>
        <p class="qr-guide">학생들이 태블릿·아이폰으로 이 QR을 찍으면 <b>로그인 없이 바로</b> 수학 원정대에 입장해요!</p>
        <div class="qr-url"><input id="qrUrl" type="text" readonly value="${esc(url)}"><button class="btn-primary" id="btnCopyUrl" type="button">URL 복사</button></div>
        <p class="qr-tip">💡 화면 맨 아래「오늘의 활동 요약」과 「약점 노트」로 학생별 학습 상황을 바로 확인할 수 있어요.</p>
      </div>`;
    App.openModal(html, 'modal-qr');
    const cp = $('#btnCopyUrl'); if (cp) cp.addEventListener('click', () => {
      const inp = $('#qrUrl'); inp.select(); inp.setSelectionRange(0, 9999);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => App.toast('📋 URL을 복사했어요!', 'good')).catch(() => { });
      App.toast(ok || navigator.clipboard ? '📋 URL을 복사했어요!' : 'URL을 길게 눌러 복사해 주세요');
    });
  };

  /* ============================================================ 수료의 전당 */
  App.openHallModal = function () {
    const st = App.state, slot = App.activeSlot();
    const checks = [['u16-3', '1학기 탐험섬 보스 · 수열 히드라'], ['u26-3', '2학기 도전섬 보스 · 거울 마법사'], ['d3-4', '불꽃 드래곤'], ['d3-5', '서리 드래곤'], ['d3-6', '최종 마왕']];
    const done = checks.filter(c => slot.stages[c[0]] && slot.stages[c[0]].cleared).length;
    const master = done === checks.length;
    const byDay = [1, 2, 3].map(d => {
      const list = stagesOfDay(d);
      const cl = list.filter(x => slot.stages[x.id] && slot.stages[x.id].cleared).length;
      const stars = App.dayStars(slot, d), tot = list.length * 3;
      return `<div class="hall-day"><span>${DAYS[d - 1].icon} ${DAYS[d - 1].weekday} · ${DAYS[d - 1].name}</span><b>${cl}/${list.length} 클리어</b><small>⭐ ${stars}/${tot}</small></div>`;
    }).join('');
    const slotSummary = st.slots.map((sl, i) => `<div class="hall-slot ${i === st.activeSlot ? 'on' : ''}"><span class="hs-av">${App.heroArt(sl)}</span><div><b>${esc(sl.name)}</b><small>Lv.${sl.level} · ${CLASSES[sl.cls].name} · 클리어 ${App.clearedCount(sl)} · 배지 ${sl.badges.length} · ⭐ ${App.totalStars(sl)}</small></div></div>`).join('');
    const html = `
      <div class="hall-modal">
        <div class="mm-head"><h3>🏆 3일 수료 배지 & 결과 카드</h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
        <div class="hall-hero ${master ? 'master' : ''}">
          <div class="hall-medal">${master ? '👹' : '🏅'}</div>
          <div class="hall-title">
            <b>${master ? '수학 원정대 마스터 — 3일 수료!' : `최종 마왕의 성 정복까지 ${checks.length - done}개 남았어요!`}</b>
            <small>${master ? `${esc(slot.name)}이(가) 수·목·월 3일 동안 12단원 42스테이지를 모두 정복했어요!` : '1·2학기 보스와 드래곤, 최종 마왕을 물리치면 3일 수료 배지가 반짝여요.'}</small>
          </div>
        </div>
        <div class="hall-days">${byDay}</div>
        <div class="hall-checks">${checks.map(c => `<div class="hc-row ${slot.stages[c[0]] && slot.stages[c[0]].cleared ? 'done' : ''}"><span>${slot.stages[c[0]] && slot.stages[c[0]].cleared ? '✅' : '⬜'}</span>${c[1]}</div>`).join('')}</div>
        <div class="hall-slots"><div class="ds-title">👥 세 친구의 원정 기록</div>${slotSummary}</div>
        <div class="hall-badges"><div class="ds-title">🏅 ${esc(slot.name)}의 배지 ${slot.badges.length}/${BADGES.length}</div>
          <div class="hb-list">${BADGES.map(b => `<span class="hb ${slot.badges.includes(b.id) ? 'on' : 'off'}" title="${esc(b.desc)}">${slot.badges.includes(b.id) ? b.icon + ' ' + b.name : '🔒 ' + b.name}</span>`).join('')}</div>
        </div>
      </div>`;
    App.openModal(html, 'modal-hall');
    if (master) { FX.confetti(60); Snd.play('victory'); }
  };

  /* ============================================================ 프로필(이름·난이도) */
  App.openProfileModal = function (slotIdx) {
    const slot = App.state.slots[slotIdx];
    let pendingName = null;
    const build = () => {
      const d = DIFFS[slot.diff || 'all'];
      const nameVal = pendingName !== null ? pendingName : slot.name;
      const html = `
        <div class="profile-modal">
          <div class="mm-head"><h3>👤 ${slotIdx + 1}번 탐험가 설정</h3><button class="btn-ghost btn-close-x" data-x="1" type="button">닫기 ✕</button></div>
          <div class="pf-row"><label for="pfName">이름 (닉네임)</label><input id="pfName" type="text" maxlength="10" value="${esc(nameVal)}" placeholder="예: 1번 탐험가"></div>
          <div class="pf-row"><label>난이도</label>
            <div class="pf-diffs">${DIFF_KEYS.map(k => `<button class="pf-diff ${(slot.diff || 'all') === k ? 'on' : ''}" data-pfdiff="${k}" type="button" style="--dc:${DIFFS[k].color}"><b>${DIFFS[k].icon} ${DIFFS[k].name}</b><small>${DIFFS[k].id === 'all' ? '스테이지 순서대로' : DIFFS[k].bonusText}</small></button>`).join('')}</div>
            <p class="pf-desc">${d.desc}${d.xpMul > 1 ? ` · XP·골드 보상 ×${d.xpMul}` : ''}</p>
          </div>
          <div class="pf-actions"><button class="btn-primary" id="pfSave" type="button">저장하기</button></div>
        </div>`;
      App.openModal(html, 'modal-profile');
      const nameInput = $('#pfName'); if (nameInput) nameInput.addEventListener('input', () => { pendingName = nameInput.value; });
      $$('.profile-modal [data-pfdiff]').forEach(b => b.addEventListener('click', () => { Snd.play('click'); const cur = $('#pfName'); if (cur) pendingName = cur.value; slot.diff = b.dataset.pfdiff; App.save(); build(); }));
      const save = $('#pfSave'); if (save) save.addEventListener('click', () => {
        const v = $('#pfName').value.trim(); if (v) slot.name = v.slice(0, 10);
        App.save(); App.closeModal(); Snd.play('click'); App.renderStart(); App.toast('💾 프로필을 저장했어요!', 'good');
      });
    };
    build();
  };

  /* ============================================================ 전투 준비(난이도 선택) */
  App.openPreBattle = function (stageId) {
    const stage = STAGE_MAP[stageId]; if (!stage) return;
    const st = App.state, slot = App.activeSlot();
    const build = () => {
      const dId = slot.diff || 'all', dd = DIFFS[dId];
      const relay = st.mode === 'relay';
      const day = DAYS.find(x => x.day === stage.day);
      const t = stage.kind === 'unit' && TIER_LABEL[stage.idx] ? TIER_LABEL[stage.idx] : null;
      const weakN = App.weakList(slot).length;
      const bonus = (dd.xpMul > 1 ? Math.round((dd.xpMul - 1) * 100) : 0);
      const html = `
        <div class="prebattle ${stage.boss ? 'boss' : ''}">
          <div class="pb-head"><span class="pb-day">${day.icon} ${day.weekday} · ${day.name} · ${esc(stage.tierName)}</span><h3>${esc(stage.name)}</h3></div>
          <div class="pb-body">
            <div class="pb-art ${stage.boss ? 'boss' : ''}">${Art.monster(stage.enemy)}</div>
            <div class="pb-info">
              <div class="pb-chips">${t ? `<span class="sn-diff" style="--dc:${t.color}">${t.icon} ${t.name}</span>` : `<span class="sn-diff mixed" style="--dc:#8b5cf6">🎲 ${esc(stage.role || '')}</span>`}<span class="pb-role">${esc(stage.role || '')}</span></div>
              <p>${esc(stage.desc || '')}</p>
              <ul>
                <li>📝 문제 <b>${stage.qCount}개</b></li>
                <li>💥 몬스터 공격력 <b>${stage.enemyAtk}</b></li>
                <li>🎁 기본 보상 XP <b>${stage.xp}+</b> · 골드 <b>${stage.gold}+</b></li>
                ${stage.kind === 'weak' ? `<li>📒 내 약점 노트 <b>${weakN}문제</b> + 부족분 보충</li>` : ''}
              </ul>
            </div>
          </div>
          <div class="pb-sec"><div class="pb-sec-title">난이도 선택 <small>학생 3명 수준에 맞게 골라 주세요</small></div>
            <div class="pb-diffs">${DIFF_KEYS.map(k => `<button class="pf-diff ${dId === k ? 'on' : ''}" data-pbdiff="${k}" type="button" style="--dc:${DIFFS[k].color}"><b>${DIFFS[k].icon} ${DIFFS[k].name}</b><small>${DIFFS[k].id === 'all' ? '스테이지 순서대로' : DIFFS[k].bonusText}</small></button>`).join('')}</div>
            <div class="pb-diff-desc"><span class="pdd-badge" style="--dc:${dd.color}">${dd.icon} ${dd.name}</span> ${dd.id === 'all' ? '스테이지에 정해진 난이도(쉬움→보통→어려움) 그대로 출제돼요.' : dd.desc + (bonus ? ` · <b>XP·골드 보상 +${bonus}%</b>` : '')}</div>
          </div>
          <div class="pb-sec"><div class="pb-sec-title">플레이 모드</div>
            <div class="pb-modes">
              <button class="pf-diff ${!relay ? 'on' : ''}" data-pbmode="solo" type="button" style="--dc:#64748b"><b>🧍 개인 모드</b><small>${esc(slot.name)} 혼자 도전</small></button>
              <button class="pf-diff ${relay ? 'on' : ''}" data-pbmode="relay" type="button" style="--dc:#10b981"><b>🤝 3인 파티 릴레이</b><small>세 명이 차례로 협동 전투!</small></button>
            </div>
          </div>
          <div class="pb-actions"><button class="btn-ghost" data-x="1" type="button">취소</button><button class="btn-primary btn-big" id="pbStart" type="button">⚔️ 전투 시작!</button></div>
        </div>`;
      App.openModal(html, 'modal-prebattle');
      $$('.prebattle [data-pbdiff]').forEach(b => b.addEventListener('click', () => { Snd.play('click'); slot.diff = b.dataset.pbdiff; App.save(); build(); App.renderMap(); }));
      $$('.prebattle [data-pbmode]').forEach(b => b.addEventListener('click', () => { Snd.play('click'); st.mode = b.dataset.pbmode; App.save(); build(); App.renderMap(); }));
      const go = $('#pbStart'); if (go) go.addEventListener('click', () => { Snd.play('click'); App.closeModal(); App.startStage(stage.id); });
    };
    build();
  };

  /* ============================================================ 결과 카드 */
  App.closeResult = function () { $('#resultRoot').innerHTML = ''; document.body.classList.remove('modal-open'); };

  function nextStageOf(stage) {
    const list = stagesOfDay(stage.day);
    const i = list.findIndex(s => s.id === stage.id);
    if (i >= 0 && i + 1 < list.length) return list[i + 1];
    return null;
  }

  App.showResult = function (r) {
    const st = App.state, stage = r.stage, day = DAYS.find(x => x.day === stage.day);
    const next = r.victory ? nextStageOf(stage) : null;
    const dd = r.diffDef || DIFFS.all;
    const bonus = dd.xpMul > 1 ? Math.round((dd.xpMul - 1) * 100) : 0;
    const tierRows = [1, 2, 3].map(t => {
      const s = (r.tierStats && r.tierStats[t]) || { c: 0, a: 0 };
      const pct = s.a ? Math.round(s.c / s.a * 100) : null;
      const tl = TIER_LABEL[t];
      const width = s.a ? Math.round(s.c / s.a * 100) : 0;
      return `<div class="rc-tier-row ${s.a ? 'played' : 'empty'}" style="--dc:${tl.color}">
        <span class="rt-label">${tl.icon} ${tl.name}</span>
        <div class="rt-bar"><i style="width:${width}%"></i></div>
        <span class="rt-num">${s.a ? `${s.c}/${s.a} · ${pct}%` : '—'}</span>
      </div>`;
    }).join('');
    const levelHtml = r.levels && r.levels.length ? `<div class="rc-levels">🎉 ${r.levels.map(l => `<b>${esc(l.name)}</b> Lv.${l.from} → <b>Lv.${l.to}</b> 레벨 업!`).join(' · ')}</div>` : '';
    const badgeHtml = r.newBadges && r.newBadges.length ? `<div class="rc-badges"><div class="ds-title">🏅 새로 얻은 배지</div><div class="rc-badge-list">${r.newBadges.map(b => { const bd = BADGES.find(x => x.id === b.id); return `<span class="rc-badge">${bd ? bd.icon : '🏅'} ${bd ? bd.name : b.id}<small>${esc(b.name)}</small></span>`; }).join('')}</div></div>` : '';
    const demonNew = r.newBadges && r.newBadges.some(b => b.id === 'demon_king');
    const weakHtml = r.weakUnits && r.weakUnits.length ? `<div class="rc-weak"><div class="ds-title">📒 이번 전투 약점 단원</div><div class="rc-weak-list">${r.weakUnits.map(w => `<span class="rc-weak-chip">${esc(w.name)} <b>${w.count}번</b> · 복습 추천!</span>`).join('')}</div></div>` : '';
    const playersHtml = r.results.map(p => {
      const sl = st.slots[p.slotIdx];
      return `<div class="rc-player ${p.firstTry === p.answered && p.answered > 0 ? 'perfect' : ''}">
        <div class="rcp-art">${App.heroArt(sl)}</div>
        <div class="rcp-info"><b>${esc(p.name)}</b><small>${CLASSES[p.cls].icon} ${CLASSES[p.cls].name} · Lv.${p.level || sl.level}</small>
          <div class="rcp-nums"><span>정답 <b>${p.firstTry}</b>/${p.answered}</span><span>💥 데미지 ${p.damage}</span></div></div>
      </div>`;
    }).join('');

    const html = `
      <div class="result-back" id="resultOverlay">
        <div class="result-card ${r.victory ? 'win' : 'lose'} ${r.perfect ? 'perfect' : ''}">
          <div class="rc-burst">${r.victory ? (r.perfect ? '💎' : '🏆') : '💫'}</div>
          <div class="rc-ribbon">${r.victory ? (r.perfect ? 'PERFECT VICTORY!' : 'VICTORY!') : '아쉬운 패배...'}</div>
          <div class="rc-sub2">오늘의 활동 요약 카드</div>
          <div class="rc-stage">${day.icon} ${day.weekday} · ${day.name} — <b>${esc(stage.tierName)} · ${esc(stage.name)}</b></div>
          ${r.victory ? `<div class="rc-stars">${App.starsHtml(r.stars)}</div>` : ''}
          <div class="rc-diff"><span class="btt-diff" style="--dc:${dd.color}">${dd.id === 'all' ? '🎯 전체 모드 (자연 진행)' : `${dd.icon} ${dd.name} 모드${bonus ? ` · 보상 +${bonus}%` : ''}`}</span>${r.relay ? '<span class="btt-diff party">🤝 3인 파티 릴레이</span>' : ''}</div>
          <div class="rc-stats">
            <div><b>${r.firstCorrect} / ${r.answered}</b><span>첫 도전 정답</span></div>
            <div><b>${r.acc}%</b><span>정답률</span></div>
            <div><b>🔥 ${r.maxCombo}</b><span>최대 콤보</span></div>
            <div><b>+${r.xpGain}</b><span>XP</span></div>
            <div><b>+${r.goldGain}</b><span>골드${r.chest ? ` (보물 +${r.chest})` : ''}</span></div>
          </div>
          <div class="rc-tier"><div class="ds-title">📊 난이도별 정답률</div>${tierRows}</div>
          <div class="rc-players">${playersHtml}</div>
          ${levelHtml}${badgeHtml}${demonNew ? '<div class="rc-master">👹 최종 마왕 격파! <b>수학 원정대 마스터 · 3일 수료 배지</b> 획득!</div>' : ''}${weakHtml}
          ${r.victory ? '' : `<div class="rc-tip">💡 틀린 문제는 <b>약점 노트</b>에 저장됐어요. 약점 복습 던전에서 다시 풀고, 별을 모아 3일 수료 배지를 받아요!</div>`}
          <div class="rc-actions">
            ${next ? `<button class="btn-primary" id="rcNext" type="button">다음 스테이지 ▶ ${esc(next.name)}</button>` : ''}
            <button class="btn-ghost" id="rcRetry" type="button">🔁 다시 도전</button>
            <button class="btn-primary btn-map" id="rcMap" type="button">🗺️ 월드맵으로</button>
          </div>
        </div>
      </div>`;
    $('#resultRoot').innerHTML = html;
    document.body.classList.add('modal-open');
    st.day = stage.day;
    App.renderMap();
    const closeAnd = fn => () => { Snd.play('click'); App.closeResult(); App.battle = null; fn(); };
    const mapBtn = $('#rcMap'); if (mapBtn) mapBtn.addEventListener('click', closeAnd(() => { App.showScreen('map'); App.renderMap(); }));
    const retry = $('#rcRetry'); if (retry) retry.addEventListener('click', closeAnd(() => App.openPreBattle(stage.id)));
    const nx = $('#rcNext'); if (nx) nx.addEventListener('click', closeAnd(() => App.openPreBattle(next.id)));
  };
})();
