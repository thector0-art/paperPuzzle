/* puzzle.js — 종이 펼치기 퍼즐 계산 로직 (화면 코드와 분리, node로 테스트 가능)
 *
 * 좌표: 종이는 [0,N]x[0,N] (단위=칸, y는 아래로 증가).
 * 접기(fold) = {kind:'V'|'H'|'D1'|'D2', keep:+1|-1}
 *   V : 세로 반(x = 중심), H : 가로 반(y = 중심)
 *   D1: 대각선 ↘ (x−y = c), D2: 대각선 ↙ (x+y = c)
 *   접는 선은 "지금 접힌 종이의 바깥 사각형(bbox) 중심"을 지난다.
 *   keep=+1 이면 n·p−c > 0 쪽이 남고 반대쪽(flap)이 덮인다.
 * 구멍(item) = {pts:[[x,y]...], src, name}  — 접힌 종이(마지막 상태) 좌표에 놓는다.
 * 펼치기 = 접은 순서의 반대로 각 접는 선에 대해 거울 반사(점 좌표 자체를 반사하므로
 *          방향이 있는 모양은 자동으로 뒤집힌다).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Puzzle = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EPS = 1e-7;
  const S2 = Math.SQRT1_2;
  const KINDS = ['V', 'H', 'D1', 'D2'];
  const KIND_NAME = { V: '세로 반', H: '가로 반', D1: '대각선 ↘', D2: '대각선 ↙' };
  const DIR_SHAPES = ['rtri', 'arrow', 'halfheart'];

  /* ---------- 난수 ---------- */
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    const f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (n) => Math.floor(f() * n);
    f.pick = (arr) => arr[f.int(arr.length)];
    f.shuffle = (arr) => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = f.int(i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
    return f;
  }

  /* ---------- 기하 ---------- */
  const sq = (N) => [[0, 0], [N, 0], [N, N], [0, N]];
  function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function bbox(poly) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  function centroid(poly) { let x = 0, y = 0; for (const p of poly) { x += p[0]; y += p[1]; } return [x / poly.length, y / poly.length]; }
  function foldLine(region, kind) {
    const b = bbox(region);
    if (kind === 'V') return { n: [1, 0], c: b.cx };
    if (kind === 'H') return { n: [0, 1], c: b.cy };
    if (kind === 'D1') return { n: [S2, -S2], c: S2 * (b.cx - b.cy) };
    return { n: [S2, S2], c: S2 * (b.cx + b.cy) };
  }
  const side = (L, p) => L.n[0] * p[0] + L.n[1] * p[1] - L.c;
  function reflectPt(L, p) { const d = side(L, p); return [p[0] - 2 * d * L.n[0], p[1] - 2 * d * L.n[1]]; }
  function dedupe(poly) {
    const out = [];
    for (const p of poly) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p); }
    if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 1e-6) out.pop();
    return out;
  }
  function clipHalf(poly, L, sgn) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = sgn * side(L, a), db = sgn * side(L, b);
      if (da >= -EPS) out.push(a);
      if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) { const t = da / (da - db); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    }
    return dedupe(out);
  }
  function insideConvex(poly, p, eps) {
    const o = area(poly) >= 0 ? 1 : -1;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      if (o * cr < -(eps || 1e-6)) return false;
    }
    return true;
  }
  function pointInPoly(poly, x, y) { // 짝-홀 규칙
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  /* ---------- 접기 ---------- */
  function applyFold(region, fold) {
    const line = foldLine(region, fold.kind);
    const kept = clipHalf(region, line, fold.keep);
    const flap = clipHalf(region, line, -fold.keep);
    if (kept.length < 3 || flap.length < 3 || Math.abs(area(kept)) < 1e-6 || Math.abs(area(flap)) < 1e-6) return null;
    const refl = flap.map((p) => reflectPt(line, p));
    for (const p of refl) if (!insideConvex(kept, p, 1e-6)) return null; // 종이가 삐져나오면 안 됨
    // 딱 반으로 포개지지 않으면(남는 쪽이 더 크면) 겹치지 않은 곳이 생겨 펼친 구멍 자리가 실제 종이와 달라진다
    if (Math.abs(Math.abs(area(kept)) - Math.abs(area(flap))) > 1e-6) return null;
    return { line, kept, flap, reflFlap: refl };
  }
  function computeStates(N, folds) {
    let region = sq(N);
    const regions = [region], steps = [];
    for (const f of folds) {
      const r = applyFold(region, f);
      if (!r) return null;
      steps.push({ kind: f.kind, keep: f.keep, before: region, line: r.line, kept: r.kept, flap: r.flap, reflFlap: r.reflFlap });
      region = r.kept; regions.push(region);
    }
    return { N, regions, steps, final: region };
  }

  /* ---------- 펼치기 ---------- */
  function reflectItem(it, L, opts) {
    if (opts && opts.noflip) { // 흔한 실수: 위치만 옮기고 모양은 뒤집지 않음
      const c = centroid(it.pts), c2 = reflectPt(L, c);
      return Object.assign({}, it, { pts: it.pts.map((p) => [p[0] - c[0] + c2[0], p[1] - c[1] + c2[1]]) });
    }
    return Object.assign({}, it, { pts: it.pts.map((p) => reflectPt(L, p)) });
  }
  /** 단계별 펼침: [n]=접힌 상태 그대로, [0]=완전히 펼침 */
  function unfoldStages(items, lines, opts) {
    const st = new Array(lines.length + 1);
    st[lines.length] = items;
    for (let i = lines.length - 1; i >= 0; i--) st[i] = st[i + 1].concat(st[i + 1].map((it) => reflectItem(it, lines[i], opts)));
    return st;
  }
  const unfold = (items, lines, opts) => unfoldStages(items, lines, opts)[0];

  /** 접는 선(자국)을 처음 종이 좌표로: [{pts:[a,b], fold:i, src:-1}] */
  function creaseSegments(states, k0) {
    k0 = k0 || 0; // k0: 이 접기 번호부터의 자국을 "k0번째 접기 전 종이" 좌표로
    const out = [];
    const lines = states.steps.map((s) => s.line);
    states.steps.forEach((s, i) => {
      if (i < k0) return;
      const reg = s.before, L = s.line, pts = [];
      for (let k = 0; k < reg.length; k++) {
        const a = reg[k], b = reg[(k + 1) % reg.length], da = side(L, a), db = side(L, b);
        if (Math.abs(da) < 1e-6) pts.push(a);
        else if (da * db < 0) { const t = da / (da - db); pts.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
      }
      const t = [-L.n[1], L.n[0]];
      pts.sort((p, q) => p[0] * t[0] + p[1] * t[1] - (q[0] * t[0] + q[1] * t[1]));
      let items = [{ pts: [pts[0], pts[pts.length - 1]], fold: i, src: -1, name: 'crease' }];
      for (let j = i - 1; j >= k0; j--) items = items.concat(items.map((it) => reflectItem(it, lines[j])));
      out.push(...items);
    });
    return out;
  }
  /** 영역과 접는 선이 만나는 선분 [a,b] */
  function segmentIn(reg, L) {
    const pts = [];
    for (let k = 0; k < reg.length; k++) {
      const a = reg[k], b = reg[(k + 1) % reg.length], da = side(L, a), db = side(L, b);
      if (Math.abs(da) < 1e-6) pts.push(a);
      else if (da * db < 0) { const t = da / (da - db); pts.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    }
    const t = [-L.n[1], L.n[0]];
    pts.sort((p, q) => p[0] * t[0] + p[1] * t[1] - (q[0] * t[0] + q[1] * t[1]));
    return [pts[0], pts[pts.length - 1]];
  }
  function creaseSig(N, folds) {
    const st = computeStates(N, folds);
    if (!st) return null;
    return creaseSegments(st).map((s) => {
      const a = s.pts[0].map((v) => v.toFixed(2)).join(','), b = s.pts[1].map((v) => v.toFixed(2)).join(',');
      return a < b ? a + '|' + b : b + '|' + a;
    }).sort().join(';');
  }

  /* ---------- 모양 ---------- */
  let HEART = null;
  function heartRaw(t) { return [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }
  function heartNorm() {
    if (HEART) return HEART;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 360; i++) { const p = heartRaw(i / 360 * 2 * Math.PI); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    HEART = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: 1 / Math.max(x1 - x0, y1 - y0) };
    return HEART;
  }
  function heartPts(t0, t1, n) {
    const H = heartNorm(), out = [];
    for (let i = 0; i <= n; i++) { const p = heartRaw(t0 + (t1 - t0) * i / n); out.push([(p[0] - H.cx) * H.k, (p[1] - H.cy) * H.k]); }
    return out;
  }
  function localShape(name) {
    switch (name) {
      case 'circle': { const o = []; for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI; o.push([0.5 * Math.cos(a), 0.5 * Math.sin(a)]); } return o; }
      case 'square': return [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
      case 'rtri': return [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]; // 직각이 왼쪽 아래
      case 'arrow': return [[-0.5, -0.15], [0.05, -0.15], [0.05, -0.42], [0.5, 0], [0.05, 0.42], [0.05, 0.15], [-0.5, 0.15]];
      case 'heart': return dedupe(heartPts(0, 2 * Math.PI, 40).slice(0, -1));
      case 'halfheart': { const p = heartPts(0, Math.PI, 24); return p; } // 오른쪽 반쪽(평평한 쪽이 왼쪽 세로선)
      default: throw new Error('unknown shape ' + name);
    }
  }
  function shapePoly(name, cx, cy, size, rot) {
    const r = ((rot || 0) % 4) * Math.PI / 2, c = Math.cos(r), s = Math.sin(r);
    return localShape(name).map((p) => [cx + size * (p[0] * c - p[1] * s), cy + size * (p[0] * s + p[1] * c)]);
  }
  const allInside = (region, poly) => poly.every((p) => insideConvex(region, p, 1e-6));
  function makeStamp(region, name, cx, cy, size, rot, src) {
    const pts = shapePoly(name, cx, cy, size, rot);
    return allInside(region, pts) ? { pts, src, name, cx, cy, size, rot } : null;
  }
  function unit(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, d]; }
  function cornerCut(region, vi, s, src) {
    const n = region.length, v = region[vi], u1 = unit(v, region[(vi + 1) % n]), u2 = unit(v, region[(vi - 1 + n) % n]);
    if (s > u1[2] + 1e-6 || s > u2[2] + 1e-6) return null;
    const pts = [v, [v[0] + u1[0] * s, v[1] + u1[1] * s], [v[0] + u2[0] * s, v[1] + u2[1] * s]];
    if (Math.abs(area(pts)) < 1e-6 || !allInside(region, pts)) return null;
    return { pts, src, name: 'corner', vi, s };
  }
  function notchCut(region, ei, t, base, depth, src) {
    const n = region.length, a = region[ei], u = unit(a, region[(ei + 1) % n]), len = u[2];
    if (t - base / 2 < -1e-6 || t + base / 2 > len + 1e-6) return null;
    let m = [-u[1], u[0]]; const c = centroid(region);
    if (m[0] * (c[0] - a[0]) + m[1] * (c[1] - a[1]) < 0) m = [-m[0], -m[1]];
    const P = (d, h) => [a[0] + u[0] * d + m[0] * h, a[1] + u[1] * d + m[1] * h];
    const pts = [P(t - base / 2, 0), P(t + base / 2, 0), P(t, depth)];
    if (!allInside(region, pts)) return null;
    return { pts, src, name: 'notch', ei, t, base, depth };
  }

  /* ---------- 비교용 마스크 ---------- */
  function maskSig(items, N, res) {
    res = res || 4;
    const M = N * res, rows = [];
    const boxes = items.map((it) => bbox(it.pts));
    for (let j = 0; j < M; j++) {
      let row = '';
      const y = (j + 0.5) / res;
      for (let i = 0; i < M; i++) {
        const x = (i + 0.5) / res; let on = 0;
        for (let k = 0; k < items.length; k++) {
          const b = boxes[k];
          if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
          if (pointInPoly(items[k].pts, x, y)) { on = 1; break; }
        }
        row += on;
      }
      rows.push(row);
    }
    return rows.join('');
  }
  const sameResult = (a, b, N) => maskSig(a, N, 4) === maskSig(b, N, 4);

  /* ---------- 오답 보기 ---------- */
  const WHY = {
    correct: '접는 선(빨간 점선) 건너편에 짝이 되는 구멍이 거울에 비친 것처럼 뒤집혀서 생겨요.',
    noflip: '이 구멍은 접는 선 건너편으로 뒤집혀서 생겨요. 그대로 옮기면 안 돼요.',
    missing: '종이는 여러 겹이라 한 번 뚫으면 모든 겹에 구멍이 나요. 한 겹을 빠뜨렸어요.',
    rot: '펼친 종이를 돌려서 생각하면 안 돼요. 접은 방향 그대로 펼쳐야 해요.',
    shift: '접는 선의 위치를 한 칸 잘못 보면 구멍 자리가 달라져요.',
    flipall: '펼친 그림 전체를 뒤집으면 안 돼요. 접는 선마다 하나씩 뒤집어요.'
  };
  function rotateAll(items, N, dir) {
    return items.map((it) => Object.assign({}, it, { pts: it.pts.map((p) => { const x = p[0] - N / 2, y = p[1] - N / 2; return dir > 0 ? [N / 2 - y, N / 2 + x] : [N / 2 + y, N / 2 - x]; }) }));
  }
  function mirrorAll(items, N, axis) {
    return items.map((it) => Object.assign({}, it, { pts: it.pts.map((p) => axis === 'x' ? [N - p[0], p[1]] : [p[0], N - p[1]]) }));
  }
  function distractorGroups(puz) {
    const N = puz.N, st = computeStates(N, puz.folds), lines = st.steps.map((s) => s.line);
    const correct = unfold(puz.items, lines);
    const g = { noflip: [], missing: [], rot: [], shift: [], flipall: [] };
    g.noflip.push(unfold(puz.items, lines, { noflip: true }));
    for (let i = puz.items.length; i < correct.length; i++) g.missing.push(correct.filter((_, j) => j !== i));
    g.rot.push(rotateAll(correct, N, 1), rotateAll(correct, N, -1));
    lines.forEach((l, k) => [1, -1, 2, -2].forEach((d) => g.shift.push(unfold(puz.items, lines.map((q, j) => j === k ? { n: q.n, c: q.c + d } : q)))));
    g.flipall.push(mirrorAll(correct, N, 'x'), mirrorAll(correct, N, 'y'));
    return { correct, groups: g };
  }
  /** 보기 count개(정답 1 + 오답). 서로 모양이 다른지 maskSig로 확인. 실패하면 null */
  function buildChoices(puz, rng, count) {
    count = count || 4;
    const { correct, groups } = distractorGroups(puz), N = puz.N;
    const seen = new Set([maskSig(correct, N, 4)]);
    const picked = [];
    const tryAdd = (type, items) => { const s = maskSig(items, N, 4); if (seen.has(s)) return false; seen.add(s); picked.push({ items, type, why: WHY[type], correct: false }); return true; };
    for (const type of ['noflip', 'missing', 'rot', 'shift']) {
      if (picked.length >= count - 1) break;
      for (const items of rng.shuffle(groups[type])) if (tryAdd(type, items)) break;
    }
    const rest = [];
    for (const type of Object.keys(groups)) groups[type].forEach((items) => rest.push([type, items]));
    for (const [type, items] of rng.shuffle(rest)) { if (picked.length >= count - 1) break; tryAdd(type, items); }
    if (picked.length < count - 1) return null;
    const all = rng.shuffle([{ items: correct, type: 'correct', why: WHY.correct, correct: true }].concat(picked));
    return { choices: all, correctIndex: all.findIndex((c) => c.correct) };
  }

  /* ---------- 문제 만들기 ---------- */
  function randomFolds(rng, N, count, o) {
    for (let t = 0; t < 80; t++) {
      const kinds = o.kinds || KINDS;
      const folds = [];
      for (let i = 0; i < count; i++) folds.push({ kind: rng.pick(kinds), keep: rng.pick([1, -1]) });
      if (o.needDiag && !folds.some((f) => f.kind === 'D1' || f.kind === 'D2')) continue;
      const st = computeStates(N, folds);
      if (!st) continue;
      if (o.maxVerts && st.final.length > o.maxVerts) continue;
      return { folds, st };
    }
    return null;
  }
  function farFrom(items, poly) {
    const b = bbox(poly);
    return items.every((it) => { const c = bbox(it.pts); return b.x0 > c.x1 + 0.25 || b.x1 < c.x0 - 0.25 || b.y0 > c.y1 + 0.25 || b.y1 < c.y0 - 0.25; });
  }
  function placeItems(rng, st, spec) {
    const items = [], region = st.final, b = bbox(region), g = spec.grid || 0.5;
    const snap = spec.cell ? (v) => Math.floor(v) + 0.5 : (v) => Math.round(v / g) * g;
    const want = spec.stamps || [], cuts = spec.cuts || 0;
    for (const name of want) {
      let ok = null;
      for (let t = 0; t < 120 && !ok; t++) {
        const cx = snap(b.x0 + rng() * b.w), cy = snap(b.y0 + rng() * b.h);
        const it = makeStamp(region, name, cx, cy, spec.size || 1, rng.int(4), items.length);
        if (it && farFrom(items, it.pts)) ok = it;
      }
      if (!ok) return null;
      items.push(ok);
    }
    for (let c = 0; c < cuts; c++) {
      let ok = null;
      for (let t = 0; t < 120 && !ok; t++) {
        let it;
        if (rng() < 0.45) it = cornerCut(region, rng.int(region.length), spec.fixedCuts ? 2 : rng.pick([1, 1.5, 2]), items.length);
        else {
          const ei = rng.int(region.length), a = region[ei], l = unit(a, region[(ei + 1) % region.length])[2];
          it = spec.fixedCuts ? notchCut(region, ei, 1 + rng.int(Math.max(1, Math.floor(l - 1))), 2, 1, items.length)
            : notchCut(region, ei, snap(rng() * l), rng.pick([1, 1.5, 2]), rng.pick([1, 1.5]), items.length);
        }
        if (it && farFrom(items, it.pts)) ok = it;
      }
      if (!ok) return null;
      items.push(ok);
    }
    return items;
  }
  function tagsOf(puz) {
    const t = ['f' + puz.folds.length];
    if (puz.folds.some((f) => f.kind === 'D1' || f.kind === 'D2')) t.push('diag');
    if (puz.items.some((i) => DIR_SHAPES.includes(i.name))) t.push('dir');
    else if (puz.items.some((i) => i.name !== 'corner' && i.name !== 'notch')) t.push('sym');
    if (puz.items.some((i) => i.name === 'corner' || i.name === 'notch')) t.push('cut');
    return t;
  }
  function puzzleId(puz) {
    return puz.folds.map((f) => f.kind + f.keep).join('') + '/' + puz.items.map((i) => i.name + i.pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')).join('/').slice(0, 200);
  }
  const STAGE1_SLOTS = ['1-1', '1-1', '1-1', '1-2', '1-2', '1-2', '1-2', '1-3', '1-3', '1-3'];
  const STAGE2_FOLDS = [1, 1, 2, 2, 2, 2, 3, 3, 3, 3];

  /** 한 문제 후보 만들기 (보기는 stage 1/쉬운 놀이일 때 포함) */
  function makeOne(opts, rng) {
    const { stage, slot } = opts;
    let N = 8, fo, spec, ch = 4;
    if (stage === 1 || stage === 'easy') {
      if (stage === 'easy') { fo = { count: 1, kinds: ['V', 'H'] }; spec = { stamps: [rng.pick(['circle', 'square', 'heart', 'rtri'])], size: 2, grid: 0.5 }; ch = 3; }
      else {
        const s = STAGE1_SLOTS[slot];
        if (s === '1-1') { fo = { count: 1, kinds: ['V', 'H'] }; spec = { stamps: rng.pick([['circle'], ['square'], ['circle', 'square']]), size: 1 }; }
        else if (s === '1-2') { fo = { count: 2, kinds: ['V', 'H'] }; spec = { stamps: rng.pick([['rtri'], ['arrow'], ['halfheart'], ['rtri', 'arrow'], ['heart']]), size: 1 }; }
        else if (rng() < 0.5) { fo = { count: 3, kinds: KINDS }; spec = { stamps: rng() < 0.4 ? [rng.pick(['rtri', 'circle'])] : [], cuts: 2 + rng.int(2), size: 1 }; }
        else { fo = { count: 2, kinds: KINDS, needDiag: true }; spec = { stamps: rng() < 0.4 ? [rng.pick(['rtri', 'circle'])] : [], cuts: 2, size: 1 }; }
      }
    } else if (stage === 2) {
      const n = STAGE2_FOLDS[slot];
      fo = { count: n, kinds: n === 1 ? ['V', 'H'] : KINDS };
      spec = { stamps: rng.shuffle(['circle', 'square', 'rtri', 'heart']).slice(0, 1 + rng.int(2)), cuts: slot >= 4 ? 1 : 0, size: 1, cell: true, fixedCuts: true };
    } else { // stage 3
      N = 12;
      fo = { count: rng() < 0.45 ? 2 : 3, kinds: KINDS, maxVerts: 4 };
      spec = { stamps: [rng.pick(['circle', 'rtri', 'heart', 'arrow'])], cuts: rng.int(2), size: 1.5, grid: 0.25 };
    }
    const rf = randomFolds(rng, N, fo.count, fo);
    if (!rf) return null;
    const items = placeItems(rng, rf.st, spec);
    if (!items) return null;
    const puz = { stage, slot, N, folds: rf.folds, items, minFolds: fo.count };
    puz.tags = tagsOf(puz); puz.id = puzzleId(puz);
    if (stage === 1 || stage === 'easy') {
      const c = buildChoices(puz, rng, ch);
      if (!c) return null;
      if (stage === 1 && STAGE1_SLOTS[slot] === '1-2' && !c.choices.some((x) => x.type === 'noflip')) return null; // 뒤집힘 확인이 핵심
      puz.choices = c.choices; puz.correctIndex = c.correctIndex;
    }
    if (stage === 3) { if (!buildStage3(puz, rng, slot)) return null; }
    return puz;
  }

  /* ---------- 3단계: 거꾸로 생각하기 ---------- */
  function foldLabel(folds) { return folds.map((f) => KIND_NAME[f.kind]).join(' → '); }
  function describeRegion(poly) {
    const b = bbox(poly), n = poly.length;
    if (n === 3) return { name: '직각이등변삼각형', angle: 45 };
    if (n === 4) {
      const rect = poly.every((p) => (Math.abs(p[0] - b.x0) < 1e-6 || Math.abs(p[0] - b.x1) < 1e-6) && (Math.abs(p[1] - b.y0) < 1e-6 || Math.abs(p[1] - b.y1) < 1e-6));
      if (rect) return Math.abs(b.w - b.h) < 1e-6 ? { name: '정사각형', angle: 90 } : { name: '직사각형', angle: 90 };
      return { name: '사다리꼴', angle: 45 };
    }
    return { name: '다각형', angle: 45 };
  }
  function buildStage3(puz, rng, slot) {
    const N = puz.N, L = puz.folds.length;
    puz.qtype = slot % 2 === 0 ? 'order' : 'shape';
    if (puz.qtype === 'order') {
      const ans = foldLabel(puz.folds), ansSig = creaseSig(N, puz.folds), labels = new Set([ans]), sigs = new Set([ansSig]);
      const cands = [];
      const rec = (acc) => { if (acc.length === L) { cands.push(acc.slice()); return; } for (const k of KINDS) for (const kp of [1, -1]) { acc.push({ kind: k, keep: kp }); rec(acc); acc.pop(); } };
      rec([]);
      const opts = [];
      for (const fs of rng.shuffle(cands)) {
        if (opts.length >= 3) break;
        const lb = foldLabel(fs); if (labels.has(lb)) continue;
        const sg = creaseSig(N, fs); if (!sg || sigs.has(sg)) continue;
        labels.add(lb); sigs.add(sg); opts.push({ label: lb, correct: false, folds: fs });
      }
      if (opts.length < 3) return false;
      const all = rng.shuffle([{ label: ans, correct: true, folds: puz.folds }].concat(opts));
      puz.choices = all; puz.correctIndex = all.findIndex((c) => c.correct);
      puz.question = '이 종이는 어떤 순서로 접었다 펼친 걸까요?';
    } else {
      const st = computeStates(N, puz.folds), d = describeRegion(st.final);
      if (d.name === '다각형') return false;
      const shapes = ['정사각형', '직사각형', '직각이등변삼각형', '사다리꼴'], pool = [];
      for (const s of shapes) for (const a of [90, 45]) if (!(s === d.name && a === d.angle)) pool.push({ shape: s, angle: a });
      const opts = rng.shuffle(pool).slice(0, 3).map((o) => ({ shape: o.shape, angle: o.angle, label: o.shape + ' · 가장 뾰족한 각 ' + o.angle + '°', correct: false }));
      const all = rng.shuffle([{ shape: d.name, angle: d.angle, label: d.name + ' · 가장 뾰족한 각 ' + d.angle + '°', correct: true }].concat(opts));
      puz.choices = all; puz.correctIndex = all.findIndex((c) => c.correct);
      puz.question = '다 접었을 때의 모양과, 그 모양에서 가장 뾰족한 각은?';
      puz.finalShape = d;
    }
    return true;
  }
  /** 문제 하나 (유형별 오답률로 가중, used로 중복 방지) */
  function generate(opts, rng, weightFn, used) {
    const cands = [];
    for (let t = 0; t < 40 && cands.length < 6; t++) {
      const p = makeOne(opts, rng);
      if (!p || (used && used.has(p.id)) || cands.some((c) => c.id === p.id)) continue;
      cands.push(p);
    }
    if (!cands.length) return null;
    const w = cands.map((p) => p.tags.reduce((s, tg) => s + (weightFn ? weightFn(tg) : 1), 0));
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; }
    return cands[cands.length - 1];
  }
  function generateRound(stage, seed, weightFn) {
    const rng = makeRng(seed), used = new Set(), out = [];
    for (let i = 0; i < 10; i++) {
      let p = null;
      for (let k = 0; k < 5 && !p; k++) p = generate({ stage, slot: i }, rng, weightFn, used);
      if (!p) throw new Error('문제를 만들지 못했어요: ' + stage + '-' + i);
      used.add(p.id); out.push(p);
    }
    return out;
  }

  /* ---------- 겹(layer) 모델: 3D 종이와 작품 그림이 함께 쓴다 ----------
   * layer = {poly:[접힌 좌표], M:[a,b,c,d,e,f], up:bool}  (M: 접힌 좌표 → 처음 종이 좌표)
   * 아래 겹이 앞, 위 겹이 뒤. 점 변환: x' = a x + c y + e, y' = b x + d y + f
   */
  const applyM = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];
  function mulM(A, B) { // A(B(p))
    return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
      A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  }
  function reflectM(L) { const x = L.n[0], y = L.n[1]; return [1 - 2 * x * x, -2 * x * y, -2 * x * y, 1 - 2 * y * y, 2 * L.c * x, 2 * L.c * y]; }
  const baseLayers = (poly) => [{ poly, M: [1, 0, 0, 1, 0, 0], up: true }];
  function solid(poly) { return poly.length >= 3 && Math.abs(area(poly)) > 1e-6; }
  /** 한 번 접기: 움직이지 않는 겹(kept), 움직이는 겹(flap, 접기 전 좌표), 접은 뒤(after) */
  function foldLayers(layers, L, keep) {
    const kept = [], flap = [], R = reflectM(L);
    layers.forEach((l, i) => {
      const k = clipHalf(l.poly, L, keep), f = clipHalf(l.poly, L, -keep);
      if (solid(k)) kept.push({ poly: k, M: l.M, up: l.up, z: i });
      if (solid(f)) flap.push({ poly: f, M: l.M, up: l.up, z: i });
    });
    const after = kept.map((l) => ({ poly: l.poly, M: l.M, up: l.up }))
      .concat(flap.slice().reverse().map((l) => ({ poly: l.poly.map((p) => reflectPt(L, p)), M: mulM(l.M, R), up: !l.up })));
    return { kept, flap, after };
  }
  function layersOf(poly, seq) { return seq.reduce((ls, s) => foldLayers(ls, s.line, s.keep).after, baseLayers(poly)); }

  /* ---------- 눈꽃 공방의 접는 방법 ---------- */
  function circlePoly(N, k) { const o = []; for (let i = 0; i < k; i++) { const a = (i / k) * 2 * Math.PI; o.push([N / 2 + (N / 2) * Math.cos(a), N / 2 + (N / 2) * Math.sin(a)]); } return o; }
  const STUDIO = {
    f2: { name: '2겹', folds: 1 }, f4: { name: '4겹', folds: 2 }, f8: { name: '8겹', folds: 3 }, f12: { name: '눈꽃 12겹', folds: 4 }
  };
  function studioSetup(mode, N) {
    N = N || 8;
    if (mode === 'f12') {
      const c = N / 2, thru = (deg) => { const a = (deg * Math.PI) / 180, n = [-Math.sin(a), Math.cos(a)]; return { n, c: n[0] * c + n[1] * c }; };
      const keepOf = (L, deg) => (side(L, [c + Math.cos((deg * Math.PI) / 180), c + Math.sin((deg * Math.PI) / 180)]) > 0 ? 1 : -1);
      const mk = (lineDeg, keepDeg) => { const line = thru(lineDeg); return { line, keep: keepOf(line, keepDeg) }; };
      return { N, base: circlePoly(N, 96), seq: [mk(0, -90), mk(-60, -90), mk(-120, -90), mk(-90, -75)] };
    }
    const folds = [{ kind: 'V', keep: 1 }, { kind: 'H', keep: -1 }, { kind: 'D2', keep: 1 }].slice(0, STUDIO[mode].folds);
    if (mode === 'f8') folds[2] = { kind: 'D1', keep: 1 };
    let st = computeStates(N, folds);
    if (!st) { folds[2] = { kind: 'D2', keep: 1 }; st = computeStates(N, folds); }
    return { N, base: sq(N), seq: st.steps.map((s) => ({ line: s.line, keep: s.keep })) };
  }

  /* ---------- 그림 완성: 반쪽 그림 ----------
   * 점은 [가운데 선에서의 거리 0~1, 위(-1)~아래(1)], 가운데 선 위에서 시작해 가운데 선 위에서 끝난다. c=1이면 부드럽게 잇는다. */
  const PICS = {
    butterfly: { name: '나비', c: 1, p: [[0, -.42], [.1, -.5], [.4, -.9], [.8, -.95], [.97, -.65], [.85, -.25], [.45, -.02], [.72, .2], [.8, .55], [.55, .82], [.25, .65], [.1, .4], [0, .55]] },
    heart: { name: '하트', c: 1, p: [[0, -.45], [.12, -.68], [.42, -.84], [.75, -.7], [.88, -.35], [.72, .08], [.35, .52], [0, .88]] },
    tree: { name: '크리스마스트리', p: [[0, -.95], [.38, -.45], [.2, -.45], [.6, .05], [.36, .05], [.85, .6], [.16, .6], [.16, .92], [0, .92]] },
    snowman: { name: '눈사람', c: 1, p: [[0, -.95], [.25, -.88], [.36, -.66], [.3, -.42], [.2, -.32], [.42, -.18], [.56, .1], [.52, .34], [.62, .52], [.6, .78], [.4, .94], [0, .95]] },
    star: { name: '별', p: [[0, -.95], [.23, -.3], [.92, -.28], [.37, .13], [.57, .8], [0, .4]] },
    house: { name: '집', p: [[0, -.9], [.9, -.1], [.66, -.1], [.66, .85], [.2, .85], [.2, .25], [0, .25]] },
    crown: { name: '왕관', p: [[0, -.75], [.3, -.05], [.62, -.55], [.66, -.05], [.95, -.4], [.8, .65], [0, .65]] },
    apple: { name: '사과', c: 1, p: [[0, -.55], [.12, -.66], [.45, -.75], [.78, -.5], [.85, -.05], [.68, .5], [.35, .85], [.1, .82], [0, .74]] },
    rocket: { name: '로켓', p: [[0, -.98], [.2, -.72], [.3, -.35], [.3, .2], [.65, .6], [.65, .88], [.26, .62], [.16, .62], [.1, .9], [0, .98]] },
    cat: { name: '고양이', p: [[0, -.42], [.3, -.42], [.72, -.9], [.86, -.15], [.84, .3], [.55, .7], [.2, .84], [0, .84]] },
    rabbit: { name: '토끼', c: 1, p: [[0, -.02], [.1, -.12], [.14, -.6], [.3, -.96], [.48, -.7], [.4, -.15], [.62, .1], [.7, .45], [.5, .8], [.2, .92], [0, .92]] },
    vase: { name: '꽃병', c: 1, p: [[0, -.85], [.42, -.85], [.4, -.7], [.24, -.45], [.3, -.2], [.66, .15], [.68, .5], [.42, .88], [.2, .9], [0, .9]] },
    tulip: { name: '튤립', p: [[0, -.62], [.2, -.4], [.5, -.92], [.52, -.35], [.32, -.02], [.1, .06], [.1, .45], [.5, .05], [.42, .5], [.1, .72], [.1, .95], [0, .95]] },
    gingerbread: { name: '쿠키 사람', c: 1, p: [[0, -.95], [.28, -.86], [.34, -.58], [.18, -.36], [.5, -.34], [.86, -.3], [.86, -.06], [.5, .02], [.36, .12], [.42, .5], [.58, .8], [.4, .96], [.18, .82], [0, .5]] }
  };
  function smoothOpen(p) { // 캣멀-롬
    const o = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      for (let k = 0; k < 6; k++) {
        const t = k / 6, t2 = t * t, t3 = t2 * t;
        o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
      }
    }
    o.push(p[p.length - 1]);
    return o.map((q) => [Math.max(0, q[0]), q[1]]);
  }
  /** 접힌 종이(가운데 x=N/2, keep 쪽)에 놓은 반쪽 그림 */
  function picItem(id, N, keep, o) {
    o = o || {};
    const d = PICS[id], raw = d.c ? smoothOpen(d.p) : d.p, R = N / 2 * 0.86;
    let pts = raw.map((p) => [p[0] * R * (o.sx || 1), p[1] * R * (o.flipY ? -1 : 1)]);
    if (o.inside) { pts = pts.map((p) => [N / 2 - p[0], p[1]]); } // 접힌 쪽과 열린 쪽을 바꾼 흔한 실수
    return { pts: dedupe(pts.map((p) => [N / 2 + keep * p[0], N / 2 + p[1]])), src: 0, name: 'pic', pic: id };
  }
  const PIC_IDS = Object.keys(PICS);
  /** level 1: 보기 3개, 2: 보기 4개, 3: 거꾸로(어떻게 오려야 하나) */
  function makePic(level, rng, used) {
    const N = 8, free = PIC_IDS.filter((p) => !used || !used.has('pic/' + p)), id = rng.pick(free.length ? free : PIC_IDS);
    const keep = level === 1 ? 1 : rng.pick([1, -1]), folds = [{ kind: 'V', keep }], line = computeStates(N, folds).steps[0].line;
    const items = [picItem(id, N, keep)], others = rng.shuffle(PIC_IDS.filter((p) => p !== id));
    const puz = { type: level === 3 ? 'picrev' : 'pic', N, folds, items, pic: id, tags: ['f1', 'pic'], id: 'pic/' + id, minFolds: 1 };
    const opts = [{ items, correct: true, name: PICS[id].name }];
    if (level === 3) {
      opts.push({ items: [picItem(id, N, keep, { inside: true })], why: '접힌 쪽과 열린 쪽이 바뀌었어요. 이렇게 오리면 그림이 둘로 갈라져요.' });
      opts.push({ items: [picItem(id, N, keep, { flipY: true })], why: '위아래가 뒤집혔어요. 펼쳐도 위아래는 그대로예요.' });
      opts.push(rng() < 0.6 ? { items: [picItem(id, N, keep, { sx: 0.5 })], why: '너무 홀쭉해요. 펼치면 폭이 딱 2배가 돼요.' }
        : { items: [picItem(others[0], N, keep)], why: '펼치면 ' + PICS[others[0]].name + ' 모양이 돼요.' });
    } else {
      const n = level === 1 ? 2 : 3;
      for (let i = 0; i < n; i++) opts.push({ items: [picItem(others[i], N, keep)], name: PICS[others[i]].name, why: '이건 ' + PICS[others[i]].name + ' 모양이에요. 접힌 종이의 바깥 테두리를 다시 따라가 봐요.' });
    }
    opts.forEach((o) => { if (level !== 3) o.items = unfold(o.items, [line]); });
    puz.choices = rng.shuffle(opts); puz.correctIndex = puz.choices.findIndex((c) => c.correct);
    return puz;
  }

  /* ---------- 구멍 수 맞히기 ---------- */
  function makeCount(level, rng, used) {
    for (let t = 0; t < 400; t++) {
      const n = level === 1 ? 1 : level === 2 ? rng.pick([1, 2, 2]) : rng.pick([2, 3, 3]);
      const k = level === 1 ? rng.pick([1, 1, 2]) : level === 2 ? rng.pick([1, 2]) : rng.pick([1, 2, 3]);
      const N = 8, rf = randomFolds(rng, N, n, { kinds: level === 3 ? KINDS : ['V', 'H'] });
      if (!rf) continue;
      const nm = level === 3 ? ['circle', 'heart', 'rtri', 'square'] : ['circle', 'heart', 'square'], size = level === 1 ? 1.5 : 0.8;
      const items = placeItems(rng, rf.st, { stamps: Array.from({ length: k }, () => rng.pick(nm)), size, grid: 0.25 });
      if (!items) continue;
      const lines = rf.st.steps.map((s) => s.line), all = unfold(items, lines);
      // 접는 선이나 종이 끝에 닿은 구멍은 세기 애매하므로 뺀다
      const inner = items.every((it) => rf.st.final.every((a, i, R) => { const u = unit(a, R[(i + 1) % R.length]); return it.pts.every((p) => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]) > 0.22); }));
      if (!inner || !all.every((it) => allInside(sq(N), it.pts))) continue;
      const ans = all.length;
      const puz = { type: 'count', N, folds: rf.folds, items, answer: ans, minFolds: n, tags: ['f' + n, 'count'] };
      puz.id = 'count/' + puzzleId(puz);
      if (used && used.has(puz.id)) continue;
      const opts = new Set([ans]), cand = rng.shuffle([k, ans / 2, ans * 2, k + n, ans + 1, ans - 1, ans + 2, k * 2 * n].filter((v) => v > 0 && Number.isInteger(v)));
      for (const v of cand) { if (opts.size >= (level === 1 ? 3 : 4)) break; opts.add(v); }
      puz.choices = [...opts].sort((a, b) => a - b).map((v) => ({ value: v, label: v + '개', correct: v === ans })); puz.correctIndex = puz.choices.findIndex((c) => c.correct);
      return puz;
    }
    return null;
  }

  /* ---------- 잘못 접은 곳 찾기 ---------- */
  function makeWrong(rng, used, count) {
    const N = 8, n = count || 3;
    for (let t = 0; t < 600; t++) {
      const good = randomFolds(rng, N, n, { kinds: KINDS }); if (!good) continue;
      const k = rng.int(n), alt = rng.pick(KINDS.filter((q) => q !== good.folds[k].kind));
      const bad = good.folds.map((f, i) => (i === k ? { kind: alt, keep: rng.pick([1, -1]) } : f)), target = creaseSig(N, good.folds), bs = creaseSig(N, bad);
      if (!bs || bs === target) continue;
      let only = true; // 다른 곳을 고쳐도 되면 답이 둘이라 버린다
      for (let j = 0; j < n && only; j++) if (j !== k) for (const kind of KINDS) for (const kp of [1, -1]) if (creaseSig(N, bad.map((f, i) => (i === j ? { kind, keep: kp } : f))) === target) only = false;
      if (!only) continue;
      const puz = { type: 'wrong', N, folds: good.folds, badFolds: bad, wrongAt: k, items: [], minFolds: n, tags: ['f' + n, 'wrong'], id: 'wrong/' + target + bs };
      if (used && used.has(puz.id)) continue;
      puz.choices = bad.map((f, i) => ({ step: i, correct: i === k })); puz.correctIndex = k;
      return puz;
    }
    return null;
  }

  /* ---------- 분수와 넓이 ---------- */
  function makeMeasure(kind, rng, used) {
    for (let t = 0; t < 300; t++) {
      const N = 12, n = 2 + rng.int(2), rf = randomFolds(rng, N, n, { kinds: KINDS }); if (!rf) continue;
      const whole = N * N, part = Math.abs(area(rf.st.final)), parts = Math.round(whole / part);
      if (Math.abs(whole / part - Math.pow(2, n)) > 1e-6) continue; // 딱 반씩 접힌 것만
      const items = placeItems(rng, rf.st, { stamps: [rng.pick(['circle', 'rtri', 'heart'])], size: 1.5, grid: 0.25 }); if (!items) continue;
      const puz = { type: 'measure', qtype: kind, N, folds: rf.folds, items, minFolds: n, tags: ['f' + n, 'measure'] };
      puz.id = kind + '/' + puzzleId(puz); if (used && used.has(puz.id)) continue;
      let ans, cand, lab;
      if (kind === 'frac') {
        puz.question = '다 접은 종이의 넓이는 처음 종이의 몇 분의 몇일까요?'; ans = parts; cand = [2, 4, 6, 8, 16, 3]; lab = (v) => '1/' + v;
        puz.explain = `반으로 접을 때마다 넓이가 1/2이 돼요. ${n}번 접었으니 ${Array(n).fill('1/2').join(' × ')} = 1/${parts}이에요.`;
      } else {
        const s = rng.pick([10, 12, 20]), h = rng.pick([1, 2, 3, 4]); ans = s * s - h * parts; lab = (v) => v + '㎠';
        cand = [s * s - h, s * s - h * n, s * s - (h * parts) / 2, s * s - h * parts * 2, s * s + h * parts];
        puz.question = `한 변이 ${s}cm인 정사각형 색종이예요. 접은 채로 넓이 ${h}㎠짜리 구멍을 1개 뚫었어요. 펼치면 남은 종이의 넓이는?`;
        puz.explain = `${n}번 접으면 ${parts}겹이라 구멍이 ${parts}개 생겨요. ${s}×${s} − ${h}×${parts} = ${ans}㎠예요.`;
      }
      const opts = new Set([ans]); for (const v of rng.shuffle(cand)) { if (opts.size >= 4) break; opts.add(v); }
      puz.choices = [...opts].sort((a, b) => a - b).map((v) => ({ label: lab(v), correct: v === ans })); puz.correctIndex = puz.choices.findIndex((c) => c.correct);
      return puz;
    }
    return null;
  }

  return {
    applyM, mulM, reflectM, baseLayers, foldLayers, layersOf, STUDIO, studioSetup, PICS, picItem, makePic, makeCount, makeWrong, makeMeasure,
    KINDS, KIND_NAME, DIR_SHAPES, STAGE1_SLOTS, STAGE2_FOLDS, WHY,
    makeRng, sq, area, bbox, centroid, foldLine, reflectPt, side, clipHalf, insideConvex, pointInPoly,
    applyFold, segmentIn, computeStates, unfoldStages, unfold, creaseSegments, creaseSig,
    shapePoly, makeStamp, cornerCut, notchCut, maskSig, sameResult,
    buildChoices, makeOne, generate, generateRound, tagsOf, puzzleId, describeRegion, foldLabel
  };
});
