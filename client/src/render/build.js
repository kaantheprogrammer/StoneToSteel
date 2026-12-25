// Kodla model kurucu: yumuşak kenarlı, dokulu cisimleri tek geometride birleştirir.
// Renkler "onaltılık|malzeme" biçimindedir: '#c9c2b3|ashlar'.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
export const TEAM = '#ffffff|cloth';

/** l: doku katmanı, s: dokunun kapladığı boy (karo), r: pürüz, m: metallik, g: damarı uzun eksene hizala */
export const MATS = {
  plain: { l: 0, s: 1, r: 0.85 }, wood: { l: 1, s: 0.85, r: 0.82, g: 1 }, log: { l: 2, s: 0.7, r: 0.95, g: 1 }, ashlar: { l: 3, s: 1.5, r: 0.9 }, rubble: { l: 4, s: 1.2, r: 0.94 },
  plaster: { l: 5, s: 1.7, r: 0.92 }, adobe: { l: 6, s: 1.5, r: 0.97 }, brick: { l: 7, s: 0.95, r: 0.9 }, tile: { l: 8, s: 1.1, r: 0.78 }, slate: { l: 9, s: 0.95, r: 0.55 }, thatch: { l: 10, s: 0.8, r: 1 },
  metal: { l: 11, s: 1, r: 0.36, m: 0.9 }, concrete: { l: 12, s: 1.6, r: 0.9 }, cloth: { l: 13, s: 0.3, r: 1 }, rock: { l: 14, s: 1.3, r: 0.93 }, cobble: { l: 15, s: 1.1, r: 0.9 }, shingle: { l: 16, s: 0.9, r: 0.88 },
  sheet: { l: 17, s: 0.9, r: 0.5, m: 0.55 }, dirt: { l: 18, s: 1.4, r: 1 }, block: { l: 19, s: 1.3, r: 0.92 }, paint: { l: 11, s: 1.1, r: 0.55, m: 0.15 }, lead: { l: 11, s: 0.7, r: 0.5, m: 0.45 },
  skin: { l: 0, s: 1, r: 0.6 }, leather: { l: 6, s: 0.5, r: 0.62 }, glass: { l: 0, s: 1, r: 0.06, m: 0.35 }, straw: { l: 10, s: 0.5, r: 1 },
};
const mat3 = (n) => { const h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }; const i = n.map(Math.floor), f = n.map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); }); let r = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2; r += h(i[0] + a, i[1] + b, i[2] + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); } return r; };

