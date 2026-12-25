// สคริปต์ธรรมดา (ไม่ใช่ ES module) เพื่อให้เปิด index.html จากไฟล์ได้โดยไม่ต้องมีเซิร์ฟเวอร์
(() => {
// คลังท่าและแม่แบบโปรแกรม
// req = ทางเลือกของอุปกรณ์: [['bar'], ['rings']] แปลว่าใช้บาร์ "หรือ" ห่วงก็ได้, [] แปลว่าไม่ต้องใช้อุปกรณ์

const LEVELS = [
  { id: 'beginner', name: 'เริ่มต้น', desc: 'ยังดึงข้อไม่ได้ หรือวิดพื้นได้ไม่ถึง 10 ครั้ง' },
  { id: 'intermediate', name: 'ปานกลาง', desc: 'ดึงข้อได้ 5 ครั้งขึ้นไป และวิดพื้นได้ 15 ครั้งขึ้นไป' },
  { id: 'advanced', name: 'ก้าวหน้า', desc: 'ดึงข้อได้ 12 ครั้งขึ้นไป และกำลังฝึกท่าสกิล' },
];

const EQUIPMENT = [
  { id: 'tower', name: 'Power tower', desc: 'มีบาร์ดึงข้อ บาร์คู่ และพนักพิงในตัว ติ๊กอันเดียวพอ' },
  { id: 'bar', name: 'บาร์ดึงข้อ', desc: 'บาร์ติดประตูหรือบาร์ในสวน' },
  { id: 'lowbar', name: 'บาร์ต่ำ', desc: 'สูงระดับเอว ใช้ดึงแบบเอนตัว' },
  { id: 'dipbars', name: 'บาร์คู่', desc: 'สูงพอให้ขาลอยจากพื้น' },
  { id: 'parallettes', name: 'Parallettes', desc: 'บาร์คู่เตี้ยวางบนพื้น' },
  { id: 'rings', name: 'ห่วงยิมนาสติก', desc: 'แขวนและปรับความสูงได้' },
  { id: 'band', name: 'ยางยืด', desc: 'ช่วยพยุงน้ำหนักตอนดึงข้อ' },
];

const reps = (id, name, lo, hi, req, cue, side = false) => ({ id, name, unit: 'reps', lo, hi, req, cue, side });
const hold = (id, name, lo, hi, req, cue, side = false) => ({ id, name, unit: 'sec', lo, hi, req, cue, side });

const BAR = [['bar'], ['rings']];
const ROW = [['lowbar'], ['rings']];
const DIP = [['dipbars'], ['rings']];
const FLOORBARS = [['parallettes'], ['dipbars']];

// start = ลำดับท่าเริ่มต้นของแต่ละระดับ, null = ระดับนั้นยังไม่ฝึกกลุ่มนี้
const TRACKS = [
  { id: 'push', name: 'วิดพื้น', start: { beginner: 1, intermediate: 3, advanced: 5 }, steps: [
    reps('wall-pushup', 'Wall push-up', 10, 20, [], 'ลำตัวตรงตั้งแต่หัวถึงส้นเท้า ดันผนังจนแขนเหยียดสุด'),
    reps('incline-pushup', 'Incline push-up', 8, 15, [], 'วางมือบนโต๊ะหรือขอบที่มั่นคง ยิ่งต่ำยิ่งยาก'),
    reps('pushup', 'Push-up', 8, 15, [], 'ศอกเฉียงจากลำตัวราว 45 องศา เกร็งท้องและก้น'),
    reps('diamond-pushup', 'Diamond push-up', 8, 12, [], 'มือชิดกันใต้อก เก็บศอกใกล้ลำตัว'),
    reps('archer-pushup', 'Archer push-up', 5, 8, [], 'ถ่ายน้ำหนักไปแขนข้างหนึ่ง อีกข้างเหยียดตรงช่วยพยุง', true),
    reps('pseudo-planche-pushup', 'Pseudo planche push-up', 5, 10, [], 'โน้มไหล่เลยข้อมือ ดันสะบักออกที่จุดบนสุด'),
    reps('one-arm-pushup', 'One-arm push-up', 3, 6, [], 'กางเท้ากว้าง คุมลำตัวไม่ให้บิด', true),
  ] },
  { id: 'vpush', name: 'ดันเหนือหัว', start: { beginner: 0, intermediate: 1, advanced: 3 }, steps: [
    hold('pike-hold', 'Pike hold', 15, 30, [], 'ยกสะโพกสูง แขนเหยียดตรง ดันพื้นให้ไหล่ชิดหู'),
    reps('pike-pushup', 'Pike push-up', 6, 12, [], 'ลดหัวลงด้านหน้ามือให้เป็นรูปสามเหลี่ยม'),
    reps('elevated-pike-pushup', 'Elevated pike push-up', 5, 10, [], 'วางเท้าบนเก้าอี้ที่มั่นคง สะโพกอยู่เหนือไหล่'),
    reps('wall-hspu-negative', 'Wall handstand push-up แบบลงช้า', 3, 5, [], 'ลง 3 ถึง 5 วินาที แล้วเดินเท้าลงผนังเพื่อเริ่มใหม่'),
    reps('wall-hspu', 'Wall handstand push-up', 3, 8, [], 'เกร็งลำตัว ลดหัวแตะเบาะเบาๆ แล้วดันขึ้น'),
    reps('deficit-hspu', 'Deficit handstand push-up', 3, 6, [['parallettes']], 'หัวลงต่ำกว่าระดับมือ คุมจังหวะลงตลอดช่วง'),
  ] },
  { id: 'dip', name: 'Dips', start: { beginner: 0, intermediate: 3, advanced: 5 }, steps: [
    reps('chair-dip', 'Bench dip', 8, 15, [], 'ใช้ขอบที่ไม่เลื่อน ลงแค่ช่วงที่ไหล่ยังสบาย'),
    hold('support-hold', 'Support hold', 15, 30, DIP, 'แขนเหยียดสุด กดไหล่ลงห่างหู'),
    reps('negative-dip', 'Dip แบบลงช้า', 3, 6, DIP, 'กระโดดขึ้น แล้วลงช้า 3 ถึง 5 วินาที'),
    reps('dip', 'Dip', 5, 12, [['dipbars']], 'โน้มตัวเล็กน้อย ลงจนต้นแขนขนานพื้น'),
    reps('straight-bar-dip', 'Straight bar dip', 3, 8, [['bar'], ['lowbar']], 'อยู่เหนือบาร์เส้นเดียว โน้มอกข้ามบาร์ตอนลง'),
    reps('ring-dip', 'Ring dip', 4, 8, [['rings']], 'คุมห่วงให้ชิดลำตัว หันห่วงออกที่จุดบนสุด'),
  ] },
  { id: 'pull', name: 'ดึงข้อ', start: { beginner: 1, intermediate: 6, advanced: 8 }, steps: [
    reps('snow-angel', 'Reverse snow angel', 8, 15, [], 'นอนคว่ำ ยกอกเล็กน้อย กวาดแขนจากข้างตัวไปเหนือหัว'),
    hold('dead-hang', 'Dead hang', 20, 40, BAR, 'กำให้แน่น เกร็งลำตัวเบาๆ ไม่แกว่ง'),
    reps('scap-pull', 'Scapular pull-up', 6, 12, BAR, 'แขนตรงตลอด ใช้สะบักดึงตัวขึ้นเล็กน้อย'),
    reps('band-pullup', 'Band-assisted pull-up', 5, 10, [['bar', 'band']], 'เลือกยางที่ยังต้องออกแรงใน 2 ครั้งสุดท้าย'),
    reps('negative-pullup', 'Pull-up แบบลงช้า', 3, 5, BAR, 'เริ่มจากคางเหนือบาร์ ลงช้า 3 ถึง 5 วินาที'),
    reps('chinup', 'Chin-up', 3, 8, BAR, 'หงายมือเข้าหาตัว จับกว้างเท่าไหล่ ดึงศอกลงข้างลำตัว'),
    reps('pullup', 'Pull-up', 4, 10, BAR, 'เริ่มจากกดสะบักลง ดึงศอกเข้าหาซี่โครง'),
    reps('chest-to-bar', 'Chest-to-bar pull-up', 3, 8, BAR, 'ดึงให้สูงจนอกแตะบาร์ โดยไม่เหวี่ยงขา'),
    reps('archer-pullup', 'Archer pull-up', 3, 6, BAR, 'ดึงเข้าหาแขนข้างหนึ่ง อีกข้างเหยียดออก', true),
    reps('explosive-pullup', 'Explosive pull-up', 3, 5, [['bar']], 'ดึงให้เร็วและสูงที่สุด บาร์อยู่ต่ำกว่าอก แล้วลงช้าๆ'),
    reps('muscle-up', 'Muscle-up', 2, 5, BAR, 'ดึงให้สูงถึงอก แล้วพลิกข้อมือข้ามบาร์โดยไม่เหวี่ยงแรง'),
  ] },
  { id: 'row', name: 'ดึงเข้าหาตัว', start: { beginner: 1, intermediate: 2, advanced: 4 }, steps: [
    reps('prone-w', 'Prone W raise', 10, 15, [], 'นอนคว่ำ งอศอกเป็นรูปตัว W แล้วบีบสะบักเข้าหากัน'),
    reps('incline-row', 'Incline row', 8, 15, ROW, 'ยืนเอนตัว ดึงอกเข้าหามือ ลำตัวตรง'),
    reps('inverted-row', 'Inverted row', 6, 12, ROW, 'ลำตัวเกือบขนานพื้น ดึงจนอกใกล้บาร์'),
    reps('archer-row', 'Archer row', 5, 8, ROW, 'ดึงด้วยแขนข้างหนึ่งเป็นหลัก ไม่บิดลำตัว', true),
    reps('tuck-fl-row', 'Tuck front lever row', 4, 8, BAR, 'หลังขนานพื้น เข่าชิดอก ดึงโดยไม่ให้สะโพกตก'),
  ] },
  { id: 'legs', name: 'สควอต', start: { beginner: 0, intermediate: 2, advanced: 5 }, steps: [
    reps('squat', 'Squat', 12, 20, [], 'เข่าไปทิศเดียวกับปลายเท้า ส้นเท้าติดพื้น'),
    reps('reverse-lunge', 'Reverse lunge', 8, 15, [], 'ก้าวถอยหลัง ถ่ายน้ำหนักลงกลางเท้าหน้า', true),
    reps('bulgarian-squat', 'Bulgarian split squat', 8, 12, [], 'วางเท้าหลังบนเก้าอี้ที่มั่นคง ลงตรงๆ', true),
    reps('jump-squat', 'Jump squat', 6, 12, [], 'กระโดดเต็มแรง ลงเบาๆ ด้วยปลายเท้าแล้วงอเข่ารับ'),
    reps('shrimp-squat', 'Shrimp squat', 4, 8, [], 'จับเท้าหลัง ลดเข่าลงแตะพื้นเบาๆ', true),
    reps('pistol-squat', 'Pistol squat', 3, 8, [], 'เหยียดขาหน้า ลงช้าๆ โดยส้นเท้าไม่ลอย', true),
  ] },
  { id: 'hinge', name: 'หลังขาและก้น', start: { beginner: 0, intermediate: 1, advanced: 3 }, steps: [
    reps('glute-bridge', 'Glute bridge', 12, 20, [], 'บีบก้นที่จุดบนสุด 1 วินาที ไม่แอ่นหลัง'),
    reps('single-leg-bridge', 'Single-leg glute bridge', 8, 15, [], 'รักษาสะโพกให้เสมอกันทั้งสองข้าง', true),
    reps('sliding-curl', 'Sliding leg curl', 6, 12, [], 'วางส้นเท้าบนผ้า เลื่อนออกและดึงกลับโดยยกสะโพกไว้'),
    reps('nordic-negative', 'Nordic curl แบบลงช้า', 3, 6, [], 'ล็อกข้อเท้ากับของที่ไม่ขยับ รองเข่า และลงช้าที่สุด'),
  ] },
  { id: 'core', name: 'แกนกลาง', start: { beginner: 0, intermediate: 4, advanced: 6 }, steps: [
    reps('dead-bug', 'Dead bug', 6, 12, [], 'หลังล่างแนบพื้นตลอด ขยับแขนและขาตรงข้ามกัน', true),
    hold('plank', 'Plank', 20, 45, [], 'เก็บก้น เกร็งท้อง สะโพกไม่ตก'),
    hold('hollow-hold', 'Hollow body hold', 15, 40, [], 'หลังล่างแนบพื้น ถ้าหลังแอ่นให้งอเข่า'),
    reps('chair-knee-raise', 'ยกเข่าแบบพิงหลัง', 8, 15, [['tower']], 'หลังชิดพนัก กดศอกลง ม้วนเชิงกรานขึ้นพร้อมยกเข่า'),
    reps('hanging-knee-raise', 'Hanging knee raise', 6, 12, BAR, 'ม้วนเชิงกรานขึ้น ไม่ใช้แรงแกว่ง'),
    hold('tuck-l-sit', 'Tuck L-sit', 10, 20, FLOORBARS, 'กดไหล่ลง แขนตรง เข่าชิดอก'),
    hold('l-sit', 'L-sit', 8, 20, FLOORBARS, 'เข่าเหยียด ปลายเท้าชี้ กดไหล่ลงห่างหู'),
    reps('toes-to-bar', 'Toes-to-bar', 4, 10, [['bar']], 'ยกขาตรงจนปลายเท้าแตะบาร์ แล้วลงช้าๆ'),
  ] },
  { id: 'side', name: 'ลำตัวด้านข้าง', start: { beginner: 0, intermediate: 0, advanced: 1 }, steps: [
    hold('side-plank', 'Side plank', 15, 40, [], 'ศอกอยู่ใต้ไหล่ ดันสะโพกขึ้นจนลำตัวตรง', true),
    hold('side-plank-leg', 'Side plank ยกขา', 10, 25, [], 'ยกขาบนขึ้นโดยสะโพกไม่ตกและไม่บิด', true),
  ] },
  { id: 'back', name: 'หลังส่วนล่าง', start: { beginner: 0, intermediate: 0, advanced: 1 }, steps: [
    hold('superman-hold', 'Superman hold', 10, 30, [], 'นอนคว่ำ ยกแขนและขาลอยเล็กน้อย บีบก้น'),
    hold('arch-hold', 'Arch hold', 15, 40, [], 'ขาชิด แขนแนบหู ยกอกและขาให้สูงขึ้นเป็นรูปโค้ง'),
  ] },
  { id: 'calf', name: 'น่อง', start: { beginner: 0, intermediate: 1, advanced: 1 }, steps: [
    reps('calf-raise', 'Calf raise', 12, 20, [], 'เขย่งขึ้นให้สุด ค้าง 1 วินาที แล้วลงช้าๆ'),
    reps('single-leg-calf-raise', 'Single-leg calf raise', 8, 15, [], 'ยืนขาเดียว จับผนังช่วยทรงตัว เขย่งขึ้นให้สุด', true),
  ] },
  { id: 'handstand', name: 'Handstand', skill: true, start: { beginner: 0, intermediate: 1, advanced: 3 }, steps: [
    hold('wall-plank', 'Wall plank', 15, 30, [], 'เท้าบนผนังสูงเท่าสะโพก แขนตรง ดันพื้นออก'),
    hold('chest-wall-handstand', 'Handstand หันอกเข้าผนัง', 15, 40, [], 'เดินมือเข้าใกล้ผนังเท่าที่ยังลงได้ปลอดภัย'),
    hold('wall-toe-pulls', 'Handstand แตะผนังสลับลอย', 10, 25, [], 'ใช้ปลายนิ้วมือคุมสมดุล ไม่ถีบผนังแรง'),
    hold('freestanding-handstand', 'Freestanding handstand', 5, 30, [], 'มองระหว่างมือ และฝึกพลิกตัวลงด้านข้างให้คล่องก่อน'),
  ] },
  { id: 'planche', name: 'Planche', skill: true, start: { beginner: null, intermediate: 0, advanced: 2 }, steps: [
    hold('planche-lean', 'Planche lean', 10, 25, [], 'แขนล็อกตรง โน้มไหล่เลยข้อมือ ดันสะบักออก'),
    hold('frog-stand', 'Frog stand', 10, 30, [], 'วางเข่าบนต้นแขน โน้มตัวจนเท้าลอย'),
    hold('tuck-planche', 'Tuck planche', 5, 15, [], 'แขนตรง เข่าชิดอก สะโพกสูงเท่าไหล่'),
    hold('adv-tuck-planche', 'Advanced tuck planche', 5, 12, [], 'หลังแบน เปิดสะโพกเป็นมุมฉาก'),
    hold('straddle-planche', 'Straddle planche', 3, 8, [], 'กางขากว้าง สะโพกเหยียด แขนล็อกตรง'),
  ] },
  { id: 'frontlever', name: 'Front lever', skill: true, start: { beginner: null, intermediate: 0, advanced: 1 }, steps: [
    hold('tuck-front-lever', 'Tuck front lever', 8, 20, BAR, 'แขนตรง หลังขนานพื้น เข่าชิดอก'),
    hold('adv-tuck-front-lever', 'Advanced tuck front lever', 6, 15, BAR, 'หลังแบน เปิดสะโพกเป็นมุมฉาก'),
    hold('one-leg-front-lever', 'One-leg front lever', 5, 12, BAR, 'เหยียดขาทีละข้าง สะโพกไม่ตก', true),
    hold('straddle-front-lever', 'Straddle front lever', 4, 10, BAR, 'กางขา ลำตัวและขาอยู่แนวเดียวกัน'),
    hold('front-lever', 'Full front lever', 3, 8, BAR, 'ขาชิด เกร็งทั้งตัว กดบาร์ลงหาสะโพก'),
  ] },
  { id: 'backlever', name: 'Back lever', skill: true, start: { beginner: null, intermediate: 0, advanced: 0 }, steps: [
    reps('skin-the-cat', 'Skin the cat', 2, 5, BAR, 'หมุนตัวกลับหลังช้าๆ ไปเท่าที่ไหล่สบาย แล้วหมุนกลับทางเดิม'),
    hold('tuck-back-lever', 'Tuck back lever', 8, 20, BAR, 'คว่ำหน้า แขนตรง หลังขนานพื้น เข่าชิดอก'),
    hold('adv-tuck-back-lever', 'Advanced tuck back lever', 6, 15, BAR, 'หลังแบน เปิดสะโพกจนต้นขาตั้งฉากกับลำตัว'),
    hold('straddle-back-lever', 'Straddle back lever', 4, 10, BAR, 'กางขา บีบก้น ลำตัวและขาอยู่แนวเดียวกัน'),
    hold('back-lever', 'Full back lever', 3, 10, BAR, 'ขาชิด แขนล็อกตรง เกร็งทั้งตัวให้ขนานพื้น'),
  ] },
];

// ท่า Mobility: ทำครั้งเดียวต่อรายการ sets = จำนวนรอบ
const mob = (id, name, unit, n, cue, o = {}) => ({ id, name, unit, lo: n, hi: n, req: [], cue, side: false, sets: 1, ...o });
const MOBILITY = [
  mob('wrist-mobility', 'Wrist mobility', 'sec', 60, 'ฝ่ามือบนพื้น โยกหน้าและหลังเบาๆ'),
  mob('shoulder-circles', 'Shoulder circles', 'sec', 30, 'หมุนแขนจากวงเล็กไปวงใหญ่ รอบที่สองให้หมุนกลับทิศ', { sets: 2 }),
  mob('wall-slides', 'Wall slides', 'reps', 10, 'พิงผนัง เลื่อนแขนขึ้นลง ไม่แอ่นหลัง'),
  mob('cat-cow', 'Cat-cow', 'reps', 10, 'คุกเข่า โก่งและแอ่นหลังเบาๆ สลับกัน'),
  mob('thoracic-rotation', 'Thoracic rotation', 'reps', 8, 'มือหลังศีรษะ เปิดศอกขึ้น หมุนลำตัวส่วนบน', { side: true }),
  mob('hip-switch', '90/90 hip switch', 'reps', 10, 'นั่งงอเข่า หมุนขาสลับซ้ายขวา'),
  mob('deep-squat', 'Deep squat hold', 'sec', 30, 'นั่งสควอตในช่วงที่สบาย จับที่มั่นคงช่วยได้', { sets: 2 }),
  mob('ankle-mobility', 'Ankle mobility', 'reps', 10, 'ดันเข่าเข้าหาผนังโดยส้นเท้าไม่ยก', { side: true }),
];

// tone = สีป้ายในปฏิทิน, ช่องที่เป็นรายการซ้อน = สลับกลุ่มท่ากันไป เพื่อให้ฝึกครบโดยไม่ใช้เวลาเพิ่ม
const SESSIONS = {
  fullA: { name: 'Workout A', short: 'A', tone: 'blue', tracks: ['handstand', 'pull', 'push', 'legs', 'core'] },
  fullB: { name: 'Workout B', short: 'B', tone: 'lime', tracks: [['frontlever', 'backlever'], 'row', 'vpush', 'hinge', ['side', 'back']] },
  fullC: { name: 'Workout C', short: 'C', tone: 'amber', tracks: ['planche', 'pull', 'dip', ['legs', 'calf'], 'row'] },
  upper: { name: 'ช่วงบน A', short: 'บน A', tone: 'blue', tracks: ['planche', 'pull', 'push', 'row', 'vpush'] },
  upperB: { name: 'ช่วงบน B', short: 'บน B', tone: 'lime', tracks: [['frontlever', 'backlever'], 'dip', 'row', 'vpush', 'pull'] },
  lower: { name: 'ช่วงล่าง', short: 'ล่าง', tone: 'amber', tracks: ['handstand', 'legs', 'hinge', ['core', 'side', 'calf', 'back'], ['calf', 'back', 'core', 'side']] },
  push: { name: 'วันดัน', short: 'ดัน', tone: 'blue', tracks: ['planche', 'dip', 'push', 'vpush'] },
  pull: { name: 'วันดึง', short: 'ดึง', tone: 'lime', tracks: [['frontlever', 'backlever'], 'pull', 'row', ['core', 'side']] },
  mobility: { name: 'Mobility', short: 'Mob', tone: 'purple', tracks: [] },
};

// เวลาฝึกที่เลือกได้ รวม warm-up 3 นาทีและ cool-down 2 นาที
const DURATIONS = {
  15: { count: 4, sets: 2, rest: 45, skill: false, desc: '4 ท่าหลัก ท่าละ 2 เซต' },
  30: { count: 5, sets: 3, rest: 75, skill: true, desc: 'ท่าหลักและท่าสกิล ท่าละ 3 เซต' },
  45: { count: 5, sets: 4, rest: 105, skill: true, desc: 'ท่าหลักและท่าสกิล ท่าละ 4 เซต พักนานขึ้น' },
};

// แม่แบบตามจำนวนวันฝึกต่อสัปดาห์
const TEMPLATES = {
  1: ['fullA'],
  2: ['fullA', 'fullB'],
  3: ['fullA', 'fullB', 'fullC'],
  4: ['upper', 'lower', 'upperB', 'lower'],
  5: ['push', 'pull', 'lower', 'upper', 'lower'],
  6: ['push', 'pull', 'lower', 'push', 'pull', 'lower'],
};

// เป้าหมายเน้น: ปรับจากแผนกลาง ทำเป็นรอบ 6 สัปดาห์ (skill ใช้กลุ่มที่ผู้ใช้เลือก)
const GOALS = [
  { id: 'balance', name: 'สมดุล', desc: 'ฝึกทุกส่วนเท่าๆ กัน ไม่มีรอบ' },
  { id: 'pull', name: 'ดึงข้อ', track: 'pull', desc: 'ทำท่าดึงข้อเป็นท่าแรก สัปดาห์ละ 2 ถึง 3 วัน' },
  { id: 'push', name: 'วิดพื้น', track: 'push', desc: 'ทำท่าวิดพื้นเป็นท่าแรก สัปดาห์ละ 2 ถึง 3 วัน' },
  { id: 'skill', name: 'สกิล', desc: 'เลือกสกิลเดียวแล้วฝึกบ่อยขึ้น แทนการสลับหลายสกิล' },
];
// หมวดของกลุ่มท่า ใช้เลือกว่าจะลดท่าไหนเมื่อเวลาไม่พอ
const KINDS = { push: 'ดัน', vpush: 'ดัน', dip: 'ดัน', handstand: 'ดัน', planche: 'ดัน', pull: 'ดึง', row: 'ดึง', frontlever: 'ดึง', backlever: 'ดึง', legs: 'ขา', hinge: 'ขา', calf: 'ขา', core: 'แกนกลาง', side: 'แกนกลาง', back: 'แกนกลาง' };

// ความรู้สึกหลังฝึก
const FEELS = { easy: 'ง่าย', ok: 'พอดี', hard: 'หนัก' };
const PAINS = { shoulder: 'ไหล่', elbow: 'ข้อศอก', wrist: 'ข้อมือ', back: 'หลัง', knee: 'เข่า', ankle: 'ข้อเท้า', other: 'จุดอื่น' };

const WARMUP = ['เดินอยู่กับที่ ยกเข่าและแกว่งแขน 1 นาที', 'หมุนไหล่ ข้อศอก และข้อมือ อย่างละ 10 รอบ', 'สควอตเบาๆ 10 ครั้ง'];
const COOLDOWN = ['เดินช้าๆ และหายใจลึก 1 นาที', 'กางแขนยืดอกและไหล่ 30 วินาที', 'นั่งโน้มตัวยืดหลังขา 30 วินาที'];

globalThis.CaliData = { LEVELS, EQUIPMENT, TRACKS, MOBILITY, SESSIONS, DURATIONS, TEMPLATES, GOALS, KINDS, FEELS, PAINS, WARMUP, COOLDOWN };
})();
