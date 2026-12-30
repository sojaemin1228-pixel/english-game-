/* ==========================================================================
   gamedata.js — 4학년 수학 원정대: 브롤 아레나
   직업 · 마법 스킬 · 꾸미기 · 장비 · 바이옴 · 몬스터 · 보스 · 월드 좌표
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------- 희귀도 */
  const RARITY = {
    common: { id: 'common', name: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,.16)' },
    rare:   { id: 'rare',   name: '희귀', color: '#38bdf8', bg: 'rgba(56,189,248,.16)' },
    epic:   { id: 'epic',   name: '영웅', color: '#c084fc', bg: 'rgba(192,132,252,.16)' },
    legend: { id: 'legend', name: '전설', color: '#fbbf24', bg: 'rgba(251,191,36,.18)' },
    mythic: { id: 'mythic', name: '신화', color: '#ff5fa2', bg: 'rgba(255,95,162,.2)' }
  };

  /* ------------------------------------------------------------- 직업 3종 */
  const CLASSES = {
    knight: {
      id: 'knight', name: '수호 기사', icon: '🛡️', tag: '단단한 방패 전사',
      color: '#3b82f6', trim: '#93c5fd', cape: '#1d4ed8', hair: '#78350f',
      hp: 145, atk: 15, spd: 252, crit: 0.08, range: 94, atkCd: 0.40, ranged: false, proj: null,
      weapon: 'sword',
      desc: '체력이 높고 근접 회오리로 주변을 쓸어버려요.',
      skill: { id: 'spin', name: '성스러운 회오리', icon: '🌀' }
    },
    mage: {
      id: 'mage', name: '별빛 마법사', icon: '🔮', tag: '강력한 별빛 마법사',
      color: '#a855f7', trim: '#d8b4fe', cape: '#6d28d9', hair: '#f472b6',
      hp: 102, atk: 19, spd: 238, crit: 0.10, range: 330, atkCd: 0.46, ranged: true, proj: 'orb',
      weapon: 'staff',
      desc: '멀리서 별빛 구슬을 날리고 별빛 폭발로 주변을 태워요.',
      skill: { id: 'starburst', name: '별빛 폭발', icon: '🌟' }
    },
    archer: {
      id: 'archer', name: '바람 궁수', icon: '🏹', tag: '빠른 연속 화살 사수',
      color: '#22c55e', trim: '#86efac', cape: '#15803d', hair: '#b45309',
      hp: 114, atk: 14, spd: 276, crit: 0.24, range: 380, atkCd: 0.30, ranged: true, proj: 'arrow',
      weapon: 'bow',
      desc: '빠른 화살과 높은 크리티컬로 적을 몰아붙여요.',
      skill: { id: 'volley', name: '화살 세례', icon: '🏹' }
    }
  };
  const CLASS_KEYS = ['knight', 'mage', 'archer'];

  /* ------------------------------------------------------------- 마법 스킬 */
  const SKILLS = {
    /* 직업 고유 필살기 (무료 · Q 슬롯) */
    spin: {
      id: 'spin', name: '성스러운 회오리', icon: '🌀', cls: 'knight', free: true,
      mana: 28, cd: 5, mult: 3.2, radius: 150, color: '#93c5fd', fx: 'spin',
      desc: '주위 적을 크게 휘둘러 3.2배 공격!'
    },
    starburst: {
      id: 'starburst', name: '별빛 폭발', icon: '🌟', cls: 'mage', free: true,
      mana: 30, cd: 5.5, mult: 3.0, radius: 185, color: '#e9d5ff', fx: 'burst',
      desc: '주위에 별빛을 터뜨려 3.0배 공격!'
    },
    volley: {
      id: 'volley', name: '화살 세례', icon: '🏹', cls: 'archer', free: true,
      mana: 26, cd: 5, mult: 1.35, count: 11, color: '#86efac', fx: 'volley',
      desc: '전방 부채꼴로 화살 11발을 쏟아붓는다!'
    },
    /* 상점에서 구매하는 마법 (E 슬롯) — v20: 12종 → 24종 · 가격 대폭 상향(퀴즈로 코인을 모아야 살 수 있어요) */
    fireball: {
      id: 'fireball', name: '파이어볼', icon: '🔥', mana: 24, cd: 3.5, price: { coins: 320 },
      mult: 2.8, radius: 118, color: '#fb923c', fx: 'fireball', rarity: 'rare',
      desc: '거대 불덩이를 날려 폭발! 2.8배 공격'
    },
    iceNova: {
      id: 'iceNova', name: '아이스 노바', icon: '❄️', mana: 30, cd: 6, price: { coins: 450 },
      mult: 2.0, radius: 200, color: '#7dd3fc', fx: 'nova', rarity: 'rare',
      desc: '주위를 얼음으로 뒤덮어 2.0배 공격 + 3초 빙결'
    },
    aquaWave: {
      id: 'aquaWave', name: '물의 파도', icon: '💧', mana: 26, cd: 4.5, price: { coins: 600 },
      mult: 2.2, radius: 200, color: '#38bdf8', fx: 'aquawave', rarity: 'rare',
      desc: '전방으로 거대한 물결을 밀어내 2.2배 공격 + 1.5초 빙결!'
    },
    stoneSpike: {
      id: 'stoneSpike', name: '대지의 가시', icon: '🪨', mana: 30, cd: 6, price: { coins: 800 },
      mult: 2.5, radius: 185, color: '#a16207', fx: 'earthspike', rarity: 'rare',
      desc: '땅에서 바위 가시가 솟아올라 2.5배 공격 + 0.6초 기절!'
    },
    flameWave: {
      id: 'flameWave', name: '화염 파도', icon: '🌊', mana: 28, cd: 5, price: { coins: 1100 },
      mult: 2.4, radius: 230, color: '#f97316', fx: 'flamewave', rarity: 'epic',
      desc: '전방으로 불길을 밀어내 2.4배 공격!'
    },
    windBlade: {
      id: 'windBlade', name: '바람 칼날', icon: '🌬️', mana: 26, cd: 4, price: { coins: 1400 },
      mult: 1.6, radius: 120, color: '#99f6e4', fx: 'windblade', rarity: 'epic',
      desc: '전방으로 바람 칼날 5개를 날려 적을 꿰뚫어요! 1.6배 공격'
    },
    healCircle: {
      id: 'healCircle', name: '힐링 서클', icon: '💚', mana: 30, cd: 12, price: { coins: 1800 },
      mult: 0, radius: 150, color: '#4ade80', fx: 'heal', rarity: 'epic',
      desc: '파티 체력 35% 회복 + 회복 장판 4초'
    },
    lightning: {
      id: 'lightning', name: '라이트닝 체인', icon: '⚡', mana: 34, cd: 7, price: { coins: 2300 },
      mult: 2.6, chain: 6, color: '#fde047', fx: 'lightning', rarity: 'epic',
      desc: '적 6명에게 연쇄 번개 2.6배 공격!'
    },
    poisonBog: {
      id: 'poisonBog', name: '독 늪', icon: '☠️', mana: 32, cd: 8, price: { coins: 2800, gems: 2 },
      mult: 0.9, radius: 190, color: '#84cc16', fx: 'poison', rarity: 'epic',
      desc: '적들을 독 늪에 가둬 4초 동안 0.5초마다 0.9배 독 피해!'
    },
    tornado: {
      id: 'tornado', name: '회오리', icon: '🌪️', mana: 34, cd: 9, price: { coins: 3300, gems: 3 },
      mult: 3.6, radius: 170, color: '#a5f3fc', fx: 'tornado', rarity: 'epic',
      desc: '전방에 회오리를 소환해 적을 끌어당기며 3.6배 공격!'
    },
    sandStorm: {
      id: 'sandStorm', name: '모래 폭풍', icon: '🏜️', mana: 34, cd: 8, price: { coins: 4000, gems: 4 },
      mult: 2.3, radius: 230, color: '#fbbf24', fx: 'sandstorm', rarity: 'epic',
      desc: '전방에 모래 폭풍을 일으켜 2.3배 공격 + 2초 빙결(모래에 발이 묶여요)!'
    },
    blizzard: {
      id: 'blizzard', name: '눈보라', icon: '🌨️', mana: 36, cd: 9, price: { coins: 4800, gems: 5 },
      mult: 2.2, radius: 220, color: '#7dd3fc', fx: 'blizzard', rarity: 'epic',
      desc: '전방에 눈보라를 몰아쳐 2.2배 공격 + 3초 빙결!'
    },
    vinePrison: {
      id: 'vinePrison', name: '가시 덩굴', icon: '🌿', mana: 32, cd: 9, price: { coins: 5600, gems: 6 },
      mult: 2.4, radius: 215, color: '#22c55e', fx: 'vine', rarity: 'epic',
      desc: '주위를 가시 덩굴로 옭아매 2.4배 공격 + 2초 기절!'
    },
    thunderStorm: {
      id: 'thunderStorm', name: '폭풍우', icon: '⛈️', mana: 38, cd: 9, price: { coins: 6500, gems: 8 },
      mult: 2.4, chain: 5, color: '#fde047', fx: 'storm', rarity: 'epic',
      desc: '적 5명에게 벼락을 내려 2.4배 공격 + 기절!'
    },
    sunBeam: {
      id: 'sunBeam', name: '태양 광선', icon: '☀️', mana: 40, cd: 10, price: { coins: 7500, gems: 10 },
      mult: 4.2, radius: 70, color: '#fbbf24', fx: 'sunbeam', rarity: 'legend',
      desc: '전방으로 태양 광선을 쏘아 지나는 모든 적을 4.2배 공격!'
    },
    meteor: {
      id: 'meteor', name: '메테오', icon: '☄️', mana: 48, cd: 14, price: { coins: 8500, gems: 12 },
      mult: 5.0, radius: 130, color: '#f97316', fx: 'meteor', rarity: 'legend',
      desc: '운석 3개를 떨어뜨려 5.0배 폭발 공격!'
    },
    holyShield: {
      id: 'holyShield', name: '신성한 방패', icon: '🛡️', mana: 32, cd: 15, price: { coins: 9500, gems: 14 },
      mult: 0, radius: 160, color: '#fde68a', fx: 'shield', rarity: 'legend',
      desc: '파티에 3초 무적 보호막 + 체력 15% 회복!'
    },
    moonGravity: {
      id: 'moonGravity', name: '달의 중력', icon: '🌙', mana: 44, cd: 12, price: { coins: 11000, gems: 17 },
      mult: 3.2, radius: 250, color: '#c4b5fd', fx: 'gravity', rarity: 'legend',
      desc: '달의 중력장을 열어 적을 끌어당기며 3.2배 공격!'
    },
    blackhole: {
      id: 'blackhole', name: '블랙홀', icon: '🕳️', mana: 44, cd: 12, price: { coins: 13000, gems: 20 },
      mult: 2.5, radius: 235, color: '#a78bfa', fx: 'blackhole', rarity: 'legend',
      desc: '전방에 블랙홀을 열어 적을 빨아들이며 3초간 2.5배 공격!'
    },
    timeStop: {
      id: 'timeStop', name: '시간 정지', icon: '⏳', mana: 50, cd: 18, price: { coins: 15000, gems: 24 },
      mult: 1.2, radius: 420, color: '#bae6fd', fx: 'timestop', rarity: 'legend',
      desc: '시간을 멈춰 주위 모든 적을 4초간 얼려버려요! (보스는 1.5초)'
    },
    shadowStrike: {
      id: 'shadowStrike', name: '그림자 일격', icon: '🌑', mana: 42, cd: 9, price: { coins: 18000, gems: 28 },
      mult: 4.8, radius: 190, color: '#6366f1', fx: 'shadowstrike', rarity: 'mythic',
      desc: '그림자 속으로 순간이동해 착지점에 4.8배 일격!'
    },
    starRain: {
      id: 'starRain', name: '별똥별', icon: '🌠', mana: 48, cd: 13, price: { coins: 22000, gems: 34 },
      mult: 3.4, radius: 120, color: '#fde047', fx: 'starrain', rarity: 'mythic',
      desc: '하늘에서 별똥별 5개를 쏟아부어 3.4배 폭발 공격!'
    },
    aurora: {
      id: 'aurora', name: '오로라', icon: '🌈', mana: 46, cd: 15, price: { coins: 27000, gems: 42 },
      mult: 3.8, radius: 260, color: '#f9a8d4', fx: 'aurora', rarity: 'mythic',
      desc: '오로라가 퍼지며 3.8배 공격 + 아군 체력 20% 회복!'
    },
    genesis: {
      id: 'genesis', name: '천공의 심판', icon: '✨', mana: 55, cd: 20, price: { coins: 34000, gems: 55 },
      mult: 5.5, radius: 240, color: '#fef08a', fx: 'genesis', rarity: 'mythic',
      desc: '하늘에서 번개와 운석이 쏟아지는 최강 마법! 5.5배 폭발!'
    }
  };
  const SHOP_SKILLS = ['fireball', 'iceNova', 'aquaWave', 'stoneSpike', 'flameWave', 'windBlade', 'healCircle', 'lightning', 'poisonBog', 'tornado', 'sandStorm', 'blizzard', 'vinePrison', 'thunderStorm', 'sunBeam', 'meteor', 'holyShield', 'moonGravity', 'blackhole', 'timeStop', 'shadowStrike', 'starRain', 'aurora', 'genesis'];

  /* ------------------------------------------------------------- 꾸미기 */
  const COS_KEYS = ['hat', 'hair', 'eyes', 'cape', 'wings', 'aura', 'pet', 'trail', 'title', 'color'];
  const COS_INFO = {
    hat:   { name: '모자', icon: '🎩' },
    hair:  { name: '헤어', icon: '💇' },
    eyes:  { name: '눈빛·표정', icon: '👀' },
    cape:  { name: '망토', icon: '🧣' },
    wings: { name: '날개', icon: '🪽' },
    aura:  { name: '오라', icon: '✨' },
    pet:   { name: '펫', icon: '🐱' },
    trail: { name: '발자국 이펙트', icon: '💫' },
    title: { name: '칭호', icon: '🏅' },
    color: { name: '스킨 색', icon: '🎨' }
  };
  const COSMETICS = {
    hat: [
      { id: 'h0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'h1', name: '초보 머리띠', icon: '🎗️', price: { coins: 40 }, rarity: 'common', art: 'band', color: '#ef4444' },
      { id: 'h2', name: '철 투구', icon: '🪖', price: { coins: 90 }, rarity: 'common', art: 'helm' },
      { id: 'h3', name: '마법사 모자', icon: '🎩', price: { coins: 140 }, rarity: 'rare', art: 'wizhat' },
      { id: 'h4', name: '사냥꾼의 깃모자', icon: '🪶', price: { coins: 140 }, rarity: 'rare', art: 'feather' },
      { id: 'h5', name: '용 뿔 투구', icon: '😈', price: { coins: 300 }, rarity: 'epic', art: 'hornhelm' },
      { id: 'h6', name: '왕관', icon: '👑', price: { coins: 520 }, rarity: 'legend', art: 'crown' },
      { id: 'h7', name: '별빛 티아라', icon: '💎', price: { coins: 380 }, rarity: 'epic', art: 'tiara' },
      { id: 'h8', name: '무지개 삿갓', icon: '🌈', price: { coins: 420, gems: 3 }, rarity: 'epic', art: 'rainhat' },
      { id: 'h9', name: '용왕의 뿔 왕관', icon: '🐉', price: { coins: 600, gems: 8 }, rarity: 'legend', art: 'dragoncrown' },
      { id: 'h10', name: '은하 마법 모자', icon: '🌌', price: { gems: 14 }, rarity: 'legend', art: 'galaxyhat' }
    ],
    eyes: [
      { id: 'ey0', name: '기본 눈빛', icon: '🙂', price: {}, rarity: 'common', art: 'none' },
      { id: 'ey1', name: '반짝반짝', icon: '✨', price: { coins: 80 }, rarity: 'rare', art: 'sparkle' },
      { id: 'ey2', name: '별눈', icon: '🌟', price: { coins: 160 }, rarity: 'rare', art: 'star' },
      { id: 'ey3', name: '고양이 눈', icon: '😺', price: { coins: 220 }, rarity: 'epic', art: 'cat' },
      { id: 'ey4', name: '불꽃 눈', icon: '🔥', price: { coins: 300, gems: 4 }, rarity: 'epic', art: 'flame' },
      { id: 'ey5', name: '무지개 눈', icon: '🌈', price: { gems: 12 }, rarity: 'legend', art: 'rainbow' },
      { id: 'ey6', name: '하트 눈', icon: '💖', price: { coins: 280 }, rarity: 'epic', art: 'heart' },
      { id: 'ey7', name: '용의 눈', icon: '🐲', price: { coins: 360, gems: 4 }, rarity: 'epic', art: 'dragon' },
      { id: 'ey8', name: '은하 눈', icon: '🌌', price: { gems: 15 }, rarity: 'legend', art: 'galaxy' }
    ],
    hair: [
      { id: 'hr0', name: '기본 머리', icon: '🧑', price: {}, rarity: 'common', art: 'basic' },
      { id: 'hr1', name: '폭발 머리', icon: '💥', price: { coins: 50 }, rarity: 'common', art: 'spiky' },
      { id: 'hr2', name: '롱 헤어', icon: '💇', price: { coins: 70 }, rarity: 'common', art: 'long' },
      { id: 'hr3', name: '트윈테일', icon: '👧', price: { coins: 90 }, rarity: 'rare', art: 'twin' },
      { id: 'hr4', name: '삐죽 머리', icon: '🦔', price: { coins: 80 }, rarity: 'common', art: 'buzz' },
      { id: 'hr5', name: '별빛 머리', icon: '✨', price: { coins: 220 }, rarity: 'epic', art: 'star' },
      { id: 'hr6', name: '무지개 트윈테일', icon: '🦄', price: { coins: 260 }, rarity: 'epic', art: 'rainbowtwin' },
      { id: 'hr7', name: '불꽃 갈기', icon: '🔥', price: { coins: 340, gems: 3 }, rarity: 'epic', art: 'flamehair' },
      { id: 'hr8', name: '은하수 롱헤어', icon: '🌠', price: { gems: 12 }, rarity: 'legend', art: 'galaxyhair' }
    ],
    cape: [
      { id: 'c0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'c1', name: '초보 망토', icon: '🧣', price: { coins: 45 }, rarity: 'common', art: 'basic', color: '#ef4444' },
      { id: 'c2', name: '바람의 망토', icon: '🌬️', price: { coins: 120 }, rarity: 'rare', art: 'wind', color: '#38bdf8' },
      { id: 'c3', name: '별빛 오라', icon: '✨', price: { coins: 230 }, rarity: 'epic', art: 'staraura', color: '#c084fc' },
      { id: 'c4', name: '불꽃 오라', icon: '🔥', price: { coins: 230 }, rarity: 'epic', art: 'fireaura', color: '#fb923c' },
      { id: 'c5', name: '용의 날개 망토', icon: '🦇', price: { coins: 500 }, rarity: 'legend', art: 'dragonwing', color: '#7c3aed' },
      { id: 'c6', name: '무지개 망토', icon: '🌈', price: { coins: 380 }, rarity: 'epic', art: 'rainbowcape', color: '#f472b6' },
      { id: 'c7', name: '천둥 망토', icon: '⚡', price: { coins: 420 }, rarity: 'epic', art: 'thundercape', color: '#fde047' },
      { id: 'c8', name: '은하수 망토', icon: '🌌', price: { coins: 620, gems: 8 }, rarity: 'legend', art: 'galaxycape', color: '#818cf8' },
      { id: 'c9', name: '피닉스 불꽃 망토', icon: '🔥', price: { gems: 14 }, rarity: 'legend', art: 'phoenixcape', color: '#fb923c' }
    ],
    wings: [
      { id: 'wg0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'wg1', name: '나비 날개', icon: '🦋', price: { coins: 180 }, rarity: 'rare', art: 'butterfly', color: '#f9a8d4' },
      { id: 'wg2', name: '천사 날개', icon: '🕊️', price: { coins: 280, gems: 3 }, rarity: 'epic', art: 'angel', color: '#e0f2fe' },
      { id: 'wg3', name: '별빛 날개', icon: '🌌', price: { gems: 10 }, rarity: 'legend', art: 'starwing', color: '#c4b5fd' },
      { id: 'wg4', name: '불꽃 날개', icon: '🔥', price: { coins: 420 }, rarity: 'epic', art: 'firewing', color: '#fb923c' },
      { id: 'wg5', name: '얼음 결정 날개', icon: '❄️', price: { coins: 420 }, rarity: 'epic', art: 'icewing', color: '#7dd3fc' },
      { id: 'wg6', name: '무지개 날개', icon: '🌈', price: { coins: 640, gems: 8 }, rarity: 'legend', art: 'rainbowwing', color: '#f9a8d4' },
      { id: 'wg7', name: '황금 용 날개', icon: '🐉', price: { gems: 15 }, rarity: 'legend', art: 'goldwing', color: '#fbbf24' }
    ],
    aura: [
      { id: 'au0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'au1', name: '초록 생기', icon: '🍀', price: { coins: 150 }, rarity: 'rare', art: 'leaf', color: '#4ade80' },
      { id: 'au2', name: '불꽃 오라', icon: '🔥', price: { coins: 260, gems: 3 }, rarity: 'epic', art: 'flame', color: '#fb923c' },
      { id: 'au3', name: '무지개 오라', icon: '🌈', price: { gems: 14 }, rarity: 'legend', art: 'rainbow', color: '#f9a8d4' },
      { id: 'au4', name: '별빛 오라', icon: '🌟', price: { coins: 320 }, rarity: 'epic', art: 'star', color: '#c084fc' },
      { id: 'au5', name: '바다 오라', icon: '🌊', price: { coins: 320 }, rarity: 'epic', art: 'ocean', color: '#38bdf8' },
      { id: 'au6', name: '용암 오라', icon: '🌋', price: { coins: 420, gems: 4 }, rarity: 'epic', art: 'lava', color: '#fb7185' },
      { id: 'au7', name: '황금 신성 오라', icon: '👑', price: { gems: 16 }, rarity: 'legend', art: 'gold', color: '#fde047' }
    ],
    trail: [
      { id: 'tr0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'tr1', name: '반짝 별가루', icon: '✨', price: { coins: 120 }, rarity: 'rare', art: 'spark', color: '#fde047' },
      { id: 'tr2', name: '꽃잎 발자국', icon: '🌸', price: { coins: 180 }, rarity: 'rare', art: 'petal', color: '#f9a8d4' },
      { id: 'tr3', name: '무지개 잔상', icon: '🌈', price: { coins: 260, gems: 2 }, rarity: 'epic', art: 'rainbow', color: '#a5f3fc' },
      { id: 'tr4', name: '별똥별', icon: '🌠', price: { gems: 9 }, rarity: 'legend', art: 'comet', color: '#fde68a' },
      { id: 'tr5', name: '별빛 깃털', icon: '🪶', price: { coins: 300 }, rarity: 'epic', art: 'starfeather', color: '#e9d5ff' },
      { id: 'tr6', name: '얼음꽃 발자국', icon: '❄️', price: { coins: 260 }, rarity: 'rare', art: 'iceflower', color: '#bae6fd' },
      { id: 'tr7', name: '무지개 별똥별', icon: '🌈', price: { gems: 12 }, rarity: 'legend', art: 'rainbowcomet', color: '#fde68a' }
    ],
    title: [
      { id: 'ti0', name: '칭호 없음', icon: '➖', price: {}, rarity: 'common', art: 'none', label: '' },
      { id: 'ti1', name: '신입 원정대원', icon: '🌱', price: { coins: 100 }, rarity: 'common', art: 'badge', label: '🌱 신입' },
      { id: 'ti2', name: '퀴즈 달인', icon: '🧠', price: { coins: 220 }, rarity: 'rare', art: 'badge', label: '🧠 퀴즈 달인' },
      { id: 'ti3', name: '몬스터 사냥꾼', icon: '🏹', price: { coins: 300 }, rarity: 'rare', art: 'badge', label: '🏹 사냥꾼' },
      { id: 'ti4', name: '별빛 영웅', icon: '🌟', price: { coins: 420, gems: 4 }, rarity: 'epic', art: 'badge', label: '🌟 별빛 영웅' },
      { id: 'ti5', name: '전설의 대장', icon: '👑', price: { gems: 15 }, rarity: 'legend', art: 'badge', label: '👑 전설의 대장' },
      { id: 'ti6', name: '별빛 대장장이', icon: '🔨', price: { coins: 480, gems: 4 }, rarity: 'epic', art: 'badge', label: '🔨 대장장이' },
      { id: 'ti7', name: '별을 잇는 모험가', icon: '✨', price: { coins: 420 }, rarity: 'epic', art: 'badge', label: '✨ 모험가' },
      { id: 'ti8', name: '전설의 별빛 수호자', icon: '🌠', price: { coins: 700, gems: 9 }, rarity: 'legend', art: 'badge', label: '🌠 수호자' },
      { id: 'ti9', name: '시간의 지배자', icon: '⏳', price: { gems: 16 }, rarity: 'legend', art: 'badge', label: '⏳ 지배자' }
    ],
    /* v20: 펫 22종 → 46종 (일반 5 · 희귀 14 · 영웅 16 · 전설 8 · 신화 3) — 가격도 대폭 상향 */
    pet: [
      { id: 'p0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'p5', name: '슬라임 뽀삐', icon: '🟢', price: {}, rarity: 'common', art: 'slime', ability: 'magnet', abilityName: '코인 자석', color: '#4ade80', desc: '무료 기본 펫! 가까운 코인을 끌어당겨요' },
      /* ---- 일반 (5) ---- */
      { id: 'p1', name: '아기 고양이', icon: '🐱', price: { coins: 400 }, rarity: 'common', art: 'cat', ability: 'coin', abilityName: '행운 냥이', color: '#fb923c', desc: '코인과 퀴즈 보상을 조금 더 줘요' },
      { id: 'p23', name: '들꽃 다람쥐 솔이', icon: '🐿️', price: { coins: 420 }, rarity: 'common', art: 'chipmunk', ability: 'coin', abilityName: '도토리 저금통', color: '#d97706', desc: '도토리를 모으듯 코인을 조금 더 줘요' },
      { id: 'p24', name: '시냇물 올챙이 방울', icon: '🐟', price: { coins: 450 }, rarity: 'common', art: 'tadpole', ability: 'xp', abilityName: '쏙쏙 성장', color: '#38bdf8', desc: '경험치를 조금 더 받아요' },
      { id: 'p25', name: '작은 돌멩이 록이', icon: '🪨', price: { coins: 480 }, rarity: 'common', art: 'pebble', ability: 'magnet', abilityName: '돌멩이 자석', color: '#94a3b8', desc: '가까운 코인을 끌어당겨요' },
      /* ---- 희귀 (14) ---- */
      { id: 'p2', name: '숲의 요정', icon: '🧚', price: { coins: 1200 }, rarity: 'rare', art: 'fairy', ability: 'heal', abilityName: '회복의 가루', color: '#f9a8d4', desc: '가끔 파티의 체력을 회복시켜 줘요' },
      { id: 'p6', name: '구름 강아지 몽이', icon: '☁️', price: { coins: 1300 }, rarity: 'rare', art: 'cloudpup', ability: 'speed', abilityName: '바람 발바닥', color: '#bae6fd', desc: '이동속도가 빨라져요' },
      { id: 'p7', name: '불꽃 여우 루비', icon: '🦊', price: { coins: 1400 }, rarity: 'rare', art: 'fox', ability: 'attack', abilityName: '불꽃 발사', color: '#fb923c', desc: '가까운 적에게 불꽃을 쏘아 공격해요' },
      { id: 'p13', name: '아기 토끼 콩이', icon: '🐰', price: { coins: 1200 }, rarity: 'rare', art: 'bunny', ability: 'xp', abilityName: '콩콩 성장', color: '#f9a8d4', desc: '경험치를 더 많이 받아요' },
      { id: 'p14', name: '펭귄 기사 펭펭', icon: '🐧', price: { coins: 1300 }, rarity: 'rare', art: 'penguin', ability: 'shield', abilityName: '얼음 보호막', color: '#7dd3fc', desc: '가끔 파티를 감싸는 보호막을 만들어요' },
      { id: 'p15', name: '거북 마법사 꼬북', icon: '🐢', price: { coins: 1400 }, rarity: 'rare', art: 'turtle', ability: 'slow', abilityName: '시간 감속', color: '#34d399', desc: '주변 적의 움직임을 느리게 해요' },
      { id: 'p26', name: '사막 도마뱀 샌디', icon: '🦎', price: { coins: 1500 }, rarity: 'rare', art: 'gecko', ability: 'speed', abilityName: '모래 달리기', color: '#f59e0b', desc: '뜨거운 모래 위를 빠르게 달려요' },
      { id: 'p27', name: '눈송이 여우 설이', icon: '🦊', price: { coins: 1500 }, rarity: 'rare', art: 'snowfox', ability: 'slow', abilityName: '서리 숨결', color: '#bae6fd', desc: '주변 적을 서리로 느리게 해요' },
      { id: 'p28', name: '학습 로봇 비트', icon: '🤖', price: { coins: 1600, gems: 1 }, rarity: 'rare', art: 'bot', ability: 'quiz', abilityName: '척척 정답', color: '#22d3ee', desc: '퀴즈를 맞히면 코인과 경험치를 더 줘요' },
      { id: 'p29', name: '서당 고양이 훈이', icon: '🐈', price: { coins: 1600 }, rarity: 'rare', art: 'hanokcat', ability: 'xp', abilityName: '글방 공부', color: '#d97706', desc: '경험치를 더 많이 받아요' },
      { id: 'p30', name: '잉크 문어 먹물', icon: '🐙', price: { coins: 1700 }, rarity: 'rare', art: 'octopus', ability: 'attack', abilityName: '먹물 발사', color: '#4338ca', desc: '먹물을 쏘아 적을 공격해요' },
      { id: 'p31', name: '솜사탕 양 포포', icon: '🍬', price: { coins: 1700 }, rarity: 'rare', art: 'cotton', ability: 'heal', abilityName: '솜사탕 회복', color: '#fbcfe8', desc: '가끔 파티의 체력을 회복시켜 줘요' },
      { id: 'p32', name: '등불 거북 등불이', icon: '🏮', price: { coins: 1800 }, rarity: 'rare', art: 'lantern', ability: 'shield', abilityName: '등불 보호막', color: '#fbbf24', desc: '가끔 파티를 감싸는 보호막을 만들어요' },
      { id: 'p33', name: '우체부 참새 삐삐', icon: '🐦', price: { coins: 1200 }, rarity: 'rare', art: 'sparrow', ability: 'speed', abilityName: '빠른 배달', color: '#38bdf8', desc: '이동속도가 빨라져요' },
      /* ---- 영웅 (16) ---- */
      { id: 'p3', name: '아기 용', icon: '🐥', price: { coins: 3600, gems: 6 }, rarity: 'epic', art: 'dragon', ability: 'attack', abilityName: '화염 브레스', color: '#ef4444', desc: '적에게 화염구를 날려 공격해요' },
      { id: 'p8', name: '별빛 부엉이 아롱', icon: '🦉', price: { coins: 4000, gems: 7 }, rarity: 'epic', art: 'owl', ability: 'quiz', abilityName: '현명한 눈', color: '#a78bfa', desc: '퀴즈를 맞히면 코인과 경험치를 더 줘요' },
      { id: 'p9', name: '보물 고양이 금이', icon: '🐈', price: { coins: 4200, gems: 7 }, rarity: 'epic', art: 'treasurecat', ability: 'magnet', abilityName: '보물 자석', color: '#fbbf24', desc: '코인을 아주 멀리서도 끌어당겨요' },
      { id: 'p10', name: '천둥 호랑이 번개', icon: '🐯', price: { coins: 4500, gems: 8 }, rarity: 'epic', art: 'tiger', ability: 'attack', abilityName: '천둥 번개', color: '#fde047', desc: '적에게 번개 구슬을 빠르게 쏘아요' },
      { id: 'p4', name: '별빛 유니콘', icon: '🦄', price: { coins: 4800, gems: 8 }, rarity: 'epic', art: 'unicorn', ability: 'speed', abilityName: '별빛 질주', color: '#c4b5fd', desc: '별빛처럼 빠르게 달려요' },
      { id: 'p16', name: '해파리 루나', icon: '🪼', price: { coins: 4000, gems: 7 }, rarity: 'epic', art: 'jelly', ability: 'stun', abilityName: '전기 충격', color: '#c4b5fd', desc: '가끔 주변 적을 감전시켜 기절시켜요' },
      { id: 'p17', name: '유령 고양이 보보', icon: '👻', price: { coins: 4200, gems: 7 }, rarity: 'epic', art: 'ghostcat', ability: 'crit', abilityName: '섬뜩한 행운', color: '#a5b4fc', desc: '크리티컬 확률이 올라가요' },
      { id: 'p18', name: '작은 곰 곰순이', icon: '🐻', price: { coins: 4500, gems: 8 }, rarity: 'epic', art: 'bear', ability: 'heal', abilityName: '꿀단지 회복', color: '#d97706', desc: '가끔 파티의 체력을 회복시켜 줘요' },
      { id: 'p19', name: '불꽃 병아리 피치', icon: '🐤', price: { coins: 5000, gems: 8 }, rarity: 'epic', art: 'phoenix', ability: 'meteor', abilityName: '불꽃 폭발', color: '#fb923c', desc: '가끔 적 무리에게 불꽃 폭발을 일으켜요' },
      { id: 'p34', name: '별자리 사슴 루나', icon: '🦌', price: { coins: 5200, gems: 9 }, rarity: 'epic', art: 'stardeer', ability: 'magnet', abilityName: '별자리 자석', color: '#818cf8', desc: '별빛처럼 코인을 멀리서도 끌어당겨요' },
      { id: 'p35', name: '용암 도마뱀 이그니', icon: '🦎', price: { coins: 5400, gems: 9 }, rarity: 'epic', art: 'lavalizard', ability: 'meteor', abilityName: '용암 폭발', color: '#f97316', desc: '가끔 적 무리에게 용암 폭발을 일으켜요' },
      { id: 'p36', name: '얼음 펭귄 빙하', icon: '🐧', price: { coins: 5200, gems: 9 }, rarity: 'epic', art: 'frostpenguin', ability: 'stun', abilityName: '얼음 감금', color: '#7dd3fc', desc: '가끔 주변 적을 얼려 기절시켜요' },
      { id: 'p37', name: '번개 다람쥐 스파크', icon: '🐿️', price: { coins: 5500, gems: 9 }, rarity: 'epic', art: 'sparkchip', ability: 'chain', abilityName: '번개 연쇄', color: '#fde047', desc: '적 여러 명에게 번개를 연쇄로 내려요' },
      { id: 'p38', name: '달빛 고양이 미르', icon: '🐱', price: { coins: 5600, gems: 10 }, rarity: 'epic', art: 'mooncat', ability: 'crit', abilityName: '달빛 행운', color: '#c4b5fd', desc: '크리티컬 확률이 올라가요' },
      { id: 'p39', name: '숲의 사슴 루미나', icon: '🦌', price: { coins: 5200, gems: 9 }, rarity: 'epic', art: 'foreststag', ability: 'heal', abilityName: '숲의 축복', color: '#4ade80', desc: '가끔 파티의 체력을 회복시켜 줘요' },
      { id: 'p40', name: '증기 로봇 스팀', icon: '🤖', price: { coins: 5800, gems: 10 }, rarity: 'epic', art: 'steamrobot', ability: 'slow', abilityName: '증기 그물', color: '#bae6fd', desc: '주변 적을 증기로 느리게 해요' },
      /* ---- 전설 (8) ---- */
      { id: 'p11', name: '아기 별룡 루미', icon: '🌟', price: { coins: 12000, gems: 18 }, rarity: 'legend', art: 'stardragon', ability: 'attack', abilityName: '별빛 숨결', color: '#fde047', desc: '강한 별빛 구슬을 쏘아 공격해요' },
      { id: 'p12', name: '전설 피닉스 솔라', icon: '🔥', price: { coins: 13000, gems: 20 }, rarity: 'legend', art: 'phoenix', ability: 'heal', abilityName: '불사조의 눈물', color: '#fb923c', desc: '파티의 체력을 크게 회복시켜요' },
      { id: 'p20', name: '달빛 토끼 세레나', icon: '🌙', price: { coins: 14000, gems: 22 }, rarity: 'legend', art: 'moonrabbit', ability: 'meteor', abilityName: '별똥별 소환', color: '#fde047', desc: '하늘에서 별똥별을 떨어뜨려 적을 공격해요' },
      { id: 'p21', name: '구름 고래 몽글이', icon: '🐳', price: { coins: 15000, gems: 24 }, rarity: 'legend', art: 'whale', ability: 'shield', abilityName: '구름 보호막', color: '#bae6fd', desc: '파티를 넓은 보호막으로 지켜 줘요' },
      { id: 'p41', name: '천공의 독수리 아퀴라', icon: '🦅', price: { coins: 17000, gems: 26 }, rarity: 'legend', art: 'skyfalcon', ability: 'attack', abilityName: '천공의 발톱', color: '#fbbf24', desc: '하늘을 가르는 강력한 바람 칼날을 쏘아요' },
      { id: 'p42', name: '심연의 늑대 녹스', icon: '🐺', price: { coins: 18000, gems: 28 }, rarity: 'legend', art: 'abysswolf', ability: 'chain', abilityName: '심연의 번개', color: '#6366f1', desc: '어둠의 번개를 여러 적에게 연쇄로 내려요' },
      { id: 'p43', name: '오로라 여우 오리', icon: '🦊', price: { coins: 19000, gems: 30 }, rarity: 'legend', art: 'aurorafox', ability: 'meteor', abilityName: '오로라 폭발', color: '#f9a8d4', desc: '오로라 빛 폭발로 적을 공격해요' },
      { id: 'p44', name: '성채의 수호룡 티탄', icon: '🐲', price: { coins: 20000, gems: 30 }, rarity: 'legend', art: 'guardianwyrm', ability: 'shield', abilityName: '성채의 방벽', color: '#38bdf8', desc: '파티를 단단한 방벽으로 지켜 줘요' },
      /* ---- 신화 (3) ---- */
      { id: 'p22', name: '태초의 별룡 아스트라', icon: '🐉', price: { coins: 34000, gems: 60 }, rarity: 'mythic', art: 'astraldragon', ability: 'attack', abilityName: '은하 브레스', color: '#ff5fa2', desc: '엄청난 은하 구슬을 쏘아 공격해요' },
      { id: 'p45', name: '태양의 사자 솔레이', icon: '🦁', price: { coins: 40000, gems: 70 }, rarity: 'mythic', art: 'sunlion', ability: 'meteor', abilityName: '태양 폭발', color: '#f59e0b', desc: '작은 태양을 떨어뜨려 적을 불태워요' },
      { id: 'p46', name: '공허의 요정 녹티스', icon: '🌑', price: { coins: 45000, gems: 80 }, rarity: 'mythic', art: 'voidfairy', ability: 'chain', abilityName: '공허의 낙뢰', color: '#7c3aed', desc: '공허의 낙뢰가 적들을 줄줄이 내리쳐요' }
    ],
    color: [
      { id: 'sc0', name: '기본(직업색)', icon: '🎨', price: {}, rarity: 'common', art: 'default', hex: null },
      { id: 'sc1', name: '분홍', icon: '🌸', price: { coins: 30 }, rarity: 'common', art: 'tint', hex: '#f472b6' },
      { id: 'sc2', name: '하늘', icon: '🩵', price: { coins: 30 }, rarity: 'common', art: 'tint', hex: '#38bdf8' },
      { id: 'sc3', name: '민트', icon: '🍀', price: { coins: 30 }, rarity: 'common', art: 'tint', hex: '#2dd4bf' },
      { id: 'sc4', name: '골드', icon: '🌟', price: { coins: 120 }, rarity: 'rare', art: 'tint', hex: '#f59e0b' },
      { id: 'sc5', name: '그림자', icon: '🌑', price: { coins: 150 }, rarity: 'epic', art: 'tint', hex: '#475569' },
      { id: 'sc6', name: '별빛 실버', icon: '🤍', price: { coins: 220 }, rarity: 'epic', art: 'tint', hex: '#e2e8f0' },
      { id: 'sc7', name: '무지개', icon: '🌈', price: { coins: 500, gems: 8 }, rarity: 'legend', art: 'rainbow', hex: '#f472b6' },
      { id: 'sc8', name: '심연의 별', icon: '🌌', price: { gems: 14 }, rarity: 'legend', art: 'tint', hex: '#4338ca' }
    ]
  };

  /* ------------------------------------------------------------- 장비 (v19: 4부위 117종 · 일반→신화 5등급 · 같은 레벨 선택지 추가 · 요구 레벨 1~90) */
  const EQUIP_KEYS = ['weapon', 'shield', 'boots', 'ring'];
  const EQUIP_INFO = {
    weapon: { name: '무기', icon: '⚔️', statName: '공격력' },
    shield: { name: '방어구', icon: '🛡️', statName: '체력·방어' },
    boots:  { name: '신발', icon: '👟', statName: '이동속도' },
    ring:   { name: '장신구', icon: '💍', statName: '크리티컬·자석' }
  };
  /* stats 키: atk·hp·def·spd·crit·magnet·dashCd(기존) + v18 특수효과
     critDmg(치명타 피해↑) fire(화염 추가타) chain(번개 연쇄) lifesteal(흡혈) thorns(반사)
     bossDmg(보스·엘리트 추가 피해) atkSpd(공격속도) cdr(스킬 쿨감) xpBonus·coinBonus */
  const EQUIPMENT = {
    weapon: [
      { id: 'w0', name: '나무 검', icon: '🗡️', lv: 1, price: {}, rarity: 'common', stats: {}, desc: '초보 모험가의 기본 무기' },
      { id: 'w1', name: '강철 검', icon: '⚔️', lv: 2, price: { coins: 80 }, rarity: 'common', stats: { atk: 5 }, desc: '공격력 +5' },
      { id: 'w2', name: '마법 지팡이', icon: '🪄', lv: 4, price: { coins: 130 }, rarity: 'rare', stats: { atk: 7, cdr: 0.05 }, desc: '공격력 +7 · 스킬 쿨타임 -5%' },
      { id: 'w3', name: '바람의 활', icon: '🏹', lv: 4, price: { coins: 130 }, rarity: 'rare', stats: { atk: 5, crit: 0.06, atkSpd: 0.10 }, desc: '공격력 +5 · 크리티컬 +6% · 공격속도 +10%' },
      { id: 'w8', name: '사냥꾼의 단검', icon: '🔪', lv: 6, price: { coins: 180 }, rarity: 'common', stats: { atk: 9, crit: 0.03 }, desc: '공격력 +9 · 크리티컬 +3%' },
      { id: 'w9', name: '룬의 철퇴', icon: '🔨', lv: 8, price: { coins: 260 }, rarity: 'rare', stats: { atk: 12, fire: 0.10 }, desc: '공격력 +12 · 화염 추가타 10%' },
      { id: 'w4', name: '성기사의 창', icon: '🔱', lv: 10, price: { coins: 360 }, rarity: 'epic', stats: { atk: 16, crit: 0.04, bossDmg: 0.10 }, desc: '공격력 +16 · 크리티컬 +4% · 보스 피해 +10%' },
      { id: 'w10', name: '서리 결정 창', icon: '❄️', lv: 14, price: { coins: 480 }, rarity: 'rare', stats: { atk: 20, crit: 0.04, atkSpd: 0.08 }, desc: '공격력 +20 · 크리티컬 +4% · 공격속도 +8%' },
      { id: 'w5', name: '용의 이빨 대검', icon: '🐲', lv: 16, price: { coins: 620 }, rarity: 'epic', stats: { atk: 25, crit: 0.06, fire: 0.12 }, desc: '공격력 +25 · 크리티컬 +6% · 화염 추가타 12%' },
      { id: 'w11', name: '번개의 창', icon: '⚡', lv: 20, price: { coins: 900, gems: 4 }, rarity: 'epic', stats: { atk: 32, chain: 0.30 }, desc: '공격력 +32 · 번개 연쇄 30%' },
      { id: 'w6', name: '별빛 홀', icon: '🌟', lv: 22, price: { coins: 1300 }, rarity: 'legend', stats: { atk: 38, crit: 0.09, cdr: 0.10 }, desc: '공격력 +38 · 크리티컬 +9% · 스킬 쿨타임 -10%' },
      { id: 'w12', name: '용암의 대검', icon: '🌋', lv: 26, price: { coins: 1700, gems: 6 }, rarity: 'legend', stats: { atk: 46, fire: 0.18, bossDmg: 0.15 }, desc: '공격력 +46 · 화염 추가타 18% · 보스 피해 +15%' },
      { id: 'w7', name: '전설의 황금 검', icon: '✨', lv: 30, price: { coins: 2100, gems: 10 }, rarity: 'legend', stats: { atk: 54, crit: 0.12, bossDmg: 0.15 }, desc: '공격력 +54 · 크리티컬 +12% · 보스 피해 +15%' },
      { id: 'w13', name: '성운의 별지팡이', icon: '🪐', lv: 34, price: { coins: 3200, gems: 16 }, rarity: 'mythic', stats: { atk: 66, crit: 0.10, chain: 0.35, cdr: 0.12 }, desc: '공격력 +66 · 크리티컬 +10% · 번개 연쇄 35% · 스킬 쿨타임 -12%' },
      { id: 'w14', name: '혼돈의 낫', icon: '🌙', lv: 38, price: { coins: 4200, gems: 22 }, rarity: 'mythic', stats: { atk: 76, crit: 0.14, lifesteal: 0.04 }, desc: '공격력 +76 · 크리티컬 +14% · 흡혈 4%' },
      { id: 'w15', name: '태초의 별빛 검', icon: '💫', lv: 44, price: { coins: 5600, gems: 30 }, rarity: 'mythic', stats: { atk: 92, crit: 0.16, bossDmg: 0.25, fire: 0.20 }, desc: '공격력 +92 · 크리티컬 +16% · 보스 피해 +25% · 화염 추가타 20%' },
      { id: 'w16', name: '견습 단검', icon: '🗡️', lv: 1, price: { coins: 50 }, rarity: 'common', stats: { atk: 2, crit: 0.03 }, desc: '공격력 +2 · 크리티컬 +3%' },
      { id: 'w17', name: '견습 지팡이', icon: '🪄', lv: 1, price: { coins: 50 }, rarity: 'common', stats: { atk: 2, cdr: 0.04 }, desc: '공격력 +2 · 스킬 쿨타임 -4%' },
      { id: 'w18', name: '강철 대검', icon: '⚔️', lv: 5, price: { coins: 110 }, rarity: 'rare', stats: { atk: 8, bossDmg: 0.06 }, desc: '공격력 +8 · 보스 피해 +6%' },
      { id: 'w19', name: '불꽃 지팡이', icon: '🔥', lv: 5, price: { coins: 110 }, rarity: 'rare', stats: { atk: 7, fire: 0.08 }, desc: '공격력 +7 · 화염 추가타 8%' },
      { id: 'w20', name: '바람의 단검', icon: '🌪️', lv: 5, price: { coins: 110 }, rarity: 'rare', stats: { atk: 6, crit: 0.05, atkSpd: 0.08 }, desc: '공격력 +6 · 크리티컬 +5% · 공격속도 +8%' },
      { id: 'w21', name: '철벽 망치', icon: '🔨', lv: 10, price: { coins: 340 }, rarity: 'epic', stats: { atk: 15, hp: 40, bossDmg: 0.08 }, desc: '공격력 +15 · 최대 HP +40 · 보스 피해 +8%' },
      { id: 'w22', name: '별의 수정 활', icon: '🏹', lv: 10, price: { coins: 340 }, rarity: 'epic', stats: { atk: 14, crit: 0.07, atkSpd: 0.1 }, desc: '공격력 +14 · 크리티컬 +7% · 공격속도 +10%' },
      { id: 'w23', name: '폭풍의 창', icon: '🌩️', lv: 15, price: { coins: 560 }, rarity: 'epic', stats: { atk: 22, chain: 0.2, atkSpd: 0.06 }, desc: '공격력 +22 · 번개 연쇄 20% · 공격속도 +6%' },
      { id: 'w24', name: '화염의 양손검', icon: '🔥', lv: 15, price: { coins: 560 }, rarity: 'epic', stats: { atk: 24, fire: 0.12, crit: 0.04 }, desc: '공격력 +24 · 화염 추가타 12% · 크리티컬 +4%' },
      { id: 'w25', name: '심해의 삼지창', icon: '🔱', lv: 20, price: { coins: 880, gems: 4 }, rarity: 'epic', stats: { atk: 30, crit: 0.08, lifesteal: 0.02 }, desc: '공격력 +30 · 크리티컬 +8% · 흡혈 2%' },
      { id: 'w26', name: '유성의 지팡이', icon: '☄️', lv: 20, price: { coins: 880, gems: 4 }, rarity: 'epic', stats: { atk: 29, cdr: 0.1, fire: 0.1 }, desc: '공격력 +29 · 스킬 쿨타임 -10% · 화염 추가타 10%' },
      { id: 'w27', name: '달빛의 장검', icon: '🌙', lv: 25, price: { coins: 1500, gems: 6 }, rarity: 'legend', stats: { atk: 42, crit: 0.1, atkSpd: 0.08 }, desc: '공격력 +42 · 크리티컬 +10% · 공격속도 +8%' },
      { id: 'w28', name: '심연의 낫', icon: '🪝', lv: 25, price: { coins: 1500, gems: 6 }, rarity: 'legend', stats: { atk: 44, lifesteal: 0.03, coinBonus: 0.12 }, desc: '공격력 +44 · 흡혈 3% · 코인 +12%' },
      { id: 'w29', name: '천둥의 망치', icon: '⚡', lv: 30, price: { coins: 2000, gems: 9 }, rarity: 'legend', stats: { atk: 52, chain: 0.25, bossDmg: 0.15 }, desc: '공격력 +52 · 번개 연쇄 25% · 보스 피해 +15%' },
      { id: 'w30', name: '빙하의 창', icon: '❄️', lv: 30, price: { coins: 2000, gems: 9 }, rarity: 'legend', stats: { atk: 50, crit: 0.08, cdr: 0.1, atkSpd: 0.08 }, desc: '공격력 +50 · 크리티컬 +8% · 쿨타임 -10% · 공격속도 +8%' },
      { id: 'w31', name: '성운의 활', icon: '🌌', lv: 35, price: { coins: 3300, gems: 16 }, rarity: 'mythic', stats: { atk: 66, crit: 0.14, atkSpd: 0.12 }, desc: '공격력 +66 · 크리티컬 +14% · 공격속도 +12%' },
      { id: 'w32', name: '용암의 도끼', icon: '🌋', lv: 35, price: { coins: 3300, gems: 16 }, rarity: 'mythic', stats: { atk: 70, fire: 0.2, bossDmg: 0.15 }, desc: '공격력 +70 · 화염 추가타 20% · 보스 피해 +15%' },
      { id: 'w33', name: '별의 심장 지팡이', icon: '💠', lv: 40, price: { coins: 4500, gems: 22 }, rarity: 'mythic', stats: { atk: 80, cdr: 0.15, chain: 0.35, crit: 0.1 }, desc: '공격력 +80 · 쿨타임 -15% · 번개 연쇄 35% · 크리티컬 +10%' },
      { id: 'w34', name: '혼돈의 대검', icon: '🖤', lv: 40, price: { coins: 4500, gems: 22 }, rarity: 'mythic', stats: { atk: 84, crit: 0.12, lifesteal: 0.04, fire: 0.15 }, desc: '공격력 +84 · 크리티컬 +12% · 흡혈 4% · 화염 추가타 15%' },
      { id: 'w35', name: '성좌의 검', icon: '✨', lv: 50, price: { coins: 7500, gems: 36 }, rarity: 'mythic', stats: { atk: 110, crit: 0.16, bossDmg: 0.25, chain: 0.3 }, desc: '공격력 +110 · 크리티컬 +16% · 보스 피해 +25% · 번개 연쇄 30%' },
      { id: 'w36', name: '태양의 창', icon: '☀️', lv: 50, price: { coins: 7500, gems: 36 }, rarity: 'mythic', stats: { atk: 114, fire: 0.25, atkSpd: 0.12, crit: 0.1 }, desc: '공격력 +114 · 화염 추가타 25% · 공격속도 +12% · 크리티컬 +10%' },
      { id: 'w37', name: '은하의 지팡이', icon: '🌠', lv: 60, price: { coins: 11000, gems: 50 }, rarity: 'mythic', stats: { atk: 140, cdr: 0.2, chain: 0.4, crit: 0.12 }, desc: '공격력 +140 · 쿨타임 -20% · 번개 연쇄 40% · 크리티컬 +12%' },
      { id: 'w38', name: '심연의 왕검', icon: '🗡️', lv: 60, price: { coins: 11000, gems: 50 }, rarity: 'mythic', stats: { atk: 148, crit: 0.18, lifesteal: 0.05, bossDmg: 0.25 }, desc: '공격력 +148 · 크리티컬 +18% · 흡혈 5% · 보스 피해 +25%' },
      { id: 'w39', name: '시간의 별검', icon: '⏳', lv: 75, price: { coins: 18000, gems: 80 }, rarity: 'mythic', stats: { atk: 190, crit: 0.2, atkSpd: 0.2, cdr: 0.15, bossDmg: 0.3 }, desc: '공격력 +190 · 크리티컬 +20% · 공격속도 +20% · 쿨타임 -15% · 보스 피해 +30%' },
      { id: 'w40', name: '우주의 지팡이', icon: '🪐', lv: 75, price: { coins: 18000, gems: 80 }, rarity: 'mythic', stats: { atk: 186, chain: 0.5, cdr: 0.25, crit: 0.15, fire: 0.2 }, desc: '공격력 +186 · 번개 연쇄 50% · 쿨타임 -25% · 크리티컬 +15% · 화염 추가타 20%' },
      { id: 'w41', name: '창조의 별빛 검', icon: '💫', lv: 90, price: { coins: 30000, gems: 120 }, rarity: 'mythic', stats: { atk: 250, crit: 0.22, bossDmg: 0.4, fire: 0.3, lifesteal: 0.06 }, desc: '공격력 +250 · 크리티컬 +22% · 보스 피해 +40% · 화염 추가타 30% · 흡혈 6%' },
      { id: 'w42', name: '태초의 공허 지팡이', icon: '🌑', lv: 90, price: { coins: 30000, gems: 120 }, rarity: 'mythic', stats: { atk: 245, chain: 0.6, cdr: 0.3, crit: 0.18, atkSpd: 0.2 }, desc: '공격력 +245 · 번개 연쇄 60% · 쿨타임 -30% · 크리티컬 +18% · 공격속도 +20%' },
    ],
    shield: [
      { id: 'sh0', name: '없음', icon: '➖', lv: 1, price: {}, rarity: 'common', stats: {}, desc: '방어구 없음' },
      { id: 'sh1', name: '나무 방패', icon: '🪵', lv: 2, price: { coins: 50 }, rarity: 'common', stats: { hp: 20, def: 0.05 }, desc: '최대 HP +20 · 받는 피해 -5%' },
      { id: 'sh5', name: '가죽 갑옷', icon: '🧥', lv: 4, price: { coins: 95 }, rarity: 'common', stats: { hp: 30, def: 0.06, spd: 4 }, desc: '최대 HP +30 · 받는 피해 -6% · 이동속도 +4' },
      { id: 'sh2', name: '강철 방패', icon: '🛡️', lv: 6, price: { coins: 130 }, rarity: 'rare', stats: { hp: 42, def: 0.09 }, desc: '최대 HP +42 · 받는 피해 -9%' },
      { id: 'sh6', name: '사슬 갑옷', icon: '⛓️', lv: 8, price: { coins: 200 }, rarity: 'rare', stats: { hp: 55, def: 0.10, thorns: 0.10 }, desc: '최대 HP +55 · 받는 피해 -10% · 가시 반사 10%' },
      { id: 'sh3', name: '별빛 방패', icon: '💠', lv: 11, price: { coins: 320 }, rarity: 'epic', stats: { hp: 75, def: 0.13 }, desc: '최대 HP +75 · 받는 피해 -13%' },
      { id: 'sh7', name: '룬 갑옷', icon: '🛡️', lv: 15, price: { coins: 520 }, rarity: 'epic', stats: { hp: 100, def: 0.15, thorns: 0.12 }, desc: '최대 HP +100 · 받는 피해 -15% · 가시 반사 12%' },
      { id: 'sh4', name: '용의 비늘 방패', icon: '🐉', lv: 19, price: { coins: 760, gems: 5 }, rarity: 'epic', stats: { hp: 130, def: 0.18 }, desc: '최대 HP +130 · 받는 피해 -18%' },
      { id: 'sh8', name: '성채의 수호 갑옷', icon: '🏰', lv: 23, price: { coins: 1150, gems: 6 }, rarity: 'legend', stats: { hp: 170, def: 0.20, thorns: 0.18 }, desc: '최대 HP +170 · 받는 피해 -20% · 가시 반사 18%' },
      { id: 'sh9', name: '황금 기사 갑옷', icon: '🥇', lv: 28, price: { coins: 1600, gems: 8 }, rarity: 'legend', stats: { hp: 215, def: 0.22, bossDmg: 0.10 }, desc: '최대 HP +215 · 받는 피해 -22% · 보스 피해 +10%' },
      { id: 'sh10', name: '별빛 수호 갑옷', icon: '🌌', lv: 33, price: { coins: 2400, gems: 14 }, rarity: 'mythic', stats: { hp: 265, def: 0.24, cdr: 0.06 }, desc: '최대 HP +265 · 받는 피해 -24% · 스킬 쿨타임 -6%' },
      { id: 'sh11', name: '신화의 용린 갑옷', icon: '🐲', lv: 40, price: { coins: 3900, gems: 22 }, rarity: 'mythic', stats: { hp: 335, def: 0.28, thorns: 0.25 }, desc: '최대 HP +335 · 받는 피해 -28% · 가시 반사 25%' },
      { id: 'sh12', name: '천 조끼', icon: '👕', lv: 1, price: { coins: 40 }, rarity: 'common', stats: { hp: 12 }, desc: '최대 HP +12' },
      { id: 'sh13', name: '견습 망토 갑옷', icon: '🧥', lv: 1, price: { coins: 40 }, rarity: 'common', stats: { hp: 8, def: 0.02 }, desc: '최대 HP +8 · 받는 피해 -2%' },
      { id: 'sh14', name: '철판 흉갑', icon: '🛡️', lv: 5, price: { coins: 115 }, rarity: 'rare', stats: { hp: 34, def: 0.08 }, desc: '최대 HP +34 · 받는 피해 -8%' },
      { id: 'sh15', name: '민첩의 가죽옷', icon: '🥋', lv: 5, price: { coins: 115 }, rarity: 'rare', stats: { hp: 24, def: 0.05, spd: 8 }, desc: '최대 HP +24 · 받는 피해 -5% · 이동속도 +8' },
      { id: 'sh16', name: '별빛 로브', icon: '✨', lv: 10, price: { coins: 310 }, rarity: 'epic', stats: { hp: 68, def: 0.12, cdr: 0.05 }, desc: '최대 HP +68 · 받는 피해 -12% · 쿨타임 -5%' },
      { id: 'sh17', name: '수호자의 방패', icon: '🛡️', lv: 15, price: { coins: 520 }, rarity: 'epic', stats: { hp: 95, def: 0.14, bossDmg: 0.08 }, desc: '최대 HP +95 · 받는 피해 -14% · 보스 피해 +8%' },
      { id: 'sh18', name: '용암 비늘 갑옷', icon: '🌋', lv: 20, price: { coins: 800, gems: 5 }, rarity: 'epic', stats: { hp: 135, def: 0.18, thorns: 0.15 }, desc: '최대 HP +135 · 받는 피해 -18% · 가시 반사 15%' },
      { id: 'sh19', name: '성기사의 판금', icon: '🥇', lv: 25, price: { coins: 1250, gems: 7 }, rarity: 'legend', stats: { hp: 185, def: 0.21, bossDmg: 0.12 }, desc: '최대 HP +185 · 받는 피해 -21% · 보스 피해 +12%' },
      { id: 'sh20', name: '폭풍의 갑옷', icon: '🌩️', lv: 30, price: { coins: 1750, gems: 9 }, rarity: 'legend', stats: { hp: 225, def: 0.23, spd: 14, crit: 0.05 }, desc: '최대 HP +225 · 받는 피해 -23% · 이동속도 +14 · 크리티컬 +5%' },
      { id: 'sh21', name: '성운의 수호 갑옷', icon: '🌌', lv: 35, price: { coins: 2600, gems: 14 }, rarity: 'mythic', stats: { hp: 290, def: 0.25, cdr: 0.08 }, desc: '최대 HP +290 · 받는 피해 -25% · 쿨타임 -8%' },
      { id: 'sh22', name: '태양의 방패 갑옷', icon: '☀️', lv: 40, price: { coins: 4000, gems: 22 }, rarity: 'mythic', stats: { hp: 345, def: 0.27, xpBonus: 0.1 }, desc: '최대 HP +345 · 받는 피해 -27% · 경험치 +10%' },
      { id: 'sh23', name: '성좌의 갑옷', icon: '✨', lv: 50, price: { coins: 7000, gems: 35 }, rarity: 'mythic', stats: { hp: 460, def: 0.31, thorns: 0.28 }, desc: '최대 HP +460 · 받는 피해 -31% · 가시 반사 28%' },
      { id: 'sh24', name: '은하 수호 갑옷', icon: '🌠', lv: 60, price: { coins: 10500, gems: 50 }, rarity: 'mythic', stats: { hp: 610, def: 0.34, cdr: 0.12, xpBonus: 0.15 }, desc: '최대 HP +610 · 받는 피해 -34% · 쿨타임 -12% · 경험치 +15%' },
      { id: 'sh25', name: '시간의 갑주', icon: '⏳', lv: 75, price: { coins: 17000, gems: 78 }, rarity: 'mythic', stats: { hp: 840, def: 0.38, bossDmg: 0.25 }, desc: '최대 HP +840 · 받는 피해 -38% · 보스 피해 +25%' },
      { id: 'sh26', name: '창조의 성갑', icon: '💠', lv: 90, price: { coins: 28000, gems: 115 }, rarity: 'mythic', stats: { hp: 1100, def: 0.42, thorns: 0.4, bossDmg: 0.3 }, desc: '최대 HP +1100 · 받는 피해 -42% · 가시 반사 40% · 보스 피해 +30%' },
    ],
    boots: [
      { id: 'bt0', name: '초보 장화', icon: '🥾', lv: 1, price: {}, rarity: 'common', stats: {}, desc: '기본 장화' },
      { id: 'bt1', name: '가죽 장화', icon: '👟', lv: 2, price: { coins: 60 }, rarity: 'common', stats: { spd: 22 }, desc: '이동속도 +22' },
      { id: 'bt2', name: '바람 장화', icon: '🌬️', lv: 5, price: { coins: 130 }, rarity: 'rare', stats: { spd: 38, dashCd: 0.05 }, desc: '이동속도 +38 · 대시 쿨타임 -5%' },
      { id: 'bt5', name: '사냥꾼의 부츠', icon: '🥾', lv: 8, price: { coins: 200 }, rarity: 'common', stats: { spd: 36, dashCd: 0.08, atkSpd: 0.05 }, desc: '이동속도 +36 · 대시 쿨타임 -8% · 공격속도 +5%' },
      { id: 'bt3', name: '번개 장화', icon: '👢', lv: 11, price: { coins: 280 }, rarity: 'epic', stats: { spd: 52, dashCd: 0.15 }, desc: '이동속도 +52 · 대시 쿨타임 -15%' },
      { id: 'bt6', name: '얼음길 장화', icon: '❄️', lv: 15, price: { coins: 420 }, rarity: 'rare', stats: { spd: 58, dashCd: 0.12, xpBonus: 0.05 }, desc: '이동속도 +58 · 대시 쿨타임 -12% · 경험치 +5%' },
      { id: 'bt4', name: '천둥 신발', icon: '⚡', lv: 19, price: { coins: 580 }, rarity: 'legend', stats: { spd: 70, dashCd: 0.25 }, desc: '이동속도 +70 · 대시 쿨타임 -25%' },
      { id: 'bt7', name: '별길 장화', icon: '✨', lv: 24, price: { coins: 850 }, rarity: 'epic', stats: { spd: 82, dashCd: 0.30, cdr: 0.08 }, desc: '이동속도 +82 · 대시 쿨타임 -30% · 스킬 쿨타임 -8%' },
      { id: 'bt8', name: '유성 장화', icon: '☄️', lv: 30, price: { coins: 1300, gems: 8 }, rarity: 'legend', stats: { spd: 95, dashCd: 0.35, atkSpd: 0.10 }, desc: '이동속도 +95 · 대시 쿨타임 -35% · 공격속도 +10%' },
      { id: 'bt9', name: '신화의 날개 신발', icon: '🪽', lv: 38, price: { coins: 2500, gems: 16 }, rarity: 'mythic', stats: { spd: 110, dashCd: 0.40, xpBonus: 0.10 }, desc: '이동속도 +110 · 대시 쿨타임 -40% · 경험치 +10%' },
      { id: 'bt10', name: '천 장화', icon: '🧦', lv: 1, price: { coins: 40 }, rarity: 'common', stats: { spd: 10 }, desc: '이동속도 +10' },
      { id: 'bt11', name: '민첩의 장화', icon: '👟', lv: 5, price: { coins: 110 }, rarity: 'rare', stats: { spd: 34, crit: 0.03 }, desc: '이동속도 +34 · 크리티컬 +3%' },
      { id: 'bt12', name: '불꽃 장화', icon: '🔥', lv: 10, price: { coins: 280 }, rarity: 'epic', stats: { spd: 48, fire: 0.06, dashCd: 0.1 }, desc: '이동속도 +48 · 화염 추가타 6% · 대시 쿨타임 -10%' },
      { id: 'bt13', name: '별빛 발걸음', icon: '✨', lv: 10, price: { coins: 280 }, rarity: 'epic', stats: { spd: 46, xpBonus: 0.08, dashCd: 0.1 }, desc: '이동속도 +46 · 경험치 +8% · 대시 쿨타임 -10%' },
      { id: 'bt14', name: '바람의 깃장화', icon: '🪶', lv: 20, price: { coins: 620, gems: 4 }, rarity: 'epic', stats: { spd: 64, dashCd: 0.2, crit: 0.04 }, desc: '이동속도 +64 · 대시 쿨타임 -20% · 크리티컬 +4%' },
      { id: 'bt15', name: '폭풍의 장화', icon: '🌩️', lv: 25, price: { coins: 1000, gems: 6 }, rarity: 'legend', stats: { spd: 78, dashCd: 0.28, atkSpd: 0.1 }, desc: '이동속도 +78 · 대시 쿨타임 -28% · 공격속도 +10%' },
      { id: 'bt16', name: '성운의 장화', icon: '🌌', lv: 35, price: { coins: 2200, gems: 14 }, rarity: 'mythic', stats: { spd: 100, dashCd: 0.36, cdr: 0.1 }, desc: '이동속도 +100 · 대시 쿨타임 -36% · 쿨타임 -10%' },
      { id: 'bt17', name: '태양의 장화', icon: '☀️', lv: 40, price: { coins: 3400, gems: 20 }, rarity: 'mythic', stats: { spd: 108, dashCd: 0.38, atkSpd: 0.12 }, desc: '이동속도 +108 · 대시 쿨타임 -38% · 공격속도 +12%' },
      { id: 'bt18', name: '성좌의 날개 장화', icon: '✨', lv: 50, price: { coins: 6500, gems: 32 }, rarity: 'mythic', stats: { spd: 125, dashCd: 0.42, xpBonus: 0.12 }, desc: '이동속도 +125 · 대시 쿨타임 -42% · 경험치 +12%' },
      { id: 'bt19', name: '은하의 장화', icon: '🌠', lv: 60, price: { coins: 9500, gems: 46 }, rarity: 'mythic', stats: { spd: 138, dashCd: 0.46, cdr: 0.15 }, desc: '이동속도 +138 · 대시 쿨타임 -46% · 쿨타임 -15%' },
      { id: 'bt20', name: '시간의 장화', icon: '⏳', lv: 75, price: { coins: 15500, gems: 72 }, rarity: 'mythic', stats: { spd: 155, dashCd: 0.5, atkSpd: 0.2, xpBonus: 0.18 }, desc: '이동속도 +155 · 대시 쿨타임 -50% · 공격속도 +20% · 경험치 +18%' },
      { id: 'bt21', name: '창조의 날개 신발', icon: '🪽', lv: 90, price: { coins: 25000, gems: 105 }, rarity: 'mythic', stats: { spd: 175, dashCd: 0.55, cdr: 0.2, xpBonus: 0.25 }, desc: '이동속도 +175 · 대시 쿨타임 -55% · 쿨타임 -20% · 경험치 +25%' },
    ],
    ring: [
      { id: 'r0', name: '없음', icon: '➖', lv: 1, price: {}, rarity: 'common', stats: {}, desc: '장신구 없음' },
      { id: 'r1', name: '견습 반지', icon: '💍', lv: 2, price: { coins: 70 }, rarity: 'common', stats: { crit: 0.05, magnet: 30 }, desc: '크리티컬 +5% · 자석 범위 +30' },
      { id: 'r5', name: '네잎클로버 목걸이', icon: '🍀', lv: 5, price: { coins: 120 }, rarity: 'common', stats: { coinBonus: 0.10, magnet: 40, crit: 0.02 }, desc: '코인 +10% · 자석 +40 · 크리티컬 +2%' },
      { id: 'r2', name: '보석 반지', icon: '💎', lv: 7, price: { coins: 160 }, rarity: 'rare', stats: { crit: 0.07, magnet: 50 }, desc: '크리티컬 +7% · 자석 범위 +50' },
      { id: 'r6', name: '속사의 반지', icon: '⏱️', lv: 10, price: { coins: 260 }, rarity: 'rare', stats: { crit: 0.08, atkSpd: 0.08 }, desc: '크리티컬 +8% · 공격속도 +8%' },
      { id: 'r3', name: '별빛 반지', icon: '🌟', lv: 13, price: { coins: 340 }, rarity: 'epic', stats: { crit: 0.10, magnet: 80 }, desc: '크리티컬 +10% · 자석 범위 +80' },
      { id: 'r7', name: '지혜의 펜던트', icon: '📿', lv: 17, price: { coins: 560 }, rarity: 'epic', stats: { xpBonus: 0.12, cdr: 0.08 }, desc: '경험치 +12% · 스킬 쿨타임 -8%' },
      { id: 'r8', name: '불꽃의 부적', icon: '🔥', lv: 21, price: { coins: 780 }, rarity: 'epic', stats: { fire: 0.15, crit: 0.06 }, desc: '화염 추가타 15% · 크리티컬 +6%' },
      { id: 'r4', name: '황금 자석 반지', icon: '🧲', lv: 23, price: { coins: 950, gems: 10 }, rarity: 'legend', stats: { crit: 0.13, magnet: 120, atk: 6, coinBonus: 0.15 }, desc: '크리티컬 +13% · 자석 +120 · 공격력 +6 · 코인 +15%' },
      { id: 'r9', name: '번개의 목걸이', icon: '⚡', lv: 28, price: { coins: 1200, gems: 8 }, rarity: 'legend', stats: { chain: 0.35, crit: 0.10 }, desc: '번개 연쇄 35% · 크리티컬 +10%' },
      { id: 'r10', name: '생명의 부적', icon: '💖', lv: 33, price: { coins: 2100, gems: 14 }, rarity: 'mythic', stats: { lifesteal: 0.04, hp: 80, crit: 0.08 }, desc: '흡혈 4% · 최대 HP +80 · 크리티컬 +8%' },
      { id: 'r11', name: '신화의 별 반지', icon: '🌠', lv: 40, price: { coins: 3800, gems: 24 }, rarity: 'mythic', stats: { crit: 0.18, atk: 20, xpBonus: 0.15, magnet: 200 }, desc: '크리티컬 +18% · 공격력 +20 · 경험치 +15% · 자석 +200' },
      { id: 'r12', name: '견습 목걸이', icon: '📿', lv: 1, price: { coins: 50 }, rarity: 'common', stats: { crit: 0.03, coinBonus: 0.05 }, desc: '크리티컬 +3% · 코인 +5%' },
      { id: 'r13', name: '불꽃 반지', icon: '🔥', lv: 5, price: { coins: 115 }, rarity: 'rare', stats: { fire: 0.05, crit: 0.04 }, desc: '화염 추가타 5% · 크리티컬 +4%' },
      { id: 'r14', name: '생명의 반지', icon: '💖', lv: 10, price: { coins: 270 }, rarity: 'epic', stats: { hp: 45, crit: 0.05, lifesteal: 0.02 }, desc: '최대 HP +45 · 크리티컬 +5% · 흡혈 2%' },
      { id: 'r15', name: '폭풍의 반지', icon: '🌩️', lv: 15, price: { coins: 460 }, rarity: 'epic', stats: { chain: 0.2, crit: 0.06 }, desc: '번개 연쇄 20% · 크리티컬 +6%' },
      { id: 'r16', name: '탐험가의 나침반', icon: '🧭', lv: 20, price: { coins: 720, gems: 4 }, rarity: 'epic', stats: { xpBonus: 0.1, coinBonus: 0.12, magnet: 60 }, desc: '경험치 +10% · 코인 +12% · 자석 +60' },
      { id: 'r17', name: '용의 심장 목걸이', icon: '🐲', lv: 25, price: { coins: 1150, gems: 6 }, rarity: 'legend', stats: { fire: 0.18, crit: 0.1, hp: 70 }, desc: '화염 추가타 18% · 크리티컬 +10% · 최대 HP +70' },
      { id: 'r18', name: '성기사의 문장', icon: '🛡️', lv: 30, price: { coins: 1650, gems: 9 }, rarity: 'legend', stats: { bossDmg: 0.18, crit: 0.1, atk: 14 }, desc: '보스 피해 +18% · 크리티컬 +10% · 공격력 +14' },
      { id: 'r19', name: '성운의 목걸이', icon: '🌌', lv: 35, price: { coins: 2500, gems: 14 }, rarity: 'mythic', stats: { chain: 0.35, cdr: 0.1, crit: 0.1 }, desc: '번개 연쇄 35% · 쿨타임 -10% · 크리티컬 +10%' },
      { id: 'r20', name: '태양의 인장', icon: '☀️', lv: 40, price: { coins: 3800, gems: 22 }, rarity: 'mythic', stats: { fire: 0.22, bossDmg: 0.2, atk: 24 }, desc: '화염 추가타 22% · 보스 피해 +20% · 공격력 +24' },
      { id: 'r21', name: '성좌의 반지', icon: '✨', lv: 50, price: { coins: 7000, gems: 36 }, rarity: 'mythic', stats: { crit: 0.2, atk: 30, xpBonus: 0.18, magnet: 220 }, desc: '크리티컬 +20% · 공격력 +30 · 경험치 +18% · 자석 +220' },
      { id: 'r22', name: '은하의 왕관 반지', icon: '🌠', lv: 60, price: { coins: 10500, gems: 52 }, rarity: 'mythic', stats: { crit: 0.22, cdr: 0.15, atk: 40, coinBonus: 0.25 }, desc: '크리티컬 +22% · 쿨타임 -15% · 공격력 +40 · 코인 +25%' },
      { id: 'r23', name: '시간의 시계', icon: '⏳', lv: 75, price: { coins: 17500, gems: 80 }, rarity: 'mythic', stats: { critDmg: 0.4, crit: 0.18, cdr: 0.18, xpBonus: 0.2 }, desc: '치명타 피해 +40% · 크리티컬 +18% · 쿨타임 -18% · 경험치 +20%' },
      { id: 'r24', name: '창조의 별 반지', icon: '💫', lv: 90, price: { coins: 29000, gems: 118 }, rarity: 'mythic', stats: { crit: 0.25, atk: 60, bossDmg: 0.3, xpBonus: 0.25, magnet: 300 }, desc: '크리티컬 +25% · 공격력 +60 · 보스 피해 +30% · 경험치 +25% · 자석 +300' },
    ]
  };

  /* ------------------------------------------------------------- 바이옴 */
  /* v18: 바이옴마다 기본 레벨 구간 + '심연 구역(deep)' 스폰 포인트에서 고레벨 몹 출현 */
  /* v20: 10개 바이옴 — 권장 레벨(recLv)·권장 강화(recEnh)를 이정표·미니맵에 표시 */
  const BIOMES = {
    village: {
      id: 'village', name: '초록빛 들판 · 슬라임 마을', short: '마을', icon: '🌿', color: '#4ade80',
      cx: 760, cy: 1800, rx: 0, ry: 0, cap: 8, enemies: ['slime', 'slime', 'boar', 'wasp', 'goblin', 'mushroom'],
      deep: [], deepLv: 0, elite: null, boss: null, recLv: '1~3', recEnh: '기본 장비'
    },
    desert: {
      id: 'desert', name: '황금 사막 유적', short: '사막', icon: '🏜️', color: '#fbbf24',
      cx: 2500, cy: 2450, rx: 1250, ry: 760, cap: 13, enemies: ['scarab', 'mummy', 'cactusfairy', 'sandscorpion', 'dunegolem'],
      deep: ['dunegolem', 'sandscorpion', 'cactusfairy', 'mummy'], deepLv: 5, elite: 'scorpionqueen', boss: 'goldgolem', recLv: '6~10', recEnh: '+3~+5'
    },
    frost: {
      id: 'frost', name: '서리 크리스탈 숲', short: '서리 숲', icon: '❄️', color: '#38bdf8',
      cx: 2500, cy: 740, rx: 1250, ry: 720, cap: 13, enemies: ['icewolf', 'snowman', 'frostsprite', 'snowwolf', 'icegolem'],
      deep: ['icegolem', 'snowwolf', 'frostsprite', 'snowman'], deepLv: 5, elite: 'frostart', boss: 'icedragon', recLv: '10~15', recEnh: '+5~+8'
    },
    volcano: {
      id: 'volcano', name: '용암 마왕의 성', short: '용암 성', icon: '🌋', color: '#fb7185',
      cx: 4480, cy: 1650, rx: 720, ry: 1450, cap: 15, enemies: ['imp', 'firebat', 'magmaslime', 'lavagolem', 'flamepriest'],
      deep: ['lavagolem', 'flamepriest', 'magmaslime', 'firebat'], deepLv: 5, elite: 'flameknight', boss: 'demonking', recLv: '16~25', recEnh: '+8~+12'
    },
    science: {
      id: 'science', name: '별빛 과학 연구소', short: '연구소', icon: '🔬', color: '#22d3ee',
      cx: 5820, cy: 790, rx: 560, ry: 700, cap: 13, enemies: ['magnetbot', 'steamjelly', 'circuitbat', 'researchdrone', 'plasmabot'],
      deep: ['plasmabot', 'researchdrone', 'circuitbat', 'magnetbot'], deepLv: 5, elite: 'magnetgolem', boss: 'moondragon', recLv: '22~31', recEnh: '+12~+15'
    },
    heritage: {
      id: 'heritage', name: '헤리티지 왕국', short: '왕국', icon: '🏛️', color: '#f59e0b',
      cx: 5820, cy: 2410, rx: 560, ry: 700, cap: 13, enemies: ['mappixie', 'terracotta', 'brushgolem', 'relicguard', 'celadongoblin'],
      deep: ['celadongoblin', 'relicguard', 'brushgolem', 'terracotta'], deepLv: 5, elite: 'mapguardian', boss: 'chronoknight', recLv: '26~36', recEnh: '+14~+18'
    },
    library: {
      id: 'library', name: '이야기 도서관 숲', short: '도서관', icon: '📚', color: '#34d399',
      cx: 7420, cy: 790, rx: 540, ry: 690, cap: 14, enemies: ['bookworm', 'storyfox', 'pageowl', 'inkripper', 'paperdragon'],
      deep: ['inkripper', 'paperdragon', 'pageowl', 'storyfox'], deepLv: 5, elite: 'storykeeper', boss: 'bookwyrm', recLv: '30~40', recEnh: '+16~+20'
    },
    wordcloud: {
      id: 'wordcloud', name: '낱말 구름 성', short: '구름 성', icon: '☁️', color: '#a78bfa',
      cx: 7420, cy: 2410, rx: 540, ry: 690, cap: 14, enemies: ['wordpuff', 'hangulbee', 'spellspirit', 'cloudslime', 'starsiren', 'thunderraven'],
      deep: ['thunderraven', 'starsiren', 'cloudslime', 'spellspirit'], deepLv: 5, elite: 'wordqueen', boss: 'hangeulking', recLv: '34~45', recEnh: '+18~+22'
    },
    /* v20 신규 엔드게임 바이옴 2종 */
    skycastle: {
      id: 'skycastle', name: '천공의 별빛 성채', short: '천공 성채', icon: '🏰', color: '#fde047',
      cx: 8760, cy: 900, rx: 620, ry: 840, cap: 15, enemies: ['starknight', 'cloudlion', 'sunbird', 'cometwheel', 'astralmage'],
      deep: ['astralmage', 'cometwheel', 'sunbird', 'starknight'], deepLv: 8, elite: 'skywarden', boss: 'stararchon', recLv: '46~58', recEnh: '+22~+26'
    },
    abyss: {
      id: 'abyss', name: '심연의 어둠 요새', short: '심연 요새', icon: '🕳️', color: '#6366f1',
      cx: 8760, cy: 2840, rx: 620, ry: 840, cap: 15, enemies: ['shadowhound', 'voidling', 'doomknight', 'nightbat', 'abyssmage'],
      deep: ['abyssmage', 'doomknight', 'voidling', 'nightbat'], deepLv: 8, elite: 'abyssqueen', boss: 'abysslord', recLv: '58~74', recEnh: '+26~+30'
    }
  };

  /* ------------------------------------------------------------- 몬스터 (v18: 레벨·등급별 능력치 곡선) */
  /* v20 난이도·보상 계수: v19 대비 몬스터 체력 +12~35%·공격 +10~37%(고레벨일수록 가파름) · 공격 주기·예고 소폭 강화 ·
     잡몹 코인 드롭은 대폭 감소(0.62→0.42)해 코인의 주된 출처를 '퀴즈 정답'으로 만든다 */
  const DIFF = { hp: 1.38, atk: 1.34, lateHp: 0.26, lateAtk: 0.20, atkCd: 0.86, windup: 0.88, aggro: 1.16, coin: 0.42, xp: 0.85, gem: 0.55 };
  /* 레벨 L 기준 기본 능력치 — 개성에 따라 mod(체력·공격·경험치·코인 배율)로 조정 */
  function lvStats(lv, mod) {
    mod = mod || {};
    const L = Math.max(1, lv | 0);
    const late = Math.min(1, L / 40);   /* 고레벨 구간·필드 보스일수록 조금 더 단단하게 */
    const hpK = DIFF.hp + DIFF.lateHp * late;
    const atkK = DIFF.atk + DIFF.lateAtk * late;
    return {
      hp: Math.max(1, Math.round((34 + 9 * L + 0.62 * L * L) * (mod.hp || 1) * hpK)),
      atk: Math.max(1, Math.round((6 + 1.05 * L + 0.028 * L * L) * (mod.atk || 1) * atkK)),
      xp: Math.max(1, Math.round((8 + 3 * L + 0.08 * L * L) * (mod.xp || 1) * DIFF.xp)),
      coin: Math.max(1, Math.round((5 + 1.2 * L + 0.05 * L * L) * (mod.coin || mod.xp || 1) * DIFF.coin))
    };
  }
  /* 패턴(pattern): dash(돌진) slam(점프 강타) spin(회전 소용돌이) fan(부채꼴 탄막) bolt(낙뢰) —
     blink: 순간이동 · healPulse: 주변 몹 회복 · zigzag: 지그재그 급습 · hover: 부유 · heavy: 묵직한 발구름 */
  const MONSTERS = {
    /* --- 🌿 마을 (Lv.1~3 안전 구간) --- */
    /* v20: 시작 마을은 더욱 안전하게 (Lv.1~3 — 처음 하는 4학년이 조작·퀴즈를 익히기 좋게 약화) */
    slime:    { name: '초록 슬라임', lv: 1, mod: { hp: .72, atk: .78, xp: .8, coin: .7 }, spd: 64, r: 24, gem: 0.02, aggro: 280, range: 46, atkCd: 1.35, windup: 0.34, color: '#4ade80', ai: 'hop' },
    boar:     { name: '들멧돼지', lv: 2, mod: { hp: .92, atk: .92 }, spd: 108, r: 28, gem: 0.02, aggro: 300, range: 54, atkCd: 1.5, windup: 0.38, color: '#b45309', ai: 'charger', pattern: 'dash' },
    wasp:     { name: '꿀벌 독침', lv: 2, mod: { hp: .72, atk: .86 }, spd: 136, r: 21, gem: 0.02, aggro: 330, range: 250, atkCd: 2.0, windup: 0.34, ranged: true, projSpd: 290, color: '#facc15', zigzag: true },
    goblin:   { name: '고블린 약탈꾼', lv: 2, mod: { hp: .82, atk: .9 }, spd: 148, r: 22, gem: 0.03, aggro: 310, range: 50, atkCd: 1.15, windup: 0.3, color: '#65a30d', ai: 'strafe' },
    mushroom: { name: '독버섯 포자', lv: 3, mod: { hp: 1.0, atk: .82 }, spd: 60, r: 26, gem: 0.03, aggro: 310, range: 260, atkCd: 2.4, windup: 0.5, ranged: true, projSpd: 260, color: '#c026d3', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.34, hover: true },

    /* --- 🏜️ 사막 (Lv.6~10 / 심연 11~15) --- */
    scarab:    { name: '사막 풍뎅이', lv: 6, mod: { hp: .95, atk: .95 }, spd: 96, r: 24, gem: 0.03, aggro: 330, range: 48, atkCd: 1.3, windup: 0.32, color: '#0d9488', heavy: true },
    mummy:     { name: '미라 병사', lv: 7, mod: { hp: 1.1, atk: 1.0 }, spd: 78, r: 28, gem: 0.04, aggro: 340, range: 54, atkCd: 1.5, windup: 0.40, color: '#e7e5e4' },
    cactusfairy: { name: '선인장 요정', lv: 8, mod: { hp: .85, atk: .95 }, spd: 128, r: 22, gem: 0.05, aggro: 360, range: 285, atkCd: 1.9, windup: 0.42, ranged: true, projSpd: 310, color: '#22c55e', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.30, hover: true },
    sandscorpion: { name: '모래 전갈', lv: 9, mod: { hp: 1.0, atk: 1.1 }, spd: 168, r: 25, gem: 0.05, aggro: 370, range: 56, atkCd: 1.1, windup: 0.28, color: '#d97706', ai: 'strafe', pattern: 'dash' },
    dunegolem: { name: '모래 골렘', lv: 10, mod: { hp: 1.25, atk: 1.0 }, spd: 66, r: 36, gem: 0.06, aggro: 320, range: 66, atkCd: 1.8, windup: 0.50, color: '#d6b25e', heavy: true },

    /* --- ❄️ 서리 숲 (Lv.10~15 / 심연 15~20) --- */
    icewolf:   { name: '얼음 늑대', lv: 10, mod: { hp: .95, atk: 1.0 }, spd: 165, r: 26, gem: 0.04, aggro: 380, range: 54, atkCd: 1.2, windup: 0.30, color: '#93c5fd', ai: 'charger', pattern: 'dash' },
    snowman:   { name: '눈사람 마법사', lv: 12, mod: { hp: 1.1, atk: 1.0 }, spd: 74, r: 32, gem: 0.05, aggro: 360, range: 280, atkCd: 2.2, windup: 0.45, ranged: true, projSpd: 280, color: '#e0f2fe' },
    frostsprite: { name: '서리 정령', lv: 12, mod: { hp: .85, atk: 1.0 }, spd: 140, r: 22, gem: 0.06, aggro: 360, range: 250, atkCd: 1.7, windup: 0.35, ranged: true, projSpd: 320, color: '#67e8f9', hover: true },
    snowwolf:  { name: '눈늑대', lv: 13, mod: { hp: .9, atk: 1.05 }, spd: 186, r: 26, gem: 0.05, aggro: 400, range: 54, atkCd: 1.0, windup: 0.26, color: '#bae6fd', ai: 'charger', pattern: 'dash', zigzag: true },
    icegolem:  { name: '얼음 골렘', lv: 15, mod: { hp: 1.35, atk: 1.0 }, spd: 68, r: 36, gem: 0.07, aggro: 340, range: 66, atkCd: 1.75, windup: 0.50, color: '#7dd3fc', heavy: true, pattern: 'slam' },

    /* --- 🌋 용암 성 (Lv.16~20 / 심연 21~25) --- */
    imp:       { name: '불꽃 임프', lv: 16, mod: { hp: .9, atk: 1.05 }, spd: 130, r: 24, gem: 0.06, aggro: 380, range: 270, atkCd: 1.9, windup: 0.40, ranged: true, projSpd: 300, color: '#f87171' },
    firebat:   { name: '화염 박쥐', lv: 17, mod: { hp: .8, atk: 1.0 }, spd: 190, r: 22, gem: 0.05, aggro: 400, range: 50, atkCd: 1.1, windup: 0.25, color: '#c084fc', ai: 'charger', pattern: 'dash', zigzag: true },
    magmaslime: { name: '용암 슬라임', lv: 18, mod: { hp: 1.0, atk: 1.0 }, spd: 78, r: 26, gem: 0.06, aggro: 340, range: 50, atkCd: 1.35, windup: 0.34, color: '#f97316', ai: 'hop' },
    lavagolem: { name: '용암 골렘', lv: 19, mod: { hp: 1.25, atk: 1.0 }, spd: 76, r: 38, gem: 0.08, aggro: 340, range: 70, atkCd: 1.9, windup: 0.55, color: '#f97316', heavy: true },
    flamepriest: { name: '불꽃 주술사', lv: 20, mod: { hp: .85, atk: 1.1 }, spd: 124, r: 24, gem: 0.07, aggro: 380, range: 280, atkCd: 2.0, windup: 0.45, ranged: true, projSpd: 300, color: '#fb7185', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.32, blink: true },

    /* --- 🔬 별빛 과학 연구소 (Lv.22~26 / 심연 27~31) --- */
    magnetbot: { name: '자석 로봇', lv: 22, mod: { hp: 1.0, atk: 1.0 }, spd: 120, r: 24, gem: 0.06, aggro: 360, range: 52, atkCd: 1.3, windup: 0.32, color: '#22d3ee' },
    steamjelly: { name: '증기 젤리', lv: 23, mod: { hp: 1.05, atk: 1.0 }, spd: 102, r: 26, gem: 0.06, aggro: 360, range: 250, atkCd: 1.9, windup: 0.36, ranged: true, projSpd: 300, color: '#bae6fd', hover: true },
    circuitbat: { name: '회로 박쥐', lv: 24, mod: { hp: .85, atk: 1.0 }, spd: 186, r: 22, gem: 0.05, aggro: 400, range: 50, atkCd: 1.15, windup: 0.26, color: '#67e8f9', ai: 'charger', pattern: 'dash', zigzag: true },
    researchdrone: { name: '연구 드론', lv: 24, mod: { hp: .8, atk: 1.0 }, spd: 150, r: 22, gem: 0.07, aggro: 380, range: 300, atkCd: 1.7, windup: 0.40, ranged: true, projSpd: 340, color: '#22d3ee', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.28, hover: true },
    plasmabot: { name: '플라즈마 봇', lv: 26, mod: { hp: 1.25, atk: 1.05 }, spd: 108, r: 28, gem: 0.08, aggro: 360, range: 64, atkCd: 1.6, windup: 0.50, color: '#818cf8', ai: 'brute', pattern: 'spin', heavy: true },

    /* --- 🏛️ 헤리티지 왕국 (Lv.26~31 / 심연 31~36) --- */
    mappixie:  { name: '지도 요정', lv: 26, mod: { hp: .85, atk: 1.0 }, spd: 136, r: 22, gem: 0.06, aggro: 360, range: 250, atkCd: 1.7, windup: 0.36, ranged: true, projSpd: 310, color: '#f472b6', hover: true },
    terracotta: { name: '토기 병사', lv: 27, mod: { hp: 1.1, atk: 1.0 }, spd: 92, r: 27, gem: 0.06, aggro: 340, range: 56, atkCd: 1.45, windup: 0.38, color: '#c2703d', heavy: true },
    brushgolem: { name: '먹붓 골렘', lv: 28, mod: { hp: 1.25, atk: 1.0 }, spd: 80, r: 36, gem: 0.07, aggro: 340, range: 68, atkCd: 1.8, windup: 0.5, color: '#475569', heavy: true },
    relicguard: { name: '유물 수호병', lv: 29, mod: { hp: 1.3, atk: 1.0 }, spd: 84, r: 30, gem: 0.08, aggro: 350, range: 62, atkCd: 1.5, windup: 0.45, color: '#f59e0b', heavy: true, pattern: 'slam' },
    celadongoblin: { name: '청자 도깨비', lv: 31, mod: { hp: .95, atk: 1.05 }, spd: 170, r: 24, gem: 0.08, aggro: 380, range: 52, atkCd: 1.05, windup: 0.26, color: '#14b8a6', ai: 'strafe', blink: true },

    /* --- 📚 이야기 도서관 숲 (Lv.30~35 / 심연 35~40) --- */
    bookworm:  { name: '책벌레', lv: 30, mod: { hp: 1.0, atk: 1.0 }, spd: 112, r: 25, gem: 0.06, aggro: 360, range: 54, atkCd: 1.35, windup: 0.32, color: '#34d399' },
    storyfox:  { name: '이야기 여우', lv: 31, mod: { hp: .9, atk: 1.05 }, spd: 174, r: 24, gem: 0.06, aggro: 390, range: 52, atkCd: 1.2, windup: 0.28, color: '#fb923c', ai: 'charger', pattern: 'dash' },
    pageowl:   { name: '종이 부엉이', lv: 32, mod: { hp: .85, atk: 1.0 }, spd: 116, r: 26, gem: 0.05, aggro: 370, range: 260, atkCd: 1.8, windup: 0.36, ranged: true, projSpd: 300, color: '#fde68a', hover: true },
    inkripper: { name: '잉크 도깨비', lv: 33, mod: { hp: .95, atk: 1.1 }, spd: 196, r: 23, gem: 0.07, aggro: 400, range: 50, atkCd: 1.0, windup: 0.24, color: '#4338ca', ai: 'charger', pattern: 'dash', zigzag: true },
    paperdragon: { name: '종이 드래곤', lv: 35, mod: { hp: 1.05, atk: 1.0 }, spd: 120, r: 30, gem: 0.09, aggro: 380, range: 270, atkCd: 1.9, windup: 0.45, ranged: true, projSpd: 300, color: '#fde68a', ai: 'ranged', pattern: 'fan', fanN: 5, fanSpread: 0.55, hover: true },

    /* --- ☁️ 낱말 구름 성 (Lv.34~40 / 심연 39~45) --- */
    wordpuff:  { name: '낱말 구름', lv: 34, mod: { hp: 1.0, atk: 1.0 }, spd: 100, r: 26, gem: 0.06, aggro: 360, range: 56, atkCd: 1.4, windup: 0.34, color: '#e0e7ff', heavy: true },
    hangulbee: { name: '한글 꿀벌', lv: 35, mod: { hp: .8, atk: 1.0 }, spd: 158, r: 21, gem: 0.05, aggro: 390, range: 255, atkCd: 1.7, windup: 0.3, ranged: true, projSpd: 320, color: '#fbbf24', zigzag: true },
    spellspirit: { name: '맞춤법 정령', lv: 36, mod: { hp: 1.0, atk: 1.05 }, spd: 118, r: 24, gem: 0.06, aggro: 370, range: 54, atkCd: 1.3, windup: 0.32, color: '#c4b5fd' },
    cloudslime: { name: '구름 슬라임', lv: 37, mod: { hp: 1.1, atk: .95 }, spd: 96, r: 28, gem: 0.07, aggro: 360, range: 58, atkCd: 1.5, windup: 0.36, color: '#e0e7ff', ai: 'hop', pattern: 'spin' },
    starsiren: { name: '별빛 세이렌', lv: 38, mod: { hp: .95, atk: 1.05 }, spd: 126, r: 26, gem: 0.09, aggro: 400, range: 290, atkCd: 1.9, windup: 0.45, ranged: true, projSpd: 310, color: '#c4b5fd', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.26, hover: true, healPulse: true, blink: true },
    thunderraven: { name: '번개 까마귀', lv: 40, mod: { hp: .9, atk: 1.15 }, spd: 206, r: 24, gem: 0.10, aggro: 420, range: 56, atkCd: 1.0, windup: 0.24, color: '#facc15', ai: 'charger', pattern: 'bolt', zigzag: true },

    /* --- 🏰 천공의 별빛 성채 (v20 신규 · Lv.46~56 / 심연 54~58 · 권장 강화 +22~+26) --- */
    starknight: { name: '별빛 기사', lv: 46, mod: { hp: 1.05, atk: 1.05 }, spd: 120, r: 28, gem: 0.09, aggro: 390, range: 58, atkCd: 1.25, windup: 0.30, color: '#fde047', ai: 'strafe', art: 'knight' },
    cloudlion:  { name: '구름 사자', lv: 48, mod: { hp: 1.15, atk: 1.05 }, spd: 152, r: 30, gem: 0.10, aggro: 400, range: 60, atkCd: 1.2, windup: 0.28, color: '#e0e7ff', ai: 'charger', pattern: 'dash', art: 'beast' },
    sunbird:    { name: '태양 새', lv: 50, mod: { hp: .88, atk: 1.08 }, spd: 174, r: 24, gem: 0.10, aggro: 410, range: 290, atkCd: 1.6, windup: 0.36, ranged: true, projSpd: 330, color: '#fbbf24', ai: 'ranged', pattern: 'fan', fanN: 3, fanSpread: 0.3, hover: true, art: 'bird' },
    cometwheel: { name: '혜성 수레', lv: 52, mod: { hp: 1.12, atk: 1.08 }, spd: 106, r: 30, gem: 0.11, aggro: 390, range: 62, atkCd: 1.4, windup: 0.38, color: '#f97316', ai: 'brute', pattern: 'spin', art: 'wheel' },
    astralmage: { name: '성좌 마법사', lv: 55, mod: { hp: .92, atk: 1.16 }, spd: 128, r: 26, gem: 0.13, aggro: 420, range: 300, atkCd: 1.8, windup: 0.42, ranged: true, projSpd: 330, color: '#a78bfa', ai: 'ranged', pattern: 'fan', fanN: 5, fanSpread: 0.5, hover: true, blink: true, art: 'mage' },

    /* --- 🕳️ 심연의 어둠 요새 (v20 신규 · Lv.58~70 / 심연 66~72 · 권장 강화 +26~+30) --- */
    shadowhound: { name: '그림자 사냥개', lv: 58, mod: { hp: .98, atk: 1.12 }, spd: 194, r: 26, gem: 0.11, aggro: 420, range: 56, atkCd: 1.0, windup: 0.24, color: '#4c1d95', ai: 'charger', pattern: 'dash', zigzag: true, art: 'beast' },
    nightbat:    { name: '심연 박쥐', lv: 60, mod: { hp: .86, atk: 1.08 }, spd: 200, r: 22, gem: 0.10, aggro: 420, range: 50, atkCd: 1.05, windup: 0.24, color: '#7c3aed', ai: 'charger', pattern: 'dash', zigzag: true, art: 'bird' },
    voidling:    { name: '공허 정령', lv: 62, mod: { hp: 1.05, atk: 1.12 }, spd: 114, r: 28, gem: 0.12, aggro: 390, range: 250, atkCd: 1.8, windup: 0.36, ranged: true, projSpd: 330, color: '#6366f1', hover: true, art: 'spirit' },
    doomknight:  { name: '파멸 기사', lv: 65, mod: { hp: 1.28, atk: 1.16 }, spd: 124, r: 32, gem: 0.14, aggro: 400, range: 64, atkCd: 1.3, windup: 0.34, color: '#312e81', ai: 'strafe', pattern: 'slam', heavy: true, art: 'knight' },
    abyssmage:   { name: '심연 마도사', lv: 68, mod: { hp: .96, atk: 1.2 }, spd: 132, r: 28, gem: 0.15, aggro: 430, range: 310, atkCd: 1.8, windup: 0.42, ranged: true, projSpd: 340, color: '#8b5cf6', ai: 'ranged', pattern: 'fan', fanN: 5, fanSpread: 0.55, hover: true, blink: true, art: 'mage' },

    /* --- ⭐ 엘리트 (방어막 보유 · Lv.5~66) --- */
    slimeking:    { name: '왕 슬라임', lv: 5, mod: { hp: 4.5, atk: 1.5, xp: 5, coin: 5 }, spd: 82, r: 46, gem: 2, aggro: 330, range: 72, atkCd: 1.5, windup: 0.5, elite: true, shield: true, color: '#22c55e' },
    scorpionqueen:{ name: '전갈 여왕', lv: 13, mod: { hp: 4.0, atk: 1.5, xp: 4.5, coin: 4.5 }, spd: 122, r: 48, gem: 3, aggro: 360, range: 74, atkCd: 1.4, windup: 0.4, elite: true, shield: true, color: '#b45309' },
    frostart:     { name: '서리 여왕 정령', lv: 18, mod: { hp: 4.0, atk: 1.5, xp: 4.0, coin: 4.0 }, spd: 130, r: 50, gem: 5, aggro: 380, range: 300, atkCd: 1.8, windup: 0.4, ranged: true, projSpd: 300, elite: true, shield: true, color: '#38bdf8' },
    flameknight:  { name: '화염 기사', lv: 23, mod: { hp: 4.3, atk: 1.4, xp: 3.5, coin: 3.5 }, spd: 146, r: 50, gem: 8, aggro: 400, range: 80, atkCd: 1.3, windup: 0.38, elite: true, shield: true, color: '#ef4444' },
    magnetgolem:  { name: '자석 골렘', lv: 27, mod: { hp: 3.1, atk: 1.35, xp: 3.0, coin: 3.0 }, spd: 120, r: 50, gem: 7, aggro: 380, range: 78, atkCd: 1.35, windup: 0.4, elite: true, shield: true, color: '#0ea5e9' },
    mapguardian:  { name: '지도 수호자', lv: 30, mod: { hp: 2.9, atk: 1.2, xp: 3.0, coin: 3.0 }, spd: 128, r: 50, gem: 8, aggro: 380, range: 290, atkCd: 1.7, windup: 0.4, ranged: true, projSpd: 310, elite: true, shield: true, color: '#f59e0b' },
    storykeeper:  { name: '이야기 사서', lv: 34, mod: { hp: 2.25, atk: 1.05, xp: 2.8, coin: 2.8 }, spd: 124, r: 50, gem: 7, aggro: 380, range: 285, atkCd: 1.75, windup: 0.4, ranged: true, projSpd: 300, elite: true, shield: true, color: '#34d399' },
    wordqueen:    { name: '낱말 여왕', lv: 38, mod: { hp: 2.05, atk: 1.05, xp: 2.8, coin: 2.8 }, spd: 122, r: 50, gem: 8, aggro: 380, range: 78, atkCd: 1.35, windup: 0.4, elite: true, shield: true, color: '#a78bfa' },
    skywarden:    { name: '천공의 수호기사', lv: 52, mod: { hp: 3.2, atk: 1.5, xp: 3.2, coin: 3.2 }, spd: 134, r: 52, gem: 14, aggro: 400, range: 300, atkCd: 1.6, windup: 0.38, ranged: true, projSpd: 320, elite: true, shield: true, color: '#fde047', art: 'knight' },
    abyssqueen:   { name: '심연의 여왕', lv: 66, mod: { hp: 3.0, atk: 1.55, xp: 3.2, coin: 3.2 }, spd: 138, r: 54, gem: 18, aggro: 420, range: 84, atkCd: 1.25, windup: 0.36, elite: true, shield: true, color: '#7c3aed', art: 'mage' },

    /* --- 👑 보스 (단계별 방어막 · Lv.12~74) --- */
    goldgolem: { name: '황금 사막 골렘', lv: 12, mod: { hp: 16.3, atk: 2.3, xp: 9.5, coin: 22 }, spd: 72, r: 76, gem: 15, aggro: 620, range: 110, atkCd: 1.9, windup: 0.6, boss: true, phases: [1, 0.66, 0.33], color: '#eab308' },
    icedragon: { name: '서리 드래곤', lv: 17, mod: { hp: 15.6, atk: 2.2, xp: 8.5, coin: 21 }, spd: 96, r: 78, gem: 22, aggro: 660, range: 130, atkCd: 1.7, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#7dd3fc' },
    demonking: { name: '용암 마왕', lv: 25, mod: { hp: 15.8, atk: 2.0, xp: 8, coin: 24 }, spd: 108, r: 84, gem: 40, aggro: 720, range: 130, atkCd: 1.6, windup: 0.5, boss: true, phases: [1, 0.6, 0.3], color: '#f43f5e' },
    moondragon:{ name: '달빛 드래곤', lv: 28, mod: { hp: 11.4, atk: 1.5, xp: 5.5, coin: 16 }, spd: 104, r: 78, gem: 32, aggro: 680, range: 130, atkCd: 1.65, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#a78bfa' },
    chronoknight:{ name: '시간의 기사', lv: 31, mod: { hp: 10.5, atk: 1.5, xp: 5.2, coin: 15.5 }, spd: 116, r: 82, gem: 36, aggro: 700, range: 125, atkCd: 1.55, windup: 0.5, boss: true, phases: [1, 0.66, 0.33], color: '#fbbf24' },
    bookwyrm:  { name: '책의 용', lv: 35, mod: { hp: 9.0, atk: 1.35, xp: 4.2, coin: 13 }, spd: 100, r: 80, gem: 34, aggro: 690, range: 130, atkCd: 1.7, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#34d399' },
    hangeulking:{ name: '한글 대왕', lv: 40, mod: { hp: 7.6, atk: 1.4, xp: 3.7, coin: 11 }, spd: 110, r: 84, gem: 40, aggro: 710, range: 128, atkCd: 1.6, windup: 0.5, boss: true, phases: [1, 0.6, 0.3], color: '#a78bfa' },
    stararchon: { name: '별빛 대천사', lv: 58, mod: { hp: 13, atk: 2.3, xp: 8, coin: 20 }, spd: 118, r: 86, gem: 55, aggro: 720, range: 320, atkCd: 1.5, windup: 0.46, boss: true, ranged: true, projSpd: 340, phases: [1, 0.6, 0.3], color: '#fde047', art: 'boss' },
    abysslord:  { name: '심연의 군주', lv: 74, mod: { hp: 15, atk: 2.4, xp: 9, coin: 22 }, spd: 118, r: 90, gem: 75, aggro: 740, range: 135, atkCd: 1.45, windup: 0.44, boss: true, phases: [1, 0.6, 0.3], color: '#4c1d95', art: 'boss' },

    /* --- 🐉 필드 보스 (v18 신규 · 고레벨 사냥터 · Lv.15~45) --- */
    cactustitan:   { name: '선인장 거인왕', lv: 15, mod: { hp: 11, atk: 2.4, xp: 8, coin: 14 }, spd: 72, r: 70, gem: 14, aggro: 600, range: 120, atkCd: 1.9, windup: 0.6, boss: true, phases: [1, 0.65, 0.3], color: '#16a34a' },
    frostbehemoth: { name: '빙하 괴수', lv: 22, mod: { hp: 12, atk: 2.1, xp: 7.5, coin: 14 }, spd: 84, r: 78, gem: 18, aggro: 640, range: 130, atkCd: 1.8, windup: 0.55, boss: true, phases: [1, 0.65, 0.3], color: '#38bdf8' },
    magmaoverlord: { name: '용암 대군주', lv: 30, mod: { hp: 14, atk: 2.1, xp: 8, coin: 16 }, spd: 96, r: 84, gem: 24, aggro: 680, range: 135, atkCd: 1.7, windup: 0.55, boss: true, phases: [1, 0.6, 0.3], color: '#f97316' },
    tempestqueen:  { name: '폭풍의 여왕', lv: 45, mod: { hp: 15, atk: 2.0, xp: 8, coin: 16 }, spd: 120, r: 80, gem: 30, aggro: 720, range: 320, atkCd: 1.7, windup: 0.5, boss: true, ranged: true, projSpd: 340, phases: [1, 0.6, 0.3], color: '#a78bfa' },
    cometbeast:    { name: '혜성 괴수', lv: 62, mod: { hp: 13, atk: 2.3, xp: 8, coin: 16 }, spd: 104, r: 82, gem: 34, aggro: 700, range: 130, atkCd: 1.65, windup: 0.5, boss: true, phases: [1, 0.65, 0.3], color: '#f97316', art: 'boss' },
    voiddragon:    { name: '공허의 용', lv: 78, mod: { hp: 14, atk: 2.3, xp: 8, coin: 18 }, spd: 112, r: 88, gem: 45, aggro: 720, range: 330, atkCd: 1.55, windup: 0.46, boss: true, ranged: true, projSpd: 340, phases: [1, 0.6, 0.3], color: '#6366f1', art: 'dragon' },

    dummy:     { name: '허수아비', lv: 1, hp: 99999, atk: 0, spd: 0, r: 30, xp: 0, coin: 0, gem: 0, aggro: 0, range: 0, atkCd: 99, windup: 1, passive: true, color: '#d97706' }
  };

  /* 레벨 곡선으로 hp·atk·xp·coin 채우기 (mod 가 있는 몬스터만) */
  (function () {
    for (const k in MONSTERS) {
      const m = MONSTERS[k];
      m.lv = m.lv || 1;
      if (m.mod) {
        const st = lvStats(m.lv, m.mod);
        m.hp = st.hp; m.atk = st.atk; m.xp = st.xp; m.coin = st.coin;
        delete m.mod;
      }
    }
  })();

  /* ------------------------------------------------------------- 월드 (v20: 8000×3200 → 10400×3840 · 10개 바이옴) */
  const WORLD = { w: 10400, h: 3840, tile: 80, cols: 130, rows: 48 };
  const START = { x: 760, y: 1930 };

  const POI = {
    plaza: { x: 760, y: 1800, r: 420 },
    fountain: { x: 760, y: 1800 },
    shopNpc: { x: 1050, y: 1716 },
    forgeNpc: { x: 1050, y: 1916 },
    spring: { x: 520, y: 1660 },
    dummy: { x: 760, y: 1450 },
    pads: [
      { id: 'pad-desert', x: 420, y: 1600, to: { x: 1800, y: 2480 }, label: '사막', icon: '🏜️', color: '#fbbf24' },
      { id: 'pad-frost',  x: 420, y: 2000, to: { x: 1800, y: 800 },  label: '서리 숲', icon: '❄️', color: '#38bdf8' },
      { id: 'pad-volcano', x: 1120, y: 2090, to: { x: 3960, y: 1650 }, label: '용암 성', icon: '🌋', color: '#fb7185' },
      { id: 'pad-home-d', x: 1800, y: 2520, to: { x: 760, y: 1950 },  label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-home-f', x: 1800, y: 760,  to: { x: 760, y: 1780 },  label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-home-v', x: 3960, y: 1610, to: { x: 760, y: 1860 },  label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-science', x: 1200, y: 1400, to: { x: 5460, y: 790 },  label: '연구소', icon: '🔬', color: '#22d3ee' },
      { id: 'pad-heritage', x: 760, y: 2380, to: { x: 5460, y: 2410 }, label: '왕국', icon: '🏛️', color: '#f59e0b' },
      { id: 'pad-home-sci', x: 5400, y: 1050, to: { x: 760, y: 1900 }, label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-home-her', x: 5400, y: 2670, to: { x: 760, y: 1900 }, label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-library', x: 1200, y: 1700, to: { x: 7020, y: 790 }, label: '도서관 숲', icon: '📚', color: '#34d399' },
      { id: 'pad-wordcloud', x: 1060, y: 2200, to: { x: 7020, y: 2410 }, label: '구름 성', icon: '☁️', color: '#a78bfa' },
      { id: 'pad-home-lib', x: 6900, y: 1050, to: { x: 760, y: 1900 }, label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-home-wc', x: 6900, y: 2670, to: { x: 760, y: 1900 }, label: '마을', icon: '🏠', color: '#4ade80' },
      /* v20 신규 엔드게임 바이옴 포탈 */
      { id: 'pad-skycastle', x: 1300, y: 1250, to: { x: 8300, y: 900 }, label: '천공 성채', icon: '🏰', color: '#fde047' },
      { id: 'pad-abyss', x: 1340, y: 2350, to: { x: 8300, y: 2840 }, label: '심연 요새', icon: '🕳️', color: '#6366f1' },
      { id: 'pad-home-sky', x: 8160, y: 900, to: { x: 760, y: 1950 }, label: '마을', icon: '🏠', color: '#4ade80' },
      { id: 'pad-home-abyss', x: 8160, y: 2840, to: { x: 760, y: 1950 }, label: '마을', icon: '🏠', color: '#4ade80' }
    ],
    chests: [
      { x: 2120, y: 2160 }, { x: 2680, y: 2880 }, { x: 3200, y: 2200 }, { x: 2260, y: 2760 },
      { x: 2020, y: 480 },  { x: 2620, y: 1120 }, { x: 3220, y: 800 },  { x: 2380, y: 1000 },
      { x: 4080, y: 1240 }, { x: 4360, y: 2320 }, { x: 4960, y: 900 },  { x: 4920, y: 2520 },
      { x: 5560, y: 320 },  { x: 6160, y: 460 },  { x: 6120, y: 1250 }, { x: 5480, y: 1260 },
      { x: 5560, y: 1960 }, { x: 6180, y: 2020 }, { x: 6160, y: 2560 }, { x: 5520, y: 2820 },
      { x: 7180, y: 330 },  { x: 7760, y: 470 },  { x: 7720, y: 1240 }, { x: 7060, y: 1260 },
      { x: 7160, y: 1960 }, { x: 7780, y: 2040 }, { x: 7760, y: 2560 }, { x: 7100, y: 2840 },
      { x: 8360, y: 380 },  { x: 9160, y: 520 },  { x: 9200, y: 1500 }, { x: 8400, y: 1420 },
      { x: 8360, y: 2280 }, { x: 9180, y: 2380 }, { x: 9240, y: 3360 }, { x: 8400, y: 3240 }
    ],
    altars: [
      { x: 1460, y: 1700, biome: 'village' },
      { x: 2440, y: 2020, biome: 'desert' },
      { x: 2360, y: 1180, biome: 'frost' },
      { x: 4160, y: 2120, biome: 'volcano' },
      { x: 5680, y: 900, biome: 'science' },
      { x: 5680, y: 2300, biome: 'heritage' },
      { x: 7280, y: 900, biome: 'library' },
      { x: 7280, y: 2300, biome: 'wordcloud' },
      { x: 8460, y: 900, biome: 'skycastle' },
      { x: 8460, y: 2840, biome: 'abyss' }
    ],
    elites: [
      { kind: 'slimeking', x: 1320, y: 1380, biome: 'village' },
      { kind: 'scorpionqueen', x: 2960, y: 2860, biome: 'desert' },
      { kind: 'frostart', x: 2960, y: 520, biome: 'frost' },
      { kind: 'flameknight', x: 4180, y: 880, biome: 'volcano' },
      { kind: 'magnetgolem', x: 6070, y: 960, biome: 'science' },
      { kind: 'mapguardian', x: 6070, y: 2240, biome: 'heritage' },
      { kind: 'storykeeper', x: 7670, y: 960, biome: 'library' },
      { kind: 'wordqueen', x: 7670, y: 2240, biome: 'wordcloud' },
      { kind: 'skywarden', x: 9360, y: 900, biome: 'skycastle' },
      { kind: 'abyssqueen', x: 9360, y: 2840, biome: 'abyss' }
    ],
    bosses: [
      { kind: 'goldgolem', x: 3400, y: 2600, biome: 'desert', arena: 300 },
      { kind: 'icedragon', x: 3400, y: 620, biome: 'frost', arena: 320 },
      { kind: 'demonking', x: 4750, y: 1650, biome: 'volcano', arena: 400 },
      { kind: 'moondragon', x: 5980, y: 330, biome: 'science', arena: 300 },
      { kind: 'chronoknight', x: 5980, y: 2880, biome: 'heritage', arena: 320 },
      { kind: 'bookwyrm', x: 7580, y: 330, biome: 'library', arena: 300 },
      { kind: 'hangeulking', x: 7580, y: 2880, biome: 'wordcloud', arena: 320 },
      { kind: 'stararchon', x: 9180, y: 900, biome: 'skycastle', arena: 340 },
      { kind: 'abysslord', x: 9180, y: 2840, biome: 'abyss', arena: 360 }
    ],
    /* v18: 고레벨 필드 보스 (심연 구역 · Lv.15~45) */
    fieldBosses: [
      { kind: 'cactustitan', x: 1980, y: 2960, biome: 'desert', arena: 170 },
      { kind: 'frostbehemoth', x: 1780, y: 340, biome: 'frost', arena: 170 },
      { kind: 'magmaoverlord', x: 4490, y: 2900, biome: 'volcano', arena: 175 },
      { kind: 'tempestqueen', x: 7480, y: 1780, biome: 'wordcloud', arena: 175 },
      { kind: 'cometbeast', x: 8260, y: 1560, biome: 'skycastle', arena: 170 },
      { kind: 'voiddragon', x: 8260, y: 2200, biome: 'abyss', arena: 170 }
    ],
    /* 용암 성 외벽 (서쪽 입구가 열려 있음) */
    walls: [
      { x: 4330, y: 1210, w: 790, h: 44 },
      { x: 4330, y: 2050, w: 790, h: 44 },
      { x: 4330, y: 1210, w: 44, h: 200 },
      { x: 4330, y: 1894, w: 44, h: 200 }
    ]
  };

  /* ------------------------------------------------------------- 뽑기 */
  const BOXES = {
    coinBox: { id: 'coinBox', name: '행운의 코인 상자', icon: '🎁', price: { coins: 240 }, desc: '코인·보석·꾸미기 아이템이 랜덤! 희귀+ 확률 UP' },
    gemBox:  { id: 'gemBox',  name: '전설의 보석 상자', icon: '💎', price: { gems: 25 }, desc: '영웅·전설 등급 보상 확률 대폭 UP!' },
    starBox: { id: 'starBox', name: '별빛 뽑기', icon: '🌟', price: { coins: 200, shards: 8 }, desc: '10회 천장 — 10번 안에 전설 확정! 5회마다 희귀+ 확정! (중복은 별조각 환급)' }
  };

  /* ------------------------------------------------------------- 뽑기 확률표 (%) */
  /* 각 상자 합계 = 100. rare/epic/legend 는 꾸미기·장비 아이템 등급 확률 */
  const BOX_RATES = {
    coinBox: { coin: 42, gem: 14, rare: 26, epic: 14, legend: 4 },
    gemBox:  { coin: 20, gem: 12, rare: 18, epic: 32, legend: 18 },
    starBox: { coin: 24, gem: 10, rare: 26, epic: 26, legend: 14 },
    petEgg:  { rare: 46, epic: 32, legend: 18, mythic: 4 }
  };
  /* 별빛 뽑기·펫 알 보장 규칙 */
  const GACHA = {
    starLegendPity: 10,    /* 별빛 뽑기 10회째 전설 확정 */
    starRareEvery: 5,      /* 별빛 뽑기 5회마다 희귀+ 확정 */
    petEpicEvery: 5,       /* 펫 알 5회마다 영웅+ 확정 */
    petLegendPity: 10,     /* 펫 알 10회째 전설 이상 확정 (자연 전설·신화가 먼저 나와도 카운터 초기화) */
    dupShards: { common: 4, rare: 9, epic: 18, legend: 40, mythic: 70 },
    dupCoins: { common: 50, rare: 75, epic: 110, legend: 160, mythic: 250 },
    petDupShards: { common: 5, rare: 10, epic: 22, legend: 50, mythic: 90 },
    petDupCoins: { common: 35, rare: 60, epic: 90, legend: 140, mythic: 220 }
  };
  /* ------------------------------------------------------------- 펫 성장 */
  const PET_LV = {
    max: 20,
    evoLevels: [5, 10, 15],   /* Lv.5 진화 · Lv.10 각성 · Lv.15 초월 (3단계 진화) */
    /* v20: 먹이 가격 대폭 상향 — Lv.1→2 172코인 … Lv.19→20 3,016코인 (한 마리 Lv.20까지 총 26,410코인) */
    feedCost: lv => ({ coins: 90 + lv * 78 + lv * lv * 4, shards: 1 + Math.floor(lv / 3) + Math.floor(lv / 8) }),
    /* 진화 배율: 진화 전 1.0 → Lv.5 1.18 → Lv.10 1.4 → Lv.15 1.7 */
    evoMult: lv => lv >= 15 ? 1.7 : lv >= 10 ? 1.4 : lv >= 5 ? 1.18 : 1,
    /* 능력치: 레벨에 따라 선형 성장 */
    magnetPer: 20,        /* 자석형: 레벨당 자석 반경 +20 */
    spdPctPer: 0.02,      /* 속도형: 레벨당 이동속도 +2% */
    atkCdBase: 2.6, atkCdPer: 0.08, atkCdMin: 0.75,
    atkMultBase: 0.42, atkMultPer: 0.085,
    healCdBase: 12, healCdPer: 0.45, healCdMin: 4.5,
    healPctBase: 0.03, healPctPer: 0.009,
    quizCoinBase: 10, quizCoinPer: 4.5,
    coinPctPer: 0.03,
    xpPctPer: 0.03, critPer: 0.006,
    pulseCdBase: 9, pulseCdPer: 0.3, pulseCdMin: 4.5,   /* 기절·감속·보호막·메테오 주기 */
    shieldDur: 4, shieldReduce: 0.55,                    /* 보호막 지속 시간·피해 감소 */
    meteorMultBase: 0.5, meteorMultPer: 0.09,
    chainCdBase: 8, chainCdPer: 0.25, chainCdMin: 4,   /* v20 번개 연쇄형 펫 */
    chainMultBase: 0.55, chainMultPer: 0.08, chainCount: 4
  };
  const PET_EGG = {
    id: 'petEgg', name: '펫 알 뽑기', icon: '🥚',
    /* v20: 뽑기 가격 상향 (200코인·5조각 → 600코인·12조각) — 확률에 신화 4% 추가 */
    price: { coins: 600, shards: 12 },
    rates: BOX_RATES.petEgg,
    pool: ['p2', 'p6', 'p7', 'p13', 'p14', 'p15', 'p26', 'p27', 'p28', 'p29', 'p30', 'p31', 'p32', 'p33',
      'p3', 'p8', 'p9', 'p10', 'p4', 'p16', 'p17', 'p18', 'p19', 'p34', 'p35', 'p36', 'p37', 'p38', 'p39', 'p40',
      'p11', 'p12', 'p20', 'p21', 'p41', 'p42', 'p43', 'p44', 'p22', 'p45', 'p46']
  };

  /* ------------------------------------------------------------- 장비 강화 (+1 ~ +30) */
  /* 강화 실패 시 파괴 없음 — 실패할 때마다 보너스 확률이 쌓이고, 성공하면 다시 0으로 */
  const ENHANCE = {
    max: 30,
    tiers: [5, 10, 15, 20, 25, 30],   /* 강화 광채가 바뀌는 구간 */
    // 다음 단계 도전 비용 (골드 + 강화석=별조각)
    cost: lv => ({ coins: 60 + lv * 60 + lv * lv * 4, shards: 2 + Math.floor(lv / 2) + Math.floor(lv / 10) }),
    // 기본 성공 확률 (0 → +5 구간은 100%에 가깝고, 위로 갈수록 낮아짐)
    baseChance: lv => lv < 5 ? 1 : lv < 10 ? 0.95 - (lv - 5) * 0.04 : lv < 15 ? 0.75 - (lv - 10) * 0.05
      : lv < 20 ? 0.50 - (lv - 15) * 0.05 : lv < 25 ? 0.25 - (lv - 20) * 0.035 : lv < 30 ? 0.08 - (lv - 25) * 0.012 : 0.02,
    pityStep: 0.12,
    // 장비 종류별 한 단계당 능력치 상승
    per: {
      weapon: { atk: 1.4 },
      shield: { hp: 7, def: 0.005 },
      boots:  { spd: 5 },
      ring:   { crit: 0.004, magnet: 5 }
    }
  };

  /* ------------------------------------------------------------- 마법 레벨업 (1 ~ 10) */
  /* v20: 마법 레벨업 비용 대폭 상향 — Lv.1→10 한 번에 총 20,490코인 + 194별조각 */
  const SKILL_LV = {
    max: 10,
    cost: lv => ({ coins: 150 + lv * 220 + lv * lv * 55, shards: 4 + lv * 3 + Math.floor(lv * lv / 4) }),
    multPer: 0.14,   // 레벨당 공격 배율 +14%
    radiusPer: 0.07, // 레벨당 범위 +7%
    colors: ['#fb923c', '#fde047', '#67e8f9', '#c084fc', '#f472b6', '#f87171', '#4ade80', '#60a5fa', '#fbbf24', '#ff5fa2']
  };

  /* ------------------------------------------------------------- 소모품 (통합 상점 · 아이템 탭에서 바로 사용) */
  const CONSUMABLES = [
    { id: 'c_potion', name: '회복 물약', icon: '🧪', price: { coins: 45 }, desc: '파티 전체 체력을 40% 바로 회복해요', effect: { heal: 0.4 } },
    { id: 'c_atk', name: '공격 스크롤', icon: '📜', price: { coins: 90 }, desc: '60초 동안 공격력 +30%', effect: { buff: ['공격 스크롤', 'atk', 1.3, 60, '⚔️', '#fb7185'] } },
    { id: 'c_xp', name: '경험치 스크롤', icon: '📗', price: { coins: 110 }, desc: '90초 동안 경험치 획득 +30%', effect: { buff: ['경험치 스크롤', 'xp', 1.3, 90, '📗', '#86efac'] } },
    { id: 'c_spd', name: '바람 스크롤', icon: '📘', price: { coins: 80 }, desc: '60초 동안 이동속도 +25%', effect: { buff: ['바람 스크롤', 'spd', 1.25, 60, '🌬️', '#38bdf8'] } },
    { id: 'c_magnet', name: '자석 스크롤', icon: '📙', price: { coins: 70 }, desc: '90초 동안 자석 범위 2배', effect: { buff: ['자석 스크롤', 'magnet', 2.0, 90, '🧲', '#c084fc'] } }
  ];

  /* ------------------------------------------------------------- 레벨업 스탯 포인트 */
  const STATS = {
    perLevel: 3,
    maxEach: 60,
    keys: ['atk', 'hp', 'spd', 'luck'],
    info: {
      atk:  { name: '공격력', icon: '⚔️', desc: '포인트당 공격력 +1.5' },
      hp:   { name: '체력', icon: '❤️', desc: '포인트당 최대 HP +12' },
      spd:  { name: '속도', icon: '👟', desc: '포인트당 이동속도 +5' },
      luck: { name: '행운', icon: '🍀', desc: '포인트당 크리티컬 +0.6% · 코인 +2%' }
    },
    atk: 1.5, hp: 12, spd: 5, crit: 0.006, coin: 0.02
  };

  /* ------------------------------------------------------------- 설정 */
  /* v18: 묵직한 성장 곡선 — 최대 Lv.99, 필요 경험치 2차 곡선 (Lv.1→2 163XP … Lv.30 17,940XP) */
  const MAX_LEVEL = 99;
  const XP_NEED = lvl => Math.round(90 + 55 * lvl + 18 * lvl * lvl);
  /* 영웅 오라 해금 구간 */
  const AURA_TIERS = [10, 20, 35];

  global.M4D = {
    RARITY, CLASSES, CLASS_KEYS, SKILLS, SHOP_SKILLS,
    COS_KEYS, COS_INFO, COSMETICS, EQUIP_KEYS, EQUIP_INFO, EQUIPMENT, CONSUMABLES,
    BIOMES, MONSTERS, WORLD, START, POI, BOXES, BOX_RATES, GACHA, PET_LV, PET_EGG, XP_NEED, MAX_LEVEL, AURA_TIERS,
    ENHANCE, SKILL_LV, STATS, DIFF, lvStats
  };
})(typeof window !== 'undefined' ? window : globalThis);
