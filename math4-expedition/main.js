/* ==========================================================================
   main.js — 캔버스 크기 · 게임 루프 · 키보드/마우스/터치 입력
   ========================================================================== */
(function (global) {
  'use strict';
  const M4 = global.M4, M4UI = global.M4UI, M4R = global.M4R, Snd = global.M4Snd;
  let canvas, ctx;
  let lastT = 0, uiAcc = 0, mmAcc = 0, animT = 0;
  const keys = {};
  let mouseDown = false, touchAtk = false;
  const mouseWorld = { x: 0, y: 0 };
  const joy = { active: false, pid: null, x: 0, y: 0, cx: 0, cy: 0 };

  function resize() {
    const w = global.innerWidth, h = global.innerHeight;
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const targetW = w <= 860 ? 640 : 1280;
    const scale = Math.max(0.55, Math.min(1.25, w / targetW));
    M4.view = { w, h, scale, dpr };
    if (M4UI && M4UI.checkMobile) M4UI.checkMobile();
  }

  function clientToWorld(cx, cy) {
    const sc = M4.view.scale;
    return { x: M4.cam.x + (cx - M4.view.w / 2) / sc, y: M4.cam.y + (cy - M4.view.h / 2) / sc };
  }

  /* ============================================================ 프레임 루프 */
  function frame(ts) {
    global.requestAnimationFrame(frame);
    const now = ts / 1000;
    let dt = now - lastT; lastT = now;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    let stopped = false;
    if (M4.hitstop > 0) { M4.hitstop = Math.max(0, M4.hitstop - dt); stopped = true; }
    animT += dt;

    if (M4.screen === 'play') {
      const blocked = M4UI.isBlocking();
      if (!blocked && !stopped) {
        /* 입력 벡터 */
        if (joy.active) { M4.in.mx = joy.x; M4.in.my = joy.y; }
        else {
          let mx = 0, my = 0;
          if (keys['a'] || keys['arrowleft']) mx -= 1;
          if (keys['d'] || keys['arrowright']) mx += 1;
          if (keys['w'] || keys['arrowup']) my -= 1;
          if (keys['s'] || keys['arrowdown']) my += 1;
          M4.in.mx = mx; M4.in.my = my;
        }
        M4.in.attackHeld = !!keys[' '] || mouseDown || touchAtk;
        if (mouseDown) {
          const ah = M4.heroes[M4.active];
          if (ah) M4.in.aim = Math.atan2(mouseWorld.y - (ah.y - 20), mouseWorld.x - ah.x);
        } else M4.in.aim = null;

        M4.update(dt);
        M4.updateCamera(dt);

        /* 대기 중인 퀴즈 열기 */
        if (M4.quizQueue.length) {
          const item = M4.quizQueue.shift();
          item.q = M4.nextQuizQuestion();
          M4UI.openQuiz(item);
        }
      } else if (global.M4Net && M4.screen === 'play' && M4.netRole === 'host') {
        /* 퀴즈·상점으로 잠시 멈췄을 때도 호스트는 연결 유지·스낵샷을 계속 보내요 */
        global.M4Net.tick(dt);
      }
      /* 퀴즈·상점 오버레이가 화면을 덮고 있을 때는 캔버스 렌더링을 쉬어요 (반응 속도·배터리 절약) */
      if (!blocked) M4R.render(ctx);
      mmAcc += dt;
      if (mmAcc > 0.08) { mmAcc = 0; const mm = document.getElementById('minimap'); if (mm) M4R.drawMinimap(mm); }
      uiAcc += dt;
      if (uiAcc > 0.1) { uiAcc = 0; M4UI.tickHud(); }
    } else {
      M4R.render(ctx);
    }
    M4UI.tickAnim(animT);
  }

  /* ============================================================ 입력 */
  /* 키 이름 정규화: 한글 자판(IME)이 켜져 있으면 e.key가 'ㅈ'·'ㅁ'·'ㄴ'·'ㅇ'나 'Process'로 오기 때문에
     e.code(KeyW/KeyA/KeyS/KeyD·Arrow…·Space)를 우선해 어떤 자판 상태에서도 이동이 되게 함 */
  function keyName(e) {
    let k = (e.key || '').toLowerCase();
    const c = e.code || '';
    if (c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD' || c === 'KeyQ' || c === 'KeyE' || c === 'KeyB' || c === 'KeyR' || c === 'KeyM') k = c.slice(3).toLowerCase();
    else if (c === 'ArrowUp') k = 'arrowup'; else if (c === 'ArrowDown') k = 'arrowdown';
    else if (c === 'ArrowLeft') k = 'arrowleft'; else if (c === 'ArrowRight') k = 'arrowright';
    else if (c === 'Space') k = ' '; else if (c === 'Escape') k = 'escape';
    else if (c === 'ShiftLeft' || c === 'ShiftRight') k = 'shift';
    else if (/^Digit[1-9]$/.test(c)) k = c.slice(5);
    if (k === 'esc') k = 'escape';
    return k;
  }

  function setupInput() {
    /* ---------- 키보드 ---------- */
    global.addEventListener('keydown', e => {
      const tag = e.target && e.target.tagName;
      if (M4UI.isQuizOpen()) {
        /* 답 입력칸에 포커스가 있으면 타이핑(숫자·백스페이스·붙여넣기)을 가로채지 않아요.
           (전역 preventDefault가 입력칸 글자 입력까지 막던 버그 수정) */
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
        if (M4UI.handleQuizKey(e)) e.preventDefault();
        return;
      }
      const kEarly = keyName(e);
      if (kEarly === 'escape') { if (M4UI.closeTopOverlay()) { e.preventDefault(); return; } }
      if (M4.screen !== 'play') return;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = kEarly;
      if (e.repeat) { keys[k] = true; return; }
      keys[k] = true;
      Snd.init();
      if (k === ' ') {
        e.preventDefault();
        if (!M4UI.isBlocking()) M4.activeAttack(null);
      } else if (k === 'shift') {
        if (!M4UI.isBlocking()) M4.heroDash();
      } else if (k === 'q') {
        if (!M4UI.isBlocking()) M4.useSkill(0);
      } else if (k === 'e') {
        if (!M4UI.isBlocking()) M4.useSkill(1);
      } else if (k === 'b') {
        if (M4UI.isBlocking()) M4UI.closeTopOverlay(); else if (!(M4UI.gachaOpen && M4UI.gachaOpen())) M4UI.openShop(M4.nearNpc && M4.nearNpc.kind === 'forge' ? 'forge' : 'deals', M4.nearNpc);
      } else if (k === 'r') {
        if (!M4UI.isBlocking() && M4.superReady) M4.triggerSuperQuiz();
      } else if (k === 'm') {
        M4.flags.bigMap = !M4.flags.bigMap;
        const hud = document.getElementById('hud'); if (hud) hud.classList.toggle('bigmap', M4.flags.bigMap);
        Snd.play('ui');
      } else if (k === '1' || k === '2' || k === '3') {
        if (!M4UI.isBlocking()) M4.setActive(Number(k) - 1);
      }
    });
    global.addEventListener('keyup', e => {
      const k = keyName(e);
      keys[k] = false;
      if (e.code === 'Space' || e.key === ' ') keys[' '] = false;
      /* 자판이 바뀌어 key 값이 달라져도 남은 키가 눌린 채로 굳지 않도록 */
      if (!e.code && /^[a-z]$/.test(k)) keys[k] = false;
    });
    global.addEventListener('blur', () => { releaseAllInput(); });

    /* ---------- 마우스 ---------- */
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const w = clientToWorld(e.clientX, e.clientY);
      mouseWorld.x = w.x; mouseWorld.y = w.y;
    });
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (M4.screen !== 'play' || M4UI.isBlocking()) return;
      Snd.init();
      mouseDown = true;
      const w = clientToWorld(e.clientX, e.clientY);
      mouseWorld.x = w.x; mouseWorld.y = w.y;
      const ah = M4.heroes[M4.active];
      if (ah) M4.activeAttack(Math.atan2(w.y - (ah.y - 20), w.x - ah.x));
    });
    global.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') mouseDown = false; });
    global.addEventListener('pointercancel', () => { mouseDown = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    /* ---------- 모바일 조이스틱 · 버튼 공통 규칙 ----------
       터치는 Touch Events(changedTouches·identifier), 마우스·펜은 Pointer Events로 나눠 받아요.
       iOS Safari는 손가락이 하나 더 닿는 순간 진행 중이던 포인터에 pointercancel을 보내고
       touch-action:none도 100% 지켜 주지 않아서, Pointer Events만 쓰면
       "이동(조이스틱)을 잡은 채 공격 버튼" 같은 두 손가락 동시 입력에서
       먼저 누른 쪽(조이스틱 또는 공격 버튼)이 pointercancel/pointerleave로 풀려 버려요.
       Touch Events는 손가락마다 identifier가 따로 와서 두 손가락을 끝까지 구분해 추적할 수 있어요. */
    const joyZone = document.getElementById('joyZone');
    const joyBase = document.getElementById('joyBase');
    const joyKnob = document.getElementById('joyKnob');
    const RAD = 52;
    /* joy.pid: 지금 조이스틱을 잡고 있는 손가락 키 — 't'+touch.identifier 또는 'p'+pointerId */
    function joyRelease() {
      if (!joy.active) return;
      joy.active = false; joy.x = 0; joy.y = 0; joy.pid = null;
      joyBase.style.left = ''; joyBase.style.top = ''; joyBase.style.bottom = '';
      joyBase.style.transform = ''; joyKnob.style.transform = '';
    }
    function joyBegin(key, cx0, cy0) {
      if (joy.active) return false;               /* 이미 손가락 하나가 잡고 있으면 그 손가락 유지 */
      if (M4.screen !== 'play' || M4UI.isBlocking()) return false;
      const zr = joyZone.getBoundingClientRect();
      let lx = cx0 - zr.left, ly = cy0 - zr.top;
      lx = Math.max(66, Math.min(zr.width - 20, lx)); ly = Math.max(66, Math.min(zr.height - 20, ly));
      joy.active = true; joy.pid = key;
      joy.cx = zr.left + lx; joy.cy = zr.top + ly;
      joyBase.style.left = lx + 'px'; joyBase.style.top = ly + 'px'; joyBase.style.bottom = 'auto'; joyBase.style.transform = 'translate(-50%, -50%)';
      joyKnob.style.transform = 'translate(0,0)';
      joy.x = 0; joy.y = 0;
      return true;
    }
    function joyDrag(cx0, cy0) {
      let dx = cx0 - joy.cx, dy = cy0 - joy.cy;
      const d = Math.hypot(dx, dy);
      if (d > RAD) { dx = dx / d * RAD; dy = dy / d * RAD; }
      joy.x = dx / RAD; joy.y = dy / RAD;
      joyKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    /* 터치: 이 손가락(identifier) 하나만 조이스틱으로 추적하고, 다른 손가락은 건드리지 않아요 */
    joyZone.addEventListener('touchstart', e => {
      if (e.cancelable) e.preventDefault();      /* 스크롤·확대·두 손가락 제스처로 Safari가 터치를 가로채지 않게 */
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (joy.active) break;
        if (joyBegin('t' + t.identifier, t.clientX, t.clientY)) Snd.init();
      }
    }, { passive: false });
    joyZone.addEventListener('touchmove', e => {
      if (e.cancelable) e.preventDefault();
      if (!joy.active || typeof joy.pid !== 'string' || joy.pid.charAt(0) !== 't') return;
      for (const t of e.changedTouches) {
        if ('t' + t.identifier === joy.pid) { joyDrag(t.clientX, t.clientY); break; }
      }
    }, { passive: false });
    /* 마우스·펜(데스크톱·개발 테스트)은 Pointer Events로 */
    joyZone.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!joyBegin('p' + e.pointerId, e.clientX, e.clientY)) return;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) { }
      e.preventDefault();
      Snd.init();
    });
    joyZone.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      if (joy.active && joy.pid === 'p' + e.pointerId) { joyDrag(e.clientX, e.clientY); e.preventDefault(); }
    });
    const joyPtrEnd = e => { if (e.pointerType !== 'touch' && joy.pid === 'p' + e.pointerId) joyRelease(); };
    joyZone.addEventListener('pointerup', joyPtrEnd);
    joyZone.addEventListener('pointercancel', joyPtrEnd);
    joyZone.addEventListener('lostpointercapture', joyPtrEnd);

    /* ---------- 모바일 버튼 ----------
       버튼마다 "어느 손가락이 잡고 있는지"(held)를 따로 세어 두기 때문에
       다른 손가락이 떼어지거나 조이스틱을 움직여도 누르고 있는 버튼은 풀리지 않아요. */
    const touchButtons = new Map();   /* 터치 identifier → 그 손가락이 떨어질 때 실행할 해제 함수 */
    const btnResetters = [];
    function bindBtn(id, onDown, onUp) {
      const b = document.getElementById(id); if (!b) return;
      const held = new Set();
      function press(key) {
        if (M4.screen !== 'play' || M4UI.isBlocking()) return false;
        Snd.init();
        held.add(key);
        b.classList.add('down');
        if (onDown) onDown();
        return true;
      }
      function release(key) {
        if (key === undefined) held.clear();
        else if (!held.has(key)) return;
        else held.delete(key);
        if (held.size === 0) { b.classList.remove('down'); if (onUp) onUp(); }
      }
      /* 터치: Touch Events (손가락마다 identifier로 따로 추적) */
      b.addEventListener('touchstart', e => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (press('t' + t.identifier)) touchButtons.set(t.identifier, release);
        }
      }, { passive: false });
      b.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
      /* 마우스·펜: Pointer Events (터치는 touchstart에서 처리하므로 중복 안 되게 건너뜀) */
      b.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch') return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        if (!press('p' + e.pointerId)) return;
        try { b.setPointerCapture(e.pointerId); } catch (err) { }
      });
      const ptrRelease = e => { if (e.pointerType !== 'touch') release('p' + e.pointerId); };
      b.addEventListener('pointerup', ptrRelease);
      b.addEventListener('pointercancel', ptrRelease);
      b.addEventListener('lostpointercapture', ptrRelease);
      b.addEventListener('contextmenu', e => e.preventDefault());
      btnResetters.push(() => release(undefined));
    }
    bindBtn('mAtk', () => { touchAtk = true; M4.activeAttack(null); }, () => { touchAtk = false; });
    bindBtn('mDash', () => M4.heroDash());
    bindBtn('mSkill1', () => M4.useSkill(0));
    bindBtn('mSkill2', () => M4.useSkill(1));

    /* 손가락이 떨어지면: 그 손가락이 잡고 있던 조이스틱·버튼만 정리 (다른 손가락은 그대로 유지) */
    function onTouchEnd(e) {
      for (const t of e.changedTouches) {
        if (joy.active && joy.pid === 't' + t.identifier) joyRelease();
        const rel = touchButtons.get(t.identifier);
        if (rel) { touchButtons.delete(t.identifier); rel('t' + t.identifier); }
      }
    }
    global.addEventListener('touchend', onTouchEnd);
    global.addEventListener('touchcancel', onTouchEnd);

    /* HUD 버튼(슈퍼 퀴즈·상점)은 click으로 동작하지만, 다른 손가락이 화면을 누르고 있으면
       브라우저가 click을 보내 주지 않아요(멀티터치 중 탭). 조이스틱을 잡은 채 두 번째 손가락으로
       눌러도 바로 반응하도록 터치는 touchstart에서 처리하고 뒤따르는 click은 막아요. */
    function bindHudTouch(id, fn) {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener('touchstart', e => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        fn();
      }, { passive: false });
    }
    bindHudTouch('superBtn', () => {
      if (M4.screen === 'play' && M4.superReady && !M4UI.isQuizOpen() && !M4UI.isBlocking()) { Snd.init(); M4.triggerSuperQuiz(); }
    });
    bindHudTouch('btnShop', () => {
      if (M4.screen === 'play' && !M4UI.isQuizOpen() && !M4UI.isBlocking() && !(M4UI.gachaOpen && M4UI.gachaOpen())) { Snd.init(); M4UI.openShop('deals', M4.nearNpc); }
    });
    bindHudTouch('prompt', () => {
      if (M4.screen === 'play' && !M4UI.isQuizOpen() && !M4UI.isBlocking() && M4.nearNpc) { Snd.init(); M4UI.openShop(M4.nearNpc.kind === 'forge' ? 'forge' : 'deals', M4.nearNpc); }
    });

    /* 화면 밖으로 나가거나 포커스를 잃으면 모든 입력 해제 */
    function releaseAllInput() {
      for (const k in keys) keys[k] = false;
      mouseDown = false; touchAtk = false;
      joyRelease(); touchButtons.clear(); btnResetters.forEach(f => f());
    }

    /* ---------- 화면 밖으로 나가면 입력 해제 + 저장 ---------- */
    const flushSave = () => { try { if (M4.screen === 'play') M4.persist(); } catch (e) { } };
    global.addEventListener('pagehide', flushSave);
    global.addEventListener('beforeunload', flushSave);
    global.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAllInput();
      lastT = performance.now() / 1000;
    });
    /* iOS Safari 핀치 확대 제스처가 조이스틱·버튼 터치를 가로채지 않게 */
    document.addEventListener('gesturestart', e => e.preventDefault());
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    resize();
    M4UI.init();
    setupInput();
    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
