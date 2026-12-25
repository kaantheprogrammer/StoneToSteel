// Yapı modelleri: her yapı her çağda farklı görünür. Ön cephe +Z yönüdür, duvarlar eğimli arazi için yere gömülüdür.
import * as THREE from 'three';
import { BUILDINGS } from '../../../shared/config.js';
import { Model, TEAM } from './build.js';
import { UNIT_TANK, horseBody } from './units.js';

const PAL = [null,
  { wall: '#a5875f|adobe', roof: '#9b8255|thatch', trim: '#6e4e31|log', beam: '#7a5a3a|log', stone: '#8f887c|rubble', cut: '#9c9486|rubble', dark: '#1b1410', door: '#6b4b30|wood', metal: '#8d8578|metal' },
  { wall: '#c2966a|adobe', roof: '#a88158|adobe', trim: '#6f4a2c|log', beam: '#7d5836|log', stone: '#ab9068|block', cut: '#b99c72|block', dark: '#1f1510', door: '#7a4f2d|wood', metal: '#c08440|metal' },
  { wall: '#e3d7c0|plaster', roof: '#9f5d43|tile', trim: '#74532f|wood', beam: '#6b4c2f|wood', stone: '#c4b9a4|ashlar', cut: '#ddd4c2|block', dark: '#1d1916', door: '#5d3e25|wood', metal: '#b78a45|metal' },
  { wall: '#ddd0b5|plaster', roof: '#6d5142|shingle', trim: '#3f2c1e|wood', beam: '#4a3423|wood', stone: '#8e8c84|rubble', cut: '#a19e95|ashlar', dark: '#17130f', door: '#4d3522|wood', metal: '#83898e|metal' },
  { wall: '#e6d5b4|plaster', roof: '#95523c|tile', trim: '#6b4226|wood', beam: '#5d3a22|wood', stone: '#b9ab8c|ashlar', cut: '#cfc2a6|block', dark: '#1a1613', door: '#6a3f22|wood', metal: '#c79c48|metal', dome: '#74898f|lead' },
  { wall: '#99543f|brick', roof: '#4a4f57|slate', trim: '#cfc8b8|plaster', beam: '#59504a|wood', stone: '#a3a29b|concrete', cut: '#b8b2a4|ashlar', dark: '#16181a', door: '#2f4a3e|paint', metal: '#6c757b|sheet' },
];
const GLASS = '#27343b|glass', FIRE = '#ff6a1c', LEAF = '#5d7f34', IRON = '#43484c|metal', BLACK = '#26282a|metal', HAY = '#c2a04c|straw', OLIVE = '#646b54|paint', SAND = '#9c8a62|cloth', LINEN = '#d8ccb0|cloth', CON = '#a2a49e|concrete';
const DEEP = 0.75, PI = Math.PI;

/** Yere gömülü gövde. */
const mass = (m, w, h, d, x, z, c, o) => m.box(w, h + DEEP, d, x, -DEEP, z, c, o);
/** Dört cephede de aynı işi yapar: fn(q, cephe genişliği, cephe no). Cephe düzlemi z=0, zemin y=0. */
function sides(m, w, d, x, z, fn, y = 0) { [[0, d / 2, 0, w], [w / 2, 0, PI / 2, d], [0, -d / 2, PI, w], [-w / 2, 0, -PI / 2, d]].forEach(([a, b, yaw, len], i) => m.at(x + a, y, z + b, 1, (q) => fn(q, len, i), yaw)); }
function win(m, x, y, w = 0.17, h = 0.24, o = {}) {
  const f = o.f || '#6b5238|wood', hi = m.q >= 0.7;
  m.box(w, h, 0.02, x, y, -0.004, o.lit ? '#ffb65c' : o.dark ? o.dark : GLASS, o.lit ? { t: 2, e: 0.9 } : { b: 0 });
  if (o.arch) m.cyl(w / 2, w / 2, 0.02, x, y + h, -0.004 - 0.01, o.dark || GLASS, { r: [PI / 2, 0, 0], n: 12 });
  if (!hi) return;
  for (const s of [-1, 1]) m.box(0.026, h, 0.04, x + s * (w / 2 + 0.008), y, 0.004, f, { b: 0 });
  m.box(w + 0.09, 0.028, 0.065, x, y - 0.028, 0.012, o.sill || f, { b: 0 }); if (!o.arch) m.box(w + 0.07, 0.034, 0.05, x, y + h, 0.006, o.sill || f, { b: 0 }); else m.ring(w / 2 + 0.012, 0.016, x, y + h, 0.008, o.sill || f, { arc: PI, n: 9 });
  if (!o.dark) m.box(0.012, h, 0.022, x, y, 0.004, f, { b: 0 }).box(w, 0.012, 0.022, x, y + h * 0.55, 0.004, f, { b: 0 });
  if (o.sh) for (const s of [-1, 1]) m.box(w * 0.5, h * 1.02, 0.018, x + s * (w * 0.78 + 0.012), y, 0.012, o.sh, { b: 0, r: [0, -s * 0.14, 0] });
}
function door(m, x, w, h, p, o = {}) {
  const f = o.f || p.beam, y = o.y || 0;
  m.box(w, h + (y ? 0 : 0.1), 0.03, x, y - (y ? 0 : 0.1), -0.004, o.c || p.door, { b: 0 });
  for (const s of [-1, 1]) m.box(0.05, h + 0.02, 0.06, x + s * (w / 2 + 0.02), y, 0.004, f, { b: 0.008 }); m.box(w + 0.13, 0.055, 0.075, x, y + h, 0.006, f, { b: 0.008 });
  if (m.q >= 0.7) { for (const k of [0.28, 0.72]) m.box(w * 0.92, 0.022, 0.012, x, y + h * k, 0.014, BLACK, { b: 0 }); m.ball(0.012, x + w * 0.33, y + h * 0.48, 0.022, p.metal); m.box(w + 0.16, 0.05, 0.16, x, y - 0.02, 0.07, p.cut, { b: 0.01 }); }
}
/** Ahşap karkas: dikmeler, kuşaklar, çaprazlar. */
function timbers(q, len, y, h, c, n = 3) {
  const t = 0.045; q.box(len + 0.03, t, 0.035, 0, y, 0.004, c, { b: 0 }).box(len + 0.03, t, 0.035, 0, y + h - t, 0.004, c, { b: 0 });
  for (let i = 0; i <= n; i++) q.box(t, h, 0.036, -len / 2 + t / 2 + ((len - t) * i) / n, y, 0.005, c, { b: 0 });
  if (q.q >= 0.7) for (const s of [-1, 1]) { const w = len / n, L = Math.hypot(w, h) * 0.86; q.box(t * 0.85, L, 0.03, s * (len / 2 - w * 0.12), y + 0.03, 0.003, c, { b: 0, r: [0, 0, s * Math.atan2(w * 0.8, h)] }); }
}
function chimney(m, x, z, y0, h, c, r = 0.1, smoke = 0.35, kind = 'smoke') { m.box(r * 2, h, r * 2, x, y0, z, c).box(r * 2.5, 0.05, r * 2.5, x, y0 + h - 0.06, z, c); for (const s of m.q < 0.7 ? [] : [-1, 1]) m.cyl(r * 0.36, r * 0.4, 0.09, x + s * r * 0.45, y0 + h, z, '#8a5038|brick', { n: 7 }); if (smoke) m.smoke(x, y0 + h + 0.1, z, smoke, kind); }
function stack(m, x, z, r, h, rate = 2) { m.lathe([[r * 1.35, -DEEP], [r * 1.35, 0.22], [r * 1.12, 0.26], [r * 0.8, h * 0.93], [r * 0.98, h * 0.95], [r * 0.98, h], [r * 0.66, h], [r * 0.62, h - 0.2]], x, 0, z, '#8c4b37|brick'); for (const k of [0.45, 0.7]) m.ring(r * (1.12 - k * 0.34) + 0.006, 0.014, x, h * k, z, IRON, { r: [PI / 2, 0, 0] }); m.smoke(x, h + 0.12, z, rate, 'soot'); }

