/* ==========================================================================
   game-data.js — 직업·상점·배지·3일 스테이지(43개) 정의
   ========================================================================== */
(function (global) {
  'use strict';
  const Q = global.M4Q;
  const UNITS = Q.UNITS;

  /* ---------------------------------------------------------------- 직업 */
  const CLASSES = {
    knight: {
      id: 'knight', name: '수호 기사', icon: '🛡️', tag: '단단한 방패 전사', price: 0,
      desc: '체력이 높고 실드로 파티를 지켜요. 받는 피해도 1 줄어요.',
      hp: 30, atk: 6, crit: 0.08, mpGain: 1.0, startShield: 1, dmgReduce: 1,
      skill: { name: '성스러운 심판', desc: '다음 정답 공격 2.2배! HP 8 회복 + 실드 1', mult: 2.2, heal: 8, shield: 1 },
      passive: '전투 시작 실드 +1 · 받는 피해 -1'
    },
    mage: {
      id: 'mage', name: '별빛 마법사', icon: '🔮', tag: '강력한 별똥별 마법사', price: 0,
      desc: 'MP가 30% 빨리 차서 필살기를 자주 쓸 수 있어요.',
      hp: 22, atk: 8, crit: 0.10, mpGain: 1.3, startShield: 0, dmgReduce: 0,
      skill: { name: '별똥별 폭격', desc: '다음 정답 공격 3.0배!', mult: 3.0, heal: 0, shield: 0 },
      passive: 'MP 충전 30% 증가'
    },
    archer: {
      id: 'archer', name: '바람 궁수', icon: '🏹', tag: '빠른 연속 화살 사수', price: 0,
      desc: '크리티컬 확률이 아주 높아 콤보 크리티컬이 잘 터져요.',
      hp: 26, atk: 7, crit: 0.25, mpGain: 1.0, startShield: 0, dmgReduce: 0,
      skill: { name: '천 개의 화살', desc: '다음 정답 공격 2.8배!', mult: 2.8, heal: 0, shield: 0 },
      passive: '크리티컬 확률 +15%'
    },
    dragonknight: {
      id: 'dragonknight', name: '용기사', icon: '🐉', tag: '[해금] 용의 힘을 품은 창기사', price: 400,
      desc: '공격력이 높고 필살기가 강해요. 필살기 사용 시 HP도 회복!',
      hp: 28, atk: 8, crit: 0.12, mpGain: 1.05, startShield: 0, dmgReduce: 0,
      skill: { name: '용의 창', desc: '다음 정답 공격 2.6배! HP 4 회복', mult: 2.6, heal: 4, shield: 0 },
      passive: '높은 공격력 · 필살기 HP 회복'
    },
    sage: {
      id: 'sage', name: '별의 현자', icon: '📚', tag: '[해금] 우주의 지식을 담은 현자', price: 500,
      desc: 'MP 충전이 가장 빠르고 마법 공격력이 최고예요.',
      hp: 24, atk: 9, crit: 0.12, mpGain: 1.4, startShield: 0, dmgReduce: 0,
      skill: { name: '은하의 심판', desc: '다음 정답 공격 3.2배! 실드 1', mult: 3.2, heal: 0, shield: 1 },
      passive: 'MP 충전 40% 증가 · 필살기 시 실드 +1'
    }
  };
  const FREE_CLASSES = ['knight', 'mage', 'archer'];

  /* ---------------------------------------------------------------- 희귀도 */
  const RARITY = {
    common: { id: 'common', name: '일반', color: '#94a3b8', glow: 'rgba(148,163,184,.45)', order: 0 },
    rare: { id: 'rare', name: '희귀', color: '#3b82f6', glow: 'rgba(59,130,246,.55)', order: 1 },
    epic: { id: 'epic', name: '영웅', color: '#a855f7', glow: 'rgba(168,85,247,.6)', order: 2 },
    legend: { id: 'legend', name: '전설', color: '#f59e0b', glow: 'rgba(245,158,11,.75)', order: 3 }
  };

  /* ---------------------------------------------------------------- 상점 */
  const SHOP = {
    weapon: [
      { id: 'w0', name: '나무 검', icon: '🗡️', price: 0, rarity: 'common', atk: 0, art: 'wood', desc: '초보 모험가의 기본 무기' },
      { id: 'w1', name: '강철 검', icon: '⚔️', price: 80, rarity: 'common', atk: 2, art: 'steel', desc: '공격력 +2' },
      { id: 'w2', name: '마법 지팡이', icon: '🪄', price: 130, rarity: 'rare', atk: 3, mp: 0.10, art: 'staff', desc: '공격력 +3 · MP 충전 +10%' },
      { id: 'w3', name: '바람의 활', icon: '🏹', price: 130, rarity: 'rare', atk: 2, crit: 0.05, art: 'bow', desc: '공격력 +2 · 크리티컬 +5%' },
      { id: 'w4', name: '성기사의 창', icon: '🔱', price: 220, rarity: 'epic', atk: 4, crit: 0.03, art: 'spear', desc: '공격력 +4 · 크리티컬 +3%' },
      { id: 'w5', name: '용의 이빨 대검', icon: '🐲', price: 360, rarity: 'epic', atk: 6, crit: 0.05, art: 'greatsword', desc: '공격력 +6 · 크리티컬 +5%' },
      { id: 'w6', name: '별빛 홀', icon: '🌟', price: 480, rarity: 'legend', atk: 7, mp: 0.20, art: 'starstaff', desc: '공격력 +7 · MP 충전 +20%' },
      { id: 'w7', name: '전설의 황금 검', icon: '✨', price: 650, rarity: 'legend', atk: 10, crit: 0.08, art: 'goldsword', desc: '공격력 +10 · 크리티컬 +8%' }
    ],
    offhand: [
      { id: 'o0', name: '없음', icon: '➖', price: 0, rarity: 'common', art: 'none', desc: '보조장비 없음' },
      { id: 'o1', name: '나무 방패', icon: '🪵', price: 50, rarity: 'common', hp: 4, art: 'woodshield', desc: '최대 HP +4' },
      { id: 'o2', name: '강철 방패', icon: '🛡️', price: 110, rarity: 'rare', hp: 8, shield: 1, art: 'steelshield', desc: '최대 HP +8 · 전투 시작 실드 +1' },
      { id: 'o3', name: '별빛 방패', icon: '💠', price: 240, rarity: 'epic', hp: 10, mp: 0.15, art: 'starshield', desc: '최대 HP +10 · MP 충전 +15%' },
      { id: 'o4', name: '마도서', icon: '📖', price: 150, rarity: 'rare', atk: 1, mp: 0.15, art: 'book', desc: '공격력 +1 · MP 충전 +15%' },
      { id: 'o5', name: '용의 비늘 방패', icon: '🐉', price: 300, rarity: 'epic', hp: 14, shield: 1, art: 'dragonshield', desc: '최대 HP +14 · 전투 시작 실드 +1' }
    ],
    armor: [
      { id: 'a0', name: '초보 모험가 옷', icon: '👕', price: 0, rarity: 'common', hp: 0, art: 'tunic', desc: '기본 옷' },
      { id: 'a1', name: '가죽 갑옷', icon: '🦺', price: 70, rarity: 'common', hp: 6, art: 'leather', desc: '최대 HP +6' },
      { id: 'a2', name: '사슬 갑옷', icon: '⛓️', price: 150, rarity: 'rare', hp: 12, shield: 1, art: 'chain', desc: '최대 HP +12 · 전투 시작 실드 +1' },
      { id: 'a3', name: '마법 로브', icon: '🧙', price: 160, rarity: 'rare', hp: 10, mp: 0.10, art: 'robe', desc: '최대 HP +10 · MP 충전 +10%' },
      { id: 'a4', name: '용비늘 갑옷', icon: '🐲', price: 320, rarity: 'epic', hp: 20, shield: 1, art: 'dragon', desc: '최대 HP +20 · 전투 시작 실드 +1' },
      { id: 'a5', name: '왕실 예복', icon: '👑', price: 560, rarity: 'legend', hp: 24, atk: 2, gold: 0.20, art: 'royal', desc: '최대 HP +24 · 공격력 +2 · 골드 +20%' }
    ],
    head: [
      { id: 'h0', name: '기본 모습', icon: '🧑', price: 0, rarity: 'common', art: 'base', desc: '직업 기본 머리' },
      { id: 'h1', name: '초보 머리띠', icon: '🎗️', price: 40, rarity: 'common', crit: 0.02, art: 'bandana', desc: '크리티컬 +2%' },
      { id: 'h2', name: '철 투구', icon: '🪖', price: 90, rarity: 'common', hp: 6, art: 'helm', desc: '최대 HP +6' },
      { id: 'h3', name: '마법사 모자', icon: '🎩', price: 140, rarity: 'rare', mp: 0.10, art: 'wizhat', desc: 'MP 충전 +10%' },
      { id: 'h4', name: '사냥꾼의 깃모자', icon: '🪶', price: 140, rarity: 'rare', crit: 0.04, art: 'hood', desc: '크리티컬 +4%' },
      { id: 'h5', name: '용 뿔 투구', icon: '😈', price: 300, rarity: 'epic', atk: 2, hp: 8, art: 'hornhelm', desc: '공격력 +2 · 최대 HP +8' },
      { id: 'h6', name: '왕관', icon: '👑', price: 520, rarity: 'legend', atk: 2, crit: 0.05, gold: 0.15, art: 'crown', desc: '공격력 +2 · 크리티컬 +5% · 골드 +15%' }
    ],
    cape: [
      { id: 'c0', name: '없음', icon: '➖', price: 0, rarity: 'common', art: 'none', desc: '망토 없음' },
      { id: 'c1', name: '초보 망토', icon: '🧣', price: 45, rarity: 'common', hp: 4, art: 'basic', desc: '최대 HP +4' },
      { id: 'c2', name: '바람의 망토', icon: '🌬️', price: 120, rarity: 'rare', crit: 0.03, art: 'wind', desc: '크리티컬 +3%' },
      { id: 'c3', name: '별빛 오라', icon: '✨', price: 230, rarity: 'epic', mp: 0.15, hp: 6, art: 'staraura', desc: 'MP 충전 +15% · 최대 HP +6' },
      { id: 'c4', name: '불꽃 오라', icon: '🔥', price: 230, rarity: 'epic', atk: 2, crit: 0.02, art: 'fireaura', desc: '공격력 +2 · 크리티컬 +2%' },
      { id: 'c5', name: '용의 날개 망토', icon: '🦇', price: 500, rarity: 'legend', atk: 3, hp: 12, art: 'dragonwing', desc: '공격력 +3 · 최대 HP +12' }
    ],
    pet: [
      { id: 'p0', name: '없음', icon: '➖', price: 0, rarity: 'common', petType: 'none', desc: '펫 없음' },
      { id: 'p1', name: '아기 고양이', icon: '🐱', price: 90, rarity: 'common', xp: 0.10, petType: 'cat', desc: '경험치 획득 +10%' },
      { id: 'p2', name: '숲의 요정', icon: '🧚', price: 150, rarity: 'rare', shield: 1, petType: 'fairy', desc: '전투 시작 실드 +1' },
      { id: 'p3', name: '아기 용', icon: '🐥', price: 220, rarity: 'epic', atk: 2, petType: 'dragon', desc: '공격력 +2' },
      { id: 'p4', name: '별빛 유니콘', icon: '🦄', price: 260, rarity: 'epic', gold: 0.30, petType: 'unicorn', desc: '골드 획득 +30%' }
    ],
    title: [
      { id: 't0', name: '새내기 모험가', icon: '🌱', price: 0, rarity: 'common', desc: '기본 칭호' },
      { id: 't1', name: '숫자 사냥꾼', icon: '🔢', price: 60, rarity: 'common', desc: '큰 수를 사냥하는 칭호' },
      { id: 't2', name: '각도 명사수', icon: '📐', price: 80, rarity: 'rare', desc: '각도를 정확히 맞히는 칭호' },
      { id: 't3', name: '도형 장인', icon: '⬟', price: 100, rarity: 'rare', desc: '도형을 다루는 칭호' },
      { id: 't4', name: '수학 원정대 대장', icon: '👑', price: 260, rarity: 'legend', desc: '원정대 최고의 칭호' }
    ]
  };
  const SLOT_KEYS = ['weapon', 'offhand', 'armor', 'head', 'cape', 'pet', 'title'];
  const SLOT_INFO = {
    weapon: { name: '무기', icon: '⚔️', defaultId: 'w0' },
    offhand: { name: '방패·보조', icon: '🛡️', defaultId: 'o0' },
    armor: { name: '갑옷·의상', icon: '👕', defaultId: 'a0' },
    head: { name: '모자·투구', icon: '👑', defaultId: 'h0' },
    cape: { name: '망토·오라', icon: '✨', defaultId: 'c0' },
    pet: { name: '동행 펫', icon: '🐾', defaultId: 'p0' },
    title: { name: '칭호', icon: '🏷️', defaultId: 't0' }
  };
  const ALL_SHOP_ITEMS = [];
  SLOT_KEYS.forEach(k => SHOP[k].forEach(it => { it.slot = k; ALL_SHOP_ITEMS.push(it); }));
  function findItem(slot, id) {
    const arr = SHOP[slot] || [];
    return arr.find(x => x.id === id) || arr[0];
  }
  function findAnyItem(id) { return ALL_SHOP_ITEMS.find(x => x.id === id) || null; }

  /* ---------------------------------------------------------------- 세트 */
  const SETS = {
    forest: {
      id: 'forest', name: '숲의 세트', icon: '🌿', color: '#10b981',
      items: ['w3', 'o1', 'a1', 'h4', 'c2', 'p2'],
      bonus3: { crit: 0.05, gold: 0.10 }, bonus5: { atk: 3, hp: 10, gold: 0.20 },
      desc3: '크리티컬 +5% · 골드 +10%', desc5: '공격력 +3 · 최대 HP +10 · 골드 +20%'
    },
    star: {
      id: 'star', name: '별빛 세트', icon: '🌟', color: '#a855f7',
      items: ['w6', 'o3', 'a3', 'h3', 'c3'],
      bonus3: { atk: 2, hp: 12, crit: 0.03 }, bonus5: { atk: 4, hp: 20, crit: 0.06, mp: 0.20 },
      desc3: '공격력 +2 · 최대 HP +12 · 크리티컬 +3%', desc5: '공격력 +4 · 최대 HP +20 · 크리티컬 +6% · MP +20%'
    },
    dragon: {
      id: 'dragon', name: '용의 세트', icon: '🐲', color: '#ef4444',
      items: ['w5', 'o5', 'a4', 'h5', 'c5'],
      bonus3: { atk: 2, hp: 15 }, bonus5: { atk: 4, crit: 0.08, shield: 1 },
      desc3: '공격력 +2 · 최대 HP +15', desc5: '공격력 +4 · 크리티컬 +8% · 실드 +1'
    }
  };

  /* ------------------------------------------------- 오늘의 특가 / 보물상자 */
  const CHEST_COST = 80;
  function dealForDate(dayStr) {
    const pool = ALL_SHOP_ITEMS.filter(it => it.price > 0);
    let h = 7; for (let i = 0; i < dayStr.length; i++) h = (h * 31 + dayStr.charCodeAt(i)) >>> 0;
    const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; };
    const deals = [];
    let guard = 0;
    while (deals.length < 3 && guard++ < 200) {
      const it = pool[Math.floor(rnd() * pool.length)];
      if (deals.some(d => d.id === it.id)) continue;
      deals.push({ id: it.id, slot: it.slot, discount: 20 + Math.floor(rnd() * 16) });
    }
    return deals;
  }
  function dealPrice(item, deals) {
    const d = (deals || []).find(x => x.id === item.id);
    if (!d) return item.price;
    return Math.max(1, Math.round(item.price * (100 - d.discount) / 100 / 5) * 5);
  }
  const CHEST_WEIGHTS = { common: 42, rare: 30, epic: 20, legend: 8 };

  /* ---------------------------------------------------------------- 배지 */
  const BADGES = [
    { id: 'first_win', icon: '🌟', name: '첫 승리', desc: '첫 스테이지를 클리어했어요' },
    { id: 'stage_5', icon: '🗺️', name: '초보 모험가', desc: '스테이지 5개를 클리어' },
    { id: 'stage_15', icon: '⚔️', name: '숙련 모험가', desc: '스테이지 15개를 클리어' },
    { id: 'stage_30', icon: '🏆', name: '전설의 모험가', desc: '스테이지 30개를 클리어' },
    { id: 'perfect', icon: '💎', name: '퍼펙트!', desc: '한 번도 틀리지 않고 스테이지를 클리어' },
    { id: 'combo_5', icon: '🔥', name: '콤보 마스터', desc: '5콤보를 달성' },
    { id: 'combo_10', icon: '⚡', name: '번개 손가락', desc: '10콤보를 달성' },
    { id: 'unit_master', icon: '👑', name: '단원 정복자', desc: '한 단원의 3스테이지 모두 별 3개' },
    { id: 'day1_clear', icon: '🌿', name: '1학기 탐험왕', desc: '수열 히드라를 물리치고 1학기 탐험섬 정복' },
    { id: 'day2_clear', icon: '🌊', name: '2학기 도전왕', desc: '거울 마법사를 물리치고 2학기 도전섬 정복' },
    { id: 'dragon_slayer', icon: '🐲', name: '드래곤 슬레이어', desc: '불꽃·서리 드래곤을 모두 격파' },
    { id: 'demon_king', icon: '👹', name: '수학 원정대 마스터', desc: '최종 마왕을 물리치고 3일 수료!' },
    { id: 'party_hero', icon: '🤝', name: '협동 영웅', desc: '3인 파티 레이드에서 보스를 격파' },
    { id: 'rich', icon: '🪙', name: '부자 모험가', desc: '골드를 300 이상 모으기' },
    { id: 'collector', icon: '🎒', name: '장비 수집가', desc: '장비를 8종 이상 보유' },
    { id: 'scholar', icon: '📖', name: '백 문제 학자', desc: '누적 100문제를 맞혔어요' },
    { id: 'skill_master', icon: '✨', name: '필살기 달인', desc: '필살기로 승리했어요' },
    { id: 'weak_clear', icon: '🌙', name: '복습의 달인', desc: '약점 복습 던전을 클리어' }
  ];

  /* ------------------------------------------------------------ 난이도 3단계 */
  const DIFFS = {
    all: { id: 'all', name: '전체', icon: '🎯', color: '#64748b', tier: 0, xpMul: 1, goldMul: 1, bonusText: '스테이지 순서대로 쉬움→보통→어려움', desc: '스테이지에 정해진 난이도 그대로 자연스럽게 진행해요' },
    easy: { id: 'easy', name: '쉬움', icon: '⭐', color: '#10b981', tier: 1, xpMul: 1, goldMul: 1, bonusText: '기초 개념·한 단계 계산', desc: '개념 확인·한 단계 계산·직관적인 그림 읽기 — 기초가 약한 학생도 자신감 있게!' },
    normal: { id: 'normal', name: '보통', icon: '⭐⭐', color: '#3b82f6', tier: 2, xpMul: 1.1, goldMul: 1.1, bonusText: '보상 +10%', desc: '두 단계 계산·조건 해석·도형 성질 적용' },
    hard: { id: 'hard', name: '어려움', icon: '⭐⭐⭐', color: '#ef4444', tier: 3, xpMul: 1.3, goldMul: 1.3, bonusText: '보상 +30%', desc: '문장제·역산·복합 조건·그래프/도형 추론 — 도전하면 보상 보너스!' }
  };
  const DIFF_KEYS = ['all', 'easy', 'normal', 'hard'];
  const TIER_LABEL = { 1: { name: '쉬움', icon: '⭐', color: '#10b981' }, 2: { name: '보통', icon: '⭐⭐', color: '#3b82f6' }, 3: { name: '어려움', icon: '⭐⭐⭐', color: '#ef4444' } };

  /* ---------------------------------------------------------------- 3일 */
  const DAYS = [
    { day: 1, weekday: '수요일', name: '1학기 탐험섬', icon: '🏝️', theme: 'd1', accent: '#34d399',
      sub: '4학년 1학기 · 6개 단원 × 3스테이지 = 18스테이지',
      desc: '큰 수 · 각도 · 곱셈과 나눗셈 · 삼각형 · 막대그래프 · 관계와 규칙' },
    { day: 2, weekday: '목요일', name: '2학기 도전섬', icon: '🌋', theme: 'd2', accent: '#38bdf8',
      sub: '4학년 2학기 · 6개 단원 × 3스테이지 = 18스테이지',
      desc: '분수의 덧셈과 뺄셈 · 사각형 · 소수의 덧셈과 뺄셈 · 다각형 · 꺾은선그래프 · 평면도형의 이동' },
    { day: 3, weekday: '월요일', name: '최종 마왕의 성', icon: '🏰', theme: 'd3', accent: '#f472b6',
      sub: '전 단원 혼합 관문 · 약점 복습 던전 · 드래곤 러시 · 최종 마왕 3페이즈',
      desc: '12단원 핵심 혼합 관문 2개 · 약점 복습 던전 · 불꽃 드래곤 → 서리 드래곤 → 최종 마왕' }
  ];

  /* ------------------------------------------------------- 1·2일차 스테이지 */
  const STAGES = [];
  UNITS.forEach(u => {
    const mob = u.mob, boss = u.boss;
    STAGES.push({
      id: u.id + '-1', day: u.day, unit: u.id, idx: 1, kind: 'unit', tierName: '쉬움', role: '일반 몬스터', diff: 'easy',
      name: mob.name, desc: u.name + ' · 개념 확인과 한 단계 계산', enemy: mob, boss: false, elite: false,
      qFrom: 0, qCount: 5, gen: 0, enemyAtk: 3, xp: 16, gold: 20, tint: u.tint, icon: u.icon
    });
    STAGES.push({
      id: u.id + '-2', day: u.day, unit: u.id, idx: 2, kind: 'unit', tierName: '보통', role: '엘리트 몬스터', diff: 'normal',
      name: '엘리트 ' + mob.name, desc: u.name + ' · 두 단계 계산과 조건 해석', enemy: Object.assign({}, mob, { name: '엘리트 ' + mob.name, pal: boss.pal }), boss: false, elite: true,
      qFrom: 5, qCount: 5, gen: 0, enemyAtk: 4, xp: 22, gold: 26, tint: u.tint, icon: u.icon
    });
    STAGES.push({
      id: u.id + '-3', day: u.day, unit: u.id, idx: 3, kind: 'unit', tierName: '어려움', role: '단원 보스', diff: 'hard',
      name: boss.name, desc: u.name + ' · 문장제와 복합 추론', enemy: boss, boss: true, elite: false,
      qFrom: 10, qCount: 5, gen: 1, enemyAtk: 5, xp: 34, gold: 40, tint: u.tint, icon: u.icon
    });
  });

  /* ------------------------------------------------------- 3일차 스테이지 */
  const DAY3_STAGES = [
    { id: 'd3-1', day: 3, unit: null, idx: 1, kind: 'mixed', tierName: '혼합 관문 I', role: '쉬움~보통 혼합', diff: 'mixed', name: '혼돈의 회랑', desc: '12단원 핵심 혼합 관문',
      enemy: { name: '혼돈 기사', kind: 'knight', pal: 'crimson', motif: '?' }, boss: false, elite: true, qCount: 6, tierFilter: [1, 2], enemyAtk: 5, xp: 28, gold: 32, tint: '#6366f1', icon: '🌀' },
    { id: 'd3-2', day: 3, unit: null, idx: 2, kind: 'mixed', tierName: '혼합 관문 II', role: '보통~어려움 혼합', diff: 'mixed', name: '시험의 탑', desc: '고난도 혼합 관문',
      enemy: { name: '탑의 대마법사', kind: 'mage', pal: 'storm' }, boss: false, elite: true, qCount: 6, tierFilter: [2, 3], enemyAtk: 5, xp: 34, gold: 38, tint: '#8b5cf6', icon: '🗼' },
    { id: 'd3-3', day: 3, unit: null, idx: 3, kind: 'weak', tierName: '복습 던전', role: '약점 다시 풀기', diff: 'mixed', name: '기억의 동굴', desc: '틀린 문제와 약한 단원 다시 풀기',
      enemy: { name: '기억 잃은 유령', kind: 'ghost', pal: 'violet' }, boss: false, elite: false, qCount: 6, enemyAtk: 4, xp: 26, gold: 30, tint: '#06b6d4', icon: '🕯️' },
    { id: 'd3-4', day: 3, unit: null, idx: 4, kind: 'raid', tierName: '보스 레이드 1', role: '쉬움~어려움 혼합', diff: 'mixed', name: '불꽃 드래곤', desc: '드래곤 러시 1페이즈',
      enemy: { name: '불꽃 드래곤', kind: 'dragon', pal: 'fire' }, boss: true, elite: false, qCount: 8, tierFilter: [1, 2, 3], enemyAtk: 6, xp: 50, gold: 60, tint: '#f97316', icon: '🔥' },
    { id: 'd3-5', day: 3, unit: null, idx: 5, kind: 'raid', tierName: '보스 레이드 2', role: '보통~어려움 심화', diff: 'mixed', name: '서리 드래곤', desc: '드래곤 러시 2페이즈',
      enemy: { name: '서리 드래곤', kind: 'dragon', pal: 'ice' }, boss: true, elite: false, qCount: 8, tierFilter: [2, 3], enemyAtk: 6, xp: 60, gold: 70, tint: '#0ea5e9', icon: '❄️' },
    { id: 'd3-6', day: 3, unit: null, idx: 6, kind: 'raid', tierName: '최종 보스', role: '보통~어려움 심화', diff: 'mixed', name: '최종 마왕', desc: '마왕성 최종 결전 3페이즈',
      enemy: { name: '최종 마왕', kind: 'demon', pal: 'demon' }, boss: true, elite: false, qCount: 10, tierFilter: [2, 3], enemyAtk: 7, xp: 90, gold: 110, tint: '#a855f7', icon: '👑' }
  ];
  DAY3_STAGES.forEach(s => STAGES.push(s));

  const STAGE_MAP = {};
  STAGES.forEach(s => { STAGE_MAP[s.id] = s; });

  function stagesOfDay(day) { return STAGES.filter(s => s.day === day); }
  function chaptersOfDay(day) {
    return UNITS.filter(u => u.day === day).map(u => ({
      unit: u,
      stages: STAGES.filter(s => s.unit === u.id).sort((a, b) => a.idx - b.idx)
    }));
  }

  global.M4G = {
    CLASSES, FREE_CLASSES, SHOP, SLOT_KEYS, SLOT_INFO, ALL_SHOP_ITEMS, findItem, findAnyItem,
    RARITY, SETS, CHEST_COST, CHEST_WEIGHTS, dealForDate, dealPrice,
    DIFFS, DIFF_KEYS, TIER_LABEL,
    BADGES, DAYS, STAGES, STAGE_MAP, DAY3_STAGES, stagesOfDay, chaptersOfDay
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.M4G;
})(typeof window !== 'undefined' ? window : globalThis);
