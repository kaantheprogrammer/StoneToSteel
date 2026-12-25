// Kodla model kurucu: renkli basit cisimleri tek geometride birleştirir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const TEAM = '#ffffff';

export class Model {
  constructor(seed = 1) { this.parts = []; this.fx = []; this.r = seed; this.ox = 0; this.oy = 0; this.oz = 0; this.k = 1; }
  rand() { this.r = (this.r * 16807) % 2147483647; return this.r / 2147483647; }

  /** o: {r:[x,y,z] dönüş, s:ölçek, t:1 takım rengi | 2 ışıldayan, part:[tür,px,py,pz]} */
  add(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const a of Object.keys(g.attributes)) if (a !== 'position') g.deleteAttribute(a);
    const s = o.s ?? 1, k = this.k;
    M.compose(P.set(this.ox + x * k, this.oy + y * k, this.oz + z * k), Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), typeof s === 'number' ? S.setScalar(s * k) : S.set(s[0] * k, s[1] * k, s[2] * k));
    g.applyMatrix4(M);
    g.computeVertexNormals();
    const n = g.attributes.position.count, c = new THREE.Color(color), jit = o.t ? 1 : 0.94 + this.rand() * 0.12;
    const col = new Float32Array(n * 3), part = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const ao = o.t === 2 ? 1 : 0.72 + 0.28 * Math.min(1, Math.max(0, g.attributes.position.getY(i) / 0.5));
      col[i * 3] = c.r * jit * ao; col[i * 3 + 1] = c.g * jit * ao; col[i * 3 + 2] = c.b * jit * ao;
      if (o.part) {
        const [t, a, b, d] = o.part;
        part[i * 4] = t;
        if (t === 5) part[i * 4 + 1] = a * k;
        else { part[i * 4 + 1] = this.ox + a * k; part[i * 4 + 2] = this.oy + b * k; part[i * 4 + 3] = this.oz + d * k; }
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aTeam', new THREE.BufferAttribute(new Float32Array(n).fill(o.t || 0), 1));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 4));
    this.parts.push(g);
    return this;
  }
  /** y her zaman tabandır. */
  box(w, h, d, x, y, z, c, o) { return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, x, y, z, o); }
  cyl(rt, rb, h, x, y, z, c, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.n || 8).translate(0, h / 2, 0), c, x, y, z, o); }
  cone(r, h, x, y, z, c, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.n || 8).translate(0, h / 2, 0), c, x, y, z, o); }
  ball(r, x, y, z, c, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 1), c, x, y, z, o); }
  rock(r, x, y, z, c, o = {}) { return this.add(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, { r: [this.rand() * 3, this.rand() * 3, 0], ...o }); }
  dome(r, x, y, z, c, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n || 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, o); }
  /** Beşik çatı; mahya z ekseni boyunca (o.x ise x boyunca). */
  gable(w, h, d, x, y, z, c, o = {}) {
    const a = w / 2, b = d / 2;
    const v = [-a, 0, b, a, 0, b, 0, h, b, a, 0, -b, -a, 0, -b, 0, h, -b, -a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b, a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b, -a, 0, b, -a, 0, -b, a, 0, -b, -a, 0, b, a, 0, -b, a, 0, b];
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return this.add(g, c, x, y, z, o.x ? { ...o, r: [0, Math.PI / 2, 0] } : o);
  }
  /** Kırma (piramit) çatı. */
  hip(w, h, d, x, y, z, c, o = {}) { return this.add(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), c, x, y, z, { ...o, s: [w, h, d] }); }
  ring(r, t, x, y, z, c, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 4, o.n || 10, o.arc || Math.PI * 2), c, x, y, z, o); }

  wheel(r, w, x, y, z, c = '#5b3d26', hub = '#2e2a28') {
    const p = [4, x, y, z];
    this.add(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2), c, x, y, z, { part: p });
    this.add(new THREE.BoxGeometry(w * 1.2, r * 1.5, r * 0.22), hub, x, y, z, { part: p });
    return this.add(new THREE.BoxGeometry(w * 1.2, r * 0.22, r * 1.5), hub, x, y, z, { part: p });
  }
  flag(x, y, z, h = 1.1, s = 1) {
    this.cyl(0.025, 0.03, h, x, y, z, '#4b382a', { n: 5 });
    return this.box(0.44 * s, 0.26 * s, 0.03, x + 0.23 * s, y + h - 0.3 * s, z, TEAM, { t: 1 });
  }
  /** Dikdörtgen kenarı boyunca mazgal dişleri. */
  crenels(w, d, x, y, z, c, s = 0.16) {
    const nx = Math.max(2, Math.round(w / (s * 2))), nz = Math.max(2, Math.round(d / (s * 2)));
    for (let i = 0; i <= nx; i++) for (const k of [-1, 1]) this.box(s, s, s, x - w / 2 + (w * i) / nx, y, z + (k * d) / 2, c);
    for (let i = 1; i < nz; i++) for (const k of [-1, 1]) this.box(s, s, s, x + (k * w) / 2, y, z - d / 2 + (d * i) / nz, c);
    return this;
  }
  smoke(x, y, z, rate = 1, kind = 'smoke') { this.fx.push({ x: this.ox + x * this.k, y: this.oy + y * this.k, z: this.oz + z * this.k, rate, kind }); return this; }

  /** Alt çağrıları kaydırıp ölçekler. */
  at(x, y, z, k, fn) {
    const s = [this.ox, this.oy, this.oz, this.k];
    this.ox += x * this.k; this.oy += y * this.k; this.oz += z * this.k; this.k *= k;
    fn(this);
    [this.ox, this.oy, this.oz, this.k] = s;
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