/** Çağın mimarisinde bir ev gövdesi; bütün yapıların temel taşı. */
function hut(m, age, x, z, w, d, h, o = {}) {
  const p = PAL[age];
  m.at(x, 0, z, 1, () => {
    if (age === 1) {
      const r = Math.min(w, d) / 2, wh = h * 0.56, rr = r * 0.88;
      m.cyl(rr, rr * 1.03, wh + DEEP, 0, -DEEP, 0, p.wall); const n = m.q < 0.7 ? 9 : 17;
      for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI; m.cyl(0.022, 0.027, wh + 0.06, Math.sin(a) * rr * 1.02, 0, Math.cos(a) * rr * 1.02, p.trim, { n: 5 }); }
      for (const k of [0.32, 0.72]) m.ring(rr * 1.03, 0.014, 0, wh * k, 0, p.beam, { r: [PI / 2, 0, 0], n: 22 });
      const y = wh * 0.84, H = h * 1.12 - y * 0.35; m.lathe([[rr * 0.9, y + 0.03], [r * 1.27, y - 0.05], [r * 1.31, y - 0.01], [r * 1.0, y + H * 0.27], [r * 1.03, y + H * 0.29], [r * 0.72, y + H * 0.53], [r * 0.75, y + H * 0.55], [r * 0.4, y + H * 0.82], [r * 0.42, y + H * 0.84], [r * 0.12, y + H * 1.04], [0.01, y + H * 1.06]], 0, 0, 0, p.roof, { n: m.seg(24, 10) });
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; m.limb([Math.sin(a) * r * 0.32, y + H * 0.86, Math.cos(a) * r * 0.32], [-Math.sin(a) * r * 0.16, y + H * 1.26, -Math.cos(a) * r * 0.16], 0.018, 0.013, p.trim, { n: 5 }); }
      m.box(r * 0.46, wh * 0.86, 0.09, 0, 0, rr * 0.98, p.dark, { b: 0 }).box(r * 0.5, wh * 0.72, 0.02, r * 0.04, 0.06, rr * 1.05 + 0.02, '#7c5c3e|leather', { r: [-0.1, 0.12, 0], b: 0 }); for (const s of [-1, 1]) m.limb([s * r * 0.27, 0, rr * 1.06], [s * r * 0.25, wh * 0.95, rr * 1.06], 0.034, 0.028, p.trim, { n: 6 }); m.limb([-r * 0.36, wh * 0.92, rr * 1.07], [r * 0.36, wh * 0.92, rr * 1.07], 0.032, 0.03, p.trim, { n: 6 });
      for (let i = 0; i < (m.q < 0.7 ? 0 : 9); i++) { const a = 0.5 + (i / 9) * 5.3; m.rock(0.07 + m.rand() * 0.04, Math.sin(a) * r * 1.0, 0.01, Math.cos(a) * r * 1.0, '#8d867a'); }
    } else if (age === 2) {
      mass(m, w, h, d, 0, 0, p.wall, { b: 0.06 }); for (const [a, b, c, e] of [[0, d / 2 - 0.05, w, 0.1], [0, -d / 2 + 0.05, w, 0.1], [w / 2 - 0.05, 0, 0.1, d], [-w / 2 + 0.05, 0, 0.1, d]]) m.box(c, 0.15, e, a, h - 0.03, b, p.wall, { b: 0.035 });
      m.box(w - 0.12, 0.03, d - 0.12, 0, h, 0, '#94714c|dirt', { b: 0 });
      const n = Math.max(3, Math.round(w / 0.24)); for (let i = 0; i < n; i++) { const a = -w / 2 + 0.12 + ((w - 0.24) * i) / (n - 1); m.cyl(0.027, 0.03, d + 0.26, a, h - 0.11, -d / 2 - 0.13, p.trim, { r: [PI / 2, 0, 0], n: 6 }); }
      sides(m, w, d, 0, 0, (q, len, i) => { if (i === 0) { door(q, -len * 0.18, 0.22, Math.min(0.46, h * 0.6), p); win(q, len * 0.25, h * 0.42, 0.13, 0.15, { dark: p.dark, f: p.trim }); } else if (len > 0.7) win(q, 0, h * 0.45, 0.12, 0.14, { dark: p.dark, f: p.trim }); });
      if (o.ladder !== 0 && m.q >= 0.7) { for (const s of [-1, 1]) m.limb([w / 2 + 0.26, 0, s * 0.07 - d * 0.2], [w / 2 + 0.02, h + 0.22, s * 0.07 - d * 0.2], 0.014, 0.012, p.beam, { n: 5 }); for (let i = 1; i < 7; i++) { const t = i / 7; m.limb([w / 2 + 0.26 - 0.24 * t, (h + 0.22) * t, -0.08 - d * 0.2], [w / 2 + 0.26 - 0.24 * t, (h + 0.22) * t, 0.08 - d * 0.2], 0.01, 0.01, p.beam, { n: 4 }); } }
    } else if (age === 3) {
      mass(m, w + 0.07, 0.13, d + 0.07, 0, 0, p.stone).box(w, h, d, 0, 0, 0, p.wall, { b: 0.015 });
      m.gable(w + 0.26, h * 0.42 + w * 0.08, d + 0.2, 0, h, 0, p.roof, { wall: p.wall, trim: p.trim });
      sides(m, w, d, 0, 0, (q, len, i) => {
        for (const s of m.q < 0.7 ? [] : [-1, 1]) for (let k = 0; k < Math.floor(h / 0.16); k++) q.box(k % 2 ? 0.1 : 0.07, 0.14, 0.02, s * (len / 2 - 0.04), 0.13 + k * 0.155, 0.003, p.cut, { b: 0.006 });
        const n = Math.max(1, Math.round((len - 0.3) / 0.45)); for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * (len / (n + 0.3)); if (i === 0 && k === (n >> 1)) door(q, a, 0.24, Math.min(0.48, h * 0.58), p, { f: p.cut }); else win(q, a, h * 0.42, 0.14, 0.2, { dark: p.dark, f: p.trim, sill: p.cut, sh: '#5f7a6a|wood' }); }
      });
    } else if (age === 4) {
      const g = h * 0.46, u = h * 0.62; mass(m, w * 0.93, g, d * 0.93, 0, 0, p.stone, { b: 0.02 }); m.box(w, u, d, 0, g, 0, p.wall, { b: 0 });
      const n = Math.max(3, Math.round(w / 0.22)); for (let i = 0; i < (m.q < 0.7 ? 0 : n); i++) m.box(0.05, 0.05, d + 0.05, -w / 2 + 0.06 + ((w - 0.12) * i) / (n - 1), g - 0.045, 0, p.beam, { b: 0 });
      sides(m, w, d, 0, 0, (q, len, i) => {
        timbers(q, len, g, u, p.trim, Math.max(2, Math.round(len / 0.42))); const k = Math.max(1, Math.round(len / 0.75)); for (let j = 0; j < k; j++) win(q, (j - (k - 1) / 2) * (len / k), g + u * 0.34, 0.15, 0.2, { f: p.trim, lit: i === 0 && j === 0 && o.lit });
        q.at(0, 0, -(i % 2 ? w : d) * 0.035, 1, () => { if (i === 0) door(q, len * 0.12, 0.23, Math.min(0.4, g * 0.9), p); else if (len > 0.9) win(q, 0, g * 0.45, 0.12, 0.13, { dark: p.dark, f: p.cut }); });
      });
      const rh = w * 0.62, y = g + u; m.gable(w + 0.24, rh, d + 0.22, 0, y, 0, p.roof, { wall: p.wall, trim: p.trim });
      for (const s of [-1, 1]) m.box(0.045, rh * 0.82, 0.03, 0, y, s * ((d + 0.22) * 0.47 - 0.006), p.trim, { b: 0 }).box(w * 0.52, 0.04, 0.03, 0, y + rh * 0.4, s * ((d + 0.22) * 0.47 - 0.006), p.trim, { b: 0 });
      if (o.chim !== 0) chimney(m, w * 0.3, -d * 0.18, y + rh * 0.2, rh * 0.95, p.stone, 0.085);
    } else if (age === 5) {
      const g = h * 0.5, u = h * 0.66, W = w * 1.08, D2 = d * 1.08; mass(m, w * 0.96, g, d * 0.96, 0, 0, p.stone, { b: 0.015 }); m.box(W, u, D2, 0, g, 0, p.wall, { b: 0.01 });
      const jetty = (q, len) => { for (let i = 0; i < (m.q < 0.7 ? 0 : Math.round(len / 0.24)); i++) q.limb([-len / 2 + 0.1 + i * 0.24, g - 0.13, -0.05], [-len / 2 + 0.1 + i * 0.24, g, 0.0], 0.018, 0.02, p.trim, { n: 5 }); };
      sides(m, W, D2, 0, 0, (q, len, i) => {
        jetty(q, len); q.box(len + 0.02, 0.05, 0.03, 0, g, 0.004, p.trim, { b: 0 }).box(len + 0.02, 0.05, 0.03, 0, g + u - 0.05, 0.004, p.trim, { b: 0 }); for (const s of [-1, 1]) q.box(0.05, u, 0.03, s * (len / 2 - 0.02), g, 0.004, p.trim, { b: 0 });
        if (i === 0) { q.box(len * 0.42, u * 0.94, 0.16, 0, g - 0.01, 0.07, p.wall, { b: 0.01 }).box(len * 0.44, 0.045, 0.19, 0, g - 0.03, 0.075, p.trim, { b: 0 }).box(len * 0.44, 0.045, 0.19, 0, g + u - 0.07, 0.075, p.trim, { b: 0 }); q.at(0, 0, 0.152, 1, () => { for (const s of [-1, 1]) win(q, s * len * 0.105, g + u * 0.24, 0.13, 0.26, { f: p.trim }); }); for (const s of [-1, 1]) { win(q, s * len * 0.35, g + u * 0.26, 0.12, 0.24, { f: p.trim }); q.limb([s * len * 0.17, g - 0.22, -0.04], [s * len * 0.17, g - 0.03, 0.13], 0.02, 0.022, p.trim, { n: 5 }); } }
        else { const n = Math.max(2, Math.round(len / 0.36)); for (let k = 0; k < n; k++) win(q, (k - (n - 1) / 2) * (len / n), g + u * 0.26, 0.13, 0.25, { f: p.trim }); }
        q.at(0, 0, -(i % 2 ? w : d) * 0.06, 1, () => { if (i === 0) door(q, 0, 0.26, Math.min(0.44, g * 0.88), p, { f: p.cut }); else if (len > 0.8) for (const s of [-1, 1]) win(q, s * len * 0.24, g * 0.5, 0.11, 0.12, { dark: p.dark, f: p.cut }); });
      });
      m.box(W + 0.34, 0.035, D2 + 0.34, 0, g + u, 0, p.trim, { b: 0.008 }).hip(W + 0.42, h * 0.36 + w * 0.06, D2 + 0.42, 0, g + u + 0.03, 0, p.roof); if (o.chim !== 0) chimney(m, w * 0.28, -d * 0.16, g + u + 0.12, h * 0.42, p.stone, 0.075);
    } else {
      const H = h * 1.25, fl = Math.max(1, Math.round(H / 0.46)), fh = H / fl; mass(m, w + 0.05, 0.12, d + 0.05, 0, 0, p.stone, { b: 0.01 }).box(w, H, d, 0, 0, 0, p.wall, { b: 0.008 });
      sides(m, w, d, 0, 0, (q, len, i) => {
        for (let r = 0; r < fl; r++) { const n = Math.max(2, Math.round(len / 0.34)); for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * (len / n); if (i === 0 && r === 0 && k === (n >> 1)) door(q, a, 0.22, fh * 0.78, p, { f: p.trim }); else win(q, a, r * fh + fh * 0.32, 0.15, fh * 0.5, { f: p.trim, sill: p.trim, lit: (r * 3 + k + i) % 7 === 3 }); } if (r) q.box(len + 0.03, 0.03, 0.03, 0, r * fh, 0.004, p.trim, { b: 0 }); }
        q.box(len + 0.12, 0.07, 0.09, 0, H - 0.05, 0.02, p.trim, { b: 0.012 });
      });
      if (o.flat) m.box(w - 0.06, 0.03, d - 0.06, 0, H - 0.01, 0, '#5d5c58|dirt', { b: 0 }).crenels; else m.hip(w + 0.14, 0.2 + w * 0.16, d + 0.14, 0, H + 0.01, 0, p.roof);
      if (o.chim !== 0) for (const s of [-1, 1]) chimney(m, s * w * 0.36, -d * 0.12, H, 0.36 + w * 0.12, p.wall, 0.07, s > 0 ? 0.25 : 0);
    }
  });
}
/** Yuvarlak kule: konsollu mazgal, ok yarıkları, isteğe bağlı külah. */
function tower(m, x, z, r, h, c, roof, o = {}) {
  m.lathe([[r * 1.16, -DEEP], [r * 1.12, 0.12], [r, 0.3], [r * 0.97, h - 0.16], [r * 1.16, h - 0.02], [r * 1.16, h + 0.14], [r * 0.95, h + 0.14], [r * 0.95, h + 0.02], [0.01, h + 0.02]], x, 0, z, c, { n: o.n || m.seg(22, 10) });
  if (!roof || o.cren) { const n = m.q < 0.7 ? 6 : Math.max(7, Math.round(r * 18)); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; m.box(r * 0.36, 0.15, 0.09, x + Math.sin(a) * r * 1.09, h + 0.12, z + Math.cos(a) * r * 1.09, c, { r: [0, a, 0], b: 0.01 }); } }
  if (roof) { const k = o.cren ? 0.86 : 1.34; m.lathe([[r * k * 0.9, h + 0.16], [r * k, h + 0.12], [r * k * 1.01, h + 0.17], [r * k * 0.52, h + 0.15 + r * 1.25], [0.01, h + 0.15 + r * 2.35]], x, 0, z, roof, { n: m.seg(20, 9) }).ball(0.03, x, h + 0.17 + r * 2.35, z, '#c79c48|metal'); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; for (const k of [0.42, 0.72]) m.box(0.035, 0.18, 0.03, x + Math.sin(a) * r * 0.985, h * k, z + Math.cos(a) * r * 0.985, '#14110f', { r: [0, a, 0], b: 0 }); }
}
const barrel = (m, x, z, y = 0) => m.lathe([[0.078, 0], [0.098, 0.12], [0.078, 0.25], [0.07, 0.25], [0.07, 0.235], [0.001, 0.235]], x, y, z, '#7b5634|wood', { n: 12 }).ring(0.09, 0.007, x, y + 0.06, z, IRON, { r: [PI / 2, 0, 0], n: 12 }).ring(0.09, 0.007, x, y + 0.19, z, IRON, { r: [PI / 2, 0, 0], n: 12 });
const crate = (m, x, z, s = 0.24, y = 0, c = '#94704a|wood') => { m.box(s * 0.94, s, s * 0.94, x, y, z, c, { r: [0, m.rand() * 0.6 - 0.3, 0] }); };
const sack = (m, x, y, z, c = '#a8956c|cloth') => m.ball(0.11, x, y + 0.07, z, c, { s: [1, 0.68, 0.72], r: [0, m.rand() * 3, 0] });
const pot = (m, x, z, s = 1, c = '#a8623c|adobe') => m.lathe([[0.04, 0], [0.09, 0.08], [0.095, 0.14], [0.05, 0.22], [0.06, 0.25], [0.045, 0.25], [0.04, 0.2]], x, 0, z, c, { s, n: 11 });
const cannon = (m, x, y, z, s = 1, part, yaw = 0) => m.at(x, y, z, s, () => m.lathe([[0.02, -0.2], [0.09, -0.18], [0.095, 0], [0.075, 0.05], [0.062, 0.48], [0.082, 0.5], [0.082, 0.56], [0.045, 0.565], [0.04, 0.4]], 0, 0.09, 0, BLACK, { r: [PI / 2 - 0.08, 0, 0], part, n: 12 }).box(0.16, 0.09, 0.36, 0, 0, -0.02, '#5f4228|wood'), yaw);
const fire = (m, x, y, z, s = 1) => { for (let i = 0; i < 8; i++) m.rock(0.075 * s, x + Math.cos(i * 0.785) * 0.25 * s, y + 0.02, z + Math.sin(i * 0.785) * 0.25 * s, '#6d675f'); for (let i = 0; i < 5; i++) m.limb([x + Math.cos(i * 1.26) * 0.19 * s, y + 0.02, z + Math.sin(i * 1.26) * 0.19 * s], [x - Math.cos(i * 1.26) * 0.03, y + 0.2 * s, z - Math.sin(i * 1.26) * 0.03], 0.026 * s, 0.018 * s, '#2c2320|log', { n: 5 }); m.ball(0.12 * s, x, y + 0.03, z, FIRE, { t: 2, e: 2.2, s: [1, 0.35, 1] }).smoke(x, y + 0.12 * s, z, 2.6, 'fire').smoke(x, y + 0.6 * s, z, 0.5); };
const steps = (m, w, n, x, z, y, c, run = 0.13) => { for (let i = 0; i < n; i++) m.box(w, (y / n) * (n - i) + 0.3, run + 0.01, x, -0.3, z + i * run, c, { b: 0.008 }); };
const column = (m, x, y, z, h, r, c) => { m.box(r * 2.9, 0.05, r * 2.9, x, y, z, c).lathe([[r * 1.3, 0.05], [r * 1.32, 0.08], [r * 1.04, 0.1], [r, 0.14], [r * 0.95, h * 0.5], [r * 0.82, h - 0.12], [r * 1.0, h - 0.1], [r * 1.35, h - 0.05]], x, y, z, c, { n: m.seg(14, 8) }).box(r * 2.9, 0.055, r * 2.9, x, y + h - 0.055, z, c); };
const fence = (m, x0, z0, x1, z1, c, rails = [0.17, 0.33]) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.45)); for (let i = 0; i <= n; i++) m.cyl(0.026, 0.032, 0.42, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, c, { n: 6 }); for (const y of rails) m.limb([x0, y, z0], [x1, y + 0.01, z1], 0.018, 0.018, c, { n: 5 }); };
const planks = (m, x, z, n, L = 0.9, yaw = 0) => m.at(x, 0, z, 1, () => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) m.box(L, 0.035, 0.13, (i % 2) * 0.02, i * 0.042, s * 0.075, '#c09a68|wood', { b: 0 }); }, yaw);
const logs = (m, x, z, rows, r, L, yaw = 0) => m.at(x, 0, z, 1, () => { for (let k = 0; k < rows; k++) for (let i = 0; i < rows - k; i++) { const a = (i - (rows - k - 1) / 2) * r * 2.02, y = r + k * r * 1.75; m.cyl(r, r, L, a, y, -L / 2, '#7a5a3c|log', { r: [PI / 2, 0, 0], n: 10 }); for (const s of [-1, 1]) m.cyl(r * 0.9, r * 0.9, 0.006, a, y, s * (L / 2 + 0.001), '#c79c67|wood', { r: [PI / 2, 0, 0], n: 10 }); } }, yaw);
const awning = (m, x, y, z, w, d, c = TEAM) => m.box(w, 0.025, d, x, y, z, c, { r: [0.36, 0, 0], b: 0, ...(c === TEAM ? { t: 1 } : {}) });
const tree = (m, x, z, s = 1) => { m.limb([x, -0.2, z], [x, 0.42 * s, z], 0.035 * s, 0.025 * s, '#5f4a35|log', { n: 6 }); m.bush(0.27 * s, x, 0.34 * s, z, LEAF); };
const sandbags = (m, cx, cz, r, a0, a1, rows = 2) => { const n = Math.round(((a1 - a0) * r) / 0.23); for (let k = 0; k < rows; k++) for (let i = 0; i < n - (k ? 1 : 0); i++) { const a = a0 + ((i + 0.5 + k * 0.5) / n) * (a1 - a0); m.ball(0.13, cx + Math.sin(a) * r, 0.06 + k * 0.1, cz + Math.cos(a) * r, SAND, { s: [1, 0.5, 0.62], r: [0, a, 0] }); } };
const dome = (m, r, x, y, z, c, o = {}) => { m.lathe([[r, 0], [r * 0.985, r * 0.17], [r * 0.9, r * 0.44], [r * 0.7, r * 0.72], [r * 0.4, r * 0.92], [0.01, r * 1.0]], x, y, z, c, { n: m.seg(24, 10) }).cyl(r * 1.05, r * 1.07, 0.05, x, y - 0.03, z, o.rim || c, {}); if (o.fin !== 0) m.cyl(0.012, 0.018, r * 0.42, x, y + r * 0.98, z, '#c79c48|metal', { n: 6 }).ball(0.035, x, y + r * 1.12, z, '#c79c48|metal'); };
const dummy = (m, x, z, p) => m.cyl(0.028, 0.034, 0.72, x, 0, z, p.beam, { n: 6 }).limb([x - 0.21, 0.5, z], [x + 0.21, 0.5, z], 0.024, 0.024, p.beam, { n: 6 }).lathe([[0.05, 0], [0.105, 0.05], [0.12, 0.2], [0.08, 0.3], [0.03, 0.32]], x, 0.26, z, HAY, { n: 9 }).ball(0.075, x, 0.7, z, HAY);
const target = (m, x, z, p) => { for (const s of [-1, 1]) m.limb([x + s * 0.24, 0, z + 0.02], [x + s * 0.06, 0.78, z - 0.02], 0.022, 0.02, p.beam, { n: 5 }); m.limb([x, 0, z - 0.3], [x, 0.74, z - 0.03], 0.02, 0.018, p.beam, { n: 5 }).cyl(0.29, 0.29, 0.09, x, 0.48, z, HAY, { r: [PI / 2, 0, 0], n: 20 }); for (const [r, c, k] of [[0.26, '#e6dcc4|cloth', 0.092], [0.18, TEAM, 0.097], [0.09, '#d9b04a|cloth', 0.102]]) m.cyl(r, r, 0.006, x, 0.48, z + k, c, { r: [PI / 2, 0, 0], n: 18, t: c === TEAM ? 1 : 0 }); };

