import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGES, BUILDINGS, RES, TECHS, UNITS, buildingName, unitName, unitStats } from '../shared/config.js';
import { T, depositEfficiency, generateMap } from '../shared/map.js';
import { Game } from '../server/game.js';
import { ClientView } from '../server/sync.js';

const make = (teams = [0, 1], settings = {}) => new Game({ seed: 42, settings: { peace: 0, ...settings }, players: teams.map((t, i) => ({ name: 'P' + i, team: t, color: '#fff' })) });
const run = (g, sec) => { for (let i = 0; i < sec * 10; i++) g.step(); };
const rich = (p) => { for (const r of RES) p.res[r] = 1e6; };
const units = (g, pid) => [...g.units.values()].filter((u) => u.owner === pid);
/** Kurallara uygun ilk boş yere kurar. */
const place = (g, pid, type) => {
  const s = g.players[pid].start;
  for (let r = 3; r < 14; r++) for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (!g.command(pid, { c: 'build', type, x: Math.round(s.x + Math.cos(a) * r), z: Math.round(s.z + Math.sin(a) * r) })) return [...g.buildings.values()].at(-1);
  }
  throw new Error(type + ' yerleşmedi');
};

test('her çağda her birlik ve yapının adı ve geçerli değerleri var', () => {
  for (let age = 1; age <= 6; age++) {
    for (const l in UNITS) if (UNITS[l].age <= age) {
      assert.ok(UNITS[l].names[age] && UNITS[l].weapons[age], l + age);
      for (const k of ['hp', 'atk', 'rate', 'speed']) assert.ok(unitStats(l, age)[k] > 0, `${l} ${k} ${age}`);
    }
    for (const b in BUILDINGS) if (BUILDINGS[b].age <= age) assert.ok(buildingName(b, age));
  }
  assert.ok(unitName('tank', 6) && Object.keys(TECHS).length === 5);
});

test('çağ atladıkça her birliğin saniyelik hasarı ve canı artar', () => {
  for (const l in UNITS) for (let a = UNITS[l].age; a < 6; a++) {
    const x = unitStats(l, a), y = unitStats(l, a + 1);
    assert.ok(y.hp > x.hp, `${l} can ${a}`);
    assert.ok(y.atk / y.rate > x.atk / x.rate, `${l} dps ${a}: ${x.atk / x.rate} -> ${y.atk / y.rate}`);
  }
});

test('harita 2-8 oyuncu için üretilir ve kaynaklar adildir', () => {
  for (const n of [2, 3, 4, 6, 8]) for (const seed of [1, 99, 12345]) {
    const m = generateMap(seed, n);
    assert.equal(m.starts.length, n);
    for (const tile of [T.FOREST, T.STONE, T.ORE]) {
      const c = m.starts.map((s) => {
        let k = 0;
        for (let j = 0; j < m.size; j++) for (let i = 0; i < m.size; i++) if (m.tiles[j * m.size + i] === tile && Math.hypot(i + 0.5 - s.x, j + 0.5 - s.z) < 13) k++;
        return k;
      });
      assert.ok(Math.min(...c) >= 5, `n=${n} seed=${seed} tile=${tile} ${c}`);
      assert.ok(Math.max(...c) - Math.min(...c) <= Math.max(5, Math.max(...c) * 0.25), `adaletsiz n=${n} seed=${seed} tile=${tile}: ${c}`);
    }
  }
});

test('herkes eşit kaynakla ve eşit birlikle başlar', () => {
  const g = make([0, 0, 1, 1]);
  for (const p of g.players) {
    assert.deepEqual(p.res, g.players[0].res);
    assert.equal(units(g, p.id).length, 4);
  }
});

test('takım arkadaşına saldırılamaz, düşmana saldırılır', () => {
  const g = make([0, 0, 1]);
  const [a] = units(g, 0), [b] = units(g, 1), [e] = units(g, 2);
  assert.match(g.command(0, { c: 'attack', ids: [a.id], t: b.id }), /Takım arkadaşı/);
  assert.equal(a.target, 0);
  // Yan yana koyunca da kendiliğinden saldırmaz
  for (const u of units(g, 1)) { u.x = u.ax = a.x + 0.8; u.z = u.az = a.z; }
  run(g, 5);
  for (const u of units(g, 1)) assert.equal(u.hp, u.st.hp);
  // Alan hasarı müttefike işlemez
  g.hits.push({ at: g.time, atk: 500, splash: 4, t: 0, x: a.x, z: a.z, owner: 0, team: 0, src: 0, st: null });
  run(g, 0.2);
  assert.equal(units(g, 1).length, 4);
  e.x = e.ax = a.x + 0.8; e.z = e.az = a.z;
  run(g, 4);
  assert.ok(e.hp < e.st.hp, 'düşman hasar almalı');
});

