// 3D görünüm: kamera, birlik ve yapıların çizimi, seçme (picking).
import * as THREE from 'three';
import { BUILDINGS, trainSpeed, UNITS } from '../../shared/config.js';
import { Fx } from './render/fx.js';
import { geo, initThumbs } from './render/models.js';
import { Pool } from './render/pool.js';
import { Post } from './render/post.js';
import { G, entityDepth, entityMaterial } from './render/shader.js';
import { loadTextures } from './render/textures.js';
import { World, sceneBase, skyLight } from './render/world.js';

const US = 1.15; // birlik ölçeği
const WHITE = new THREE.Color('#ffffff'), GOOD = new THREE.Color('#63d471'), MID = new THREE.Color('#f2c14e'), BAD = new THREE.Color('#ff5b45'), WORK = new THREE.Color('#58c7e8');
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
export const hpColor = (h) => (h > 0.6 ? GOOD : h > 0.3 ? MID : BAD);

/** Görüntü kalitesi kademeleri. px: çözünürlük üst sınırı, ao: temas gölgesi örnek sayısı */
const QUALITY = [
  { px: 0.85, samples: 0, ao: 0, bloom: false, shadow: 1024, grass: false },
  { px: 1, samples: 2, ao: 8, bloom: true, shadow: 2048, grass: true },
  { px: 1.5, samples: 4, ao: 14, bloom: true, shadow: 4096, grass: true },
];
/** Namlu ağzının birlik merkezine göre [ileri, yukarı] konumu. */
const MUZZLE = { siege: { 5: [0.25, 1.0], 6: [0.65, 1.35] }, cannon: { 4: [0.8, 0.6], 5: [1.1, 0.75], 6: [1.6, 0.95] }, rocket: { 5: [0.4, 1.2], 6: [0.1, 1.6] }, tank: { 6: [1.4, 0.85] }, cavalry: { 6: [0.8, 1.0] } };

export class Engine {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
    this.mat = entityMaterial(); this.depth = entityDepth();
    this.ghostMat = entityMaterial(false); this.ghostMat.transparent = true; this.ghostMat.opacity = 0.7; this.ghostMat.depthWrite = false;
    this.post = new Post(this.r); this.env = skyLight(this.r); initThumbs(this.r, this.env);
    const q = localStorage.getItem('kalite'); this.auto = q === null; this.q = q === null ? 2 : Math.min(2, Math.max(0, +q || 0)); this.cut = 1; this.sum = this.cnt = 0; this.onQuality = () => {};
    addEventListener('resize', () => this.resize()); this.resize();
  }
  load() { return loadTextures(Math.min(8, this.r.capabilities.getMaxAnisotropy())); }
  get quality() { return QUALITY[this.q]; }
  resize() {
    this.w = innerWidth; this.h = innerHeight; this.scale = Math.min(devicePixelRatio, this.quality.px) * this.cut;
    this.r.setPixelRatio(this.scale); this.r.setSize(this.w, this.h);
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); this.post.setup(this.w * this.scale, this.h * this.scale, this.quality);
  }
  /** Oyuncunun seçimi kalıcıdır; seçim yoksa kademe kare hızına göre kendiliğinden iner. */
  setQuality(q, chosen = true) {
    if (chosen) { this.auto = q < 0; if (this.auto) localStorage.removeItem('kalite'); else localStorage.setItem('kalite', q); if (q < 0) q = 2; }
    this.q = q; this.cut = 1; this.sum = this.cnt = 0; this.resize(); this.onQuality(q);
  }
  adapt(dt) {
    if ((this.warm = (this.warm || 0) + dt) < 5) return; // ilk saniyelerdeki yükleme takılmalarını sayma
    if (document.hidden) { this.sum = this.cnt = 0; return; }
    this.sum = (this.sum || 0) + Math.min(dt, 0.1); this.cnt = (this.cnt || 0) + 1;
    if (this.sum < 3) return;
    const ms = (this.sum / this.cnt) * 1000; this.sum = this.cnt = 0;
    // Otomatikte 48 karenin altı yavaş sayılır; en düşük kademeye ve seçilmiş kalitede çözünürlüğe ancak 34 karenin altında dokunulur
    if (this.auto && ms > 20.8 && this.q > 1) this.setQuality(1, false);
    else if (this.auto && ms > 20.8 && this.q === 1 && this.cut === 1) { this.cut = 0.85; this.resize(); }
    else if (ms > 29) { if (this.auto && this.q > 0) this.setQuality(this.q - 1, false); else if (this.cut > 0.7) { this.cut -= 0.15; this.resize(); } }
  }
}