const MAKE = {
  center(m, a, p) {
    if (a === 1) {
      hut(m, 1, 0, -0.45, 2.6, 2.6, 1.85); hut(m, 1, -1.35, 0.8, 1.05, 1.05, 0.95); hut(m, 1, 1.4, 0.65, 1.0, 1.0, 0.9); fire(m, 0, 0, 1.4, 1.25);
      for (const s of [-1, 1]) { m.cyl(0.06, 0.09, 1.35, s * 0.72, -0.1, 1.2, p.trim, { n: 8 }).box(0.2, 0.42, 0.03, s * 0.72, 0.72, 1.29, TEAM, { t: 1, b: 0 }); m.ball(0.075, s * 0.72, 1.28, 1.2, '#dcd2b8|skin', { s: [0.8, 0.95, 1.15] }); for (const k of [-1, 1]) m.limb([s * 0.72 + k * 0.05, 1.33, 1.2], [s * 0.72 + k * 0.2, 1.5, 1.2], 0.022, 0.006, '#d3c8a9|skin', { n: 6 }); }
      logs(m, 1.45, 1.6, 2, 0.08, 0.6, 1.2); pot(m, -0.62, 1.65); pot(m, -0.85, 1.55, 0.8); for (let i = 0; i < 4; i++) m.rock(0.13, -0.5 + i * 0.34, 0.03, 1.86, '#8d867a');
    } else if (a === 2) {
      mass(m, 3.5, 0.55, 3.5, 0, 0, p.stone, { b: 0.05 }).box(2.65, 0.6, 2.65, 0, 0.5, -0.12, p.wall, { b: 0.06 }).box(1.7, 0.72, 1.7, 0, 1.08, -0.22, '#d0a679|adobe', { b: 0.05 });
      for (const [w, y, z] of [[3.5, 0.52, 0], [2.65, 1.08, -0.12]]) for (const s of [-1, 1]) m.box(w, 0.1, 0.09, 0, y, z + s * (w / 2 - 0.05), p.cut).box(0.09, 0.1, w, s * (w / 2 - 0.05), y, z, p.cut);
      steps(m, 0.85, 9, 0, 0.72, 1.1, p.cut, 0.135); for (const s of [-1, 1]) m.box(0.12, 1.05, 0.12, s * 0.5, 0.2, 0.86, p.cut).box(0.12, 0.62, 0.12, s * 0.5, 0, 1.76, p.cut).lathe([[0.05, 0], [0.13, 0.12], [0.15, 0.16], [0.11, 0.16]], s * 0.95, 1.08, 0.95, p.metal).ball(0.08, s * 0.95, 1.22, 0.95, FIRE, { t: 2, e: 2 }).smoke(s * 0.95, 1.28, 0.95, 1.4, 'fire');
      sides(m, 1.7, 1.7, 0, -0.22, (q, l, i) => { if (i === 0) { door(q, 0, 0.42, 0.5, p, { y: 1.08, c: p.dark }); for (const s of [-1, 1]) q.at(s * 0.44, 1.12, 0.1, 1, () => column(m, 0, 0, 0, 0.6, 0.055, '#a5432f|plaster')); q.box(1.2, 0.07, 0.24, 0, 1.72, 0.1, p.beam); } else for (const s of [-1, 0, 1]) win(q, s * 0.45, 1.36, 0.12, 0.2, { dark: p.dark, f: p.trim }); });
      m.box(1.84, 0.09, 1.84, 0, 1.8, -0.22, p.cut).box(1.76, 0.07, 1.76, 0, 1.88, -0.22, TEAM, { t: 1 }); m.crenels(1.7, 1.7, 0, 1.94, -0.22, p.cut, 0.13); sides(m, 2.65, 2.65, 0, -0.12, (q) => { for (const s of [-1, 1]) q.banner(0.22, 0.44, s * 0.98, 0.56, 0.03); }); pot(m, 1.52, 1.5, 1.4); pot(m, -1.5, 1.52, 1.4);
    } else if (a === 3) {
      mass(m, 3.6, 0.13, 3.5, 0, 0, p.stone).box(3.3, 0.26, 3.2, 0, 0, 0, p.cut).box(3.0, 0.39, 2.9, 0, 0, 0, p.cut).box(2.1, 1.22, 1.85, 0, 0.39, -0.3, p.wall, { b: 0.01 });
      for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5; column(m, x, 0.39, 1.2, 1.25, 0.095, '#e8e1d1|block'); if (i % 5 === 0) for (const z of [0.68, 0.16, -0.36, -0.88, -1.3]) column(m, x, 0.39, z, 1.25, 0.095, '#e8e1d1|block'); else column(m, x, 0.39, -1.3, 1.25, 0.095, '#e8e1d1|block'); }
      m.box(2.86, 0.16, 2.86, 0, 1.64, -0.05, '#e3dac8|block').box(2.98, 0.07, 2.98, 0, 1.8, -0.05, p.cut); sides(m, 2.86, 2.86, 0, -0.05, (q, l) => { for (let i = 0; i < 12; i++) q.box(0.09, 0.1, 0.02, (i - 5.5) * 0.235, 1.67, 0.004, i % 2 ? p.cut : '#8e4532|plaster', { b: 0 }); });
      m.gable(3.12, 0.66, 3.06, 0, 1.87, -0.05, p.roof, { wall: '#ddd2bd|plaster' }); m.ball(0.17, 0, 2.07, 1.41, p.metal, { s: [1, 1, 0.25] }); for (const s of [-1, 1]) { m.ball(0.17, s * 0.5, 2.0, 1.4, TEAM, { t: 1, s: [1, 0.55, 0.2] }).cone(0.05, 0.17, s * 1.52, 1.9, 1.42, p.metal).box(0.32, 0.42, 0.32, s * 1.52, 0, 1.52, p.cut).lathe([[0.1, 0], [0.07, 0.06], [0.05, 0.14], [0.18, 0.28], [0.19, 0.31], [0.13, 0.31]], s * 1.52, 0.42, 1.52, p.metal).smoke(s * 1.52, 0.76, 1.52, 1.3, 'fire'); }
      m.at(0, 0, 0.625, 1, (q) => { door(q, 0, 0.44, 0.86, p, { y: 0.39, c: '#6e4a2b|wood', f: p.cut }); for (const s of [-1, 1]) q.banner(0.24, 0.72, s * 0.62, 0.7, 0.02); }); steps(m, 1.5, 3, 0, 1.5, 0.34, p.cut, 0.11);
    } else if (a === 4) {
      mass(m, 2.95, 1.0, 2.95, 0, 0, p.stone).box(2.7, 0.03, 2.7, 0, 1.0, 0, '#77746b|cobble', { b: 0 }).crenels(2.86, 2.86, 0, 1.0, 0, p.cut, 0.17); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tower(m, x * 1.45, z * 1.45, 0.35, 1.6, p.stone, p.roof);
      m.box(1.55, 2.3, 1.55, 0, 0, -0.25, '#979489|rubble').box(1.66, 0.1, 1.66, 0, 2.2, -0.25, p.cut).crenels(1.56, 1.56, 0, 2.3, -0.25, p.cut, 0.15).hip(1.22, 0.95, 1.22, 0, 2.32, -0.25, p.roof);
      sides(m, 1.55, 1.55, 0, -0.25, (q, l, i) => { for (const s of [-1, 1]) { win(q, s * 0.4, 1.72, 0.14, 0.26, { arch: 1, f: p.cut, lit: i === 0 && s < 0 }); q.box(0.14, 2.2, 0.05, s * 0.72, 0, 0.012, p.cut, { b: 0.01 }); } if (i === 0) q.banner(0.36, 0.8, 0, 1.12, 0.03); else win(q, 0, 1.25, 0.13, 0.24, { arch: 1, f: p.cut }); });
      m.at(0, 0, 1.475, 1, (q) => { q.box(0.86, 0.96, 0.14, 0, -0.1, 0.03, p.cut); q.at(0, 0, 0.1, 1, () => { q.box(0.52, 0.56, 0.02, 0, -0.1, 0, '#3f2b1b|wood', { b: 0 }).cyl(0.26, 0.26, 0.02, 0, 0.46, -0.01, '#3f2b1b|wood', { r: [PI / 2, 0, 0], n: 16 }).ring(0.27, 0.03, 0, 0.46, 0.01, p.cut, { arc: PI }); for (const k of [-2, -1, 0, 1, 2]) q.box(0.016, 0.66, 0.02, k * 0.09, 0, 0.012, BLACK, { b: 0 }); }); for (const s of [-1, 1]) q.banner(0.2, 0.52, s * 0.72, 0.3, 0.03); });
      m.flag(0, 3.2, -0.25, 0.75, 1.3); m.at(-0.95, 1.0, 0.95, 0.5, () => hut(m, 4, 0, 0, 0.9, 0.9, 0.7));
    } else if (a === 5) {
      mass(m, 3.5, 0.18, 3.5, 0, 0, p.stone).box(3.05, 1.12, 2.5, 0, 0.18, -0.3, p.cut, { b: 0.01 }).box(3.2, 0.08, 2.66, 0, 1.3, -0.3, p.stone);
      sides(m, 3.05, 2.5, 0, -0.3, (q, l, i) => { if (i === 0) return; const n = Math.round(l / 0.42); for (let k = 0; k < n; k++) { win(q, (k - (n - 1) / 2) * (l / n), 0.86, 0.15, 0.2, { arch: 1, f: p.stone }); win(q, (k - (n - 1) / 2) * (l / n), 0.36, 0.16, 0.28, { f: p.stone }); } });
      for (let i = 0; i < 8; i++) { const x = -1.4 + i * 0.4; column(m, x, 0.18, 1.42, 0.78, 0.045, '#e9e2d2|block'); if (i < 7) m.ring(0.17, 0.035, x + 0.2, 0.95, 1.42, i % 2 ? '#a8533e|block' : '#e9e2d2|block', { arc: PI, n: 10 }).dome(0.2, x + 0.2, 1.24, 1.28, p.dome); } m.box(3.05, 0.1, 0.52, 0, 1.13, 1.24, p.cut).box(3.1, 0.06, 0.56, 0, 1.22, 1.24, TEAM, { t: 1 });
      m.at(0, 0, 0.955, 1, (q) => { door(q, 0, 0.42, 0.66, p, { y: 0.18, f: p.stone }); for (const s of [-1, 1]) for (const k of [0.42, 0.78, 1.12]) win(q, s * k, 0.4, 0.15, 0.32, { f: p.trim, lit: k === 0.78 }); });
      m.cyl(0.98, 1.02, 0.4, 0, 1.34, -0.3, p.cut); for (let i = 0; i < 14; i++) { const g = (i / 14) * 2 * PI; m.at(Math.sin(g) * 1.0, 0, -0.3 + Math.cos(g) * 1.0, 1, (q) => win(q, 0, 1.44, 0.11, 0.17, { arch: 1, f: p.stone }), g); } dome(m, 1.02, 0, 1.76, -0.3, p.dome, { rim: p.stone });
      for (const [x, z] of [[-1.18, -1.2], [1.18, -1.2], [-1.18, 0.6], [1.18, 0.6]]) { m.cyl(0.33, 0.34, 0.2, x, 1.34, z, p.cut); dome(m, 0.33, x, 1.55, z, p.dome, { rim: p.stone }); }
      for (const s of [-1, 1]) m.lathe([[0.17, -DEEP], [0.17, 0.5], [0.125, 0.6], [0.115, 1.95], [0.19, 2.06], [0.19, 2.18], [0.1, 2.18], [0.095, 2.62], [0.12, 2.64], [0.05, 2.98], [0.005, 3.2]], s * 1.58, 0, 1.5, p.cut).lathe([[0.125, 0], [0.055, 0.34], [0.01, 0.58]], s * 1.58, 2.64, 1.5, p.dome).ball(0.022, s * 1.58, 3.25, 1.5, p.metal);
      steps(m, 1.1, 2, 0, 1.68, 0.16, p.stone, 0.1); m.flag(0, 3.1, -0.3, 0.42, 0.8);
    } else {
      mass(m, 3.5, 0.18, 3.3, 0, 0, p.stone).box(3.1, 1.75, 2.15, 0, 0.18, -0.42, p.wall, { b: 0.01 }).box(3.24, 0.09, 2.29, 0, 1.88, -0.42, p.trim).hip(3.2, 0.62, 2.25, 0, 1.96, -0.42, p.roof); for (const s of [-1, 1]) chimney(m, s * 1.15, -0.6, 2.2, 0.55, p.wall, 0.09, 0.3);
      sides(m, 3.1, 2.15, 0, -0.42, (q, l, i) => { const n = Math.round(l / 0.38); for (let r = 0; r < 3; r++) { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (l / n); if (i || Math.abs(x) > 0.55) win(q, x, 0.36 + r * 0.53, 0.18, 0.33, { f: p.trim, sill: p.trim, arch: r === 1, lit: (k + r * 2 + i) % 6 === 2 }); } if (r) q.box(l + 0.03, 0.035, 0.03, 0, 0.26 + r * 0.53, 0.004, p.trim, { b: 0 }); } });
      m.box(1.0, 3.1, 1.0, 0, 0.18, 0.6, p.wall, { b: 0.01 }); for (const y of [0.75, 1.9, 2.55, 3.22]) m.box(1.09, 0.08, 1.09, 0, y, 0.6, p.trim); m.lathe([[0.62, 0], [0.5, 0.2], [0.36, 0.42], [0.3, 0.74], [0.1, 1.0], [0.01, 1.35]], 0, 3.28, 0.6, p.roof, { n: 4, r: [0, PI / 4, 0] });
      sides(m, 1.0, 1.0, 0, 0.6, (q) => { q.cyl(0.29, 0.29, 0.03, 0, 2.92, -0.01, '#efe6cc|plaster', { r: [PI / 2, 0, 0], n: 24 }).ring(0.29, 0.026, 0, 2.92, 0.02, p.metal, { n: 24 }).box(0.022, 0.21, 0.012, 0, 2.92, 0.026, BLACK, { b: 0 }).box(0.022, 0.15, 0.012, 0, 2.92, 0.026, BLACK, { b: 0, r: [0, 0, -1.9] }); for (let i = 0; i < 12; i++) q.box(0.012, 0.045, 0.01, Math.sin(i * 0.5236) * 0.235, 2.9 + Math.cos(i * 0.5236) * 0.235, 0.024, BLACK, { b: 0 }); for (const s of [-1, 1]) win(q, s * 0.2, 2.05, 0.15, 0.36, { arch: 1, f: p.trim }); });
      m.at(0, 0, 1.1, 1, (q) => { door(q, 0, 0.36, 0.5, p, { y: 0.18, f: p.trim }); win(q, 0, 1.05, 0.34, 0.55, { arch: 1, f: p.trim, lit: 1 }); }); for (const s of [-1, 1]) { m.banner(0.26, 0.9, s * 0.82, 0.75, 0.7); m.cyl(0.02, 0.03, 0.75, s * 1.35, 0, 1.45, BLACK, { n: 7 }).ball(0.065, s * 1.35, 0.8, 1.45, '#ffe3a6', { t: 2, e: 1.3 }); } steps(m, 0.9, 3, 0, 1.24, 0.18, p.stone, 0.1); m.flag(0, 4.55, 0.6, 0.55, 0.9);
    }
  },
  house(m, a, p, lv) {
    if (a === 1) { hut(m, 1, -0.12, -0.14, 1.3, 1.3, 1.02); m.cyl(0.035, 0.045, 0.62, 0.68, 0, 0.62, p.trim, { n: 6 }).box(0.24, 0.26, 0.02, 0.68, 0.32, 0.66, TEAM, { t: 1, b: 0 }); logs(m, 0.7, -0.45, 2, 0.06, 0.42, 0.3); pot(m, 0.42, 0.78, 0.9); }
    else if (a === 2) { hut(m, 2, -0.12, -0.06, 1.3, 1.25, 0.72); hut(m, 2, 0.4, -0.32, 0.72, 0.72, 1.22, { ladder: 0 }); awning(m, -0.42, 0.58, 0.68, 0.52, 0.34); for (const s of [-1, 1]) m.cyl(0.014, 0.016, 0.52, -0.42 + s * 0.23, 0, 0.83, p.trim, { n: 5 }); pot(m, 0.3, 0.75); pot(m, 0.52, 0.72, 0.75); pot(m, 0.8, 0.45, 1.1); }
    else { hut(m, a, 0, -0.12, a === 6 ? 1.45 : 1.3, a === 6 ? 1.35 : 1.25, a === 6 ? 1.15 : a === 3 ? 0.82 : 0.98); if (a === 3) awning(m, 0, 0.58, 0.64, 0.5, 0.26); else if (a === 4) m.banner(0.18, 0.36, -0.42, 0.55, 0.55); else if (a === 5) m.box(0.62, 0.035, 0.03, 0, 0.485, 0.735, TEAM, { t: 1 }); else awning(m, 0.2, 0.42, 0.68, 0.42, 0.24); barrel(m, 0.68, 0.68); }
    if (lv) { m.bush(0.2, -0.78, 0, 0.76, LEAF).bush(0.16, 0.8, 0, -0.78, '#6d8c3a'); fence(m, -0.93, 0.93, -0.32, 0.93, p.beam, [0.2]); if (a > 1) pot(m, 0.45, 0.82, 0.8); }
  },
  farm(m, a, p, lv) {
    // Sürülmüş toprak: tümsek sıralar, üstünde ekin kartları
    m.box(2.86, 0.5, 2.86, 0, -0.47, 0, '#6e5138|dirt', { b: 0.03 }); const gold = ['#c2a146', '#c9a548', '#d2ad4c'], green = '#7f9a3e', crop = [];
    for (let i = 0; i < 8; i++) { const x = -1.24 + i * 0.355, z0 = i < 4 ? 0.02 : -1.3, L = 1.3 - z0; m.lathe([[0.02, 0], [0.11, 0.02], [0.115, L - 0.02], [0.02, L]], x, 0.0, z0, '#5f4530|dirt', { r: [PI / 2, 0, 0], s: [1, 1, 0.6], n: 8 }); }
    const rows = [[], []]; for (let i = 0; i < 8; i++) { const x = -1.24 + i * 0.355, z0 = i < 4 ? 0.1 : -1.22, n = Math.round((1.32 - z0) / (m.q < 0.7 ? 0.3 : 0.15)); for (let k = 0; k < n; k++) { const h = (a < 2 ? 0.28 : 0.36) * (0.85 + m.rand() * 0.3); rows[i % 4 === 1 ? 1 : 0].push({ p: [x + (m.rand() - 0.5) * 0.14, 0.03 + h * 0.46, z0 + ((k + 0.5) / n) * (1.32 - z0)], w: 0.27, h: h * 1.1, yaw: m.rand() * 6.28, pitch: 0.25 + m.rand() * 0.45 }); } }
    m.leaves(rows[0], 3, gold[Math.min(2, a >> 1)], 0, -4, 0).leaves(rows[1], 3, green, 0, -4, 0);
    if (a < 6) hut(m, a, -0.75, -0.78, 0.98, 0.98, 0.66, { chim: 0 }); else { m.box(1.1, 0.72, 1.0, -0.75, 0, -0.8, '#8f3a2c|wood').gable(1.26, 0.5, 1.14, -0.75, 0.72, -0.8, p.roof, { wall: '#8f3a2c|wood' }); m.at(-0.75, 0, -0.3, 1, (q) => { q.box(0.52, 0.5, 0.02, 0, 0, 0, '#d8d2c2|wood', { b: 0 }); for (const s of [-1, 1]) q.box(0.03, 0.68, 0.02, 0, -0.08, 0.012, '#8f3a2c|wood', { r: [0, 0, s * 0.8], b: 0 }); }); m.cyl(0.26, 0.26, 1.3, 0.08, 0, -1.02, '#b4b9b8|sheet').dome(0.27, 0.08, 1.3, -1.02, '#8f979b|sheet'); }
    if (a >= 4 && a < 6) { m.lathe([[0.36, -0.4], [0.35, 0.1], [0.25, 1.3], [0.27, 1.32]], 0.12, 0, -0.95, a === 4 ? p.stone : p.wall).lathe([[0.31, 0], [0.3, 0.03], [0.01, 0.4]], 0.12, 1.32, -0.95, p.roof); for (let i = 0; i < 4; i++) { const r = (i * PI) / 2 + 0.3, P = { r: [r, 0, 0], part: [6, 0.5, 1.25, -0.95], b: 0 }; m.box(0.03, 0.88, 0.035, 0.5, 1.25, -0.95, p.beam, P).add(boxAt(0.012, 0.72, 0.19, 0.12, 0.12), LINEN, 0.5, 1.25, -0.95, P); } m.cyl(0.03, 0.03, 0.26, 0.24, 1.25, -0.95, p.beam, { r: [0, 0, -PI / 2], n: 7 }); }
    fence(m, -1.42, 1.42, 1.42, 1.42, p.beam); fence(m, 1.42, 1.42, 1.42, -1.42, p.beam); fence(m, -1.42, 1.42, -1.42, -0.1, p.beam); m.cyl(0.024, 0.03, 0.8, -1.42, 0, 1.42, p.beam, { n: 6 }).box(0.26, 0.22, 0.02, -1.28, 0.54, 1.42, TEAM, { t: 1, b: 0 });
    if (lv) { for (let i = 0; i < 3; i++) m.cyl(0.15, 0.15, 0.26, -0.32 + (i % 2) * 0.0, 0.14 + (i === 2 ? 0.24 : 0), -0.5 + (i === 2 ? 0.15 : i * 0.3), HAY, { r: [0, 0, PI / 2], n: 12 }); dummy(m, 0.72, 0.1, p); }
  },
  lumber(m, a, p, lv) {
    if (a < 6) hut(m, a, -0.36, -0.38, 1.05, 1.0, 0.78); else { mass(m, 1.3, 0.85, 1.05, -0.25, -0.42, p.wall).gable(1.46, 0.42, 1.2, -0.25, 0.85, -0.42, p.metal, { wall: p.wall }); sides(m, 1.3, 1.05, -0.25, -0.42, (q, l, i) => { if (i === 0) door(q, 0.1, 0.44, 0.56, p, { f: p.trim }); else win(q, 0, 0.4, 0.3, 0.26, { f: p.trim }); }); stack(m, 0.76, -0.74, 0.1, 1.75, 1.2); }
    logs(m, 0.64, -0.06, 3, 0.1, 0.92); m.cyl(0.16, 0.19, 0.22, -0.42, 0, 0.7, '#8b6844|log').cyl(0.15, 0.15, 0.008, -0.42, 0.22, 0.7, '#c79c67|wood').limb([-0.38, 0.27, 0.7], [-0.14, 0.58, 0.7], 0.013, 0.015, p.beam, { n: 5 }).box(0.13, 0.03, 0.09, -0.41, 0.235, 0.7, p.metal, { r: [0, 0, 0.75], b: 0 });
    for (let i = 0; i < 6; i++) m.limb([-0.8 + (i % 3) * 0.09, 0.03 + (i > 2 ? 0.06 : 0), 0.5], [-0.8 + (i % 3) * 0.09, 0.03 + (i > 2 ? 0.06 : 0), 0.82], 0.032, 0.032, '#a2794d|log', { n: 5 });
    if (a >= 4) m.cyl(0.24, 0.24, 0.012, 0.2, 0.34, 0.66, '#a9aeb1|metal', { r: [0, 0, PI / 2], n: 26, part: [6, 0.2, 0.34, 0.66] }).box(0.36, 0.045, 0.62, 0.2, 0.3, 0.66, p.beam).box(0.05, 0.3, 0.05, 0.06, 0, 0.4, p.beam).box(0.05, 0.3, 0.05, 0.34, 0, 0.4, p.beam).box(0.05, 0.3, 0.05, 0.06, 0, 0.92, p.beam).box(0.05, 0.3, 0.05, 0.34, 0, 0.92, p.beam);
    m.flag(-0.92, 0, 0.9, 0.85, 0.7); if (lv) planks(m, 0.66, 0.78, 5, 0.6);
  },
  quarry(m, a, p, lv) {
    m.rock(0.5, -0.42, 0.0, -0.52, '#a39d92', { s: [1.2, 0.85, 1] }).rock(0.34, -0.82, 0, -0.05, '#aca69b').rock(0.3, 0.12, -0.04, -0.75, '#98928a'); for (let i = 0; i < 5; i++) m.box(0.32, 0.23, 0.27, 0.42 + (i % 2) * 0.35 - (i === 4 ? -0.15 : 0), i === 4 ? 0.23 : 0, -0.62 + (i >> 1) * 0.31 - (i === 4 ? 0.5 : 0), i % 2 ? '#c2bbac|block' : '#b3ac9e|block', { r: [0, m.rand() * 0.16 - 0.08, 0], b: 0.02 });
    for (let i = 0; i < 12; i++) m.rock(0.04 + m.rand() * 0.05, -0.55 + m.rand() * 0.8, 0.01, -0.02 + m.rand() * 0.5, '#aaa498');
    // Vinç
    m.limb([-0.28, 0, 0.32], [-0.28, 1.3, 0.12], 0.04, 0.034, p.beam).limb([-0.52, 0, -0.1], [-0.28, 1.05, 0.14], 0.026, 0.024, p.beam, { n: 6 }).limb([-0.28, 1.27, 0.22], [-0.1, 1.42, -0.62], 0.034, 0.024, p.beam).cyl(0.008, 0.008, 0.72, -0.1, 0.68, -0.6, '#c9bb95|cloth', { n: 4 }).box(0.22, 0.17, 0.2, -0.1, 0.52, -0.6, '#bdb6a8|block', { b: 0.02 }).wheel(0.17, 0.05, -0.36, 0.5, 0.26, p.beam, p.metal);
    if (a < 6) hut(m, a, 0.52, 0.52, 0.72, 0.7, 0.52, { chim: 0, ladder: 0 }); else { mass(m, 0.8, 0.62, 0.62, 0.5, 0.52, p.wall).gable(0.94, 0.26, 0.76, 0.5, 0.62, 0.52, p.metal, { wall: p.wall }); m.at(0.5, 0, 0.83, 1, (q) => { door(q, -0.12, 0.2, 0.4, p, { f: p.trim }); win(q, 0.2, 0.26, 0.14, 0.18, { f: p.trim }); }); stack(m, 0.84, 0.16, 0.075, 1.25, 0.9); }
    m.flag(-0.9, 0, 0.88, 0.85, 0.7); if (lv) for (const [x, y] of [[-0.66, 0], [-0.36, 0], [-0.5, 0.2]]) m.box(0.28, 0.2, 0.24, x, y, 0.74, '#c8c1b2|block', { b: 0.015 });
  },
  mine(m, a, p, lv) {
    m.rock(0.8, 0, -0.05, -0.42, '#75695f', { s: [1.18, 1.05, 0.85], r: [0.4, 0.3, 0] }).rock(0.46, -0.62, -0.02, -0.08, '#7f7267').rock(0.44, 0.66, -0.02, -0.14, '#6c6058').rock(0.34, 0.25, 0.5, -0.5, '#7a6d62');
    for (let i = 0; i < 7; i++) m.rock(0.06 + m.rand() * 0.04, -0.7 + m.rand() * 1.4, 0.35 + m.rand() * 0.35, -0.05 + m.rand() * 0.1, '#a9602c');
    m.box(0.56, 0.62, 0.5, 0, 0, 0.02, '#0e0b09', { b: 0 }).box(0.72, 0.72, 0.1, 0, 0, 0.18, '#4b413a|rock', { b: 0.03 }).box(0.5, 0.6, 0.12, 0, 0, 0.185, '#0b0908', { b: 0 }); for (const z of [0.3, 0.02]) { for (const s of [-1, 1]) m.limb([s * 0.33, -0.1, z], [s * 0.27, 0.68, z], 0.045, 0.04, p.beam); m.limb([-0.42, 0.7, z], [0.42, 0.7, z], 0.048, 0.045, p.beam); }
    for (const s of [-1, 1]) m.box(0.022, 0.03, 0.85, s * 0.12, 0.025, 0.62, IRON, { b: 0 }); for (let i = 0; i < 5; i++) m.box(0.38, 0.03, 0.06, 0, 0, 0.3 + i * 0.16, p.beam, { b: 0 });
    m.box(0.34, 0.2, 0.36, 0, 0.12, 0.72, a > 2 ? '#5c5f60|sheet' : p.door, { b: 0.02 }); for (const s of [-1, 1]) for (const z of [0.62, 0.82]) m.wheel(0.06, 0.03, s * 0.14, 0.08, z, IRON, BLACK, 1); for (let i = 0; i < 7; i++) m.rock(0.075, -0.09 + (i % 3) * 0.09, 0.33, 0.6 + (i % 4) * 0.08, i % 2 ? '#a9602c' : '#6f625a');
    if (a >= 4) { for (const s of [-1, 1]) m.limb([0.45 + s * 0.24, 0.2, -0.75], [0.45 + s * 0.05, 1.55, -0.6], 0.036, 0.03, p.beam).limb([0.45 + s * 0.24, 0.2, -0.3], [0.45 + s * 0.05, 1.55, -0.5], 0.036, 0.03, p.beam); m.ring(0.21, 0.02, 0.45, 1.6, -0.55, IRON, { r: [0, PI / 2, 0], part: [6, 0.45, 1.6, -0.55] }); for (let i = 0; i < 3; i++) m.box(0.015, 0.4, 0.02, 0.45, 1.4, -0.55, IRON, { b: 0 }); m.cyl(0.006, 0.006, 1.2, 0.45, 0.4, -0.34, BLACK, { n: 4 }); }
    if (a === 6) stack(m, -0.72, -0.72, 0.1, 1.6, 1.2); m.flag(-0.9, 0, 0.85, 0.85, 0.7); if (lv) { crate(m, 0.78, 0.66); crate(m, 0.76, 0.4, 0.2); m.limb([0.62, 0.02, 0.86], [0.68, 0.5, 0.62], 0.012, 0.012, p.beam, { n: 5 }).limb([0.55, 0.46, 0.63], [0.82, 0.5, 0.62], 0.014, 0.008, IRON, { n: 5 }); }
  },
  market(m, a, p, lv) {
    const fruit = ['#b3362a', '#d39a35', '#6f8f35', '#b8642a'], stall = (x, z, c, k = 0) => {
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.cyl(0.018, 0.022, j < 0 ? 0.76 : 0.6, x + i * 0.4, 0, z + j * 0.27, p.beam, { n: 6 });
      m.box(0.92, 0.02, 0.72, x, 0.68, z, c, { r: [0.27, 0, 0], b: 0, t: c === TEAM ? 1 : 0 }).box(0.92, 0.09, 0.012, x, 0.51, z + 0.345, c, { b: 0, t: c === TEAM ? 1 : 0 }); for (let i = 0; i < 4; i++) m.box(0.11, 0.004, 0.72, x - 0.34 + i * 0.23, 0.697, z, '#e4dbc4|cloth', { r: [0.27, 0, 0], b: 0 });
      m.box(0.78, 0.26, 0.36, x, 0, z + 0.05, '#8f6c45|wood'); for (let i = 0; i < 4; i++) { m.box(0.17, 0.07, 0.3, x - 0.28 + i * 0.187, 0.26, z + 0.05, '#a98455|wood', { b: 0 }); if (m.q >= 0.7) for (let j = 0; j < 5; j++) m.ball(0.036, x - 0.32 + i * 0.187 + (j % 2) * 0.08, 0.34, z - 0.06 + j * 0.055, fruit[(i + k) % 4] + '|skin'); }
    };
    if (a < 5) { hut(m, a, 0, -0.78, 1.7, 1.05, 0.98); stall(-0.9, 0.42, TEAM); stall(0.25, 0.92, '#c9b48a|cloth', 1); stall(1.0, 0.12, TEAM, 2); sack(m, -0.6, 0, 1.15); sack(m, -0.42, 0, 1.22); pot(m, -1.25, 1.1, 1.2); pot(m, 1.25, 0.95, 1.1); }
    else if (a === 5) {
      mass(m, 2.6, 0.82, 1.55, 0, -0.58, p.stone, { b: 0.01 }).box(2.72, 0.07, 1.67, 0, 0.82, -0.58, p.cut); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { m.cyl(0.36, 0.37, 0.1, -0.85 + i * 0.85, 0.88, -0.96 + j * 0.76, p.cut); dome(m, 0.36, -0.85 + i * 0.85, 1.0, -0.96 + j * 0.76, p.dome, { rim: p.cut, fin: j }); }
      sides(m, 2.6, 1.55, 0, -0.58, (q, l, i) => { const n = Math.round(l / 0.58); for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (l / n); if (i === 0) q.box(0.36, 0.44, 0.03, x, -0.05, 0, p.dark, { b: 0 }).cyl(0.18, 0.18, 0.03, x, 0.39, -0.015, p.dark, { r: [PI / 2, 0, 0], n: 14 }).ring(0.2, 0.028, x, 0.39, 0.015, k % 2 ? '#a8533e|block' : p.cut, { arc: PI, n: 10 }); else win(q, x, 0.42, 0.14, 0.18, { arch: 1, f: p.cut }); } }); stall(-0.75, 0.92, TEAM); stall(0.5, 0.92, '#c9b48a|cloth', 1); m.box(0.5, 0.015, 0.62, 1.2, 0.01, 0.85, '#8c3a2b|cloth', { b: 0, r: [0, 0.2, 0] }); pot(m, 1.2, 0.8);
    } else {
      mass(m, 2.6, 1.08, 1.7, 0, -0.5, p.wall, { b: 0.01 }).box(2.74, 0.1, 1.84, 0, 1.06, -0.5, p.trim).box(2.5, 0.03, 1.6, 0, 1.15, -0.5, '#5d5c58|dirt', { b: 0 }); sides(m, 2.6, 1.7, 0, -0.5, (q, l, i) => { if (i === 0) { q.box(2.3, 0.62, 0.02, 0, 0.12, 0, GLASS, { b: 0 }); for (let k = 0; k < 7; k++) q.box(0.035, 0.66, 0.05, -1.17 + k * 0.39, 0.1, 0.01, '#2f4a3e|paint', { b: 0 }); q.box(2.44, 0.1, 0.06, 0, 0, 0.01, '#2f4a3e|paint').box(2.44, 0.17, 0.07, 0, 0.76, 0.01, '#2f4a3e|paint').box(1.2, 0.07, 0.01, 0, 0.81, 0.05, '#d9b766|metal', { b: 0 }); } else { const n = Math.round(l / 0.42); for (let k = 0; k < n; k++) win(q, (k - (n - 1) / 2) * (l / n), 0.4, 0.18, 0.36, { f: p.trim, sill: p.trim }); } });
      for (let i = 0; i < 8; i++) m.box(0.3, 0.018, 0.46, -1.05 + i * 0.3, 0.7, 0.55, i % 2 ? '#e4dbc4|cloth' : TEAM, { t: i % 2 ? 0 : 1, r: [0.42, 0, 0], b: 0 }); for (let i = 0; i < 4; i++) { crate(m, -1.1 + i * 0.32, 1.02, 0.22); for (let j = 0; j < 4; j++) m.ball(0.04, -1.15 + i * 0.32 + (j % 2) * 0.09, 0.24, 0.98 + (j >> 1) * 0.09, fruit[i] + '|skin'); } m.cyl(0.02, 0.03, 0.8, 1.2, 0, 1.1, BLACK, { n: 7 }).ball(0.065, 1.2, 0.85, 1.1, '#ffe3a6', { t: 2, e: 1.3 });
    }
    if (lv) { barrel(m, -1.3, 1.32); barrel(m, -1.08, 1.36); crate(m, 1.3, 1.34); m.flag(1.32, 0, -1.3, 1.7); }
  },
  bank(m, a, p, lv) {
    const st = a === 5 ? p.cut : '#c9c3b4|ashlar', w = '#e2dccd|block'; mass(m, 2.85, 0.12, 2.75, 0, 0, p.stone).box(2.6, 0.24, 2.5, 0, 0, 0, st).box(2.35, 0.36, 2.25, 0, 0, 0, st).box(2.05, 1.32, 1.6, 0, 0.36, -0.28, st, { b: 0.01 });
    for (let i = 0; i < 6; i++) column(m, -1.0 + i * 0.4, 0.36, 0.9, 1.26, 0.08, w); m.box(2.3, 0.17, 2.12, 0, 1.62, -0.03, w).box(2.42, 0.07, 2.24, 0, 1.79, -0.03, w).gable(2.44, 0.52, 2.2, 0, 1.86, -0.03, a === 5 ? p.dome : p.roof, { wall: w }).cyl(0.17, 0.17, 0.04, 0, 2.05, 1.0, '#d9b04a|metal', { n: 22, r: [PI / 2, 0, 0] });
    sides(m, 2.05, 1.6, 0, -0.28, (q, l, i) => { if (i === 0) { door(q, 0, 0.42, 0.82, p, { y: 0.36, c: '#a37a3a|metal', f: w }); for (const s of [-1, 1]) { win(q, s * 0.72, 0.7, 0.2, 0.55, { f: w }); q.banner(0.16, 0.7, s * 0.42, 0.72, 0.03); } } else { const n = Math.round(l / 0.5); for (let k = 0; k < n; k++) win(q, (k - (n - 1) / 2) * (l / n), 0.7, 0.18, 0.55, { f: w }); } }); steps(m, 1.3, 3, 0, 1.12, 0.32, st, 0.1); for (const s of [-1, 1]) m.rock(0.17, s * 1.12, 0.46, 1.08, '#cfc8b8|block', { s: [0.8, 1, 1.2] }).box(0.32, 0.4, 0.4, s * 1.12, 0, 1.12, st);
    if (lv) dome(m, 0.5, 0, 2.18, -0.4, '#c9a042|metal', { rim: w });
  },
  barracks(m, a, p, lv) {
    if (a === 1) { hut(m, 1, -0.45, -0.45, 1.75, 1.75, 1.3); for (let i = 0; i < 10; i++) for (const k of [0, 1]) m.limb([k ? -1.38 : -1.36 + i * 0.3, -0.2, k ? -1.36 + i * 0.27 : -1.4], [k ? -1.38 : -1.36 + i * 0.3, 0.62 + m.rand() * 0.12, k ? -1.36 + i * 0.27 : -1.4], 0.055, 0.02, p.trim, { n: 6 }); m.banner(0.34, 0.42, -0.45, 0.46, 0.52); }
    else if (a < 6) { hut(m, a, 0, -0.78, 2.45, 1.1, 0.98); hut(m, a, -0.95, 0.48, 0.82, 0.95, 0.76, { chim: 0, ladder: 0 }); for (const s of [0.12, 0.95]) m.banner(0.2, 0.42, s, 0.42, a === 5 ? -0.12 : -0.17); }
    else {
      mass(m, 2.65, 0.9, 1.1, 0, -0.78, p.wall, { b: 0.01 }).gable(1.3, 0.45, 2.85, 0, 0.9, -0.78, p.roof, { x: 1, wall: p.wall }); sides(m, 2.65, 1.1, 0, -0.78, (q, l, i) => { const n = Math.round(l / 0.4); for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (l / n); if (i === 0 && k === 3) door(q, x, 0.26, 0.55, p, { f: p.trim }); else win(q, x, 0.36, 0.17, 0.34, { f: p.trim, sill: p.trim, lit: k === 1 }); } }); m.box(1.0, 0.1, 0.03, 0, 0.78, -0.21, TEAM, { t: 1 });
      for (let i = 0; i < 2; i++) { const x = -0.92 + i * 1.02; m.add(half(0.42, 0.98, m), '#7c8472|sheet', x, 0, 0.62).cyl(0.4, 0.4, 0.02, x, 0, 0.62 + 0.47, '#666d5e|sheet', { r: [PI / 2, 0, 0], n: 20 }).cyl(0.4, 0.4, 0.02, x, 0, 0.62 - 0.49, '#666d5e|sheet', { r: [PI / 2, 0, 0], n: 20 }); m.at(x, 0, 1.115, 1, (q) => door(q, 0, 0.22, 0.32, p, { c: '#4c5245|paint', f: OLIVE })); } sandbags(m, 0.95, 1.05, 0.34, -1.4, 1.4, 2);
    }
    if (a < 6) { dummy(m, 0.32, 0.72, p); dummy(m, 0.92, 0.72, p); m.limb([0.15, 0.36, 1.22], [0.95, 0.36, 1.22], 0.02, 0.02, p.beam, { n: 6 }); for (const x of [0.18, 0.92]) m.cyl(0.025, 0.03, 0.42, x, 0, 1.22, p.beam, { n: 6 }); for (let i = 0; i < 5; i++) m.limb([0.26 + i * 0.14, 0, 1.32], [0.26 + i * 0.14, 0.78, 1.17], 0.01, 0.01, p.beam, { n: 4 }).cone(0.022, 0.1, 0.26 + i * 0.14, 0.78, 1.17, p.metal, { n: 4 }); }
    m.flag(1.3, 0, 1.28, 1.75, 1.2); if (lv) { m.flag(-1.33, 0, 1.3, 1.45); if (a < 6) for (let i = 0; i < 3; i++) m.ball(0.15, -0.35 + i * 0.0, 0.2, 1.2 - i * 0.07, i ? p.door : TEAM, { t: i ? 0 : 1, s: [1, 1.25, 0.2], r: [-0.2, 0, 0] }); }
  },
  range(m, a, p, lv) {
    hut(m, a, -0.78, -0.82, 1.15, 1.05, 0.82, { ladder: 0 }); target(m, 0.32, -1.05, p); target(m, 1.02, -1.08, p); if (lv) target(m, 1.08, -0.3, p);
    fence(m, -0.15, 0.92, 1.35, 0.92, p.beam, [0.34]); m.limb([0.5, 0.36, 0.98], [0.56, 0.9, 0.84], 0.012, 0.012, p.beam, { n: 5 }); if (a < 5) for (const x of [0.25, 1.0]) { m.cyl(0.055, 0.045, 0.32, x, 0, 1.08, '#7a5233|leather', { n: 9 }); for (let i = 0; i < 6; i++) m.limb([x + Math.cos(i) * 0.03, 0.2, 1.08 + Math.sin(i) * 0.03], [x + Math.cos(i) * 0.045, 0.45, 1.08 + Math.sin(i) * 0.045], 0.005, 0.006, '#d6c79e|wood', { n: 3 }); }
    else { sandbags(m, 0.6, 0.55, 0.7, -0.9, 0.9, 2); crate(m, -0.95, 0.62, 0.3, 0, OLIVE); crate(m, -0.62, 0.7, 0.24, 0, OLIVE); for (let i = 0; i < 4; i++) m.limb([-0.95 + i * 0.1, 0, 1.12], [-0.95 + i * 0.1, 0.62, 1.02], 0.014, 0.01, BLACK, { n: 5 }); } for (const [x, z] of [[1.38, -0.8], [1.38, 0.1]]) m.cyl(0.02, 0.026, 0.55, x, 0, z, p.beam, { n: 5 }).box(0.02, 0.16, 0.24, x, 0.38, z + 0.12, TEAM, { t: 1, b: 0 }); for (let i = 0; i < 2; i++) m.cyl(0.18, 0.18, 0.3, -0.2 + i * 0.0, 0.18, -1.2 + i * 0.42, HAY, { r: [0, 0, PI / 2], n: 14 }); m.flag(-1.34, 0, 1.3, 1.45);
  },
  stable(m, a, p, lv) {
    if (a < 6) {
      const wl = a === 2 ? p.wall : a === 3 ? p.wall : p.stone; mass(m, 2.6, 0.74, 0.95, 0, -0.88, wl, { b: 0.02 }).gable(1.3, 0.55, 2.85, 0, 0.74, -0.82, a === 2 ? '#9f8658|thatch' : p.roof, { x: 1, wall: a > 3 ? p.beam : wl, trim: p.trim }); m.at(0, 0, -0.4, 1, (q) => { for (let i = 0; i < 4; i++) { const x = -0.96 + i * 0.64; q.box(0.44, 0.58, 0.02, x, -0.05, 0, p.dark, { b: 0 }).box(0.42, 0.28, 0.035, x, 0, 0.02, p.door, { b: 0 }); for (const s of [-1, 1]) q.box(0.05, 0.62, 0.07, x + s * 0.24, -0.05, 0.01, p.beam); q.box(0.54, 0.06, 0.08, x, 0.55, 0.01, p.beam); } });
      fence(m, -1.38, 1.38, 1.38, 1.38, p.beam); fence(m, -1.38, 1.38, -1.38, -0.4, p.beam); fence(m, 1.38, 1.38, 1.38, -0.4, p.beam);
      m.at(-0.4, 0, 0.55, 0.92, (q) => horseBody(q, '#7d4f2e'), 1.2); m.at(0.7, 0, 0.85, 0.88, (q) => horseBody(q, '#3f2b1f'), -2.2); for (let i = 0; i < 5; i++) m.ball(0.17, 1.05 + (i % 2) * 0.1, 0.05 + (i >> 1) * 0.07, -0.08 + (i % 3) * 0.1, HAY, { s: [1, 0.6, 1] }); m.box(0.62, 0.16, 0.22, -1.0, 0, 1.12, p.door).box(0.54, 0.02, 0.15, -1.0, 0.13, 1.12, '#38535c|glass', { b: 0 }); m.banner(0.26, 0.24, 0, 0.62, -0.32);
    } else {
      mass(m, 2.7, 0.95, 1.55, 0, -0.56, p.wall, { b: 0.01 }).gable(1.75, 0.46, 2.9, 0, 0.95, -0.56, p.metal, { x: 1, wall: p.wall }); m.at(0, 0, 0.215, 1, (q) => { for (let i = 0; i < 3; i++) { const x = -0.87 + i * 0.87; for (let k = 0; k < 7; k++) q.box(0.66, 0.1, 0.025, x, k * 0.105, 0, i === 1 ? TEAM : '#4d5459|sheet', { b: 0.008, t: i === 1 ? 1 : 0 }); q.box(0.78, 0.08, 0.06, x, 0.75, 0, p.trim); } }); sides(m, 2.7, 1.55, 0, -0.56, (q, l, i) => { if (i) for (const k of [-1, 0, 1]) win(q, k * l * 0.3, 0.45, 0.22, 0.28, { f: p.trim }); });
      for (let i = 0; i < 5; i++) m.cyl(0.13, 0.13, 0.34, 1.05 + (i % 2) * 0.28, i === 4 ? 0.34 : 0, 0.7 + (i >> 1) * 0.28 - (i === 4 ? 0.45 : 0), i % 2 ? '#7a3a2b|sheet' : '#4f5a4a|sheet', { n: 14 }); for (let i = 0; i < 3; i++) m.ring(0.13, 0.05, -1.15, 0.05 + i * 0.09, 0.8, '#222224|leather', { r: [PI / 2, 0, 0], n: 16 }); sandbags(m, -0.4, 0.4, 0.95, -0.5, 0.5, 2);
    }
    m.flag(1.34, 0, -0.12, 1.6); if (lv) { for (let i = 0; i < 2; i++) m.cyl(0.2, 0.2, 0.32, 0.12 + i * 0.4, 0.2, 1.12, HAY, { r: [0, 0, PI / 2], n: 14 }); }
  },
  blacksmith(m, a, p, lv) {
    hut(m, a, -0.26, -0.34, 1.18, 1.05, 0.82, { chim: 0, ladder: 0 }); const br = a === 6 ? p.wall : p.stone; m.box(0.46, 0.4 + 0.3, 0.42, 0.66, -0.3, -0.02, br).lathe([[0.3, 0], [0.13, 0.32], [0.1, 1.05], [0.13, 1.07], [0.13, 1.14], [0.08, 1.14]], 0.66, 0.4, -0.06, br, { n: 4, r: [0, PI / 4, 0] }).smoke(0.66, 1.62, -0.06, 1.2, 'soot'); m.box(0.28, 0.2, 0.05, 0.66, 0.12, 0.185, '#120d0a', { b: 0 }).ball(0.12, 0.66, 0.16, 0.18, FIRE, { t: 2, e: 2.6, s: [1, 0.5, 0.4] }).smoke(0.66, 0.26, 0.26, 0.9, 'spark');
    m.cyl(0.11, 0.13, 0.22, 0.2, 0, 0.66, '#6d5038|log').lathe([[0.03, 0], [0.05, 0.03], [0.04, 0.06]], 0.2, 0.22, 0.66, BLACK).box(0.32, 0.075, 0.12, 0.2, 0.27, 0.66, IRON).cone(0.045, 0.15, 0.36, 0.31, 0.66, IRON, { r: [0, 0, -PI / 2], n: 8 }).limb([0.12, 0.37, 0.7], [0.32, 0.37, 0.56], 0.01, 0.01, p.beam, { n: 4 }); barrel(m, -0.82, 0.6); barrel(m, 0.82, 0.62); m.ball(0.17, 0.5, 0.0, 0.82, '#1d1b1a|rock', { s: [1, 0.6, 1] }); m.flag(-0.93, 0, 0.32, 1.1, 0.8);
    if (lv) for (let i = 0; i < 4; i++) m.limb([-0.58 + i * 0.12, 0.02, 0.62], [-0.58 + i * 0.12, 0.55, 0.36], 0.014, 0.008, '#b9c0c4|metal', { n: 4, s: [1, 1, 0.4] });
  },
  siege(m, a, p, lv) {
    const wl = a === 2 ? p.wall : a === 3 ? p.wall : a === 6 ? p.wall : p.stone; mass(m, 2.45, 1.08, 1.5, 0, -0.62, wl, { b: 0.02 }).gable(1.8, 0.58, 2.75, 0, 1.08, -0.62, a === 2 ? '#9f8658|thatch' : a === 6 ? p.metal : p.roof, { x: 1, wall: a > 2 && a < 6 ? p.beam : wl, trim: a < 6 ? p.trim : undefined });
    m.at(0, 0, 0.13, 1, (q) => { q.box(1.2, 0.86, 0.03, -0.3, -0.05, 0, p.dark, { b: 0 }); for (const s of [-1, 1]) q.box(0.58, 0.84, 0.035, -0.3 + s * 0.84, 0, 0.16, a === 6 ? '#4d5459|sheet' : p.door, { b: 0, r: [0, -s * 0.9, 0] }).box(0.09, 0.95, 0.1, -0.3 + s * 0.64, -0.05, 0.02, p.beam); q.box(1.44, 0.11, 0.13, -0.3, 0.86, 0.02, p.beam).banner(0.32, 0.55, 0.92, 0.36, 0.03); }); sides(m, 2.45, 1.5, 0, -0.62, (q, l, i) => { if (i) for (const k of l > 2 ? [-1, 0, 1] : [0]) win(q, k * 0.72, 0.56, 0.2, 0.24, a < 4 ? { dark: p.dark, f: p.beam } : { f: p.beam }); });
    if (a < 5) { m.wheel(0.27, 0.07, 1.22, 0.27, 0.62).wheel(0.27, 0.07, 1.06, 0.27, 0.86); logs(m, -0.95, 0.75, 2, 0.08, 0.95, PI / 2 - 0.2); m.limb([-0.3, 0.12, 1.2], [0.75, 0.2, 1.05], 0.05, 0.035, p.beam).lathe([[0.02, 0], [0.09, 0.03], [0.12, 0.09]], 0.8, 0.12, 1.05, p.beam); for (let i = 0; i < 6; i++) m.rock(0.12, -1.15 + (i % 3) * 0.2, 0.08 + ((i / 3) | 0) * 0.16, 1.22, '#99948a'); }
    else if (a === 5) { cannon(m, 0.55, 0.1, 0.8, 1.35, null, 0.25); for (let i = 0; i < 10; i++) m.ball(0.085, -1.12 + (i < 6 ? i % 3 : (i - 6) % 2) * 0.17 + (i >= 6 ? 0.085 : 0), 0.085 + (i >= 6 ? 0.13 : 0), 1.05 + (i < 6 ? (i / 3) | 0 : (i - 6) >> 1) * 0.17, BLACK); stack(m, 1.02, -1.18, 0.14, 2.1, 1.8); m.box(0.7, 0.14, 0.3, -0.3, 0, 0.62, '#4a3d33|block').box(0.6, 0.02, 0.2, -0.3, 0.13, 0.62, FIRE, { t: 2, e: 1.8 }); }
    else { for (let i = 0; i < 3; i++) m.at(-0.2 + i * 0.42, 0.12, 0.85, 1, () => m.lathe([[0.05, 0], [0.075, 0.05], [0.075, 0.72], [0.045, 0.9], [0.01, 1.0]], 0, 0.1, -0.4, i === 1 ? TEAM : '#c9ccc6|paint', { r: [PI / 2, 0, 0], t: i === 1 ? 1 : 0 }).box(0.26, 0.05, 0.05, 0, 0, -0.2, p.beam).box(0.26, 0.05, 0.05, 0, 0, 0.25, p.beam)); for (let i = 0; i < 4; i++) m.limb([1.08 + (i % 2) * 0.22, 0, -0.0 + (i >> 1) * 0.22 + 0.42], [1.19, 1.95, 0.53], 0.014, 0.01, IRON, { n: 4 }); m.lathe([[0.02, 0], [0.16, 0.05], [0.22, 0.12]], 1.19, 1.9, 0.53, '#b8bdbb|sheet', { r: [0.9, 0.3, 0] }); sandbags(m, -0.75, 0.75, 0.55, -1.2, 0.2, 2); }
    m.flag(-1.33, 0, 1.3, 1.6); if (lv) { crate(m, 1.25, 1.28); crate(m, 1.22, 1.02, 0.2); barrel(m, 0.98, 1.34); }
  },
  factory(m, a, p, lv) {
    mass(m, 3.35, 1.2, 2.3, 0, -0.6, p.wall, { b: 0.01 }).box(3.42, 0.09, 2.37, 0, 1.18, -0.6, p.trim); for (let i = 0; i < 4; i++) { const x = -1.25 + i * 0.833, t = Math.atan2(0.55, 0.42); m.box(0.84, 0.05, 2.32, x + 0.16, 1.44, -0.6, p.metal, { r: [0, 0, 0.72 - 0.2], b: 0 }).box(0.04, 0.6, 2.32, x - 0.34, 1.24, -0.6, p.trim, { b: 0 }).box(0.03, 0.44, 2.2, x - 0.365, 1.32, -0.6, GLASS, { b: 0 }); if (m.q >= 0.7) for (let k = 0; k < 7; k++) m.box(0.05, 0.48, 0.03, x - 0.365, 1.3, -1.6 + k * 0.33, p.trim, { b: 0 }); const v = [-0.36, 0, 0, 0.45, 0, 0, -0.36, 0.62, 0]; for (const s of [-1, 1]) m.add(tri(v, s), p.wall, x + 0.02, 1.25, -0.6 + s * 1.155); }
    sides(m, 3.35, 2.3, 0, -0.6, (q, l, i) => { const n = Math.round(l / 0.55); for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (l / n); if (i || x < 0.1) { win(q, x, 0.36, 0.34, 0.52, { f: '#3f4649|paint', sill: p.trim, arch: 1, lit: (k + i) % 3 === 1 }); } q.box(0.1, 1.18, 0.06, x + l / n / 2, 0, 0.01, p.wall, { b: 0.01 }); } }); for (const x of [-1.32, -0.72]) stack(m, x, -1.72, 0.17, 3.1, 2.2);
    m.at(0.8, 0, 0.555, 1, (q) => { q.box(1.1, 0.85, 0.03, 0, -0.05, 0.01, '#1c1f21', { b: 0 }); for (let k = 0; k < 3; k++) q.box(1.1, 0.1, 0.03, 0, 0.6 + k * 0.095, 0.03, '#59615f|sheet', { b: 0.008 }); q.box(1.3, 0.1, 0.1, 0, 0.88, 0.02, TEAM, { t: 1 }); for (const s of [-1, 1]) q.box(0.1, 0.92, 0.1, s * 0.6, -0.04, 0.02, p.trim); });
    m.at(0.8, 0, 1.28, 0.74, (q) => UNIT_TANK(q)); for (let i = 0; i < 4; i++) crate(m, -1.6 + (i % 3) * 0.31, 1.25 + ((i / 3) | 0) * 0.3, 0.27, 0, OLIVE); for (let i = 0; i < 3; i++) m.cyl(0.05, 0.05, 1.0, -0.62, 0.05 + (i === 2 ? 0.09 : 0), 1.2 + (i % 2) * 0.11 + (i === 2 ? 0.055 : 0), IRON, { r: [0, 0, PI / 2 + 0.0001], n: 9 }); m.flag(1.78, 0, 1.75, 1.9, 1.2); if (lv) { stack(m, -0.12, -1.72, 0.17, 2.7, 1.6); m.cyl(0.32, 0.32, 0.85, -1.4, 0, 0.98, '#8b9294|sheet').dome(0.32, -1.4, 0.85, 0.98, '#8b9294|sheet'); }
  },
  wall(m, a, p) {
    if (a === 1) for (let i = 0; i < 9; i++) { const x = -0.34 + (i % 3) * 0.34, z = -0.34 + ((i / 3) | 0) * 0.34, h = 0.95 + m.rand() * 0.16; m.lathe([[0.155, -DEEP], [0.15, h - 0.2], [0.02, h + 0.06]], x, 0, z, p.trim, { n: 9 }); }
    else if (a === 2) { mass(m, 1.02, 0.95, 1.02, 0, 0, p.wall, { b: 0.05 }).box(1.05, 0.08, 1.05, 0, 0.6, 0, p.trim); for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) m.box(0.3, 0.22, 0.3, x * 0.33, 0.93, z * 0.33, p.wall, { b: 0.05 }); }
    else if (a < 6) { const c = a === 3 ? p.stone : a === 4 ? p.stone : p.cut; mass(m, 1.08, 0.2, 1.08, 0, 0, c).box(0.99, 1.12, 0.99, 0, 0, 0, c, { b: 0.012 }).box(1.06, 0.08, 1.06, 0, 1.06, 0, p.cut); for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) m.box(0.29, 0.25, 0.29, x * 0.36, 1.13, z * 0.36, c); if (m.q >= 0.7) sides(m, 0.99, 0.99, 0, 0, (q) => q.box(0.04, 0.24, 0.02, 0, 0.55, 0.0, '#14110f', { b: 0 })); }
    else { mass(m, 1.02, 1.1, 1.02, 0, 0, CON, { b: 0.012 }).box(1.07, 0.1, 1.07, 0, 1.1, 0, '#8c8e88|concrete'); for (const s of [-1, 1]) for (const k of [-1, 1]) m.limb([s * 0.4, 1.18, k * 0.4], [s * 0.4, 1.42, k * 0.4], 0.014, 0.012, IRON, { n: 4 }); for (const y of [1.29, 1.39]) for (const s of [-1, 1]) m.limb([-0.5, y, s * 0.4], [0.5, y, s * 0.4], 0.006, 0.006, IRON, { n: 3 }).limb([s * 0.4, y, -0.5], [s * 0.4, y, 0.5], 0.006, 0.006, IRON, { n: 3 }); }
  },
  gate(m, a, p) {
    const c = a === 1 ? p.trim : a === 2 ? p.wall : a === 6 ? CON : p.stone; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) a === 1 ? m.lathe([[0.13, -DEEP], [0.12, 1.55], [0.03, 1.72]], x * 0.38, 0, z * 0.38, c, { n: 9 }) : mass(m, 0.25, 1.5, 0.25, x * 0.38, z * 0.38, c);
    m.box(1.04, 0.24, 1.04, 0, 1.36, 0, a === 1 ? p.beam : c).box(1.08, 0.1, 1.08, 0, 1.2, 0, TEAM, { t: 1 }); if (a > 2 && a < 6) m.hip(1.16, 0.5, 1.16, 0, 1.6, 0, p.roof); else if (a !== 1) m.crenels(0.95, 0.95, 0, 1.58, 0, c, 0.13); for (const s of [-1, 1]) m.box(0.03, 0.95, 0.42, s * 0.24, 0.05, s * 0.1, p.door, { b: 0, r: [0, s * 0.18, 0] }); m.flag(0, 1.6, 0, a > 2 && a < 6 ? 1 : 0.7, 0.8);
  },
  tower(m, a, p, lv) {
    if (a === 2) {
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.limb([x * 0.72, -0.5, z * 0.72], [x * 0.52, 2.75, z * 0.52], 0.06, 0.045, p.beam); for (const y of [0.65, 1.35]) sides(m, 1.3 - y * 0.1, 1.3 - y * 0.1, 0, 0, (q, l) => q.limb([-l / 2, y, 0], [l / 2, y, 0], 0.032, 0.032, p.beam, { n: 6 }).limb([-l / 2, y - 0.6, 0], [l / 2, y, 0], 0.022, 0.022, p.beam, { n: 5 })); m.box(1.4, 0.07, 1.4, 0, 1.92, 0, p.door); sides(m, 1.34, 1.34, 0, 0, (q, l) => { for (let i = 0; i < 9; i++) q.box(0.13, 0.36 + (i % 2) * 0.03, 0.03, (i - 4) * 0.148, 1.99, 0, p.door, { b: 0 }); }); m.lathe([[1.04, 0], [1.08, 0.02], [0.52, 0.42], [0.02, 0.78]], 0, 2.72, 0, '#9f8658|thatch', { n: 4, r: [0, PI / 4, 0] }); m.at(0, 0, 0.7, 1, (q) => q.banner(0.36, 0.5, 0, 1.38, 0.02)); for (const s of [-1, 1]) m.limb([s * 0.1 - 0.35, 0, 0.95], [s * 0.1 - 0.35, 1.95, 0.72], 0.018, 0.016, p.beam, { n: 5 }); for (let i = 1; i < 11; i++) m.limb([-0.46, i * 0.18, 0.95 - i * 0.021], [-0.24, i * 0.18, 0.95 - i * 0.021], 0.012, 0.012, p.beam, { n: 4 });
    } else if (a === 3) { mass(m, 1.4, 0.25, 1.4, 0, 0, p.stone).box(1.16, 2.15, 1.16, 0, 0, 0, p.stone, { b: 0.015 }).box(1.36, 0.12, 1.36, 0, 2.08, 0, p.cut).box(1.24, 0.06, 1.24, 0, 1.18, 0, p.cut).crenels(1.26, 1.26, 0, 2.2, 0, p.cut, 0.14).hip(1.1, 0.5, 1.1, 0, 2.5, 0, p.roof); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(0.08, 0.36, 0.08, x * 0.42, 2.16, z * 0.42, p.beam); sides(m, 1.16, 1.16, 0, 0, (q, l, i) => { if (i === 0) { door(q, 0, 0.26, 0.52, p, { f: p.cut }); q.banner(0.3, 0.55, 0, 1.36, 0.02); } else for (const s of [-1, 1]) win(q, s * 0.25, 1.48, 0.1, 0.24, { arch: 1, dark: p.dark, f: p.cut }); }); }
    else if (a === 4) { tower(m, 0, 0, 0.62, 2.45, p.stone, p.roof, { cren: 1 }); m.at(0, 0, 0.62, 1, (q) => { door(q, 0, 0.24, 0.46, p, { f: p.cut }); q.banner(0.3, 0.72, 0, 1.1, 0.04); }); m.flag(0, 4.0, 0, 0.55); }
    else if (a === 5) { m.lathe([[1.0, -DEEP], [0.97, 0.05], [0.8, 1.3], [0.9, 1.4], [0.9, 1.72], [0.74, 1.72], [0.74, 1.5], [0.01, 1.5]], 0, 0, 0, p.stone, { n: 8 }).cyl(0.89, 0.92, 0.07, 0, 0.8, 0, p.cut, { n: 8 }); for (let i = 0; i < 8; i++) { const g = i * 0.785 + 0.3927; if (i) m.box(0.3, 0.17, 0.14, Math.sin(g) * 0.79, 1.7, Math.cos(g) * 0.79, p.cut, { r: [0, g, 0] }); } cannon(m, 0, 1.55, 0.36, 1.35, [5, -0.2]); for (let i = 0; i < 5; i++) m.ball(0.065, -0.42 + (i % 3) * 0.13, 1.56, -0.3 + ((i / 3) | 0) * 0.13, BLACK); m.at(0, 0, 0.86, 1, (q) => { door(q, 0, 0.26, 0.48, p, { f: p.cut }); q.banner(0.3, 0.4, 0, 0.92, 0.03); }); m.flag(-0.45, 1.5, -0.42, 1.2); }
    else { m.lathe([[1.02, -DEEP], [0.98, 0.72], [0.82, 0.8]], 0, 0, 0, CON, { n: 10 }).cyl(0.76, 0.76, 0.2, 0, 0.78, 0, '#121416', { n: 10 }).lathe([[1.0, 0], [1.02, 0.05], [0.96, 0.24], [0.01, 0.3]], 0, 0.97, 0, '#8f918b|concrete', { n: 10 }); for (let i = 0; i < 5; i++) { const g = i * 1.2566 + 0.63; m.box(0.16, 0.22, 0.16, Math.sin(g) * 0.78, 0.76, Math.cos(g) * 0.78, CON, { r: [0, g, 0] }); } m.lathe([[0.05, 0], [0.05, 0.12], [0.03, 0.15], [0.028, 0.75], [0.045, 0.77], [0.045, 0.86]], 0, 0.88, 0.45, BLACK, { r: [PI / 2, 0, 0], part: [5, -0.08] }); sandbags(m, 0, 0, 1.08, -1.25, 1.25, 2); m.cyl(0.02, 0.028, 1.35, -0.4, 1.24, -0.3, IRON, { n: 6 }); for (let i = 0; i < 3; i++) m.limb([-0.4 - 0.14 + i * 0.03, 1.8 + i * 0.25, -0.3], [-0.4 + 0.14 - i * 0.03, 1.8 + i * 0.25, -0.3], 0.007, 0.007, IRON, { n: 3 }); m.cyl(0.14, 0.12, 0.13, 0.42, 1.24, 0.1, '#4d5459|sheet').cyl(0.12, 0.12, 0.02, 0.42, 1.3, 0.17, '#ffe9b8', { r: [PI / 2, 0, 0], t: 2, e: 1.6 }); m.flag(0.35, 1.24, -0.42, 0.95); }
    if (lv) { crate(m, 0.84, 0.8, 0.22); barrel(m, -0.86, 0.82); }
  },
  hospital(m, a, p, lv) {
    const sign = (y, z) => m.at(0, y, z, 1, (q) => { q.box(0.5, 0.5, 0.03, 0, 0, 0, '#e9e4d6|plaster', { b: 0.01 }); for (const s of [-1, 1]) q.ball(0.11, s * 0.065, 0.27, 0.02, '#3f8a4d|paint', { s: [0.62, 1.25, 0.16], r: [0, 0, -s * 0.5] }); q.box(0.022, 0.22, 0.02, 0, 0.08, 0.012, '#3f8a4d|paint', { b: 0 }); });
    if (a < 6) { hut(m, a, 0, -0.7, 2.05, 1.15, 0.98); if (a === 5) { m.cyl(0.5, 0.52, 0.3, 0, 1.3, -0.7, p.cut); dome(m, 0.5, 0, 1.62, -0.7, p.dome, { rim: p.cut }); } sign(a === 4 ? 1.02 : 0.95, a === 5 ? 0.1 : -0.06); m.lathe([[0.48, -0.2], [0.48, 0.2], [0.42, 0.22], [0.42, 0.12], [0.01, 0.12]], 0, 0, 0.75, p.cut).cyl(0.41, 0.41, 0.01, 0, 0.165, 0.75, '#3b6470|glass', { n: 22 }).lathe([[0.07, 0], [0.045, 0.1], [0.045, 0.34], [0.2, 0.42], [0.21, 0.45], [0.02, 0.44]], 0, 0.1, 0.75, p.cut).smoke(0, 0.62, 0.75, 1.4, 'water'); }
    else { mass(m, 2.45, 1.6, 1.25, 0, -0.65, '#d9d5c9|plaster', { b: 0.01 }).box(2.55, 0.09, 1.35, 0, 1.58, -0.65, '#a9aaa4|concrete').box(0.9, 0.36, 0.7, 0, 1.66, -0.7, '#d9d5c9|plaster'); sides(m, 2.45, 1.25, 0, -0.65, (q, l, i) => { const n = Math.round(l / 0.36); for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * (l / n); if (i || r || Math.abs(x) > 0.3) win(q, x, 0.22 + r * 0.48, 0.19, 0.28, { f: '#eeeadf|paint', sill: '#b5b3aa|concrete', lit: (r + k + i) % 5 === 0 }); } if (i === 0) { door(q, 0, 0.44, 0.42, p, { c: GLASS, f: '#b5b3aa|concrete' }); q.box(0.75, 0.05, 0.36, 0, 0.5, 0.16, '#a9aaa4|concrete'); } }); sign(1.7, -0.33); m.box(0.5, 0.3, 0.3, 0.95, 0.1, 0.7, '#d8d4c8|paint', { b: 0.04 }).box(0.22, 0.2, 0.28, 0.6, 0.1, 0.7, '#d8d4c8|paint', { b: 0.04 }).box(0.72, 0.05, 0.31, 0.85, 0.2, 0.7, '#3f8a4d|paint'); for (const x of [0.62, 1.08]) for (const z of [0.56, 0.84]) m.cyl(0.075, 0.075, 0.04, x, 0.075, z - 0.02, '#222224|leather', { r: [PI / 2, 0, 0], n: 14 }); }
    for (const [x, z] of [[-1.12, 0.5], [1.2, 1.2], [-1.12, 1.15]]) tree(m, x, z, 1); m.bush(0.18, -0.65, 0, 1.25, '#6d8c3a').bush(0.16, 0.55, 0, 1.3, '#6d8c3a'); m.flag(1.33, 0, -1.33, 1.8); if (lv) for (let i = 0; i < 8; i++) m.bush(0.09, -0.85 + i * 0.24, 0, 1.4, ['#a8443a', '#c7a545', '#7d8f3e'][i % 3]);
  },
  castle(m, a, p, lv) {
    if (a === 4) {
      mass(m, 3.3, 1.35, 3.3, 0, 0, p.stone).box(3.0, 0.03, 3.0, 0, 1.35, 0, '#77746b|cobble', { b: 0 }).crenels(3.2, 3.2, 0, 1.34, 0, p.cut, 0.18); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tower(m, x * 1.55, z * 1.55, 0.42, 2.25, p.stone, p.roof);
      m.box(1.95, 2.85, 1.7, 0, 0, -0.45, '#979489|rubble', { b: 0.015 }).box(2.06, 0.1, 1.81, 0, 2.76, -0.45, p.cut).crenels(1.96, 1.7, 0, 2.86, -0.45, p.cut, 0.16).hip(1.6, 0.85, 1.35, 0, 2.88, -0.45, p.roof); tower(m, 0.85, -1.15, 0.34, 3.7, p.stone, p.roof); sides(m, 1.95, 1.7, 0, -0.45, (q, l, i) => { for (const s of [-1, 1]) { win(q, s * 0.5, 2.2, 0.15, 0.3, { arch: 1, f: p.cut, lit: s > 0 && !i }); win(q, s * 0.5, 1.6, 0.12, 0.22, { arch: 1, dark: p.dark, f: p.cut }); q.box(0.16, 2.76, 0.06, s * (l / 2 - 0.08), 0, 0.014, p.cut, { b: 0.01 }); } if (!i) q.banner(0.44, 1.05, 0, 1.55, 0.03); });
      m.at(0, 0, 1.65, 1, (q) => { q.box(1.15, 1.55, 0.3, 0, -0.3, 0.02, p.stone).crenels(1.05, 0.22, 0, 1.25, 0.04, p.cut, 0.13); q.at(0, 0, 0.17, 1, () => { q.box(0.64, 0.66, 0.02, 0, -0.1, 0, '#3f2b1b|wood', { b: 0 }).cyl(0.32, 0.32, 0.02, 0, 0.56, -0.01, '#3f2b1b|wood', { r: [PI / 2, 0, 0], n: 18 }).ring(0.33, 0.035, 0, 0.56, 0.01, p.cut, { arc: PI }); for (let k = -3; k <= 3; k++) q.box(0.016, 0.8, 0.02, k * 0.09, 0, 0.012, BLACK, { b: 0 }); for (let k = 0; k < 5; k++) q.box(0.6, 0.016, 0.02, 0, 0.1 + k * 0.15, 0.014, BLACK, { b: 0 }); }); for (const s of [-1, 1]) q.banner(0.24, 0.75, s * 0.95, 0.4, 0.03); }); m.flag(0, 3.7, -0.45, 1.0, 1.4); m.at(-0.85, 1.36, 1.0, 0.55, () => hut(m, 4, 0, 0, 1.0, 0.9, 0.7));
    } else {
      const c = a === 6 ? CON : p.stone, k = a === 6 ? '#8c8e88|concrete' : p.cut; m.lathe([[2.1, -DEEP], [2.05, 0], [1.92, 0.78], [1.98, 0.82], [1.98, 0.96], [1.8, 0.96], [1.8, 0.82], [0.01, 0.82]], 0, 0, 0, c, { n: 5, r: [0, 0.3 + PI, 0] });
      for (let i = 0; i < 5; i++) { const g = i * 1.2566 + 0.3; m.lathe([[0.7, -DEEP], [0.68, 0], [0.56, 1.1], [0.62, 1.15], [0.62, 1.32], [0.48, 1.32], [0.48, 1.16], [0.01, 1.16]], Math.sin(g) * 1.5, 0, Math.cos(g) * 1.5, c, { n: 4, r: [0, g, 0] }).cyl(0.6, 0.62, 0.05, Math.sin(g) * 1.5, 0.92, Math.cos(g) * 1.5, k, { n: 4, r: [0, g, 0] }); cannon(m, Math.sin(g) * 1.62, 1.2, Math.cos(g) * 1.62, 1.1, null, g); }
      m.box(1.75, 1.7, 1.55, 0, 0.6, 0, a === 5 ? p.cut : c, { b: 0.012 }).box(1.9, 0.11, 1.7, 0, 2.28, 0, k); sides(m, 1.75, 1.55, 0, 0, (q, l, i) => { for (const s of [-1, 0, 1]) win(q, s * 0.52, 1.72, 0.16, 0.3, a === 5 ? { arch: 1, f: p.stone, lit: !i && !s } : { f: k, lit: !i && !s }); if (i === 0) { door(q, 0, 0.34, 0.52, p, { y: 0.82, f: k }); for (const s of [-1, 1]) q.banner(0.26, 0.7, s * 0.58, 0.92, 0.03); } else for (const s of [-1, 1]) win(q, s * 0.4, 1.1, 0.13, 0.18, { dark: p.dark, f: k }); });
      if (a === 5) { m.cyl(0.74, 0.76, 0.22, 0, 2.38, 0, p.cut); dome(m, 0.74, 0, 2.62, 0, p.dome, { rim: p.stone }); } else { m.lathe([[0.68, 0], [0.7, 0.06], [0.62, 0.32], [0.4, 0.44], [0.01, 0.46]], 0, 2.38, 0, OLIVE); for (const s of [-1, 1]) m.lathe([[0.075, 0], [0.07, 0.2], [0.055, 0.26], [0.05, 1.15], [0.075, 1.17], [0.075, 1.3]], s * 0.18, 2.6, 0.45, BLACK, { r: [PI / 2 - 0.14, 0, 0], part: [5, -0.25] }); m.cyl(0.02, 0.03, 1.2, 0.66, 2.38, -0.6, IRON, { n: 6 }); sandbags(m, 0, 0.1, 2.25, -0.42, 0.42, 2); } m.flag(-0.74, 2.38, -0.62, 1.5, 1.4); steps(m, 0.7, 6, 0, 1.68, 0.8, k, 0.1);
    }
    if (lv) for (const s of [-1, 1]) m.flag(s * 1.55, a === 4 ? 3.35 : 1.3, -1.55, a === 4 ? 0.7 : 1.2);
  },
};

