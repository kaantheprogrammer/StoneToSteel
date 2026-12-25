// Birlik modelleri: her hat, her çağda ayrı silah ve kıyafet. Yüz +Z yönüdür.
import { Model, TEAM } from './build.js';
import { UNIT_TANK, horseBody } from './buildings.js';

const SKIN = '#d9a27a', WOOD = '#7b5534', STEEL = '#c3cad0', BRONZE = '#cf8b3c', IRON = '#8d969d', DARK = '#33302f', GOLD = '#e0b24a';
const T1 = { t: 1 };
const ARM = [3, -0.17, 0.62, 0];

/** Yaya gövdesi. o: {legs, torso, belt, skin, legsOn:false (binici)} */
function body(m, o) {
  const legs = o.legs || '#6b5137';
  if (o.ride) { for (const s of [-1, 1]) m.box(0.09, 0.3, 0.12, s * 0.17, 0.1, 0.05, legs, { r: [0, 0, s * 0.25] }); }
  else for (const s of [-1, 1]) m.box(0.11, 0.36, 0.13, s * 0.075, 0, 0, legs, { part: [s > 0 ? 1 : 2, s * 0.075, 0.36, 0] }).box(0.12, 0.08, 0.18, s * 0.075, 0, 0.02, DARK, { part: [s > 0 ? 1 : 2, s * 0.075, 0.36, 0] });
  m.box(0.29, 0.32, 0.18, 0, 0.35, 0, o.torso || TEAM, o.torso ? {} : T1);
  if (o.sash) m.box(0.31, 0.09, 0.2, 0, 0.42, 0, o.sash === TEAM ? TEAM : o.sash, o.sash === TEAM ? T1 : {});
  if (o.shoulder) for (const s of [-1, 1]) m.box(0.12, 0.09, 0.18, s * 0.18, 0.6, 0, o.shoulder);
  m.ball(0.115, 0, 0.8, 0, o.skin || SKIN);
}
const armUp = (m, c = SKIN) => m.box(0.08, 0.08, 0.26, -0.19, 0.55, 0.1, c, { part: ARM });
const armL = (m, c = SKIN) => m.box(0.08, 0.08, 0.22, 0.18, 0.5, 0.09, c);
const aim = (m, c, y = 0.56) => m.box(0.08, 0.08, 0.3, -0.13, y, 0.13, c, { r: [0, 0.25, 0] }).box(0.08, 0.08, 0.36, 0.13, y - 0.02, 0.15, c, { r: [0, -0.45, 0] });

