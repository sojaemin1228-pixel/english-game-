/* ==========================================================================
   book.js — 문집 만들기 · 표지 · 책 보기(리더) · 인쇄/PDF · 백업 · 단일 HTML
   ========================================================================== */
(function (global) {
  'use strict';
  var Art = global.Art, CB = global.CB;
  var U = Art._u;
  var esc = CB.esc, clamp = CB.clamp, $id = function (id) { return document.getElementById(id); };
  var state = CB.state;

  var CHAPTER_DESC = {
    poem: '마음에 떠오른 문장들을 짧게 담았습니다.',
    quote: '한 줄 안에 생각을 꾹 눌러 담았습니다.',
    diary: '오늘의 하루를 솔직하게 기록했습니다.',
    essay: '이야기를 따라 천천히 걸어갑니다.'
  };
  var COVER_LAYOUTS = [
    { id: 'classic', name: '클래식' },
    { id: 'modern', name: '모던' },
    { id: 'art', name: '아트' },
    { id: 'minimal', name: '미니멀' }
  ];

  /* ---------- 문집 구성 ---------- */
  function workInBook(w, onlyOk) {
    if (w.hidden || w.review === 'hide') return false;
    if (onlyOk && w.review !== 'ok') return false;
    return !!((w.title || '').trim() || (w.body || '').trim());
  }
  CB.workInBook = workInBook;

  function chaptersForBook(opts) {
    var onlyOk = !!(opts && opts.scope === 'ok');
    var works = state.works.filter(function (w) { return workInBook(w, onlyOk); });
    var chapters = [];
    Art.GENRES.forEach(function (g) {
      var ws = works.filter(function (w) { return w.genre === g.id; });
      if (ws.length) chapters.push({ genre: g, works: ws });
    });
    return chapters;
  }
  CB.chaptersForBook = chaptersForBook;

  function splitBody(text, limit) {
    limit = limit || 620;
    var t = String(text || '').trim();
    if (t.length <= limit) return [t];
    var paras = t.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var pieces = [];
    paras.forEach(function (p) {
      if (p.length <= limit * 0.55) { pieces.push(p); return; }
      var sents = [], buf = '';
      for (var i = 0; i < p.length; i++) {
        buf += p[i];
        if (/[.!?…]/.test(p[i]) && (i + 1 >= p.length || /\s/.test(p[i + 1] || ' '))) {
          if (buf.trim()) sents.push(buf.trim());
          buf = '';
        }
      }
      if (buf.trim()) sents.push(buf.trim());
      sents.forEach(function (s) {
        while (s.length > limit) { pieces.push(s.slice(0, limit)); s = s.slice(limit); }
        if (s) pieces.push(s);
      });
    });
    var chunks = [], cur = '';
    pieces.forEach(function (piece) {
      if (!cur) { cur = piece; return; }
      if ((cur + '\n' + piece).length <= limit) cur = cur + '\n' + piece;
      else { chunks.push(cur); cur = piece; }
    });
    if (cur) chunks.push(cur);
    return chunks;
  }

  CB.buildBookPages = function (opts) {
    var b = state.book;
    var chapters = chaptersForBook(opts);
    var pages = [];
    pages.push({ type: 'cover' });
    pages.push({ type: 'titlepage' });
    var toc = { type: 'toc', chapters: [] };
    pages.push(toc);
    chapters.forEach(function (ch) {
      var chIndex = pages.length;
      pages.push({ type: 'chapter', genre: ch.genre, no: pages.filter(function (p) { return p.type === 'chapter'; }).length + 1 });
      var entries = [];
      ch.works.forEach(function (w) {
        var chunks = splitBody(w.body);
        chunks.forEach(function (txt, i) {
          pages.push({ type: 'work', work: w, part: i, parts: chunks.length, body: txt });
          if (i === 0) entries.push({ work: w, page: pages.length });
        });
      });
      toc.chapters.push({ genre: ch.genre, entries: entries, startPage: chIndex + 1 });
    });
    if ((b.note || '').trim()) pages.push({ type: 'note' });
    pages.push({ type: 'colophon' });
    pages.forEach(function (p, i) { p.index = i; });
    return pages;
  };

  function buildSpreads(pages) {
    var spreads = [[0]];
    for (var i = 1; i < pages.length; i += 2) {
      spreads.push(i + 1 < pages.length ? [i, i + 1] : [i]);
    }
    return spreads;
  }

  /* ---------- 표지 텍스트 ---------- */
  function coverTextHTML(prefix, book, worksN) {
    var meta = '';
    if (book.className) meta += '<span>' + esc(book.className) + '</span>';
    if (book.year) meta += '<span>' + esc(book.year) + '</span>';
    meta += '<span>' + worksN + '편의 글</span>';
    return '<div class="' + prefix + '-kicker">우리 반 문집</div>' +
      '<h2 class="' + prefix + '-title">' + esc(book.title || '우리 반 문집') + '</h2>' +
      (book.subtitle ? '<p class="' + prefix + '-sub">' + esc(book.subtitle) + '</p>' : '') +
      '<div class="' + prefix + '-rule"></div>' +
      '<div class="' + prefix + '-meta">' + meta + '</div>';
  }

  function coverArtCount(onlyOk) {
    return state.works.filter(function (w) { return workInBook(w, onlyOk); }).length;
  }

  /* ---------- 문집 표지 (편집 화면용) ---------- */
  function renderCover() {
    var el = $id('bookCover');
    if (!el) return;
    var b = state.book;
    var th = Art.THEME_BY_ID[b.coverTheme] || Art.THEMES[0];
    var lay = b.coverLayout || 'classic';
    var art = CB.getCoverArtURL(b);
    el.className = 'book-cover cv-' + lay;
    el.style.cssText = '--paper:' + th.pal.paper + ';--ink-page:' + th.pal.ink + ';--accent-page:' + th.pal.accent;
    var inner = '<div class="bc-art"><img src="' + art + '" alt=""></div>';
    if (lay === 'classic' || lay === 'art') inner += '<div class="bc-layer"></div>';
    inner += '<div class="bc-text">' + coverTextHTML('bc', b, coverArtCount()) + '</div>';
    el.innerHTML = inner;
  }

  function renderCoverOptions() {
    var box = $id('coverOptions');
    if (!box) return;
    box.innerHTML = COVER_LAYOUTS.map(function (c) {
      return '<button type="button" class="cover-opt' + (state.book.coverLayout === c.id ? ' active' : '') + '" data-cover="' + c.id + '">' +
        '<span class="co-prev cv-' + c.id + '"><i class="t"></i><i class="s"></i></span>' + esc(c.name) + '</button>';
    }).join('');
  }

  function renderPlan() {
    var list = $id('planList'), sum = $id('planSummary');
    if (!list) return;
    var pages = CB.buildBookPages();
    var chapters = [];
    pages.forEach(function (p) {
      if (p.type === 'chapter') chapters.push({ page: p, entries: [] });
      if (p.type === 'work' && p.part === 0) {
        if (chapters.length) chapters[chapters.length - 1].entries.push({ p: p, no: p.index + 1 });
      }
    });
    var html = '<div class="plan-item"><span class="pi-no">p.1</span><span class="pi-title">표지</span><span class="pi-tag">' + esc((COVER_LAYOUTS.find(function (c) { return c.id === state.book.coverLayout; }) || {}).name || '') + '</span></div>' +
      '<div class="plan-item"><span class="pi-no">p.2</span><span class="pi-title">속표지</span><span class="pi-tag">제목 쪽</span></div>' +
      '<div class="plan-item"><span class="pi-no">p.3</span><span class="pi-title">차례</span><span class="pi-tag">자동 목차</span></div>';
    chapters.forEach(function (ch) {
      html += '<div class="plan-item" style="background:rgba(180,86,47,.08)"><span class="pi-no">p.' + (ch.page.index + 1) + '</span><span class="pi-title">' + ch.page.genre.emoji + ' ' + ch.page.genre.name + ' — 간지</span><span class="pi-tag">' + ch.entries.length + '편</span></div>';
      ch.entries.forEach(function (en) {
        var w = en.p.work;
        html += '<div class="plan-item"><span class="pi-no">p.' + en.no + '</span><span class="pi-title">' + esc(w.title || '제목 없는 글') + '</span><span class="pi-tag">' + esc(CB.authorLabel(w)) + '</span></div>';
      });
    });
    pages.forEach(function (p, i) {
      if (p.type === 'note') html += '<div class="plan-item" style="background:rgba(180,86,47,.08)"><span class="pi-no">p.' + (i + 1) + '</span><span class="pi-title">작가의 말</span><span class="pi-tag">우리 반 소개</span></div>';
    });
    html += '<div class="plan-item"><span class="pi-no">p.' + pages.length + '</span><span class="pi-title">판권지</span><span class="pi-tag">마지막 쪽</span></div>';
    list.innerHTML = html;
    if (sum) sum.textContent = '작품 ' + chapters.reduce(function (a, c) { return a + c.entries.length; }, 0) + '편 · 전체 ' + pages.length + '쪽';
  }

  /* ---------- 문집 폼 ---------- */
  function renderBookForm() {
    var b = state.book;
    var map = { bkTitle: 'title', bkSubtitle: 'subtitle', bkClass: 'className', bkYear: 'year', bkNote: 'note', bkColophon: 'colophon' };
    Object.keys(map).forEach(function (id) {
      var el = $id(id);
      if (el && document.activeElement !== el) el.value = b[map[id]] || '';
    });
    var pub = $id('bkPublic');
    if (pub) pub.checked = !!b.publicMode;
    // 표지 무드/스타일 selects
    var selT = $id('bkCoverTheme');
    if (selT && !selT.options.length) {
      selT.innerHTML = Art.THEMES.map(function (t) { return '<option value="' + t.id + '">' + t.emoji + ' ' + esc(t.name) + '</option>'; }).join('');
    }
    if (selT) selT.value = b.coverTheme;
    var selS = $id('bkCoverStyle');
    if (selS && !selS.options.length) {
      selS.innerHTML = Art.STYLES.map(function (s) { return '<option value="' + s.id + '">' + s.emoji + ' ' + esc(s.name) + '</option>'; }).join('');
    }
    if (selS) selS.value = b.coverStyle;
    renderCoverOptions();
    // 페이지 크기
    var ps = $id('ctlPageSize');
    if (ps) ps.innerHTML = ['A4', 'A5'].map(function (s) {
      return '<button type="button" class="chip' + (b.pageSize === s ? ' active' : '') + '" data-pagesize="' + s + '">' + s + (s === 'A5' ? ' (작은 책)' : '') + '</button>';
    }).join('');
    // 작성자 표기
    var ad = $id('ctlAuthorDisplay');
    if (ad) ad.innerHTML = [{ id: 'number', name: '번호만 표시' }, { id: 'both', name: '번호 · 이름 표시' }].map(function (o) {
      return '<button type="button" class="chip' + (b.authorDisplay === o.id ? ' active' : '') + '" data-authdisp="' + o.id + '">' + o.name + '</button>';
    }).join('');
    // 검수 체크리스트
    var ck = $id('checklist');
    if (ck) ck.innerHTML = CB.CHECK_ITEMS.map(function (c) {
      return '<label><input type="checkbox" data-check="' + c.id + '"' + (state.checks[c.id] ? ' checked' : '') + '><span>' + esc(c.text) + '</span></label>';
    }).join('');
  }

  CB.renderBookRelated = function () {
    if (!$id('bookCover')) return;
    renderBookForm();
    renderCover();
    renderPlan();
  };

  /* ---------- 페이지 HTML (리더·인쇄·단일 HTML 공용) ---------- */
  function folioOf(p) { return (p.type === 'work' || p.type === 'toc' || p.type === 'note' || p.type === 'colophon') ? String(p.index + 1) : ''; }

  function readerCoverHTML(onlyOk) {
    var b = state.book;
    var lay = b.coverLayout || 'classic';
    var art = CB.getCoverArtURL(b);
    var n = coverArtCount(onlyOk);
    if (lay === 'classic') {
      return '<div class="bp-cover-art"><img src="' + art + '" alt=""></div>' +
        '<div style="position:absolute;inset:0;z-index:2;background:linear-gradient(180deg,rgba(20,12,6,.36),rgba(20,12,6,.16) 36%,rgba(20,12,6,.78) 100%)"></div>' +
        '<div class="bp-center" style="color:#fdf3e2;justify-content:flex-end;padding-bottom:12%">' + coverTextHTML('bp-cover', b, n) + '</div>';
    }
    if (lay === 'modern') {
      return '<div class="bp-cover-art" style="left:auto;right:0;width:48%"><img src="' + art + '" alt=""></div>' +
        '<div style="position:absolute;inset:0;z-index:2;background:linear-gradient(90deg,rgba(34,27,21,0) 44%,rgba(34,27,21,.45) 60%,rgba(34,27,21,.92) 100%)"></div>' +
        '<div class="bp-center" style="align-items:flex-start;text-align:left;width:76%;padding:10% 8% 10% 11%">' + coverTextHTML('bp-cover', b, n) + '</div>';
    }
    if (lay === 'art') {
      return '<div class="bp-cover-art" style="bottom:auto;height:63%"><img src="' + art + '" alt=""></div>' +
        '<div style="position:absolute;left:0;right:0;top:56%;height:14%;z-index:2;background:linear-gradient(180deg,rgba(255,255,255,0),var(--paper) 88%)"></div>' +
        '<div class="bp-center" style="justify-content:flex-start;padding-top:67%;align-items:flex-start;text-align:left;padding-left:13%">' + coverTextHTML('bp-cover', b, n) + '</div>';
    }
    // minimal
    return '<div class="bp-cover-art" style="left:14%;right:14%;top:29%;bottom:27%;box-shadow:0 0 0 5px #fffdf8,0 0 0 6px rgba(90,70,50,.22),0 14px 26px -16px rgba(40,25,10,.55)"><img src="' + art + '" alt=""></div>' +
      '<div class="bp-center" style="justify-content:center;padding-top:8%">' + coverTextHTML('bp-cover', b, n) + '</div>';
  }

  function readerPageHTML(p, sideClass, opts) {
    var onlyOk = !!(opts && opts.scope === 'ok');
    var b = state.book;
    var coverPal = (Art.THEME_BY_ID[b.coverTheme] || Art.THEMES[0]).pal;
    var cls = 'book-page type-' + p.type + ' ' + (sideClass || 'single');
    var vars, inner = '';
    var varBase = '--paper:' + coverPal.paper + ';--ink-page:' + coverPal.ink + ';--accent-page:' + coverPal.accent + ";--title-font:'Nanum Myeongjo',serif;--body-font:'Gowun Batang',serif";

    if (p.type === 'work') {
      var w = p.work;
      var pv = CB.pageVars(w);
      var tier = CB.sizeTier((w.body || '').length);
      var layout = w.layout || 'full', align = w.align || 'center';
      cls += ' layout-' + layout + ' align-' + align + ' tier-' + tier;
      vars = '--paper:' + pv.paper + ';--ink-page:' + pv.ink + ';--accent-page:' + pv.accent + ';--title-font:' + pv.titleFont + ';--body-font:' + pv.font.css;
      var url = CB.getArtURL(w);
      var veil = '';
      if (layout === 'full') {
        veil = '<div class="bp-veil" style="background:linear-gradient(180deg,' + U.rgba(pv.paper, 0) + ' 22%,' + U.rgba(pv.paper, 0.8) + ' 50%,' + U.rgba(pv.paper, 0.95) + ' 72%,' + pv.paper + ' 100%)"></div>';
      }
      var wavePos = layout === 'top' ? 'top:calc(46% - 3.4%);' : 'bottom:calc(31% - 3.4%);transform:scaleY(-1);';
      var wave = (layout === 'top' || layout === 'band')
        ? '<svg class="bp-wave" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;left:0;right:0;' + wavePos + 'height:5%;z-index:2"><path d="M0,24 L0,13 C62,4 132,3 200,12 C268,21 332,21 400,12 L400,24 Z" fill="' + pv.paper + '"/></svg>' : '';
      var genre = Art.GENRE_BY_ID[w.genre] || Art.GENRES[0];
      var titleHTML = p.part === 0
        ? '<h3 class="bp-title">' + esc(w.title || '제목 없는 글') + '</h3>'
        : '<h3 class="bp-title" style="opacity:.5;font-size:.72em">' + esc(w.title || '') + ' <small style="font-family:var(--sans);font-size:.42em;letter-spacing:.2em">이어짐</small></h3>';
      var author = p.part === p.parts - 1 ? '<div class="bp-author">— ' + esc(CB.authorLabel(w)) + '</div>' : '';
      inner = '<div class="bp-art"><img src="' + url + '" alt=""></div>' + veil + wave +
        '<div class="bp-inner"><div class="bp-genre">' + genre.name + (p.part > 0 ? ' · 이어짐' : '') + '</div>' + titleHTML +
        '<div class="bp-body">' + esc(p.body) + '</div>' + author + '</div>';
    } else {
      cls += ' align-center';
      vars = varBase;
      if (p.type === 'cover') {
        cls += ' layout-cover';
        inner = readerCoverHTML(onlyOk);
      } else if (p.type === 'titlepage') {
        inner = '<div class="bp-titlepage-inner"><div class="t-small">우리 반 문집</div>' +
          '<h3 class="t-title">' + esc(b.title || '우리 반 문집') + '</h3>' +
          (b.subtitle ? '<div class="t-sub">' + esc(b.subtitle) + '</div>' : '') +
          '<div class="t-orn">❦</div><div class="t-meta">' + (b.className ? esc(b.className) + '<br>' : '') + esc(b.year || '') + '</div></div>';
      } else if (p.type === 'toc') {
        var rows = '';
        if (!p.chapters.length) rows = '<div style="font-size:12px;opacity:.6">아직 실을 작품이 없어요.</div>';
        p.chapters.forEach(function (ch) {
          rows += '<div class="bp-toc-chapter">' + ch.genre.emoji + ' ' + ch.genre.name + '</div>';
          ch.entries.forEach(function (en) {
            rows += '<div class="bp-toc-item"><span class="tt">' + esc(en.work.title || '제목 없는 글') + '</span><span class="dots"></span><span class="pg">' + en.page + '</span></div>';
          });
        });
        var tocN = 0;
        p.chapters.forEach(function (ch) { tocN += ch.entries.length; });
        inner = '<div class="bp-toc-inner"><h3 class="bp-toc-head">차례 <small>CONTENTS</small></h3><div class="bp-toc-list' + (tocN > 16 ? ' toc-many' : '') + '">' + rows + '</div></div>';
      } else if (p.type === 'chapter') {
        inner = '<div class="bp-chapter-inner"><div class="bp-chapter-no">CHAPTER ' + (p.no || 1) + '</div>' +
          '<h3 class="bp-chapter-title">' + p.genre.emoji + ' ' + p.genre.name + '</h3>' +
          '<div class="bp-chapter-desc">' + esc(CHAPTER_DESC[p.genre.id] || '') + '</div><div class="bp-chapter-orn">❦</div></div>';
      } else if (p.type === 'note') {
        inner = '<div class="bp-note-inner"><h4>작가의 말</h4><div class="n-body">' + esc(b.note || '') + '</div><div class="n-sign">— 우리 반 담임 쌤</div></div>';
      } else if (p.type === 'colophon') {
        var today = new Date();
        var dateStr = today.getFullYear() + '년 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일';
        var colophon = (b.colophon || '').trim() || '이 책은 우리 반 친구들의 글을 모아 만들었습니다.';
        inner = '<div class="bp-colophon-inner"><div class="c-mark">文</div>' +
          '<p class="c-title">' + esc(b.title || '우리 반 문집') + '</p>' +
          '<p class="c-line">' + esc(colophon).replace(/\n/g, '<br>') + '</p>' +
          '<p class="c-line">지은이 · 우리 반 친구들<br>엮은이 · 담임 선생님<br>만든 날 · ' + dateStr + ' · ' + coverArtCount(onlyOk) + '편의 글</p>' +
          '<p class="c-line">글꼴 · 고운바탕, 나눔명조, 나눔펜스크립트, 개구, 고운돋움 (Google Fonts)</p>' +
          '<p class="c-line" style="margin-top:4%;opacity:.9">ⓒ 우리 반 친구들 · 허락 없이 옮기지 마세요.</p></div>';
      }
    }
    var folio = folioOf(p);
    var folioHTML = folio ? '<div class="bp-folio">' + folio + '</div>' : '';
    return '<div class="' + cls + '" style="' + vars + '">' + inner + folioHTML + '</div>';
  }
  CB.readerPageHTML = readerPageHTML;

  /* ==========================================================================
     책 보기(리더)
     ========================================================================== */
  var reader = { open: false, pages: [], spreads: [], units: [], idx: 0, animating: false };
  CB.reader = reader;
  function isMobileView() { return window.matchMedia('(max-width: 720px)').matches; }
  function computeUnits() {
    reader.spreads = buildSpreads(reader.pages);
    reader.units = isMobileView() ? reader.pages.map(function (p, i) { return [i]; }) : reader.spreads;
  }

  CB.openReader = function () {
    reader.pages = CB.buildBookPages();
    if (!reader.pages.length) return;
    reader.idx = 0; reader.open = true; reader.animating = false;
    computeUnits();
    $id('rtTitle').textContent = state.book.title || '우리 반 문집';
    $id('reader').classList.add('open');
    $id('reader').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    renderSpread();
  };
  CB.closeReader = function () {
    reader.open = false;
    $id('reader').classList.remove('open');
    $id('reader').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) { } }
  };

  function renderSpread() {
    var sp = reader.units[reader.idx];
    if (!sp) return;
    var book = $id('readerBook');
    var html = '';
    if (sp.length === 1) {
      html = readerPageHTML(reader.pages[sp[0]], 'single');
    } else {
      html = readerPageHTML(reader.pages[sp[0]], 'spread-left') + readerPageHTML(reader.pages[sp[1]], 'spread-right');
    }
    book.innerHTML = html;
    updateReaderUI();
  }

  function updateReaderUI() {
    var units = reader.units;
    var sp = units[reader.idx];
    var first = reader.pages[sp[0]].index + 1;
    var last = reader.pages[sp[sp.length - 1]].index + 1;
    $id('rtCount').textContent = (first === last ? first : first + '–' + last) + ' / ' + reader.pages.length;
    $id('readerBar').style.width = (((reader.idx + 1) / units.length) * 100).toFixed(1) + '%';
    $id('btnReaderPrev').disabled = reader.idx === 0;
    $id('btnReaderNext').disabled = reader.idx === units.length - 1;
  }

  var readerPending = 0;
  function goUnit(delta) {
    if (!reader.open) return;
    if (reader.animating) { readerPending += delta; return; }
    var ni = clamp(reader.idx + delta, 0, reader.units.length - 1);
    if (ni === reader.idx) { readerPending = 0; return; }
    reader.animating = true;
    var dir = delta > 0 ? 'next' : 'prev';
    var book = $id('readerBook'), sheet = $id('turnSheet');
    book.classList.remove('turn-next', 'turn-prev');
    sheet.classList.remove('go-next', 'go-prev');
    void book.offsetWidth;
    book.classList.add('turn-' + dir);
    sheet.classList.add('go-' + dir);
    setTimeout(function () { reader.idx = ni; renderSpread(); }, 185);
    setTimeout(function () {
      book.classList.remove('turn-next', 'turn-prev');
      sheet.classList.remove('go-next', 'go-prev');
      reader.animating = false;
      if (readerPending) { var d = readerPending; readerPending = 0; goUnit(d); }
    }, 600);
  }
  CB.readerGo = goUnit;

  /* ---------- 인쇄 ---------- */
  CB.openPrintModal = function () {
    var b = state.book;
    var pages = CB.buildBookPages();
    var hasWorks = pages.some(function (p) { return p.type === 'work'; });
    if (!hasWorks) { CB.toast('먼저 작품을 모아 주세요 ✍️'); return; }
    var chips = ['A4', 'A5'].map(function (s) {
      return '<button type="button" class="chip' + (b.pageSize === s ? ' active' : '') + '" data-printsize="' + s + '">' + s + (s === 'A5' ? ' · 작은 책(가정 인쇄용)' : ' · 기본') + '</button>';
    }).join('');
    CB.openModal('<h3>🖨 인쇄 · PDF로 저장</h3>' +
      '<p>총 <b>' + pages.length + '쪽</b>이에요. 인쇄 창에서 프린터를 <b>“PDF로 저장”</b>으로 고르면 파일로 받을 수 있어요.</p>' +
      '<ul class="steps-list" style="margin-bottom:12px">' +
      '<li>인쇄 설정에서 <b>배경 그래픽</b>을 꼭 켜 주세요. (안 켜면 삽화가 빠져요)</li>' +
      '<li>용지 크기는 <b>아래에서 고른 크기</b>로 자동 설정돼요. 여백은 “없음”으로 두세요.</li>' +
      '<li>밤하늘처럼 어두운 삽화도 인쇄에서는 <b>밝은 종이색</b> 위에 글자가 올라가 잉크를 아껴요.</li>' +
      '<li>가정용 프린터에서는 파스텔 색이 화면보다 <b>탁하게</b> 나올 수 있어요.</li></ul>' +
      '<span class="ctl-label">용지 크기</span><div class="chips" id="printSizeChips">' + chips + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button><button type="button" class="btn accent" data-mact="do-print">인쇄 창 열기</button></div>', true);
  };

  CB.printBook = function () {
    CB.closeModal();
    var b = state.book;
    var pages = CB.buildBookPages();
    var root = $id('printRoot');
    root.className = 'print-' + (b.pageSize || 'A4').toLowerCase();
    root.innerHTML = pages.map(function (p) { return readerPageHTML(p, 'single'); }).join('');
    var st = $id('pageSizeStyle');
    if (!st) { st = document.createElement('style'); st.id = 'pageSizeStyle'; document.head.appendChild(st); }
    st.textContent = '@page { size: ' + (b.pageSize === 'A5' ? '148mm 210mm' : '210mm 297mm') + '; margin: 0; }';
    var imgs = Array.prototype.slice.call(root.querySelectorAll('img'));
    var ready = [document.fonts ? document.fonts.ready : Promise.resolve()].concat(imgs.map(function (img) {
      return (img.decode ? img.decode().catch(function () { }) : Promise.resolve());
    }));
    Promise.all(ready).then(function () {
      setTimeout(function () { window.print(); }, 150);
    });
  };
  CB.printNow = function (size) {
    if (size) { state.book.pageSize = size; CB.save(); }
    CB.printBook();
  };

  /* ---------- JSON 백업 / 불러오기 ---------- */
  CB.backupJSON = function () {
    var data = { app: 'hangul-page-classbook', version: 2, exportedAt: new Date().toISOString(), works: state.works, book: state.book, collect: state.collect, checks: state.checks, share: state.share };
    var name = (state.book.title || '우리반-문집').replace(/[\\/:*?"<>|]/g, '').slice(0, 24) + '-백업-' + CB.ymd() + '.json';
    CB.download(name, JSON.stringify(data, null, 1), 'application/json;charset=utf-8');
    state.backupAt = Date.now(); CB.save();
    CB.toast('JSON 백업 파일을 받았어요 💾');
  };

  function importJSONText(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { CB.toast('JSON 파일을 읽지 못했어요'); return; }
    if (!data || !Array.isArray(data.works)) { CB.toast('우리 반 문집 백업 파일이 아니에요'); return; }
    CB.openModal('<h3>백업 파일을 불러올까요?</h3><p>파일에는 <b>' + data.works.length + '편</b>의 작품과 문집 설정이 들어 있어요.<br>지금 이 기기의 <b>' + state.works.length + '편</b>은 이 파일의 내용으로 바뀌어요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button><button type="button" class="btn accent" data-mact="do-import-json" data-json="' + encodeURIComponent(JSON.stringify(data)) + '">불러오기</button></div>');
  }

  CB.maybeBackupReminder = function () {
    if (CB.ui.backupReminded) return;
    if (!state.works.length) return;
    if (state.backupAt && Date.now() - state.backupAt < 6 * 3600 * 1000) return;
    CB.ui.backupReminded = true;
    CB.openModal('<h3>💾 백업을 먼저 받아 둘까요?</h3>' +
      '<p>지금 <b>' + state.works.length + '편</b>이 이 기기에만 있어요. 교사 기기 한 대에 모든 글이 모인 지금이 가장 위험한 순간이에요. (아이패드 사파리는 한동안 열지 않으면 사이트 데이터를 지울 수 있고, 학교 태블릿은 관리 정책으로 캐시가 초기화되곤 해요.)</p>' +
      '<p>문집을 만들기 전에 JSON 백업 파일을 받아 두는 것을 권해요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">나중에</button><button type="button" class="btn accent" data-mact="backup-now">지금 JSON 백업 받기</button></div>');
  };

  /* ---------- 단일 HTML 책 내보내기 ---------- */
  function standaloneCSS() {
    return [
      "@import url('https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Nanum+Myeongjo:wght@400;700;800&family=Nanum+Pen+Script&family=Gaegu:wght@400;700&family=Gowun+Dodum&display=swap');",
      "*{box-sizing:border-box}",
      "html,body{margin:0;padding:0}",
      "body{background:radial-gradient(1200px 700px at 50% 38%,#3a2e24 0%,#271f18 52%,#181310 100%);min-height:100vh;color:#f4ebdd;font-family:'Gowun Dodum',sans-serif}",
      ".top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 22px;border-bottom:1px solid rgba(255,240,220,.12)}",
      ".top b{font-family:'Nanum Myeongjo',serif;font-size:16px}.top span{font-size:12px;opacity:.65}",
      ".wrap{display:flex;flex-direction:column;align-items:center;padding:22px 14px 8px;perspective:2400px}",
      ".book{display:flex;justify-content:center;max-width:1180px;width:100%}",
      ".book-page{position:relative;width:min(42.5vw,520px);aspect-ratio:148/210;overflow:hidden;background:var(--paper,#fbf7ee);color:var(--ink-page,#2c231a);flex:none;font-family:var(--body-font,'Gowun Batang',serif);box-shadow:0 30px 60px -30px rgba(0,0,0,.8),0 4px 10px rgba(0,0,0,.35)}",
      ".book-page.spread-left{border-radius:6px 0 0 6px}.book-page.spread-right{border-radius:0 6px 6px 0}.book-page.single{border-radius:6px 10px 10px 6px}",
      ".book-page.spread-left::after{content:'';position:absolute;right:0;top:0;bottom:0;width:50px;z-index:8;pointer-events:none;background:linear-gradient(270deg,rgba(30,20,10,.3),rgba(30,20,10,.06) 40%,rgba(30,20,10,0))}",
      ".book-page.spread-right::after{content:'';position:absolute;left:0;top:0;bottom:0;width:50px;z-index:8;pointer-events:none;background:linear-gradient(90deg,rgba(30,20,10,.3),rgba(30,20,10,.06) 40%,rgba(30,20,10,0))}",
      ".bp-art{position:absolute;inset:0;overflow:hidden}.bp-art img{width:100%;height:100%;object-fit:cover}",
      ".bp-veil{position:absolute;inset:0}",
      ".bp-inner{position:absolute;inset:0;padding:11% 10% 9% 12%;display:flex;flex-direction:column;z-index:3}",
      ".bp-genre{font-family:'Gowun Dodum',sans-serif;font-size:10px;letter-spacing:.28em;color:var(--accent-page,#b4562f);font-weight:700;margin-bottom:4%;display:flex;align-items:center;gap:8px}",
      ".bp-genre::before{content:'';width:20px;height:1px;background:currentColor}",
      ".bp-title{font-family:var(--title-font,'Nanum Myeongjo',serif);font-weight:700;font-size:clamp(18px,2.5vw,28px);line-height:1.36;margin:0 0 4%;letter-spacing:-.01em;word-break:keep-all}",
      ".bp-body{font-family:var(--body-font,'Gowun Batang',serif);font-size:var(--bp-size,15px);line-height:2;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere}",
      ".bp-author{margin-top:auto;padding-top:4%;font-family:'Nanum Pen Script',cursive;font-size:clamp(15px,1.9vw,21px);opacity:.8}",
      ".bp-folio{position:absolute;bottom:3.4%;left:0;right:0;text-align:center;font-family:'Gowun Dodum',sans-serif;font-size:10px;letter-spacing:.2em;opacity:.5;z-index:5}",
      ".book-page.align-center .bp-inner{align-items:center;text-align:center}.book-page.align-center .bp-title,.book-page.align-center .bp-body{text-align:center}",
      ".book-page.tier-0 .bp-body{font-size:clamp(14px,1.85vw,20px)}.book-page.tier-1 .bp-body{font-size:clamp(13px,1.7vw,18px)}.book-page.tier-2 .bp-body{font-size:clamp(12px,1.5vw,16px)}.book-page.tier-3 .bp-body{font-size:clamp(11px,1.35vw,14.5px)}.book-page.tier-4 .bp-body{font-size:clamp(10px,1.2vw,13px)}.book-page.tier-5 .bp-body{font-size:clamp(9px,1.08vw,12px)}",
      ".book-page.layout-full .bp-art{inset:0}.book-page.layout-full .bp-inner{justify-content:flex-end;padding-top:44%}",
      ".book-page.layout-top .bp-art{left:0;right:0;top:0;height:46%}.book-page.layout-top .bp-inner{padding-top:calc(46% + 5%)}",
      ".book-page.layout-band .bp-art{left:0;right:0;bottom:0;height:31%}.book-page.layout-band .bp-inner{padding-bottom:34%}",
      ".book-page.layout-postcard .bp-art{left:12%;right:12%;bottom:7%;height:30%;box-shadow:0 8px 18px -10px rgba(60,40,20,.55),0 0 0 6px #fffdf8,0 0 0 7px rgba(90,70,50,.18)}.book-page.layout-postcard .bp-inner{padding-bottom:41%}",
      ".bp-cover-art{position:absolute;inset:0}.bp-cover-art img{width:100%;height:100%;object-fit:cover}",
      ".bp-center{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12% 12% 12% 14%}",
      ".bp-cover-kicker{font-family:'Gowun Dodum',sans-serif;font-size:10px;letter-spacing:.34em;font-weight:700;margin-bottom:5%;color:inherit}",
      ".bp-cover-title{font-family:'Nanum Myeongjo',serif;font-weight:800;font-size:clamp(26px,3.6vw,44px);line-height:1.28;margin:0;word-break:keep-all}",
      ".bp-cover-sub{font-family:'Gowun Batang',serif;font-size:clamp(12px,1.4vw,16px);margin:5% 0 0;opacity:.86;line-height:1.6}",
      ".bp-cover-rule{width:44px;height:2px;background:currentColor;opacity:.6;margin:6% 0}",
      ".bp-cover-meta{font-family:'Gowun Dodum',sans-serif;font-size:clamp(10px,1.1vw,12.5px);letter-spacing:.12em;opacity:.88;line-height:1.7}",
      ".bp-titlepage-inner,.bp-chapter-inner{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14%;z-index:3}",
      ".t-small{font-family:'Gowun Dodum',sans-serif;font-size:10.5px;letter-spacing:.3em;color:var(--accent-page,#b4562f);font-weight:700;margin-bottom:7%}",
      ".t-title{font-family:'Nanum Myeongjo',serif;font-size:clamp(24px,3.2vw,38px);font-weight:800;margin:0;line-height:1.3}",
      ".t-sub{font-size:13.5px;margin-top:4%;opacity:.8}.t-orn{font-size:20px;margin:8% 0;opacity:.6}.t-meta{font-family:'Gowun Dodum',sans-serif;font-size:12px;letter-spacing:.1em;opacity:.82;line-height:1.8}",
      ".bp-toc-inner{position:absolute;inset:0;padding:9% 9% 8% 11%;display:flex;flex-direction:column;z-index:3}",
      ".bp-toc-head{font-family:'Nanum Myeongjo',serif;font-size:clamp(20px,2.4vw,28px);font-weight:800;letter-spacing:.04em;margin:0 0 5%;padding-bottom:3%;border-bottom:1.5px solid currentColor;display:flex;align-items:baseline;gap:10px}",
      ".bp-toc-head small{font-family:'Gowun Dodum',sans-serif;font-size:10px;letter-spacing:.24em;opacity:.55;font-weight:400}",
      ".bp-toc-list{flex:1;overflow:hidden;column-count:2;column-gap:26px;font-family:'Gowun Batang',serif}",
      ".bp-toc-chapter{column-span:all;font-family:'Nanum Myeongjo',serif;font-weight:700;font-size:13.5px;margin:7px 0 4px;color:var(--accent-page,#b4562f);letter-spacing:.06em}",
      ".bp-toc-item{display:flex;align-items:baseline;gap:6px;font-size:12.5px;line-height:1.85;break-inside:avoid}",
      ".bp-toc-item .tt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80%}.bp-toc-item .dots{flex:1;border-bottom:1px dotted currentColor;opacity:.35;transform:translateY(-3px);min-width:12px}.bp-toc-item .pg{font-family:'Gowun Dodum',sans-serif;font-size:10.5px;opacity:.75}",
      ".bp-chapter-no{font-family:'Gowun Dodum',sans-serif;font-size:11px;letter-spacing:.34em;font-weight:700;color:var(--accent-page,#b4562f);margin-bottom:5%}",
      ".bp-chapter-title{font-family:'Nanum Myeongjo',serif;font-size:clamp(30px,4.6vw,52px);font-weight:800;margin:0}",
      ".bp-chapter-desc{font-family:'Gowun Batang',serif;font-size:13.5px;margin-top:5%;opacity:.78}.bp-chapter-orn{font-size:22px;margin-top:7%;opacity:.55}",
      ".bp-note-inner{position:absolute;inset:0;padding:10% 10% 9% 12%;display:flex;flex-direction:column;z-index:3}",
      ".bp-note-inner h4{font-family:'Nanum Myeongjo',serif;font-size:clamp(19px,2.3vw,26px);margin:0 0 5%}",
      ".bp-note-inner .n-body{font-family:'Gowun Batang',serif;font-size:clamp(12.5px,1.35vw,15.5px);line-height:2;white-space:pre-wrap}",
      ".bp-note-inner .n-sign{margin-top:auto;text-align:right;font-family:'Nanum Pen Script',cursive;font-size:19px;opacity:.8}",
      ".bp-colophon-inner{position:absolute;inset:0;padding:14% 12% 10% 14%;display:flex;flex-direction:column;justify-content:flex-end;z-index:3;font-family:'Gowun Batang',serif}",
      ".bp-colophon-inner .c-title{font-family:'Nanum Myeongjo',serif;font-size:17px;font-weight:700;margin:0 0 3%}.bp-colophon-inner .c-line{font-size:11px;line-height:1.95;opacity:.78;margin:0}.bp-colophon-inner .c-mark{font-family:'Nanum Myeongjo',serif;font-size:22px;opacity:.45;margin-bottom:6%}",
      ".bar{display:flex;justify-content:center;align-items:center;gap:14px;padding:14px 16px 26px}",
      ".bar button{border:1px solid rgba(255,240,220,.28);background:rgba(255,240,220,.08);color:#f6ecdd;border-radius:999px;padding:9px 20px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}",
      ".bar button:disabled{opacity:.3}.bar span{font-size:12px;opacity:.7;min-width:70px;text-align:center}",
      ".prog{height:4px;background:rgba(255,240,220,.16);border-radius:99px;margin:0 22px;overflow:hidden}.prog i{display:block;height:100%;background:linear-gradient(90deg,#d98b5a,#f0c58c);width:0;transition:width .3s}",
      "@media(max-width:720px){.book-page{width:92vw}.book-page.spread-left{display:none}}",
      ".bp-cover-meta span{display:inline-block;margin:0 .35em}"
    ].join('\n');
  }

  CB.exportStandalone = function () {
    var b = state.book;
    var pages = CB.buildBookPages();
    if (!pages.some(function (p) { return p.type === 'work'; })) { CB.toast('실을 작품이 없어요 ✍️'); return; }
    var pagesHTML = pages.map(function (p) { return readerPageHTML(p, 'single'); }).join('');
    var title = b.title || '우리 반 문집';
    var doc = '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(title) + ' — 우리 반 문집</title>\n<style>\n' + standaloneCSS() + '\n</style>\n</head>\n<body>\n' +
      '<div class="top"><b>📖 ' + esc(title) + '</b><span>' + esc(b.subtitle || '') + ' · ' + esc(b.year || '') + '</span></div>\n' +
      '<div class="wrap"><div class="book" id="book"></div></div>\n' +
      '<div class="prog"><i id="bar"></i></div>\n' +
      '<div class="bar"><button id="prev">← 이전</button><span id="cnt">1 / 1</span><button id="next">다음 →</button></div>\n' +
      '<div id="pages" style="display:none">' + pagesHTML + '</div>\n' +
      '<script>\n' +
      '(function(){\n' +
      ' var src = Array.prototype.slice.call(document.querySelectorAll("#pages .book-page"));\n' +
      ' var pages = src.map(function(p){ return p; });\n' +
      ' var spreads = (function(){ var s=[[0]]; for(var i=1;i<pages.length;i+=2){ s.push(i+1<pages.length?[i,i+1]:[i]); } return s; })();\n' +
      ' function isM(){ return window.matchMedia("(max-width:720px)").matches; }\n' +
      ' function units(){ return isM() ? pages.map(function(p,i){ return [i]; }) : spreads; }\n' +
      ' var idx = 0;\n' +
      ' function render(){\n' +
      '  var us = units(); if(idx<0) idx=0; if(idx>us.length-1) idx=us.length-1;\n' +
      '  var sp = us[idx], book = document.getElementById("book"); book.innerHTML = "";\n' +
      '  sp.forEach(function(pi, k){ var node = pages[pi].cloneNode(true); node.classList.remove("single","spread-left","spread-right");\n' +
      '   node.classList.add(sp.length===1 ? "single" : (k===0 ? "spread-left" : "spread-right")); book.appendChild(node); });\n' +
      '  document.getElementById("cnt").textContent = (idx+1) + " / " + us.length;\n' +
      '  document.getElementById("prev").disabled = idx===0; document.getElementById("next").disabled = idx===us.length-1;\n' +
      '  document.getElementById("bar").style.width = ((idx+1)/us.length*100) + "%";\n' +
      ' }\n' +
      ' document.getElementById("prev").onclick = function(){ idx--; render(); };\n' +
      ' document.getElementById("next").onclick = function(){ idx++; render(); };\n' +
      ' document.addEventListener("keydown", function(e){ if(e.key==="ArrowRight"){ idx++; render(); } if(e.key==="ArrowLeft"){ idx--; render(); } });\n' +
      ' var tx = null;\n' +
      ' document.addEventListener("touchstart", function(e){ tx = e.touches[0].clientX; }, {passive:true});\n' +
      ' document.addEventListener("touchend", function(e){ if(tx==null) return; var dx = e.changedTouches[0].clientX - tx; if(Math.abs(dx)>44){ if(dx<0) idx++; else idx--; render(); } tx = null; }, {passive:true});\n' +
      ' window.addEventListener("resize", render);\n' +
      ' render();\n' +
      '})();\n' +
      '<\/script>\n</body>\n</html>';
    var name = (b.title || '우리반-문집').replace(/[\\/:*?"<>|]/g, '').slice(0, 24) + '-문집.html';
    CB.download(name, doc, 'text/html;charset=utf-8');
    CB.toast('단일 HTML 책 파일을 저장했어요 📦');
  };

  /* ---------- 모달 액션 ---------- */
  CB.onModalAct = function (act, btn) {
    if (act === 'backup-now') { CB.closeModal(); CB.backupJSON(); return; }
    if (act === 'do-print') { CB.printBook(); return; }
    if (act === 'do-import-json') {
      try {
        var data = JSON.parse(decodeURIComponent(btn.getAttribute('data-json')));
        state.works = data.works.map(CB.normalizeWork);
        state.book = Object.assign(state.book, data.book || {});
        state.collect = Object.assign({ from: 1, to: 28 }, data.collect || {});
        state.checks = data.checks || {};
        CB.save();
        CB.renderGallery(); CB.updateCounts(); CB.renderCollect(); CB.renderBookRelated();
        CB.closeModal(); CB.toast('백업을 불러왔어요 (' + state.works.length + '편)');
      } catch (e) { CB.toast('불러오지 못했어요'); }
      return;
    }
  };

  /* ---------- 키보드 (리더 열림 상태) ---------- */
  CB.onKeyDown = function (e) {
    if (!reader.open) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); goUnit(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goUnit(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); CB.closeReader(); }
  };

  /* ---------- 초기화 및 이벤트 ---------- */
  CB.initBook = function () {
    CB.renderBookRelated();
    CB.renderCollect();

    // 문집 폼 입력
    var map = { bkTitle: 'title', bkSubtitle: 'subtitle', bkClass: 'className', bkYear: 'year', bkNote: 'note', bkColophon: 'colophon' };
    var coverTimer = null;
    Object.keys(map).forEach(function (id) {
      var el = $id(id);
      if (!el) return;
      el.addEventListener('input', function () {
        state.book[map[id]] = el.value;
        clearTimeout(coverTimer);
        coverTimer = setTimeout(function () {
          renderCover();
          if (id === 'bkNote') renderPlan();
        }, 180);
        CB.save();
      });
    });

    $id('coverOptions').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cover]');
      if (!b) return;
      state.book.coverLayout = b.getAttribute('data-cover');
      renderCoverOptions(); renderCover(); CB.save();
    });
    $id('bkCoverTheme').addEventListener('change', function (e) { state.book.coverTheme = e.target.value; renderCover(); CB.save(); });
    $id('bkCoverStyle').addEventListener('change', function (e) { state.book.coverStyle = e.target.value; renderCover(); CB.save(); });
    $id('bkPublic').addEventListener('change', function (e) {
      state.book.publicMode = e.target.checked;
      if (e.target.checked) state.book.authorDisplay = 'number';
      renderBookForm(); CB.save();
      CB.toast(e.target.checked ? '학부모 공개용 — 작성자 이름은 가리고 번호만 표기해요' : '학급 감상용 — 번호와 이름을 함께 표기해요');
    });
    $id('bookForm').addEventListener('click', function (e) {
      var ps = e.target.closest('[data-pagesize]');
      if (ps) { state.book.pageSize = ps.getAttribute('data-pagesize'); renderBookForm(); CB.save(); return; }
      var ad = e.target.closest('[data-authdisp]');
      if (ad) {
        if (state.book.publicMode && ad.getAttribute('data-authdisp') === 'both') {
          CB.toast('공개용 문집은 번호만 표시해요. 이름도 같이 보이려면 “학부모 공개용”을 끄세요.');
          return;
        }
        state.book.authorDisplay = ad.getAttribute('data-authdisp'); renderBookForm(); CB.save(); CB.renderBookRelated(); return;
      }
      var ck = e.target.closest('[data-check]');
      if (ck) {
        state.checks[ck.getAttribute('data-check')] = ck.checked;
        CB.save();
        return;
      }
    });

    $id('btnRead').addEventListener('click', function () { CB.openReader(); });
    $id('btnPrint').addEventListener('click', function () { CB.openPrintModal(); });
    if ($id('btnPdfNow')) $id('btnPdfNow').addEventListener('click', function () { if (CB.exportPDF) CB.exportPDF({ scope: 'all' }); });
    if ($id('btnReaderPdf')) $id('btnReaderPdf').addEventListener('click', function () { if (CB.exportPDF) CB.exportPDF({ scope: 'all' }); });
    $id('btnExportHTML').addEventListener('click', function () { CB.exportStandalone(); });
    $id('btnBackupJson').addEventListener('click', function () { CB.backupJSON(); });
    $id('btnImportJson').addEventListener('click', function () { $id('inpJson').click(); });
    $id('inpJson').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { importJSONText(String(r.result)); };
      r.readAsText(f);
      e.target.value = '';
    });

    // 모달 내부 위임 (인쇄 용지, 체크리스트 등)
    $id('modal').addEventListener('click', function (e) {
      var ps = e.target.closest('[data-printsize]');
      if (ps) {
        state.book.pageSize = ps.getAttribute('data-printsize');
        CB.save();
        var chips = $id('printSizeChips');
        if (chips) {
          Array.prototype.forEach.call(chips.querySelectorAll('[data-printsize]'), function (c) {
            c.classList.toggle('active', c.getAttribute('data-printsize') === state.book.pageSize);
          });
        }
        renderBookForm();
      }
    });

    // 리더 버튼
    $id('btnReaderPrev').addEventListener('click', function () { goUnit(-1); });
    $id('btnReaderNext').addEventListener('click', function () { goUnit(1); });
    $id('btnReaderClose').addEventListener('click', function () { CB.closeReader(); });
    $id('btnReaderFs').addEventListener('click', function () {
      var el = $id('reader');
      if (!document.fullscreenElement) {
        var fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) { try { var p = fn.call(el); if (p && p.catch) p.catch(function () { CB.toast('전체화면을 열 수 없어요'); }); } catch (e) { } }
        else CB.toast('이 브라우저는 전체화면을 지원하지 않아요');
      } else if (document.exitFullscreen) { document.exitFullscreen(); }
    });
    document.addEventListener('fullscreenchange', function () {
      var btn = $id('btnReaderFs');
      if (btn) btn.textContent = document.fullscreenElement ? '⛶ 나가기' : '⛶ 전체화면';
    });

    // 스와이프
    var touchX = null, touchY = null;
    var stage = $id('readerStage');
    stage.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (touchX == null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) { goUnit(dx < 0 ? 1 : -1); }
      touchX = null; touchY = null;
    }, { passive: true });

    // 창 크기 변경 시 리더 단위 재계산
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (!reader.open) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var wasMobile = reader.units.length === reader.pages.length;
        computeUnits();
        if (wasMobile !== isMobileView()) reader.idx = clamp(Math.round(reader.idx / 2), 0, reader.units.length - 1);
        reader.idx = clamp(reader.idx, 0, reader.units.length - 1);
        renderSpread();
      }, 200);
    });
  };
})(typeof window !== 'undefined' ? window : this);
