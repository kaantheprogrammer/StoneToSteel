// Sunucudan gelen paketlerle güncellenen istemci dünyası.
import * as THREE from 'three';
import { BUILDINGS, BUILDING_KEYS, UNIT_KEYS } from '../../shared/config.js';
import { generateMap } from '../../shared/map.js';

export class State {
  constructor(start) {
    this.map = generateMap(start.seed, start.players.length);
    this.N = this.map.size;
    this.you = start.you; this.settings = start.settings; this.solo = start.solo; this.code = start.code;
    this.players = start.players.map((p, i) => ({ ...p, id: i, age: 1, alive: true, score: 0, pop: 0, afk: false, tint: new THREE.Color(p.color) }));
    this.units = new Map(); this.buildings = new Map(); this.occ = new Int32Array(this.N ** 2);
    this.me = null; this.time = 0; this.at = performance.now(); this.peace = start.settings.peace * 60; this.over = null;
    this.bver = 0; // yapı listesi her değiştiğinde artar
    this.onEvent = () => {}; this.onDeath = () => {}; this.onPlaced = () => {};
    this.gone = new Map(); // bu pakette yıkılan yapılar (enkaz için)
  }
  get mine() { return this.players[this.you]; }
  get team() { return this.mine.team; }
  ally(o) { return this.players[o].team === this.team; }
  /** Son paketten bu yana geçen oyun süresi (sn). */
  since(at) { return ((performance.now() - at) / 1000) * (this.settings.speed || 1); }

  apply(m) {
    const now = performance.now();
    this.time = m.t; this.at = now;
    if (m.pl) {
      m.pl.forEach(([age, alive, score, pop, afk], i) => { const p = this.players[i]; if (p.age !== age || p.alive !== !!alive) this.bver++; Object.assign(p, { age, alive: !!alive, score, pop, afk: !!afk }); });
      this.peace = m.pe;
    }
    if (m.me) {
      if (this.mine.age !== m.me.age) { this.mine.age = m.me.age; this.bver++; }
      this.me = m.me;
    }
    if (m.a) for (let i = 0; i < m.a.length; i += 7) {
      const [id, o, l, x, z, hp, s] = m.a.slice(i, i + 7), d = ((s >> 2) / 32) * Math.PI;
      this.units.set(id, { id, o, line: UNIT_KEYS[l], x: x / 50, z: z / 50, px: x / 50, pz: z / 50, rx: x / 50, rz: z / 50, t0: now, hp, dir: d, rdir: d, st: s & 3, ph: id * 1.7, mv: 0, atk: -9 });
    }
    if (m.u) for (let i = 0; i < m.u.length; i += 5) {
      const u = this.units.get(m.u[i]);
      if (!u) continue;
      u.px = u.rx; u.pz = u.rz; u.x = m.u[i + 1] / 50; u.z = m.u[i + 2] / 50; u.t0 = now; u.hp = m.u[i + 3];
      u.dir = ((m.u[i + 4] >> 2) / 32) * Math.PI; u.st = m.u[i + 4] & 3;
    }
    if (m.e) for (const e of m.e) if (e.k === 'die') { const u = this.units.get(e.id); if (u) { this.onDeath(u); this.units.delete(e.id); } }
    if (m.g) for (const id of m.g) this.units.delete(id);
    if (m.b) for (const o of m.b) {
      const old = this.buildings.get(o.id), type = BUILDING_KEYS[o.t], size = BUILDINGS[type].size;
      const b = Object.assign(old || { id: o.id, atk: -9, dmg: -9 }, { o: o.o, type, tx: o.x, tz: o.z, size, cx: o.x + size / 2, cz: o.z + size / 2, level: o.l, at: now });
      if (old && o.hp < old.hp) b.dmg = now;
      b.hp = o.hp; b.done = o.p === undefined; b.p = o.p ?? 1; b.d = o.d; b.up = o.up; b.eff = o.e; b.rp = o.rp; b.q = o.q; b.qt = o.qt; b.bl = o.bl; b.rs = o.rs; b.rally = o.r;
      if (!old) { this.buildings.set(o.id, b); this.fill(b, b.id); this.onPlaced(b); }
      this.bver++;
    }
    if (m.rb) for (const id of m.rb) { const b = this.buildings.get(id); if (b) { this.gone.set(id, b); this.fill(b, 0); this.buildings.delete(id); this.bver++; } }
    if (m.e) for (const e of m.e) this.onEvent(e);
    this.gone.clear();
  }
  fill(b, v) { for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) { const k = (b.tz + j) * this.N + b.tx + i; if (v || this.occ[k] === b.id) this.occ[k] = v; } }

  own(filter) { const out = []; for (const b of this.buildings.values()) if (b.o === this.you && (!filter || filter(b))) out.push(b); return out; }
  center() { return this.own((b) => b.type === 'center')[0] || null; }
}
