/* app.js — 화면/애니메이션/기록. 계산은 puzzle.js 에서 한다. */
(function () {
  'use strict';
  const P = Puzzle;
  const $ = (s, r) => (r || document).querySelector(s);
  const view = $('#view');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let RUN = 0; // 장면 번호: 바뀌면 진행 중이던 애니메이션은 멈춘다

  /* ================= 저장 ================= */
  const KEY = 'paperUnfold.v1';
  const DEF = { stars: { '1': 0, '2': 0, '3': 0, easy: 0 }, stats: {}, owned: ['dots'], pat: 'dots', unlockAll: false, rounds: { '1': 0, '2': 0, '3': 0, easy: 0 } };
  function load() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 무시 */ }
    return normalize(o);
  }
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    return {
      stars: Object.assign({}, DEF.stars, o.stars), stats: o.stats && typeof o.stats === 'object' ? o.stats : {},
      owned: Array.isArray(o.owned) && o.owned.length ? o.owned : ['dots'], pat: o.pat || 'dots', unlockAll: !!o.unlockAll,
      rounds: Object.assign({}, DEF.rounds, o.rounds)
    };
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가 */ } };
  const TAGNAME = { f1: '1번 접기', f2: '2번 접기', f3: '3번 접기', diag: '대각선 접기', dir: '방향 있는 모양', sym: '대칭 모양', cut: '모서리·가장자리 자르기' };
  function record(tags, ok) {
    tags.forEach((t) => { const r = S.stats[t] || (S.stats[t] = { ok: 0, total: 0 }); r.total++; if (ok) r.ok++; });
    save();
  }
  function weightFn(tag) { const r = S.stats[tag]; if (!r || !r.total) return 1.3; return 1 + 2 * ((r.total - r.ok) / r.total); }
  const unlocked = (st) => st === 1 || st === 'easy' || S.unlockAll || (st === 2 && S.stars[1] >= 20) || (st === 3 && S.stars[2] >= 20);
  const totalStars = () => S.stars[1] + S.stars[2] + S.stars[3] + S.stars.easy;

  /* ================= 색종이 무늬 ================= */
  const PATS = [
    { id: 'dots', name: '분홍 물방울', bg: '#ffd6e0', fg: '#ff7aa2', t: 'dots' }, { id: 'stripes', name: '하늘 줄무늬', bg: '#d4ecff', fg: '#5aa9f0', t: 'stripes' },
    { id: 'check', name: '노랑 체크', bg: '#fff3b8', fg: '#f2c230', t: 'check' }, { id: 'wave', name: '민트 물결', bg: '#d3f5e6', fg: '#3cc09a', t: 'wave' },
    { id: 'star', name: '보라 별', bg: '#e5dcff', fg: '#8a6cf0', t: 'star' }, { id: 'diamond', name: '주황 마름모', bg: '#ffe3c7', fg: '#f58a3a', t: 'diamond' },
    { id: 'tri', name: '연두 세모', bg: '#e6f6c7', fg: '#8cc63f', t: 'tri' }, { id: 'heart', name: '빨강 하트', bg: '#ffd9d9', fg: '#ee4b5a', t: 'heart' },
    { id: 'grid', name: '파랑 격자', bg: '#e2ecff', fg: '#4a73e8', t: 'grid' }, { id: 'rainbow', name: '무지개 줄', bg: '#ffffff', fg: '', t: 'rainbow' },
    { id: 'flower', name: '벚꽃', bg: '#fff0f5', fg: '#f48fb1', t: 'flower' }, { id: 'gold', name: '황금 별', bg: '#fff4cf', fg: '#e0a800', t: 'gold' }
  ];
  function patInner(p) {
    const f = p.fg;
    switch (p.t) {
      case 'dots': return `<circle cx="1" cy="1" r=".34" fill="${f}"/><circle cx="0" cy="0" r=".18" fill="${f}"/><circle cx="2" cy="0" r=".18" fill="${f}"/><circle cx="0" cy="2" r=".18" fill="${f}"/><circle cx="2" cy="2" r=".18" fill="${f}"/>`;
      case 'stripes': return `<rect y="0" width="2" height=".9" fill="${f}" opacity=".55"/>`;
      case 'check': return `<rect width="1" height="1" fill="${f}" opacity=".7"/><rect x="1" y="1" width="1" height="1" fill="${f}" opacity=".7"/>`;
      case 'wave': return `<path d="M0 1 Q.5 .45 1 1 T2 1" stroke="${f}" stroke-width=".2" fill="none"/>`;
      case 'star': case 'gold': return `<polygon points="1,.4 1.14,.82 1.58,.82 1.22,1.08 1.36,1.52 1,1.26 .64,1.52 .78,1.08 .42,.82 .86,.82" fill="${f}"/>`;
      case 'diamond': return `<polygon points="1,.3 1.7,1 1,1.7 .3,1" fill="${f}" opacity=".7"/>`;
      case 'tri': return `<polygon points="1,.35 1.6,1.5 .4,1.5" fill="${f}" opacity=".75"/>`;
      case 'heart': return `<circle cx=".8" cy=".85" r=".25" fill="${f}"/><circle cx="1.2" cy=".85" r=".25" fill="${f}"/><polygon points=".57,1 1.43,1 1,1.62" fill="${f}"/>`;
      case 'grid': return `<path d="M0 0H2M0 0V2" stroke="${f}" stroke-width=".09" fill="none"/>`;
      case 'rainbow': return ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => `<rect y="${(i / 3).toFixed(3)}" width="2" height=".334" fill="${c}"/>`).join('');
      case 'flower': return [0, 1, 2, 3, 4].map((k) => `<circle cx="${(1 + 0.3 * Math.cos(k * 1.2566)).toFixed(3)}" cy="${(1 + 0.3 * Math.sin(k * 1.2566)).toFixed(3)}" r=".2" fill="${f}"/>`).join('') + '<circle cx="1" cy="1" r=".1" fill="#fff"/>';
    }
    return '';
  }
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    PATS.map((p) => `<pattern id="pat-${p.id}" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="${p.bg}"/>${patInner(p)}</pattern>`).join('') +
    '<pattern id="hatch" width=".3" height=".3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".3" height=".3" fill="#fff"/><line x1="0" y1="0" x2="0" y2=".3" stroke="#000" stroke-width=".09"/></pattern></defs></svg>');

  /* ================= SVG 그리기 ================= */
  const GROUP = ['#e63946', '#1d9bd1', '#f59f00', '#7b4fd8', '#2a9d6f', '#e76f9a'];
  const HOLE = '#2a2140', BACK = '#fbf4e6';
  let uid = 0;
  const pathOf = (pts) => 'M' + pts.map((p) => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L') + 'Z';
  /** o: fill, grid, colors, creases, creaseColor, clip, deco, pop */
  function paperSvg(N, region, items, o) {
    o = o || {};
    const id = 'u' + (uid++), pad = 0.25, W = N + pad * 2, reg = pathOf(region || P.sq(N));
    let s = `<svg class="psvg" viewBox="${-pad} ${-pad} ${W} ${W}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${id}r"><path d="${reg}"/></clipPath><clipPath id="${id}q"><rect width="${N}" height="${N}"/></clipPath></defs>`;
    s += `<path d="${reg}" fill="${o.fill || 'url(#pat-' + S.pat + ')'}" stroke="#7a6a95" stroke-width=".08" stroke-linejoin="round"/>`;
    if (o.grid) {
      let g = '';
      for (let i = 1; i < N; i++) g += `M${i} 0V${N}M0 ${i}H${N}`;
      s += `<path d="${g}" stroke="#fff" stroke-opacity=".55" stroke-width=".04" fill="none" clip-path="url(#${id}r)"/>`;
    }
    const wrap = o.clip ? ` clip-path="url(#${id}q)"` : '';
    s += `<g${wrap}>`;
    (items || []).forEach((it, k) => {
      const c = o.colors ? GROUP[(it.src || 0) % GROUP.length] : HOLE;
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
  const NUM = ['①', '②', '③', '④'];
  function stripHtml(N, st, items) {
    let h = `<div class="th">${paperSvg(N, st.regions[0], [], {})}<div>처음</div></div>`;
    st.steps.forEach((s, i) => {
      h += `<div class="th">${paperSvg(N, s.before, [], { deco: foldDeco(s) })}<div><b>${i + 1}</b> ${P.KIND_NAME[s.kind]} ${flapDir(s)}</div></div>`;
    });
    if (items) h += `<div class="th">${paperSvg(N, st.final, items, {})}<div>✂ 뚫기</div></div>`;
    return h;
  }

  /* ================= 3D 종이 무대 ================= */
  function mkStage(host, N, interactive) {
    host.innerHTML = '<div class="stage"><div class="tilt"><div class="lyr base"></div><div class="slot"></div><div class="lyr hit"' + (interactive ? '' : ' style="pointer-events:none"') + '></div></div></div>';
    const el = { base: $('.base', host), slot: $('.slot', host), hit: $('.hit', host), stage: $('.stage', host) };
    return {
      N, el,
      draw(region, items, o) { el.base.innerHTML = paperSvg(N, region, items, o); },
      clearFlap() { el.slot.innerHTML = ''; }
    };
  }
  /** 접히는 날개(flap) 한 번 돌리기. 앞면/뒷면 두 장을 겹쳐 CSS 3D로 rotate3d(접는 선 축). */
  async function flapAnim(stage, step, flapItems, o, from, to, ms, my) {
    const N = stage.N, L = step.line, c = P.centroid(step.flap), d = P.side(L, c);
    let u = [-L.n[1], L.n[0]];
    const w = [d * L.n[0], d * L.n[1]];
    if (u[0] * w[1] - u[1] * w[0] < 0) u = [-u[0], -u[1]]; // 날개가 화면 쪽으로 들리도록 축 방향 고르기
    const p0 = [c[0] - d * L.n[0], c[1] - d * L.n[1]], pad = 0.25, W = N + 0.5;
    const ox = (((p0[0] + pad) / W) * 100).toFixed(3) + '%', oy = (((p0[1] + pad) / W) * 100).toFixed(3) + '%';
    const fo = Object.assign({ grid: true }, o), front = paperSvg(N, step.flap, flapItems, fo), back = paperSvg(N, step.flap, flapItems, Object.assign({}, fo, { fill: BACK }));
    stage.el.slot.innerHTML = `<div class="flap" style="--o:${ox} ${oy}"><div class="face">${front}</div><div class="face" style="transform:rotate3d(${u[0].toFixed(5)},${u[1].toFixed(5)},0,180deg)">${back}</div></div>`;
    const fl = stage.el.slot.firstChild, tf = (a) => `translateZ(2px) rotate3d(${u[0].toFixed(5)},${u[1].toFixed(5)},0,${a}deg)`;
    fl.style.transformOrigin = `${ox} ${oy}`;
    const an = fl.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    try { await an.finished; } catch (e) { /* 취소됨 */ }
    return my === RUN;
  }
  /** 접는 장면(앞으로) */
  async function playFolds(stage, st, items, my, ms) {
    ms = ms || 700;
    stage.clearFlap(); stage.draw(st.regions[0], [], { grid: true });
    await sleep(450); if (my !== RUN) return false;
    for (const s of st.steps) {
      stage.draw(s.kept, [], { grid: true });
      if (!(await flapAnim(stage, s, [], {}, 0, 180, ms, my))) return false;
      stage.clearFlap(); stage.draw(s.kept, [], { grid: true });
      await sleep(260); if (my !== RUN) return false;
    }
    if (items) stage.draw(st.final, items, { grid: true, pop: true });
    return true;
  }
  /** 펼치는 장면(거꾸로): 접는 선은 빨간 점선, 짝 구멍은 같은 색 */
  async function unfoldAll(stage, st, items, my, ms) {
    ms = ms || 900;
    const n = st.steps.length, stages = P.unfoldStages(items, st.steps.map((s) => s.line));
    stage.clearFlap(); stage.draw(st.regions[n], stages[n], { colors: true, grid: true });
    await sleep(600); if (my !== RUN) return false;
    for (let k = n - 1; k >= 0; k--) {
      const s = st.steps[k], hinge = P.creaseSegments(st, k).filter((c) => c.fold === k).slice(0, 1);
      stage.draw(st.regions[k + 1], stages[k + 1], { colors: true, grid: true, creases: P.creaseSegments(st, k + 1).concat(hinge) });
      if (!(await flapAnim(stage, s, stages[k].slice(stages[k + 1].length), { colors: true }, 180, 0, ms, my))) return false;
      stage.clearFlap(); stage.draw(st.regions[k], stages[k], { colors: true, grid: true, creases: P.creaseSegments(st, k) });
      await sleep(500); if (my !== RUN) return false;
    }
    return true;
  }

  /* ================= 공통 UI ================= */
  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }
  function setTop(title) { $('#title').textContent = title; $('#topInfo').textContent = '★ ' + totalStars(); }
  function speak(text) {
    try { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.1; speechSynthesis.speak(u); } catch (e) { /* 음성 없음 */ }
  }
  function modal(html) { const m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.hidden = false; m.onclick = (e) => { if (e.target === m) m.hidden = true; }; return m; }
  const closeModal = () => { $('#modal').hidden = true; };
  $('#btnHome').onclick = () => { try { speechSynthesis.cancel(); } catch (e) { /* */ } showMap(); };
  const starsText = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

  /* ================= 지도 ================= */
  function showMap() {
    RUN++;
    setTop('종이 펼치기 퍼즐');
    const bar = (v) => `<div class="bar"><i style="width:${Math.min(100, (v / 20) * 100)}%"></i></div>`;
    const lockTxt = (st, need) => `<p>🔒 ${need}단계 별 20개를 모으면 열려요 (${S.stars[need]}/20)</p>`;
    view.innerHTML = `<div class="map">
      <div class="hero"><h2>📄 종이를 접고, 뚫고, 펼쳐요!</h2><p>펼치면 어떤 모양일까? 접는 선(대칭축)을 찾아보세요.</p></div>
      <div class="mapPath">
        <div class="node"><h2>1단계 · 펼친 모양 맞히기</h2><p>★ ${S.stars[1]} / 20 ${S.stars[1] >= 20 ? '✅' : ''}</p>${bar(S.stars[1])}
          <div class="chips"><button class="chip" data-s1="0">1-1<small>1번 접기<br>원·네모</small></button><button class="chip" data-s1="3">1-2<small>2번 접기<br>뒤집힘</small></button><button class="chip" data-s1="7">1-3<small>대각선·자르기</small></button></div>
          <button class="btn primary" data-go="1">1단계 시작 (10문제)</button></div>
        <div class="arrow">➜</div>
        <div class="node ${unlocked(2) ? '' : 'locked'}"><h2>2단계 · 똑같이 만들기</h2>${unlocked(2) ? `<p>★ ${S.stars[2]} / 20 ${S.stars[2] >= 20 ? '✅' : ''}</p>${bar(S.stars[2])}` : lockTxt(2, 1)}
          <button class="btn primary" data-go="2" ${unlocked(2) ? '' : 'disabled'}>2단계 시작</button></div>
        <div class="arrow">➜</div>
        <div class="node ${unlocked(3) ? '' : 'locked'}"><h2>3단계 · 거꾸로 생각하기</h2>${unlocked(3) ? `<p>★ ${S.stars[3]} / 20 ${S.stars[3] >= 20 ? '✅' : ''}</p>${bar(S.stars[3])}` : lockTxt(3, 2)}
          <button class="btn primary" data-go="3" ${unlocked(3) ? '' : 'disabled'}>3단계 시작</button></div>
      </div>
      <div class="row">
        <button class="btn good" data-go="easy">🧒 쉬운 놀이 (★ ${S.stars.easy})</button>
        <button class="btn" id="bPrintMap">🖨 인쇄 도안</button>
        <button class="btn" id="bPat">🎨 내 색종이 (${S.owned.length}/${PATS.length})</button>
        <button class="btn" id="bAdmin" aria-label="어른 설정(길게 눌러요)">⚙ 어른 설정</button>
      </div></div>`;
    view.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => startRound(b.dataset.go === 'easy' ? 'easy' : +b.dataset.go)));
    view.querySelectorAll('[data-s1]').forEach((b) => (b.onclick = () => startRound(1, { slot: +b.dataset.s1 })));
    $('#bPat').onclick = showPatterns;
    $('#bPrintMap').onclick = () => { const r = P.makeRng(Date.now() >>> 0); let p = null; for (let i = 0; i < 20 && !p; i++) p = P.generate({ stage: 1, slot: 4 }, r); openPrint(p); };
    const ba = $('#bAdmin'); let tm = 0;
    const cancel = () => clearTimeout(tm);
    ba.addEventListener('pointerdown', () => { tm = setTimeout(showAdmin, 900); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => ba.addEventListener(ev, cancel));
    ba.addEventListener('click', () => toast('어른 설정은 버튼을 길게 눌러서 열어요'));
    ba.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ================= 라운드 ================= */
  function buildRound(stage, opt) {
    const rng = P.makeRng(((Date.now() ^ (Math.random() * 1e9)) >>> 0) || 7), used = new Set(), out = [], cnt = stage === 'easy' ? 5 : 10;
    for (let i = 0; i < cnt; i++) {
      const slot = opt && opt.slot != null ? opt.slot : stage === 'easy' ? 0 : i;
      let p = null;
      for (let k = 0; k < 10 && !p; k++) p = P.generate({ stage, slot }, rng, weightFn, used);
      if (!p) throw new Error('문제를 만들 수 없어요');
      used.add(p.id); out.push(p);
    }
    return out;
  }
  function startRound(stage, opt) {
    const sess = { stage, list: buildRound(stage, opt), i: 0, stars: 0, right: 0 };
    nextQ(sess);
  }
  function nextQ(sess) {
    if (sess.i >= sess.list.length) return summary(sess);
    if (sess.stage === 1 || sess.stage === 'easy') showQ1(sess);
    else if (sess.stage === 2) showQ2(sess);
    else showQ3(sess);
  }
  function qTitle(sess) {
    const p = sess.list[sess.i], nm = sess.stage === 'easy' ? '쉬운 놀이' : sess.stage + '단계';
    const sub = sess.stage === 1 ? ' ' + P.STAGE1_SLOTS[p.slot] : '';
    setTop(`${nm}${sub} · ${sess.i + 1}/${sess.list.length}`);
  }
  function addStars(sess, n) { sess.stars += n; S.stars[sess.stage] += n; save(); $('#topInfo').textContent = '★ ' + totalStars(); }
  function summary(sess) {
    RUN++;
    S.rounds[sess.stage]++;
    let reward = null;
    const next = PATS.find((p) => !S.owned.includes(p.id));
    if (next) { S.owned.push(next.id); reward = next; }
    save();
    setTop('한 판 끝!');
    const newly = (sess.stage === 1 && S.stars[1] >= 20 && S.stars[1] - sess.stars < 20) ? '🎉 2단계가 열렸어요!' : (sess.stage === 2 && S.stars[2] >= 20 && S.stars[2] - sess.stars < 20) ? '🎉 3단계가 열렸어요!' : '';
    view.innerHTML = `<div class="map"><div class="hero"><h2>🎊 ${sess.right} / ${sess.list.length} 문제 성공!</h2><p>이번 판에서 ★ ${sess.stars}개를 모았어요. (전체 ★ ${totalStars()})</p><p><b>${newly}</b></p></div>
      ${reward ? `<div class="node" style="align-self:center;align-items:center"><h2>새 색종이 무늬를 받았어요!</h2><svg viewBox="0 0 4 4" width="140" height="140" style="border-radius:12px;border:3px solid var(--line)"><rect width="4" height="4" fill="url(#pat-${reward.id})"/></svg><p><b>${reward.name}</b></p><button class="btn" id="bUse">이 무늬로 접기</button></div>` : ''}
      <div class="row"><button class="btn primary" id="bAgain">한 판 더</button><button class="btn" id="bMap">지도로</button></div></div>`;
    if (reward) $('#bUse').onclick = () => { S.pat = reward.id; save(); toast('색종이를 바꿨어요'); };
    $('#bAgain').onclick = () => startRound(sess.stage);
    $('#bMap').onclick = showMap;
  }

  /* ================= 1단계 / 쉬운 놀이 ================= */
  const KO_DIR = { V: '세로로', H: '가로로' };
  function easyScript(p) {
    const st = p.folds[0];
    return `종이를 ${KO_DIR[st.kind]} 반으로 접어요. 그리고 접은 종이에 ${p.items[0].name === 'circle' ? '동그라미' : p.items[0].name === 'square' ? '네모' : p.items[0].name === 'heart' ? '하트' : '세모'}를 뚫어요. 펼치면 어떤 모양일까요? 그림을 눌러 보세요.`;
  }
  function showQ1(sess) {
    const my = ++RUN, puz = sess.list[sess.i], easy = sess.stage === 'easy', N = puz.N, st = P.computeStates(N, puz.folds);
    qTitle(sess);
    view.innerHTML = `<div class="play"><div class="pane"><div id="sh"></div><div class="strip" id="strip"></div>
      <div class="row"><button class="btn" id="bReplay">▶ 다시 보기</button><button class="btn" id="bPrint">🖨 인쇄 도안</button>${easy ? '<button class="btn" id="bSay">🔊 다시 듣기</button>' : ''}</div></div>
      <div class="pane side" id="side"></div></div>`;
    const stage = mkStage($('#sh'), N);
    $('#strip').innerHTML = stripHtml(N, st, puz.items);
    const q = easy ? easyScript(puz) : '종이를 접어서 구멍을 뚫었어요. 펼치면 어떤 모양일까요?';
    $('#side').innerHTML = `<div class="qtext">${easy ? '🔊 ' : ''}${q}</div><div class="choices ${easy ? 'three' : ''}" id="ch">${puz.choices.map((c, i) => `<button class="choice" data-i="${i}" aria-label="보기 ${i + 1}">${paperSvg(N, null, c.items, { clip: true, fill: 'url(#pat-' + S.pat + ')' })}</button>`).join('')}</div>`;
    let answered = false;
    const play = () => { const m = ++RUN; return playFolds(stage, st, puz.items, m, 700); };
    $('#bReplay').onclick = () => { if (!answered) play(); else { const m = ++RUN; playFolds(stage, st, puz.items, m, 700); } };
    $('#bPrint').onclick = () => openPrint(puz);
    if (easy) { $('#bSay').onclick = () => speak(q); speak(q); }
    play();
    view.querySelectorAll('.choice').forEach((b) => (b.onclick = () => answer(+b.dataset.i)));
    async function answer(i) {
      if (answered) return; answered = true;
      const m = ++RUN, ok = i === puz.correctIndex, ch = puz.choices[i], right = puz.choices[puz.correctIndex];
      record(puz.tags, ok);
      if (ok) { sess.right++; addStars(sess, easy ? 1 : 2); }
      view.querySelectorAll('.choice').forEach((b) => { b.disabled = true; if (+b.dataset.i === puz.correctIndex) b.classList.add('right'); else if (+b.dataset.i === i) b.classList.add('wrong'); });
      const crease = P.creaseSegments(st);
      const fig = (items, cap, cls, colors) => `<figure class="${cls}">${paperSvg(N, null, items, { clip: true, colors, creases: colors ? crease : [] })}<figcaption>${cap}</figcaption></figure>`;
      const msg = ok ? (easy ? '맞았어요! 짝꿍 모양이 건너편에 생겼죠?' : P.WHY.correct) : (easy ? '아깝다! 접는 선 건너편을 다시 봐요.' : ch.why);
      $('#side').innerHTML = `<div class="banner ${ok ? 'good-t' : 'bad-t'}">${ok ? '🎉 정답이에요!' : '🤔 아쉬워요'}</div>
        <div class="cmp ${ok ? 'one' : ''}">${ok ? '' : fig(ch.items, '내가 고른 것', 'no', false)}${fig(right.items, '정답 (빨간 점선=접는 선)', 'ok', true)}</div>
        <div class="why">${esc(msg)}${ok ? '' : '<br>' + esc(P.WHY.correct)}</div>
        <div class="row"><button class="btn primary" id="bNext">${sess.i + 1 >= sess.list.length ? '결과 보기' : '다음 문제 ➜'}</button></div>`;
      $('#bNext').onclick = () => { sess.i++; nextQ(sess); };
      if (easy) speak(msg);
      await unfoldAll(stage, st, puz.items, m, 900);
    }
  }

  /* ================= 2단계: 똑같이 만들기 ================= */
  const FOLDBTN = [
    { kind: 'V', keep: 1, a: '세로 반', g: '→' }, { kind: 'V', keep: -1, a: '세로 반', g: '←' }, { kind: 'H', keep: 1, a: '가로 반', g: '↓' }, { kind: 'H', keep: -1, a: '가로 반', g: '↑' },
    { kind: 'D1', keep: 1, a: '대각선 ↘', g: '↗' }, { kind: 'D1', keep: -1, a: '대각선 ↘', g: '↙' }, { kind: 'D2', keep: 1, a: '대각선 ↙', g: '↘' }, { kind: 'D2', keep: -1, a: '대각선 ↙', g: '↖' }
  ];
  const TOOLS = [{ id: 'circle', t: '원' }, { id: 'square', t: '정사각형' }, { id: 'rtri', t: '삼각형' }, { id: 'heart', t: '하트' }, { id: 'corner', t: '모서리 자르기' }, { id: 'notch', t: '가장자리 V자' }];
  function toolIcon(id, rot) {
    if (id === 'corner') return '<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><rect x="-.5" y="-.5" width="1" height="1" fill="#fff" stroke="#7a6a95" stroke-width=".06"/><path d="M-.5 -.5L.1 -.5L-.5 .1Z" fill="#2a2140"/></svg>';
    if (id === 'notch') return '<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><rect x="-.5" y="-.5" width="1" height="1" fill="#fff" stroke="#7a6a95" stroke-width=".06"/><path d="M-.3 -.5L.3 -.5L0 -.05Z" fill="#2a2140"/></svg>';
    return `<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><path d="${pathOf(P.shapePoly(id, 0, 0, 0.9, rot))}" fill="#2a2140"/></svg>`;
  }
  function showQ2(sess) {
    const my = ++RUN, puz = sess.list[sess.i], N = puz.N;
    qTitle(sess);
    const targetItems = P.unfold(puz.items, P.computeStates(N, puz.folds).steps.map((s) => s.line));
    const M = { folds: [], items: [], tool: 'circle', rot: 0, busy: false, done: false, tries: 0 };
    let st = P.computeStates(N, []);
    view.innerHTML = `<div class="play"><div class="pane"><div id="sh"></div><div class="strip" id="strip"></div>
      <div class="row"><button class="btn" id="bPrint">🖨 인쇄 도안</button></div></div>
      <div class="pane side" id="side"></div></div>`;
    const stage = mkStage($('#sh'), N, true);
    const sideHtml = () => `<div class="target"><div>${paperSvg(N, null, targetItems, { clip: true })}</div><div class="qtext" style="border:0;background:none;padding:0">이 모양을 똑같이 만들어 봐요!<br><small>접는 횟수가 적을수록 별이 많아요. (최소 ${puz.minFolds}번)<br>종이 가장자리를 끌어서 접을 수도 있어요.</small></div></div>
      <div class="tools"><h3>① 접는 선과 쪽 고르기</h3>${FOLDBTN.map((b, i) => `<button class="btn" data-f="${i}">${b.a}<br>${b.g}</button>`).join('')}
      <h3>② 구멍 도장 · 자르기 (접힌 종이를 눌러요)</h3>${TOOLS.map((t) => `<button class="btn ${M.tool === t.id ? 'sel' : ''}" data-t="${t.id}">${toolIcon(t.id, M.rot)}${t.t.length > 4 ? '<small>' + t.t + '</small>' : t.t}</button>`).join('')}
      <button class="btn" id="bRot">⟳ 돌리기</button><button class="btn" id="bUndo">↩ 되돌리기</button><button class="btn good" id="bGo" style="grid-column:span 2">🔍 펼쳐 보기</button></div>`;
    $('#side').innerHTML = sideHtml();
    const redraw = () => { stage.clearFlap(); stage.draw(st.final, M.items, { grid: true }); $('#strip').innerHTML = stripHtml(N, st, M.items.length ? M.items : null); };
    redraw();
    $('#bPrint').onclick = () => openPrint(puz);
    const shake = () => { const s = stage.el.stage; s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); };
    async function tryFold(kind, keep) {
      if (M.busy || M.done) return;
      if (M.items.length) { shake(); return toast('구멍을 뚫은 뒤에는 접을 수 없어요. 되돌리기를 눌러요.'); }
      if (M.folds.length >= 3) { shake(); return toast('종이는 3번까지 접을 수 있어요.'); }
      const f = { kind, keep }, ns = P.computeStates(N, M.folds.concat([f]));
      if (!ns) { shake(); return toast('그쪽으로는 접을 수 없어요. 종이가 삐져나와요!'); }
      M.busy = true; const m = ++RUN, step = ns.steps[ns.steps.length - 1];
      stage.draw(step.kept, [], { grid: true });
      await flapAnim(stage, step, [], {}, 0, 180, 650, m);
      if (m !== RUN) return;
      M.folds.push(f); st = ns; M.busy = false; redraw();
    }
    $('#side').onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.f != null) { const f = FOLDBTN[+b.dataset.f]; tryFold(f.kind, f.keep); }
      else if (b.dataset.t) { M.tool = b.dataset.t; $('#side').querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('sel', x.dataset.t === M.tool)); }
      else if (b.id === 'bRot') { M.rot = (M.rot + 1) % 4; $('#side').querySelectorAll('[data-t]').forEach((x) => { const t = TOOLS.find((q) => q.id === x.dataset.t); x.innerHTML = toolIcon(t.id, M.rot) + (t.t.length > 4 ? '<small>' + t.t + '</small>' : t.t); }); }
      else if (b.id === 'bUndo') { if (M.busy || M.done) return; if (M.items.length) M.items.pop(); else if (M.folds.length) { M.folds.pop(); st = P.computeStates(N, M.folds); } redraw(); }
      else if (b.id === 'bGo') check();
    };
    // 손가락으로: 끌면 접기, 톡 누르면 구멍
    const hit = stage.el.hit; let ds = null;
    const toP = (px) => (px / hit.clientWidth) * (N + 0.5) - 0.25;
    hit.addEventListener('pointerdown', (e) => { try { hit.setPointerCapture(e.pointerId); } catch (x) { /* */ } ds = { x: e.offsetX, y: e.offsetY }; });
    hit.addEventListener('pointerup', (e) => {
      if (!ds || M.busy || M.done) { ds = null; return; }
      const dx = e.offsetX - ds.x, dy = e.offsetY - ds.y, d = Math.hypot(dx, dy), s0 = ds; ds = null;
      if (d > hit.clientWidth * 0.12) {
        const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), sx = Math.round(Math.cos(k * Math.PI / 4)), sy = Math.round(Math.sin(k * Math.PI / 4));
        if (sy === 0) tryFold('V', Math.sign(sx)); else if (sx === 0) tryFold('H', Math.sign(sy)); else if (sx * sy > 0) tryFold('D2', Math.sign(sx)); else tryFold('D1', Math.sign(sx));
      } else tap(toP(s0.x), toP(s0.y));
    });
    hit.addEventListener('pointercancel', () => { ds = null; });
    function tap(x, y) {
      const region = st.final, src = M.items.length; let it = null;
      if (M.tool === 'corner') {
        let bi = 0, bd = 1e9; region.forEach((v, i) => { const dd = Math.hypot(v[0] - x, v[1] - y); if (dd < bd) { bd = dd; bi = i; } });
        it = P.cornerCut(region, bi, 2, src);
      } else if (M.tool === 'notch') {
        let be = 0, bd = 1e9, bt = 0;
        region.forEach((a, i) => { const b = region[(i + 1) % region.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let t = (x - a[0]) * ux + (y - a[1]) * uy; t = Math.max(0, Math.min(l, t)); const dd = Math.hypot(a[0] + ux * t - x, a[1] + uy * t - y); if (dd < bd) { bd = dd; be = i; bt = t; } });
        it = P.notchCut(region, be, Math.round(bt), 2, 1, src);
      } else it = P.makeStamp(region, M.tool, Math.floor(x) + 0.5, Math.floor(y) + 0.5, 1, M.rot, src);
      if (!it) { shake(); return toast('여기에는 만들 수 없어요. 종이 안쪽을 눌러 보세요.'); }
      M.items.push(it); redraw(); stage.draw(st.final, M.items, { grid: true, pop: false });
    }
    async function check() {
      if (M.busy || M.done) return;
      if (!M.items.length) return toast('먼저 구멍을 뚫거나 잘라 보세요.');
      M.busy = true; M.done = true; M.tries++;
      const m = ++RUN, mine = P.unfold(M.items, st.steps.map((s) => s.line)), ok = P.sameResult(mine, targetItems, N);
      record(puz.tags, ok && M.tries === 1);
      const stars = ok ? (M.folds.length <= puz.minFolds ? 3 : M.folds.length === puz.minFolds + 1 ? 2 : 1) : 0;
      $('#side').innerHTML = `<div class="banner">펼치는 중…</div>`;
      await unfoldAll(stage, st, M.items, m, 900);
      if (m !== RUN) return;
      const crease = P.creaseSegments(st);
      if (ok) { sess.right++; addStars(sess, stars); }
      $('#side').innerHTML = `<div class="banner ${ok ? 'good-t' : 'bad-t'}">${ok ? '🎉 똑같아요! ' + starsText(stars) : '🤔 조금 달라요'}</div>
        <div class="cmp"><figure class="${ok ? 'ok' : 'no'}">${paperSvg(N, null, mine, { clip: true, colors: true, creases: crease })}<figcaption>내가 만든 것</figcaption></figure><figure class="ok">${paperSvg(N, null, targetItems, { clip: true })}<figcaption>목표</figcaption></figure></div>
        <div class="why">${ok ? (M.folds.length <= puz.minFolds ? '가장 적게 접었어요! 대단해요.' : `${M.folds.length}번 접었어요. ${puz.minFolds}번으로도 만들 수 있어요.`) : '구멍 자리가 접는 선 건너편에서 거울처럼 뒤집혀 생긴다는 걸 떠올려 보세요. 다시 접어 볼까요?'}</div>
        <div class="row">${ok ? '' : '<button class="btn" id="bRetry">다시 해 보기</button>'}<button class="btn primary" id="bNext">${ok ? (sess.i + 1 >= sess.list.length ? '결과 보기' : '다음 문제 ➜') : '넘어가기'}</button></div>`;
      $('#bNext').onclick = () => { sess.i++; nextQ(sess); };
      const rt = $('#bRetry'); if (rt) rt.onclick = () => { M.done = false; M.busy = false; $('#side').innerHTML = sideHtml(); redraw(); };
    }
  }

  /* ================= 3단계: 거꾸로 생각하기 ================= */
  function shapeIcon(name) {
    const m = { '정사각형': '0,0 1,0 1,1 0,1', '직사각형': '0,.2 1.4,.2 1.4,.8 0,.8', '직각이등변삼각형': '0,1 1,1 0,0', '사다리꼴': '0,1 1.2,1 .8,.2 .4,.2' };
    return `<svg viewBox="-.1 -.1 1.5 1.2" width="64" height="48"><polygon points="${m[name]}" fill="#d9ccff" stroke="#5a3cc0" stroke-width=".05"/></svg>`;
  }
  function showQ3(sess) {
    const my = ++RUN, puz = sess.list[sess.i], N = puz.N, st = P.computeStates(N, puz.folds);
    qTitle(sess);
    const all = P.unfold(puz.items, st.steps.map((s) => s.line)), crease = P.creaseSegments(st);
    view.innerHTML = `<div class="play"><div class="pane"><div id="sh"></div><div class="strip" id="strip"></div><div class="row"><button class="btn" id="bPrint">🖨 인쇄 도안</button></div></div><div class="pane side" id="side"></div></div>`;
    const stage = mkStage($('#sh'), N);
    stage.draw(null, all, { grid: true, creases: crease, creaseColor: '#5a4a78' });
    $('#side').innerHTML = `<div class="qtext">점선은 접었던 자국이에요. ${esc(puz.question)}</div>
      <div class="choices" id="ch" style="grid-template-columns:1fr">${puz.choices.map((c, i) => `<button class="choice txt" data-i="${i}">${puz.qtype === 'shape' ? shapeIcon(c.shape) : ''}<span>${esc(c.label)}</span></button>`).join('')}</div>`;
    $('#bPrint').onclick = () => openPrint(puz);
    let answered = false;
    view.querySelectorAll('.choice').forEach((b) => (b.onclick = async () => {
      if (answered) return; answered = true;
      const i = +b.dataset.i, ok = i === puz.correctIndex, m = ++RUN;
      record(puz.tags, ok);
      if (ok) { sess.right++; addStars(sess, 2); }
      view.querySelectorAll('.choice').forEach((x) => { x.disabled = true; if (+x.dataset.i === puz.correctIndex) x.classList.add('right'); else if (+x.dataset.i === i) x.classList.add('wrong'); });
      const right = puz.choices[puz.correctIndex];
      const ex = puz.qtype === 'order' ? `정답은 "${right.label}". 접는 선마다 한 번씩 접으면 점선이 생겨요.` : `다 접으면 ${puz.finalShape.name}이 되고, 가장 뾰족한 각은 ${puz.finalShape.angle}°예요. (정사각형·직사각형은 90°, 반으로 접은 대각선 삼각형은 45°)`;
      $('#side').insertAdjacentHTML('beforeend', `<div class="banner ${ok ? 'good-t' : 'bad-t'}">${ok ? '🎉 정답이에요!' : '🤔 아쉬워요'}</div><div class="why">${esc(ex)}</div><div class="row"><button class="btn primary" id="bNext">${sess.i + 1 >= sess.list.length ? '결과 보기' : '다음 문제 ➜'}</button></div>`);
      $('#bNext').onclick = () => { sess.i++; nextQ(sess); };
      $('#strip').innerHTML = stripHtml(N, st, puz.items);
      await playFolds(stage, st, puz.items, m, 800);
    }));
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
      const sg = segs.find((q) => q.fold === i).pts, mx = (sg[0][0] + sg[1][0]) / 2, my = (sg[0][1] + sg[1][1]) / 2, fc = P.centroid(s.flap);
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
  function showPatterns() {
    const m = modal(`<h2>🎨 내 색종이</h2><p>새 색종이는 한 판을 끝낼 때마다 하나씩 받아요. 눌러서 바꿔요.</p><div class="pgrid">${PATS.map((p) => {
      const own = S.owned.includes(p.id);
      return `<button class="pbtn ${own ? '' : 'lock'} ${S.pat === p.id ? 'sel' : ''}" data-p="${p.id}" ${own ? '' : 'disabled'}><svg viewBox="0 0 4 2"><rect width="4" height="2" fill="url(#pat-${p.id})"/></svg>${own ? p.name : '🔒'}</button>`;
    }).join('')}</div><div class="row" style="margin-top:12px"><button class="btn" id="mClose">닫기</button></div>`);
    m.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { S.pat = b.dataset.p; save(); showPatterns(); }));
    $('#mClose').onclick = closeModal;
  }
  function showAdmin() {
    const rows = Object.keys(TAGNAME).map((t) => { const r = S.stats[t] || { ok: 0, total: 0 }; return { t, r, p: r.total ? r.ok / r.total : null }; });
    const worst = rows.filter((x) => x.r.total >= 2 && x.p < 0.7).sort((a, b) => a.p - b.p).slice(0, 3).map((x) => TAGNAME[x.t]);
    const m = modal(`<h2>⚙ 어른 설정</h2>
      <p><b>자주 틀린 유형:</b> ${worst.length ? esc(worst.join(', ')) : '아직 없어요'} <small>(틀린 유형은 다음 판에 더 자주 나와요)</small></p>
      <table class="st"><tr><th>유형</th><th>맞힘/시도</th><th>정답률</th></tr>${rows.map((x) => `<tr><td>${TAGNAME[x.t]}</td><td>${x.r.ok}/${x.r.total}</td><td>${x.p == null ? '-' : Math.round(x.p * 100) + '%'}</td></tr>`).join('')}</table>
      <p>별: 1단계 ${S.stars[1]} · 2단계 ${S.stars[2]} · 3단계 ${S.stars[3]} · 쉬운 놀이 ${S.stars.easy}</p>
      <label style="display:flex;gap:8px;align-items:center;min-height:56px"><input type="checkbox" id="aUnlock" ${S.unlockAll ? 'checked' : ''} style="width:28px;height:28px"> 모든 단계 열기</label>
      <div class="row"><button class="btn" id="aExp">⬇ 기록 내보내기</button><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">⬆ 기록 불러오기<input type="file" id="aImp" accept="application/json,.json" hidden></label><button class="btn" id="aReset" style="color:var(--bad)">기록 초기화</button><button class="btn primary" id="aClose">닫기</button></div>`);
    $('#aUnlock').onchange = (e) => { S.unlockAll = e.target.checked; save(); };
    $('#aClose').onclick = () => { closeModal(); showMap(); };
    $('#aExp').onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = 'paper-unfold-record.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    $('#aImp').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { const o = JSON.parse(rd.result); if (!o || typeof o !== 'object' || !o.stars) throw new Error('형식'); S = normalize(o); save(); toast('기록을 불러왔어요'); closeModal(); showMap(); } catch (x) { toast('올바른 기록 파일이 아니에요'); } };
      rd.readAsText(f);
    };
    let armed = false;
    $('#aReset').onclick = (e) => { if (!armed) { armed = true; e.target.textContent = '정말 지울까요? 한 번 더'; return; } S = normalize(null); save(); toast('기록을 지웠어요'); closeModal(); showMap(); };
  }

  window.PaperApp = { get S() { return S; }, startRound, showMap, openPrint, buildRound, paperSvg };
  showMap();
})();
