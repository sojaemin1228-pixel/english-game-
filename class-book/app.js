/* ==========================================================================
   app.js — 상태 · 글쓰기 · 작품 모음 · 모으기 · 핵심 유틸
   ========================================================================== */
(function (global) {
  'use strict';
  var Art = global.Art, QR = global.QR;
  var CB = global.CB = global.CB || {};
  var U = Art._u;

  var STORE_KEY = 'hangul-page-classbook-v1';                // 선생님 페이지(교사 기기) 작품·문집 상태
  var DRAFT_KEY = 'hangul-page-classbook-draft-v1';
  // v4: 학생 페이지는 별도 저장 공간 — 교사 기기에 있는 우리 반 작품이 학생 화면에 섞여 보이지 않아요.
  var STUDENT_STORE_KEY = 'hangul-page-classbook-student-v1';
  var STUDENT_DRAFT_KEY = 'hangul-page-classbook-student-draft-v1';
  var SAMPLE_TAG = 'sample-';
  function isStudentRole() { return !!(CB.ui && CB.ui.role === 'student'); }
  function storeKey() { return isStudentRole() ? STUDENT_STORE_KEY : STORE_KEY; }
  function draftKey() { return isStudentRole() ? STUDENT_DRAFT_KEY : DRAFT_KEY; }

  /* ---------- 유틸 ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid(prefix) { return (prefix || 'w') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function nowISO() { return new Date().toISOString(); }
  function ymd(d) {
    d = d || new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }
  function shuffle(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  CB.$ = $; CB.esc = esc; CB.uid = uid; CB.clamp = clamp; CB.ymd = ymd;

  var toastTimer = null;
  CB.toast = function (msg, ms) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
  };

  CB.openModal = function (html, wide) {
    var box = $('modalBox');
    box.className = 'modal' + (wide ? ' wide' : '');
    box.innerHTML = html;
    $('modal').classList.add('open');
  };
  CB.closeModal = function () { $('modal').classList.remove('open'); };
  CB.download = function (filename, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };
  CB.downloadDataURL = function (filename, dataURL) {
    var a = document.createElement('a');
    a.href = dataURL; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  };
  CB.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  };
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      ta.remove(); return ok;
    } catch (e) { return false; }
  }
  CB.readFileAsDataURL = function (file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  };
  CB.loadImage = function (src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = src;
    });
  };

  /* ---------- 기본 데이터 ---------- */
  function defaultBook() {
    return {
      title: '한 글 한 페이지',
      subtitle: '우리 반 마음 문집',
      className: '',
      year: '2026년 겨울',
      coverLayout: 'classic',
      coverTheme: 'starlight',
      coverStyle: 'watercolor',
      note: '우리 반 친구들이 한 해 동안 마음에 담아 둔 문장들을 모았습니다.\n한 페이지를 넘길 때마다 친구의 마음이 조용히 반짝입니다.',
      colophon: '이 책은 우리 반 친구들의 시, 글귀, 일기, 수필을 모아 만들었습니다.',
      // v4.1: 우리 반 학생·학부모 공유 기준 기본값 — 작성자 표기는 '번호 · 이름 표시'(both)
      authorDisplay: 'both',
      pageSize: 'A4'
    };
  }
  var CHECK_ITEMS = [
    { id: 'realname', text: '글 내용에 다른 친구 이름 · 학교명 · 학급 정보가 없어요' },
    { id: 'peer', text: '친구 별명·놀림 등으로 특정되거나 갈등이 드러나는 내용이 없어요' },
    { id: 'family', text: '가족의 직업 · 형편 · 건강 같은 사생활이 없어요' },
    { id: 'photo', text: '학생 얼굴 사진은 넣지 않았어요 (내가 그린 그림 · 풍경 사진만)' },
    { id: 'consent', text: '개인정보 동의서에 문집 수록 · 학부모 공유 범위가 들어 있어요' }
  ];
  CB.CHECK_ITEMS = CHECK_ITEMS;

  var SAMPLE_WORKS = [
    {
      id: 'sample-1', genre: 'poem', title: '창문 너머', authorNo: '3', authorName: '김하늘',
      body: '비가 내리는 날에는\n창문에 손가락으로\n작은 길을 그려 본다\n\n빗방울이 미끄럼틀을 타고\n내 마음까지\n쏘옥 내려온다',
      theme: 'rainywindow', style: 'watercolor', subject: 'window', palette: 'theme', font: 'gowun', align: 'center', layout: 'full', seed: 1103
    },
    {
      id: 'sample-2', genre: 'poem', title: '별을 주웠다', authorNo: '12', authorName: '박서준',
      body: '어젯밤 꿈에서\n별 하나를 주웠다\n주머니에 넣으니\n주머니가 환해졌다\n\n오늘 아침\n주머니를 열어 보니\n별은 없고\n작은 소원 하나가\n반짝이고 있었다',
      theme: 'starlight', style: 'night', subject: 'star', palette: 'theme', font: 'myeongjo', align: 'center', layout: 'full', seed: 1207
    },
    {
      id: 'sample-3', genre: 'quote', title: '봄의 속삭임', authorNo: '5', authorName: '이지민',
      body: '꽃잎 하나 피는 데도\n봄은 온 힘을 다했더라.',
      theme: 'spring', style: 'watercolor', subject: 'petal', palette: 'theme', font: 'gowun', align: 'center', layout: 'postcard', seed: 1311
    },
    {
      id: 'sample-4', genre: 'quote', title: '괜찮아, 한 걸음', authorNo: '18', authorName: '최유나',
      body: '넘어져도 괜찮아.\n한 걸음 더 내딛는 너는\n이미 이긴 거야.',
      theme: 'courage', style: 'pastel', subject: 'sun', palette: 'warm', font: 'gaegu', align: 'center', layout: 'top', seed: 1422
    },
    {
      id: 'sample-5', genre: 'diary', title: '우리 집 김치찌개', authorNo: '9', authorName: '정다은',
      body: '오늘 저녁, 엄마가 김치찌개를 끓여 주셨다.\n뚝배기가 보글보글 소리를 낼 때마다\n부엌에 따뜻한 김이 가득 올라왔다.\n\n나는 밥을 세 그릇이나 먹었다.\n엄마는 "오늘따라 잘 먹네?" 하고 웃으셨다.\n아빠는 라면도 먹고 싶다고 하셔서\n우리는 밤늦게 라면까지 나눠 먹었다.\n\n우리 집 저녁은 항상 시끄럽고 따뜻하다.',
      theme: 'home', style: 'watercolor', subject: 'house', palette: 'theme', font: 'gowun', align: 'left', layout: 'top', seed: 1533
    },
    {
      id: 'sample-6', genre: 'diary', title: '소나기와 우산', authorNo: '21', authorName: '한소민',
      body: '오후에 하늘이 갑자기 시커멓게 변했다.\n소나기가 쏟아지기 시작했다.\n우산 하나를 들고 친구와 나는 마냥 뛰었다.\n신발이 흠뻑 젖었지만 웃음이 멈추지 않았다.',
      theme: 'summer-rain', style: 'watercolor', subject: 'rain', palette: 'cool', font: 'gowun', align: 'left', layout: 'band', seed: 1644
    },
    {
      id: 'sample-7', genre: 'essay', title: '할머니 댁 가는 기차', authorNo: '15', authorName: '강지호',
      body: '방학이 되면 나는 할머니 댁에 가는 기차를 탄다.\n창가 자리에 앉아 바깥을 바라보면 들판이 빠르게 지나가고,\n멀리 작은 산과 시냇물이 이어져 있다.\n\n기차가 덜컹거릴 때마다 내 마음도 같이 설레었다.\n할머니는 보일러를 빵빵하게 켜 두고\n시장에서 사 온 따끈한 호떡을 손에 쥐여 주신다.\n그 냄새만 맡아도 나는 금세 여섯 살이 된다.',
      theme: 'dream', style: 'watercolor', subject: 'train', palette: 'warm', font: 'gowun', align: 'left', layout: 'top', seed: 1755
    },
    {
      id: 'sample-8', genre: 'essay', title: '바다로 간 여름', authorNo: '2', authorName: '윤서아',
      body: '여름 방학에 바다에 갔다.\n수평선 끝에서 해가 반짝이고\n파도가 모래발에 사르르 부서졌다.\n\n나는 젖은 손으로 모래성을 쌓았다.\n파도가 와서 성을 무너뜨려도\n나는 웃으면서 다시 쌓았다.\n\n에메랄드빛 바다는\n한참을 바라보아도 지겹지 않았다.',
      theme: 'sea', style: 'watercolor', subject: 'wave', palette: 'theme', font: 'gowun', align: 'left', layout: 'full', seed: 1866
    }
  ].map(function (w) {
    var t = nowISO();
    return Object.assign({ createdAt: t, updatedAt: t, exported: false, hidden: false, review: 'ok', selected: true, image: null, sticker: '', styleTouched: true, subjectTouched: true, manualTheme: true }, w);
  });
  CB.SAMPLE_WORKS = SAMPLE_WORKS;

  /* ---------- 상태 ---------- */
  function defaultSubmit() {
    // url '' = 앱에 내장된 기본 제출함(inbox.js DEFAULT_SUBMIT_URL) 사용. 교사가 바꾸면 그 주소가 우선.
    return { url: '', saveMode: 'append', email: '', emailOn: false, autoRefresh: true, lastSyncAt: 0, lastSyncNew: 0, lastSyncUpd: 0, lastCount: 0 };
  }
  var state = {
    v: 4,
    works: [],
    book: defaultBook(),
    collect: { from: 1, to: 28 },
    checks: {},
    share: { classCode: '' },
    submit: defaultSubmit(),
    backupAt: 0
  };
  CB.state = state;
  CB.defaultSubmit = defaultSubmit;
  CB.ui = { role: 'student', filter: 'all', search: '', view: 'write', editingId: null, backupReminded: false, student: true, classCode: '', rvFilter: 'all', submitUrl: '', mailTo: '', saveMode: '', submittingId: null, syncing: false, syncError: '', lastSyncResult: null };

  // v4: 페이지 자체가 역할을 정해요 — <body data-role="student|teacher">
  //  · student.html / index.html → 학생 전용 (2탭 · 교사 UI 없음)
  //  · teacher.html → 선생님 전용 (PIN 게이트 · 모으기 기본)
  function readModeParams() {
    var p = null;
    try { p = new URLSearchParams(location.search); } catch (e) { p = null; }
    var role = (document.body && document.body.getAttribute('data-role') === 'teacher') ? 'teacher' : 'student';
    CB.ui.role = role;
    CB.ui.student = role === 'student';
    CB.ui.view = role === 'teacher' ? 'collect' : 'write';
    CB.ui.classCode = p ? String(p.get('class') || '').trim().slice(0, 16) : '';
    CB.ui.submitUrl = p ? String(p.get('submit') || '').trim().slice(0, 800) : '';
    CB.ui.mailTo = p ? String(p.get('mail') || '').trim().slice(0, 120) : '';
    CB.ui.saveMode = p && p.get('sm') === 'upsert' ? 'upsert' : '';
  }

  var draft = null;
  CB.draft = draft;

  function normalizeWork(w) {
    var base = {
      id: uid(), genre: 'poem', title: '', body: '', authorNo: '', authorName: '',
      theme: 'dawn', style: 'watercolor', subject: 'star', palette: 'theme', font: 'gowun',
      align: 'center', layout: 'full', seed: (Math.random() * 1e9) >>> 0,
      image: null, exported: false, hidden: false, sticker: '',
      review: 'pending', selected: false, collectedAt: '', reviewedAt: '',
      clientId: '', submittedAt: '', submitCount: 0,
      styleTouched: false, subjectTouched: false, manualTheme: false,
      createdAt: nowISO(), updatedAt: nowISO()
    };
    var out = Object.assign(base, w || {});
    if (['pending', 'ok', 'fix', 'hide'].indexOf(out.review) < 0) out.review = out.hidden ? 'hide' : 'pending';
    if (out.review === 'hide') out.hidden = true;
    out.selected = out.review === 'ok';
    out.genre = Art.GENRE_BY_ID[out.genre] ? out.genre : 'poem';
    out.theme = Art.THEME_BY_ID[out.theme] ? out.theme : 'dawn';
    out.style = Art.STYLES.some(function (s) { return s.id === out.style; }) ? out.style : 'watercolor';
    out.subject = Art.SUBJECT_BY_ID[out.subject] ? out.subject : 'star';
    out.palette = Art.PALETTES.some(function (p) { return p.id === out.palette; }) ? out.palette : 'theme';
    out.font = Art.FONT_BY_ID[out.font] ? out.font : 'gowun';
    out.align = out.align === 'left' ? 'left' : 'center';
    out.layout = ['full', 'top', 'band', 'postcard'].indexOf(out.layout) >= 0 ? out.layout : 'full';
    return out;
  }
  CB.normalizeWork = normalizeWork;

  CB.setReview = function (w, status) {
    if (['pending', 'ok', 'fix', 'hide'].indexOf(status) < 0) status = 'pending';
    w.review = status;
    w.hidden = status === 'hide';
    w.selected = status === 'ok';
    w.reviewedAt = status === 'pending' ? '' : nowISO();
    return w;
  };

  CB.save = function () {
    try {
      localStorage.setItem(storeKey(), JSON.stringify({
        v: 4, works: state.works, book: state.book, collect: state.collect, checks: state.checks, share: state.share, submit: state.submit, backupAt: state.backupAt
      }));
    } catch (e) {
      CB.toast('저장 공간이 부족해요. 사진을 줄이거나 JSON 백업을 받아 두세요.');
    }
  };
  CB.load = function () {
    var raw = null;
    try { raw = localStorage.getItem(storeKey()); } catch (e) { raw = null; }
    if (!raw) {
      // 학생 전용 모드의 새 기기에는 예시 작품을 넣지 않아요 (빈 공책에서 시작)
      state.works = CB.ui.student ? [] : SAMPLE_WORKS.map(function (w) { return JSON.parse(JSON.stringify(w)); });
      state.book = defaultBook();
      if (CB.ui.classCode) state.book.className = CB.ui.classCode;
      CB.save();
      return;
    }
    try {
      var data = JSON.parse(raw);
      state.works = Array.isArray(data.works) ? data.works.map(normalizeWork) : [];
      state.book = Object.assign(defaultBook(), data.book || {});
      state.collect = Object.assign({ from: 1, to: 28 }, data.collect || {});
      state.checks = data.checks || {};
      state.share = Object.assign({ classCode: '' }, data.share || {});
      state.submit = Object.assign(defaultSubmit(), data.submit || {});
      if (state.submit.saveMode !== 'upsert') state.submit.saveMode = 'append';
      state.backupAt = data.backupAt || 0;
      if (CB.ui.classCode && !state.book.className) state.book.className = CB.ui.classCode;
      // v4.1: 예전 기본값('번호만 표시')으로 저장돼 있던 교사 브라우저도 한 번만 '번호 · 이름 표시'로 옮겨요.
      if ((data.v || 0) < 4) {
        state.book.authorDisplay = 'both';
        delete state.book.publicMode;
        CB.save();
      }
    } catch (e) {
      state.works = CB.ui.student ? [] : SAMPLE_WORKS.map(function (w) { return JSON.parse(JSON.stringify(w)); });
      state.book = defaultBook();
    }
  };

  /* ---------- 초안(draft) ---------- */
  function blankDraft() {
    var t = Art.THEME_BY_ID.dawn;
    return {
      genre: 'poem', title: '', body: '', authorNo: '', authorName: '',
      theme: 'dawn', style: t.defaultStyle, subject: t.defaultSubject, palette: 'theme', font: 'gowun',
      align: 'center', layout: 'full', seed: (Math.random() * 1e9) >>> 0, image: null,
      manualTheme: false, styleTouched: false, subjectTouched: false,
      candidates: []
    };
  }
  function workToDraft(w) {
    return {
      genre: w.genre, title: w.title, body: w.body, authorNo: w.authorNo, authorName: w.authorName,
      theme: w.theme, style: w.style, subject: w.subject, palette: w.palette, font: w.font,
      align: w.align, layout: w.layout, seed: w.seed, image: w.image || null,
      manualTheme: !!w.manualTheme, styleTouched: w.styleTouched !== false, subjectTouched: w.subjectTouched !== false,
      candidates: []
    };
  }
  CB.workToDraft = workToDraft;

  var draftTimer = null;
  CB.saveDraftSoon = function () {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem(draftKey(), JSON.stringify(Object.assign({}, draft, { editingId: CB.ui.editingId }))); } catch (e) { }
    }, 500);
  };
  CB.loadDraftFromStorage = function () {
    try {
      var raw = localStorage.getItem(draftKey());
      if (!raw) return null;
      var d = JSON.parse(raw);
      var base = blankDraft();
      var out = Object.assign(base, d);
      out.candidates = out.candidates || [];
      return out;
    } catch (e) { return null; }
  };

  /* ---------- 아트 캐시 ---------- */
  var artCache = new Map();
  var coverCache = new Map();
  function artKey(w) { return [w.theme, w.style, w.subject, w.palette, w.seed].join('|'); }
  CB.getArtURL = function (w) {
    if (w.image) return w.image;
    var k = artKey(w);
    if (artCache.has(k)) return artCache.get(k);
    var url = Art.artDataURL({ theme: w.theme, style: w.style, subject: w.subject, palette: w.palette, seed: w.seed, title: w.title, body: w.body }, 0.86);
    if (artCache.size > 80) { var first = artCache.keys().next().value; artCache.delete(first); }
    artCache.set(k, url);
    return url;
  };
  CB.getCoverArtURL = function (book, quality) {
    var theme = Art.THEME_BY_ID[book.coverTheme] || Art.THEMES[0];
    var style = book.coverStyle || theme.defaultStyle;
    var subject = theme.defaultSubject;
    var seed = U.hashStr(String(book.title || 'book') + '|' + book.coverTheme + '|' + style) || 7;
    var k = ['cover', book.coverTheme, style, subject, seed].join('|');
    if (coverCache.has(k)) return coverCache.get(k);
    var url = Art.artDataURL({ theme: book.coverTheme, style: style, subject: subject, palette: 'theme', seed: seed }, quality || 0.86);
    coverCache.set(k, url);
    return url;
  };
  CB.artKeyFor = artKey;

  /* ---------- 테마 변수 ---------- */
  function pageVars(work) {
    var theme = Art.THEME_BY_ID[work.theme] || Art.THEMES[0];
    var p = theme.pal;
    var accent = p.accent, paper = p.paper, ink = p.ink;
    if (work.palette === 'warm') { accent = U.mix(accent, '#d2691e', 0.22); paper = U.mix(paper, '#fff2df', 0.45); }
    if (work.palette === 'cool') { accent = U.mix(accent, '#2f6fa8', 0.22); paper = U.mix(paper, '#eef5fb', 0.45); }
    if (work.palette === 'pastel') { accent = U.lighten(accent, 0.14); paper = U.lighten(paper, 0.28); }
    if (work.palette === 'mono') { accent = U.mix(accent, ink, 0.55); paper = U.mix(paper, '#f5f2ea', 0.6); }
    var font = Art.FONT_BY_ID[work.font] || Art.FONTS[0];
    var titleFont = font.id === 'dodum' ? "'Nanum Myeongjo', serif" : font.css;
    return { theme: theme, accent: accent, paper: paper, ink: ink, font: font, titleFont: titleFont };
  }
  CB.pageVars = pageVars;

  function sizeTier(n) {
    if (n <= 70) return 0;
    if (n <= 150) return 1;
    if (n <= 280) return 2;
    if (n <= 430) return 3;
    if (n <= 640) return 4;
    return 5;
  }
  CB.sizeTier = sizeTier;
  var PREVIEW_SIZES = [17, 15.6, 14.2, 13, 12, 11.2];
  var BP_SIZES = ['clamp(14px,1.85vw,20px)', 'clamp(13px,1.7vw,18px)', 'clamp(12px,1.5vw,16px)', 'clamp(11px,1.35vw,14.5px)', 'clamp(10px,1.2vw,13px)', 'clamp(9px,1.08vw,12px)'];
  var PP_SIZES = ['xl', 'lg', 'md', 'md', 'sm', 'xs'];
  CB.PP_SIZES = PP_SIZES;

  function authorLabel(w, mode) {
    var b = state.book;
    var no = String(w.authorNo || '').trim();
    var name = String(w.authorName || '').trim();
    var numberOnly = mode === 'number' || (mode !== 'both' && b.authorDisplay === 'number');
    if (numberOnly) return no ? no + '번' : '작품';
    return [no ? no + '번' : '', name].filter(Boolean).join(' · ') || '작품';
  }
  CB.authorLabel = authorLabel;

  /* ---------- 미리보기 카드 ---------- */
  function waveSVG(paper) {
    return '<svg class="pc-wave" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0,24 L0,13 C62,4 132,3 200,12 C268,21 332,21 400,12 L400,24 Z" fill="' + paper + '"/></svg>';
  }
  CB.waveSVG = waveSVG;

  function authorText(w) {
    var no = String(w.authorNo || '').trim(), name = String(w.authorName || '').trim();
    if (!no && !name) return '';
    return '— ' + [no ? no + '번' : '', name].filter(Boolean).join(' · ');
  }

  function previewCardHTML(w) {
    var v = pageVars(w);
    var layout = w.layout || 'full', align = w.align || 'center';
    var tier = sizeTier((w.body || '').length);
    var url = CB.getArtURL(w);
    var genre = Art.GENRE_BY_ID[w.genre] || Art.GENRES[0];
    var styleVar = '--paper:' + v.paper + ';--ink-page:' + v.ink + ';--accent-page:' + v.accent + ';--title-font:' + v.titleFont + ';--body-font:' + v.font.css + ';--body-size:' + PREVIEW_SIZES[tier] + 'px';
    var veil = '';
    if (layout === 'full') {
      veil = '<div class="pc-veil" style="background:linear-gradient(180deg,' + U.rgba(v.paper, 0) + ' 24%,' + U.rgba(v.paper, 0.8) + ' 52%,' + U.rgba(v.paper, 0.95) + ' 74%,' + v.paper + ' 100%)"></div>';
    }
    var wave = (layout === 'top' || layout === 'band') ? '<svg class="pc-wave" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" style="' + (layout === 'band' ? 'transform:scaleY(-1);' : '') + '"><path d="M0,24 L0,13 C62,4 132,3 200,12 C268,21 332,21 400,12 L400,24 Z" fill="' + v.paper + '"/></svg>' : '';
    var title = (w.title || '').trim() || '제목 없는 글';
    var bodyHTML = esc(w.body || '');
    var authorHTML = authorText(w) ? '<div class="pc-author">' + esc(authorText(w)) + '</div>' : '';
    return '<div class="pc-art-wrap"><img src="' + url + '" alt=""></div>' + veil + wave +
      '<div class="pc-text align-' + align + '">' +
      '<span class="pc-genre">' + genre.name + '</span>' +
      '<h3 class="pc-title">' + esc(title) + '</h3>' +
      '<div class="pc-body">' + bodyHTML + '</div>' +
      authorHTML +
      '</div>' +
      '<div class="pc-foot">한 글 한 페이지</div>';
  }

  function refreshPreview(opts) {
    opts = opts || {};
    if (!draft) return;
    var card = $('previewCard');
    if (!card) return;
    card.className = 'page-card layout-' + (draft.layout || 'full') + ' align-' + (draft.align || 'center');
    card.innerHTML = previewCardHTML(draft);
    card.style.cssText = '';
    var v = pageVars(draft);
    card.style.setProperty('--paper', v.paper);
    card.style.setProperty('--ink-page', v.ink);
    card.style.setProperty('--accent-page', v.accent);
    card.style.setProperty('--title-font', v.titleFont);
    card.style.setProperty('--body-font', v.font.css);
    card.style.setProperty('--body-size', PREVIEW_SIZES[sizeTier((draft.body || '').length)] + 'px');
    var len = (draft.body || '').length;
    $('lenCount').textContent = len + '자';
  }
  CB.refreshPreview = refreshPreview;

  /* ---------- 분위기 분석 ---------- */
  function renderMoodCandidates() {
    var box = $('moodCandidates');
    if (!box) return;
    var cands = draft.candidates || [];
    if (!cands.length) { box.innerHTML = '<div class="empty-state" style="padding:18px;grid-column:1/-1;font-size:13px">글을 쓰면 어울리는 분위기 3가지를 골라 드려요.</div>'; return; }
    box.innerHTML = cands.map(function (c) {
      var th = Art.THEME_BY_ID[c.themeId];
      var sel = draft.theme === c.themeId;
      var sw = 'linear-gradient(120deg,' + th.pal.sky1 + ',' + th.pal.wash + ' 55%,' + th.pal.accent + ')';
      return '<button type="button" class="mood-chip' + (sel ? ' selected' : '') + (sel && draft.manualTheme ? ' manual' : '') + '" data-theme="' + c.themeId + '" aria-pressed="' + sel + '">' +
        '<span class="mc-swatch" style="background:' + sw + '"></span>' +
        '<span class="mc-rank">' + c.rank + '순위</span>' +
        '<span class="mc-wrap"><span class="mc-name">' + c.emoji + ' ' + esc(c.name) + '</span>' +
        '<span class="mc-reason">' + esc(c.reason) + '</span></span>' +
        '</button>';
    }).join('');
    var status = $('moodStatus');
    if (status) status.textContent = draft.manualTheme ? '직접 고른 분위기' : '자동 추천 1순위 적용 중';
  }
  CB.renderMoodCandidates = renderMoodCandidates;

  function runAnalyze() {
    if (!draft) return;
    var text = (draft.title || '') + ' ' + (draft.body || '');
    if (!text.trim()) {
      draft.candidates = [];
      renderMoodCandidates();
      return;
    }
    var cands = Art.analyze(draft.body || '', draft.genre, draft.title || '');
    draft.candidates = cands;
    if (!draft.manualTheme) {
      var top = cands[0];
      if (top && top.themeId !== draft.theme) {
        draft.theme = top.themeId;
        var th = Art.THEME_BY_ID[top.themeId];
        if (!draft.styleTouched) draft.style = th.defaultStyle;
        if (!draft.subjectTouched) draft.subject = Art.detectSubject(text, top.themeId);
      } else if (top) {
        var th2 = Art.THEME_BY_ID[top.themeId];
        if (!draft.styleTouched) draft.style = th2.defaultStyle;
        if (!draft.subjectTouched) draft.subject = Art.detectSubject(text, top.themeId);
      }
    }
    renderMoodCandidates();
    renderStudio();
    refreshPreview();
  }
  CB.runAnalyze = runAnalyze;

  var analyzeTimer = null, artTimer = null;
  function scheduleAnalyze() {
    clearTimeout(analyzeTimer);
    analyzeTimer = setTimeout(runAnalyze, 340);
    clearTimeout(artTimer);
    artTimer = setTimeout(function () {
      refreshPreview();
      renderStudio();
    }, 1100);
  }
  CB.scheduleAnalyze = scheduleAnalyze;

  function rerenderArtNow() {
    refreshPreview();
    renderStudio();
  }

  /* ---------- 스튜디오 컨트롤 ---------- */
  function renderStudio() {
    if (!draft) return;
    // 무드
    var moodBox = $('ctlMood');
    if (moodBox) {
      moodBox.innerHTML = Art.THEMES.map(function (t) {
        var sel = draft.theme === t.id;
        return '<button type="button" class="chip mood-mini' + (sel ? ' active' : '') + '" data-ctl="mood" data-val="' + t.id + '"><span class="sw" style="background:linear-gradient(120deg,' + t.pal.sky1 + ',' + t.pal.accent + ')"></span>' + esc(t.name) + '</button>';
      }).join('');
    }
    var styleBox = $('ctlStyle');
    if (styleBox) {
      styleBox.innerHTML = Art.STYLES.map(function (s) {
        return '<button type="button" class="chip' + (draft.style === s.id ? ' active' : '') + '" data-ctl="style" data-val="' + s.id + '">' + s.emoji + ' ' + esc(s.name) + '</button>';
      }).join('');
    }
    var subjBox = $('ctlSubject');
    if (subjBox) {
      subjBox.innerHTML = Art.SUBJECTS.map(function (s) {
        return '<button type="button" class="chip' + (draft.subject === s.id ? ' active' : '') + '" data-ctl="subject" data-val="' + s.id + '">' + s.emoji + ' ' + esc(s.name) + '</button>';
      }).join('');
    }
    var palBox = $('ctlPalette');
    if (palBox) {
      palBox.innerHTML = Art.PALETTES.map(function (p) {
        return '<button type="button" class="chip' + (draft.palette === p.id ? ' active' : '') + '" data-ctl="palette" data-val="' + p.id + '">' + esc(p.name) + '</button>';
      }).join('');
    }
    var fontBox = $('ctlFont');
    if (fontBox) {
      fontBox.innerHTML = Art.FONTS.map(function (f) {
        return '<button type="button" class="chip' + (draft.font === f.id ? ' active' : '') + '" data-ctl="font" data-val="' + f.id + '" style="font-family:' + f.css + '">' + esc(f.name) + '</button>';
      }).join('');
    }
    var alignBox = $('ctlAlign');
    if (alignBox) {
      alignBox.innerHTML = Art.ALIGNS.map(function (a) {
        return '<button type="button" class="chip' + (draft.align === a.id ? ' active' : '') + '" data-ctl="align" data-val="' + a.id + '">' + esc(a.name) + '</button>';
      }).join('');
    }
    var layoutBox = $('ctlLayout');
    if (layoutBox) {
      layoutBox.innerHTML = Art.LAYOUTS.map(function (l) {
        return '<button type="button" class="chip' + (draft.layout === l.id ? ' active' : '') + '" data-ctl="layout" data-val="' + l.id + '">' + esc(l.name) + '</button>';
      }).join('');
    }
    var imgBtn = $('btnClearImage');
    if (imgBtn) imgBtn.classList.toggle('hidden', !draft.image);
  }
  CB.renderStudio = renderStudio;

  function onStudioClick(e) {
    var btn = e.target.closest('[data-ctl]');
    if (!btn) return;
    var ctl = btn.getAttribute('data-ctl'), val = btn.getAttribute('data-val');
    if (ctl === 'mood') {
      draft.theme = val; draft.manualTheme = true;
      var th = Art.THEME_BY_ID[val];
      if (!draft.styleTouched) draft.style = th.defaultStyle;
      if (!draft.subjectTouched) draft.subject = Art.detectSubject((draft.title || '') + ' ' + (draft.body || ''), val);
      if (val !== 'theme') { /* keep */ }
    } else if (ctl === 'style') { draft.style = val; draft.styleTouched = true; }
    else if (ctl === 'subject') { draft.subject = val; draft.subjectTouched = true; }
    else if (ctl === 'palette') { draft.palette = val; }
    else if (ctl === 'font') { draft.font = val; }
    else if (ctl === 'align') { draft.align = val; }
    else if (ctl === 'layout') { draft.layout = val; }
    renderMoodCandidates();
    rerenderArtNow();
    CB.saveDraftSoon();
  }

  /* ---------- 폼 <-> 초안 ---------- */
  function fillFormFromDraft() {
    var g = $('genrePicker');
    if (g) {
      g.innerHTML = Art.GENRES.map(function (x) {
        return '<button type="button" class="genre-btn' + (draft.genre === x.id ? ' active' : '') + '" data-genre="' + x.id + '"><span class="g-emoji">' + x.emoji + '</span><span class="g-name">' + esc(x.name) + '</span><span class="g-hint">' + esc(x.hint) + '</span></button>';
      }).join('');
    }
    $('inpTitle').value = draft.title || '';
    $('inpNo').value = draft.authorNo || '';
    $('inpName').value = draft.authorName || '';
    $('inpBody').value = draft.body || '';
    var gh = $('genreHint');
    if (gh) gh.textContent = (Art.GENRE_BY_ID[draft.genre] || {}).hint || '';
    $('draftNote').textContent = CB.ui.editingId ? '수정 중 · 이 기기에만 저장돼요' : '이 기기에만 저장돼요 · 쓰는 중 자동 보관';
    $('btnSave').textContent = CB.ui.editingId ? '✓ 수정 내용 저장하기' : '✓ 이 작품 저장하기';
    if (CB.renderSubmitStatus) CB.renderSubmitStatus();
  }
  CB.fillFormFromDraft = fillFormFromDraft;

  function readFormToDraft() {
    draft.title = $('inpTitle').value;
    draft.authorNo = $('inpNo').value.replace(/[^0-9]/g, '').slice(0, 3);
    draft.authorName = $('inpName').value.slice(0, 12);
    draft.body = $('inpBody').value;
  }

  CB.newDraft = function (silent) {
    CB.ui.editingId = null;
    draft = blankDraft();
    CB.draft = draft;
    fillFormFromDraft();
    draft.candidates = [];
    renderMoodCandidates();
    renderStudio();
    refreshPreview();
    CB.saveDraftSoon();
    if (!silent) CB.toast('새 글을 쓸 준비가 됐어요 ✍️');
  };

  CB.loadWorkIntoEditor = function (id) {
    var w = state.works.find(function (x) { return x.id === id; });
    if (!w) return;
    CB.ui.editingId = id;
    draft = workToDraft(w);
    CB.draft = draft;
    draft.candidates = Art.analyze(draft.body, draft.genre, draft.title);
    fillFormFromDraft();
    renderMoodCandidates();
    renderStudio();
    refreshPreview();
    CB.saveDraftSoon();
    CB.switchView('write');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------- 저장 ---------- */
  CB.saveWork = function (opts) {
    opts = opts || {};
    readFormToDraft();
    var title = (draft.title || '').trim();
    var body = (draft.body || '').trim();
    if (!body) { CB.toast('내용을 먼저 적어 주세요 ✍️'); $('inpBody').focus(); return null; }
    if (!title) { CB.toast('제목을 적어 주세요 📔'); $('inpTitle').focus(); return null; }
    if (!draft.authorNo && !(draft.authorName || '').trim()) {
      CB.toast('작성자 번호와 이름을 적어 주세요');
      $('inpNo').focus(); return null;
    }
    var existing = CB.ui.editingId ? state.works.find(function (x) { return x.id === CB.ui.editingId; }) : null;
    var data = {
      genre: draft.genre, title: title, body: body, authorNo: String(draft.authorNo || ''), authorName: (draft.authorName || '').trim(),
      theme: draft.theme, style: draft.style, subject: draft.subject, palette: draft.palette, font: draft.font,
      align: draft.align, layout: draft.layout, seed: draft.seed, image: draft.image || null,
      manualTheme: !!draft.manualTheme, styleTouched: !!draft.styleTouched, subjectTouched: !!draft.subjectTouched,
      updatedAt: nowISO(), exported: false
    };
    var w;
    if (existing) {
      w = Object.assign(existing, data);
    } else {
      w = normalizeWork(Object.assign({ id: uid('w'), createdAt: nowISO(), hidden: false, sticker: '' }, data));
      state.works.push(w);
      CB.ui.editingId = w.id;
    }
    CB.save();
    fillFormFromDraft();
    renderGallery();
    updateCounts();
    if (CB.renderBookRelated) CB.renderBookRelated();
    if (CB.renderSubmitStatus) CB.renderSubmitStatus();
    if (!opts.silent) CB.toast(existing ? '수정 내용을 저장했어요 ✓' : '작품을 저장했어요 ✓ 이제 📤 선생님께 제출할 수 있어요');
    return w;
  };

  function updateCounts() {
    var n = state.works.length;
    var c = $('workCount');
    if (c) c.textContent = n;
  }
  CB.updateCounts = updateCounts;

  /* ---------- 작품 모음 ---------- */
  function filteredWorks() {
    var list = state.works.slice();
    if (CB.ui.filter !== 'all') list = list.filter(function (w) { return w.genre === CB.ui.filter; });
    var q = (CB.ui.search || '').trim().toLowerCase();
    if (q) list = list.filter(function (w) {
      return (w.title + ' ' + w.body + ' ' + w.authorName + ' ' + w.authorNo).toLowerCase().indexOf(q) >= 0;
    });
    return list;
  }

  function renderGallery() {
    var grid = $('galleryGrid');
    if (!grid) return;
    // 필터 칩
    var chips = $('filterChips');
    if (chips) {
      var counts = { all: state.works.length };
      Art.GENRES.forEach(function (g) { counts[g.id] = state.works.filter(function (w) { return w.genre === g.id; }).length; });
      var html = '<button type="button" class="chip' + (CB.ui.filter === 'all' ? ' active' : '') + '" data-filter="all">전체 ' + counts.all + '</button>';
      Art.GENRES.forEach(function (g) {
        html += '<button type="button" class="chip' + (CB.ui.filter === g.id ? ' active' : '') + '" data-filter="' + g.id + '">' + g.emoji + ' ' + g.name + ' ' + counts[g.id] + '</button>';
      });
      chips.innerHTML = html;
    }
    var list = filteredWorks();
    if (!list.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' + (state.works.length ? '찾는 작품이 없어요. 다른 낱말로 찾아보세요.' : '아직 작품이 없어요. ✍️ 글쓰기에서 첫 글을 남겨 보세요.') + '</div>';
      updateCounts();
      return;
    }
    grid.innerHTML = list.map(function (w) {
      var g = Art.GENRE_BY_ID[w.genre] || Art.GENRES[0];
      var th = Art.THEME_BY_ID[w.theme] || Art.THEMES[0];
      var img = CB.getArtURL(w);
      var author = '— ' + [w.authorNo ? w.authorNo + '번' : '', w.authorName].filter(Boolean).join(' · ');
      var genreOrder = orderOfGenre(w.genre);
      var idx = state.works.indexOf(w);
      var firstInGenre = state.works.findIndex(function (x) { return x.genre === w.genre; });
      var lastInGenre = state.works.length - 1 - state.works.slice().reverse().findIndex(function (x) { return x.genre === w.genre; });
      return '<article class="work-card' + (w.hidden ? ' is-hidden-work' : '') + (w.submittedAt ? ' is-submitted' : '') + '" data-id="' + w.id + '">' +
        '<div class="wc-thumb"><img src="' + img + '" alt="" loading="lazy"><span class="wc-badge">' + g.emoji + ' ' + g.name + '</span>' +
        (w.submittedAt ? '<span class="wc-AK wc-submitted" title="선생님 제출함으로 제출됨">✅ 제출됨</span>' : '') +
        (w.exported ? '<span class="wc-AK' + (w.submittedAt ? ' wc-AK-second' : '') + '">📤 내보냄</span>' : '') + '</div>' +
        '<div class="wc-body">' +
        '<h3 class="wc-title">' + esc(w.title || '제목 없는 글') + '</h3>' +
        '<p class="wc-excerpt">' + esc((w.body || '').trim()) + '</p>' +
        '<div class="wc-meta"><span>' + esc(author) + ' <span class="dot">·</span> ' + th.emoji + ' ' + esc(th.name) + '</span></div>' +
        '</div>' +
        '<div class="wc-actions">' +
        '<button type="button" class="icon-btn wc-submit' + (w.submittedAt ? ' again' : '') + '" data-act="submit"' + (CB.ui.submittingId === w.id ? ' disabled' : '') + '>' + (CB.ui.submittingId === w.id ? '⏳ 제출하는 중…' : (w.submittedAt ? '📤 다시 제출하기' : '📤 선생님께 제출하기')) + '</button>' +
        '<button type="button" class="icon-btn" data-act="edit">✏️ 수정</button>' +
        '<button type="button" class="icon-btn" data-act="up"' + (idx <= firstInGenre ? ' disabled style="opacity:.3"' : '') + '>↑</button>' +
        '<button type="button" class="icon-btn" data-act="down"' + (idx >= lastInGenre ? ' disabled style="opacity:.3"' : '') + '>↓</button>' +
        '<button type="button" class="icon-btn" data-act="hide">' + (w.hidden ? '👁 보이기' : '🙈 숨김') + '</button>' +
        '<button type="button" class="icon-btn danger" data-act="del">🗑</button>' +
        '</div></article>';
    }).join('');
    updateCounts();
  }
  CB.renderGallery = renderGallery;
  function orderOfGenre(g) { return Art.GENRES.findIndex(function (x) { return x.id === g; }); }

  function onGalleryClick(e) {
    var chip = e.target.closest('[data-filter]');
    if (chip) { CB.ui.filter = chip.getAttribute('data-filter'); CB.renderGallery(); return; }
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var card = btn.closest('.work-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var act = btn.getAttribute('data-act');
    var idx = state.works.findIndex(function (w) { return w.id === id; });
    if (idx < 0) return;
    var w = state.works[idx];
    if (act === 'edit') { CB.loadWorkIntoEditor(id); return; }
    if (act === 'submit') { if (CB.submitWork) CB.submitWork(id); else CB.toast('제출 기능을 불러오지 못했어요'); return; }
    if (act === 'up') {
      // 같은 장르 안에서 한 칸 위로
      var prev = idx - 1;
      while (prev >= 0 && state.works[prev].genre !== w.genre) prev--;
      if (prev >= 0) { state.works.splice(idx, 1); state.works.splice(prev, 0, w); CB.save(); CB.renderGallery(); if (CB.renderBookRelated) CB.renderBookRelated(); }
      return;
    }
    if (act === 'down') {
      var next = idx + 1;
      while (next < state.works.length && state.works[next].genre !== w.genre) next++;
      if (next < state.works.length) { state.works.splice(idx, 1); state.works.splice(next, 0, w); CB.save(); CB.renderGallery(); if (CB.renderBookRelated) CB.renderBookRelated(); }
      return;
    }
    if (act === 'hide') { CB.setReview(w, w.hidden ? 'pending' : 'hide'); CB.save(); CB.renderGallery(); if (CB.renderBookRelated) CB.renderBookRelated(); CB.renderCollect(); CB.toast(w.hidden ? '문집에서 잠시 숨겼어요 (작품은 그대로 있어요)' : '다시 문집에 보여요'); return; }
    if (act === 'del') {
      CB.openModal('<h3>이 작품을 지울까요?</h3><p><b>' + esc(w.title || '제목 없는 글') + '</b> — ' + esc(w.authorNo ? w.authorNo + '번 ' : '') + esc(w.authorName || '') + '</p><p>지운 작품은 되돌릴 수 없어요.</p>' +
        '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="cancel">취소</button><button type="button" class="btn accent" data-mact="del" data-id="' + id + '">지우기</button></div>');
      return;
    }
  }

  /* ---------- 글감 주머니 ---------- */
  var IDEAS = {
    poem: ['오늘 아침 창문을 열면…', '바람이 내 이름을 부르는 날…', '내 마음속 작은 방에는…', '비가 그친 뒤 운동장은…', '별에게 편지를 쓴다면…', '소리 없이 내려앉는 저녁…'],
    quote: ['천천히 가도 괜찮아.', '어제의 나보다 한 뼘.', '작은 용기가 필요한 순간.', '웃음은 옮겨 다니는 꽃씨.', '마음에도 봄날이 온다.'],
    diary: ['오늘 가장 기억에 남는 장면은…', '오늘 나를 웃게 한 한마디는…', '오늘 처음 해 본 것은…', '오늘 조금 아쉬웠던 일은…', '오늘 맛있게 먹은 것은…'],
    essay: ['우리 동네에는 … 가 있다.', '나를 설레게 하는 것은…', '그날 나는 왜 그랬을까.', '오래 기억하고 싶은 풍경…', '그 사람이 생각나는 날…']
  };
  var TOPIC_WORDS = ['별', '바다', '고양이', '민들레', '첫눈', '라면', '기차', '할머니', '운동장', '무지개', '도서관', '소나기', '등대', '낙엽', '책', '가로등', '비행기', '연', '창문', '산'];
  var ideaState = { sentence: '', topic: '' };

  function openIdeaBox(reroll) {
    var box = $('ideaBox');
    box.classList.remove('hidden');
    if (reroll || !ideaState.sentence) {
      var arr = IDEAS[draft.genre] || IDEAS.poem;
      ideaState.sentence = arr[Math.floor(Math.random() * arr.length)];
      ideaState.topic = '';
    }
    drawIdeaBox();
  }
  function drawIdeaBox() {
    var box = $('ideaBox');
    var html = '<b>글감 주머니 · ' + (Art.GENRE_BY_ID[draft.genre] || {}).name + '</b>' +
      '<div class="idea-sentence">' + esc(ideaState.sentence) + (ideaState.topic ? ' <span style="color:var(--accent-dark)">— 소재: ' + esc(ideaState.topic) + '</span>' : '') + '</div>' +
      '<div class="idea-actions">' +
      '<button type="button" class="btn tiny primary" id="ideaUse">이 문장으로 시작하기</button>' +
      '<button type="button" class="btn tiny ghost" id="ideaNext">🎲 다른 문장</button>' +
      '<button type="button" class="btn tiny ghost" id="ideaTopic">🎯 소재 뽑기</button>' +
      '<button type="button" class="btn tiny ghost" id="ideaClose">닫기</button>' +
      '</div>';
    box.innerHTML = html;
  }
  function onIdeaBoxClick(e) {
    var id = e.target.id;
    if (id === 'ideaUse') {
      var body = $('inpBody');
      var add = ideaState.sentence + (ideaState.topic ? ' ' + ideaState.topic : '') + '\n';
      body.value = (body.value && body.value.trim() ? body.value.replace(/\s*$/, '\n') : '') + add;
      body.dispatchEvent(new Event('input', { bubbles: true }));
      body.focus();
      CB.toast('첫 문장을 넣었어요. 이어서 써 보세요 ✍️');
    } else if (id === 'ideaNext') {
      openIdeaBox(true);
    } else if (id === 'ideaTopic') {
      ideaState.topic = TOPIC_WORDS[Math.floor(Math.random() * TOPIC_WORDS.length)];
      drawIdeaBox();
    } else if (id === 'ideaClose') {
      $('ideaBox').classList.add('hidden');
    }
  }

  /* ---------- 내 그림/사진 첨부 ---------- */
  function onImagePick(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { CB.toast('그림 파일(이미지)만 넣을 수 있어요'); return; }
    CB.readFileAsDataURL(file).then(function (url) {
      return CB.loadImage(url).then(function (img) {
        var c = document.createElement('canvas');
        c.width = 1200; c.height = 800;
        var ctx = c.getContext('2d');
        var sc = Math.max(1200 / img.width, 800 / img.height);
        var dw = img.width * sc, dh = img.height * sc;
        ctx.drawImage(img, (1200 - dw) / 2, (800 - dh) / 2, dw, dh);
        draft.image = c.toDataURL('image/jpeg', 0.84);
        rerenderArtNow();
        CB.saveDraftSoon();
        CB.toast('내 그림을 넣었어요 🖼');
      });
    }).catch(function () { CB.toast('그림을 읽지 못했어요. 다른 파일로 해 보세요.'); })
      .then(function () { e.target.value = ''; });
  }

  /* ---------- 코드 인코딩(조각) ---------- */
  function bytesToB64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlToBytes(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  CB.encodeWorkCode = function (w) {
    var packed = {
      v: 1, g: w.genre, t: w.title, b: w.body, n: w.authorNo, a: w.authorName,
      th: w.theme, st: w.style, su: w.subject, pa: w.palette, fo: w.font, al: w.align, la: w.layout, sd: w.seed
    };
    var json = JSON.stringify(packed);
    var bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      try {
        var cs = new CompressionStream('deflate-raw');
        var writer = cs.writable.getWriter();
        writer.write(bytes); writer.close();
        return new Response(cs.readable).arrayBuffer().then(function (buf) {
          return 'Hz' + bytesToB64url(new Uint8Array(buf));
        }).catch(function () { return 'H1' + bytesToB64url(bytes); });
      } catch (e) { return Promise.resolve('H1' + bytesToB64url(bytes)); }
    }
    return Promise.resolve('H1' + bytesToB64url(bytes));
  };
  CB.decodeWorkCode = function (code) {
    code = String(code || '').trim();
    var m = code.match(/#add=([A-Za-z0-9\-_]+)/);
    if (m) code = decodeURIComponent(m[1]);
    if (code.indexOf('http') === 0) {
      var idx = code.indexOf('#add=');
      if (idx >= 0) code = code.slice(idx + 5);
    }
    var prefix = code.slice(0, 2), payload = code.slice(2);
    if (prefix !== 'H1' && prefix !== 'Hz') throw new Error('조각 형식이 올바르지 않아요');
    var bytes = b64urlToBytes(payload);
    if (prefix === 'Hz') {
      if (typeof DecompressionStream === 'undefined') throw new Error('이 브라우저는 압축 조각을 풀 수 없어요');
      var ds = new DecompressionStream('deflate-raw');
      var writer = ds.writable.getWriter();
      writer.write(bytes); writer.close();
      return new Response(ds.readable).arrayBuffer().then(function (buf) {
        var packed = JSON.parse(new TextDecoder().decode(new Uint8Array(buf)));
        return unpackWork(packed);
      });
    }
    var packed = JSON.parse(new TextDecoder().decode(bytes));
    return Promise.resolve(unpackWork(packed));
  };
  function unpackWork(p) {
    if (!p || !p.b) throw new Error('글 내용이 비어 있어요');
    return {
      genre: p.g, title: p.t || '', body: p.b, authorNo: p.n || '', authorName: p.a || '',
      theme: p.th, style: p.st, subject: p.su, palette: p.pa, font: p.fo, align: p.al, layout: p.la, seed: p.sd,
      manualTheme: true, styleTouched: true, subjectTouched: true
    };
  }

  /* ---------- QR 내보내기 ---------- */
  CB.openQRModal = function () {
    var w = CB.saveWork({ silent: true });
    if (!w) return;
    CB.encodeWorkCode(w).then(function (code) {
      // v4: QR을 찍으면 선생님 페이지(teacher.html)에서 조각을 불러와요.
      var dir = location.pathname.replace(/[^/]*$/, '');
      var base = location.origin + dir + 'teacher.html';
      var url = base + '#add=' + code;
      var tooLong = false;
      var qrSvg = '';
      try {
        qrSvg = QR.toSvg(url, { ecl: 'M', dark: '#231a12', light: '#ffffff' });
      } catch (e) { tooLong = true; }
      var len = (w.body || '').length;
      var warnLen = code.length > 600 || tooLong;
      var html = '<h3>📤 ' + esc(w.title || '작품') + ' 내보내기</h3>' +
        '<div class="qr-warn">⚠️ 이 QR을 찍으면 <b>내 글이 그대로</b> 보여요. 옆 사람이 찍을 수도 있으니, 일기처럼 사적인 글은 선생님께만 보여 주세요.</div>';
      if (tooLong) {
        html += '<p>글이 너무 길어 QR 한 장에 다 담기지 않아요. 아래 <b>조각 복사</b>로 전달해 주세요.</p>';
      } else {
        html += '<div class="qr-box"><div class="qr-canvas-wrap">' + qrSvg.replace('<svg ', '<svg width="100%" height="100%" ') + '</div>' +
          '<div class="qr-meta">선생님이 휴대폰 카메라로 찍으면 선생님 문집에 바로 추가돼요!<br>' + len + '자 · 조각 길이 ' + code.length + '자' + (warnLen ? ' · <span style="color:#9a3626">조금 촘촘해요. 잘 안 읽히면 조각 복사로!</span>' : '') + '</div></div>';
      }
      html += '<p style="font-size:12px;color:var(--muted);margin-top:6px">QR이 안 읽히면 아래 <b>조각</b>을 복사해 선생님께 보여 주세요.</p>' +
        '<textarea class="code-box" id="qrCodeBox" readonly rows="3">' + esc(code) + '</textarea>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn ghost" data-mact="copy-code">📋 조각 복사</button>' +
        '<button type="button" class="btn ghost" data-mact="copy-link">🔗 링크 복사</button>' +
        '<button type="button" class="btn primary" data-mact="close">닫기</button></div>';
      CB.openModal(html, true);
      var box = $('qrCodeBox');
      if (box) box._link = url;
      w.exported = true; CB.save();
      if (CB.ui.view === 'gallery') CB.renderGallery();
    }).catch(function (err) {
      CB.toast('내보내기 실패: ' + err.message);
    });
  };

  /* ---------- 모으기 ---------- */
  function parsePaste(text) {
    var parts = String(text || '').split(/[\s]+/).filter(Boolean);
    // 링크(#add=...) 조각이 공백 없이 들어있는 경우
    var codes = [];
    parts.forEach(function (p) {
      if (p.indexOf('#add=') >= 0) {
        var idx = p.indexOf('#add=');
        codes.push(p.slice(idx + 5));
      } else if (/^H[1z]/.test(p)) codes.push(p);
    });
    if (!codes.length && text.trim().indexOf('#add=') >= 0) {
      var i = text.indexOf('#add=');
      var rest = text.slice(i + 5);
      var m = rest.match(/^[A-Za-z0-9\-_]+/);
      if (m) codes.push(m[0]);
    }
    return codes;
  }

  CB.importCodes = function (codes, opts) {
    opts = opts || {};
    var results = [];
    var chain = Promise.resolve();
    codes.forEach(function (code) {
      chain = chain.then(function () {
        return CB.decodeWorkCode(code).then(function (data) {
          var dup = state.works.find(function (x) {
            return String(x.authorNo) === String(data.authorNo) && (x.title || '') === (data.title || '') && (x.body || '').trim() === (data.body || '').trim();
          });
          if (dup) { results.push({ ok: false, dup: true, title: data.title, authorNo: data.authorNo }); return; }
          var w = normalizeWork(Object.assign({ id: uid('w'), createdAt: nowISO(), updatedAt: nowISO(), exported: true, hidden: false, sticker: '', collectedAt: nowISO(), review: 'pending', selected: false }, data));
          state.works.push(w);
          results.push({ ok: true, title: w.title, authorNo: w.authorNo, authorName: w.authorName });
        }).catch(function (err) {
          results.push({ ok: false, error: err.message || '조각을 읽지 못했어요' });
        });
      });
    });
    return chain.then(function () {
      CB.save();
      CB.renderGallery(); updateCounts(); CB.renderCollect();
      if (CB.renderBookRelated) CB.renderBookRelated();
      return results;
    });
  };

  function importPaste() {
    var text = ($('inpPaste') || {}).value || '';
    var codes = parsePaste(text);
    var log = $('importLog');
    if (!codes.length) { CB.toast('불러올 조각을 찾지 못했어요. 학생 화면의 조각을 그대로 붙여넣어 주세요.'); return; }
    CB.importCodes(codes).then(function (results) {
      var okN = 0, dupN = 0, errN = 0;
      var html = results.map(function (r) {
        if (r.ok) { okN++; return '<div>✅ <b>' + esc(r.authorNo || r.authorName || '') + (r.authorNo ? '번 ' : '') + esc(r.authorName || '') + '</b> — 「' + esc(r.title || '제목 없음') + '」을 불러왔어요</div>'; }
        if (r.dup) { dupN++; return '<div>🔁 이미 있는 작품이에요 — ' + esc(r.authorNo || '') + (r.authorNo ? '번 ' : '') + '「' + esc(r.title || '') + '」 (중복) </div>'; }
        errN++; return '<div style="color:#9a3626">⚠️ ' + esc(r.error || '읽지 못함') + '</div>';
      }).join('');
      if (log) log.innerHTML = html + (log.innerHTML ? '<hr style="border:0;border-top:1px dashed var(--line);margin:8px 0">' + log.innerHTML : '');
      $('inpPaste').value = '';
      CB.toast(okN ? okN + '편을 불러왔어요' + (dupN ? ' (중복 ' + dupN + ')' : '') : (dupN ? '이미 불러온 작품이에요 (중복)' : '불러오지 못했어요'));
    });
  }

  function renderCollect() {
    var grid = $('rollGrid');
    if (!grid) return;
    var from = clamp(parseInt(state.collect.from, 10) || 1, 1, 99);
    var to = clamp(parseInt(state.collect.to, 10) || 28, from, 99);
    var counts = {};
    state.works.forEach(function (w) {
      var n = parseInt(w.authorNo, 10);
      if (!isNaN(n)) counts[n] = (counts[n] || 0) + 1;
    });
    var html = '', got = 0, dupN = 0;
    for (var n = from; n <= to; n++) {
      var c = counts[n] || 0;
      var cls = 'roll-cell' + (c > 0 ? ' got' : '') + (c > 1 ? ' dup' : '');
      if (c > 0) got++;
      if (c > 1) dupN++;
      html += '<div class="' + cls + '" title="' + n + '번' + (c ? ' · ' + c + '편' : ' · 아직 안 모임') + '">' + n + (c > 1 ? '<small style="position:absolute;top:1px;right:3px;font-size:9px">+' + (c - 1) + '</small>' : '') + '</div>';
    }
    grid.innerHTML = html;
    var missing = [];
    for (var m = from; m <= to; m++) if (!counts[m]) missing.push(m);
    var stats = $('rollStats');
    if (stats) {
      stats.innerHTML = '<span>모인 번호 <b>' + got + '</b> / ' + (to - from + 1) + '</span>' +
        '<span>아직 안 모인 번호 <b>' + missing.length + '</b>개' + (missing.length ? ' (' + missing.slice(0, 14).join(', ') + (missing.length > 14 ? '…' : '') + ')' : ' — 모두 모였어요! 🎉') + '</span>' +
        (dupN ? '<span>같은 번호 여러 편 <b>' + dupN + '</b>명</span>' : '') +
        '<span>작품 총 <b>' + state.works.length + '</b>편</span>';
    }
    if ($('inpRollFrom')) $('inpRollFrom').value = from;
    if ($('inpRollTo')) $('inpRollTo').value = to;
    renderSummaryBar();
    renderReviewList();
    if (CB.renderShareUI) CB.renderShareUI();
  }
  CB.renderCollect = renderCollect;

  /* ---------- 교사 검수 목록 · 요약 바 (v2) ---------- */
  var RV_LABEL = { pending: '미검수', ok: '확인 완료', fix: '보완 필요', hide: '숨김' };
  var RV_ICON = { pending: '•', ok: '✓', fix: '✎', hide: '🙈' };
  CB.RV_LABEL = RV_LABEL;

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  CB.fmtDateTime = fmtDateTime;

  function rollRange() {
    var from = clamp(parseInt(state.collect.from, 10) || 1, 1, 99);
    var to = clamp(parseInt(state.collect.to, 10) || 28, from, 99);
    return { from: from, to: to };
  }
  CB.rollRange = rollRange;

  function reviewStats() {
    var r = rollRange();
    var s = { total: state.works.length, ok: 0, fix: 0, pending: 0, hide: 0, missing: 0, rollSize: r.to - r.from + 1, missingList: [], gotNumbers: 0 };
    var present = {};
    state.works.forEach(function (w) {
      var st = w.hidden ? 'hide' : (w.review || 'pending');
      if (st === 'hide') s.hide++; else if (st === 'fix') s.fix++; else if (st === 'ok') s.ok++; else s.pending++;
      var n = parseInt(w.authorNo, 10);
      if (!isNaN(n) && n >= r.from && n <= r.to && st !== 'hide') present[n] = true;
    });
    for (var n = r.from; n <= r.to; n++) if (!present[n]) { s.missing++; s.missingList.push(n); }
    s.gotNumbers = Object.keys(present).length;
    return s;
  }
  CB.reviewStats = reviewStats;

  function sortedForReview(list) {
    return list.slice().sort(function (a, b) {
      var na = parseInt(a.authorNo, 10), nb = parseInt(b.authorNo, 10);
      if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
      if (isNaN(na) !== isNaN(nb)) return isNaN(na) ? 1 : -1;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
  }

  function renderSummaryBar() {
    var box = $('reviewSummary');
    if (!box) return;
    var s = reviewStats();
    box.innerHTML =
      (CB.syncBarHTML ? CB.syncBarHTML() : '') +
      '<div class="rs-stats">' +
        '<div class="rs-stat"><b>' + s.total + '</b><span>전체 작품</span></div>' +
        '<div class="rs-stat ok"><b>' + s.ok + '</b><span>확인 완료</span></div>' +
        '<div class="rs-stat fix"><b>' + s.fix + '</b><span>보완 필요</span></div>' +
        '<div class="rs-stat"><b>' + s.pending + '</b><span>미검수</span></div>' +
        '<div class="rs-stat miss"><b>' + s.missing + '</b><span>미제출 번호</span></div>' +
      '</div>' +
      '<div class="rs-actions">' +
        '<button type="button" class="btn rs-big" data-cact="pdf-ok">📄 선택·확인 완료 작품만 문집 PDF로 받기 <small>(' + s.ok + '편)</small></button>' +
        '<button type="button" class="btn ghost" data-cact="pdf-all">📄 전체 문집 PDF</button>' +
        '<button type="button" class="btn ghost small" data-cact="all-ok" title="숨김을 뺀 모든 작품을 확인 완료로">✅ 모두 확인 완료로</button>' +
      '</div>';
  }
  CB.renderSummaryBar = renderSummaryBar;

  function renderReviewList() {
    var list = $('reviewList');
    if (!list) return;
    var s = reviewStats();
    var filter = CB.ui.rvFilter || 'all';
    var chips = $('rvFilters');
    if (chips) {
      var defs = [['all', '전체', s.total], ['ok', '✓ 확인 완료', s.ok], ['fix', '✎ 보완 필요', s.fix], ['pending', '미검수', s.pending], ['hide', '🙈 숨김', s.hide]];
      chips.innerHTML = defs.map(function (d) {
        return '<button type="button" class="chip' + (filter === d[0] ? ' active' : '') + '" data-rvfilter="' + d[0] + '">' + d[1] + ' ' + d[2] + '</button>';
      }).join('');
    }
    var note = $('rvNote');
    if (note) note.textContent = '전체 ' + s.total + '편 · 확인 완료 ' + s.ok + '편 · 미제출 ' + s.missing + '명';
    var items = sortedForReview(state.works.filter(function (w) {
      if (filter === 'all') return true;
      return (w.hidden ? 'hide' : (w.review || 'pending')) === filter;
    }));
    if (!items.length) {
      list.innerHTML = '<div class="empty-state">' + (state.works.length ? '이 상태의 작품이 없어요.' : '아직 받은 작품이 없어요. 위의 📲 학생 공유 QR로 학생들을 글쓰기 화면에 초대하고, 모인 조각·QR을 아래에서 불러오세요.') + '</div>';
      return;
    }
    list.innerHTML = items.map(function (w) {
      var st = w.hidden ? 'hide' : (w.review || 'pending');
      var g = Art.GENRE_BY_ID[w.genre] || Art.GENRES[0];
      var th = Art.THEME_BY_ID[w.theme] || Art.THEMES[0];
      var author = [w.authorNo ? '<b>' + esc(w.authorNo) + '번</b>' : '', esc(w.authorName || '')].filter(Boolean).join(' ') || '작성자 없음';
      var when = fmtDateTime(w.collectedAt || w.createdAt);
      var len = (w.body || '').replace(/\s/g, '').length;
      var excerpt = (w.body || '').replace(/\s+/g, ' ').trim();
      return '<div class="rv-item is-' + st + (w.selected ? ' is-sel' : '') + '" data-id="' + w.id + '">' +
        '<label class="rv-check" title="문집에 포함(확인 완료)"><input type="checkbox" data-ract="sel"' + (w.selected ? ' checked' : '') + (st === 'hide' ? ' disabled' : '') + ' aria-label="문집에 포함"></label>' +
        '<img class="rv-thumb" src="' + CB.getArtURL(w) + '" alt="" loading="lazy">' +
        '<div class="rv-main">' +
          '<div class="rv-top"><b class="rv-title">' + esc(w.title || '제목 없는 글') + '</b><span class="rv-badge ' + st + '">' + RV_ICON[st] + ' ' + RV_LABEL[st] + '</span>' +
            (w.submittedAt ? '<span class="rv-badge sub" title="제출함으로 받은 작품">📤 제출함' + ((w.submitCount || 0) > 1 ? ' · ' + w.submitCount + '회' : '') + '</span>' : '') + '</div>' +
          '<div class="rv-meta">' + author + '<span class="rv-dot">·</span>' + g.emoji + ' ' + esc(g.name) + '<span class="rv-dot">·</span>' + len + '자 <small>(공백 제외)</small><span class="rv-dot">·</span>' + esc(th.emoji + ' ' + th.name) + (when ? '<span class="rv-dot">·</span>' + esc(when) + (w.collectedAt ? ' 수집' : ' 작성') : '') + '</div>' +
          '<div class="rv-excerpt">' + esc(excerpt) + '</div>' +
        '</div>' +
        '<div class="rv-acts">' +
          '<div class="rv-toggle" role="group" aria-label="검수 상태">' +
            '<button type="button" data-ract="rv" data-rv="ok" class="' + (st === 'ok' ? 'on-ok' : '') + '">✓ 확인 완료</button>' +
            '<button type="button" data-ract="rv" data-rv="fix" class="' + (st === 'fix' ? 'on-fix' : '') + '">✎ 보완 필요</button>' +
            '<button type="button" data-ract="rv" data-rv="hide" class="' + (st === 'hide' ? 'on-hide' : '') + '">🙈 숨김</button>' +
          '</div>' +
          '<div class="rv-mini">' +
            '<button type="button" class="icon-btn" data-ract="edit" title="에디터에서 내용·오타 고치기">✏️ 내용·오타 수정</button>' +
            '<button type="button" class="icon-btn danger" data-ract="del" title="이 작품 삭제">🗑 삭제</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }
  CB.renderReviewList = renderReviewList;

  function refreshAfterReview() {
    CB.save();
    CB.renderGallery();
    updateCounts();
    CB.renderCollect();
    if (CB.renderBookRelated) CB.renderBookRelated();
  }

  function onReviewClick(e) {
    var chip = e.target.closest('[data-rvfilter]');
    if (chip) { CB.ui.rvFilter = chip.getAttribute('data-rvfilter'); renderReviewList(); return; }
    var btn = e.target.closest('[data-ract]');
    if (!btn || btn.tagName === 'INPUT') return;
    var item = btn.closest('.rv-item');
    if (!item) return;
    var id = item.getAttribute('data-id');
    var w = state.works.find(function (x) { return x.id === id; });
    if (!w) return;
    var act = btn.getAttribute('data-ract');
    if (act === 'rv') {
      var st = btn.getAttribute('data-rv');
      CB.setReview(w, st);
      refreshAfterReview();
      CB.toast(st === 'ok' ? '✓ 확인 완료 — 문집에 포함돼요' : st === 'fix' ? '✎ 보완 필요 — 문집에서 잠시 빠졌어요' : '🙈 숨김 — 문집에서 빠졌어요');
      return;
    }
    if (act === 'edit') {
      CB.loadWorkIntoEditor(id);
      CB.toast('에디터에서 고친 뒤 ✓ 저장을 누르면 돼요');
      return;
    }
    if (act === 'del') {
      CB.openModal('<h3>이 작품을 지울까요?</h3><p><b>' + esc(w.title || '제목 없는 글') + '</b> — ' + esc(w.authorNo ? w.authorNo + '번 ' : '') + esc(w.authorName || '') + '</p><p>지운 작품은 되돌릴 수 없어요.</p>' +
        '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="cancel">취소</button><button type="button" class="btn accent" data-mact="rv-del" data-id="' + id + '">지우기</button></div>');
      return;
    }
  }

  function onReviewChange(e) {
    var cb = e.target.closest('input[data-ract="sel"]');
    if (!cb) return;
    var item = cb.closest('.rv-item');
    if (!item) return;
    var w = state.works.find(function (x) { return x.id === item.getAttribute('data-id'); });
    if (!w) return;
    if (cb.checked) CB.setReview(w, 'ok');
    else if ((w.review || 'pending') === 'ok') CB.setReview(w, 'pending');
    refreshAfterReview();
  }

  function onSummaryClick(e) {
    var btn = e.target.closest('[data-cact]');
    if (!btn) return;
    var act = btn.getAttribute('data-cact');
    if (act === 'sync') { if (CB.syncInbox) CB.syncInbox(); return; }
    if (act === 'pdf-ok') { if (CB.exportPDF) CB.exportPDF({ scope: 'ok' }); return; }
    if (act === 'pdf-all') { if (CB.exportPDF) CB.exportPDF({ scope: 'all' }); return; }
    if (act === 'all-ok') {
      var vis = state.works.filter(function (w) { return !w.hidden && w.review !== 'hide'; });
      if (!vis.length) { CB.toast('확인 완료로 바꿀 작품이 없어요'); return; }
      CB.openModal('<h3>모두 확인 완료로 바꿀까요?</h3><p>숨김을 뺀 <b>' + vis.length + '편</b>을 모두 <b>확인 완료(문집 포함)</b>로 바꿔요.<br>친구를 특정하는 내용이나 사생활이 없는지 먼저 눈으로 확인했나요?</p>' +
        '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="cancel">취소</button><button type="button" class="btn accent" data-mact="all-ok-go">모두 확인 완료</button></div>');
      return;
    }
  }

  CB.mergeWorks = function (list) {
    var added = 0, dup = 0;
    (list || []).forEach(function (raw) {
      var w = normalizeWork(raw);
      var dupW = state.works.find(function (x) {
        return (raw && raw.id && x.id === raw.id) || (String(x.authorNo || '') === String(w.authorNo || '') && (x.title || '') === (w.title || '') && (x.body || '').trim() === (w.body || '').trim());
      });
      if (dupW) { dup++; return; }
      if (!w.collectedAt) w.collectedAt = nowISO();
      state.works.push(w); added++;
    });
    return { added: added, dup: dup };
  };

  /* ---------- 페이지 카드 이미지 ---------- */
  function wrapText(ctx, text, maxWidth) {
    var lines = [];
    text.split('\n').forEach(function (para) {
      if (!para) { lines.push(''); return; }
      var words = para.split(' ');
      var cur = '';
      words.forEach(function (word) {
        var test = cur ? cur + ' ' + word : word;
        if (ctx.measureText(test).width <= maxWidth) { cur = test; }
        else {
          if (cur) lines.push(cur);
          // 단어 하나가 너무 길면 글자 단위로
          if (ctx.measureText(word).width > maxWidth) {
            var chunk = '';
            for (var i = 0; i < word.length; i++) {
              if (ctx.measureText(chunk + word[i]).width > maxWidth) { lines.push(chunk); chunk = word[i]; }
              else chunk += word[i];
            }
            cur = chunk;
          } else cur = word;
        }
      });
      if (cur) lines.push(cur);
    });
    return lines;
  }

  CB.saveCardImage = function () {
    if (!draft) return;
    var v = pageVars(draft);
    var font = v.font;
    var W = 1080, H = 1440;
    CB.toast('페이지 이미지를 만들고 있어요…');
    var fontSpecs = [font.weight + ' 34px ' + font.css, font.weight + ' 62px ' + v.titleFont, '400 30px ' + font.css];
    Promise.all(fontSpecs.map(function (s) { return document.fonts.load(s, '가나다ABC').catch(function () { }); })).then(function () {
      return CB.loadImage(CB.getArtURL(draft));
    }).then(function (img) {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var ctx = c.getContext('2d');
      ctx.fillStyle = v.paper; ctx.fillRect(0, 0, W, H);
      // 삽화 (상단 3:2)
      var artH = 720;
      var sc = Math.max(W / img.width, artH / img.height);
      var dw = img.width * sc, dh = img.height * sc;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, artH); ctx.clip();
      ctx.drawImage(img, (W - dw) / 2, (artH - dh) / 2, dw, dh);
      // 아래로 종이색 페이드
      var fade = ctx.createLinearGradient(0, artH - 220, 0, artH);
      fade.addColorStop(0, U.rgba(v.paper, 0)); fade.addColorStop(1, v.paper);
      ctx.fillStyle = fade; ctx.fillRect(0, artH - 220, W, 220);
      ctx.restore();
      // 글
      var pad = 86, y = artH + 30;
      ctx.fillStyle = v.accent; ctx.font = '700 22px "Gowun Dodum", sans-serif'; ctx.textBaseline = 'top';
      var genre = (Art.GENRE_BY_ID[draft.genre] || {}).name || '글';
      ctx.fillText('─  ' + genre.toUpperCase(), pad, y); y += 50;
      ctx.fillStyle = v.ink; ctx.font = font.weight + ' 62px ' + v.titleFont;
      var titleText = (draft.title || '제목 없는 글').trim();
      var tSize = 62, titleLines = wrapText(ctx, titleText, W - pad * 2);
      while (titleLines.length > 2 && tSize > 38) { tSize -= 6; ctx.font = font.weight + ' ' + tSize + 'px ' + v.titleFont; titleLines = wrapText(ctx, titleText, W - pad * 2); }
      var tLH = Math.round(tSize * 1.32);
      titleLines.slice(0, 3).forEach(function (line) { ctx.fillText(line, pad, y); y += tLH; });
      y += 26;
      // 본문: 남은 공간에 다 들어가도록 글자 크기를 줄여 가며 맞춤
      var bodyText = (draft.body || '').trim();
      var avail = H - y - 150;
      var bSize = 34, bLH = 52, bodyLines = [];
      do {
        bSize -= 2; bLH = Math.round(bSize * 1.56);
        ctx.font = '400 ' + bSize + 'px ' + font.css;
        bodyLines = wrapText(ctx, bodyText, W - pad * 2);
      } while (bodyLines.length * bLH > avail && bSize > 20);
      ctx.fillStyle = v.ink; ctx.font = '400 ' + bSize + 'px ' + font.css;
      bodyLines.forEach(function (line) { ctx.fillText(line, pad, y); y += bLH; });
      // 작성자
      var at = authorText(draft);
      if (at) {
        ctx.textAlign = 'right';
        ctx.font = '400 40px "Nanum Pen Script", cursive';
        ctx.fillStyle = v.ink; ctx.globalAlpha = 0.8;
        ctx.fillText(at, W - pad, H - 92);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
      // 하단 브랜드
      ctx.fillStyle = v.accent; ctx.globalAlpha = 0.55;
      ctx.fillRect(pad, H - 68, 42, 2);
      ctx.globalAlpha = 0.55; ctx.font = '400 18px "Gowun Dodum", sans-serif';
      ctx.fillText('한 글 한 페이지 · 우리 반 문집 공방', pad, H - 54);
      ctx.globalAlpha = 1;
      var name = (draft.title || '작품').replace(/[\\/:*?"<>|]/g, '').slice(0, 20);
      CB.downloadDataURL(name + '-페이지.jpg', c.toDataURL('image/jpeg', 0.92));
      CB.toast('페이지 이미지를 저장했어요 🖼');
    }).catch(function (err) { CB.toast('이미지를 만들지 못했어요: ' + (err && err.message ? err.message : '')); });
  };

  /* ---------- 뷰 전환 ---------- */
  CB.switchView = function (view) {
    if (CB.ui.student && (view === 'book' || view === 'collect')) view = 'write';
    CB.ui.view = view;
    document.querySelectorAll('.view').forEach(function (s) { s.classList.toggle('active', s.id === 'view-' + view); });
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === view); });
    if (view === 'gallery') CB.renderGallery();
    if (view === 'book') { if (CB.renderBookRelated) CB.renderBookRelated(); if (CB.maybeBackupReminder) CB.maybeBackupReminder(); }
    if (view === 'collect') CB.renderCollect();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------- 이벤트 연결 ---------- */
  function wire() {
    // v4: 학생 페이지에는 교사용 요소가 아예 없으므로, 없는 요소는 조용히 건너뛰어요.
    function on(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }

    // 탭
    on('tabs', 'click', function (e) {
      var b = e.target.closest('button[data-view]');
      if (b) CB.switchView(b.getAttribute('data-view'));
    });

    // 장르 선택
    on('genrePicker', 'click', function (e) {
      var b = e.target.closest('[data-genre]');
      if (!b) return;
      draft.genre = b.getAttribute('data-genre');
      fillFormFromDraft();
      runAnalyze();
      CB.saveDraftSoon();
    });

    // 입력
    var inp = function (id) { return $(id); };
    ['inpTitle', 'inpNo', 'inpName', 'inpBody'].forEach(function (id) {
      var el = inp(id);
      if (!el) return;
      el.addEventListener('input', function () {
        readFormToDraft();
        if (id === 'inpNo') { var digits = el.value.replace(/[^0-9]/g, ''); if (digits !== el.value) el.value = digits; draft.authorNo = digits; }
        refreshPreview();
        scheduleAnalyze();
        CB.saveDraftSoon();
        if (CB.renderSubmitStatus) CB.renderSubmitStatus();
      });
    });

    on('btnIdea', 'click', function () { openIdeaBox(false); });
    on('ideaBox', 'click', onIdeaBoxClick);

    on('btnNew', 'click', function () {
      if ((draft.body || '').trim() && !CB.ui.editingId) {
        CB.openModal('<h3>새 글을 시작할까요?</h3><p>지금 쓰던 글은 아직 저장하지 않았어요. 새 글을 시작하면 이 화면의 초안이 사라져요.</p>' +
          '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button><button type="button" class="btn accent" data-mact="new-draft">새 글 시작</button></div>');
      } else CB.newDraft();
    });
    on('btnSave', 'click', function () { CB.saveWork(); });
    on('btnSubmit', 'click', function () { if (CB.submitWork) CB.submitWork(); });
    on('btnQR', 'click', function () { CB.openQRModal(); });
    on('btnCardImg', 'click', function () { CB.saveCardImage(); });

    // 분위기 후보
    on('moodCandidates', 'click', function (e) {
      var b = e.target.closest('.mood-chip');
      if (!b) return;
      draft.theme = b.getAttribute('data-theme');
      draft.manualTheme = true;
      var th = Art.THEME_BY_ID[draft.theme];
      if (!draft.styleTouched) draft.style = th.defaultStyle;
      if (!draft.subjectTouched) draft.subject = Art.detectSubject((draft.title || '') + ' ' + (draft.body || ''), draft.theme);
      renderMoodCandidates();
      rerenderArtNow();
      CB.saveDraftSoon();
    });

    // 스튜디오
    ['ctlMood', 'ctlStyle', 'ctlSubject', 'ctlPalette', 'ctlFont', 'ctlAlign', 'ctlLayout'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('click', onStudioClick);
    });
    on('inpImage', 'change', onImagePick);
    on('btnClearImage', 'click', function () { draft.image = null; rerenderArtNow(); CB.saveDraftSoon(); CB.toast('내 그림을 뺐어요'); });
    on('btnReroll', 'click', function () { draft.seed = (Math.random() * 1e9) >>> 0; rerenderArtNow(); CB.saveDraftSoon(); });

    // 작품 모음
    on('galleryGrid', 'click', onGalleryClick);
    on('filterChips', 'click', function (e) {
      var chip = e.target.closest('[data-filter]');
      if (!chip) return;
      CB.ui.filter = chip.getAttribute('data-filter');
      CB.renderGallery();
    });
    on('inpSearch', 'input', function (e) { CB.ui.search = e.target.value; CB.renderGallery(); });
    on('btnRestoreSamples', 'click', function () {
      var added = 0;
      SAMPLE_WORKS.forEach(function (s) {
        if (!state.works.some(function (w) { return w.id === s.id; })) { state.works.push(JSON.parse(JSON.stringify(s))); added++; }
      });
      CB.save(); CB.renderGallery(); updateCounts(); if (CB.renderBookRelated) CB.renderBookRelated();
      CB.toast(added ? '예시 작품 ' + added + '편을 되돌렸어요' : '예시 작품은 이미 모두 있어요');
    });
    on('btnClearAll', 'click', function () {
      CB.openModal('<h3>작품을 모두 지울까요?</h3><p>지금 있는 <b>' + state.works.length + '편</b>의 작품이 이 기기에서 모두 사라져요. 되돌릴 수 없어요.</p><p>먼저 <b>문집 만들기 → JSON 백업</b>을 받아 두는 것을 권해요.</p>' +
        '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button><button type="button" class="btn accent" data-mact="clear-all">전체 지우기</button></div>');
    });

    // 모으기
    on('btnImportPaste', 'click', importPaste);
    on('btnApplyRoll', 'click', function () {
      var f = parseInt($('inpRollFrom').value, 10) || 1, t = parseInt($('inpRollTo').value, 10) || 28;
      if (t < f) { var tmp = f; f = t; t = tmp; }
      state.collect = { from: clamp(f, 1, 99), to: clamp(t, 1, 99) };
      CB.save(); CB.renderCollect(); CB.toast('번호 범위를 ' + state.collect.from + '~' + state.collect.to + '번으로 정했어요');
    });
    on('btnBackupJson2', 'click', function () { if (CB.backupJSON) CB.backupJSON(); });
    on('btnGoBook', 'click', function () { CB.switchView('book'); });

    // v2: 검수 목록 · 요약 바 · JSON 합치기
    on('reviewList', 'click', onReviewClick);
    on('reviewList', 'change', onReviewChange);
    on('rvFilters', 'click', onReviewClick);
    on('reviewSummary', 'click', onSummaryClick);
    on('reviewSummary', 'change', function (e) {
      if (e.target && e.target.id === 'chkAutoRefresh') {
        if (!state.submit) state.submit = defaultSubmit();
        state.submit.autoRefresh = !!e.target.checked;
        CB.save();
        if (CB.onAutoRefreshChange) CB.onAutoRefreshChange(state.submit.autoRefresh);
      }
    });
    on('btnMergeJson', 'click', function () { $('inpMergeJson').click(); });
    on('inpMergeJson', 'change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var data;
        try { data = JSON.parse(String(r.result)); } catch (err) { CB.toast('JSON 파일을 읽지 못했어요'); return; }
        if (!data || !Array.isArray(data.works)) { CB.toast('우리 반 문집 백업 파일이 아니에요'); return; }
        var res = CB.mergeWorks(data.works);
        CB.save(); CB.renderGallery(); updateCounts(); CB.renderCollect();
        if (CB.renderBookRelated) CB.renderBookRelated();
        CB.toast(res.added ? res.added + '편을 합쳤어요' + (res.dup ? ' (이미 있던 ' + res.dup + '편은 건너뜀)' : '') : '새로 합칠 작품이 없어요 (이미 있는 작품 ' + res.dup + '편)');
      };
      r.readAsText(f);
      e.target.value = '';
    });

    // 모달 클릭 위임
    $('modal').addEventListener('click', function (e) {
      if (e.target === $('modal')) { CB.closeModal(); return; }
      var btn = e.target.closest('[data-mact]');
      if (!btn) return;
      var act = btn.getAttribute('data-mact');
      if (act === 'close' || act === 'cancel') { CB.closeModal(); return; }
      if (act === 'new-draft') { CB.closeModal(); CB.newDraft(); return; }
      if (act === 'clear-all') {
        state.works.forEach(function (w) { if (CB.noteDeletedWork) CB.noteDeletedWork(w); });
        state.works = []; CB.ui.editingId = null; CB.save(); CB.renderGallery(); updateCounts();
        if (CB.renderBookRelated) CB.renderBookRelated();
        CB.closeModal(); CB.toast('모든 작품을 지웠어요. ✍️ 새 글을 써 보세요');
        return;
      }
      if (act === 'del') {
        var id = btn.getAttribute('data-id');
        var delW = state.works.find(function (w) { return w.id === id; });
        if (delW && CB.noteDeletedWork) CB.noteDeletedWork(delW);
        state.works = state.works.filter(function (w) { return w.id !== id; });
        if (CB.ui.editingId === id) CB.ui.editingId = null;
        CB.save(); CB.renderGallery(); updateCounts(); if (CB.renderBookRelated) CB.renderBookRelated(); CB.renderCollect();
        CB.closeModal(); CB.toast('작품을 지웠어요');
        return;
      }
      if (act === 'rv-del') {
        var rid = btn.getAttribute('data-id');
        var rdelW = state.works.find(function (w) { return w.id === rid; });
        if (rdelW && CB.noteDeletedWork) CB.noteDeletedWork(rdelW);
        state.works = state.works.filter(function (w) { return w.id !== rid; });
        if (CB.ui.editingId === rid) CB.ui.editingId = null;
        CB.save(); CB.renderGallery(); updateCounts(); CB.renderCollect(); if (CB.renderBookRelated) CB.renderBookRelated();
        CB.closeModal(); CB.toast('작품을 지웠어요');
        return;
      }
      if (act === 'all-ok-go') {
        var okN = 0;
        state.works.forEach(function (w) { if (!w.hidden && w.review !== 'hide') { CB.setReview(w, 'ok'); okN++; } });
        refreshAfterReview();
        CB.closeModal(); CB.toast(okN + '편을 모두 확인 완료로 바꿨어요');
        return;
      }
      if (act === 'copy-code') {
        var box = $('qrCodeBox');
        CB.copyText(box.value).then(function (ok) { CB.toast(ok ? '조각을 복사했어요. 선생님께 보여 주세요' : '복사가 안 됐어요. 길게 눌러 직접 복사해 주세요'); });
        return;
      }
      if (act === 'copy-link') {
        var b2 = $('qrCodeBox');
        CB.copyText(b2._link || '').then(function (ok) { CB.toast(ok ? '링크를 복사했어요' : '복사가 안 됐어요'); });
        return;
      }
      if (CB.onModalAct) CB.onModalAct(act, btn);
    });

    // 키보드 (리더 열림 상태는 book.js 에서 처리)
    document.addEventListener('keydown', function (e) {
      if (CB.onKeyDown) CB.onKeyDown(e);
    });

    // 해시(#add=...) 자동 불러오기 + 이미 열린 탭에서 QR 링크로 들어올 때
    function checkHashImport() {
      if (!location.hash || location.hash.indexOf('#add=') < 0) return;
      var code = location.hash.slice(location.hash.indexOf('#add=') + 5);
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
      CB.importCodes([code]).then(function (results) {
        var r = results[0] || {};
        if (r.ok) {
          CB.toast('📥 ' + (r.authorNo ? r.authorNo + '번 ' : '') + (r.authorName || '') + ' 작품 「' + r.title + '」을 불러왔어요', 3600);
          CB.switchView(CB.ui.student ? 'gallery' : 'collect');
        } else if (r.dup) CB.toast('이미 불러온 작품이에요 (중복)');
        else CB.toast('조각을 불러오지 못했어요');
      });
    }
    window.addEventListener('hashchange', checkHashImport);
    checkHashImport();
  }

  /* ---------- 초기화 ---------- */
  CB.init = function () {
    readModeParams();
    CB.load();
    wire();

    // 초안 복구 또는 새 초안
    var savedDraft = CB.loadDraftFromStorage();
    if (savedDraft && (savedDraft.title || savedDraft.body || savedDraft.authorNo || savedDraft.authorName)) {
      draft = savedDraft;
      CB.draft = draft;
      CB.ui.editingId = savedDraft.editingId || null;
      if (CB.ui.editingId && !state.works.some(function (w) { return w.id === CB.ui.editingId; })) CB.ui.editingId = null;
    } else {
      draft = blankDraft();
      CB.draft = draft;
    }
    fillFormFromDraft();
    if ((draft.title || '').trim() || (draft.body || '').trim()) {
      draft.candidates = Art.analyze(draft.body || '', draft.genre, draft.title || '');
    }
    renderMoodCandidates();
    renderStudio();
    refreshPreview();
    updateCounts();
    CB.renderGallery();
    CB.renderCollect();
    if (CB.initBook) CB.initBook();
    if (CB.initShare) CB.initShare();
    if (CB.applyStudentUI) CB.applyStudentUI();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', CB.init);
  else setTimeout(CB.init, 0);

})(typeof window !== 'undefined' ? window : this);
