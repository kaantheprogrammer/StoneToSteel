// Birlik modelleri: her hat, her çağda ayrı silah ve kıyafet. Yüz +Z yönüdür, boy 1 birimdir.
import * as THREE from 'three';
import { Model, TEAM } from './build.js';

const SKIN = '#c08a64|skin', WOOD = '#7d5a37|wood', STEEL = '#c2c8cc|metal', BRONZE = '#c08440|metal', IRON = '#868c91|metal', DARK = '#2e2a27|leather', GOLD = '#d0a245|metal', LEATHER = '#7a5233|leather';
const LINEN = '#cdbf9f|cloth', WHITE = '#e6e0d2|cloth', KHAKI = '#77745a|cloth', KHAKI2 = '#66654e|cloth', OLIVE = '#5f6650|paint', OLIVE2 = '#4c5241|paint', BLACK = '#23231f|metal', HAIR = '#2f2119|plain', RUBBER = '#26262a|leather';
const T1 = { t: 1 };
const ARM = [3, -0.15, 0.78, 0], KNEE = 0.23;

/** Yaya gövdesi. o: {legs, boots, torso, skirt, sash, shoulder, skin, beard, ride, bare} */
function body(m, o = {}) {
  const hi = m.q >= 0.7, legs = o.legs || LEATHER, boots = o.boots || DARK, tor = o.torso || TEAM, tt = o.torso ? {} : T1, skin = o.skin || SKIN;
  for (const s of [-1, 1]) {
    if (o.ride) { m.limb([s * 0.07, 0.5, 0], [s * 0.19, 0.4, 0.13], 0.064, 0.05, legs).limb([s * 0.19, 0.4, 0.13], [s * 0.205, 0.2, 0.05], 0.046, 0.036, boots).limb([s * 0.205, 0.17, 0.03], [s * 0.21, 0.165, 0.13], 0.036, 0.028, boots); continue; }
    const hip = [s > 0 ? 1 : 2, s * 0.07, 0.5, 0], sh = [(s > 0 ? 7 : 8) + KNEE, s * 0.07, 0.5, 0];
    m.limb([s * 0.068, 0.49, 0], [s * 0.076, 0.27, 0.012], 0.066, 0.047, legs, { part: hip });
    m.limb([s * 0.076, 0.27, 0.012], [s * 0.08, 0.07, -0.008], 0.045, 0.03, o.greave || (o.tallBoots ? boots : legs), { part: sh, bulge: 0.08 });
    m.limb([s * 0.08, 0.032, -0.025], [s * 0.085, 0.028, 0.08], 0.036, 0.028, boots, { part: sh });
    if (hi && !o.greave) m.cyl(0.043, 0.036, 0.1, s * 0.08, 0.05, -0.006, boots, { part: sh });
  }
  m.lathe([[0.098, 0.46], [0.108, 0.51], [0.1, 0.575], [0.118, 0.67], [0.132, 0.745], [0.118, 0.8], [0.06, 0.838], [0.03, 0.85]], 0, 0, 0, tor, { s: [1.13, 1, 0.68], ...tt });
  const sk = o.skirt === undefined ? (o.torso ? null : TEAM) : o.skirt;
  if (sk && !o.ride) m.lathe([[0.15, 0.385], [0.136, 0.44], [0.112, 0.52], [0.106, 0.57]], 0, 0, 0, sk, { s: [1.06, 1, 0.84], ...(sk === TEAM ? T1 : {}) });
  if (o.sash) m.lathe([[0.1, 0.535], [0.115, 0.545], [0.115, 0.59], [0.1, 0.6]], 0, 0, 0, o.sash, { s: [1.13, 1, 0.74], ...(o.sash === TEAM ? T1 : {}) });
  if (o.shoulder) for (const s of [-1, 1]) m.ball(0.066, s * 0.148, 0.785, 0, o.shoulder, { s: [1.05, 0.72, 1.05], ...(o.shoulder === TEAM ? T1 : {}) });
  m.limb([0, 0.82, 0], [0, 0.875, 0.005], 0.042, 0.038, skin);
  m.ball(0.068, 0, 0.92, 0.004, skin, { s: [0.88, 1.14, 1] });
  if (hi) { m.limb([0, 0.925, 0.066], [0, 0.905, 0.078], 0.009, 0.013, skin, { n: 5 }); for (const s of [-1, 1]) m.ball(0.0085, s * 0.025, 0.932, 0.063, '#1c1612|skin').ball(0.016, s * 0.06, 0.915, 0, skin, { s: [0.5, 1.2, 0.8] }); }
  if (o.beard) m.ball(0.05, 0, 0.885, 0.026, HAIR, { s: [0.95, 0.9, 0.85] });
  if (o.hair) m.ball(0.074, 0, 0.935, -0.012, HAIR, { s: [0.92, 1.1, 0.95] });
}
const RH = [-0.175, 0.6, 0.215]; // sağ el
const armUp = (m, c = SKIN, o = {}) => m.limb([-0.15, 0.785, 0], [-0.192, 0.635, 0.03], 0.046, 0.038, c, { part: ARM, ...o }).limb([-0.192, 0.635, 0.03], RH, 0.037, 0.028, c === TEAM || o.sleeve ? c : c, { part: ARM, ...o }).ball(0.034, ...RH, SKIN, { part: ARM });
const armL = (m, c = SKIN, o = {}) => m.limb([0.15, 0.785, 0], [0.188, 0.625, -0.005], 0.046, 0.038, c, { part: [9, 0.15, 0.785, 0], ...o }).limb([0.188, 0.625, -0.005], [0.17, 0.485, 0.075], 0.037, 0.027, c, { part: [9, 0.15, 0.785, 0], ...o }).ball(0.032, 0.168, 0.465, 0.085, SKIN, { part: [9, 0.15, 0.785, 0] });
const armShield = (m, c = SKIN, o = {}) => m.limb([0.15, 0.785, 0], [0.195, 0.64, 0.02], 0.046, 0.038, c, o).limb([0.195, 0.64, 0.02], [0.13, 0.6, 0.165], 0.037, 0.028, c, o);
/** İki elle öne tutuş. */
const aim = (m, c, y = 0.61, o = {}) => m.limb([-0.15, 0.785, 0], [-0.172, 0.645, 0.05], 0.046, 0.038, c, o).limb([-0.172, 0.645, 0.05], [-0.04, y, 0.14], 0.037, 0.028, c, o).ball(0.031, -0.035, y, 0.15, SKIN).limb([0.15, 0.785, 0], [0.142, 0.655, 0.13], 0.046, 0.038, c, o).limb([0.142, 0.655, 0.13], [-0.005, y + 0.01, 0.3], 0.037, 0.027, c, o).ball(0.03, -0.012, y + 0.01, 0.315, SKIN);

