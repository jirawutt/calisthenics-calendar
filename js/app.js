(() => {
const { LEVELS, EQUIPMENT, TRACKS, SESSIONS, DURATIONS, GOALS, FEELS, PAINS, WARMUP, COOLDOWN } = globalThis.CaliData;
const L = globalThis.CaliLogic, HOW = globalThis.CaliHow, GEAR = globalThis.CaliEquip, { POSES, figure, at, withArrows } = globalThis.CaliPoses;
const KEY = 'calisthenics-calendar', VERSION = self.CALI_VERSION;

const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAYS_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const $ = s => document.querySelector(s);
const app = $('#app'), tip = $('#tip');
const today = () => L.iso(new Date());
const fmt = (d, o) => L.fromISO(d).toLocaleDateString('th-TH', o);
const longDate = d => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = d => fmt(d, { day: 'numeric', month: 'short' });
const unit = ex => (ex.unit === 'sec' ? 'วินาที' : 'ครั้ง');
const range = ex => `${ex.lo === ex.hi ? ex.lo : `${ex.lo}–${ex.hi}`} ${unit(ex)}${ex.side ? 'ต่อข้าง' : ''}`;
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// ---------- localStorage ----------
let saveError = false;
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { saveError = true; }
  if (!raw) return L.emptyState();
  try {
    const p = JSON.parse(raw);
    if (p && p.v === 1 && p.profile === null) return L.emptyState(); // ยังตั้งค่าครั้งแรกไม่เสร็จ
    const s = L.parseBackup(raw);
    s.logs = p.logs; // เก็บ id เดิมของบันทึก
    s.active = p.active || null;
    return s;
  } catch {
    // อ่านไม่ได้: เก็บสำเนาไว้ก่อน ไม่เขียนทับข้อมูลเดิมทิ้ง
    try { localStorage.setItem(`${KEY}-damaged-${Date.now()}`, raw); } catch { /* พื้นที่เต็ม */ }
    return L.emptyState();
  }
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveError = false; }
  catch { saveError = true; }
}
// เปิดหลายแท็บ: ให้แท็บนี้ใช้ข้อมูลล่าสุดจากอีกแท็บ
addEventListener('storage', e => { if (e.key === KEY) { state = load(); render(); } });

// ---------- สถานะหน้าจอ ----------
const ui = {
  tab: 'home', month: today().slice(0, 7), day: today(), track: 'push', chartEx: null, summary: null, message: '', feelOpen: null,
  draft: { level: 'beginner', equipment: [], days: [1, 3, 5], mobility: L.autoMobility([1, 3, 5]), minutes: 15 },
  draftFocus: { goal: 'balance', skill: 'handstand' },
};

function ask(text, yes) {
  const d = $('#ask');
  d.querySelector('p').textContent = text;
  d.querySelector('[value=yes]').textContent = yes;
  d.returnValue = 'no';
  d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}

