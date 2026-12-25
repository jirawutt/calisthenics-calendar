// สคริปต์ธรรมดา (ไม่ใช่ ES module) เพื่อให้เปิด index.html จากไฟล์ได้โดยไม่ต้องมีเซิร์ฟเวอร์
(() => {
const { TRACKS, MOBILITY, SESSIONS, DURATIONS, TEMPLATES, EQUIPMENT, LEVELS, GOALS, KINDS, FEELS, PAINS } = globalThis.CaliData;
const WEEKS = 12, FOCUS_WEEKS = 6;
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

// ---------- เป้าหมายเน้น ----------
// กลุ่มท่าที่กำลังเน้น, null = สมดุล หรือสกิลที่เลือกยังฝึกไม่ได้
function focusTrack(state) {
  const f = state.focus, id = f && (f.goal === 'skill' ? f.skill : GOALS.find(g => g.id === f.goal)?.track);
  return id && currentExercise(id, state) ? id : null;
}

// วันในสัปดาห์ที่ฝึกท่าที่เน้น: ไม่เกิน 3 วัน ไม่ติดกัน และเลือกวันที่แผนกลางมีท่านั้นอยู่แล้วก่อน
function focusDays(state) {
  const f = focusTrack(state);
  if (!f) return [];
  const days = [...state.profile.days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7);
  const own = days.map((_, i) => SESSIONS[TEMPLATES[days.length][i]].tracks.flat().includes(f));
  let best = [], top = -1;
  for (let m = 1; m < 2 ** days.length; m++) {
    const idx = days.map((_, i) => i).filter(i => m & (1 << i)), pick = idx.map(i => days[i]);
    if (pick.length > 3 || pick.some(d => pick.includes((d + 1) % 7))) continue;
    const natural = idx.filter(i => own[i]).length, score = (natural + pick.length) * 10 + natural;
    if (score > top) { top = score; best = pick; }
  }
  return best;
}

// ลดหนึ่งท่าโดยเลือกท่าท้ายที่มีหมวดเดียวกันอยู่แล้วก่อน ขาและแกนกลางจะได้ไม่หาย (ท่าแรกไม่ถูกลด)
function dropOne(list, track) {
  const kind = x => KINDS[track(x)], same = (x, i) => i > 0 && list.filter(y => kind(y) === kind(x)).length > 1;
  const i = list.findLastIndex(same);
  list.splice(i < 0 ? list.length - 1 : i, 1);
}

// กลุ่มท่าของวันนั้น เรียงตามลำดับที่จะฝึก
function sessionTracks(type, state, date) {
  const d = DURATIONS[state.profile.minutes], can = id => currentExercise(id, state);
  const all = SESSIONS[type].tracks.map(id => (Array.isArray(id) ? id[turn(date) % id.length] : id)).filter(can);
  const plain = all.filter(id => d.skill || !trackById[id].skill), f = focusTrack(state);
  // วันที่ผู้ใช้เปลี่ยนโปรแกรมเองให้ทำตามที่เลือก
  if (!f || !date || date < state.focus.start || state.overrides[date]) return { ids: plain.slice(0, d.count), focus: null, adjusted: false };
  const ids = plain.filter(id => id !== f && !(state.focus.goal === 'skill' && trackById[id].skill));
  if (!focusDays(state).includes(fromISO(date).getDay())) { // วันพักของท่าที่เน้น: เติมท่าเบาแทน
    for (const id of ['core', 'side', 'back', 'calf']) if (ids.length < Math.min(plain.length, d.count) && !ids.includes(id)) ids.push(id);
    while (ids.length > d.count) dropOne(ids, id => id);
    return { ids, focus: null, adjusted: true };
  }
  ids.unshift(f);
  while (ids.length > d.count) dropOne(ids, id => id);
  return { ids, focus: f, adjusted: true };
}

// สรุปรอบ 6 สัปดาห์: ฝึกไปกี่วัน และท่าแรกเทียบกับขั้นสูงสุดที่ทำได้
function focusReport(state, today) {
  const f = focusTrack(state);
  if (!f) return null;
  const { start } = state.focus, end = addDays(start, FOCUS_WEEKS * 7), steps = trackById[f].steps;
  const done = state.logs.filter(l => l.date >= start && l.date < end)
    .sort((a, b) => a.date.localeCompare(b.date) || a.endedAt - b.endedAt)
    .flatMap(l => l.items.filter(i => exById[i.ex].track === f && i.sets.length).map(i => ({ date: l.date, ex: i.ex, best: Math.max(...i.sets) })));
  const rank = x => steps.findIndex(s => s.id === x.ex);
  const from = done[0] || null, to = done.reduce((a, b) => (!a || rank(b) > rank(a) || (rank(b) === rank(a) && b.best > a.best) ? b : a), null);
  const day = Math.round((fromISO(today) - fromISO(start)) / 864e5), dates = new Set(done.map(x => x.date)).size, target = focusDays(state).length * FOCUS_WEEKS;
  return { track: f, days: dates, target, from, to, better: !!from && (from.ex !== to.ex || to.best > from.best), enough: dates > 1,
    week: Math.min(FOCUS_WEEKS, Math.floor(day / 7) + 1), weeks: FOCUS_WEEKS, ended: today >= end, end };
}

function buildSession(type, state, date) {
  if (type === 'mobility') return MOBILITY.map(m => ({ ex: m.id, planned: m.sets, lo: m.lo, hi: m.hi, rest: 0, sets: [] }));
  const { minutes } = state.profile, d = DURATIONS[minutes];
  const { ids, focus, adjusted } = sessionTracks(type, state, date);
  const items = ids.map(id => currentExercise(id, state))
    .map(ex => ({ ex: ex.id, planned: d.sets, lo: ex.lo, hi: ex.hi, rest: d.rest, sets: [] }));
  // ปรับให้พอดีเวลา: ลดเวลาพักก่อน แล้วค่อยลดเซตจากท่าท้ายๆ
  const over = () => sessionSeconds(items) > minutes * 60;
  while (over() && items[0].rest > 30) items.forEach(it => { it.rest -= 5; });
  while (over()) {
    const max = Math.max(...items.map(i => i.planned));
    if (max <= 2 && items.length > 3) { if (adjusted) dropOne(items, it => exById[it.ex].track); else items.pop(); continue; } // ตัดท่าท้ายดีกว่าเหลือท่าละเซตเดียว
    if (max === 1) break;
    items.findLast(i => i.planned === max).planned--;
  }
  if (focus) { // เพิ่ม 1 เซตให้ท่าที่เน้น โดยเอาเซตจากท่าท้ายๆ ที่ยังมีเกิน 2 เซต
    const before = items.map(i => i.planned);
    items[0].focus = true; items[0].planned++;
    while (over()) {
      const cut = items.slice(1).findLast(i => i.planned > 2);
      if (!cut) { items.forEach((it, i) => { it.planned = before[i]; }); break; }
      cut.planned--;
    }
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
    .flatMap(l => l.items.filter(i => i.ex === exId && i.sets.length).map(i => ({ date: l.date, at: l.endedAt, sets: i.sets, planned: i.planned, best: Math.max(...i.sets), strained: l.feel === 'hard' || !!l.pain?.length })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
}

// 'hold' = ถึงเกณฑ์ 'up' แล้ว แต่ครั้งล่าสุดบันทึกว่าหนักหรือเจ็บ ให้อยู่ท่าเดิมก่อน
// 'up' = ทำถึงเป้าบนครบทุกเซตตามแผนสองครั้งล่าสุด (อย่างน้อย 2 เซต), 'down' = เซตที่ดีที่สุดยังไม่ถึงเป้าล่างสองครั้งล่าสุด
function advice(exId, logs) {
  const last = history(exId, logs).slice(-2);
  if (last.length < 2) return null;
  const { lo, hi } = exById[exId];
  if (last.every(h => h.sets.length >= Math.max(2, h.planned || 0) && h.sets.every(n => n >= hi))) return last[1].strained ? 'hold' : 'up';
  if (last.every(h => h.best < lo)) return 'down';
  return null;
}

// จุดที่เจ็บซ้ำอย่างน้อย 2 จาก 3 ครั้งล่าสุด
function repeatPain(logs) {
  const last = [...logs].sort((a, b) => a.date.localeCompare(b.date) || a.endedAt - b.endedAt).slice(-3);
  return Object.keys(PAINS).filter(p => last.filter(l => l.pain?.includes(p)).length > 1);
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
const noFocus = () => ({ goal: 'balance', skill: 'handstand', start: iso(new Date()) });
const emptyState = () => ({ v: 1, profile: null, program: null, focus: noFocus(), backedUp: 0, current: {}, overrides: {}, logs: [], active: null, sound: true });

const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(fromISO(s)) === s;
const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);

// รับเฉพาะความรู้สึกและจุดเจ็บที่แอปรู้จัก
const feeling = l => {
  const pain = Array.isArray(l.pain) ? Object.keys(PAINS).filter(p => l.pain.includes(p)) : [];
  return { ...(typeof l.feel === 'string' && Object.hasOwn(FEELS, l.feel) ? { feel: l.feel } : {}), ...(pain.length ? { pain } : {}) };
};

// จำนวนครั้งที่ฝึกหลังสำรองครั้งล่าสุด
const unsaved = state => state.logs.filter(l => l.endedAt > state.backedUp).length;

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
  const f = raw.focus;
  if (isObj(f) && GOALS.some(g => g.id === f.goal)) {
    s.focus = { goal: f.goal, skill: TRACKS.some(t => t.skill && t.id === f.skill) ? f.skill : 'handstand', start: isDate(f.start) ? f.start : iso(new Date()) };
  }
  s.backedUp = Number.isFinite(raw.backedUp) && raw.backedUp > 0 ? raw.backedUp : 0;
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
    return items.length ? [{ id: `import-${i}-${endedAt}`, date: l.date, type: l.type, startedAt: Number(l.startedAt) || endedAt, endedAt, items, ...feeling(l) }] : [];
  });
  // ข้อมูลรุ่นก่อนยังไม่มีวันเริ่มโปรแกรม ให้นับจากการฝึกครั้งแรก
  const first = s.logs.map(l => l.date).sort()[0];
  s.program = { start: isDate(raw.program?.start) ? raw.program.start : first || iso(new Date()) };
  return s;
}

globalThis.CaliLogic = { trackById, exById, iso, fromISO, addDays, weekStart, isAvailable, currentExercise, neighbor, plannedType, buildSession, estimateMinutes, history, advice, weeklyCounts, weekStreak, emptyState, parseBackup, autoMobility, sessionSeconds, programProgress, isDate, focusTrack, focusDays, focusReport, unsaved, repeatPain };
})();
