// Yetkili oyun simülasyonu. Bütün kararlar burada verilir; istemci yalnızca komut gönderir.
import {
  AGES, ACH_NEEDED, BUILDINGS, MAX_AGE, MAX_POP, RES, START_RES, TECHS, TECH_KEYS, TICK, TRADE_RATE, UNITS, UNIT_KEYS,
  ageProdMul, builderSlots, buildingAttack, buildingMaxHp, buildingName, buildingPop, buildingProjectile, canAfford,
  levelMul, maxLevel, projectileKind, projectileSpeed, techCap, techCost, techTime, trainSpeed, unitCost, unitName,
  unitStats, upgradeCost, upgradeTime,
} from '../shared/config.js';
import { depositEfficiency, generateMap, placementError } from '../shared/map.js';
import { OCC, PathGrid } from './path.js';

const CELL = 4;      // uzamsal ızgara hücresi
export const VIS = 2; // görüş ızgarası hücresi (karo)
const IDLE = { type: 'idle' };
const MELEE_REACH = 0.55;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export class Game {
  /** players: [{name, team, color, bot}] */
  constructor({ seed, players, settings = {} }) {
    this.seed = seed;
    this.settings = { peace: 3, start: 'normal', ...settings };
    this.map = generateMap(seed, players.length);
    this.N = this.map.size;
    this.grid = new PathGrid(this.map);
    this.time = 0; this.tick = 0; this.nextId = 1;
    this.units = new Map(); this.buildings = new Map();
    this.hits = []; this.events = [];
    this.winner = null; this.over = false;
    this.cellN = Math.ceil(this.N / CELL);
    this.cells = Array.from({ length: this.cellN * this.cellN }, () => []);
    this.visN = Math.ceil(this.N / VIS);
    this.vision = new Map();
    this.pathQueue = [];

    const startRes = (START_RES[this.settings.start] || START_RES.normal).res;
    this.players = players.map((p, i) => ({
      id: i, name: p.name, team: p.team, color: p.color, isBot: !!p.bot,
      age: 1, ageUp: null, alive: true, res: { ...startRes }, done: new Set(),
      techs: Object.fromEntries(TECH_KEYS.map((t) => [t, 0])),
      stats: { trained: 0, kills: 0, razed: 0, lost: 0, upgrades: 0, techs: 0, sent: 0, army: 0, pop: 0 },
      count: {}, rates: {}, pop: 0, cap: 0, lastHit: -99, hitAt: null, start: this.map.starts[i],
    }));
    for (const t of new Set(players.map((p) => p.team))) {
      this.vision.set(t, { now: new Uint8Array(this.visN ** 2), seen: new Uint8Array(this.visN ** 2) });
    }
    for (const p of this.players) {
      const s = p.start;
      const b = this.addBuilding(p, 'center', s.x - 2, s.z - 2, true);
      b.rally = null;
      for (const [x, z] of this.grid.slots(s.x + Math.cos(s.a + Math.PI) * 4.5, s.z + Math.sin(s.a + Math.PI) * 4.5, 4, p.team).slice(0, 4)) {
        this.addUnit(p, 'infantry', x, z);
      }
      this.refresh(p);
    }
    this.updateVision();
  }

  get peaceLeft() { return Math.max(0, this.settings.peace * 60 - this.time); }
  hostile(teamA, teamB) { return teamA !== teamB && this.peaceLeft <= 0; }
  emit(e) { this.events.push(e); }

  // ------------------------------------------------------------ Varlıklar
  addUnit(p, line, x, z) {
    const st = unitStats(line, p.age, p.techs);
    const u = {
      kind: 'u', id: this.nextId++, owner: p.id, team: p.team, line, x, z, st, hp: st.hp, dir: p.start.a + Math.PI,
      order: IDLE, target: 0, auto: false, cd: 0, path: null, pi: 0, state: 0, ax: x, az: z,
      stuck: 0, repath: 0, breach: 0, wantPath: false, volley: 0,
    };
    this.units.set(u.id, u);
    return u;
  }

  addBuilding(p, type, tx, tz, done = false) {
    const d = BUILDINGS[type];
    const b = {
      kind: 'b', id: this.nextId++, owner: p.id, team: p.team, type, tx, tz, size: d.size, cx: tx + d.size / 2, cz: tz + d.size / 2,
      level: 1, done, progress: done ? 1 : 0, maxHp: buildingMaxHp(type, 1, p.age), hp: 0, eff: depositEfficiency(this.map, type, tx + d.size / 2, tz + d.size / 2),
      up: null, queue: [], research: null, rally: null, cd: 0, repair: false, blocked: false, ver: 1, shots: 0,
    };
    b.hp = done ? b.maxHp : b.maxHp * 0.1;
    this.buildings.set(b.id, b);
    this.grid.setBuilding(b, d.walkable ? OCC.WALK : type === 'wall' ? OCC.WALL : type === 'gate' ? OCC.GATE : OCC.SOLID);
    if (!d.walkable) for (const u of this.units.values()) this.unstick(u);
    return b;
  }

  /** Yapı altında kalan birliği en yakın boş noktaya iter. */
  unstick(u) {
    if (this.grid.free(u.x, u.z, u.team)) return;
    for (let r = 0.5; r < 9; r += 0.5) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r;
      if (this.grid.free(x, z, u.team)) { u.x = x; u.z = z; u.path = null; u.wantPath = u.order.type !== 'idle'; return; }
    }
  }

  ownBuildings(pid) { const out = []; for (const b of this.buildings.values()) if (b.owner === pid) out.push(b); return out; }

  /** Nüfus, üretim ve sayımları baştan hesaplar. */
  refresh(p) {
    const count = {}, rates = Object.fromEntries(RES.map((r) => [r, 0]));
    let cap = 0, workers = 0;
    const tools = 1 + 0.08 * p.techs.tools;
    for (const b of this.buildings.values()) {
      if (b.owner !== p.id) continue;
      const d = BUILDINGS[b.type];
      if (d.workers) workers += d.workers;
      if (!b.done) continue;
      count[b.type] = (count[b.type] || 0) + 1;
      cap += buildingPop(b.type, b.level);
      for (const r in d.prod || {}) rates[r] += d.prod[r] * levelMul(b.level) * ageProdMul(p.age) * b.eff * tools;
    }
    let army = 0, upop = 0;
    for (const u of this.units.values()) if (u.owner === p.id) { army++; upop += UNITS[u.line].pop; }
    p.count = count; p.rates = rates; p.cap = Math.min(MAX_POP, cap); p.pop = upop + workers; p.army = army;
    p.stats.army = Math.max(p.stats.army, army);
    p.stats.pop = Math.max(p.stats.pop, p.pop);
    for (const k in count) p.stats['count.' + k] = Math.max(p.stats['count.' + k] || 0, count[k]);
  }

  restat(p) {
    for (const u of this.units.values()) if (u.owner === p.id) {
      const f = u.hp / u.st.hp;
      u.st = unitStats(u.line, p.age, p.techs);
      u.hp = u.st.hp * f;
    }
    for (const b of this.buildings.values()) if (b.owner === p.id) this.rehp(b, p);
  }
  rehp(b, p) {
    const f = b.hp / b.maxHp;
    b.maxHp = buildingMaxHp(b.type, b.level, p.age); b.hp = b.maxHp * f; b.ver++;
  }

  busyBuilders(pid) {
    let n = 0;
    for (const b of this.buildings.values()) if (b.owner === pid && ((!b.done && !BUILDINGS[b.type].free) || b.up)) n++;
    return n;
  }
  pay(p, cost) { for (const r in cost) p.res[r] -= cost[r]; }
  refund(p, cost, k = 1) { for (const r in cost) p.res[r] += Math.floor(cost[r] * k); }

  // ------------------------------------------------------------ Komutlar
  /** Hata varsa Türkçe metin, yoksa null/undefined döner. */
  command(pid, c) {
    const p = this.players[pid];
    if (!p || !p.alive || this.over || !c || typeof c !== 'object') return null;
    const fn = Object.hasOwn(COMMANDS, c.c) ? COMMANDS[c.c] : null;
    return fn ? fn.call(this, p, c) : null;
  }
  myBuilding(p, id) { const b = this.buildings.get(id); return b && b.owner === p.id ? b : null; }
  myUnits(p, ids) {
    if (!Array.isArray(ids)) return [];
    const out = [];
    for (const id of new Set(ids.slice(0, 200))) { const u = this.units.get(id); if (u && u.owner === p.id) out.push(u); }
    return out;
  }

  orderMove(units, x, z, type) {
    if (!units.length) return;
    x = Math.min(this.N - 1, Math.max(1, x)); z = Math.min(this.N - 1, Math.max(1, z));
    const slots = this.grid.slots(x, z, units.length, units[0].team, units.length > 1 ? 1 : 0.95);
    // Yakın dövüşçüler hedefe önce varsın, menzilliler arkada kalsın
    const cx = units.reduce((s, u) => s + u.x, 0) / units.length, cz = units.reduce((s, u) => s + u.z, 0) / units.length;
    const ux = x - cx, uz = z - cz;
    slots.sort((a, b) => b[0] * ux + b[1] * uz - (a[0] * ux + a[1] * uz));
    const sorted = [...units].sort((a, b) => a.st.range - b.st.range);
    sorted.forEach((u, i) => {
      const s = slots[Math.min(i, slots.length - 1)] || [x, z];
      u.order = { type, x: s[0], z: s[1] };
      u.target = 0; u.breach = 0; u.path = null; u.wantPath = true; u.stuck = 0;
    });
  }

  // ------------------------------------------------------------ Döngü
  step(dt = TICK) {
    if (this.over) return;
    this.time += dt; this.tick++;
    this.fillCells();
    for (const b of this.buildings.values()) this.updateBuilding(b, dt);
    for (const u of this.units.values()) this.updateUnit(u, dt);
    this.servePaths();
    this.separate();
    this.applyHits();
    if (this.tick % 10 === 0) this.economy(1);
    if (this.tick % 5 === 0) { this.updateVision(); for (const p of this.players) if (p.alive) this.progress(p); }
    for (const p of this.players) if (p.alive && p.ageUp) {
      p.ageUp.t += dt;
      if (p.ageUp.t >= p.ageUp.total) this.advance(p);
    }
    if (this.tick % 10 === 0) this.checkVictory();
  }

  economy(sec) {
    for (const p of this.players) {
      if (!p.alive) continue;
      this.refresh(p);
      for (const r of RES) {
        const v = (p.rates[r] / 60) * sec;
        p.res[r] += v;
        p.stats['gathered.' + r] = (p.stats['gathered.' + r] || 0) + v;
      }
    }
  }

  progress(p) {
    for (const a of AGES[p.age].achievements) {
      if (!p.done.has(a.id) && (p.stats[a.stat] || 0) >= a.target) {
        p.done.add(a.id);
        const bonus = 40 * p.age;
        p.res.gold += bonus;
        this.emit({ k: 'ach', to: p.id, id: a.id, bonus });
      }
    }
  }
  achieved(p) { return AGES[p.age].achievements.filter((a) => p.done.has(a.id)).length; }

  advance(p) {
    p.ageUp = null; p.age++;
    this.restat(p); this.refresh(p);
    this.emit({ k: 'age', o: p.id, age: p.age });
  }

  checkVictory() {
    const teams = new Set(this.players.filter((p) => p.alive).map((p) => p.team));
    if (teams.size <= 1) { this.over = true; this.winner = teams.size ? [...teams][0] : -1; this.emit({ k: 'over', team: this.winner }); }
  }

  updateVision() {
    const V = this.visN;
    for (const v of this.vision.values()) v.now.fill(0);
    const mark = (team, x, z, r) => {
      const v = this.vision.get(team), cr = r / VIS, cx = x / VIS, cz = z / VIS, r2 = cr * cr;
      const x0 = Math.max(0, Math.floor(cx - cr)), x1 = Math.min(V - 1, Math.ceil(cx + cr));
      for (let j = Math.max(0, Math.floor(cz - cr)); j <= Math.min(V - 1, Math.ceil(cz + cr)); j++) for (let i = x0; i <= x1; i++) {
        if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2 <= r2) { v.now[j * V + i] = 1; v.seen[j * V + i] = 1; }
      }
    };
    for (const u of this.units.values()) mark(u.team, u.x, u.z, u.st.sight);
    for (const b of this.buildings.values()) mark(b.team, b.cx, b.cz, b.done ? BUILDINGS[b.type].sight || 9 : 4);
  }
  visible(team, x, z) { return this.vision.get(team).now[((z / VIS) | 0) * this.visN + ((x / VIS) | 0)] === 1; }
  /** Takım bu yapıyı daha önce görmüş mü? Sis altında kalsa da haritada durur ve hedef alınabilir. */
  buildingKnown(team, b) { return this.vision.get(team).seen[((b.cz / VIS) | 0) * this.visN + ((b.cx / VIS) | 0)] === 1 || this.buildingVisible(team, b); }
  buildingVisible(team, b) {
    return this.visible(team, b.cx, b.cz) || this.visible(team, b.tx + 0.1, b.tz + 0.1) || this.visible(team, b.tx + b.size - 0.1, b.tz + b.size - 0.1)
      || this.visible(team, b.tx + 0.1, b.tz + b.size - 0.1) || this.visible(team, b.tx + b.size - 0.1, b.tz + 0.1);
  }

  // ------------------------------------------------------------ Yapılar
  updateBuilding(b, dt) {
    const d = BUILDINGS[b.type], p = this.players[b.owner];
    if (!b.done) {
      b.progress += dt / d.time;
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.9 * dt) / d.time);
      if (b.progress >= 1) {
        b.done = true; b.progress = 1; b.ver++;
        this.refresh(p);
        this.emit({ k: 'built', to: b.owner, id: b.id, t: b.type });
      }
      return;
    }
    if (b.up) {
      b.up.t += dt;
      if (b.up.t >= b.up.total) {
        b.up = null; b.level++; p.stats.upgrades++;
        this.rehp(b, p); this.refresh(p);
        this.emit({ k: 'upg', to: b.owner, id: b.id, t: b.type, l: b.level });
      }
    }
    if (b.queue.length) this.updateQueue(b, p, dt);
    if (b.research) {
      b.research.t += dt;
      if (b.research.t >= b.research.total) {
        const t = b.research.tech;
        p.techs[t]++; p.stats.techs++; b.research = null; b.ver++;
        this.restat(p);
        this.emit({ k: 'tech', to: b.owner, tech: t, l: p.techs[t] });
      }
    }
    if (b.repair && this.tick % 5 === 0) this.repairStep(b, p, d, 5 * TICK);
    if (d.heal && this.tick % 10 === 0) {
      for (const u of this.near(b.cx, b.cz, d.heal)) if (u.team === b.team && u.hp < u.st.hp) u.hp = Math.min(u.st.hp, u.hp + u.st.hp * 0.02 * levelMul(b.level));
    }
    if (d.atk) {
      b.cd -= dt;
      if (b.cd <= 0 && this.peaceLeft <= 0) {
        const at = buildingAttack(b.type, b.level, p.age);
        const t = this.nearestEnemy(b.team, b.cx, b.cz, at.range + b.size / 2);
        if (t) { b.cd = at.rate; this.shoot(b, t, at.atk, at.splash, buildingProjectile(b.type, p.age)); } else b.cd = 0.3;
      }
    }
  }

  updateQueue(b, p, dt) {
    const q = b.queue[0];
    if (!q.started) {
      const blocked = p.pop + UNITS[q.line].pop > p.cap;
      if (blocked !== b.blocked) { b.blocked = blocked; b.ver++; }
      if (blocked) return;
      q.started = true; b.ver++;
    }
    q.t += dt * trainSpeed(b.level, p.techs);
    if (q.t < UNITS[q.line].time) return;
    b.queue.shift(); b.ver++;
    // Çıkış noktası: toplanma noktasına bakan kenar
    const r = b.rally || { x: this.N / 2, z: this.N / 2 }, a = Math.atan2(r.z - b.cz, r.x - b.cx);
    let pos = null;
    for (let i = 0; i < 24 && !pos; i++) {
      const aa = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.27, rr = b.size * 0.72 + 0.6 + (i > 12 ? 1 : 0);
      const x = b.cx + Math.cos(aa) * rr, z = b.cz + Math.sin(aa) * rr;
      if (this.grid.free(x, z, p.team)) pos = [x, z];
    }
    const u = this.addUnit(p, q.line, ...(pos || [b.cx, b.cz]));
    if (!pos) this.unstick(u);
    p.stats.trained++;
    p.stats['trained.' + q.line] = (p.stats['trained.' + q.line] || 0) + 1;
    const cls = UNITS[q.line].cls, group = cls === 'atli' ? 'trained.mounted' : cls === 'kusatma' ? 'trained.heavy' : null;
    if (group) p.stats[group] = (p.stats[group] || 0) + 1;
    this.refresh(p);
    const s = this.grid.slots(b.rally ? b.rally.x : u.x, b.rally ? b.rally.z : u.z, 12, p.team);
    if (b.rally && s.length) this.orderMove([u], ...s[(Math.random() * s.length) | 0], 'amove');
  }

  repairStep(b, p, d, sec) {
    if (b.hp >= b.maxHp) { b.repair = false; b.ver++; return; }
    const frac = Math.min(0.025 * sec, 1 - b.hp / b.maxHp);
    const base = b.type === 'center' ? d.upCost : d.cost, cost = {};
    for (const r in base) cost[r] = base[r] * 0.5 * frac * levelMul(b.level);
    if (!canAfford(p.res, cost)) { b.repair = false; b.ver++; return; }
    this.pay(p, cost); b.hp += b.maxHp * frac;
  }

  // ------------------------------------------------------------ Birlikler
  fillCells() {
    for (const c of this.cells) c.length = 0;
    for (const u of this.units.values()) this.cells[((u.z / CELL) | 0) * this.cellN + ((u.x / CELL) | 0)].push(u);
  }
  *near(x, z, r) {
    const n = this.cellN, i0 = Math.max(0, ((x - r) / CELL) | 0), i1 = Math.min(n - 1, ((x + r) / CELL) | 0);
    for (let j = Math.max(0, ((z - r) / CELL) | 0); j <= Math.min(n - 1, ((z + r) / CELL) | 0); j++) for (let i = i0; i <= i1; i++) {
      for (const u of this.cells[j * n + i]) if (u.hp > 0 && (u.x - x) ** 2 + (u.z - z) ** 2 <= r * r) yield u;
    }
  }
  nearestEnemy(team, x, z, r, bonus = null) {
    let best = null, bs = 1e9;
    for (const u of this.near(x, z, r)) {
      if (u.team === team || !this.visible(team, u.x, u.z)) continue;
      const s = Math.hypot(u.x - x, u.z - z) - (bonus?.[u.st.cls] ? 2 : 0);
      if (s < bs) { bs = s; best = u; }
    }
    return best;
  }
  nearestEnemyBuilding(team, x, z, r) {
    let best = null, bs = r;
    for (const b of this.buildings.values()) {
      if (b.team === team) continue;
      const s = this.gap(x, z, b) + (b.type === 'wall' || b.type === 'gate' ? 5 : BUILDINGS[b.type].atk ? -1 : 0);
      if (s < bs && this.buildingVisible(team, b)) { bs = s; best = b; }
    }
    return best;
  }
  /** Noktadan hedefin kenarına uzaklık. */
  gap(x, z, t) {
    if (t.kind === 'u') return Math.hypot(t.x - x, t.z - z) - t.st.radius;
    const h = t.size / 2;
    return Math.hypot(Math.max(0, Math.abs(x - t.cx) - h), Math.max(0, Math.abs(z - t.cz) - h));
  }
  entity(id) { return this.units.get(id) || this.buildings.get(id) || null; }

  updateUnit(u, dt) {
    u.cd -= dt; u.repath -= dt; u.state = 0;
    const o = u.order, war = this.peaceLeft <= 0;
    let t = null;

    if (u.breach) { // yolu kesen suru kır
      const w = this.buildings.get(u.breach);
      if (w && war) { this.engage(u, w, dt); return; }
      u.breach = 0; u.wantPath = o.type !== 'idle';
    }
    if (u.target) {
      t = this.entity(u.target);
      if (!t || t.hp <= 0 || t.team === u.team || (!war && o.type !== 'attack') || (t.kind === 'u' && !this.visible(u.team, t.x, t.z))) t = null;
      else if (u.auto && o.type === 'idle' && Math.hypot(u.x - u.ax, u.z - u.az) > 11) t = null;
      if (!t) {
        u.target = 0; u.path = null;
        if (o.type === 'attack') { u.order = IDLE; u.ax = u.x; u.az = u.z; u.volley = 0; }
        else if (o.type === 'amove') u.wantPath = true;
        else if (o.type === 'idle' && Math.hypot(u.x - u.ax, u.z - u.az) > 2) this.setMove(u, u.ax, u.az, 'amove');
      }
    }
    if (war && o.type !== 'move' && o.type !== 'attack' && (this.tick + u.id) % 4 === 0 && (!t || (u.auto && t.kind === 'b'))) {
      const sight = Math.max(8, u.st.range + 1.5);
      let e = this.nearestEnemy(u.team, u.x, u.z, sight, u.st.bonus);
      // Kuşatma silahları önce yapıları hedefler; boşta duranlar da önlerindeki düşman yapısına saldırır
      if (!e || u.st.cls === 'kusatma') e = this.nearestEnemyBuilding(u.team, u.x, u.z, sight) || e;
      if (e && e !== t) { t = e; u.target = e.id; u.auto = true; u.path = null; }
    }
    if (t) { this.engage(u, t, dt); return; }

    if (u.order.type === 'move' || u.order.type === 'amove') {
      const { x, z } = u.order;
      if (Math.hypot(u.x - x, u.z - z) < 0.25) { this.arrive(u); return; }
      if (u.path) {
        const d0 = Math.hypot(u.x - x, u.z - z);
        this.follow(u, dt);
        if (u.path && u.pi >= u.path.length) { this.arrive(u); return; }
        // Kalabalıkta sıkışınca vazgeç ya da yeniden yol bul
        u.stuck = Math.abs(d0 - Math.hypot(u.x - x, u.z - z)) < u.st.speed * dt * 0.2 ? u.stuck + dt : Math.max(0, u.stuck - dt);
        if (u.stuck > 1.2) { u.stuck = 0; if (d0 < 3 || ++u.tries > 4) this.arrive(u); else u.wantPath = true; }
      } else u.wantPath = true;
    }
  }
  /** Barış sürerken verilen saldırı emri geçerlidir; askerler yerini alıp bekler. */
  warnPeace(p) { if (this.peaceLeft > 0) this.emit({ k: 'wait', to: p.id, sec: Math.ceil(this.peaceLeft) }); }
  setMove(u, x, z, type) { u.order = { type, x, z }; u.path = null; u.wantPath = true; u.stuck = 0; u.tries = 0; }
  arrive(u) { u.order = IDLE; u.path = null; u.ax = u.x; u.az = u.z; u.wantPath = false; u.tries = 0; }

  engage(u, t, dt) {
    const reach = (u.st.range > 0 ? u.st.range : MELEE_REACH) + u.st.radius;
    const g = this.gap(u.x, u.z, t);
    const tx = t.kind === 'u' ? t.x : t.cx, tz = t.kind === 'u' ? t.z : t.cz;
    if (g <= reach) {
      u.dir = Math.atan2(tz - u.z, tx - u.x);
      if (this.peaceLeft > 0) { u.path = null; return; } // barış bitene kadar hedefin karşısında bekler
      u.state = 2; u.path = null;
      if (u.cd <= 0) { u.cd = u.st.rate; u.volley = u.st.salvo; }
      if (u.volley > 0 && (u.st.salvo === 1 || this.tick % 2 === 0)) {
        u.volley--;
        this.shoot(u, t, u.st.atk, u.st.splash, projectileKind(u.line, this.players[u.owner].age), u.st.salvo > 1 ? 0.45 + (t.size || 1) * 0.35 : 0);
      }
      return;
    }
    if (u.cd > 0 && u.st.range === 0 && g < reach + 0.4) return;
    const allow = t.kind === 'b' ? t.id : 0;
    if (g < 7 && this.grid.clear(u.x, u.z, tx, tz, u.team, allow)) { u.path = null; this.walk(u, tx, tz, dt); return; }
    if (u.path && u.pi < u.path.length) this.follow(u, dt, allow);
    if (u.repath <= 0 && (!u.path || t.kind === 'u' || u.pi >= u.path.length)) { u.repath = 0.8 + (u.id % 5) * 0.1; u.wantPath = true; }
  }

  follow(u, dt, allow = 0) {
    const px = u.path[u.pi], pz = u.path[u.pi + 1];
    if (this.walk(u, px, pz, dt, allow)) u.pi += 2;
  }

  /** Noktaya doğru yürür; varınca true. */
  walk(u, x, z, dt, allow = 0) {
    const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz), s = u.st.speed * dt;
    if (d < 0.05) return true;
    u.dir = Math.atan2(dz, dx); u.state = 1;
    const k = Math.min(1, s / d), nx = u.x + dx * k, nz = u.z + dz * k, team = u.team;
    if (this.grid.free(nx, nz, team, allow)) { u.x = nx; u.z = nz; }
    else {
      const i = (nz | 0) * this.N + (nx | 0), kd = this.grid.kind[i];
      if ((kd === OCC.WALL || kd === OCC.GATE) && this.grid.team[i] !== team) { u.breach = this.grid.occ[i]; return false; }
      if (this.grid.free(nx, u.z, team, allow)) u.x = nx;
      else if (this.grid.free(u.x, nz, team, allow)) u.z = nz;
      else if (this.grid.free(u.x, u.z, team, allow)) u.wantPath = true;
      else this.unstick(u);
    }
    return d <= Math.max(s, 0.3);
  }

  /** Tur başına zaman bütçesiyle yol isteklerini karşılar; aynı hedefe gidenler yolu paylaşır. */
  servePaths() {
    const t0 = performance.now(), shared = new Map();
    let served = 0;
    if (!this.pathRing) this.pathRing = [];
    for (const u of this.units.values()) if (u.wantPath && !u.queued) { u.queued = true; this.pathRing.push(u); }
    while (this.pathRing.length) {
      if (served > 3 && performance.now() - t0 > 7) break;
      const u = this.pathRing.shift();
      u.queued = false;
      if (u.hp <= 0 || !u.wantPath) continue;
      u.wantPath = false;
      let gx, gz, allow = 0;
      const t = u.target ? this.entity(u.target) : null;
      if (t) { gx = t.kind === 'u' ? t.x : t.cx; gz = t.kind === 'u' ? t.z : t.cz; if (t.kind === 'b') allow = t.id; }
      else if (u.order.type === 'move' || u.order.type === 'amove') { gx = u.order.x; gz = u.order.z; }
      else continue;
      if (this.grid.clear(u.x, u.z, gx, gz, u.team, allow)) { u.path = [gx, gz]; u.pi = 0; continue; }
      const key = `${u.team}|${allow}|${(gx / 8) | 0}|${(gz / 8) | 0}`;
      let path = null;
      for (const s of shared.get(key) || []) {
        if (s.length < 4 || !this.grid.clear(u.x, u.z, s[0], s[1], u.team, allow)) continue;
        if (!this.grid.clear(s[s.length - 4], s[s.length - 3], gx, gz, u.team, allow)) continue;
        path = [...s.slice(0, -2), gx, gz]; break;
      }
      if (!path) {
        path = this.grid.find(u.x, u.z, gx, gz, u.team, allow); served++;
        if (!shared.has(key)) shared.set(key, []);
        shared.get(key).push(path);
      }
      u.path = path; u.pi = 0;
      if (!path.length && !t) this.arrive(u);
    }
  }

  separate() {
    this.fillCells();
    for (const u of this.units.values()) {
      let px = 0, pz = 0;
      for (const v of this.near(u.x, u.z, 1.3)) {
        if (v === u) continue;
        let dx = u.x - v.x, dz = u.z - v.z, d = Math.hypot(dx, dz);
        const min = (u.st.radius + v.st.radius) * 1.05;
        if (d >= min) continue;
        if (d < 0.01) { dx = Math.cos(u.id * 2.4); dz = Math.sin(u.id * 2.4); d = 1; }
        const w = (v.st.radius / (u.st.radius + v.st.radius)) * (u.state === 2 ? 0.35 : u.state === 0 && v.state === 1 && u.team !== v.team ? 0.2 : 0.7);
        px += (dx / d) * (min - d) * w; pz += (dz / d) * (min - d) * w;
      }
      if (!px && !pz) continue;
      const l = Math.hypot(px, pz), k = l > 0.25 ? 0.25 / l : 1;
      if (this.grid.free(u.x + px * k, u.z, u.team)) u.x += px * k;
      if (this.grid.free(u.x, u.z + pz * k, u.team)) u.z += pz * k;
    }
  }

  // ------------------------------------------------------------ Savaş
  /** spread: salvoda mermilerin hedef çevresine dağılma yarıçapı. */
  shoot(src, t, atk, splash, proj, spread = 0) {
    const sx = src.kind === 'u' ? src.x : src.cx, sz = src.kind === 'u' ? src.z : src.cz;
    const ang = Math.random() * Math.PI * 2, off = spread * Math.sqrt(Math.random());
    const tx = (t.kind === 'u' ? t.x : t.cx) + Math.cos(ang) * off, tz = (t.kind === 'u' ? t.z : t.cz) + Math.sin(ang) * off;
    const delay = proj ? Math.hypot(tx - sx, tz - sz) / projectileSpeed(proj) : 0.22;
    this.hits.push({ at: this.time + delay, atk, splash, t: t.id, x: tx, z: tz, owner: src.owner, team: src.team, src: src.id, st: src.kind === 'u' ? src.st : null });
    this.emit({ k: 'atk', s: src.id, t: t.id, sx, sz, x: tx, z: tz, p: proj });
  }

  applyHits() {
    if (!this.hits.length) return;
    const due = this.hits.filter((h) => h.at <= this.time);
    if (!due.length) return;
    this.hits = this.hits.filter((h) => h.at > this.time);
    for (const h of due) {
      if (this.peaceLeft > 0) continue;
      const t = this.entity(h.t);
      if (h.splash) {
        for (const u of [...this.near(h.x, h.z, h.splash + 0.5)]) {
          if (u.team !== h.team) this.damage(u, h, 1 - 0.5 * Math.min(1, Math.hypot(u.x - h.x, u.z - h.z) / h.splash));
        }
        const b = t?.kind === 'b' ? t : this.buildings.get(this.grid.occ[(h.z | 0) * this.N + (h.x | 0)]);
        if (b && b.team !== h.team) this.damage(b, h, 1);
      } else if (t && t.team !== h.team) this.damage(t, h, 1);
    }
  }

  damage(t, h, k) {
    if (t.hp <= 0) return;
    const p = this.players[t.owner];
    let dmg;
    if (t.kind === 'u') dmg = Math.max(1, h.atk * k * (h.st ? (h.st.bonus?.[t.st.cls] || 1) * h.st.vsU : 1) - t.st.armor);
    else dmg = Math.max(0.5, h.atk * k * (h.st ? h.st.vsB : 0.3) * (h.st?.cls === 'kusatma' ? BUILDINGS[t.type].fort || 1 : 1));
    t.hp -= dmg;
    // Köy saldırı altında uyarısı
    if (t.kind === 'b' && this.time - p.lastHit > 12) this.emit({ k: 'alarm', team: t.team, o: t.owner, x: t.cx, z: t.cz });
    if (t.kind === 'b') { p.lastHit = this.time; p.hitAt = { x: t.cx, z: t.cz }; }
    if (t.kind === 'u' && t.hp > 0 && !t.target && t.order.type === 'idle') {
      const s = this.entity(h.src);
      if (s && s.team !== t.team && this.gap(t.x, t.z, s) < 14) { t.target = s.id; t.auto = true; }
    }
    if (t.hp <= 0) this.kill(t, this.players[h.owner]);
  }

  kill(t, by) {
    const p = this.players[t.owner];
    if (t.kind === 'u') {
      this.units.delete(t.id); t.hp = 0; p.stats.lost++;
      if (by) by.stats.kills++;
      this.emit({ k: 'die', id: t.id, x: t.x, z: t.z });
      return;
    }
    this.removeBuilding(t);
    this.emit({ k: 'fall', id: t.id, x: t.cx, z: t.cz, s: t.size });
    if (by && t.type !== 'wall') {
      by.stats.razed++;
      const loot = BUILDINGS[t.type].size * 15 * p.age;
      by.res.gold += loot;
    }
    if (t.type === 'center') this.eliminate(p, by);
    else this.refresh(p);
  }
  removeBuilding(b) { b.hp = 0; this.buildings.delete(b.id); this.grid.setBuilding(b, OCC.NONE); }

  eliminate(p, by) {
    if (!p.alive) return;
    p.alive = false; p.ageUp = null;
    for (const b of this.ownBuildings(p.id)) { this.removeBuilding(b); this.emit({ k: 'fall', id: b.id, x: b.cx, z: b.cz, s: b.size }); }
    for (const u of [...this.units.values()]) if (u.owner === p.id) { this.units.delete(u.id); u.hp = 0; this.emit({ k: 'die', id: u.id, x: u.x, z: u.z }); }
    this.refresh(p);
    this.emit({ k: 'out', o: p.id, by: by ? by.id : -1 });
  }

  score(p) {
    const s = p.stats;
    return Math.round((p.age - 1) * 500 + s.kills * 12 + s.razed * 60 + s.upgrades * 25 + s.techs * 40
      + RES.reduce((a, r) => a + (s['gathered.' + r] || 0), 0) / 25);
  }
}

