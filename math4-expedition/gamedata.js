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
    legend: { id: 'legend', name: '전설', color: '#fbbf24', bg: 'rgba(251,191,36,.18)' }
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
    /* 상점에서 구매하는 마법 (E 슬롯) */
    fireball: {
      id: 'fireball', name: '파이어볼', icon: '🔥', mana: 24, cd: 3.5, price: { coins: 180 },
      mult: 2.8, radius: 118, color: '#fb923c', fx: 'fireball', rarity: 'rare',
      desc: '거대 불덩이를 날려 폭발! 2.8배 공격'
    },
    iceNova: {
      id: 'iceNova', name: '아이스 노바', icon: '❄️', mana: 30, cd: 6, price: { coins: 220 },
      mult: 2.0, radius: 200, color: '#7dd3fc', fx: 'nova', rarity: 'rare',
      desc: '주위를 얼음으로 뒤덮어 2.0배 공격 + 3초 빙결'
    },
    lightning: {
      id: 'lightning', name: '라이트닝 체인', icon: '⚡', mana: 34, cd: 7, price: { coins: 300 },
      mult: 2.6, chain: 6, color: '#fde047', fx: 'lightning', rarity: 'epic',
      desc: '적 6명에게 연쇄 번개 2.6배 공격!'
    },
    healCircle: {
      id: 'healCircle', name: '힐링 서클', icon: '💚', mana: 30, cd: 12, price: { coins: 250 },
      mult: 0, radius: 150, color: '#4ade80', fx: 'heal', rarity: 'epic',
      desc: '파티 체력 35% 회복 + 회복 장판 4초'
    },
    tornado: {
      id: 'tornado', name: '회오리', icon: '🌪️', mana: 34, cd: 9, price: { coins: 350 },
      mult: 3.6, radius: 170, color: '#a5f3fc', fx: 'tornado', rarity: 'epic',
      desc: '전방에 회오리를 소환해 적을 끌어당기며 3.6배 공격!'
    },
    meteor: {
      id: 'meteor', name: '메테오', icon: '☄️', mana: 48, cd: 14, price: { coins: 400, gems: 20 },
      mult: 5.0, radius: 130, color: '#f97316', fx: 'meteor', rarity: 'legend',
      desc: '운석 3개를 떨어뜨려 5.0배 폭발 공격!'
    }
  };
  const SHOP_SKILLS = ['fireball', 'iceNova', 'lightning', 'healCircle', 'tornado', 'meteor'];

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
    pet: [
      { id: 'p0', name: '없음', icon: '➖', price: {}, rarity: 'common', art: 'none' },
      { id: 'p5', name: '슬라임 뽀삐', icon: '🟢', price: {}, rarity: 'common', art: 'slime', ability: 'magnet', abilityName: '코인 자석', color: '#4ade80', desc: '무료 기본 펫! 가까운 코인을 끌어당겨요' },
      { id: 'p1', name: '아기 고양이', icon: '🐱', price: { coins: 140 }, rarity: 'common', art: 'cat', ability: 'coin', abilityName: '행운 냥이', color: '#fb923c', desc: '코인과 퀴즈 보상을 조금 더 줘요' },
      { id: 'p2', name: '숲의 요정', icon: '🧚', price: { coins: 260 }, rarity: 'rare', art: 'fairy', ability: 'heal', abilityName: '회복의 가루', color: '#f9a8d4', desc: '가끔 파티의 체력을 회복시켜 줘요' },
      { id: 'p6', name: '구름 강아지 몽이', icon: '☁️', price: { coins: 280 }, rarity: 'rare', art: 'cloudpup', ability: 'speed', abilityName: '바람 발바닥', color: '#bae6fd', desc: '이동속도가 빨라져요' },
      { id: 'p7', name: '불꽃 여우 루비', icon: '🦊', price: { coins: 320 }, rarity: 'rare', art: 'fox', ability: 'attack', abilityName: '불꽃 발사', color: '#fb923c', desc: '가까운 적에게 불꽃을 쏘아 공격해요' },
      { id: 'p3', name: '아기 용', icon: '🐥', price: { coins: 480 }, rarity: 'epic', art: 'dragon', ability: 'attack', abilityName: '화염 브레스', color: '#ef4444', desc: '적에게 화염구를 날려 공격해요' },
      { id: 'p8', name: '별빛 부엉이 아롱', icon: '🦉', price: { coins: 520, gems: 3 }, rarity: 'epic', art: 'owl', ability: 'quiz', abilityName: '현명한 눈', color: '#a78bfa', desc: '퀴즈를 맞히면 코인과 경험치를 더 줘요' },
      { id: 'p9', name: '보물 고양이 금이', icon: '🐈', price: { coins: 560, gems: 3 }, rarity: 'epic', art: 'treasurecat', ability: 'magnet', abilityName: '보물 자석', color: '#fbbf24', desc: '코인을 아주 멀리서도 끌어당겨요' },
      { id: 'p10', name: '천둥 호랑이 번개', icon: '🐯', price: { coins: 620, gems: 4 }, rarity: 'epic', art: 'tiger', ability: 'attack', abilityName: '천둥 번개', color: '#fde047', desc: '적에게 번개 구슬을 빠르게 쏘아요' },
      { id: 'p4', name: '별빛 유니콘', icon: '🦄', price: { coins: 700, gems: 5 }, rarity: 'epic', art: 'unicorn', ability: 'speed', abilityName: '별빛 질주', color: '#c4b5fd', desc: '별빛처럼 빠르게 달려요' },
      { id: 'p11', name: '아기 별룡 루미', icon: '🌟', price: { coins: 900, gems: 10 }, rarity: 'legend', art: 'stardragon', ability: 'attack', abilityName: '별빛 숨결', color: '#fde047', desc: '강한 별빛 구슬을 쏘아 공격해요' },
      { id: 'p12', name: '전설 피닉스 솔라', icon: '🔥', price: { gems: 18 }, rarity: 'legend', art: 'phoenix', ability: 'heal', abilityName: '불사조의 눈물', color: '#fb923c', desc: '파티의 체력을 크게 회복시켜요' }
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

  /* ------------------------------------------------------------- 장비 */
  const EQUIP_KEYS = ['weapon', 'shield', 'boots', 'ring'];
  const EQUIP_INFO = {
    weapon: { name: '무기', icon: '⚔️', statName: '공격력' },
    shield: { name: '방패', icon: '🛡️', statName: '체력·방어' },
    boots:  { name: '신발', icon: '👟', statName: '이동속도' },
    ring:   { name: '반지', icon: '💍', statName: '크리티컬·자석' }
  };
  const EQUIPMENT = {
    weapon: [
      { id: 'w0', name: '나무 검', icon: '🗡️', price: {}, rarity: 'common', stats: {}, desc: '초보 모험가의 기본 무기' },
      { id: 'w1', name: '강철 검', icon: '⚔️', price: { coins: 80 }, rarity: 'common', stats: { atk: 4 }, desc: '공격력 +4' },
      { id: 'w2', name: '마법 지팡이', icon: '🪄', price: { coins: 130 }, rarity: 'rare', stats: { atk: 6 }, desc: '공격력 +6' },
      { id: 'w3', name: '바람의 활', icon: '🏹', price: { coins: 130 }, rarity: 'rare', stats: { atk: 4, crit: 0.06 }, desc: '공격력 +4 · 크리티컬 +6%' },
      { id: 'w4', name: '성기사의 창', icon: '🔱', price: { coins: 220 }, rarity: 'epic', stats: { atk: 8, crit: 0.03 }, desc: '공격력 +8 · 크리티컬 +3%' },
      { id: 'w5', name: '용의 이빨 대검', icon: '🐲', price: { coins: 360 }, rarity: 'epic', stats: { atk: 11, crit: 0.05 }, desc: '공격력 +11 · 크리티컬 +5%' },
      { id: 'w6', name: '별빛 홀', icon: '🌟', price: { coins: 480 }, rarity: 'legend', stats: { atk: 13, crit: 0.08 }, desc: '공격력 +13 · 크리티컬 +8%' },
      { id: 'w7', name: '전설의 황금 검', icon: '✨', price: { coins: 650, gems: 10 }, rarity: 'legend', stats: { atk: 17, crit: 0.10 }, desc: '공격력 +17 · 크리티컬 +10%' }
    ],
    shield: [
      { id: 'sh0', name: '없음', icon: '➖', price: {}, rarity: 'common', stats: {}, desc: '방패 없음' },
      { id: 'sh1', name: '나무 방패', icon: '🪵', price: { coins: 50 }, rarity: 'common', stats: { hp: 15, def: 0.05 }, desc: '최대 HP +15 · 받는 피해 -5%' },
      { id: 'sh2', name: '강철 방패', icon: '🛡️', price: { coins: 110 }, rarity: 'rare', stats: { hp: 30, def: 0.10 }, desc: '최대 HP +30 · 받는 피해 -10%' },
      { id: 'sh3', name: '별빛 방패', icon: '💠', price: { coins: 240 }, rarity: 'epic', stats: { hp: 45, def: 0.14 }, desc: '최대 HP +45 · 받는 피해 -14%' },
      { id: 'sh4', name: '용의 비늘 방패', icon: '🐉', price: { coins: 300, gems: 5 }, rarity: 'epic', stats: { hp: 70, def: 0.18 }, desc: '최대 HP +70 · 받는 피해 -18%' }
    ],
    boots: [
      { id: 'bt0', name: '초보 장화', icon: '🥾', price: {}, rarity: 'common', stats: {}, desc: '기본 장화' },
      { id: 'bt1', name: '가죽 장화', icon: '👟', price: { coins: 60 }, rarity: 'common', stats: { spd: 22 }, desc: '이동속도 +22' },
      { id: 'bt2', name: '바람 장화', icon: '🌬️', price: { coins: 120 }, rarity: 'rare', stats: { spd: 38 }, desc: '이동속도 +38' },
      { id: 'bt3', name: '번개 장화', icon: '👢', price: { coins: 240 }, rarity: 'epic', stats: { spd: 55, dashCd: 0.15 }, desc: '이동속도 +55 · 대시 쿨타임 -15%' },
      { id: 'bt4', name: '천둥 신발', icon: '⚡', price: { coins: 420 }, rarity: 'legend', stats: { spd: 75, dashCd: 0.25 }, desc: '이동속도 +75 · 대시 쿨타임 -25%' }
    ],
    ring: [
      { id: 'r0', name: '없음', icon: '➖', price: {}, rarity: 'common', stats: {}, desc: '반지 없음' },
      { id: 'r1', name: '견습 반지', icon: '💍', price: { coins: 70 }, rarity: 'common', stats: { crit: 0.05, magnet: 30 }, desc: '크리티컬 +5% · 자석 범위 +30' },
      { id: 'r2', name: '보석 반지', icon: '💎', price: { coins: 150 }, rarity: 'rare', stats: { crit: 0.07, magnet: 50 }, desc: '크리티컬 +7% · 자석 범위 +50' },
      { id: 'r3', name: '별빛 반지', icon: '🌟', price: { coins: 280 }, rarity: 'epic', stats: { crit: 0.10, magnet: 80 }, desc: '크리티컬 +10% · 자석 범위 +80' },
      { id: 'r4', name: '황금 자석 반지', icon: '🧲', price: { coins: 460, gems: 15 }, rarity: 'legend', stats: { crit: 0.13, magnet: 120, atk: 3 }, desc: '크리티컬 +13% · 자석 +120 · 공격력 +3' }
    ]
  };

  /* ------------------------------------------------------------- 바이옴 */
  const BIOMES = {
    village: {
      id: 'village', name: '초록빛 들판 · 슬라임 마을', short: '마을', icon: '🌿', color: '#4ade80',
      cx: 760, cy: 1800, rx: 0, ry: 0, cap: 8, enemies: ['slime', 'slime', 'boar', 'wasp'], elite: null, boss: null
    },
    desert: {
      id: 'desert', name: '황금 사막 유적', short: '사막', icon: '🏜️', color: '#fbbf24',
      cx: 2500, cy: 2450, rx: 1250, ry: 760, cap: 10, enemies: ['scarab', 'mummy', 'dunegolem'], elite: 'scorpionqueen', boss: 'goldgolem'
    },
    frost: {
      id: 'frost', name: '서리 크리스탈 숲', short: '서리 숲', icon: '❄️', color: '#38bdf8',
      cx: 2500, cy: 740, rx: 1250, ry: 720, cap: 10, enemies: ['icewolf', 'snowman', 'frostsprite'], elite: 'frostart', boss: 'icedragon'
    },
    volcano: {
      id: 'volcano', name: '용암 마왕의 성', short: '용암 성', icon: '🌋', color: '#fb7185',
      cx: 4480, cy: 1650, rx: 720, ry: 1450, cap: 12, enemies: ['imp', 'firebat', 'lavagolem'], elite: 'flameknight', boss: 'demonking'
    },
    science: {
      id: 'science', name: '별빛 과학 연구소', short: '연구소', icon: '🔬', color: '#22d3ee',
      cx: 5820, cy: 790, rx: 560, ry: 700, cap: 10, enemies: ['magnetbot', 'steamjelly', 'circuitbat'], elite: 'magnetgolem', boss: 'moondragon'
    },
    heritage: {
      id: 'heritage', name: '헤리티지 왕국', short: '왕국', icon: '🏛️', color: '#f59e0b',
      cx: 5820, cy: 2410, rx: 560, ry: 700, cap: 10, enemies: ['mappixie', 'terracotta', 'brushgolem'], elite: 'mapguardian', boss: 'chronoknight'
    },
    library: {
      id: 'library', name: '이야기 도서관 숲', short: '도서관', icon: '📚', color: '#34d399',
      cx: 7420, cy: 790, rx: 540, ry: 690, cap: 10, enemies: ['bookworm', 'storyfox', 'pageowl'], elite: 'storykeeper', boss: 'bookwyrm'
    },
    wordcloud: {
      id: 'wordcloud', name: '낱말 구름 성', short: '구름 성', icon: '☁️', color: '#a78bfa',
      cx: 7420, cy: 2410, rx: 540, ry: 690, cap: 10, enemies: ['wordpuff', 'hangulbee', 'spellspirit'], elite: 'wordqueen', boss: 'hangeulking'
    }
  };

  /* ------------------------------------------------------------- 몬스터 */
  const MONSTERS = {
    slime:    { name: '초록 슬라임', hp: 36, atk: 6, spd: 66, r: 24, xp: 8, coin: 4, gem: 0.02, aggro: 300, range: 46, atkCd: 1.2, windup: 0.30, color: '#4ade80' },
    boar:     { name: '들멧돼지', hp: 58, atk: 9, spd: 112, r: 28, xp: 11, coin: 6, gem: 0.02, aggro: 320, range: 54, atkCd: 1.4, windup: 0.35, color: '#b45309' },
    wasp:     { name: '꿀벌 독침', hp: 34, atk: 7, spd: 140, r: 21, xp: 11, coin: 6, gem: 0.02, aggro: 360, range: 260, atkCd: 1.9, windup: 0.30, ranged: true, projSpd: 300, color: '#facc15' },
    scarab:   { name: '사막 풍뎅이', hp: 80, atk: 11, spd: 96, r: 24, xp: 18, coin: 10, gem: 0.03, aggro: 330, range: 48, atkCd: 1.3, windup: 0.32, color: '#0d9488' },
    mummy:    { name: '미라 병사', hp: 110, atk: 14, spd: 78, r: 28, xp: 22, coin: 12, gem: 0.04, aggro: 340, range: 54, atkCd: 1.5, windup: 0.40, color: '#e7e5e4' },
    dunegolem:{ name: '모래 골렘', hp: 170, atk: 18, spd: 66, r: 36, xp: 30, coin: 18, gem: 0.06, aggro: 320, range: 66, atkCd: 1.8, windup: 0.50, color: '#d6b25e' },
    icewolf:  { name: '얼음 늑대', hp: 150, atk: 16, spd: 165, r: 26, xp: 28, coin: 16, gem: 0.04, aggro: 380, range: 54, atkCd: 1.2, windup: 0.30, color: '#93c5fd' },
    snowman:  { name: '눈사람 마법사', hp: 190, atk: 18, spd: 74, r: 32, xp: 32, coin: 18, gem: 0.05, aggro: 360, range: 280, atkCd: 2.2, windup: 0.45, ranged: true, projSpd: 280, color: '#e0f2fe' },
    frostsprite: { name: '서리 정령', hp: 130, atk: 16, spd: 140, r: 22, xp: 30, coin: 18, gem: 0.06, aggro: 360, range: 250, atkCd: 1.7, windup: 0.35, ranged: true, projSpd: 320, color: '#67e8f9' },
    imp:      { name: '불꽃 임프', hp: 210, atk: 22, spd: 130, r: 24, xp: 42, coin: 24, gem: 0.06, aggro: 380, range: 270, atkCd: 1.9, windup: 0.40, ranged: true, projSpd: 300, color: '#f87171' },
    firebat:  { name: '화염 박쥐', hp: 185, atk: 20, spd: 190, r: 22, xp: 40, coin: 22, gem: 0.05, aggro: 400, range: 50, atkCd: 1.1, windup: 0.25, color: '#c084fc' },
    lavagolem:{ name: '용암 골렘', hp: 320, atk: 26, spd: 76, r: 38, xp: 58, coin: 34, gem: 0.08, aggro: 340, range: 70, atkCd: 1.9, windup: 0.55, color: '#f97316' },
    /* 🔬 별빛 과학 연구소 */
    magnetbot: { name: '자석 로봇', hp: 220, atk: 22, spd: 120, r: 24, xp: 44, coin: 24, gem: 0.06, aggro: 360, range: 52, atkCd: 1.3, windup: 0.32, color: '#22d3ee' },
    steamjelly:{ name: '증기 젤리', hp: 230, atk: 24, spd: 102, r: 26, xp: 46, coin: 25, gem: 0.06, aggro: 360, range: 250, atkCd: 1.9, windup: 0.36, ranged: true, projSpd: 300, color: '#bae6fd' },
    circuitbat:{ name: '회로 박쥐', hp: 200, atk: 21, spd: 186, r: 22, xp: 42, coin: 23, gem: 0.05, aggro: 400, range: 50, atkCd: 1.15, windup: 0.26, color: '#67e8f9' },
    /* 🏛️ 헤리티지 왕국 */
    mappixie:  { name: '지도 요정', hp: 215, atk: 22, spd: 136, r: 22, xp: 44, coin: 24, gem: 0.06, aggro: 360, range: 250, atkCd: 1.7, windup: 0.36, ranged: true, projSpd: 310, color: '#f472b6' },
    terracotta:{ name: '토기 병사', hp: 260, atk: 25, spd: 92, r: 27, xp: 48, coin: 26, gem: 0.06, aggro: 340, range: 56, atkCd: 1.45, windup: 0.38, color: '#c2703d' },
    brushgolem:{ name: '먹붓 골렘', hp: 340, atk: 28, spd: 80, r: 36, xp: 58, coin: 33, gem: 0.07, aggro: 340, range: 68, atkCd: 1.8, windup: 0.5, color: '#475569' },
    /* 📚 이야기 도서관 숲 */
    bookworm:  { name: '책벌레', hp: 245, atk: 24, spd: 112, r: 25, xp: 46, coin: 25, gem: 0.06, aggro: 360, range: 54, atkCd: 1.35, windup: 0.32, color: '#34d399' },
    storyfox:  { name: '이야기 여우', hp: 235, atk: 23, spd: 174, r: 24, xp: 46, coin: 25, gem: 0.06, aggro: 390, range: 52, atkCd: 1.2, windup: 0.28, color: '#fb923c' },
    pageowl:   { name: '종이 부엉이', hp: 215, atk: 23, spd: 116, r: 26, xp: 45, coin: 25, gem: 0.05, aggro: 370, range: 260, atkCd: 1.8, windup: 0.36, ranged: true, projSpd: 300, color: '#fde68a' },
    /* ☁️ 낱말 구름 성 */
    wordpuff:  { name: '낱말 구름', hp: 240, atk: 24, spd: 100, r: 26, xp: 46, coin: 25, gem: 0.06, aggro: 360, range: 56, atkCd: 1.4, windup: 0.34, color: '#e0e7ff' },
    hangulbee: { name: '한글 꿀벌', hp: 205, atk: 22, spd: 158, r: 21, xp: 44, coin: 24, gem: 0.05, aggro: 390, range: 255, atkCd: 1.7, windup: 0.3, ranged: true, projSpd: 320, color: '#fbbf24' },
    spellspirit:{ name: '맞춤법 정령', hp: 255, atk: 25, spd: 118, r: 24, xp: 47, coin: 26, gem: 0.06, aggro: 370, range: 54, atkCd: 1.3, windup: 0.32, color: '#c4b5fd' },
    /* 엘리트 (방어막 보유) */
    slimeking:    { name: '왕 슬라임', hp: 420, atk: 14, spd: 82, r: 46, xp: 90, coin: 60, gem: 2, aggro: 330, range: 72, atkCd: 1.5, windup: 0.5, elite: true, shield: true, color: '#22c55e' },
    scorpionqueen:{ name: '전갈 여왕', hp: 950, atk: 28, spd: 122, r: 48, xp: 220, coin: 130, gem: 3, aggro: 360, range: 74, atkCd: 1.4, windup: 0.4, elite: true, shield: true, color: '#b45309' },
    frostart:     { name: '서리 여왕 정령', hp: 1500, atk: 34, spd: 130, r: 50, xp: 320, coin: 190, gem: 5, aggro: 380, range: 300, atkCd: 1.8, windup: 0.4, ranged: true, projSpd: 300, elite: true, shield: true, color: '#38bdf8' },
    flameknight:  { name: '화염 기사', hp: 2300, atk: 42, spd: 146, r: 50, xp: 440, coin: 280, gem: 8, aggro: 400, range: 80, atkCd: 1.3, windup: 0.38, elite: true, shield: true, color: '#ef4444' },
    magnetgolem:  { name: '자석 골렘', hp: 2100, atk: 40, spd: 120, r: 50, xp: 420, coin: 260, gem: 7, aggro: 380, range: 78, atkCd: 1.35, windup: 0.4, elite: true, shield: true, color: '#0ea5e9' },
    mapguardian:  { name: '지도 수호자', hp: 2300, atk: 42, spd: 128, r: 50, xp: 450, coin: 280, gem: 8, aggro: 380, range: 290, atkCd: 1.7, windup: 0.4, ranged: true, projSpd: 310, elite: true, shield: true, color: '#f59e0b' },
    storykeeper:  { name: '이야기 사서', hp: 2200, atk: 41, spd: 124, r: 50, xp: 430, coin: 270, gem: 7, aggro: 380, range: 285, atkCd: 1.75, windup: 0.4, ranged: true, projSpd: 300, elite: true, shield: true, color: '#34d399' },
    wordqueen:    { name: '낱말 여왕', hp: 2400, atk: 43, spd: 122, r: 50, xp: 460, coin: 290, gem: 8, aggro: 380, range: 78, atkCd: 1.35, windup: 0.4, elite: true, shield: true, color: '#a78bfa' },
    /* 보스 (단계별 방어막) */
    goldgolem: { name: '황금 사막 골렘', hp: 3600, atk: 40, spd: 72, r: 76, xp: 900, coin: 600, gem: 15, aggro: 620, range: 110, atkCd: 1.9, windup: 0.6, boss: true, phases: [1, 0.66, 0.33], color: '#eab308' },
    icedragon: { name: '서리 드래곤', hp: 5400, atk: 50, spd: 96, r: 78, xp: 1400, coin: 900, gem: 22, aggro: 660, range: 130, atkCd: 1.7, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#7dd3fc' },
    demonking: { name: '용암 마왕', hp: 9500, atk: 62, spd: 108, r: 84, xp: 2600, coin: 1600, gem: 40, aggro: 720, range: 130, atkCd: 1.6, windup: 0.5, boss: true, phases: [1, 0.6, 0.3], color: '#f43f5e' },
    moondragon:{ name: '달빛 드래곤', hp: 8200, atk: 56, spd: 104, r: 78, xp: 2100, coin: 1300, gem: 32, aggro: 680, range: 130, atkCd: 1.65, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#a78bfa' },
    chronoknight:{ name: '시간의 기사', hp: 8800, atk: 60, spd: 116, r: 82, xp: 2400, coin: 1500, gem: 36, aggro: 700, range: 125, atkCd: 1.55, windup: 0.5, boss: true, phases: [1, 0.66, 0.33], color: '#fbbf24' },
    bookwyrm:  { name: '책의 용', hp: 9200, atk: 58, spd: 100, r: 80, xp: 2500, coin: 1500, gem: 34, aggro: 690, range: 130, atkCd: 1.7, windup: 0.55, boss: true, ranged: true, projSpd: 320, phases: [1, 0.66, 0.33], color: '#34d399' },
    hangeulking:{ name: '한글 대왕', hp: 9600, atk: 62, spd: 110, r: 84, xp: 2700, coin: 1700, gem: 40, aggro: 710, range: 128, atkCd: 1.6, windup: 0.5, boss: true, phases: [1, 0.6, 0.3], color: '#a78bfa' },
    dummy:     { name: '허수아비', hp: 99999, atk: 0, spd: 0, r: 30, xp: 0, coin: 0, gem: 0, aggro: 0, range: 0, atkCd: 99, windup: 1, passive: true, color: '#d97706' }
  };

  /* ------------------------------------------------------------- 월드 */
  const WORLD = { w: 8000, h: 3200, tile: 80, cols: 100, rows: 40 };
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
      { id: 'pad-home-wc', x: 6900, y: 2670, to: { x: 760, y: 1900 }, label: '마을', icon: '🏠', color: '#4ade80' }
    ],
    chests: [
      { x: 2120, y: 2160 }, { x: 2680, y: 2880 }, { x: 3200, y: 2200 }, { x: 2260, y: 2760 },
      { x: 2020, y: 480 },  { x: 2620, y: 1120 }, { x: 3220, y: 800 },  { x: 2380, y: 1000 },
      { x: 4080, y: 1240 }, { x: 4360, y: 2320 }, { x: 4960, y: 900 },  { x: 4920, y: 2520 },
      { x: 5560, y: 320 },  { x: 6160, y: 460 },  { x: 6120, y: 1250 }, { x: 5480, y: 1260 },
      { x: 5560, y: 1960 }, { x: 6180, y: 2020 }, { x: 6160, y: 2560 }, { x: 5520, y: 2820 },
      { x: 7180, y: 330 },  { x: 7760, y: 470 },  { x: 7720, y: 1240 }, { x: 7060, y: 1260 },
      { x: 7160, y: 1960 }, { x: 7780, y: 2040 }, { x: 7760, y: 2560 }, { x: 7100, y: 2840 }
    ],
    altars: [
      { x: 1460, y: 1700, biome: 'village' },
      { x: 2440, y: 2020, biome: 'desert' },
      { x: 2360, y: 1180, biome: 'frost' },
      { x: 4160, y: 2120, biome: 'volcano' },
      { x: 5680, y: 900, biome: 'science' },
      { x: 5680, y: 2300, biome: 'heritage' },
      { x: 7280, y: 900, biome: 'library' },
      { x: 7280, y: 2300, biome: 'wordcloud' }
    ],
    elites: [
      { kind: 'slimeking', x: 1320, y: 1380, biome: 'village' },
      { kind: 'scorpionqueen', x: 2960, y: 2860, biome: 'desert' },
      { kind: 'frostart', x: 2960, y: 520, biome: 'frost' },
      { kind: 'flameknight', x: 4180, y: 880, biome: 'volcano' },
      { kind: 'magnetgolem', x: 6070, y: 960, biome: 'science' },
      { kind: 'mapguardian', x: 6070, y: 2240, biome: 'heritage' },
      { kind: 'storykeeper', x: 7670, y: 960, biome: 'library' },
      { kind: 'wordqueen', x: 7670, y: 2240, biome: 'wordcloud' }
    ],
    bosses: [
      { kind: 'goldgolem', x: 3400, y: 2600, biome: 'desert', arena: 300 },
      { kind: 'icedragon', x: 3400, y: 620, biome: 'frost', arena: 320 },
      { kind: 'demonking', x: 4750, y: 1650, biome: 'volcano', arena: 400 },
      { kind: 'moondragon', x: 5980, y: 330, biome: 'science', arena: 300 },
      { kind: 'chronoknight', x: 5980, y: 2880, biome: 'heritage', arena: 320 },
      { kind: 'bookwyrm', x: 7580, y: 330, biome: 'library', arena: 300 },
      { kind: 'hangeulking', x: 7580, y: 2880, biome: 'wordcloud', arena: 320 }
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
    coinBox: { id: 'coinBox', name: '행운의 코인 상자', icon: '🎁', price: { coins: 150 }, desc: '코인·보석·꾸미기 아이템이 랜덤! 희귀+ 확률 UP' },
    gemBox:  { id: 'gemBox',  name: '전설의 보석 상자', icon: '💎', price: { gems: 25 }, desc: '영웅·전설 등급 보상 확률 대폭 UP!' },
    starBox: { id: 'starBox', name: '별빛 뽑기', icon: '🌟', price: { coins: 120, shards: 6 }, desc: '10회 천장 — 10번 안에 전설 확정! 5회마다 희귀+ 확정! (중복은 별조각 환급)' }
  };

  /* ------------------------------------------------------------- 뽑기 확률표 (%) */
  /* 각 상자 합계 = 100. rare/epic/legend 는 꾸미기·장비 아이템 등급 확률 */
  const BOX_RATES = {
    coinBox: { coin: 42, gem: 14, rare: 26, epic: 14, legend: 4 },
    gemBox:  { coin: 20, gem: 12, rare: 18, epic: 32, legend: 18 },
    starBox: { coin: 24, gem: 10, rare: 26, epic: 26, legend: 14 },
    petEgg:  { rare: 55, epic: 32, legend: 13 }
  };
  /* 별빛 뽑기·펫 알 보장 규칙 */
  const GACHA = {
    starLegendPity: 10,    /* 별빛 뽑기 10회째 전설 확정 */
    starRareEvery: 5,      /* 별빛 뽑기 5회마다 희귀+ 확정 */
    petEpicEvery: 5,       /* 펫 알 5회마다 영웅+ 확정 */
    petLegendPity: 10,     /* 펫 알 10회째 전설 확정 */
    dupShards: { common: 6, rare: 14, epic: 28, legend: 65 },
    dupCoins: { common: 90, rare: 130, epic: 180, legend: 260 },
    petDupShards: { common: 8, rare: 16, epic: 36, legend: 85 },
    petDupCoins: { common: 60, rare: 100, epic: 150, legend: 240 }
  };
  /* ------------------------------------------------------------- 펫 성장 */
  const PET_LV = {
    max: 10,
    evoLevels: [5, 10],   /* Lv.5·Lv.10 진화 */
    feedCost: lv => ({ coins: 40 + lv * 30, shards: 1 + Math.floor(lv / 3) }),
    /* 능력치: 레벨에 따라 선형 성장 */
    magnetPer: 26,        /* 자석형: 레벨당 자석 반경 +26 */
    spdPctPer: 0.025,     /* 속도형: 레벨당 이동속도 +2.5% */
    atkCdBase: 2.4, atkCdPer: 0.09, atkCdMin: 0.9,
    atkMultBase: 0.45, atkMultPer: 0.10,
    healCdBase: 11, healCdPer: 0.5, healCdMin: 5,
    healPctBase: 0.035, healPctPer: 0.012,
    quizCoinBase: 12, quizCoinPer: 6,
    coinPctPer: 0.04
  };
  const PET_EGG = {
    id: 'petEgg', name: '펫 알 뽑기', icon: '🥚',
    price: { coins: 200, shards: 5 },
    rates: BOX_RATES.petEgg,
    pool: ['p2', 'p6', 'p7', 'p3', 'p8', 'p9', 'p10', 'p4', 'p11', 'p12']
  };

  /* ------------------------------------------------------------- 장비 강화 (+1 ~ +10) */
  /* 강화 실패 시 파괴 없음 — 실패할 때마다 보너스 확률이 쌓이고, 성공하면 다시 0으로 */
  const ENHANCE = {
    max: 10,
    // 다음 단계 도전 비용 (골드 + 강화석=별조각)
    cost: lv => ({ coins: 60 + lv * 55, shards: 2 + Math.floor(lv / 2) }),
    // 기본 성공 확률 (0 → +1 은 100%)
    baseChance: lv => lv < 5 ? 1 : lv === 5 ? 0.95 : lv === 6 ? 0.88 : lv === 7 ? 0.78 : lv === 8 ? 0.66 : 0.55,
    pityStep: 0.18,
    // 장비 종류별 한 단계당 능력치 상승
    per: {
      weapon: { atk: 1.6 },
      shield: { hp: 8, def: 0.006 },
      boots:  { spd: 6 },
      ring:   { crit: 0.006, magnet: 6 }
    }
  };

  /* ------------------------------------------------------------- 마법 레벨업 (1 ~ 5) */
  const SKILL_LV = {
    max: 5,
    cost: lv => ({ coins: 90 + lv * 70, shards: 4 + lv * 3 }),
    multPer: 0.2,    // 레벨당 공격 배율 +20%
    radiusPer: 0.1,  // 레벨당 범위 +10%
    colors: ['#fb923c', '#fde047', '#67e8f9', '#c084fc', '#f472b6']
  };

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
  const XP_NEED = lvl => Math.round(50 + (lvl - 1) * 48 + Math.pow(lvl - 1, 1.6) * 10);

  global.M4D = {
    RARITY, CLASSES, CLASS_KEYS, SKILLS, SHOP_SKILLS,
    COS_KEYS, COS_INFO, COSMETICS, EQUIP_KEYS, EQUIP_INFO, EQUIPMENT,
    BIOMES, MONSTERS, WORLD, START, POI, BOXES, BOX_RATES, GACHA, PET_LV, PET_EGG, XP_NEED,
    ENHANCE, SKILL_LV, STATS
  };
})(typeof window !== 'undefined' ? window : globalThis);
