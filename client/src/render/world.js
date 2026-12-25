// Sahne: arazi, deniz, ağaçlar, kayalar, ışık, savaş sisi, toprak sınırları ve yıpranmış yollar.
import * as THREE from 'three';
import { territoryRadius } from '../../../shared/config.js';
import { T, WATER_LEVEL, rng, smooth } from '../../../shared/map.js';
import { Model } from './build.js';
import { G, MIST, sceneryDepth, sceneryMaterial, terrainMaterial, waterMaterial } from './shader.js';

const VIS = 2, CH = 21, DIRT = 3; // görüş hücresi, sahne parçası (karo), toprak haritası çözünürlüğü (karo başına)
const C = (h) => new THREE.Color(h);
const BARK = '#5d4a38|log';

function oak(seed, h, w, col) {
  const m = new Model(seed), r = () => m.rand(), cards = [], cy = h * 0.68;
  m.limb([0, -0.25, 0], [0.03, h * 0.42, 0.02], 0.085 * w * 1.4, 0.055 * w * 1.4, BARK, { n: 8 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(); m.limb([0.02, h * (0.3 + i * 0.03), 0.01], [Math.cos(a) * w * 0.34, h * (0.58 + r() * 0.16), Math.sin(a) * w * 0.34], 0.036 * w * 1.4, 0.014, BARK, { n: 5 }); }
  // Taç birkaç ayrı yaprak kümesinden oluşur; kartlar gelişigüzel döner
  const lobes = [[0, 0.16, 0, 0.3]]; for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * 0.7; lobes.push([Math.cos(a) * w * (0.27 + r() * 0.1), (r() - 0.55) * h * 0.24, Math.sin(a) * w * (0.27 + r() * 0.1), 0.2 + r() * 0.07]); }
  for (const [x, y, z, k] of lobes) for (let i = 0; i < 8; i++) { const v = 1 - (2 * (i + 0.5)) / 8, q = Math.sqrt(1 - v * v), a = i * 2.39996 + r(), s = w * (0.34 + r() * 0.16); cards.push({ p: [x + Math.cos(a) * q * w * k * 0.72, cy + y + v * h * k * 0.55, z + Math.sin(a) * q * w * k * 0.72], w: s, h: s, yaw: r() * 6.28, pitch: -0.35 + (r() - 0.5) * 1.9, roll: r() * 6.28 }); }
  return m.leaves(cards, 0, col, 0, cy - h * 0.12, 0, false).build();
}
function pine(seed, h, w, col) {
  const m = new Model(seed), r = () => m.rand(), cards = []; m.limb([0, -0.25, 0], [0, h * 0.92, 0], 0.07, 0.012, '#54412f|log', { n: 7 });
  for (let k = 0; k < 11; k++) {
    const t = k / 10, y = h * (0.17 + t * 0.72), rad = w * 0.56 * (1 - t * 0.86) * (0.9 + r() * 0.2), n = Math.max(4, Math.round(9 - k * 0.5));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + k * 1.1 + r() * 0.35, L = rad * (0.85 + r() * 0.3), p = -1.02 - t * 0.35 - r() * 0.22, o = (L / 2) * -Math.sin(p); cards.push({ p: [Math.cos(a) * o, y - (L / 2) * Math.cos(p), Math.sin(a) * o], w: L * 0.86, h: L, yaw: Math.PI / 2 - a, pitch: p }); }
  }
  for (let i = 0; i < 3; i++) cards.push({ p: [0, h * 0.93, 0], w: w * 0.16, h: h * 0.2, yaw: i * 1.05, pitch: Math.PI });
  return m.leaves(cards, 1, col, 0, h * 0.3, 0, false).build();
}
function cypress(seed, h, w, col) {
  const m = new Model(seed), cards = []; m.limb([0, -0.25, 0], [0, h * 0.4, 0], 0.05, 0.03, BARK, { n: 6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; cards.push({ p: [Math.sin(a * 3) * 0.02, h * 0.53, 0], w, h: h * 1.02, yaw: a }); } for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.22 + (i / 10) * 0.6; cards.push({ p: [Math.cos(a) * w * 0.17, h * y, Math.sin(a) * w * 0.17], w: w * 0.62, h: h * 0.4, yaw: Math.PI / 2 - a, pitch: 0.12 }); }
  return m.leaves(cards, 2, col, 0, h * 0.4, 0, false).build();
}
const tuft = (seed, n, h, col) => { const m = new Model(seed), l = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + m.rand() * 0.8, k = h * (0.7 + m.rand() * 0.6), lean = (i % 3 ? 0.45 : 0.12) + m.rand() * 0.4, d = i % 3 ? m.rand() * 0.05 : -0.03; l.push({ p: [Math.cos(a) * (d + k * 0.5 * Math.sin(lean)), k * 0.46 * Math.cos(lean), Math.sin(a) * (d + k * 0.5 * Math.sin(lean))], w: k * 1.05, h: k, yaw: Math.PI / 2 - a, pitch: lean }); } return m.leaves(l, 3, col, 0, -3, 0, false); };

