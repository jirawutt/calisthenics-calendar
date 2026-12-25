import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data.js';
import '../js/logic.js';
import '../js/poses.js';
import '../js/howto.js';

const { TRACKS, MOBILITY, DURATIONS, SESSIONS, TEMPLATES, EQUIPMENT, LEVELS } = globalThis.CaliData;
const L = globalThis.CaliLogic;

const state = (level = 'beginner', equipment = [], days = [1, 3, 5], minutes = 15) => ({ ...L.emptyState(), program: { start: '2026-12-01' }, profile: { level, equipment, days, minutes, mobility: L.autoMobility(days) } });
const log = (date, ex, sets, type = 'fullA') => ({ id: date + ex, date, type, startedAt: 1, endedAt: 2, items: [{ ex, sets }] });

test('ข้อมูลท่าถูกต้องและ id ไม่ซ้ำ', () => {
  const ids = TRACKS.flatMap(t => t.steps.map(s => s.id));
  assert.equal(new Set(ids).size, ids.length);
  const eq = EQUIPMENT.map(e => e.id);
  for (const t of TRACKS) {
    for (const s of t.steps) { assert.ok(s.lo < s.hi); assert.ok(s.req.flat().every(e => eq.includes(e))); }
    for (const l of LEVELS) { const i = t.start[l.id]; assert.ok(i === null || t.steps[i]); }
  }
  for (const s of Object.values(SESSIONS)) assert.ok(s.tracks.flat().every(t => L.trackById[t]));
  for (const [n, t] of Object.entries(TEMPLATES)) { assert.equal(t.length, +n); assert.ok(t.every(x => SESSIONS[x])); }
});

test('ทุกระดับ × ทุกชุดอุปกรณ์ ได้โปรแกรมอย่างน้อย 3 ท่าและใช้เฉพาะอุปกรณ์ที่มี', () => {
  const all = EQUIPMENT.map(e => e.id);
  for (let m = 0; m < 2 ** all.length; m++) {
    const eq = all.filter((_, i) => m & (1 << i));
    for (const l of LEVELS) for (const type of Object.keys(SESSIONS)) for (const min of Object.keys(DURATIONS)) for (const date of ['2026-12-28', '2027-01-01', '2027-01-04', '2027-01-08', '2027-01-15']) {
      const items = L.buildSession(type, state(l.id, eq, [1, 3, 5], +min), date);
      assert.ok(items.length >= 3, `${l.id} ${eq} ${type}`);
      if (type !== 'mobility') {
        assert.ok(L.sessionSeconds(items) <= min * 60, `เกินเวลา ${l.id} ${eq} ${type} ${min}`);
        assert.ok(items.every(i => i.planned >= 2), `น้อยกว่า 2 เซต ${l.id} [${eq}] ${type} ${min}`);
      } else assert.ok(L.estimateMinutes(items) <= 15);
      assert.ok(items.every(i => L.isAvailable(L.exById[i.ex], eq)));
    }
  }
});

test('ไม่มีบาร์จะถอยไปท่าที่ไม่ใช้อุปกรณ์ พอมีบาร์แล้วเปลี่ยนให้', () => {
  assert.equal(L.currentExercise('pull', state()).id, 'snow-angel');
  assert.equal(L.currentExercise('pull', state('beginner', ['bar'])).id, 'dead-hang');
  assert.equal(L.currentExercise('frontlever', state('advanced')), null);
});

test('band pull-up ต้องมีทั้งบาร์และยางยืด', () => {
  assert.equal(L.neighbor('scap-pull', 1, ['bar']).id, 'negative-pullup');
  assert.equal(L.neighbor('scap-pull', 1, ['bar', 'band']).id, 'band-pullup');
});

test('ตารางตามวันในสัปดาห์และการแก้เฉพาะวัน', () => {
  const s = state();
  assert.equal(L.plannedType('2026-12-25', s), 'fullC'); // ศุกร์
  assert.equal(L.plannedType('2026-12-27', s), null);
  s.overrides = { '2026-12-25': 'rest', '2026-12-26': 'push' };
  assert.equal(L.plannedType('2026-12-25', s), null);
  assert.equal(L.plannedType('2026-12-26', s), 'push');
});

