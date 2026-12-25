// Botları birbirine karşı ekransız oynatır; denge ve hız ölçümü için.
// Kullanım: node tools/sim.js <tohum> <takımlar ör. 0,0,1,1> <zorluk> <azami dakika>
import { AGES, RES } from '../shared/config.js';
import { Bot } from '../server/bot.js';
import { Game } from '../server/game.js';
import { ClientView } from '../server/sync.js';

const [seed = '1', teams = '0,0,1,1', diff = 'orta', maxMin = '45'] = process.argv.slice(2);
const T = teams.split(',').map(Number), diffs = diff.split(',');
const g = new Game({ seed: +seed, settings: { peace: 3 }, players: T.map((t, i) => ({ name: 'B' + i, team: t, color: '#fff', bot: true })) });
const bots = T.map((_, i) => new Bot(g, i, diffs[i % diffs.length]));
const view = new ClientView(g, 0);
const ages = T.map(() => [0]), out = [];
let worst = 0, total = 0, bytes = 0, maxBytes = 0, maxUnits = 0;
const t0 = performance.now();
while (!g.over && g.time < maxMin * 60) {
  const a = performance.now();
  for (const b of bots) b.update();
  g.step();
  const dt = performance.now() - a;
  worst = Math.max(worst, dt); total += dt;
  const n = JSON.stringify(view.snapshot(g.events)).length;
  bytes += n; maxBytes = Math.max(maxBytes, n); maxUnits = Math.max(maxUnits, g.units.size);
  for (const e of g.events) {
    if (e.k === 'age') ages[e.o].push(+(g.time / 60).toFixed(1));
    if (e.k === 'out') out.push(`B${e.o}@${(g.time / 60).toFixed(1)}`);
  }
  g.events = [];
}
console.log(`tohum=${seed} takım=${teams} ${diff} | süre ${(g.time / 60).toFixed(1)} dk, kazanan ${g.over ? g.winner : '-'}, elenen ${out.join(' ')} | tur ort ${(total / g.tick).toFixed(2)} ms, en kötü ${worst.toFixed(0)} ms | ${(bytes / g.time / 1024).toFixed(1)} KB/s, en çok birlik ${maxUnits} | gerçek ${((performance.now() - t0) / 1000).toFixed(1)} sn`);
g.players.forEach((p, i) => console.log(`  B${i} t${p.team} ${AGES[p.age].name.padEnd(12)} çağlar ${ages[i].join('/')} | ordu ${p.army} nüfus ${p.pop}/${p.cap} | öldürme ${p.stats.kills} yıkım ${p.stats.razed} | gelir ${RES.map((r) => r[0] + Math.round(p.rates[r])).join(' ')} | kasa ${RES.map((r) => Math.round(p.res[r])).join('/')}`));