/** [geometri, gölge düşürür mü, yapı kurulunca silinir mi, yalnız yakından mı çizilir] */
function sceneryGeos() {
  const stone = new Model(5); stone.rock(0.46, 0, 0.1, 0, '#a09a8e', { s: [1.15, 0.95, 1] }).rock(0.28, 0.36, 0.05, 0.24, '#aaa498').rock(0.21, -0.34, 0.03, 0.24, '#948e84').rock(0.1, 0.1, 0.02, 0.45, '#a59f93').rock(0.08, -0.42, 0.01, -0.12, '#a59f93');
  const ore = new Model(6); ore.rock(0.46, 0, 0.08, 0, '#6e6259', { s: [1.1, 0.95, 1] }).rock(0.27, 0.34, 0.05, -0.2, '#5f544c').rock(0.2, -0.32, 0.03, 0.26, '#776a5f'); for (const [x, y, z, r] of [[0.16, 0.36, 0.2, 0.15], [-0.22, 0.32, 0.12, 0.13], [0.02, 0.44, -0.12, 0.14], [0.32, 0.2, 0.06, 0.12], [-0.08, 0.2, 0.38, 0.12], [-0.3, 0.12, 0.3, 0.08], [0.4, 0.22, -0.18, 0.1]]) ore.rock(r, x, y, z, '#7c5540|rock');
  const crag = new Model(7); crag.rock(0.8, 0, 0.0, 0, '#87827a', { s: [1, 1.25, 0.9] }).rock(0.45, 0.6, -0.05, 0.25, '#7e7972').rock(0.3, -0.55, -0.04, 0.3, '#8d887f');
  const pebble = new Model(12); for (let i = 0; i < 5; i++) pebble.rock(0.035 + (i % 3) * 0.02, Math.cos(i * 1.7) * 0.22, 0.01, Math.sin(i * 1.7) * 0.22, '#9d978b');
  const flower = tuft(9, 3, 0.17, '#8fa257'); for (let i = 0; i < 6; i++) { const x = Math.cos(i * 1.9) * 0.15, z = Math.sin(i * 1.9) * 0.15, h = 0.13 + (i % 3) * 0.03; flower.cyl(0.004, 0.005, h, x, 0, z, '#6f8a35', { n: 3 }).ball(0.021, x, h, z, ['#e9e2cf', '#c2483a', '#d9b446'][i % 3], { s: [1, 0.5, 1], n: 5 }); }
  const bush = new Model(14); bush.bush(0.3, 0, -0.02, 0, '#5b7a31').bush(0.2, 0.28, -0.02, 0.12, '#668538');
  return [
    [pine(2, 2.05, 1.2, '#5f7a4c'), 1], [oak(3, 1.65, 1.3, '#667f3c'), 1], [cypress(4, 1.95, 0.62, '#4f6c3e'), 1], [oak(23, 1.4, 1.1, '#7f8a40'), 1], [pine(22, 1.65, 1.1, '#6d8450'), 1],
    [stone.build(), 1], [ore.build(), 1], [crag.build(), 1], [bush.build(), 1, 1], [tuft(8, 7, 0.23, '#8a9d50').build(), 0, 1, 1], [flower.build(), 0, 1, 1], [pebble.build(), 0, 1, 1], [tuft(15, 6, 0.3, '#94a055').build(), 0, 1, 1],
  ];
}

