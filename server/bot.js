// Yapay zekâ oyuncusu. İnsanlarla aynı komut arayüzünü kullanır; ek kaynak ya da hile almaz.
import {
  ACH_NEEDED, AGES, BUILDINGS, MAX_AGE, MAX_POP, TECH_KEYS, UNITS, builderSlots, canAfford, maxLevel, techCap, techCost,
  territoryRadius, unitCost, upgradeCost,
} from '../shared/config.js';
import { depositEfficiency, placementError } from '../shared/map.js';

const LEVELS = {
  kolay: { think: 3.2, wave: 12, waveGrow: 5, reserve: 1.5, idle: 0.35 },
  orta: { think: 1.7, wave: 14, waveGrow: 9, reserve: 1.15, idle: 0.1 },
  zor: { think: 0.8, wave: 16, waveGrow: 13, reserve: 1, idle: 0 },
};

// Çağ başına hedeflenen yapı sayıları
const GOALS = {
  house: [0, 3, 5, 8, 10, 11, 12], farm: [0, 3, 5, 6, 7, 8, 8], lumber: [0, 2, 3, 5, 6, 6, 6], quarry: [0, 1, 2, 2, 3, 3, 3],
  mine: [0, 0, 2, 2, 3, 3, 4], market: [0, 0, 1, 2, 3, 3, 3], barracks: [0, 1, 1, 2, 2, 3, 3], range: [0, 0, 1, 1, 2, 2, 2],
  stable: [0, 0, 1, 1, 1, 1, 1], tower: [0, 0, 1, 3, 3, 4, 4], blacksmith: [0, 0, 0, 1, 1, 1, 1], siege: [0, 0, 1, 1, 1, 2, 2],
  castle: [0, 0, 0, 0, 1, 1, 1], hospital: [0, 0, 0, 0, 1, 1, 1], bank: [0, 0, 0, 0, 0, 1, 2], factory: [0, 0, 0, 0, 0, 0, 1],
};
const ORDER = ['farm', 'lumber', 'house', 'quarry', 'barracks', 'mine', 'market', 'range', 'stable', 'blacksmith', 'tower', 'siege', 'castle', 'bank', 'hospital', 'factory'];
const MIX = { infantry: 3, spear: 2, ranged: 4, cavalry: 2, raider: 2, siege: 1.3, cannon: 1.3, rocket: 1.1, grenadier: 2, tank: 2.5 };

export class Bot {
  constructor(game, pid, difficulty = 'orta') {
    this.game = game; this.pid = pid;
    this.cfg = LEVELS[difficulty] || LEVELS.orta;
    this.next = 1 + Math.random(); this.waves = 0; this.wave = null; this.failed = {};
    this.temper = 0.8 + Math.random() * 0.5; // kimi bot aceleci, kimi sabırlı
  }

  update() {
    const g = this.game, p = g.players[this.pid];
    if (!p.alive || g.time < this.next) return;
    this.next = g.time + this.cfg.think * (0.8 + Math.random() * 0.4);
    this.p = p;
    this.own = g.ownBuildings(this.pid);
    this.army = [...g.units.values()].filter((u) => u.owner === this.pid);
    this.war();
    if (Math.random() < this.cfg.idle) return;
    this.grow();
  }
  cmd(c) { return this.game.command(this.pid, c); }

  // ------------------------------------------------------------ Ekonomi
  grow() {
    const { p, own } = this, g = this.game;
    const ready = g.achieved(p) >= ACH_NEEDED && p.age < MAX_AGE && !p.ageUp;
    if (ready && !this.cmd({ c: 'ageup' })) return;
    // Çağ parası biriktirirken harcanabilir pay
    let saving = ready ? AGES[p.age + 1].cost : null;
    if (!saving && this.army.length > 6 + p.age * 5) { // başarım isteyen yapı (kale, banka...) için biriktir
      const m = AGES[p.age].achievements.find((a) => a.stat.startsWith('count.') && !p.done.has(a.id));
      if (m) saving = BUILDINGS[m.stat.slice(6)].cost;
    }
    const spare = (cost) => {
      if (!canAfford(p.res, cost)) return false;
      if (!saving) return true;
      for (const r in cost) if (saving[r] && p.res[r] - cost[r] < saving[r] * this.cfg.reserve) return false;
      return true;
    };

    this.balance(saving);
    const count = {};
    for (const b of own) count[b.type] = (count[b.type] || 0) + 1;
    const free = builderSlots(p.age) - g.busyBuilders(this.pid);
    const tight = p.cap - p.pop < 4 + p.age * 2;
    let built = false;
    if (free > 0) {
      const list = tight ? ['house', ...ORDER] : ORDER;
      for (const type of list) {
        const d = BUILDINGS[type];
        if (d.age > p.age || (d.limit && (count[type] || 0) >= d.limit)) continue;
        const goal = GOALS[type][p.age] + (type === 'house' && tight && p.cap < MAX_POP ? 3 : 0);
        if ((count[type] || 0) >= goal || (this.failed[type] || 0) > g.time) continue;
        if (d.workers && p.pop + d.workers > p.cap) continue;
        const must = AGES[p.age].achievements.some((a) => a.stat === 'count.' + type && !p.done.has(a.id));
        if (!(must ? canAfford(p.res, d.cost) : spare(d.cost))) {
          if (!saving && (count[type] || 0) === 0) return this.train(spare, 0.5); // ilk yapı için biriktir
          continue;
        }
        const spot = this.findSpot(type);
        if (!spot) { this.failed[type] = g.time + 25; continue; }
        if (!this.cmd({ c: 'build', type, x: spot[0], z: spot[1] })) { built = true; break; }
      }
      if (!built) this.upgrade(spare);
    }
    const smith = own.find((b) => b.type === 'blacksmith' && b.done && !b.research);
    if (smith) {
      const t = TECH_KEYS.filter((k) => p.techs[k] < techCap(p.age)).sort((a, b) => p.techs[a] - p.techs[b])[0];
      if (t && spare(techCost(t, p.techs[t]))) this.cmd({ c: 'research', id: smith.id, tech: t });
    }
    for (const b of own) if (b.done && !b.repair && b.hp < b.maxHp * 0.7 && b.type !== 'wall') this.cmd({ c: 'repair', id: b.id });
    this.train(spare, 1);
  }

