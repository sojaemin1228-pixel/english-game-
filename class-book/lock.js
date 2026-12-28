/* ==========================================================================
   lock.js — 선생님 페이지 비밀번호(PIN) 잠금 · 진입 게이트 (v4)
   - v4: teacher.html을 열면 「🏫 선생님 전용」 PIN 게이트가 먼저 뜨고, 통과해야 열려요.
         (같은 탭 세션에서는 한 번 통과하면 새로고침해도 유지)
   - PIN은 평문 비교 없이 SHA-256 해시 앞 16자리로만 비교해요.
       · Web Crypto(crypto.subtle.digest) 우선, http:// 로컬에서도 되도록 순수 JS SHA-256 폴백 포함
   - 기본 PIN은 1234 (해시만 코드에 있음 · 평문 '1234' 비교문 없음)
   - 5회 연속 오입력 시 15초 잠금(카운트다운)
   - 교사 설정(모으기 탭): 비밀번호 변경(4~12자 2회 확인) · 잠금 끄기/켜기 · 기본값으로 초기화
   - 교사가 바꾼 비밀번호는 학생 배포 링크에 &pk=<해시 앞 16자> 로만 실려요. (잠금 끄면 pk=off)
   - 정적 웹앱이라 서버 보안이 아닌 '학생 실수·장난 방지용 교실 잠금'이에요.
   ========================================================================== */