const helm = {
  bronze: (m) => m.dome(0.13, 0, 0.81, 0, BRONZE, { n: 8 }).cone(0.03, 0.14, 0, 0.92, 0, BRONZE, { n: 5 }),
  crest: (m, c = BRONZE) => m.dome(0.135, 0, 0.8, 0, c, { n: 8 }).box(0.04, 0.12, 0.26, 0, 0.9, -0.02, TEAM, T1).box(0.03, 0.14, 0.08, -0.1, 0.68, 0.06, c).box(0.03, 0.14, 0.08, 0.1, 0.68, 0.06, c),
  great: (m) => m.cyl(0.125, 0.13, 0.22, 0, 0.7, 0, STEEL, { n: 8 }).box(0.17, 0.025, 0.02, 0, 0.82, 0.125, DARK).cone(0.13, 0.08, 0, 0.92, 0, STEEL),
  kettle: (m) => m.dome(0.12, 0, 0.83, 0, IRON, { n: 8 }).cyl(0.19, 0.21, 0.03, 0, 0.82, 0, IRON, { n: 10 }),
  bork: (m) => m.cyl(0.11, 0.125, 0.28, 0, 0.84, 0, '#f4efe2', { n: 8 }).box(0.18, 0.26, 0.05, 0, 0.88, -0.11, '#f4efe2', { r: [0.25, 0, 0] }).cyl(0.13, 0.13, 0.05, 0, 0.84, 0, GOLD, { n: 8 }),
  turban: (m) => m.ball(0.15, 0, 0.9, 0, '#f1ece0', { s: [1, 0.62, 1] }).cone(0.07, 0.13, 0, 0.95, 0, TEAM, { ...T1, n: 6 }),
  morion: (m) => m.dome(0.13, 0, 0.81, 0, STEEL, { n: 8 }).box(0.03, 0.12, 0.28, 0, 0.88, 0, STEEL).box(0.2, 0.02, 0.36, 0, 0.81, 0, STEEL),
  steel: (m) => m.dome(0.14, 0, 0.81, 0, '#66705a', { n: 9 }).cyl(0.16, 0.17, 0.025, 0, 0.8, 0, '#66705a', { n: 9 }),
  hood: (m, c) => m.cone(0.15, 0.24, 0, 0.77, -0.02, c === TEAM ? TEAM : c, c === TEAM ? { ...T1, n: 7 } : { n: 7 }),
};
const sword = (m, c, len = 0.42, w = 0.05) => m.box(w, len, 0.02, -0.19, 0.62, 0.22, c, { part: ARM }).box(0.14, 0.03, 0.04, -0.19, 0.6, 0.22, GOLD, { part: ARM }).box(0.03, 0.1, 0.03, -0.19, 0.51, 0.22, WOOD, { part: ARM });
const bow = (m, c, r = 0.24) => {
  m.ring(r, 0.016, 0.02, 0.6, 0.24, c, { arc: Math.PI, r: [0, Math.PI / 2, Math.PI / 2], n: 8, s: [1, 0.75, 1] });
  m.box(0.008, r * 2, 0.008, 0.02, 0.6 - r, 0.24, '#efe9da').box(0.015, 0.015, 0.4, 0.02, 0.6, 0.2, '#efe9da', { part: [5, 0.3] });
};
const gun = (m, len = 0.62, y = 0.6, wood = WOOD, part = [5, -0.12]) => m.box(0.05, 0.08, 0.3, -0.03, y - 0.03, 0.05, wood, { part }).cyl(0.018, 0.022, len, -0.03, y + 0.03, 0.14, DARK, { n: 6, r: [Math.PI / 2, 0, 0], part });
const quiver = (m) => m.cyl(0.05, 0.05, 0.28, 0.06, 0.4, -0.14, WOOD, { n: 6, r: [0, 0, 0.35] }).box(0.07, 0.07, 0.02, 0, 0.68, -0.14, '#f1ece0');
const pack = (m, c = '#6f6147') => m.box(0.22, 0.24, 0.11, 0, 0.42, -0.14, c).cyl(0.05, 0.05, 0.24, -0.12, 0.7, -0.14, '#8a7a55', { r: [0, 0, -Math.PI / 2], n: 7 });