const helm = {
  bronze: (m) => m.lathe([[0.079, 0.915], [0.082, 0.95], [0.064, 1.0], [0.03, 1.035], [0.006, 1.06]], 0, 0, 0, BRONZE),
  crest: (m, c = BRONZE) => { m.lathe([[0.08, 0.905], [0.084, 0.94], [0.07, 0.99], [0.035, 1.02], [0, 1.026]], 0, 0, 0, c).cyl(0.092, 0.09, 0.012, 0, 0.925, 0.012, c); for (const s of [-1, 1]) m.box(0.014, 0.085, 0.05, s * 0.066, 0.85, 0.022, c); for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.32; m.box(0.024, 0.06, 0.045, 0, 1.015 * 1 - Math.abs(a) * Math.abs(a) * 0.06, -a * 0.085, TEAM, { ...T1, r: [a * -0.75, 0, 0], b: 0 }); } },
  great: (m) => m.cyl(0.08, 0.083, 0.135, 0, 0.85, 0, STEEL).cone(0.08, 0.045, 0, 0.985, 0, STEEL).box(0.1, 0.011, 0.012, 0, 0.93, 0.076, BLACK, { b: 0 }).box(0.013, 0.09, 0.012, 0, 0.88, 0.079, GOLD, { b: 0 }),
  kettle: (m) => m.lathe([[0.13, 0.935], [0.126, 0.945], [0.082, 0.965], [0.07, 1.0], [0.035, 1.025], [0, 1.03]], 0, 0, 0, IRON).ball(0.077, 0, 0.9, -0.014, '#6d7276|metal', { s: [1, 1.1, 0.9] }),
  bork: (m) => m.lathe([[0.074, 0.94], [0.078, 0.96], [0.07, 1.08], [0.075, 1.16], [0.04, 1.185], [0, 1.19]], 0, 0, 0, WHITE).cyl(0.081, 0.079, 0.028, 0, 0.945, 0, GOLD).box(0.12, 0.2, 0.022, 0, 0.93, -0.09, WHITE, { r: [0.22, 0, 0] }).box(0.012, 0.075, 0.012, 0, 0.965, 0.078, GOLD),
  turban: (m) => { for (let i = 0; i < 3; i++) m.ring(0.064, 0.027, 0, 0.965 + i * 0.017, 0, WHITE, { r: [Math.PI / 2 + 0.22 * (i - 1), 0.18 * (i - 1), 0], n: 12 }); m.dome(0.055, 0, 0.99, 0, TEAM, T1); },
  morion: (m) => m.lathe([[0.082, 0.945], [0.08, 0.97], [0.06, 1.015], [0.02, 1.045], [0, 1.05]], 0, 0, 0, STEEL).ball(0.1, 0, 0.955, 0, STEEL, { s: [1.02, 0.12, 1.45] }).ball(0.075, 0, 1.01, 0, STEEL, { s: [0.12, 0.75, 1.05] }),
  steel: (m) => m.lathe([[0.108, 0.93], [0.1, 0.935], [0.088, 0.95], [0.083, 0.985], [0.055, 1.018], [0, 1.03]], 0, 0, 0, OLIVE2, { s: [1, 1, 1.1] }),
  hood: (m, c) => m.lathe([[0.118, 0.8], [0.09, 0.85], [0.079, 0.92], [0.07, 0.985], [0.03, 1.02], [0, 1.03]], 0, 0, -0.012, c, c === TEAM ? T1 : {}),
};
const blade = (m, len, w, x, y, z, c, o = {}) => m.cyl(w * 0.34, w * 0.5, len, x, y, z, c, { n: 4, s: [1, 1, 0.26], ...o }).cone(w * 0.34, w * 0.9, x, y + len, z, c, { n: 4, s: [1, 1, 0.26], ...o, r: o.r, skip: 1 });
const sword = (m, c, len = 0.42, w = 0.05) => { const [x, y, z] = RH, p = { part: ARM }; blade(m, len, w, x, y + 0.045, z, c, p); m.box(0.12, 0.018, 0.026, x, y + 0.035, z, GOLD, p).cyl(0.012, 0.013, 0.09, x, y - 0.055, z, LEATHER, p).ball(0.018, x, y - 0.06, z, GOLD, p); };
/** Kıvrık kılıç: kısa parçalardan. */
const sabre = (m, len = 0.44, back = 1) => { const [x, y, z] = RH, p = { part: ARM }; let py = y + 0.04, pz = z; for (let i = 0; i < 4; i++) { const a = back * (0.02 + i * 0.13), l = len / 4; m.box(0.012, l * 1.08, 0.042 - i * 0.005, x, py, pz, STEEL, { ...p, r: [a, 0, 0], b: 0 }); py += Math.cos(a) * l; pz += Math.sin(a) * l; } m.box(0.03, 0.018, 0.11, x, y + 0.03, z, GOLD, p).cyl(0.012, 0.014, 0.09, x, y - 0.055, z, DARK, p); };
const bow = (m, c, r = 0.25) => {
  const x = -0.01, y = 0.62, z = 0.3; let a = [x, y - 0.03, z]; // iki kıvrımlı kol
  for (const s of [-1, 1]) { a = [x, y + s * 0.03, z]; for (const [dy, dz] of [[0.35, 0.02], [0.72, -0.03], [0.97, -0.12], [1.06, -0.1]]) { const b = [x, y + s * dy * r, z + dz * r * 2.1]; m.limb(a, b, 0.012, 0.009, c, { n: 5 }); a = b; } }
  m.cyl(0.0035, 0.0035, r * 2.1, x, y - r * 1.05, z - r * 0.22, '#e8e2d2|cloth', { n: 3 }).cyl(0.005, 0.005, 0.42, x, y, z - 0.2, '#d6c79e|wood', { n: 4, r: [Math.PI / 2, 0, 0], part: [5, 0.3] });
};
const gun = (m, len = 0.62, y = 0.62, wood = WOOD, part = [5, -0.08]) => { m.limb([-0.05, y - 0.035, -0.1], [-0.045, y + 0.005, 0.12], 0.03, 0.02, wood, { part, n: 6, s: [0.7, 1, 1] }).box(0.028, 0.036, len * 0.62, -0.045, y - 0.004, 0.1 + len * 0.31, wood, { part }).cyl(0.011, 0.014, len, -0.045, y + 0.022, 0.08, BLACK, { n: 7, r: [Math.PI / 2, 0, 0], part }).box(0.03, 0.028, 0.09, -0.045, y + 0.012, 0.07, BLACK, { part }); };
const quiver = (m) => { m.cyl(0.036, 0.03, 0.27, 0.08, 0.52, -0.115, LEATHER, { r: [0, 0, 0.35] }); if (m.q >= 0.7) for (let i = 0; i < 5; i++) m.box(0.008, 0.06, 0.02, -0.02 + (i % 3) * 0.02, 0.775, -0.125 + (i >> 1) * 0.013, WHITE, { b: 0, r: [0, 0, 0.35] }); };
const pack = (m, c = '#6b5d43|cloth') => m.box(0.19, 0.2, 0.1, 0, 0.56, -0.135, c, { b: 0.03 }).cyl(0.038, 0.038, 0.24, 0.12, 0.79, -0.135, '#7d7054|cloth', { r: [0, 0, Math.PI / 2] });
const roundShield = (m, r, c, boss = BRONZE, z = 0.21) => m.lathe([[r, 0], [r * 0.98, 0.014], [r * 0.6, 0.034], [0, 0.044]], 0.14, 0.6, z, c, { r: [Math.PI / 2, 0, 0], ...(c === TEAM ? T1 : {}) }).ring(r * 0.97, 0.011, 0.14, 0.6, z + 0.006, boss, {}).ball(0.04, 0.14, 0.6, z + 0.04, boss, { s: [1, 1, 0.6] });
const muscle = (m, c) => m.lathe([[0.112, 0.55], [0.108, 0.6], [0.126, 0.68], [0.139, 0.745], [0.126, 0.795], [0.075, 0.828]], 0, 0, 0, c, { s: [1.14, 1, 0.73] });
const pteruges = (m, c = LEATHER) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; m.box(0.045, 0.14, 0.012, Math.sin(a) * 0.125, 0.42, Math.cos(a) * 0.1, c, { r: [0, a, 0], b: 0 }); } };

