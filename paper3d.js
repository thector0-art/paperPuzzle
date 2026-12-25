/* paper3d.js — 색종이 무늬, 작품 그림, 휘며 접히는 3D 종이 무대
 * 종이는 '겹'마다 판을 하나씩 만들고 한 장의 그림(처음 종이 좌표)을 나눠 쓴다.
 * 그래서 구멍을 그림에 한 번 뚫으면 모든 겹에 진짜로 뚫려 보인다. */
(function () {
  'use strict';
  const P = Puzzle, T = window.THREE;

  /* ================= 색종이 무늬 ================= */
  const PATS = [
    { id: 'dots', name: '분홍 물방울', bg: '#ffd6e0', fg: '#ff7aa2', t: 'dots' }, { id: 'stripes', name: '하늘 줄무늬', bg: '#d4ecff', fg: '#5aa9f0', t: 'stripes' },
    { id: 'check', name: '노랑 체크', bg: '#fff3b8', fg: '#f2c230', t: 'check' }, { id: 'wave', name: '민트 물결', bg: '#d3f5e6', fg: '#3cc09a', t: 'wave' },
    { id: 'star', name: '보라 별', bg: '#e5dcff', fg: '#8a6cf0', t: 'star' }, { id: 'diamond', name: '주황 마름모', bg: '#ffe3c7', fg: '#f58a3a', t: 'diamond' },
    { id: 'tri', name: '연두 세모', bg: '#e6f6c7', fg: '#8cc63f', t: 'tri' }, { id: 'heart', name: '빨강 하트', bg: '#ffd9d9', fg: '#ee4b5a', t: 'heart' },
    { id: 'grid', name: '파랑 격자', bg: '#e2ecff', fg: '#4a73e8', t: 'grid' }, { id: 'rainbow', name: '무지개 줄', bg: '#ffffff', fg: '#9775fa', t: 'rainbow' },
    { id: 'flower', name: '벚꽃', bg: '#fff0f5', fg: '#f48fb1', t: 'flower' }, { id: 'gold', name: '황금 별', bg: '#fff4cf', fg: '#e0a800', t: 'gold' },
    { id: 'snow', name: '하얀 눈송이', bg: '#eaf6ff', fg: '#7fbfe8', t: 'snow' }, { id: 'night', name: '겨울 밤하늘', bg: '#33508f', fg: '#ffe9a0', t: 'star' },
    { id: 'candy', name: '사탕 지팡이', bg: '#ffffff', fg: '#e8505b', t: 'candy' }, { id: 'holly', name: '초록 체크', bg: '#cfe8d2', fg: '#2f8f5b', t: 'plaid' },
    { id: 'silver', name: '은빛 눈', bg: '#eef1f6', fg: '#a9b6cc', t: 'snow' }, { id: 'mint', name: '얼음 마름모', bg: '#d8fbff', fg: '#38b9cf', t: 'diamond' }
  ];
  const patOf = (id) => PATS.find((p) => p.id === id) || PATS[0];
  function patInner(p) {
    const f = p.fg;
    switch (p.t) {
      case 'dots': return `<circle cx="1" cy="1" r=".34" fill="${f}"/><circle cx="0" cy="0" r=".18" fill="${f}"/><circle cx="2" cy="0" r=".18" fill="${f}"/><circle cx="0" cy="2" r=".18" fill="${f}"/><circle cx="2" cy="2" r=".18" fill="${f}"/>`;
      case 'stripes': return `<rect y="0" width="2" height=".9" fill="${f}" opacity=".55"/>`;
      case 'check': return `<rect width="1" height="1" fill="${f}" opacity=".7"/><rect x="1" y="1" width="1" height="1" fill="${f}" opacity=".7"/>`;
      case 'wave': return `<path d="M-1 1 Q-.5 1.55 0 1 T1 1 T2 1 T3 1" stroke="${f}" stroke-width=".2" fill="none"/>`;
      case 'star': case 'gold': return `<polygon points="1,.4 1.14,.82 1.58,.82 1.22,1.08 1.36,1.52 1,1.26 .64,1.52 .78,1.08 .42,.82 .86,.82" fill="${f}"/>`;
      case 'diamond': return `<polygon points="1,.3 1.7,1 1,1.7 .3,1" fill="${f}" opacity=".7"/>`;
      case 'tri': return `<polygon points="1,.35 1.6,1.5 .4,1.5" fill="${f}" opacity=".75"/>`;
      case 'heart': return `<circle cx=".8" cy=".85" r=".25" fill="${f}"/><circle cx="1.2" cy=".85" r=".25" fill="${f}"/><polygon points=".57,1 1.43,1 1,1.62" fill="${f}"/>`;
      case 'grid': return `<path d="M0 0H2M0 0V2" stroke="${f}" stroke-width=".09" fill="none"/>`;
      case 'rainbow': return ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => `<rect y="${(i / 3).toFixed(3)}" width="2" height=".334" fill="${c}"/>`).join('');
      case 'flower': return [0, 1, 2, 3, 4].map((k) => `<circle cx="${(1 + 0.3 * Math.cos(k * 1.2566)).toFixed(3)}" cy="${(1 + 0.3 * Math.sin(k * 1.2566)).toFixed(3)}" r=".2" fill="${f}"/>`).join('') + '<circle cx="1" cy="1" r=".1" fill="#fff"/>';
      case 'snow': return [0, 60, 120].map((a) => `<g transform="rotate(${a} 1 1)" stroke="${f}" stroke-width=".07" stroke-linecap="round" fill="none"><path d="M1 .42V1.58M.86 .56L1 .7L1.14 .56M.86 1.44L1 1.3L1.14 1.44"/></g>`).join('');
      case 'candy': return `<path d="M-.5 .5L.5 -.5M0 2L2 0M1.5 2.5L2.5 1.5" stroke="${f}" stroke-width=".42" opacity=".8"/>`;
      case 'plaid': return `<rect width=".7" height="2" fill="${f}" opacity=".45"/><rect width="2" height=".7" fill="${f}" opacity=".45"/><path d="M1.35 0V2M0 1.35H2" stroke="#e0505b" stroke-width=".08"/>`;
    }
    return '';
  }
  const mix = (a, b, t) => { const h = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map((i) => Math.round(h(a, i) * (1 - t) + h(b, i) * t).toString(16).padStart(2, '0')).join(''); };
  /** 색종이 뒷면: 앞면 색을 연하게 */
  const backOf = (id) => { const p = patOf(id); return p.id === 'night' ? '#cdd8f5' : mix(mix(p.bg, p.fg, 0.2), '#fffaf0', 0.38); };
  const TILE = {};
  function loadPatterns() { // 무늬를 그림으로 바꿔 둔다 (캔버스에서 쓰려고)
    return Promise.all(PATS.map((p) => new Promise((ok) => {
      const im = new Image(); im.onload = im.onerror = () => { TILE[p.id] = im; ok(); };
      im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 2 2"><rect width="2" height="2" fill="${p.bg}"/>${patInner(p)}</svg>`);
    })));
  }

  /* ================= 종이 한 장 그리기 (3D 판과 작품 그림이 같이 쓴다) ================= */
  const RING = ['#e63946', '#1d9bd1', '#f59f00', '#7b4fd8', '#2a9d6f', '#e76f9a'];
  function trace(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
  /** spec: {N, base, pat, layers, items, rings, creases, islands, back} */
  function paint(cv, spec) {
    const S = cv.width, g = cv.getContext('2d', { willReadFrequently: !!spec.islands }), k = S / spec.N, pat = patOf(spec.pat);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S, S);
    g.setTransform(k, 0, 0, k, 0, 0); g.save(); trace(g, spec.base); g.clip();
    if (spec.back) { g.fillStyle = backOf(pat.id); g.fillRect(0, 0, spec.N, spec.N); }
    else { g.fillStyle = pat.bg; g.fillRect(0, 0, spec.N, spec.N); const im = TILE[pat.id]; if (im && im.width) for (let x = 0; x < spec.N; x += 2) for (let y = 0; y < spec.N; y += 2) g.drawImage(im, x, y, 2.004, 2.004); }
    (spec.creases || []).forEach((c) => {
      const l = (w, col, dash, ox) => { g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash); g.beginPath(); g.moveTo(c.pts[0][0] + ox, c.pts[0][1] + ox); g.lineTo(c.pts[1][0] + ox, c.pts[1][1] + ox); g.stroke(); };
      l(0.07, 'rgba(70,50,90,.28)', [], 0.03); l(0.05, 'rgba(255,255,255,.6)', [], -0.03);
      if (spec.creaseColor) l(0.11, spec.creaseColor, [0.38, 0.26], 0); g.setLineDash([]);
    });
    const each = (fn) => spec.layers.forEach((l) => { g.save(); trace(g, l.poly.map((p) => P.applyM(l.M, p))); if (spec.items.length) { g.clip(); spec.items.forEach((it) => { trace(g, it.pts.map((p) => P.applyM(l.M, p))); fn(it); }); } g.restore(); });
    if (spec.rings) each((it) => { g.lineWidth = 0.36; g.lineJoin = 'round'; g.strokeStyle = RING[(it.src || 0) % RING.length]; g.stroke(); });
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    each((it) => { g.fill(); g.lineWidth = 0.012; g.strokeStyle = '#000'; g.stroke(); });
    g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    let left = 1;
    if (spec.islands) left = dropIslands(g, S);
    return left;
  }
  /** 오려서 떨어져 나간 조각을 지운다. 남은 종이의 비율을 돌려준다. */
  function dropIslands(g, S) {
    const im = g.getImageData(0, 0, S, S), d = im.data, lab = new Int32Array(S * S), st = new Int32Array(S * S); let best = 0, bestN = 0, n = 0, all = 0;
    for (let i = 0; i < S * S; i++) {
      if (lab[i] || d[i * 4 + 3] < 128) continue;
      let sp = 0, cnt = 0; st[sp++] = i; lab[i] = ++n;
      while (sp) {
        const q = st[--sp], x = q % S; cnt++;
        const go = (r) => { if (!lab[r] && d[r * 4 + 3] >= 128) { lab[r] = n; st[sp++] = r; } };
        if (x > 0) go(q - 1); if (x < S - 1) go(q + 1); if (q >= S) go(q - S); if (q < S * (S - 1)) go(q + S);
      }
      all += cnt; if (cnt > bestN) { bestN = cnt; best = n; }
    }
    if (bestN < all) { for (let i = 0; i < S * S; i++) if (lab[i] && lab[i] !== best) d[i * 4 + 3] = 0; g.putImageData(im, 0, 0); }
    return bestN / (S * S);
  }

  /* ================= 작품: 저장된 기록에서 다시 그린다 ================= */
  // {k:'p', f:[[kind,keep]...], it:[...], N, pat, name}  |  {k:'s', m:'f12', it, pat, name}
  const packItems = (items) => items.map((it) => (it.size && P.shapePoly && it.name !== 'corner' && it.name !== 'notch' ? [it.name, +it.cx.toFixed(2), +it.cy.toFixed(2), it.size, +(it.rot || 0).toFixed(2)] : it.pts.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)])));
  const openItems = (a) => a.map((q, i) => (typeof q[0] === 'string' ? { pts: P.shapePoly(q[0], q[1], q[2], q[3], q[4]), src: i, name: q[0] } : { pts: q, src: i, name: 'cut' }));
  function workSpec(w) {
    const N = w.N || 8;
    if (w.k === 's') { const s = P.studioSetup(w.m, N); return { N, base: s.base, pat: w.pat, layers: P.layersOf(s.base, s.seq), items: openItems(w.it), islands: true }; }
    const st = P.computeStates(N, w.f.map((f) => ({ kind: f[0], keep: f[1] })));
    return { N, base: P.sq(N), pat: w.pat, layers: P.layersOf(P.sq(N), st.steps), items: openItems(w.it) };
  }
  function workCanvas(w, size) { const c = document.createElement('canvas'); c.width = c.height = size; paint(c, workSpec(w)); return c; }

  /* ================= 3D 무대 ================= */
  const TH = 0.022; let R = null, world = null;
  function noiseTex(draw, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  function deskTex() {
    return noiseTex((g, w, h) => {
      const r = P.makeRng(4); g.fillStyle = '#c99a6b'; g.fillRect(0, 0, w, h);
      for (let b = 0; b < 6; b++) {
        const y0 = (b * h) / 6, tn = r() * 18 - 9; g.fillStyle = `rgb(${201 + tn},${152 + tn},${104 + tn})`; g.fillRect(0, y0, w, h / 6);
        for (let i = 0; i < 46; i++) { const y = y0 + (r() * h) / 6, a = r() * 5; g.strokeStyle = `rgba(${r() < 0.5 ? '110,70,35' : '235,195,150'},${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 1.8; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.008 + a) * 4); g.stroke(); }
        g.fillStyle = 'rgba(70,40,15,.42)'; g.fillRect(0, y0, w, 2.5);
      }
    }, 1024, 1024);
  }
  function matTex() {
    return noiseTex((g, w, h) => {
      const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#2f7f78'); q.addColorStop(1, '#25625f'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1.5; for (let i = 1; i < 12; i++) { const p = (i * w) / 12; g.beginPath(); g.moveTo(p, 40); g.lineTo(p, h - 40); g.moveTo(40, p); g.lineTo(w - 40, p); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.strokeRect(38, 38, w - 76, h - 76);
    }, 768, 768);
  }
  function rounded(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function makeWorld() {
    R = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.outputColorSpace = T.SRGBColorSpace;
    const sc = new T.Scene(); sc.background = new T.Color('#b98c60');
    const cam = new T.PerspectiveCamera(32, 1, 1, 80);
    sc.add(new T.HemisphereLight('#ffffff', '#d8cdc6', 1.9));
    const sun = new T.DirectionalLight('#fff9f0', 1.9); sun.position.set(-6, 12, -5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4; sc.add(sun);
    const dt = deskTex(); dt.wrapS = dt.wrapT = T.RepeatWrapping; dt.repeat.set(2, 2);
    const desk = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ map: dt, roughness: 0.75 })); desk.rotation.x = -Math.PI / 2; desk.position.y = -0.16; desk.receiveShadow = true; sc.add(desk);
    const mg = new T.ExtrudeGeometry(rounded(9.8, 9.8, 0.5), { depth: 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, bevelSegments: 2 });
    const uv = mg.attributes.uv, mp = mg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, mp.getX(i) / 9.8 + 0.5, mp.getY(i) / 9.8 + 0.5);
    const mat = new T.Mesh(mg, new T.MeshStandardMaterial({ map: matTex(), roughness: 0.9 })); mat.rotation.x = -Math.PI / 2; mat.position.y = -0.13; mat.receiveShadow = true; mat.castShadow = true; sc.add(mat);
    const root = new T.Group(); sc.add(root); // 종이 좌표(0..8)를 가운데로
    world = { sc, cam, sun, root, desk, mat };
  }

  /** 겹 하나의 판. bend가 있으면 접는 선에서 떨어진 거리로 나눠 휘게 한다. */
  function strips(poly, L, keep, D) {
    if (!L) return [poly];
    const o = [], n = 18; for (let i = 0; i < n; i++) { const a = (D * i) / n, b = (D * (i + 1)) / n + (i === n - 1 ? 1e-3 : 0); const q = P.clipHalf(P.clipHalf(poly, { n: L.n, c: L.c - keep * a }, -keep), { n: L.n, c: L.c - keep * b }, keep); if (q.length >= 3) o.push(q); }
    return o;
  }

  function Stage(host, opt) {
    if (!R) makeWorld();
    const me = this; opt = opt || {};
    this.host = host; host.classList.add('stage3d'); host.appendChild(R.domElement); this.dead = false;
    this.N = 8; this.front = document.createElement('canvas'); this.back = document.createElement('canvas'); this.front.width = this.front.height = this.back.width = this.back.height = opt.tex || 1024;
    const tex = (c) => { const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    this.tf = tex(this.front); this.tb = tex(this.back);
    const m = (map, side) => new T.MeshStandardMaterial({ map, side, alphaTest: 0.5, roughness: 0.86 });
    this.mf = m(this.tf, T.FrontSide); this.mb = m(this.tb, T.BackSide);
    this.group = new T.Group(); this.fx = new T.Group(); world.root.add(this.group, this.fx);
    this.view = { x: 4, y: 4, w: 9.4 }; this.jobs = new Set(); this.need = true; this.items = []; this.look = {};
    this.ro = new ResizeObserver(() => me.resize()); this.ro.observe(host); this.resize();
    let slow = 0, last = 0;
    const tick = (t) => {
      if (me.dead) return; requestAnimationFrame(tick);
      const dt = last ? t - last : 16; last = t;
      if (me.jobs.size) { me.need = true; me.jobs.forEach((j) => j(t)); }
      if (me.need || me.jobs.size) { me.need = false; R.render(world.sc, world.cam); if (me.jobs.size) { slow = dt > 45 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25 && me.ratio > 0.8) { slow = 0; me.ratio = Math.max(0.8, me.ratio * 0.75); Stage.ratio = me.ratio; me.resize(); } } }
    };
    requestAnimationFrame(tick);
  }
  Stage.ratio = Math.min(2, window.devicePixelRatio || 1);
  Stage.prototype = {
    resize() {
      const w = Math.max(40, this.host.clientWidth), h = Math.max(40, this.host.clientHeight); this.ratio = Stage.ratio;
      R.setPixelRatio(this.ratio); R.setSize(w, h, false); world.cam.aspect = w / h; this.aim(); this.need = true;
    },
    aim() { // 보이는 범위(view)가 화면에 꼭 차게 카메라를 놓는다
      const c = world.cam, s = 8 / this.N, v = this.view, half = (v.w * s) / 2, tan = Math.tan((c.fov * Math.PI) / 360), el = 1.13;
      const d = Math.max((half * 0.93) / tan, half / (tan * c.aspect)) + half * 0.36, tx = (v.x - this.N / 2) * s, tz = (v.y - this.N / 2) * s;
      c.position.set(tx, Math.sin(el) * d, tz + Math.cos(el) * d); c.lookAt(tx, 0, tz + half * 0.03); c.updateProjectionMatrix();
    },
    destroy() { this.dead = true; this.ro.disconnect(); this.clear(this.group); this.clear(this.fx); world.root.remove(this.group, this.fx); [this.tf, this.tb, this.mf, this.mb].forEach((q) => q.dispose()); },
    clear(g) { g.children.slice().forEach((m) => { g.remove(m); m.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); }); },
    anim(ms, fn) { const me = this; return new Promise((ok) => { let t0 = 0; const j = (t) => { if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k); if (k >= 1) { me.jobs.delete(j); ok(!me.dead); } }; me.jobs.add(j); me.need = true; setTimeout(() => { if (me.dead) ok(false); }, ms + 400); }); },
    /** 새 종이 */
    paper(N, base, pat) {
      this.N = N; this.base = base; this.pat = pat; this.layers = P.baseLayers(base); this.hist = []; this.items = []; this.look = {}; this.itemLayers = null; this.jobs.clear(); this.clear(this.fx); this.ln = null;
      world.root.scale.set(8 / N, 1, 8 / N); world.root.position.set(-4, 0, -4); this.view = { x: N / 2, y: N / 2, w: N * 1.17 }; this.aim(); this.repaint(); this.build();
    },
    /** 바로 접힌 상태로 */
    setSeq(seq) { this.layers = P.baseLayers(this.base); this.hist = []; seq.forEach((s) => { this.hist.push({ s, before: this.layers }); this.layers = P.foldLayers(this.layers, s.line, s.keep).after; }); this.build(); },
    setItems(items, look) { this.items = items; if (look) this.look = look; return this.repaint(); },
    repaint() {
      const spec = Object.assign({ N: this.N, base: this.base, pat: this.pat, layers: this.itemLayers || this.layers, items: this.items }, this.look);
      const left = paint(this.front, spec); paint(this.back, Object.assign({}, spec, { back: true })); this.tf.needsUpdate = this.tb.needsUpdate = true; this.need = true; return left;
    },
    mesh(l, z, L, keep, D) {
      const pos = [], uv = [], src = [], up = l.up, N = this.N;
      strips(l.poly, L, keep, D).forEach((q) => {
        const p = P.area(q) < 0 === up ? q : q.slice().reverse();
        for (let i = 1; i < p.length - 1; i++) [p[0], p[i], p[i + 1]].forEach((v) => { const o = P.applyM(l.M, v); src.push(v[0], v[1]); pos.push(v[0], z, v[1]); uv.push(o[0] / N, o[1] / N); });
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      const nn = new Float32Array(pos.length); for (let i = 1; i < nn.length; i += 3) nn[i] = up ? 1 : -1; g.setAttribute('normal', new T.BufferAttribute(nn, 3));
      const a = new T.Mesh(g, this.mf), b = new T.Mesh(g, this.mb); [a, b].forEach((q) => { q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.group.add(q); });
      return { g, src, z, up };
    },
    build() { this.clear(this.group); this.layers.forEach((l, i) => this.mesh(l, i * TH)); this.need = true; },
    /** 접기 시작: step={line,keep}. 돌려준 함수에 0~1을 넣으면 그만큼 접힌다. */
    begin(s) {
      const f = P.foldLayers(this.layers, s.line, s.keep), before = this.layers, L = s.line, keep = s.keep; this.clear(this.group);
      let D = 0; f.flap.forEach((l) => l.poly.forEach((p) => { D = Math.max(D, -keep * P.side(L, p)); }));
      f.kept.forEach((l) => this.mesh(l, l.z * TH)); const mv = f.flap.map((l) => this.mesh(l, l.z * TH, L, keep, D)), H = before.length * TH, dir = [-keep * L.n[0], -keep * L.n[1]], k = this.N / 8;
      const set = (t) => {
        const A = Math.PI * Math.max(0.0001, Math.min(1, t)), r = Math.max(0.02, D * 0.95 * Math.pow(1 - t, 0.8));
        mv.forEach((m) => {
          const p = m.g.attributes.position, nr = m.g.attributes.normal;
          for (let i = 0; i < p.count; i++) {
            const x = m.src[i * 2], y = m.src[i * 2 + 1], sd = Math.max(0, -keep * P.side(L, [x, y])), a = sd < r ? (A * sd) / r : A;
            let u = (r / A) * Math.sin(Math.min(a, A)), h = (r / A) * (1 - Math.cos(a)); if (sd > r) { u += (sd - r) * Math.cos(A); h += (sd - r) * Math.sin(A); }
            const o = m.z - H, uu = u - Math.sin(a) * o, hh = H + h / k + Math.cos(a) * o;
            p.setXYZ(i, x + dir[0] * (uu - sd), hh, y + dir[1] * (uu - sd)); const q = m.up ? 1 : -1; nr.setXYZ(i, -Math.sin(a) * dir[0] * q, Math.cos(a) * q, -Math.sin(a) * dir[1] * q);
          }
          p.needsUpdate = nr.needsUpdate = true;
        });
        this.need = true;
      };
      return { set, commit: () => { this.hist.push({ s, before }); this.layers = f.after; this.build(); }, cancel: () => this.build() };
    },
    async fold(s, ms, from) {
      const b = this.begin(s), e = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2), f0 = from || 0; b.set(f0); Sound.play('fold');
      if (!(await this.anim(ms || 850, (t) => b.set(f0 + (1 - f0) * e(t))))) return false; b.commit(); return true;
    },
    async unfoldOne(ms) {
      const h = this.hist.pop(); if (!h) return true; const after = this.layers; this.layers = h.before; const b = this.begin(h.s); b.set(1); Sound.play('unfold');
      const e = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      if (!(await this.anim(ms || 950, (t) => b.set(1 - e(t))))) return false; void after; b.cancel(); return true;
    },
    /** 모두 펼치기. look: 짝 색깔 테두리와 접은 자국 */
    async openAll(look, ms) {
      this.itemLayers = this.layers; Object.assign(this.look, look || {}); this.repaint();
      while (this.hist.length) { if (!(await this.unfoldOne(ms))) return false; if (!(await this.anim(180, () => {}))) return false; }
      return true;
    },
    /** 구멍을 하나씩 뚫거나 오린다 */
    async punchAll(items) {
      for (const it of items) {
        const add = () => this.setItems(this.items.concat([it])), p = it.pts;
        if (it.name === 'corner') { await this.cutPath([p[1], p[2]], () => { add(); this.scrap(p); }); }
        else if (it.name === 'notch') { await this.cutPath([p[0], p[2], p[1]], () => { add(); this.scrap(p); }); }
        else if (it.name === 'pic' || it.name === 'cut') { await this.cutPath(p, () => { add(); this.scrap(p); }); }
        else await this.stamp(it, add);
        if (this.dead) return false;
      }
      return true;
    },
    undoFold() { const h = this.hist.pop(); if (h) { this.layers = h.before; this.build(); } },
    async focus(v, ms) { const a = Object.assign({}, this.view); return this.anim(ms || 600, (t) => { const e = t * t * (3 - 2 * t); ['x', 'y', 'w'].forEach((k) => { this.view[k] = a[k] + (v[k] - a[k]) * e; }); this.aim(); }); },
    /** 화면 점 → 종이 좌표 */
    pick(ev) {
      const r = R.domElement.getBoundingClientRect(), c = new T.Raycaster(); c.setFromCamera({ x: ((ev.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((ev.clientY - r.top) / r.height) * 2 }, world.cam);
      const o = c.ray.origin, d = c.ray.direction, y = this.layers.length * TH, t = (y - o.y) / d.y, s = this.N / 8; return [(o.x + d.x * t + 4) * s, (o.z + d.z * t + 4) * s];
    },
    /** 구멍 뚫는 도장이 내려왔다 올라가고, 잘린 조각이 튀어나온다 */
    async stamp(it, done) {
      const top = this.layers.length * TH, c = P.centroid(it.pts), s = this.N / 8, tool = new T.Group(), sh = new T.Shape(); it.pts.forEach((p, i) => (i ? sh.lineTo(p[0] - c[0], -(p[1] - c[1])) : sh.moveTo(p[0] - c[0], -(p[1] - c[1]))));
      const m1 = new T.MeshStandardMaterial({ color: '#8d97ab', metalness: 0.55, roughness: 0.35 }), m2 = new T.MeshStandardMaterial({ color: '#ff7a59', roughness: 0.45 });
      const die = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false }), m1); die.rotation.x = -Math.PI / 2; tool.add(die);
      const body = new T.Mesh(new T.CylinderGeometry(0.62 * s, 0.72 * s, 0.7, 28), m2), knob = new T.Mesh(new T.CylinderGeometry(0.4 * s, 0.3 * s, 0.7, 24), m2); body.position.y = 1.2; knob.position.y = 1.85; tool.add(body, knob); tool.traverse((q) => { q.castShadow = true; });
      tool.position.set(c[0], 5, c[1]); this.fx.add(tool);
      await this.anim(260, (t) => { tool.position.y = top + 4 * (1 - t) * (1 - t) + 0.02; }); if (this.dead) return; Sound.play('punch'); done(); this.scrap(it.pts);
      await this.anim(260, (t) => { tool.position.y = top + 5 * t * t; }); this.fx.remove(tool); this.need = true;
    },
    /** 잘린 조각들이 팔랑팔랑 떨어진다 */
    scrap(pts) {
      const c = P.centroid(pts), sh = new T.Shape(), top = this.layers.length * TH; pts.forEach((p, i) => (i ? sh.lineTo(p[0] - c[0], -(p[1] - c[1])) : sh.moveTo(p[0] - c[0], -(p[1] - c[1])))); const g = new T.ShapeGeometry(sh), p = patOf(this.pat), n = Math.min(5, this.layers.length);
      for (let i = 0; i < n; i++) {
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: i % 2 ? backOf(this.pat) : mix(p.bg, p.fg, 0.3), side: T.DoubleSide, transparent: true, roughness: 0.9 })); m.castShadow = true; this.fx.add(m);
        const a = Math.random() * 6.28, d = (1.6 + Math.random() * 2.2) * (this.view.w / this.N), rx = Math.random() * 5, rz = Math.random() * 6; m.position.set(c[0], top, c[1]);
        this.anim(900 + i * 90, (t) => { m.position.set(c[0] + Math.cos(a) * d * t, top + 0.1 + Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1.3 + i * 0.25) * (this.view.w / this.N), c[1] + Math.sin(a) * d * t); m.rotation.set(-Math.PI / 2 + rx * t, Math.sin(t * 9) * 0.5, rz * t); m.material.opacity = t > 0.75 ? (1 - t) * 4 : 1; }).then(() => { this.fx.remove(m); m.material.dispose(); this.need = true; });
      }
    },
    scissors() {
      if (this.sc) return this.sc; const g = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#c9d2e0', metalness: 0.6, roughness: 0.28 }), red = new T.MeshStandardMaterial({ color: '#7a55e0', roughness: 0.4 });
      const half = (q) => { const h = new T.Group(), s = new T.Shape(); s.moveTo(0, 0.1 * q); s.lineTo(1.5, 0); s.lineTo(1.45, -0.03 * q); s.lineTo(0, -0.12 * q); s.lineTo(-0.55, -0.16 * q); s.lineTo(-0.55, 0.0); const b = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), steel); b.rotation.x = -Math.PI / 2; const r = new T.Mesh(new T.TorusGeometry(0.3, 0.085, 10, 24), red); r.rotation.x = Math.PI / 2; r.scale.set(1.25, 1, 1); r.position.set(-0.88, 0, 0.24 * q); h.add(b, r); h.position.y = q * 0.025; h.traverse((m) => { m.castShadow = true; }); return h; };
      const a = half(1), b = half(-1); g.add(a, b); g.userData = { a, b }; this.sc = g; return g;
    },
    /** 가위가 길을 따라가며 오린다 */
    async cutPath(path, done) {
      const g = this.scissors(), top = this.layers.length * TH + 0.12, len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      const tot = len[len.length - 1], k = this.view.w / 9.4; g.scale.setScalar(k * 1.15); this.fx.add(g); let sn = -1, i = 1, ang = null; const ms = Math.min(1300, 300 + (tot / k) * 130);
      await this.anim(ms, (t) => {
        const d = t * tot; while (i < path.length - 1 && len[i] < d) i++; const f = (d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]), x = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, y = path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f;
        const j = Math.min(path.length - 1, i + 3), h = Math.max(0, i - 3), w = Math.atan2(path[j][1] - path[h][1], path[j][0] - path[h][0]); if (ang === null) ang = w; else ang += Math.atan2(Math.sin(w - ang), Math.cos(w - ang)) * 0.25;
        g.position.set(x - Math.cos(ang) * 0.7 * k, top, y - Math.sin(ang) * 0.7 * k); g.rotation.y = -ang; const o = 0.12 + 0.26 * Math.abs(Math.cos((t * ms) / 75)); g.userData.a.rotation.y = -o; g.userData.b.rotation.y = o; const q = Math.floor((t * ms) / 235); if (q !== sn) { sn = q; Sound.play('snip'); }
      });
      this.fx.remove(g); this.need = true; if (!this.dead) done();
    },
    line(path, color, closed) { if (this.ln) { this.fx.remove(this.ln); this.ln.geometry.dispose(); this.ln = null; } this.need = true; if (!path || path.length < 2) return; const y = this.layers.length * TH + 0.05, w = this.view.w * 0.006, pos = [], q = closed ? path.concat([path[0]]) : path; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w; pos.push(a[0] + nx, y, a[1] + ny, b[0] + nx, y, b[1] + ny, b[0] - nx, y, b[1] - ny, a[0] + nx, y, a[1] + ny, b[0] - nx, y, b[1] - ny, a[0] - nx, y, a[1] - ny); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); this.ln = new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide })); this.ln.frustumCulled = false; this.fx.add(this.ln); }
  };
  window.Paper3D = { PATS, patOf, patInner, backOf, mix, loadPatterns, paint, workCanvas, workSpec, packItems, Stage, RING };
})();
