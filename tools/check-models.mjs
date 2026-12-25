// Bütün yapı ve birlik modellerini kurar; hata, NaN ve üçgen sayısını denetler.
import { BUILDINGS, UNITS } from '../shared/config.js';
import { geo } from '../client/src/render/models.js';
let n = 0, tri = 0, worst = ['', 0];
const check = (k) => {
  const g = geo(k), p = g.attributes.position;
  for (const a of Object.values(g.attributes)) for (const v of a.array) if (!Number.isFinite(v)) throw new Error(k + ' bozuk değer');
  n++; tri += p.count / 3; if (p.count / 3 > worst[1]) worst = [k, p.count / 3];
};
for (let a = 1; a <= 6; a++) {
  for (const b in BUILDINGS) if (BUILDINGS[b].age <= a) for (const t of [0, 1]) check(`b/${b}/${a}/${t}`);
  for (const u in UNITS) if (UNITS[u].age <= a) check(`u/${u}/${a}`);
}
for (const s of [1, 2, 3, 4]) check('s/' + s);
for (const r of ['gold', 'food', 'wood', 'stone', 'metal', 'pop']) check('r/' + r);
console.log(`${n} model tamam, ortalama ${Math.round(tri / n)} üçgen, en ağır ${worst.join(' ')}`);
