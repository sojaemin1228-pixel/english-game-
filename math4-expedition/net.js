/* ==========================================================================
   net.js — 친구 초대 방(4자리 코드) · PeerJS(WebRTC) + 443 WSS 중계 이중 통신
   호스트 권한(Host-authoritative) 동기화 · 게스트 미러링 · AI 대체
   ========================================================================== */
(function (global) {
  'use strict';
  const D = global.M4D, Snd = global.M4Snd, QR = global.QR;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ============================================================
     443 WSS MQTT 중계 (esports-arena에서 검증된 이중 전송 패턴)
     ============================================================ */
  const Relay = (function () {
    const BROKERS = [
      { url: 'wss://public:public@public.cloud.shiftr.io', sub: ['mqtt'], user: 'public', pass: 'public' },
      { url: 'wss://broker.emqx.io:8084/mqtt', sub: ['mqtt'], user: '', pass: '' },
      { url: 'wss://broker.hivemq.com:8884/mqtt', sub: ['mqtt'], user: '', pass: '' }
    ];
    const TRIES = 2, PREFIX = 'daegu-math4-exp/v1/';
    let ws = null, gen = 0, closed = true, ready = false, subscribed = false;
    let topic = '', cid = '', pingTimer = null, retryTimer = null, attempts = 0, openedAt = 0, curCfg = BROKERS[0];
    let H = { onStatus: function () { }, onMsg: function () { }, onReady: function () { } };
    function enc(s) { const b = new TextEncoder().encode(s); const o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; }
    function cat(a, b) { const o = new Uint8Array(a.length + b.length); o.set(a, 0); o.set(b, a.length); return o; }
    function rem(len) { const o = []; do { let d = len % 128; len = Math.floor(len / 128); if (len > 0) d |= 128; o.push(d); } while (len > 0); return new Uint8Array(o); }
    function pkt(type, body) { if (!ws || ws.readyState !== 1) return; try { ws.send(cat(cat(new Uint8Array([type]), rem(body.length)), body)); } catch (e) { } }
    function connectPkt() {
      const flags = curCfg.user ? 0xC2 : 0x02;
      let b = cat(enc('MQTT'), new Uint8Array([4, flags, 0, 50])); b = cat(b, enc(cid));
      if (curCfg.user) { b = cat(b, enc(curCfg.user)); b = cat(b, enc(curCfg.pass)); }
      pkt(0x10, b);
    }
    function subPkt(t) { pkt(0x82, cat(cat(new Uint8Array([0, 1]), enc(t)), new Uint8Array([0]))); }
    function open() {
      const g = ++gen; if (closed || typeof WebSocket === 'undefined') return;
      curCfg = BROKERS[Math.floor(attempts / TRIES) % BROKERS.length]; openedAt = Date.now();
      let w; try { w = new WebSocket(curCfg.url, curCfg.sub); } catch (e) { scheduleRetry(g); return; }
      ws = w; w.binaryType = 'arraybuffer'; ready = false; subscribed = false;
      w.onopen = function () { if (g !== gen || closed) return; connectPkt(); };
      w.onmessage = function (ev) { if (g !== gen || closed) return; onData(ev.data); };
      w.onerror = function () { };
      w.onclose = function () { if (g !== gen || closed) return; ready = false; subscribed = false; if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } scheduleRetry(g); };
    }
    function scheduleRetry(g) {
      if (closed || g !== gen) return;
      attempts++; H.onStatus('connecting');
      const quick = (Date.now() - openedAt) < 1500;
      const wait = quick ? 450 : Math.min(6000, 1200 + attempts * 600);
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(function () { retryTimer = null; if (!closed && g === gen) open(); }, wait);
    }
    function onData(buf) {
      const b = new Uint8Array(buf); let i = 0;
      while (i < b.length) {
        const type = b[i]; let mul = 1, len = 0, pos = i + 1, d;
        do { d = b[pos++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        const end = Math.min(b.length, pos + len), body = b.subarray(pos, end);
        if (type === 0x20) { if (body[1] === 0) { if (!subscribed) { subscribed = true; subPkt(topic); } } }
        else if (type === 0x90) { if (!ready) { ready = true; attempts = 0; if (pingTimer) clearInterval(pingTimer); pingTimer = setInterval(function () { pkt(0xC0, new Uint8Array(0)); }, 20000); H.onStatus('online'); H.onReady(); } }
        else if ((type & 0xF0) === 0x30) {
          const tl = (body[0] << 8) | body[1];
          const txt = new TextDecoder().decode(body.subarray(2 + tl));
          let m = null; try { m = JSON.parse(txt); } catch (e) { m = null; }
          if (m && typeof m === 'object' && m.f !== cid) H.onMsg(m);
        }
        i = end;
      }
    }
    function publish(obj) {
      if (closed || !ready) return false;
      obj.f = cid;
      try { pkt(0x30, cat(enc(topic), new TextEncoder().encode(JSON.stringify(obj)))); return true; } catch (e) { return false; }
    }
    function start(room, clientId, handlers) {
      stop(); cid = clientId; topic = PREFIX + encodeURIComponent(room) + '/msg';
      H = { onStatus: function () { }, onMsg: function () { }, onReady: function () { } };
      if (handlers) { if (handlers.onStatus) H.onStatus = handlers.onStatus; if (handlers.onMsg) H.onMsg = handlers.onMsg; if (handlers.onReady) H.onReady = handlers.onReady; }
      closed = false; attempts = 0; H.onStatus('connecting'); open();
    }
    function stop() {
      closed = true; gen++;
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      try { if (ws) ws.close(); } catch (e) { }
      ws = null; ready = false; subscribed = false;
    }
    return { start: start, stop: stop, publish: publish, isReady: function () { return ready; } };
  })();

  /* ============================================================
     상수 · 상태
     ============================================================ */
  const PEER_PREFIX = 'm4x1-';
  const DROP_TYPES = ['coin', 'gem', 'xp', 'heart', 'mana'];
  const DROP_COLORS = { coin: '#fbbf24', gem: '#22d3ee', xp: '#4ade80', heart: '#f87171', mana: '#60a5fa' };
  const SND_WHITELIST = { boss: 1, levelup: 1, ko: 1, boom: 1, chest: 1, crit: 1, heal: 1, teleport: 1, gem: 1, quiz: 1, wrong: 1, correct: 1, shield: 1 };
  const CLASS_KEYS = ['knight', 'mage', 'archer'];
  const EQ_CATS = ['hat', 'hair', 'eyes', 'cape', 'wings', 'aura', 'pet', 'trail', 'title', 'color', 'weapon', 'shield', 'boots', 'ring'];

  const Net = {
    active: false, role: 'none', room: '', cid: '', mySlot: 0,
    peer: null, conns: new Map(), hostConn: null,
    peerState: 'off', relayState: 'off', relayReady: false,
    partySize: 3, aiFill: true, hostProfile: null, hostProfiles: null,
    clients: new Map(), lobby: null, playersForStart: null,
    guest: null, myName: '', myCls: 'knight',
    started: false, joined: false,
    seq: 0, snapSeq: 0, midSeq: 0,
    lastSnapSeq: 0, lastSnapAt: 0, lastSnap: null,
    seenSeq: new Set(), seenMid: new Set(),
    fxQueue: [], snapAcc: 0, relaySnapAcc: 0, pAcc: 0, pingAcc: 0, sweepAcc: 0, retryAcc: 0, hostCheckAcc: 0,
    eMirror: new Map(), projMirror: [], gaugeHoldUntil: 0, joinT0: 0, joinWarned: false,
    snapPerfAt: 0,
    __sndPatched: false, qrCode: '', qrUrl: '', lastSnapRecvCount: 0,

    /* ---------------------------------------------------------- helpers */
    genCid() { return 'c' + Math.random().toString(36).slice(2, 8); },
    genCode() { return String(Math.floor(1000 + Math.random() * 9000)); },
    isHostGame() { return this.active && this.role === 'host' && global.M4 && M4.netRole === 'host'; },
    isGuestGame() { return this.active && this.role === 'guest' && global.M4 && M4.netRole === 'guest'; },
    inviteUrl(code) { return global.location.origin + global.location.pathname + '?room=' + code; },

    statusInfo() {
      const p = this.peerState, r = this.relayState;
      const peerOk = p === 'ready', relayOk = r === 'online';
      if (peerOk && relayOk) return { text: '🟢 이중 연결 (아주 튼튼!)', cls: 'ok' };
      if (peerOk) return { text: '🟢 P2P 연결됨', cls: 'ok' };
      if (relayOk) return { text: '🟢 중계 서버 연결됨', cls: 'ok' };
      if (p === 'off' && r === 'off') return { text: '🔴 연결 실패 — 네트워크·방화벽을 확인', cls: 'bad' };
      return { text: '🟡 연결 중…', cls: 'wait' };
    },

    /* ---------------------------------------------------------- init / DOM */
    init() {
      if (!this.__sndPatched && Snd && typeof Snd.play === 'function') {
        this.__sndPatched = true;
        const orig = Snd.play;
        const self = this;
        Snd.play = function (name) {
          try { if (self.isHostGame() && SND_WHITELIST[name]) self.pushFx({ e: 'snd', n: name }); } catch (e) { }
          return orig.apply(this, arguments);
        };
      }
      const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
      on('lobbyCopy', () => this.copyInvite());
      on('lobbyLeave', () => this.leaveRoom());
      on('lobbyStart', () => this.hostStart());
      const ai = $('#lobbyAiFill');
      if (ai) ai.onchange = () => { if (this.role !== 'host') { ai.checked = !!this.aiFill; return; } this.aiFill = ai.checked; this.broadcastLobby(); this.renderLobby(); };
      on('joinGo', () => this.submitJoin());
      on('joinCancel', () => this.closeJoin());
      const jc = $('#joinCode');
      if (jc) {
        jc.addEventListener('input', () => { jc.value = jc.value.replace(/\D/g, '').slice(0, 4); });
        jc.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.submitJoin(); } });
      }
      const jn = $('#joinName');
      if (jn) jn.addEventListener('input', () => { const ss = global.M4UI._debug.setStartState(); if (ss && ss.profiles && ss.profiles[0]) ss.profiles[0].name = jn.value.slice(0, 8); });
      this.checkInviteUrl();
    },
    checkInviteUrl() {
      try {
        const r = new URLSearchParams(global.location.search).get('room');
        if (r && /^\d{4}$/.test(r)) this.openJoin(r);
      } catch (e) { }
    },

    /* ---------------------------------------------------------- join overlay */
    openJoin(code) {
      const ov = $('#joinOverlay'); if (!ov) return;
      const ss = global.M4UI._debug.setStartState();
      const jc = $('#joinCode'); if (jc) jc.value = code || '';
      const jn = $('#joinName'); if (jn) jn.value = (ss.profiles[0] && ss.profiles[0].name) || '';
      this.renderJoinClasses();
      const js = $('#joinStatus'); if (js) js.textContent = code ? ('초대 코드 ' + code + ' 로 입장해요!') : '';
      ov.classList.remove('hidden');
      if (!code && jc) setTimeout(() => { try { jc.focus(); } catch (e) { } }, 60);
    },
    renderJoinClasses() {
      const box = $('#joinClasses'); if (!box) return;
      const ss = global.M4UI._debug.setStartState();
      const cur = (ss.profiles[0] && ss.profiles[0].cls) || 'knight';
      box.innerHTML = CLASS_KEYS.map(k => {
        const c = D.CLASSES[k];
        const short = c.name.replace('수호 ', '').replace('별빛 ', '').replace('바람 ', '');
        return `<button type="button" class="cls-btn ${k === cur ? 'on' : ''}" data-cls="${k}" style="--c:${c.color}">${c.icon}<span>${short}</span></button>`;
      }).join('');
      box.querySelectorAll('.cls-btn').forEach(b => b.onclick = () => {
        ss.profiles[0].cls = b.dataset.cls; Snd.init(); Snd.play('ui'); this.renderJoinClasses();
      });
    },
    closeJoin() {
      const ov = $('#joinOverlay'); if (ov) ov.classList.add('hidden');
      if (this.role === 'guest' && !this.joined) this.stop();
    },
    submitJoin() {
      const jc = $('#joinCode'), js = $('#joinStatus');
      const code = (jc ? jc.value : '').replace(/\D/g, '');
      if (!/^\d{4}$/.test(code)) { if (js) js.textContent = '⚠️ 4자리 숫자 방 코드를 입력해 주세요!'; Snd.play('wrong'); return; }
      const ss = global.M4UI._debug.setStartState();
      const prof = ss.profiles[0] || { name: '친구', cls: 'knight' };
      Snd.init(); Snd.play('ui');
      this.joinRoom(code, prof);
    },

    /* ============================================================
       HOST — 방 만들기
       ============================================================ */
    hostRoom(cfg) {
      cfg = cfg || {};
      this.stop();
      const M4 = global.M4;
      this.active = true; this.role = 'host'; this.cid = this.genCid();
      this.partySize = clamp(Number(cfg.partySize) || 3, 2, 3);
      this.aiFill = true;
      this.started = false; this.joined = true;
      const prof = cfg.profile || { name: '나', cls: 'knight' };
      this.hostProfiles = (cfg.profiles && cfg.profiles.length === 3) ? cfg.profiles.slice(0, 3) : M4.save.profiles;
      this.hostProfile = { name: this.sanitizeName(prof.name || '나'), cls: D.CLASSES[prof.cls] ? prof.cls : 'knight' };
      this.clients = new Map(); this.seenMid = new Set(); this.fxQueue = [];
      this.seq = 0; this.snapSeq = 0;
      this.peerState = (typeof Peer !== 'undefined') ? 'connecting' : 'off';
      this.relayState = 'connecting'; this.relayReady = false;
      this.room = this.genCode();
      this.qrCode = '';
      this.lobby = null;
      const ov = $('#lobbyOverlay'); if (ov) ov.classList.remove('hidden');
      const jv = $('#joinOverlay'); if (jv) jv.classList.add('hidden');
      this.startRelay();
      this.createPeerHost(0);
      this.broadcastLobby();
      this.renderLobby();
    },
    startRelay() {
      const self = this;
      Relay.start(this.room, this.cid, {
        onStatus: s => { self.relayState = s; self.relayReady = (s === 'online'); self.renderLobby(); },
        onReady: () => { self.relayState = 'online'; self.relayReady = true; self.renderLobby(); if (self.role === 'host') self.broadcastLobby(); else self.sendGuestJoin(); },
        onMsg: m => { if (self.role === 'host') self.onHostMsg(m); else self.onGuestMsg(m); }
      });
    },
    createPeerHost(attempt) {
      if (!this.active || this.role !== 'host') return;
      if (typeof Peer === 'undefined') { this.peerState = 'off'; this.renderLobby(); return; }
      try { if (this.peer) { try { this.peer.destroy(); } catch (e) { } } } catch (e) { }
      this.peerState = 'connecting';
      let peer;
      try { peer = new Peer(PEER_PREFIX + this.room, { debug: 0 }); } catch (e) { this.peerState = 'off'; this.renderLobby(); return; }
      this.peer = peer;
      peer.on('open', () => { if (this.peer !== peer) return; this.peerState = 'ready'; this.renderLobby(); this.broadcastLobby(); });
      peer.on('connection', conn => {
        if (this.peer !== peer) return;
        this.conns.set(conn.peer, conn);
        conn.on('open', () => { try { conn.send(this.hostLobbyPayload()); } catch (e) { } });
        conn.on('data', data => { if (data && typeof data === 'object' && data.f && !conn.__cid) conn.__cid = String(data.f); this.onHostMsg(data); });
        conn.on('close', () => {
          this.conns.delete(conn.peer);
          if (conn.__cid && this.clients.has(conn.__cid)) this.removeClient(conn.__cid, '연결 끊김');
        });
        conn.on('error', () => { });
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
      peer.on('error', e => {
        if (this.peer !== peer) return;
        const ty = e && e.type;
        if (ty === 'unavailable-id' && !this.started && attempt < 4) {
          try { peer.destroy(); } catch (_) { }
          let nc; do { nc = this.genCode(); } while (nc === this.room);
          this.room = nc; this.qrCode = ''; this.renderLobby(); this.broadcastLobby();
          this.startRelay();
          this.createPeerHost(attempt + 1); return;
        }
        this.peerState = 'off'; this.renderLobby();
      });
      this.renderLobby();
    },
    hostLobbyPayload() {
      const players = [{ slot: 0, cid: this.cid, name: this.hostProfile.name, cls: this.hostProfile.cls, eq: global.M4.save.equipped, lvl: global.M4.save.level, host: true }];
      const sorted = Array.from(this.clients.values()).sort((a, b) => a.slot - b.slot);
      for (const cl of sorted) players.push({ slot: cl.slot, cid: cl.cid, name: cl.name, cls: cl.cls, eq: cl.eq, lvl: cl.lvl });
      return { k: 'lobby', seq: ++this.seq, code: this.room, partySize: this.partySize, aiFill: this.aiFill, status: this.statusInfo(), players, hostCid: this.cid };
    },
    broadcastLobby() {
      if (!this.active || this.role !== 'host') return;
      const payload = this.hostLobbyPayload();
      this.lobby = payload;
      this.sendAll(payload);
      if (!this.started) this.renderLobby();
    },
    sendAll(obj) {
      let sent = false;
      this.conns.forEach(conn => { if (conn && conn.open) { try { conn.send(obj); sent = true; } catch (e) { } } });
      if (this.relayReady) { try { if (Relay.publish(obj)) sent = true; } catch (e) { } }
      return sent;
    },
    sendTo(cid, obj) {
      obj.to = cid; obj.seq = ++this.seq;
      this.sendAll(obj);
    },
    removeClient(cid, reason) {
      const cl = this.clients.get(cid); if (!cl) return;
      this.clients.delete(cid);
      this.conns.forEach((conn, key) => { if (conn && conn.__cid === cid) { conn.__cid = null; } });
      const M4 = global.M4;
      if (this.started && M4.netRole === 'host') {
        const hero = M4.heroes.find(h => h.cid === cid && h.remote);
        if (hero) { hero.remote = false; hero.takeover = true; hero.cid = null; hero.gauge = 0; }
        M4.netBanner('🤖 ' + cl.name + ' 연결 끊김 → AI 친구가 대신 싸워요!', '#fbbf24');
        if (global.M4UI) global.M4UI.toast('🤖 ' + cl.name + ' 대신 AI가 싸울게요!');
      } else if (!this.started) {
        this.broadcastLobby();
        if (global.M4UI) global.M4UI.toast('👋 ' + cl.name + ' 님이 나갔어요');
      }
    },
    hostStart() {
      if (!this.active || this.role !== 'host') return;
      const M4 = global.M4;
      const chk = $('#lobbyAiFill'); if (chk) this.aiFill = chk.checked;
      const guests = Array.from(this.clients.values()).sort((a, b) => a.slot - b.slot);
      const players = [{ slot: 0, cid: this.cid, name: this.hostProfile.name, cls: this.hostProfile.cls, eq: M4.save.equipped, lvl: M4.save.level, host: true }];
      for (const cl of guests) players.push({ slot: cl.slot, cid: cl.cid, name: cl.name, cls: cl.cls, eq: cl.eq, lvl: cl.lvl });
      if (this.aiFill) {
        const profs = this.hostProfiles || M4.save.profiles;
        for (let i = players.length; i < this.partySize; i++) {
          const prof = profs[i] || profs[0] || { name: '친구', cls: 'knight' };
          players.push({ slot: i, ai: true, name: this.sanitizeName(prof.name || '친구'), cls: D.CLASSES[prof.cls] ? prof.cls : 'knight', eq: null, lvl: M4.save.level });
        }
      }
      this.playersForStart = players;
      this.started = true;
      const msg = { k: 'start', seq: ++this.seq, partySize: this.partySize, aiFill: this.aiFill, unitFilter: M4.save.unitFilter || 'all', players, hostCid: this.cid };
      this.sendAll(msg);
      const ov = $('#lobbyOverlay'); if (ov) ov.classList.add('hidden');
      if (global.M4UI && global.M4UI.startGame) {
        global.M4UI.startGame({
          partySize: this.partySize, profiles: (this.hostProfiles || M4.save.profiles).slice(0, 3),
          unitFilter: msg.unitFilter, partyAI: this.aiFill, fromRoom: true, sound: M4.save.sound
        });
      }
    },
    leaveRoom() {
      if (this.role === 'host') {
        try { this.sendAll({ k: 'bye', seq: ++this.seq }); } catch (e) { }
        setTimeout(() => { this.stop(); }, 120);
      } else if (this.role === 'guest') {
        try { this.sendGuestMsg({ k: 'leave' }); } catch (e) { }
        this.stop();
      }
      const ov = $('#lobbyOverlay'); if (ov) ov.classList.add('hidden');
      const jv = $('#joinOverlay'); if (jv) jv.classList.add('hidden');
      this.role = 'none'; this.active = false;
      this.renderLobby();
    },

    /* ---------------------------------------------------------- host msg */
    onHostMsg(msg) {
      if (!this.active || this.role !== 'host' || !msg || typeof msg !== 'object') return;
      const M4 = global.M4;
      const cid = String(msg.f || '');
      if (!cid || cid === this.cid) return;
      if (msg.mid) { if (this.seenMid.has(msg.mid)) return; this.seenMid.add(msg.mid); if (this.seenMid.size > 600) { const arr = Array.from(this.seenMid); this.seenMid = new Set(arr.slice(arr.length - 300)); } }
      let cl = this.clients.get(cid);
      if (msg.k === 'join') {
        if (this.started) { this.sendTo(cid, { k: 'notice', text: '⏳ 이미 게임이 시작됐어요! 다음 방에서 만나요.' }); return; }
        if (!cl && this.clients.size >= this.partySize - 1) {
          this.sendTo(cid, { k: 'notice', text: '🚫 방이 가득 찼어요!', full: 1 });
          return;
        }
        if (!cl) {
          let slot = 1; const used = new Set(Array.from(this.clients.values()).map(c => c.slot));
          while (used.has(slot) && slot < this.partySize) slot++;
          cl = {
            cid, slot, name: this.sanitizeName(msg.name), cls: D.CLASSES[msg.cls] ? msg.cls : 'knight',
            eq: this.sanitizeEq(msg.eq), lvl: clamp(Number(msg.lvl) || 1, 1, 99), lastSeen: Date.now()
          };
          this.clients.set(cid, cl);
          Snd.play('coin');
          if (global.M4UI) global.M4UI.toast('👋 ' + esc(cl.name) + ' 님이 입장했어요!', 'good');
        } else {
          cl.lastSeen = Date.now();
          cl.name = this.sanitizeName(msg.name); cl.cls = D.CLASSES[msg.cls] ? msg.cls : cl.cls;
          cl.eq = this.sanitizeEq(msg.eq); cl.lvl = clamp(Number(msg.lvl) || 1, 1, 99);
        }
        this.broadcastLobby();
        return;
      }
      if (!cl) return;
      cl.lastSeen = Date.now();
      if (msg.k === 'ping' || msg.k === 'ready') return;
      if (msg.k === 'leave') { this.removeClient(cid, '나가기'); return; }
      if (!this.started || M4.netRole !== 'host') return;
      const hero = this.heroByCid(cid);
      if (!hero) return;

      if (msg.k === 'me') {
        hero.name = this.sanitizeName(msg.name);
        hero.eq = this.sanitizeEq(msg.eq);
        hero.level = clamp(Number(msg.lvl) || 1, 1, 99);
        hero.st = M4.computeStatsFor({ cls: hero.cls }, hero.eq, hero.level);
        hero.maxHp = hero.st.maxHp; hero.hp = Math.min(hero.hp, hero.maxHp);
        return;
      }
      if (msg.k === 'p') {
        hero.x = clamp(Number(msg.x) || hero.x, 0, D.WORLD.w); hero.y = clamp(Number(msg.y) || hero.y, 0, D.WORLD.h);
        try { M4.resolveCircle(M4.world, hero); } catch (e) { }
        hero.face = Number(msg.fc) || 0; hero.moving = !!msg.mv; hero.walkT = Number(msg.wk) || hero.walkT;
        if (msg.d) hero.dashT = Math.max(hero.dashT || 0, 0.12);
        return;
      }
      if (msg.k === 'atk') {
        if (hero && hero.alive && hero.atkCd <= 0 && hero.dashT <= 0) {
          M4.doAttack(hero, (msg.ang === null || msg.ang === undefined) ? null : Number(msg.ang), 1, false);
        }
        return;
      }
      if (msg.k === 'sk') {
        const idx = msg.i === 1 ? 1 : 0;
        const sk = D.SKILLS[msg.s];
        if (!sk) return;
        if (idx === 0 && sk.id !== hero.clsDef.skill.id) return;
        if (idx === 1 && sk.free) return;
        if (hero.skillCd[idx] > 0 || !hero.alive) return;
        hero.skillCd[idx] = sk.cd;
        M4.castSkill(hero, sk);
        M4.addText(hero.x, hero.y - 100, sk.icon + ' ' + sk.name + '!', sk.color, 22);
        return;
      }
      if (msg.k === 'dash') {
        hero.iframe = Math.max(hero.iframe, 0.25);
        M4.addEffect({ kind: 'speedLines', x: hero.x, y: hero.y - 26, ang: hero.face, color: hero.clsDef.trim, dur: 0.24 });
        M4.burst(hero.x, hero.y - 20, { count: 8, colors: [hero.clsDef.trim, '#ffffff'], speed: 200, life: 0.3, size: 5 });
        return;
      }
      if (msg.k === 'take') {
        const ids = Array.isArray(msg.ids) ? msg.ids : [];
        if (ids.length) M4.drops = M4.drops.filter(d => ids.indexOf(d.id) < 0);
        return;
      }
      if (msg.k === 'pad') {
        const pad = M4.world.pads[Number(msg.i)];
        if (pad && (pad.cd || 0) <= 0) M4.teleportParty(pad);
        return;
      }
      if (msg.k === 'qr') {
        const res = {
          trigger: msg.tr, correct: !!msg.ok,
          ctx: { enemyUid: msg.eu, chestIdx: msg.ci, altarIdx: msg.ai, bossPhase: !!msg.bp, enemy: undefined, chest: undefined, altar: undefined },
          q: { unit: msg.u || 'u11' }
        };
        M4.applyGuestQuizResult(res, hero.slot);
        if (msg.tr === 'super') hero.gauge = 0;
        return;
      }
    },
    heroByCid(cid) { return global.M4.heroes.find(h => h.remote && h.cid === cid) || null; },
    sanitizeName(n) { const s = String(n == null ? '' : n).replace(/[<>]/g, '').trim().slice(0, 8); return s || '친구'; },
    sanitizeEq(eq) {
      const out = {};
      if (!eq || typeof eq !== 'object') return out;
      for (const cat of EQ_CATS) {
        const id = String(eq[cat] || '');
        if (!/^[a-z]+\d+$/.test(id)) continue;
        const list = D.COSMETICS[cat] || D.EQUIPMENT[cat] || [];
        if (list.some(x => x.id === id)) out[cat] = id;
      }
      return out;
    },

    /* ============================================================
       HOST — 게임 시작 후 (afterStart)
       ============================================================ */
    afterStart(cfg) {
      const M4 = global.M4;
      if (this.role === 'host' && this.active) {
        M4.netRole = 'host';
        this.started = true; this.joined = true;
        const players = this.playersForStart || [{ slot: 0, host: true, name: this.hostProfile.name, cls: this.hostProfile.cls }];
        M4.heroes = players.map(pl => {
          const prof = { name: pl.name, cls: pl.cls };
          const h = M4.makeHero(pl.slot, prof);
          h.slot = pl.slot; h.level = pl.lvl || M4.save.level;
          if (pl.ai || pl.host) { h.eq = null; h.noAutoStats = false; h.remote = false; h.takeover = false; }
          if (!pl.host && !pl.ai) {
            h.eq = this.sanitizeEq(pl.eq); h.cid = pl.cid; h.remote = true; h.noAutoStats = true; h.level = pl.lvl || 1;
            h.st = M4.computeStatsFor({ cls: h.cls }, h.eq, h.level);
            h.maxHp = h.st.maxHp; h.hp = h.maxHp;
          }
          return h;
        });
        M4.refreshStats(true);
        M4.active = 0; M4.save.activeSlot = 0;
        this.fxQueue = []; this.snapAcc = 0; this.relaySnapAcc = 0; this.sweepAcc = 0;
        this.eMirror = new Map(); this.projMirror = [];
        this.updateNetChip();
      }
    },
    tick(dt) {
      if (!this.active) return;
      const M4 = global.M4;
      if (this.role === 'host') {
        if (this.peerState !== 'ready' && typeof Peer !== 'undefined') {
          this.retryAcc += dt;
          if (this.retryAcc > 6 && !this.started) { this.retryAcc = 0; this.createPeerHost(1); }
        }
        this.sweepAcc += dt;
        if (this.sweepAcc > 1.5) {
          this.sweepAcc = 0; const now = Date.now();
          for (const cl of Array.from(this.clients.values())) {
            if (now - cl.lastSeen > 9000) this.removeClient(cl.cid, 'timeout');
          }
        }
        if (this.started && M4.screen === 'play' && M4.netRole === 'host') {
          this.snapAcc += dt;
          if (this.snapAcc >= 0.085) {
            const step = this.snapAcc; this.snapAcc = 0;
            this.hostSendSnap(step);
          }
        }
        if (this.started && M4.screen === 'play') this.updateNetChip();
      }
    },
    hostSendSnap(step) {
      const msg = this.buildSnap();
      let peerSent = false;
      this.conns.forEach(conn => { if (conn && conn.open) { try { conn.send(msg); peerSent = true; } catch (e) { } } });
      if (this.relayReady) {
        this.relaySnapAcc += step || 0.085;
        if ((!peerSent && this.relaySnapAcc >= 0.1) || this.relaySnapAcc >= 0.32) {
          this.relaySnapAcc = 0;
          try { Relay.publish(msg); } catch (e) { }
        }
      }
    },
    buildSnap() {
      const M4 = global.M4;
      const heroes = M4.heroes.map(h => ({
        i: h.slot, n: h.name, c: h.cls, eq: h.eq || M4.save.equipped, en: h.enh || M4.save.enh,
        x: Math.round(h.x), y: Math.round(h.y), fc: Math.round(h.face * 100) / 100,
        hp: Math.round(Math.max(0, h.hp)), mx: h.maxHp, al: h.alive ? 1 : 0, dn: h.alive ? 0 : Math.ceil(h.downT || 0),
        mv: h.moving ? 1 : 0, wk: Math.round((h.walkT % 100) * 10) / 10,
        a: Math.round((h.atkAnim || 0) * 100) / 100, ad: Math.round((h.atkDir || 0) * 100) / 100,
        dt: h.dashT > 0 ? 1 : 0, fl: h.flash > 0.02 ? 1 : 0, lv: h.level || M4.save.level,
        g: Math.round(h.remote ? (h.gauge || 0) : (h.slot === M4.active ? M4.quizGauge : (h.gauge || 0))),
        pl: h.remote ? (Number(h.petLv) || 1) : ((M4.petLvOf && M4.petLvOf((h.eq || M4.save.equipped || {}).pet)) || 1)
      }));
      const enemies = [];
      for (const e of M4.enemies) {
        if (enemies.length >= 90) break;
        enemies.push({ u: e.uid, k: e.kind, x: Math.round(e.x), y: Math.round(e.y), h: Math.round(Math.max(0, e.hp)), m: e.maxHp, s: e.shielded ? 1 : 0, p: e.phaseIdx || 0, f: e.flash > 0.02 ? 1 : 0, fc: e.facing || 1, fr: e.freeze > 0.05 ? 1 : 0, st: e.stun > 0.05 ? 1 : 0, l: e.lv || 1, nm: e.named ? 1 : 0 });
      }
      const drops = [];
      for (const d of M4.drops) { if (drops.length >= 60) break; drops.push([d.id, DROP_TYPES.indexOf(d.type), Math.round(d.x), Math.round(d.y), d.value]); }
      const chests = M4.world.chests.map(c => c.opened ? '1' : '0').join('');
      const altars = M4.world.altars.map(a => Math.round(Math.max(0, a.cd) * 10) / 10);
      const pj = [];
      for (const p of M4.projectiles) { if (pj.length >= 40) break; if (p.ghost) continue; pj.push([p.from === 'enemy' ? 0 : 1, p.kind, Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy), p.r || 10, p.color || '#fbbf24']); }
      const tg = M4.telegraphs.slice(0, 14).map(t => [Math.round(t.x), Math.round(t.y), t.r, t.dur, Math.round(t.t * 100) / 100, t.color || '', t.dmgR ? 1 : 0]);
      const zn = M4.zones.slice(0, 8).map(z => [Math.round(z.x), Math.round(z.y), z.r, Math.round(z.t * 100) / 100, z.dur, z.color || '#4ade80']);
      const ev = this.fxQueue.splice(0, 90);
      return { k: 'snap', sq: ++this.snapSeq, t: Math.round(M4.time * 100) / 100, h: heroes, e: enemies, d: drops, c: chests, a: altars, pj, tg, zn, ev, bossU: M4.boss ? M4.boss.uid : 0 };
    },
    pushFx(o) {
      if (!this.isHostGame()) return;
      if (this.fxQueue.length > 160) this.fxQueue.splice(0, this.fxQueue.length - 160);
      this.fxQueue.push(o);
    },
    sendQuizTo(cid, q) {
      let cl = null; this.clients.forEach(c => { if (c.cid === cid) cl = c; });
      if (!cl) return false;
      try {
        this._qlog = this._qlog || [];
        const e = global.M4.enemies.find(x => x.uid === q.eu);
        this._qlog.push({ q: q, t: Math.round(performance.now() / 100) / 10, e: e ? { k: e.kind, x: Math.round(e.x), y: Math.round(e.y) } : null });
        if (this._qlog.length > 20) this._qlog.shift();
      } catch (err) { }
      this.sendTo(cid, Object.assign({ k: 'quiz' }, q));
      return true;
    },

    /* ============================================================
       GUEST — 방 입장
       ============================================================ */
    joinRoom(code, profile) {
      const M4 = global.M4;
      this.stop();
      this.active = true; this.role = 'guest'; this.cid = this.genCid(); this.room = String(code);
      this.myName = this.sanitizeName(profile && profile.name);
      this.myCls = D.CLASSES[profile && profile.cls] ? profile.cls : 'knight';
      this.guest = { name: this.myName, cls: this.myCls, eq: M4.save.equipped, lvl: M4.save.level };
      this.started = false; this.joined = false; this.lobby = null;
      this.peerState = (typeof Peer !== 'undefined') ? 'connecting' : 'off';
      this.relayState = 'connecting'; this.relayReady = false;
      this.joinT0 = Date.now(); this.joinWarned = false;
      this.seenSeq = new Set(); this.seenMid = new Set(); this.lastSnapSeq = 0; this.lastSnapAt = Date.now();
      this.qrCode = ''; this.fxQueue = [];
      const jv = $('#joinOverlay'); if (jv) jv.classList.add('hidden');
      const ov = $('#lobbyOverlay'); if (ov) ov.classList.remove('hidden');
      this.renderLobby();
      this.startRelay();
      this.createGuestPeer();
    },
    createGuestPeer() {
      if (!this.active || this.role !== 'guest') return;
      if (typeof Peer === 'undefined') { this.peerState = 'off'; return; }
      try { if (this.peer) { try { this.peer.destroy(); } catch (e) { } } } catch (e) { }
      this.peerState = 'connecting';
      let peer; try { peer = new Peer({ debug: 0 }); } catch (e) { this.peerState = 'off'; return; }
      this.peer = peer;
      peer.on('open', () => {
        if (this.peer !== peer) return;
        const conn = peer.connect(PEER_PREFIX + this.room, { reliable: true });
        this.hostConn = conn;
        conn.on('open', () => { if (this.peer !== peer) return; this.peerState = 'ready'; this.sendGuestJoin(); this.renderLobby(); });
        conn.on('data', data => this.onGuestMsg(data));
        conn.on('close', () => { if (this.hostConn === conn) this.hostConn = null; });
        conn.on('error', () => { });
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
      peer.on('error', () => { if (this.peer !== peer) return; this.peerState = 'off'; this.renderLobby(); });
    },
    sendGuestMsg(obj) {
      if (!this.active || this.role !== 'guest') return;
      obj.f = this.cid; obj.mid = this.cid + ':' + (++this.midSeq);
      if (obj.k === 'qr') this._lastQr = obj;
      let sent = false;
      if (this.hostConn && this.hostConn.open) { try { this.hostConn.send(obj); sent = true; } catch (e) { } }
      const important = (obj.k === 'join' || obj.k === 'leave' || obj.k === 'take' || obj.k === 'qr' || obj.k === 'ready');
      if (this.relayReady && (important || !sent)) { try { if (Relay.publish(obj)) sent = true; } catch (e) { } }
      return sent;
    },
    sendGuestJoin() {
      if (!this.active || this.role !== 'guest' || this.started) return;
      this.sendGuestMsg({ k: 'join', name: this.myName, cls: this.myCls, eq: this.guest.eq, lvl: this.guest.lvl });
    },
    onGuestMsg(msg) {
      if (!this.active || this.role !== 'guest' || !msg || typeof msg !== 'object') return;
      const M4 = global.M4;
      if (msg.f === this.cid) return;
      if (msg.to && msg.to !== this.cid) return;
      if (msg.k === 'snap') {
        if (msg.sq <= this.lastSnapSeq) return;
        this.lastSnapSeq = msg.sq; this.lastSnapAt = Date.now(); this.lastSnapRecvCount++;
        if (M4.netRole === 'guest') this.applySnap(msg);
        return;
      }
      if (msg.seq) { if (this.seenSeq.has(msg.seq)) return; this.seenSeq.add(msg.seq); if (this.seenSeq.size > 400) { const arr = Array.from(this.seenSeq); this.seenSeq = new Set(arr.slice(arr.length - 200)); } }
      if (msg.k === 'lobby') {
        this.lobby = msg; this.joined = true;
        const jv = $('#joinOverlay'); if (jv) jv.classList.add('hidden');
        const ov = $('#lobbyOverlay'); if (ov) ov.classList.remove('hidden');
        this.renderLobby();
        return;
      }
      if (msg.k === 'start') {
        if (this.started) return;
        this.started = true;
        const me = (msg.players || []).find(p => p.cid === this.cid) || (msg.players || [])[0];
        this.mySlot = me ? me.slot : 0;
        const ov = $('#lobbyOverlay'); if (ov) ov.classList.add('hidden');
        const jv = $('#joinOverlay'); if (jv) jv.classList.add('hidden');
        this.lastSnapSeq = 0; this.lastSnapAt = Date.now(); this.eMirror = new Map(); this.projMirror = [];
        if (global.M4UI && global.M4UI.startGuestPlay) {
          global.M4UI.startGuestPlay({ partySize: msg.partySize, players: msg.players, mySlot: this.mySlot, unitFilter: msg.unitFilter });
        }
        return;
      }
      if (msg.k === 'quiz') {
        const ctx = { trigger: msg.tr };
        if (msg.tr === 'shield') { ctx.enemyUid = msg.eu; ctx.enemy = this.eMirror.get(msg.eu) || undefined; ctx.bossPhase = !!msg.bp; }
        if (msg.tr === 'chest' && msg.ci !== undefined) { ctx.chestIdx = msg.ci; ctx.chest = M4.world ? M4.world.chests[msg.ci] : undefined; }
        if (msg.tr === 'altar' && msg.ai !== undefined) { ctx.altarIdx = msg.ai; ctx.altar = M4.world ? M4.world.altars[msg.ai] : undefined; }
        if (M4.quizQueue.length < 2) { M4.quizQueue.push(ctx); Snd.play('quiz'); }
        return;
      }
      if (msg.k === 'notice') {
        if (msg.full && !this.joined) {
          this.stop();
          const ov = $('#lobbyOverlay'); if (ov) ov.classList.add('hidden');
          const js = $('#joinStatus'); if (js) js.textContent = msg.text;
          const jv = $('#joinOverlay'); if (jv) jv.classList.remove('hidden');
          this.role = 'none'; this.active = false;
          return;
        }
        if (M4.screen === 'play' && global.M4UI) global.M4UI.toast(msg.text);
        else { const js = $('#joinStatus'); if (js) js.textContent = msg.text; }
        return;
      }
      if (msg.k === 'bye') { this.hostLeft('📴 방장이 방을 닫았어요.'); return; }
    },
    hostLeft(text) {
      const M4 = global.M4;
      if (this.role !== 'guest') return;
      if (M4.screen === 'play' && M4.netRole === 'guest') { this.guestFallbackLocal(text + ' 혼자서 계속 모험해요!'); return; }
      this.stop();
      const ov = $('#lobbyOverlay'); if (ov) ov.classList.add('hidden');
      const js = $('#joinStatus'); if (js) js.textContent = text;
      const jv = $('#joinOverlay'); if (jv) jv.classList.remove('hidden');
      if (global.M4UI) global.M4UI.toast(text, 'warn');
    },

    /* ---------------------------------------------------------- guest after start */
    guestAfterStart(cfg) {
      const M4 = global.M4;
      M4.netRole = 'guest';
      this.started = true; this.joined = true; this.active = true; this.role = 'guest';
      const players = cfg.players || [];
      const me = players.find(p => p.cid === this.cid) || players.find(p => p.slot === cfg.mySlot) || players[0] || { slot: 0, name: this.myName, cls: this.myCls, lvl: M4.save.level };
      this.mySlot = me.slot;
      this.myName = me.name; this.myCls = me.cls;
      M4.save.profiles[0] = { name: this.sanitizeName(me.name), cls: D.CLASSES[me.cls] ? me.cls : 'knight' };
      M4.save.partySize = cfg.partySize;
      try { M4.persist(); } catch (e) { }
      this.guest.eq = M4.save.equipped; this.guest.lvl = M4.save.level;
      M4.heroes = players.map(pl => {
        const h = M4.makeHero(pl.slot, { name: pl.name, cls: pl.cls });
        const isMe = pl.cid === this.cid || (pl.slot === this.mySlot);
        h.slot = pl.slot; h.level = pl.lvl || 1;
        h.eq = isMe ? M4.save.equipped : this.sanitizeEq(pl.eq);
        h.noAutoStats = true; h.remote = !isMe;
        if (isMe) { h.st = M4.computeStats(0); h.maxHp = h.st.maxHp; h.hp = h.maxHp; h.cid = this.cid; h.level = M4.save.level; }
        else { h.st = M4.computeStatsFor({ cls: pl.cls }, h.eq, h.level); h.maxHp = h.st.maxHp; h.hp = h.maxHp; }
        h._tx = h.x; h._ty = h.y;
        return h;
      });
      const myIdx = M4.heroes.findIndex(h => h.cid === this.cid);
      M4.active = myIdx >= 0 ? myIdx : 0;
      this.mySlot = M4.heroes[M4.active].slot;
      M4.enemies = []; M4.drops = []; M4.projectiles = []; M4.effects = []; M4.telegraphs = []; M4.zones = []; M4.boss = null;
      M4.quizGauge = 0; M4.superReady = false; M4.quizQueue = []; M4.mp = 100; M4.quizStreak = 0;
      M4.world.pads.forEach(p => { p.cd = 0; p.charge = 0; });
      M4.cam.x = M4.heroes[M4.active].x; M4.cam.y = M4.heroes[M4.active].y; M4.cam.shake = 0;
      this.eMirror = new Map(); this.projMirror = []; this.lastSnapSeq = 0; this.lastSnapAt = Date.now(); this.lastSnapRecvCount = 0;
      this.seenSeq = new Set(); this.fxQueue = []; this.pAcc = 0; this.pingAcc = 0; this.hostCheckAcc = 0;
      this.gaugeHoldUntil = 0;
      this.sendGuestMsg({ k: 'join', name: this.myName, cls: this.myCls, eq: this.guest.eq, lvl: this.guest.lvl });
      this.sendGuestMsg({ k: 'ready' });
      this.updateNetChip();
    },

    /* ---------------------------------------------------------- guest actions */
    guestAtk(ang) { this.sendGuestMsg({ k: 'atk', ang: (ang === null || ang === undefined) ? null : Math.round(Number(ang) * 100) / 100 }); },
    guestSkill(idx, skId) { this.sendGuestMsg({ k: 'sk', i: idx, s: skId }); },
    guestDash() { this.sendGuestMsg({ k: 'dash' }); },
    guestQuizResult(res) {
      const M4 = global.M4;
      const q = res.q || {}, ctx = res.ctx || {};
      const stats = M4.save.stats;
      const unitId = q.unit || 'u11';
      if (!stats.units[unitId]) stats.units[unitId] = { a: 0, c: 0 };
      stats.units[unitId].a++; stats.answered++;
      if (res.correct) {
        stats.correct++; stats.units[unitId].c++; M4.quizStreak++;
        if (M4.quizStreak > stats.bestStreak) stats.bestStreak = M4.quizStreak;
      } else { M4.quizStreak = 0; M4.save.streakClaimed = 0; }
      if (res.correct) {
        if (res.trigger === 'super') M4.addXp(M4.quizXp ? M4.quizXp('super', M4.quizStreak) : 55 + Math.min(40, M4.quizStreak * 5));
        else if (res.trigger === 'chest') M4.addXp(M4.quizXp ? M4.quizXp('chest') : 24);
        else if (res.trigger === 'altar') M4.addXp(M4.quizXp ? M4.quizXp('altar') : 36);
        else if (res.trigger === 'shield') M4.addXp(M4.quizXp ? M4.quizXp('shield') : 30);
      } else M4.addXp(M4.quizXp ? M4.quizXp('wrong') : 5);
      this.sendGuestMsg({
        k: 'qr', tr: res.trigger, ok: res.correct ? 1 : 0,
        eu: ctx.enemy ? ctx.enemy.uid : ctx.enemyUid,
        ci: ctx.chestIdx, ai: ctx.altarIdx, bp: ctx.bossPhase ? 1 : 0, u: unitId
      });
      if (res.trigger === 'super') { M4.superReady = false; M4.quizGauge = 0; this.gaugeHoldUntil = Date.now() + 1400; }
      if (res.correct) {
        if (res.trigger === 'chest') { const bf = [['전설의 힘', 'atk', 1.5, 22, '⚔️', '#fb7185'], ['바람의 가호', 'spd', 1.35, 25, '🌬️', '#38bdf8'], ['자석 폭발', 'magnet', 2.4, 25, '🧲', '#c084fc']][Math.floor(Math.random() * 3)]; M4.addBuff(bf[0], bf[1], bf[2], bf[3], bf[4], bf[5]); }
        if (res.trigger === 'altar') { const bf = [['제단의 축복', 'atk', 2.0, 25, '⚔️', '#fde047'], ['무적의 성벽', 'invincible', 1, 10, '🛡️', '#93c5fd'], ['정밀의 눈', 'crit', 0.3, 25, '🎯', '#c084fc']][Math.floor(Math.random() * 3)]; M4.addBuff(bf[0], bf[1], bf[2], bf[3], bf[4], bf[5]); }
      }
      try { M4.persist(); } catch (e) { }
      if (global.M4UI) { global.M4UI.updateHud(); }
    },

    /* ---------------------------------------------------------- guest update */
    guestUpdate(dt) {
      const M4 = global.M4;
      const me = M4.heroes[M4.active];
      if (!me) return;
      /* 내 위치·방향 전송 (~15Hz) */
      this.pAcc += dt;
      if (this.pAcc >= 0.065) {
        this.pAcc = 0;
        this.sendGuestMsg({ k: 'p', x: Math.round(me.x), y: Math.round(me.y), fc: Math.round(me.face * 100) / 100, mv: me.moving ? 1 : 0, wk: Math.round((me.walkT % 100) * 10) / 10, d: me.dashT > 0 ? 1 : 0 });
      }
      /* 원격 영웅·몬스터 보간: 스냅샷 목표 + 추정 속도로 짧게 예측(데드레코닝) 후 지수 보간 */
      const nowP = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const sinceSnap = this.snapPerfAt ? Math.min(0.14, Math.max(0, (nowP - this.snapPerfAt) / 1000)) : 0;
      const k = 1 - Math.exp(-dt * 15);
      for (const h of M4.heroes) {
        if (h === me) { h.atkAnim = Math.max(0, h.atkAnim - dt); h.flash = Math.max(0, h.flash - dt); h.petT += dt; if (h.dashT > 0) h.dashT = Math.max(0, h.dashT - dt); continue; }
        if (h._tx !== undefined) {
          const lead = Math.min(sinceSnap, 0.11);
          const ex = h._tx + (h._evx || 0) * lead, ey = h._ty + (h._evy || 0) * lead;
          const dx = ex - h.x, dy = ey - h.y, dd = Math.hypot(dx, dy);
          if (dd > 320) { h.x = ex; h.y = ey; }
          else { h.x += dx * k; h.y += dy * k; }
        }
        if (h._faceT !== undefined) {
          let df = h._faceT - h.face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          h.face += df * Math.min(1, dt * 14);
        }
        if (h._moving) h.walkT += dt;
        h.petT += dt;
        h.atkAnim = Math.max(0, h.atkAnim - dt);
        if (h.flash > 0) h.flash = Math.max(0, h.flash - dt);
      }
      /* 몬스터 보간 */
      const ke = 1 - Math.exp(-dt * 13);
      for (const e of M4.enemies) {
        if (e._tx !== undefined) {
          const lead = Math.min(sinceSnap, 0.11);
          const ex = e._tx + (e._evx || 0) * lead, ey = e._ty + (e._evy || 0) * lead;
          const dx = ex - e.x, dy = ey - e.y, dd = Math.hypot(dx, dy);
          if (dd > 360) { e.x = ex; e.y = ey; }
          else { e.x += dx * ke; e.y += dy * ke; }
        }
        /* 지연 감소 체력바(잔상) */
        if (e.hpLag === undefined) e.hpLag = e.hp;
        if (e.hpLag < e.hp) e.hpLag = e.hp;
        else if (e.hpLag > e.hp) e.hpLag = Math.max(e.hp, e.hpLag - (e.maxHp * 0.16 + 24) * dt - (e.hpLag - e.hp) * Math.min(1, dt * 2.4));
        e.animT += dt;
        if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
        if (e.spawnT > 0) e.spawnT = Math.max(0, e.spawnT - dt);
        if (e.freeze > 0) e.freeze = Math.max(0, e.freeze - dt);
        if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      }
      /* 드롭 자석 수집 */
      const magR = me.st && me.st.magnet ? me.st.magnet : 135;
      const takeIds = [];
      for (let i = M4.drops.length - 1; i >= 0; i--) {
        const d = M4.drops[i]; d.t += dt;
        if (!d.pulled && d._tx !== undefined) { d.x += (d._tx - d.x) * Math.min(1, dt * 10); d.y += (d._ty - d.y) * Math.min(1, dt * 10); }
        if (d.t > d.life) { M4.drops.splice(i, 1); continue; }
        const dd = Math.hypot(me.x - d.x, (me.y - 18) - d.y);
        if (me.alive && dd < magR) {
          if (dd < 34) {
            const v = d.value || 1;
            if (d.type === 'coin') { const cv = Math.max(1, Math.round(v)); if (M4.grantCoins) M4.grantCoins(cv); else M4.save.coins += cv; M4._dirty = true; M4.addText(me.x + (Math.random() - 0.5) * 20, me.y - 76, '+' + cv + '🪙', '#fde047', 17); Snd.play('coin'); }
            else if (d.type === 'gem') { const gv = Math.max(1, Math.round(v)); if (M4.grantGems) M4.grantGems(gv); else M4.save.gems += gv; M4._dirty = true; M4.addText(me.x + (Math.random() - 0.5) * 20, me.y - 80, '+' + gv + '💎', '#67e8f9', 20); Snd.play('gem'); }
            else if (d.type === 'xp') { M4.addXp(v); M4.addText(me.x + (Math.random() - 0.5) * 20, me.y - 68, '+' + v + 'XP', '#86efac', 15); Snd.play('xp'); }
            else if (d.type === 'heart') { const add = Math.round(me.maxHp * 0.14); me.hp = Math.min(me.maxHp, me.hp + add); M4.addText(me.x, me.y - 80, '+' + add, '#4ade80', 20); Snd.play('heal'); }
            else if (d.type === 'mana') { M4.mp = Math.min(100, M4.mp + v); M4.addText(me.x, me.y - 80, '+' + v + '💧', '#60a5fa', 17); Snd.play('xp'); }
            takeIds.push(d.id); M4.drops.splice(i, 1); continue;
          } else {
            d.pulled = true;
            d.x += (me.x - d.x) * Math.min(1, dt * 9);
            d.y += ((me.y - 18) - d.y) * Math.min(1, dt * 9);
          }
        }
      }
      if (takeIds.length) this.sendGuestMsg({ k: 'take', ids: takeIds });
      /* 상자 · 제단 · 포탈 근접 트리거 (내가 직접 눌러 도전) */
      if (!M4UI || !global.M4UI.isQuizOpen() || M4.quizQueue.length < 2) {
        for (let i = 0; i < M4.world.chests.length; i++) {
          const c = M4.world.chests[i];
          if (c.opened) { c.respawnT = Math.max(0, (c.respawnT || 0) - dt); continue; }
          if (c.cd > 0) { c.cd -= dt; continue; }
          if (me.alive && Math.hypot(me.x - c.x, me.y - c.y) < 64 && M4.quizQueue.length < 2) { c.cd = 2.5; M4.quizQueue.push({ trigger: 'chest', chestIdx: i, chest: c }); Snd.play('quiz'); break; }
        }
        for (let i = 0; i < M4.world.altars.length; i++) {
          const a = M4.world.altars[i];
          if (a.cd > 0) { a.cd -= dt; continue; }
          if (me.alive && Math.hypot(me.x - a.x, me.y - a.y) < 68 && M4.quizQueue.length < 2) { a.cd = 3; M4.quizQueue.push({ trigger: 'altar', altarIdx: i, altar: a }); Snd.play('quiz'); break; }
        }
        for (let i = 0; i < M4.world.pads.length; i++) {
          const p = M4.world.pads[i];
          if (p.cd > 0) { p.cd -= dt; continue; }
          if (me.alive && Math.hypot(me.x - p.x, me.y - p.y) < 46) { p.cd = 4; this.sendGuestMsg({ k: 'pad', i }); break; }
        }
      }
      /* 미러 텔레그래프·존 시간 진행 */
      for (let i = M4.telegraphs.length - 1; i >= 0; i--) { const tg = M4.telegraphs[i]; tg.t += dt; if (tg.t >= tg.dur + 0.25) M4.telegraphs.splice(i, 1); }
      for (let i = M4.zones.length - 1; i >= 0; i--) { const z = M4.zones[i]; z.t += dt; if (z.t >= z.dur) M4.zones.splice(i, 1); }
      /* 미러 투사체 이동 */
      for (const p of M4.projectiles) { p.x += p.vx * dt; p.y += p.vy * dt; }
      /* 핑·생존 확인 */
      this.pingAcc += dt;
      if (this.pingAcc > 3) { this.pingAcc = 0; this.sendGuestMsg({ k: 'ping' }); }
      this.hostCheckAcc += dt;
      if (this.hostCheckAcc > 1.5) {
        this.hostCheckAcc = 0;
        const silent = Date.now() - this.lastSnapAt;
        if (silent > 6000 && silent <= 22000 && !this.joinWarned) {
          this.joinWarned = true;
          if (global.M4UI && M4.screen === 'play') global.M4UI.toast('🟡 방장과 다시 연결하는 중…', 'warn');
        }
        if (silent > 22000) { this.guestFallbackLocal('📴 방장과 연결이 끊겨 혼자 모험을 이어가요!'); }
      }
      this.updateNetChip();
    },

    /* ---------------------------------------------------------- guest snapshot apply */
    applySnap(msg) {
      const M4 = global.M4;
      if (!M4.world) return;
      const nowP = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const iv = this.snapPerfAt ? Math.min(0.5, Math.max(0.03, (nowP - this.snapPerfAt) / 1000)) : 0.1;
      this.snapPerfAt = nowP;
      if (typeof msg.t === 'number') M4.time = msg.t;
      const mySlot = this.mySlot;
      /* 1) 영웅 */
      for (const hs of (msg.h || [])) {
        const h = M4.heroes.find(x => x.slot === hs.i);
        if (!h) continue;
        if (hs.i === mySlot) {
          h.hp = hs.hp; h.maxHp = hs.mx; h.alive = !!hs.al; h.downT = hs.dn || 0;
          if (hs.fl) h.flash = 0.15;
          if (!M4.superReady && Date.now() > this.gaugeHoldUntil && !M4.quizQueue.some(q => q.trigger === 'super')) {
            if (hs.g >= 100) {
              if (M4.quizGauge < 100) { M4.superReady = true; M4.quizGauge = 100; M4.netBanner('⚡ 슈퍼 퀴즈 준비 완료! 눌러서 도전!', '#fde047'); Snd.play('quiz'); if (global.M4UI) global.M4UI.updateSuperBtn(); }
            } else if (hs.g < 100) M4.quizGauge = hs.g;
          }
          continue;
        }
        const first = h._tx === undefined;
        const jumpH = !first && Math.hypot(hs.x - h._tx, hs.y - h._ty) > 260;
        if (!first && iv > 0.01) {
          let nvx = (hs.x - h._tx) / iv, nvy = (hs.y - h._ty) / iv;
          const nl = Math.hypot(nvx, nvy); if (nl > 750) { nvx *= 750 / nl; nvy *= 750 / nl; }
          h._evx = h._evx === undefined ? nvx : h._evx * 0.35 + nvx * 0.65;
          h._evy = h._evy === undefined ? nvy : h._evy * 0.35 + nvy * 0.65;
        }
        h._tx = hs.x; h._ty = hs.y; h._faceT = hs.fc;
        if (first || jumpH) { h.x = hs.x; h.y = hs.y; h.face = hs.fc; h._evx = 0; h._evy = 0; }
        h._moving = !!hs.mv; h.walkT = hs.wk || h.walkT;
        h.hp = hs.hp; h.maxHp = hs.mx; h.alive = !!hs.al; h.downT = hs.dn || 0;
        h.name = hs.n; h.level = hs.lv || 1;
        if (h.cls !== hs.c) { h.cls = hs.c; h.clsDef = D.CLASSES[hs.c] || D.CLASSES.knight; }
        h.eq = this.sanitizeEq(hs.eq);
        if (hs.pl !== undefined) h.petLv = Math.max(1, Math.min((D.PET_LV && D.PET_LV.max) || 20, Number(hs.pl) || 1));
        if (hs.en && typeof hs.en === 'object') {
          h.enh = {};
          for (const k of ['weapon', 'shield', 'boots', 'ring']) h.enh[k] = Math.max(0, Math.min((D.ENHANCE && D.ENHANCE.max) || 30, Math.floor(Number(hs.en[k]) || 0)));
        }
        h.atkAnim = hs.a || 0; h.atkDur = 0.26; h.atkDir = hs.ad || 0;
        h.dashT = hs.dt ? 0.12 : 0;
        if (hs.fl) h.flash = 0.16;
      }
      /* 2) 몬스터 */
      const seen = new Set();
      for (const es of (msg.e || [])) {
        seen.add(es.u);
        let e = this.eMirror.get(es.u);
        if (!e) {
          const def = D.MONSTERS[es.k];
          const mlv = es.l || (def && def.lv) || 1;
          const mnm = !!es.nm;
          e = {
            uid: es.u, kind: es.k, def: def || { r: 26, color: '#f87171', name: es.k }, name: mnm ? '우두머리 ' + (def ? def.name : es.k) : (def ? def.name : es.k),
            lv: mlv, baseLv: (def && def.lv) || 1, named: mnm,
            x: es.x, y: es.y, _tx: es.x, _ty: es.y, r: def ? def.r : 26, hp: es.h, maxHp: es.m, hpLag: es.h,
            shielded: !!es.s, phaseIdx: es.p || 0, elite: !!(def && (def.elite || mnm)), boss: !!(def && def.boss), passive: !!(def && def.passive),
            aiType: def ? (def.ai || undefined) : undefined, hoverH: 0, hopH: 0, ghosts: [],
            flash: es.f ? 0.14 : 0, freeze: es.fr ? 0.3 : 0, stun: es.st ? 0.3 : 0, facing: es.fc || 1,
            spawnT: 0, animT: Math.random() * 10, windupT: 0, invulnT: 0, dead: false
          };
          this.eMirror.set(es.u, e); M4.enemies.push(e);
        } else {
          const exd = es.x - e._tx, eyd = es.y - e._ty;
          if (Math.hypot(exd, eyd) > 300) { e.x = es.x; e.y = es.y; e._evx = 0; e._evy = 0; }
          else if (iv > 0.01) {
            let nvx = exd / iv, nvy = eyd / iv;
            const nl = Math.hypot(nvx, nvy); if (nl > 900) { nvx *= 900 / nl; nvy *= 900 / nl; }
            e._evx = e._evx === undefined ? nvx : e._evx * 0.35 + nvx * 0.65;
            e._evy = e._evy === undefined ? nvy : e._evy * 0.35 + nvy * 0.65;
          }
          e._tx = es.x; e._ty = es.y; e.hp = es.h; e.maxHp = es.m;
          e.shielded = !!es.s; e.phaseIdx = es.p || 0;
          if (es.f) e.flash = 0.14;
          e.freeze = es.fr ? 0.3 : 0; e.stun = es.st ? 0.3 : 0; e.facing = es.fc || 1;
        }
      }
      for (const u of Array.from(this.eMirror.keys())) {
        if (seen.has(u)) continue;
        const e = this.eMirror.get(u); this.eMirror.delete(u);
        const idx = M4.enemies.indexOf(e); if (idx >= 0) M4.enemies.splice(idx, 1);
      }
      M4.boss = msg.bossU ? (this.eMirror.get(msg.bossU) || null) : null;
      /* 3) 드롭 */
      const seenD = new Set();
      const dmap = new Map(); for (const d of M4.drops) dmap.set(d.id, d);
      const newDrops = [];
      for (const dr of (msg.d || [])) {
        const id = dr[0], ti = dr[1], x = dr[2], y = dr[3], v = dr[4];
        seenD.add(id);
        let d = dmap.get(id);
        const type = DROP_TYPES[ti] || 'coin';
        if (!d) d = { id, type, x, y, _tx: x, _ty: y, vx: 0, vy: 0, z: 0, vz: 0, value: v || 1, t: 0, life: 30, r: type === 'gem' ? 14 : 11, color: DROP_COLORS[type] || '#fff', pulled: false };
        else if (!d.pulled) { d._tx = x; d._ty = y; d.value = v || d.value; }
        newDrops.push(d);
      }
      for (const d of M4.drops) if (d.pulled && !seenD.has(d.id)) newDrops.push(d);
      M4.drops = newDrops;
      /* 4) 상자·제단·포탈 */
      if (typeof msg.c === 'string' && M4.world.chests) {
        for (let i = 0; i < M4.world.chests.length && i < msg.c.length; i++) {
          const c = M4.world.chests[i]; const op = msg.c[i] === '1';
          if (op && !c.opened) { c.opened = true; c.respawnT = 170; }
          else if (!op && c.opened) { c.opened = false; c.cd = 1.2; c.respawnT = 0; }
        }
      }
      if (Array.isArray(msg.a) && M4.world.altars) {
        for (let i = 0; i < M4.world.altars.length && i < msg.a.length; i++) {
          const a = M4.world.altars[i]; const v = msg.a[i];
          if (v > 0 && a.cd <= 1) a.cd = v; else if (v === 0 && a.cd > 5) a.cd = 0;   /* 로컬 재시도 쿨타임은 유지 */
        }
      }
      /* 5) 미러 투사체·텔레그래프·존 */
      const pj = (msg.pj || []).map(a => ({ from: a[0] ? 'hero' : 'enemy', kind: a[1], x: a[2], y: a[3], vx: a[4], vy: a[5], r: a[6], color: a[7], trail: true, life: 99 }));
      M4.projectiles = pj;
      M4.telegraphs = (msg.tg || []).map(a => ({ x: a[0], y: a[1], r: a[2], dur: a[3], t: a[4], color: a[5] || '#fb923c', dmgR: a[6] ? { dmg: 0, crit: false } : undefined, meteor: true }));
      M4.zones = (msg.zn || []).map(a => ({ x: a[0], y: a[1], r: a[2], t: a[3], dur: a[4], per: 0, color: a[5] || '#4ade80' }));
      /* 6) 호스트 이벤트 (VFX·텍스트·배너·사운드) */
      const evs = msg.ev || [];
      for (const ev of evs) this.applyFx(ev);
    },
    applyFx(ev) {
      const M4 = global.M4;
      if (!ev || !ev.e) return;
      if (ev.e === 't') { M4.addText(ev.x, ev.y, ev.tx, ev.c, ev.z, ev.cr); if (ev.cr) M4.hitstop = Math.max(M4.hitstop, 0.035); }
      else if (ev.e === 'b') { if (ev.o) { const o = {}; for (const k in ev.o) if (ev.o[k] !== null && ev.o[k] !== undefined) o[k] = ev.o[k]; M4.burst(ev.x, ev.y, o); } }
      else if (ev.e === 'f') {
        const f = ev.f; if (!f) return;
        if ((f.kind === 'slash' || f.kind === 'muzzle') && this.isNearOwnHero(f.x, f.y, 78)) return;   /* 내 공격은 이미 로컬에서 그림 */
        M4.addEffect(f);
      }
      else if (ev.e === 'bn') { if (global.M4UI) global.M4UI.banner(ev.tx, ev.c || '#fde047'); }
      else if (ev.e === 'ts') { if (global.M4UI) global.M4UI.toast(ev.tx); }
      else if (ev.e === 'snd') { if (ev.n && Snd && Snd.play) Snd.play(ev.n); }
      else if (ev.e === 'buff') { if (ev.b) M4.addBuff(ev.b.name, ev.b.type, ev.b.mult, ev.b.dur, ev.b.icon, ev.b.color); }
    },
    isNearOwnHero(x, y, r) {
      const M4 = global.M4; const me = M4.heroes[M4.active];
      return !!(me && Math.hypot(me.x - x, me.y - (me.y - 0)) < r && Math.hypot(me.x - x, (me.y - 24) - y) < r);
    },

    /* ---------------------------------------------------------- host lost → solo continue */
    guestFallbackLocal(msg) {
      const M4 = global.M4;
      if (M4.netRole !== 'guest') return;
      const me = M4.heroes[M4.active];
      const px = me ? me.x : D.START.x, py = me ? me.y : D.START.y;
      try { this.sendGuestMsg({ k: 'leave' }); } catch (e) { }
      this.stop();
      M4.netRole = null;
      const partySize = [1, 2, 3].includes(Number(M4.save.partySize)) ? Number(M4.save.partySize) : 1;
      const heroes = M4.save.profiles.slice(0, Math.max(1, partySize)).map((p, i) => {
        const h = M4.makeHero(i, p);
        h.x = px + (i === 0 ? 0 : i === 1 ? -56 : 56); h.y = py + (i === 0 ? 0 : 30);
        h.eq = null; h.noAutoStats = false; h.remote = false; h.takeover = false; h.cid = null;
        try { M4.resolveCircle(M4.world, h); } catch (e) { }
        return h;
      });
      M4.heroes = heroes; M4.active = 0; M4.save.activeSlot = 0;
      M4.refreshStats(true);
      M4.enemies = []; M4.projectiles = []; M4.telegraphs = []; M4.zones = []; M4.drops = []; M4.effects = []; M4.boss = null;
      M4.quizQueue = []; M4.superReady = false; M4.quizGauge = 0; M4.spawnTimer = 0;
      M4.save.partyAI = partySize > 1;
      if (global.M4UI) {
        global.M4UI.buildChips(); global.M4UI.updateHud();
        global.M4UI.banner(msg || '📴 연결이 끊겨 혼자 모험을 이어가요!', '#fbbf24');
        global.M4UI.toast('🤖 이제 이 기기 혼자서도 계속 모험할 수 있어요!');
      }
      this.updateNetChip();
    },

    /* ---------------------------------------------------------- lobby UI */
    renderLobby() {
      const ov = $('#lobbyOverlay'); if (!ov) return;
      const isOpen = !ov.classList.contains('hidden');
      if (!isOpen) return;
      const p = this.role === 'host' ? (this.lobby || this.hostLobbyPayload()) : this.lobby;
      const code = (p && p.code) || this.room || '----';
      const codeEl = $('#lobbyCode'); if (codeEl) codeEl.textContent = code || '----';
      const link = code && code !== '----' ? this.inviteUrl(code) : '';
      const linkEl = $('#lobbyLink'); if (linkEl) linkEl.value = link;
      /* QR */
      if (link && this.qrCode !== link) {
        this.qrCode = link;
        const box = $('#lobbyQr');
        if (box) { try { box.innerHTML = (QR && link) ? QR.toSvg(link, { ecl: 'M', dark: '#1e1b4b' }) : esc(link); } catch (e) { box.textContent = link; } }
      }
      /* 상태 */
      const stEl = $('#lobbyStatus');
      if (stEl) {
        let st;
        if (this.role === 'host') st = this.statusInfo();
        else if (!this.joined) {
          const waited = Date.now() - (this.joinT0 || Date.now());
          st = waited > 8000 ? { text: '🔴 방을 찾을 수 없어요 — 코드를 확인해 주세요', cls: 'bad' } : { text: '🟡 방 찾는 중… (코드 ' + code + ')', cls: 'wait' };
        } else {
          const s = (p && p.status) || this.statusInfo();
          st = { text: s.text || '🟢 연결됨', cls: s.cls || 'ok' };
        }
        stEl.textContent = st.text; stEl.className = 'lobby-status ' + st.cls;
      }
      /* 슬롯 */
      const slotsEl = $('#lobbySlots'); if (!slotsEl) return;
      const partySize = (p && p.partySize) || this.partySize || 3;
      const players = (p && p.players) || [];
      const aiFill = p ? !!p.aiFill : this.aiFill;
      let html = '';
      if (!this.joined && this.role === 'guest') {
        html = `<div class="lobby-slot waiting"><div class="ls-ava">🔎</div><div class="ls-info"><div class="ls-name">방 ${code} 에 입장하는 중…</div><div class="ls-sub">방장이 방을 열어 두면 바로 들어가요</div></div></div>`;
      } else {
        for (let slot = 0; slot < partySize; slot++) {
          const pl = players.find(x => x.slot === slot);
          if (pl) {
            const cls = D.CLASSES[pl.cls] || D.CLASSES.knight;
            const isMe = (this.role === 'host' && pl.host) || (this.role === 'guest' && pl.cid === this.cid);
            const badge = pl.host ? '👑 방장' : (isMe ? '🙋 나' : '🎮 친구');
            html += `<div class="lobby-slot ${isMe ? 'me' : ''} ${pl.host ? 'host' : ''}" style="--c:${cls.color}" data-slot="${slot}">
              <div class="ls-ava">${cls.icon}</div>
              <div class="ls-info"><div class="ls-name">${esc(pl.name)} <small>Lv.${pl.lvl || 1}</small></div><div class="ls-sub">${cls.name} · ${badge}</div></div>
              <div class="ls-state on">✅ 준비 완료</div>
            </div>`;
          } else {
            html += `<div class="lobby-slot empty ${aiFill ? 'ai' : ''}" data-slot="${slot}">
              <div class="ls-ava">${aiFill ? '🤖' : '➕'}</div>
              <div class="ls-info"><div class="ls-name">${aiFill ? 'AI 친구 (빈 자리)' : '친구 입장 대기 중…'}</div><div class="ls-sub">${aiFill ? '게임 시작하면 AI 친구가 함께 싸워요' : '초대 링크·QR 코드를 보내 보세요'}</div></div>
              <div class="ls-state">${aiFill ? '🤖 대신 출전' : '⏳ 대기'}</div>
            </div>`;
          }
        }
      }
      slotsEl.innerHTML = html;
      /* AI 채우기 체크박스 */
      const wrap = $('#lobbyAiWrap'), chk = $('#lobbyAiFill');
      if (chk) { chk.checked = aiFill; chk.disabled = this.role !== 'host'; }
      if (wrap) wrap.classList.toggle('readonly', this.role !== 'host');
      /* 버튼 */
      const startBtn = $('#lobbyStart'), leaveBtn = $('#lobbyLeave'), copyBtn = $('#lobbyCopy'), hint = $('#lobbyHint');
      if (startBtn) startBtn.classList.toggle('hidden', this.role !== 'host');
      if (copyBtn) copyBtn.classList.toggle('hidden', !this.joined && this.role === 'guest');
      if (leaveBtn) leaveBtn.textContent = this.role === 'host' ? '🚪 방 닫기' : '🚪 나가기';
      if (hint) hint.textContent = this.role === 'host'
        ? '친구가 입장하면 여기에 바로 표시돼요 · 혼자여도 AI 친구와 바로 출발할 수 있어요!'
        : (this.joined ? '방장이 🚀 게임 시작을 누르면 함께 출발해요!' : '잠시만요… 방을 찾고 있어요');
    },
    copyInvite() {
      const link = this.inviteUrl(this.room);
      const done = () => { if (global.M4UI) global.M4UI.toast('🔗 초대 링크를 복사했어요!', 'good'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(() => this.fallbackCopy(link));
      } else this.fallbackCopy(link);
    },
    fallbackCopy(text) {
      try {
        const inp = $('#lobbyLink'); if (inp) { inp.focus(); inp.select(); document.execCommand('copy'); }
        if (global.M4UI) global.M4UI.toast('🔗 초대 링크를 복사했어요!', 'good');
      } catch (e) { if (global.M4UI) global.M4UI.toast('링크: ' + text); }
    },
    updateNetChip() {
      const chip = document.getElementById('netChip'); if (!chip) return;
      const M4 = global.M4;
      const show = M4 && M4.screen === 'play' && this.active && (M4.netRole === 'host' || M4.netRole === 'guest');
      chip.classList.toggle('hidden', !show);
      if (!show) return;
      const codeEl = document.getElementById('netCode'); if (codeEl) codeEl.textContent = this.room;
      const n = M4.heroes ? M4.heroes.length : 1;
      const warn = this.role === 'guest' && (Date.now() - this.lastSnapAt > 5000);
      chip.classList.toggle('warn', warn);
      chip.title = '친구 방 ' + this.room + ' · ' + n + '명' + (warn ? ' · 연결 약함' : '');
    },

    /* ---------------------------------------------------------- stop */
    stop() {
      this.active = false; this.role = 'none'; this.started = false; this.joined = false;
      try { if (this.peer) this.peer.destroy(); } catch (e) { }
      this.conns.forEach(conn => { try { conn.close(); } catch (e) { } }); this.conns = new Map();
      try { if (this.hostConn) this.hostConn.close(); } catch (e) { }
      try { Relay.stop(); } catch (e) { }
      this.peer = null; this.hostConn = null; this.clients = new Map();
      this.peerState = 'off'; this.relayState = 'off'; this.relayReady = false;
      this.eMirror = new Map(); this.projMirror = []; this.fxQueue = []; this.lobby = null;
      this.lastSnapSeq = 0; this.seq = 0; this.snapSeq = 0; this.seenSeq = new Set(); this.seenMid = new Set();
      this.qrCode = ''; this.gaugeHoldUntil = 0;
    }
  };

  global.M4Net = Net;
})(window);
