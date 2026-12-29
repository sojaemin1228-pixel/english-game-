/* ==========================================================================
   sound.js — Web Audio 경쾌한 효과음 합성기 (오디오 파일 없음 · 음소거 존중)
   ========================================================================== */
(function (global) {
  'use strict';
  let ac = null, master = null, noiseBuf = null;
  let muted = false;
  let lastPlay = {};

  function ensure() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { return false; }
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ac.destination);
    // 노이즈 버퍼
    const len = ac.sampleRate * 0.6;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function canPlay(name, gap) {
    if (muted || !ensure()) return false;
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { } }
    const now = performance.now();
    if (gap && lastPlay[name] && now - lastPlay[name] < gap) return false;
    lastPlay[name] = now;
    return true;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ac) return;
    const t = ac.currentTime + (when || 0);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, when, freq, type) {
    if (!ac) return;
    const t = ac.currentTime + (when || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.03);
  }

  const SFX = {
    step() { noise(0.05, 0.05, 0, 500, 'lowpass'); },
    slash() { noise(0.14, 0.16, 0, 2600, 'bandpass'); tone(520, 0.1, 'triangle', 0.08, 0, 260); },
    arrow() { tone(900, 0.12, 'triangle', 0.1, 0, 420); noise(0.08, 0.06, 0, 3200); },
    magic() { tone(420, 0.22, 'sine', 0.12, 0, 1150); },
    hit() { tone(170, 0.1, 'square', 0.11, 0, 70); noise(0.07, 0.1, 0, 900); },
    crit() { tone(320, 0.14, 'square', 0.13, 0, 90); tone(980, 0.14, 'triangle', 0.1, 0.03, 1500); },
    hurt() { tone(260, 0.16, 'sawtooth', 0.12, 0, 90); },
    coin() { tone(1320, 0.07, 'square', 0.07, 0); tone(1760, 0.11, 'square', 0.07, 0.055); },
    gem() { tone(1046, 0.08, 'triangle', 0.1, 0); tone(1318, 0.08, 'triangle', 0.1, 0.06); tone(1568, 0.14, 'triangle', 0.1, 0.12); },
    xp() { tone(700, 0.06, 'sine', 0.05, 0, 1000); },
    levelup() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.14, i * 0.085)); noise(0.3, 0.08, 0.1, 4000, 'highpass'); },
    quiz() { [880, 1108, 1318].forEach((f, i) => tone(f, 0.12, 'square', 0.08, i * 0.07)); },
    correct() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.14, i * 0.075)); noise(0.4, 0.07, 0.2, 5000, 'highpass'); },
    wrong() { tone(280, 0.18, 'sawtooth', 0.1, 0, 200); tone(200, 0.24, 'sawtooth', 0.09, 0.14, 140); },
    chest() { tone(330, 0.1, 'square', 0.08, 0, 440); tone(660, 0.12, 'triangle', 0.1, 0.1); tone(990, 0.16, 'triangle', 0.1, 0.19); },
    buy() { tone(880, 0.07, 'square', 0.08, 0); tone(1320, 0.12, 'square', 0.08, 0.07); },
    ui() { tone(700, 0.05, 'square', 0.05, 0, 900); },
    dash() { noise(0.16, 0.14, 0, 1800, 'bandpass'); tone(300, 0.12, 'sine', 0.06, 0, 700); },
    boss() { tone(110, 0.5, 'sawtooth', 0.14, 0); tone(104, 0.5, 'sawtooth', 0.12, 0.2); tone(82, 0.7, 'sawtooth', 0.14, 0.42); noise(0.5, 0.1, 0, 200, 'lowpass'); },
    ko() { noise(0.2, 0.18, 0, 600); tone(220, 0.22, 'square', 0.12, 0, 60); },
    heal() { tone(523, 0.18, 'sine', 0.1, 0); tone(659, 0.18, 'sine', 0.1, 0.08); tone(784, 0.24, 'sine', 0.1, 0.16); },
    teleport() { tone(400, 0.25, 'sine', 0.1, 0, 1400); tone(600, 0.25, 'triangle', 0.08, 0.1, 1800); },
    shield() { tone(660, 0.15, 'square', 0.07, 0); tone(880, 0.15, 'square', 0.07, 0.05); },
    boom() { noise(0.4, 0.22, 0, 220, 'lowpass'); tone(90, 0.4, 'sine', 0.2, 0, 40); }
  };

  /* 이름별 최소 간격(ms) — 타격음 연속 재생 방지 */
  const GAP = { hit: 55, slash: 60, arrow: 60, coin: 45, xp: 50, step: 140, hurt: 160, magic: 80 };

  const M4Snd = {
    init() { ensure(); if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) { } } },
    setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.55; },
    get muted() { return muted; },
    play(name) {
      if (!canPlay(name, GAP[name])) return;
      const fn = SFX[name];
      if (fn) { try { fn(); } catch (e) { } }
    }
  };
  global.M4Snd = M4Snd;
})(window);
