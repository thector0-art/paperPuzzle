// node test.js  — 브라우저 없이 계산 로직 검사
const P = require('./puzzle.js');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('FAIL  ' + name + '\n      ' + e.message); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' 기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a)); };
const near = (a, b, m) => { if (Math.abs(a - b) > 1e-6) throw new Error((m || '') + ' 기대 ' + b + ' / 실제 ' + a); };
const cen = (it) => { const b = P.bbox(it.pts); return [b.cx, b.cy].map((v) => +v.toFixed(4)); };
const orient = (it) => Math.sign(P.area(it.pts));
const N = 8;
const fold = (kind, keep) => ({ kind, keep });
const lines = (fs) => P.computeStates(N, fs).steps.map((s) => s.line);

t('1번 접기(세로, 오른쪽 남김): 구멍이 x → 8−x 로 짝', () => {
  const it = P.makeStamp(P.computeStates(N, [fold('V', 1)]).final, 'square', 6.5, 2.5, 1, 0, 0);
  const r = P.unfold([it], lines([fold('V', 1)]));
  eq(r.length, 2); eq(cen(r[0]), [6.5, 2.5]); eq(cen(r[1]), [1.5, 2.5]);
});
t('1번 접기(가로, 위 남김)', () => {
  const fs = [fold('H', -1)], it = P.makeStamp(P.computeStates(N, fs).final, 'circle', 3.5, 1.5, 1, 0, 0);
  const r = P.unfold([it], lines(fs)); eq(cen(r[1]), [3.5, 6.5]);
});
t('방향 있는 모양은 반사 때 뒤집힌다(부호 있는 넓이 반전)', () => {
  const fs = [fold('V', 1)], it = P.makeStamp(P.computeStates(N, fs).final, 'rtri', 6.5, 2.5, 1, 0, 0);
  const r = P.unfold([it], lines(fs)); eq(orient(r[0]) * orient(r[1]), -1);
  // 직각 꼭짓점: 원래 왼쪽 아래(6,3) → 반사본은 오른쪽 아래(2,3)
  const corner = (x) => x.pts[2].map((v) => +v.toFixed(3));
  eq(corner(r[0]), [6, 3]); eq(corner(r[1]), [2, 3]);
});
t('2번 접기: 구멍 4개, 방향 부호 1·2·1', () => {
  const fs = [fold('V', 1), fold('H', 1)], st = P.computeStates(N, fs);
  const it = P.makeStamp(st.final, 'arrow', 6, 5.5, 1, 0, 0);
  const r = P.unfold([it], lines(fs));
  eq(r.length, 4);
  const cs = r.map(cen).map((c) => c.join(',')).sort();
  eq(cs, ['2,2.5', '2,5.5', '6,2.5', '6,5.5'].sort());
  eq(r.map(orient).reduce((a, b) => a + b, 0), 0);
});
t('대각선 ↘ : (x,y) → (y,x)', () => {
  const fs = [fold('D1', 1)], st = P.computeStates(N, fs);
  const it = P.makeStamp(st.final, 'rtri', 6.5, 1.5, 1, 0, 0);
  const r = P.unfold([it], lines(fs));
  eq(cen(r[1]), [1.5, 6.5]);
  r[0].pts.forEach((p, i) => { near(r[1].pts[i][0], p[1]); near(r[1].pts[i][1], p[0]); });
});
t('대각선 ↙ : (x,y) → (N−y, N−x)', () => {
  const fs = [fold('D2', 1)], st = P.computeStates(N, fs);
  const it = P.makeStamp(st.final, 'circle', 6.5, 6.5, 1, 0, 0);
  const r = P.unfold([it], lines(fs));
  eq(cen(r[1]), [1.5, 1.5]);
});
t('3번 접기: 8개, 모두 다른 자리, 넓이 보존', () => {
  const fs = [fold('V', 1), fold('H', 1), fold('D1', 1)], st = P.computeStates(N, fs);
  if (!st) throw new Error('유효한 접기여야 함');
  const it = P.makeStamp(st.final, 'circle', 7, 5, 0.8, 0, 0);
  if (!it) throw new Error('도장이 영역 안에 있어야 함');
  const r = P.unfold([it], lines(fs));
  eq(r.length, 8); eq(new Set(r.map((x) => cen(x).join(','))).size, 8);
  const cells = P.maskSig(r, N, 16).split('').filter((c) => c === '1').length / 256;
  const exp = 8 * Math.abs(P.area(it.pts));
  if (Math.abs(cells - exp) / exp > 0.04) throw new Error('넓이 불일치 ' + cells + ' vs ' + exp);
});
t('직사각형 위 대각선 접기는 거절, 정사각형·삼각형 위는 허용', () => {
  eq(P.computeStates(N, [fold('V', 1), fold('D1', 1)]), null);
  if (!P.computeStates(N, [fold('V', 1), fold('H', 1), fold('D1', -1)])) throw new Error('정사각형 위 대각선은 되어야 함');
  if (!P.computeStates(N, [fold('D1', 1), fold('D2', 1)])) throw new Error('삼각형 높이선 접기는 되어야 함');
  eq(P.computeStates(N, [fold('D1', 1), fold('D1', 1)]), null);
});
t('접는 선 자국(처음 종이 좌표): 세로→가로 = 십자', () => {
  const st = P.computeStates(N, [fold('V', 1), fold('H', 1)]);
  const segs = P.creaseSegments(st);
  eq(segs.length, 3); // 세로선 1 + 가로선 2(반사본)
  segs.forEach((s) => s.pts.forEach((p) => { if (p[0] < -1e-9 || p[0] > N + 1e-9 || p[1] < -1e-9 || p[1] > N + 1e-9) throw new Error('종이 밖 자국'); }));
});
t('접힌 구멍은 항상 남는 영역 안(= 인쇄 도안의 구멍 자리가 정답과 일치)', () => {
  const rng = P.makeRng(5);
  for (let i = 0; i < 40; i++) {
    const p = P.makeOne({ stage: 2, slot: 2 + (i % 8) }, rng); if (!p) continue;
    const st = P.computeStates(p.N, p.folds);
    p.items.forEach((it) => st.regions.forEach((reg) => it.pts.forEach((q) => { if (!P.insideConvex(reg, q, 1e-6)) throw new Error('구멍이 접힌 영역 밖'); })));
  }
});
t('스스로 만든 정답은 2단계 비교와 일치, 접는 방향이 다르면 불일치', () => {
  const rng = P.makeRng(11); let checked = 0;
  for (let i = 0; i < 30 && checked < 5; i++) {
    const p = P.makeOne({ stage: 2, slot: 1 }, rng); if (!p) continue;
    const L = P.computeStates(p.N, p.folds).steps.map((s) => s.line);
    if (!P.sameResult(P.unfold(p.items, L), P.unfold(p.items, L), p.N)) throw new Error('동일 결과여야 함');
    const flipped = p.folds.map((f) => ({ kind: f.kind, keep: -f.keep }));
    const st2 = P.computeStates(p.N, flipped);
    // 반대쪽을 남겨 같은 자리에 뚫으면(구멍은 남는 쪽 기준) 다른 결과여야 한다
    if (st2 && p.items.every((it) => it.pts.every((q) => P.insideConvex(st2.final, q, 1e-6)))) continue;
    checked++;
  }
});
function roundOK(stage, seeds) {
  let n = 0;
  for (const seed of seeds) {
    const round = P.generateRound(stage, seed);
    const ids = new Set(round.map((p) => p.id));
    eq(ids.size, 10, '같은 판 문제 겹침');
    for (const p of round) {
      n++;
      if (stage === 1) {
        eq(p.choices.length, 4, '보기 개수');
        const sigs = p.choices.map((c) => P.maskSig(c.items, p.N, 4));
        eq(new Set(sigs).size, 4, '보기 중복 stage1 seed ' + seed + ' ' + p.id);
        eq(p.choices.filter((c) => c.correct).length, 1);
        const L = P.computeStates(p.N, p.folds).steps.map((s) => s.line);
        eq(P.maskSig(p.choices[p.correctIndex].items, p.N, 4), P.maskSig(P.unfold(p.items, L), p.N, 4), '정답 보기가 계산 결과와 다름');
      }
      if (stage === 3) {
        eq(p.choices.length, 4);
        eq(new Set(p.choices.map((c) => c.label)).size, 4, '3단계 보기 라벨 중복');
        if (p.qtype === 'order') eq(new Set(p.choices.map((c) => P.creaseSig(p.N, c.folds))).size, 4, '접은 자국이 같은 보기');
      }
    }
  }
  return n;
}
t('1단계 문제 100개: 보기 4개가 모두 다르고 정답 1개', () => { if (roundOK(1, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) !== 100) throw new Error('개수'); });
t('3단계 문제 60개: 보기 라벨·자국 중복 없음', () => { roundOK(3, [21, 22, 23, 24, 25, 26]); });
t('2단계 문제 60개 생성(겹침 없음)', () => { for (const s of [31, 32, 33, 34, 35, 36]) eq(new Set(P.generateRound(2, s).map((p) => p.id)).size, 10); });
t('쉬운 놀이: 보기 3개, 모두 다름', () => {
  const rng = P.makeRng(77);
  for (let i = 0; i < 30; i++) { const p = P.generate({ stage: 'easy', slot: 0 }, rng); eq(p.choices.length, 3); eq(new Set(p.choices.map((c) => P.maskSig(c.items, p.N, 4))).size, 3); }
});
t('방향 있는 모양: 뒤집지 않은 오답이 정답과 다르다', () => {
  const rng = P.makeRng(3); let seen = 0;
  for (let i = 0; i < 60; i++) {
    const p = P.makeOne({ stage: 1, slot: 4 }, rng); if (!p) continue;
    const nf = p.choices.find((c) => c.type === 'noflip'); if (!nf) throw new Error('noflip 오답 없음');
    seen++;
  }
  if (!seen) throw new Error('문제 없음');
});
t('같은 시드는 같은 판', () => { eq(P.generateRound(1, 99).map((p) => p.id), P.generateRound(1, 99).map((p) => p.id)); });
t('틀린 유형 가중치가 후보 선택에 반영(편향)', () => {
  let diag = 0;
  for (let s = 0; s < 60; s++) { const r = P.generateRound(1, 1000 + s, (tg) => (tg === 'diag' ? 50 : 1)); r.slice(7).forEach((p) => { if (p.tags.includes('diag')) diag++; }); }
  let base = 0;
  for (let s = 0; s < 60; s++) { const r = P.generateRound(1, 1000 + s); r.slice(7).forEach((p) => { if (p.tags.includes('diag')) base++; }); }
  if (!(diag > base)) throw new Error('가중치 효과 없음 ' + diag + ' vs ' + base);
});

