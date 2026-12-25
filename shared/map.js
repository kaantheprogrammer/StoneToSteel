// Tohumdan (seed) üretilen ada haritası. Sunucu ve istemci aynı tohumla aynı haritayı üretir.
// Harita oyuncu sayısı kadar dönel simetriktir: herkesin çevresinde aynı kaynaklar bulunur.

import { BUILDINGS, territoryRadius } from './config.js';

export const T = { GRASS: 0, WATER: 1, FOREST: 2, STONE: 3, ORE: 4, ROCK: 5 };
export const WATER_LEVEL = 0.25;
const DEPOSIT_TILE = { forest: T.FOREST, stone: T.STONE, ore: T.ORE };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const h = (x, y) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return (((n ^ (n >>> 16)) >>> 0) / 4294967296) * 2 - 1;
  };
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => noise(x, y) * 0.65 + noise(x * 2.1 + 7.3, y * 2.1 - 3.1) * 0.35;
}

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const mapSizeFor = (n) => (n <= 2 ? 92 : n <= 4 ? 116 : n <= 6 ? 142 : 168);

export function generateMap(seed, players) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const m = build(seed + attempt * 7919, players, attempt);
    if (connected(m)) { m.seed = seed; m.players = players; return m; }
  }
  throw new Error('Harita üretilemedi');
}

function build(seed, n, attempt) {
  const N = mapSizeFor(n), C = N / 2;
  const rand = rng(seed);
  const nCoast = makeNoise(seed + 1), nHill = makeNoise(seed + 2), nLake = makeNoise(seed + 3);
  const nMtn = makeNoise(seed + 4), nTree = makeNoise(seed + 5), nBlob = makeNoise(seed + 6);
  const base = rand() * Math.PI * 2;
  const R = C * 0.62;

  const cs = [], sn = [];
  for (let k = 0; k < n; k++) { cs.push(Math.cos((k * 2 * Math.PI) / n)); sn.push(Math.sin((k * 2 * Math.PI) / n)); }
  // n döndürülmüş örneğin ortalaması: dikişsiz, dönel simetrik gürültü
  const sym = (ns, x, z, f) => {
    let s = 0;
    for (let k = 0; k < n; k++) s += ns((x * cs[k] - z * sn[k]) * f + 31.7, (x * sn[k] + z * cs[k]) * f + 11.3);
    const w = Math.min(1, Math.hypot(x, z) * f * 0.6);
    return s / Math.pow(n, 1 - 0.5 * w);
  };

  const starts = [];
  for (let k = 0; k < n; k++) {
    const a = base + (k * 2 * Math.PI) / n;
    starts.push({ x: Math.round(C + Math.cos(a) * R), z: Math.round(C + Math.sin(a) * R), a });
  }
  const startDist = (x, z) => { let d = 1e9; for (const s of starts) d = Math.min(d, Math.hypot(x - s.x, z - s.z)); return d; };

  const W = N + 1;
  const heights = new Float32Array(W * W);
  const ease = attempt * 0.05; // bağlantı kurulamazsa göl/dağ azalt
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i - C, z = j - C;
    const r = Math.hypot(x, z) / C;
    const coast = 0.9 - r - 0.07 * sym(nCoast, x, z, 0.07);
    let h = coast > 0 ? 0.9 * smooth(0, 0.07, coast) : Math.max(-2.5, coast * 22);
    const land = smooth(0.04, 0.14, coast);
    if (land > 0) {
      const flat = smooth(11, 18, startDist(i, j)) * smooth(7, 13, Math.hypot(x, z)) * land;
      h += Math.max(0, sym(nHill, x, z, 0.06) + 0.1) * 1.3 * flat;
      h -= smooth(0, 0.16, sym(nLake, x, z, 0.055) - 0.44 - ease) * 2.4 * flat;
      h += smooth(0, 0.3, sym(nMtn, x, z, 0.075) - 0.4 - ease) * 5.5 * flat;
    }
    heights[j * W + i] = h;
  }

  const tiles = new Uint8Array(N * N);
  const hAt = (x, z) => {
    const i = Math.min(N - 1, Math.max(0, Math.floor(x))), j = Math.min(N - 1, Math.max(0, Math.floor(z)));
    const fx = Math.min(1, Math.max(0, x - i)), fz = Math.min(1, Math.max(0, z - j));
    const a = heights[j * W + i], b = heights[j * W + i + 1], c = heights[(j + 1) * W + i], d = heights[(j + 1) * W + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };

  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = hAt(i + 0.5, j + 0.5), x = i + 0.5 - C, z = j + 0.5 - C;
    let t = T.GRASS;
    if (h < 0.42) t = T.WATER;
    else if (h > 2.7) t = T.ROCK;
    else if (h > 0.7 && startDist(i, j) > 15 && Math.hypot(x, z) > 9 && sym(nTree, x, z, 0.11) > 0.3 + attempt * 0.03) t = T.FOREST;
    tiles[j * N + i] = t;
  }

  // Her başlangıcın çevresine aynı düzende kaynak öbekleri
  const j1 = rand() * 0.5 - 0.25, side = rand() < 0.5 ? 1 : -1;
  const blobs = [
    [T.FOREST, 10, side * (1.7 + j1), 2.9], [T.FOREST, 11, side * (-2.0 + j1), 2.9], [T.FOREST, 12.5, Math.PI + j1, 2.6],
    [T.STONE, 8.5, side * (0.75 + j1), 1.75], [T.ORE, 8.8, side * (-0.7 + j1), 1.75],
    [T.STONE, 15, side * (-1.25 + j1), 1.9], [T.ORE, 15.5, side * (1.2 + j1), 1.9],
  ];
  const paint = (cx, cz, rad, type, key) => {
    for (let j = Math.floor(cz - rad - 2); j <= cz + rad + 2; j++) for (let i = Math.floor(cx - rad - 2); i <= cx + rad + 2; i++) {
      if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
      const t = tiles[j * N + i];
      if (t === T.WATER || t === T.ROCK) continue;
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz;
      if (Math.hypot(dx, dz) / rad + 0.22 * nBlob(dx * 0.7 + key * 9, dz * 0.7) < 1) tiles[j * N + i] = type;
    }
  };
  for (const s of starts) {
    blobs.forEach(([type, r, phi, rad], key) => {
      const a = s.a + Math.PI + phi;
      paint(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, rad, type, key);
    });
  }
  // Haritanın ortasında paylaşılamayan zengin yataklar
  const ring = n <= 4 ? n * 2 : n; // kalabalık haritada halka merkezi kapatmasın
  for (let k = 0; k < ring; k++) {
    const a = base + ((k + 0.5) * 2 * Math.PI) / ring;
    paint(C + Math.cos(a) * 5.6, C + Math.sin(a) * 5.6, 1.25, k % 2 ? T.STONE : T.ORE, 3);
  }

  return { size: N, tiles, heights, starts, heightAt: hAt };
}

