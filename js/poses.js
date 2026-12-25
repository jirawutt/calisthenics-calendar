// ภาพท่า: ระบุตำแหน่งสะโพก มุมลำตัว มือ และเท้า แล้วคำนวณข้อศอกกับเข่าให้เอง (inverse kinematics)
// พิกัดในกรอบ 240 × 182 พื้นอยู่ที่ y = 168, มุม 0 = ชี้ขวา, 90 = ชี้ขึ้น
(() => {
const TORSO = 42, ARM = 20, LEG = 28, G = 168;
const rad = a => a * Math.PI / 180;
const go = ([x, y], a, l) => [x + l * Math.cos(rad(a)), y - l * Math.sin(rad(a))];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = (a, b) => Math.atan2(a[1] - b[1], b[0] - a[0]) * 180 / Math.PI;

// จุดข้อต่อระหว่าง a กับ b, dir = ทิศที่ข้อพับชี้ไป (L R U D), S = เหยียดตรง
function joint(a, b, l1, l2, dir) {
  if (Array.isArray(dir)) return dir; // ระบุตำแหน่งข้อพับเอง
  const d = dist(a, b);
  if (dir === 'S' || d >= l1 + l2 - 0.01) return [a[0] + (b[0] - a[0]) * l1 / (l1 + l2), a[1] + (b[1] - a[1]) * l1 / (l1 + l2)];
  const e = Math.max(d, 0.5), k = (e * e + l1 * l1 - l2 * l2) / (2 * e), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const u = [(b[0] - a[0]) / e, (b[1] - a[1]) / e], m = [a[0] + u[0] * k, a[1] + u[1] * k];
  const c = [[m[0] - u[1] * h, m[1] + u[0] * h], [m[0] + u[1] * h, m[1] - u[0] * h]];
  const i = dir === 'L' || dir === 'R' ? 0 : 1, sign = dir === 'L' || dir === 'U' ? 1 : -1;
  return c.sort((p, q) => sign * (p[i] - q[i]))[0];
}

// ---------- ตัวช่วยสร้างท่า (มองจากด้านข้าง) ----------
// h สะโพก, t มุมลำตัวจากสะโพกไปไหล่, hand/foot มือและเท้าข้างใกล้, hand2/foot2 ข้างไกล
const P = (h, t, hand, foot, o = {}) => ({ h, t, hand, foot, e: 'L', k: 'R', ...o });
const fromS = (s, t, hand, foot, o) => P(go(s, t + 180, TORSO), t, hand, foot, o);
const line = (foot, a, hand, o) => P(go(foot, a, 2 * LEG), a, hand, foot, { fd: -80, ...o });
const pike = (foot, hand, sh, o) => {
  const h = sh ? joint(foot, sh, 2 * LEG, TORSO, 'U') : joint(foot, hand, 2 * LEG, TORSO + 2 * ARM, 'U');
  return P(h, angle(h, sh || hand), hand, foot, { fd: -80, ...o });
};
const hs = (hand, sy, a, o) => { // handstand: a = มุมที่ลำตัวชี้ขึ้น
  const s = [hand[0], sy], h = go(s, a, TORSO);
  return P(h, a + 180, hand, go(h, a, 2 * LEG), { fd: 90, ...o });
};
// มองจากด้านหน้า (หรือจากด้านบนเมื่อ top)
const F = (cx, hy, lh, rh, lf, rf, o = {}) => ({ front: true, cx, hy, lh, rh, lf, rf, el: 'L', er: 'R', kl: 'S', kr: 'S', ...o });
const mirror = (cx, hy, [hx, hyy], o = {}, foot = [8, 56]) => F(cx, hy, [cx - hx, hyy], [cx + hx, hyy], [cx - foot[0], hy + foot[1]], [cx + foot[0], hy + foot[1]], o);

// ---------- ท่าที่ใช้ซ้ำ ----------
const stand = P([113, 107], 90, [120, 103], [115, 162], { fd: 0 });
const pushTop = line([68, 158], 19.7, [160, 165]), pushLow = line([68, 158], 3.5, [160, 165]);
const lean = line([50, 158], 17, [125, 165]);
const hang = mirror(120, 98, [22, 16]), pullTop = mirror(120, 64, [24, 16], { el: 'D', er: 'D' });
const quad = P([107, 135], 14, [148, 165], [79, 163], { k: 'D', fd: 180 });
const sideHang = P([112, 98], 92.7, [110, 16], [112, 154], { fd: -20 });
const wallPlank = P([108, 125], 0, [150, 165], [52, 125], { fd: 90 });
const chestWall = hs([120, 165], 125, 100);
const flHang = P([120, 122], 90, [120, 40], [98, 152], { fd: 200 });
const FL = (foot, k, o) => P([144, 76], 180, [120, 40], foot, { k, fd: 60, ...o });
// Back lever: หมุนตัวรอบบาร์โดยแขนยาวคงที่ s = ไหล่, t = มุมลำตัว, ho = เลื่อนผมไปด้านหลังศีรษะให้เห็นว่าหันหน้าทางไหน
const spin = (s, t) => {
  const h = go(s, t + 180, TORSO);
  return P(h, t, [120, 40], go(h, t - 107, 27), { k: go(h, t - 46, LEG), fd: t - 120, ho: 45 });
};
const BL = (foot, k, o) => P([96, 76], 0, [120, 40], foot, { k, fd: 195, ho: 45, ...o });
const blTuck = spin([138, 76], 0), blAdv = BL([68, 104], 'D'), inverted = spin([118, 80], 265), blDrop = spin([134, 77], 315);
const PL = (foot, k, o) => P([92, 127.5], 0, [120, 165], foot, { k, fd: 180, ...o });
const support = P([120, 102], 90, [120, 100], [118, 158], { fd: -30 });
const supportPrep = P([118, 114], 90, [120, 100], [116, 162], { fd: 0 });
const dipLow = fromS([126, 88], 75, [120, 100], [92, 156], { fd: 200 });
const lsitStart = P([110, 142], 87, [115, 140], [145, 162], { k: 'U', fd: 0 });
const tuckSit = P([110, 142], 87, [115, 140], [138, 148], { k: 'U', fd: 0 });
const archA = F(120, 112, [80, 58], [160, 58], [110, 166], [130, 166], { el: 'S', er: 'S', top: true });
const archB = F(130, 112, [80, 58], [160, 58], [114, 166], [134, 166], { el: 'S', er: 'D', top: true });
const topDown = o => mirror(120, 112, o.hand, { top: true, ...o });
const frontStand = (hand, o) => mirror(120, 108, hand, o);

const BAR = { hbar: [60, 180, 16] }, DOT = y => ({ bar: [120, y] }), DIPS = { pbar: [70, 170, 102] }, RINGS = { ring: [120, 100] }, LOWP = { pbar: [90, 142, 142] };
const X = (a, b, props = {}, side, mid) => ({ a, b, props, side, mid }); // side = มุมมองด้านข้างของท่าที่ภาพหลักมองจากด้านบน
const prone = (hand, e) => P([106, 160], 9, hand, [51, 162], { e, fd: 190, hd: 25 });

// Side plank: วาดคนหันหน้าเข้าหาเรา แล้วเอียงทั้งตัวลงไปที่พื้น (rot องศา, ty เลื่อนลง)
const tilt = (rot, ty, lf, rf) => {
  const sin = Math.sin(rad(rot)), cos = Math.cos(rad(rot)), el = [130 + 20 * sin, 66 + 20 * cos];
  return F(120, 108, [108, 100], [el[0] + 10 * cos, el[1] - 10 * sin], lf, rf, { er: el, rot, ty });
};
const sideUp = tilt(77, 35, [114, 164], [128, 164]);
const wallHand = { hand2: [146, 82], e2: 'D' };

const POSES = {
  'wall-pushup': X(line([80, 158], 75, [144, 66], { fd: 0 }), line([80, 158], 65, [144, 66], { fd: 0, e: 'D' }), { wall: 147 }),
  'incline-pushup': X(line([60, 158], 44, [140, 126]), line([60, 158], 30, [140, 126]), { box: [128, 128, 60] }),
  'pushup': X(pushTop, pushLow),
  'diamond-pushup': X(line([68, 158], 19.7, [156, 165]), line([68, 158], 4, [152, 165])),
  'archer-pushup': X({ ...archA, prone: true }, { ...archB, prone: true }, { mat: true }, X(pushTop, pushLow)),
  'pseudo-planche-pushup': X(lean, line([50, 158], 5, [125, 165])),
  'one-arm-pushup': X({ ...pushTop, hand2: [128, 134], e2: 'U' }, { ...pushLow, hand2: [136, 146], e2: 'U' }),

  'pike-hold': X(P([104, 133], 11, [145, 165], [79, 160], { k: 'D', fd: 200 }), pike([85, 158], [145, 165])),
  'pike-pushup': X(pike([85, 158], [145, 165]), pike([85, 158], [145, 165], [150, 143])),
  'elevated-pike-pushup': X(pike([70, 116], [135, 165]), pike([70, 116], [135, 165], [139, 143]), { box: [36, 124, 50] }),
  'wall-hspu-negative': X(hs([128, 165], 125, 82), hs([128, 165], 144, 82), { wall: 145 }),
  'wall-hspu': X(hs([128, 165], 144, 82), hs([128, 165], 125, 82), { wall: 145 }),
  'deficit-hspu': X(hs([128, 148], 108, 82), hs([128, 148], 142, 82), { wall: 145, pbar: [110, 142, 150] }),

  'chair-dip': X(P([87.7, 119.8], 95, [80, 116], [128, 158], { k: 'U', fd: 30 }), P([91, 142], 96, [80, 116], [128, 158], { k: 'U', fd: 30 }), { box: [30, 118, 52] }),
  'support-hold': X(supportPrep, support, DIPS),
  'negative-dip': X(support, dipLow, DIPS),
  'dip': X(support, dipLow, DIPS),
  'ring-dip': X(support, dipLow, RINGS),

  'straight-bar-dip': X(fromS([120, 58], 80, [120, 98], [104, 155], { fd: -30 }), fromS([132, 82], 55, [120, 98], [84, 162], { k: 'S', fd: 200 }), { bar: [120, 98] }),

  'snow-angel': X(topDown({ hand: [28, 106], prone: true }), topDown({ hand: [22, 32], prone: true }), { mat: true }, X(prone([110, 146], 'U'), prone([186, 142], 'U'))),
  'dead-hang': X({ ...hang, box: [90, 158, 60] }, hang, BAR),
  'scap-pull': X(hang, mirror(120, 87, [22, 16], { el: 'S', er: 'S' }), BAR),
  'band-pullup': X({ ...hang, band: true }, { ...pullTop, band: true }, BAR),
  'negative-pullup': X(pullTop, hang, BAR),
  'chinup': X(mirror(120, 98, [11, 16]), mirror(120, 64, [13, 16], { el: 'D', er: 'D' }), BAR),
  'pullup': X(hang, pullTop, BAR),
  'chest-to-bar': X(mirror(120, 116, [22, 34], {}, [8, 46]), mirror(120, 64, [24, 34], { el: 'D', er: 'D' }, [8, 50]), { hbar: [60, 180, 34] }),
  'explosive-pullup': X(mirror(120, 122, [22, 42], {}, [8, 40]), mirror(120, 56, [24, 42], {}, [8, 48]), { hbar: [60, 180, 42] }),
  'archer-pullup': X(F(120, 84.5, [80, 16], [160, 16], [112, 140], [128, 140]), F(128, 64, [80, 16], [160, 16], [120, 120], [136, 120], { er: 'D' }), BAR),
  'muscle-up': X(P([120, 132], 90, [120, 50], [100, 160], { fd: 200 }), P([116, 54], 87, [120, 50], [110, 109], { fd: -30 }), DOT(50)),

  'prone-w': X(topDown({ hand: [30, 36], prone: true }), topDown({ hand: [36, 56], el: 'D', er: 'D', prone: true }), { mat: true }, X(prone([186, 142], 'U'), prone([160, 138], 'L'))),
  'incline-row': X(line([180, 160], 140, [140, 76], { fd: 60 }), line([180, 160], 125, [140, 76], { fd: 60, e: 'D' }), { bar: [140, 76] }),
  'inverted-row': X(line([195, 160], 175, [100, 112], { fd: 70 }), line([195, 160], 160, [100, 112], { fd: 70, e: 'D' }), { bar: [100, 112] }),
  'archer-row': X(archA, archB, { mat: true, hbar: [50, 190, 58] }, X(line([195, 160], 175, [100, 112], { fd: 70 }), line([195, 160], 160, [100, 112], { fd: 70, e: 'D' }), { bar: [100, 112] })),
  'tuck-fl-row': X(FL([152, 50], 'L'), P([146, 53], 180, [120, 40], [154, 27], { k: 'L', e: 'D', fd: 60 }), DOT(40)),

  'squat': X(stand, P([88, 138], 60, [148, 98], [115, 162], { fd: 0, e: 'D' })),
  'reverse-lunge': X(stand, P([110, 130], 90, [117, 126], [143, 162], { fd: 0, k: 'U', foot2: [68, 156], k2: 'D', fd2: -80 })),
  'bulgarian-squat': X(P([112, 108], 85, [122, 103], [125, 162], { fd: 0, foot2: [62, 118], k2: 'D', fd2: 180 }), P([102, 134], 75, [122, 130], [125, 162], { fd: 0, foot2: [62, 118], k2: 'D', fd2: 180 }), { box: [24, 124, 46] }),
  'jump-squat': X(P([88, 138], 60, [148, 98], [115, 162], { fd: 0, e: 'D' }), P([113, 84], 90, [103, 80], [115, 139], { fd: -60 })),
  'shrimp-squat': X(P([113, 107], 90, [96, 98], [115, 162], { fd: 0, foot2: [95, 98], k2: 'D', fd2: 90 }), P([92, 134], 55, [86, 126], [115, 162], { fd: 0, foot2: [84, 128], k2: 'D', fd2: 110, hand2: [150, 104], e2: 'D' })),
  'pistol-squat': X(P([113, 107], 90, [150, 78], [115, 162], { fd: 0, e: 'D', foot2: [150, 143], fd2: 45 }), P([92, 142], 55, [150, 104], [115, 162], { fd: 0, e: 'D', foot2: [147, 146], fd2: 70 })),

  'glute-bridge': X(P([112, 157], 180, [108, 163], [146, 162], { k: 'U', e: 'U', fd: 0 }), P([107, 139], 207, [106, 163], [146, 162], { k: 'U', e: 'S', fd: 0, hd: 180 })),
  'single-leg-bridge': X(P([112, 157], 180, [108, 163], [146, 162], { k: 'U', e: 'U', fd: 0, foot2: [151, 118], fd2: 100 }), P([107, 139], 207, [106, 163], [146, 162], { k: 'U', e: 'S', fd: 0, hd: 180, foot2: [155, 111], fd2: 100 })),
  'sliding-curl': X(P([106, 143], 201, [106, 163], [158, 162], { k: 'U', e: 'S', fd: 80, hd: 180 }), P([107, 139], 207, [106, 163], [134, 162], { k: 'U', e: 'S', fd: 60, hd: 180 }), { towel: true }),
  'nordic-negative': X(P([90, 134], 90, [114, 112], [62, 162], { k: 'D', e: 'D', fd: 180 }), P([111, 144], 40, [166, 144], [62, 162], { k: 'D', e: 'D', fd: 180 }), { anchor: [58, 150] }),

  'dead-bug': X(P([118, 157], 180, [76, 118], [146, 129], { k: 'U', fd: 60 }), P([118, 157], 180, [76, 118], [146, 129], { k: 'U', fd: 60, hand2: [38, 146], foot2: [172, 146], k2: 'U', fd2: 60 })),
  'plank': X(P([109, 138], 351, [170, 165], [62, 162], { k: 'D', e: 'D', fd: 200 }), line([53, 158], 7.6, [170, 165], { e: 'D' })),
  'hollow-hold': X(P([118, 158], 180, [36, 158], [174, 158], { fd: 40, e: 'U' }), P([118, 158], 160, [42, 129], [171, 140], { fd: 20, e: 'U', k: 'U' })),
  'chair-knee-raise': X(P([112, 98], 90, [134, 76], [112, 154], { e: [112, 76], fd: -30 }), P([113, 97], 94, [134, 76], [138, 116], { e: [111, 75], k: [139, 88], fd: -20 }), { chair: true }),
  'hanging-knee-raise': X(sideHang, fromS([110, 56], 103, [110, 16], [142, 118], { k: 'U', fd: -20 }), { bar: [110, 16] }),
  'tuck-l-sit': X(lsitStart, tuckSit, LOWP),
  'l-sit': X(tuckSit, P([110, 142], 87, [115, 140], [166, 136], { k: 'U', fd: 20 }), LOWP),
  'toes-to-bar': X(sideHang, fromS([106, 56], 128, [110, 16], [118, 35], { k: 'R', fd: 90 }), { bar: [110, 16] }, null, fromS([108, 56], 112, [110, 16], [178, 88], { k: 'S', fd: 60 })),

  'side-plank': { ...X(tilt(62, 47, [97, 155], [101, 157]), sideUp), arrow: [[124, 160], [124, 132]] },
  'side-plank-leg': X(sideUp, tilt(77, 35, [86, 156], [128, 164])),
  'superman-hold': X(P([106, 161], 2, [187, 160], [50, 163], { e: 'S', k: 'S', fd: 190 }), P([106, 161], 13, [185, 139], [52, 148], { e: 'S', k: 'S', fd: 170, hd: 25 })),
  'arch-hold': X(P([106, 161], 2, [187, 160], [50, 163], { e: 'S', k: 'S', fd: 190 }), P([106, 161], 23, [177, 121], [58, 133], { e: 'S', k: 'S', fd: 150, hd: 35, c: -5 })),
  'calf-raise': { ...X({ ...stand, ...wallHand }, P([116, 97.05], 90, [122, 93], [117, 153], { fd: -60, ...wallHand })), props: { wall: 149 }, arrow: [[102, 166], [102, 144]] },
  'single-leg-calf-raise': { ...X({ ...stand, ...wallHand, foot2: [88, 138], k2: 'R', fd2: 200 }, P([116, 97.05], 90, [122, 93], [117, 153], { fd: -60, ...wallHand, foot2: [90, 128], k2: 'R', fd2: 200 })), props: { wall: 149 }, arrow: [[102, 166], [102, 148]] },

  'wall-plank': X(line([52, 158], 19.7, [144, 165]), wallPlank, { wall: -47 }),
  'chest-wall-handstand': X(wallPlank, hs([72, 165], 125, 100), { wall: -47 }),
  'wall-toe-pulls': X(chestWall, hs([120, 165], 125, 91, { foot2: [104, 30] }), { wall: -99 }),
  'freestanding-handstand': X(pike([92, 158], [145, 165], null, { foot2: [52, 78], k2: 'U', fd2: 150 }), hs([125, 165], 125, 90)),

  'planche-lean': X(pushTop, lean),
  'frog-stand': X(fromS([128, 126], 10, [130, 165], [95, 162], { fd: 0 }), fromS([140, 130], -20, [130, 165], [98, 143], { fd: 180 })),
  'tuck-planche': X(lean, PL([88, 150], 'R')),
  'adv-tuck-planche': X(PL([88, 150], 'R'), PL([66, 154], 'D')),
  'straddle-planche': X(PL([66, 154], 'D'), PL([38, 138], 'S', { foot2: [38, 116], k2: 'S', fd2: 170 })),

  'tuck-front-lever': X(flHang, FL([152, 50], 'L'), DOT(40), null, fromS([116, 80], 100, [120, 40], [150, 122], { k: 'U', fd: 0 })),
  'adv-tuck-front-lever': X(FL([152, 50], 'L'), FL([172, 49], 'U'), DOT(40)),
  'one-leg-front-lever': X(FL([172, 49], 'U'), FL([199, 76], 'S', { foot2: [152, 50], k2: 'L' }), DOT(40)),
  'straddle-front-lever': X(FL([172, 49], 'U'), FL([198, 88], 'S', { foot2: [198, 64], k2: 'S' }), DOT(40)),
  'front-lever': X(flHang, FL([200, 76], 'S'), DOT(40)),

  'skin-the-cat': { ...X({ ...flHang, ho: 45 }, fromS([134, 77], 60, [120, 40], [100, 160], { k: 'S', fd: -60, ho: 45 }), DOT(40), null,
    [fromS([119, 80], 93, [120, 40], [138, 156], { k: 'R', fd: -20, ho: 45 }), spin([116, 80], 100), spin([106, 77], 150), spin([102, 76], 180), spin([104, 76], 222), inverted, blDrop, blTuck, fromS([137, 76], 30, [120, 40], [84, 136], { k: 'R', fd: 230, ho: 45 })]), arrow: [[132, 152], [178, 62], [188, 128]] },
  'tuck-back-lever': X(inverted, blTuck, DOT(40), null, blDrop),
  'adv-tuck-back-lever': X(blTuck, blAdv, DOT(40)),
  'straddle-back-lever': X(blAdv, BL([42, 90], 'S', { foot2: [42, 64], k2: 'S' }), DOT(40)),
  'back-lever': X(blAdv, BL([40, 76], 'S'), DOT(40)),

  'wrist-mobility': X(quad, P([119, 138], 14, [148, 165], [79, 163], { k: 'D', fd: 180 })),
  'shoulder-circles': X(frontStand([48, 62]), frontStand([24, 32]), { arcs: true }),
  'wall-slides': X(frontStand([32, 44], { el: 'D', er: 'D' }), frontStand([22, 30]), { panel: true }),
  'cat-cow': X({ ...quad, c: 16, hd: -55 }, { ...quad, c: -13, hd: 45 }),
  'thoracic-rotation': X({ ...quad, hand: [160, 116], e: 'D', hand2: [148, 165] }, { ...quad, hand: [160, 116], e: 'U', hand2: [148, 165], hd: 40 }),
  'hip-switch': X(F(120, 148, [84, 136], [156, 136], [111, 164], [158, 156], { kl: [87, 157], kr: [134, 162] }), F(120, 148, [84, 136], [156, 136], [82, 156], [129, 164], { kl: [106, 162], kr: [153, 157] }), {}, null, F(120, 148, [84, 136], [156, 136], [100, 164], [140, 164], { kl: [100, 138], kr: [140, 138] })),
  'deep-squat': X(stand, P([96, 143], 70, [136, 110], [115, 162], { fd: 0, e: 'D' })),
  'ankle-mobility': X(P([101, 134], 82, [134, 120], [145, 162], { fd: 0, k: 'U', e: 'D', foot2: [62, 160], k2: 'D', fd2: 200 }), P([113, 134], 82, [143, 120], [145, 162], { fd: 0, k: 'R', e: 'D', foot2: [66, 160], k2: 'D', fd2: 200 }), { wall: 166 }),

  'warmup': X(stand, P([113, 107], 90, [142, 82], [140, 126], { fd: -20, k: 'U', e: 'D', foot2: [113, 162], fd2: 0, hand2: [92, 92], e2: 'L' })),
  'cooldown': X(frontStand([49, 72]), P([88, 157], 38, [147, 146], [143, 160], { k: 'U', e: 'U', fd: 80 })),
};

// ---------- วาด ----------
// คืนตำแหน่งข้อต่อทั้งหมด (ใช้ทั้งวาดและตรวจในเทสต์)
function solve(p) {
  if (p.front) {
    const sy = p.hy - TORSO, limb = (a, b, l, d) => ({ a, b, m: joint(a, b, l, l, d), max: 2 * l });
    return { front: true, neck: [p.cx, sy], hip: [p.cx, p.hy], hd: 90,
      arms: [limb([p.cx - 10, sy], p.lh, ARM, p.el), limb([p.cx + 10, sy], p.rh, ARM, p.er)],
      legs: [limb([p.cx - 6, p.hy], p.lf, LEG, p.kl), limb([p.cx + 6, p.hy], p.rf, LEG, p.kr)] };
  }
  const s = go(p.h, p.t, TORSO);
  const limb = (a, b, l, d) => ({ a, b, m: joint(a, b, l, l, d), max: 2 * l });
  return { neck: s, hip: p.h, hd: p.hd ?? p.t,
    arms: [limb(s, p.hand2 || p.hand, ARM, p.e2 || p.e), limb(s, p.hand, ARM, p.e)],
    legs: [limb(p.h, p.foot2 || p.foot, LEG, p.k2 || p.k), limb(p.h, p.foot, LEG, p.k)] };
}

const n = v => Math.round(v * 10) / 10;
const pt = a => `${n(a[0])},${n(a[1])}`;
const path = (pts, cls) => `<polyline class="${cls}" points="${pts.map(pt).join(' ')}"/>`;

function props(q, p) {
  let s = '';
  if (q.mat || p.top) s += '<rect class="mat" x="50" y="22" width="140" height="150" rx="8"/>';
  else s += `<line class="ground" x1="14" x2="226" y1="${G + 1}" y2="${G + 1}"/>`;
  if (q.panel) s += `<rect class="mat" x="60" y="4" width="120" height="${G - 4}"/>`;
  if (q.wall) s += `<rect class="solid" x="${q.wall > 0 ? q.wall : -q.wall - 9}" y="4" width="9" height="${G - 4}"/>`;
  for (const b of [q.box, p.box]) if (b) s += `<rect class="solid" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${G - b[1]}" rx="3"/>`;
  if (q.hbar) { const [a, b, y] = q.hbar; s += (q.mat ? '' : `<path class="post" d="M${a + 4},${y}V${G}M${b - 4},${y}V${G}"/>`) + `<line class="bar" x1="${a}" x2="${b}" y1="${y}" y2="${y}"/>`; }
  if (q.pbar) { const [a, b, y] = q.pbar; s += `<path class="post" d="M${a + 6},${y}V${G}M${b - 6},${y}V${G}"/><line class="bar" x1="${a}" x2="${b}" y1="${y}" y2="${y}"/>`; }
  if (q.chair) s += `<path class="post" d="M90,24V${G}M90,108L116,84"/><line class="bar" x1="90" x2="134" y1="83" y2="83"/><line class="bar" x1="134" x2="134" y1="83" y2="66"/><rect class="solid" x="94" y="48" width="9" height="50" rx="3"/>`;
  if (q.bar) s += `<path class="post" d="M${q.bar[0]},${q.bar[1]}V${G}"/>`;
  if (q.ring) s += `<path class="post thin" d="M${q.ring[0]},-10V${q.ring[1] - 8}"/>`;
  if (q.anchor) s += `<rect class="solid" x="${q.anchor[0] - 12}" y="${q.anchor[1] - 4}" width="16" height="${G - q.anchor[1] + 4}" rx="3"/>`;
  if (q.towel) s += `<rect class="towel" x="${p.foot[0] - 10}" y="164" width="22" height="4" rx="2"/>`;
  if (q.arcs) s += '<circle class="arc" cx="110" cy="66" r="40"/><circle class="arc" cx="130" cy="66" r="40"/>';
  if (p.band) s += `<path class="bandp" d="M120,16L${p.lf[0]},${p.lf[1] + 5}H${p.rf[0]}L120,16"/>`;
  return s;
}

function figure(p, q = {}) {
  const j = p.j || solve(p), head = go(j.neck, j.hd, 15);
  const limb = (l, c) => path([l.a, l.m, l.b], c);
  const foot = (l, a, c) => path([l.b, go(l.b, a, 8)], c);
  const fd = p.fd ?? 0, far = !j.front && p.hand2;
  const mid = [(j.neck[0] + j.hip[0]) / 2, (j.neck[1] + j.hip[1]) / 2 - 2 * (p.c || 0)];
  const torso = j.front
    ? `<path class="shirt" d="M${j.neck[0] - 9},${j.neck[1]}h18l-3,${TORSO - 2}h-12z"/>`
    : `<path class="torso" d="M${pt(j.hip)}Q${pt(mid)} ${pt(j.neck)}"/>`;
  const r = 9, hair = j.hd + (p.ho || 0), a1 = go(head, hair - 90, r), a2 = go(head, hair + 90, r);
  const skull = `<circle class="skin" cx="${n(head[0])}" cy="${n(head[1])}" r="${r}"/>${p.prone ? `<circle class="hair" cx="${n(head[0])}" cy="${n(head[1])}" r="${r}"/>` : ''}<path class="hair" d="M${pt(a1)}A${r},${r} 0 0 0 ${pt(a2)}z"/>`;
  const legs = j.front
    ? limb(j.legs[0], 'leg') + limb(j.legs[1], 'leg') + (p.top ? '' : foot(j.legs[0], 200, 'shoe') + foot(j.legs[1], -20, 'shoe'))
    : null;
  const body = j.front ? legs + torso + skull + limb(j.arms[0], 'arm') + limb(j.arms[1], 'arm')
    : (p.foot2 ? limb(j.legs[0], 'leg far') + foot(j.legs[0], p.fd2 ?? fd, 'shoe far') : '') + (far ? limb(j.arms[0], 'arm far') : '')
      + limb(j.legs[1], 'leg') + foot(j.legs[1], fd, 'shoe') + torso + skull + limb(j.arms[1], 'arm');
  const dot = q.bar ? `<circle class="dotbar" cx="${q.bar[0]}" cy="${q.bar[1]}" r="5"/>` : q.ring ? `<circle class="ringp" cx="${q.ring[0]}" cy="${q.ring[1]}" r="8"/>` : '';
  const tilted = p.rot ? `<g transform="translate(0 ${n(p.ty)}) rotate(${n(p.rot)} 120 110)">${body}${p.arrows || ''}</g>` : body;
  const inner = props(q, p) + tilted + dot + (p.rot ? '' : p.arrows || '') + (p.over || '');
  // ท่านอนที่มองจากด้านบน: หมุนให้ตัวอยู่แนวนอน หัวไปทางขวา จะได้ไม่เหมือนคนยืน
  return `<svg class="fig" viewBox="0 -14 240 190" aria-hidden="true">${p.top ? `<g transform="rotate(90 120 88)">${inner}</g>` : inner}</svg>`;
}

// ---------- ภาพเคลื่อนไหว: ท่าระหว่าง a กับ b ที่เวลา t (0 ถึง 1) ----------
const mix = (a, b, t) => a + (b - a) * t;
const mixP = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const mixA = (a, b, t) => a + (((b - a) % 360 + 540) % 360 - 180) * t; // หมุนทางที่สั้นกว่า
const polar = (o1, p1, o2, p2, o, t) => go(o, mixA(angle(o1, p1), angle(o2, p2), t), mix(dist(o1, p1), dist(o2, p2), t));

function between(x, y, t) {
  const A = solve(x), B = solve(y);
  if (!!A.front !== !!B.front) return null; // คนละมุมมอง เคลื่อนไหวต่อกันไม่ได้
  const hip = mixP(A.hip, B.hip, t);
  const neck = polar(A.hip, A.neck, B.hip, B.neck, hip, t);
  const limb = (l, m, root) => {
    const a = root(l, m);
    if (dist(l.b, m.b) < 4) { // มือหรือเท้าอยู่กับที่: ยึดจุดสัมผัสไว้ แล้วคำนวณข้อพับใหม่
      const b = mixP(l.b, m.b, t);
      const rel = v => { // ตำแหน่งข้อพับเทียบกับเส้นตรงจากต้นถึงปลายแขนขา
        const d = Math.max(dist(v.a, v.b), 0.5), u = [(v.b[0] - v.a[0]) / d, (v.b[1] - v.a[1]) / d], w = [v.m[0] - v.a[0], v.m[1] - v.a[1]];
        return [(w[0] * u[0] + w[1] * u[1]) / d, u[0] * w[1] - u[1] * w[0]];
      };
      const [k, h] = mixP(rel(l), rel(m), t), d = Math.max(dist(a, b), 0.5), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      return { a, b, m: [a[0] + u[0] * k * d - u[1] * h, a[1] + u[1] * k * d + u[0] * h] };
    }
    const m2 = polar(l.a, l.m, m.a, m.m, a, t);
    return { a, m: m2, b: polar(l.m, l.b, m.m, m.b, m2, t) };
  };
  const arms = A.arms.map((l, i) => limb(l, B.arms[i], (p, q) => (A.front ? mixP(p.a, q.a, t) : neck)));
  const legs = A.legs.map((l, i) => limb(l, B.legs[i], (p, q) => (A.front ? mixP(p.a, q.a, t) : hip)));
  const j = { front: A.front, hip, neck, hd: mixA(A.hd, B.hd, t), arms, legs };
  const near = t < 0.5 ? x : y, f = p => p.fd ?? 0, f2 = p => p.fd2 ?? f(p);
  return { ...near, j, rot: x.rot && mix(x.rot, y.rot, t), ty: x.rot && mix(x.ty, y.ty, t), c: mix(x.c || 0, y.c || 0, t), fd: mixA(f(x), f(y), t), fd2: mixA(f2(x), f2(y), t),
    hand2: x.hand2 || y.hand2, foot2: x.foot2 || y.foot2, foot: legs[1].b, lf: legs[0].b, rf: legs[1].b };
}

// ท่าที่ต้องผ่านจังหวะกลางจะมี mid (จังหวะเดียว หรือหลายจังหวะเรียงกัน)
const at = (x, t) => {
  const k = [x.a, ...[x.mid || []].flat(), x.b], i = Math.min(k.length - 2, Math.floor(t * (k.length - 1)));
  return between(k[i], k[i + 1], t * (k.length - 1) - i);
};

// ลูกศรบอกทางเคลื่อนของส่วนที่ขยับมากที่สุด
function withArrows(v) {
  if (v.arrow) { // ลูกศรที่กำหนดเอง
    const [a, b, c = a] = v.arrow, g = angle(c, b), d = `M${pt(a)}Q${pt(c)} ${pt(b)}M${pt(go(b, g + 145, 11))}L${pt(b)}L${pt(go(b, g - 145, 11))}`;
    return { ...v.a, over: `<path class="arrow halo" d="${d}"/><path class="arrow" d="${d}"/>` };
  }
  const x = v.a, y = v.b, m = at(v, 0.5);
  if (!m) return x;
  const A = solve(x), B = solve(y), M = m.j;
  const all = [
    ...A.arms.map((l, i) => ['arm', l.b, M.arms[i].b, B.arms[i].b]),
    ...A.arms.map((l, i) => ['elbow', l.m, M.arms[i].m, B.arms[i].m]),
    ...A.legs.map((l, i) => ['leg', l.b, M.legs[i].b, B.legs[i].b]),
    ['body', A.hip, M.hip, B.hip], ['body', A.neck, M.neck, B.neck],
  ].map(v => ({ k: v[0], a: v[1], m: v[2], b: v[3], d: dist(v[1], v[3]) * ({ body: 1.7, elbow: 0.5 }[v[0]] || 1) })).filter(v => v.d > 12);
  if (!all.length) return x;
  const top = all.sort((p, q) => q.d - p.d)[0];
  const pick = A.front && top.k !== 'body' ? all.filter(v => v.k === top.k) : [top];
  const arrows = pick.map(({ a, m: mid, b }) => {
    const c = [2 * mid[0] - (a[0] + b[0]) / 2, 2 * mid[1] - (a[1] + b[1]) / 2], g = angle(dist(c, b) > 1 ? c : a, b);
    const s = go(b, g + 180, 5);
    const d = `M${pt(a)}Q${pt(c)} ${pt(s)}`, tip = `M${pt(go(b, g + 145, 11))}L${pt(b)}L${pt(go(b, g - 145, 11))}`;
    return `<path class="arrow halo" d="${d}${tip}"/><path class="arrow" d="${d}${tip}"/>`;
  }).join('');
  return { ...x, arrows };
}

globalThis.CaliPoses = { POSES, solve, dist, figure, at, withArrows, GROUND: G };
})();