export class World {
  constructor(scene, map, env, grass = true) {
    this.scene = scene; this.map = map; this.group = new THREE.Group(); this.grassy = grass;
    scene.add(this.group); scene.environment = env; scene.environmentIntensity = 0.62;
    const N = map.size;
    this.V = Math.ceil(N / VIS);
    this.now = new Uint8Array(this.V ** 2); this.seen = new Uint8Array(this.V ** 2);
    this.fowBuf = new Uint8Array(this.V * this.V * 4); this.fowF = new Float32Array(this.V * this.V * 2);
    const tex = (b, n, f = THREE.RGBAFormat) => { const t = new THREE.DataTexture(b, n, n, f); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    G.uFow.value = this.fow = tex(this.fowBuf, this.V); G.uMap.value = N;
    G.uTerr.value = this.terr = tex(this.terrBuf = new Uint8Array(N * N * 4), N);
    G.uDirt.value = this.dirt = tex(this.dirtBuf = new Uint8Array((N * DIRT) ** 2), N * DIRT, THREE.RedFormat);
    this.terrain(); this.water(); this.scenery(); this.lights();
  }

  terrain() {
    const { map } = this, N = map.size, S = 2, field = (t) => { const f = new Float32Array(N * N); for (let i = 0; i < f.length; i++) f[i] = map.tiles[i] === t ? 1 : 0; return f; };
    const soft = (f, x, z) => { x = Math.min(N - 1.001, Math.max(0, x - 0.5)); z = Math.min(N - 1.001, Math.max(0, z - 0.5)); const i = x | 0, j = z | 0, a = x - i, b = z - j; return (f[j * N + i] * (1 - a) + f[j * N + i + 1] * a) * (1 - b) + (f[(j + 1) * N + i] * (1 - a) + f[(j + 1) * N + i + 1] * a) * b; };
    const FO = field(T.FOREST), ST = field(T.STONE), OR = field(T.ORE), r = rng(map.seed), W = N * S + 1, wob = new Float32Array(W * W); for (let i = 0; i < wob.length; i++) wob[i] = r() - 0.5;
    // Kayalık tepeler (üstünde yürünmez) hafifçe pürüzlendirilir
    const H = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const h = map.heightAt(i / S, j / S); H[j * W + i] = h + wob[j * W + i] * 0.5 * smooth(2.7, 3.6, h); }
    const at = (i, j) => H[Math.min(W - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))], mat = this.tmat = terrainMaterial(), n = new THREE.Vector3(), step = CH * S;
    for (let cz = 0; cz < W - 1; cz += step) for (let cx = 0; cx < W - 1; cx += step) {
      const w = Math.min(step, W - 1 - cx) + 1, d = Math.min(step, W - 1 - cz) + 1, pos = [], nor = [], col = [], w0 = [], w1 = [], idx = [];
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const gi = cx + i, gj = cz + j, x = gi / S, z = gj / S, h = H[gj * W + gi]; pos.push(x, h, z);
        n.set((at(gi - 2, gj) - at(gi + 2, gj)) * 0.5, 4 / S * 0.5, (at(gi, gj - 2) - at(gi, gj + 2)) * 0.5).normalize(); nor.push(n.x, n.y, n.z);
        const slope = 1 - n.y, fo = soft(FO, x, z), st = soft(ST, x, z), or = soft(OR, x, z), sand = smooth(0.86, 0.6, h + wob[gj * W + gi] * 0.08), rock = Math.max(smooth(0.14, 0.3, slope), smooth(2.35, 3.1, h)) * (1 - sand), dirt = Math.max(st * 0.55, or * 0.9) * (1 - rock), rr = Math.max(rock, st * 0.55), land = Math.max(0, 1 - sand - rock);
        w0.push(land * (1 - fo) * (1 - Math.min(1, dirt * 1.1)), land * fo * 0.25, dirt, sand); w1.push(rr, land * fo);
        const dry = 1 + wob[gj * W + gi] * 0.05, under = smooth(0.3, -0.7, h), snow = 1 + smooth(3.6, 5.6, h) * 0.55; col.push((1 + or * 0.28) * dry * snow * (1 - under * 0.5), (1 - or * 0.1) * dry * snow * (1 - under * 0.32), (1 - or * 0.3) * dry * snow * (1 - under * 0.34));
      }
      for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
      const g = new THREE.BufferGeometry(); g.setIndex(idx); for (const [k, v, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aW0', w0, 4], ['aW1', w1, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
      g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = g.boundingSphere.radius > 0 && Math.max(...pos.filter((_, k) => k % 3 === 1)) > 1.9; this.group.add(m);
    }
  }

