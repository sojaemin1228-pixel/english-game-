/* ==========================================================================
   art.js — 4학년 수학 원정대 캐릭터·몬스터·보스·펫 SVG 일러스트
   ========================================================================== */
(function (global) {
  'use strict';
  let _uid = 0;
  const uid = () => 'a' + (++_uid);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ------------------------------------------------------- 영웅 파츠 스타일 */
  const CLS_STYLE = {
    knight: { main: '#3b82f6', trim: '#93c5fd', cape: '#1d4ed8', hair: '#78350f' },
    mage: { main: '#8b5cf6', trim: '#c4b5fd', cape: '#6d28d9', hair: '#f472b6' },
    archer: { main: '#10b981', trim: '#6ee7b7', cape: '#047857', hair: '#b45309' },
    dragonknight: { main: '#ef4444', trim: '#fca5a5', cape: '#991b1b', hair: '#7c2d12' },
    sage: { main: '#0ea5e9', trim: '#7dd3fc', cape: '#0369a1', hair: '#e2e8f0' }
  };
  const OUT = '#1e293b';
  const SKIN = '#ffe0c2';
  const glow = (color, r, cx, cy) => `<circle cx="${cx || 138}" cy="${cy || 36}" r="${r}" fill="${color}" opacity=".28"/>`;

  function petSVG(type) {
    if (!type || type === 'none') return '';
    if (type === 'cat') {
      return `<g transform="translate(2,140)"><ellipse cx="15" cy="22" rx="15" ry="13" fill="#fb923c" stroke="${OUT}" stroke-width="2.6"/><polygon points="4,14 5,2 14,10" fill="#fb923c" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/><polygon points="26,14 25,2 16,10" fill="#fb923c" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="10" cy="20" r="2.2" fill="${OUT}"/><circle cx="20" cy="20" r="2.2" fill="${OUT}"/><path d="M13 25 Q15 27 17 25" stroke="${OUT}" stroke-width="1.8" fill="none"/><path d="M 28 24 C 36 22 36 14 32 12" stroke="${OUT}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
    }
    if (type === 'dragon') {
      return `<g transform="translate(0,136)"><path d="M 8 18 C -2 6 4 0 10 6 Z" fill="#f87171" stroke="${OUT}" stroke-width="2"/><circle cx="18" cy="22" r="13" fill="#ef4444" stroke="${OUT}" stroke-width="2.6"/><circle cx="14" cy="19" r="2.6" fill="#fff"/><circle cx="14" cy="19" r="1.2" fill="${OUT}"/><path d="M 24 14 Q 36 8 32 22 Q 30 18 26 22 Z" fill="#fca5a5" stroke="${OUT}" stroke-width="2"/><polygon points="10,10 12,3 17,9" fill="#fde68a" stroke="${OUT}" stroke-width="1.8"/><path d="M 28 30 Q 34 36 30 42" stroke="#f87171" stroke-width="2.4" fill="none"/></g>`;
    }
    if (type === 'fairy') {
      return `<g transform="translate(4,138)"><ellipse cx="14" cy="20" rx="11" ry="11" fill="#f9a8d4" stroke="${OUT}" stroke-width="2.6"/><path d="M 8 16 C -4 2 4 0 10 12 Z" fill="#e0f2fe" stroke="${OUT}" stroke-width="2"/><path d="M 20 16 C 32 2 24 0 18 12 Z" fill="#e0f2fe" stroke="${OUT}" stroke-width="2"/><circle cx="11" cy="20" r="1.8" fill="${OUT}"/><circle cx="17" cy="20" r="1.8" fill="${OUT}"/><circle cx="24" cy="4" r="2.5" fill="#fde047"/></g>`;
    }
    if (type === 'unicorn') {
      return `<g transform="translate(4,136)"><ellipse cx="16" cy="22" rx="15" ry="12" fill="#f8fafc" stroke="${OUT}" stroke-width="2.6"/><circle cx="10" cy="20" r="2" fill="${OUT}"/><path d="M 14 10 L 16 0 L 20 10 Z" fill="#fbbf24" stroke="${OUT}" stroke-width="2"/><path d="M 22 12 C 30 12 32 20 28 26" fill="#f472b6" stroke="${OUT}" stroke-width="2.4" fill-opacity=".4"/><circle cx="30" cy="6" r="2.4" fill="#fde047"/></g>`;
    }
    return '';
  }

  /* ---- 뒤쪽 오라/날개 ---- */
  function heroAura(art, id) {
    if (art === 'staraura') {
      return `<defs><radialGradient id="${id}au" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#c084fc" stop-opacity=".7"/><stop offset=".6" stop-color="#8b5cf6" stop-opacity=".3"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient></defs>
        <circle cx="85" cy="106" r="78" fill="url(#${id}au)"/>
        <circle cx="85" cy="168" r="34" fill="none" stroke="#c084fc" stroke-width="2.5" opacity=".7" stroke-dasharray="4 8"/>
        <g class="orb o1"><text x="14" y="62" font-size="17" fill="#fde047">✦</text></g>
        <g class="orb o2"><text x="150" y="70" font-size="13" fill="#e0f2fe">✦</text></g>
        <g class="orb o3"><text x="140" y="156" font-size="12" fill="#fde047">✦</text></g>
        <g class="orb o2"><text x="10" y="140" font-size="11" fill="#f0abfc">✦</text></g>`;
    }
    if (art === 'fireaura') {
      return `<defs><radialGradient id="${id}fi" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fb923c" stop-opacity=".65"/><stop offset=".7" stop-color="#ef4444" stop-opacity=".2"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient></defs>
        <circle cx="85" cy="110" r="76" fill="url(#${id}fi)"/>
        <path class="flame f1" d="M 56 172 C 46 150 64 138 58 118 C 76 134 76 152 82 170 Z" fill="#fb923c" stroke="#c2410c" stroke-width="2.2"/>
        <path class="flame f2" d="M 112 172 C 122 148 102 136 110 114 C 92 132 96 152 90 170 Z" fill="#f97316" stroke="#c2410c" stroke-width="2.2"/>
        <path class="flame f3" d="M 18 172 C 10 156 22 148 20 134 C 32 146 32 160 38 170 Z" fill="#fbbf24" stroke="#c2410c" stroke-width="2"/>
        <path class="flame f4" d="M 150 172 C 158 156 146 148 150 132 C 138 146 136 160 132 170 Z" fill="#fbbf24" stroke="#c2410c" stroke-width="2"/>`;
    }
    if (art === 'dragonwing') {
      const w = `<path d="M 70 112 C 40 68 8 50 0 58 C 12 76 10 98 18 116 C 30 110 42 118 48 132 C 56 122 64 120 70 124 Z" fill="#dc2626" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 64 110 C 42 82 22 68 10 66 M 58 118 C 44 102 32 96 22 98" stroke="#7f1d1d" stroke-width="2.2" fill="none"/>`;
      return w + `<g transform="translate(170,0) scale(-1,1)">${w}</g>`;
    }
    return '';
  }

  /* ---- 망토(몸 뒤) ---- */
  function heroCapeBack(art, c, id) {
    if (art === 'basic') {
      return `<path d="M 56 110 C 32 130 28 156 34 172 L 138 172 C 142 150 132 124 114 110 Z" fill="${c.cape}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 44 150 Q 85 162 126 150" stroke="${c.trim}" stroke-width="2.5" fill="none" opacity=".7"/>`;
    }
    if (art === 'wind') {
      return `<path d="M 58 108 C 28 116 14 134 2 146 C 18 148 22 158 14 172 C 34 166 46 172 58 166 Z" fill="#22d3ee" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 50 124 C 34 130 24 140 14 148 M 48 142 C 36 148 28 156 22 164" stroke="#a5f3fc" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M 114 108 C 136 114 148 126 158 134 C 148 140 148 150 154 160 C 140 160 132 152 124 140 Z" fill="#67e8f9" stroke="${OUT}" stroke-width="3" stroke-linejoin="round" opacity=".92"/>`;
    }
    if (art === 'dragonwing') {
      return `<path d="M 60 110 C 44 128 40 150 44 168 L 126 168 C 130 148 124 126 110 110 Z" fill="#991b1b" stroke="${OUT}" stroke-width="3"/>`;
    }
    return '';
  }

  /* ---- 갑옷/의상 ---- */
  function heroBody(art, c, id) {
    const body = (fill, trim) => `<path d="M 55 108 Q 85 95 115 108 L 121 164 Q 85 175 49 164 Z" fill="${fill}" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/><path d="M 55 108 Q 85 95 115 108 L 117 123 Q 85 112 53 123 Z" fill="${trim}" stroke="${OUT}" stroke-width="2.5" stroke-linejoin="round"/>`;
    const belt = `<rect x="55" y="149" width="60" height="9" rx="3" fill="#78350f" stroke="${OUT}" stroke-width="2"/><circle cx="85" cy="153.5" r="5" fill="#fbbf24" stroke="${OUT}" stroke-width="1.8"/>`;
    if (art === 'leather') {
      return { sleeve: '#a16207', svg: body('#b45309', '#d6a35c') + `<path d="M 85 114 L 85 149" stroke="#713f12" stroke-width="2.5"/><path d="M 62 126 L 78 134 M 108 126 L 92 134" stroke="#fde68a" stroke-width="2.2" opacity=".7"/>` + belt + `<rect x="98" y="156" width="14" height="11" rx="3" fill="#78350f" stroke="${OUT}" stroke-width="1.8"/>` };
    }
    if (art === 'chain') {
      return { sleeve: '#94a3b8', svg: `<circle cx="56" cy="108" r="13" fill="#cbd5e1" stroke="${OUT}" stroke-width="3"/><circle cx="114" cy="108" r="13" fill="#cbd5e1" stroke="${OUT}" stroke-width="3"/>` + body('#94a3b8', '#e2e8f0') + `<path d="M 62 128 L 108 128 M 62 140 L 108 140 M 60 154 L 110 154" stroke="#64748b" stroke-width="2" stroke-dasharray="3 4"/>` + belt };
    }
    if (art === 'robe') {
      return { sleeve: c.main, svg: `<path d="M 55 108 Q 85 95 115 108 L 130 172 Q 85 181 40 172 Z" fill="${c.main}" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/><path d="M 55 108 Q 85 95 115 108 L 117 123 Q 85 112 53 123 Z" fill="${c.trim}" stroke="${OUT}" stroke-width="2.5"/><path d="M 44 164 Q 85 174 126 164" stroke="#fde047" stroke-width="3.5" fill="none"/><text x="85" y="146" font-size="17" text-anchor="middle" fill="#fde047">★</text><path d="M 85 116 L 85 134" stroke="${c.trim}" stroke-width="3" opacity=".7"/>` };
    }
    if (art === 'dragon') {
      return { sleeve: '#b91c1c', svg: `<polygon points="48,110 62,96 70,112 56,120" fill="#fbbf24" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/><polygon points="122,110 108,96 100,112 114,120" fill="#fbbf24" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>` + body('#dc2626', '#fbbf24') + `<path d="M 60 130 Q 68 136 76 130 M 76 130 Q 84 136 92 130 M 92 130 Q 100 136 108 130 M 60 142 Q 68 148 76 142 M 76 142 Q 84 148 92 142 M 92 142 Q 100 148 108 142" stroke="#7f1d1d" stroke-width="2.4" fill="none"/><rect x="55" y="149" width="60" height="10" rx="3" fill="#fbbf24" stroke="${OUT}" stroke-width="2"/><circle cx="85" cy="154" r="4.5" fill="#dc2626" stroke="${OUT}" stroke-width="1.8"/>` };
    }
    if (art === 'royal') {
      return { sleeve: '#f8fafc', svg: `<polygon points="48,110 62,96 72,112 56,122" fill="#fbbf24" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/><polygon points="122,110 108,96 98,112 114,122" fill="#fbbf24" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>` + body('#f8fafc', '#fbbf24') + `<path d="M 56 112 L 104 164" stroke="#fbbf24" stroke-width="8"/><path d="M 56 112 L 104 164" stroke="#fde047" stroke-width="3" stroke-dasharray="5 5"/><circle cx="70" cy="134" r="5" fill="#3b82f6" stroke="${OUT}" stroke-width="1.8"/><circle cx="80" cy="144" r="5" fill="#ef4444" stroke="${OUT}" stroke-width="1.8"/><rect x="55" y="149" width="60" height="9" rx="3" fill="#fbbf24" stroke="${OUT}" stroke-width="2"/>` };
    }
    return { sleeve: c.main, svg: body(c.main, c.trim) + belt };
  }

  /* ---- 모자/투구 ---- */
  function heroHead(art, cls, c) {
    if (art === 'bandana') {
      return `<path d="M 51 68 C 58 50 112 50 119 68 L 118 76 C 104 60 66 60 52 76 Z" fill="#ef4444" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 118 68 C 132 64 136 78 124 82 C 126 76 124 72 118 74 Z" fill="#ef4444" stroke="${OUT}" stroke-width="2.4"/><circle cx="85" cy="58" r="4" fill="#fde047" stroke="${OUT}" stroke-width="1.8"/>`;
    }
    if (art === 'helm') {
      return `<path d="M 52 72 C 50 28 120 28 118 72 L 117 60 C 112 42 100 42 85 42 C 70 42 58 42 53 60 Z" fill="#94a3b8" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><rect x="81" y="62" width="9" height="26" rx="4" fill="#94a3b8" stroke="${OUT}" stroke-width="2.6"/><path d="M 60 54 Q 85 46 110 54" stroke="#e2e8f0" stroke-width="3" fill="none"/><circle cx="62" cy="62" r="2.5" fill="${OUT}"/><circle cx="108" cy="62" r="2.5" fill="${OUT}"/>`;
    }
    if (art === 'wizhat') {
      return `<polygon points="85,0 50,54 120,54" fill="#7c3aed" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/><ellipse cx="85" cy="56" rx="46" ry="10" fill="#7c3aed" stroke="${OUT}" stroke-width="3"/><path d="M 60 42 Q 85 32 110 42" stroke="#fde047" stroke-width="6" fill="none"/><text x="85" y="36" font-size="16" text-anchor="middle" fill="#fde047">★</text><text x="68" y="26" font-size="11" text-anchor="middle" fill="#e0f2fe">✦</text>`;
    }
    if (art === 'hood') {
      return `<path d="M 48 78 C 42 28 128 28 122 78 L 112 66 C 110 48 98 42 85 42 C 72 42 60 48 58 66 Z" fill="#15803d" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/><path d="M 112 44 C 128 22 144 18 152 22 C 140 32 132 46 120 54 Z" fill="#fde68a" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/><path d="M 64 56 Q 85 48 106 56" stroke="#14532d" stroke-width="4" fill="none"/>`;
    }
    if (art === 'hornhelm') {
      return `<path d="M 54 60 C 40 40 36 22 42 12 C 52 26 64 34 70 46 Z" fill="#fde68a" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 116 60 C 130 40 134 22 128 12 C 118 26 106 34 100 46 Z" fill="#fde68a" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="M 52 72 C 50 28 120 28 118 72 L 117 60 C 112 42 100 42 85 42 C 70 42 58 42 53 60 Z" fill="#cbd5e1" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><rect x="81" y="62" width="9" height="22" rx="4" fill="#cbd5e1" stroke="${OUT}" stroke-width="2.6"/><path d="M 85 34 C 96 8 124 8 136 22 C 118 22 104 32 96 44 Z" fill="#ef4444" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    if (art === 'crown') {
      return `<path d="M 58 66 C 56 44 70 40 74 54 C 78 40 92 40 96 54 C 100 40 114 44 112 66 Z" fill="${c.hair}" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/><polygon points="58,44 64,18 76,32 85,10 94,32 106,18 112,44" fill="#fbbf24" stroke="#92400e" stroke-width="3" stroke-linejoin="round"/><circle cx="64" cy="18" r="3.6" fill="#ef4444"/><circle cx="85" cy="10" r="4" fill="#38bdf8"/><circle cx="106" cy="18" r="3.6" fill="#ef4444"/><rect x="58" y="40" width="54" height="8" rx="3" fill="#f59e0b" stroke="#92400e" stroke-width="2.4"/>`;
    }
    // base (직업 기본 머리)
    if (cls === 'knight' || cls === 'dragonknight') {
      let s = '';
      if (cls === 'dragonknight') {
        s += `<path d="M 56 52 C 40 34 36 18 42 8 C 54 22 66 32 72 46 Z" fill="#fde68a" stroke="${OUT}" stroke-width="3"/><path d="M 114 52 C 130 34 134 18 128 8 C 116 22 104 32 98 46 Z" fill="#fde68a" stroke="${OUT}" stroke-width="3"/>`;
      }
      s += `<path d="M 52 68 C 52 30 118 30 118 68 L 117 60 C 113 42 102 40 85 40 C 68 40 57 42 53 60 Z" fill="${c.trim}" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/>`;
      s += `<rect x="52" y="60" width="10" height="24" rx="4" fill="${c.trim}" stroke="${OUT}" stroke-width="2.4"/><rect x="108" y="60" width="10" height="24" rx="4" fill="${c.trim}" stroke="${OUT}" stroke-width="2.4"/>`;
      s += `<path d="M 85 34 C 94 10 122 8 134 22 C 116 22 104 30 96 42 Z" fill="#ef4444" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>`;
      s += `<path d="M 68 54 Q 85 46 102 54" stroke="#f59e0b" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      return s;
    }
    if (cls === 'mage') {
      return `<path d="M 52 70 C 46 40 62 44 66 56 C 72 40 96 40 102 56 C 108 44 124 42 118 70 Z" fill="${c.hair}" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/><polygon points="85,2 52,52 118,52" fill="${c.main}" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/><ellipse cx="85" cy="54" rx="42" ry="9" fill="${c.main}" stroke="${OUT}" stroke-width="3"/><path d="M 58 40 Q 85 30 112 40" stroke="#fde047" stroke-width="6" fill="none"/><text x="85" y="34" font-size="16" text-anchor="middle" fill="#fde047">★</text>`;
    }
    if (cls === 'archer') {
      return `<path d="M 50 78 C 44 32 126 32 120 78 L 110 66 C 108 50 96 44 85 44 C 74 44 62 50 60 66 Z" fill="${c.main}" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/><path d="M 66 54 Q 85 46 104 54" stroke="${c.hair}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M 112 44 C 126 24 142 20 150 24 C 138 32 130 46 120 54 Z" fill="#fde68a" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    if (cls === 'sage') {
      return `<ellipse cx="85" cy="56" rx="46" ry="10" fill="${c.main}" stroke="${OUT}" stroke-width="3"/><polygon points="85,0 50,54 120,54" fill="${c.main}" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/><path d="M 92 22 A 12 12 0 1 0 102 38 A 9 9 0 1 1 92 22 Z" fill="#fde047"/><path d="M 52 72 C 48 48 62 48 66 58 C 72 44 98 44 104 58 C 110 48 124 48 118 72 Z" fill="${c.hair}" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`;
    }
    return '';
  }

  /* ---- 무기 ---- */
  function heroWeapon(art) {
    if (!art || art === 'wood') {
      return `<g><polygon points="140,26 150,44 150,112 130,112 130,44" fill="#b08968" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><line x1="140" y1="44" x2="140" y2="104" stroke="#78350f" stroke-width="2.4" opacity=".55"/><rect x="121" y="110" width="38" height="9" rx="4" fill="#78350f" stroke="${OUT}" stroke-width="2.4"/><rect x="134" y="119" width="12" height="26" rx="4" fill="#92400e" stroke="${OUT}" stroke-width="2.4"/></g>`;
    }
    if (art === 'steel') {
      return `<g><polygon points="140,10 153,34 153,112 127,112 127,34" fill="#cbd5e1" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><line x1="140" y1="30" x2="140" y2="104" stroke="#fff" stroke-width="3" opacity=".65"/><rect x="119" y="110" width="42" height="10" rx="4" fill="#fbbf24" stroke="${OUT}" stroke-width="2.5"/><rect x="134" y="120" width="12" height="27" rx="4" fill="#7c2d12" stroke="${OUT}" stroke-width="2.5"/></g>`;
    }
    if (art === 'staff') {
      return `<g>${glow('#38bdf8', 20, 136, 30)}<line x1="143" y1="152" x2="136" y2="42" stroke="#92400e" stroke-width="6" stroke-linecap="round"/><circle cx="136" cy="30" r="14" fill="#38bdf8" stroke="${OUT}" stroke-width="3"/><circle cx="131" cy="25" r="4.5" fill="#fff" opacity=".8"/><path d="M 124 38 Q 136 46 148 38" stroke="#b45309" stroke-width="3.5" fill="none"/></g>`;
    }
    if (art === 'bow') {
      return `<g><path d="M 130 30 Q 168 86 130 142" fill="none" stroke="#16a34a" stroke-width="7" stroke-linecap="round"/><path d="M 130 30 Q 168 86 130 142" fill="none" stroke="#86efac" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><line x1="130" y1="30" x2="130" y2="142" stroke="#e2e8f0" stroke-width="2.2"/><line x1="116" y1="86" x2="166" y2="86" stroke="#92400e" stroke-width="3"/><polygon points="166,79 181,86 166,93" fill="#4ade80" stroke="${OUT}" stroke-width="2"/><path d="M 116 80 L 108 86 L 116 92" fill="none" stroke="#fbbf24" stroke-width="2.6"/></g>`;
    }
    if (art === 'spear') {
      return `<g>${glow('#e0f2fe', 18, 138, 22)}<line x1="143" y1="158" x2="138" y2="34" stroke="#7c2d12" stroke-width="6" stroke-linecap="round"/><polygon points="138,0 152,34 124,34" fill="#e2e8f0" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><line x1="138" y1="6" x2="138" y2="30" stroke="#fff" stroke-width="2.5"/><path d="M 138 36 L 162 48 L 156 36 L 138 44 Z" fill="#3b82f6" stroke="${OUT}" stroke-width="2"/><circle cx="138" cy="34" r="4" fill="#fbbf24" stroke="${OUT}" stroke-width="2"/></g>`;
    }
    if (art === 'greatsword') {
      return `<g>${glow('#f87171', 24, 140, 44)}<polygon points="140,4 158,40 154,112 126,112 122,40" fill="#dc2626" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><polygon points="140,12 148,40 146,104 134,104 132,40" fill="#f87171" opacity=".7"/><path d="M 128 46 L 136 52 M 152 62 L 144 68 M 128 80 L 136 86 M 152 94 L 144 100" stroke="#7f1d1d" stroke-width="2.6"/><rect x="116" y="110" width="48" height="11" rx="4" fill="#fbbf24" stroke="${OUT}" stroke-width="2.6"/><rect x="134" y="121" width="12" height="28" rx="4" fill="#450a0a" stroke="${OUT}" stroke-width="2.6"/></g>`;
    }
    if (art === 'starstaff') {
      return `<g>${glow('#c084fc', 26, 136, 28)}<line x1="144" y1="154" x2="136" y2="44" stroke="#b45309" stroke-width="6" stroke-linecap="round"/><line x1="144" y1="154" x2="136" y2="44" stroke="#fde047" stroke-width="2" stroke-dasharray="4 8"/><circle cx="136" cy="28" r="16" fill="#a855f7" stroke="${OUT}" stroke-width="3"/><text x="136" y="34" font-size="18" text-anchor="middle" fill="#fde047">★</text><text x="158" y="14" font-size="12" fill="#fde047">✦</text><text x="114" y="20" font-size="10" fill="#e0f2fe">✦</text></g>`;
    }
    if (art === 'goldsword') {
      return `<g>${glow('#fde047', 30, 140, 46)}<polygon points="140,0 160,38 155,112 125,112 120,38" fill="#fbbf24" stroke="#92400e" stroke-width="3.2" stroke-linejoin="round"/><polygon points="140,10 150,40 147,104 133,104 130,40" fill="#fef08a"/><line x1="140" y1="24" x2="140" y2="98" stroke="#fff" stroke-width="3" opacity=".8"/><rect x="112" y="110" width="56" height="12" rx="5" fill="#f59e0b" stroke="${OUT}" stroke-width="2.6"/><circle cx="140" cy="116" r="4" fill="#ef4444" stroke="${OUT}" stroke-width="1.8"/><rect x="134" y="122" width="12" height="28" rx="4" fill="#7c2d12" stroke="${OUT}" stroke-width="2.6"/><text x="160" y="12" font-size="13" fill="#fde047">✦</text><text x="114" y="26" font-size="10" fill="#fff7ed">✦</text></g>`;
    }
    return '';
  }

  /* ---- 방패/보조장비 ---- */
  function heroOffhand(art, id) {
    if (!art || art === 'none') return '';
    const cx = 30, cy = 134;
    if (art === 'woodshield') {
      return `<g><circle cx="${cx}" cy="${cy}" r="24" fill="#b08968" stroke="${OUT}" stroke-width="3.2"/><circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="#78350f" stroke-width="2.4"/><path d="M ${cx - 17} ${cy} L ${cx + 17} ${cy} M ${cx} ${cy - 17} L ${cx} ${cy + 17}" stroke="#78350f" stroke-width="2" opacity=".6"/><circle cx="${cx}" cy="${cy}" r="6" fill="#94a3b8" stroke="${OUT}" stroke-width="2.2"/></g>`;
    }
    if (art === 'steelshield') {
      return `<g><path d="M ${cx} 106 L ${cx + 25} 116 L ${cx + 25} 138 C ${cx + 25} 154 ${cx + 12} 162 ${cx} 168 C ${cx - 12} 162 ${cx - 25} 154 ${cx - 25} 138 L ${cx - 25} 116 Z" fill="#94a3b8" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><path d="M ${cx - 4} 114 L ${cx + 4} 114 L ${cx + 4} 132 L ${cx + 18} 132 L ${cx + 18} 140 L ${cx + 4} 140 L ${cx + 4} 160 L ${cx - 4} 160 L ${cx - 4} 140 L ${cx - 18} 140 L ${cx - 18} 132 L ${cx - 4} 132 Z" fill="#e2e8f0" stroke="${OUT}" stroke-width="1.8"/><circle cx="${cx - 17}" cy="122" r="2.4" fill="${OUT}"/><circle cx="${cx + 17}" cy="122" r="2.4" fill="${OUT}"/></g>`;
    }
    if (art === 'starshield') {
      return `<g><circle cx="${cx}" cy="${cy}" r="28" fill="#a855f7" opacity=".3"/><path d="M ${cx} 104 L ${cx + 26} 114 L ${cx + 26} 138 C ${cx + 26} 154 ${cx + 12} 164 ${cx} 170 C ${cx - 12} 164 ${cx - 26} 154 ${cx - 26} 138 L ${cx - 26} 114 Z" fill="#7e22ce" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><path d="M ${cx} 112 L ${cx + 22} 120 L ${cx + 22} 138 C ${cx + 22} 150 ${cx + 10} 158 ${cx} 162 C ${cx - 10} 158 ${cx - 22} 150 ${cx - 22} 138 L ${cx - 22} 120 Z" fill="none" stroke="#e9d5ff" stroke-width="2"/><text x="${cx}" y="${cy + 9}" font-size="24" text-anchor="middle" fill="#fde047">★</text><text x="${cx + 26}" y="100" font-size="12" fill="#fde047">✦</text></g>`;
    }
    if (art === 'book') {
      return `<g>${glow('#fde047', 22, cx, 134)}<path d="M 6 112 L 30 120 L 54 112 L 54 146 L 30 154 L 6 146 Z" fill="#fef3c7" stroke="${OUT}" stroke-width="2.8" stroke-linejoin="round"/><line x1="30" y1="120" x2="30" y2="154" stroke="${OUT}" stroke-width="2.4"/><path d="M 12 122 L 24 126 M 36 126 L 48 122 M 12 130 L 24 134 M 36 134 L 48 130" stroke="#92400e" stroke-width="1.8"/><text x="30" y="102" font-size="15" text-anchor="middle" fill="#fde047">✧</text></g>`;
    }
    if (art === 'dragonshield') {
      return `<g><path d="M ${cx} 104 L ${cx + 27} 115 L ${cx + 25} 140 C ${cx + 23} 156 ${cx + 10} 164 ${cx} 170 C ${cx - 10} 164 ${cx - 23} 156 ${cx - 25} 140 L ${cx - 27} 115 Z" fill="#dc2626" stroke="${OUT}" stroke-width="3.2" stroke-linejoin="round"/><path d="M ${cx - 20} 122 L ${cx + 20} 122 M ${cx - 20} 134 Q ${cx - 10} 140 ${cx} 134 Q ${cx + 10} 140 ${cx + 20} 134 M ${cx - 16} 148 Q ${cx - 8} 154 ${cx} 148 Q ${cx + 8} 154 ${cx + 16} 148" stroke="#fecaca" stroke-width="2.4" fill="none"/><polygon points="${cx},96 ${cx + 7},110 ${cx - 7},110" fill="#fbbf24" stroke="${OUT}" stroke-width="2.4"/><circle cx="${cx}" cy="120" r="4" fill="#fde047" stroke="${OUT}" stroke-width="1.8"/></g>`;
    }
    return '';
  }

  function hero(o) {
    const c = CLS_STYLE[o.cls] || CLS_STYLE.knight;
    const id = uid();
    const wArt = o.w || 'wood', oArt = o.o || 'none', aArt = o.a || 'tunic', hArt = o.h || 'base', cArt = o.c || 'none', pType = o.p || 'none';
    const body = heroBody(aArt, c, id);
    let s = `<ellipse cx="85" cy="178" rx="46" ry="10" fill="rgba(15,23,42,.20)"/>`;
    s += heroAura(cArt, id);
    s += heroCapeBack(cArt, c, id);
    s += body.svg;
    // 발
    s += `<ellipse cx="66" cy="170" rx="15" ry="8" fill="${OUT}"/><ellipse cx="104" cy="170" rx="15" ry="8" fill="${OUT}"/>`;
    // 팔
    s += `<circle cx="45" cy="128" r="11" fill="${body.sleeve}" stroke="${OUT}" stroke-width="3"/>`;
    s += `<circle cx="125" cy="128" r="11" fill="${body.sleeve}" stroke="${OUT}" stroke-width="3"/>`;
    // 머리
    s += `<circle cx="85" cy="72" r="33" fill="${SKIN}" stroke="${OUT}" stroke-width="3.5"/>`;
    s += `<circle cx="61" cy="86" r="6" fill="#fda4af" opacity=".55"/><circle cx="109" cy="86" r="6" fill="#fda4af" opacity=".55"/>`;
    s += `<ellipse cx="74" cy="77" rx="5.4" ry="7.6" fill="${OUT}"/><circle cx="72.4" cy="74" r="2.1" fill="#fff"/>`;
    s += `<ellipse cx="96" cy="77" rx="5.4" ry="7.6" fill="${OUT}"/><circle cx="94.4" cy="74" r="2.1" fill="#fff"/>`;
    s += `<path d="M 79 90 Q 85 95 91 90" stroke="#7c2d12" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    s += heroHead(hArt, o.cls, c);
    s += heroOffhand(oArt, id);
    s += heroWeapon(wArt);
    s += petSVG(pType);
    if (o.sparkle) {
      s += `<g class="spk"><text x="16" y="34" font-size="14" fill="#fde047">✦</text><text x="150" y="76" font-size="11" fill="#fef08a">✦</text><text x="152" y="150" font-size="10" fill="#fde047">✦</text><text x="10" y="104" font-size="10" fill="#fef08a">✦</text></g>`;
    }
    return `<svg class="hero-svg" viewBox="0 0 170 190" role="img" aria-label="영웅 캐릭터" preserveAspectRatio="xMidYMid meet">${s}</svg>`;
  }

  /* ----------------------------------------------------------- 몬스터 아트 */
  const PAL = {
    indigo: { c1: '#4338ca', c2: '#6366f1', c3: '#a5b4fc', accent: '#fde047', dark: '#1e1b4b' },
    violet: { c1: '#6d28d9', c2: '#8b5cf6', c3: '#c4b5fd', accent: '#fde047', dark: '#2e1065' },
    sky: { c1: '#0369a1', c2: '#38bdf8', c3: '#bae6fd', accent: '#fde047', dark: '#0c4a6e' },
    teal: { c1: '#0f766e', c2: '#2dd4bf', c3: '#99f6e4', accent: '#fde047', dark: '#134e4a' },
    green: { c1: '#15803d', c2: '#4ade80', c3: '#bbf7d0', accent: '#fde047', dark: '#14532d' },
    lime: { c1: '#4d7c0f', c2: '#a3e635', c3: '#d9f99d', accent: '#f97316', dark: '#365314' },
    amber: { c1: '#b45309', c2: '#fbbf24', c3: '#fde68a', accent: '#ef4444', dark: '#78350f' },
    orange: { c1: '#c2410c', c2: '#fb923c', c3: '#fed7aa', accent: '#fde047', dark: '#7c2d12' },
    red: { c1: '#b91c1c', c2: '#f87171', c3: '#fecaca', accent: '#fde047', dark: '#7f1d1d' },
    rose: { c1: '#be185d', c2: '#f472b6', c3: '#fbcfe8', accent: '#fde047', dark: '#831843' },
    slate: { c1: '#334155', c2: '#64748b', c3: '#cbd5e1', accent: '#38bdf8', dark: '#0f172a' },
    purple: { c1: '#581c87', c2: '#a855f7', c3: '#e9d5ff', accent: '#fde047', dark: '#3b0764' },
    crimson: { c1: '#7f1d1d', c2: '#dc2626', c3: '#fca5a5', accent: '#fbbf24', dark: '#450a0a' },
    ice: { c1: '#1d4ed8', c2: '#60a5fa', c3: '#dbeafe', accent: '#e0f2fe', dark: '#1e3a8a' },
    storm: { c1: '#4c1d95', c2: '#a78bfa', c3: '#ede9fe', accent: '#fde047', dark: '#2e1065' },
    fire: { c1: '#9a3412', c2: '#f97316', c3: '#fed7aa', accent: '#fde047', dark: '#431407' },
    demon: { c1: '#3b0764', c2: '#7e22ce', c3: '#d8b4fe', accent: '#f87171', dark: '#1e1b4b' }
  };

  function defs(id, p) {
    return `<defs><radialGradient id="${id}g" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="${p.c3}"/><stop offset=".55" stop-color="${p.c2}"/><stop offset="1" stop-color="${p.c1}"/></radialGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.c3}"/><stop offset="1" stop-color="${p.c1}"/></linearGradient></defs>`;
  }
  const shadow = `<ellipse cx="120" cy="219" rx="80" ry="13" fill="rgba(15,23,42,.22)"/>`;
  function crown(y) {
    return `<g><polygon points="82,${y} 90,${y - 28} 106,${y - 12} 120,${y - 38} 134,${y - 12} 150,${y - 28} 158,${y}" fill="#fbbf24" stroke="#92400e" stroke-width="3.5" stroke-linejoin="round"/><circle cx="90" cy="${y - 30}" r="4.5" fill="#ef4444"/><circle cx="120" cy="${y - 40}" r="5" fill="#38bdf8"/><circle cx="150" cy="${y - 30}" r="4.5" fill="#ef4444"/><rect x="82" y="${y - 6}" width="76" height="9" rx="3" fill="#f59e0b" stroke="#92400e" stroke-width="3"/></g>`;
  }
  function eyes(cx1, cx2, cy, r, p, mouth) {
    let s = `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/><circle cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/>`;
    s += `<circle cx="${cx1 + 2}" cy="${cy + 2}" r="${r * 0.5}" fill="${p.dark}"/><circle cx="${cx2 + 2}" cy="${cy + 2}" r="${r * 0.5}" fill="${p.dark}"/>`;
    s += `<circle cx="${cx1 - 1}" cy="${cy - 2}" r="${r * 0.2}" fill="#fff"/><circle cx="${cx2 - 1}" cy="${cy - 2}" r="${r * 0.2}" fill="#fff"/>`;
    if (mouth) s += `<path d="M ${cx1 + r * 0.7} ${cy + r * 1.7} Q ${(cx1 + cx2) / 2} ${cy + r * 2.5} ${cx2 - r * 0.7} ${cy + r * 1.7}" stroke="${p.dark}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  function motifBadge(sym) {
    if (!sym) return '';
    return `<g transform="translate(196,58)"><circle r="23" fill="#fff" stroke="${'#1e293b'}" stroke-width="3"/><text y="7" font-size="${String(sym).length > 2 ? 15 : 20}" font-weight="900" text-anchor="middle" fill="#1e293b">${esc(sym)}</text></g>`;
  }

  const MON = {
    slime(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<path d="M 30 190 C 30 116 66 60 120 60 C 174 60 210 116 210 190 C 210 208 178 217 120 217 C 62 217 30 208 30 190 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<ellipse cx="84" cy="104" rx="30" ry="17" transform="rotate(-24 84 104)" fill="#fff" opacity=".38"/>`;
      s += `<circle cx="164" cy="116" r="8" fill="#fff" opacity=".28"/><circle cx="178" cy="142" r="4.5" fill="#fff" opacity=".28"/>`;
      s += eyes(92, 148, 146, 17, p, true);
      s += `<ellipse cx="66" cy="168" rx="11" ry="6" fill="#fb7185" opacity=".5"/><ellipse cx="174" cy="168" rx="11" ry="6" fill="#fb7185" opacity=".5"/>`;
      if (o.boss) s += crown(62);
      s += motifBadge(o.motif);
      return s;
    },
    golem(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<rect x="62" y="168" width="40" height="52" rx="12" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/><rect x="138" y="168" width="40" height="52" rx="12" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<circle cx="44" cy="106" r="28" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/><circle cx="196" cy="106" r="28" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<rect x="20" y="128" width="40" height="52" rx="16" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/><rect x="180" y="128" width="40" height="52" rx="16" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 54 96 L 186 96 L 198 178 L 42 178 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<path d="M 70 118 L 88 134 L 76 150 M 164 112 L 150 128 L 166 146" stroke="${p.dark}" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>`;
      s += `<rect x="88" y="40" width="64" height="54" rx="14" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<circle cx="108" cy="66" r="7" fill="${p.accent}" stroke="${p.dark}" stroke-width="2.5"/><circle cx="132" cy="66" r="7" fill="${p.accent}" stroke="${p.dark}" stroke-width="2.5"/>`;
      s += `<path d="M 104 84 L 136 84" stroke="${p.dark}" stroke-width="4" stroke-linecap="round"/>`;
      s += `<circle cx="120" cy="136" r="23" fill="${p.accent}" stroke="${p.dark}" stroke-width="4"/><text x="120" y="144" font-size="22" font-weight="900" text-anchor="middle" fill="${p.dark}">${esc(o.motif || '★')}</text>`;
      if (o.boss) s += crown(42);
      return s;
    },
    bat(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      const wing = `<path d="M 98 118 C 62 66 22 60 8 94 C 26 94 34 106 30 124 C 46 116 60 126 62 142 C 76 130 88 130 98 140 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/><path d="M 80 104 C 56 82 34 82 22 96" stroke="${p.c2}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      s += wing + `<g transform="translate(240,0) scale(-1,1)">${wing}</g>`;
      s += `<polygon points="86,96 94,56 114,84" fill="${p.c2}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/><polygon points="154,96 146,56 126,84" fill="${p.c2}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/>`;
      s += `<circle cx="120" cy="128" r="46" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<ellipse cx="120" cy="146" rx="26" ry="22" fill="${p.c3}" opacity=".5"/>`;
      s += eyes(102, 138, 122, 12, p, false);
      s += `<path d="M 108 142 Q 120 154 132 142" stroke="${p.dark}" stroke-width="3.5" fill="none" stroke-linecap="round"/><polygon points="110,142 114,152 118,143" fill="#fff" stroke="${p.dark}" stroke-width="1.8"/><polygon points="122,143 126,152 130,142" fill="#fff" stroke="${p.dark}" stroke-width="1.8"/>`;
      s += `<path d="M 46 84 A 82 82 0 0 1 194 84" fill="none" stroke="${p.accent}" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round"/>`;
      if (o.boss) s += crown(88);
      return s;
    },
    eye(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      for (const dx of [-36, -14, 14, 36]) {
        s += `<path d="M ${120 + dx} 172 C ${112 + dx} 194 ${128 + dx} 200 ${120 + dx * 1.25} 224" fill="none" stroke="${p.c1}" stroke-width="13" stroke-linecap="round"/>`;
      }
      s += `<path d="M 62 118 C 30 92 14 106 10 130 C 28 126 44 136 58 144 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4"/><path d="M 178 118 C 210 92 226 106 230 130 C 212 126 196 136 182 144 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4"/>`;
      s += `<circle cx="120" cy="116" r="66" fill="#fff" stroke="${p.dark}" stroke-width="5"/>`;
      s += `<circle cx="120" cy="122" r="34" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4"/>`;
      s += `<ellipse cx="120" cy="122" rx="13" ry="19" fill="${p.dark}"/><circle cx="108" cy="106" r="7" fill="#fff"/><circle cx="142" cy="136" r="3.5" fill="#fff" opacity=".8"/>`;
      s += `<path d="M 50 104 Q 120 16 190 104" fill="none" stroke="${p.dark}" stroke-width="7" stroke-linecap="round"/>`;
      s += `<path d="M 78 150 Q 120 178 162 150" fill="none" stroke="${p.dark}" stroke-width="4" stroke-linecap="round" opacity=".4"/>`;
      if (o.boss) s += crown(46);
      return s;
    },
    spider(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      const leg = (d) => `<path d="${d}" fill="none" stroke="${p.c1}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${p.c2}" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
      s += leg('M 92 122 C 60 92 40 98 22 70') + leg('M 86 136 C 52 124 30 136 12 126') + leg('M 88 152 C 56 160 38 180 22 200') + leg('M 102 166 C 82 186 74 204 64 218');
      s += leg('M 148 122 C 180 92 200 98 218 70') + leg('M 154 136 C 188 124 210 136 228 126') + leg('M 152 152 C 184 160 202 180 218 200') + leg('M 138 166 C 158 186 166 204 176 218');
      s += `<circle cx="120" cy="88" r="50" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<text x="120" y="100" font-size="34" font-weight="900" text-anchor="middle" fill="${p.c3}" opacity=".85">${esc(o.motif || '×')}</text>`;
      s += `<circle cx="120" cy="150" r="36" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<circle cx="106" cy="144" r="9" fill="#fff" stroke="${p.dark}" stroke-width="2.2"/><circle cx="134" cy="144" r="9" fill="#fff" stroke="${p.dark}" stroke-width="2.2"/><circle cx="107" cy="146" r="4.5" fill="${p.dark}"/><circle cx="135" cy="146" r="4.5" fill="${p.dark}"/>`;
      s += `<circle cx="98" cy="130" r="3.5" fill="${p.accent}"/><circle cx="112" cy="128" r="3.5" fill="${p.accent}"/><circle cx="128" cy="128" r="3.5" fill="${p.accent}"/><circle cx="142" cy="130" r="3.5" fill="${p.accent}"/>`;
      s += `<polygon points="108,178 114,198 120,180" fill="#fff" stroke="${p.dark}" stroke-width="2.4" stroke-linejoin="round"/><polygon points="120,180 126,198 132,178" fill="#fff" stroke="${p.dark}" stroke-width="2.4" stroke-linejoin="round"/>`;
      if (o.boss) s += crown(48);
      return s;
    },
    mage(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<path d="M 120 86 C 78 94 54 152 40 214 L 200 214 C 186 152 162 94 120 86 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<path d="M 88 214 L 96 110 M 152 214 L 144 110" stroke="${p.c3}" stroke-width="3" opacity=".45"/>`;
      s += `<ellipse cx="120" cy="112" rx="30" ry="24" fill="${p.dark}"/>`;
      s += `<circle cx="108" cy="110" r="6.5" fill="${p.accent}"/><circle cx="132" cy="110" r="6.5" fill="${p.accent}"/>`;
      s += `<path d="M 86 156 Q 120 176 154 156" stroke="${p.accent}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      s += `<polygon points="120,6 64,84 176,84" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<ellipse cx="120" cy="86" rx="66" ry="13" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 74 72 Q 120 60 166 72" stroke="${p.accent}" stroke-width="7" fill="none"/><text x="120" y="52" font-size="22" text-anchor="middle" fill="${p.accent}">✦</text>`;
      s += `<line x1="196" y1="216" x2="206" y2="56" stroke="#6d28d9" stroke-width="8" stroke-linecap="round"/><circle cx="208" cy="44" r="19" fill="${p.accent}" stroke="${p.dark}" stroke-width="4"/><circle cx="202" cy="38" r="5" fill="#fff" opacity=".7"/>`;
      s += `<circle cx="58" cy="156" r="11" fill="${p.c3}" stroke="${p.dark}" stroke-width="3"/>`;
      if (o.boss) s += crown(62);
      return s;
    },
    ghost(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<path d="M 54 196 C 38 150 42 84 92 62 C 130 44 178 62 188 102 C 198 140 190 176 186 200 C 174 188 166 198 156 208 C 144 196 136 190 128 208 C 118 194 108 190 98 208 C 88 194 80 190 72 208 C 64 198 60 196 54 196 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round" opacity=".95"/>`;
      s += `<ellipse cx="98" cy="120" rx="13" ry="17" fill="${p.dark}"/><ellipse cx="144" cy="120" rx="13" ry="17" fill="${p.dark}"/>`;
      s += `<circle cx="94" cy="114" r="4.5" fill="#fff"/><circle cx="140" cy="114" r="4.5" fill="#fff"/>`;
      s += `<ellipse cx="121" cy="152" rx="11" ry="14" fill="${p.dark}"/>`;
      s += `<ellipse cx="40" cy="142" rx="12" ry="16" transform="rotate(-24 40 142)" fill="${p.c2}" stroke="${p.dark}" stroke-width="4"/><ellipse cx="202" cy="142" rx="12" ry="16" transform="rotate(24 202 142)" fill="${p.c2}" stroke="${p.dark}" stroke-width="4"/>`;
      if (o.hat === 'tri') {
        s += `<polygon points="120,10 70,68 170,68" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/><path d="M 92 54 Q 120 44 148 54" stroke="${p.accent}" stroke-width="6" fill="none"/>`;
      }
      if (o.boss) s += crown(56);
      return s;
    },
    snake(o) {
      const p = o.p, id = o.id;
      const heads = o.heads || 1;
      let s = shadow;
      s += `<ellipse cx="120" cy="192" rx="82" ry="32" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 56 192 C 70 168 170 168 184 192 C 170 210 70 210 56 192 Z" fill="${p.c2}" stroke="${p.dark}" stroke-width="3.5" opacity=".9"/>`;
      s += `<path d="M 84 190 C 96 180 144 180 156 190" stroke="${p.c3}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`;
      const head = (hx, hy, sc, rot) => `<g transform="translate(${hx},${hy}) rotate(${rot || 0}) scale(${sc || 1})"><ellipse cx="0" cy="0" rx="32" ry="25" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/><ellipse cx="-4" cy="8" rx="18" ry="11" fill="${p.c3}" opacity=".55"/><circle cx="-10" cy="-6" r="8" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/><circle cx="-8" cy="-4" r="4" fill="${p.dark}"/><circle cx="12" cy="-6" r="8" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/><circle cx="14" cy="-4" r="4" fill="${p.dark}"/><path d="M 30 6 L 52 14 L 44 4" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><polygon points="-24,-22 -30,-44 -8,-28" fill="${p.accent}" stroke="${p.dark}" stroke-width="3"/></g>`;
      if (heads === 3) {
        s += `<path d="M 84 190 C 46 158 60 104 78 78" fill="none" stroke="${p.c1}" stroke-width="22" stroke-linecap="round"/><path d="M 120 186 C 112 140 112 86 122 56" fill="none" stroke="${p.c1}" stroke-width="24" stroke-linecap="round"/><path d="M 156 190 C 196 158 182 104 164 78" fill="none" stroke="${p.c1}" stroke-width="22" stroke-linecap="round"/>`;
        s += head(78, 62, 1, -14) + head(122, 40, 1.08, 0) + head(166, 62, 1, 14);
        if (o.boss) s += crown(20);
      } else {
        s += `<path d="M 118 186 C 62 160 68 116 108 100 C 142 86 156 68 142 48" fill="none" stroke="${p.c1}" stroke-width="26" stroke-linecap="round"/><path d="M 118 186 C 62 160 68 116 108 100 C 142 86 156 68 142 48" fill="none" stroke="${p.c2}" stroke-width="10" stroke-linecap="round" stroke-dasharray="12 14" opacity=".8"/>`;
        s += head(140, 44, 1.05, 10);
        if (o.boss) s += crown(18);
      }
      return s;
    },
    jelly(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<ellipse cx="120" cy="210" rx="88" ry="15" fill="#fff" stroke="#94a3b8" stroke-width="4"/><ellipse cx="120" cy="207" rx="64" ry="9" fill="#e2e8f0"/>`;
      s += `<path d="M 44 198 C 40 118 68 58 120 58 C 172 58 200 118 196 198 C 196 208 162 214 120 214 C 78 214 44 208 44 198 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" opacity=".95"/>`;
      s += `<path d="M 70 100 C 84 72 120 68 148 76" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".45"/>`;
      s += `<path d="M 70 82 C 92 68 148 68 170 82 C 166 100 154 90 146 104 C 136 92 128 104 120 92 C 110 104 100 92 92 104 C 84 92 74 98 70 82 Z" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5" opacity=".9"/>`;
      s += `<circle cx="120" cy="58" r="13" fill="#ef4444" stroke="${p.dark}" stroke-width="3.5"/><path d="M 120 46 C 124 36 134 34 140 38" stroke="#15803d" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      s += eyes(94, 146, 134, 13, p, true);
      s += `<ellipse cx="70" cy="152" rx="10" ry="6" fill="#fb7185" opacity=".55"/><ellipse cx="170" cy="152" rx="10" ry="6" fill="#fb7185" opacity=".55"/>`;
      if (o.boss) s += crown(66);
      s += motifBadge(o.motif);
      return s;
    },
    knight(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<path d="M 64 108 C 34 130 28 166 30 200 L 210 200 C 212 166 206 130 176 108 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5" opacity=".9"/>`;
      s += `<rect x="76" y="168" width="36" height="46" rx="10" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/><rect x="128" y="168" width="36" height="46" rx="10" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<rect x="68" y="102" width="104" height="86" rx="22" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 88 118 L 152 118 M 88 172 L 152 172" stroke="${p.c3}" stroke-width="4" opacity=".6"/>`;
      s += `<circle cx="62" cy="112" r="24" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/><circle cx="178" cy="112" r="24" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 82 104 C 82 44 158 44 158 104 L 158 114 L 82 114 Z" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<rect x="92" y="80" width="56" height="16" rx="6" fill="${p.dark}"/><circle cx="108" cy="88" r="5" fill="${p.accent}"/><circle cx="132" cy="88" r="5" fill="${p.accent}"/>`;
      s += `<path d="M 120 46 C 132 20 162 16 174 30 C 152 30 140 42 132 54 Z" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5" stroke-linejoin="round"/>`;
      s += `<polygon points="86,116 102,126 102,170 86,190 70,170 70,126" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5"/><text x="86" y="158" font-size="20" font-weight="900" text-anchor="middle" fill="${p.dark}">${esc(o.motif || '◆')}</text>`;
      s += `<polygon points="168,30 182,48 182,168 154,168 154,48" fill="${p.c3}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/><rect x="146" y="166" width="44" height="11" rx="4" fill="${p.accent}" stroke="${p.dark}" stroke-width="3"/><rect x="162" y="177" width="12" height="30" rx="4" fill="#7c2d12" stroke="${p.dark}" stroke-width="3"/>`;
      if (o.boss) s += crown(46);
      return s;
    },
    crystal(o) {
      const p = o.p, id = o.id;
      let s = `<ellipse cx="120" cy="214" rx="86" ry="14" fill="rgba(15,23,42,.22)"/><circle cx="120" cy="120" r="96" fill="${p.c2}" opacity=".14"/>`;
      s += `<polygon points="70,104 34,142 48,208 90,204 80,140" fill="${p.c1}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/><polygon points="170,104 206,142 192,208 150,204 160,140" fill="${p.c1}" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/>`;
      s += `<polygon points="120,20 168,74 156,202 84,202 72,74" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<path d="M 120 20 L 108 74 L 104 202 M 120 20 L 134 74 L 138 202 M 72 74 L 168 74" stroke="#fff" stroke-width="3" opacity=".35" fill="none"/>`;
      s += `<polygon points="52,158 36,170 42,210 66,208" fill="${p.c3}" stroke="${p.dark}" stroke-width="3" opacity=".9"/>`;
      s += eyes(104, 138, 118, 10, p, true);
      s += `<path d="M 86 160 L 100 168 L 120 162 L 140 168 L 154 160" stroke="${p.dark}" stroke-width="3" fill="none" opacity=".45"/>`;
      if (o.boss) s += crown(30);
      return s;
    },
    block(o) {
      const p = o.p, id = o.id;
      let s = shadow;
      s += `<rect x="56" y="74" width="32" height="58" rx="8" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/><rect x="96" y="46" width="34" height="86" rx="8" fill="${p.accent}" stroke="${p.dark}" stroke-width="4.5"/><rect x="138" y="88" width="34" height="44" rx="8" fill="${p.c3}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<rect x="34" y="176" width="172" height="34" rx="12" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<rect x="66" y="118" width="108" height="76" rx="18" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += eyes(98, 142, 144, 12, p, true);
      s += `<rect x="18" y="132" width="34" height="22" rx="9" fill="${p.c2}" stroke="${p.dark}" stroke-width="4"/><rect x="188" y="132" width="34" height="22" rx="9" fill="${p.c2}" stroke="${p.dark}" stroke-width="4"/>`;
      if (o.boss) s += crown(50);
      return s;
    },
    dragon(o) {
      const p = o.p, id = o.id;
      let s = `<ellipse cx="120" cy="218" rx="92" ry="14" fill="rgba(15,23,42,.24)"/>`;
      // 꼬리
      s += `<path d="M 52 188 C 14 178 12 136 44 142" fill="none" stroke="${p.c1}" stroke-width="20" stroke-linecap="round"/><polygon points="44,136 20,118 30,148" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5"/>`;
      // 날개
      const wing = `<path d="M 104 132 C 78 62 34 30 8 40 C 28 66 22 96 34 122 C 48 112 62 122 70 138 Z" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/><path d="M 96 118 C 70 78 40 56 22 52 M 88 128 C 66 100 46 90 32 92" stroke="${p.c1}" stroke-width="3.5" fill="none"/>`;
      s += wing + `<g transform="translate(240,0) scale(-1,1)">${wing}</g>`;
      // 몸통
      s += `<ellipse cx="124" cy="156" rx="58" ry="48" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<ellipse cx="130" cy="172" rx="32" ry="28" fill="${p.c3}" opacity=".6"/><path d="M 106 160 Q 130 150 154 160 M 108 176 Q 130 166 152 176" stroke="${p.dark}" stroke-width="3" fill="none" opacity=".4"/>`;
      // 다리
      s += `<rect x="88" y="190" width="30" height="26" rx="9" fill="${p.c1}" stroke="${p.dark}" stroke-width="4"/><rect x="136" y="190" width="30" height="26" rx="9" fill="${p.c1}" stroke="${p.dark}" stroke-width="4"/>`;
      s += `<polygon points="88,210 80,222 96,216" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/><polygon points="166,210 174,222 158,216" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/>`;
      // 목 & 머리
      s += `<path d="M 152 132 C 186 116 190 86 168 72" fill="none" stroke="${p.c2}" stroke-width="30" stroke-linecap="round"/><path d="M 152 132 C 186 116 190 86 168 72" fill="none" stroke="${p.c1}" stroke-width="12" stroke-linecap="round" stroke-dasharray="6 12" opacity=".5"/>`;
      s += `<ellipse cx="160" cy="62" rx="38" ry="29" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<ellipse cx="192" cy="72" rx="20" ry="15" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/><circle cx="200" cy="66" r="3" fill="${p.dark}"/>`;
      s += `<polygon points="128,40 118,8 146,30" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5" stroke-linejoin="round"/><polygon points="156,36 160,4 178,34" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5" stroke-linejoin="round"/>`;
      s += `<circle cx="170" cy="56" r="9" fill="#fff" stroke="${p.dark}" stroke-width="2.5"/><circle cx="173" cy="57" r="4.5" fill="${p.dark}"/>`;
      s += `<polygon points="184,82 188,94 192,82" fill="#fff" stroke="${p.dark}" stroke-width="2.2"/><polygon points="196,82 200,94 204,82" fill="#fff" stroke="${p.dark}" stroke-width="2.2"/>`;
      // 등 가시
      s += `<polygon points="96,112 104,94 114,112" fill="${p.accent}" stroke="${p.dark}" stroke-width="3"/><polygon points="118,108 128,88 138,108" fill="${p.accent}" stroke="${p.dark}" stroke-width="3"/>`;
      // 불꽃/숨결
      s += `<path d="M 212 74 C 226 62 230 78 242 68 C 234 84 240 94 226 94 C 224 86 220 84 212 86 Z" fill="${p.accent}" stroke="${p.dark}" stroke-width="2.5" opacity=".9"/>`;
      return s;
    },
    demon(o) {
      const p = o.p, id = o.id;
      let s = `<ellipse cx="120" cy="222" rx="96" ry="14" fill="rgba(15,23,42,.3)"/><circle cx="120" cy="128" r="104" fill="${p.accent}" opacity=".12"/>`;
      // 날개
      const wing = `<path d="M 96 112 C 60 50 20 26 4 36 C 24 60 20 92 30 116 C 44 106 58 116 66 132 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += wing + `<g transform="translate(240,0) scale(-1,1)">${wing}</g>`;
      // 망토
      s += `<path d="M 120 76 C 54 86 30 150 22 216 L 218 216 C 210 150 186 86 120 76 Z" fill="${p.c1}" stroke="${p.dark}" stroke-width="4.5"/>`;
      // 몸통
      s += `<path d="M 84 108 Q 120 92 156 108 L 168 206 L 72 206 Z" fill="url(#${id}g)" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      s += `<path d="M 120 112 L 120 200 M 96 134 L 144 134 M 90 164 L 150 164" stroke="${p.c3}" stroke-width="3.5" opacity=".4"/>`;
      s += `<circle cx="120" cy="150" r="14" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5"/><circle cx="120" cy="150" r="6" fill="${p.c3}"/>`;
      // 어깨 견갑
      s += `<polygon points="58,118 84,94 100,126 70,140" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/><polygon points="182,118 156,94 140,126 170,140" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5" stroke-linejoin="round"/>`;
      // 머리
      s += `<circle cx="120" cy="80" r="34" fill="${p.c2}" stroke="${p.dark}" stroke-width="4.5"/>`;
      s += `<path d="M 94 62 C 70 34 50 38 40 18 C 64 18 88 30 100 52 Z" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5"/><path d="M 146 62 C 170 34 190 38 200 18 C 176 18 152 30 140 52 Z" fill="${p.accent}" stroke="${p.dark}" stroke-width="3.5"/>`;
      s += `<circle cx="106" cy="80" r="8" fill="${p.accent}" stroke="${p.dark}" stroke-width="2.5"/><circle cx="134" cy="80" r="8" fill="${p.accent}" stroke="${p.dark}" stroke-width="2.5"/><path d="M 94 66 L 114 72 M 146 66 L 126 72" stroke="${p.dark}" stroke-width="4" stroke-linecap="round"/>`;
      s += `<path d="M 100 98 L 108 106 L 116 98 L 124 106 L 132 98 L 140 106 L 146 98" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
      s += crown(46);
      // 홀
      s += `<line x1="196" y1="216" x2="186" y2="70" stroke="#4c1d95" stroke-width="8" stroke-linecap="round"/><circle cx="184" cy="52" r="20" fill="${p.accent}" stroke="${p.dark}" stroke-width="4"/><circle cx="178" cy="46" r="6" fill="#fff" opacity=".65"/><path d="M 184 20 C 190 8 198 12 196 22 C 204 18 206 30 196 34 Z" fill="${p.accent}" opacity=".8"/>`;
      return s;
    }
  };

  function monster(o) {
    const p = PAL[o.pal || 'indigo'] || PAL.indigo;
    const id = uid();
    const fn = MON[o.kind] || MON.slime;
    return `<svg class="monster-svg" viewBox="0 0 240 240" role="img" aria-label="${esc(o.name || '몬스터')}" preserveAspectRatio="xMidYMid meet">${defs(id, p)}${fn(Object.assign({}, o, { p, id }))}</svg>`;
  }

  global.MathArt = { hero, monster, petSVG, PAL, CLS_STYLE };
})(typeof window !== 'undefined' ? window : this);