/** Merkezi kaydırılmış ince kutu (değirmen kanadı bezi). */
function boxAt(w, h, d, y, z) { return new THREE.BoxGeometry(w, h, d).translate(0, y + h / 2, z); }
function tri(v, s) { const a = s > 0 ? v : [...v.slice(0, 3), ...v.slice(6), ...v.slice(3, 6)]; return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); }
/** Yarım silindir (oluklu sac baraka), z ekseni boyunca. */
function half(r, L, m) { return new THREE.CylinderGeometry(r, r, L, m.seg(18, 8), 1, true, 0, PI).rotateZ(PI / 2).rotateY(PI / 2); }

/** Yapı modeli. tier: 0 = 1-2. seviye, 1 = 3. seviye ve üstü (ek süslemeler). */
export function buildingModel(type, age, tier, q = 1) {
  const m = new Model(type.length * 97 + age * 13 + 5, q);
  MAKE[type](m, age, PAL[age], tier);
  return m.build();
}

export function scaffoldModel(size) {
  const m = new Model(3), h = 0.7 + size * 0.45, e = size / 2 - 0.06, w = '#a07a4c|log', n = size;
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const x = -e + (2 * e * i) / n; m.cyl(0.026, 0.032, h + 0.6, x, -0.5, s * e, w, { n: 6 }).cyl(0.026, 0.032, h + 0.6, s * e, -0.5, x, w, { n: 6 }); }
  for (const y of [h * 0.45, h * 0.9]) sides(m, e * 2, e * 2, 0, 0, (q, l) => q.box(l, 0.03, 0.16, 0, y, 0, '#bb955f|wood', { b: 0 }).limb([-l / 2, y + 0.2, 0.05], [l / 2, y + 0.2, 0.05], 0.016, 0.016, w, { n: 5 }));
  sides(m, e * 2, e * 2, 0, 0, (q, l) => q.limb([-l / 2, 0.02, 0.03], [l / 2, h * 0.9, 0.03], 0.018, 0.018, w, { n: 5 }));
  return m.build();
}

