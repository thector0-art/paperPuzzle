/* studio.js — 눈꽃 공방: 접은 종이를 손가락으로 마음대로 오려서 펼친다 */
(function () {
  'use strict';
  const P = Puzzle, X = Paper3D, N = 8;
  const STAMPS = ['circle', 'heart', 'square', 'star'];
  function starPts(cx, cy, s) { const o = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 0.22 : 0.5) * s; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
  const shape = (id, x, y, s) => (id === 'star' ? starPts(x, y, s) : P.shapePoly(id, x, y, s, 0));
  /** 손가락 자국을 점 몇 개로 줄인다 (더글러스-포이커) */
  function simplify(p, e) { if (p.length < 3) return p; let m = 0, k = 0; const a = p[0], b = p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 1; i < p.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / l; if (d > m) { m = d; k = i; } } return m <= e ? [a, b] : simplify(p.slice(0, k + 1), e).slice(0, -1).concat(simplify(p.slice(k), e)); }

  /** 본보기: 접힌 종이의 가장자리를 따라 예쁘게 오린 자국을 만든다 */
  function sample(region, rng, scale) {
    const out = [], n = region.length, c = P.centroid(region), edges = [];
    for (let i = 0; i < n; i++) { const a = region[i], b = region[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > scale * 1.2) edges.push([a, b, l]); }
    edges.forEach(([a, b, l]) => {
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let nx = -uy, ny = ux; if (nx * (c[0] - a[0]) + ny * (c[1] - a[1]) < 0) { nx = -nx; ny = -ny; }
      const k = Math.max(1, Math.min(4, Math.round(l / (scale * 1.15)))), at = (t, h) => [a[0] + ux * t + nx * h, a[1] + uy * t + ny * h];
      for (let i = 0; i < k; i++) {
        const t = (l * (i + 0.5 + (rng() - 0.5) * 0.25)) / k, q = rng(); let room = scale * (0.36 + rng() * 0.2), w = Math.min(l / k, scale * 1.3) * (0.24 + rng() * 0.12);
        let f = 1; while (f > 0.3 && !P.insideConvex(region, at(t, room * f * 2.3), 0)) f -= 0.1; if (f <= 0.3) continue; room *= f; w *= 0.4 + 0.6 * f; // 좁은 끝에서는 작게 오린다
        if (q < 0.4) out.push([at(t - w, -0.05), at(t, room), at(t + w, -0.05)]);
        else if (q < 0.7) { const r = []; for (let j = 0; j <= 10; j++) { const g = (Math.PI * j) / 10; r.push(at(t - Math.cos(g) * w * 0.9, Math.sin(g) * room * 0.85 - 0.03)); } out.push(r); }
        else out.push([at(t - w * 0.45, -0.05), at(t - w * 0.45, room * 0.5), at(t - w, room * 0.65), at(t, room * 1.15), at(t + w, room * 0.65), at(t + w * 0.45, room * 0.5), at(t + w * 0.45, -0.05)]);
      }
    });
    return out;
  }

  function open(mode) {
    const A = window.App, k = A.me(), $ = A.$, rng = P.makeRng(Date.now() >>> 0); let M = { mode: mode || A.KIDS[A.who].cut, items: [], tool: 'cut', busy: true, open: false }, set = null, region = null, scale = 1, tok = 0;
    A.screen('studio', '눈꽃 공방', `<div class="play"><div class="pane"><div class="stagebox cutting" id="sh"></div></div><div class="side" id="side"></div></div>`);
    const S = A.mkStage($('#sh'));
    const chip = (m) => { const s = P.studioSetup(m), l = P.layersOf(s.base, s.seq)[0].poly, b = P.bbox(l), w = Math.max(b.w, b.h) * 1.2; return `<button class="btn ic ${M.mode === m ? 'sel' : ''}" data-m="${m}"><svg viewBox="${b.cx - w / 2} ${b.cy - w / 2} ${w} ${w}" class="stamp-ico"><path d="M${l.map((p) => p.map((v) => v.toFixed(3)).join(' ')).join('L')}Z" fill="${X.backOf(k.pat)}" stroke="#6a5a86" stroke-width="${w * 0.03}" stroke-linejoin="round"/></svg><small>${P.STUDIO[m].name}</small></button>`; };
    const icon = (id) => (id === 'cut' ? '<span class="sci">✂</span><small>가위</small>' : `<svg class="stamp-ico" viewBox="-.6 -.6 1.2 1.2"><path d="M${shape(id, 0, 0, 1).map((p) => p.join(' ')).join('L')}Z" fill="#2a2140"/></svg><small>${{ circle: '동그라미', heart: '하트', square: '네모', star: '별' }[id]}</small>`);
    function side() {
      $('#side').innerHTML = M.open ? `<div class="qtext"><span>세상에 하나뿐인 작품이에요!</span></div><div class="col"><button class="btn primary" id="bHang">창문에 걸기</button><button class="btn" id="bAgain">다시 접어서 더 오리기</button><button class="btn" id="bNew">새 종이</button><button class="btn" id="bPrintS">인쇄하기</button></div>`
        : `<div class="qtext"><span>접은 종이를 손가락으로 그으면 가위가 따라가며 오려요. 종이 밖에서 시작해 안으로 들어갔다 나와 봐요.</span></div>
        <div class="tools st"><h3>접는 방법</h3>${['f2', 'f4', 'f8', 'f12'].map(chip).join('')}<h3>오리기</h3>${['cut'].concat(STAMPS).map((t) => `<button class="btn ic ${M.tool === t ? 'sel' : ''}" data-t="${t}">${icon(t)}</button>`).join('')}<button class="btn ic" id="bUndo">↩<small>되돌리기</small></button><button class="btn ic" id="bSample">✨<small>본보기</small></button><button class="btn ic" id="bPat"><svg viewBox="0 0 2 2" class="stamp-ico"><rect width="2" height="2" rx=".3" fill="url(#pat-${k.pat})"/></svg><small>색종이</small></button></div>
        <div class="row"><button class="btn good wide" id="bOpen">펼치기</button></div>`;
    }
    async function start(quick) {
      const m = ++tok; M.busy = true; M.open = false; M.saved = false; side(); set = P.studioSetup(M.mode, N); S.paper(N, set.base, k.pat); region = P.layersOf(set.base, set.seq)[0].poly; const b = P.bbox(region); scale = Math.min(b.w, b.h) / 1.9 + 0.12;
      const v = { x: b.cx, y: b.cy, w: Math.max(b.w, b.h) * 1.28 };
      if (quick) { S.setSeq(set.seq); Object.assign(S.view, v); S.aim(); }
      else { for (const s of set.seq) { if (!(await S.fold(s, 620)) || m !== tok) return; } if (!(await S.focus(v)) || m !== tok) return; }
      M.busy = false; S.setItems(items(), { islands: true });
    }
    const items = () => M.items.map((q, i) => ({ pts: q, src: i, name: 'cut' }));
    async function add(path) {
      if (M.items.length >= 40) return A.toast('이제 펼쳐 볼까요? 40번까지 오릴 수 있어요.');
      const m = tok; M.busy = true; const pts = path.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]);
      const inside = path.filter((p) => P.insideConvex(region, p, 0.05)); S.line(null);
      await S.cutPath(path, () => {
        M.items.push(pts); const left = S.setItems(items(), { islands: true });
        if (left < 0.16) { M.items.pop(); S.setItems(items()); Sound.play('nope'); A.toast('종이가 너무 많이 잘려 나가요. 조금 작게 오려 봐요.'); } else if (inside.length > 2) S.scrap(pts);
      }); if (m === tok && !S.dead) M.busy = false;
    }
    async function unfold() {
      if (!M.items.length) { Sound.play('nope'); return A.toast('먼저 종이를 오려 보세요.'); }
      const m = tok; M.busy = true; $('#bOpen').disabled = true; if (!(await S.focus({ x: 4, y: 4, w: 9.4 }, 450)) || m !== tok) return;
      if (!(await S.openAll({ creases: [] }, 720)) || m !== tok) return; M.open = true; Sound.play('win'); side(); A.say('와! 멋진 눈꽃이 되었어요. 창문에 걸어 볼까요?');
    }
    const work = () => ({ k: 's', m: M.mode, it: M.items.slice(), pat: k.pat, name: '눈꽃' });
    $('#side').onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'bHang') { const first = !k.works.some((w) => w.k === 's'); const w = A.addWork(work()); Win.hang(k, w.id); if (first) A.addStars(2); else A.addStars(1); Sound.play('star'); return A.showWindow(); }
      if (b.id === 'bNew') { M.items = []; return start(); } if (b.id === 'bAgain') return start(true); if (b.id === 'bPrintS') return print();
      if (b.dataset.m) { M.mode = b.dataset.m; M.items = []; Sound.play('tap'); return start(); }
      if (M.busy) return;
      if (b.dataset.t) { M.tool = b.dataset.t; Sound.play('tap'); side(); }
      else if (b.id === 'bUndo') { M.items.pop(); S.setItems(items()); Sound.play('tap'); }
      else if (b.id === 'bPat') A.showPatterns(() => { S.pat = k.pat; S.repaint(); side(); });
      else if (b.id === 'bSample') { M.busy = true; const m = tok; M.items = []; S.setItems([]); for (const q of sample(region, rng, scale)) { M.busy = true; await add(q); if (m !== tok || S.dead) return; } M.busy = false; }
      else if (b.id === 'bOpen') unfold();
    };
    let path = null; const cv = $('#sh');
    cv.addEventListener('pointerdown', (e) => { if (M.busy || M.open) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const p = S.pick(e); if (M.tool !== 'cut') { const c = shape(M.tool, p[0], p[1], scale * 0.62); if (!P.insideConvex(region, p, 1e-6)) return A.toast('종이 위를 눌러 보세요.'); M.busy = true; const m = tok, q = c.map((v) => [+v[0].toFixed(2), +v[1].toFixed(2)]); S.stamp({ pts: q }, () => { M.items.push(q); if (S.setItems(items(), { islands: true }) < 0.16) { M.items.pop(); S.setItems(items()); A.toast('종이가 너무 많이 잘려 나가요.'); } }).then(() => { if (m === tok) M.busy = false; }); return; } path = [p]; });
    cv.addEventListener('pointermove', (e) => { if (!path) return; const p = S.pick(e), l = path[path.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.035 * scale) { path.push(p); S.line(path, '#ff3d6e'); } });
    const up = () => {
      if (!path) return; const p = simplify(path, 0.02 * scale); path = null; S.line(null);
      const a = p.length > 2 ? Math.abs(P.area(p)) : 0, hit = p.some((q) => P.insideConvex(region, q, 0)) || (() => { const c = P.centroid(p); return P.insideConvex(region, c, 0); })();
      if (a < 0.02 * scale * scale || !hit) { if (p.length > 1) A.toast('종이 안으로 둥글게 들어갔다 나오게 그어 봐요.'); return; } add(p);
    }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { path = null; S.line(null); });
    function print() { const c = X.workCanvas(work(), 1400); $('#printSheet').innerHTML = `<h1>내가 만든 눈꽃</h1><img src="${c.toDataURL('image/png')}" style="display:block;width:170mm;max-width:100%;margin:8mm auto"><div class="note">테두리를 따라 오려서 진짜 창문에 붙여 보세요!</div>`; $('#printWrap').hidden = false; }
    A.say('접은 종이를 손가락으로 그어서 오려 봐요. 다 오리면 펼치기를 눌러요.'); start();
    window.__studio = { S, M, add, unfold, get region() { return region; }, get scale() { return scale; } };
  }
  window.Studio = { open, sample, simplify };
})();
