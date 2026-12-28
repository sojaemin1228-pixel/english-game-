/* ==========================================================================
   inbox.js — v3 실시간 제출함 (Google Sheets · Apps Script) 연결 · 학생 제출 · 교사 불러오기
   - 교사: 모으기 탭 Step 0 카드에서 Apps Script 웹앱 URL 입력 → 연결 테스트 → 저장
           (URL은 이 브라우저 localStorage에만 저장 · 공유 링크의 submit= 파라미터로 학생에게 전달)
   - 학생: 📤 선생님께 제출하기 → text/plain charset=utf-8 JSON POST (CORS preflight 회피)
   - 교사: 🔄 제출함 불러오기(GET, JSON 실패 시 JSONP 자동 전환) → 누적 병합 + 중복/업데이트 감지
   - 개인 이메일·실명·학교명·전화번호는 코드에 하드코딩하지 않아요.
   ========================================================================== */
(function (global) {
  'use strict';
  var CB = global.CB;
  var $ = CB.$;
  var esc = CB.esc;
  var state = CB.state;

  var SYNC_INTERVAL = 30000;
  // v4: 설정 제로 — 앱에 내장된 기본 제출함(Google Apps Script 웹앱 /exec).
  //   localStorage가 비어 있는 새 기기·학생 태블릿에서도 열자마자 🟢 연결됨으로 동작해요.
  //   교사가 다른 주소로 바꾸고 싶으면 모으기 탭의 「고급 · 제출함 주소 변경」에서 언제든 교체할 수 있어요.
  var DEFAULT_SUBMIT_URL = 'https://script.google.com/macros/s/AKfycbw0985wkww913CqhkU78ySITcMg3drzIhSwmJDTSYzp_JWOwkCKov6xLIsPIQjXTgBM0g/exec';
  CB.DEFAULT_SUBMIT_URL = DEFAULT_SUBMIT_URL;
  var autoTimer = null;
  var syncInboxPromise = null;
  var jsonpSeq = 0;
  var inboxMsg = null;      // { type: 'ok'|'err'|'wait', html: '...' }
  var inboxBusy = false;

  /* ---------- Apps Script Code.gs (원클릭 복사 · Code.gs 파일 저장용) ---------- */
  var GS_CODE = `/**
 * 한 글 한 페이지 — 학급 문집 제출함 (Google Apps Script · Code.gs)
 *
 * 사용법
 *  1) Google 스프레드시트를 새로 만들고 메뉴 [확장 프로그램 > Apps Script]를 엽니다.
 *  2) 기본 코드를 모두 지우고 이 코드를 그대로 붙여넣은 뒤 저장합니다.
 *  3) [배포 > 새 배포] → 유형: 웹 앱
 *       · 다음 사용자 권한으로 실행: 나
 *       · 액세스 권한이 있는 사용자: 모든 사용자
 *     로 배포하고, 나온 웹 앱 URL(.../exec)을 문집 앱 [모으기 > Step 0]에 붙여넣습니다.
 *
 * 시트 첫 행 헤더(자동 생성):
 *  submittedAt, clientId, number, nickname, genre, title, body, mood, style, motif, palette, font, align, layout, classCode, status
 */

// 저장 방식: 'append' = 제출할 때마다 새 행을 누적(이력 보존, 앱에서 같은 clientId를 최신으로 합쳐요)
//           'upsert' = 같은 clientId를 최신 내용으로 한 행만 유지
// (학생 앱이 보내는 saveMode 값이 있으면 그 값이 우선합니다)
var SAVE_MODE = 'append';

var HEADERS = ['submittedAt', 'clientId', 'number', 'nickname', 'genre', 'title', 'body', 'mood', 'style', 'motif', 'palette', 'font', 'align', 'layout', 'classCode', 'status'];
var FIELDS = HEADERS;

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheets()[0]; // 첫 시트
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#f3e7d4');
    sh.setFrozenRows(1);
  } else {
    var first = sh.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (String(first[1] || '') !== 'clientId') {
      sh.insertRowBefore(1);
      sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      sh.setFrozenRows(1);
    }
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rowToItem_(row) {
  var o = {};
  for (var i = 0; i < FIELDS.length; i++) {
    var v = row[i];
    if (v instanceof Date) v = v.toISOString();
    o[FIELDS[i]] = v == null ? '' : String(v);
  }
  return o;
}

// 전체 제출 목록 반환 — JSON 또는 JSONP(?callback=이름)
function doGet(e) {
  var cb = e && e.parameter && e.parameter.callback ? String(e.parameter.callback).replace(/[^A-Za-z0-9_.$]/g, '').slice(0, 80) : '';
  try {
    var sh = getSheet_();
    var last = sh.getLastRow();
    var items = [];
    if (last > 1) {
      var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][1] || '') === '' && String(rows[i][6] || '') === '') continue; // 빈 행 건너뛰기
        items.push(rowToItem_(rows[i]));
      }
    }
    var payload = { ok: true, mode: SAVE_MODE, count: items.length, items: items, serverTime: new Date().toISOString() };
    if (cb) {
      return ContentService.createTextOutput(cb + '(' + JSON.stringify(payload) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return json_(payload);
  } catch (err) {
    var fail = { ok: false, error: String((err && err.message) || err) };
    if (cb) return ContentService.createTextOutput(cb + '(' + JSON.stringify(fail) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
    return json_(fail);
  }
}

// 제출 1건 저장 — 본문은 text/plain;charset=utf-8 JSON (CORS 사전 요청 없음)
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '';
    var data = {};
    try { data = JSON.parse(raw || '{}'); } catch (parseErr) { data = (e && e.parameter) ? e.parameter : {}; }
    var mode = String(data.saveMode || SAVE_MODE || 'append').toLowerCase() === 'upsert' ? 'upsert' : 'append';

    var sh = getSheet_();
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var now = new Date().toISOString();
      var row = FIELDS.map(function (k) {
        if (k === 'submittedAt') return String(data.submittedAt || now);
        if (k === 'status') return String(data.status || 'submitted');
        var v = data[k];
        return v == null ? '' : String(v);
      });

      var action = 'append';
      if (mode === 'upsert') {
        var last = sh.getLastRow();
        var found = -1;
        if (data.clientId && last > 1) {
          var ids = sh.getRange(2, 2, last - 1, 1).getValues();
          for (var i = ids.length - 1; i >= 0; i--) {
            if (String(ids[i][0]) === String(data.clientId)) { found = i + 2; break; }
          }
        }
        if (found > 0) {
          sh.getRange(found, 1, 1, FIELDS.length).setValues([row]);
          action = 'update';
        } else {
          sh.appendRow(row);
        }
      } else {
        sh.appendRow(row);
      }
      var count = Math.max(0, sh.getLastRow() - 1);
      return json_({ ok: true, action: action, mode: mode, count: count, item: rowToItem_(row) });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}
`.trim();
  CB.GS_CODE = GS_CODE;

  /* ---------- 작은 도우미 ---------- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function hhmm(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }
  function isLocalUrl(u) { return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(u); }

  CB.isValidSubmitUrl = function (u) {
    u = String(u || '').trim();
    if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_\-]+\/exec(\?[^\s]*)?$/i.test(u)) return true;
    if (isLocalUrl(u)) return true; // 로컬 테스트 서버용
    return false;
  };
  CB.getShareSubmitURL = function () {
    // v4: 교사가 '기본 제출함이 아닌' 다른 주소로 바꿨을 때만 링크에 싣기
    return CB.getCustomSubmitUrl();
  };
  CB.getCustomSubmitUrl = function () {
    var u = state.submit && state.submit.url ? String(state.submit.url).trim() : '';
    if (!u || !CB.isValidSubmitUrl(u)) return '';
    return u === DEFAULT_SUBMIT_URL ? '' : u;
  };
  // 이 화면이 실제로 제출·수합에 쓰는 주소: 링크/테스트 오버라이드(?submit=) → 교사가 바꾼 주소 → 기본 내장 주소
  CB.getEffectiveSubmitUrl = function () {
    if (CB.ui.submitUrl && CB.isValidSubmitUrl(CB.ui.submitUrl)) return CB.ui.submitUrl;
    var u = state.submit && state.submit.url ? String(state.submit.url).trim() : '';
    if (u && CB.isValidSubmitUrl(u)) return u;
    return DEFAULT_SUBMIT_URL;
  };
  CB.isUsingDefaultSubmit = function () {
    return CB.getEffectiveSubmitUrl() === DEFAULT_SUBMIT_URL;
  };
  CB.getShareMail = function () {
    var s = state.submit || {};
    return (s.emailOn && isEmail(s.email)) ? String(s.email).trim() : '';
  };

  // 학생: 링크의 submit=/mail=/sm= 가 우선, 없으면 교사가 바꾼 주소, 그것도 없으면 기본 내장 제출함
  CB.getSubmitTarget = function () {
    var url = CB.getEffectiveSubmitUrl();
    var email = '';
    if (CB.ui.mailTo && isEmail(CB.ui.mailTo)) email = String(CB.ui.mailTo).trim();
    else if (state.submit && state.submit.emailOn && isEmail(state.submit.email)) email = String(state.submit.email).trim();
    var saveMode = CB.ui.saveMode === 'upsert' ? 'upsert' : ((state.submit && state.submit.saveMode === 'upsert') ? 'upsert' : 'append');
    return { url: url, email: email, saveMode: saveMode };
  };

  function makeClientId(seed) {
    var s = (Number(seed) >>> 0).toString(36);
    return 'c' + s + '_' + Math.random().toString(36).slice(2, 8);
  }
  function seedFromClientId(cid) {
    var m = /^c([0-9a-z]{1,7})_/.exec(String(cid || ''));
    if (!m) return null;
    var n = parseInt(m[1], 36);
    return (isFinite(n) && n > 0) ? n : null;
  }
  function hashSeed(str) {
    var h = 7;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = ((h * 31) + str.charCodeAt(i)) >>> 0;
    return h || 7;
  }
  function parseISO(s) {
    var t = Date.parse(String(s || ''));
    return isNaN(t) ? '' : new Date(t).toISOString();
  }
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('응답이 없어요 (시간 초과)')); } }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
                   function (e) { if (!done) { done = true; clearTimeout(timer); reject(e); } });
    });
  }

  /* ---------- 네트워크: 제출함 GET (JSON → 실패 시 JSONP) ---------- */
  function bust(url) { return url + (url.indexOf('?') >= 0 ? '&' : '?') + '_cb=' + Date.now(); }
  function normalizeResp(j) {
    if (!j) throw new Error('빈 응답');
    if (j.ok === false) throw new Error(j.error || '제출함이 오류를 보냈어요');
    var items = Array.isArray(j) ? j : (Array.isArray(j.items) ? j.items : null);
    if (!items) throw new Error('제출함 응답 형식이 달라요');
    return { items: items, count: (j.count != null ? j.count : items.length), mode: j.mode || '' };
  }
  function jsonpInbox(url) {
    return new Promise(function (resolve, reject) {
      var prop = '_jsonpCb_' + (++jsonpSeq);
      var cbName = 'CB.' + prop;
      var s = document.createElement('script');
      var timer = setTimeout(function () { cleanup(); reject(new Error('JSONP 응답 시간 초과')); }, 15000);
      function cleanup() {
        clearTimeout(timer);
        try { delete CB[prop]; } catch (e) { CB[prop] = undefined; }
        if (s.parentNode) s.parentNode.removeChild(s);
      }
      CB[prop] = function (j) {
        cleanup();
        try { resolve(normalizeResp(j)); } catch (e) { reject(e); }
      };
      s.onerror = function () { cleanup(); reject(new Error('JSONP 요청 실패')); };
      s.src = bust(url) + '&callback=' + encodeURIComponent(cbName);
      document.head.appendChild(s);
    });
  }
  function fetchInbox(url) {
    var primary = withTimeout(fetch(bust(url), { method: 'GET', cache: 'no-store', redirect: 'follow' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) { throw new Error('JSON 응답이 아니에요'); }
      return normalizeResp(j);
    }), 15000);
    return primary.catch(function (err) {
      return jsonpInbox(url).catch(function () { throw err; });
    });
  }
  function postSubmit(url, payload) {
    return withTimeout(fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = JSON.parse(t); } catch (e) { }
        if (j && j.ok === false) throw new Error(j.error || '제출함이 거부했어요');
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return j || { ok: true };
      });
    }), 20000);
  }
  function postFormSubmit(email, payload) {
    var url = 'https://formsubmit.co/ajax/' + encodeURIComponent(email);
    var body = {
      _subject: '[학급 문집 제출] ' + (payload.number ? payload.number + '번 ' : '') + (payload.nickname || '') + ' — ' + (payload.title || '작품'),
      _template: 'table',
      _captcha: 'false',
      제출시각: payload.submittedAt,
      번호: payload.number,
      이름: payload.nickname,
      제목: payload.title,
      내용: payload.body,
      장르: payload.genre,
      분위기: payload.mood,
      스타일: payload.style
    };
    return withTimeout(fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }), 12000);
  }

  /* ---------- Step 0 카드 UI (v4: 기본 내장 · 접이식 고급 설정) ---------- */
  function setInboxMsg(type, html) { inboxMsg = html ? { type: type, html: html } : null; paintInboxStatus(); }
  function paintInboxStatus() {
    var st = $('inboxStatus');
    if (!st) return;
    var sub = state.submit || {};
    var eff = CB.getEffectiveSubmitUrl();
    var connected = !!eff;
    var usingDef = CB.isUsingDefaultSubmit();
    if (inboxBusy) { st.className = 'inbox-status wait'; st.innerHTML = '⏳ 연결을 확인하고 있어요…'; return; }
    if (inboxMsg) { st.className = 'inbox-status ' + inboxMsg.type; st.innerHTML = inboxMsg.html; return; }
    if (connected) {
      st.className = 'inbox-status ok';
      st.innerHTML = '🟢 <b>제출함 연결됨</b> — ' + (usingDef
        ? '<b>기본 제출함</b>이 앱에 내장돼 있어 설정 없이 바로 쓸 수 있어요.'
        : '교사가 바꾼 <b>제출함 주소</b>를 쓰고 있어요.') +
        ' 저장 방식: <b>' + (sub.saveMode === 'upsert' ? '최신으로 덮어쓰기(upsert)' : '누적(append)') + '</b>' +
        (sub.lastSyncAt ? ' · 마지막 불러오기 <b>' + hhmm(sub.lastSyncAt) + '</b>' : '') +
        (sub.emailOn && isEmail(sub.email) ? ' · 📧 이메일 사본 켜짐' : '');
    } else {
      st.className = 'inbox-status off';
      st.innerHTML = '아직 주소가 없어요. 아래 칸에 Apps Script 웹앱 URL을 붙여넣어 주세요.';
    }
  }
  function renderInboxUI() {
    var sub = state.submit || {};
    var connected = !!CB.getEffectiveSubmitUrl();
    var usingDef = CB.isUsingDefaultSubmit();
    var badge = $('inboxBadge');
    if (badge) {
      badge.className = 'inbox-badge ' + (connected ? 'on' : 'off');
      badge.textContent = connected ? (usingDef ? '🟢 연결됨 · 기본' : '🟢 연결됨 · 변경됨') : '⚪ 미연결';
    }
    var inp = $('inboxUrlInput');
    if (inp && document.activeElement !== inp) inp.value = (sub.url && CB.isValidSubmitUrl(sub.url)) ? sub.url : CB.getEffectiveSubmitUrl();
    var sm = $('inboxSaveMode');
    if (sm) sm.value = sub.saveMode === 'upsert' ? 'upsert' : 'append';
    var eo = $('inboxEmailOn');
    if (eo) eo.checked = !!sub.emailOn;
    var ei = $('inboxEmailInput');
    if (ei && document.activeElement !== ei) ei.value = sub.email || '';
    var dc = $('btnInboxDisconnect');
    if (dc) dc.classList.toggle('hidden', !CB.getCustomSubmitUrl());
    paintInboxStatus();
  }
  CB.renderInboxUI = renderInboxUI;

  function readInboxForm() {
    return {
      url: (($('inboxUrlInput') || {}).value || '').trim(),
      saveMode: (($('inboxSaveMode') || {}).value === 'upsert') ? 'upsert' : 'append',
      email: (($('inboxEmailInput') || {}).value || '').trim(),
      emailOn: !!($('inboxEmailOn') && $('inboxEmailOn').checked)
    };
  }

  function testInbox() {
    var f = readInboxForm();
    if (!CB.isValidSubmitUrl(f.url)) {
      setInboxMsg('err', '⚠️ URL 형식이 아니에요. <code>https://script.google.com/macros/s/…/exec</code> 주소를 그대로 붙여넣어 주세요.');
      return;
    }
    inboxBusy = true; inboxMsg = null; paintInboxStatus();
    var btn = $('btnInboxTest');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 확인 중…'; }
    fetchInbox(f.url).then(function (res) {
      inboxBusy = false;
      setInboxMsg('ok', '✅ <b>연결 성공!</b> 제출함에 저장된 글이 <b>' + res.items.length + '건</b> 있어요. 이 주소를 쓰려면 <b>💾 저장</b>을 누르세요.');
      CB.toast('연결 성공 · 제출함 ' + res.items.length + '건');
    }).catch(function (err) {
      inboxBusy = false;
      setInboxMsg('err', '😢 연결하지 못했어요: ' + esc((err && err.message) || '응답 없음') +
        ' — 웹 앱 배포에서 <b>액세스 권한: 모든 사용자</b>인지, URL이 <b>…/exec</b>로 끝나는지 확인해 주세요.');
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = '🔌 연결 테스트'; }
    });
  }

  function saveInbox() {
    var f = readInboxForm();
    if (!CB.isValidSubmitUrl(f.url)) {
      setInboxMsg('err', '⚠️ URL 형식이 아니에요. <code>https://script.google.com/macros/s/…/exec</code> 주소를 그대로 붙여넣어 주세요.');
      return;
    }
    if (f.emailOn && !isEmail(f.email)) {
      setInboxMsg('err', '⚠️ 이메일 사본을 켜려면 올바른 이메일 주소를 적어 주세요. (이메일 없이 쓰려면 토글을 끄세요)');
      return;
    }
    var sub = state.submit;
    var oldUrl = sub.url || '';
    var oldEmail = sub.emailOn ? sub.email : '';
    // 기본 내장 주소와 같으면 '' 로 저장 (기본값 사용)
    sub.url = (f.url === DEFAULT_SUBMIT_URL) ? '' : f.url;
    sub.saveMode = f.saveMode;
    sub.email = f.email;
    sub.emailOn = !!(f.emailOn && isEmail(f.email));
    if (oldUrl !== sub.url) { sub.lastSyncAt = 0; sub.lastSyncNew = 0; sub.lastSyncUpd = 0; sub.lastCount = 0; }
    CB.save();
    inboxMsg = null;
    setInboxMsg('ok', sub.url
      ? '💾 저장했어요! 이제 학생은 이 제출함 주소로 글을 보내요. 바꾼 주소는 <b>학생 배포 링크 · QR</b>에도 자동으로 붙어요.'
      : '💾 기본 제출함으로 저장했어요. 설정 없이 바로 제출·수합돼요.');
    renderInboxUI();
    if (CB.renderShareUI) CB.renderShareUI();
    if (CB.renderCollect) CB.renderCollect();
    if (CB.updateStudentSubmitCopy) CB.updateStudentSubmitCopy();
    CB.toast(sub.url ? '제출함 주소를 바꿨어요 — 학생 배포 링크·QR에도 반영돼요' : '기본 제출함을 사용해요 — 설정 없이 바로 제출·수합', 3000);
    if (oldEmail !== (sub.emailOn ? sub.email : '')) CB.toast('📧 이메일 사본 설정도 저장했어요');
  }

  function disconnectInbox() {
    CB.openModal('<h3>↩️ 기본 제출함으로 되돌릴까요?</h3>' +
      '<p>교사가 바꾼 제출함 주소를 지우고, 앱에 내장된 <b>기본 제출함</b>으로 되돌려요. 이미 불러온 작품은 그대로 남아 있어요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="cancel">취소</button>' +
      '<button type="button" class="btn accent" data-mact="inbox-disconnect-go">기본 제출함으로 되돌리기</button></div>');
  }
  function doDisconnect() {
    var sub = state.submit;
    sub.url = ''; sub.lastSyncAt = 0; sub.lastSyncNew = 0; sub.lastSyncUpd = 0; sub.lastCount = 0;
    CB.save();
    CB.closeModal();
    inboxMsg = null;
    setInboxMsg('ok', '↩️ 기본 제출함으로 되돌렸어요 — 설정 없이 바로 제출·수합돼요.');
    renderInboxUI();
    if (CB.renderShareUI) CB.renderShareUI();
    if (CB.renderCollect) CB.renderCollect();
    if (CB.updateStudentSubmitCopy) CB.updateStudentSubmitCopy();
    CB.toast('기본 제출함으로 되돌렸어요');
  }

  function copyGs() {
    CB.copyText(GS_CODE).then(function (ok) {
      CB.toast(ok ? '📋 Apps Script 코드를 복사했어요 — Apps Script 편집기에 붙여넣으세요' : '복사가 안 됐어요. 코드를 길게 눌러 직접 복사해 주세요', 3200);
    });
  }
  function downloadGs() {
    CB.download('Code.gs', GS_CODE, 'text/plain;charset=utf-8');
    CB.toast('Code.gs 파일을 저장했어요 — Apps Script 편집기에서 불러오거나 붙여넣으세요');
  }
  function openGsModal() {
    var html = '<h3>📋 Apps Script 코드 (Code.gs)</h3>' +
      '<p>아래 코드를 <b>전부 복사</b>해 Apps Script 편집기의 기본 코드를 지우고 붙여넣으세요. 첫 실행 때 시트 첫 행에 헤더가 자동으로 생겨요.<br>' +
      '<code>submittedAt, clientId, number, nickname, genre, title, body, mood, style, motif, palette, font, align, layout, classCode, status</code></p>' +
      '<pre class="gs-preview big" id="gsModalCode">' + esc(GS_CODE) + '</pre>' +
      '<div class="notice">✅ <b>배포 설정</b> — 유형: <b>웹 앱</b> · 다음 사용자 권한으로 실행: <b>나</b> · 액세스 권한이 있는 사용자: <b>모든 사용자</b>. 배포 후 나온 <b>웹 앱 URL(…/exec)</b>을 복사해 연결 칸에 붙여넣으세요.<br>' +
      '📦 <b>저장 방식</b> — 기본 <b>append</b>(제출할 때마다 새 행 누적 · 이력 보존). 같은 작품은 <b>clientId</b>로 구분해 앱에서 최신 내용으로 합치고 중복 횟수를 배지로 보여 줘요. <b>upsert</b>를 고르면 같은 clientId를 한 행만 최신으로 덮어써요.</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">닫기</button>' +
      '<button type="button" class="btn accent" data-mact="inbox-copy-gs">📋 코드 전체 복사</button></div>';
    CB.openModal(html, true);
  }

  /* ---------- 학생: 📤 선생님께 제출하기 ---------- */
  function currentEditingWork() {
    if (!CB.ui.editingId) return null;
    return state.works.find(function (x) { return x.id === CB.ui.editingId; }) || null;
  }
  function draftDiffers(w) {
    if (!w || !CB.draft) return false;
    var d = CB.draft;
    return (String(d.title || '').trim() !== String(w.title || '').trim()) ||
      (String(d.body || '').trim() !== String(w.body || '').trim()) ||
      (String(d.authorNo || '') !== String(w.authorNo || '')) ||
      (String(d.authorName || '').trim() !== String(w.authorName || '').trim());
  }

  CB.renderSubmitStatus = function () {
    var box = $('submitStatus');
    var btn = $('btnSubmit');
    var target = CB.getSubmitTarget();
    var w = currentEditingWork();
    var sending = !!(w && CB.ui.submittingId === w.id);
    var html = '', cls = '';

    if (sending) {
      cls = 'wait';
      html = '⏳ <b>제출하는 중…</b> 잠시만 기다려 주세요.';
    } else if (w && w.submittedAt) {
      var viaEmail = w.submitVia === 'email';
      var differs = draftDiffers(w);
      cls = 'ok';
      html = '✅ <b>' + (viaEmail ? '이메일로 제출 완료' : '선생님께 제출 완료') + '! (' + hhmm(w.submittedAt) + ')</b>' +
        (differs ? ' · 고친 내용이 있어요 → <b>다시 제출하기</b>를 누르면 최신 글로 올라가요.' : '');
    } else if (target.url) {
      cls = 'ready';
      html = '📡 제출함 연결됨 — <b>📤 선생님께 제출하기</b>를 누르면 선생님 제출함으로 바로 보내져요.';
    } else if (target.email) {
      cls = 'ready';
      html = '📧 이메일 제출 연결됨 — <b>📤 선생님께 제출하기</b>를 누르면 선생님 이메일로 보내져요. (자동 불러오기는 안 돼요)';
    } else {
      cls = 'off';
      html = '📡 아직 제출함이 연결되지 않았어요 — 버튼을 누르면 <b>QR · 조각으로 내보내는 방법</b>을 알려 드려요.';
    }
    if (box) { box.className = 'submit-status ' + cls; box.innerHTML = html; }
    if (btn) {
      btn.disabled = sending;
      if (sending) btn.textContent = '⏳ 제출하는 중…';
      else if (w && w.submittedAt) btn.textContent = draftDiffers(w) ? '📤 다시 제출하기 (수정 내용)' : '📤 선생님께 다시 제출하기';
      else btn.textContent = '📤 선생님께 제출하기';
    }
  };

  function openNotConnectedModal(workId) {
    var html = '<h3>📡 아직 선생님이 제출함을 연결하지 않았어요</h3>' +
      '<p>선생님이 <b>실시간 제출함(Google 스프레드시트)</b>을 아직 연결하지 않아서 지금은 바로 보낼 수 없어요.</p>' +
      '<p>대신 <b>📤 QR / 조각으로 내보내기</b>를 누르면 QR과 조각이 나와요. 선생님이 <b>모으기</b> 탭에서 QR을 찍거나 조각을 붙여넣으면 글이 문집에 차곡차곡 쌓여요.</p>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn ghost" data-mact="close">닫기</button>' +
        '<button type="button" class="btn accent" data-mact="submit-goqr" data-id="' + esc(workId || '') + '">📤 QR / 조각으로 내보내기</button>' +
      '</div>';
    CB.openModal(html, true);
  }
  function openFailModal(workId, errMsg) {
    var html = '<h3>😢 제출하지 못했어요</h3>' +
      '<p>인터넷 연결이 약하거나 제출함 주소가 바뀌었을 수 있어요. 잠시 뒤 <b>다시 시도</b>해 보세요. 급하면 <b>QR / 조각으로 내보내기</b>로 선생님께 보여 줘도 돼요.</p>' +
      '<p class="submit-err">오류: ' + esc(errMsg || '알 수 없는 오류') + '</p>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn ghost" data-mact="submit-goqr" data-id="' + esc(workId || '') + '">📤 QR / 조각으로 내보내기</button>' +
        '<button type="button" class="btn accent" data-mact="submit-retry" data-id="' + esc(workId || '') + '">🔄 다시 시도</button>' +
        '<button type="button" class="btn ghost" data-mact="close">닫기</button>' +
      '</div>';
    CB.openModal(html, true);
  }

  function buildPayload(w, target) {
    return {
      submittedAt: new Date().toISOString(),
      clientId: w.clientId,
      number: String(w.authorNo || ''),
      nickname: String(w.authorName || ''),
      genre: w.genre,
      title: w.title,
      body: String(w.body || '').trim(),
      mood: w.theme,
      style: w.style,
      motif: w.subject,
      palette: w.palette,
      font: w.font,
      align: w.align,
      layout: w.layout,
      classCode: CB.ui.classCode || (state.share && state.share.classCode) || '',
      status: 'submitted',
      saveMode: target.saveMode,
      seed: w.seed,
      source: 'class-book-v4'
    };
  }

  CB.submitWork = function (workId, opts) {
    opts = opts || {};
    if (!state.submit) state.submit = CB.defaultSubmit();
    var w = null;
    if (workId) {
      w = state.works.find(function (x) { return x.id === workId; });
    } else {
      w = CB.saveWork({ silent: true });
      if (!w) return;
    }
    if (!w) { CB.toast('작품을 찾지 못했어요'); return; }
    if (CB.ui.submittingId) { CB.toast('지금 제출하고 있어요. 잠시만요…'); return; }

    var target = CB.getSubmitTarget();
    if (!target.url && !target.email) { openNotConnectedModal(w.id); return; }

    if (!w.clientId) w.clientId = makeClientId(w.seed);
    var payload = buildPayload(w, target);

    CB.ui.submittingId = w.id;
    CB.ui.submitError = '';
    if (CB.renderGallery) CB.renderGallery();
    CB.renderSubmitStatus();

    var job;
    if (target.url) {
      job = postSubmit(target.url, payload).then(function (resp) {
        if (target.email) { postFormSubmit(target.email, payload).catch(function () { }); }
        return { via: 'sheet', resp: resp };
      });
    } else {
      job = postFormSubmit(target.email, payload).then(function () { return { via: 'email' }; });
    }

    job.then(function (res) {
      CB.ui.submittingId = null;
      w.submittedAt = payload.submittedAt;
      w.submitCount = (w.submitCount || 0) + 1;
      w.submitVia = res.via;
      w.updatedAt = w.updatedAt || payload.submittedAt;
      CB.save();
      if (CB.renderGallery) CB.renderGallery();
      CB.updateCounts();
      if (CB.renderCollect) CB.renderCollect();
      CB.renderSubmitStatus();
      var msg = res.via === 'email'
        ? ('📧 이메일로 제출 완료! (' + hhmm(payload.submittedAt) + ')')
        : ('✅ 선생님께 제출 완료! (' + hhmm(payload.submittedAt) + ')');
      CB.toast(msg, 3600);
      if (opts.auto === false) return;
    }).catch(function (err) {
      CB.ui.submittingId = null;
      CB.ui.submitError = (err && err.message) ? err.message : String(err || '알 수 없는 오류');
      if (CB.renderGallery) CB.renderGallery();
      CB.renderSubmitStatus();
      openFailModal(w.id, CB.ui.submitError);
    });
  };

  /* ---------- 교사: 🔄 제출함 불러오기 (누적 병합) ---------- */
  function groupLatest(items) {
    var byKey = {}, order = [];
    items.forEach(function (it) {
      if (!it) return;
      var cid = String(it.clientId || '').trim();
      var key = cid ? ('c:' + cid) : ('k:' + [it.number || '', it.title || '', String(it.body || '').trim()].join('|'));
      var ts = Date.parse(String(it.submittedAt || '')) || 0;
      var rec = byKey[key];
      if (!rec) {
        rec = { key: key, latest: it, count: 0, ts: ts };
        byKey[key] = rec;
        order.push(rec);
      }
      rec.count++;
      if (ts >= rec.ts) { rec.ts = ts; rec.latest = it; }
    });
    return order;
  }

  function validatedFromItem(it, key) {
    var cid = String(it.clientId || '').trim();
    var seed = (it.seed != null && isFinite(Number(it.seed)) && Number(it.seed) > 0) ? (Number(it.seed) >>> 0) : (seedFromClientId(cid) || hashSeed(key));
    var tmp = CB.normalizeWork({
      genre: it.genre, title: String(it.title || '').slice(0, 60), body: String(it.body || ''),
      authorNo: String(it.number || '').replace(/[^0-9]/g, '').slice(0, 3),
      authorName: String(it.nickname || '').slice(0, 12),
      theme: it.mood, style: it.style, subject: it.motif, palette: it.palette,
      font: it.font, align: it.align, layout: it.layout, seed: seed,
      manualTheme: true, styleTouched: true, subjectTouched: true
    });
    return tmp;
  }
  var COPY_FIELDS = ['genre', 'title', 'body', 'authorNo', 'authorName', 'theme', 'style', 'subject', 'palette', 'font', 'align', 'layout', 'seed'];

  CB.noteDeletedWork = function (w) {
    if (!w || !w.clientId || !w.submittedAt) return;
    if (!state.submit) state.submit = CB.defaultSubmit();
    var arr = state.submit.deletedClientIds || (state.submit.deletedClientIds = []);
    if (arr.indexOf(w.clientId) < 0) arr.push(w.clientId);
    if (arr.length > 500) arr.splice(0, arr.length - 500);
  };

  function mergeInbox(items) {
    var groups = groupLatest(items || []);
    var deleted = (state.submit && state.submit.deletedClientIds) || [];
    var added = 0, updated = 0, unchanged = 0, skipped = 0;
    groups.forEach(function (g) {
      var it = g.latest;
      var cid = String(it.clientId || '').trim();
      if (cid && deleted.indexOf(cid) >= 0) { skipped++; return; }
      var no = String(it.number || '').trim();
      var title = String(it.title || '').trim();
      var body = String(it.body || '').trim();
      var iso = parseISO(it.submittedAt) || new Date().toISOString();
      var tmp = validatedFromItem(it, g.key);
      var existing = null;
      if (cid) existing = state.works.find(function (x) { return x.clientId === cid; });
      if (!existing) {
        existing = state.works.find(function (x) {
          return String(x.authorNo || '') === no && String(x.title || '').trim() === title && String(x.body || '').trim() === body;
        });
      }
      if (existing) {
        var prevTs = Date.parse(existing.submittedAt || '') || 0;
        var newTs = Date.parse(iso) || 0;
        if (!existing.submittedAt || newTs > prevTs) {
          COPY_FIELDS.forEach(function (k) { existing[k] = tmp[k]; });
          existing.clientId = cid || existing.clientId;
          existing.submittedAt = iso;
          existing.submitCount = g.count;
          if (!existing.collectedAt) existing.collectedAt = iso;
          updated++;
        } else {
          // 같은 제출이거나 더 오래된 행 → 교사가 고친 내용(내용·오타 수정)을 덮어쓰지 않음
          if (g.count > (existing.submitCount || 0)) existing.submitCount = g.count;
          unchanged++;
        }
      } else {
        var w = CB.normalizeWork(Object.assign({}, tmp, {
          id: CB.uid('w'), createdAt: iso, updatedAt: iso, collectedAt: iso,
          review: 'pending', selected: false, hidden: false, exported: false, sticker: '',
          clientId: cid, submittedAt: iso, submitCount: g.count
        }));
        state.works.push(w);
        added++;
      }
    });
    return { added: added, updated: updated, unchanged: unchanged, skipped: skipped, groups: groups.length, rows: (items || []).length };
  }
  CB.mergeInboxItems = mergeInbox;

  CB.syncInbox = function (opts) {
    opts = opts || {};
    if (syncInboxPromise) return syncInboxPromise;
    var sub = state.submit || {};
    var syncUrl = CB.getEffectiveSubmitUrl();
    if (!syncUrl) {
      if (!opts.auto) {
        CB.toast('제출함 주소가 없어요 — 모으기 아래 고급 설정에서 확인해 주세요 📡', 3000);
        var card = $('inboxCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return Promise.resolve(null);
    }
    CB.ui.syncing = true;
    CB.ui.syncError = '';
    if (CB.renderSummaryBar) CB.renderSummaryBar();

    var p = fetchInbox(syncUrl).then(function (res) {
      var r = mergeInbox(res.items);
      sub.lastSyncAt = Date.now();
      sub.lastSyncNew = r.added;
      sub.lastSyncUpd = r.updated;
      sub.lastCount = res.items.length;
      CB.ui.syncing = false;
      CB.ui.lastSyncResult = r;
      CB.save();
      if (CB.renderGallery) CB.renderGallery();
      if (CB.updateCounts) CB.updateCounts();
      if (CB.renderCollect) CB.renderCollect();
      if (CB.renderBookRelated) CB.renderBookRelated();
      var dupN = r.rows - r.groups;
      var msg = (r.added ? '신규 ' + r.added + '편' : '새 작품 없음') +
        (r.updated ? ' · 업데이트 ' + r.updated + '편' : '') +
        (dupN > 0 ? ' (중복 ' + dupN + '건 합침)' : '') +
        (r.skipped ? ' · 삭제한 작품 ' + r.skipped + '건 건너뜀' : '');
      if (!opts.auto || r.added || r.updated) {
        CB.toast('🔄 ' + msg, 3200);
      }
      return r;
    }).catch(function (err) {
      CB.ui.syncing = false;
      CB.ui.syncError = (err && err.message) ? err.message : '불러오지 못했어요';
      if (CB.renderSummaryBar) CB.renderSummaryBar();
      if (!opts.auto) CB.toast('😢 제출함을 불러오지 못했어요: ' + CB.ui.syncError, 4000);
      return null;
    }).then(function (r) {
      syncInboxPromise = null;
      return r;
    });
    syncInboxPromise = p;
    return p;
  };

  CB.syncBarHTML = function () {
    var sub = state.submit || {};
    var connected = !!CB.getEffectiveSubmitUrl();
    var usingDef = CB.isUsingDefaultSubmit();
    var syncing = !!CB.ui.syncing;
    var info;
    if (CB.ui.syncError) {
      info = '<span class="rs-err">⚠️ 불러오지 못했어요: ' + esc(CB.ui.syncError) + ' — 잠시 뒤 다시 시도해 주세요.</span>';
    } else if (syncing) {
      info = '⏳ 제출함에서 학생 글을 불러오는 중…';
    } else if (!connected) {
      info = '제출함 미연결 — 고급 설정에서 Apps Script URL을 확인해 주세요.';
    } else if (sub.lastSyncAt) {
      var d = new Date(sub.lastSyncAt);
      info = '마지막 불러오기 <b>' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '</b> · 신규 <b>' + (sub.lastSyncNew || 0) + '</b>편' +
        (sub.lastSyncUpd ? ' · 업데이트 <b>' + sub.lastSyncUpd + '</b>편' : '') +
        ' <small>(제출함 ' + (sub.lastCount || 0) + '건' + (usingDef ? ' · 기본 제출함' : '') + ')</small>';
    } else {
      info = '제출함 <b>연결됨</b>' + (usingDef ? ' (기본)' : '') + ' · 아직 불러오지 않았어요 — <b>🔄 제출함 불러오기</b>를 눌러 주세요.';
    }
    return '<div class="rs-sync">' +
      '<button type="button" class="btn rs-sync-btn" data-cact="sync"' + (syncing ? ' disabled' : '') + '>' +
        (syncing ? '⏳ 불러오는 중…' : '🔄 제출함 불러오기 <small>(새로고침)</small>') +
      '</button>' +
      '<span class="rs-sync-info" id="syncInfo">' + info + '</span>' +
      '<label class="rs-auto" title="모으기 탭이 열려 있을 때만 30초마다 새 글을 확인해요">' +
        '<input type="checkbox" id="chkAutoRefresh"' + (sub.autoRefresh ? ' checked' : '') + '>' +
        '<span>자동 새로고침 <small>(30초)</small></span>' +
      '</label>' +
    '</div>';
  };

  CB.onAutoRefreshChange = function (on) {
    CB.toast(on ? '⏱ 자동 새로고침을 켰어요 — 모으기 탭에서 30초마다 새 글을 확인해요' : '⏱ 자동 새로고침을 껐어요', 3000);
    if (on && CB.ui.view === 'collect') CB.syncInbox({ auto: true });
  };

  function ensureAutoTimer() {
    if (autoTimer) return;
    autoTimer = setInterval(function () {
      var sub = state.submit || {};
      if (!sub.autoRefresh || !CB.getEffectiveSubmitUrl()) return;
      if (CB.ui.view !== 'collect') return;
      if (document.hidden) return;
      if (CB.ui.syncing) return;
      CB.syncInbox({ auto: true });
    }, SYNC_INTERVAL);
  }

  // v4: 선생님 페이지(teacher.html) PIN 게이트를 통과하면 자동으로 제출함 GET을 1회 실행해요.
  CB.onTeacherUnlocked = function () {
    if (CB.ui.role !== 'teacher') return;
    if (CB.renderCollect) CB.renderCollect();
    setTimeout(function () { CB.syncInbox({ auto: true, initial: true }); }, 80);
  };

  /* ---------- 학생 화면 문구 ---------- */
  CB.updateStudentSubmitCopy = function () {
    var target = CB.getSubmitTarget();
    var banner = $('studentBannerText');
    if (banner && CB.ui.student) {
      if (target.url) {
        banner.innerHTML = '<b>글쓰기 화면</b>이에요. 다 쓰면 <b>✓ 이 작품 저장하기</b> → <b>📤 선생님께 제출하기</b>를 누르면 선생님 제출함으로 바로 보내져요. <small>(제출 완료 시각이 표시돼요)</small>';
      } else if (target.email) {
        banner.innerHTML = '<b>글쓰기 화면</b>이에요. 다 쓰면 <b>✓ 이 작품 저장하기</b> → <b>📤 선생님께 제출하기</b>를 누르면 선생님 이메일로 보내져요.';
      } else {
        banner.innerHTML = '<b>글쓰기 화면</b>이에요. 선생님이 아직 <b>제출함</b>을 연결하지 않았어요 — 다 쓰면 <b>✓ 이 작품 저장하기</b> → <b>📤 QR로 내보내기</b>로 선생님께 보여 주세요.';
      }
    }
    var pn = $('privacyNote');
    if (pn) {
      var nameHint = '🔒 <b>번호와 이름</b>을 써 주세요. (문집에 실릴 때 선생님이 이름을 가릴 수 있어요.) ';
      if (target.url || target.email) {
        pn.innerHTML = nameHint + '글은 이 기기에 저장되고, <b>📤 선생님께 제출하기</b>를 누르면 ' +
          (target.url ? '선생님 제출함(Google 스프레드시트)' : '선생님 이메일') +
          '에 저장돼요. 제출이 안 되면 <b>📤 QR로 내보내기</b>를 써 주세요.';
      } else {
        pn.innerHTML = nameHint + '글은 이 기기에만 저장돼요. 다 쓴 글은 <b>📤 QR로 내보내기</b>로 선생님께 넘겨 주세요.';
      }
    }
    if (CB.renderSubmitStatus) CB.renderSubmitStatus();
  };

  /* ---------- 모달 액션 체인 ---------- */
  var prevModalAct = CB.onModalAct;
  CB.onModalAct = function (act, btn) {
    if (act === 'submit-goqr') {
      var id = btn ? btn.getAttribute('data-id') : '';
      CB.closeModal();
      if (id && CB.ui.editingId !== id && CB.loadWorkIntoEditor) CB.loadWorkIntoEditor(id);
      setTimeout(function () { if (CB.openQRModal) CB.openQRModal(); }, 30);
      return;
    }
    if (act === 'submit-retry') {
      var rid = btn ? btn.getAttribute('data-id') : '';
      CB.closeModal();
      CB.submitWork(rid || undefined);
      return;
    }
    if (act === 'inbox-copy-gs') { copyGs(); return; }
    if (act === 'inbox-disconnect-go') { doDisconnect(); return; }
    if (prevModalAct) prevModalAct(act, btn);
  };

  /* ---------- 초기화 ---------- */
  function on(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }

  CB.initInbox = function () {
    if (!state.submit) state.submit = CB.defaultSubmit();
    var gp = $('gsPreview');
    if (gp) gp.textContent = GS_CODE;
    on('btnInboxTest', testInbox);
    on('btnInboxSave', saveInbox);
    on('btnInboxDisconnect', disconnectInbox);
    on('btnCopyGs', copyGs);
    on('btnViewGs', openGsModal);
    on('btnDownloadGs', downloadGs);
    var inp = $('inboxUrlInput');
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); testInbox(); } });
    var em = $('inboxEmailInput');
    if (em) em.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveInbox(); } });
    renderInboxUI();
    CB.updateStudentSubmitCopy();
    ensureAutoTimer();
    if (CB.renderShareUI) CB.renderShareUI();
    if (CB.renderCollect) CB.renderCollect();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { CB.initInbox(); }, 0); });
  } else {
    setTimeout(function () { CB.initInbox(); }, 30);
  }
})(typeof window !== 'undefined' ? window : this);
