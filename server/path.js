// Izgara üzerinde A* ve görüş hattı kontrolü.
import { T } from '../shared/map.js';

export const OCC = { NONE: 0, SOLID: 1, WALL: 2, GATE: 3, WALK: 4 };
const BREACH_COST = 16; // düşman surunu kırarak geçmenin yol maliyeti (karo cinsinden)

export class PathGrid {
  constructor(map) {
    const n = map.size * map.size;
    this.N = map.size;
    this.terrain = Uint8Array.from(map.tiles, (t) => (t === T.GRASS ? 0 : 1));
    this.occ = new Int32Array(n);      // yapı id
    this.kind = new Uint8Array(n);     // OCC türü
    this.team = new Int8Array(n).fill(-1);
    this.g = new Float32Array(n);
    this.parent = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.run = 0;
    this.heap = new Int32Array(n * 4);
    this.heapF = new Float32Array(n * 4);
    this.heapN = 0;
  }

  setBuilding(b, kind) {
    for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) {
      const k = (b.tz + j) * this.N + b.tx + i;
      this.occ[k] = kind ? b.id : 0;
      this.kind[k] = kind;
      this.team[k] = kind ? b.team : -1;
    }
  }

  /** Karodan geçiş maliyeti; 0 = geçilemez. */
  cost(k, team, allowId) {
    if (this.terrain[k]) return 0;
    const kd = this.kind[k];
    if (kd === OCC.NONE || kd === OCC.WALK) return 1;
    if (this.occ[k] === allowId) return 1;
    if (this.team[k] === team) return kd === OCC.GATE ? 1 : 0;
    return kd === OCC.SOLID ? 0 : BREACH_COST;
  }

  /** Birlik bu noktada durabilir mi (sur kırma dahil değil). */
  free(x, z, team, allowId = 0) {
    const i = x | 0, j = z | 0;
    if (x < 0 || z < 0 || i >= this.N || j >= this.N) return false;
    return this.cost(j * this.N + i, team, allowId) === 1;
  }

  /** İki nokta arası, birlik genişliğiyle engelsiz mi. */
  clear(ax, az, bx, bz, team, allowId = 0, half = 0.28) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
    if (d < 0.01) return true;
    const steps = Math.ceil(d / 0.35), nx = (-dz / d) * half, nz = (dx / d) * half;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, x = ax + dx * t, z = az + dz * t;
      if (!this.free(x + nx, z + nz, team, allowId) || !this.free(x - nx, z - nz, team, allowId)) return false;
    }
    return true;
  }

  push(k, f) {
    const { heap: h, heapF: hf } = this;
    let i = this.heapN++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hf[p] <= f) break;
      h[i] = h[p]; hf[i] = hf[p]; i = p;
    }
    h[i] = k; hf[i] = f;
  }

  pop() {
    const { heap: h, heapF: hf } = this;
    const top = h[0], n = --this.heapN, k = h[n], f = hf[n];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && hf[c + 1] < hf[c]) c++;
      if (hf[c] >= f) break;
      h[i] = h[c]; hf[i] = hf[c]; i = c;
    }
    h[i] = k; hf[i] = f;
    return top;
  }

  /**
   * Yolu [x,z,x,z,...] olarak döner. Hedefe varılamıyorsa en yakın noktaya götürür.
   * allowId: hedef yapı (ayak izi geçilebilir sayılır).
   */
  find(sx, sz, gx, gz, team, allowId = 0, maxNodes = 14000) {
    const N = this.N;
    const cl = (v) => Math.min(N - 1, Math.max(0, v | 0));
    const si = cl(sx), sj = cl(sz), gi = cl(gx), gj = cl(gz);
    const start = sj * N + si, goal = gj * N + gi;
    if (start === goal) return [gx, gz];
    const run = ++this.run;
    this.heapN = 0;
    const H = (k) => {
      const dx = Math.abs((k % N) - gi), dz = Math.abs(((k / N) | 0) - gj);
      return dx > dz ? dx + 0.414 * dz : dz + 0.414 * dx;
    };
    this.g[start] = 0; this.stamp[start] = run; this.parent[start] = -1;
    this.push(start, H(start));
    let best = start, bestH = H(start), nodes = 0, found = false;
    while (this.heapN > 0 && nodes++ < maxNodes) {
      const c = this.pop();
      if (this.closed[c] === run) continue;
      this.closed[c] = run;
      if (c === goal) { found = true; break; }
      const h = H(c);
      if (h < bestH) { bestH = h; best = c; }
      const cx = c % N, cz = (c / N) | 0, cg = this.g[c];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const k = nz * N + nx;
        if (this.closed[k] === run) continue;
        const pc = this.cost(k, team, allowId);
        if (!pc) continue;
        if (dx && dz && (pc > 1 || this.cost(cz * N + nx, team, allowId) !== 1 || this.cost(nz * N + cx, team, allowId) !== 1)) continue;
        const ng = cg + (dx && dz ? 1.414 : 1) * pc;
        if (this.stamp[k] !== run || ng < this.g[k]) {
          this.g[k] = ng; this.stamp[k] = run; this.parent[k] = c;
          this.push(k, ng + H(k));
        }
      }
    }
    const raw = [];
    for (let k = found ? goal : best; k !== start && k !== -1; k = this.parent[k]) raw.push(k);
    raw.reverse();
    if (!raw.length) return [];
    // İp germe: görüş hattı olan ara noktaları at
    const out = [];
    const px = (k) => (k % N) + 0.5, pz = (k) => ((k / N) | 0) + 0.5;
    let ax = sx, az = sz;
    for (let i = 0; i < raw.length; i++) {
      const nxt = raw[i + 1];
      if (nxt !== undefined && this.clear(ax, az, px(nxt), pz(nxt), team, allowId)) continue;
      ax = px(raw[i]); az = pz(raw[i]);
      out.push(ax, az);
    }
    if (found) {
      const bx = out.length >= 4 ? out[out.length - 4] : sx, bz = out.length >= 4 ? out[out.length - 3] : sz;
      if (this.clear(bx, bz, gx, gz, team, allowId)) { out[out.length - 2] = gx; out[out.length - 1] = gz; }
    }
    return out;
  }

  /** (x,z) çevresinde birbirinden ayrık n tane boş durma noktası (düzen). */
  slots(x, z, n, team, gap = 0.95) {
    const out = [];
    for (let r = 0; out.length < n * 2 && r < 14; r++) {
      if (r === 0) { if (this.free(x, z, team)) out.push([x, z]); continue; }
      const cnt = Math.round(2 * Math.PI * r);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2, px = x + Math.cos(a) * r * gap, pz = z + Math.sin(a) * r * gap;
        if (this.free(px, pz, team) && this.free(px + 0.3, pz, team) && this.free(px - 0.3, pz, team)) out.push([px, pz]);
      }
      if (out.length >= n) break;
    }
    return out;
  }
}