test('barış süresinde saldırı olmaz', () => {
  const g = make([0, 1], { peace: 3 });
  const [a] = units(g, 0), [e] = units(g, 1);
  e.x = e.ax = a.x + 0.8; e.z = e.az = a.z;
  assert.ok(!g.command(0, { c: 'attack', ids: [a.id], t: e.id }), 'emir kabul edilir');
  assert.ok(g.events.some((x) => x.k === 'wait' && x.to === 0), 'oyuncuya barış süresi bildirilir');
  run(g, 5);
  assert.equal(e.hp, e.st.hp);
});

test('barışta verilen saldırı emri barış bitince uygulanır', () => {
  const g = make([0, 1], { peace: 3 });
  g.time = 160;
  const foe = [...g.buildings.values()].find((b) => b.owner === 1), us = units(g, 0);
  us.forEach((u, i) => { u.x = u.ax = foe.cx + 4 + i * 0.6; u.z = u.az = foe.cz; });
  g.updateVision();
  g.command(0, { c: 'attack', ids: us.map((u) => u.id), t: foe.id });
  run(g, 10);
  assert.equal(foe.hp, foe.maxHp, 'barışta hasar yok');
  run(g, 20);
  assert.ok(foe.hp < foe.maxHp, 'barış bitince saldırmalı');
});

test('sis altında kalan yapıya verilen saldırı emri uygulanır', () => {
  const g = make([0, 1]);
  const foe = [...g.buildings.values()].find((b) => b.owner === 1), us = units(g, 0);
  g.vision.get(0).seen.fill(1); // daha önce keşfedilmiş ama şu an görünmüyor
  assert.ok(!g.buildingVisible(0, foe));
  g.command(0, { c: 'attack', ids: us.map((u) => u.id), t: foe.id });
  const d = () => Math.hypot(us[0].x - foe.cx, us[0].z - foe.cz), d0 = d();
  run(g, 5);
  assert.equal(us[0].order.type, 'attack');
  assert.ok(d() < d0 - 5, 'hedefe doğru yürümeli');
});

test('hiç görülmemiş yapı hedef alınamaz, yıkılmış hedefin yerine ilerlenir', () => {
  const g = make([0, 1]);
  const foe = [...g.buildings.values()].find((b) => b.owner === 1), us = units(g, 0), ids = us.map((u) => u.id);
  g.command(0, { c: 'attack', ids, t: foe.id });
  assert.equal(us[0].target, 0);
  g.command(0, { c: 'attack', ids, t: 987654, x: foe.cx, z: foe.cz });
  assert.equal(us[0].order.type, 'amove');
});

test('köye saldır komutu bütün orduyu yollar, ordu köyü yıkar', () => {
  const g = make([0, 1]);
  rich(g.players[0]); g.players[0].age = 3;
  for (let i = 0; i < 24; i++) g.unstick(g.addUnit(g.players[0], i % 4 ? 'infantry' : 'siege', g.players[0].start.x + 5, g.players[0].start.z + 5));
  assert.match(g.command(0, { c: 'assault', foe: 0 }), /Takım arkadaş/);
  assert.ok(!g.command(0, { c: 'assault', foe: 1 }));
  assert.ok(units(g, 0).every((u) => u.order.type === 'amove'));
  for (let i = 0; i < 2400 && !g.over; i++) g.step();
  assert.equal(g.winner, 0, 'düşman köyü yıkılmalı');
});

test('köyün içinde boşta kalan asker önündeki yapıya kendiliğinden saldırır', () => {
  const g = make([0, 1]);
  const foe = [...g.buildings.values()].find((b) => b.owner === 1), us = units(g, 0);
  for (const u of units(g, 1)) g.units.delete(u.id);
  us.forEach((u, i) => { u.x = u.ax = foe.cx + 4; u.z = u.az = foe.cz + i * 0.7; });
  run(g, 6);
  assert.ok(foe.hp < foe.maxHp);
});

test('mancınık, top ve füze savunma yapılarının menzilini aşar ve çağla güçlenir', () => {
  const reach = Math.max(...Object.values(BUILDINGS).filter((b) => b.atk).map((b) => b.range + b.size / 2));
  for (const l of ['siege', 'cannon', 'rocket']) for (let a = UNITS[l].age; a <= 6; a++) assert.ok(unitStats(l, a).range > reach - 1.5, `${l} ${a}`);
  const perSec = (l, a) => { const s = unitStats(l, a); return (s.atk * s.salvo * s.vsB) / s.rate; };
  for (const l of ['siege', 'cannon', 'rocket']) for (let a = UNITS[l].age; a <= 6; a++) assert.ok(perSec(l, a) > perSec('infantry', a) * 2.5, `${l} ${a} yapı hasarı ${perSec(l, a)}`);
  assert.ok(unitStats('rocket', 6).range > unitStats('siege', 6).range);
});