const LINE = {
  infantry(m, a) {
    if (a === 1) { body(m, { legs: SKIN, boots: LEATHER, torso: SKIN, hair: 1, beard: 1, skirt: '#7d5b3b|leather', sash: TEAM }); m.lathe([[0.112, 0.56], [0.122, 0.67], [0.13, 0.74]], 0.004, 0, 0, '#8d6a45|leather', { s: [1.15, 1, 0.72] }); armUp(m); armL(m); m.limb([-0.175, 0.55, 0.215], [-0.175, 1.0, 0.215], 0.018, 0.045, WOOD, { part: ARM }).rock(0.075, -0.175, 1.0, 0.215, '#8f8a82', { part: ARM }).ring(0.045, 0.01, -0.175, 0.96, 0.215, LINEN, { r: [Math.PI / 2, 0, 0], part: ARM }); }
    if (a === 2) { body(m, { legs: SKIN, boots: LEATHER, sash: LEATHER, beard: 1 }); armUp(m); armShield(m); helm.bronze(m); const p = { part: ARM }; m.cyl(0.013, 0.015, 0.56, -0.175, 0.47, 0.215, WOOD, p).box(0.018, 0.12, 0.1, -0.175, 0.88, 0.275, BRONZE, p).box(0.022, 0.16, 0.03, -0.175, 0.86, 0.33, BRONZE, p); roundShield(m, 0.17, '#a5764a|leather'); }
    if (a === 3) { body(m, { legs: SKIN, boots: LEATHER, greave: IRON, skirt: TEAM }); muscle(m, IRON); pteruges(m); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.ball(0.06, s * (0.142 + i * 0.012), 0.795 - i * 0.03, 0, IRON, { s: [0.95, 0.45, 1.1] }); armUp(m); armShield(m); helm.crest(m, IRON); sword(m, STEEL, 0.32, 0.055); m.add(shieldCurve(0.17, 0.46, m), TEAM, 0.12, 0.36, 0.02, T1).box(0.035, 0.42, 0.012, 0.12, 0.38, 0.225, GOLD).ball(0.045, 0.12, 0.6, 0.222, GOLD, { s: [1, 1, 0.6] }); }
    if (a === 4) { body(m, { legs: IRON, boots: IRON, torso: IRON, skirt: TEAM, shoulder: STEEL }); m.lathe([[0.11, 0.53], [0.106, 0.58], [0.124, 0.67], [0.138, 0.745], [0.124, 0.8], [0.07, 0.835]], 0, 0, 0, TEAM, { s: [1.14, 1, 0.725], ...T1 }); armUp(m, IRON); armShield(m, IRON); helm.great(m); sword(m, STEEL, 0.5, 0.055); m.ball(0.165, 0.13, 0.57, 0.19, TEAM, { ...T1, s: [0.85, 1.45, 0.22] }).box(0.032, 0.36, 0.012, 0.13, 0.4, 0.226, WHITE).box(0.2, 0.032, 0.012, 0.13, 0.62, 0.224, WHITE); }
    if (a === 5) { body(m, { legs: '#cfc4a8|cloth', boots: '#8a3a22|leather', tallBoots: 1, beard: 0 }); m.lathe([[0.168, 0.3], [0.15, 0.4], [0.12, 0.52], [0.112, 0.57]], 0, 0, -0.004, TEAM, { ...T1, s: [1.05, 1, 0.88] }); m.lathe([[0.112, 0.53], [0.12, 0.54], [0.12, 0.59], [0.11, 0.6]], 0, 0, 0, GOLD.replace('metal', 'cloth'), { s: [1.06, 1, 0.8] }); armUp(m, TEAM, T1); armL(m, TEAM, T1); helm.bork(m); sabre(m, 0.42, 1); if (m.q >= 0.7) m.limb([-0.035, 0.9, 0.07], [0.035, 0.9, 0.07], 0.009, 0.009, HAIR, { n: 5 }); }
    if (a === 6) { body(m, { legs: KHAKI, boots: DARK, tallBoots: 1, torso: KHAKI, skirt: KHAKI, sash: LEATHER }); m.lathe([[0.131, 0.7], [0.136, 0.75], [0.12, 0.8]], 0, 0, 0, TEAM, { s: [1.15, 1, 0.72], ...T1 }); aim(m, KHAKI); helm.steel(m); pack(m); gun(m, 0.6, 0.62, WOOD, [5, 0.22]); blade(m, 0.19, 0.022, -0.045, 0.632, 0.68, STEEL, { r: [Math.PI / 2, 0, 0], part: [5, 0.22] }); }
  },
  spear(m, a) {
    const pole = (len, y, z0, tip, tl = 0.16) => { const an = 0.1, p = [5, 0.3], d = [0, Math.sin(an), Math.cos(an)], x = -0.03; m.limb([x, y, z0], [x, y + d[1] * len, z0 + d[2] * len], 0.013, 0.011, WOOD, { part: p, n: 6 }).cone(0.03, tl, x, y + d[1] * len, z0 + d[2] * len, tip, { n: 4, r: [Math.PI / 2 - an, 0, 0], s: [1, 1, 0.45], part: p }); };
    if (a === 2) { body(m, { legs: SKIN, boots: LEATHER, sash: LEATHER, hair: 1 }); aim(m, SKIN, 0.58); m.ring(0.07, 0.014, 0, 0.955, 0, TEAM, { ...T1, r: [Math.PI / 2, 0, 0], n: 12 }); pole(1.25, 0.55, -0.35, BRONZE); m.ball(0.17, 0.17, 0.6, 0.17, '#9a7145|leather', { s: [0.85, 1.2, 0.16] }).box(0.2, 0.05, 0.014, 0.17, 0.58, 0.2, TEAM, T1); }
    if (a === 3) { body(m, { legs: SKIN, boots: LEATHER, greave: BRONZE }); muscle(m, BRONZE); pteruges(m, LINEN); aim(m, SKIN, 0.58); helm.crest(m); pole(1.85, 0.52, -0.45, IRON, 0.18); m.at(0.05, -0.02, -0.01, 1, (q) => { roundShield(q, 0.2, BRONZE, BRONZE, 0.18); q.cyl(0.13, 0.13, 0.006, 0.14, 0.6, 0.212, TEAM, { ...T1, r: [Math.PI / 2, 0, 0], n: 18 }); }); }
    if (a === 4) { body(m, { legs: '#5e5140|cloth', torso: IRON, skirt: TEAM, shoulder: IRON, tallBoots: 1 }); m.lathe([[0.112, 0.54], [0.107, 0.58], [0.125, 0.68], [0.136, 0.74]], 0, 0, 0, TEAM, { ...T1, s: [1.14, 1, 0.725] }); aim(m, IRON, 0.58); helm.kettle(m); const p = { part: [3, -0.03, 0.6, 0.15] }; m.limb([-0.03, 0.12, 0.16], [-0.03, 1.32, 0.2], 0.013, 0.013, WOOD, { ...p, n: 6 }).box(0.014, 0.2, 0.11, -0.03, 1.08, 0.27, STEEL, p).cone(0.024, 0.24, -0.03, 1.31, 0.2, STEEL, { ...p, n: 4 }).box(0.012, 0.03, 0.12, -0.03, 1.17, 0.12, STEEL, p); }
    if (a === 5) { body(m, { legs: '#a8432e|cloth', torso: STEEL, skirt: TEAM, tallBoots: 1, beard: 1 }); muscle(m, STEEL); for (const s of [-1, 1]) m.ball(0.075, s * 0.16, 0.765, 0, TEAM, { ...T1, s: [0.9, 1.05, 1] }); aim(m, WHITE, 0.58); helm.morion(m); pole(2.4, 0.5, -0.6, STEEL, 0.17); }
    if (a === 6) { body(m, { legs: KHAKI, boots: DARK, tallBoots: 1, torso: KHAKI, skirt: KHAKI, sash: LEATHER }); m.lathe([[0.131, 0.7], [0.136, 0.75], [0.12, 0.8]], 0, 0, 0, TEAM, { s: [1.15, 1, 0.72], ...T1 }); aim(m, KHAKI, 0.52); helm.steel(m); pack(m); const p = { part: [5, -0.05] }; m.box(0.07, 0.09, 0.34, 0, 0.46, 0.34, BLACK, p).cyl(0.036, 0.036, 0.36, 0, 0.52, 0.48, '#4c5150|metal', { ...p, r: [Math.PI / 2, 0, 0] }).cyl(0.013, 0.013, 0.14, 0, 0.52, 0.83, BLACK, { ...p, r: [Math.PI / 2, 0, 0] }).box(0.12, 0.1, 0.1, 0.1, 0.44, 0.36, OLIVE); for (const [x, z] of [[-0.18, 0.62], [0.18, 0.62], [0, 0.2]]) m.limb([0, 0.45, 0.4], [x, 0.01, z], 0.013, 0.011, BLACK, { n: 5 }); }
  },
  ranged(m, a) {
    if (a === 2) { body(m, { legs: SKIN, boots: LEATHER, sash: LEATHER, hair: 1 }); aim(m, SKIN, 0.62); m.ring(0.07, 0.012, 0, 0.955, 0, TEAM, { ...T1, r: [Math.PI / 2, 0, 0], n: 12 }); bow(m, WOOD, 0.24); quiver(m); }
    if (a === 3) { body(m, { legs: '#8a7250|cloth', sash: IRON }); muscle(m, LEATHER); aim(m, SKIN, 0.62); helm.hood(m, '#80603c|cloth'); bow(m, '#8a3b28|leather', 0.29); quiver(m); }
    if (a === 4) { body(m, { legs: '#5e5140|cloth', torso: '#8a7a5c|cloth', skirt: TEAM, shoulder: IRON, tallBoots: 1 }); aim(m, '#8a7a5c|cloth', 0.62); helm.kettle(m); const p = [5, -0.06]; m.box(0.035, 0.045, 0.46, -0.025, 0.61, 0.24, WOOD, { part: p }); for (const s of [-1, 1]) m.limb([-0.025, 0.645, 0.44], [-0.025 + s * 0.13, 0.645, 0.42], 0.013, 0.011, STEEL, { part: p, n: 5 }).limb([-0.025 + s * 0.13, 0.645, 0.42], [-0.025 + s * 0.2, 0.645, 0.36], 0.011, 0.007, STEEL, { part: p, n: 5 }).limb([-0.025 + s * 0.2, 0.645, 0.36], [-0.025, 0.648, 0.22], 0.003, 0.003, WHITE, { part: p, n: 3 }); m.box(0.26, 0.32, 0.035, 0, 0.48, -0.125, TEAM, T1); }
    if (a === 5) { body(m, { legs: '#cfc4a8|cloth', boots: '#8a3a22|leather', tallBoots: 1 }); m.lathe([[0.165, 0.32], [0.14, 0.44], [0.116, 0.54], [0.11, 0.58]], 0, 0, 0, TEAM, { ...T1, s: [1.05, 1, 0.86] }).lathe([[0.112, 0.53], [0.12, 0.54], [0.12, 0.6], [0.11, 0.61]], 0, 0, 0, WHITE, { s: [1.06, 1, 0.8] }); aim(m, WHITE, 0.62); helm.turban(m); gun(m, 0.82, 0.63); if (m.q >= 0.7) m.limb([-0.035, 0.9, 0.07], [0.035, 0.9, 0.07], 0.01, 0.01, HAIR, { n: 5 }); }
    if (a === 6) { body(m, { legs: KHAKI2, boots: DARK, torso: KHAKI2, skirt: KHAKI2 }); m.box(0.26, 0.3, 0.035, 0, 0.5, -0.118, TEAM, T1); aim(m, KHAKI2, 0.62); m.lathe([[0.125, 0.93], [0.12, 0.94], [0.082, 0.955], [0.078, 1.0], [0.05, 1.025], [0, 1.03]], 0, 0, 0, KHAKI2, { s: [1, 1, 1.05] }); gun(m, 0.86, 0.63); m.cyl(0.016, 0.016, 0.2, -0.045, 0.682, 0.03, BLACK, { r: [Math.PI / 2, 0, 0], part: [5, -0.08] }); }
  },
  grenadier(m, a) {
    const hot = { part: ARM }, [x, y, z] = RH;
    if (a === 5) { body(m, { legs: '#cfc4a8|cloth', boots: DARK, tallBoots: 1 }); m.lathe([[0.16, 0.34], [0.138, 0.44], [0.116, 0.54]], 0, 0, 0, TEAM, { ...T1, s: [1.05, 1, 0.86] }).limb([-0.12, 0.76, 0.085], [0.12, 0.5, 0.09], 0.014, 0.014, LEATHER, { n: 5 }); armUp(m, WHITE); armL(m, WHITE); m.lathe([[0.076, 0.94], [0.08, 0.96], [0.055, 1.08], [0.02, 1.17], [0, 1.18]], 0, 0, 0, TEAM, T1).cyl(0.081, 0.08, 0.035, 0, 0.94, 0, GOLD); m.ball(0.055, x, y + 0.06, z + 0.01, BLACK, hot).cyl(0.008, 0.008, 0.04, x, y + 0.11, z + 0.01, LINEN, hot).ball(0.016, x, y + 0.155, z + 0.01, '#ff9a3c', { ...hot, t: 2, e: 5 }); m.box(0.14, 0.13, 0.07, 0.15, 0.42, -0.07, LEATHER); }
    if (a === 6) { body(m, { legs: KHAKI, boots: DARK, tallBoots: 1, torso: KHAKI, skirt: KHAKI }); m.lathe([[0.131, 0.7], [0.136, 0.75], [0.12, 0.8]], 0, 0, 0, TEAM, { s: [1.15, 1, 0.72], ...T1 }); armUp(m, KHAKI); armL(m, KHAKI); helm.steel(m); m.cyl(0.013, 0.013, 0.15, x, y - 0.03, z, WOOD, hot).cyl(0.03, 0.03, 0.075, x, y + 0.11, z, '#4c5150|metal', hot); for (const s of [-1, 1]) m.box(0.08, 0.08, 0.05, s * 0.075, 0.53, 0.085, '#7d7054|cloth').box(0.08, 0.09, 0.05, s * 0.07, 0.64, 0.09, '#7d7054|cloth'); m.box(0.17, 0.18, 0.09, 0, 0.56, -0.13, '#6b5d43|cloth'); }
  },
  cavalry(m, a) {
    if (a === 6) { armoredCar(m); return; }
    horseBody(m, ['', '', '#6f4526', '#4a2f1d', '#b9b0a0', '#38251a'][a]);
    if (a >= 3) m.ball(0.17, 0, 0.57, -0.23, TEAM, { ...T1, s: [1.08, 1.12, 1.12] }).ball(0.175, 0, 0.56, -0.02, TEAM, { ...T1, s: [0.98, 0.98, 1.1] }); else m.ball(0.17, 0, 0.6, -0.04, TEAM, { ...T1, s: [1.0, 0.75, 1.0] });
    m.ball(0.1, 0, 0.735, -0.04, LEATHER, { s: [1.05, 0.35, 1.5] });
    if (a === 4) m.ball(0.165, 0, 0.55, 0.2, TEAM, { ...T1, s: [1.02, 1.25, 1.18] }).limb([0, 0.955, 0.49], [0, 0.83, 0.69], 0.068, 0.044, STEEL).limb([0, 0.68, 0.3], [0, 0.9, 0.47], 0.112, 0.075, STEEL);
    m.at(0, 0.285, -0.04, 0.95, (q) => {
      if (a === 2) { body(q, { ride: 1, legs: SKIN, boots: LEATHER, sash: LEATHER, beard: 1 }); armUp(q); armL(q); helm.bronze(q); sword(q, BRONZE, 0.38); }
      if (a === 3) { body(q, { ride: 1, legs: IRON, boots: IRON, torso: IRON, shoulder: IRON, sash: TEAM }); muscle(q, IRON); armL(q, IRON); armUp(q, IRON); helm.crest(q, IRON); q.limb([-0.2, 0.55, -0.5], [-0.2, 0.66, 1.0], 0.014, 0.012, WOOD, { part: [5, 0.3], n: 6 }).cone(0.032, 0.17, -0.2, 0.66, 1.0, STEEL, { n: 4, r: [Math.PI / 2 - 0.07, 0, 0], part: [5, 0.3] }); }
      if (a === 4) { body(q, { ride: 1, legs: STEEL, boots: STEEL, torso: STEEL, shoulder: STEEL }); q.lathe([[0.112, 0.52], [0.107, 0.58], [0.125, 0.68], [0.138, 0.745]], 0, 0, 0, TEAM, { ...T1, s: [1.14, 1, 0.725] }); armUp(q, STEEL); armShield(q, STEEL); helm.great(q); q.limb([0, 1.03, 0], [0, 1.12, -0.05], 0.025, 0.012, TEAM, T1); q.limb([-0.2, 0.52, -0.55], [-0.2, 0.68, 1.25], 0.028, 0.012, WHITE.replace('cloth', 'wood'), { part: [5, 0.35], n: 7 }).cone(0.05, 0.1, -0.2, 0.61, 0.32, STEEL, { r: [-Math.PI / 2, 0, 0], part: [5, 0.35] }).ball(0.14, 0.17, 0.6, 0.16, TEAM, { ...T1, s: [0.85, 1.35, 0.22] }); }
      if (a === 5) { body(q, { ride: 1, legs: '#cfc4a8|cloth', boots: '#8a3a22|leather', sash: '#c99a3e|cloth', beard: 1 }); armUp(q, TEAM, T1); armL(q, TEAM, T1); helm.turban(q); sabre(q, 0.52, -1); q.box(0.3, 0.42, 0.03, 0, 0.38, -0.13, '#8a3426|cloth', { r: [0.22, 0, 0] }); }
    });
  },
  raider(m, a) {
    if (a === 6) { motorcycle(m); return; }
    horseBody(m, a === 4 ? '#8a5c34' : '#50341f'); m.ball(0.17, 0, 0.6, -0.04, TEAM, { ...T1, s: [1.02, 0.75, 1.15] }).ball(0.1, 0, 0.735, -0.04, LEATHER, { s: [1.05, 0.35, 1.5] });
    m.at(0, 0.285, -0.04, 0.95, (q) => {
      if (a === 4) { body(q, { ride: 1, legs: '#8a7250|cloth', sash: WHITE, beard: 1 }); aim(q, '#a98a5c|cloth', 0.62); helm.bronze(q); q.ring(0.075, 0.024, 0, 0.935, 0, '#4a3020|cloth', { r: [Math.PI / 2, 0, 0], n: 12 }); bow(q, '#8a3b28|leather', 0.25); quiver(q); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) q.box(0.012, 0.13, 0.06, s * (0.07 + i * 0.012), 0.72 + i * 0.09, -0.13 - i * 0.03, WHITE, { r: [-0.35 - i * 0.12, 0, s * 0.12], b: 0 }); }
      else { body(q, { ride: 1, legs: '#cfc4a8|cloth', sash: '#c99a3e|cloth', boots: DARK }); aim(q, TEAM, 0.62, T1); q.lathe([[0.076, 0.94], [0.082, 0.97], [0.076, 1.06], [0, 1.07]], 0, 0, 0, HAIR).limb([0.02, 1.05, 0.05], [0.02, 1.18, 0.03], 0.014, 0.022, TEAM, T1); gun(q, 0.5, 0.63); }
    });
  },
  siege(m, a) {
    if (a === 2) { // hafif mancınık: iki tekerli, tek kollu
      frame(m, 0.5, 0.8, 0.17); const p = { part: [3, 0, 0.36, 0.05] }; for (const s of [-1, 1]) m.box(0.055, 0.5, 0.06, s * 0.17, 0.24, 0.12, WOOD, { r: [-0.12, 0, 0] }).limb([s * 0.17, 0.66, 0.08], [s * 0.17, 0.28, -0.22], 0.022, 0.022, WOOD, { n: 6 });
      m.cyl(0.028, 0.028, 0.42, 0.21, 0.36, 0.05, LINEN, { r: [0, 0, Math.PI / 2] }).cyl(0.03, 0.03, 0.42, 0.21, 0.72, 0.06, WOOD, { r: [0, 0, Math.PI / 2] }).limb([0, 0.36, 0.05], [0, 0.5, -0.55], 0.032, 0.022, WOOD, p).lathe([[0.02, 0], [0.07, 0.02], [0.09, 0.06]], 0, 0.5, -0.57, LEATHER, p).rock(0.075, 0, 0.58, -0.57, '#99948a', p); m.box(0.3, 0.13, 0.014, 0, 0.26, 0.41, TEAM, T1); crew(m, 0.4, -0.35, 2);
    }
    if (a === 3) { // onager
      frame(m, 0.66, 1.1, 0.2); const p = { part: [3, 0, 0.42, 0.12] }; for (const s of [-1, 1]) m.box(0.075, 0.68, 0.085, s * 0.25, 0.28, 0.2, WOOD, { r: [-0.14, 0, 0] }).limb([s * 0.25, 0.9, 0.12], [s * 0.25, 0.32, -0.32], 0.03, 0.03, WOOD, { n: 7 }).cyl(0.075, 0.075, 0.05, s * 0.34 + 0.025, 0.42, 0.12, IRON, { r: [0, 0, Math.PI / 2] });
      for (let i = 0; i < 3; i++) m.cyl(0.045, 0.045, 0.5, 0.25, 0.4 + i * 0.022, 0.1 + i * 0.02, LINEN, { r: [0, 0, Math.PI / 2] }); m.cyl(0.05, 0.05, 0.62, 0.31, 0.97, 0.1, WOOD, { r: [0, 0, Math.PI / 2] }).cyl(0.07, 0.07, 0.3, 0.15, 0.96, 0.08, LEATHER, { r: [0, 0, Math.PI / 2] });
      m.limb([0, 0.42, 0.12], [0, 0.62, -0.78], 0.045, 0.03, WOOD, p).lathe([[0.02, 0], [0.09, 0.02], [0.125, 0.08]], 0, 0.6, -0.78, WOOD, p).rock(0.11, 0, 0.71, -0.78, '#99948a', p); m.box(0.46, 0.17, 0.018, 0, 0.3, 0.57, TEAM, T1); crew(m, 0.5, -0.45, 3);
    }
    if (a === 4) { // trebüşe
      frame(m, 0.84, 1.5, 0.21); const p = { part: [3, 0, 1.5, 0] }; for (const s of [-1, 1]) { m.limb([s * 0.3, 0.28, 0.48], [s * 0.26, 1.52, 0], 0.042, 0.036, WOOD).limb([s * 0.3, 0.28, -0.48], [s * 0.26, 1.52, 0], 0.042, 0.036, WOOD).limb([s * 0.29, 0.82, 0.26], [s * 0.29, 0.82, -0.26], 0.026, 0.026, WOOD).limb([s * 0.48, 0.28, 0], [s * 0.27, 1.1, 0], 0.03, 0.026, WOOD); }
      m.cyl(0.04, 0.04, 0.66, 0.33, 1.5, 0, IRON, { r: [0, 0, Math.PI / 2] }).limb([0, 1.72, 0.42], [0, 0.72, -1.05], 0.05, 0.026, WOOD, p).box(0.4, 0.4, 0.34, 0, 1.18, 0.42, '#6d4c30|wood', p).box(0.43, 0.05, 0.37, 0, 1.24, 0.42, IRON, p).box(0.43, 0.05, 0.37, 0, 1.5, 0.42, IRON, p); for (let i = 0; i < 5; i++) m.rock(0.09, -0.12 + (i % 3) * 0.12, 1.6, 0.34 + (i >> 1) * 0.08, '#827c73', p);
      m.limb([0, 0.72, -1.05], [0.02, 0.42, -0.62], 0.01, 0.01, LINEN, { ...p, n: 4 }).rock(0.13, 0.02, 0.38, -0.58, '#99948a', p); m.banner(0.3, 0.46, 0, 0.9, 0.31); crew(m, 0.62, -0.5, 4);
    }
    if (a === 5) { // havan
      m.box(0.56, 0.16, 0.8, 0, 0.12, 0, WOOD).box(0.6, 0.04, 0.1, 0, 0.28, 0.26, IRON).box(0.6, 0.04, 0.1, 0, 0.28, -0.26, IRON); for (const s of [-1, 1]) { for (const z of [-0.26, 0.26]) m.wheel(0.16, 0.07, s * 0.34, 0.16, z); m.box(0.08, 0.24, 0.36, s * 0.2, 0.28, 0, WOOD); }
      const p = [5, -0.08], q = { r: [Math.PI / 2 - 0.95, 0, 0], part: p }; m.lathe([[0.02, -0.2], [0.15, -0.17], [0.19, -0.05], [0.175, 0.06], [0.185, 0.08], [0.185, 0.12], [0.165, 0.14], [0.17, 0.4], [0.195, 0.42], [0.195, 0.48], [0.13, 0.485], [0.12, 0.3]], 0, 0.46, -0.02, BRONZE, q).cyl(0.045, 0.045, 0.46, 0.23, 0.46, -0.02, IRON, { r: [0, 0, Math.PI / 2] }); m.box(0.4, 0.05, 0.2, 0, 0.28, -0.3, TEAM, T1); for (let i = 0; i < 3; i++) m.ball(0.075, 0.44 + (i % 2) * 0.15, 0.075, 0.3 - i * 0.09, BLACK); crew(m, 0.44, -0.42, 5);
    }
    if (a === 6) { // obüs: kısa namlu, yüksek açı
      for (const s of [-1, 1]) m.wheel(0.25, 0.12, s * 0.36, 0.25, 0, RUBBER, OLIVE, 1).limb([s * 0.12, 0.24, -0.05], [s * 0.34, 0.06, -1.05], 0.045, 0.035, OLIVE).box(0.1, 0.12, 0.03, s * 0.34, 0.0, -1.08, OLIVE2); m.cyl(0.04, 0.04, 0.7, 0.35, 0.25, 0, OLIVE2, { r: [0, 0, Math.PI / 2] });
      const p = [5, -0.24], q = { r: [Math.PI / 2 - 0.75, 0, 0], part: p }; m.lathe([[0.02, -0.28], [0.1, -0.26], [0.105, 0.0], [0.078, 0.05], [0.068, 0.72], [0.09, 0.74], [0.09, 0.84], [0.05, 0.85], [0.045, 0.6]], 0, 0.5, 0, OLIVE, q).box(0.13, 0.5, 0.07, 0, 0.4, 0.06, OLIVE2, { r: [Math.PI / 2 - 0.75, 0, 0] }); for (const s of [-1, 1]) m.box(0.27, 0.46, 0.022, s * 0.21, 0.26, 0.2, OLIVE, { r: [-0.16, s * 0.18, 0] }).box(0.05, 0.3, 0.2, s * 0.11, 0.26, 0, OLIVE2); m.box(0.56, 0.055, 0.03, 0, 0.7, 0.13, TEAM, T1); crew(m, 0.5, -0.5, 6);
    }
  },
  cannon(m, a) {
    if (a === 4) { // bombarda: demir çemberli namlu, tahta kızak
      for (const s of [-1, 1]) { m.box(0.09, 0.13, 1.25, s * 0.17, 0.13, -0.06, WOOD); for (const z of [-0.42, 0.34]) m.wheel(0.17, 0.08, s * 0.29, 0.17, z); } for (const z of [-0.55, -0.1, 0.4]) m.box(0.42, 0.1, 0.1, 0, 0.16, z, WOOD);
      const p = [5, -0.18], q = { r: [Math.PI / 2 - 0.1, 0, 0], part: p }; m.lathe([[0.02, -0.52], [0.11, -0.5], [0.115, -0.14], [0.165, -0.1], [0.165, 0.55], [0.18, 0.56], [0.18, 0.62], [0.13, 0.625], [0.12, 0.3]], 0, 0.42, 0, IRON, q); for (let i = 0; i < 6; i++) m.ring(i < 2 ? 0.118 : 0.168, 0.017, 0, 0.42 + (-0.4 + i * 0.18) * 0.1, -0.4 + i * 0.18, '#5d6266|metal', { part: p, n: m.seg(16, 8) });
      m.box(0.14, 0.42, 0.07, 0, 0.12, -0.72, WOOD, { r: [0.45, 0, 0] }).box(0.36, 0.13, 0.02, 0, 0.12, 0.6, TEAM, T1); for (let i = 0; i < 3; i++) m.rock(0.09, 0.5 + (i % 2) * 0.15, 0.08, 0.3 - i * 0.1, '#99948a'); crew(m, 0.46, -0.55, 4);
    }
    if (a === 5) { // şahi topu: süslü tunç namlu
      for (const s of [-1, 1]) m.wheel(0.34, 0.09, s * 0.36, 0.34, 0.05).limb([s * 0.15, 0.4, 0.22], [s * 0.1, 0.08, -0.98], 0.06, 0.045, WOOD).box(0.065, 0.2, 0.42, s * 0.16, 0.36, 0.05, WOOD); m.cyl(0.045, 0.045, 0.74, 0.37, 0.34, 0.05, IRON, { r: [0, 0, Math.PI / 2] });
      const p = [5, -0.3], q = { r: [Math.PI / 2 - 0.09, 0, 0], part: p }; m.lathe([[0.015, -0.6], [0.045, -0.58], [0.03, -0.53], [0.15, -0.5], [0.168, -0.47], [0.168, -0.42], [0.152, -0.4], [0.145, -0.1], [0.16, -0.08], [0.16, -0.03], [0.142, 0], [0.12, 0.55], [0.135, 0.57], [0.135, 0.61], [0.118, 0.63], [0.115, 0.8], [0.155, 0.86], [0.158, 0.9], [0.09, 0.905], [0.08, 0.6]], 0, 0.55, 0.05, BRONZE, q);
      m.box(0.3, 0.05, 0.22, 0, 0.3, -0.42, TEAM, T1); for (let i = 0; i < 4; i++) m.ball(0.075, 0.6 + (i % 2) * 0.14, 0.075 + (i === 3 ? 0.11 : 0), 0.42 - (i % 3) * 0.12, BLACK); crew(m, 0.46, -0.6, 5);
    }
    if (a === 6) { // ağır sahra topu: uzun namlu
      for (const s of [-1, 1]) m.wheel(0.29, 0.13, s * 0.4, 0.29, 0, RUBBER, OLIVE, 1).limb([s * 0.13, 0.28, -0.05], [s * 0.38, 0.06, -1.25], 0.05, 0.038, OLIVE).box(0.12, 0.13, 0.035, s * 0.38, 0, -1.28, OLIVE2); m.cyl(0.05, 0.05, 0.8, 0.4, 0.29, 0, OLIVE2, { r: [0, 0, Math.PI / 2] });
      const p = [5, -0.3], q = { r: [Math.PI / 2 - 0.16, 0, 0], part: p }; m.box(0.2, 0.2, 0.32, 0, 0.42, -0.2, OLIVE2, { part: p }).lathe([[0.02, -0.3], [0.09, -0.28], [0.095, 0.1], [0.07, 0.14], [0.052, 1.35], [0.085, 1.37], [0.085, 1.5], [0.045, 1.51], [0.04, 1.2]], 0, 0.52, 0, OLIVE, q).cyl(0.045, 0.045, 0.7, 0, 0.41, 0, OLIVE2, { r: [Math.PI / 2 - 0.16, 0, 0] }); for (const s of [-1, 1]) m.box(0.34, 0.54, 0.024, s * 0.24, 0.24, 0.22, OLIVE, { r: [-0.2, s * 0.22, 0] }); m.box(0.66, 0.055, 0.03, 0, 0.76, 0.13, TEAM, T1); for (let i = 0; i < 3; i++) m.lathe([[0.04, 0], [0.04, 0.16], [0.025, 0.24], [0, 0.28]], 0.62 + i * 0.1, 0, -0.35, BRONZE); crew(m, 0.52, -0.6, 6); crew(m, -0.5, -0.75, 6);
    }
  },
  rocket(m, a) {
    if (a === 5) { // roket arabası: sekiz fişekli raf
      for (const s of [-1, 1]) m.wheel(0.32, 0.08, s * 0.38, 0.32, 0.05).limb([s * 0.16, 0.36, 0.3], [s * 0.12, 0.1, -0.95], 0.045, 0.035, WOOD); m.box(0.56, 0.07, 0.75, 0, 0.34, 0.05, WOOD);
      const an = 0.62, r = [Math.PI / 2 - an, 0, 0]; for (const s of [-1, 1]) m.limb([s * 0.27, 0.38, 0.28], [s * 0.27, 0.95, 0.3], 0.03, 0.026, WOOD).box(0.05, 1.0, 0.05, s * 0.27, 0.42, -0.42, WOOD, { r });
      for (const k of [0, 1]) m.box(0.6, 0.035, 0.05, 0, 0.52 + k * 0.36, -0.3 + k * 0.5, WOOD, { r: [-an, 0, 0] }); for (let i = 0; i < 8; i++) { const x = -0.2 + (i % 4) * 0.134, u = (i >> 2) * 0.125, y = 0.5 + u * Math.cos(an), z = -0.34 - u * Math.sin(an); m.cyl(0.042, 0.042, 0.55, x, y, z, '#a5452f|leather', { r, part: [5, 0] }).cone(0.05, 0.15, x, y + 0.55 * Math.sin(an), z + 0.55 * Math.cos(an), BRONZE, { r }).cyl(0.008, 0.008, 0.5, x, y - 0.24, z - 0.33, '#d6c79e|wood', { r, n: 4 }); }
      m.box(0.5, 0.15, 0.018, 0, 0.3, 0.44, TEAM, T1); crew(m, 0.55, -0.5, 5);
    }
    if (a === 6) { // füze rampası: altı tekerli kamyon
      for (const s of [-1, 1]) for (const z of [0.72, -0.18, -0.56]) m.wheel(0.18, 0.13, s * 0.31, 0.18, z, RUBBER, OLIVE2, 1); m.box(0.5, 0.12, 1.85, 0, 0.24, 0.03, OLIVE2).box(0.62, 0.07, 1.1, 0, 0.36, -0.36, OLIVE);
      m.box(0.62, 0.44, 0.44, 0, 0.32, 0.5, OLIVE, { b: 0.05 }).box(0.56, 0.24, 0.34, 0, 0.32, 0.86, OLIVE, { b: 0.05 }).box(0.52, 0.17, 0.02, 0, 0.54, 0.725, '#35505c|glass', { r: [-0.08, 0, 0] }).box(0.64, 0.055, 0.46, 0, 0.44, 0.5, TEAM, T1); for (const s of [-1, 1]) m.box(0.02, 0.15, 0.24, s * 0.312, 0.55, 0.5, '#35505c|glass').cyl(0.045, 0.045, 0.02, s * 0.2, 0.45, 1.03, '#fff1c4', { r: [Math.PI / 2, 0, 0], t: 2, e: 1.4 }); for (let i = 0; i < 5; i++) m.box(0.3, 0.012, 0.012, 0, 0.36 + i * 0.03, 1.035, BLACK, { b: 0 });
      const an = 0.72, r = [Math.PI / 2 - an, 0, 0], c = Math.cos(an), sn = Math.sin(an); m.cyl(0.2, 0.24, 0.1, 0, 0.42, -0.5, OLIVE2).limb([0, 0.45, -0.35], [0, 0.72, -0.3], 0.05, 0.04, IRON); for (let i = 0; i < 3; i++) { const x = -0.2 + i * 0.2, y = 0.5, z = -0.92; m.box(0.05, 1.25, 0.05, x, y - 0.045, z + 0.04, OLIVE2, { r }).lathe([[0.045, 0], [0.07, 0.04], [0.07, 0.95], [0.055, 1.08], [0.025, 1.2], [0, 1.25]], x, y + 0.045, z, '#cfd2cc|paint', { r }).cyl(0.073, 0.073, 0.05, x, y + 0.045 + 0.86 * sn, z + 0.86 * c, TEAM, { ...T1, r }).cyl(0.073, 0.073, 0.025, x, y + 0.045 + 0.95 * sn, z + 0.95 * c, '#b0372a|paint', { r }); for (const f of [0, 1]) m.box(f ? 0.012 : 0.2, 0.16, f ? 0.2 : 0.012, x, y + 0.05 + 0.03 * sn, z + 0.03 * c, OLIVE2, { r, b: 0 }); }
      m.box(0.62, 0.05, 0.05, 0, 0.72, -0.66, OLIVE2, { r }).cyl(0.006, 0.006, 0.55, -0.26, 0.76, 0.36, BLACK, { n: 4 });
    }
  },
  tank(m) { UNIT_TANK(m); },
};

