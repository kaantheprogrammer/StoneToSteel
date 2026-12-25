// Sahne: arazi, deniz, ağaçlar, kayalar, ışık, savaş sisi ve toprak sınırları.
import * as THREE from 'three';
import { territoryRadius } from '../../../shared/config.js';
import { T, WATER_LEVEL, rng } from '../../../shared/map.js';
import { Model } from './build.js';
import { G, MIST, sceneryMaterial, terrainMaterial, waterMaterial } from './shader.js';

const VIS = 2;
const C = (h) => new THREE.Color(h);

function treeGeos() {
  const pine = new Model(2); pine.cyl(0.07, 0.11, 0.5, 0, 0, 0, '#6b4a2e', { n: 5 }).cone(0.5, 0.75, 0, 0.35, 0, '#3f6b3a', { n: 7 }).cone(0.4, 0.7, 0, 0.75, 0, '#47773f', { n: 7 }).cone(0.27, 0.6, 0, 1.2, 0, '#548546', { n: 7 });
  const oak = new Model(3); oak.cyl(0.08, 0.13, 0.6, 0, 0, 0, '#74502f', { n: 5 }).ball(0.48, 0, 0.98, 0, '#5f8f3c', { s: [1, 0.85, 1] }).ball(0.32, 0.28, 0.82, 0.18, '#6d9d43', { d: 0 }).ball(0.3, -0.27, 0.86, -0.16, '#557f36', { d: 0 });
  const cyp = new Model(4); cyp.cyl(0.05, 0.08, 0.35, 0, 0, 0, '#6b4a2e', { n: 5 }).ball(0.27, 0, 0.98, 0, '#3d6644', { s: [0.85, 2.7, 0.85] });
  return [pine, oak, cyp].map((m) => m.build());
}
function rockGeos() {
  const a = new Model(5); a.rock(0.44, 0, 0.2, 0, '#c2bcb0', { s: [1.1, 0.9, 1] }).rock(0.27, 0.32, 0.12, 0.24, '#aea79b').rock(0.2, -0.32, 0.1, 0.22, '#d2cdc2');
  const b = new Model(6); b.rock(0.44, 0, 0.18, 0, '#6d5f57', { s: [1.1, 0.85, 1] }).rock(0.24, 0.3, 0.12, -0.2, '#5d514a');
  for (const [x, y, z, r, s] of [[0.1, 0.38, 0.12, 0.3, 0.15], [-0.2, 0.3, 0.1, -0.5, 0.12], [0.05, 0.36, -0.2, 0.2, 0.13], [0.3, 0.24, 0.06, -0.8, 0.1]]) b.add(new THREE.OctahedronGeometry(s, 0), '#e08a3a', x, y, z, { r: [0.3, 0.4, r], s: [0.8, 1.6, 0.8] });
  const c = new Model(7); c.rock(0.7, 0, 0.1, 0, '#8d8a82', { s: [1, 1.2, 0.9] });
  const g = new Model(8); for (let i = 0; i < 5; i++) g.cone(0.035, 0.24 + (i % 3) * 0.06, Math.cos(i * 1.3) * 0.1, 0, Math.sin(i * 1.3) * 0.1, i % 2 ? '#8db552' : '#7ba447', { n: 3, r: [Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3] });
  const f = new Model(9); for (let i = 0; i < 4; i++) f.cyl(0.008, 0.01, 0.16, Math.cos(i * 1.7) * 0.14, 0, Math.sin(i * 1.7) * 0.14, '#7ba447', { n: 3 }).ball(0.04, Math.cos(i * 1.7) * 0.14, 0.18, Math.sin(i * 1.7) * 0.14, ['#f4efe2', '#e2553d', '#f2d14e', '#f4efe2'][i], { d: 0 });
  return [a, b, c, g, f].map((m) => m.build());
}