export class View {
  constructor(engine, state) {
    this.eng = engine; this.s = state; this.cam = engine.cam;
    this.scene = sceneBase();
    this.world = new World(this.scene, state.map, engine.env, engine.quality.grass); engine.onQuality = () => this.world.grass(engine.quality.grass);
    this.fx = new Fx(this.scene, engine.mat, engine.depth);
    this.pools = new Map(); this.corpses = []; this.ruins = []; this.crowd = 0;
    this.fx.onBoom = (kind, x, z, size) => { if (this.near(x, z, 0)) this.shake = Math.min(1, this.shake + size * (kind === 'missile' ? 0.24 : 0.1)); };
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
    world.shadowSize(this.eng.quality.shadow); world.aimSun(look.x, look.z, look.dist);
    // Kalabalıkta sade modeller daha yakından başlar
    this.lodD = this.crowd > 260 ? 15 : this.crowd > 130 ? 22 : 36; this.crowd = 0;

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
      this.paths();
      world.setTerritory([...s.buildings.values()].filter((b) => b.done).map((b) => ({ x: b.cx, z: b.cz, type: b.type, age: s.players[b.o].age, color: s.players[b.o].tint })));
    }

    for (const p of this.pools.values()) p.begin();
    fx.begin();
    this.drawBuildings(dt, t, now, spd);
    this.drawUnits(dt, now, spd);
    this.drawRuins(dt);
    this.drawGhost();
    for (const p of this.pools.values()) p.end();
    fx.update(dt, t, this.eng.h * this.eng.scale * 1.45);
    this.eng.post.render(this.scene, cam, fx.over, 1.22);
  }

  paths() { this.world.setPaths([...this.s.buildings.values()].map((b) => ({ x: b.cx, z: b.cz, size: b.size, type: b.type, o: b.o }))); }

  /** Kameraya uzaksa sade modelin eki. */
  lod(x, z, k = 1) { const c = this.cam.position; return Math.hypot(x - c.x, z - c.z, c.y - 1) > this.lodD * k ? '~' : ''; }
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
      this.pool(key + this.lod(b.cx, b.cz, 1.15)).push(b.cx, y, b.cz, 0, b.type === 'wall' || b.type === 'gate' ? 1 : sc, pl.tint, t * 2 + b.id, 0, rec, b.done ? 1e6 : y + b.prog * g.height + 0.05);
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
      const wheeled = s.players[u.o].age === 6 && (u.line === 'cavalry' || u.line === 'raider') || u.line === 'siege' || u.line === 'cannon' || u.line === 'rocket' || u.line === 'tank';
      u.ph += Math.hypot(u.rx - ox, u.rz - oz) * (wheeled ? 4.5 : UNITS[u.line].cls === 'atli' ? 3.4 : 5.2);
      if (!this.near(u.rx, u.rz, 2)) continue;
      this.crowd++;
      const at = (now - u.atk) / 1000, a2 = at < 0.38 ? Math.sin((at / 0.38) * Math.PI) : 0;
      const pl = s.players[u.o], y = this.h(u.rx, u.rz), age = Math.max(UNITS[u.line].age, pl.age);
      this.pool(`u/${u.line}/${age}${this.lod(u.rx, u.rz)}`).push(u.rx, y, u.rz, Math.PI / 2 - u.rdir, US, pl.tint, u.ph, wheeled ? 0 : u.mv, a2);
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
      this.pool(`u/${c.line}/${age}${this.lod(c.rx, c.rz)}`).pushM(MT, s.players[c.o].tint);
      return true;
    });
  }

  /** Enkaz bir süre tütüp yerinde kalır, sonra toprağa gömülür. */
  drawRuins(dt) {
    this.ruins = this.ruins.filter((r) => {
      r.t += dt; if (r.t > 46 || this.s.occ[r.cell]) return false;
      if (!this.near(r.x, r.z, 5)) return true;
      const y = this.h(r.x, r.z) - Math.max(0, r.t - 38) * 0.12 - Math.max(0, 0.35 - r.t) * 2, g = geo(`x/${r.size}/${r.age}`).userData; this.pool(`x/${r.size}/${r.age}`).push(r.x, y, r.z, 0, 1, WHITE);
      if (r.t < 26 && (this.world.open || this.world.isVisible(r.x, r.z))) for (const f of g.fx) if (f.kind !== 'fire' || r.t < 14) this.fx.emit(f, dt * (1 - r.t / 30), r.x + f.x, y + f.y, r.z + f.z, r.size * 0.45);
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
      if (e.p === 'rocket' || e.p === 'missile') { to[0] = x; to[2] = z; }
      const age = u ? Math.max(UNITS[u.line].age, s.players[u.o].age) : 0, mz = u && MUZZLE[u.line]?.[age], top = b ? geo(this.bkey(b)).userData.height * 0.8 : mz ? mz[1] * US : UNITS[u?.line]?.pop > 1 ? 1.15 : 0.75;
      const d = Math.max(0.1, Math.hypot(x - sx, z - sz)), off = mz ? mz[0] * US : 0.5;
      fx.shoot(e.p, [sx + ((x - sx) / d) * off, this.h(sx, sz) + top, sz + ((z - sz) / d) * off], to);
      if (e.p === 'missile' || e.p === 'mortar' || e.p === 'shell' || e.p === 'ball') fx.part('dust', sx, this.h(sx, sz) + 0.1, sz, 5, 0.6, 0.8);
    } else if (e.k === 'fall') {
      const y = this.h(e.x, e.z);
      const g = s.gone.get(e.id); if (g && e.s > 1 && this.ruins.length < 60) this.ruins.push({ x: e.x, z: e.z, size: e.s, age: Math.max(BUILDINGS[g.type].age, s.players[g.o].age), t: 0, cell: (e.z | 0) * s.N + (e.x | 0) });
      fx.part('dust', e.x, y + 0.2, e.z, 9 * e.s, e.s * 0.55, 1.1 + e.s * 0.25); fx.part('chip', e.x, y + 0.6, e.z, 10 * e.s, e.s * 0.4, 1.2); fx.part('soot', e.x, y + 0.4, e.z, 4 * e.s, e.s * 0.4, 1.1); fx.part('fire', e.x, y + 0.3, e.z, 4 * e.s, e.s * 0.4, 1.2); fx.light(e.x, y, e.z, 16);
      if (this.near(e.x, e.z, 0)) this.shake = Math.min(1, this.shake + e.s * 0.2);
    } else if (e.k === 'age') {
      for (const b of s.buildings.values()) if (b.o === e.o) fx.part('gold', b.cx, this.h(b.cx, b.cz) + 0.8, b.cz, 14, b.size * 0.5);
    } else if (e.k === 'upg' || e.k === 'built') { const b = s.buildings.get(e.id); if (b) fx.part('gold', b.cx, this.h(b.cx, b.cz) + 0.6, b.cz, 10, b.size * 0.5); }
    else if (e.k === 'ping') { for (let i = 0; i < 3; i++) setTimeout(() => fx.pulse(e.x, this.h(e.x, e.z), e.z, s.players[e.o].color, 3), i * 260); }
  }

  dispose() { this.world.dispose(); this.fx.dispose(); for (const p of this.pools.values()) p.dispose(); }
}
const EU = new THREE.Euler(), QT = new THREE.Quaternion(), MT = new THREE.Matrix4();