  upgrade(spare) {
    const { p } = this;
    const pri = { farm: 0, mine: 0, market: 0, lumber: 1, quarry: 1, bank: 0, center: 2, house: 2, barracks: 3, range: 3, stable: 3, tower: 3, castle: 3, blacksmith: 3, siege: 4, factory: 3, hospital: 4 };
    const c = this.own.filter((b) => b.done && !b.up && b.level < maxLevel(b.type, p.age) && b.type in pri)
      .sort((a, b) => a.level * 2 + pri[a.type] - (b.level * 2 + pri[b.type]));
    for (const b of c.slice(0, 3)) if (spare(upgradeCost(b.type, b.level))) { this.cmd({ c: 'upgrade', id: b.id }); return; }
  }

  train(spare, k) {
    const { p, own, army } = this;
    const have = {};
    for (const u of army) have[u.line] = (have[u.line] || 0) + 1;
    const need = AGES[p.age].achievements.filter((a) => a.stat.startsWith('trained') && !p.done.has(a.id)).map((a) => a.stat.split('.')[1]);
    const goal = Math.min(95, 8 + p.age * 13 + this.waves * 4) * k;
    if (army.length >= goal && !need.length) return;
    for (const b of own) {
      if (!b.done || b.queue.length >= (p.res.food > 600 * p.age ? 5 : 2)) continue;
      const lines = Object.keys(UNITS).filter((l) => UNITS[l].at === b.type && UNITS[l].age <= p.age);
      if (!lines.length) continue;
      const score = (l) => (have[l] || 0) / (MIX[l] * (need.includes(l) || (need.includes('mounted') && UNITS[l].cls === 'atli') || (need.includes('heavy') && UNITS[l].cls === 'kusatma') ? 4 : 1));
      lines.sort((x, y) => score(x) - score(y));
      const l = lines[0];
      if (spare(unitCost(l, p.age)) && !this.cmd({ c: 'train', id: b.id, line: l, n: 1 })) have[l] = (have[l] || 0) + 1;
    }
  }

  /** Pazarda fazlayı eksiğe çevir. */
  balance(saving) {
    const { p } = this;
    if (!p.count.market) return;
    const want = saving || { food: 300 * p.age, wood: 250 * p.age, stone: 200 * p.age, metal: 200 * p.age, gold: 200 * p.age };
    let lo = null, hi = null, lr = 1, hr = 2.2;
    for (const r in want) {
      const q = p.res[r] / want[r];
      if (q < lr) { lr = q; lo = r; }
      if (q > hr) { hr = q; hi = r; }
    }
    if (lo && hi && lr < 0.75) this.cmd({ c: 'trade', from: hi, to: lo, n: Math.floor((p.res[hi] - want[hi]) * 0.35) });
  }