/** Kavisli dikdörtgen kalkan. */
function shieldCurve(w, h, m) { const r = 0.24, a = w / r; const g = new THREE.CylinderGeometry(r, r, h, m.seg(8, 4), 1, true, -a, a * 2).translate(0, h / 2, 0), i = g.toNonIndexed(), k = i.clone(), p = k.attributes.position.array, n = k.attributes.normal.array; for (let q = 0; q < p.length; q += 9) for (let j = 0; j < 3; j++) { [p[q + 3 + j], p[q + 6 + j]] = [p[q + 6 + j], p[q + 3 + j]]; } for (let q = 0; q < n.length; q++) n[q] *= -1; for (let q = 0; q < p.length; q += 3) { p[q] *= 0.95; p[q + 2] -= 0.012; }
  const out = new THREE.BufferGeometry(); for (const [nm, s] of [['position', 3], ['normal', 3]]) { const A = new Float32Array(i.attributes[nm].array.length * 2); A.set(i.attributes[nm].array); A.set(k.attributes[nm].array, A.length / 2); out.setAttribute(nm, new THREE.BufferAttribute(A, s)); } return out; }

function frame(m, w, d, r) {
  for (const s of [-1, 1]) { m.box(0.09, 0.1, d, s * w * 0.4, r + 0.04, 0, WOOD); for (const z of [-1, 1]) m.wheel(r, 0.07, s * w * 0.56, r, z * d * 0.36); }
  for (const z of [-1, 0, 1]) m.box(w * 0.86, 0.08, 0.1, 0, r + 0.05, z * d * 0.44, WOOD);
}
function crew(m, x, z, a) {
  if (m.q < 0.7 && x < 0) return;
  m.at(x, 0, z, 0.95, (q) => {
    if (a <= 3) { body(q, { legs: SKIN, boots: LEATHER, sash: LEATHER, hair: 1 }); aim(q, SKIN, 0.56); }
    else if (a === 4) { body(q, { legs: '#5e5140|cloth', tallBoots: 1 }); aim(q, LINEN, 0.56); helm.kettle(q); }
    else if (a === 5) { body(q, { legs: '#cfc4a8|cloth', boots: DARK, tallBoots: 1 }); aim(q, WHITE, 0.56); helm.turban(q); q.limb([-0.03, 0.25, 0.18], [-0.03, 1.15, 0.24], 0.012, 0.012, WOOD, { n: 5 }).cyl(0.045, 0.045, 0.1, -0.03, 1.12, 0.24, '#8d8168|cloth'); }
    else { body(q, { legs: KHAKI, boots: DARK, tallBoots: 1, torso: KHAKI, skirt: KHAKI }); q.lathe([[0.131, 0.7], [0.136, 0.75], [0.12, 0.8]], 0, 0, 0, TEAM, { s: [1.15, 1, 0.72], ...T1 }); aim(q, KHAKI, 0.56); helm.steel(q); }
  }, x > 0 ? -0.25 : 0.25);
}
function armoredCar(m) {
  for (const s of [-1, 1]) for (const z of [-0.44, 0.44]) m.wheel(0.2, 0.13, s * 0.33, 0.2, z, RUBBER, OLIVE2, 1).box(0.17, 0.05, 0.5, s * 0.34, 0.42, z, OLIVE2);
  m.box(0.56, 0.32, 1.3, 0, 0.24, 0, OLIVE, { b: 0.05 }).box(0.5, 0.2, 0.75, 0, 0.55, -0.16, OLIVE, { b: 0.05 }).box(0.5, 0.05, 0.5, 0, 0.6, 0.36, OLIVE, { r: [0.42, 0, 0] }).box(0.58, 0.07, 1.0, 0, 0.45, -0.05, TEAM, T1);
  m.lathe([[0.23, 0], [0.22, 0.14], [0.17, 0.2], [0, 0.215]], 0, 0.74, -0.14, OLIVE2).cyl(0.022, 0.028, 0.62, 0, 0.84, 0.03, BLACK, { r: [Math.PI / 2, 0, 0], part: [5, -0.08] }).cyl(0.045, 0.05, 0.14, 0, 0.84, 0.03, BLACK, { r: [Math.PI / 2, 0, 0] }).cyl(0.09, 0.09, 0.03, 0.05, 0.95, -0.2, OLIVE).box(0.26, 0.04, 0.014, 0, 0.66, 0.225, BLACK).cyl(0.005, 0.005, 0.5, -0.2, 0.74, -0.45, BLACK, { n: 4 });
  for (const s of [-1, 1]) m.cyl(0.045, 0.045, 0.03, s * 0.2, 0.4, 0.65, '#fff1c4', { r: [Math.PI / 2, 0, 0], t: 2, e: 1.3 }); m.box(0.16, 0.15, 0.09, 0.16, 0.42, -0.68, '#6b5d43|cloth');
}
function motorcycle(m) {
  const w = (x, z, r) => m.wheel(r, 0.055, x, r, z, RUBBER, IRON);
  w(-0.1, 0.44, 0.2); w(-0.1, -0.38, 0.2); w(0.5, -0.12, 0.18);
  m.limb([-0.1, 0.22, 0.42], [-0.1, 0.62, 0.28], 0.018, 0.018, BLACK).limb([-0.1, 0.28, -0.05], [-0.1, 0.5, 0.26], 0.03, 0.03, OLIVE2).box(0.12, 0.17, 0.2, -0.1, 0.22, 0.06, '#5d6266|metal').limb([-0.1, 0.47, 0.18], [-0.1, 0.45, -0.02], 0.065, 0.05, TEAM, T1).box(0.13, 0.05, 0.24, -0.1, 0.44, -0.16, DARK, { b: 0.02 }).cyl(0.014, 0.014, 0.44, 0.12, 0.64, 0.27, BLACK, { r: [0, 0, Math.PI / 2] }).cyl(0.05, 0.05, 0.05, -0.1, 0.52, 0.33, '#fff1c4', { r: [Math.PI / 2, 0, 0], t: 2, e: 1.3 }).limb([-0.02, 0.18, 0], [-0.02, 0.18, -0.5], 0.022, 0.026, IRON);
  m.lathe([[0.03, -0.42], [0.15, -0.34], [0.175, 0], [0.14, 0.32], [0.05, 0.5], [0, 0.52]], 0.28, 0.3, -0.02, OLIVE, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.85] }).ring(0.14, 0.02, 0.28, 0.42, -0.08, TEAM, { ...T1, r: [Math.PI / 2, 0, 0], s: [1, 1.5, 1] }).cyl(0.014, 0.018, 0.5, 0.28, 0.6, 0.12, BLACK, { r: [Math.PI / 2, 0, 0], part: [5, -0.06] }).limb([0.28, 0.42, 0.14], [0.28, 0.58, 0.16], 0.014, 0.014, BLACK, { n: 5 });
  m.at(-0.1, 0.03, -0.16, 0.92, (q) => { body(q, { ride: 1, legs: KHAKI, torso: KHAKI, skirt: null }); aim(q, KHAKI, 0.6); helm.steel(q); });
  m.at(0.28, -0.08, -0.22, 0.9, (q) => { q.lathe([[0.1, 0.5], [0.125, 0.7], [0.12, 0.8], [0.04, 0.84]], 0, 0, 0, KHAKI, { s: [1.08, 1, 0.74] }).ball(0.068, 0, 0.92, 0, SKIN, { s: [0.9, 1.12, 1] }); aim(q, KHAKI, 0.7); helm.steel(q); });
}