/** Pahlı kutu: yüz köşelerinin normali düz, pah yüzeyi arayı yumuşatır. */
function rbox(w, h, d, r) {
  const a = [w / 2, h / 2, d / 2], pos = [], nor = [];
  const v = (s, ax) => ({ p: [0, 1, 2].map((i) => s[i] * (i === ax ? a[i] : a[i] - r)), n: [0, 1, 2].map((i) => (i === ax ? s[i] : 0)) });
  const tri = (x, y, z) => { const e = y.p.map((q, i) => q - x.p[i]), f = z.p.map((q, i) => q - x.p[i]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], k = c[0] * (x.n[0] + y.n[0] + z.n[0]) + c[1] * (x.n[1] + y.n[1] + z.n[1]) + c[2] * (x.n[2] + y.n[2] + z.n[2]); for (const q of k >= 0 ? [x, y, z] : [x, z, y]) { pos.push(...q.p); nor.push(...q.n); } };
  for (let ax = 0; ax < 3; ax++) { const [b, c] = [0, 1, 2].filter((i) => i !== ax); for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const t = [0, 0, 0]; t[ax] = s; t[b] = i; t[c] = j; return v(t, ax); }); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } }
  if (r > 0) {
    for (let ax = 0; ax < 3; ax++) { const [b, c] = [0, 1, 2].filter((i) => i !== ax); for (const i of [-1, 1]) for (const j of [-1, 1]) { const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[ax] = -1; s1[ax] = 1; s0[b] = s1[b] = i; s0[c] = s1[c] = j; tri(v(s0, b), v(s1, b), v(s1, c)); tri(v(s0, b), v(s1, c), v(s0, c)); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(v([x, y, z], 0), v([x, y, z], 1), v([x, y, z], 2));
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
}

export class Model {
  /** q: ayrıntı çarpanı (uzaktan bakışta 0,5) */
  constructor(seed = 1, q = 1) { this.parts = []; this.fx = []; this.r = seed; this.q = q; this.mx = new THREE.Matrix4(); this.k = 1; }
  rand() { this.r = (this.r * 16807) % 2147483647; return this.r / 2147483647; }
  seg(n, min = 5) { return Math.max(min, Math.round(n * this.q)); }

  /** o: {r:[x,y,z] dönüş | q:dördey, s:ölçek, t:1 takım rengi | 2 ışıldayan (e: şiddet), part:[tür,px,py,pz], round: silindirik kaplama yarıçapı, roof:1 çatı levhası} */
  add(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, [hex, mn] = color.split('|'), mt = MATS[o.m || mn || 'plain'];
    if (!g.attributes.normal) g.computeVertexNormals();
    const s = o.s ?? 1, sv = typeof s === 'number' ? [s, s, s] : s, n = g.attributes.position.count, p = g.attributes.position.array, uv0 = g.attributes.uv?.array, uv = new Float32Array(n * 2);
    const su = 1 / (mt.s / this.k), ou = this.rand() * 5, ov = this.rand() * 5;
    if (o.round && uv0) { const rep = Math.max(1, Math.round(6.283 * o.round * Math.max(sv[0], sv[2]) * su)); for (let i = 0; i < n; i++) { uv[i * 2] = uv0[i * 2] * rep + ou; uv[i * 2 + 1] = p[i * 3 + 1] * sv[1] * su + ov; } }
    else {
      let L = -1; // damar yönü: en uzun eksen
      if (mt.g) { g.computeBoundingBox(); const b = g.boundingBox.getSize(S), e = [b.x * sv[0], b.y * sv[1], b.z * sv[2]]; L = e.indexOf(Math.max(...e)); }
      for (let i = 0; i < n; i += 3) {
        const v = [0, 1, 2].map((k) => [p[(i + k) * 3] * sv[0], p[(i + k) * 3 + 1] * sv[1], p[(i + k) * 3 + 2] * sv[2]]), e = v[1].map((q, k) => q - v[0][k]), f = v[2].map((q, k) => q - v[0][k]);
        let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        let T, B; const N = [nx, ny, nz];
        if (L >= 0 && Math.abs(N[L]) < 0.7) { B = [0, 0, 0]; B[L] = 1; T = [N[1] * B[2] - N[2] * B[1], N[2] * B[0] - N[0] * B[2], N[0] * B[1] - N[1] * B[0]]; }
        else if (Math.abs(ny) > 0.8) { T = o.roof ? [0, 0, 1] : [1, 0, 0]; B = o.roof ? [o.roof, 0, 0] : [0, 0, 1]; }
        else { const h = Math.hypot(nx, nz) || 1; T = [nz / h, 0, -nx / h]; B = [ny * T[2], nz * T[0] - nx * T[2], -ny * T[0]]; }
        for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = (v[k][0] * T[0] + v[k][1] * T[1] + v[k][2] * T[2]) * su + ou; uv[(i + k) * 2 + 1] = (v[k][0] * B[0] + v[k][1] * B[1] + v[k][2] * B[2]) * su + ov; }
      }
    }
    M.compose(P.set(x, y, z), o.q || Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), S.set(...sv)).premultiply(this.mx);
    g.applyMatrix4(M);
    const c = new THREE.Color(hex), jit = o.t ? 1 : 0.93 + this.rand() * 0.14, col = new Float32Array(n * 3), part = new Float32Array(n * 4), am = new Float32Array(n * 4), pos = g.attributes.position;
    let pv = null; if (o.part && Math.floor(o.part[0]) !== 5) pv = P.set(o.part[1], o.part[2], o.part[3]).applyMatrix4(this.mx).toArray();
    for (let i = 0; i < n; i++) {
      const ao = o.t === 2 ? 1 : 0.8 + 0.2 * Math.min(1, Math.max(0, pos.getY(i) / 0.35));
      col[i * 3] = c.r * jit * ao; col[i * 3 + 1] = c.g * jit * ao; col[i * 3 + 2] = c.b * jit * ao;
      am.set([mt.l, o.t === 2 ? o.e || 1.6 : mt.r, mt.m || 0, o.t || 0], i * 4);
      if (o.part) { const t = Math.floor(o.part[0]); if (t === 5) part.set([5, o.part[1] * this.k, 0, 0], i * 4); else part.set([t + (o.part[0] - t) * this.k, ...pv], i * 4); }
    }
    this.push(g, { uv, col, part, am });
    return this;
  }
  push(g, { uv, col, part, am }) {
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(am, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 4));
    this.parts.push(g);
  }

  /** y her zaman tabandır. o.b: pah yarıçapı */
  box(w, h, d, x, y, z, c, o = {}) { const m = Math.min(w, h, d), b = o.b ?? (m < 0.028 || this.q < 0.7 ? 0 : Math.min(0.035, m * 0.2)); return this.add(rbox(w, h, d, b).translate(0, h / 2, 0), c, x, y, z, o); }
  cyl(rt, rb, h, x, y, z, c, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.n ? o.n : this.seg(Math.max(rt, rb) > 0.3 ? 24 : Math.max(rt, rb) > 0.06 ? 14 : 7)).translate(0, h / 2, 0), c, x, y, z, { round: Math.max(rt, rb), ...o }); }
  cone(r, h, x, y, z, c, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.n || this.seg(r > 0.3 ? 24 : r > 0.06 ? 12 : 6)).translate(0, h / 2, 0), c, x, y, z, { round: r * 0.7, ...o }); }
  ball(r, x, y, z, c, o = {}) { const n = this.seg(r > 0.2 ? 16 : r > 0.06 ? 12 : 7); return this.add(new THREE.SphereGeometry(r, n, Math.max(4, Math.round(n * 0.65))), c, x, y, z, { round: r, ...o }); }
  dome(r, x, y, z, c, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n || this.seg(r > 0.3 ? 26 : 16), this.seg(r > 0.3 ? 10 : 6, 4), 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, { round: r, ...o }); }
  /** Pürüzlü kaya: gürültüyle bozulmuş küre. */
  rock(r, x, y, z, c, o = {}) {
    let g = new THREE.IcosahedronGeometry(1, r > 0.3 ? (this.q < 0.7 ? 2 : 4) : r > 0.12 ? (this.q < 0.7 ? 1 : 3) : 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
    const p = g.attributes.position, sd = this.rand() * 50;
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], a = mat3(v.map((q) => q * 1.1 + sd)), b = mat3(v.map((q) => q * 2.6 + sd)), d = mat3(v.map((q) => q * 6 + sd));
      // Düzlemlerle kırpılmış kırık yüzler
      let k = 0.72 + a * 0.5 + b * 0.18 + d * 0.06; for (let f = 0; f < 6; f++) { const t = f * 2.4 + sd, u = Math.cos(f * 1.7 + sd), w = Math.sqrt(1 - u * u), dt = v[0] * Math.cos(t) * w + v[1] * u + v[2] * Math.sin(t) * w; if (dt > 0) k = Math.min(k, (0.74 + 0.05 * b) / Math.max(0.3, dt)); }
      p.setXYZ(i, v[0] * k * r, v[1] * k * r, v[2] * k * r);
    }
    g.computeVertexNormals();
    return this.add(g, c.includes('|') ? c : c + '|rock', x, y, z, { r: [this.rand() * 3, this.rand() * 3, 0], ...o });
  }
  /** Döner cisim. pts: [[yarıçap, y], ...] alttan üste */
  lathe(pts, x, y, z, c, o = {}) { const mr = Math.max(...pts.map((p) => p[0])); return this.add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(0.0001, r), h)), o.n || this.seg(mr > 0.3 ? 24 : 12, 6)), c, x, y, z, { round: mr, ...o }); }
  /** İki nokta arasında uçları yuvarlak, incelen uzuv. */
  limb(a, b, r0, r1, c, o = {}) {
    D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = D.length(), pts = [], cap = this.q < 0.7 ? 1 : 2, mid = o.bulge || 0;
    for (let i = 0; i <= cap; i++) { const t = (i / cap) * Math.PI / 2; pts.push([Math.sin(t) * r0, -Math.cos(t) * r0]); }
    if (mid) pts.push([Math.max(r0, r1) * (1 + mid), L * 0.4]);
    for (let i = 0; i <= cap; i++) { const t = (i / cap) * Math.PI / 2; pts.push([Math.cos(t) * r1, L + Math.sin(t) * r1]); }
    const q = new THREE.Quaternion().setFromUnitVectors(UP, D.normalize());
    return this.lathe(pts, a[0], a[1], a[2], c, { n: this.seg(Math.max(r0, r1) > 0.09 ? 12 : 8, 5), ...o, q });
  }
  ring(r, t, x, y, z, c, o = {}) { const g = new THREE.TorusGeometry(r, t, this.seg(6, 4), o.n || this.seg(18, 8), o.arc || Math.PI * 2); return this.add(g, c, x, y, z, o); }

  /** Beşik çatı; mahya z ekseni boyunca (o.x ise x boyunca). o.wall: alın duvarı, o.trim: ahşap kenar */
  gable(w, h, d, x, y, z, c, o = {}) {
    return this.at(x, y, z, 1, () => {
      const a = w / 2, sl = Math.hypot(a, h), an = Math.atan2(h, a), th = o.th || Math.min(0.075, 0.03 + w * 0.02), over = Math.min(0.09, w * 0.05), ew = Math.max(0.03, d * 0.94), sf = o.t ? { t: o.t } : {};
      if (o.wall !== null) { const b = ew / 2 - 0.02, i = a * 0.93, hh = h * 0.93, v = [-i, 0, b, i, 0, b, 0, hh, b, i, 0, -b, -i, 0, -b, 0, hh, -b]; this.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), o.wall || c, 0, 0, 0, sf); }
      for (const s of [-1, 1]) this.add(rbox(sl + over, th, d, Math.min(0.02, th * 0.3)), c, (s * (a + over * 0.6)) / 2, h / 2 - over * 0.25 * (h / a) + th * 0.45, 0, { r: [0, 0, -s * an], roof: -s, ...sf });
      if (this.q >= 0.7) this.limb([0, h + th * 0.75, -d / 2 - 0.01], [0, h + th * 0.75, d / 2 + 0.01], th * 0.62, th * 0.62, c, sf); // mahya
      if (o.trim && this.q >= 0.7) {
        for (const e of [-1, 1]) for (const s of [-1, 1]) this.add(rbox(sl + over, th * 1.15, 0.035, 0.006), o.trim, (s * (a + over * 0.6)) / 2, h / 2 - over * 0.25 * (h / a) + th * 0.1, e * (d / 2 - 0.012), { r: [0, 0, -s * an] });
        const n = Math.max(3, Math.round(d / 0.3)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.add(rbox(0.14, 0.035, 0.035, 0), o.trim, s * (a - 0.02), -0.012, -d / 2 + 0.1 + (i * (d - 0.2)) / (n - 1), { r: [0, 0, -s * an] });
      }
    }, o.x ? Math.PI / 2 : o.yaw || 0);
  }
  /** Kırma çatı: dört eğik yüz, saçak kalınlığı ve mahya kiremitleri. */
  hip(w, h, d, x, y, z, c, o = {}) {
    const t = o.t ? { t: o.t } : {}, th = Math.min(0.07, w * 0.05);
    this.add(rbox(w, th, d, th * 0.3).translate(0, th / 2, 0), c, x, y, z, t);
    const k = Math.max(0, (Math.max(w, d) - Math.min(w, d)) / 2) * 0.9, lx = w > d ? k : 0, lz = d > w ? k : 0, a = w / 2, b = d / 2, T0 = [-lx, h, -lz], T1 = [lx, h, lz], C = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]], v = [];
    const f = (...q) => { for (let i = 1; i < q.length - 1; i++) v.push(...q[0], ...q[i], ...q[i + 1]); };
    if (d > w) { f(C[3], C[2], T1); f(C[2], C[1], T0, T1); f(C[1], C[0], T0); f(C[0], C[3], T1, T0); } else { f(C[3], C[2], T1, T0); f(C[2], C[1], T1); f(C[1], C[0], T0, T1); f(C[0], C[3], T0); }
    this.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), c, x, y + th * 0.9, z, t);
    if (this.q >= 0.7) { const at = (p) => [x + p[0], y + th + p[1], z + p[2]], r = th * 0.42; for (const [i, q] of C.entries()) this.limb(at(q), at(d > w ? (i < 2 ? T0 : T1) : i === 0 || i === 3 ? T0 : T1), r, r, c, { n: 6, ...t }); if (k) this.limb(at(T0), at(T1), r * 1.1, r * 1.1, c, { n: 6, ...t }); }
    return this;
  }

  wheel(r, w, x, y, z, c = '#6b4a2f|wood', hub = '#3a3633|metal', solid = 0) {
    const p = [4, x, y, z], rot = { r: [0, 0, Math.PI / 2], part: p };
    if (solid) { this.cyl(r, r, w, x + w / 2, y, z, c, { ...rot, n: this.seg(20, 9) }); return this.cyl(r * 0.58, r * 0.58, w * 1.08, x + w * 0.54, y, z, hub, { ...rot, n: this.seg(14, 8) }).cyl(r * 0.16, r * 0.16, w * 1.3, x + w * 0.65, y, z, hub, { ...rot, n: 7 }); }
    this.ring(r * 0.88, r * 0.13, x, y, z, c, { r: [0, Math.PI / 2, 0], s: [1, 1, w / (r * 0.26)], part: p, n: this.seg(20, 9) });
    this.ring(r * 0.99, r * 0.03, x, y, z, hub, { r: [0, Math.PI / 2, 0], s: [1, 1, w / (r * 0.07)], part: p, n: this.seg(20, 9) });
    this.cyl(r * 0.2, r * 0.2, w * 1.5, x + w * 0.75, y, z, c, { ...rot, n: 8 });
    const n = this.q < 0.7 ? 4 : 5; for (let i = 0; i < n; i++) this.add(rbox(w * 0.45, r * 1.72, r * 0.1, 0), c, x, y, z, { r: [(i * Math.PI) / n, 0, 0], part: p });
    return this;
  }
  flag(x, y, z, h = 1.1, s = 1) {
    this.cyl(0.018, 0.024, h, x, y, z, '#5a432f|wood', { n: 6 }).ball(0.032, x, y + h, z, '#c89a3c|metal');
    const g = new THREE.PlaneGeometry(0.5 * s, 0.3 * s, this.seg(8, 3), 1), p = g.attributes.position; // dalgalı bez, iki yüzlü
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (0.5 * s) + 0.5; p.setZ(i, Math.sin(u * 6.5) * 0.045 * u * s); p.setY(i, p.getY(i) * (1 - u * 0.12) - u * 0.03 * s); }
    g.computeVertexNormals(); const b = g.toNonIndexed(), k = b.clone(), a = k.attributes.position.array, nn = k.attributes.normal.array;
    for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const q = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = q; const w = nn[i + 3 + j]; nn[i + 3 + j] = nn[i + 6 + j]; nn[i + 6 + j] = w; } for (let i = 0; i < nn.length; i++) nn[i] *= -1;
    return this.add(b, TEAM, x + 0.26 * s, y + h - 0.19 * s, z, { t: 1 }).add(k, TEAM, x + 0.26 * s, y + h - 0.19 * s, z, { t: 1 });
  }
  /** Asılı sancak: ön yüzü takım renginde, altı çatallı bez. */
  banner(w, h, x, y, z, o = {}) { return this.box(w + 0.06, 0.03, 0.03, x, y + h, z, '#5a432f|wood', { r: o.r }).box(w, h, 0.018, x, y, z, TEAM, { t: 1, b: 0, r: o.r }).box(w * 0.3, h * 0.3, 0.022, x, y + h * 0.42, z + 0.001, '#e8c987|cloth', { b: 0, r: o.r }); }
  /** Dikdörtgen kenarı boyunca mazgal dişleri. */
  crenels(w, d, x, y, z, c, s = 0.16) {
    const nx = Math.max(2, Math.round(w / (s * 1.9))), nz = Math.max(2, Math.round(d / (s * 1.9)));
    for (let i = 0; i <= nx; i++) for (const k of [-1, 1]) this.box(s, s * 1.25, s * 0.8, x - w / 2 + (w * i) / nx, y, z + (k * d) / 2, c);
    for (let i = 1; i < nz; i++) for (const k of [-1, 1]) this.box(s * 0.8, s * 1.25, s, x + (k * w) / 2, y, z - d / 2 + (d * i) / nz, c);
    return this;
  }
  /** Yaprak kümesi: ışığı küre gibi alan çapraz kartlar. cell: 0 geniş yaprak, 1 çam, 2 çalı, 3 çimen */
  leaves(cards, cell, color, cx = 0, cy = 0, cz = 0, both = true) {
    const pos = [], nor = [], uv = [], u0 = (cell % 2) * 0.5, v0 = (cell >> 1) * 0.5, c = new THREE.Color(color);
    for (const { p, w, h, yaw = 0, pitch = 0, roll = 0 } of cards) {
      Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')); const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const v = new THREE.Vector3((i * w) / 2, (j * h) / 2, 0).applyQuaternion(Q); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; }), t = [[u0, v0 + 0.5], [u0 + 0.5, v0 + 0.5], [u0 + 0.5, v0], [u0, v0]];
      for (const i of both ? [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); const n = D.set(q[i][0] - cx, q[i][1] - cy, q[i][2] - cz).normalize(); n.y += 0.55; n.normalize(); nor.push(n.x, n.y, n.z); uv.push(...t[i]); }
    }
    const n = pos.length / 3, col = new Float32Array(n * 3), am = new Float32Array(n * 4); let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); }
    for (let i = 0; i < n; i++) { const k = 0.62 + 0.45 * ((pos[i * 3 + 1] - y0) / (y1 - y0 || 1)); col.set([c.r * k, c.g * k, c.b * k], i * 3); am.set([-1, 0.95, 0, 0], i * 4); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).applyMatrix4(this.mx);
    this.push(g, { uv: new Float32Array(uv), col, part: new Float32Array(n * 4), am });
    return this;
  }
  bush(r, x, y, z, c = '#5d7f34') { const l = []; for (let i = 0; i < 6; i++) { const a = i * 1.047 + this.rand(); l.push({ p: [x + Math.cos(a) * r * 0.42, y + r * (0.5 + this.rand() * 0.35), z + Math.sin(a) * r * 0.42], w: r * 1.7, h: r * 1.6, yaw: a + 0.7, pitch: -0.25 }); } l.push({ p: [x, y + r * 0.95, z], w: r * 1.9, h: r * 1.9, pitch: -1.3 }); return this.leaves(l, 0, c, x, y + r * 0.3, z); }
  smoke(x, y, z, rate = 1, kind = 'smoke') { P.set(x, y, z).applyMatrix4(this.mx); this.fx.push({ x: P.x, y: P.y, z: P.z, rate, kind }); return this; }

  /** Alt çağrıları kaydırır, ölçekler ve y ekseninde döndürür. */
  at(x, y, z, k, fn, yaw = 0) {
    const m = this.mx.clone(), k0 = this.k;
    this.mx.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(k, k, k))); this.k *= k;
    fn(this);
    this.mx.copy(m); this.k = k0;
    return this;
  }
  build() {
    const g = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.userData = { fx: this.fx, height: g.boundingBox.max.y };
    return g;
  }
}
