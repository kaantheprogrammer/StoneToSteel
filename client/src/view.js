// 3D görünüm: kamera, birlik ve yapıların çizimi, seçme (picking).
import * as THREE from 'three';
import { BUILDINGS, trainSpeed, UNITS } from '../../shared/config.js';
import { Fx } from './render/fx.js';
import { geo } from './render/models.js';
import { Pool } from './render/pool.js';
import { G, entityDepth, entityMaterial } from './render/shader.js';
import { World, sceneBase } from './render/world.js';

const US = 1.15; // birlik ölçeği
const WHITE = new THREE.Color('#ffffff'), GOOD = new THREE.Color('#63d471'), MID = new THREE.Color('#f2c14e'), BAD = new THREE.Color('#ff5b45'), WORK = new THREE.Color('#58c7e8');
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
export const hpColor = (h) => (h > 0.6 ? GOOD : h > 0.3 ? MID : BAD);

export class Engine {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
    this.scale = Math.min(devicePixelRatio, 1.75);
    this.mat = entityMaterial(); this.depth = entityDepth();
    this.ghostMat = entityMaterial(false); this.ghostMat.transparent = true; this.ghostMat.opacity = 0.7; this.ghostMat.depthWrite = false;
    this.slow = 0;
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.r.setPixelRatio(this.scale); this.r.setSize(this.w, this.h);
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix();
  }
  /** Kare hızı uzun süre düşükse çözünürlüğü kademeli azaltır. */
  adapt(dt) {
    this.slow = dt > 0.03 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 4 && this.scale > 0.8) { this.scale = Math.max(0.8, this.scale - 0.25); this.slow = 0; this.resize(); }
  }
}

export class View {
  constructor(engine, state) {
    this.eng = engine; this.s = state; this.cam = engine.cam;
    this.scene = sceneBase();
    this.world = new World(this.scene, state.map);
    this.fx = new Fx(this.scene, engine.mat, engine.depth);
    this.pools = new Map(); this.corpses = [];
    this.sel = new Set(); this.selB = 0; this.hover = null; this.ghost = null; this.bver = -1; this.seeT = 0;
    this.look = { x: 0, z: 0, yaw: 0, dist: 26 }; this.goal = { ...this.look }; this.shake = 0;
    state.onDeath = (u) => this.corpses.push({ ...u, t: 0 });
    state.onPlaced = (b) => this.world.clearTufts(b.tx, b.tz, b.size);
  }
  jump(x, z, hard) { this.goal.x = x; this.goal.z = z; if (hard) Object.assign(this.look, this.goal); }
  h(x, z) { return this.s.map.heightAt(x, z); }
  pool(key, ghost) {
    const k = ghost ? 'g' + key : key;
    let p = this.pools.get(k);
    if (!p) { p = new Pool(this.scene, geo(key), ghost ? this.eng.ghostMat : this.eng.mat, ghost ? null : this.eng.depth, { shadow: !ghost }); p.begin(); this.pools.set(k, p); }
    return p;
  }