  findSpot(type) {
    const g = this.game, { p, own } = this, d = BUILDINGS[type], map = g.map, s = p.start;
    const occ = (k) => g.grid.occ[k] !== 0;
    const inward = s.a + Math.PI;
    let best = null, bs = -1e9;
    const R = territoryRadius('center', p.age);
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * (R - 4);
      const cx = s.x + Math.cos(a) * r, cz = s.z + Math.sin(a) * r;
      const tx = Math.round(cx - d.size / 2), tz = Math.round(cz - d.size / 2);
      if (placementError(map, own, p.age, occ, type, tx, tz)) continue;
      // Askerler sıkışmasın diye yapıların arasında yol bırak
      let tightSpot = false;
      for (let j = -1; j <= d.size && !tightSpot; j++) for (let q = -1; q <= d.size; q++) {
        if (j >= 0 && j < d.size && q >= 0 && q < d.size) continue;
        const k = (tz + j) * g.N + tx + q;
        if (g.grid.kind[k] === 1) { tightSpot = true; break; }
      }
      if (tightSpot) continue;
      const front = Math.cos(a - inward) * r;
      let score = -r * 0.5 + Math.random() * 2;
      if (d.deposit) score += depositEfficiency(map, type, tx + d.size / 2, tz + d.size / 2) * 40;
      else {
        if (['tower', 'castle'].includes(type)) score += front * 1.3;
        else if (d.cat === 'ordu') score += front * 0.6;
        else score -= front * 0.4;
        score -= depositEfficiency(map, 'quarry', cx, cz) * 6 + depositEfficiency(map, 'mine', cx, cz) * 6; // yatakların önünü kapatma
      }
      if (score > bs) { bs = score; best = [tx, tz]; }
    }
    return best;
  }

  // ------------------------------------------------------------ Savaş
  war() {
    const g = this.game, { p, army } = this;
    if (g.peaceLeft > 0 || !army.length) return;
    // Savunma: kendi ya da müttefik köyü saldırı altında
    const threat = this.threat();
    if (threat) {
      const def = army.filter((u) => !this.wave?.ids.has(u.id) && (u.order.type === 'idle' || u.order.type === 'move') && !u.target);
      if (def.length) this.cmd({ c: 'move', ids: def.map((u) => u.id), x: threat.x, z: threat.z, a: 1 });
    }
    if (this.wave) {
      const alive = army.filter((u) => this.wave.ids.has(u.id));
      const foe = g.players[this.wave.foe];
      if (alive.length < this.wave.size * 0.25 || !foe.alive) {
        if (alive.length) this.cmd({ c: 'move', ids: alive.map((u) => u.id), ...this.rallyPoint(), a: 0 });
        this.wave = null;
      } else {
        const idle = alive.filter((u) => u.order.type === 'idle' && !u.target);
        if (idle.length) {
          const t = this.objective(foe, idle[0]);
          if (t) this.cmd({ c: 'move', ids: idle.map((u) => u.id), x: t.cx, z: t.cz, a: 1 });
        }
      }
      return;
    }
    const power = army.reduce((s, u) => s + UNITS[u.line].pop, 0);
    const size = Math.min((this.cfg.wave + this.cfg.waveGrow * Math.min(4, this.waves)) * this.temper + p.age * 4, (p.cap - (p.pop - power)) * 0.8);
    // Takım arkadaşı saldırıya çıktıysa yarı yolda da olsa ona katıl
    const call = g.focus?.[p.team], join = call && call.by !== p.id && g.time - call.at < 25;
    if (!threat && army.length >= 6 && power >= size * (join ? 0.5 : 1)) {
      const foe = this.pickFoe();
      if (!foe) return;
      const go = army.filter((u, i) => i % 6 !== 5); // altıda biri köyde kalır
      this.wave = { ids: new Set(go.map((u) => u.id)), size: go.length, foe: foe.id };
      this.waves++;
      this.cmd({ c: 'move', ids: go.map((u) => u.id), x: foe.start.x, z: foe.start.z, a: 1 });
    } else if (!threat) {
      const rp = this.rallyPoint();
      const far = army.filter((u) => u.order.type === 'idle' && !u.target && Math.hypot(u.x - rp.x, u.z - rp.z) > 9);
      if (far.length) this.cmd({ c: 'move', ids: far.map((u) => u.id), ...rp, a: 1 });
    }
  }

  rallyPoint() {
    const s = this.p.start, a = s.a + Math.PI;
    return { x: s.x + Math.cos(a) * 9, z: s.z + Math.sin(a) * 9 };
  }
  threat() {
    const g = this.game;
    for (const q of g.players) {
      if (q.team !== this.p.team || !q.alive || !q.hitAt || g.time - q.lastHit > 6) continue;
      if (q === this.p || Math.hypot(q.start.x - this.p.start.x, q.start.z - this.p.start.z) < 75) return q.hitAt;
    }
    return null;
  }
  /** Takımca aynı hedefe yüklen: önce müttefiklerin saldırdığı, sonra en yakın düşman. */
  pickFoe() {
    const g = this.game, s = this.p.start;
    const foes = g.players.filter((q) => q.alive && q.team !== this.p.team);
    const score = (q) => Math.hypot(q.start.x - s.x, q.start.z - s.z) + g.score(q) / 150 - (g.focus?.[this.p.team]?.foe === q.id ? 45 : 0);
    foes.sort((a, b) => score(a) - score(b));
    if (foes[0]) (g.focus ||= {})[this.p.team] = { foe: foes[0].id, by: this.p.id, at: g.time };
    return foes[0] || null;
  }
  objective(foe, u) {
    let best = null, bs = 1e9;
    for (const b of this.game.buildings.values()) {
      if (b.owner !== foe.id || b.type === 'wall') continue;
      const d = Math.hypot(b.cx - u.x, b.cz - u.z) + (b.type === 'center' ? -4 : 0);
      if (d < bs) { bs = d; best = b; }
    }
    return best;
  }
}