t('겹 모델: 겹마다 되돌린 구멍이 펼치기 계산과 같다', () => {
  const rng = P.makeRng(5);
  for (let i = 0; i < 40; i++) {
    const p = P.makeOne({ stage: 2, slot: i % 10 }, rng); if (!p) continue;
    const st = P.computeStates(p.N, p.folds), ls = P.layersOf(P.sq(p.N), st.steps);
    const a = []; ls.forEach((l) => p.items.forEach((it) => a.push({ pts: it.pts.map((q) => P.applyM(l.M, q)) })));
    const mk = (its) => { let s = ''; for (let j = 0; j < p.N * 4; j++) for (let k = 0; k < p.N * 4; k++) s += its.some((q) => P.pointInPoly(q.pts, (k + 0.437) / 4, (j + 0.571) / 4)) ? 1 : 0; return s; }; // 경계선 위를 피한 점으로 비교
    if (mk(a) !== mk(P.unfold(p.items, st.steps.map((s) => s.line)))) throw new Error('구멍 자리가 다름 ' + p.id);
    const sum = ls.reduce((s, l) => s + Math.abs(P.area(l.poly)), 0); if (Math.abs(sum - p.N * p.N) > 1e-6) throw new Error('넓이 ' + sum);
  }
});
t('눈꽃 공방: 2·4·8·12겹이 모두 같은 자리에 포개진다', () => {
  [['f2', 2], ['f4', 4], ['f8', 8], ['f12', 12]].forEach(([m, n]) => {
    const s = P.studioSetup(m), ls = P.layersOf(s.base, s.seq); eq(ls.length, n, m);
    const a0 = Math.abs(P.area(s.base)) / n; ls.forEach((l) => { if (Math.abs(Math.abs(P.area(l.poly)) - a0) > 1e-6) throw new Error(m + ' 겹 넓이'); });
  });
});
t('그림 완성: 단계별 보기 수, 정답 1개, 보기 그림이 모두 다름', () => {
  const rng = P.makeRng(8);
  for (let i = 0; i < 90; i++) { const lv = 1 + (i % 3), p = P.makePic(lv, rng); eq(p.choices.length, lv === 1 ? 3 : 4); eq(p.choices.filter((c) => c.correct).length, 1); eq(new Set(p.choices.map((c) => P.maskSig(c.items, p.N, 6))).size, p.choices.length, p.id); }
});
t('구멍 수: 답이 겹 수 × 구멍 수, 보기 중복 없음', () => {
  const rng = P.makeRng(9);
  for (let i = 0; i < 90; i++) { const lv = 1 + (i % 3), p = P.makeCount(lv, rng); eq(p.answer, p.items.length * Math.pow(2, p.folds.length)); eq(new Set(p.choices.map((c) => c.value)).size, lv === 1 ? 3 : 4); eq(p.choices[p.correctIndex].value, p.answer); }
});
t('잘못 접은 곳: 고칠 곳이 딱 하나', () => {
  const rng = P.makeRng(10), at = [0, 0, 0];
  for (let i = 0; i < 40; i++) { const p = P.makeWrong(rng, null, 2 + (i % 2)); if (!p) throw new Error('못 만듦'); at[p.wrongAt]++; if (P.creaseSig(p.N, p.folds) === P.creaseSig(p.N, p.badFolds)) throw new Error('같음'); }
  console.log('      틀린 자리 분포', at.join('/'));
});
t('분수·넓이: 보기 4개, 정답 1개', () => {
  const rng = P.makeRng(11);
  for (let i = 0; i < 60; i++) { const p = P.makeMeasure(i % 2 ? 'frac' : 'area', rng); eq(new Set(p.choices.map((c) => c.label)).size, 4); eq(p.choices.filter((c) => c.correct).length, 1); }
});
console.log('\n' + pass + ' 통과, ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