// ---------------------------------------------------------------- Komut işleyicileri (this = Game)
const COMMANDS = {
  build(p, c) {
    const d = Object.hasOwn(BUILDINGS, c.type) ? BUILDINGS[c.type] : null;
    if (!d || d.unique) return null;
    if (p.age < d.age) return `${AGES[d.age].name} gerekiyor`;
    const cells = d.line && Array.isArray(c.cells) ? c.cells.slice(0, 60) : [[c.x, c.z]];
    const own = this.ownBuildings(p.id);
    if (d.limit && own.filter((b) => b.type === c.type).length >= d.limit) return `En fazla ${d.limit} tane kurulabilir`;
    if (!d.free && this.busyBuilders(p.id) >= builderSlots(p.age)) return 'Bütün ustalar meşgul';
    if (d.workers && p.pop + d.workers > p.cap) return 'Nüfus yetersiz, ev kur';
    let err = null, ok = 0;
    for (const cell of cells) {
      if (!Array.isArray(cell)) continue;
      const x = num(cell[0]), z = num(cell[1]);
      if (x === null || z === null) continue;
      const e = placementError(this.map, own, p.age, (k) => this.grid.occ[k] !== 0, c.type, x | 0, z | 0);
      if (e) { err = e; continue; }
      if (!canAfford(p.res, d.cost)) { err = 'Kaynak yetersiz'; break; }
      this.pay(p, d.cost);
      this.addBuilding(p, c.type, x | 0, z | 0);
      ok++;
    }
    if (ok) { this.refresh(p); return null; }
    return err;
  },
  upgrade(p, c) {
    const b = this.myBuilding(p, c.id);
    if (!b || !b.done || b.up) return null;
    if (b.level >= maxLevel(b.type, p.age)) return p.age < MAX_AGE ? 'Önce çağ atlamalısın' : 'En üst seviyede';
    if (this.busyBuilders(p.id) >= builderSlots(p.age)) return 'Bütün ustalar meşgul';
    const cost = upgradeCost(b.type, b.level);
    if (!canAfford(p.res, cost)) return 'Kaynak yetersiz';
    this.pay(p, cost);
    b.up = { t: 0, total: upgradeTime(b.type, b.level) }; b.ver++;
  },
  demolish(p, c) {
    const b = this.myBuilding(p, c.id);
    if (!b || b.type === 'center') return null;
    this.refund(p, BUILDINGS[b.type].cost, b.done ? 0.4 * (b.hp / b.maxHp) : 0.9);
    for (const q of b.queue) this.refund(p, q.cost);
    this.removeBuilding(b); this.refresh(p);
    this.emit({ k: 'fall', id: b.id, x: b.cx, z: b.cz, s: b.size });
  },
  repair(p, c) {
    const b = this.myBuilding(p, c.id);
    if (!b || !b.done || b.hp >= b.maxHp) return null;
    b.repair = !b.repair; b.ver++;
  },
  train(p, c) {
    const b = this.myBuilding(p, c.id), u = Object.hasOwn(UNITS, c.line) ? UNITS[c.line] : null;
    if (!b || !b.done || !u || u.at !== b.type) return null;
    if (p.age < u.age) return `${AGES[u.age].name} gerekiyor`;
    const n = Math.min(5, Math.max(1, num(c.n) | 0 || 1)), cost = unitCost(c.line, p.age);
    for (let i = 0; i < n; i++) {
      if (b.queue.length >= 10) return i ? null : 'Eğitim sırası dolu';
      if (!canAfford(p.res, cost)) return i ? null : 'Kaynak yetersiz';
      this.pay(p, cost);
      b.queue.push({ line: c.line, t: 0, cost, started: false }); b.ver++;
    }
  },
  untrain(p, c) {
    const b = this.myBuilding(p, c.id), i = num(c.i);
    if (!b || i === null || !b.queue[i]) return null;
    this.refund(p, b.queue[i].cost); b.queue.splice(i, 1); b.blocked = false; b.ver++;
  },
  research(p, c) {
    const b = this.myBuilding(p, c.id);
    if (!b || !b.done || b.type !== 'blacksmith' || !Object.hasOwn(TECHS, c.tech)) return null;
    if (b.research) return 'Demirci meşgul';
    const l = p.techs[c.tech];
    if (l >= techCap(p.age)) return p.age < MAX_AGE ? 'Önce çağ atlamalısın' : 'En üst seviyede';
    const cost = techCost(c.tech, l);
    if (!canAfford(p.res, cost)) return 'Kaynak yetersiz';
    this.pay(p, cost);
    b.research = { tech: c.tech, t: 0, total: techTime(l, b.level) }; b.ver++;
  },
  ageup(p) {
    if (p.age >= MAX_AGE || p.ageUp) return null;
    if (this.achieved(p) < ACH_NEEDED) return `Önce ${ACH_NEEDED} başarım tamamla`;
    const n = AGES[p.age + 1];
    if (!canAfford(p.res, n.cost)) return 'Kaynak yetersiz';
    this.pay(p, n.cost);
    p.ageUp = { t: 0, total: n.time };
  },
  move(p, c) {
    const x = num(c.x), z = num(c.z), us = this.myUnits(p, c.ids);
    if (x === null || z === null) return null;
    for (const u of us) u.tries = 0;
    this.orderMove(us, x, z, c.a ? 'amove' : 'move');
  },
  attack(p, c) {
    const t = this.entity(c.t), us = this.myUnits(p, c.ids);
    if (t && t.team === p.team) return 'Takım arkadaşına saldıramazsın';
    if (!us.length) return null;
    if (!t || (t.kind === 'u' ? !this.visible(p.team, t.x, t.z) : !this.buildingKnown(p.team, t))) {
      // Hedef artık orada değil ya da görünmüyor: son görüldüğü yere saldırarak ilerle
      const x = num(c.x), z = num(c.z);
      if (x !== null && z !== null) { for (const u of us) u.tries = 0; this.orderMove(us, x, z, 'amove'); this.warnPeace(p); }
      return null;
    }
    for (const u of us) { u.order = { type: 'attack' }; u.target = t.id; u.auto = false; u.path = null; u.breach = 0; u.repath = 0; u.volley = 0; }
    this.warnPeace(p);
  },
  /** Bir düşmanın köyüne topyekûn saldırı; ids verilmezse bütün ordu gider. */
  assault(p, c) {
    const foe = this.players[num(c.foe)];
    if (!foe || !foe.alive) return null;
    if (foe.team === p.team) return 'Takım arkadaşına saldıramazsın';
    const us = Array.isArray(c.ids) && c.ids.length ? this.myUnits(p, c.ids) : [...this.units.values()].filter((u) => u.owner === p.id);
    if (!us.length) return 'Önce kışlada asker eğit';
    for (const u of us) u.tries = 0;
    this.orderMove(us, foe.start.x, foe.start.z, 'amove');
    this.emit({ k: 'assault', to: p.id, foe: foe.id, n: us.length });
    this.warnPeace(p);
  },
  stop(p, c) { for (const u of this.myUnits(p, c.ids)) { u.target = 0; u.breach = 0; this.arrive(u); } },
  rally(p, c) {
    const b = this.myBuilding(p, c.id), x = num(c.x), z = num(c.z);
    if (!b || x === null || z === null) return null;
    b.rally = { x: Math.min(this.N - 1, Math.max(1, x)), z: Math.min(this.N - 1, Math.max(1, z)) }; b.ver++;
  },
  send(p, c) {
    const to = this.players[num(c.to)], n = Math.floor(num(c.n) || 0);
    if (!to || to === p || !to.alive || !RES.includes(c.res) || n <= 0) return null;
    if (to.team !== p.team) return 'Yalnızca takım arkadaşına gönderebilirsin';
    if (p.res[c.res] < n) return 'Kaynak yetersiz';
    p.res[c.res] -= n; to.res[c.res] += n; p.stats.sent += n;
    this.emit({ k: 'gift', to: to.id, from: p.id, res: c.res, n });
  },
  trade(p, c) {
    const n = Math.floor(num(c.n) || 0);
    if (!RES.includes(c.from) || !RES.includes(c.to) || c.from === c.to || n <= 0) return null;
    if (!p.count.market) return 'Takas için pazar gerekli';
    if (p.res[c.from] < n) return 'Kaynak yetersiz';
    p.res[c.from] -= n; p.res[c.to] += Math.floor(n * TRADE_RATE);
  },
  ping(p, c) {
    const x = num(c.x), z = num(c.z);
    if (x !== null && z !== null) this.emit({ k: 'ping', team: p.team, o: p.id, x, z });
  },
};

export { UNIT_KEYS, buildingName, unitName };