function connected(m) {
  const N = m.size, seen = new Uint8Array(N * N);
  const s0 = m.starts[0], q = [s0.z * N + s0.x];
  if (m.tiles[q[0]] !== T.GRASS) return false;
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % N;
    for (const d of [1, -1, N, -N]) {
      const k = c + d;
      if (k < 0 || k >= N * N || (d === 1 && x === N - 1) || (d === -1 && x === 0)) continue;
      if (!seen[k] && m.tiles[k] === T.GRASS) { seen[k] = 1; q.push(k); }
    }
  }
  if (!seen[(N / 2) * N + N / 2]) return false;
  return m.starts.every((s) => {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (!seen[(s.z + dz) * N + s.x + dx]) return false;
    return true;
  });
}

/** Kaynak yapısının konuma göre verimi (0.35 – 1.25). */
export function depositEfficiency(map, type, cx, cz) {
  const d = BUILDINGS[type];
  if (!d.deposit) return 1;
  const want = DEPOSIT_TILE[d.deposit], R = 4.2, N = map.size;
  let count = 0;
  for (let j = Math.floor(cz - R); j <= cz + R; j++) for (let i = Math.floor(cx - R); i <= cx + R; i++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    if (map.tiles[j * N + i] === want && Math.hypot(i + 0.5 - cx, j + 0.5 - cz) <= R) count++;
  }
  return Math.min(1.25, 0.35 + d.perTile * count);
}

/**
 * Yapı yerleştirme kuralı. `own`: oyuncunun yapıları [{type,cx,cz,done}], `occupied(i)`: karo dolu mu.
 * Uygunsa null, değilse Türkçe gerekçe döner.
 */
export function placementError(map, own, age, occupied, type, tx, tz) {
  const d = BUILDINGS[type], N = map.size;
  if (tx < 0 || tz < 0 || tx + d.size > N || tz + d.size > N) return 'Harita dışı';
  for (let j = 0; j < d.size; j++) for (let i = 0; i < d.size; i++) {
    const k = (tz + j) * N + tx + i;
    if (map.tiles[k] !== T.GRASS) return 'Bu zemine kurulamaz';
    if (occupied(k)) return 'Burada başka bir yapı var';
  }
  const cx = tx + d.size / 2, cz = tz + d.size / 2;
  for (const b of own) {
    if (!b.done) continue;
    const r = territoryRadius(b.type, age);
    if (r && Math.hypot(b.cx - cx, b.cz - cz) <= r) return null;
  }
  return 'Toprağının dışında';
}