export function horseBody(m, hex = '#6f4526') {
  const c = hex + '|skin', dark = '#1f1713|cloth', hi = m.q >= 0.7;
  m.ball(0.155, 0, 0.565, 0.0, c, { s: [0.98, 0.98, 1.75] }).ball(0.15, 0, 0.575, 0.2, c, { s: [0.98, 1.12, 1.05] }).ball(0.158, 0, 0.59, -0.22, c, { s: [1.02, 1.06, 1.05] });
  m.limb([0, 0.62, 0.28], [0, 0.9, 0.47], 0.112, 0.066, c).limb([0, 0.925, 0.47], [0, 0.81, 0.68], 0.066, 0.038, c).ball(0.04, 0, 0.8, 0.69, '#2a201b|skin', { s: [0.95, 0.85, 0.8] });
  for (const s of [-1, 1]) { m.cone(0.022, 0.075, s * 0.034, 0.965, 0.45, c, { r: [-0.15, 0, -s * 0.2] }); if (hi) m.ball(0.012, s * 0.052, 0.9, 0.54, '#0e0b09|glass'); }
  for (let i = 0; i < (hi ? 8 : 4); i++) { const t = i / (hi ? 7 : 3); m.box(0.022, 0.11, 0.075, 0, 0.7 + t * 0.235, 0.215 + t * 0.2, dark, { r: [0.6, 0, 0], b: 0 }); }
  m.limb([0, 0.66, -0.37], [0, 0.55, -0.47], 0.03, 0.045, dark).limb([0, 0.55, -0.47], [0, 0.25, -0.47], 0.045, 0.012, dark);
  if (hi) m.ring(0.056, 0.007, 0, 0.845, 0.615, LEATHER, { r: [0.5, 0, 0], n: 10 }).limb([-0.05, 0.85, 0.6], [-0.08, 0.76, 0.1], 0.006, 0.006, LEATHER, { n: 4 }).limb([0.05, 0.85, 0.6], [0.08, 0.76, 0.1], 0.006, 0.006, LEATHER, { n: 4 });
  for (const [x, z, t] of [[-0.085, 0.24, 2], [0.085, 0.24, 1], [-0.09, -0.27, 1], [0.09, -0.27, 2]]) {
    const b = z < 0 ? -0.045 : 0, hip = [t, x, 0.52, z], sh = [t + 6 + 0.25, x, 0.52, z];
    m.limb([x, 0.52, z], [x, 0.27, z + b], z < 0 ? 0.075 : 0.06, 0.032, c, { part: hip }).limb([x, 0.27, z + b], [x, 0.08, z], 0.031, 0.022, c, { part: sh }).lathe([[0.034, 0], [0.026, 0.055], [0.02, 0.07]], x, 0, z + 0.008, dark, { part: sh });
  }
}
export function UNIT_TANK(m) {
  const g = OLIVE, d = OLIVE2, hi = m.q >= 0.7;
  for (const s of [-1, 1]) {
    // Palet: uçları yuvarlak kuşak
    m.box(0.2, 0.05, 1.2, s * 0.44, 0.34, 0, RUBBER).box(0.2, 0.05, 1.0, s * 0.44, 0.0, 0, RUBBER); for (const [z, y, r] of [[0.62, 0.21, 0.16], [-0.62, 0.21, 0.16]]) m.cyl(r, r, 0.2, s * 0.44 + 0.1, y, z, RUBBER, { r: [0, 0, Math.PI / 2], part: [4, s * 0.44, y, z] });
    m.box(0.13, 0.28, 1.25, s * 0.44, 0.04, 0, '#1f211d|metal'); for (let i = 0; i < (hi ? 5 : 3); i++) m.wheel(hi ? 0.13 : 0.15, 0.21, s * 0.44, 0.15, -0.46 + i * (hi ? 0.23 : 0.46), RUBBER, d, 1);
    m.box(0.26, 0.035, 1.6, s * 0.45, 0.4, 0, g).box(0.05, 0.09, 1.3, s * 0.57, 0.31, -0.02, g); if (hi) m.box(0.18, 0.1, 0.32, s * 0.46, 0.435, -0.5, '#6b5d43|cloth', { b: 0.03 }).box(0.14, 0.07, 0.24, s * 0.46, 0.435, 0.12, d);
  }
  m.box(0.68, 0.3, 1.4, 0, 0.16, -0.02, g, { b: 0.04 }).box(0.68, 0.06, 0.52, 0, 0.36, 0.57, g, { r: [0.55, 0, 0] }).box(0.68, 0.06, 0.3, 0, 0.2, 0.72, g, { r: [-0.7, 0, 0] }).box(0.66, 0.08, 0.95, 0, 0.44, -0.22, g, { b: 0.03 });
  m.lathe([[0.3, 0], [0.33, 0.04], [0.31, 0.16], [0.23, 0.24], [0, 0.265]], 0, 0.52, -0.1, g, { s: [1, 1, 1.18] }).ball(0.14, 0, 0.64, 0.2, d, { s: [1.3, 0.8, 0.7] });
  m.lathe([[0.075, 0], [0.06, 0.14], [0.045, 0.2], [0.04, 0.88], [0.062, 0.9], [0.062, 1.02], [0.03, 1.03]], 0, 0.645, 0.22, d, { r: [Math.PI / 2, 0, 0], part: [5, -0.22] });
  m.lathe([[0.11, 0], [0.11, 0.05], [0.09, 0.07], [0, 0.075]], -0.1, 0.765, -0.16, d).cyl(0.012, 0.014, 0.34, 0.12, 0.84, 0.02, BLACK, { r: [Math.PI / 2, 0, 0] }).box(0.44, 0.16, 0.16, 0, 0.55, -0.5, d, { b: 0.03 }).box(0.72, 0.06, 0.34, 0, 0.575, -0.1, TEAM, { ...T1, b: 0.02 });
  for (let i = 0; i < (hi ? 5 : 0); i++) m.box(0.5, 0.012, 0.03, 0, 0.525, -0.42 - i * 0.055, BLACK, { b: 0 }); m.cyl(0.006, 0.006, 0.7, 0.22, 0.76, -0.38, BLACK, { n: 4 }).box(0.17, 0.1, 0.012, 0.31, 1.34, -0.38, TEAM, { ...T1, b: 0 });
  for (const s of [-1, 1]) m.cyl(0.04, 0.04, 0.03, s * 0.24, 0.42, 0.74, '#fff1c4', { r: [Math.PI / 2, 0, 0], t: 2, e: 1.2 }).cyl(0.045, 0.045, 0.3, s * 0.2, 0.36, -0.7, IRON, { r: [-Math.PI / 2, 0, 0] });
}

/** q: 1 yakın, 0,5 uzak ayrıntı */
export function unitModel(line, age, q = 1) {
  const m = new Model(line.length * 31 + age * 7 + 1, q);
  LINE[line](m, age);
  return m.build();
}
