// สคริปต์ธรรมดา (ไม่ใช่ ES module) เพื่อให้เปิด index.html จากไฟล์ได้โดยไม่ต้องมีเซิร์ฟเวอร์
(() => {
const { TRACKS, MOBILITY, SESSIONS, DURATIONS, TEMPLATES, EQUIPMENT, LEVELS } = globalThis.CaliData;
const WEEKS = 12;
const trackById = Object.fromEntries(TRACKS.map(t => [t.id, t]));
const exById = Object.fromEntries([
  ...TRACKS.flatMap(t => t.steps.map(s => [s.id, { ...s, track: t.id }])),
  ...MOBILITY.map(m => [m.id, { ...m, track: null }]),
]);

// ---------- วันที่ (เวลาท้องถิ่นทั้งหมด) ----------
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = fromISO(s); d.setDate(d.getDate() + n); return iso(d); };
const weekStart = s => addDays(s, -((fromISO(s).getDay() + 6) % 7)); // สัปดาห์เริ่มวันจันทร์

// ---------- เลือกท่า ----------
const INCLUDES = { tower: ['bar', 'dipbars'] }; // อุปกรณ์ที่มีชิ้นอื่นอยู่ในตัว
const isAvailable = (ex, equipment) =>
  ex.req.length === 0 || ex.req.some(all => all.every(e => equipment.some(own => own === e || INCLUDES[own]?.includes(e))));

// ท่าปัจจุบันของกลุ่ม ถ้าอุปกรณ์ไม่ครบจะถอยไปท่าที่ง่ายกว่าซึ่งทำได้
function currentExercise(trackId, state) {
  const t = trackById[trackId];
  const { level, equipment } = state.profile;
  let i = t.steps.findIndex(s => s.id === state.current[trackId]);
  if (i < 0) i = t.start[level];
  if (i == null) return null;
  for (; i >= 0; i--) if (isAvailable(t.steps[i], equipment)) return exById[t.steps[i].id];
  return null;
}

function neighbor(exId, dir, equipment, maxGap = Infinity) {
  const steps = trackById[exById[exId].track].steps;
  const from = steps.findIndex(s => s.id === exId);
  for (let i = from + dir; i >= 0 && i < steps.length && Math.abs(i - from) <= maxGap; i += dir) {
    if (isAvailable(steps[i], equipment)) return exById[steps[i].id];
  }
  return null;
}

// ---------- ตารางฝึก ----------
function plannedType(date, state) {
  const o = state.overrides[date];
  if (o) return o === 'rest' ? null : o;
  if (date < state.program.start) return null;
  const wd = fromISO(date).getDay(), order = d => (d + 6) % 7;
  if (state.profile.mobility.includes(wd)) return 'mobility';
  const days = [...state.profile.days].sort((a, b) => order(a) - order(b));
  const i = days.indexOf(wd);
  return i < 0 ? null : TEMPLATES[days.length][i];
}

// วัน Mobility อัตโนมัติ: ไม่เกิน 2 วัน เลือกวันว่างที่อยู่ถัดจากวันฝึกก่อน
function autoMobility(days) {
  const free = [1, 2, 3, 4, 5, 6, 0].filter(d => !days.includes(d));
  const after = free.filter(d => days.includes((d + 6) % 7));
  const pick = after.length > 2 ? [after[0], after.at(-1)] : [...after, ...free.filter(d => !after.includes(d))];
  return pick.slice(0, Math.min(2, free.length - 1));
}

const setSeconds = ex => {
  const work = ex.unit === 'sec' ? (ex.lo + ex.hi) / 2 : (ex.lo + ex.hi) / 2 * 3;
  return Math.max(20, work) * (ex.side ? 2 : 1);
};
const FIXED = 300; // warm-up 3 นาที + cool-down 2 นาที
function sessionSeconds(items) {
  const mobility = items.every(it => !exById[it.ex].track);
  const work = items.reduce((a, it) => a + it.planned * (setSeconds(exById[it.ex]) + it.rest), 0);
  return mobility ? work + items.length * 25 : work + FIXED - (items.at(-1)?.rest || 0);
}
const estimateMinutes = items => Math.ceil(sessionSeconds(items) / 60);

// ลำดับการสลับ: เปลี่ยนทุกสัปดาห์ และครึ่งหลังของสัปดาห์ไม่ซ้ำกับครึ่งแรก
function turn(date) {
  if (!date) return 0;
  const week = Math.round((fromISO(weekStart(date)) - new Date(2024, 0, 1)) / 6048e5);
  return Math.max(0, week) + ((fromISO(date).getDay() + 6) % 7 >= 3 ? 1 : 0);
}

function buildSession(type, state, date) {
  if (type === 'mobility') return MOBILITY.map(m => ({ ex: m.id, planned: m.sets, lo: m.lo, hi: m.hi, rest: 0, sets: [] }));
  const { minutes } = state.profile, d = DURATIONS[minutes];
  const items = SESSIONS[type].tracks
    .map(id => (Array.isArray(id) ? id[turn(date) % id.length] : id))
    .filter(id => d.skill || !trackById[id].skill)
    .map(id => currentExercise(id, state)).filter(Boolean).slice(0, d.count)
    .map(ex => ({ ex: ex.id, planned: d.sets, lo: ex.lo, hi: ex.hi, rest: d.rest, sets: [] }));
  // ปรับให้พอดีเวลา: ลดเวลาพักก่อน แล้วค่อยลดเซตจากท่าท้ายๆ
  const over = () => sessionSeconds(items) > minutes * 60;
  while (over() && items[0].rest > 30) items.forEach(it => { it.rest -= 5; });
  while (over()) {
    const max = Math.max(...items.map(i => i.planned));
    if (max <= 2 && items.length > 3) { items.pop(); continue; } // ตัดท่าท้ายดีกว่าเหลือท่าละเซตเดียว
    if (max === 1) break;
    items.findLast(i => i.planned === max).planned--;
  }
  return items;
}

// ---------- รอบ 12 สัปดาห์ ----------
function programProgress(state, today) {
  const { start } = state.program, end = addDays(start, WEEKS * 7);
  const inside = l => l.date >= start && l.date < end;
  const count = ok => new Set(state.logs.filter(l => inside(l) && ok(l)).map(l => l.date)).size;
  const total = { strength: state.profile.days.length * WEEKS, mobility: state.profile.mobility.length * WEEKS };
  const strength = Math.min(total.strength, count(l => l.type !== 'mobility'));
  const mobility = Math.min(total.mobility, count(l => l.type === 'mobility'));
  const all = total.strength + total.mobility;
  const day = Math.round((fromISO(today) - fromISO(start)) / 864e5);
  return { strength, mobility, total, all, done: strength + mobility, percent: Math.round((strength + mobility) / all * 100),
    week: Math.floor(day / 7) + 1, weeks: WEEKS, ended: today >= end, notStarted: today < start };
}

// ---------- ประวัติ ----------
function history(exId, logs) {
  return logs
    .flatMap(l => l.items.filter(i => i.ex === exId && i.sets.length).map(i => ({ date: l.date, at: l.endedAt, sets: i.sets, planned: i.planned, best: Math.max(...i.sets) })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
}

// 'up' = ทำถึงเป้าบนครบทุกเซตตามแผนสองครั้งล่าสุด (อย่างน้อย 2 เซต), 'down' = เซตที่ดีที่สุดยังไม่ถึงเป้าล่างสองครั้งล่าสุด
function advice(exId, logs) {
  const last = history(exId, logs).slice(-2);
  if (last.length < 2) return null;
  const { lo, hi } = exById[exId];
  if (last.every(h => h.sets.length >= Math.max(2, h.planned || 0) && h.sets.every(n => n >= hi))) return 'up';
  if (last.every(h => h.best < lo)) return 'down';
  return null;
}

const trainedDays = logs => new Set(logs.map(l => l.date));

function weeklyCounts(logs, today, weeks = 8) {
  const days = [...trainedDays(logs)];
  const cur = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(cur, (i - weeks + 1) * 7), end = addDays(start, 7);
    return { start, count: days.filter(d => d >= start && d < end).length };
  });
}

// สัปดาห์ติดต่อกันที่ฝึกครบเป้า สัปดาห์นี้ที่ยังไม่จบจะไม่ทำให้สถิติขาด
function weekStreak(logs, today, goal) {
  const perWeek = {};
  for (const d of trainedDays(logs)) { const w = weekStart(d); perWeek[w] = (perWeek[w] || 0) + 1; }
  let w = weekStart(today), n = 0;
  if ((perWeek[w] || 0) >= goal) n++;
  for (w = addDays(w, -7); (perWeek[w] || 0) >= goal; w = addDays(w, -7)) n++;
  return n;
}

// ---------- ข้อมูลที่บันทึก ----------
const emptyState = () => ({ v: 1, profile: null, program: null, current: {}, overrides: {}, logs: [], active: null, sound: true });

const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(fromISO(s)) === s;
const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// ตรวจไฟล์สำรองก่อนนำเข้า รับเฉพาะค่าที่แอปรู้จัก
function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('ไฟล์นี้ไม่ใช่ JSON ที่อ่านได้'); }
  if (!isObj(raw) || raw.v !== 1 || !isObj(raw.profile) || !Array.isArray(raw.logs)) throw new Error('ไฟล์นี้ไม่ใช่ข้อมูลสำรองของแอปนี้');
  const p = raw.profile;
  const days = [...new Set(Array.isArray(p.days) ? p.days : [])].filter(d => Number.isInteger(d) && d >= 0 && d <= 6);
  if (!LEVELS.some(l => l.id === p.level) || days.length < 1 || days.length > 6) throw new Error('ข้อมูลโปรไฟล์ในไฟล์ไม่ครบ');
  const s = emptyState();
  s.profile = { level: p.level, days, equipment: EQUIPMENT.map(e => e.id).filter(e => Array.isArray(p.equipment) && p.equipment.includes(e)) };
  s.profile.minutes = Object.hasOwn(DURATIONS, p.minutes) ? Number(p.minutes) : 15;
  s.profile.mobility = Array.isArray(p.mobility)
    ? [...new Set(p.mobility)].filter(d => Number.isInteger(d) && d >= 0 && d <= 6 && !days.includes(d)) : autoMobility(days);
  s.sound = raw.sound !== false;
  for (const t of TRACKS) { const id = raw.current?.[t.id]; if (t.steps.some(x => x.id === id)) s.current[t.id] = id; }
  for (const [d, o] of Object.entries(isObj(raw.overrides) ? raw.overrides : {})) {
    if (isDate(d) && (o === 'rest' || Object.hasOwn(SESSIONS, o))) s.overrides[d] = o;
  }
  s.logs = raw.logs.flatMap((l, i) => {
    if (!isObj(l) || !isDate(l.date) || !Object.hasOwn(SESSIONS, l.type) || !Array.isArray(l.items)) return [];
    const items = l.items.flatMap(it => {
      if (!isObj(it) || !Object.hasOwn(exById, it.ex) || !Array.isArray(it.sets)) return [];
      const sets = it.sets.filter(n => Number.isInteger(n) && n > 0 && n < 10000);
      return sets.length ? [{ ex: it.ex, sets, ...(Number.isInteger(it.planned) ? { planned: it.planned } : {}) }] : [];
    });
    const endedAt = Number(l.endedAt) || 0;
    return items.length ? [{ id: `import-${i}-${endedAt}`, date: l.date, type: l.type, startedAt: Number(l.startedAt) || endedAt, endedAt, items }] : [];
  });
  // ข้อมูลรุ่นก่อนยังไม่มีวันเริ่มโปรแกรม ให้นับจากการฝึกครั้งแรก
  const first = s.logs.map(l => l.date).sort()[0];
  s.program = { start: isDate(raw.program?.start) ? raw.program.start : first || iso(new Date()) };
  return s;
}

globalThis.CaliLogic = { trackById, exById, iso, fromISO, addDays, weekStart, isAvailable, currentExercise, neighbor, plannedType, buildSession, estimateMinutes, history, advice, weeklyCounts, weekStreak, emptyState, parseBackup, autoMobility, sessionSeconds, programProgress, isDate };
})();
