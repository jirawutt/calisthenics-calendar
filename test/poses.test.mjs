import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/poses.js';
const { POSES, solve, dist, at, GROUND } = globalThis.CaliPoses;

const VIEWS = Object.entries(POSES).flatMap(([id, x]) => (x.side ? [[id, x], [`${id}/side`, x.side]] : [[id, x]]));

test('แขนขาถึงจุดที่ต้องแตะ และข้อต่อไม่ทะลุพื้นหรือหลุดกรอบภาพ', () => {
  const bad = [];
  for (const [id, x] of VIEWS) for (const k of ['a', 'b']) {
    const j = solve(x[k]);
    for (const [n, ls] of [['arm', j.arms], ['leg', j.legs]]) ls.forEach((l, i) => {
      const over = dist(l.a, l.b) - l.max;
      if (over > 2) bad.push(`${id}.${k} ${n}${i} ยาวเกิน ${over.toFixed(1)}`);
      for (const p of [l.a, l.m, l.b]) if (p[1] > GROUND + 1 || p[1] < -10 || p[0] < 10 || p[0] > 230) bad.push(`${id}.${k} ${n}${i} หลุดกรอบ ${p.map(v => v.toFixed(0))}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('ภาพเคลื่อนไหวเริ่มและจบตรงกับภาพนิ่ง และไม่กระโดดระหว่างทาง', () => {
  const bad = [], pts = j => [j.hip, j.neck, ...[...j.arms, ...j.legs].flatMap(l => [l.a, l.m, l.b])];
  for (const [id, x] of VIEWS) {
    if (!at(x, 0)) { assert.equal(id, 'cooldown'); continue; }
    const gap = (p, q) => Math.max(...pts(p).map((v, i) => dist(v, pts(q)[i])));
    if (gap(at(x, 0).j, solve(x.a)) > 2.5) bad.push(`${id} จุดเริ่ม ${gap(at(x, 0).j, solve(x.a)).toFixed(1)}`);
    if (gap(at(x, 1).j, solve(x.b)) > 2.5) bad.push(`${id} จุดจบ ${gap(at(x, 1).j, solve(x.b)).toFixed(1)}`);
    let prev = at(x, 0).j, low = 0;
    for (let i = 1; i <= 50; i++) {
      const j = at(x, i / 50).j;
      if (gap(j, prev) > 11) bad.push(`${id} กระโดดที่ ${i / 50} ${gap(j, prev).toFixed(1)}`);
      low = Math.max(low, ...pts(j).map(p => p[1] - GROUND)); prev = j;
    }
    if (low > 4 && !x.a.top) bad.push(`${id} ทะลุพื้น ${low.toFixed(1)}`);
  }
  assert.deepEqual(bad, []);
});

test('ท่า Back lever: แขนไม่ยืดระหว่างหมุนตัวรอบบาร์', () => {
  for (const id of ['skin-the-cat', 'tuck-back-lever', 'adv-tuck-back-lever', 'straddle-back-lever', 'back-lever']) for (let i = 0; i <= 100; i++) {
    const [, arm] = at(POSES[id], i / 100).j.arms, len = dist(arm.a, arm.b);
    assert.ok(len < 44, `${id} ที่ ${i / 100} แขนยาว ${len.toFixed(1)}`);
  }
});
