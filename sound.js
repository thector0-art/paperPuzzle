/* sound.js — 종이·가위 소리(모두 코드로 만든 소리)와 읽어 주기 */
(function () {
  'use strict';
  let ctx = null, out = null, noise = null, on = true;
  function ready() {
    if (!on) return null;
    try {
      if (!ctx) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
        ctx = new A(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.7; out.connect(g); g.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  /** 잡음 한 줄기: 종이 스치는 소리의 재료 */
  function hiss(t, dur, freq, q, vol, type) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.2, dur + 0.05);
  }
  function tone(t, freq, dur, vol, type, to) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  const bell = (t, f, v) => { tone(t, f, 1.1, v, 'sine'); tone(t, f * 2.76, 0.5, v * 0.3, 'sine'); };
  const FX = {
    fold(t) { for (let i = 0; i < 6; i++) hiss(t + i * 0.07 + Math.random() * 0.03, 0.13, 1800 + Math.random() * 2600, 0.8, 0.1 + Math.random() * 0.1); hiss(t + 0.52, 0.12, 900, 1.2, 0.35); },
    unfold(t) { for (let i = 0; i < 8; i++) hiss(t + i * 0.08 + Math.random() * 0.04, 0.12, 2200 + Math.random() * 3000, 0.8, 0.08 + Math.random() * 0.12); },
    snip(t) { hiss(t, 0.05, 5200, 3, 0.35); hiss(t + 0.055, 0.07, 3600, 2, 0.5); tone(t + 0.06, 2900, 0.05, 0.03, 'triangle'); },
    punch(t) { hiss(t, 0.05, 1500, 1, 0.5); tone(t, 170, 0.12, 0.45, 'sine', 70); hiss(t + 0.09, 0.05, 4200, 2, 0.2); },
    good(t) { [523, 659, 784, 1047].forEach((f, i) => bell(t + i * 0.09, f, 0.16)); },
    soft(t) { tone(t, 392, 0.25, 0.12, 'triangle'); tone(t + 0.16, 330, 0.35, 0.12, 'triangle'); },
    star(t) { [1319, 1568, 2093].forEach((f, i) => bell(t + i * 0.06, f, 0.08)); },
    tap(t) { tone(t, 660, 0.06, 0.08, 'triangle'); },
    nope(t) { tone(t, 220, 0.14, 0.12, 'triangle', 180); },
    win(t) { [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => bell(t + i * 0.12, f, 0.14)); }
  };
  function play(name) { const c = ready(); if (c && FX[name]) try { FX[name](c.currentTime + 0.01); } catch (e) { /* 소리 없음 */ } }

  /* ---- 읽어 주기: 한 문장씩 차례로, 구글 한국어 목소리 우선 ---- */
  const can = 'speechSynthesis' in window; let voices = [], gen = 0; const hold = [];
  const loadV = () => { if (can) voices = speechSynthesis.getVoices() || []; };
  if (can) { loadV(); speechSynthesis.onvoiceschanged = loadV; }
  function voice() {
    const n = (l) => String(l || '').replace('_', '-').toLowerCase(), c = voices.filter((v) => n(v.lang).slice(0, 2) === 'ko');
    const sc = (v) => (n(v.lang) === 'ko-kr' ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0) + (/한국|korean|yuna|heami|sunhi/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
    return c.sort((a, b) => sc(b) - sc(a))[0] || null;
  }
  function say(text) {
    if (!can || !on || !text) return;
    try {
      const my = ++gen, list = String(text).replace(/[^\p{L}\p{N}\s.,!?~]/gu, ' ').split(/(?<=[.!?])\s+/).filter((s) => /[\p{L}\p{N}]/u.test(s)); let i = 0;
      speechSynthesis.cancel(); loadV();
      const next = () => {
        if (my !== gen || i >= list.length) return;
        const u = new SpeechSynthesisUtterance(list[i++]), v = voice(); u.lang = 'ko-KR'; if (v) u.voice = v; u.rate = 0.9; u.pitch = 1;
        let went = false; const go = () => { if (went) return; went = true; setTimeout(next, 90); };
        u.onend = go; u.onerror = go; hold.push(u); if (hold.length > 6) hold.shift(); speechSynthesis.speak(u);
      };
      setTimeout(next, 60);
    } catch (e) { /* 음성 없음 */ }
  }
  function hush() { gen++; try { if (can) speechSynthesis.cancel(); } catch (e) { /* */ } }
  window.Sound = { play, say, hush, get on() { return on; }, set on(v) { on = !!v; if (!on) hush(); } };
})();