test('คำแนะนำเลื่อนขั้นและลดขั้น', () => {
  const up = [log('2026-12-01', 'pushup', [15, 15, 15]), log('2026-12-03', 'pushup', [16, 15, 15])];
  assert.equal(L.advice('pushup', up), 'up');
  assert.equal(L.advice('pushup', up.slice(1)), null);
  assert.equal(L.advice('pushup', [up[0], log('2026-12-04', 'pushup', [15, 15, 12])]), null);
  assert.equal(L.advice('pushup', [up[0], log('2026-12-04', 'pushup', [15])]), null);
  const short = log('2026-12-04', 'pushup', [15, 15]); short.items[0].planned = 3; // ทำไม่ครบเซตตามแผน
  assert.equal(L.advice('pushup', [up[0], short]), null);
  assert.equal(L.advice('pushup', [log('2026-12-01', 'pushup', [5, 4]), log('2026-12-03', 'pushup', [6])]), 'down');
});

test('สถิติรายสัปดาห์ข้ามปีและนับวันซ้ำครั้งเดียว', () => {
  const logs = ['2026-12-21', '2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30'].map(d => log(d, 'squat', [12]));
  assert.deepEqual(L.weeklyCounts(logs, '2027-01-01', 2).map(w => w.count), [2, 2]);
  assert.equal(L.weekStreak(logs, '2027-01-01', 2), 2);
  assert.equal(L.weekStreak(logs, '2027-01-04', 2), 2); // สัปดาห์ใหม่ยังไม่ได้ฝึก สถิติไม่ขาด
  assert.equal(L.weekStreak(logs, '2027-01-11', 2), 0);
});

test('ไฟล์สำรอง: ไปกลับได้ และทิ้งค่าแปลกปลอม', () => {
  const s = state('advanced', ['rings']);
  s.logs = [log('2026-12-01', 'pushup', [10])];
  s.current = { push: 'pushup' };
  const back = L.parseBackup(JSON.stringify(s));
  assert.deepEqual(back.profile, s.profile);
  assert.deepEqual(back.current, s.current);
  assert.deepEqual(back.logs[0].items, s.logs[0].items);
  const bad = structuredClone(s);
  bad.logs.push(log('<img>', 'pushup', [1]), log('2026-12-02', 'constructor', [1]), log('2026-12-02', 'pushup', ['<b>']));
  bad.overrides = { '2026-12-02': 'toString' };
  const clean = L.parseBackup(JSON.stringify(bad));
  assert.equal(clean.logs.length, 1);
  assert.deepEqual(clean.overrides, {});
  assert.throws(() => L.parseBackup('x'));
  assert.throws(() => L.parseBackup('{}'));
});

test('ทุกท่ามีภาพและวิธีทำครบ', () => {
  const ids = [...Object.keys(L.exById), 'warmup', 'cooldown'];
  for (const id of ids) {
    const h = globalThis.CaliHow[id];
    assert.ok(globalThis.CaliPoses.POSES[id], `ไม่มีภาพ ${id}`);
    assert.ok(h && h.steps.length === 3 && h.warn && h.captions.length === 2, `วิธีทำไม่ครบ ${id}`);
  }
});

test('วัน Mobility อัตโนมัติไม่ทับวันฝึกและเหลือวันพัก', () => {
  assert.deepEqual(L.autoMobility([1, 3, 5]), [2, 6]);
  for (let m = 1; m < 127; m++) {
    const days = [0, 1, 2, 3, 4, 5, 6].filter(d => m & (1 << d)), mob = L.autoMobility(days);
    assert.ok(mob.every(d => !days.includes(d)));
    assert.ok(days.length + mob.length <= 6);
  }
  assert.equal(L.plannedType('2026-12-22', state()), 'mobility');
  assert.equal(L.plannedType('2026-11-30', state()), null); // ก่อนวันเริ่ม
});