export class World {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.group = new THREE.Group();
    scene.add(this.group);
    const N = map.size;
    this.V = Math.ceil(N / VIS);
    this.now = new Uint8Array(this.V ** 2); this.seen = new Uint8Array(this.V ** 2);
    this.fowBuf = new Uint8Array(this.V * this.V * 4); this.fowF = new Float32Array(this.V * this.V * 2);
    this.fow = new THREE.DataTexture(this.fowBuf, this.V, this.V);
    this.fow.magFilter = this.fow.minFilter = THREE.LinearFilter;
    G.uFow.value = this.fow; G.uMap.value = N; this.fow.needsUpdate = true;
    this.terrBuf = new Uint8Array(N * N * 4);
    this.terr = new THREE.DataTexture(this.terrBuf, N, N);
    this.terr.magFilter = this.terr.minFilter = THREE.LinearFilter; this.terr.needsUpdate = true;
    G.uTerr.value = this.terr;
    this.terrain(); this.water(); this.scenery(); this.lights();
  }

  terrain() {
    const { map } = this, N = map.size, W = N + 1;
    const g = new THREE.PlaneGeometry(N, N, N, N).rotateX(-Math.PI / 2).translate(N / 2, 0, N / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), r = rng(map.seed);
    const sand = C('#e0cc97'), g1 = C('#86a951'), g2 = C('#9db85c'), g3 = C('#6f9548'), rock = C('#8d8a82'), snow = C('#d9dcd8'), soil = C('#6f7f3f'), dust = C('#b3a88f'), rust = C('#a8794f'), bed = C('#5c7f7c'), c = C('#fff');
    for (let i = 0; i < p.count; i++) {
      const x = i % W, z = (i / W) | 0, h = map.heights[z * W + x];
      p.setY(i, h);
      const slope = Math.abs(h - map.heights[z * W + Math.min(N, x + 1)]) + Math.abs(h - map.heights[Math.min(N, z + 1) * W + x]);
      const n = r();
      c.copy(g1).lerp(n < 0.5 ? g2 : g3, n * 0.7);
      if (h > 1.5) c.lerp(g3, Math.min(1, (h - 1.5) * 0.8));
      let f = 0, s = 0, o = 0;
      for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const tx = x + a, tz = z + b;
        if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
        const t = map.tiles[tz * N + tx];
        if (t === T.FOREST) f++; else if (t === T.STONE) s++; else if (t === T.ORE) o++;
      }
      if (f) c.lerp(soil, f * 0.2); if (s) c.lerp(dust, s * 0.24); if (o) c.lerp(rust, o * 0.24);
      if (h < 0.78) c.lerp(sand, Math.min(1, (0.78 - h) * 4));
      if (h < 0.2) c.lerp(bed, Math.min(1, (0.2 - h) * 1.5));
      if (slope > 0.55 || h > 2.4) c.lerp(rock, Math.min(1, Math.max((slope - 0.55) * 1.6, (h - 2.4) * 1.4)));
      if (h > 4.6) c.lerp(snow, Math.min(1, h - 4.6));
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, terrainMaterial());
    m.receiveShadow = true;
    this.group.add(m); this.ground = m;
  }

  water() {
    const N = this.map.size, W = N + 1;
    const half = new Uint16Array(W * W);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.map.heights[i]);
    const ht = new THREE.DataTexture(half, W, W, THREE.RedFormat, THREE.HalfFloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(N * 6, N * 6).rotateX(-Math.PI / 2).translate(N / 2, WATER_LEVEL, N / 2), waterMaterial(ht, N, WATER_LEVEL));
    m.receiveShadow = true; m.renderOrder = 1;
    this.group.add(m);
  }

  scenery() {
    const { map } = this, N = map.size, r = rng(map.seed + 5), mat = sceneryMaterial();
    const trees = treeGeos(), rocks = rockGeos(), lists = [...trees, ...rocks].map(() => []);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const t = map.tiles[j * N + i], put = (k, s, spread = 0.7) => { const x = i + 0.5 + (r() - 0.5) * spread, z = j + 0.5 + (r() - 0.5) * spread; lists[k].push([x, map.heightAt(x, z) - 0.03, z, r() * 6.28, s]); };
      if (t === T.FOREST) {
        // Orman türü bölgeye göre değişir
        const zone = Math.sin(i * 0.13 + map.seed) + Math.cos(j * 0.11 - map.seed);
        const k = r() < 0.75 ? (zone > 0.3 ? 0 : zone > -0.8 ? 1 : 2) : (r() * 3) | 0;
        put(k, 0.95 + r() * 0.5); if (r() < 0.5) put((r() * 3) | 0, 0.6 + r() * 0.35, 1);
      } else if (t === T.STONE) put(3, 0.95 + r() * 0.35, 0.3);
      else if (t === T.ORE) put(4, 0.95 + r() * 0.35, 0.3);
      else if (t === T.ROCK && r() < 0.12) put(5, 0.6 + r() * 0.8);
      else if (t === T.GRASS && map.heightAt(i + 0.5, j + 0.5) > 0.75) { const q = r(); if (q < 0.16) put(6, 0.7 + r() * 0.5); else if (q < 0.18) put(7, 0.9); }
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    this.tufts = [];
    lists.forEach((l, k) => {
      if (!l.length) return;
      const m = new THREE.InstancedMesh([...trees, ...rocks][k], mat, l.length);
      l.forEach(([x, y, z, a, s], i) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, a), S.setScalar(s))); });
      m.castShadow = k < 6; m.receiveShadow = true; m.frustumCulled = false;
      this.group.add(m);
      if (k >= 6) this.tufts.push({ m, l });
    });
  }
  /** Yapı kurulan yerdeki otları kaldırır. */
  clearTufts(x0, z0, size) {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { m, l } of this.tufts) l.forEach(([x, , z], i) => { if (x > x0 - 0.1 && x < x0 + size + 0.1 && z > z0 - 0.1 && z < z0 + size + 0.1) { m.setMatrixAt(i, zero); m.instanceMatrix.needsUpdate = true; } });
  }

  lights() {
    this.hemi = new THREE.HemisphereLight('#d7e8f5', '#7d7a55', 1.55);
    this.sun = new THREE.DirectionalLight('#ffe9c6', 2.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.group.add(this.hemi, this.sun, this.sun.target);
  }
  /** Gölge kamerasını görüş alanına oturtur; titreme olmasın diye ızgaraya yuvarlar. */
  aimSun(x, z, dist) {
    const r = Math.min(75, 9 + dist * 1.05), cam = this.sun.shadow.camera, step = (r * 2) / 512;
    const sx = Math.round(x / step) * step, sz = Math.round(z / step) * step;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx - 38, 62, sz + 30);
    if (Math.abs(cam.right - r) > 0.5) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 5; cam.far = 170; cam.updateProjectionMatrix(); }
  }

  loadSeen(b64) {
    const s = atob(b64);
    for (let i = 0; i < Math.min(s.length, this.seen.length); i++) this.seen[i] = s.charCodeAt(i);
  }
  /** Takımın gördüğü alan: sunucudaki kuralla aynı. eyes: [x,z,r] */
  see(eyes) {
    const V = this.V;
    this.now.fill(0);
    for (const [x, z, r] of eyes) {
      const cr = r / VIS, cx = x / VIS, cz = z / VIS;
      for (let j = Math.max(0, Math.floor(cz - cr)); j <= Math.min(V - 1, Math.ceil(cz + cr)); j++) for (let i = Math.max(0, Math.floor(cx - cr)); i <= Math.min(V - 1, Math.ceil(cx + cr)); i++) {
        if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2 <= cr * cr) this.now[j * V + i] = this.seen[j * V + i] = 1;
      }
    }
  }
  revealAll() { this.now.fill(1); this.seen.fill(1); this.open = true; }
  isVisible(x, z) { return this.now[((z / VIS) | 0) * this.V + ((x / VIS) | 0)] === 1; }

  /** Sis geçişlerini yumuşatır. */
  updateFow(dt) {
    const k = Math.min(1, dt * 5), f = this.fowF, b = this.fowBuf;
    for (let i = 0; i < this.now.length; i++) {
      f[i * 2] += (this.now[i] * 255 - f[i * 2]) * k; f[i * 2 + 1] += (this.seen[i] * 255 - f[i * 2 + 1]) * k;
      b[i * 4] = f[i * 2]; b[i * 4 + 1] = f[i * 2 + 1];
    }
    this.fow.needsUpdate = true;
  }

  /** Toprak haritası: her karoya en yakın sahibin rengi. */
  setTerritory(list) {
    const N = this.map.size, b = this.terrBuf, best = new Float32Array(N * N).fill(1);
    b.fill(0);
    for (const { x, z, type, age, color } of list) {
      const r = territoryRadius(type, age);
      if (!r) continue;
      for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(N - 1, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) {
        const d = Math.hypot(i + 0.5 - x, j + 0.5 - z) / r, k = j * N + i;
        if (d <= 1 && d < best[k]) { best[k] = d; b[k * 4] = color.r * 255; b[k * 4 + 1] = color.g * 255; b[k * 4 + 2] = color.b * 255; b[k * 4 + 3] = 255; }
      }
    }
    this.terr.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); });
    this.sun.shadow.map?.dispose(); this.fow.dispose(); this.terr.dispose();
  }
}

export function sceneBase() {
  const s = new THREE.Scene();
  s.background = MIST.clone().multiplyScalar(0.98);
  return s;
}