  // ------------------------------------------------------------ Seçme
  ray(px, py) {
    V.set((px / this.eng.w) * 2 - 1, 1 - (py / this.eng.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize();
    return V.clone();
  }
  groundAt(px, py, lift = 0) {
    const d = this.ray(px, py), o = this.cam.position;
    if (d.y > -0.02) return null;
    let y = 0.9 + lift, x = 0, z = 0;
    for (let i = 0; i < 6; i++) { const t = (y - o.y) / d.y; x = o.x + d.x * t; z = o.z + d.z * t; y = Math.max(0.25, this.h(x, z)) + lift; }
    return { x, z };
  }
  project(x, y, z) {
    V.set(x, y, z).project(this.cam);
    return { x: ((V.x + 1) / 2) * this.eng.w, y: ((1 - V.y) / 2) * this.eng.h, ok: V.z < 1 };
  }
  unitAt(px, py) {
    let best = null, bd = 1e9;
    const ppu = this.eng.h / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    for (const u of this.s.units.values()) {
      const y = this.h(u.rx, u.rz) + 0.5, p = this.project(u.rx, y, u.rz);
      if (!p.ok) continue;
      const r = Math.max(13, ((UNITS[u.line].pop > 1 ? 0.75 : 0.55) * ppu) / V2.set(u.rx, y, u.rz).distanceTo(this.cam.position));
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < r && d < bd) { bd = d; best = u; }
    }
    return best;
  }
  buildingAt(px, py) {
    for (const lift of [2.4, 1.8, 1.2, 0.6, 0]) {
      const g = this.groundAt(px, py, lift);
      if (!g || g.x < 0 || g.z < 0 || g.x >= this.s.N || g.z >= this.s.N) continue;
      const b = this.s.buildings.get(this.s.occ[(g.z | 0) * this.s.N + (g.x | 0)]);
      if (b && (lift === 0 || geo(this.bkey(b)).userData.height > lift)) return b;
    }
    return null;
  }
  unitsIn(x0, y0, x1, y1) {
    const out = [];
    for (const u of this.s.units.values()) {
      if (u.o !== this.s.you) continue;
      const p = this.project(u.rx, this.h(u.rx, u.rz) + 0.4, u.rz);
      if (p.ok && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) out.push(u);
    }
    return out;
  }
  bkey(b) { return `b/${b.type}/${Math.max(BUILDINGS[b.type].age, this.s.players[b.o].age)}/${b.level >= 3 ? 1 : 0}`; }

  // ------------------------------------------------------------ Kare
  frame(dt, t) {
    const { s, world, fx, look, goal, cam } = this, now = performance.now(), spd = s.settings.speed || 1;
    G.uTime.value = t;
    const N = s.N, k = Math.min(1, dt * 10);
    goal.x = Math.min(N - 4, Math.max(4, goal.x)); goal.z = Math.min(N - 4, Math.max(4, goal.z)); goal.dist = Math.min(62, Math.max(9, goal.dist));
    for (const q of ['x', 'z', 'yaw', 'dist']) look[q] += (goal[q] - look[q]) * k;
    const pitch = 0.82 + Math.min(1, (look.dist - 9) / 45) * 0.24, y0 = Math.max(0.3, this.h(look.x, look.z));
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = this.shake * this.shake * 0.35, jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    cam.position.set(look.x + Math.sin(look.yaw) * Math.cos(pitch) * look.dist + jx, y0 + Math.sin(pitch) * look.dist + jy, look.z + Math.cos(look.yaw) * Math.cos(pitch) * look.dist);
    cam.lookAt(look.x + jx, y0, look.z); cam.updateMatrixWorld();
    world.aimSun(look.x, look.z, look.dist);

    this.seeT -= dt;
    if (this.seeT <= 0 && !world.open) {
      this.seeT = 0.25;
      const eyes = [];
      for (const u of s.units.values()) if (s.ally(u.o)) eyes.push([u.x, u.z, 9 + (UNITS[u.line].cls === 'atli' ? 2 : 0)]);
      for (const b of s.buildings.values()) if (s.ally(b.o)) eyes.push([b.cx, b.cz, b.done ? BUILDINGS[b.type].sight || 9 : 4]);
      world.see(eyes);
    }
    world.updateFow(dt);
    if (this.bver !== s.bver) {
      this.bver = s.bver;
      world.setTerritory([...s.buildings.values()].filter((b) => b.done).map((b) => ({ x: b.cx, z: b.cz, type: b.type, age: s.players[b.o].age, color: s.players[b.o].tint })));
    }

    for (const p of this.pools.values()) p.begin();
    fx.begin();
    this.drawBuildings(dt, t, now, spd);
    this.drawUnits(dt, now, spd);
    this.drawGhost();
    for (const p of this.pools.values()) p.end();
    fx.update(dt, t, this.eng.h * this.eng.scale * 1.45);
    this.eng.r.render(this.scene, cam);
  }

  /** Ekranın çok dışında kalanları çizme. */
  near(x, z, m) { const d = this.look.dist; return Math.hypot(x - this.look.x, z - this.look.z) < d * 1.35 * Math.max(1, this.cam.aspect * 0.72) + m; }

  drawBuildings(dt, t, now, spd) {
    const { s, fx } = this;
    for (const b of s.buildings.values()) {
      if (!this.near(b.cx, b.cz, 7)) continue;
      const pl = s.players[b.o], y = this.h(b.cx, b.cz) + 0.02, key = this.bkey(b), g = geo(key).userData, lit = this.world.open || this.world.isVisible(b.cx, b.cz);
      const e = (now - b.at) / 1000 * spd;
      const at = (now - b.atk) / 1000, rec = at < 0.35 ? Math.sin((at / 0.35) * Math.PI) : 0;
      const sc = 1 + 0.025 * Math.min(5, b.level - 1);
      b.prog = b.done ? 1 : Math.min(1, b.p + (lit ? e / b.d : 0));
      this.pool(key).push(b.cx, y, b.cz, 0, b.type === 'wall' || b.type === 'gate' ? 1 : sc, pl.tint, t * 2 + b.id, 0, rec, b.done ? 1e6 : y + b.prog * g.height + 0.05);
      if (!b.done || b.up) {
        if (b.type !== 'wall') this.pool('s/' + b.size).push(b.cx, y, b.cz, 0, 1, WHITE);
        if (lit && Math.random() < dt * 1.5) fx.part('dust', b.cx + (Math.random() - 0.5) * b.size, y + 0.1, b.cz + (Math.random() - 0.5) * b.size, 1, 0.1, 0.6);
      } else if (lit) for (const f of g.fx) fx.emit(f, dt, b.cx + f.x, y + f.y, b.cz + f.z, this.look.dist > 45 ? 1.3 : 1);
      if (lit && b.done && b.hp < 55) { if (Math.random() < dt * (60 - b.hp) * 0.12) fx.part(Math.random() < 0.6 ? 'fire' : 'soot', b.cx + (Math.random() - 0.5) * b.size * 0.7, y + g.height * (0.2 + Math.random() * 0.4), b.cz + (Math.random() - 0.5) * b.size * 0.7, 1, 0.1, 0.8 + b.size * 0.15); }
      const picked = this.selB === b.id, top = y + g.height + 0.25, w = Math.min(2.6, 0.7 + b.size * 0.5);
      if (picked) {
        fx.addRing(b.cx, y, b.cz, b.size * 0.74, pl.tint);
        if (b.rally && b.o === s.you) { fx.addRing(b.rally[0], this.h(...b.rally), b.rally[1], 0.45 + Math.sin(t * 4) * 0.06, pl.tint); fx.addBar(b.rally[0], this.h(...b.rally) + 1.0, b.rally[1], 1, 0.12, pl.tint); }
      }
      if (picked || this.hover === b || (lit && (b.hp < 100 && b.done && now - b.dmg < 6000))) fx.addBar(b.cx, top, b.cz, b.hp / 100, w, hpColor(b.hp / 100));
      if (!b.done) fx.addBar(b.cx, top - 0.2, b.cz, b.prog, w, WORK);
      else if (b.o === s.you) {
        if (b.up) fx.addBar(b.cx, top + 0.22, b.cz, Math.min(1, (b.up[0] + e) / b.up[1]), w * 0.8, WORK);
        else if (b.q) fx.addBar(b.cx, top + 0.22, b.cz, this.trainProgress(b), w * 0.8, b.bl ? BAD : WORK);
        else if (b.rs) fx.addBar(b.cx, top + 0.22, b.cz, Math.min(1, (b.rs[1] + e) / b.rs[2]), w * 0.8, WORK);
      }
    }
  }
  trainProgress(b) { return b.bl ? 0 : Math.min(1, b.qt + (this.s.since(b.at) * trainSpeed(b.level, this.s.me?.tech)) / UNITS[this.lineOf(b.q[0])].time); }
  lineOf(i) { return Object.keys(UNITS)[i]; }

  drawUnits(dt, now, spd) {
    const { s, fx } = this, step = 105 / spd;
    for (const u of s.units.values()) {
      const k = Math.min(1.15, (now - u.t0) / step), ox = u.rx, oz = u.rz;
      u.rx = u.px + (u.x - u.px) * k; u.rz = u.pz + (u.z - u.pz) * k;
      let dd = u.dir - u.rdir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); u.rdir += dd * Math.min(1, dt * 11);
      const moving = u.st === 1 ? 1 : 0; u.mv += (moving - u.mv) * Math.min(1, dt * 9);
      const wheeled = s.players[u.o].age === 6 && (u.line === 'cavalry' || u.line === 'raider') || u.line === 'siege' || u.line === 'tank';
      u.ph += Math.hypot(u.rx - ox, u.rz - oz) * (wheeled ? 4.5 : UNITS[u.line].cls === 'atli' ? 3.4 : 5.2);
      if (!this.near(u.rx, u.rz, 2)) continue;
      const at = (now - u.atk) / 1000, a2 = at < 0.38 ? Math.sin((at / 0.38) * Math.PI) : 0;
      const pl = s.players[u.o], y = this.h(u.rx, u.rz), age = Math.max(UNITS[u.line].age, pl.age);
      this.pool(`u/${u.line}/${age}`).push(u.rx, y, u.rz, Math.PI / 2 - u.rdir, US, pl.tint, u.ph, wheeled ? 0 : u.mv, a2);
      const picked = this.sel.has(u.id), big = UNITS[u.line].pop > 1;
      if (picked || this.hover === u) fx.addRing(u.rx, y, u.rz, big ? 0.72 : 0.44, picked ? WHITE : pl.tint);
      if (picked || this.hover === u || u.hp < 100) fx.addBar(u.rx, y + (big ? 1.95 : 1.45), u.rz, u.hp / 100, big ? 1.0 : 0.7, u.o === s.you || u.hp <= 30 ? hpColor(u.hp / 100) : pl.tint);
      if (moving && big && this.look.dist < 40 && Math.random() < dt * 2) fx.part('dust', u.rx, y + 0.05, u.rz, 1, 0.15, 0.4);
    }
    // Düşenler: yana devrilip toprağa karışır
    this.corpses = this.corpses.filter((c) => {
      c.t += dt;
      if (c.t > 3.2) return false;
      const y = this.h(c.rx, c.rz), age = Math.max(UNITS[c.line].age, s.players[c.o].age), fall = Math.min(1, c.t * 3.2);
      EU.set(-fall * 1.5, Math.PI / 2 - c.rdir, 0, 'YXZ'); MT.compose(V.set(c.rx, y + 0.06 - Math.max(0, c.t - 2) * 0.35, c.rz), QT.setFromEuler(EU), V2.setScalar(US));
      this.pool(`u/${c.line}/${age}`).pushM(MT, s.players[c.o].tint);
      return true;
    });
  }