/** Yıkılan yapının yerinde kalan enkaz: moloz yığını, kırık kirişler, ayakta kalan duvar parçaları. */
export function ruinModel(size, age) {
  const p = PAL[age], m = new Model(size * 31 + age * 7), e = size / 2, wood = '#2f2620|log', n = 10 + size * 12;
  for (let i = 0; i < n; i++) { const a = m.rand() * 6.28, d = Math.sqrt(m.rand()) * e * 0.85, s = 0.07 + m.rand() * 0.13, y = Math.max(0, (1 - d / e) * size * 0.1 * m.rand()); if (i % 3) m.rock(s, Math.cos(a) * d, y, Math.sin(a) * d, i % 2 ? '#7d766c' : '#8f887c'); else m.box(s * 1.8, s, s * 1.3, Math.cos(a) * d, y, Math.sin(a) * d, i % 2 ? p.wall : p.stone, { r: [m.rand() - 0.5, m.rand() * 3, m.rand() - 0.5], b: 0.012 }); }
  m.ball(e * 0.72, 0, -e * 0.08, 0, '#4a4038|dirt', { s: [1, 0.26, 1] }); for (let i = 0; i < size * 3; i++) { const a = m.rand() * 6.28, d = m.rand() * e * 0.5, L = 0.4 + m.rand() * 0.25 * size; m.limb([Math.cos(a) * d, 0.02, Math.sin(a) * d], [Math.cos(a) * d + (m.rand() - 0.5) * L * 1.6, 0.1 + m.rand() * L * 0.6, Math.sin(a) * d + (m.rand() - 0.5) * L * 1.6], 0.035, 0.026, wood, { n: 6 }); }
  if (size > 1) for (const [x, z, w, h, yaw] of [[-e * 0.62, -e * 0.62, e * 0.6, 0.5, 0], [e * 0.6, -e * 0.5, e * 0.45, 0.36, PI / 2], [-e * 0.66, e * 0.3, e * 0.4, 0.28, PI / 2]]) m.at(x, 0, z, 1, (q) => { const k = 4; for (let i = 0; i < k; i++) q.box(w / k + 0.01, 0.3 + h * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.9 + size))), 0.11, (i - (k - 1) / 2) * (w / k), -0.3, 0, p.wall, { b: 0.012 }); }, yaw);
  m.smoke(0, 0.25, 0, 0.8, 'soot').smoke(e * 0.3, 0.1, -e * 0.2, 0.7, 'fire');
  return m.build();
}
