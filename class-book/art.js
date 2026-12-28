/* ==========================================================================
   art.js — 무드 테마 · 키워드 분석 · 레이어드 일러스트 렌더러
   (외부 API 없이 100% 브라우저 안에서 동작)
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------- 색 도우미 ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hexToRgb(hex) {
    hex = String(hex || '#000').replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) { return clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'); }).join('');
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function luma(hex) { const c = hexToRgb(hex); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  function lighten(hex, t) { return mix(hex, '#ffffff', t); }
  function darken(hex, t) { return mix(hex, '#000000', t); }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    function f(t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  function hslAdjust(hex, dhDeg, sMul, lAdd) {
    const c = hexToRgb(hex);
    let hsl = rgbToHsl(c[0], c[1], c[2]);
    hsl[0] += dhDeg / 360;
    hsl[1] = clamp(hsl[1] * (1 + sMul), 0, 1);
    hsl[2] = clamp(hsl[2] + lAdd, 0, 1);
    const o = hslToRgb(hsl[0], hsl[1], hsl[2]);
    return rgbToHex(o[0], o[1], o[2]);
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* ---------- 무드 테마 14종 ---------- */
  const THEMES = [
    { id: 'spring', name: '봄날의 설렘', emoji: '🌸', desc: '분홍 꽃잎과 봄바람', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'petal',
      pal: { sky1: '#ffe3ea', sky2: '#fff8ea', glow: '#ffd9b0', far: '#f2c4d3', mid: '#cfe4bd', near: '#9dbf94', accent: '#d9648c', paper: '#fffaf7', wash: '#ffd6e2', ink: '#4f3a44' },
      keys: [['봄', 3], ['벚꽃', 5], ['꽃잎', 4], ['꽃', 2], ['새싹', 3], ['설레', 5], ['두근', 3], ['민들레', 4], ['진달래', 4], ['나비', 3], ['봄바람', 4], ['개나리', 4], ['꽃밭', 3], ['봄날', 4], ['싹', 2]] },
    { id: 'summer-rain', name: '여름 소나기', emoji: '🌦️', desc: '시원한 빗줄기와 우산', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'rain',
      pal: { sky1: '#a9d3df', sky2: '#e6f2ee', glow: '#fff3c9', far: '#7bb0ba', mid: '#4d8a96', near: '#2e6470', accent: '#2b7f96', paper: '#f4faf8', wash: '#cbe6ee', ink: '#1f3c46' },
      keys: [['소나기', 5], ['장마', 4], ['여름', 2], ['우산', 3], ['빗방울', 3], ['시원', 2], ['수박', 3], ['매미', 3], ['수영', 3], ['천둥', 3], ['뇌우', 3], ['물놀이', 2]] },
    { id: 'sunset', name: '노을빛 그리움', emoji: '🌇', desc: '주황빛 하늘과 그리움', time: 'dusk', defaultStyle: 'watercolor', defaultSubject: 'sun',
      pal: { sky1: '#f7a66f', sky2: '#ffe1ad', glow: '#fff0c4', far: '#dd7a5d', mid: '#9a4d64', near: '#4b2c46', accent: '#d95f3a', paper: '#fff7ee', wash: '#ffcfa5', ink: '#3d2433' },
      keys: [['노을', 5], ['석양', 5], ['저녁', 2], ['그리움', 5], ['보고싶', 4], ['그립', 5], ['기억', 2], ['그때', 2], ['해질녘', 5], ['떠올', 2], ['아쉬', 1], ['그리워', 5]] },
    { id: 'starlight', name: '밤하늘 별빛', emoji: '🌌', desc: '깊은 밤, 별과 소원', time: 'night', defaultStyle: 'night', defaultSubject: 'star',
      pal: { sky1: '#141b43', sky2: '#3a3f7a', glow: '#ffe8a3', far: '#2c3466', mid: '#1b2146', near: '#0b0e26', accent: '#f2c94c', paper: '#f7f4ea', wash: '#5e66bd', ink: '#2b2a4a' },
      keys: [['별', 4], ['달', 2], ['밤하늘', 5], ['우주', 3], ['소원', 3], ['은하', 4], ['반딧불', 3], ['별똥별', 5], ['달빛', 3], ['우주선', 2], ['별빛', 5], ['밤', 1]] },
    { id: 'courage', name: '씩씩한 용기', emoji: '🔥', desc: '따뜻한 불빛과 도전', time: 'day', defaultStyle: 'pastel', defaultSubject: 'sun',
      pal: { sky1: '#ffe6c2', sky2: '#fff5de', glow: '#ffd166', far: '#f2a65a', mid: '#dd6a3f', near: '#7c3b2d', accent: '#df4f2b', paper: '#fffaf1', wash: '#ffd7a3', ink: '#4a2a1e' },
      keys: [['용기', 5], ['힘내', 4], ['도전', 4], ['괜찮아', 2], ['이겨', 3], ['달리', 2], ['운동', 2], ['파이팅', 4], ['최선', 2], ['포기', 2], ['응원', 3], ['씩씩', 4], ['해냈', 4], ['잘했', 2]] },
    { id: 'forest', name: '잔잔한 숲길', emoji: '🌿', desc: '초록 숲과 산책길', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'tree',
      pal: { sky1: '#e0efdc', sky2: '#f5f1da', glow: '#fff0b0', far: '#a7c79f', mid: '#5e8a69', near: '#2c5344', accent: '#477d59', paper: '#f8f8f0', wash: '#cfe3c6', ink: '#24382d' },
      keys: [['숲', 5], ['나무', 2], ['산책', 3], ['초록', 2], ['이끼', 3], ['새소리', 4], ['숲속', 5], ['계곡', 3], ['등산', 2], ['숲길', 5], ['산', 1], ['풀', 1]] },
    { id: 'joy', name: '웃음꽃 명랑', emoji: '😆', desc: '노랑빛 웃음과 친구', time: 'day', defaultStyle: 'pastel', defaultSubject: 'kite',
      pal: { sky1: '#fff2ac', sky2: '#ffe8ec', glow: '#fffdf0', far: '#ffd166', mid: '#ff8ea2', near: '#6cc3c0', accent: '#ff6078', paper: '#fffdf6', wash: '#ffe5a3', ink: '#453a56' },
      keys: [['웃음', 5], ['즐거', 4], ['재밌', 4], ['재미', 4], ['신나', 5], ['친구', 2], ['놀', 2], ['행복', 3], ['최고', 2], ['ㅋㅋ', 4], ['ㅎㅎ', 4], ['기뻐', 4], ['즐겁', 4], ['웃긴', 4], ['웃었', 4]] },
    { id: 'winter', name: '눈 내리는 겨울', emoji: '❄️', desc: '하얀 눈과 겨울 추억', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'snow',
      pal: { sky1: '#dbe7f4', sky2: '#f8fbff', glow: '#ffffff', far: '#b8cfe5', mid: '#87a8c8', near: '#4d6b8a', accent: '#5f95cc', paper: '#fafdff', wash: '#d8e8f6', ink: '#2d4257' },
      keys: [['눈', 2], ['겨울', 4], ['눈사람', 5], ['눈싸움', 5], ['크리스마스', 5], ['장갑', 2], ['추워', 2], ['눈송이', 5], ['성탄', 3], ['산타', 3], ['얼음', 2], ['눈밭', 4], ['눈이', 2]] },
    { id: 'sea', name: '바다와 바람', emoji: '🌊', desc: '푸른 파도와 수평선', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'wave',
      pal: { sky1: '#b9e0f0', sky2: '#e9f7f7', glow: '#fff2bf', far: '#6db7c8', mid: '#2f8fa8', near: '#1b5b76', accent: '#1c7f9c', paper: '#f5fbfc', wash: '#c9e8f1', ink: '#153847' },
      keys: [['바다', 5], ['파도', 4], ['해변', 3], ['갈매기', 3], ['항구', 2], ['수평선', 3], ['모래', 2], ['해수욕', 3], ['조개', 2], ['물고기', 2], ['바닷가', 5], ['해안', 3]] },
    { id: 'rainywindow', name: '비 오는 창가', emoji: '🪟', desc: '창문에 맺힌 빗방울', time: 'day', defaultStyle: 'watercolor', defaultSubject: 'window',
      pal: { sky1: '#bcc9dc', sky2: '#e2e7ef', glow: '#eef1f6', far: '#8b9db7', mid: '#5d7190', near: '#3b4b66', accent: '#4f6d99', paper: '#f7f8fb', wash: '#c8d5e6', ink: '#28324a' },
      keys: [['비', 2], ['창문', 3], ['빗소리', 5], ['우산', 2], ['흐린', 2], ['쓸쓸', 3], ['창가', 5], ['유리', 2], ['빗물', 3], ['비오는', 5], ['빗방울', 3]] },
    { id: 'home', name: '따뜻한 집밥·추억', emoji: '🍲', desc: '노란 불빛과 가족', time: 'dusk', defaultStyle: 'watercolor', defaultSubject: 'house',
      pal: { sky1: '#ffe7c5', sky2: '#fff6e6', glow: '#ffd487', far: '#e8b679', mid: '#c88850', near: '#7c4d2d', accent: '#cf7e3c', paper: '#fffaf3', wash: '#ffe0b5', ink: '#46301f' },
      keys: [['엄마', 3], ['아빠', 3], ['집', 2], ['밥', 2], ['김치', 2], ['라면', 3], ['가족', 4], ['할머니', 4], ['할아버지', 4], ['추억', 3], ['생일', 2], ['집밥', 5], ['포근', 3], ['따뜻', 2], ['부모님', 3], ['우리집', 4]] },
    { id: 'dawn', name: '고요한 새벽', emoji: '🌅', desc: '안개 낀 첫 차와 일출', time: 'dawn', defaultStyle: 'watercolor', defaultSubject: 'moon',
      pal: { sky1: '#d7d3ee', sky2: '#f6e5df', glow: '#ffe8c6', far: '#a7a4c8', mid: '#77759c', near: '#434368', accent: '#7d79b8', paper: '#fbf9fd', wash: '#e2dff1', ink: '#2e2d4c' },
      keys: [['새벽', 5], ['고요', 4], ['조용', 2], ['안개', 4], ['첫차', 4], ['일출', 4], ['해돋이', 4], ['아침', 1], ['잠', 1], ['꿈', 1], ['고요히', 4]] },
    { id: 'autumn', name: '가을 낙엽', emoji: '🍂', desc: '주황 단풍과 은행잎', time: 'dusk', defaultStyle: 'watercolor', defaultSubject: 'leaf',
      pal: { sky1: '#ffdfb2', sky2: '#fff3db', glow: '#ffcb77', far: '#dfa05a', mid: '#b8622e', near: '#6c3317', accent: '#c4662a', paper: '#fffaf1', wash: '#ffd7a3', ink: '#442514' },
      keys: [['가을', 5], ['낙엽', 5], ['단풍', 4], ['은행잎', 5], ['허수아비', 3], ['도토리', 3], ['추수', 2], ['가을바람', 4], ['단풍잎', 4], ['알밤', 3], ['밤', 1]] },
    { id: 'dream', name: '꿈꾸는 여행', emoji: '✈️', desc: '보라 구름과 비행기', time: 'day', defaultStyle: 'pastel', defaultSubject: 'plane',
      pal: { sky1: '#cbd6ff', sky2: '#f5e6ff', glow: '#fff0c9', far: '#9b8de0', mid: '#6959c2', near: '#3a3275', accent: '#7664dd', paper: '#fbf9ff', wash: '#ded9ff', ink: '#2b2556' },
      keys: [['비행기', 5], ['여행', 5], ['꿈', 2], ['구름', 1], ['모험', 4], ['기차', 3], ['세계', 2], ['지도', 2], ['날개', 2], ['출발', 3], ['하늘', 1], ['여행지', 4], ['떠나', 3]] }
  ];
  const THEME_BY_ID = {};
  THEMES.forEach(function (t) { THEME_BY_ID[t.id] = t; });

  /* ---------- 소재 22종 ---------- */
  const SUBJECTS = [
    { id: 'star', name: '별', emoji: '✨', keys: ['별', '은하', '우주', '별빛', '별똥별', '소원'] },
    { id: 'moon', name: '달', emoji: '🌙', keys: ['달', '달빛', '보름달', '초승달', '새벽'] },
    { id: 'sun', name: '해', emoji: '☀️', keys: ['해', '햇살', '태양', '일출', '해돋이', '노을', '석양', '아침'] },
    { id: 'cloud', name: '구름', emoji: '☁️', keys: ['구름', '하늘', '안개', '흐린'] },
    { id: 'rain', name: '비', emoji: '🌧️', keys: ['비', '소나기', '장마', '빗방울', '우산', '빗소리', '빗물'] },
    { id: 'snow', name: '눈', emoji: '❄️', keys: ['눈', '눈송이', '눈사람', '눈싸움', '겨울', '크리스마스'] },
    { id: 'petal', name: '꽃잎', emoji: '🌸', keys: ['꽃', '벚꽃', '꽃잎', '민들레', '진달래', '개나리', '장미', '꽃밭', '나비'] },
    { id: 'tree', name: '나무', emoji: '🌳', keys: ['나무', '숲', '숲길', '숲속', '산책', '이끼', '새소리', '계곡'] },
    { id: 'mountain', name: '산', emoji: '⛰️', keys: ['산', '등산', '봉우리', '언덕'] },
    { id: 'wave', name: '파도', emoji: '🌊', keys: ['바다', '파도', '해변', '수평선', '모래', '갈매기', '조개', '해수욕', '바닷가'] },
    { id: 'window', name: '창문', emoji: '🪟', keys: ['창문', '창가', '유리', '빗소리'] },
    { id: 'book', name: '책', emoji: '📖', keys: ['책', '독서', '도서관', '공책', '일기', '이야기'] },
    { id: 'plane', name: '비행기', emoji: '✈️', keys: ['비행기', '여행', '공항', '날개', '모험'] },
    { id: 'lighthouse', name: '등대', emoji: '🗼', keys: ['등대', '항구', '배', '불빛'] },
    { id: 'train', name: '기차', emoji: '🚂', keys: ['기차', '첫차', '철길', '기찻길'] },
    { id: 'cat', name: '고양이', emoji: '🐈', keys: ['고양이', '냥', '야옹', '아기고양이'] },
    { id: 'lamp', name: '가로등', emoji: '🏮', keys: ['가로등', '불빛', '골목', '길'] },
    { id: 'rainbow', name: '무지개', emoji: '🌈', keys: ['무지개', '비갠', '무지개빛'] },
    { id: 'leaf', name: '낙엽', emoji: '🍂', keys: ['낙엽', '단풍', '은행잎', '가을', '도토리', '알밤'] },
    { id: 'boat', name: '돛단배', emoji: '⛵', keys: ['배', '돛단배', '항구', '뱃전'] },
    { id: 'house', name: '집', emoji: '🏠', keys: ['집', '집밥', '엄마', '아빠', '가족', '할머니', '부엌', '우리집'] },
    { id: 'kite', name: '연', emoji: '🪁', keys: ['연', '바람', '축제', '놀이'] }
  ];
  const SUBJECT_BY_ID = {};
  SUBJECTS.forEach(function (s) { SUBJECT_BY_ID[s.id] = s; });

  const GENRES = [
    { id: 'poem', name: '시', emoji: '🕊️', hint: '짧고 여운 있는 문장' },
    { id: 'quote', name: '짧은 글귀', emoji: '💬', hint: '한두 줄의 생각' },
    { id: 'diary', name: '일기', emoji: '📔', hint: '오늘 있었던 일' },
    { id: 'essay', name: '수필', emoji: '✍️', hint: '길게 풀어 쓴 이야기' }
  ];
  const GENRE_BY_ID = {};
  GENRES.forEach(function (g) { GENRE_BY_ID[g.id] = g; });

  const STYLES = [
    { id: 'watercolor', name: '수채화 감성', emoji: '💧', desc: '물 번짐·부드러운 빛' },
    { id: 'pastel', name: '파스텔 포스터', emoji: '🎨', desc: '맑고 말랑한 색면' },
    { id: 'night', name: '밤하늘 실루엣', emoji: '🌙', desc: '짙은 밤·실루엣·발광' },
    { id: 'print', name: '미니멀 판화', emoji: '🖋️', desc: '두 가지 색·결이 있는 판화' }
  ];
  const PALETTES = [
    { id: 'theme', name: '테마 기본' },
    { id: 'warm', name: '따뜻하게' },
    { id: 'cool', name: '차갑게' },
    { id: 'pastel', name: '파스텔' },
    { id: 'mono', name: '먹빛' }
  ];
  const FONTS = [
    { id: 'gowun', name: '고운바탕', css: "'Gowun Batang', serif", weight: 400 },
    { id: 'myeongjo', name: '나눔명조', css: "'Nanum Myeongjo', serif", weight: 700 },
    { id: 'pen', name: '나눔펜글씨', css: "'Nanum Pen Script', cursive", weight: 400, scale: 1.3 },
    { id: 'gaegu', name: '개구 손글씨', css: "'Gaegu', cursive", weight: 400, scale: 1.12 },
    { id: 'dodum', name: '고운돋움', css: "'Gowun Dodum', sans-serif", weight: 400 }
  ];
  const FONT_BY_ID = {};
  FONTS.forEach(function (f) { FONT_BY_ID[f.id] = f; });
  const ALIGNS = [{ id: 'center', name: '가운데 (시집형)' }, { id: 'left', name: '왼쪽 (수필형)' }];
  const LAYOUTS = [
    { id: 'full', name: '전면 배경' },
    { id: 'top', name: '상단 삽화' },
    { id: 'band', name: '하단 띠' },
    { id: 'postcard', name: '여백 엽서' }
  ];

  /* ---------- 키워드 분석 ---------- */
  const GENRE_TWEAK = {
    diary: { home: 0.8, joy: 0.4 },
    poem: { forest: 0.3, dawn: 0.3, starlight: 0.3 },
    quote: { courage: 0.4, dawn: 0.3, starlight: 0.3 },
    essay: { sunset: 0.3, dream: 0.2 }
  };
  const FALLBACK_THEME = { poem: 'dawn', quote: 'starlight', diary: 'home', essay: 'sunset' };

  function analyze(text, genre, title) {
    const body = String(text || '').toLowerCase();
    const head = String(title || '').toLowerCase();
    const t = (head + ' ' + body).trim();
    const scored = THEMES.map(function (theme) {
      let score = 0;
      const hits = [];
      theme.keys.forEach(function (pair) {
        const kw = pair[0], w = pair[1];
        const inHead = head.indexOf(kw) >= 0;
        const inBody = body.indexOf(kw) >= 0;
        if (inHead || inBody) {
          let add = w * (kw.length >= 3 ? 1.25 : 1);
          if (inHead) add *= 1.5;
          score += add;
          hits.push(kw);
        }
      });
      const tw = GENRE_TWEAK[genre || 'poem'] || {};
      if (tw[theme.id]) score += tw[theme.id];
      // 글이 길수록 매칭이 희석되지 않도록 키워드 수 대비 보정은 하지 않음(직관 유지)
      return { theme: theme, score: score, hits: hits };
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    let zero = 0;
    scored.forEach(function (s) { if (s.score <= 0) zero++; });
    const isWeak = scored[0].score < 2.5;
    const out = scored.slice(0, 3).map(function (s, i) {
      let reason;
      if (s.hits.length && s.score > 0.5) {
        reason = '"' + s.hits.slice(0, 3).join('·') + '" 낱말이 눈에 띄어요';
      } else {
        reason = '뚜렷한 낱말이 적어 ' + (GENRE_BY_ID[genre] ? GENRE_BY_ID[genre].name : '글') + ' 장르에 어울리는 분위기로 골랐어요';
      }
      return { themeId: s.theme.id, name: s.theme.name, emoji: s.theme.emoji, score: Math.round(s.score * 10) / 10, hits: s.hits.slice(0, 4), reason: reason, rank: i + 1 };
    });
    // 매칭이 거의 없으면 장르 기본 무드를 1순위로
    if (isWeak && t.length > 0) {
      const fb = FALLBACK_THEME[genre || 'poem'];
      if (fb && out[0].themeId !== fb) {
        const idx = out.findIndex(function (c) { return c.themeId === fb; });
        let pick;
        if (idx >= 0) pick = out.splice(idx, 1)[0];
        else pick = { themeId: fb, name: THEME_BY_ID[fb].name, emoji: THEME_BY_ID[fb].emoji, score: 0, hits: [], reason: '뚜렷한 낱말이 적어 ' + (GENRE_BY_ID[genre] ? GENRE_BY_ID[genre].name : '글') + ' 장르에 어울리는 분위기로 골랐어요', rank: 1 };
        if (idx < 0) out.pop();
        out.unshift(pick);
      }
    }
    if (out[0]) out[0].reason = out[0].reason.replace(/^뚜렷한 낱말이 적어.*/, '뚜렷한 낱말이 적어 ' + (GENRE_BY_ID[genre] ? GENRE_BY_ID[genre].name : '글') + ' 장르에 어울리는 분위기로 골랐어요');
    out.forEach(function (o, i) { o.rank = i + 1; });
    return out;
  }

  function detectSubject(text, themeId) {
    const t = String(text || '').toLowerCase();
    let best = null, bestScore = 0;
    SUBJECTS.forEach(function (sub) {
      let s = 0;
      sub.keys.forEach(function (kw) {
        if (t.indexOf(kw) >= 0) s += kw.length >= 2 ? 2 : 1;
      });
      if (s > bestScore) { bestScore = s; best = sub.id; }
    });
    if (best) return best;
    return (THEME_BY_ID[themeId] || THEMES[0]).defaultSubject;
  }

  /* ---------- 팔레트 변형 ---------- */
  function buildPalette(pal, style, paletteId) {
    const p = Object.assign({}, pal);
    const keys = ['sky1', 'sky2', 'glow', 'far', 'mid', 'near', 'accent', 'wash'];
    if (paletteId === 'warm') keys.forEach(function (k) { p[k] = mix(p[k], '#ff9d4d', 0.16); });
    if (paletteId === 'cool') keys.forEach(function (k) { p[k] = mix(p[k], '#3d7fc4', 0.16); });
    if (paletteId === 'pastel') keys.forEach(function (k) { p[k] = hslAdjust(p[k], 0, -0.2, 0.07); });
    if (paletteId === 'mono') keys.forEach(function (k) { p[k] = hslAdjust(p[k], 0, -0.9, luma(p[k]) > 0.5 ? 0.04 : 0.02); });

    if (style === 'night') {
      p.sky1 = mix(p.sky1, '#080d2a', 0.86);
      p.sky2 = mix(p.sky2, '#1a2252', 0.78);
      p.far = mix(p.far, '#10173c', 0.82);
      p.mid = mix(p.mid, '#0b1130', 0.88);
      p.near = mix(p.near, '#070b1e', 0.92);
      p.accent = lighten(p.accent, 0.28);
      p.glow = lighten(p.glow, 0.28);
      p.wash = mix(p.wash, '#6f7ad6', 0.5);
      p.silhouette = '#080b1f';
      p.isNight = true;
      p.isDark = true;
    }
    if (style === 'print') {
      const base = paletteId === 'mono' ? '#f4efe3' : mix(p.paper, '#f6f0e2', 0.5);
      p.base = base;
      p.sky1 = mix(base, p.sky1, 0.14);
      p.sky2 = mix(base, p.sky2, 0.08);
      p.far = mix(p.far, base, 0.42);
      p.mid = mix(p.mid, base, 0.16);
      p.near = mix(p.near, '#2a2622', 0.5);
      p.glow = mix(p.glow, base, 0.25);
      p.accent = mix(p.accent, '#2a2622', 0.22);
      p.isPrint = true;
      p.silhouette = '#2c2723';
    }
    if (style === 'pastel') {
      keys.forEach(function (k) { p[k] = hslAdjust(p[k], 0, -0.14, 0.075); });
      p.isPastel = true;
    }
    p.isLight = !p.isDark;
    if (!p.silhouette) p.silhouette = mix(p.near, '#141414', 0.35);
    return p;
  }

  function themePalette(theme, paletteId) {
    const p = buildPalette((THEME_BY_ID[theme] || THEMES[0]).pal, 'watercolor', paletteId === 'theme' ? null : paletteId);
    return p;
  }

  /* ==========================================================================
     캔버스 그리기 도우미
     ========================================================================== */
  const TAU = Math.PI * 2;
  function circ(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
  function ell(ctx, x, y, rx, ry, fill, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
  function rgrad(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }
  function lgrad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }
  function glow(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.fillStyle = rgrad(ctx, x, y, 0, r, [[0, rgba(color, alpha)], [0.45, rgba(color, alpha * 0.55)], [1, rgba(color, 0)]]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function starPath(ctx, x, y, r, points, inner, rot) {
    ctx.beginPath();
    const n = points * 2;
    for (let i = 0; i < n; i++) {
      const rad = i % 2 === 0 ? r : r * inner;
      const a = (rot || 0) + i * Math.PI / points - Math.PI / 2;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function sparkle(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
    ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
    ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
    ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
    ctx.fill();
    ctx.restore();
  }
  function cloudBlob(ctx, x, y, w, color, alpha, rng, shade) {
    ctx.save();
    const h = w * 0.34;
    const n = 7;
    ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1) - 0.5) * 2;
      const cx = x + t * w * 0.5 + (rng() - 0.5) * w * 0.08;
      const r = (0.42 - Math.abs(t) * 0.2 + rng() * 0.12) * h * 1.5;
      const cy = y - Math.sqrt(Math.max(0, 1 - t * t)) * h * 0.45 + (rng() - 0.5) * h * 0.15;
      const g = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(0.72, color);
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    }
    if (shade) {
      const g2 = ctx.createLinearGradient(0, y - h * 0.2, 0, y + h * 0.65);
      g2.addColorStop(0, rgba(shade, 0));
      g2.addColorStop(1, rgba(shade, alpha * 0.55));
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.ellipse(x, y + h * 0.18, w * 0.52, h * 0.5, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function hill(ctx, W, H, baseY, amp, color, alpha, rng, phase) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const p = phase == null ? rng() * 6 : phase;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, baseY + Math.sin(p) * amp);
    for (let x = 0; x <= W; x += 16) {
      const y = baseY + Math.sin(p + x * 0.0042) * amp + Math.sin(p * 1.9 + x * 0.011) * amp * 0.32;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function drawStars(ctx, rng, W, H, count, maxY, color, alpha) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const x = rng() * W;
      const y = rng() * (maxY || H * 0.62);
      const r = 0.8 + rng() * 2.1;
      ctx.globalAlpha = (0.25 + rng() * 0.65) * alpha;
      circ(ctx, x, y, r, color);
    }
    ctx.restore();
  }
  function grassLine(ctx, x0, x1, y, color, alpha, rng, n, h) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = x0 + rng() * (x1 - x0);
      const hh = (h || 26) * (0.5 + rng() * 0.8);
      ctx.lineWidth = 1.5 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rng() - 0.5) * 14, y - hh * 0.6, x + (rng() - 0.5) * 22, y - hh);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- 소재별 그리기 ---------- */

  function sc_ground(ctx, P, W, H, rng, horizon) {
    hill(ctx, W, H, horizon + 70, 34, P.far, 0.75, rng);
    hill(ctx, W, H, horizon + 150, 42, P.mid, 0.85, rng);
    hill(ctx, W, H, horizon + 250, 40, P.near, 0.92, rng);
  }

  const SUBJECT_DRAW = {
    star: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      // 별자리
      const cxs = [[300, 220], [420, 300], [560, 250], [710, 330], [850, 240]];
      ctx.save();
      ctx.strokeStyle = rgba(P.glow, 0.55);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      cxs.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
      ctx.stroke();
      cxs.forEach(function (p, i) {
        glow(ctx, p[0], p[1], 42, P.glow, 0.5);
        sparkle(ctx, p[0], p[1], 13 + (i % 2) * 5, lighten(P.glow, 0.3), 0.95);
      });
      ctx.restore();
      // 큰 별
      const bx = 640, by = 360, R = 128;
      glow(ctx, bx, by, 330, P.glow, 0.5);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.12);
      starPath(ctx, 0, 0, R, 4, 0.24, 0);
      ctx.fillStyle = lgrad(ctx, 0, -R, 0, R, [[0, lighten(P.glow, 0.55)], [1, P.accent]]);
      ctx.fill();
      starPath(ctx, 0, 0, R * 0.62, 4, 0.26, Math.PI / 4);
      ctx.fillStyle = rgba(lighten(P.glow, 0.5), 0.55);
      ctx.fill();
      ctx.restore();
      // 작은 반짝임
      [[830, 430, 16], [480, 420, 10], [900, 150, 12], [240, 120, 9], [980, 330, 9]].forEach(function (s) {
        sparkle(ctx, s[0], s[1], s[2], lighten(P.glow, 0.4), 0.9);
      });
      hill(ctx, W, H, 690, 30, P.far, 0.55, rng);
      hill(ctx, W, H, 745, 22, P.mid, 0.8, rng);
      hill(ctx, W, H, 790, 14, P.near, 0.95, rng);
    },

    moon: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      const mx = 770, my = 280, R = 118;
      glow(ctx, mx, my, 340, P.glow, 0.42);
      // 초승달: 원을 그리고 겹치는 원으로 깎기
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, R, 0, TAU);
      ctx.fillStyle = lgrad(ctx, mx - R, my - R, mx + R, my + R, [[0, lighten(P.glow, 0.6)], [0.55, P.glow], [1, mix(P.glow, P.accent, 0.6)]]);
      ctx.fill();
      ctx.strokeStyle = rgba(P.accent, 0.35); ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(mx + R * 0.46, my - R * 0.16, R * 0.92, 0, TAU); ctx.fill();
      ctx.restore();
      // 깎아 낸 자리에 하늘 배경을 다시 채워 JPEG(불투명)에서도 초승달이 깨지지 않게
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = lgrad(ctx, 0, 0, 0, H, [[0, P.sky1], [0.5, P.sky2], [0.82, mix(P.sky2, P.near, 0.22)], [1, mix(P.sky2, P.near, 0.4)]]);
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      // 달무리
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = lighten(P.glow, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, R + 26, 0, TAU); ctx.stroke();
      ctx.restore();
      // 구름 한 줄기
      cloudBlob(ctx, 420, 470, 420, mix(P.wash, '#ffffff', 0.45), 0.5, rng, P.mid);
      // 별
      drawStars(ctx, rng, W, H, 42, H * 0.6, lighten(P.glow, 0.4), P.isDark ? 0.95 : 0.55);
      [[250, 230], [360, 350], [560, 190], [960, 400]].forEach(function (s) { sparkle(ctx, s[0], s[1], 9, lighten(P.glow, 0.4), 0.85); });
      hill(ctx, W, H, 690, 32, P.far, 0.85, rng);
      hill(ctx, W, H, 745, 28, P.mid, 0.92, rng);
      hill(ctx, W, H, 795, 16, P.near, 0.98, rng);
    },

    sun: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      const sx = 740, sy = 300, R = 112;
      glow(ctx, sx, sy, 420, P.glow, 0.55);
      // 햇살
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.1;
        const r1 = R + 26, r2 = R + 190 + (i % 2) * 70;
        ctx.fillStyle = rgba(lighten(P.glow, 0.25), 0.13);
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a - 0.035) * r1, sy + Math.sin(a - 0.035) * r1);
        ctx.lineTo(sx + Math.cos(a) * r2, sy + Math.sin(a) * r2);
        ctx.lineTo(sx + Math.cos(a + 0.035) * r1, sy + Math.sin(a + 0.035) * r1);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      circ(ctx, sx, sy, R, lgrad(ctx, sx, sy - R, sx, sy + R, [[0, lighten(P.glow, 0.5)], [0.7, P.glow], [1, mix(P.glow, P.accent, 0.4)]]));
      ctx.save(); ctx.globalAlpha = 0.25; circ(ctx, sx - 30, sy - 24, R * 0.62, '#ffffff'); ctx.restore();
      cloudBlob(ctx, 280, 230, 330, mix(P.wash, '#ffffff', 0.5), 0.75, rng, P.mid);
      cloudBlob(ctx, 960, 160, 280, mix(P.wash, '#ffffff', 0.55), 0.6, rng, P.mid);
      sc_ground(ctx, P, W, H, rng, 520);
      // 새
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.65); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[380, 330, 20], [450, 280, 15], [520, 350, 12]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
      grassLine(ctx, 80, 1120, 742, P.near, 0.85, rng, 46, 34);
    },

    cloud: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 300, 260, 320, P.glow, 0.5);
      circ(ctx, 300, 260, 74, rgba(lighten(P.glow, 0.4), 0.9));
      sc_ground(ctx, P, W, H, rng, 520);
      cloudBlob(ctx, 620, 330, 620, mix('#ffffff', P.wash, 0.25), 0.96, rng, mix(P.mid, P.wash, 0.4));
      cloudBlob(ctx, 950, 230, 340, mix('#ffffff', P.wash, 0.15), 0.9, rng, mix(P.mid, P.wash, 0.4));
      cloudBlob(ctx, 250, 480, 280, mix('#ffffff', P.wash, 0.25), 0.7, rng, mix(P.mid, P.wash, 0.4));
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.55); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[200, 170, 16], [260, 140, 11]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
      grassLine(ctx, 80, 1120, 742, P.near, 0.8, rng, 40, 30);
    },

    rain: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      // 먹구름
      cloudBlob(ctx, 400, 170, 520, mix(P.mid, P.wash, 0.35), 0.95, rng, P.near);
      cloudBlob(ctx, 820, 200, 520, mix(P.mid, P.wash, 0.5), 0.9, rng, P.near);
      cloudBlob(ctx, 640, 110, 400, mix(P.far, '#ffffff', 0.25), 0.75, rng, P.mid);
      // 빗줄기
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 120; i++) {
        const x = rng() * W;
        const y = 170 + rng() * 470;
        const len = 26 + rng() * 44;
        ctx.strokeStyle = rgba(lighten(P.wash, 0.45), 0.25 + rng() * 0.35);
        ctx.lineWidth = 1.4 + rng() * 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.26, y + len); ctx.stroke();
      }
      ctx.restore();
      // 웅덩이
      hill(ctx, W, H, 640, 16, P.far, 0.7, rng);
      hill(ctx, W, H, 705, 18, P.mid, 0.9, rng);
      hill(ctx, W, H, 770, 10, P.near, 0.95, rng);
      const px = 610, py = 690;
      ell(ctx, px, py, 230, 42, rgba(lighten(P.wash, 0.5), 0.55));
      ctx.save(); ctx.strokeStyle = rgba(lighten(P.wash, 0.7), 0.7); ctx.lineWidth = 2.5;
      [70, 120, 170].forEach(function (r, i) { ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.22, 0, 0, TAU); ctx.globalAlpha = 0.7 - i * 0.18; ctx.stroke(); });
      ctx.restore();
      // 우산(작은 실루엣)
      const ux = 880, uy = 600;
      ctx.save();
      ctx.fillStyle = P.accent;
      ctx.beginPath(); ctx.arc(ux, uy, 92, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.silhouette; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ux, uy + 120); ctx.quadraticCurveTo(ux, uy + 140, ux + 20, uy + 138); ctx.stroke();
      ctx.restore();
    },

    snow: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      hill(ctx, W, H, 640, 26, P.far, 0.75, rng);
      hill(ctx, W, H, 705, 30, P.mid, 0.85, rng);
      hill(ctx, W, H, 760, 22, mix('#ffffff', P.wash, 0.3), 0.95, rng);
      // 큰 눈송이
      const sx = 640, sy = 300, R = 118;
      glow(ctx, sx, sy, 300, '#ffffff', 0.35);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = lighten(P.accent, 0.55);
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(TAU / 6);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -R); ctx.stroke();
        ctx.lineWidth = 4.5;
        [-R * 0.45, -R * 0.72].forEach(function (yy) {
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(-R * 0.18, yy - R * 0.16); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(R * 0.18, yy - R * 0.16); ctx.stroke();
        });
        ctx.lineWidth = 7;
      }
      circ(ctx, 0, 0, 15, '#ffffff');
      ctx.restore();
      // 작은 눈송이들
      for (let i = 0; i < 46; i++) {
        const x = rng() * W, y = rng() * 620, r = 1.5 + rng() * 3.5;
        ctx.globalAlpha = 0.4 + rng() * 0.5;
        circ(ctx, x, y, r, '#ffffff');
      }
      ctx.globalAlpha = 1;
      // 소나무 실루엣
      ctx.save();
      ctx.fillStyle = rgba(mix(P.near, P.mid, 0.3), 0.9);
      const tx = 240, ty = 660;
      for (let i = 0; i < 4; i++) {
        const w = 95 - i * 20, yy = ty - i * 62;
        ctx.beginPath(); ctx.moveTo(tx, yy - 96); ctx.lineTo(tx - w, yy); ctx.lineTo(tx + w, yy); ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(tx - 10, ty - 10, 20, 46);
      ctx.restore();
      // 눈 덮인 언덕 위 작은 집
      ctx.save();
      ctx.fillStyle = rgba(P.silhouette, 0.82);
      ctx.fillRect(900, 646, 84, 56);
      ctx.beginPath(); ctx.moveTo(886, 648); ctx.lineTo(942, 606); ctx.lineTo(998, 648); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba('#ffe9a8', 0.95); ctx.fillRect(926, 664, 20, 22);
      ctx.restore();
    },

    petal: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 880, 220, 320, P.glow, 0.55);
      circ(ctx, 880, 220, 70, rgba(lighten(P.glow, 0.4), 0.85));
      sc_ground(ctx, P, W, H, rng, 540);
      // 꽃가지
      ctx.save();
      ctx.strokeStyle = mix(P.near, '#4a3a2a', 0.35);
      ctx.lineWidth = 18; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(60, 720); ctx.quadraticCurveTo(300, 520, 480, 420); ctx.quadraticCurveTo(620, 340, 800, 300); ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(330, 520); ctx.quadraticCurveTo(420, 500, 480, 450); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(560, 390); ctx.quadraticCurveTo(600, 440, 660, 460); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(700, 330); ctx.quadraticCurveTo(760, 380, 830, 390); ctx.stroke();
      ctx.restore();
      // 꽃송이들
      const blossoms = [[470, 420, 52], [640, 350, 60], [800, 300, 54], [640, 460, 40], [830, 390, 40], [390, 500, 38], [720, 250, 36]];
      blossoms.forEach(function (b, bi) {
        const bx = b[0], by = b[1], r = b[2];
        glow(ctx, bx, by, r * 2.6, lighten(P.accent, 0.4), 0.28);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + bi * 0.6;
          const px = bx + Math.cos(a) * r * 0.62, py = by + Math.sin(a) * r * 0.62;
          ell(ctx, px, py, r * 0.52, r * 0.4, i % 2 ? lighten(P.accent, 0.45) : lighten(P.accent, 0.25), a);
        }
        circ(ctx, bx, by, r * 0.24, lighten(P.glow, 0.2));
        circ(ctx, bx, by, r * 0.1, P.accent);
      });
      grassLine(ctx, 120, 1100, 760, P.near, 0.85, rng, 40, 30);
    },

    tree: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 260, 220, 340, P.glow, 0.55);
      circ(ctx, 260, 220, 66, rgba(lighten(P.glow, 0.45), 0.85));
      hill(ctx, W, H, 540, 36, P.far, 0.8, rng);
      hill(ctx, W, H, 620, 44, P.mid, 0.9, rng);
      hill(ctx, W, H, 700, 40, P.near, 0.96, rng);
      // 큰 나무
      const tx = 660, ty = 640;
      ctx.save();
      // 줄기
      ctx.fillStyle = mix(P.near, '#3a2a1c', 0.45);
      ctx.beginPath();
      ctx.moveTo(tx - 26, ty); ctx.quadraticCurveTo(tx - 16, ty - 120, tx - 12, ty - 220);
      ctx.lineTo(tx + 12, ty - 220); ctx.quadraticCurveTo(tx + 16, ty - 120, tx + 26, ty);
      ctx.closePath(); ctx.fill();
      // 가지
      ctx.strokeStyle = mix(P.near, '#3a2a1c', 0.45); ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx - 6, ty - 190); ctx.quadraticCurveTo(tx - 70, ty - 240, tx - 110, ty - 280); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tx + 6, ty - 180); ctx.quadraticCurveTo(tx + 70, ty - 230, tx + 110, ty - 280); ctx.stroke();
      // 수관
      const crowns = [[-110, -300, 150], [110, -290, 160], [0, -380, 190], [-30, -260, 130], [40, -250, 120]];
      crowns.forEach(function (c, i) {
        const cx = tx + c[0], cy = ty + c[1], r = c[2];
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
        g.addColorStop(0, lighten(P.mid, 0.32));
        g.addColorStop(0.6, P.mid);
        g.addColorStop(1, mix(P.mid, P.near, 0.7));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      });
      ctx.restore();
      // 지민 빛 점
      for (let i = 0; i < 14; i++) {
        ctx.globalAlpha = 0.4 + rng() * 0.4;
        circ(ctx, tx - 200 + rng() * 400, ty - 520 + rng() * 300, 3 + rng() * 4, lighten(P.glow, 0.3));
      }
      ctx.globalAlpha = 1;
      grassLine(ctx, 120, 1100, 742, mix(P.near, '#1f3327', 0.3), 0.8, rng, 50, 34);
    },

    mountain: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 850, 200, 320, P.glow, 0.55);
      circ(ctx, 850, 200, 62, rgba(lighten(P.glow, 0.45), 0.9));
      function peak(cx, base, w, h, color, snow) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(cx - w, base);
        ctx.quadraticCurveTo(cx - w * 0.25, base - h * 0.45, cx, base - h);
        ctx.quadraticCurveTo(cx + w * 0.25, base - h * 0.45, cx + w, base);
        ctx.closePath(); ctx.fill();
        if (snow) {
          ctx.fillStyle = rgba('#ffffff', 0.9);
          ctx.beginPath();
          ctx.moveTo(cx, base - h);
          ctx.quadraticCurveTo(cx - w * 0.12, base - h * 0.8, cx - w * 0.26, base - h * 0.68);
          ctx.quadraticCurveTo(cx - w * 0.1, base - h * 0.72, cx - w * 0.02, base - h * 0.64);
          ctx.quadraticCurveTo(cx + w * 0.08, base - h * 0.72, cx + w * 0.2, base - h * 0.66);
          ctx.quadraticCurveTo(cx + w * 0.12, base - h * 0.82, cx, base - h);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      peak(360, 640, 380, 330, mix(P.far, P.wash, 0.35), true);
      peak(760, 660, 460, 420, P.mid, true);
      peak(1040, 650, 280, 250, mix(P.near, P.mid, 0.4), false);
      // 안개띠
      ctx.save();
      ctx.fillStyle = lgrad(ctx, 0, 560, 0, 660, [[0, rgba(P.wash, 0)], [0.5, rgba(lighten(P.wash, 0.4), 0.55)], [1, rgba(P.wash, 0)]]);
      ctx.fillRect(0, 540, W, 150);
      ctx.restore();
      hill(ctx, W, H, 660, 26, P.near, 0.92, rng);
      hill(ctx, W, H, 740, 30, mix(P.near, P.silhouette, 0.4), 0.96, rng);
      // 소나무 두 그루
      ctx.save(); ctx.fillStyle = rgba(P.silhouette, 0.85);
      [[190, 690, 46], [250, 705, 34]].forEach(function (t) {
        for (let i = 0; i < 3; i++) {
          const w = t[2] - i * 11, yy = t[1] - i * 40;
          ctx.beginPath(); ctx.moveTo(t[0], yy - 56); ctx.lineTo(t[0] - w, yy); ctx.lineTo(t[0] + w, yy); ctx.closePath(); ctx.fill();
        }
        ctx.fillRect(t[0] - 3, t[1] - 4, 6, 22);
      });
      ctx.restore();
    },

    wave: function (ctx, P, rng, env) {
      const W = env.W, H = env.H, hor = 470;
      glow(ctx, 840, 250, 380, P.glow, 0.5);
      circ(ctx, 840, 250, 84, rgba(lighten(P.glow, 0.45), 0.92));
      // 바다
      ctx.save();
      ctx.fillStyle = lgrad(ctx, 0, hor, 0, H, [[0, lighten(P.far, 0.25)], [0.4, P.mid], [1, P.near]]);
      ctx.fillRect(0, hor, W, H - hor);
      ctx.restore();
      // 수평선 반짝임
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const y = hor + 8 + rng() * 240;
        const x = 760 + rng() * 260;
        ctx.globalAlpha = 0.2 + rng() * 0.4;
        ctx.fillStyle = lighten(P.glow, 0.4);
        ctx.fillRect(x, y, 30 + rng() * 90, 2.5);
      }
      ctx.restore();
      // 파도 층
      function waveBand(baseY, amp, color, alpha, phase) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, H); ctx.lineTo(0, baseY);
        for (let x = 0; x <= W; x += 10) {
          const y = baseY + Math.sin(x * 0.014 + phase) * amp + Math.sin(x * 0.031 + phase * 2) * amp * 0.4;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        // 흰 물결
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = rgba(lighten(P.wash, 0.72), 0.85);
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const x0 = 60 + rng() * 800, len = 120 + rng() * 160;
          ctx.beginPath();
          for (let x = 0; x <= len; x += 8) {
            const yy = baseY + Math.sin((x0 + x) * 0.014 + phase) * amp + Math.sin((x0 + x) * 0.031 + phase * 2) * amp * 0.4 - 4;
            if (x === 0) ctx.moveTo(x0 + x, yy); else ctx.lineTo(x0 + x, yy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      waveBand(590, 26, mix(P.mid, P.far, 0.35), 0.85, 0.4);
      waveBand(660, 30, P.mid, 0.92, 2.1);
      waveBand(730, 34, P.near, 0.96, 4.2);
      // 작은 배
      ctx.save();
      ctx.translate(300, 560);
      ctx.fillStyle = rgba(P.silhouette, 0.88);
      ctx.beginPath(); ctx.moveTo(-46, 0); ctx.quadraticCurveTo(0, 26, 46, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-3, -70, 5, 70);
      ctx.beginPath(); ctx.moveTo(4, -68); ctx.lineTo(52, -14); ctx.lineTo(4, -10); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-4, -56); ctx.lineTo(-38, -12); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 갈매기
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.7); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[420, 230, 18], [500, 180, 14], [340, 170, 11]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
    },

    window: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 280, 210, 320, P.glow, 0.5);
      // 창밖 풍경
      // 창틀
      const x0 = 330, y0 = 110, w = 540, h = 520;
      // 커튼
      ctx.save();
      ctx.fillStyle = rgba(mix(P.accent, P.paper, 0.45), 0.9);
      ctx.beginPath(); ctx.moveTo(x0 - 60, y0 - 20); ctx.lineTo(x0 + 120, y0 - 20);
      ctx.quadraticCurveTo(x0 + 70, y0 + 240, x0 + 100, y0 + h + 30); ctx.lineTo(x0 - 60, y0 + h + 30); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0 + w + 60, y0 - 20); ctx.lineTo(x0 + w - 120, y0 - 20);
      ctx.quadraticCurveTo(x0 + w - 70, y0 + 240, x0 + w - 100, y0 + h + 30); ctx.lineTo(x0 + w + 60, y0 + h + 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(P.near, 0.25); ctx.lineWidth = 4;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(x0 - 50 + i * 40, y0); ctx.quadraticCurveTo(x0 + i * 40, y0 + 260, x0 - 40 + i * 44, y0 + h + 20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0 + w + 50 - i * 40, y0); ctx.quadraticCurveTo(x0 + w - i * 40, y0 + 260, x0 + w + 40 - i * 44, y0 + h + 20); ctx.stroke();
      }
      ctx.restore();
      // 창문(안쪽 풍경)
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      ctx.fillStyle = lgrad(ctx, 0, y0, 0, y0 + h, [[0, lighten(P.far, 0.3)], [0.55, P.wash], [1, lighten(P.wash, 0.3)]]);
      ctx.fillRect(x0, y0, w, h);
      cloudBlob(ctx, x0 + 170, y0 + 120, 300, mix('#ffffff', P.wash, 0.2), 0.85, rng, P.mid);
      cloudBlob(ctx, x0 + 380, y0 + 220, 260, mix('#ffffff', P.wash, 0.25), 0.7, rng, P.mid);
      // 창가 풍경 위 빗방울/꽃가지
      if (env.themeId === 'winter') {
        for (let i = 0; i < 60; i++) { ctx.globalAlpha = 0.5 + rng() * 0.4; circ(ctx, x0 + rng() * w, y0 + rng() * h, 2 + rng() * 4, '#ffffff'); }
      } else if (env.themeId === 'spring') {
        ctx.strokeStyle = mix(P.near, '#4a3a2a', 0.3); ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0 + w, y0 + 60); ctx.quadraticCurveTo(x0 + 320, y0 + 160, x0 + 180, y0 + 250); ctx.stroke();
        [[x0 + 360, y0 + 140, 34], [x0 + 260, y0 + 210, 30], [x0 + 460, y0 + 100, 26]].forEach(function (b) {
          for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ell(ctx, b[0] + Math.cos(a) * b[2] * 0.6, b[1] + Math.sin(a) * b[2] * 0.6, b[2] * 0.5, b[2] * 0.38, lighten(P.accent, 0.35), a); }
          circ(ctx, b[0], b[1], b[2] * 0.18, P.accent);
        });
      } else {
        // 빗방울 흔적
        ctx.save();
        for (let i = 0; i < 46; i++) {
          const x = x0 + rng() * w, y = y0 + rng() * h, len = 10 + rng() * 40;
          ctx.strokeStyle = rgba('#ffffff', 0.25 + rng() * 0.35);
          ctx.lineWidth = 1.6 + rng() * 1.6;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.2, y + len); ctx.stroke();
        }
        ctx.restore();
      }
      // 창 유리 반사
      ctx.fillStyle = rgba('#ffffff', 0.16);
      ctx.beginPath(); ctx.moveTo(x0 + 40, y0); ctx.lineTo(x0 + 170, y0); ctx.lineTo(x0 + 60, y0 + h); ctx.lineTo(x0 - 70, y0 + h); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 창틀 bars
      ctx.save();
      ctx.strokeStyle = lighten(P.paper, 0.05);
      ctx.lineWidth = 16;
      ctx.strokeRect(x0, y0, w, h);
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(x0 + w / 2, y0); ctx.lineTo(x0 + w / 2, y0 + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, y0 + h * 0.46); ctx.lineTo(x0 + w, y0 + h * 0.46); ctx.stroke();
      // 창문 테두리 그림자
      ctx.strokeStyle = rgba(P.silhouette, 0.25); ctx.lineWidth = 3;
      ctx.strokeRect(x0 - 8, y0 - 8, w + 16, h + 16);
      // 선반
      ctx.fillStyle = lighten(P.paper, 0.02);
      ctx.fillRect(x0 - 90, y0 + h, w + 180, 34);
      ctx.fillStyle = rgba(P.silhouette, 0.18);
      ctx.fillRect(x0 - 90, y0 + h + 34, w + 180, 10);
      ctx.restore();
      // 화분
      ctx.save();
      ctx.translate(x0 + w - 110, y0 + h);
      ctx.fillStyle = mix(P.accent, '#8a4b2c', 0.5);
      ctx.beginPath(); ctx.moveTo(-34, -46); ctx.lineTo(34, -46); ctx.lineTo(24, 0); ctx.lineTo(-24, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(P.near, P.mid, 0.4);
      [[-18, -86, -0.5], [6, -100, -0.1], [26, -80, 0.5], [0, -70, 0.2]].forEach(function (l) {
        ell(ctx, l[0], l[1], 12, 34, mix(P.mid, P.near, 0.35), l[2]);
      });
      ctx.restore();
      // 작은 책 두 권
      ctx.save();
      ctx.translate(x0 + 40, y0 + h - 2);
      ctx.fillStyle = P.accent; ctx.fillRect(0, -18, 110, 18);
      ctx.fillStyle = mix(P.accent, P.paper, 0.45); ctx.fillRect(14, -36, 88, 18);
      ctx.restore();
    },

    book: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 600, 260, 380, P.glow, 0.5);
      hill(ctx, W, H, 650, 26, P.far, 0.65, rng);
      hill(ctx, W, H, 720, 22, P.mid, 0.85, rng);
      // 펼쳐진 책
      const bx = 600, by = 560;
      ctx.save();
      // 그림자
      ell(ctx, bx, by + 96, 370, 40, rgba(P.silhouette, 0.2));
      // 왼쪽 페이지
      ctx.fillStyle = lighten(P.paper, 0.25);
      ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.quadraticCurveTo(bx - 170, by - 120, bx - 350, by - 76);
      ctx.lineTo(bx - 330, by + 76); ctx.quadraticCurveTo(bx - 170, by + 34, bx, by + 98); ctx.closePath(); ctx.fill();
      // 오른쪽 페이지
      ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.quadraticCurveTo(bx + 170, by - 120, bx + 350, by - 76);
      ctx.lineTo(bx + 330, by + 76); ctx.quadraticCurveTo(bx + 170, by + 34, bx, by + 98); ctx.closePath(); ctx.fill();
      // 표지 아래
      ctx.fillStyle = mix(P.accent, P.near, 0.35);
      ctx.beginPath(); ctx.moveTo(bx - 372, by - 62); ctx.lineTo(bx, by - 30); ctx.lineTo(bx + 372, by - 62);
      ctx.lineTo(bx + 352, by + 92); ctx.quadraticCurveTo(bx + 170, by + 48, bx, by + 114); ctx.quadraticCurveTo(bx - 170, by + 48, bx - 352, by + 92); ctx.closePath(); ctx.fill();
      // 다시 페이지 (표지 위로)
      ctx.fillStyle = lighten(P.paper, 0.25);
      ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.quadraticCurveTo(bx - 170, by - 120, bx - 350, by - 76);
      ctx.lineTo(bx - 330, by + 76); ctx.quadraticCurveTo(bx - 170, by + 34, bx, by + 98); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.quadraticCurveTo(bx + 170, by - 120, bx + 350, by - 76);
      ctx.lineTo(bx + 330, by + 76); ctx.quadraticCurveTo(bx + 170, by + 34, bx, by + 98); ctx.closePath(); ctx.fill();
      // 책등 그늘
      ctx.strokeStyle = rgba(P.silhouette, 0.3); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.lineTo(bx, by + 98); ctx.stroke();
      // 글줄
      ctx.strokeStyle = rgba(P.ink, 0.35); ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const yy = by - 36 + i * 24, len = 230 - i * 22;
        ctx.beginPath(); ctx.moveTo(bx - 320 + i * 6, yy); ctx.quadraticCurveTo(bx - 170, yy - 34 + i * 6, bx - 88, yy - 12 + i * 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx + 88, yy - 12 + i * 6); ctx.quadraticCurveTo(bx + 170, yy - 34 + i * 6, bx + 88 + len, yy - 4); ctx.stroke();
      }
      ctx.restore();
      // 위로 피어오르는 반짝임
      for (let i = 0; i < 12; i++) {
        const x = bx - 240 + rng() * 480, y = 160 + rng() * 240;
        sparkle(ctx, x, y, 7 + rng() * 12, lighten(P.glow, 0.3), 0.5 + rng() * 0.45);
      }
      grassLine(ctx, 130, 1080, 740, P.near, 0.7, rng, 34, 26);
    },

    plane: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 880, 200, 320, P.glow, 0.55);
      circ(ctx, 880, 200, 66, rgba(lighten(P.glow, 0.45), 0.9));
      cloudBlob(ctx, 260, 560, 460, mix('#ffffff', P.wash, 0.2), 0.9, rng, P.mid);
      cloudBlob(ctx, 920, 590, 420, mix('#ffffff', P.wash, 0.25), 0.85, rng, P.mid);
      cloudBlob(ctx, 560, 660, 380, mix('#ffffff', P.wash, 0.3), 0.8, rng, P.mid);
      cloudBlob(ctx, 320, 300, 300, mix('#ffffff', P.wash, 0.2), 0.6, rng, P.mid);
      // 점선 비행 궤적
      ctx.save();
      ctx.strokeStyle = rgba(P.accent, 0.8); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([2, 24]);
      ctx.beginPath();
      ctx.moveTo(60, 520); ctx.bezierCurveTo(260, 560, 360, 380, 520, 420);
      ctx.bezierCurveTo(640, 450, 640, 300, 760, 320); ctx.stroke();
      ctx.restore();
      // 종이비행기
      ctx.save();
      ctx.translate(800, 290); ctx.rotate(-0.32);
      ctx.fillStyle = lighten(P.paper, 0.2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-160, -62); ctx.lineTo(-120, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(P.accent, P.paper, 0.35);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-120, 8); ctx.lineTo(-140, 70); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(P.accent, P.near, 0.2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-160, -62); ctx.lineTo(-128, -10); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 구름 위 섬
      hill(ctx, W, H, 700, 24, P.far, 0.7, rng);
      hill(ctx, W, H, 760, 26, P.mid, 0.9, rng);
      hill(ctx, W, H, 800, 14, P.near, 0.95, rng);
    },

    lighthouse: function (ctx, P, rng, env) {
      const W = env.W, H = env.H, hor = 480;
      glow(ctx, 840, 200, 380, P.glow, 0.5);
      circ(ctx, 840, 200, 70, rgba(lighten(P.glow, 0.45), 0.9));
      // 바다
      ctx.save();
      ctx.fillStyle = lgrad(ctx, 0, hor, 0, H, [[0, lighten(P.far, 0.2)], [0.45, P.mid], [1, P.near]]);
      ctx.fillRect(0, hor, W, H - hor);
      ctx.restore();
      // 파도 줄
      ctx.save(); ctx.strokeStyle = rgba(lighten(P.wash, 0.7), 0.55); ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const y = hor + 30 + i * 24, x = rng() * 900, len = 80 + rng() * 120;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len / 2, y - 8, x + len, y); ctx.stroke();
      }
      ctx.restore();
      // 등대가 선 절벽
      const lx = 640, lb = 600, lt = 300, OX = 310;
      ctx.save();
      ctx.fillStyle = mix(P.near, P.silhouette, 0.35);
      ctx.beginPath();
      ctx.moveTo(60 + OX, H); ctx.quadraticCurveTo(180 + OX, 600, 400 + OX, 590); ctx.quadraticCurveTo(520 + OX, 588, 560 + OX, 640);
      ctx.quadraticCurveTo(590 + OX, 720, 560 + OX, H); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 등대 몸통
      ctx.save();
      ctx.fillStyle = lighten(P.paper, 0.3);
      ctx.beginPath(); ctx.moveTo(lx - 62, lb); ctx.lineTo(lx - 38, lt); ctx.lineTo(lx + 38, lt); ctx.lineTo(lx + 62, lb); ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.accent;
      [0.22, 0.55].forEach(function (t) {
        const y = lt + (lb - lt) * t; const w = 40 + (62 - 40) * t;
        ctx.beginPath(); ctx.moveTo(lx - w, y); ctx.lineTo(lx - w + 6, y + 36); ctx.lineTo(lx + w - 6, y + 36); ctx.lineTo(lx + w, y); ctx.closePath(); ctx.fill();
      });
      // 발코니
      ctx.fillStyle = mix(P.near, P.silhouette, 0.4); ctx.fillRect(lx - 52, lt - 14, 104, 16);
      // 등탑
      ctx.fillStyle = mix(P.near, P.silhouette, 0.55); ctx.fillRect(lx - 30, lt - 76, 60, 64);
      ctx.fillStyle = lighten(P.glow, 0.2); ctx.fillRect(lx - 20, lt - 66, 40, 42);
      ctx.fillStyle = P.accent;
      ctx.beginPath(); ctx.moveTo(lx - 40, lt - 76); ctx.lineTo(lx, lt - 122); ctx.lineTo(lx + 40, lt - 76); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 불빛 두 줄기
      ctx.save();
      const oy = lt - 45;
      const beam = ctx.createLinearGradient(lx, oy, lx + 760, oy - 170);
      beam.addColorStop(0, rgba(lighten(P.glow, 0.4), 0.55)); beam.addColorStop(1, rgba(lighten(P.glow, 0.4), 0));
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(lx, oy - 8); ctx.lineTo(lx + 820, oy - 220); ctx.lineTo(lx + 820, oy - 40); ctx.lineTo(lx, oy + 8); ctx.closePath(); ctx.fill();
      const beam2 = ctx.createLinearGradient(lx, oy, lx - 420, oy - 100);
      beam2.addColorStop(0, rgba(lighten(P.glow, 0.4), 0.4)); beam2.addColorStop(1, rgba(lighten(P.glow, 0.4), 0));
      ctx.fillStyle = beam2;
      ctx.beginPath(); ctx.moveTo(lx, oy - 8); ctx.lineTo(lx - 480, oy - 130); ctx.lineTo(lx - 480, oy + 20); ctx.lineTo(lx, oy + 8); ctx.closePath(); ctx.fill();
      ctx.restore();
      glow(ctx, lx, oy, 120, lighten(P.glow, 0.4), 0.7);
      // 갈매기
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.7); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[620, 240, 16], [700, 290, 12], [560, 300, 10]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
    },

    train: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 860, 220, 320, P.glow, 0.55);
      circ(ctx, 860, 220, 70, rgba(lighten(P.glow, 0.45), 0.9));
      hill(ctx, W, H, 500, 40, P.far, 0.75, rng);
      hill(ctx, W, H, 590, 36, P.mid, 0.85, rng);
      hill(ctx, W, H, 680, 24, P.near, 0.9, rng);
      // 철길
      ctx.save();
      ctx.fillStyle = rgba(P.silhouette, 0.7);
      ctx.fillRect(0, 700, W, 12);
      for (let x = 20; x < W; x += 46) ctx.fillRect(x, 712, 14, 16);
      ctx.restore();
      // 기차 (왼쪽에서 오른쪽으로)
      const baseY = 700;
      ctx.save();
      function wheel(x) { circ(ctx, x, baseY - 4, 22, rgba(P.silhouette, 0.9)); circ(ctx, x, baseY - 4, 9, P.wash); }
      // 객차 2량
      [[470, 1], [740, 1]].forEach(function (c) {
        const x = c[0];
        ctx.fillStyle = mix(P.accent, P.paper, 0.3);
        ctx.beginPath(); ctx.roundRect(x, baseY - 176, 230, 138, 14); ctx.fill();
        ctx.fillStyle = lighten(P.paper, 0.25);
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 18 + i * 52, baseY - 152, 36, 52);
        ctx.fillStyle = rgba(P.silhouette, 0.75);
        ctx.fillRect(x + 10, baseY - 78, 210, 10);
        wheel(x + 46); wheel(x + 184);
      });
      // 기관차
      const ex = 150;
      ctx.fillStyle = mix(P.near, P.silhouette, 0.3);
      ctx.beginPath(); ctx.roundRect(ex, baseY - 190, 280, 150, 16); ctx.fill();
      ctx.fillStyle = mix(P.accent, P.near, 0.25);
      ctx.beginPath(); ctx.roundRect(ex + 180, baseY - 250, 100, 90, 12); ctx.fill();
      ctx.fillStyle = lighten(P.paper, 0.3);
      ctx.beginPath(); ctx.roundRect(ex + 196, baseY - 236, 68, 48, 8); ctx.fill();
      // 굴뚝
      ctx.fillStyle = rgba(P.silhouette, 0.9);
      ctx.beginPath(); ctx.roundRect(ex + 52, baseY - 236, 46, 70, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(ex + 36, baseY - 248, 78, 22, 8); ctx.fill();
      // 램프
      ctx.fillStyle = lighten(P.glow, 0.35);
      circ(ctx, ex + 6, baseY - 116, 22, lighten(P.glow, 0.35));
      // 바퀴
      wheel(ex + 66); wheel(ex + 150); wheel(ex + 232);
      // 연기
      for (let i = 0; i < 7; i++) {
        const sx = ex + 74 - i * 62 + Math.sin(i) * 10, sy = baseY - 290 - i * 46;
        const r = 34 + i * 12;
        cloudBlob(ctx, sx, sy, r * 2.4, mix('#ffffff', P.wash, 0.35), 0.55 - i * 0.05, rng, P.mid);
      }
      ctx.restore();
      grassLine(ctx, 80, 1120, 640, P.near, 0.7, rng, 36, 26);
    },

    cat: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      const mx = 770, my = 250, R = 118;
      glow(ctx, mx, my, 360, P.glow, 0.45);
      circ(ctx, mx, my, R, lgrad(ctx, mx - R, my - R, mx + R, my + R, [[0, lighten(P.glow, 0.5)], [1, P.glow]]));
      // 달 표면 무늬
      ctx.save(); ctx.globalAlpha = 0.16; circ(ctx, mx - 38, my - 26, 26, P.accent); circ(ctx, mx + 30, my + 24, 34, P.accent); circ(ctx, mx + 44, my - 46, 14, P.accent); ctx.restore();
      drawStars(ctx, rng, W, H, 46, H * 0.6, lighten(P.glow, 0.4), P.isDark ? 0.95 : 0.6);
      // 담장
      ctx.save();
      ctx.fillStyle = mix(P.near, P.silhouette, 0.45);
      ctx.fillRect(0, 640, W, 160);
      ctx.fillStyle = rgba(P.silhouette, 0.35);
      ctx.fillRect(0, 640, W, 22);
      for (let x = 30; x < W; x += 170) ctx.fillRect(x, 662, 8, 138);
      ctx.restore();
      // 고양이 실루엣 (담장 위)
      const cx = 640, cy = 640;
      ctx.save();
      ctx.fillStyle = rgba(P.silhouette, 0.96);
      // 몸통
      ell(ctx, cx, cy - 92, 88, 104, rgba(P.silhouette, 0.96));
      // 머리
      circ(ctx, cx + 6, cy - 222, 62, rgba(P.silhouette, 0.96));
      // 귀
      ctx.beginPath(); ctx.moveTo(cx - 44, cy - 250); ctx.lineTo(cx - 60, cy - 326); ctx.lineTo(cx - 6, cy - 276); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 56, cy - 252); ctx.lineTo(cx + 74, cy - 326); ctx.lineTo(cx + 20, cy - 278); ctx.closePath(); ctx.fill();
      // 꼬리
      ctx.strokeStyle = rgba(P.silhouette, 0.96); ctx.lineWidth = 30; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 80, cy - 40); ctx.quadraticCurveTo(cx - 200, cy - 40, cx - 170, cy - 150); ctx.stroke();
      // 눈 (노란 발광)
      ctx.fillStyle = lighten(P.glow, 0.25);
      ctx.beginPath(); ctx.ellipse(cx - 16, cy - 230, 12, 16, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 30, cy - 230, 12, 16, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(P.silhouette, 1);
      ctx.fillRect(cx - 18, cy - 244, 5, 28); ctx.fillRect(cx + 28, cy - 244, 5, 28);
      ctx.restore();
      // 작은 별 반짝임
      [[300, 190, 12], [420, 320, 8], [960, 420, 10]].forEach(function (s) { sparkle(ctx, s[0], s[1], s[2], lighten(P.glow, 0.4), 0.85); });
    },

    lamp: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      drawStars(ctx, rng, W, H, 40, H * 0.6, lighten(P.glow, 0.4), 0.8);
      hill(ctx, W, H, 620, 30, P.far, 0.85, rng);
      hill(ctx, W, H, 700, 26, P.mid, 0.92, rng);
      hill(ctx, W, H, 770, 16, P.near, 0.98, rng);
      // 가로등
      const lx = 430, base = 760, top = 250;
      glow(ctx, lx, top + 20, 360, P.glow, 0.55);
      ctx.save();
      ctx.strokeStyle = rgba(P.silhouette, 0.95); ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx, base); ctx.lineTo(lx, top + 30); ctx.quadraticCurveTo(lx, top - 20, lx + 90, top - 20); ctx.stroke();
      ctx.fillStyle = rgba(P.silhouette, 0.95);
      ctx.beginPath(); ctx.ellipse(lx + 112, top + 4, 40, 22, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = lighten(P.glow, 0.35);
      ctx.beginPath(); ctx.ellipse(lx + 112, top + 20, 26, 12, 0, 0, TAU); ctx.fill();
      // 바닥 불빛 웅덩이
      ctx.fillStyle = rgrad(ctx, lx + 112, base, 0, 300, [[0, rgba(lighten(P.glow, 0.3), 0.5)], [0.5, rgba(lighten(P.glow, 0.3), 0.18)], [1, rgba(lighten(P.glow, 0.3), 0)]]);
      ctx.beginPath(); ctx.ellipse(lx + 112, base, 320, 70, 0, 0, TAU); ctx.fill();
      ctx.restore();
      // 빛줄기
      ctx.save();
      ctx.fillStyle = lgrad(ctx, lx + 112, top + 20, lx + 112, base, [[0, rgba(lighten(P.glow, 0.3), 0.28)], [1, rgba(lighten(P.glow, 0.3), 0)]]);
      ctx.beginPath(); ctx.moveTo(lx + 86, top + 24); ctx.lineTo(lx + 138, top + 24); ctx.lineTo(lx + 300, base); ctx.lineTo(lx - 80, base); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 벤치
      ctx.save();
      ctx.fillStyle = rgba(P.silhouette, 0.85);
      ctx.fillRect(760, 672, 300, 16);
      ctx.fillRect(776, 688, 14, 56); ctx.fillRect(1032, 688, 14, 56);
      ctx.fillRect(760, 624, 300, 14); ctx.fillRect(776, 622, 12, 60); ctx.fillRect(1032, 622, 12, 60);
      ctx.restore();
      // 반딧불
      for (let i = 0; i < 10; i++) {
        const fx = 600 + rng() * 520, fy = 480 + rng() * 220;
        glow(ctx, fx, fy, 26, lighten(P.glow, 0.4), 0.6);
        circ(ctx, fx, fy, 4, lighten(P.glow, 0.4));
      }
    },

    rainbow: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 920, 180, 300, P.glow, 0.5);
      circ(ctx, 920, 180, 60, rgba(lighten(P.glow, 0.45), 0.9));
      // 무지개
      const cx = 600, cy = 760, colors = ['#ef7c7c', '#f4a259', '#f6d05c', '#7fc98b', '#6fb7e8', '#9a86e0'];
      ctx.save();
      ctx.lineWidth = 30;
      ctx.globalAlpha = 0.72;
      colors.forEach(function (c, i) {
        ctx.strokeStyle = mix(c, P.wash, 0.15);
        ctx.beginPath(); ctx.arc(cx, cy, 470 - i * 31, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
      });
      ctx.restore();
      // 양쪽 구름
      cloudBlob(ctx, 130, 560, 360, mix('#ffffff', P.wash, 0.15), 0.95, rng, P.mid);
      cloudBlob(ctx, 1080, 560, 360, mix('#ffffff', P.wash, 0.15), 0.95, rng, P.mid);
      cloudBlob(ctx, 360, 220, 260, mix('#ffffff', P.wash, 0.2), 0.7, rng, P.mid);
      sc_ground(ctx, P, W, H, rng, 640);
      grassLine(ctx, 100, 1100, 758, P.near, 0.8, rng, 46, 32);
      // 작은 새
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.6); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[380, 400, 14], [450, 360, 10]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
    },

    leaf: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 880, 220, 320, P.glow, 0.55);
      circ(ctx, 880, 220, 66, rgba(lighten(P.glow, 0.45), 0.9));
      hill(ctx, W, H, 560, 34, P.far, 0.72, rng);
      hill(ctx, W, H, 650, 40, P.mid, 0.85, rng);
      hill(ctx, W, H, 730, 30, P.near, 0.92, rng);
      // 큰 단풍잎
      ctx.save();
      ctx.translate(560, 380);
      ctx.rotate(-0.25);
      const c = P.accent, c2 = mix(P.accent, P.glow, 0.45);
      ctx.fillStyle = lgrad(ctx, -160, -160, 160, 160, [[0, c2], [1, c]]);
      // 단풍잎 (5갈래)
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.62;
        const len = i === 2 ? 220 : (i === 1 || i === 3 ? 190 : 140);
        ctx.save(); ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 20);
        ctx.quadraticCurveTo(-46, -len * 0.4, -20, -len * 0.72);
        ctx.lineTo(0, -len);
        ctx.lineTo(20, -len * 0.72);
        ctx.quadraticCurveTo(46, -len * 0.4, 0, 20);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // 잎맥
      ctx.strokeStyle = rgba(P.near, 0.5); ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.62;
        const len = i === 2 ? 210 : (i === 1 || i === 3 ? 180 : 130);
        ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
      }
      // 잎자루
      ctx.strokeStyle = mix(P.near, '#4a2a14', 0.3); ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(10, 80, 40, 130); ctx.stroke();
      ctx.restore();
      // 바람 결
      ctx.save(); ctx.strokeStyle = rgba(lighten(P.paper, 0.2), 0.55); ctx.lineWidth = 5; ctx.lineCap = 'round';
      [[160, 300, 300, 60], [700, 520, 320, 50], [120, 520, 240, 44]].forEach(function (s) {
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.bezierCurveTo(s[0] + s[2] * 0.4, s[1] - s[3], s[0] + s[2] * 0.7, s[1] + s[3], s[0] + s[2], s[1]); ctx.stroke();
      });
      ctx.restore();
      // 흩날리는 작은 잎
      for (let i = 0; i < 16; i++) {
        const x = 120 + rng() * 960, y = 150 + rng() * 520, r = 12 + rng() * 16, rot = rng() * TAU;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = rgba(i % 3 ? P.accent : mix(P.accent, P.glow, 0.5), 0.8);
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.9, 0, 0, r); ctx.quadraticCurveTo(-r * 0.9, 0, 0, -r); ctx.fill();
        ctx.restore();
      }
      grassLine(ctx, 100, 1100, 760, mix(P.near, '#3a1f0e', 0.3), 0.8, rng, 40, 28);
    },

    boat: function (ctx, P, rng, env) {
      const W = env.W, H = env.H, hor = 470;
      glow(ctx, 840, 250, 380, P.glow, 0.5);
      circ(ctx, 840, 250, 80, rgba(lighten(P.glow, 0.45), 0.9));
      ctx.save();
      ctx.fillStyle = lgrad(ctx, 0, hor, 0, H, [[0, lighten(P.far, 0.25)], [0.45, P.mid], [1, P.near]]);
      ctx.fillRect(0, hor, W, H - hor);
      ctx.restore();
      // 돛단배
      ctx.save();
      ctx.translate(560, 560);
      ctx.fillStyle = rgba(P.silhouette, 0.9);
      ctx.beginPath(); ctx.moveTo(-120, 0); ctx.quadraticCurveTo(0, 60, 130, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-4, -230, 9, 232);
      ctx.fillStyle = lighten(P.paper, 0.2);
      ctx.beginPath(); ctx.moveTo(8, -224); ctx.quadraticCurveTo(120, -150, 96, -24); ctx.lineTo(8, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(P.accent, 0.85);
      ctx.beginPath(); ctx.moveTo(-8, -190); ctx.quadraticCurveTo(-86, -130, -74, -24); ctx.lineTo(-8, -24); ctx.closePath(); ctx.fill();
      ctx.restore();
      // 물결
      function waveBand(baseY, amp, color, alpha, phase) {
        ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, baseY);
        for (let x = 0; x <= W; x += 10) ctx.lineTo(x, baseY + Math.sin(x * 0.014 + phase) * amp + Math.sin(x * 0.03 + phase * 2) * amp * 0.4);
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      waveBand(600, 24, mix(P.mid, P.far, 0.35), 0.85, 0.6);
      waveBand(670, 30, P.mid, 0.92, 2.4);
      waveBand(740, 32, P.near, 0.96, 4.4);
      // 갈매기
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.7); ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[360, 250, 16], [440, 200, 12]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(b[0] - b[2], b[1]); ctx.quadraticCurveTo(b[0] - b[2] * 0.4, b[1] - b[2] * 0.7, b[0], b[1]); ctx.quadraticCurveTo(b[0] + b[2] * 0.4, b[1] - b[2] * 0.7, b[0] + b[2], b[1]); ctx.stroke();
      });
      ctx.restore();
    },

    house: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 260, 210, 340, P.glow, 0.5);
      circ(ctx, 260, 210, 64, rgba(lighten(P.glow, 0.45), 0.9));
      hill(ctx, W, H, 560, 34, P.far, 0.78, rng);
      hill(ctx, W, H, 650, 36, P.mid, 0.9, rng);
      hill(ctx, W, H, 730, 28, P.near, 0.95, rng);
      // 집
      const hx = 560, hy = 620;
      ctx.save();
      ctx.fillStyle = mix(P.paper, P.accent, 0.22);
      ctx.fillRect(hx, hy - 200, 320, 200);
      // 지붕
      ctx.fillStyle = mix(P.accent, P.near, 0.35);
      ctx.beginPath(); ctx.moveTo(hx - 44, hy - 194); ctx.lineTo(hx + 160, hy - 320); ctx.lineTo(hx + 364, hy - 194); ctx.closePath(); ctx.fill();
      // 굴뚝 + 연기
      ctx.fillStyle = mix(P.near, P.silhouette, 0.3);
      ctx.fillRect(hx + 236, hy - 296, 36, 84);
      for (let i = 0; i < 4; i++) cloudBlob(ctx, hx + 262 + i * 22, hy - 340 - i * 40, 90 + i * 26, mix('#ffffff', P.wash, 0.3), 0.5 - i * 0.09, rng, P.mid);
      // 창문 (노란 불빛)
      glow(ctx, hx + 86, hy - 110, 120, lighten(P.glow, 0.4), 0.6);
      ctx.fillStyle = lighten(P.glow, 0.35); ctx.fillRect(hx + 52, hy - 148, 70, 76);
      ctx.fillStyle = lighten(P.glow, 0.35); ctx.fillRect(hx + 200, hy - 148, 70, 76);
      ctx.strokeStyle = mix(P.near, P.silhouette, 0.4); ctx.lineWidth = 7;
      [hx + 52, hx + 200].forEach(function (x) {
        ctx.strokeRect(x, hy - 148, 70, 76);
        ctx.beginPath(); ctx.moveTo(x + 35, hy - 148); ctx.lineTo(x + 35, hy - 72); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, hy - 110); ctx.lineTo(x + 70, hy - 110); ctx.stroke();
      });
      // 문
      ctx.fillStyle = mix(P.accent, P.near, 0.5);
      ctx.fillRect(hx + 138, hy - 118, 48, 118);
      circ(ctx, hx + 176, hy - 56, 5, lighten(P.glow, 0.4));
      ctx.restore();
      // 나무
      ctx.save();
      ctx.fillStyle = mix(P.near, '#3a2a18', 0.4);
      ctx.fillRect(960, 520, 26, 180);
      [[960, 470, 92], [1030, 500, 78], [900, 510, 66]].forEach(function (c) {
        ctx.fillStyle = mix(P.mid, P.near, 0.35); ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, TAU); ctx.fill();
      });
      ctx.restore();
      // 울타리
      ctx.save(); ctx.fillStyle = rgba(mix(P.paper, P.accent, 0.5), 0.9);
      for (let x = 60; x < 420; x += 46) { ctx.beginPath(); ctx.roundRect(x, 640, 22, 76, 8); ctx.fill(); }
      ctx.fillRect(50, 664, 390, 12);
      ctx.restore();
      grassLine(ctx, 80, 1120, 760, P.near, 0.8, rng, 36, 28);
    },

    kite: function (ctx, P, rng, env) {
      const W = env.W, H = env.H;
      glow(ctx, 260, 220, 320, P.glow, 0.55);
      circ(ctx, 260, 220, 66, rgba(lighten(P.glow, 0.45), 0.9));
      cloudBlob(ctx, 880, 180, 340, mix('#ffffff', P.wash, 0.2), 0.85, rng, P.mid);
      cloudBlob(ctx, 600, 420, 280, mix('#ffffff', P.wash, 0.25), 0.6, rng, P.mid);
      hill(ctx, W, H, 600, 34, P.far, 0.8, rng);
      hill(ctx, W, H, 690, 40, P.mid, 0.9, rng);
      hill(ctx, W, H, 770, 24, P.near, 0.95, rng);
      // 연
      const kx = 700, ky = 300;
      ctx.save();
      ctx.translate(kx, ky); ctx.rotate(0.22);
      // 다이아몬드
      ctx.fillStyle = P.accent;
      ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(110, 0); ctx.lineTo(0, 190); ctx.lineTo(-110, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lighten(P.glow, 0.25);
      ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(110, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(P.accent, P.paper, 0.4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-110, 0); ctx.lineTo(0, 190); ctx.closePath(); ctx.fill();
      // 십자 막대
      ctx.strokeStyle = rgba(P.silhouette, 0.55); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(0, 190); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-110, 0); ctx.lineTo(110, 0); ctx.stroke();
      // 꼬리
      ctx.strokeStyle = P.accent; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 190); ctx.bezierCurveTo(-40, 260, 50, 310, -20, 380); ctx.bezierCurveTo(-70, 430, 30, 470, -10, 520); ctx.stroke();
      [[-26, 250], [10, 320], [-30, 392], [-8, 460]].forEach(function (b) {
        ctx.fillStyle = lighten(P.glow, 0.2);
        ctx.beginPath(); ctx.moveTo(b[0], b[1] - 14); ctx.lineTo(b[0] + 22, b[1]); ctx.lineTo(b[0], b[1] + 14); ctx.lineTo(b[0] - 22, b[1]); ctx.closePath(); ctx.fill();
      });
      ctx.restore();
      // 연줄
      ctx.save(); ctx.strokeStyle = rgba(P.silhouette, 0.45); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(650, 360); ctx.bezierCurveTo(480, 520, 320, 560, 180, 700); ctx.stroke(); ctx.restore();
      grassLine(ctx, 100, 1100, 760, P.near, 0.85, rng, 50, 36);
    }
  };

  /* ---------- 분위기 연출(입자·질감) ---------- */
  function particleLayer(ctx, P, subject, themeId, rng, W, H) {
    ctx.save();
    if (subject === 'petal' || themeId === 'spring') {
      for (let i = 0; i < 18; i++) {
        const x = rng() * W, y = rng() * H * 0.9, r = 8 + rng() * 12, rot = rng() * TAU;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = rgba(i % 2 ? lighten(P.accent, 0.35) : lighten(P.accent, 0.15), 0.75);
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    if (subject === 'leaf' || themeId === 'autumn') {
      for (let i = 0; i < 12; i++) {
        const x = rng() * W, y = rng() * H * 0.9, r = 7 + rng() * 10, rot = rng() * TAU;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = rgba(lighten(P.accent, rng() * 0.3), 0.7);
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    if (subject === 'snow' || themeId === 'winter') {
      for (let i = 0; i < 30; i++) {
        ctx.globalAlpha = 0.35 + rng() * 0.45;
        circ(ctx, rng() * W, rng() * H * 0.85, 1.5 + rng() * 3.5, '#ffffff');
      }
    }
    if (subject === 'star' || (P.isDark && subject !== 'rain')) {
      for (let i = 0; i < 10; i++) sparkle(ctx, rng() * W, rng() * H * 0.55, 5 + rng() * 9, lighten(P.glow, 0.4), 0.35 + rng() * 0.5);
    }
    if (subject === 'kite' || themeId === 'joy') {
      for (let i = 0; i < 8; i++) {
        const x = rng() * W, y = rng() * H * 0.5;
        sparkle(ctx, x, y, 6 + rng() * 8, lighten(P.accent, 0.2), 0.55);
      }
    }
    ctx.restore();
  }

  let noiseTile = null;
  function getNoiseTile() {
    if (noiseTile) return noiseTile;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const img = x.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    noiseTile = c;
    return c;
  }

  function finishLayer(ctx, P, style, rng, W, H) {
    // 수채화 물 번짐
    if (style === 'watercolor' || style === 'pastel') {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const blobs = style === 'watercolor' ? 7 : 3;
      for (let i = 0; i < blobs; i++) {
        const x = rng() * W, y = rng() * H, r = 180 + rng() * 260;
        const col = i % 2 ? P.wash : P.accent;
        ctx.fillStyle = rgrad(ctx, x, y, 0, r, [[0, rgba(col, style === 'watercolor' ? 0.16 : 0.07)], [0.6, rgba(col, 0.06)], [1, rgba(col, 0)]]);
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.restore();
    }
    // 빛 번짐
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lx = 1000 + rng() * 100, ly = 40 + rng() * 80;
    ctx.fillStyle = rgrad(ctx, lx, ly, 0, 520, [[0, rgba(lighten(P.glow, 0.4), P.isDark ? 0.3 : 0.22)], [1, rgba(P.glow, 0)]]);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // 판화 질감(해칭 + 테두리)
    if (style === 'print') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = rgba(P.silhouette, 0.16);
      ctx.lineWidth = 1.6;
      for (let i = -H; i < W; i += 9) {
        ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = rgba(P.silhouette, 0.55);
      ctx.lineWidth = 10;
      ctx.strokeRect(26, 26, W - 52, H - 52);
      ctx.lineWidth = 3;
      ctx.strokeRect(44, 44, W - 88, H - 88);
      ctx.restore();
    }

    // 종이 그레인 (노이즈 타일)
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = style === 'print' ? 0.5 : (style === 'pastel' ? 0.22 : 0.34);
      const pat = ctx.createPattern(getNoiseTile(), 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } catch (e) { /* ignore */ }

    // 비네트
    ctx.save();
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, rgba(P.isDark ? '#000000' : mix(P.near, '#241a12', 0.4), P.isDark ? 0.42 : 0.2));
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /* ---------- 메인 렌더 ---------- */
  const ART_W = 1200, ART_H = 800;
  let workCanvas = null;

  function renderArt(opt) {
    const theme = THEME_BY_ID[opt.theme] || THEMES[0];
    const style = opt.style || theme.defaultStyle;
    const subject = SUBJECT_BY_ID[opt.subject] ? opt.subject : theme.defaultSubject;
    const paletteId = opt.palette || 'theme';
    const P = buildPalette(theme.pal, style, paletteId);
    const rng = mulberry32((opt.seed >>> 0) || (hashStr(String(opt.title || '') + (opt.body || '')) || 7));
    const W = ART_W, H = ART_H;

    if (!workCanvas) { workCanvas = document.createElement('canvas'); workCanvas.width = W; workCanvas.height = H; }
    const ctx = workCanvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.clearRect(0, 0, W, H);

    // 하늘 배경
    ctx.fillStyle = lgrad(ctx, 0, 0, 0, H, [[0, P.sky1], [0.5, P.sky2], [0.82, mix(P.sky2, P.near, 0.22)], [1, mix(P.sky2, P.near, 0.4)]]);
    ctx.fillRect(0, 0, W, H);

    // 기본 광원
    const gl = { x: 780, y: 230 };
    glow(ctx, gl.x, gl.y, 460, P.glow, P.isDark ? 0.34 : 0.5);

    // 밤/별 분위기 기본 별
    const wantStars = P.isDark || theme.time === 'night' || subject === 'star' || subject === 'moon' || subject === 'lamp' || subject === 'cat';
    if (wantStars) drawStars(ctx, rng, W, H, 46, H * 0.6, lighten(P.glow, 0.42), P.isDark ? 0.95 : 0.5);

    // 구름 (해·비·눈·창문·무지개·연·비행기 등 자체 구름이 있는 소재는 생략)
    const ownCloud = ['rain', 'cloud', 'window', 'rainbow', 'kite', 'plane', 'lighthouse', 'boat', 'wave', 'sun', 'moon'];
    if (ownCloud.indexOf(subject) < 0 && !P.isPrint) {
      cloudBlob(ctx, 250 + rng() * 180, 180 + rng() * 90, 360, mix('#ffffff', P.wash, 0.25), P.isDark ? 0.3 : 0.72, rng, P.mid);
      cloudBlob(ctx, 980 - rng() * 160, 140 + rng() * 90, 300, mix('#ffffff', P.wash, 0.3), P.isDark ? 0.25 : 0.55, rng, P.mid);
    }

    // 소재 그리기 (화면 왼쪽에 치우친 소재는 가운데로 옮김)
    const fn = SUBJECT_DRAW[subject] || SUBJECT_DRAW.star;
    ctx.save();
    fn(ctx, P, rng, { W: W, H: H, themeId: theme.id, style: style, subject: subject });
    ctx.restore();

    // 입자
    particleLayer(ctx, P, subject, theme.id, rng, W, H);

    // 마무리 질감
    finishLayer(ctx, P, style, rng, W, H);

    return workCanvas;
  }

  function artDataURL(opt, quality) {
    const c = renderArt(opt);
    try {
      const c2 = document.createElement('canvas');
      c2.width = c.width; c2.height = c.height;
      const x2 = c2.getContext('2d');
      x2.fillStyle = '#ffffff'; x2.fillRect(0, 0, c2.width, c2.height);
      x2.drawImage(c, 0, 0);
      return c2.toDataURL('image/jpeg', quality || 0.86);
    } catch (e) {
      return c.toDataURL('image/jpeg', quality || 0.86);
    }
  }

  global.Art = {
    THEMES: THEMES, THEME_BY_ID: THEME_BY_ID,
    SUBJECTS: SUBJECTS, SUBJECT_BY_ID: SUBJECT_BY_ID,
    GENRES: GENRES, GENRE_BY_ID: GENRE_BY_ID,
    STYLES: STYLES, PALETTES: PALETTES, FONTS: FONTS, FONT_BY_ID: FONT_BY_ID,
    ALIGNS: ALIGNS, LAYOUTS: LAYOUTS,
    analyze: analyze, detectSubject: detectSubject,
    buildPalette: buildPalette, themePalette: themePalette,
    renderArt: renderArt, artDataURL: artDataURL,
    ART_W: ART_W, ART_H: ART_H,
    _u: { hexToRgb: hexToRgb, mix: mix, rgba: rgba, lighten: lighten, luma: luma, hashStr: hashStr, mulberry32: mulberry32 }
  };
})(typeof window !== 'undefined' ? window : this);