// ---------- ชิ้นส่วนร่วม ----------
const btn = (label, act, arg = '', cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${extra}>${label}</button>`;

const dayPicker = (name, on, off = []) => `<div class="days">${WEEK.map(i => `<label><input type="checkbox" name="${name}" value="${i}" data-key="${name}-${i}" aria-label="วัน${DAYS_FULL[i]}" ${on.includes(i) ? 'checked' : ''} ${off.includes(i) ? 'disabled' : ''}><span>${DAYS[i]}</span></label>`).join('')}</div>`;
const howBtn = (id, name) => btn('ดูท่า', 'how', id, 'how', `aria-label="ดูวิธีทำ ${name}"`);

// เลือกเป้าหมายเน้น: สกิลที่ยังสูงกว่าระดับหรือไม่มีอุปกรณ์จะเลือกไม่ได้
function goalForm(p, f) {
  const st = { profile: p, current: state.current }, can = id => L.currentExercise(id, st);
  const skills = TRACKS.filter(t => t.skill), noBar = f.goal === 'pull' && can('pull')?.id === 'snow-angel';
  return `<fieldset id="goals"><legend>เป้าหมาย</legend>
    <p class="hint">แผนกลางยังเป็นฐานเสมอ เลือกเน้นได้ทีละอย่าง เป็นรอบ 6 สัปดาห์ โดยเวลาฝึกไม่เพิ่ม</p>
    <div class="optgrid">${GOALS.map(g => `<label class="opt"><input type="radio" name="goal" value="${g.id}" data-key="goal-${g.id}" ${f.goal === g.id ? 'checked' : ''}><span><b>${g.name}</b><small>${g.desc}</small></span></label>`).join('')}</div>
    ${f.goal === 'skill' ? `<label class="field">สกิลที่เน้น<select data-key="skill">${skills.map(t => `<option value="${t.id}" ${f.skill === t.id ? 'selected' : ''} ${can(t.id) ? '' : 'disabled'}>${t.name}${can(t.id) ? '' : ' (ระดับหรืออุปกรณ์ยังไม่ถึง)'}</option>`).join('')}</select></label>` : ''}
    ${f.goal === 'skill' && !can(f.skill) ? '<p class="hint">สกิลนี้ยังฝึกไม่ได้ ตอนนี้แอปจึงใช้แผนสมดุลไปก่อน</p>' : ''}
    ${noBar ? '<p class="hint">ยังไม่มีบาร์หรือห่วง จึงได้แค่ท่านอนคว่ำเสริมหลัง ถ้าอยากดึงข้อให้ได้ ต้องมีที่โหนตัว</p>' : ''}
  </fieldset>`;
}

function profileForm(p, f) {
  return `
  <fieldset><legend>ระดับของคุณ</legend>
    ${LEVELS.map(l => `<label class="opt"><input type="radio" name="level" value="${l.id}" data-key="lv-${l.id}" ${p.level === l.id ? 'checked' : ''}><span><b>${l.name}</b><small>${l.desc}</small></span></label>`).join('')}
  </fieldset>
  ${goalForm(p, f)}
  <fieldset><legend>เวลาต่อครั้ง</legend>
    <p class="hint">รวม warm-up 3 นาที และ cool-down 2 นาที</p>
    <div class="optgrid three">${Object.entries(DURATIONS).map(([m, d]) => `<label class="opt"><input type="radio" name="minutes" value="${m}" data-key="mn-${m}" ${p.minutes === +m ? 'checked' : ''}><span><b>${m} นาที</b><small>${d.desc}</small></span></label>`).join('')}</div>
  </fieldset>
  <fieldset><legend>อุปกรณ์ที่มี</legend>
    <p class="hint">ไม่เลือกเลยก็ได้ แอปจะใช้ท่าที่ทำกับพื้นและผนัง</p>
    <div class="optgrid">${EQUIPMENT.map(e => `<div class="gearopt"><label class="opt"><input type="checkbox" name="equipment" value="${e.id}" data-key="eq-${e.id}" ${p.equipment.includes(e.id) ? 'checked' : ''}><span><b>${e.name}</b><small>${e.desc}</small></span></label><button type="button" class="thumb" data-act="gear" data-arg="${e.id}" aria-label="ดูภาพ ${e.name}">${GEAR[e.id].art}<b>ดูภาพ</b></button></div>`).join('')}</div>
  </fieldset>
  <fieldset><legend>วันฝึกความแข็งแรง</legend>
    <p class="hint">เลือกได้ 1 ถึง 6 วัน ให้เหลือวันพักอย่างน้อย 1 วัน</p>${dayPicker('days', p.days)}
  </fieldset>
  <fieldset><legend>วัน Mobility</legend>
    <p class="hint">ขยับข้อต่อเบาๆ 8 ท่า ราว 10 ถึง 15 นาที ในวันที่ไม่ได้ฝึกความแข็งแรง</p>${dayPicker('mobility', p.mobility, p.days)}
  </fieldset>`;
}

const row = (id, name, sub, num, tag = '') => `<li><div><b>${name}</b>${tag}<small>${sub}</small></div><span class="num">${num}</span>${howBtn(id, name)}</li>`;
const planList = (items, mobility) => {
  const rows = items.map(it => { const ex = L.exById[it.ex]; return row(ex.id, ex.name, ex.cue, `${range(ex)}${it.planned > 1 ? ` × ${it.planned}` : ''}`, it.focus ? ' <span class="pill">เน้น</span>' : ''); }).join('');
  if (mobility) return `<ol class="plan">${rows}</ol>`;
  return `<h4>เตรียมร่างกาย</h4><ol class="plan">${row('warmup', 'Warm-up', 'เดินอยู่กับที่ หมุนข้อต่อ และสควอตเบาๆ', '3 นาที')}</ol>
    <h4>ออกกำลังกาย พักระหว่างเซต ${items[0].rest} วินาที</h4><ol class="plan">${rows}</ol>
    <h4>ผ่อนคลาย</h4><ol class="plan">${row('cooldown', 'Cool-down', 'หายใจช้าๆ ยืดอก ไหล่ และหลังขา', '2 นาที')}</ol>`;
};

const chipBtn = (label, act, arg, on) => btn(label, act, arg, 'chip', `aria-pressed="${on}"`);
const feelForm = l => `<div class="feel"><p id="fq-${l.id}"><b>ครั้งนี้รู้สึกยังไง</b></p>
    <div class="feelrow" role="group" aria-labelledby="fq-${l.id}">${Object.entries(FEELS).map(([k, n]) => chipBtn(n, 'feel', `${l.id}:${k}`, l.feel === k)).join('')}</div>
    <p id="pq-${l.id}"><b>เจ็บตรงไหนไหม</b><small>เจ็บข้อต่อหรือเจ็บแปลบ ไม่นับเมื่อยกล้ามเนื้อ ไม่เจ็บก็ข้ามได้</small></p>
    <div class="feelrow" role="group" aria-labelledby="pq-${l.id}">${Object.entries(PAINS).map(([k, n]) => chipBtn(n, 'pain', `${l.id}:${k}`, !!l.pain?.includes(k))).join('')}</div>
    ${l.pain?.length ? '<p class="caution">พักจุดที่เจ็บ และเลี่ยงท่าที่ทำแล้วเจ็บจนกว่าจะหาย ถ้าบวม ชา เจ็บมาก หรือไม่ดีขึ้นใน 1 สัปดาห์ ควรพบแพทย์</p>' : ''}</div>`;
const feelText = l => [FEELS[l.feel], l.pain?.length ? `เจ็บ${l.pain.map(p => PAINS[p]).join(' ')}` : ''].filter(Boolean).join(', ') || 'ยังไม่ได้บันทึก';
const feelBox = l => `<details class="feelbox" ${ui.feelOpen === l.id ? 'open' : ''}><summary>ความรู้สึก: ${feelText(l)}</summary>${feelForm(l)}</details>`;

const logList = log => `<ol class="plan">${log.items.map(it => {
  const ex = L.exById[it.ex];
  return row(ex.id, ex.name, `${unit(ex)}${ex.side ? 'ต่อข้าง' : ''}`, it.sets.join(' · '));
}).join('')}</ol>`;

// ---------- ภาพเคลื่อนไหวของท่า ----------
const still = matchMedia('(prefers-reduced-motion: reduce)');
let paused = still.matches, clockAt = 0, lastFrame = 0, running = false;
const viewName = x => (x.a.top ? 'มองจากด้านบน' : x.a.front ? 'มองจากด้านหน้า' : 'มองจากด้านข้าง');
const ease = t => t * t * (3 - 2 * t);
// จังหวะของท่า: [ค้างเริ่ม, ไป, ค้างจบ, กลับ] เป็นวินาที
function tempo(id) {
  if (/explosive|jump/.test(id)) return [0.6, 0.45, 0.25, 0.9];
  if (id === 'skin-the-cat') return [0.6, 4, 0.8, 4];
  if (/negative/.test(id)) return [0.5, 3.5, 0.6, 0.6];
  return L.exById[id]?.unit === 'sec' && L.exById[id].track ? [0.6, 1.2, 2.6, 1] : [0.5, 1.2, 0.6, 1.2];
}
function phaseAt(id, sec) {
  const [a, go, b, back] = tempo(id);
  let t = sec % (a + go + b + back);
  if (t < a) return 0;
  if ((t -= a) < go) return ease(t / go);
  if ((t -= go) < b) return 1;
  return 1 - ease((t - b) / back);
}
function drawAnims() {
  const els = document.querySelectorAll('[data-anim]');
  for (const el of els) {
    const x = el.dataset.side ? POSES[el.dataset.anim].side : POSES[el.dataset.anim];
    el.innerHTML = figure(at(x, phaseAt(el.dataset.anim, clockAt)), x.props);
  }
  return els.length;
}
function tick(now) {
  if (now - lastFrame >= 33) {
    clockAt += Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (paused || !drawAnims()) { running = false; return; }
  }
  requestAnimationFrame(tick);
}
function startAnims() {
  drawAnims();
  if (!running && !paused) { running = true; lastFrame = performance.now(); requestAnimationFrame(tick); }
}
const playLabel = () => (paused ? '▶ เล่นภาพ' : 'หยุดภาพ');
// ภาพเคลื่อนไหว ถ้าท่านั้นมีสองมุมมองจะแสดงคู่กัน
function animHTML(id) {
  const x = POSES[id];
  if (!at(x, 0)) return `<div class="figs">${figure(x.a, x.props)}${figure(x.b, x.props)}</div>`;
  const one = (v, side) => `<figure><div data-anim="${id}" ${side ? 'data-side="1"' : ''}></div><figcaption>${viewName(v)}</figcaption></figure>`;
  return `<div class="figs ${x.side ? '' : 'one'}">${x.side ? one(x.side, true) : ''}${one(x)}</div>
    <div class="row center">${btn(playLabel(), 'play', '', 'quiet play')}</div>`;
}

function showHow(id) {
  const h = HOW[id], x = POSES[id], name = L.exById[id]?.name || (id === 'warmup' ? 'Warm-up' : 'Cool-down');
  const fig = (p, c) => `<figure>${figure(p, x.props)}<figcaption>${c}</figcaption></figure>`;
  const moves = !!at(x, 0);
  openSheet(name, `${moves ? `${animHTML(id)}<h3>จุดเริ่มและจุดจบ</h3>` : ''}
    <div class="figs">${fig(withArrows(x), `${moves ? '1. ' : ''}${h.captions[0]}`)}${fig(x.b, `${moves ? '2. ' : ''}${h.captions[1]}`)}</div>
    <p class="hint">${moves ? 'ลูกศรบอกทิศที่เคลื่อน ' : ''}ภาพแสดงตำแหน่งร่างกายโดยประมาณ</p>
    <h3>วิธีทำทีละขั้น</h3><ol class="steps">${h.steps.map(t => `<li>${t}</li>`).join('')}</ol>
    <p class="caution"><b>ข้อควรระวัง</b><br>${h.warn}</p>`);
}

function showGear(id) {
  const e = EQUIPMENT.find(x => x.id === id), g = GEAR[id];
  const uses = TRACKS.flatMap(t => t.steps).filter(s => s.req.some(all => all.includes(id)) || (s.req.length && L.isAvailable(s, [id])));
  openSheet(e.name, `<p class="hint">${e.desc}</p>
    <div class="figs"><figure>${g.art}<figcaption>${g.cap}</figcaption></figure>
      <figure><div data-anim="${g.demo}"></div><figcaption>ตอนใช้งาน: ${L.exById[g.demo].name}</figcaption></figure></div>
    <div class="row center">${btn(playLabel(), 'play', '', 'quiet play')}</div>
    <h3>วิธีเลือก</h3><ul class="steps dots">${g.pick.map(t => `<li>${t}</li>`).join('')}</ul>
    <p class="caution"><b>ข้อควรระวัง</b><br>${g.warn}</p>
    <h3>ใช้ได้กับ ${uses.length} ท่า</h3><p>${uses.map(s => s.name).join(', ')}</p>`);
}

// หน้าต่างรายละเอียด ใช้ร่วมกันทั้งท่าและอุปกรณ์
function openSheet(title, html) {
  const d = $('#how');
  d.setAttribute('aria-label', title);
  d.innerHTML = `<form method="dialog"><h2>${title}</h2><button class="btn icon" aria-label="ปิด">×</button></form>${html}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  clockAt = 0; startAnims();
}
// แตะนอกกรอบเพื่อปิด
$('#how').addEventListener('click', e => {
  const d = $('#how'), r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
});
$('#how').addEventListener('close', () => { if (!$('#how').open) $('#how').innerHTML = ''; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') startAnims(); });

function advices() {
  return TRACKS.flatMap(t => {
    const ex = L.currentExercise(t.id, state);
    const a = ex && L.advice(ex.id, state.logs);
    if (a === 'hold') return [{ a, ex }];
    const to = a && L.neighbor(ex.id, a === 'up' ? 1 : -1, state.profile.equipment, 3);
    return to ? [{ a, ex, to }] : [];
  });
}
const adviceHTML = list => list.map(({ a, ex, to }) => a === 'hold' ? `
  <div class="advice"><p><b>อยู่ท่าเดิมอีกครั้ง</b><br>${ex.name} ถึงเป้าแล้ว แต่ครั้งล่าสุดบันทึกว่าหนักหรือเจ็บ ทำให้สบายขึ้นก่อนค่อยขยับ</p></div>` : `
  <div class="advice"><p><b>${a === 'up' ? 'พร้อมขยับขั้น' : 'ลองถอยหนึ่งขั้น'}</b><br>
  ${a === 'up' ? `${ex.name} ถึงเป้าครบทุกเซต 2 ครั้งติดกัน` : `${ex.name} ยังไม่ถึงเป้าขั้นต่ำ 2 ครั้งติดกัน`}</p>
  ${btn(`เปลี่ยนเป็น ${to.name}`, 'setcur', to.id, '', `data-key="adv-${to.id}"`)}</div>`).join('');

// ---------- เวอร์ชัน ----------
const update = { state: '', latest: '' }; // state: '' | checking | latest | new | offline
const online = location.protocol.startsWith('http');
function versionHTML() {
  const t = { checking: 'กำลังตรวจ...', latest: 'เป็นเวอร์ชันล่าสุด', new: `มีเวอร์ชัน ${update.latest} แล้ว`, offline: 'ตรวจไม่ได้ เพราะไม่มีเน็ต' }[update.state] || '';
  return `เวอร์ชัน ${VERSION}${t ? `, ${t}` : ''}`;
}
const updateHTML = () => (update.state === 'new' ? `<div class="advice"><p><b>มีเวอร์ชันใหม่ ${update.latest}</b><br>ตอนนี้ใช้ ${VERSION} อยู่ ประวัติการฝึกจะยังอยู่ครบ</p>${btn('อัปเดตเลย', 'reload', '', 'primary')}</div>` : '');
async function checkUpdate() {
  if (!online || update.state === 'checking') return;
  const before = update.state;
  update.state = 'checking'; showVersion();
  try {
    const res = await fetch('js/version.js', { cache: 'no-store' });
    const v = res.ok && /CALI_VERSION = '(\d+\.\d+\.\d+)'/.exec(await res.text())?.[1];
    if (!v) throw new Error('no version');
    update.latest = v; update.state = v === VERSION ? 'latest' : 'new';
  } catch { update.state = before === 'new' ? 'new' : 'offline'; }
  if (update.state === 'new' && before !== 'new' && state.profile && !state.active && !ui.summary) render();
  else showVersion();
}
function showVersion() { document.querySelectorAll('.version').forEach(e => { e.textContent = versionHTML(); }); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });

// ---------- หน้า: เริ่มใช้งาน ----------
const viewSetup = () => `<main class="setup">
  <h1>ปฏิทิน Calisthenics</h1>
  <p class="lead">บอกระดับ อุปกรณ์ และวันที่ว่าง แล้วแอปจะจัดตารางฝึกให้</p>
  ${profileForm(ui.draft, ui.draftFocus)}
  ${message()}
  ${btn('สร้างตารางฝึก', 'create', '', 'primary big')}
  <p class="hint">ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น หากมีอาการบาดเจ็บหรือโรคประจำตัว ควรปรึกษาแพทย์ก่อนเริ่มฝึก</p>
  <label class="btn file">นำเข้าข้อมูลสำรอง<input type="file" accept="application/json,.json" data-key="import"></label>
  <p class="version">${versionHTML()}</p>
</main>`;

const message = () => `<p class="msg" role="status">${ui.message}</p>`;

// ---------- หน้าแรก: ความก้าวหน้า ปฏิทิน และรายการของวัน ----------
function dayBody(date) {
  const logs = state.logs.filter(l => l.date === date), type = L.plannedType(date, state), now = today();
  const o = state.overrides[date];
  const wk = Math.floor((L.fromISO(date) - L.fromISO(state.program.start)) / 6048e5 + 0.01) + 1;
  const items = type && !logs.length ? L.buildSession(type, state, date) : [];
  const title = logs.length ? SESSIONS[logs[0].type].name : type ? SESSIONS[type].name : date < now ? 'ไม่มีบันทึก' : 'วันพัก';
  const picker = logs.length ? '' : `<label class="field">เปลี่ยนโปรแกรมเฉพาะวันนี้<select data-key="override">
    <option value="">ตามตารางประจำสัปดาห์</option><option value="rest" ${o === 'rest' ? 'selected' : ''}>พัก</option>
    ${Object.entries(SESSIONS).map(([k, x]) => `<option value="${k}" ${o === k ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>`;
  let body;
  if (logs.length) body = logs.map((l, i) => `${i ? `<h3>${SESSIONS[l.type].name}</h3>` : ''}${logList(l)}${feelBox(l)}${btn('ลบบันทึกนี้', 'dellog', l.id, 'quiet')}`).join('');
  else if (!type) body = date < now ? '<p>เลือกโปรแกรมด้านล่างถ้าต้องการบันทึกย้อนหลัง</p>' : date < state.program.start ? '<p>โปรแกรมยังไม่เริ่ม</p>' : '<p>ให้ร่างกายฟื้นตัว เดินเล่นหรือทำกิจกรรมเบาๆ ได้ตามสบาย</p>';
  else body = `${date > now ? '' : btn(date === now ? 'เริ่มฝึก' : 'บันทึกย้อนหลัง', 'start', date, 'primary big')}${planList(items, type === 'mobility')}`;
  return `<div class="dayhead"><p>${longDate(date)}</p>${wk >= 1 && wk <= 12 ? `<span class="pill">สัปดาห์ ${wk} / 12</span>` : ''}</div>
    <h2>${title}</h2><p class="hint">${logs.length ? 'ฝึกแล้ว' : type ? `ประมาณ ${L.estimateMinutes(items)} นาที ${type === 'mobility' ? 'เคลื่อนไหวเบาๆ' : ''}` : ''}</p>${body}${picker}`;
}

// การ์ดเป้าหมาย: ระหว่างรอบบอกความคืบหน้า ครบรอบแล้วสรุปผลและให้เลือกทางต่อ
function focusHTML() {
  const r = L.focusReport(state, today());
  if (!r) return '';
  const name = L.trackById[r.track].name, one = x => `${L.exById[x.ex].name} ${x.best} ${unit(L.exById[x.ex])}`;
  const change = btn('เปลี่ยนเป้าหมาย', 'goals');
  const result = !r.from ? 'ยังไม่มีบันทึกของท่าที่เน้นในรอบนี้' : !r.enough ? `ฝึกแล้ว 1 วัน: ${one(r.from)}` : r.better ? `${one(r.from)} → ${one(r.to)}` : `ยังเท่าเดิมที่ ${one(r.from)}`;
  if (!r.ended) return `<section class="card focusbox"><p class="goalhead"><b>เน้น ${name}</b><span class="pill">สัปดาห์ ${r.week} / ${r.weeks}</span></p>
    <progress max="${r.target}" value="${Math.min(r.days, r.target)}" aria-label="ความคืบหน้าของเป้าหมาย"></progress>
    <p>ฝึกท่าที่เน้นแล้ว ${r.days} / ${r.target} วัน${r.from ? `<br>${result}` : ''}</p>${change}</section>`;
  const tip = !r.enough ? 'ข้อมูลยังน้อยเกินไปที่จะเทียบ ลองเน้นต่ออีกรอบได้' : r.better ? 'ดีขึ้นแล้ว จะเน้นต่อหรือกลับไปแบบสมดุลก็ได้' : 'ลองกลับไปแบบสมดุลให้ร่างกายได้พัก หรือถอยไปท่าที่ง่ายกว่าหนึ่งขั้น';
  return `<section class="card focusbox"><p class="goalhead"><b>ครบรอบเน้น ${name} 6 สัปดาห์</b></p>
    <p>ฝึกไป ${r.days} จาก ${r.target} วัน<br>${result}</p><p class="hint">${tip}</p>
    <div class="row">${btn('เน้นต่ออีก 6 สัปดาห์', 'refocus', '', 'primary')}${btn('กลับไปแบบสมดุล', 'balance')}${change}</div></section>`;
}

function painHTML() {
  const p = L.repeatPain(state.logs);
  return p.length ? `<div class="advice"><p><b>เจ็บ${p.map(k => PAINS[k]).join('และ')}ซ้ำ</b><br>บันทึกไว้อย่างน้อย 2 จาก 3 ครั้งล่าสุด ลองพัก เปลี่ยนเป็นท่าที่ง่ายลง หรือข้ามท่าที่ทำแล้วเจ็บ ถ้าไม่ดีขึ้นใน 1 สัปดาห์ ควรพบแพทย์</p></div>` : '';
}

const BACKUP_EVERY = 6; // เตือนเมื่อฝึกครบเท่านี้โดยยังไม่ได้สำรอง
function backupHTML() {
  const n = L.unsaved(state);
  if (n < BACKUP_EVERY) return ui.message ? message() : '';
  return `<div class="advice"><p><b>ควรสำรองข้อมูล</b><br>มีการฝึก ${n} ครั้งที่ยังไม่ได้สำรอง ถ้าล้างข้อมูลเบราว์เซอร์หรือเครื่องหาย จะกู้คืนไม่ได้</p>${btn('บันทึกไฟล์สำรอง', 'export', '', 'primary')}</div>`;
}

function viewHome() {
  const now = today(), p = L.programProgress(state, now), first = `${ui.month}-01`, m = L.fromISO(first).getMonth(), start = L.weekStart(first);
  const logs = Object.fromEntries(state.logs.map(l => [l.date, l]));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = L.addDays(start, i);
    if (i % 7 === 0 && i > 27 && L.fromISO(d).getMonth() !== m) break;
    if (L.fromISO(d).getMonth() !== m) { cells += '<span></span>'; continue; }
    const log = logs[d], t = log ? log.type : d >= now ? L.plannedType(d, state) : null, x = t && SESSIONS[t];
    const rest = !x && d >= now && d >= state.program.start;
    cells += `<button type="button" data-act="day" data-arg="${d}" class="${log ? 'done' : ''} ${d === now ? 'is-today' : ''}" aria-pressed="${d === ui.day}" aria-label="${longDate(d)} ${log ? 'ฝึกแล้ว ' : ''}${x ? x.name : rest ? 'พัก' : 'ไม่มีบันทึก'}">
      <b>${+d.slice(8)}</b>${x ? `<small class="tag ${x.tone}">${log ? '✓ ' : ''}${x.short}</small>` : rest ? '<small class="tag">พัก</small>' : ''}</button>`;
  }
  const status = p.ended ? 'ครบ 12 สัปดาห์แล้ว' : p.notStarted ? `เริ่ม ${shortDate(state.program.start)}` : `สัปดาห์ ${p.week} จาก ${p.weeks}`;
  return `<h1 class="sr">หน้าแรก</h1><dl class="cards">
    <div class="card main"><dt>ความก้าวหน้าทั้งโปรแกรม</dt><dd>${p.percent}%</dd><progress max="${p.all}" value="${p.done}" aria-label="ความก้าวหน้าทั้งโปรแกรม"></progress><p>${p.done} / ${p.all} วันกิจกรรม, ${status}</p>${L.plannedType(now, state) && !logs[now] ? btn(`เริ่ม ${SESSIONS[L.plannedType(now, state)].name}`, 'start', now, 'primary big quick') : ''}</div>
    <div class="card"><dt>ฝึกความแข็งแรงแล้ว</dt><dd>${p.strength}<small> / ${p.total.strength}</small></dd></div>
    <div class="card"><dt>Mobility แล้ว</dt><dd>${p.mobility}<small> / ${p.total.mobility}</small></dd></div></dl>
  ${p.ended ? `<div class="advice"><p><b>ครบ 12 สัปดาห์แล้ว</b><br>เริ่มนับรอบใหม่ได้เลย ประวัติและท่าปัจจุบันยังอยู่ครบ</p>${btn('เริ่มรอบใหม่วันนี้', 'renew')}</div>` : ''}
  ${painHTML()}
  ${backupHTML()}
  ${focusHTML()}
  ${adviceHTML(advices())}
  <div class="split"><section class="card calcard"><div class="monthbar"><h2>${fmt(first, { month: 'long', year: 'numeric' })}</h2>
      <div>${btn('‹', 'month', -1, 'icon', 'aria-label="เดือนก่อน"')}${btn('วันนี้', 'month', 0)}${btn('›', 'month', 1, 'icon', 'aria-label="เดือนถัดไป"')}</div></div>
    <div class="cal dow" aria-hidden="true">${WEEK.map(d => `<span>${DAYS[d]}</span>`).join('')}</div><div class="cal">${cells}</div></section>
  <section class="card" id="day">${dayBody(ui.day)}</section></div><p class="version foot">${versionHTML()}</p>`;
}

// ---------- หน้า: ลำดับท่า ----------
function viewLadder() {
  const t = L.trackById[ui.track], cur = L.currentExercise(t.id, state), eq = state.profile.equipment;
  const eqName = id => `<button type="button" class="link" data-act="gear" data-arg="${id}">${EQUIPMENT.find(e => e.id === id).name}</button>`;
  const ci = cur ? t.steps.findIndex(s => s.id === cur.id) : -1;
  return `<header><h1>ลำดับท่า</h1><p class="lead">ทำถึงเป้าบนครบทุกเซต 2 ครั้งติดกัน แล้วค่อยขยับไปท่าถัดไป</p></header>
  <div class="chips">${TRACKS.map(x => btn(x.name, 'track', x.id, 'chip', `aria-pressed="${x.id === t.id}"`)).join('')}</div>
  ${cur ? '' : '<p class="advice">กลุ่มนี้ยังไม่อยู่ในโปรแกรม เพราะยังสูงกว่าระดับที่เลือกหรือยังไม่มีอุปกรณ์ เลือกท่าด้านล่างเพื่อเพิ่มเข้าไปได้</p>'}
  <ol class="ladder">${t.steps.map((s, i) => {
    const ok = L.isAvailable(s, eq), h = L.history(s.id, state.logs), best = h.length ? Math.max(...h.map(x => x.best)) : 0;
    return `<li class="${i === ci ? 'cur' : i < ci ? 'past' : ''}"><div class="rung" aria-hidden="true">${i + 1}</div><div class="step">
      <h3>${s.name}</h3><p class="num">เป้า ${range(s)}${best ? `, ดีที่สุด ${best}` : ''}</p><p>${s.cue}</p>
      ${s.req.length ? `<p class="hint">ใช้ ${s.req.map(a => a.map(eqName).join(' + ')).join(' หรือ ')}</p>` : ''}
      <div class="row">${howBtn(s.id, s.name)}${i === ci ? '<b class="now">ท่าปัจจุบัน</b>' : ok ? btn('ใช้ท่านี้', 'setcur', s.id, '', `aria-label="ใช้ท่า ${s.name}"`) : '<p class="hint">ยังไม่มีอุปกรณ์สำหรับท่านี้</p>'}</div>
    </div></li>`;
  }).join('')}</ol>`;
}

// ---------- หน้า: สถิติ ----------
function barChart(weeks, goal, W) {
  const H = 190, l = 28, b = 26, top = 14, max = Math.max(goal, 3, ...weeks.map(w => w.count));
  const y = v => top + (H - top - b) * (1 - v / max), step = (W - l) / weeks.length, bw = Math.min(24, step - 8);
  return `<svg width="${W}" height="${H}" role="img" aria-label="จำนวนวันที่ฝึกในแต่ละสัปดาห์">
    ${[0, goal].map(v => `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'goal' : 'axis'}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${weeks.map((w, i) => {
      const x = l + step * i + (step - bw) / 2, h = y(0) - y(w.count), r = Math.min(4, h);
      return `<g class="hit" tabindex="0" data-tip="สัปดาห์ ${shortDate(w.start)}: ฝึก ${w.count} วัน"><rect x="${l + step * i}" y="0" width="${step}" height="${H}" fill="transparent"/>
      ${h ? `<path class="mark" d="M${x},${y(0)}V${y(w.count) + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${y(0)}z"/>` : ''}
      ${W > 480 || i % 2 === weeks.length % 2 ^ 1 ? `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${shortDate(w.start)}</text>` : ''}</g>`;
    }).join('')}</svg>`;
}
function lineChart(h, ex, W) {
  const H = 210, l = 34, r = 26, b = 26, top = 18, max = Math.max(ex.hi, ...h.map(p => p.best)) * 1.1;
  const y = v => top + (H - top - b) * (1 - v / max);
  const t0 = +L.fromISO(h[0].date), t1 = +L.fromISO(h.at(-1).date);
  const x = p => (t1 === t0 ? (l + W - r) / 2 : l + 12 + (W - l - r - 12) * (+L.fromISO(p.date) - t0) / (t1 - t0));
  const last = h.at(-1);
  return `<svg width="${W}" height="${H}" role="img" aria-label="เซตที่ดีที่สุดของ ${ex.name}">
    ${[0, ex.lo, ex.hi].map(v => `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'goal' : 'axis'}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    <polyline class="line" points="${h.map(p => `${x(p)},${y(p.best)}`).join(' ')}"/>
    ${h.map(p => `<g class="hit" tabindex="0" data-tip="${shortDate(p.date)}: ${p.best} ${unit(ex)} (เซต ${p.sets.join(', ')})"><circle cx="${x(p)}" cy="${y(p.best)}" r="16" fill="transparent"/><circle class="mark dot" cx="${x(p)}" cy="${y(p.best)}" r="4.5"/></g>`).join('')}
    <text class="val" x="${x(last)}" y="${y(last.best) - 11}" text-anchor="middle">${last.best}</text>
    <text x="${x(h[0])}" y="${H - 6}" text-anchor="${t0 === t1 ? 'middle' : 'start'}">${shortDate(h[0].date)}</text>${t0 === t1 ? '' : `<text x="${W}" y="${H - 6}" text-anchor="end">${shortDate(last.date)}</text>`}</svg>`;
}
function viewStats() {
  const d = today(), goal = state.profile.days.length, strength = state.logs.filter(l => l.type !== 'mobility'), weeks = L.weeklyCounts(strength, d);
  const done = Object.values(L.exById).filter(ex => ex.track).map(ex => ({ ex, h: L.history(ex.id, state.logs) })).filter(x => x.h.length)
    .sort((a, b) => b.h.length - a.h.length);
  if (!done.length) return `<header><h1>สถิติ</h1></header><section class="block"><h3>ยังไม่มีข้อมูล</h3><p>ฝึกจบครั้งแรกแล้ว กราฟและสถิติสูงสุดจะขึ้นที่นี่</p>${btn('ไปหน้าแรก', 'tab', 'home', 'primary')}</section>`;
  const sel = done.find(x => x.ex.id === ui.chartEx) || done[0];
  const W = Math.max(260, Math.min(760, (app.querySelector('main')?.clientWidth || innerWidth) - 40));
  return `<header><h1>สถิติ</h1></header>
  <dl class="tiles"><div><dt>สัปดาห์นี้</dt><dd>${weeks.at(-1).count}<small> / ${goal} วัน</small></dd></div>
    <div><dt>ครบเป้าติดต่อกัน</dt><dd>${L.weekStreak(strength, d, goal)}<small> สัปดาห์</small></dd></div>
    <div><dt>ฝึกทั้งหมด</dt><dd>${state.logs.length}<small> ครั้ง</small></dd></div></dl>
  <section class="chart"><h2>วันที่ฝึกความแข็งแรงต่อสัปดาห์</h2><p class="hint">เส้นประคือเป้า ${goal} วันต่อสัปดาห์</p>${barChart(weeks, goal, W)}</section>
  <section class="chart"><h2>เซตที่ดีที่สุดในแต่ละครั้ง</h2>
    <label class="field">ท่า<select data-key="chartEx">${done.map(({ ex }) => `<option value="${ex.id}" ${ex === sel.ex ? 'selected' : ''}>${ex.name}</option>`).join('')}</select></label>
    <p class="hint">หน่วยเป็น${unit(sel.ex)} เส้นประคือช่วงเป้า ${range(sel.ex)}</p>${lineChart(sel.h, sel.ex, W)}
    <details><summary>ดูเป็นตาราง</summary><table><thead><tr><th>วันที่</th><th>เซต</th><th>ดีที่สุด</th></tr></thead><tbody>${[...sel.h].reverse().map(p => `<tr><td>${fmt(p.date, { day: 'numeric', month: 'short', year: '2-digit' })}</td><td>${p.sets.join(', ')}</td><td>${p.best}</td></tr>`).join('')}</tbody></table></details></section>
  <section class="chart"><h2>สถิติสูงสุด</h2><table><thead><tr><th>ท่า</th><th>ฝึก</th><th>ดีที่สุด</th></tr></thead><tbody>${done.map(({ ex, h }) => `<tr><td>${ex.name}</td><td>${h.length} ครั้ง</td><td>${Math.max(...h.map(p => p.best))} ${unit(ex)}</td></tr>`).join('')}</tbody></table></section>`;
}

// ---------- หน้า: ตั้งค่า ----------
const viewSettings = () => `<header><h1>ตั้งค่า</h1></header>${message()}${profileForm(state.profile, state.focus)}
  <fieldset><legend>รอบ 12 สัปดาห์</legend><label class="field">วันที่เริ่มโปรแกรม<input type="date" data-key="pstart" value="${state.program.start}" required></label>
    <p class="hint">ความก้าวหน้านับจากวันนี้ไป 12 สัปดาห์ เปลี่ยนวันเริ่มแล้วประวัติการฝึกยังอยู่ครบ</p></fieldset>
  <fieldset><legend>ระหว่างฝึก</legend><label class="opt"><input type="checkbox" name="sound" data-key="sound" ${state.sound ? 'checked' : ''}><span><b>เสียงเตือน</b><small>ดังเมื่อครบเวลาพักหรือค้างท่าถึงเป้า</small></span></label></fieldset>
  <fieldset><legend>ข้อมูลของคุณ</legend><p class="hint">ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์จะหายไป ควรสำรองเป็นไฟล์ไว้เป็นระยะ</p>
  <div class="row">${btn('บันทึกไฟล์สำรอง', 'export')}<label class="btn file">นำเข้าข้อมูลสำรอง<input type="file" accept="application/json,.json" data-key="import"></label>${btn('ลบข้อมูลทั้งหมด', 'reset', '', 'danger')}</div></fieldset>
  <fieldset><legend>เวอร์ชันของแอป</legend><p class="version" role="status">${versionHTML()}</p>
  ${online ? `<div class="row">${btn('ตรวจหาอัปเดต', 'check')}</div>` : ''}</fieldset>`;

// ---------- โหมดฝึก ----------
const lastSets = exId => L.history(exId, state.logs).at(-1)?.sets;
function suggest(it) { const p = lastSets(it.ex); return p?.[it.sets.length] ?? p?.at(-1) ?? it.lo; }
const elapsed = () => Math.floor((Date.now() - state.active.holdStart) / 1000);
const restLeft = () => Math.max(0, Math.ceil((state.active.restEnd - Date.now()) / 1000));

function start(date) {
  const type = L.plannedType(date, state);
  unlockAudio();
  state.active = { date, type, startedAt: Date.now(), step: 0, items: L.buildSession(type, state, date), phase: 'warmup', value: 0, holdStart: 0, restEnd: 0 };
  if (type === 'mobility') toWork();
  save(); render(true);
}
const isMob = () => state.active.type === 'mobility';
function toWork() { const a = state.active; a.phase = 'work'; a.holdStart = 0; a.value = suggest(a.items[a.step]); }
function nextItem() {
  const a = state.active;
  if (a.step + 1 >= a.items.length) return cooldown();
  a.step++; toWork();
}
function cooldown() {
  const a = state.active;
  if (isMob() || !a.items.some(i => i.sets.length)) return finish();
  a.phase = 'cooldown'; a.restEnd = Date.now() + 120000;
}
function finish() {
  const a = state.active, items = a.items.filter(i => i.sets.length).map(i => ({ ex: i.ex, sets: i.sets, planned: i.planned }));
  state.active = null;
  if (!items.length) return;
  const log = { id: `${Date.now()}`, date: a.date, type: a.type, startedAt: a.startedAt, endedAt: Date.now(), items };
  state.logs.push(log);
  ui.summary = log.id;
}

// ทุกจังหวะของการฝึกใช้โครงเดียวกัน: หัว, เนื้อหา, แถบปุ่มหลักที่ติดขอบล่างของจอเสมอ
function viewWorkout() {
  const a = state.active;
  const total = a.items.reduce((n, i) => n + i.planned, 0), done = a.items.reduce((n, i) => n + Math.min(i.sets.length, i.planned), 0);
  const page = (body, dock) => `<main class="workout"><div class="wtop"><span>${SESSIONS[a.type].name}</span>${btn('จบการฝึก', 'end', '', 'quiet')}</div>
    <progress max="${total}" value="${done}" aria-label="ความคืบหน้าของการฝึก"></progress><div class="wbody">${body}</div><div class="dock">${dock}</div></main>`;
  const list = (l, k) => `<ul class="warm">${l.map((w, i) => `<li><label class="opt"><input type="checkbox" data-key="wu-${k}${i}"><span>${w}</span></label></li>`).join('')}</ul>`;
  // ภาพเล็กข้างชื่อท่า แตะเพื่อดูภาพใหญ่และวิธีทำ
  const thumb = (id, name) => `<button type="button" class="thumb" data-act="how" data-arg="${id}" aria-label="ดูวิธีทำ ${name}">${at(POSES[id], 0) ? `<span data-anim="${id}"></span>` : figure(POSES[id].a, POSES[id].props)}<b>ดูท่า</b></button>`;
  const head = (id, name, over, under) => `<div class="whead">${thumb(id, name)}<div><p class="setno">${over}</p><h1>${name}</h1><p class="num">${under}</p></div></div>`;
  if (a.phase === 'warmup') return page(`${head('warmup', 'Warm-up', 'เตรียมร่างกาย', 'ราว 3 นาที')}${list(WARMUP, 'w')}<p class="hint">หยุดทันทีถ้าเจ็บข้อต่อหรือเจ็บแปลบ</p>`,
    btn('เริ่มท่าแรก', 'work', '', 'primary'));
  if (a.phase === 'cooldown') return page(`${head('cooldown', 'Cool-down', 'ผ่อนคลาย', 'ราว 2 นาที')}<div class="timer small" id="timer" role="timer">${clock(restLeft())}</div>${list(COOLDOWN, 'c')}`,
    btn('จบและบันทึก', 'finish', '', 'primary'));
  const it = a.items[a.step], ex = L.exById[it.ex], timed = ex.unit === 'sec';
  if (a.phase === 'rest') {
    const n = it.sets.length < it.planned ? it : a.items[a.step + 1], nx = L.exById[n.ex];
    return page(`<h1>พัก</h1><div class="timer" id="timer" role="timer">${clock(restLeft())}</div>
      ${head(nx.id, nx.name, `ต่อไป เซตที่ ${n.sets.length + 1} จาก ${n.planned}`, `เป้า ${range(nx)}`)}`,
    btn('+15 วินาที', 'more') + btn('เริ่มเซตต่อไป', 'skiprest', '', 'primary'));
  }
  const eq = state.profile.equipment, swap = ex.track && !it.sets.length && !a.holdStart, prev = lastSets(it.ex);
  const easier = swap && L.neighbor(it.ex, -1, eq), harder = swap && L.neighbor(it.ex, 1, eq);
  const over = ex.track ? `เซตที่ ${it.sets.length + 1} จาก ${it.planned}` : `ท่าที่ ${a.step + 1} จาก ${a.items.length}${it.planned > 1 ? `, รอบที่ ${it.sets.length + 1}` : ''}`;
  const alt = (x, label) => (x ? btn(label, 'swap', x.id, 'quiet', `aria-label="${label} เปลี่ยนเป็น ${x.name}"`) : '');
  const count = a.holdStart ? `<div class="timer" id="timer" role="timer">${clock(elapsed())}</div>`
    : `<div class="stepper">${btn('−', 'val', -1, 'icon', 'aria-label="ลด"')}<label><input type="number" inputmode="numeric" min="0" max="9999" value="${a.value}" data-key="value" aria-label="ทำได้กี่${unit(ex)}"><span>${unit(ex)}${ex.side ? 'ต่อข้าง' : ''}</span></label>${btn('+', 'val', 1, 'icon', 'aria-label="เพิ่ม"')}</div>`;
  return page(`${head(it.ex, ex.name, over, `เป้า ${range(ex)}`)}
    <p class="cue">${ex.cue}</p>${prev ? `<p class="hint num">ครั้งก่อน ${prev.join(' · ')}</p>` : ''}
    <div class="count">${count}</div>
    <div class="row center">${alt(easier, 'ง่ายลง')}${alt(harder, 'ยากขึ้น')}${a.holdStart ? '' : btn('ข้ามท่านี้', 'skip', '', 'quiet')}</div>`,
  (timed ? btn(a.holdStart ? 'หยุดเวลา' : 'จับเวลา', 'hold', '', a.holdStart ? 'primary' : '') : '')
    + btn(ex.track ? 'บันทึกเซต' : 'เสร็จแล้ว', 'set', '', a.holdStart ? '' : 'primary', a.holdStart ? 'disabled' : ''));
}

function viewSummary(log) {
  const min = Math.max(1, Math.round((log.endedAt - log.startedAt) / 60000)), sets = log.items.reduce((n, i) => n + i.sets.length, 0);
  return `<main class="summary"><h1>ฝึกเสร็จแล้ว</h1><p class="lead">${SESSIONS[log.type].name}, ${sets} เซต ใน ${min} นาที</p>
    ${feelForm(log)}${logList(log)}${log.type === 'mobility' ? '' : adviceHTML(advices().filter(x => log.items.some(i => i.ex === x.ex.id)))}${btn('เสร็จสิ้น', 'closesum', '', 'primary big')}</main>`;
}

// ---------- เสียงและหน้าจอไม่ดับ ----------
let audio, wake, beeped = false;
function unlockAudio() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* ไม่รองรับเสียง */ } }
function alertUser() {
  navigator.vibrate?.(200);
  if (!state.sound || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.5);
}
let waking = false;
async function syncWake() {
  const want = !!state.active && document.visibilityState === 'visible';
  if (waking) return;
  waking = true;
  try {
    if (want && (!wake || wake.released)) wake = await navigator.wakeLock?.request('screen');
    else if (!want && wake) { await wake.release(); wake = null; }
  } catch { /* เครื่องไม่อนุญาต */ }
  waking = false;
}
document.addEventListener('visibilitychange', syncWake);

setInterval(() => {
  const a = state.active, el = $('#timer');
  if (!a || !el) return;
  if (a.phase === 'rest' || a.phase === 'cooldown') {
    const s = restLeft(), was = el.textContent;
    el.textContent = clock(s);
    if (!s && a.phase === 'rest') { afterRest(); alertUser(); save(); render(true); }
    else if (!s && was !== clock(0)) alertUser();
  } else if (a.holdStart) {
    const s = elapsed();
    el.textContent = clock(s);
    if (s >= a.items[a.step].hi && !beeped) { beeped = true; alertUser(); }
  }
}, 250);
function afterRest() { const a = state.active, it = a.items[a.step]; if (it.sets.length >= it.planned) nextItem(); else toWork(); }

// ---------- การกระทำ ----------
const setMonth = s => { ui.month = s.slice(0, 7); };
const actions = {
  tab(v) { ui.tab = v; ui.message = ''; if (v === 'home') { ui.day = today(); setMonth(ui.day); } return true; },
  create() { state.profile = structuredClone(ui.draft); state.program = { start: today() }; state.focus = { ...ui.draftFocus, start: today() }; ui.message = ''; ui.tab = 'home'; return true; },
  goals() { ui.tab = 'settings'; ui.message = ''; requestAnimationFrame(() => $('#goals')?.scrollIntoView({ block: 'start' })); return true; },
  refocus() { state.focus.start = today(); },
  balance() { state.focus = { ...state.focus, goal: 'balance', start: today() }; },
  start(d) { start(d); return true; },
  day(d) { ui.day = d; if (innerWidth < 900) requestAnimationFrame(() => $('#day')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); },
  how(id) { showHow(id); return 'keep'; },
  gear(id) { showGear(id); return 'keep'; },
  check() { checkUpdate(); return 'keep'; },
  reload() { location.reload(); return 'keep'; },
  play() { paused = !paused; document.querySelectorAll('.play').forEach(b => { b.textContent = playLabel(); }); startAnims(); return 'keep'; },
  renew() { state.program = { start: today() }; },
  month(n) {
    if (+n === 0) { ui.day = today(); return setMonth(ui.day); }
    const d = L.fromISO(`${ui.month}-01`); d.setMonth(d.getMonth() + +n); ui.day = L.iso(d); setMonth(ui.day);
  },
  track(id) { ui.track = id; },
  setcur(id) { state.current[L.exById[id].track] = id; },
  async dellog(id) { if (await ask('ลบบันทึกการฝึกนี้? กู้คืนไม่ได้', 'ลบบันทึก')) state.logs = state.logs.filter(l => l.id !== id); },
  feel(v) { // กดซ้ำเพื่อยกเลิก
    const [id, k] = v.split(':'), l = state.logs.find(x => x.id === id);
    ui.feelOpen = id;
    if (l.feel === k) delete l.feel; else l.feel = k;
  },
  pain(v) {
    const [id, k] = v.split(':'), l = state.logs.find(x => x.id === id), p = l.pain || [];
    ui.feelOpen = id;
    l.pain = p.includes(k) ? p.filter(x => x !== k) : [...p, k];
  },
  work() { unlockAudio(); toWork(); return true; },
  val(n) { const a = state.active; a.value = Math.max(0, Math.min(9999, a.value + +n)); },
  hold() {
    const a = state.active; unlockAudio();
    if (a.holdStart) { a.value = elapsed(); a.holdStart = 0; } else { a.holdStart = Date.now(); beeped = false; }
  },
  set() {
    const a = state.active, it = a.items[a.step];
    if (a.value > 0) it.sets.push(a.value); else return nextItem();
    if (it.sets.length >= it.planned && a.step + 1 >= a.items.length) { cooldown(); return true; }
    if (!it.rest) { afterRest(); return true; }
    a.phase = 'rest'; a.restEnd = Date.now() + it.rest * 1000;
    return true;
  },
  finish() { finish(); return true; },
  more() { state.active.restEnd += 15000; },
  skiprest() { unlockAudio(); afterRest(); return true; },
  swap(id) { const a = state.active, ex = L.exById[id]; Object.assign(a.items[a.step], { ex: id, lo: ex.lo, hi: ex.hi }); toWork(); },
  skip() { nextItem(); return true; },
  async end() {
    const any = state.active.items.some(i => i.sets.length);
    if (await ask(any ? 'จบการฝึกตอนนี้? เซตที่ทำแล้วจะถูกบันทึกไว้' : 'ออกจากการฝึก? ยังไม่มีเซตที่บันทึก', any ? 'จบและบันทึก' : 'ออก') && state.active) finish();
    return true;
  },
  closesum() { ui.summary = null; ui.feelOpen = null; ui.tab = 'home'; ui.day = today(); setMonth(ui.day); return true; },
  export() {
    state.backedUp = Date.now();
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ ...state, active: null }, null, 2)], { type: 'application/json' }));
    a.href = url; a.download = `calisthenics-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    ui.message = 'สร้างไฟล์สำรองแล้ว เช็กว่าไฟล์อยู่ในเครื่อง แล้วเก็บไว้ที่อื่นด้วย เช่น อีเมลหรือคลาวด์';
  },
  async reset() { if (await ask('ลบโปรแกรมและประวัติการฝึกทั้งหมด? กู้คืนไม่ได้', 'ลบทั้งหมด')) { state = L.emptyState(); ui.message = ''; return true; } },
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const top = await actions[b.dataset.act](b.dataset.arg);
  if (top === 'keep') return;
  save(); render(top === true);
});

document.addEventListener('change', async e => {
  const el = e.target, k = el.dataset.key || '';
  if (k.startsWith('wu-')) return;
  if (k === 'value') { state.active.value = Math.max(0, Math.min(9999, Math.round(+el.value) || 0)); return save(); }
  if (k === 'override') { if (el.value) state.overrides[ui.day] = el.value; else delete state.overrides[ui.day]; }
  if (k === 'chartEx') ui.chartEx = el.value;
  if (k === 'pstart') { if (L.isDate(el.value)) state.program = { start: el.value }; }
  if (el.name === 'goal' || k === 'skill') {
    const f = state.profile ? state.focus : ui.draftFocus, st = { profile: state.profile || ui.draft, current: state.current };
    const next = { ...f, ...(k === 'skill' ? { skill: el.value } : { goal: el.value }) };
    if (next.goal === 'skill' && !L.currentExercise(next.skill, st)) next.skill = TRACKS.find(t => t.skill && L.currentExercise(t.id, st))?.id || next.skill;
    const r = state.profile && L.focusReport(state, today());
    if (r?.days && !r.ended && !await ask(`เปลี่ยนเป้าหมายแล้วจะเริ่มนับรอบใหม่วันนี้ ตอนนี้ฝึกไป ${r.days} จาก ${r.target} วัน ประวัติและขั้นของท่ายังอยู่ครบ`, 'เปลี่ยนเป้าหมาย')) return render();
    if (state.profile) state.focus = { ...next, start: today() }; else ui.draftFocus = next;
  }
  if (k === 'sound') state.sound = el.checked;
  if (k === 'import') {
    const f = el.files[0];
    if (!f) return;
    try {
      const s = L.parseBackup(await f.text());
      if (state.logs.length && !await ask(`แทนที่ข้อมูลปัจจุบันด้วยไฟล์นี้ (${s.logs.length} ครั้งที่ฝึก)?`, 'แทนที่')) return render();
      state = s; state.backedUp = Date.now(); ui.message = `นำเข้าแล้ว ${s.logs.length} ครั้งที่ฝึก`;
    } catch (err) { ui.message = err.message; }
  }
  if (['level', 'minutes', 'equipment', 'days', 'mobility'].includes(el.name)) {
    const p = state.profile || ui.draft;
    ui.message = '';
    if (el.name === 'level') {
      if (state.profile && Object.keys(state.current).length && !await ask('เปลี่ยนระดับแล้ว ท่าปัจจุบันที่เลือกไว้จะเริ่มใหม่ตามระดับนั้น ประวัติการฝึกยังอยู่ครบ', 'เปลี่ยนระดับ')) return render();
      p.level = el.value; state.current = {};
    } else if (el.name === 'minutes') p.minutes = +el.value;
    else {
      const v = el.name === 'equipment' ? el.value : +el.value;
      const next = el.checked ? [...p[el.name], v] : p[el.name].filter(x => x !== v);
      if (el.name === 'days' && (next.length < 1 || next.length > 6)) ui.message = next.length ? 'เลือกวันฝึกได้ไม่เกิน 6 วัน' : 'ต้องมีวันฝึกอย่างน้อย 1 วัน';
      else {
        p[el.name] = next;
        if (el.name === 'days') p.mobility = p.mobility.filter(d => !next.includes(d));
      }
    }
  }
  save(); render();
});

// ---------- tooltip ของกราฟ ----------
function showTip(e) {
  const g = e.target.closest?.('[data-tip]');
  tip.hidden = !g;
  if (!g) return;
  tip.textContent = g.dataset.tip;
  const r = (g.querySelector('.mark') || g).getBoundingClientRect(), w = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 8)}px`;
}
document.addEventListener('pointerover', showTip);
document.addEventListener('focusin', showTip);
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

// ---------- วาดหน้าจอ ----------
const TABS = [['home', 'หน้าแรก'], ['ladder', 'ลำดับท่า'], ['stats', 'สถิติ'], ['settings', 'ตั้งค่า']];
const VIEWS = { home: viewHome, ladder: viewLadder, stats: viewStats, settings: viewSettings };
function render(toTop = false) {
  const f = document.activeElement;
  const sel = f?.dataset?.key ? `[data-key="${f.dataset.key}"]` : f?.dataset?.act ? `[data-act="${f.dataset.act}"][data-arg="${f.dataset.arg}"]` : null;
  const chips = $('.chips')?.scrollLeft;
  const log = ui.summary && state.logs.find(l => l.id === ui.summary);
  tip.hidden = true;
  const warn = saveError ? '<p class="warn" role="alert">บันทึกลงเบราว์เซอร์นี้ไม่ได้ อาจเพราะพื้นที่เต็มหรืออยู่ในโหมดส่วนตัว ข้อมูลจะหายเมื่อปิดหน้า</p>' : '';
  app.innerHTML = warn + (!state.profile ? viewSetup() : state.active ? viewWorkout() : log ? viewSummary(log)
    : `<header class="brand"><img src="icons/icon.svg" alt="" width="48" height="48"><div><b>Calisthenics</b><small>ปฏิทินฝึกส่วนตัว 12 สัปดาห์ ครั้งละ ${state.profile.minutes} นาที</small></div><nav aria-label="เมนูหลัก">${TABS.map(([id, n]) => `<button type="button" data-act="tab" data-arg="${id}" ${ui.tab === id ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav></header><main>${updateHTML()}${VIEWS[ui.tab]()}</main>`);
  if (chips && $('.chips')) $('.chips').scrollLeft = chips;
  if (sel) app.querySelector(sel)?.focus({ preventScroll: true });
  if (toTop) scrollTo(0, 0);
  startAnims();
  syncWake();
}
let rw = innerWidth;
addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; if (ui.tab === 'stats' && !state.active) render(); } });
// ข้ามเที่ยงคืนหรือเปิดแอปค้างไว้ ให้วันที่เป็นปัจจุบัน
let shown = today();
setInterval(() => { if (today() !== shown) { shown = today(); ui.day = shown; setMonth(shown); if (!state.active) render(); } }, 30000);

render();
checkUpdate();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
})();