  water() {
    const N = this.map.size, W = N + 1;
    const half = new Uint16Array(W * W);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.map.heights[i]);
    const ht = this.ht = new THREE.DataTexture(half, W, W, THREE.RedFormat, THREE.HalfFloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(N * 6, N * 6).rotateX(-Math.PI / 2).translate(N / 2, WATER_LEVEL, N / 2), waterMaterial(ht, N, WATER_LEVEL));
    m.receiveShadow = true; m.renderOrder = 1;
    this.group.add(m);
  }

  scenery() {
    const { map } = this, N = map.size, r = rng(map.seed + 5), mat = sceneryMaterial(), dep = sceneryDepth(), geos = sceneryGeos(), K = Math.ceil(N / CH), lists = geos.map(() => Array.from({ length: K * K }, () => []));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const t = map.tiles[j * N + i], put = (k, s, spread = 0.7, c = 0.16) => { const x = i + 0.5 + (r() - 0.5) * spread, z = j + 0.5 + (r() - 0.5) * spread, v = 1 + (r() - 0.5) * c * 2, u = 1 + (r() - 0.5) * c; lists[k][((j / CH) | 0) * K + ((i / CH) | 0)].push([x, map.heightAt(x, z) - 0.03, z, r() * 6.28, s, v * u, v, v * (2 - u)]); };
      if (t === T.FOREST) {
        // Orman türü bölgeye göre değişir
        const zone = Math.sin(i * 0.13 + map.seed) + Math.cos(j * 0.11 - map.seed), k = r() < 0.78 ? (zone > 0.3 ? (r() < 0.6 ? 0 : 4) : zone > -0.8 ? (r() < 0.6 ? 1 : 3) : 2) : (r() * 5) | 0;
        put(k, 0.88 + r() * 0.5); if (r() < 0.45) put([0, 1, 2, 3, 4][(r() * 5) | 0], 0.55 + r() * 0.35, 1); if (r() < 0.25) put(8, 0.5 + r() * 0.5, 1); if (r() < 0.3) put(12, 0.7 + r() * 0.5, 1);
      } else if (t === T.STONE) { put(5, 0.95 + r() * 0.35, 0.3, 0.06); put(11, 1 + r(), 1, 0.05); }
      else if (t === T.ORE) { put(6, 0.95 + r() * 0.35, 0.3, 0.06); if (r() < 0.6) put(11, 1 + r(), 1, 0.05); }
      else if (t === T.ROCK && r() < 0.16) put(7, 0.5 + r() * 0.8, 0.8, 0.08);
      else if (t === T.GRASS && map.heightAt(i + 0.5, j + 0.5) > 0.82) {
        const lush = 0.5 + 0.5 * Math.sin(i * 0.31 + map.seed) * Math.cos(j * 0.27 + map.seed * 0.7), n = lush > 0.62 ? 3 : lush > 0.35 ? 2 : r() < 0.6 ? 1 : 0; for (let k = 0; k < n; k++) put(r() < 0.82 ? 9 : 12, 0.65 + r() * 0.7, 1, 0.14);
        const q = r(); if (q < 0.035) put(10, 0.9 + r() * 0.5, 1, 0.02); else if (q < 0.05) put(11, 1, 1, 0.05); else if (q < 0.058) put(8, 0.5 + r() * 0.4, 0.6);
      }
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    this.tufts = []; this.small = [];
    lists.forEach((cells, k) => cells.forEach((l) => {
      if (!l.length) return; const [g, shadow, clear, small] = geos[k];
      const m = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach(([x, y, z, a, s, cr, cg, cb], i) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, a), S.setScalar(s))); m.setColorAt(i, c.setRGB(cr, cg, cb)); });
      m.castShadow = !!shadow; m.receiveShadow = true; m.customDepthMaterial = dep; m.computeBoundingSphere();
      this.group.add(m); if (clear) this.tufts.push({ m, l }); if (small) this.small.push(m);
    }));
    this.grass(this.grassy);
  }
  grass(on) { this.grassy = on; for (const m of this.small) m.visible = on && !this.far; }
  /** Yapı kurulan yerdeki otları kaldırır. */
  clearTufts(x0, z0, size) {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), e = 0.25;
    for (const { m, l } of this.tufts) { const b = m.boundingSphere; if (Math.hypot(b.center.x - x0, b.center.z - z0) > b.radius + size + 1) continue; l.forEach(([x, , z], i) => { if (x > x0 - e && x < x0 + size + e && z > z0 - e && z < z0 + size + e) { m.setMatrixAt(i, zero); m.instanceMatrix.needsUpdate = true; } }); }
  }

  lights() {
    this.sun = new THREE.DirectionalLight('#ffe4bd', 3.7);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.025;
    this.group.add(this.sun, this.sun.target);
  }
  shadowSize(n) { const s = this.sun.shadow; if (s.mapSize.x === n) return; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  /** Gölge kamerasını görüş alanına oturtur; titreme olmasın diye ızgaraya yuvarlar. */
  aimSun(x, z, dist) {
    const r = Math.min(75, 7 + dist * 1.0), cam = this.sun.shadow.camera, step = (r * 2) / 512;
    const sx = Math.round(x / step) * step, sz = Math.round(z / step) * step;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx - 47, 56, sz + 26);
    if (Math.abs(cam.right - r) > 0.5) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 5; cam.far = 170; cam.updateProjectionMatrix(); }
    const far = dist > 44; if (far !== !!this.far) { this.far = far; this.grass(this.grassy); }
  }

  /** Yapıların çevresi ve merkeze giden yollar zamanla çıplak toprağa döner. list: {x, z, size, type, o} */
  setPaths(list) {
    const W = this.map.size * DIRT, b = this.dirtBuf; b.fill(0);
    const dab = (x, z, r, v) => { x *= DIRT; z *= DIRT; r *= DIRT; for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(W - 1, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(W - 1, x + r); i++) { const k = v * smooth(1, 0.45, Math.hypot(i + 0.5 - x, j + 0.5 - z) / r), q = j * W + i; if (k > b[q]) b[q] = k; } };
    const home = new Map(list.filter((q) => q.type === 'center').map((q) => [q.o, q]));
    for (const q of list) {
      if (q.type === 'wall') { dab(q.x, q.z, 0.95, 150); continue; }
      const e = q.size / 2; for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) dab(q.x + i * e * 0.55, q.z + k * e * 0.55, e * 0.62 + 0.55, 225);
      const h = home.get(q.o); if (!h || h === q || q.type === 'farm') continue;
      const x0 = q.x, z0 = q.z + e + 0.25, dx = h.x - x0, dz = h.z + 2.4 - z0, L = Math.hypot(dx, dz); if (L > 26) continue;
      for (let t = 0; t < L; t += 0.3) { const k = t / L, w = Math.sin(k * Math.PI) * Math.sin(t * 0.55 + q.x) * 0.45; dab(x0 + dx * k - (dz / L) * w, z0 + dz * k + (dx / L) * w, 0.62, 165); }
    }
    this.dirt.needsUpdate = true;
    // Çiğnenen yerde ot kalmaz
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (const t of this.tufts) { t.off ||= new Uint8Array(t.l.length); let n = 0; t.l.forEach(([x, , z], i) => { if (!t.off[i] && b[((z * DIRT) | 0) * W + ((x * DIRT) | 0)] > 95) { t.off[i] = 1; t.m.setMatrixAt(i, zero); n++; } }); if (n) t.m.instanceMatrix.needsUpdate = true; }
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
    this.sun.shadow.map?.dispose(); this.fow.dispose(); this.terr.dispose(); this.dirt.dispose(); this.ht.dispose();
  }
}