test('füze salvosu birden çok mermi atar ve uzaktan yapı yıkar', () => {
  const g = make([0, 1]);
  for (const p of g.players) { p.age = 6; g.restat(p); }
  const foe = [...g.buildings.values()].find((b) => b.owner === 1);
  for (const u of [...g.units.values()]) g.units.delete(u.id);
  g.vision.get(0).seen.fill(1);
  const r = g.addUnit(g.players[0], 'rocket', foe.cx, foe.cz); g.unstick(r);
  const a = g.players[1].start.a + Math.PI; r.x = foe.cx + Math.cos(a) * 18; r.z = foe.cz + Math.sin(a) * 18; g.unstick(r);
  g.command(0, { c: 'attack', ids: [r.id], t: foe.id });
  run(g, 4);
  const shots = g.events.filter((e) => e.k === 'atk' && e.p === 'missile');
  assert.equal(shots.length, 3);
  assert.ok(foe.hp < foe.maxHp * 0.95, 'uzaktan hasar vermeli');
});

test('yapı kurulur, yükseltilir, üretim artar; başkasının yapısına dokunulamaz', () => {
  const g = make(), p = g.players[0]; rich(p);
  const before = p.rates.food;
  const f = place(g, 0, 'farm');
  assert.ok(!f.done);
  run(g, 13);
  assert.ok(f.done && p.rates.food > before);
  const r1 = p.rates.food;
  p.age = 2;
  assert.equal(g.command(1, { c: 'upgrade', id: f.id }) ?? null, null);
  assert.equal(f.up, null, 'rakip yükseltemez');
  g.command(0, { c: 'upgrade', id: f.id });
  run(g, 20);
  assert.equal(f.level, 2);
  assert.ok(p.rates.food > r1);
  assert.match(g.command(0, { c: 'upgrade', id: f.id }), /çağ/);
});

test('kaynak yetmezse ya da çağ uygun değilse yapı kurulmaz', () => {
  const g = make(), p = g.players[0];
  const n = g.buildings.size;
  assert.match(g.command(0, { c: 'build', type: 'castle', x: 1, z: 1 }), /Orta Çağ/);
  for (const r of RES) p.res[r] = 0;
  const s = p.start;
  assert.ok(g.command(0, { c: 'build', type: 'house', x: s.x + 4, z: s.z }));
  assert.equal(g.buildings.size, n);
});

test('üç başarımla çağ atlanır, birlikler gelişir', () => {
  const g = make(), p = g.players[0]; rich(p);
  assert.match(g.command(0, { c: 'ageup' }), /başarım/);
  const bk = place(g, 0, 'barracks');
  run(g, 20);
  for (let i = 0; i < 3; i++) { place(g, 0, 'house'); run(g, 13); }
  g.command(0, { c: 'train', id: bk.id, line: 'infantry', n: 5 }); g.command(0, { c: 'train', id: bk.id, line: 'infantry', n: 1 });
  run(g, 60);
  p.stats['gathered.food'] = 400; run(g, 1);
  assert.ok(g.achieved(p) >= 3, [...p.done].join());
  const u = units(g, 0)[0], hp = u.st.hp, atk = u.st.atk;
  assert.equal(g.command(0, { c: 'ageup' }) ?? null, null);
  run(g, AGES[2].time + 1);
  assert.equal(p.age, 2);
  assert.ok(u.st.hp > hp && u.st.atk > atk);
});

test('müttefike kaynak gönderilir, düşmana gönderilmez', () => {
  const g = make([0, 0, 1]);
  const f = g.players[1].res.food;
  assert.equal(g.command(0, { c: 'send', to: 1, res: 'food', n: 100 }) ?? null, null);
  assert.equal(g.players[1].res.food, f + 100);
  assert.match(g.command(0, { c: 'send', to: 2, res: 'food', n: 10 }), /takım arkadaş/i);
  g.command(0, { c: 'send', to: 1, res: 'food', n: -50 });
  g.command(0, { c: 'send', to: 1, res: 'constructor', n: 5 });
  assert.equal(g.players[1].res.food, f + 100);
});

test('merkez yıkılınca oyuncu elenir, son takım kazanır', () => {
  const g = make([0, 1]);
  const c = [...g.buildings.values()].find((b) => b.owner === 1);
  g.damage(c, { atk: 1e6, owner: 0, team: 0, src: 0, st: null }, 1);
  run(g, 1.1);
  assert.ok(!g.players[1].alive && g.over);
  assert.equal(g.winner, 0);
  assert.equal(units(g, 1).length, 0);
});

