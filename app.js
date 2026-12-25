/* app.js — 화면, 아이별 기록, 문제 놀이. 계산은 puzzle.js, 3D 종이는 paper3d.js, 창문은 window.js, 눈꽃 공방은 studio.js */
(function () {
  'use strict';
  const P = Puzzle, X = Paper3D, PATS = X.PATS;
  const $ = (s, r) => (r || document).querySelector(s);
  const view = $('#view');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ================= 아이와 기록 ================= */
  const KIDS = {
    siwoo: { name: '시우', color: '#4a73e8', soft: '#e2ebff', pat: 'mint', cut: 'f12', read: false },
    yeonwoo: { name: '연우', color: '#2f9d6b', soft: '#dcf5e6', pat: 'wave', cut: 'f8', read: true },
    rinwoo: { name: '린우', color: '#e8618c', soft: '#ffe3ec', pat: 'dots', cut: 'f4', read: true }
  };
  const KEY1 = 'paperUnfold.v1', KEY2 = 'paperUnfold.v2';
  const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  function readKey(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  /** 예전 기록(v1): 셋이 함께 모은 별과 색종이. 지우지 않고 그대로 보여 준다. */
  function oldRecord(o) {
    o = isObj(o) ? o : {}; const s = isObj(o.stars) ? o.stars : {};
    return { stars: ['1', '2', '3', 'easy'].reduce((a, k) => a + (+s[k] || 0), 0), owned: Array.isArray(o.owned) ? o.owned.filter((id) => PATS.some((p) => p.id === id)) : [], stats: isObj(o.stats) ? o.stats : {} };
  }
  function freshKid(id, old) { return { stars: 0, pat: KIDS[id].pat, owned: [...new Set([KIDS[id].pat, 'dots', 'snow'].concat(old.owned))], stats: id === 'siwoo' ? JSON.parse(JSON.stringify(old.stats)) : {}, works: [], hung: [], deco: ['candle'], seen: ['candle'], n: 1 }; }
  function normalize(o, old) {
    o = isObj(o) ? o : {}; const r = { v: 2, sound: o.sound !== false, night: o.night !== false, kids: {} };
    Object.keys(KIDS).forEach((id) => {
      const f = freshKid(id, old), k = isObj(o.kids) && isObj(o.kids[id]) ? o.kids[id] : {};
      const q = Object.assign(f, k); ['owned', 'works', 'hung', 'deco', 'seen'].forEach((a) => { if (!Array.isArray(q[a])) q[a] = []; });
      q.owned = [...new Set(q.owned.concat(old.owned))]; q.hung = q.hung.filter((h) => q.works.some((w) => w.id === h.w)); if (!isObj(q.stats)) q.stats = {}; q.stars = +q.stars || 0; r.kids[id] = q;
    });
    return r;
  }
  let OLD = oldRecord(readKey(KEY1)), D = normalize(readKey(KEY2), OLD), who = null;
  const save = () => { try { localStorage.setItem(KEY2, JSON.stringify(D)); } catch (e) { toast('기록을 저장할 자리가 없어요'); } };
  const me = () => D.kids[who], PAT = () => (who ? me().pat : 'dots');
  Sound.on = D.sound;
  const say = (t) => { if (who && KIDS[who].read) Sound.say(t); };
  const TAGNAME = { f1: '1번 접기', f2: '2번 접기', f3: '3번 접기', diag: '대각선 접기', dir: '방향 있는 모양', sym: '대칭 모양', cut: '모서리·가장자리 자르기', pic: '그림 완성', count: '구멍 수', wrong: '잘못 접은 곳', measure: '분수와 넓이' };
  function record(tags, ok) { tags.forEach((t) => { const s = me().stats, r = s[t] || (s[t] = { ok: 0, total: 0 }); r.total++; if (ok) r.ok++; }); save(); }
  const weightFn = (tag) => { const r = me().stats[tag]; return !r || !r.total ? 1.3 : 1 + 2 * ((r.total - r.ok) / r.total); };
  function addStars(n) { me().stars += n; save(); topInfo(); }
  /** 완성한 종이를 작품 상자에 넣는다 (걸려 있지 않은 오래된 것부터 비운다) */
  function addWork(w) {
    const k = me(); w.id = k.n++; w.pat = w.pat || k.pat; k.works.push(w);
    while (k.works.length > 40) { const i = k.works.findIndex((q) => !k.hung.some((h) => h.w === q.id)); k.works.splice(i < 0 ? 0 : i, 1); }
    if (w.k === 'p' && k.hung.length < Win.MAX) Win.hang(k, w.id); save(); return w;
  }

  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    PATS.map((p) => `<pattern id="pat-${p.id}" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="${p.bg}"/>${X.patInner(p)}</pattern>`).join('') +
    '<pattern id="hatch" width=".3" height=".3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".3" height=".3" fill="#fff"/><line x1="0" y1="0" x2="0" y2=".3" stroke="#000" stroke-width=".09"/></pattern></defs></svg>');

  /* ================= 납작한 그림(보기·접기 순서·인쇄) ================= */
  const GROUP = X.RING;
  const HOLE = '#2a2140';
  let uid = 0;
  const pathOf = (pts) => 'M' + pts.map((p) => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L') + 'Z';
  /** o: fill, grid, colors, creases, creaseColor, clip, deco, pop */
  function paperSvg(N, region, items, o) {
    o = o || {};
    const id = 'u' + (uid++), pad = 0.25, W = N + pad * 2, reg = pathOf(region || P.sq(N));
    let s = `<svg class="psvg" viewBox="${-pad} ${-pad} ${W} ${W}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${id}r"><path d="${reg}"/></clipPath><clipPath id="${id}q"><rect width="${N}" height="${N}"/></clipPath></defs>`;
    s += `<path d="${reg}" fill="${o.fill || 'url(#pat-' + PAT() + ')'}" stroke="#7a6a95" stroke-width=".08" stroke-linejoin="round"/>`;
    if (o.grid) {
      let g = '';
      for (let i = 1; i < N; i++) g += `M${i} 0V${N}M0 ${i}H${N}`;
      s += `<path d="${g}" stroke="#fff" stroke-opacity=".55" stroke-width=".04" fill="none" clip-path="url(#${id}r)"/>`;
    }
    const wrap = o.clip ? ` clip-path="url(#${id}q)"` : '';
    s += `<g${wrap}>`;
    (items || []).forEach((it, k) => {
      const c = o.colors ? GROUP[(it.src || 0) % GROUP.length] : PAT() === 'night' ? '#fff' : HOLE;
      s += `<path d="${pathOf(it.pts)}" fill="${c}" fill-opacity="${o.colors ? 0.88 : 1}" stroke="${o.colors ? '#2a2140' : '#120c20'}" stroke-width=".05" stroke-linejoin="round"${o.pop ? ' class="pop" style="animation-delay:' + (k * 0.12) + 's"' : ''}/>`;
    });
    s += '</g>';
    (o.creases || []).forEach((c) => {
      s += `<line x1="${c.pts[0][0].toFixed(3)}" y1="${c.pts[0][1].toFixed(3)}" x2="${c.pts[1][0].toFixed(3)}" y2="${c.pts[1][1].toFixed(3)}" stroke="${o.creaseColor || '#e0262f'}" stroke-width=".1" stroke-dasharray=".38 .26" stroke-linecap="round"/>`;
    });
    return s + (o.deco || '') + '</svg>';
  }
  const GLYPH = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  function flapDir(step) {
    const c = P.centroid(step.flap), c2 = P.centroid(step.reflFlap);
    const a = Math.atan2(c2[1] - c[1], c2[0] - c[0]);
    return GLYPH[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
  }
  function foldDeco(step) {
    const sg = P.segmentIn(step.before, step.line), c = P.centroid(step.flap), c2 = P.centroid(step.reflFlap);
    const a = Math.atan2(c2[1] - c[1], c2[0] - c[0]), hx = (r) => [c2[0] - Math.cos(a + r) * 0.6, c2[1] - Math.sin(a + r) * 0.6];
    return `<path d="${pathOf(step.flap)}" fill="rgba(122,85,224,.28)"/>` +
      `<line x1="${sg[0][0]}" y1="${sg[0][1]}" x2="${sg[1][0]}" y2="${sg[1][1]}" stroke="#e0262f" stroke-width=".13" stroke-dasharray=".4 .28" stroke-linecap="round"/>` +
      `<path d="M${c[0]} ${c[1]}L${c2[0]} ${c2[1]}M${hx(0.5)[0]} ${hx(0.5)[1]}L${c2[0]} ${c2[1]}L${hx(-0.5)[0]} ${hx(-0.5)[1]}" stroke="#4b2fb0" stroke-width=".16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const backFill = () => X.backOf(PAT());
  function stripHtml(N, st, items) {
    let h = '';
    st.steps.forEach((s, i) => { h += `<div class="th">${paperSvg(N, s.before, [], { deco: foldDeco(s), fill: i ? backFill() : null })}<div><b>${i + 1}</b> ${P.KIND_NAME[s.kind]}</div></div>`; });
    if (items) h += `<div class="th">${paperSvg(N, st.final, items, { fill: st.steps.length ? backFill() : null })}<div>✂ 뚫기</div></div>`;
    return h;
  }
  function toolIcon(id, rot) {
    if (id === 'corner') return '<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><rect x="-.5" y="-.5" width="1" height="1" fill="#fff" stroke="#7a6a95" stroke-width=".06"/><path d="M-.5 -.5L.1 -.5L-.5 .1Z" fill="#2a2140"/></svg>';
    if (id === 'notch') return '<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><rect x="-.5" y="-.5" width="1" height="1" fill="#fff" stroke="#7a6a95" stroke-width=".06"/><path d="M-.3 -.5L.3 -.5L0 -.05Z" fill="#2a2140"/></svg>';
    return `<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><path d="${pathOf(P.shapePoly(id, 0, 0, 0.9, rot))}" fill="#2a2140"/></svg>`;
  }
  function shapeIcon(name) {
    const m = { '정사각형': '0,0 1,0 1,1 0,1', '직사각형': '0,.2 1.4,.2 1.4,.8 0,.8', '직각이등변삼각형': '0,1 1,1 0,0', '사다리꼴': '0,1 1.2,1 .8,.2 .4,.2' };
    return `<svg viewBox="-.1 -.1 1.5 1.2" width="64" height="48"><polygon points="${m[name]}" fill="#d9ccff" stroke="#5a3cc0" stroke-width=".05"/></svg>`;
  }

  /* ================= 공통 UI ================= */
  let toastT = 0, cleanup = [];
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  function topInfo() { $('#topInfo').innerHTML = who ? `<span class="star">★</span> ${me().stars}` : ''; }
  /** 화면을 바꾼다. 앞 화면의 3D 무대와 창문은 정리한다. */
  function screen(name, title, html) {
    cleanup.forEach((f) => f()); cleanup = []; Sound.hush(); document.body.dataset.screen = name; document.body.dataset.kid = who || '';
    if (who) { document.body.style.setProperty('--kid', KIDS[who].color); document.body.style.setProperty('--kidsoft', KIDS[who].soft); }
    $('#title').textContent = title; topInfo(); view.innerHTML = html; view.scrollTop = 0;
  }
  function mkStage(host) { const s = new X.Stage(host); cleanup.push(() => s.destroy()); return s; }
  function modal(html) { const m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.hidden = false; m.onclick = (e) => { if (e.target === m) m.hidden = true; }; return m; }
  const closeModal = () => { $('#modal').hidden = true; };
  $('#btnHome').onclick = () => { Sound.play('tap'); if (document.body.dataset.screen === 'room') { who = null; home(); } else room(); };
  const sndBtn = $('#btnSound'), sndIcon = () => { sndBtn.textContent = D.sound ? '🔊' : '🔇'; sndBtn.setAttribute('aria-label', D.sound ? '소리 끄기' : '소리 켜기'); };
  sndBtn.onclick = () => { D.sound = !D.sound; Sound.on = D.sound; save(); sndIcon(); if (D.sound) Sound.play('tap'); }; sndIcon();
  const starsText = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

  /* ================= 처음: 아이 고르기 ================= */
  /** 아이 방과 처음 화면에 보여 주는 본보기 눈꽃 */
  function emblem(pat, seed) { const st = P.studioSetup('f12', 8), r = P.layersOf(st.base, st.seq)[0].poly, b = P.bbox(r); return { k: 's', m: 'f12', pat, it: Studio.sample(r, P.makeRng(seed), Math.min(b.w, b.h) / 1.9 + 0.12) }; }
  function home() {
    who = null; const total = OLD.stars + Object.values(D.kids).reduce((a, k) => a + k.stars, 0);
    screen('home', '종이 펼치기 퍼즐', `<div class="home"><div class="hero"><h2>종이를 접고, 오리고, 펼쳐요</h2><p>누가 놀까요?</p></div>
      <div class="kids">${Object.keys(KIDS).map((id) => `<button class="kid" data-kid="${id}" style="--kid:${KIDS[id].color};--kidsoft:${KIDS[id].soft}"><canvas width="360" height="360"></canvas><b>${KIDS[id].name}</b><span>★ ${D.kids[id].stars}</span></button>`).join('')}</div>
      <p class="fam">우리 가족이 함께 모은 별 <b>★ ${total}</b></p><div class="row"><button class="btn" id="bAdmin" aria-label="어른 설정(길게 눌러요)">⚙ 어른 설정</button></div></div>`);
    view.querySelectorAll('.kid').forEach((b) => {
      const id = b.dataset.kid, k = D.kids[id], last = k.works.filter((w) => w.k === 's').slice(-1)[0]; let w = last;
      if (!w) w = id === 'siwoo' ? emblem(k.pat, 7) : { k: 'p', N: 8, f: [['V', 1]], it: [P.picItem(id === 'rinwoo' ? 'butterfly' : 'tree', 8, 1).pts], pat: k.pat };
      try { X.paint($('canvas', b), X.workSpec(w)); } catch (e) { /* 그림 없이 */ }
      b.onclick = () => { who = id; Sound.play('tap'); room(); };
    });
    const ba = $('#bAdmin'); let tm = 0; const cancel = () => clearTimeout(tm);
    ba.addEventListener('pointerdown', () => { tm = setTimeout(showAdmin, 900); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => ba.addEventListener(ev, cancel));
    ba.addEventListener('click', () => { if ($('#modal').hidden) toast('어른 설정은 버튼을 길게 눌러서 열어요'); }); ba.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ================= 놀이 목록 ================= */
  const g1 = (slots) => (i, rng, used) => P.generate({ stage: 1, slot: slots[i % slots.length] }, rng, weightFn, used);
  const g2 = (slots) => (i, rng, used) => P.generate({ stage: 2, slot: slots[i % slots.length] }, rng, weightFn, used);
  const GAMES = {
    rinwoo: [
      { id: 'guess', name: '펼치면 뭘까?', sub: '한 번 접기', n: 5, icon: 'guess', make: (i, r, u) => P.generate({ stage: 'easy', slot: 0 }, r, weightFn, u) },
      { id: 'pic', name: '그림 완성', sub: '반쪽을 오리면?', n: 5, icon: 'pic', make: (i, r, u) => P.makePic(1, r, u) },
      { id: 'count', name: '구멍이 몇 개?', sub: '1부터 4까지', n: 5, icon: 'count', make: (i, r, u) => P.makeCount(1, r, u) }],
    yeonwoo: [
      { id: 'guess', name: '펼치면 뭘까?', sub: '한두 번 접기', n: 6, icon: 'guess', make: g1([0, 1, 3, 2, 4, 5]) },
      { id: 'pic', name: '그림 완성', sub: '보기 네 개', n: 6, icon: 'pic', make: (i, r, u) => P.makePic(2, r, u) },
      { id: 'count', name: '구멍이 몇 개?', sub: '8까지 세기', n: 6, icon: 'count', make: (i, r, u) => P.makeCount(2, r, u) },
      { id: 'make', name: '똑같이 만들기', sub: '접고 뚫기', n: 4, icon: 'make', easy: true, make: (i, r, u) => { let p = null; for (let k = 0; k < 40 && !p; k++) { p = P.generate({ stage: 2, slot: 0 }, r, weightFn, u); } return p; } }],
    siwoo: [
      { id: 'guess', name: '펼친 모양 맞히기', sub: '1단계 · 세 번 접기까지', n: 8, icon: 'guess', make: g1([1, 3, 4, 5, 7, 8, 9, 7]) },
      { id: 'make', name: '똑같이 만들기', sub: '2단계 · 적게 접기', n: 5, icon: 'make', make: g2([1, 3, 5, 7, 9]) },
      { id: 'rev', name: '거꾸로 생각하기', sub: '3단계 · 순서·각도·분수·넓이', n: 8, icon: 'rev', make: (i, r, u) => (i % 4 === 2 ? P.makeMeasure('frac', r, u) : i % 4 === 3 ? P.makeMeasure('area', r, u) : P.generate({ stage: 3, slot: i % 4 }, r, weightFn, u)) },
      { id: 'picrev', name: '어떻게 오릴까?', sub: '그림에서 반쪽 찾기', n: 6, icon: 'pic', make: (i, r, u) => P.makePic(3, r, u) },
      { id: 'count', name: '구멍이 몇 개?', sub: '최대 24개', n: 6, icon: 'count', make: (i, r, u) => P.makeCount(3, r, u) },
      { id: 'wrong', name: '잘못 접은 곳 찾기', sub: '친구를 도와줘요', n: 5, icon: 'wrong', make: (i, r, u) => P.makeWrong(r, u, i < 2 ? 2 : 3) }]
  };
  function gameIcon(k) {
    const L = (s) => computeV(s), pic = (id) => P.unfold([P.picItem(id, 8, 1)], [L('V')]); const c = (x, y, s) => ({ pts: P.shapePoly('circle', x, y, s, 0), src: 0 });
    if (k === 'pic') return paperSvg(8, null, pic('butterfly'), {});
    if (k === 'count') return paperSvg(8, null, [c(2.2, 2.2, 1.6), c(5.8, 2.2, 1.6), c(2.2, 5.8, 1.6), c(5.8, 5.8, 1.6)], {});
    if (k === 'make') return paperSvg(8, [[0, 0], [8, 8], [0, 8]], [{ pts: P.shapePoly('heart', 2.4, 5.6, 2, 0), src: 0 }], { fill: backFill() });
    if (k === 'rev') return paperSvg(8, null, [], { creases: [{ pts: [[4, 0], [4, 8]] }, { pts: [[0, 4], [8, 4]] }, { pts: [[0, 0], [8, 8]] }] });
    if (k === 'wrong') return paperSvg(8, null, [], { creases: [{ pts: [[4, 0], [4, 8]] }], deco: '<path d="M2.4 2.4L5.6 5.6M5.6 2.4L2.4 5.6" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/><path d="M2.4 2.4L5.6 5.6M5.6 2.4L2.4 5.6" stroke="#e0526a" stroke-width="1.1" stroke-linecap="round"/>' });
    return paperSvg(8, [[4, 0], [8, 0], [8, 8], [4, 8]], [c(6, 3, 1.8)], { fill: backFill() });
  }
  const computeV = (kind) => P.computeStates(8, [{ kind, keep: 1 }]).steps[0].line;

  /* ================= 아이 방 ================= */
  function room() {
    const k = me(), nm = KIDS[who].name, nx = Win.DECO.find((d) => d.need > k.stars);
    screen('room', nm + '의 종이방', `<div class="room"><button class="winbox" id="bWin" aria-label="겨울 창문 꾸미기"><canvas id="wc"></canvas><span class="winlab">겨울 창문 꾸미기</span></button>
      <div class="roomside"><p class="next">${nx ? `별 ${nx.need - k.stars}개를 더 모으면 <b>${nx.name}</b> 장식을 받아요` : '장식을 모두 모았어요!'}</p>
      <button class="studio" id="bStudio"><canvas width="200" height="200"></canvas><span><b>눈꽃 공방</b><small>마음대로 오려서 눈꽃 만들기</small></span></button>
      <div class="games">${GAMES[who].map((g, i) => `<button class="game" data-g="${i}">${gameIcon(g.icon)}<span><b>${g.name}</b><small>${g.sub}</small></span></button>`).join('')}</div>
      <div class="row small"><button class="btn" id="bPat">내 색종이 ${k.owned.length}/${PATS.length}</button><button class="btn" id="bPrintMap">인쇄 도안</button></div></div></div>`);
    const sc = new Win.Scene($('#wc'), k, { night: D.night }); cleanup.push(() => sc.stop());
    X.paint($('#bStudio canvas'), X.workSpec(emblem(k.pat, 21)));
    $('#bWin').onclick = () => { Sound.play('tap'); showWindow(); }; $('#bStudio').onclick = () => { Sound.play('tap'); Studio.open(); };
    view.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { Sound.play('tap'); startRound(GAMES[who][+b.dataset.g]); }));
    $('#bPat').onclick = showPatterns;
    $('#bPrintMap').onclick = () => { const r = P.makeRng(Date.now() >>> 0); let p = null; for (let i = 0; i < 20 && !p; i++) p = who === 'siwoo' ? P.generate({ stage: 1, slot: 4 }, r) : P.makePic(1, r); openPrint(p); };
    const fresh = Win.DECO.filter((d) => d.need <= k.stars && !k.seen.includes(d.id));
    if (fresh.length) { fresh.forEach((d) => { k.seen.push(d.id); k.deco.push(d.id); }); save(); sc.redo && sc.box && sc.redo(); Sound.play('win'); toast(`${fresh.map((d) => d.name).join(', ')} 장식이 창문에 생겼어요!`); }
    else say(nm + '의 종이방이에요. 무엇을 하고 놀까요?');
  }

  /* ================= 겨울 창문 ================= */
  function showWindow() {
    const k = me();
    screen('window', KIDS[who].name + '의 겨울 창문', `<div class="winscreen"><div class="winstage"><canvas id="wc"></canvas></div><div class="winside">
      <div class="row"><button class="btn" id="bNight"></button><button class="btn" id="bSaveW">사진 저장</button></div>
      <h3>작품 상자 <small>누르면 걸고, 다시 누르면 내려요. 걸린 작품은 끌어서 옮기고, 톡 누르면 크기가 바뀌어요.</small></h3><div class="tray" id="tray"></div>
      <h3>장식</h3><div class="decos" id="decos"></div></div></div>`);
    const cv = $('#wc'), sc = new Win.Scene(cv, k, { night: D.night }); cleanup.push(() => sc.stop()); cleanup.push(save);
    const nb = () => { $('#bNight').textContent = D.night ? '☀ 낮으로' : '🌙 밤으로'; }; nb();
    $('#bNight').onclick = () => { D.night = sc.night = !D.night; sc.redo(); nb(); save(); Sound.play('tap'); };
    $('#bSaveW').onclick = () => { const a = document.createElement('a'); a.download = '겨울창문.png'; a.href = cv.toDataURL('image/png'); a.click(); toast('사진을 저장했어요'); };
    const tray = () => {
      $('#tray').innerHTML = k.works.length ? '' : '<p>아직 작품이 없어요. 눈꽃 공방이나 퍼즐에서 만들어 봐요!</p>';
      k.works.slice().reverse().forEach((w) => {
        const b = document.createElement('button'), c = document.createElement('canvas'), s = Win.sprite(w); c.width = c.height = 120; c.getContext('2d').drawImage(s, 0, 0, 120, 120); b.className = 'wk' + (k.hung.some((h) => h.w === w.id) ? ' on' : ''); b.setAttribute('aria-label', w.name || '작품'); b.append(c); $('#tray').append(b);
        b.onclick = () => { if (k.hung.some((h) => h.w === w.id)) k.hung = k.hung.filter((h) => h.w !== w.id); else { Win.hang(k, w.id); Sound.play('star'); } save(); tray(); };
      });
    }; tray();
    const decos = () => { $('#decos').innerHTML = Win.DECO.map((d) => { const o = d.need <= k.stars; return `<button class="btn deco ${k.deco.includes(d.id) ? 'sel' : ''}" data-d="${d.id}" ${o ? '' : 'disabled'}>${o ? d.name : `${d.name} ★${d.need}`}</button>`; }).join(''); $('#decos').querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { const i = b.dataset.d; k.deco = k.deco.includes(i) ? k.deco.filter((q) => q !== i) : k.deco.concat([i]); if (!k.seen.includes(i)) k.seen.push(i); sc.redo(); save(); decos(); Sound.play('tap'); })); }; decos();
    let g = null;
    cv.addEventListener('pointerdown', (e) => { const p = sc.at(e), h = sc.hit(p); if (!h) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const q = sc.pos(h); g = { h, dx: q.x - p[0], dy: q.y - p[1], p, moved: false }; sc.drag = h; });
    cv.addEventListener('pointermove', (e) => { if (!g) return; const p = sc.at(e); if (Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) > 10) g.moved = true; if (g.moved) sc.move(g.h, [p[0] + g.dx, p[1] + g.dy]); });
    const up = () => { if (!g) return; if (!g.moved) { g.h.s = g.h.s < 0.95 ? 1 : g.h.s < 1.2 ? 1.35 : 0.75; Sound.play('tap'); } g = null; sc.drag = null; save(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  /* ================= 한 판 ================= */
  function buildRound(g) {
    const rng = P.makeRng(((Date.now() ^ (Math.random() * 1e9)) >>> 0) || 7), used = new Set(), out = [];
    for (let i = 0; i < g.n; i++) { let p = null; for (let k = 0; k < 10 && !p; k++) p = g.make(i, rng, used); if (!p) throw new Error('문제를 만들 수 없어요'); used.add(p.id); out.push(p); }
    return out;
  }
  function startRound(g) { nextQ({ g, list: buildRound(g), i: 0, stars: 0, right: 0 }); }
  function nextQ(s) { if (s.i >= s.list.length) return summary(s); if (s.g.id === 'make') showMake(s); else showQ(s); }
  const qTitle = (s) => `${s.g.name} ${s.i + 1}/${s.list.length}`;
  const dots = (s) => `<div class="dots">${s.list.map((_, i) => `<i class="${i < s.i ? 'd' : i === s.i ? 'n' : ''}"></i>`).join('')}</div>`;
  function summary(s) {
    const k = me(), next = PATS.find((p) => !k.owned.includes(p.id)); if (next) k.owned.push(next.id); save();
    screen('sum', '한 판 끝!', `<div class="summary"><h2>${s.right} / ${s.list.length} 문제 성공!</h2><p>이번 판에서 별 <b>★ ${s.stars}</b>개를 모았어요.</p>
      ${next ? `<div class="gift"><svg viewBox="0 0 4 4"><rect width="4" height="4" fill="url(#pat-${next.id})"/></svg><div><p>새 색종이를 받았어요</p><b>${next.name}</b><button class="btn" id="bUse">이 색종이로 접기</button></div></div>` : ''}
      <div class="row"><button class="btn primary" id="bAgain">한 판 더</button><button class="btn" id="bRoom">${KIDS[who].name}의 방으로</button></div></div>`);
    Sound.play('win'); say(`${s.list.length}문제 가운데 ${s.right}문제 성공! 정말 잘했어요.`);
    if (next) $('#bUse').onclick = () => { k.pat = next.id; save(); toast('색종이를 바꿨어요'); };
    $('#bAgain').onclick = () => startRound(s.g); $('#bRoom').onclick = room;
  }

  /* ================= 고르는 문제 (펼치기·그림·개수·거꾸로·잘못 접은 곳) ================= */
  const KO_DIR = { V: '세로로', H: '가로로' }, SHN = { circle: '동그라미', square: '네모', heart: '하트', rtri: '세모' };
  function qText(p) {
    const n = p.folds.length, easy = p.stage === 'easy';
    if (p.type === 'pic') return `종이를 반으로 접고, 반쪽 그림을 오렸어요. 펼치면 무엇이 될까요?`;
    if (p.type === 'picrev') return `펼쳤을 때 이 ${P.PICS[p.pic].name} 그림이 되려면, 접은 종이를 어떻게 오려야 할까요? (빨간 점선이 접힌 쪽이에요)`;
    if (p.type === 'count') return `종이를 ${n === 1 ? '한' : n === 2 ? '두' : '세'} 번 접고 구멍을 ${['', '한', '두', '세'][p.items.length]} 개 뚫었어요. 펼치면 구멍이 모두 몇 개일까요?`;
    if (p.type === 'wrong') return '점선처럼 자국이 나게 접으려고 했는데, 친구가 한 번을 잘못 접었어요. 몇 번째 접기가 틀렸을까요?';
    if (p.type === 'measure') return p.question;
    if (p.stage === 3) return '점선은 접었던 자국이에요. ' + p.question;
    if (easy) return `종이를 ${KO_DIR[p.folds[0].kind]} 반으로 접어요. 접은 종이에 ${SHN[p.items[0].name]}를 뚫어요. 펼치면 어떤 모양일까요?`;
    return '접은 종이에 구멍을 뚫었어요. 펼치면 어떤 모양일까요?';
  }
  function choiceHtml(p, c, st) {
    const N = p.N;
    if (p.type === 'picrev') return paperSvg(N, st.final, c.items, { fill: backFill(), creases: [{ pts: [[N / 2, 0], [N / 2, N]] }] });
    if (p.type === 'wrong') { const bs = P.computeStates(N, p.badFolds).steps[c.step]; return `<em>${c.step + 1}번째</em>${paperSvg(N, bs.before, [], { deco: foldDeco(bs), fill: c.step ? backFill() : null })}<span>${P.KIND_NAME[bs.kind]}</span>`; }
    if (p.type === 'count' || p.type === 'measure') return `<span class="big">${esc(c.label)}</span>`;
    if (p.stage === 3) return (p.qtype === 'shape' ? shapeIcon(c.shape) : '') + `<span>${esc(c.label)}</span>`;
    return paperSvg(N, null, c.items, { clip: true });
  }
  function showQ(sess) {
    const p = sess.list[sess.i], N = p.N, st = P.computeStates(N, p.folds), opened = p.type === 'wrong' || p.stage === 3, kind = p.type || (p.stage === 3 ? 'rev' : 'guess'), q = qText(p);
    const cls = kind === 'rev' ? 'txt' : kind === 'count' || kind === 'measure' ? 'num' : kind === 'wrong' ? 'steps n' + p.choices.length : 'n' + p.choices.length;
    screen('play', qTitle(sess), `<div class="play"><div class="pane"><div class="stagebox" id="sh"></div>${opened || kind === 'picrev' ? '' : `<div class="strip" id="strip">${stripHtml(N, st, p.items)}</div>`}</div>
      <div class="side" id="side">${dots(sess)}<div class="qtext">${kind === 'picrev' ? `<div class="goal">${paperSvg(N, null, P.unfold(p.items, st.steps.map((s) => s.line)), {})}</div>` : ''}<span>${esc(q)}</span></div><div id="msg"></div>
      <div class="choices ${cls}" id="ch">${p.choices.map((c, i) => `<button class="choice" data-i="${i}" aria-label="${esc(c.name || c.label || '보기 ' + (i + 1))}">${choiceHtml(p, c, st)}</button>`).join('')}</div>
      <div class="row small" id="tools">${opened ? '' : '<button class="btn" id="bReplay">다시 보기</button>'}${KIDS[who].read ? '<button class="btn" id="bSay">다시 듣기</button>' : ''}${opened ? '' : '<button class="btn" id="bPrint">인쇄 도안</button>'}</div></div></div>`);
    const S = mkStage($('#sh')), base = P.sq(N), lines = st.steps, all = P.unfold(p.items, lines.map((s) => s.line)), crease = P.creaseSegments(st);
    let tok = 0, tries = 0, done = false;
    async function intro() {
      const m = ++tok, ok = () => m === tok && !S.dead; S.paper(N, base, PAT());
      if (opened) { S.setItems(all, { creases: crease, creaseColor: '#4b3a6e' }); return; }
      if (!(await S.anim(350, () => {})) || !ok()) return;
      for (const s of lines) { if (!(await S.fold(s)) || !ok()) return; await S.anim(140, () => {}); if (!ok()) return; }
      if (kind !== 'picrev') await S.punchAll(p.items);
    }
    async function reveal() { // 답을 종이로 보여 준다
      const m = ++tok, ok = () => m === tok && !S.dead;
      S.jobs.clear(); S.clear(S.fx);
      if (opened) { S.paper(N, base, PAT()); for (const s of lines) { if (!(await S.fold(s, 750)) || !ok()) return; await S.anim(220, () => {}); if (!ok()) return; } if (p.items.length) { if (!(await S.punchAll(p.items)) || !ok()) return; } await S.anim(500, () => {}); if (!ok()) return; }
      else { S.paper(N, base, PAT()); S.setSeq(lines); if (kind === 'picrev') { if (!(await S.punchAll(p.items)) || !ok()) return; } else S.setItems(p.items); }
      if (!ok()) return; await S.openAll({ creases: crease, creaseColor: kind === 'pic' || kind === 'picrev' ? null : '#e0262f', rings: !!p.items.length && kind !== 'pic' && kind !== 'picrev' });
    }
    async function tryCut(c) { // 어떻게 오릴까: 고른 대로 오려서 펼쳐 보여 준다
      const m = ++tok, ok = () => m === tok && !S.dead; S.jobs.clear(); S.paper(N, base, PAT()); S.setSeq(lines);
      if (!(await S.punchAll(c.items)) || !ok()) return; if (!(await S.openAll({ creases: crease })) || !ok()) return; await S.anim(1500, () => {}); if (!ok()) return; S.paper(N, base, PAT()); S.setSeq(lines);
    }
    const explain = () => {
      if (kind === 'pic') return `${P.PICS[p.pic].name} 모양이에요! 접은 선 건너편에 똑같은 반쪽이 생겼어요.`;
      if (kind === 'picrev') return '접힌 쪽이 그림의 가운데가 돼요. 그래서 가운데를 접힌 쪽에 두고 반쪽만 오리면 돼요.';
      if (kind === 'count') return KIDS[who].read ? `모두 ${p.answer}개예요! 접힌 만큼 구멍이 함께 뚫렸어요.` : `${p.folds.length}번 접으면 ${Math.pow(2, p.folds.length)}겹이에요. ${p.items.length} × ${Math.pow(2, p.folds.length)} = ${p.answer}개!`;
      if (kind === 'wrong') return `${p.wrongAt + 1}번째는 "${P.KIND_NAME[p.folds[p.wrongAt].kind]}"으로 접었어야 해요. 바르게 접은 모습을 보세요.`;
      if (kind === 'measure') return p.explain;
      if (kind === 'rev') return p.qtype === 'order' ? `정답은 "${p.choices[p.correctIndex].label}". 접을 때마다 겹친 만큼 자국이 늘어나요.` : `다 접으면 ${p.finalShape.name}이 되고, 가장 뾰족한 각은 ${p.finalShape.angle}°예요.`;
      return p.stage === 'easy' ? '맞았어요! 짝꿍 모양이 건너편에 생겼죠?' : P.WHY.correct;
    };
    const hint = (c) => {
      if (c.why && p.stage !== 'easy') return c.why;
      if (kind === 'guess') return '접는 선 건너편을 거울처럼 비춰 봐요.';
      if (kind === 'count') return KIDS[who].read ? '한 번 접으면 두 겹이에요. 두 겹을 한꺼번에 뚫으면 몇 개가 될까요?' : '한 번 접을 때마다 겹이 2배가 돼요. 몇 겹인지 먼저 세어 봐요.';
      if (kind === 'wrong') return '첫 번째 접기부터 점선 위에 그 선이 있는지 하나씩 맞춰 봐요. 펼친 종이를 반으로 나누는 긴 선이 첫 번째 접기예요.';
      if (kind === 'measure') return p.qtype === 'frac' ? '반으로 한 번 접으면 넓이가 1/2이에요. 그걸 또 반으로 접으면?' : '먼저 몇 겹인지 세고, 구멍이 모두 몇 개 생기는지 생각해 봐요.';
      return p.qtype === 'order' ? '끝에서 끝까지 이어진 긴 점선이 첫 번째 접기예요.' : '점선으로 나뉜 가장 작은 조각을 찾아봐요. 그 조각이 다 접은 모양이에요.';
    };
    function msg(cl, head, text) { $('#msg').innerHTML = `<div class="why ${cl}"><b>${head}</b> ${esc(text)}</div>`; say(head.replace(/[!?]/g, '.') + ' ' + text); $('#side').scrollTop = 0; }
    function answer(i, b) {
      if (done || b.disabled) return; const c = p.choices[i], ok = i === p.correctIndex; tries++; if (tries === 1) record(p.tags, ok);
      if (!ok && tries === 1) { b.disabled = true; b.classList.add('wrong'); Sound.play('soft'); msg('hint', '한 번 더!', hint(c)); if (kind === 'picrev') tryCut(c); return; }
      done = true; view.querySelectorAll('.choice').forEach((x) => { x.disabled = true; x.classList.toggle('right', +x.dataset.i === p.correctIndex); if (x === b && !ok) x.classList.add('wrong'); });
      if (ok) { const n = tries === 1 ? 2 : 1; sess.right++; sess.stars += n; addStars(n); Sound.play('good'); if (p.items.length) addWork({ k: 'p', N, f: p.folds.map((f) => [f.kind, f.keep]), it: X.packItems(p.items), name: p.pic ? P.PICS[p.pic].name : '펼친 종이' }); }
      else Sound.play('soft');
      msg(ok ? 'good' : 'bad', ok ? (tries === 1 ? '정답이에요! ★★' : '정답이에요! ★') : '아쉬워요.', explain());
      $('#tools').innerHTML = `<button class="btn primary" id="bNext">${sess.i + 1 >= sess.list.length ? '결과 보기' : '다음 문제'}</button><button class="btn" id="bPrint">인쇄 도안</button>`; $('#bNext').onclick = () => { sess.i++; nextQ(sess); }; $('#bPrint').onclick = () => openPrint(p); reveal();
    }
    view.querySelectorAll('.choice').forEach((b) => (b.onclick = () => answer(+b.dataset.i, b)));
    if ($('#bReplay')) $('#bReplay').onclick = () => { S.jobs.clear(); intro(); }; if ($('#bSay')) $('#bSay').onclick = () => Sound.say(q); if ($('#bPrint')) $('#bPrint').onclick = () => openPrint(p);
    say(q); intro();
  }

  /* ================= 똑같이 만들기 ================= */
  const FOLDBTN = [{ kind: 'V', keep: 1 }, { kind: 'V', keep: -1 }, { kind: 'H', keep: 1 }, { kind: 'H', keep: -1 }, { kind: 'D1', keep: 1 }, { kind: 'D1', keep: -1 }, { kind: 'D2', keep: 1 }, { kind: 'D2', keep: -1 }];
  const TOOLS = [{ id: 'circle', t: '원' }, { id: 'square', t: '정사각형' }, { id: 'rtri', t: '삼각형' }, { id: 'heart', t: '하트' }, { id: 'corner', t: '모서리 자르기' }, { id: 'notch', t: '가장자리 V자' }];
  function showMake(sess) {
    const p = sess.list[sess.i], N = p.N, easy = !!sess.g.easy, target = P.unfold(p.items, P.computeStates(N, p.folds).steps.map((s) => s.line));
    const M = { folds: [], items: [], tool: 'circle', rot: 0, busy: false, done: false, tries: 0 }; let st = P.computeStates(N, []);
    const folds = easy ? FOLDBTN.slice(0, 4) : FOLDBTN, tools = easy ? TOOLS.slice(0, 4) : TOOLS;
    const q = easy ? '종이를 끌어서 접고, 톡 눌러서 구멍을 뚫어요. 그림과 똑같이 만들어 봐요!' : `이 모양을 똑같이 만들어 봐요! 적게 접을수록 별이 많아요. (최소 ${p.minFolds}번)`;
    screen('make', qTitle(sess), `<div class="play"><div class="pane"><div class="stagebox grab" id="sh"></div></div><div class="side" id="side"></div></div>`);
    const S = mkStage($('#sh')); S.paper(N, P.sq(N), PAT());
    const fi = (f) => { const s = P.computeStates(8, [f]).steps[0]; return paperSvg(8, null, [], { fill: '#fff', deco: foldDeco(s) }); };
    const tip = easy ? '종이 끝을 잡고 반대쪽으로 끌면 접혀요.' : '종이를 끌면 접히고, 누르면 뚫려요.';
    function side() {
      $('#side').innerHTML = `${dots(sess)}<div class="target">${paperSvg(N, null, target, { clip: true })}<span>${esc(q)}</span></div><div id="msg"></div>
        <div class="tools" id="tl"><h3>접기 <small>${tip}</small></h3>${folds.map((f, i) => `<button class="btn ic" data-f="${i}" aria-label="${P.KIND_NAME[f.kind]} ${i % 2 + 1}">${fi(f)}</button>`).join('')}
        <h3>뚫기와 자르기</h3>${tools.map((t) => `<button class="btn ic ${M.tool === t.id ? 'sel' : ''}" data-t="${t.id}" aria-label="${t.t}">${toolIcon(t.id, M.rot)}</button>`).join('')}<button class="btn ic" id="bRot" aria-label="모양 돌리기">⟳<small>돌리기</small></button><button class="btn ic" id="bUndo" aria-label="되돌리기">↩<small>되돌리기</small></button></div>
        <div class="row"><button class="btn good wide" id="bGo">펼쳐 보기</button></div>`;
    }
    side(); say(q);
    const nope = (t) => { const h = $('#sh'); h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); Sound.play('nope'); toast(t); };
    const kindOf = (dx, dy) => { const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), sx = Math.round(Math.cos(k * Math.PI / 4)), sy = Math.round(Math.sin(k * Math.PI / 4)); const f = sy === 0 ? { kind: 'V', keep: Math.sign(sx) } : sx === 0 ? { kind: 'H', keep: Math.sign(sy) } : sx * sy > 0 ? { kind: 'D2', keep: Math.sign(sx) } : { kind: 'D1', keep: Math.sign(sx) }; return Object.assign(f, { dir: [sx, sy] }); };
    function canFold(f) {
      if (M.items.length) { nope('구멍을 뚫은 뒤에는 접을 수 없어요. 되돌리기를 눌러요.'); return null; }
      if (M.folds.length >= 3) { nope('종이는 3번까지 접을 수 있어요.'); return null; }
      if (easy && f.kind[0] === 'D') { nope('이번에는 옆이나 위아래로 접어 봐요.'); return null; }
      const ns = P.computeStates(N, M.folds.concat([{ kind: f.kind, keep: f.keep }])); if (!ns) nope('그쪽으로는 딱 반으로 포개지지 않아요.'); return ns;
    }
    async function doFold(f, from) { const ns = canFold(f); if (!ns) return; M.busy = true; const ok = await S.fold(ns.steps[ns.steps.length - 1], 700, from); if (!ok) return; M.folds.push({ kind: f.kind, keep: f.keep }); st = ns; M.busy = false; }
    $('#side').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'bNext') { sess.i++; return nextQ(sess); }
      if (b.id === 'bRetry') { M.done = M.busy = false; M.folds = []; M.items = []; st = P.computeStates(N, []); S.paper(N, P.sq(N), PAT()); return side(); }
      if (M.busy || M.done) return;
      if (b.dataset.f != null) doFold(folds[+b.dataset.f]);
      else if (b.dataset.t || b.id === 'bRot') { if (b.dataset.t) M.tool = b.dataset.t; else M.rot = (M.rot + 1) % 4; Sound.play('tap'); $('#side').querySelectorAll('[data-t]').forEach((x) => { x.classList.toggle('sel', x.dataset.t === M.tool); x.innerHTML = toolIcon(x.dataset.t, M.rot); }); }
      else if (b.id === 'bUndo') { if (M.items.length) { M.items.pop(); S.setItems(M.items.slice()); } else if (M.folds.length) { M.folds.pop(); st = P.computeStates(N, M.folds); S.undoFold(); } Sound.play('tap'); }
      else if (b.id === 'bGo') check();
    };
    let g = null; const cv = $('#sh');
    cv.addEventListener('pointerdown', (e) => { if (M.busy || M.done) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } g = { p: S.pick(e) }; });
    cv.addEventListener('pointermove', (e) => {
      if (!g || g.dead) return; const q2 = S.pick(e), dx = q2[0] - g.p[0], dy = q2[1] - g.p[1], b = P.bbox(st.final);
      if (!g.f) { if (Math.hypot(dx, dy) < 0.8) return; const f = kindOf(dx, dy), ns = canFold(f); if (!ns) { g.dead = true; return; } g.f = f; g.len = Math.abs(f.dir[0]) * b.w + Math.abs(f.dir[1]) * b.h; g.step = ns.steps[ns.steps.length - 1]; g.b = S.begin(g.step); }
      g.t = Math.max(0, Math.min(0.97, (dx * g.f.dir[0] + dy * g.f.dir[1]) / (g.len * 0.95))); g.b.set(g.t);
    });
    const up = async (e) => { const h = g; g = null; if (!h || h.dead) return; if (!h.f) { if (e.type === 'pointerup') tap(h.p[0], h.p[1]); return; } if (h.t > 0.3) return doFold(h.f, h.t); M.busy = true; await S.anim(200, (t) => h.b.set(h.t * (1 - t))); if (!S.dead) { h.b.cancel(); M.busy = false; } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    async function tap(x, y) {
      const region = st.final, src = M.items.length; let it = null;
      if (M.tool === 'corner') { let bi = 0, bd = 1e9; region.forEach((v, i) => { const dd = Math.hypot(v[0] - x, v[1] - y); if (dd < bd) { bd = dd; bi = i; } }); it = P.cornerCut(region, bi, 2, src); }
      else if (M.tool === 'notch') { let be = 0, bd = 1e9, bt = 0; region.forEach((a, i) => { const b = region[(i + 1) % region.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let t = (x - a[0]) * ux + (y - a[1]) * uy; t = Math.max(0, Math.min(l, t)); const dd = Math.hypot(a[0] + ux * t - x, a[1] + uy * t - y); if (dd < bd) { bd = dd; be = i; bt = t; } }); it = P.notchCut(region, be, Math.round(bt), 2, 1, src); }
      else it = P.makeStamp(region, M.tool, Math.floor(x) + 0.5, Math.floor(y) + 0.5, 1, M.rot, src);
      if (!it) return nope('여기에는 만들 수 없어요. 종이 안쪽을 눌러 보세요.');
      M.busy = true; M.items.push(it); if (await S.punchAll([it])) M.busy = false;
    }
    async function check() {
      if (!M.items.length) return nope('먼저 구멍을 뚫거나 잘라 보세요.');
      M.busy = M.done = true; M.tries++; const mine = P.unfold(M.items, st.steps.map((s) => s.line)), ok = P.sameResult(mine, target, N); if (M.tries === 1) record(p.tags, ok);
      $('#tl').remove(); $('#bGo').disabled = true; if (!(await S.openAll({ creases: P.creaseSegments(st), creaseColor: '#e0262f', rings: true }))) return;
      const stars = ok ? (M.folds.length <= p.minFolds ? 3 : M.folds.length === p.minFolds + 1 ? 2 : 1) : 0, last = sess.i + 1 >= sess.list.length ? '결과 보기' : '다음 문제';
      if (ok) { sess.right++; sess.stars += stars; addStars(stars); Sound.play('good'); addWork({ k: 'p', N, f: M.folds.map((f) => [f.kind, f.keep]), it: X.packItems(M.items), name: '내가 만든 종이' }); } else Sound.play('soft');
      const t = ok ? (M.folds.length <= p.minFolds ? '가장 적게 접었어요! 대단해요.' : `${M.folds.length}번 접었어요. ${p.minFolds}번으로도 만들 수 있어요.`) : '구멍은 접는 선 건너편에 거울처럼 뒤집혀 생겨요. 다시 해 볼까요?';
      $('#side').innerHTML = `${dots(sess)}<div class="cmp"><figure class="${ok ? 'ok' : 'no'}">${paperSvg(N, null, mine, { clip: true })}<figcaption>내가 만든 것</figcaption></figure><figure class="ok">${paperSvg(N, null, target, { clip: true })}<figcaption>목표</figcaption></figure></div><div class="why ${ok ? 'good' : 'hint'}"><b>${ok ? '똑같아요! ' + starsText(stars) : '조금 달라요.'}</b> ${t}</div><div class="row">${ok ? '' : '<button class="btn primary" id="bRetry">다시 해 보기</button>'}<button class="btn ${ok ? 'primary' : ''}" id="bNext">${ok ? last : '넘어가기'}</button></div>`;
      say((ok ? '똑같아요. ' : '조금 달라요. ') + t);
    }
  }

  /* ================= 인쇄 도안 ================= */
  function openPrint(puz) {
    if (!puz) return;
    const N = puz.N, st = P.computeStates(N, puz.folds), segs = P.creaseSegments(st);
    const pad = 0.25, W = N + 2 * pad;
    let g = '';
    for (let i = 1; i < N; i++) g += `M${i} 0V${N}M0 ${i}H${N}`;
    let sv = `<svg class="psvg" viewBox="${-pad} ${-pad} ${W} ${W}" xmlns="http://www.w3.org/2000/svg"><rect width="${N}" height="${N}" fill="#fff" stroke="#000" stroke-width=".08"/><path d="${g}" stroke="#bbb" stroke-width=".03"/>`;
    st.steps.forEach((s) => { sv += `<path d="${pathOf(s.flap)}" fill="rgba(0,0,0,.07)"/>`; });
    st.steps.forEach((s, i) => {
      const sg = segs.find((q) => q.fold === i).pts, at = puz.pic ? 0.03 : 0.5, mx = sg[0][0] + (sg[1][0] - sg[0][0]) * at, my = sg[0][1] + (sg[1][1] - sg[0][1]) * at, fc = P.centroid(s.flap);
      sv += `<line x1="${sg[0][0]}" y1="${sg[0][1]}" x2="${sg[1][0]}" y2="${sg[1][1]}" stroke="#000" stroke-width=".11" stroke-dasharray=".4 .25"/>`;
      sv += `<circle cx="${mx}" cy="${my}" r=".42" fill="#fff" stroke="#000" stroke-width=".06"/><text x="${mx}" y="${my + 0.17}" font-size=".5" font-weight="700" text-anchor="middle">${i + 1}</text>`;
      sv += `<text x="${fc[0]}" y="${fc[1] + 0.15}" font-size=".42" text-anchor="middle" fill="#444">${flapDir(s)}</text>`;
    });
    puz.items.forEach((it) => { sv += `<path d="${pathOf(it.pts)}" fill="url(#hatch)" stroke="#000" stroke-width=".07"/>`; });
    sv += '</svg>';
    const all = P.unfold(puz.items, st.steps.map((s) => s.line));
    const order = puz.folds.map((f, i) => `${i + 1}) ${P.KIND_NAME[f.kind]} ${flapDir(st.steps[i])}`).join(' → ');
    $('#printSheet').innerHTML = `<h1>📄 종이 펼치기 — 실제 종이로 확인하기</h1>
      <div class="note">실제 종이로 접어 보고 맞는지 확인해 보세요! 정사각형 종이(15cm 정도)에 아래 그림을 따라 그리거나, 이 도안을 오려서 써도 좋아요.</div>
      <div><b>접는 순서:</b> ${esc(order)} <small>(점선=접는 선, 숫자=순서, 화살표=접어 덮는 방향)</small></div>
      <div class="big">${sv}</div>
      <div class="steps">${st.steps.map((s, i) => `<div>${paperSvg(N, s.before, [], { deco: foldDeco(s), fill: '#fff' })}${i + 1}번 접기</div>`).join('')}<div>${paperSvg(N, st.final, puz.items, { fill: '#fff' })}다 접은 모양</div></div>
      <div class="note">① 점선을 따라 순서대로 접어요. ② 빗금 친 모양(✂)을 접힌 채로 뚫거나 오려요. ③ 펼쳐서 화면의 정답과 같은지 비교해요.</div>
      <div class="ans">${paperSvg(N, null, all, { clip: true, fill: '#fff' })}정답(거꾸로 놓았어요)</div>`;
    $('#printWrap').hidden = false;
  }
  $('#btnClosePrint').onclick = () => { $('#printWrap').hidden = true; };
  $('#btnDoPrint').onclick = () => window.print();

  /* ================= 내 색종이 / 어른 설정 ================= */
  function showPatterns(after) {
    const k = me(), done = typeof after === 'function' ? after : null;
    const m = modal(`<h2>내 색종이</h2><p>한 판을 끝낼 때마다 새 색종이를 받아요. 눌러서 바꿔요.</p><div class="pgrid">${PATS.map((p) => { const own = k.owned.includes(p.id); return `<button class="pbtn ${own ? '' : 'lock'} ${k.pat === p.id ? 'sel' : ''}" data-p="${p.id}" ${own ? '' : 'disabled'}><svg viewBox="0 0 4 2"><rect width="4" height="2" fill="url(#pat-${p.id})"/></svg>${own ? p.name : '🔒'}</button>`; }).join('')}</div><div class="row"><button class="btn primary" id="mClose">닫기</button></div>`);
    m.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { k.pat = b.dataset.p; save(); Sound.play('tap'); showPatterns(done); if (done) done(); })); $('#mClose').onclick = () => { closeModal(); if (!done) room(); };
  }
  function showAdmin() {
    const table = (id) => { const s = D.kids[id].stats, rows = Object.keys(TAGNAME).filter((t) => s[t] && s[t].total); return `<h3>${KIDS[id].name} ★ ${D.kids[id].stars}</h3>` + (rows.length ? `<table class="st"><tr><th>유형</th><th>한 번에 맞힘</th><th>정답률</th></tr>${rows.map((t) => `<tr><td>${TAGNAME[t]}</td><td>${s[t].ok}/${s[t].total}</td><td>${Math.round((s[t].ok / s[t].total) * 100)}%</td></tr>`).join('')}</table>` : '<p>아직 푼 문제가 없어요.</p>'); };
    modal(`<h2>어른 설정</h2><p>자주 틀린 유형은 다음 판에 더 자주 나와요.</p>${Object.keys(KIDS).map(table).join('')}
      <div class="row"><button class="btn" id="aExp">기록 내보내기</button><label class="btn">기록 불러오기<input type="file" id="aImp" accept="application/json,.json" hidden></label><button class="btn danger" id="aReset">새 기록 지우기</button><button class="btn primary" id="aClose">닫기</button></div>`);
    $('#aClose').onclick = () => { closeModal(); home(); };
    $('#aExp').onclick = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(Object.assign({ old: readKey(KEY1) }, D), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = 'paper-unfold-record.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    $('#aImp').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const o = JSON.parse(rd.result), v1 = isObj(o) && isObj(o.stars) ? o : isObj(o) ? o.old : null; if (!isObj(o) || !(isObj(o.kids) || isObj(o.stars))) throw new Error('형식'); if (isObj(v1)) { localStorage.setItem(KEY1, JSON.stringify(v1)); OLD = oldRecord(v1); } D = normalize(isObj(o.kids) ? o : D, OLD); Sound.on = D.sound; save(); toast('기록을 불러왔어요'); closeModal(); home(); } catch (x) { toast('올바른 기록 파일이 아니에요'); } }; rd.readAsText(f);
    };
    let armed = false; $('#aReset').onclick = (e) => { if (!armed) { armed = true; e.target.textContent = '정말 지울까요? 한 번 더'; return; } D = normalize(null, OLD); save(); toast('아이별 기록을 지웠어요'); closeModal(); home(); };
  }

  window.App = { $, view, screen, mkStage, toast, say, me, save, addWork, addStars, room, showWindow, showPatterns, paperSvg, esc, KIDS, get who() { return who; }, set who(v) { who = v; }, get D() { return D; }, startRound, GAMES, showQ, showMake, openPrint };
  window.addEventListener('load', () => X.loadPatterns().then(home));
})();