test('ความก้าวหน้า 12 สัปดาห์', () => {
  const s = state();
  s.logs = [log('2026-11-30', 'squat', [12]), log('2026-12-02', 'squat', [12]), log('2026-12-02', 'pushup', [9]), log('2026-12-03', 'cat-cow', [10], 'mobility')];
  const p = L.programProgress(s, '2026-12-08');
  assert.deepEqual([p.strength, p.mobility, p.all, p.percent, p.week, p.ended], [1, 1, 60, 3, 2, false]);
  assert.equal(L.programProgress(s, '2027-02-22').week, 12);
  assert.equal(L.programProgress(s, '2027-02-23').ended, true);
});

test('ข้อมูลรุ่นก่อนเปิดได้และเติมค่าใหม่ให้', () => {
  const old = { v: 1, profile: { level: 'beginner', equipment: [], days: [1, 3, 5] }, current: {}, overrides: {}, logs: [log('2026-12-10', 'pushup', [9])], active: null, sound: true };
  const s = L.parseBackup(JSON.stringify(old));
  assert.deepEqual([s.profile.minutes, s.profile.mobility, s.program.start], [15, [2, 6], '2026-12-10']);
});

test('ทุกกลุ่มท่าหลักถูกฝึกภายใน 4 สัปดาห์ เมื่อฝึก 3 วันขึ้นไปต่อสัปดาห์', () => {
  for (const l of LEVELS) for (const min of [15, 30, 45]) for (const days of [[1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]]) {
    const s = state(l.id, EQUIPMENT.map(e => e.id), days, min), seen = new Set();
    for (let i = 0; i < 28; i++) {
      const d = L.addDays('2026-12-28', i), type = L.plannedType(d, s);
      if (type && type !== 'mobility') L.buildSession(type, s, d).forEach(it => seen.add(L.exById[it.ex].track));
    }
    const miss = TRACKS.filter(x => !x.skill && !seen.has(x.id)).map(x => x.id);
    assert.deepEqual(miss, [], `${l.id} ${min} นาที ${days.length} วัน`);
  }
});

test('ระดับเดิมยังเริ่มที่ท่าเดิม และไม่แนะนำให้ข้ามหลายขั้น', () => {
  const all = EQUIPMENT.map(e => e.id), at = (l, t) => L.currentExercise(t, state(l, all)).id;
  assert.deepEqual(['pull', 'dip', 'legs'].map(t => at('intermediate', t)), ['pullup', 'dip', 'bulgarian-squat']);
  assert.deepEqual(['pull', 'dip', 'legs'].map(t => at('advanced', t)), ['archer-pullup', 'ring-dip', 'pistol-squat']);
  assert.equal(L.neighbor('chair-dip', 1, ['bar'], 3), null);
  assert.equal(L.neighbor('scap-pull', 1, ['bar'], 3).id, 'negative-pullup');
});

test('Power tower นับเป็นบาร์ดึงข้อและบาร์คู่ ส่วนท่าพิงหลังต้องมี Power tower', () => {
  for (const t of TRACKS) for (const s of t.steps) {
    if (s.id !== 'chair-knee-raise') assert.equal(L.isAvailable(s, ['tower']), L.isAvailable(s, ['bar', 'dipbars']), s.id);
  }
  assert.equal(L.isAvailable(L.exById['chair-knee-raise'], ['bar', 'dipbars', 'rings']), false);
  assert.equal(L.neighbor('hollow-hold', 1, ['tower'], 3).id, 'chair-knee-raise');
  assert.equal(L.neighbor('hollow-hold', 1, ['parallettes'], 3).id, 'tuck-l-sit');
  assert.equal(L.currentExercise('core', state('intermediate', ['bar'])).id, 'hanging-knee-raise');
  assert.equal(L.currentExercise('core', state('advanced', ['dipbars'])).id, 'l-sit');
});

// ---------- เป้าหมายเน้น ----------
const START = '2026-12-28'; // วันจันทร์
const goals = [['pull', 'handstand'], ['push', 'handstand'], ...TRACKS.filter(t => t.skill).map(t => ['skill', t.id])];
const focused = (goal, skill, ...a) => ({ ...state(...a), focus: { goal, skill, start: START } });
const dayMasks = Array.from({ length: 126 }, (_, m) => [0, 1, 2, 3, 4, 5, 6].filter(d => (m + 1) & (1 << d))).filter(d => d.length <= 6);
const tracksOn = (s, d) => { const t = L.plannedType(d, s); return !t || t === 'mobility' ? null : L.buildSession(t, s, d); };