const LINE = {
  infantry(m, a) {
    if (a === 1) { body(m, { legs: SKIN, torso: '#8a5f38', sash: TEAM }); armUp(m); armL(m); m.ball(0.125, 0, 0.84, -0.02, '#3a271b').cyl(0.075, 0.03, 0.46, -0.19, 0.52, 0.22, WOOD, { n: 6, part: ARM }).rock(0.07, -0.19, 0.95, 0.22, '#a8a298', { part: ARM }); }
    if (a === 2) { body(m, { legs: SKIN, sash: '#8a5f38' }); armUp(m); armL(m); helm.bronze(m); m.cyl(0.02, 0.02, 0.55, -0.19, 0.45, 0.22, WOOD, { n: 5, part: ARM }).box(0.03, 0.15, 0.18, -0.19, 0.84, 0.29, BRONZE, { part: ARM }).cyl(0.17, 0.17, 0.04, 0.24, 0.52, 0.16, '#a5703f', { n: 10, r: [Math.PI / 2, 0, 0.0] }).ball(0.05, 0.24, 0.52, 0.2, BRONZE, { d: 0 }); }
    if (a === 3) { body(m, { legs: SKIN, shoulder: IRON, sash: IRON }); armUp(m); helm.crest(m, IRON); sword(m, IRON, 0.34, 0.06); m.box(0.3, 0.46, 0.05, 0.16, 0.26, 0.18, TEAM, T1).box(0.05, 0.46, 0.02, 0.16, 0.26, 0.21, GOLD).ball(0.05, 0.16, 0.49, 0.21, GOLD, { d: 0 }); }
    if (a === 4) { body(m, { legs: IRON, torso: '#9aa3a9', shoulder: STEEL }); m.box(0.24, 0.42, 0.2, 0, 0.24, 0, TEAM, T1); armUp(m, IRON); helm.great(m); sword(m, STEEL, 0.56, 0.055); m.box(0.25, 0.28, 0.04, 0.19, 0.42, 0.17, TEAM, T1).cone(0.18, 0.22, 0.19, 0.2, 0.17, TEAM, { ...T1, n: 4, r: [Math.PI, Math.PI / 4, 0], s: [1, 1, 0.2] }).box(0.05, 0.34, 0.02, 0.19, 0.32, 0.2, '#f1ece0'); }
    if (a === 5) { body(m, { legs: '#e9e0cc' }); m.box(0.32, 0.2, 0.22, 0, 0.24, 0, TEAM, T1).box(0.31, 0.08, 0.2, 0, 0.42, 0, GOLD); armUp(m, '#e9e0cc'); armL(m, '#e9e0cc'); helm.bork(m); m.box(0.045, 0.24, 0.02, -0.19, 0.6, 0.22, STEEL, { part: ARM }).box(0.045, 0.22, 0.02, -0.19, 0.82, 0.25, STEEL, { part: ARM, r: [0.35, 0, 0] }).box(0.05, 0.12, 0.04, -0.19, 0.5, 0.22, GOLD, { part: ARM }).box(0.05, 0.05, 0.12, 0, 0.72, 0.1, '#3a271b'); }
    if (a === 6) { body(m, { legs: '#6d7058', torso: '#7c8064', sash: DARK }); m.box(0.3, 0.1, 0.19, 0, 0.58, 0, TEAM, T1); aim(m, '#7c8064'); helm.steel(m); pack(m); gun(m, 0.52, 0.56, WOOD, [5, 0.25]); m.box(0.02, 0.025, 0.24, -0.03, 0.59, 0.76, STEEL, { part: [5, 0.25] }); }
  },
  spear(m, a) {
    const pole = (len, y, z0, tip, tl = 0.16) => m.cyl(0.018, 0.018, len, -0.18, y, z0, WOOD, { n: 5, r: [Math.PI / 2 - 0.12, 0, 0], part: [5, 0.3] }).cone(0.045, tl, -0.18, y + Math.sin(0.12) * len, z0 + len * 0.99, tip, { n: 4, r: [Math.PI / 2 - 0.12, 0, 0], part: [5, 0.3] });
    if (a === 2) { body(m, { legs: SKIN, sash: WOOD }); aim(m, SKIN, 0.5); helm.hood(m, '#8a5f38'); pole(1.15, 0.5, -0.35, BRONZE); m.box(0.24, 0.32, 0.04, 0.22, 0.34, 0.2, '#c79a62').box(0.24, 0.06, 0.05, 0.22, 0.47, 0.2, TEAM, T1); }
    if (a === 3) { body(m, { legs: SKIN, shoulder: BRONZE }); aim(m, SKIN, 0.5); helm.crest(m); pole(1.75, 0.5, -0.45, IRON, 0.2); m.cyl(0.23, 0.23, 0.05, 0.2, 0.46, 0.2, BRONZE, { n: 12, r: [Math.PI / 2, 0, 0] }).cyl(0.17, 0.17, 0.06, 0.2, 0.46, 0.21, TEAM, { ...T1, n: 12, r: [Math.PI / 2, 0, 0] }); }
    if (a === 4) { body(m, { legs: '#6b5137', shoulder: IRON }); aim(m, IRON, 0.5); helm.kettle(m); m.cyl(0.02, 0.02, 1.25, -0.19, 0.12, 0.2, WOOD, { n: 5, part: ARM }).box(0.03, 0.24, 0.2, -0.19, 1.1, 0.28, STEEL, { part: ARM }).cone(0.035, 0.24, -0.19, 1.34, 0.2, STEEL, { n: 4, part: ARM }).box(0.03, 0.06, 0.14, -0.19, 1.18, 0.1, STEEL, { part: ARM }); }
    if (a === 5) { body(m, { legs: '#c94f3a', torso: STEEL }); m.box(0.33, 0.15, 0.22, 0, 0.27, 0, TEAM, T1); for (const s of [-1, 1]) m.ball(0.09, s * 0.19, 0.6, 0, TEAM, { ...T1, d: 0 }); aim(m, '#e9e0cc', 0.5); helm.morion(m); pole(2.2, 0.48, -0.6, STEEL, 0.2); }
    if (a === 6) { body(m, { legs: '#6d7058', torso: '#7c8064' }); m.box(0.3, 0.1, 0.19, 0, 0.58, 0, TEAM, T1); aim(m, '#7c8064', 0.44); helm.steel(m); pack(m); const p = [5, -0.05]; m.box(0.1, 0.12, 0.4, 0, 0.42, 0.28, '#3f4548', { part: p }).cyl(0.045, 0.045, 0.42, 0, 0.49, 0.46, '#4d5456', { n: 8, r: [Math.PI / 2, 0, 0], part: p }).cyl(0.018, 0.018, 0.14, 0, 0.49, 0.86, DARK, { n: 5, r: [Math.PI / 2, 0, 0], part: p }).box(0.14, 0.12, 0.12, 0.13, 0.4, 0.3, '#6d7560'); for (const x of [-1, 1]) m.box(0.03, 0.46, 0.03, x * 0.11, 0, 0.5, DARK, { r: [0, 0, x * 0.35] }); }
  },
  ranged(m, a) {
    if (a === 2) { body(m, { legs: SKIN, sash: WOOD }); aim(m, SKIN); m.ball(0.125, 0, 0.84, -0.02, '#3a271b').cyl(0.12, 0.12, 0.03, 0, 0.83, 0, TEAM, { ...T1, n: 8 }); bow(m, WOOD, 0.22); quiver(m); }
    if (a === 3) { body(m, { legs: '#8a6a48', sash: IRON }); aim(m, SKIN); helm.hood(m, '#8a5f38'); m.cyl(0.13, 0.13, 0.05, 0, 0.8, 0, '#e9e0cc', { n: 8 }); bow(m, '#a8432e', 0.27); quiver(m); }
    if (a === 4) { body(m, { legs: '#6b5137', shoulder: IRON }); aim(m, '#8d6f4e'); helm.kettle(m); const p = [5, -0.08]; m.box(0.05, 0.06, 0.5, -0.02, 0.56, 0.12, WOOD, { part: p }).ring(0.2, 0.018, -0.02, 0.59, 0.24, STEEL, { arc: Math.PI, r: [Math.PI / 2, 0, 0], n: 7, s: [1, 0.55, 1], part: p }).box(0.4, 0.008, 0.008, -0.02, 0.59, 0.24, '#efe9da', { part: p }); m.box(0.28, 0.36, 0.05, 0, 0.36, -0.15, TEAM, T1); }
    if (a === 5) { body(m, { legs: '#e9e0cc' }); m.box(0.33, 0.18, 0.22, 0, 0.25, 0, TEAM, T1).box(0.31, 0.07, 0.2, 0, 0.42, 0, '#e9e0cc'); aim(m, '#e9e0cc'); helm.turban(m); gun(m, 0.78, 0.58); m.box(0.05, 0.05, 0.12, 0, 0.72, 0.1, '#3a271b'); }
    if (a === 6) { body(m, { legs: '#5d6149', torso: '#6b7055' }); m.box(0.34, 0.4, 0.05, 0, 0.3, -0.13, TEAM, T1); aim(m, '#6b7055'); m.box(0.26, 0.05, 0.3, 0, 0.86, 0.02, '#5d6149').dome(0.12, 0, 0.86, 0, '#5d6149', { n: 8 }); gun(m, 0.82, 0.58); m.cyl(0.025, 0.025, 0.2, -0.03, 0.66, 0.06, DARK, { n: 6, r: [Math.PI / 2, 0, 0], part: [5, -0.12] }); }
  },
  grenadier(m, a) {
    const hot = { part: ARM };
    if (a === 5) { body(m, { legs: '#e9e0cc' }); m.box(0.33, 0.18, 0.22, 0, 0.25, 0, TEAM, T1).box(0.08, 0.4, 0.21, 0, 0.32, 0, WOOD, { r: [0, 0, 0.5] }); armUp(m, '#e9e0cc'); armL(m, '#e9e0cc'); m.cone(0.13, 0.36, 0, 0.84, 0, TEAM, { ...T1, n: 7 }).cyl(0.135, 0.135, 0.06, 0, 0.82, 0, GOLD, { n: 8 }); m.ball(0.08, -0.19, 0.68, 0.24, DARK, hot).cone(0.025, 0.08, -0.19, 0.75, 0.24, '#ff7a26', { ...hot, t: 2, n: 4 }); m.box(0.18, 0.16, 0.1, 0.17, 0.3, -0.08, WOOD); }
    if (a === 6) { body(m, { legs: '#6d7058', torso: '#7c8064' }); m.box(0.3, 0.1, 0.19, 0, 0.58, 0, TEAM, T1); armUp(m, '#7c8064'); armL(m, '#7c8064'); helm.steel(m); m.cyl(0.02, 0.02, 0.2, -0.19, 0.56, 0.24, WOOD, { ...hot, n: 5 }).cyl(0.045, 0.045, 0.1, -0.19, 0.74, 0.24, '#4d5456', { ...hot, n: 7 }); m.box(0.32, 0.12, 0.2, 0, 0.36, 0, '#8a7a55'); m.box(0.2, 0.22, 0.1, 0, 0.42, -0.14, '#6f6147'); }
  },
  cavalry(m, a) {
    if (a === 6) { armoredCar(m); return; }
    horseBody(m, ['', '', '#8a5a34', '#5b3a24', '#d8d2c6', '#3e2b20'][a]);
    if (a >= 3) m.box(0.31, 0.24, 0.4, 0, 0.44, -0.2, TEAM, T1); else m.box(0.3, 0.04, 0.3, 0, 0.69, -0.05, TEAM, T1);
    if (a === 4) m.box(0.31, 0.26, 0.28, 0, 0.42, 0.24, TEAM, T1).box(0.17, 0.18, 0.3, 0, 0.88, 0.6, STEEL, { r: [0.3, 0, 0] });
    m.at(0, 0.52, -0.06, 0.95, (q) => {
      if (a === 2) { body(q, { ride: 1, legs: SKIN, sash: WOOD }); armUp(q); armL(q); helm.bronze(q); sword(q, BRONZE, 0.38); }
      if (a === 3) { body(q, { ride: 1, legs: IRON, torso: IRON, shoulder: IRON, sash: TEAM }); armUp(q, IRON); helm.crest(q, IRON); q.cyl(0.02, 0.02, 1.3, -0.2, 0.5, -0.3, WOOD, { n: 5, r: [Math.PI / 2 - 0.08, 0, 0], part: [5, 0.3] }).cone(0.045, 0.2, -0.2, 0.6, 0.99, IRON, { n: 4, r: [Math.PI / 2, 0, 0], part: [5, 0.3] }); }
      if (a === 4) { body(q, { ride: 1, legs: STEEL, torso: STEEL, shoulder: STEEL }); q.box(0.24, 0.3, 0.2, 0, 0.33, 0, TEAM, T1); helm.great(q); q.box(0.06, 0.16, 0.04, 0, 1.0, 0, TEAM, T1).cone(0.05, 1.5, -0.2, 0.5, -0.2, '#f1ece0', { n: 6, r: [Math.PI / 2 - 0.06, 0, 0], part: [5, 0.35] }).box(0.2, 0.28, 0.04, 0.2, 0.36, 0.12, TEAM, T1); }
      if (a === 5) { body(q, { ride: 1, legs: '#e9e0cc', sash: GOLD }); armUp(q, '#e9e0cc'); armL(q, '#e9e0cc'); helm.turban(q); q.box(0.045, 0.3, 0.02, -0.19, 0.6, 0.22, STEEL, { part: ARM }).box(0.045, 0.26, 0.02, -0.19, 0.88, 0.25, STEEL, { part: ARM, r: [-0.4, 0, 0] }).box(0.36, 0.42, 0.04, 0, 0.24, -0.14, '#a8432e', { r: [0.25, 0, 0] }); }
    });
  },
  raider(m, a) {
    if (a === 6) { motorcycle(m); return; }
    horseBody(m, a === 4 ? '#a8713f' : '#6a4529'); m.box(0.3, 0.05, 0.34, 0, 0.69, -0.05, TEAM, T1);
    m.at(0, 0.52, -0.06, 0.95, (q) => {
      if (a === 4) { body(q, { ride: 1, legs: '#8a6a48', sash: '#f1ece0' }); aim(q, '#c79a62'); helm.hood(q, '#8a5f38'); q.cyl(0.14, 0.14, 0.07, 0, 0.8, 0, '#5b3a24', { n: 8 }); bow(q, '#a8432e', 0.24); quiver(q); for (const s of [-1, 1]) q.box(0.05, 0.3, 0.1, s * 0.12, 0.72, -0.2, '#f1ece0', { r: [-0.3, 0, s * 0.4] }); }
      else { body(q, { ride: 1, legs: '#e9e0cc', sash: GOLD }); aim(q, '#e9e0cc'); q.cyl(0.11, 0.12, 0.18, 0, 0.86, 0, '#3a271b', { n: 8 }).box(0.04, 0.16, 0.04, 0.05, 1.0, 0.05, TEAM, T1); gun(q, 0.5, 0.58); }
    });
  },
  siege(m, a) {
    if (a === 3) { frame(m, 0.62, 1.0); m.box(0.07, 0.07, 1.0, 0, 0.5, -0.7, '#a5703f', { r: [-0.25, 0, 0], part: [3, 0, 0.42, 0.15] }).cyl(0.16, 0.09, 0.1, 0, 0.72, -0.62, WOOD, { n: 8, part: [3, 0, 0.42, 0.15] }).rock(0.11, 0, 0.86, -0.62, '#a8a298', { part: [3, 0, 0.42, 0.15] }); for (const s of [-1, 1]) m.box(0.08, 0.7, 0.08, s * 0.24, 0.3, 0.25, WOOD, { r: [-0.2, 0, 0] }); m.box(0.6, 0.09, 0.09, 0, 0.92, 0.12, WOOD).box(0.5, 0.2, 0.03, 0, 0.3, 0.56, TEAM, T1); }
    if (a === 4) { frame(m, 0.72, 1.3); for (const s of [-1, 1]) m.box(0.08, 1.35, 0.08, s * 0.28, 0.25, 0.25, WOOD, { r: [-0.25, 0, 0] }).box(0.08, 1.35, 0.08, s * 0.28, 0.25, -0.3, WOOD, { r: [0.25, 0, 0] }); const p = [3, 0, 1.45, 0]; m.box(0.08, 0.08, 1.75, 0, 1.42, -0.5, '#a5703f', { r: [-0.6, 0, 0], part: p }).box(0.36, 0.36, 0.3, 0, 0.98, 0.42, '#7a746c', { part: p }).box(0.38, 0.08, 0.32, 0, 1.2, 0.42, TEAM, { ...T1, part: p }).rock(0.14, 0, 0.85, -1.15, '#a8a298', { part: p }); m.box(0.7, 0.08, 0.08, 0, 1.45, 0, WOOD); }
    if (a === 5) { for (const s of [-1, 1]) m.wheel(0.32, 0.09, s * 0.34, 0.32, 0.05).box(0.09, 0.14, 1.1, s * 0.17, 0.3, -0.4, WOOD, { r: [0.25, 0, 0] }); const p = [5, -0.3]; m.cyl(0.12, 0.2, 1.25, 0, 0.42, -0.4, '#b98d3e', { n: 10, r: [Math.PI / 2 - 0.14, 0, 0], part: p }).cyl(0.16, 0.15, 0.1, 0, 0.59, 0.8, '#cfa04a', { n: 10, r: [Math.PI / 2 - 0.14, 0, 0], part: p }).ball(0.1, 0, 0.42, -0.45, '#b98d3e', { d: 0, part: p }); m.box(0.5, 0.05, 0.3, 0, 0.36, -0.62, TEAM, T1); gunner(m, 0.42, -0.6, 5); }
    if (a === 6) { for (const s of [-1, 1]) m.wheel(0.26, 0.11, s * 0.36, 0.26, 0, '#33383a', '#6d7560').box(0.09, 0.09, 1.1, s * 0.16, 0.16, -0.65, '#6d7560', { r: [0.12, s * 0.2, 0] }); const p = [5, -0.35]; m.box(0.7, 0.5, 0.05, 0, 0.26, 0.24, '#768068', { r: [-0.15, 0, 0] }).box(0.7, 0.08, 0.06, 0, 0.72, 0.18, TEAM, T1).cyl(0.07, 0.1, 1.45, 0, 0.48, -0.1, '#5a6250', { n: 9, r: [Math.PI / 2 - 0.4, 0, 0], part: p }).box(0.18, 0.16, 0.4, 0, 0.36, -0.12, '#5a6250', { r: [-0.4, 0, 0] }); gunner(m, 0.44, -0.55, 6); }
  },
  tank(m) { m.at(0, 0, 0, 1, UNIT_TANK); },
};