export function sceneBase() {
  const s = new THREE.Scene();
  s.background = MIST.clone().multiplyScalar(0.9);
  return s;
}

/** Gökyüzü ışığı: mavi kubbe, güneş çevresinde sıcak parıltı, alttan toprak yansıması. */
export function skyLight(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), m = new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD), sun = normalize(vec3(-47.0,56.0,26.0)); float h = d.y, s = max(0.0, dot(d,sun));
      vec3 c = mix(vec3(0.92,0.98,1.05), vec3(0.20,0.42,0.86), pow(clamp(h,0.0,1.0),0.55)); c = mix(c, vec3(1.9,1.35,0.8), pow(s,7.0)*0.45) + vec3(5.0,4.0,2.6)*pow(s,120.0);
      float cl = sin(d.x*5.0+1.0)*sin(d.z*4.0+d.x*3.0)+0.35*sin(d.x*13.0)*sin(d.z*11.0); c = mix(c, vec3(1.35), smoothstep(0.35,0.9,cl)*step(0.0,h)*0.5);
      c = mix(vec3(0.17,0.155,0.10), c, smoothstep(-0.12,0.06,h)); gl_FragColor = vec4(c,1.0); }`,
  });
  s.add(new THREE.Mesh(g, m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02); p.dispose(); g.dispose(); m.dispose();
  return t.texture;
}