test('เป้าหมายเน้น: ไม่ติดกัน ไม่เกินเวลา ท่าเน้นขึ้นก่อน และยังฝึกส่วนอื่นทุกสัปดาห์', () => {
  const kinds = { ขา: ['legs', 'hinge', 'calf'], แกนกลาง: ['core', 'side', 'back'], ดัน: ['push', 'vpush', 'dip', 'handstand', 'planche'], ดึง: ['pull', 'row', 'frontlever', 'backlever'] }, lost = [];
  for (const [goal, skill] of goals) for (const l of LEVELS) for (const min of [15, 30, 45]) for (const eq of [[], ['tower'], EQUIPMENT.map(e => e.id)]) for (const days of dayMasks) {
    const s = focused(goal, skill, l.id, eq, days, min), f = L.focusTrack(s), name = `${goal} ${skill} ${l.id} ${min} [${eq}] วัน ${days}`;
    if (!f) continue;
    const plain = { ...s, focus: { ...s.focus, goal: 'balance' } };
    for (let w = 0; w < 4; w++) {
      const seen = new Set(), base = new Set(), on = [];
      for (let i = 0; i < 7; i++) {
        const d = L.addDays(START, w * 7 + i), items = tracksOn(s, d);
        if (!items) continue;
        tracksOn(plain, d).forEach(x => base.add(L.exById[x.ex].track));
        const ids = items.map(x => L.exById[x.ex].track);
        ids.forEach(x => seen.add(x));
        assert.equal(new Set(ids).size, ids.length, `ท่าซ้ำ ${name}`);
        assert.ok(items.length >= 3 && items.every(x => x.planned >= 2), `ท่าหรือเซตน้อยไป ${name}`);
        assert.ok(L.sessionSeconds(items) <= min * 60, `เกินเวลา ${name}`);
        if (goal === 'skill') assert.ok(ids.every(x => x === f || !L.trackById[x].skill), `หลายสกิล ${name}`);
        if (ids.includes(f)) { assert.equal(ids[0], f, name); on.push(i); }
      }
      assert.ok(on.length <= 3 && on.every(i => !on.includes((i + 1) % 7)), `ติดกัน ${name}`);
      if (days.length === 3 && days.every(d => !days.includes((d + 1) % 7))) assert.equal(on.length, 3, name);
      if (days.length >= 3) for (const [k, ids] of Object.entries(kinds)) if (ids.some(x => base.has(x)) && !ids.some(x => seen.has(x))) lost.push(`${k}: ${name}`);
    }
  }
  assert.equal(lost.length, 0, `ส่วนที่หายไปจากแผนกลาง ${lost.length} กรณี ${lost.filter((_, i) => i % Math.ceil(lost.length / 12) === 0).join(' | ')}`);
});

test('สมดุลและก่อนวันเริ่มรอบได้แผนเดิม วันที่เปลี่ยนโปรแกรมเองไม่ถูกแก้', () => {
  const base = state('intermediate', ['tower']), f = focused('pull', 'handstand', 'intermediate', ['tower']);
  assert.deepEqual(L.buildSession('fullB', f, '2026-12-23'), L.buildSession('fullB', base, '2026-12-23'));
  assert.notDeepEqual(L.buildSession('fullB', f, '2026-12-30'), L.buildSession('fullB', base, '2026-12-30'));
  f.overrides = { '2026-12-30': 'fullB' };
  assert.deepEqual(L.buildSession('fullB', f, '2026-12-30'), L.buildSession('fullB', base, '2026-12-30'));
  assert.equal(L.focusTrack(focused('skill', 'planche', 'beginner')), null);
});