function frame(m, w, d) {
  for (const s of [-1, 1]) { m.box(0.1, 0.1, d, s * w * 0.42, 0.24, 0, WOOD); for (const z of [-1, 1]) m.wheel(0.2, 0.07, s * w * 0.58, 0.2, z * d * 0.36); }
  for (const z of [-1, 0, 1]) m.box(w * 0.84, 0.08, 0.1, 0, 0.26, z * d * 0.42, WOOD);
}
function gunner(m, x, z, a) { m.at(x, 0, z, 0.85, (q) => { if (a === 5) { body(q, { legs: '#e9e0cc' }); helm.turban(q); q.cyl(0.02, 0.02, 0.9, -0.2, 0.2, 0.15, WOOD, { n: 5, r: [0.3, 0, 0] }); } else { body(q, { legs: '#6d7058', torso: '#7c8064' }); helm.steel(q); q.box(0.3, 0.1, 0.19, 0, 0.58, 0, TEAM, T1); } aim(q, a === 5 ? '#e9e0cc' : '#7c8064', 0.5); }); }
function armoredCar(m) {
  const g = '#768068';
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) m.wheel(0.21, 0.12, s * 0.33, 0.21, z, '#2f3335', '#8b9478');
  m.box(0.6, 0.34, 1.25, 0, 0.26, 0, g).box(0.52, 0.16, 0.75, 0, 0.6, -0.12, g).box(0.54, 0.1, 0.4, 0, 0.58, 0.42, g, { r: [0.3, 0, 0] }).box(0.62, 0.09, 1.0, 0, 0.46, -0.05, TEAM, T1);
  m.cyl(0.23, 0.26, 0.24, 0, 0.76, -0.12, '#66705a', { n: 8 }).cyl(0.03, 0.035, 0.6, 0, 0.88, 0.05, DARK, { n: 6, r: [Math.PI / 2, 0, 0], part: [5, -0.08] }).box(0.3, 0.06, 0.02, 0, 0.64, 0.28, DARK);
}
function motorcycle(m) {
  m.wheel(0.21, 0.07, -0.1, 0.21, 0.42, '#2f3335', '#9aa3a9').wheel(0.21, 0.07, -0.1, 0.21, -0.36, '#2f3335', '#9aa3a9').wheel(0.19, 0.07, 0.5, 0.19, -0.12, '#2f3335', '#9aa3a9');
  m.box(0.12, 0.2, 0.5, -0.1, 0.24, 0, '#5d6149').box(0.14, 0.1, 0.24, -0.1, 0.44, 0.1, TEAM, T1).box(0.44, 0.04, 0.04, -0.1, 0.66, 0.3, DARK).box(0.03, 0.42, 0.03, -0.1, 0.24, 0.38, DARK, { r: [-0.25, 0, 0] });
  m.box(0.3, 0.26, 0.75, 0.28, 0.2, 0.0, '#6d7560').cone(0.2, 0.3, 0.28, 0.33, 0.36, '#6d7560', { n: 4, r: [Math.PI / 2, 0, 0] }).box(0.32, 0.05, 0.6, 0.28, 0.42, -0.02, TEAM, T1).cyl(0.025, 0.03, 0.55, 0.28, 0.62, 0.15, DARK, { n: 6, r: [Math.PI / 2, 0, 0], part: [5, -0.06] });
  m.at(-0.1, 0.32, -0.12, 0.85, (q) => { body(q, { ride: 1, legs: '#6d7058', torso: '#7c8064' }); aim(q, '#7c8064', 0.42); helm.steel(q); });
  m.at(0.28, 0.14, -0.2, 0.8, (q) => { q.box(0.28, 0.3, 0.18, 0, 0.35, 0, '#7c8064').ball(0.115, 0, 0.8, 0, SKIN); aim(q, '#7c8064', 0.55); helm.steel(q); });
}

export function unitModel(line, age) {
  const m = new Model(line.length * 31 + age * 7 + 1);
  LINE[line](m, age);
  return m.build();
}
