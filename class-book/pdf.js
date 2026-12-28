/* ==========================================================================
   pdf.js — 원클릭 문집 PDF 바로 다운로드 (html2canvas + jsPDF) · v2
   - 책 페이지 DOM(표지·속표지·차례·간지·작품·작가의 말·판권지)을 A4 비율
     고해상도 캔버스(2배)로 그린 뒤 jsPDF 다중 페이지 PDF로 저장해요.
   - 라이브러리는 jsDelivr 고정 버전을 필요할 때만 불러오고,
     실패하면 인쇄 창(벡터)으로 자연스럽게 안내해요.
   ========================================================================== */
(function (global) {
  'use strict';
  var CB = global.CB;
  var $ = CB.$;

  var LIB = {
    h2c: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
    jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'
  };
  var PAGE_W = 794, PAGE_H = 1123; // A4 @96dpi 기준 CSS px (렌더링용)
  var busy = false;

  /* ---------- 외부 라이브러리 (지연 로드) ---------- */
  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('PDF 라이브러리를 불러오지 못했어요')); };
      document.head.appendChild(s);
    });
  }
  var libPromise = null;
  function ensureLibs() {
    if (libPromise) return libPromise;
    libPromise = Promise.resolve().then(function () {
      var jobs = [];
      if (!global.html2canvas) jobs.push(loadScript(LIB.h2c));
      if (!(global.jspdf && global.jspdf.jsPDF)) jobs.push(loadScript(LIB.jspdf));
      return Promise.all(jobs);
    }).then(function () {
      if (!global.html2canvas) throw new Error('html2canvas를 불러오지 못했어요 (인터넷 연결을 확인해 주세요)');
      if (!(global.jspdf && global.jspdf.jsPDF)) throw new Error('jsPDF를 불러오지 못했어요 (인터넷 연결을 확인해 주세요)');
      return { h2c: global.html2canvas, JsPDF: global.jspdf.jsPDF };
    }).catch(function (err) {
      libPromise = null;
      throw err;
    });
    return libPromise;
  }

  /* ---------- 글꼴 준비 ---------- */
  function waitFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var specs = [
      '700 30px "Nanum Myeongjo"', '800 30px "Nanum Myeongjo"', '400 30px "Nanum Myeongjo"',
      '400 20px "Gowun Batang"', '700 20px "Gowun Batang"',
      '400 20px "Gowun Dodum"', '700 20px "Gowun Dodum"',
      '400 20px "Nanum Pen Script"', '400 20px "Gaegu"'
    ];
    var sample = '가나다라마바사 아자차카타파하 별 바다 꽃 달 봄 여름 가을 겨울 우리 반 문집 한 글 한 페이지 123 ABC';
    var jobs = specs.map(function (s) {
      try { return document.fonts.load(s, sample); } catch (e) { return Promise.resolve(); }
    });
    return Promise.all(jobs).then(function () { return document.fonts.ready; }).catch(function () { });
  }

  /* ---------- 진행률 오버레이 ---------- */
  function showOverlay(title, sub) {
    var ov = $('pdfOverlay');
    if (!ov) return;
    ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false');
    if ($('pdfOvTitle')) $('pdfOvTitle').textContent = title || '📄 문집 PDF를 만들고 있어요';
    if ($('pdfOvSub')) $('pdfOvSub').textContent = sub || '준비 중…';
    if ($('pdfOvBar')) $('pdfOvBar').style.width = '2%';
  }
  function setProgress(done, total, label) {
    if ($('pdfOvSub')) $('pdfOvSub').textContent = (done + (total ? ' / ' + total : '')) + '쪽 만드는 중...' + (label ? ' ' + label : '');
    if ($('pdfOvBar')) $('pdfOvBar').style.width = total ? Math.max(2, Math.round(done / total * 100)) + '%' : '5%';
  }
  function hideOverlay() {
    var ov = $('pdfOverlay');
    if (ov) { ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true'); }
  }

  /* ---------- 이미지 object-fit: cover 보정 (html2canvas 는 object-fit 을 모름) ---------- */
  function applyCoverFit(wrap) {
    var imgs = wrap.querySelectorAll('.bp-art img, .bp-cover-art img');
    Array.prototype.forEach.call(imgs, function (img) {
      var box = img.parentElement;
      if (!box) return;
      var bw = box.clientWidth, bh = box.clientHeight;
      var nw = img.naturalWidth || 1200, nh = img.naturalHeight || 800;
      if (!bw || !bh || !nw || !nh) return;
      var sc = Math.max(bw / nw, bh / nh);
      var dw = nw * sc, dh = nh * sc;
      img.style.position = 'absolute';
      img.style.maxWidth = 'none';
      img.style.maxHeight = 'none';
      img.style.width = dw.toFixed(2) + 'px';
      img.style.height = dh.toFixed(2) + 'px';
      img.style.left = ((bw - dw) / 2).toFixed(2) + 'px';
      img.style.top = ((bh - dh) / 2).toFixed(2) + 'px';
      img.style.objectFit = 'fill';
    });
  }

  function waitImages(root) {
    var imgs = Array.prototype.slice.call(root.querySelectorAll('img'));
    return Promise.all(imgs.map(function (img) {
      if (img.complete && img.naturalWidth) {
        return img.decode ? img.decode().catch(function () { }) : Promise.resolve();
      }
      return new Promise(function (res) { img.onload = res; img.onerror = res; });
    }));
  }

  /* ---------- 긴 글을 넘치지 않게 PDF 쪽에서만 자동으로 글씨 줄임 ----------
     (짧은 줄이 많은 글은 v1 의 글자수 기준 분할만으로는 삽화와 겹칠 수 있어요) */
  function fitPageText(wrap) {
    var page = wrap.querySelector('.book-page.type-work');
    if (!page) return;
    var inner = page.querySelector('.bp-inner');
    var body = page.querySelector('.bp-body');
    if (!inner || !body) return;
    var cs = getComputedStyle(inner);
    var pageRect = page.getBoundingClientRect();
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var limit = page.clientHeight - padBottom;
    var author = inner.querySelector('.bp-author');
    var target = author || body;
    for (var k = 0; k < 16; k++) {
      var bottom = target.getBoundingClientRect().bottom - pageRect.top;
      if (bottom <= limit - 2) break;
      var bcs = getComputedStyle(body);
      var fs = parseFloat(bcs.fontSize) || 12;
      if (fs <= 8.4) break;
      var next = Math.max(8.4, fs * 0.94);
      var lh = parseFloat(bcs.lineHeight) || fs * 1.8;
      body.style.fontSize = next.toFixed(2) + 'px';
      body.style.lineHeight = Math.max(next * 1.35, (lh / fs) * next).toFixed(2) + 'px';
    }
  }

  function pdfFilename(scope) {
    var b = CB.state.book || {};
    var cls = String(b.className || (CB.state.share && CB.state.share.classCode) || '우리반').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 20) || '우리반';
    return cls + '_학급문집' + (scope === 'ok' ? '_확인완료' : '') + '_' + CB.ymd() + '.pdf';
  }
  CB.pdfFilename = pdfFilename;

  function failModal(msg) {
    CB.openModal('<h3>😢 PDF를 만들지 못했어요</h3>' +
      '<p>' + CB.esc(msg || '알 수 없는 오류') + '</p>' +
      '<p>인터넷 연결이 끊겼거나 브라우저가 저장을 막았을 수 있어요. 대신 아래 <b>인쇄 창으로 저장(벡터)</b>을 누르고, 인쇄 창에서 프린터를 <b>“PDF로 저장”</b>으로 고르면 같은 문집을 PDF로 받을 수 있어요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-mact="close">닫기</button><button type="button" class="btn accent" data-mact="do-print">🖨 인쇄 창으로 저장(벡터)</button></div>');
  }

  /* ---------- PDF 내보내기 ---------- */
  CB.exportPDF = function (opts) {
    opts = opts || {};
    var scope = opts.scope === 'ok' ? 'ok' : 'all';
    if (busy) { CB.toast('PDF를 만들고 있어요. 잠시만요…'); return Promise.resolve(false); }
    var pages = CB.buildBookPages({ scope: scope });
    var worksCount = pages.filter(function (p) { return p.type === 'work' && p.part === 0; }).length;
    if (!worksCount) {
      CB.toast(scope === 'ok'
        ? '확인 완료로 표시한 작품이 없어요. 작품에 ✓ 확인 완료를 먼저 눌러 주세요.'
        : '먼저 작품을 모아 주세요 ✍️', 3200);
      return Promise.resolve(false);
    }
    var stage = $('pdfStage');
    if (!stage) { CB.toast('PDF 무대를 찾지 못했어요'); return Promise.resolve(false); }
    busy = true;
    var pageSize = CB.state.book.pageSize === 'A5' ? 'A5' : 'A4';
    var fmt = pageSize === 'A5' ? [148, 210] : [210, 297];
    var pdfName = pdfFilename(scope);
    var libs = null;
    var total = pages.length;

    showOverlay('📄 문집 PDF를 만들고 있어요', '글꼴과 그림을 준비하는 중…');
    setProgress(0, total, '');

    return Promise.resolve()
      .then(function () { return Promise.all([ensureLibs(), waitFonts()]); })
      .then(function (res) {
        libs = res[0];
        stage.innerHTML = '';
        stage.className = 'pdf-stage size-' + pageSize.toLowerCase();
        var wraps = pages.map(function (p, i) {
          var w = document.createElement('div');
          w.className = 'pdf-page-wrap';
          w.setAttribute('data-pi', String(i));
          w.innerHTML = CB.readerPageHTML(p, 'single', { scope: scope });
          stage.appendChild(w);
          return w;
        });
        return waitImages(stage).then(function () { return wraps; });
      })
      .then(function (wraps) {
        return waitFonts()
          .then(function () { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); })
          .then(function () {
            wraps.forEach(function (w) { applyCoverFit(w); fitPageText(w); });
            return new Promise(function (r) { requestAnimationFrame(r); });
          })
          .then(function () { return wraps; });
      })
      .then(function (wraps) {
        var JsPDF = libs.JsPDF, h2c = libs.h2c;
        var pdf = new JsPDF({ orientation: 'portrait', unit: 'mm', format: fmt, compress: true });
        var idx = 0;
        function nextPage() {
          if (idx >= total) return Promise.resolve(pdf);
          var i = idx;
          var wrap = wraps[i];
          setProgress(i + 1, total, '');
          return new Promise(function (r) { setTimeout(r, 30); })
            .then(function () {
              return h2c(wrap, {
                scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
                width: PAGE_W, height: PAGE_H,
                windowWidth: Math.max(document.documentElement.clientWidth || 0, PAGE_W),
                windowHeight: Math.max(document.documentElement.clientHeight || 0, PAGE_H)
              });
            })
            .then(function (canvas) {
              var data = canvas.toDataURL('image/jpeg', 0.92);
              try { canvas.width = 1; canvas.height = 1; } catch (e) { }
              if (i > 0) pdf.addPage(fmt, 'portrait');
              pdf.addImage(data, 'JPEG', 0, 0, fmt[0], fmt[1], undefined, 'FAST');
              if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
              idx++;
              return nextPage();
            });
        }
        return nextPage();
      })
      .then(function (pdf) {
        pdf.save(pdfName);
        hideOverlay();
        stage.innerHTML = '';
        busy = false;
        CB.toast('📄 PDF 파일을 저장했어요 — ' + pdfName + ' (' + total + '쪽)', 3600);
        return true;
      })
      .catch(function (err) {
        hideOverlay();
        stage.innerHTML = '';
        busy = false;
        failModal(err && err.message ? err.message : '');
        return false;
      });
  };
})(typeof window !== 'undefined' ? window : this);