(function (global) {
  'use strict';
  var CB = global.CB;
  var $ = CB.$;
  var esc = CB.esc;

  var LOCK_KEY = 'hangul-page-classbook-pin-v1';       // { v:1, hash, custom, off }
  var FAIL_KEY = 'hangul-page-classbook-pin-fail-v1';  // { n, until }
  var GATE_SESSION_KEY = 'hangul-page-classbook-teacher-gate-v4'; // 같은 탭 세션에서 선생님 페이지 잠금 해제 유지

  // SHA-256("1234") — 기본 PIN의 해시값 (평문은 비교에 쓰지 않아요)
  var DEFAULT_HASH = '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';
  var PREFIX_LEN = 16;
  var MAX_FAIL = 5;
  var LOCK_SECONDS = 15;

  /* ---------- SHA-256 (Web Crypto + 순수 JS 폴백) ---------- */
  var K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function utf8Bytes(str) {
    var s = String(str == null ? '' : str);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && s.charCodeAt(i + 1) >= 0xdc00 && s.charCodeAt(i + 1) <= 0xdfff) {
        var cp = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(i + 1) - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
        i++;
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  // 순수 JS SHA-256 (동기 · http:// 로컬에서도 동작)
  function sha256Sync(str) {
    var bytes = utf8Bytes(str);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000);
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);

    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      var t;
      for (t = 0; t < 16; t++) {
        w[t] = ((bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K256[t] + w[t]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = '';
    for (var k = 0; k < 8; k++) out += ('00000000' + H[k].toString(16)).slice(-8);
    return out;
  }
  function sha256Web(str) {
    return new Promise(function (resolve, reject) {
      try {
        var data = new TextEncoder().encode(String(str == null ? '' : str));
        global.crypto.subtle.digest('SHA-256', data).then(function (buf) {
          var arr = new Uint8Array(buf), out = '';
          for (var i = 0; i < arr.length; i++) out += ('0' + arr[i].toString(16)).slice(-2);
          resolve(out);
        }).catch(reject);
      } catch (e) { reject(e); }
    });
  }
  // 비동기 해시: https·localhost에서는 Web Crypto, 안 되면 순수 JS 폴백
  CB.sha256Hex = function (str, opts) {
    var forceJs = !!(opts && opts.forceJs);
    if (!forceJs && global.crypto && global.crypto.subtle && global.crypto.subtle.digest && typeof TextEncoder !== 'undefined') {
      return sha256Web(str).catch(function () { return sha256Sync(str); });
    }
    return Promise.resolve(sha256Sync(str));
  };
  CB.sha256Sync = sha256Sync;
  CB.PIN_DEFAULT_HASH = DEFAULT_HASH;
  CB.PIN_PREFIX_LEN = PREFIX_LEN;
  CB.PIN_LOCK_SECONDS = LOCK_SECONDS;
  CB.PIN_MAX_FAIL = MAX_FAIL;

  /* ---------- 저장 ---------- */
  function defaultLock() { return { v: 1, hash: DEFAULT_HASH, custom: false, off: false }; }
  function loadLock() {
    var raw = null;
    try { raw = localStorage.getItem(LOCK_KEY); } catch (e) { raw = null; }
    if (!raw) return defaultLock();
    try {
      var d = JSON.parse(raw);
      var hash = /^[0-9a-f]{64}$/i.test(String(d && d.hash || '')) ? String(d.hash).toLowerCase() : DEFAULT_HASH;
      return { v: 1, hash: hash, custom: !!d.custom && hash !== DEFAULT_HASH, off: !!d.off };
    } catch (e) { return defaultLock(); }
  }
  function saveLock(cfg) {
    try { localStorage.setItem(LOCK_KEY, JSON.stringify({ v: 1, hash: cfg.hash, custom: !!cfg.custom, off: !!cfg.off })); } catch (e) { }
  }
  CB.getLockConfig = loadLock;

  function readFail() {
    try { var d = JSON.parse(localStorage.getItem(FAIL_KEY) || '{}'); return { n: Number(d.n) || 0, until: Number(d.until) || 0 }; }
    catch (e) { return { n: 0, until: 0 }; }
  }
  function writeFail(o) {
    try { localStorage.setItem(FAIL_KEY, JSON.stringify({ n: Number(o.n) || 0, until: Number(o.until) || 0 })); } catch (e) { }
  }

  /* ---------- 공유 링크 pk= 값 (교사가 만드는 링크에 들어가는 값) ---------- */
  CB.getSharePinParam = function () {
    var c = loadLock();
    if (c.off) return 'off';
    if (c.custom) return c.hash.slice(0, PREFIX_LEN);
    return '';
  };

  function urlPk() {
    var pk = '';
    try { pk = String(new URLSearchParams(location.search).get('pk') || '').trim().toLowerCase(); } catch (e) { pk = ''; }
    return pk;
  }
  // 이 화면(학생 태블릿 포함)에 실제로 적용되는 기대 해시 접두사 · '' 이면 잠금 꺼짐
  // 우선순위: 링크의 pk= → 이 브라우저의 교사 설정 → 기본값(1234) 해시
  function effectivePrefix() {
    var pk = urlPk();
    if (pk === 'off') return '';
    if (/^[0-9a-f]{16}$/.test(pk)) return pk;
    var c = loadLock();
    if (c.off) return '';
    return c.hash.slice(0, PREFIX_LEN);
  }
  CB.getEffectivePinPrefix = effectivePrefix;
  CB.isTeacherLockOn = function () { return !!effectivePrefix(); };
  CB.verifyTeacherPin = function (pin, opts) {
    var prefix = effectivePrefix();
    if (!prefix) return Promise.resolve(true);
    return CB.sha256Hex(String(pin == null ? '' : pin), opts).then(function (hex) {
      return hex.slice(0, PREFIX_LEN) === prefix;
    });
  };

  /* ---------- PIN 입력 모달 ---------- */
  var pinModalOpen = false;
  var pinTimer = null;
  var pinShakeTimer = null;
  var pinBusy = false;

  var origCloseModal = CB.closeModal;
  CB.closeModal = function () {
    if (pinModalOpen) { stopPinTimer(); pinModalOpen = false; }
    origCloseModal();
  };

  function stopPinTimer() { if (pinTimer) { clearInterval(pinTimer); pinTimer = null; } }

  function pinMsg(html, cls) {
    var el = $('pinMsg');
    if (!el) return;
    el.className = 'pin-msg' + (cls ? ' ' + cls : '');
    el.innerHTML = html || '';
  }
  function shakeField() {
    var wrap = $('pinFieldWrap');
    if (!wrap) return;
    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
    clearTimeout(pinShakeTimer);
    pinShakeTimer = setTimeout(function () { wrap.classList.remove('shake'); }, 520);
  }
  function setPinControlsDisabled(disabled) {
    var inp = $('pinInput');
    var btn = $('btnPinSubmit');
    if (inp) inp.disabled = !!disabled;
    if (btn) { btn.disabled = !!disabled; btn.textContent = disabled ? '잠시 후 다시' : '확인'; }
  }

  function startCountdown() {
    stopPinTimer();
    var f = readFail();
    if (!f.until) { setPinControlsDisabled(false); return; }
    setPinControlsDisabled(true);
    function tick() {
      var left = Math.ceil((f.until - Date.now()) / 1000);
      if (left <= 0) {
        stopPinTimer();
        writeFail({ n: 0, until: 0 });
        setPinControlsDisabled(false);
        pinMsg('✅ 이제 다시 입력할 수 있어요.', 'ok');
        var inp = $('pinInput'); if (inp) { inp.value = ''; inp.focus(); }
        return;
      }
      pinMsg('🔒 <b>5회 연속 틀려서 잠겼어요.</b> <span id="pinCount">' + left + '</span>초 뒤에 다시 시도할 수 있어요.', 'lock');
      var cEl = $('pinCount');
      if (cEl) cEl.textContent = String(left);
    }
    tick();
    pinTimer = setInterval(tick, 250);
  }

  CB.openPinModal = function () {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="pin-modal" id="pinModal">' +
        '<div class="pin-head">' +
          '<span class="pin-badge">🔐 선생님 모드</span>' +
          '<h3>선생님 모드 비밀번호</h3>' +
          '<p>선생님 모드로 전환하려면 비밀번호(PIN)를 입력해 주세요.</p>' +
        '</div>' +
        '<div class="pin-field" id="pinFieldWrap">' +
          '<input type="password" id="pinInput" class="pin-input" maxlength="12" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="비밀번호 입력" aria-label="선생님 모드 비밀번호">' +
          '<button type="button" class="pin-eye" id="btnPinEye" data-mact="pin-eye" aria-label="비밀번호 보기" aria-pressed="false" title="비밀번호 보기">👁️</button>' +
        '</div>' +
        '<div class="pin-msg" id="pinMsg" aria-live="assertive"></div>' +
        '<p class="pin-fine">선생님만 아는 비밀번호예요. 모르면 취소를 누르고 글쓰기를 그대로 이어 가 주세요.</p>' +
        '<div class="modal-actions pin-actions">' +
          '<button type="button" class="btn ghost" data-mact="close" id="btnPinCancel">취소</button>' +
          '<button type="button" class="btn primary" id="btnPinSubmit" data-mact="pin-submit">확인</button>' +
        '</div>' +
      '</div>';
    CB.openModal(wrap.innerHTML, false);
    pinModalOpen = true;
    pinBusy = false;

    var inp = $('pinInput');
    if (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); attemptPin(); }
      });
      inp.addEventListener('input', function () {
        if (!readFail().until) {
          var m = $('pinMsg');
          if (m && m.className.indexOf('err') >= 0) pinMsg('', '');
        }
      });
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 40);
    }
    // 잠금 중이면 카운트다운부터
    if (Date.now() < readFail().until) startCountdown();
  };

  function closePinModal() {
    stopPinTimer();
    pinModalOpen = false;
    CB.closeModal();
  }

  function attemptPin() {
    if (!pinModalOpen || pinBusy) return;
    var f = readFail();
    if (Date.now() < f.until) { startCountdown(); return; }
    var inp = $('pinInput');
    var pin = inp ? String(inp.value || '') : '';
    if (!pin) {
      pinMsg('비밀번호를 입력해 주세요.', 'err');
      shakeField();
      if (inp) inp.focus();
      return;
    }
    var prefix = effectivePrefix();
    if (!prefix) {
      // 잠금이 꺼진 상태(pk=off 등) — 바로 전환
      closePinModal();
      CB.setTeacherMode();
      return;
    }
    pinBusy = true;
    var btn = $('btnPinSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    CB.sha256Hex(pin).then(function (hex) {
      pinBusy = false;
      var ok = hex.slice(0, PREFIX_LEN) === prefix;
      if (ok) {
        writeFail({ n: 0, until: 0 });
        closePinModal();
        CB.setTeacherMode();
        return;
      }
      if (btn) { btn.disabled = false; btn.textContent = '확인'; }
      var cur = readFail();
      var next = (cur.until && Date.now() < cur.until) ? cur : { n: cur.n, until: 0 };
      next.n = (next.n || 0) + 1;
      if (next.n >= MAX_FAIL) {
        next.n = 0;
        next.until = Date.now() + LOCK_SECONDS * 1000;
        writeFail(next);
        if (inp) inp.value = '';
        shakeField();
        startCountdown();
      } else {
        writeFail(next);
        if (inp) inp.value = '';
        pinMsg('비밀번호가 맞지 않아요 <small>(' + (MAX_FAIL - next.n) + '회 더 틀리면 15초 동안 잠겨요)</small>', 'err');
        shakeField();
        if (inp) { try { inp.focus(); } catch (e) { } }
      }
    }).catch(function () {
      pinBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '확인'; }
      pinMsg('확인 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.', 'err');
    });
  }

  function togglePinEye() {
    var inp = $('pinInput');
    var btn = $('btnPinEye');
    if (!inp) return;
    var show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
      btn.textContent = show ? '🙈' : '👁️';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
      btn.title = show ? '비밀번호 숨기기' : '비밀번호 보기';
    }
    try { inp.focus(); } catch (e) { }
  }

  /* ---------- 교사 설정 카드 (모으기 탭) ---------- */
  function renderLockUI() {
    var c = loadLock();
    var badge = $('lockBadge');
    if (badge) {
      if (c.off) { badge.className = 'lock-badge off'; badge.textContent = '잠금 꺼짐'; }
      else if (c.custom) { badge.className = 'lock-badge custom'; badge.textContent = '직접 설정됨'; }
      else { badge.className = 'lock-badge default'; badge.textContent = '기본값(1234) 사용 중'; }
    }
    var tg = $('btnLockToggle');
    if (tg) tg.textContent = c.off ? '🔐 잠금 켜기' : '🔓 잠금 끄기';
    var st = $('lockStatus');
    if (st) {
      if (c.off) {
        st.className = 'lock-status off';
        st.innerHTML = '지금은 <b>잠금이 꺼져</b> 있어요 — <b>선생님 페이지(teacher.html)</b>를 열면 비밀번호 없이 바로 들어갈 수 있어요. 학생 배포 링크에 <code>pk=off</code>가 붙어요.';
      } else if (c.custom) {
        st.className = 'lock-status on';
        st.innerHTML = '🟢 <b>직접 설정한 비밀번호</b> 사용 중 — 선생님 페이지를 열 때 이 비밀번호를 물어봐요. 학생 배포 링크에 해시 앞 16자리 <code>pk=' + esc(c.hash.slice(0, PREFIX_LEN)) + '</code>가 자동으로 붙어요. 평문 비밀번호는 링크에 들어가지 않아요.';
      } else {
        st.className = 'lock-status def';
        st.innerHTML = '🔐 <b>기본 비밀번호(1234)</b> 사용 중 — 선생님 페이지(teacher.html)를 열 때 물어봐요. 기본값일 때는 링크에 <code>pk=</code> 값이 붙지 않아요. 비밀번호를 바꾸면 링크에도 자동으로 반영돼요.';
      }
    }
  }
  CB.renderLockUI = renderLockUI;

  function setChgMsg(text) {
    var el = $('pinChgMsg');
    if (!el) return;
    el.className = 'pin-msg' + (text ? ' err' : '');
    el.innerHTML = text || '';
  }

  function openChangePinModal() {
    var c = loadLock();
    var on = !c.off;
    var html =
      '<div class="pin-modal" id="pinChangeModal">' +
        '<span class="pin-badge">🔐 선생님 모드 비밀번호</span>' +
        '<h3>비밀번호 변경</h3>' +
        (on ? '<p>현재 비밀번호를 확인한 뒤 새 비밀번호(4~12자)를 두 번 입력해 주세요.</p>'
            : '<p>지금은 <b>잠금이 꺼져</b> 있어요. 새 비밀번호를 정하면 잠금이 다시 켜져요.</p>') +
        (on ? '<label class="pin-label" for="pinCur">현재 비밀번호</label>' +
              '<input type="password" id="pinCur" class="pin-chg-input" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="현재 비밀번호">' : '') +
        '<label class="pin-label" for="pinNew">새 비밀번호 <small>(4~12자 · 숫자 또는 영문)</small></label>' +
        '<input type="password" id="pinNew" class="pin-chg-input" maxlength="12" autocomplete="new-password" autocapitalize="off" spellcheck="false" placeholder="새 비밀번호">' +
        '<label class="pin-label" for="pinNew2">새 비밀번호 확인</label>' +
        '<input type="password" id="pinNew2" class="pin-chg-input" maxlength="12" autocomplete="new-password" autocapitalize="off" spellcheck="false" placeholder="새 비밀번호 한 번 더">' +
        '<div class="pin-msg" id="pinChgMsg" aria-live="assertive"></div>' +
        '<p class="pin-fine">🔒 비밀번호는 SHA-256 해시로만 저장되고, 공유 링크·QR에는 해시 앞 16자리(<code>pk=</code>)만 들어가요. 평문 비밀번호는 어디에도 남지 않아요.</p>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn ghost" data-mact="close">취소</button>' +
          '<button type="button" class="btn primary" id="btnPinChgSave" data-mact="pin-change-save">💾 비밀번호 저장</button>' +
        '</div>' +
      '</div>';
    CB.openModal(html, false);
    pinModalOpen = false;
    pinBusy = false;
    var first = $(on ? 'pinCur' : 'pinNew');
    if (first) setTimeout(function () { try { first.focus(); } catch (e) { } }, 40);
    ['pinCur', 'pinNew', 'pinNew2'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); savePinChange(); } });
    });
  }
  CB.openChangePinModal = openChangePinModal;

  function savePinChange() {
    if (pinBusy) return;
    var c = loadLock();
    var on = !c.off;
    var cur = on ? String(($('pinCur') || {}).value || '') : '';
    var n1 = String(($('pinNew') || {}).value || '');
    var n2 = String(($('pinNew2') || {}).value || '');
    if (on) {
      if (!cur) { setChgMsg('현재 비밀번호를 입력해 주세요.'); var fc = $('pinCur'); if (fc) fc.focus(); return; }
    }
    if (!/^[0-9A-Za-z]{4,12}$/.test(n1)) { setChgMsg('새 비밀번호는 4~12자의 숫자 또는 영문으로 정해 주세요. (공백·기호는 안 돼요)'); var fn = $('pinNew'); if (fn) fn.focus(); return; }
    if (n1 !== n2) { setChgMsg('새 비밀번호가 서로 달라요. 같은 비밀번호를 두 번 입력해 주세요.'); var f2 = $('pinNew2'); if (f2) f2.focus(); return; }

    pinBusy = true;
    var btn = $('btnPinChgSave');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    var checkCur = on ? CB.sha256Hex(cur).then(function (h) { return h.slice(0, PREFIX_LEN) === c.hash.slice(0, PREFIX_LEN); })
                      : Promise.resolve(true);
    checkCur.then(function (curOk) {
      if (!curOk) {
        pinBusy = false;
        if (btn) { btn.disabled = false; btn.textContent = '💾 비밀번호 저장'; }
        setChgMsg('현재 비밀번호가 맞지 않아요.');
        var fcur = $('pinCur'); if (fcur) { fcur.value = ''; try { fcur.focus(); } catch (e) { } }
        return;
      }
      return CB.sha256Hex(n1).then(function (hex) {
        pinBusy = false;
        var isDefault = hex === DEFAULT_HASH;
        saveLock({ v: 1, hash: hex, custom: !isDefault, off: false });
        CB.closeModal();
        renderLockUI();
        if (CB.renderShareUI) CB.renderShareUI();
        writeFail({ n: 0, until: 0 });
        if (isDefault) CB.toast('기본값(1234)과 같은 비밀번호예요 — 기본 상태로 저장했어요', 3200);
        else CB.toast('🔐 비밀번호를 바꿨어요 — 공유 링크·QR에도 새 비밀번호가 적용돼요. 학생들에게 새 링크·QR을 보여 주세요.', 4200);
      });
    }).catch(function () {
      pinBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '💾 비밀번호 저장'; }
      setChgMsg('저장 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.');
    });
  }
  CB.savePinChange = savePinChange;

  function askLockOff() {
    CB.openModal('<h3>🔐 선생님 페이지 잠금을 끌까요?</h3>' +
      '<p>끄면 <b>선생님 페이지(teacher.html)</b>를 열 때 비밀번호를 묻지 않아요. 학생 배포 링크에는 <code>pk=off</code>가 붙어 학생 태블릿에서도 잠금이 꺼져요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button>' +
      '<button type="button" class="btn accent" data-mact="pin-lock-off-go">잠금 끄기</button></div>', false);
  }
  CB.askLockOff = askLockOff;

  function doLockOff() {
    var c = loadLock(); c.off = true; saveLock(c);
    CB.closeModal(); renderLockUI();
    if (CB.renderShareUI) CB.renderShareUI();
    CB.toast('🔓 선생님 모드 잠금을 껐어요 — 공유 링크에 pk=off가 붙어요', 3200);
  }
  CB.doLockOff = doLockOff;

  function toggleLock() {
    var c = loadLock();
    if (c.off) {
      c.off = false; saveLock(c);
      renderLockUI();
      if (CB.renderShareUI) CB.renderShareUI();
      CB.toast('🔐 선생님 모드 잠금을 다시 켰어요', 3000);
    } else askLockOff();
  }
  CB.toggleLock = toggleLock;

  function askReset() {
    CB.openModal('<h3>↩️ 기본값(1234)으로 초기화할까요?</h3>' +
      '<p>직접 정한 비밀번호를 지우고 <b>기본 비밀번호(1234)</b>로 되돌려요. 잠금도 다시 켜지고, 공유 링크·QR의 <code>pk=</code> 값도 사라져요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">취소</button>' +
      '<button type="button" class="btn accent" data-mact="pin-reset-go">초기화</button></div>', false);
  }
  CB.askLockReset = askReset;

  function doLockReset() {
    saveLock(defaultLock());
    writeFail({ n: 0, until: 0 });
    CB.closeModal(); renderLockUI();
    if (CB.renderShareUI) CB.renderShareUI();
    CB.toast('↩️ 기본값(1234)으로 초기화했어요', 3200);
  }
  CB.doLockReset = doLockReset;

  /* ---------- v4: 선생님 전용 페이지(teacher.html) 진입 게이트 ---------- */
  var gateOpen = false, gateTimer = null, gateBusy = false, gateShakeTimer = null;

  function gateEl(id) { return document.getElementById(id); }
  function gateSetMsg(html, cls) {
    var el = gateEl('gateMsg');
    if (!el) return;
    el.className = 'pin-msg gate-msg' + (cls ? ' ' + cls : '');
    el.innerHTML = html || '';
  }
  function gateShake() {
    var wrap = gateEl('gateFieldWrap');
    if (!wrap) return;
    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
    clearTimeout(gateShakeTimer);
    gateShakeTimer = setTimeout(function () { wrap.classList.remove('shake'); }, 520);
  }
  function gateControls(disabled) {
    var inp = gateEl('gatePin'), btn = gateEl('btnGateSubmit');
    if (inp) inp.disabled = !!disabled;
    if (btn) { btn.disabled = !!disabled; btn.textContent = disabled ? '잠시 후 다시' : '🔓 들어가기'; }
  }
  function stopGateTimer() { if (gateTimer) { clearInterval(gateTimer); gateTimer = null; } }
  function gateCountdown() {
    stopGateTimer();
    var f = readFail();
    if (!f.until) { gateControls(false); return; }
    gateControls(true);
    function tick() {
      var left = Math.ceil((f.until - Date.now()) / 1000);
      if (left <= 0) {
        stopGateTimer();
        writeFail({ n: 0, until: 0 });
        gateControls(false);
        gateSetMsg('✅ 이제 다시 입력할 수 있어요.', 'ok');
        var inp = gateEl('gatePin'); if (inp) { inp.value = ''; try { inp.focus(); } catch (e) { } }
        return;
      }
      gateSetMsg('🔒 <b>5회 연속 틀려서 잠겼어요.</b> <span id="gateCount">' + left + '</span>초 뒤에 다시 시도할 수 있어요.', 'lock');
      var cEl = gateEl('gateCount');
      if (cEl) cEl.textContent = String(left);
    }
    tick();
    gateTimer = setInterval(tick, 250);
  }
  function gateUnlock() {
    stopGateTimer();
    gateOpen = false;
    gateBusy = false;
    try { sessionStorage.setItem(GATE_SESSION_KEY, '1'); } catch (e) { }
    writeFail({ n: 0, until: 0 });
    var g = gateEl('teacherGate');
    if (g) { g.classList.add('hidden'); g.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('teacher-locked');
    var inp = gateEl('gatePin'); if (inp) { inp.value = ''; inp.disabled = false; }
    if (CB.onTeacherUnlocked) CB.onTeacherUnlocked();
  }
  function gateAttempt() {
    if (!gateOpen || gateBusy) return;
    var f = readFail();
    if (Date.now() < f.until) { gateCountdown(); return; }
    var inp = gateEl('gatePin');
    var pin = inp ? String(inp.value || '') : '';
    if (!pin) { gateSetMsg('비밀번호를 입력해 주세요.', 'err'); gateShake(); if (inp) inp.focus(); return; }
    var prefix = effectivePrefix();
    if (!prefix) { gateUnlock(); return; }
    gateBusy = true;
    var btn = gateEl('btnGateSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    CB.sha256Hex(pin).then(function (hex) {
      gateBusy = false;
      if (hex.slice(0, PREFIX_LEN) === prefix) { gateUnlock(); return; }
      if (btn) { btn.disabled = false; btn.textContent = '🔓 들어가기'; }
      var cur = readFail();
      var next = (cur.until && Date.now() < cur.until) ? cur : { n: cur.n, until: 0 };
      next.n = (next.n || 0) + 1;
      if (next.n >= MAX_FAIL) {
        next.n = 0;
        next.until = Date.now() + LOCK_SECONDS * 1000;
        writeFail(next);
        if (inp) inp.value = '';
        gateShake();
        gateCountdown();
      } else {
        writeFail(next);
        if (inp) inp.value = '';
        gateSetMsg('비밀번호가 맞지 않아요 <small>(' + (MAX_FAIL - next.n) + '회 더 틀리면 15초 동안 잠겨요)</small>', 'err');
        gateShake();
        if (inp) { try { inp.focus(); } catch (e) { } }
      }
    }).catch(function () {
      gateBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '🔓 들어가기'; }
      gateSetMsg('확인 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.', 'err');
    });
  }
  function gateToggleEye() {
    var inp = gateEl('gatePin'), btn = gateEl('btnGateEye');
    if (!inp) return;
    var show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
      btn.textContent = show ? '🙈' : '👁️';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
      btn.title = show ? '비밀번호 숨기기' : '비밀번호 보기';
    }
    try { inp.focus(); } catch (e) { }
  }
  CB.initTeacherGate = function () {
    var g = gateEl('teacherGate');
    if (!g) return;
    var already = false;
    try { already = sessionStorage.getItem(GATE_SESSION_KEY) === '1'; } catch (e) { }
    if (already) { gateUnlock(); return; }
    gateOpen = true;
    document.body.classList.add('teacher-locked');
    g.classList.remove('hidden');
    g.setAttribute('aria-hidden', 'false');
    var inp = gateEl('gatePin');
    if (inp) {
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gateAttempt(); } });
      inp.addEventListener('input', function () {
        if (!readFail().until) {
          var m = gateEl('gateMsg');
          if (m && m.className.indexOf('err') >= 0) gateSetMsg('', '');
        }
      });
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 60);
    }
    var sb = gateEl('btnGateSubmit'); if (sb) sb.addEventListener('click', gateAttempt);
    var eb = gateEl('btnGateEye'); if (eb) eb.addEventListener('click', gateToggleEye);
    if (Date.now() < readFail().until) gateCountdown();
  };
  CB.gateUnlock = gateUnlock;

  /* ---------- 모달 액션 체인 ---------- */
  var prevModalAct = CB.onModalAct;
  CB.onModalAct = function (act, btn) {
    if (act === 'pin-submit') { attemptPin(); return; }
    if (act === 'pin-eye') { togglePinEye(); return; }
    if (act === 'pin-change-save') { savePinChange(); return; }
    if (act === 'pin-lock-off-go') { doLockOff(); return; }
    if (act === 'pin-reset-go') { doLockReset(); return; }
    if (prevModalAct) prevModalAct(act, btn);
  };

  /* ---------- 초기화 ---------- */
  function on(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }

  CB.initLock = function () {
    on('btnLockChange', openChangePinModal);
    on('btnLockToggle', toggleLock);
    on('btnLockReset', askReset);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !pinModalOpen) return;
      var modal = $('modal');
      if (!modal || !modal.classList.contains('open')) return;
      e.preventDefault();
      closePinModal();
    });
    renderLockUI();
    if (CB.renderShareUI) CB.renderShareUI();
    // v4: 선생님 전용 페이지면 PIN 게이트부터
    CB.initTeacherGate();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { CB.initLock(); }, 0); });
  } else {
    setTimeout(function () { CB.initLock(); }, 0);
  }
})(typeof window !== 'undefined' ? window : this);