  drawGhost() {
    const g = this.ghost;
    G.uGrid.value = g ? 1 : 0;
    if (!g) return;
    this.eng.ghostMat.color.set(g.bad ? '#ff6b5a' : '#a8ffb0');
    const p = this.pool(`b/${g.type}/${Math.max(BUILDINGS[g.type].age, this.s.mine.age)}/0`, true), d = BUILDINGS[g.type].size / 2;
    for (const [x, z] of g.cells) p.push(x + d, this.h(x + d, z + d) + 0.03, z + d, 0, 1, this.s.mine.tint);
  }

  // ------------------------------------------------------------ Olay görselleri
  event(e) {
    const { s, fx } = this;
    if (e.k === 'atk') {
      const now = performance.now(), u = s.units.get(e.s), b = u ? null : s.buildings.get(e.s), [sx, sz, x, z] = e.a;
      if (u) { u.atk = now; if (u.st !== 1) u.rdir = u.dir; } else if (b) b.atk = now;
      const t = s.units.get(e.t), tb = t ? null : s.buildings.get(e.t);
      if (tb) tb.dmg = now;
      const to = [t ? t.rx : x, this.h(x, z) + (t ? 0.6 : tb ? Math.min(1.2, tb.size * 0.4) : 0.4), t ? t.rz : z];
      if (!e.p) { if (tb && Math.random() < 0.5) fx.part('chip', to[0] + (sx - x) * 0.4, to[1], to[2] + (sz - z) * 0.4, 2, 0.1, 0.6); else if (t) fx.part('hit', to[0], to[1], to[2], 2, 0.1); return; }
      const top = b ? geo(this.bkey(b)).userData.height * 0.8 : UNITS[u?.line]?.pop > 1 ? 1.15 : 0.7;
      const d = Math.max(0.1, Math.hypot(x - sx, z - sz)), off = b ? 0.5 : 0.5;
      fx.shoot(e.p, [sx + ((x - sx) / d) * off, this.h(sx, sz) + top, sz + ((z - sz) / d) * off], to);
    } else if (e.k === 'fall') {
      const y = this.h(e.x, e.z);
      fx.explode(e.x, y + 0.3, e.z, 0.8 + e.s * 0.45); fx.part('soot', e.x, y + 0.3, e.z, 5 * e.s, e.s * 0.4, 1.2);
      if (this.near(e.x, e.z, 0)) this.shake = Math.min(1, this.shake + e.s * 0.2);
    } else if (e.k === 'age') {
      for (const b of s.buildings.values()) if (b.o === e.o) fx.part('gold', b.cx, this.h(b.cx, b.cz) + 0.8, b.cz, 14, b.size * 0.5);
    } else if (e.k === 'upg' || e.k === 'built') { const b = s.buildings.get(e.id); if (b) fx.part('gold', b.cx, this.h(b.cx, b.cz) + 0.6, b.cz, 10, b.size * 0.5); }
    else if (e.k === 'ping') { for (let i = 0; i < 3; i++) setTimeout(() => fx.pulse(e.x, this.h(e.x, e.z), e.z, s.players[e.o].color, 3), i * 260); }
  }

  dispose() { this.world.dispose(); this.fx.dispose(); for (const p of this.pools.values()) p.dispose(); }
}
const EU = new THREE.Euler(), QT = new THREE.Quaternion(), MT = new THREE.Matrix4();
