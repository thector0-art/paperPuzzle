/* window.js — 겨울 창문: 완성한 종이를 걸어 꾸미는 곳 */
(function () {
  'use strict';
  const X = Paper3D, TAU = Math.PI * 2;
  // 별을 모으면 하나씩 열리는 장식
  const DECO = [
    { id: 'candle', name: '촛불', need: 0 }, { id: 'lights', name: '알전구', need: 6 }, { id: 'snowman', name: '눈사람', need: 14 }, { id: 'cocoa', name: '코코아', need: 24 },
    { id: 'tree', name: '트리', need: 36 }, { id: 'cat', name: '고양이', need: 50 }, { id: 'wreath', name: '리스', need: 66 }, { id: 'train', name: '꼬마 기차', need: 84 },
    { id: 'aurora', name: '오로라', need: 104 }, { id: 'bear', name: '북극곰', need: 126 }
  ];
  const dims = (cw, ch) => (cw / ch > 1.05 ? { W: 1000, H: Math.round(Math.max(520, Math.min(960, (1000 * ch) / cw))) } : { W: 700, H: Math.round(Math.max(640, Math.min(1150, (700 * ch) / cw))) });
  const glassOf = (d) => ({ x: 62, y: 46, w: d.W - 124, h: d.H - 168 });
  function circle(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function ell(g, x, y, a, b, c, r) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fill(); }
  function poly(g, p, c) { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); }
  function rr(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  function glow(g, x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function pine(g, x, y, h, dark, snow) { for (let i = 0; i < 4; i++) { const w = h * (0.16 + i * 0.085), t = y - h + i * h * 0.2, b = t + h * 0.36; poly(g, [[x, t], [x + w, b], [x + w * 0.45, b - h * 0.03], [x, b + h * 0.01], [x - w * 0.45, b - h * 0.03], [x - w, b]], dark); poly(g, [[x, t], [x + w * 0.42, t + h * 0.15], [x + w * 0.1, t + h * 0.13], [x - w * 0.18, t + h * 0.17], [x - w * 0.42, t + h * 0.15]], snow); } }

  /** 창밖 풍경 (한 번만 그려 둔다) */
  function outside(d, night, deco) {
    const c = document.createElement('canvas'); c.width = d.W; c.height = d.H; const g = c.getContext('2d'), G = glassOf(d), rng = Puzzle.makeRng(12), base = G.y + G.h, has = (k) => deco.includes(k);
    const sky = g.createLinearGradient(0, G.y, 0, base); (night ? [[0, '#101b46'], [0.55, '#2c3f82'], [1, '#6a74b3']] : [[0, '#8fc7ee'], [0.6, '#cfe8f7'], [1, '#fdeedd']]).forEach((s) => sky.addColorStop(s[0], s[1])); g.fillStyle = sky; g.fillRect(0, 0, d.W, d.H);
    if (night) {
      for (let i = 0; i < 90; i++) circle(g, G.x + rng() * G.w, G.y + rng() * G.h * 0.55, 0.6 + rng() * 1.6, `rgba(255,248,220,${0.35 + rng() * 0.6})`);
      if (has('aurora')) { g.save(); g.globalCompositeOperation = 'lighter'; [['80,255,190', 0], ['90,170,255', 36], ['200,120,255', 66]].forEach(([rgb, o]) => { for (let x = 0; x < G.w; x += 4) { const y = G.y + G.h * 0.2 + o + Math.sin(x * 0.011 + o) * 26 + Math.sin(x * 0.027) * 10, h = 90 + Math.sin(x * 0.05 + o) * 26, q = g.createLinearGradient(0, y - h, 0, y); q.addColorStop(0, `rgba(${rgb},0)`); q.addColorStop(0.8, `rgba(${rgb},.3)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(G.x + x, y - h, 4, h); } }); g.restore(); }
      const mx = G.x + G.w * 0.84, my = G.y + G.h * 0.17; glow(g, mx, my, 120, '255,240,190', 0.5); circle(g, mx, my, 32, '#fff3cf'); circle(g, mx - 9, my - 6, 6, 'rgba(225,200,150,.45)'); circle(g, mx + 10, my + 9, 4.5, 'rgba(225,200,150,.45)');
    } else { const mx = G.x + G.w * 0.84, my = G.y + G.h * 0.2; glow(g, mx, my, 150, '255,235,170', 0.9); circle(g, mx, my, 30, '#fff2b8'); [[0.2, 0.2, 1], [0.5, 0.12, 0.8], [0.66, 0.3, 0.6]].forEach(([x, y, s]) => { [[0, 0, 40], [34, 6, 30], [-34, 8, 26], [10, -14, 28]].forEach((q) => ell(g, G.x + G.w * x + q[0] * s, G.y + G.h * y + q[1] * s, q[2] * s, q[2] * s * 0.62, 'rgba(255,255,255,.75)')); }); }
    const hill = (y, a, f, o, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, d.H); for (let x = 0; x <= d.W; x += 10) g.lineTo(x, base - y + Math.sin(x * f + o) * a + Math.sin(x * f * 2.3 + o) * a * 0.3); g.lineTo(d.W, d.H); g.fill(); };
    hill(190, 34, 0.007, 1, night ? '#56639f' : '#c3dbec'); hill(140, 26, 0.009, 3.2, night ? '#7683ba' : '#dcebf5');
    for (let i = 0; i < 13; i++) pine(g, G.x + (i + 0.3 + rng() * 0.5) * (G.w / 13), base - 104 - rng() * 26, 60 + rng() * 34, night ? '#2b416b' : '#5f8f8a', night ? '#9fb0dc' : '#f4fbff');
    hill(96, 14, 0.01, 0.4, night ? '#9aa6d6' : '#eff7fc');
    const hx = G.x + G.w * 0.2, hy = base - 78; // 오두막
    rr(g, hx - 62, hy - 58, 124, 62, 3, night ? '#6d4630' : '#a8704a'); for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(50,25,10,.25)'; g.fillRect(hx - 62, hy - 58 + i * 12, 124, 2); }
    rr(g, hx + 26, hy - 118, 18, 34, 2, night ? '#5c3b30' : '#93604a'); rr(g, hx + 23, hy - 122, 24, 9, 4, '#fff'); poly(g, [[hx - 82, hy - 52], [hx, hy - 112], [hx + 82, hy - 52]], night ? '#dfe6fb' : '#ffffff'); poly(g, [[hx - 82, hy - 52], [hx + 82, hy - 52], [hx + 74, hy - 45], [hx - 74, hy - 45]], night ? '#aebae2' : '#d5e6f2');
    [[-44, -36], [18, -36]].forEach(([x, y]) => { if (night) glow(g, hx + x + 13, hy + y + 12, 54, '255,200,110', 0.75); rr(g, hx + x, hy + y, 26, 24, 2, night ? '#ffd98a' : '#bfe0ee'); g.fillStyle = night ? '#8a5a30' : '#fff'; g.fillRect(hx + x + 12, hy + y, 2, 24); g.fillRect(hx + x, hy + y + 11, 26, 2); }); rr(g, hx - 11, hy - 32, 22, 36, 3, night ? '#8d3b3b' : '#c65a4e');
    pine(g, G.x + G.w * 0.045, base - 40, 130, night ? '#22375f' : '#3f7a68', night ? '#b7c5ea' : '#ffffff'); pine(g, G.x + G.w * 0.37, base - 62, 96, night ? '#263c66' : '#4b8874', night ? '#b7c5ea' : '#ffffff');
    if (has('tree')) { const x = G.x + G.w * 0.58, y = base - 30, h = 200; if (night) glow(g, x, y - 90, 150, '255,220,130', 0.4); pine(g, x, y, h, '#23704f', night ? '#d7e2ff' : '#fff'); for (let i = 0; i < 26; i++) { const t = 0.16 + rng() * 0.74, w = h * 0.36 * t, px = x + (rng() * 2 - 1) * w * 0.85, py = y - h + h * t; const c1 = ['255,90,90', '255,215,90', '110,200,255', '255,150,220'][i % 4]; if (night) glow(g, px, py, 13, c1, 0.8); circle(g, px, py, 4, `rgb(${c1})`); } glow(g, x, y - h, 34, '255,235,140', 0.9); star(g, x, y - h, 14, '#ffd84a'); rr(g, x - 8, y - 6, 16, 16, 2, '#7a4a2c'); }
    hill(40, 9, 0.012, 2, night ? '#c3ccee' : '#ffffff');
    if (has('snowman')) { const x = G.x + G.w * 0.76, y = base - 20, w = night ? '#e6ecff' : '#fff', sh = night ? '#aab6df' : '#d6e5f0'; [[0, -28, 36], [0, -78, 26], [0, -116, 18]].forEach(([a, b, r]) => { circle(g, x + 2, y + b + 2, r, sh); circle(g, x - 2, y + b - 1, r - 2, w); }); [-6, 6].forEach((q) => circle(g, x + q, y - 120, 2.4, '#2c2a3a')); poly(g, [[x, y - 116], [x + 20, y - 112], [x, y - 110]], '#ff8b3d'); g.strokeStyle = '#6b4630'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 22, y - 82); g.lineTo(x - 52, y - 104); g.moveTo(x + 22, y - 82); g.lineTo(x + 52, y - 100); g.stroke(); rr(g, x - 20, y - 101, 40, 10, 5, '#e0505b'); rr(g, x + 8, y - 98, 10, 28, 4, '#c93f4c'); rr(g, x - 16, y - 158, 32, 26, 3, '#3a3350'); rr(g, x - 25, y - 136, 50, 7, 3, '#3a3350'); [-88, -74, -60].forEach((q) => circle(g, x, y + q, 2.6, '#2c2a3a')); }
    if (has('bear')) { const x = G.x + G.w * 0.91, y = base - 12, w = night ? '#dbe3fb' : '#fdfdfb', s = night ? '#aeb9df' : '#dfe6ea'; ell(g, x, y - 26, 42, 30, s); ell(g, x - 2, y - 28, 40, 28, w); [-24, 18].forEach((q) => ell(g, x + q, y - 4, 13, 9, w)); circle(g, x - 26, y - 78, 8, w); circle(g, x + 4, y - 78, 8, w); ell(g, x - 11, y - 60, 25, 22, w); ell(g, x - 13, y - 53, 11, 8, s); ell(g, x - 13, y - 57, 4.5, 3.4, '#2c2a3a'); circle(g, x - 21, y - 65, 2.6, '#2c2a3a'); circle(g, x - 3, y - 65, 2.6, '#2c2a3a'); rr(g, x - 32, y - 44, 44, 10, 5, '#3c8fd8'); }
    return c;
  }
  function star(g, x, y, r, c) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } poly(g, p, c); }

  /** 창틀·커튼·창턱 (안쪽) */
  function frame(d, night, deco) {
    const c = document.createElement('canvas'); c.width = d.W; c.height = d.H; const g = c.getContext('2d'), G = glassOf(d), has = (k) => deco.includes(k), wall = night ? '#5a4668' : '#f3dfc9', fr = night ? '#c9bcd8' : '#fffdf8', sh = night ? '#8d7da3' : '#dccfbd';
    g.fillStyle = wall; g.fillRect(0, 0, d.W, d.H); for (let y = 10; y < d.H; y += 44) for (let x = (y / 44) % 2 < 1 ? 10 : 32; x < d.W; x += 44) star(g, x, y, 4, night ? 'rgba(255,255,255,.07)' : 'rgba(190,130,90,.13)');
    rr(g, G.x - 22, G.y - 22, G.w + 44, G.h + 44, 10, sh); rr(g, G.x - 20, G.y - 22, G.w + 40, G.h + 40, 10, fr); g.clearRect(G.x, G.y, G.w, G.h);
    const cx = G.x + G.w / 2; g.fillStyle = sh; g.fillRect(cx - 6, G.y, 13, G.h); g.fillStyle = fr; g.fillRect(cx - 6, G.y, 10, G.h);
    [[G.x, 1], [cx - 6, -1], [cx + 7, 1], [G.x + G.w, -1]].forEach(([x, s]) => { const q = g.createRadialGradient(x, G.y + G.h, 4, x, G.y + G.h, 92); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.7, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.beginPath(); g.moveTo(x, G.y + G.h); g.lineTo(x + s * 96, G.y + G.h); g.quadraticCurveTo(x + s * 22, G.y + G.h - 18, x, G.y + G.h - 82); g.closePath(); g.fillStyle = q; g.fill(); g.restore(); });
    const curtain = (s) => { const x0 = s > 0 ? 0 : d.W, w = 92; for (let i = 0; i < 5; i++) { const a = x0 + (s * w * i) / 5, b = x0 + (s * w * (i + 1)) / 5; const q = g.createLinearGradient(a, 0, b, 0), k = night ? ['#7e2f49', '#a5405f', '#7e2f49'] : ['#d9596b', '#f07f8c', '#d9596b']; k.forEach((z, j) => q.addColorStop(j / 2, z)); g.fillStyle = q; g.beginPath(); g.moveTo(a, 0); g.lineTo(b, 0); g.bezierCurveTo(b, d.H * 0.35, x0 + s * (18 + i * 9), d.H * 0.5, x0 + s * (14 + i * 8), d.H * 0.6); g.lineTo(x0 + s * (18 + i * 13), d.H - 88); g.lineTo(x0 + s * (i * 13), d.H - 88); g.lineTo(x0 + s * (5 + i * 8), d.H * 0.6); g.bezierCurveTo(x0 + s * (10 + i * 8), d.H * 0.5, a, d.H * 0.35, a, 0); g.fill(); } rr(g, x0 + (s > 0 ? 0 : -62), d.H * 0.59, 62, 13, 6, '#ffd25e'); }; curtain(1); curtain(-1);
    const sy = d.H - 92; rr(g, 14, sy, d.W - 28, 26, 7, fr); rr(g, 14, sy + 20, d.W - 28, 10, 5, sh); g.fillStyle = night ? '#3f2f4e' : '#e3c7a8'; g.fillRect(0, sy + 30, d.W, 70);
    if (has('wreath')) { const y = G.y + 34; for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, r = 34 + ((i * 7) % 5) * 2; ell(g, cx + Math.cos(a) * r, y + Math.sin(a) * r, 10, 5, ['#2f8f5b', '#256f49', '#3ba56c'][i % 3], a + 0.7); } for (let i = 0; i < 8; i++) circle(g, cx + Math.cos(i * 0.785) * 36, y + Math.sin(i * 0.785) * 36, 4.5, '#e8404c'); poly(g, [[cx, y + 36], [cx - 24, y + 24], [cx - 22, y + 50]], '#e8404c'); poly(g, [[cx, y + 36], [cx + 24, y + 24], [cx + 22, y + 50]], '#e8404c'); circle(g, cx, y + 37, 7, '#b82f3b'); }
    if (has('cocoa')) { const x = d.W * 0.36; rr(g, x - 20, sy - 34, 40, 37, 8, '#e0505b'); rr(g, x - 20, sy - 22, 40, 7, 0, '#fff'); g.strokeStyle = '#e0505b'; g.lineWidth = 6; g.beginPath(); g.arc(x + 22, sy - 16, 9, -1.4, 1.4); g.stroke(); ell(g, x, sy - 34, 19, 5, '#6b4128'); [[-7, -36], [4, -38], [10, -35]].forEach((q) => rr(g, x + q[0] - 4, sy + q[1] - 3, 9, 7, 3, '#fff8f0')); }
    if (has('cat')) { const x = d.W * 0.73, y = sy + 3, k = '#f0a559', k2 = '#d98a3e'; g.strokeStyle = k; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 30, y - 10); g.quadraticCurveTo(x + 72, y - 2, x + 62, y + 22); g.stroke(); ell(g, x, y - 26, 36, 28, k); [-14, 0, 14].forEach((q) => ell(g, x + q + 4, y - 46, 3, 9, k2)); ell(g, x - 22, y - 5, 13, 7, k); ell(g, x + 14, y - 5, 13, 7, k); circle(g, x - 14, y - 62, 23, k); poly(g, [[x - 36, y - 68], [x - 34, y - 95], [x - 17, y - 82]], k); poly(g, [[x - 11, y - 82], [x + 6, y - 94], [x + 8, y - 67]], k); ell(g, x - 14, y - 54, 10, 7, '#fff3e0'); g.strokeStyle = '#3a2f2f'; g.lineWidth = 2.4; [-23, -5].forEach((q) => { g.beginPath(); g.arc(x + q, y - 65, 4, 0.2, 2.9); g.stroke(); }); poly(g, [[x - 17, y - 59], [x - 11, y - 59], [x - 14, y - 55]], '#e06a6a'); }
    return c;
  }

  const sprites = new Map();
  function sprite(w) { const k = w.id + ':' + w.pat; let s = sprites.get(k); if (!s) { s = X.workCanvas(w, 320); sprites.set(k, s); if (sprites.size > 60) sprites.delete(sprites.keys().next().value); } return s; }

  function Scene(canvas, kid, opt) {
    const g = canvas.getContext('2d'); let d = null, bg = null, fr = null, dead = false, last = 0; const flakes = [], me = this; opt = opt || {};
    this.night = opt.night !== false;
    const size = () => { const r = canvas.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1); if (r.width < 10) return false; d = dims(r.width, r.height); const s = Math.min(r.width / d.W, r.height / d.H); me.box = { s, ox: (r.width - d.W * s) / 2, oy: (r.height - d.H * s) / 2 }; canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k); me.k = k; me.redo(); return true; };
    this.redo = () => { bg = outside(d, me.night, kid.deco); fr = frame(d, me.night, kid.deco); };
    for (let i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: 0.02 + Math.random() * 0.05, p: Math.random() * 6 });
    const pos = (h) => { const G = glassOf(d), r = 62 * h.s * (d.W < 900 ? 0.92 : 1); return { x: G.x + r + h.x * (G.w - 2 * r), y: G.y + 24 + r + h.y * (G.h - 2 * r - 40), r }; };
    const draw = (t) => {
      const G = glassOf(d), b = me.box; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = me.night ? '#5a4668' : '#f3dfc9'; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(me.k * b.s, 0, 0, me.k * b.s, me.k * b.ox, me.k * b.oy);
      g.save(); g.beginPath(); g.rect(G.x, G.y, G.w, G.h); g.clip(); g.drawImage(bg, 0, 0);
      if (kid.deco.includes('train')) { const x = G.x - 260 + ((t * 0.045) % (G.w + 520)), y = G.y + G.h - 62; [['#e0505b', 0], ['#3c8fd8', -74], ['#f2b705', -148]].forEach(([c, o], i) => { rr(g, x + o - 32, y - 36, 64, 30, 6, c); [-18, 18].forEach((q) => circle(g, x + o + q, y - 4, 8, '#3a3350')); if (i) { rr(g, x + o - 20, y - 29, 16, 13, 2, me.night ? '#ffe39a' : '#eaf6ff'); rr(g, x + o + 4, y - 29, 16, 13, 2, me.night ? '#ffe39a' : '#eaf6ff'); } else { rr(g, x - 32, y - 60, 28, 28, 4, c); rr(g, x - 26, y - 54, 16, 14, 2, me.night ? '#ffe39a' : '#eaf6ff'); rr(g, x + 14, y - 52, 11, 18, 2, '#3a3350'); for (let s = 0; s < 3; s++) { const q = (t * 0.001 + s / 3) % 1; circle(g, x + 18 - q * 46, y - 58 - q * 40, 6 + q * 9, `rgba(255,255,255,${0.6 * (1 - q)})`); } } }); }
      flakes.forEach((f) => { const y = (f.y + t * 0.001 * f.v) % 1, x = f.x + Math.sin(t * 0.0007 + f.p) * 0.015; circle(g, G.x + x * G.w, G.y + y * G.h, f.r, 'rgba(255,255,255,.85)'); });
      const sheen = g.createLinearGradient(G.x, G.y, G.x + G.w, G.y + G.h); sheen.addColorStop(0.2, 'rgba(255,255,255,0)'); sheen.addColorStop(0.27, 'rgba(255,255,255,.1)'); sheen.addColorStop(0.34, 'rgba(255,255,255,0)'); g.fillStyle = sheen; g.fillRect(G.x, G.y, G.w, G.h); g.restore();
      g.drawImage(fr, 0, 0);
      kid.hung.forEach((h, i) => {
        const w = kid.works.find((q) => q.id === h.w); if (!w) return; const p = pos(h), a = h === me.drag ? 0 : Math.sin(t * 0.0011 + i * 1.7) * 0.045, L = p.y - G.y + 8;
        g.save(); g.translate(p.x, G.y - 8); g.rotate(a); g.strokeStyle = me.night ? 'rgba(255,240,210,.75)' : 'rgba(120,90,70,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L - p.r * 0.96); g.stroke();
        if (me.night) glow(g, 0, L, p.r * 1.75, '255,222,140', 0.5 + 0.12 * Math.sin(t * 0.002 + i)); const s = sprite(w); g.translate(0, L); g.scale(Math.cos(t * 0.0007 + i * 2.1) * 0.06 + 0.94, 1);
        g.shadowColor = me.night ? 'rgba(255,225,150,.9)' : 'rgba(60,40,70,.35)'; g.shadowBlur = me.night ? 14 : 7; g.shadowOffsetY = me.night ? 0 : 5; g.drawImage(s, -p.r, -p.r, p.r * 2, p.r * 2); g.shadowBlur = 0; g.shadowOffsetY = 0;
        if (me.night) for (let q = 0; q < 3; q++) { const ph = (t * 0.0006 + q / 3 + i * 0.21) % 1, an = q * 2.1 + i + Math.floor(t * 0.0006 + q / 3 + i * 0.21) * 1.3, r = 9 * Math.sin(ph * Math.PI), x = Math.cos(an) * p.r * 0.7, y = Math.sin(an) * p.r * 0.7; poly(g, [[x, y - r], [x + r * 0.16, y - r * 0.16], [x + r, y], [x + r * 0.16, y + r * 0.16], [x, y + r], [x - r * 0.16, y + r * 0.16], [x - r, y], [x - r * 0.16, y - r * 0.16]], '#fffbe0'); }
        g.restore();
      });
      const sy = d.H - 92;
      if (kid.deco.includes('lights')) { g.strokeStyle = me.night ? '#2c2440' : '#5a7a5a'; g.lineWidth = 2.5; const n = 4, w = (d.W - 120) / n, at = (i, k) => [60 + w * (i + k), 16 + Math.sin(k * Math.PI) * 26]; g.beginPath(); for (let i = 0; i < n; i++) for (let k = 0; k <= 1.001; k += 0.1) { const p = at(i, k); i || k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); for (let i = 0; i < n * 5; i++) { const p = at(Math.floor(i / 5), (i % 5) / 5 + 0.1), c = ['255,95,95', '255,210,80', '95,205,130', '95,170,255', '240,130,230'][i % 5], on = 0.55 + 0.45 * Math.sin(t * 0.003 + i * 1.3); glow(g, p[0], p[1] + 9, 26, c, on * (me.night ? 0.9 : 0.45)); ell(g, p[0], p[1] + 9, 5, 8, `rgb(${c})`); } }
      if (kid.deco.includes('candle')) { const x = d.W * 0.2, f = Math.sin(t * 0.011) * 1.5 + Math.sin(t * 0.023); rr(g, x - 26, sy - 3, 52, 8, 4, '#d9a441'); rr(g, x - 11, sy - 46, 22, 45, 4, '#fff6e6'); rr(g, x - 11, sy - 46, 7, 18, 3, '#efe0c6'); glow(g, x, sy - 62, me.night ? 120 : 46, '255,190,90', me.night ? 0.55 : 0.5); ell(g, x + f * 0.4, sy - 62, 6, 13 + f, '#ffb62e'); ell(g, x + f * 0.2, sy - 58, 3, 7, '#fff3c0'); }
      if (kid.deco.includes('cocoa')) for (let q = 0; q < 2; q++) { const ph = (t * 0.0004 + q / 2) % 1; g.strokeStyle = `rgba(255,255,255,${0.5 * Math.sin(ph * Math.PI)})`; g.lineWidth = 4; g.lineCap = 'round'; const x = d.W * 0.36 - 7 + q * 14, y = sy - 44 - ph * 26; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 7, y - 7, x - 7, y - 14, x, y - 21); g.stroke(); }
    };
    this.draw = draw; this.stop = () => { dead = true; ro.disconnect(); };
    const loop = (t) => { if (dead) return; requestAnimationFrame(loop); if (!d || t - last < 32) return; last = t; draw(t); };
    const ro = new ResizeObserver(() => { if (!dead) size(); }); ro.observe(canvas); requestAnimationFrame(loop);
    /** 화면 점 → 그림 좌표, 그 자리에 걸린 작품 */
    this.at = (e) => { const r = canvas.getBoundingClientRect(), b = me.box; return [(e.clientX - r.left - b.ox) / b.s, (e.clientY - r.top - b.oy) / b.s]; };
    this.hit = (p) => kid.hung.slice().reverse().find((h) => { const q = pos(h); return Math.hypot(q.x - p[0], q.y - p[1]) < q.r * 1.05; });
    this.move = (h, p) => { const G = glassOf(d), r = 62 * h.s * (d.W < 900 ? 0.92 : 1), c = (v) => Math.max(0, Math.min(1, v)); h.x = c((p[0] - G.x - r) / (G.w - 2 * r)); h.y = c((p[1] - G.y - 24 - r) / (G.h - 2 * r - 40)); };
    this.pos = pos;
  }

  const SPOTS = [[0.16, 0.3], [0.84, 0.36], [0.36, 0.08], [0.64, 0.12], [0.3, 0.62], [0.72, 0.66], [0.02, 0.02], [0.98, 0.0], [0.05, 0.72], [0.95, 0.8]];
  const MAX = SPOTS.length;
  function hang(kid, id) { // 빈자리에 걸기. 꽉 차면 가장 오래된 것을 내린다
    if (kid.hung.some((h) => h.w === id)) return; if (kid.hung.length >= MAX) kid.hung.shift();
    const free = SPOTS.find((s) => !kid.hung.some((h) => Math.hypot(h.x - s[0], h.y - s[1]) < 0.12)) || [Math.random(), Math.random()]; kid.hung.push({ w: id, x: free[0], y: free[1], s: 1 });
  }
  window.Win = { DECO, Scene, hang, sprite, MAX };
})();
