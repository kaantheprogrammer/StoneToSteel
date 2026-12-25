// Her istemciye yalnızca takımının gördüğü dünyanın değişen kısmını hazırlar.
import { ACH_NEEDED, AGES, BUILDINGS, BUILDING_KEYS, RES, UNIT_KEYS, UNITS, builderSlots } from '../shared/config.js';

const r2 = (v) => Math.round(v * 100) / 100;
const PRIVATE = new Set(['ach', 'built', 'upg', 'tech', 'gift', 'wait', 'assault']); // yalnızca sahibine
const TEAM_ONLY = new Set(['alarm', 'ping']);

export class ClientView {
  constructor(game, pid) {
    this.game = game; this.pid = pid;
    this.units = new Map(); this.buildings = new Map();
    this.n = 0;
  }

  /** Bu turun paketi. `events`: turda biriken olaylar (bütün istemciler için ortak). */
  snapshot(events) {
    const g = this.game, me = g.players[this.pid], team = me.team, all = g.over;
    const msg = { m: 's', t: r2(g.time) };
    const u = [], add = [], gone = [], n = ++this.n;

    for (const e of g.units.values()) {
      if (e.team !== team && !all && !g.visible(team, e.x, e.z)) continue;
      const x = Math.round(e.x * 50), z = Math.round(e.z * 50), hp = Math.max(1, Math.ceil((e.hp / e.st.hp) * 100));
      const d = Math.round((e.dir / Math.PI) * 32) & 63, s = d * 4 + e.state;
      const k = this.units.get(e.id);
      if (!k) { this.units.set(e.id, { x, z, hp, s, n }); add.push(e.id, e.owner, UNIT_KEYS.indexOf(e.line), x, z, hp, s); }
      else {
        k.n = n;
        if (k.x !== x || k.z !== z || k.hp !== hp || k.s !== s) { k.x = x; k.z = z; k.hp = hp; k.s = s; u.push(e.id, x, z, hp, s); }
      }
    }
    for (const [id, k] of this.units) if (k.n !== n) { this.units.delete(id); gone.push(id); }
    if (u.length) msg.u = u;
    if (add.length) msg.a = add;
    if (gone.length) msg.g = gone;

    const bs = [], rb = [];
    for (const b of g.buildings.values()) {
      const vis = b.team === team || all || g.buildingVisible(team, b);
      if (!vis) continue;
      const hp = Math.max(1, Math.ceil((b.hp / b.maxHp) * 100)), k = this.buildings.get(b.id);
      if (k && k.ver === b.ver && k.hp === hp) continue;
      this.buildings.set(b.id, { ver: b.ver, hp, b });
      const o = { id: b.id, o: b.owner, t: BUILDING_KEYS.indexOf(b.type), x: b.tx, z: b.tz, l: b.level, hp };
      if (!b.done) { o.p = r2(b.progress); o.d = BUILDINGS[b.type].time; }
      if (b.up) o.up = [r2(b.up.t), r2(b.up.total)];
      if (b.team === team) {
        o.e = r2(b.eff);
        if (b.repair) o.rp = 1;
        if (b.owner === this.pid) {
          if (b.queue.length) { o.q = b.queue.map((q) => UNIT_KEYS.indexOf(q.line)); o.qt = r2(b.queue[0].t / UNITS[b.queue[0].line].time); o.bl = b.blocked ? 1 : 0; }
          if (b.research) o.rs = [b.research.tech, r2(b.research.t), r2(b.research.total)];
          if (b.rally) o.r = [r2(b.rally.x), r2(b.rally.z)];
        }
      }
      bs.push(o);
    }
    // Yıkılmış yapılar, yeri yeniden görülünce haritadan silinir
    for (const [id, k] of this.buildings) if (!g.buildings.has(id) && (k.b.team === team || all || g.buildingVisible(team, k.b))) { this.buildings.delete(id); rb.push(id); }
    if (bs.length) msg.b = bs;
    if (rb.length) msg.rb = rb;

    const ev = [];
    for (const e of events) {
      if (PRIVATE.has(e.k)) { if (e.to === this.pid) ev.push(e); }
      else if (TEAM_ONLY.has(e.k)) { if (e.team === team) ev.push(e); }
      else if (e.k === 'atk') {
        if (all || g.visible(team, e.sx, e.sz) || g.visible(team, e.x, e.z)) ev.push({ k: 'atk', s: e.s, t: e.t, a: [r2(e.sx), r2(e.sz), r2(e.x), r2(e.z)], p: e.p || undefined });
      } else if (e.k === 'die' || e.k === 'fall') { if (all || g.visible(team, e.x, e.z)) ev.push({ ...e, x: r2(e.x), z: r2(e.z) }); }
      else ev.push(e);
    }
    if (ev.length) msg.e = ev;

    if (this.n % 3 === 1 || ev.length) msg.me = this.mine(me);
    if (this.n % 10 === 1) {
      msg.pl = g.players.map((p) => [p.age, p.alive ? 1 : 0, g.score(p), p.team === team || all ? p.pop : -1, p.afk ? 1 : 0]);
      msg.pe = Math.ceil(g.peaceLeft);
    }
    return msg;
  }

  mine(p) {
    const ach = AGES[p.age].achievements;
    return {
      res: RES.map((r) => Math.floor(p.res[r])), rate: RES.map((r) => Math.round(p.rates[r] || 0)),
      pop: p.pop, cap: p.cap, army: p.army, age: p.age, up: p.ageUp ? [r2(p.ageUp.t), p.ageUp.total] : 0,
      tech: p.techs, ach: ach.map((a) => Math.min(a.target, Math.floor(p.stats[a.stat] || 0))), done: ach.filter((a) => p.done.has(a.id)).length, need: ACH_NEEDED,
      bu: [this.game.busyBuilders(p.id), builderSlots(p.age)], count: p.count,
    };
  }

  /** Yeniden bağlanan oyuncu için keşfedilmiş alan. */
  explored() { return Buffer.from(this.game.vision.get(this.game.players[this.pid].team).seen).toString('base64'); }

  static results(g) {
    return g.players.map((p) => ({
      name: p.name, team: p.team, color: p.color, age: p.age, alive: p.alive, score: g.score(p), kills: p.stats.kills, lost: p.stats.lost,
      razed: p.stats.razed, trained: p.stats.trained, gathered: Math.round(RES.reduce((a, r) => a + (p.stats['gathered.' + r] || 0), 0)),
    }));
  }
}
