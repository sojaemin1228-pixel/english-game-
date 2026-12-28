/* ==========================================================================
   share.js — 학생 공유 링크 · 큰 QR · 칠판용 전체화면 QR · 학생 전용 모드 (v3.1)
   - v3: 교사가 저장한 실시간 제출함 URL(submit=)을 공유 링크·QR에 자동 포함.
   - v3.1: 선생님 모드 PIN 잠금 — 교사가 바꾼 비밀번호 해시 앞 16자리(pk=)를 링크에 자동 포함(잠금 꺼짐은 pk=off).
   ========================================================================== */
(function (global) {
  'use strict';
  var CB = global.CB, QR = global.QR;
  var $ = CB.$;
  var esc = CB.esc;

  var TEACHER_SESSION_KEY = 'hangul-page-classbook-teacher-v2';
  var boardOpen = false, boardFs = false;

  /* ---------- 공유 링크 ---------- */
  function classCode() {
    var s = CB.state && CB.state.share ? CB.state.share.classCode : '';
    return String(s || '').trim().slice(0, 16);
  }
  function displayClass() {
    var c = CB.ui.classCode || classCode();
    return c ? c + ' 학급' : '우리 반';
  }
  function shareURL(code) {
    var base = location.origin + location.pathname;
    var q = ['mode=student'];
    var c = (code == null ? classCode() : String(code).trim()).replace(/[\s&=?#]/g, '').slice(0, 16);
    if (c) q.push('class=' + encodeURIComponent(c));
    // v3: 저장된 제출함(Apps Script URL)을 링크에 자동 포함
    var sub = CB.getShareSubmitURL ? CB.getShareSubmitURL() : '';
    if (sub) q.push('submit=' + encodeURIComponent(sub));
    var sm = CB.state && CB.state.submit ? CB.state.submit.saveMode : 'append';
    if (sub && sm === 'upsert') q.push('sm=upsert');
    var mail = CB.getShareMail ? CB.getShareMail() : '';
    if (mail) q.push('mail=' + encodeURIComponent(mail));
    // v3.1: 선생님 모드 비밀번호 잠금 — 기본값이면 생략, 직접 설정이면 해시 앞 16자리, 꺼짐이면 off
    var pk = CB.getSharePinParam ? CB.getSharePinParam() : '';
    if (pk) q.push('pk=' + encodeURIComponent(pk));
    q.push('v=3.1');
    return base + '?' + q.join('&');
  }
  CB.shareURL = shareURL;

  function applyClassInput(val) {
    var v = String(val || '').replace(/[\s&=?#]/g, '').slice(0, 16);
    if (!CB.state.share) CB.state.share = { classCode: '' };
    CB.state.share.classCode = v;
    CB.save();
    renderShareUI();
  }

  function qrEcl(url) { return String(url || '').length > 280 ? 'L' : 'M'; }
  CB.qrEcl = qrEcl;
  function qrSvg(url) {
    try {
      return QR.toSvg(url, { ecl: qrEcl(url), dark: '#1f1710', light: '#ffffff' });
    } catch (e) {
      try { return QR.toSvg(url, { ecl: 'L', dark: '#1f1710', light: '#ffffff' }); }
      catch (e2) { return '<div class="qr-fail">QR에 담기엔 주소가 너무 길어요. 🔗 링크 복사를 써 주세요.</div>'; }
    }
  }

  function renderShareUI() {
    var url = shareURL();
    var inp = $('shareLinkInput');
    if (inp && document.activeElement !== inp) inp.value = url;
    var ci = $('shareClassInput');
    if (ci && document.activeElement !== ci) ci.value = classCode();
    var hint = $('shareClassHint');
    if (hint) hint.textContent = classCode()
      ? '링크에 class=' + classCode() + '가 붙어요 · 학생 화면에 학급 배지로 보여요'
      : '비워 두면 링크가 가장 짧아요';
    var heroQr = $('shareHeroQr');
    if (heroQr) heroQr.innerHTML = qrSvg(url);
    var badge = $('studentClassLabel');
    if (badge) badge.textContent = displayClass();
    var modalQr = $('shareModalQr');
    if (modalQr) modalQr.innerHTML = qrSvg(url);
    var modalLink = $('shareModalLink');
    if (modalLink) modalLink.value = url;
    var modalClass = $('shareModalClass');
    if (modalClass && document.activeElement !== modalClass) modalClass.value = classCode();
    var modalHint = $('shareModalHint');
    if (modalHint) modalHint.textContent = classCode() ? '학생 화면 위쪽에 “' + classCode() + ' 학급” 배지가 보여요' : '학급 코드를 넣으면 링크에 class=4-9 처럼 붙어요 (선택)';
    var sState = $('shareSubmitState');
    if (sState) {
      var subU = CB.getShareSubmitURL ? CB.getShareSubmitURL() : '';
      if (subU) {
        sState.className = 'share-submit-state on';
        sState.innerHTML = '✅ <b>제출함 연결됨</b> — 이 링크로 들어온 학생은 <b>📤 선생님께 제출하기</b>를 누르면 선생님 제출함으로 바로 보내요.' +
          (url.length > 280 ? ' <span class="sss-warn">QR이 조금 촘촘해요 — 칠판 <b>전체화면 QR</b>이나 🔗 링크 복사를 함께 써 주세요.</span>' : '');
      } else {
        sState.className = 'share-submit-state off';
        sState.innerHTML = '📡 <b>제출함 미연결</b> — 지금 링크는 QR/조각 내보내기만 돼요. 위 <b>Step 0</b>에서 제출함을 연결하면 링크에 <code>submit=</code>이 자동으로 붙어요.';
      }
    }
    var qbSteps = $('qbSteps');
    if (qbSteps) {
      var subB = CB.getShareSubmitURL ? CB.getShareSubmitURL() : '';
      qbSteps.innerHTML = '<li>휴대폰 <b>카메라</b>나 <b>카카오톡 QR</b>로 왼쪽 QR을 찍어요.</li>' +
        '<li>열린 화면에서 글을 쓰고 <b>✓ 이 작품 저장하기</b> → <b>📤 선생님께 제출하기</b>를 눌러요.</li>' +
        '<li>' + (subB ? '제출이 안 되면 <b>📤 QR로 내보내기</b>로 선생님께 보여 줘요.' : '선생님이 아직 제출함을 연결하지 않아 <b>📤 QR로 내보내기</b>로 보여 줘요.') + '</li>';
    }
  }
  CB.renderShareUI = renderShareUI;

  /* ---------- 공유 모달 ---------- */
  function openShareModal() {
    var url = shareURL();
    var html = '<h3>📲 학생 공유 링크 · QR</h3>' +
      '<p>학생이 이 QR을 찍거나 링크를 열면 <b>글쓰기 화면만</b> 보여요. (문집 만들기 · 전체 삭제 같은 교사 메뉴는 숨겨져요)</p>' +
      '<div class="share-modal-grid">' +
        '<div class="share-modal-qrbox">' +
          '<div class="share-modal-qr" id="shareModalQr">' + qrSvg(url) + '</div>' +
          '<div class="qr-meta">휴대폰 카메라 · 카카오톡 QR로 찍어요</div>' +
        '</div>' +
        '<div class="share-modal-side">' +
          '<label class="shm-label" for="shareModalClass">학급 코드 <small>(선택)</small></label>' +
          '<input type="text" id="shareModalClass" class="shm-input" maxlength="16" placeholder="예: 4-9" autocomplete="off" value="' + esc(classCode()) + '">' +
          '<p class="shm-hint" id="shareModalHint"></p>' +
          '<label class="shm-label">공유 링크</label>' +
          '<textarea id="shareModalLink" class="code-box" rows="2" readonly>' + esc(url) + '</textarea>' +
          '<div class="shm-btns">' +
            '<button type="button" class="btn primary small" data-mact="share-copy">🔗 링크 복사</button>' +
            '<button type="button" class="btn ghost small" data-mact="share-png">🖼 QR PNG 저장</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="qr-warn" style="margin-top:4px">' + (CB.getShareSubmitURL && CB.getShareSubmitURL()
        ? '📡 <b>제출함이 연결돼 있어요.</b> 학생이 이 링크로 들어와 <b>📤 선생님께 제출하기</b>를 누르면 선생님 제출함(Google 스프레드시트)에 차곡차곡 쌓여요. 제출이 안 될 때만 <b>📤 QR로 내보내기</b>로 백업해요.'
        : '⚠️ <b>아직 제출함이 연결되지 않았어요.</b> 이 링크는 QR·조각 내보내기만 돼요. 모으기 맨 위 <b>Step 0</b>에서 Google 스프레드시트 제출함을 연결하면 이 링크·QR에 <code>submit=</code>이 자동으로 붙어요.') + '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn ghost" data-mact="close">닫기</button>' +
        '<button type="button" class="btn accent" data-mact="share-board">⛶ 전체화면으로 띄우기 (칠판·TV)</button>' +
      '</div>';
    CB.openModal(html, true);
    renderShareUI();
  }
  CB.openShareModal = openShareModal;

  /* ---------- 칠판·TV용 전체화면 QR ---------- */
  function openBoard() {
    var url = shareURL();
    var qr = $('qbQr'); if (qr) qr.innerHTML = qrSvg(url);
    var u = $('qbUrl'); if (u) u.textContent = url;
    var c = $('qbClass'); if (c) c.textContent = displayClass();
    var t = $('qbTitle'); if (t) t.textContent = (CB.state.book && CB.state.book.title) || '한 글 한 페이지';
    var board = $('qrBoard');
    if (!board) return;
    CB.closeModal();
    board.classList.add('open');
    board.setAttribute('aria-hidden', 'false');
    boardOpen = true;
    boardFs = false;
    document.body.style.overflow = 'hidden';
    try {
      var fn = board.requestFullscreen || board.webkitRequestFullscreen;
      if (fn) {
        var p = fn.call(board);
        if (p && p.then) p.then(function () { boardFs = true; }).catch(function () { });
        else boardFs = true;
      }
    } catch (e) { }
  }
  CB.openQrBoard = openBoard;

  function closeBoard() {
    var board = $('qrBoard');
    if (!board) return;
    board.classList.remove('open');
    board.setAttribute('aria-hidden', 'true');
    boardOpen = false;
    boardFs = false;
    document.body.style.overflow = '';
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) { } }
  }
  CB.closeQrBoard = closeBoard;

  /* ---------- QR 이미지(PNG) 저장 ---------- */
  function saveQrPng() {
    var url = shareURL();
    var W = 1400, H = 1680;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b4562f';
    ctx.font = '700 46px "Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.fillText(displayClass() + ' · 우리 반 문집 글쓰기', W / 2, 120);
    var qr;
    try { qr = QR.make(url, qrEcl(url)); }
    catch (e) { CB.toast('QR을 만들지 못했어요'); return; }
    var quiet = 6, total = qr.size + quiet * 2;
    var px = 1040, cell = px / total;
    var ox = (W - px) / 2, oy = 230;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ox - 24, oy - 24, px + 48, px + 48);
    ctx.fillStyle = '#1f1710';
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (qr.modules[y * qr.size + x]) {
        ctx.fillRect(Math.floor(ox + (x + quiet) * cell), Math.floor(oy + (y + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
    ctx.strokeStyle = '#e7dccb'; ctx.lineWidth = 4;
    ctx.strokeRect(ox - 24, oy - 24, px + 48, px + 48);
    ctx.fillStyle = '#56493d';
    ctx.font = '400 28px "Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.fillText(url.length > 64 ? url.slice(0, 62) + '…' : url, W / 2, H - 136);
    ctx.fillStyle = '#8c7c6b';
    ctx.font = '400 30px "Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.fillText('📷 휴대폰 카메라 · 카카오톡 QR로 찍어 글을 써 보세요', W / 2, H - 76);
    var name = (classCode() || '우리반').replace(/[\\/:*?"<>|]/g, '') + '-학생공유-QR.png';
    CB.downloadDataURL(name, c.toDataURL('image/png'));
    CB.toast('QR 이미지를 저장했어요 🖼 (칠판·가정통신문에 붙여도 돼요)');
  }
  CB.saveShareQrPng = saveQrPng;

  /* ---------- 학생 전용 모드 UI ---------- */
  CB.applyStudentUI = function () {
    var st = !!CB.ui.student;
    document.body.classList.toggle('student-mode', st);
    var tGal = document.querySelector('#tabs [data-view="gallery"]');
    if (tGal) {
      tGal.innerHTML = (st ? '📚 내 작품' : '📚 작품 모음') + ' <span class="count" id="workCount">' + (CB.state.works.length || 0) + '</span>';
    }
    var gTitle = $('galleryTitle'), gSub = $('gallerySub');
    if (gTitle) gTitle.textContent = st ? '내 작품' : '우리 반 작품 모음';
    if (gSub) gSub.textContent = st ? '이 기기에 저장된 내 글이에요. 고치거나 지울 수 있어요.' : '글을 고치고, 순서를 바꾸고, 숨길 수 있어요. 문집에는 보이는 작품만 실려요.';
    var btnT = $('btnTeacherMode'); if (btnT) btnT.classList.toggle('hidden', !st);
    var btnS = $('btnTopShare'); if (btnS) btnS.classList.toggle('hidden', st);
    var docTitle = document.querySelector('title');
    if (docTitle) docTitle.textContent = st
      ? '한 글 한 페이지 — 글쓰기' + (CB.ui.classCode ? ' (' + CB.ui.classCode + ')' : '')
      : '한 글 한 페이지 — 학급 문집 공방';
    if (st && CB.ui.view !== 'write' && CB.ui.view !== 'gallery') CB.switchView('write');
    if (CB.updateStudentSubmitCopy) CB.updateStudentSubmitCopy();
    renderShareUI();
  };

  CB.setTeacherMode = function () {
    try { sessionStorage.setItem(TEACHER_SESSION_KEY, '1'); } catch (e) { }
    CB.ui.student = false;
    try {
      var u = new URL(location.href);
      u.searchParams.delete('mode');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { }
    document.body.classList.remove('student-mode');
    CB.applyStudentUI();
    if (CB.renderGallery) CB.renderGallery();
    if (CB.renderBookRelated) CB.renderBookRelated();
    if (CB.renderCollect) CB.renderCollect();
    CB.switchView('write');
    CB.toast('🏫 선생님 모드로 전환했어요 — 모든 메뉴가 보여요');
  };

  // v3.1: 「🏫 선생님 모드로 전환」 — 잠금이 켜져 있으면 PIN 모달, 꺼져 있으면 바로 전환
  CB.requestTeacherMode = function () {
    if (CB.isTeacherLockOn && CB.isTeacherLockOn() && CB.openPinModal) {
      CB.openPinModal();
      return;
    }
    CB.setTeacherMode();
  };

  /* ---------- 초기화 ---------- */
  CB.initShare = function () {
    var bind = function (id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); };
    bind('shareHeroQrBtn', openBoard);
    bind('btnQrBoard', openBoard);
    bind('btnShareModal', openShareModal);
    bind('btnTopShare', openShareModal);
    bind('btnQrPng', saveQrPng);
    bind('qbClose', closeBoard);
    bind('btnTeacherMode', CB.requestTeacherMode);
    bind('btnCopyShare', function () {
      CB.copyText(shareURL()).then(function (ok) {
        CB.toast(ok ? '학생 공유 링크를 복사했어요 🔗' : '복사가 안 됐어요. 링크를 길게 눌러 직접 복사해 주세요');
      });
    });
    var ci = $('shareClassInput');
    if (ci) ci.addEventListener('input', function () { applyClassInput(ci.value); });
    var modal = $('modal');
    if (modal) modal.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'shareModalClass') applyClassInput(e.target.value);
    });
    document.addEventListener('fullscreenchange', function () {
      if (!boardOpen) return;
      if (document.fullscreenElement === $('qrBoard')) boardFs = true;
      else if (boardFs) { boardFs = false; closeBoard(); }
    });
    document.addEventListener('keydown', function (e) {
      if (boardOpen && e.key === 'Escape') { e.preventDefault(); closeBoard(); }
    });
    renderShareUI();
  };

  /* ---------- 모달 액션 체인 ---------- */
  var prevModalAct = CB.onModalAct;
  CB.onModalAct = function (act, btn) {
    if (act === 'share-copy') {
      CB.copyText(shareURL()).then(function (ok) {
        CB.toast(ok ? '학생 공유 링크를 복사했어요 🔗' : '복사가 안 됐어요. 링크를 길게 눌러 직접 복사해 주세요');
      });
      return;
    }
    if (act === 'share-board') { openBoard(); return; }
    if (act === 'share-png') { saveQrPng(); return; }
    if (prevModalAct) prevModalAct(act, btn);
  };
})(typeof window !== 'undefined' ? window : this);