test('สรุปรอบ 6 สัปดาห์', () => {
  const s = focused('pull', 'handstand', 'beginner', ['bar']);
  assert.deepEqual([L.focusReport(s, START).week, L.focusReport(s, START).target, L.focusReport(s, START).from], [1, 18, null]);
  s.logs = [log('2026-12-25', 'dead-hang', [99]), log('2027-01-08', 'scap-pull', [7, 9]), log('2026-12-28', 'dead-hang', [20, 18]), log('2027-01-04', 'dead-hang', [38]), log('2027-02-08', 'pullup', [4])];
  const r = L.focusReport(s, '2027-02-07');
  assert.deepEqual([r.days, r.week, r.ended, r.better], [3, 6, false, true]);
  assert.deepEqual([r.from.ex, r.from.best, r.to.ex, r.to.best], ['dead-hang', 20, 'scap-pull', 9]);
  assert.equal(L.focusReport(s, '2027-02-08').ended, true);
  assert.equal(L.focusReport(state(), START), null);
});

test('ไฟล์สำรองเก็บเป้าหมาย และข้อมูลเก่าเป็นแบบสมดุล', () => {
  const s = focused('skill', 'backlever', 'advanced', ['bar']);
  assert.deepEqual(L.parseBackup(JSON.stringify(s)).focus, s.focus);
  const old = structuredClone(s); delete old.focus;
  assert.equal(L.parseBackup(JSON.stringify(old)).focus.goal, 'balance');
  assert.equal(L.parseBackup(JSON.stringify({ ...s, focus: { goal: '<b>', skill: 'x' } })).focus.goal, 'balance');
});

test('นับการฝึกที่ยังไม่ได้สำรอง และข้อมูลเก่าถือว่ายังไม่เคยสำรอง', () => {
  const s = state();
  s.logs = [1, 2, 3].map(n => ({ ...log('2026-12-0' + n, 'squat', [12]), endedAt: n * 100 }));
  assert.equal(L.unsaved(s), 3);
  s.backedUp = 200;
  assert.equal(L.unsaved(s), 1);
  assert.equal(L.parseBackup(JSON.stringify(s)).backedUp, 200);
  delete s.backedUp;
  assert.equal(L.unsaved(L.parseBackup(JSON.stringify(s))), 3);
  assert.equal(L.parseBackup(JSON.stringify({ ...s, backedUp: '<b>' })).backedUp, 0);
});

test('ความรู้สึกหลังฝึก: หนักหรือเจ็บครั้งล่าสุดยังไม่ให้ขยับขั้น และเตือนเมื่อเจ็บซ้ำ', () => {
  const up = [log('2026-12-01', 'pushup', [15, 15]), log('2026-12-03', 'pushup', [15, 15])];
  assert.equal(L.advice('pushup', [{ ...up[0], feel: 'hard' }, up[1]]), 'up');
  assert.equal(L.advice('pushup', [up[0], { ...up[1], feel: 'hard' }]), 'hold');
  assert.equal(L.advice('pushup', [up[0], { ...up[1], feel: 'ok', pain: ['wrist'] }]), 'hold');
  assert.equal(L.advice('pushup', [up[0], { ...up[1], feel: 'easy', pain: [] }]), 'up');
  const p = (d, ...pain) => ({ ...log(d, 'squat', [12]), pain });
  assert.deepEqual(L.repeatPain([p('2026-12-05', 'knee'), p('2026-12-01', 'knee', 'back'), p('2026-12-03')]), ['knee']);
  assert.deepEqual(L.repeatPain([p('2026-12-01', 'knee'), p('2026-12-02', 'knee'), p('2026-12-03'), p('2026-12-04')]), []);
  assert.deepEqual(L.repeatPain([log('2026-12-01', 'squat', [12])]), []);
});

test('ไฟล์สำรองเก็บความรู้สึก และทิ้งค่าที่ไม่รู้จัก', () => {
  const s = state();
  s.logs = [{ ...log('2026-12-01', 'squat', [12]), feel: 'hard', pain: ['knee', '<b>'] }, { ...log('2026-12-02', 'squat', [12]), feel: 'toString', pain: 'x' }];
  const [a, b] = L.parseBackup(JSON.stringify(s)).logs;
  assert.deepEqual([a.feel, a.pain, b.feel, b.pain], ['hard', ['knee'], undefined, undefined]);
});