test('bozuk komutlar oyunu çökertmez', () => {
  const g = make();
  const bad = [null, 5, {}, { c: 'constructor' }, { c: '__proto__' }, { c: 'build' }, { c: 'build', type: 'toString', x: 1, z: 1 }, { c: 'build', type: 'wall', cells: [1, null, ['a', {}], [NaN, 2]] },
    { c: 'move', ids: 'x', x: 1, z: 1 }, { c: 'move', ids: [1, 2, 3, 'q'], x: 1e99, z: -1e99 }, { c: 'move', ids: [2], x: null, z: 3 }, { c: 'attack', ids: [{}], t: {} }, { c: 'train', id: 1, line: 'hasOwnProperty' },
    { c: 'untrain', id: 1, i: -1 }, { c: 'send', to: 'x', res: 'gold', n: 1 }, { c: 'trade', from: 'gold', to: 'food', n: Infinity }, { c: 'rally', id: 1, x: 1e9, z: 1e9 }, { c: 'research', id: 1, tech: 'valueOf' }];
  for (const c of bad) g.command(0, c);
  run(g, 3);
  for (const u of g.units.values()) assert.ok(Number.isFinite(u.x + u.z));
});

test('ordu uzak hedefe yürür', () => {
  const g = make(), us = units(g, 0), s = g.players[1].start;
  g.units.forEach((u) => { if (u.owner === 1) g.units.delete(u.id); });
  const x = s.x + Math.cos(s.a + Math.PI) * 13, z = s.z + Math.sin(s.a + Math.PI) * 13;
  g.command(0, { c: 'move', ids: us.map((u) => u.id), x, z });
  run(g, 45);
  for (const u of us) assert.ok(Math.hypot(u.x - x, u.z - z) < 4, `${u.x},${u.z} -> ${x},${z}`);
});

test('surla çevrili düşmana ulaşmak için sur kırılır', () => {
  const g = make(), p = g.players[1], s = p.start; rich(p); p.age = 3; g.restat(p);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.max(Math.abs(i), Math.abs(j)) === 6) {
    const k = (s.z + j) * g.N + s.x + i;
    if (!g.grid.occ[k]) { g.grid.terrain[k] = 0; g.addBuilding(p, 'wall', s.x + i, s.z + j, true); }
  }
  g.units.forEach((u) => { if (u.owner === 1) g.units.delete(u.id); });
  const a = s.a + Math.PI, walls = () => [...g.buildings.values()].filter((b) => b.type === 'wall').length, n0 = walls();
  const us = Array.from({ length: 30 }, (_, i) => g.addUnit(g.players[0], 'infantry', s.x + Math.cos(a) * 12 + (i % 6) * 0.7, s.z + Math.sin(a) * 12 + ((i / 6) | 0) * 0.7));
  for (const u of us) { g.unstick(u); u.st = { ...u.st, hp: 1e5, atk: 60 }; u.hp = 1e5; }
  g.command(0, { c: 'move', ids: us.map((u) => u.id), x: s.x, z: s.z, a: 1 });
  run(g, 60);
  assert.ok(walls() < n0, 'sur kırılmadı');
  assert.ok(g.over || [...g.buildings.values()].find((b) => b.type === 'center' && b.owner === 1).hp < 3000, 'merkeze ulaşılamadı');
});

test('istemci yalnızca takımının gördüğünü alır', () => {
  const g = make([0, 1]), v = new ClientView(g, 0);
  const s = v.snapshot([]);
  const owners = new Set(); for (let i = 1; i < s.a.length; i += 7) owners.add(s.a[i]);
  assert.deepEqual([...owners], [0]);
  assert.ok(s.b.every((b) => b.o === 0));
  assert.equal(v.snapshot([]).a, undefined, 'değişmeyen birlik tekrar gönderilmez');
});

test('yatağa yakınlık verimi belirler', () => {
  const m = generateMap(7, 4), s = m.starts[0];
  let best = 0;
  for (let j = -12; j < 12; j++) for (let i = -12; i < 12; i++) best = Math.max(best, depositEfficiency(m, 'quarry', s.x + i, s.z + j));
  assert.ok(best >= 1, 'en iyi verim ' + best);
  assert.ok(depositEfficiency(m, 'quarry', s.x, s.z) < 0.6);
});

test('köy merkezi ve kale ağır silaha dirençli, ev değil', () => {
  const g = make([0, 1]), [a, b] = g.players, hit = (type) => {
    const t = [...g.buildings.values()].find((x) => x.owner === b.id), was = t.type; t.type = type; t.hp = 1e6;
    g.damage(t, { atk: 100, st: unitStats('siege', 4), owner: a.id, src: 0 }, 1); t.type = was; return 1e6 - t.hp;
  };
  assert.ok(Math.abs(hit('center') / hit('house') - 0.4) < 0.01); assert.ok(Math.abs(hit('castle') / hit('house') - 0.5) < 0.01);
});
