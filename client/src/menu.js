// Ana menü, oda ekranı ve arka plandaki "altı çağ" sahnesi.
import { AGES, BUILDINGS, DIFFICULTY, PEACE_OPTIONS, SPEED_OPTIONS, START_RES, TEAM_COLORS, TEAM_NAMES, UNITS } from '../../shared/config.js';
import { placementError, rng } from '../../shared/map.js';
import { play, unlock } from './audio.js';
import { State } from './state.js';
import { $, $$, ROMAN, bindGfx, esc, gfxSeg, toast } from './ui.js';

/** Menü sahnesi: haritadaki altı köyün her biri bir çağı gösterir. */
export function showcase() {
  const s = new State({ seed: 20, you: 0, settings: { peace: 0, speed: 1 }, solo: true, players: Array.from({ length: 6 }, (_, i) => ({ name: AGES[i + 1].name, team: i, color: ['#d8412f', '#2f6fd8', '#e0a91b', '#2f9e52', '#a82448', '#2f6fd8'][i] })) });
  const r = rng(9);
  let id = 1;
  const add = (o, type, tx, tz, level) => { const d = BUILDINGS[type].size, b = { id: id++, o, type, tx, tz, size: d, cx: tx + d / 2, cz: tz + d / 2, level, hp: 100, done: true, p: 1, at: 0, atk: -9, dmg: -1e9 }; s.buildings.set(b.id, b); s.fill(b, b.id); return b; };
  s.players.forEach((p, i) => {
    p.age = i + 1;
    const st = s.map.starts[i], own = [add(i, 'center', st.x - 2, st.z - 2, i + 1)];
    const want = ['barracks', 'farm', 'house', 'house', 'market', 'house', 'range', 'tower', 'castle', 'stable', 'house', 'farm', 'blacksmith', 'bank', 'house', 'siege', 'factory', 'hospital', 'tower', 'house', 'house', 'lumber', 'quarry', 'mine'];
    for (const t of want) {
      if (BUILDINGS[t].age > p.age) continue;
      for (let k = 0; k < 240; k++) {
        const a = r() * 6.28, q = 4.2 + k * 0.035, x = Math.round(st.x + Math.cos(a) * q - BUILDINGS[t].size / 2), z = Math.round(st.z + Math.sin(a) * q - BUILDINGS[t].size / 2);
        if (placementError(s.map, own, 6, (c) => s.occ[c] !== 0, t, x, z)) continue;
        let tight = false; const S = BUILDINGS[t].size;
        for (let j = -1; j <= S && !tight; j++) for (let m = -1; m <= S; m++) if (s.occ[(z + j) * s.N + x + m]) { tight = true; break; }
        if (!tight) { own.push(add(i, t, x, z, Math.max(1, i))); break; }
      }
    }
    const lines = Object.keys(UNITS).filter((l) => UNITS[l].age <= p.age), out = st.a + Math.PI;
    let f = 10.5; lines.forEach((l) => { const heavy = ['siege', 'cannon', 'rocket', 'tank'].includes(l); if (heavy) f += 0.9; for (let k = 0; k < 5; k++) {
      const gap = heavy ? 2.1 : UNITS[l].pop > 1 ? 1.25 : 0.85, sd = (k - 2) * gap, x = st.x + Math.cos(out) * f - Math.sin(out) * sd, z = st.z + Math.sin(out) * f + Math.cos(out) * sd, c = (z | 0) * s.N + (x | 0);
      if (s.map.tiles[c] || s.occ[c]) continue;
      s.units.set(id, { id, o: i, line: l, x, z, px: x, pz: z, rx: x, rz: z, t0: 0, hp: 100, dir: out, rdir: out, st: 0, ph: id, mv: 0, atk: -9 }); id++;
    } f += heavy ? 1.9 : 1.25; });
  });
  s.bver++;
  return s;
}

export class Menu {
  constructor(net, engine) { this.net = net; this.engine = engine; this.el = $('#menu'); this.rooms = []; this.room = null; this.name = localStorage.getItem('ad') || ''; }
  show() { this.el.hidden = false; this.room = null; this.main(); }
  hide() { this.el.hidden = true; this.el.innerHTML = ''; this.room = null; }
  go(m, extra = {}) { unlock(); play('click'); const n = $('#nm')?.value.trim() || this.name || 'Oyuncu'; this.name = n; localStorage.setItem('ad', n); this.net.send({ m, name: n, ...extra }); }

  main() {
    const code = new URLSearchParams(location.search).get('oda') || '';
    this.el.className = 'home';
    this.el.innerHTML = `<div class="hero"><h1>Stone to Steel</h1><p>Köyünü kur, çağ atla, takımınla savaş.</p></div>
      <div class="sheet"><label for="nm">Adın</label><input id="nm" maxlength="16" autocomplete="off" placeholder="Oyuncu" value="${esc(this.name)}">
        <button class="pri big" data-q>Botlarla hemen oyna<small>2'ye 2</small></button>
        <div class="seg" role="group" aria-label="Bot zorluğu">${Object.entries(DIFFICULTY).map(([k, v]) => `<button data-d="${k}" aria-pressed="${k === (this.diff || 'orta')}">${v}</button>`).join('')}</div>
        <hr><button class="big" data-c>Arkadaşlarınla oda kur</button>
        <form class="join"><input id="cd" maxlength="4" autocomplete="off" placeholder="Oda kodu" aria-label="Oda kodu" value="${esc(code)}"><button>Katıl</button></form>
        <div class="open"></div><div class="gfx"><label>Grafik</label>${gfxSeg(this.engine)}</div></div>
      <div class="caption"><b></b><span></span></div>`;
    $('[data-q]', this.el).onclick = () => this.go('quick', { diff: this.diff || 'orta' });
    $('[data-c]', this.el).onclick = () => this.go('create');
    $('.join', this.el).onsubmit = (e) => { e.preventDefault(); const c = $('#cd').value.trim(); if (c) this.go('join', { code: c }); else $('#cd').focus(); };
    for (const b of $$('[data-d]', this.el)) b.onclick = () => { this.diff = b.dataset.d; for (const x of $$('[data-d]', this.el)) x.setAttribute('aria-pressed', x === b); play('click'); };
    bindGfx(this.el, this.engine); this.list(this.rooms); this.caption(this.cap || 1);
  }
  caption(age) { this.cap = age; const c = $('.caption', this.el); if (c) { $('b', c).textContent = `${ROMAN[age]}. ${AGES[age].name}`; $('span', c).textContent = AGES[age].blurb; } }
  list(rooms) {
    this.rooms = rooms; const el = $('.open', this.el); if (!el) return;
    el.innerHTML = rooms.length ? `<h3>Açık odalar</h3>${rooms.slice(0, 5).map((r) => `<button data-j="${r.code}"><b>${esc(r.host)}</b><span>${r.n}/8 oyuncu</span><i>${r.code}</i></button>`).join('')}` : '';
    for (const b of $$('[data-j]', el)) b.onclick = () => this.go('join', { code: b.dataset.j });
  }

  lobby(m) {
    this.room = m; const host = m.you === m.host, me = m.slots[m.you], send = (o) => { this.net.send(o); play('click'); };
    this.el.hidden = false; this.el.className = 'room';
    const used = [0, 1, 2, 3].filter((t) => t < 2 || m.slots.some((s) => s.team === t)), show = used.length < 4 && m.slots.length < 8 ? [...used, [0, 1, 2, 3].find((t) => !used.includes(t))] : used;
    const seg = (key, vals, cur, lab) => `<div class="seg" role="group">${vals.map((v) => `<button data-s="${key}" data-v="${v}" aria-pressed="${v === cur}" ${host ? '' : 'disabled'}>${lab(v)}</button>`).join('')}</div>`;
    this.el.innerHTML = `<div class="sheet wide"><header><div><h2>Oda <span class="code">${m.code}</span></h2><p>Kodu ya da bağlantıyı arkadaşlarına gönder.</p></div><button data-link>Bağlantıyı kopyala</button></header>
      <div class="teams">${show.map((t) => { const l = m.slots.map((s, i) => ({ ...s, i })).filter((s) => s.team === t); return `<section style="--t:${TEAM_COLORS[t][0]}"><h3>${TEAM_NAMES[t]}</h3><ul>${l.map((s, n) => `<li><s style="background:${TEAM_COLORS[t][n % 4]}"></s><b>${esc(s.name)}${s.i === m.you ? ' (sen)' : ''}</b>${s.i === m.host ? '<i>kurucu</i>' : ''}${s.bot ? (host ? `<button data-df="${s.i}" title="Zorluğu değiştir">${DIFFICULTY[s.bot]} bot</button>` : `<i>${DIFFICULTY[s.bot]} bot</i>`) : ''}${host && s.i !== m.you ? `<button class="x" data-k="${s.i}" aria-label="${esc(s.name)} çıkar">×</button>` : ''}</li>`).join('')}</ul>
        <footer>${me.team !== t ? `<button data-t="${t}">Bu takıma geç</button>` : ''}${host && m.slots.length < 8 ? `<button data-b="${t}">Bot ekle</button>` : ''}</footer></section>`; }).join('')}</div>
      <div class="set"><label>Barış süresi${seg('peace', PEACE_OPTIONS, m.settings.peace, (v) => (v ? v + ' dk' : 'Yok'))}</label><label>Başlangıç kaynağı${seg('start', Object.keys(START_RES), m.settings.start, (v) => START_RES[v].label)}</label><label>Oyun hızı${seg('speed', SPEED_OPTIONS, m.settings.speed, (v) => String(v).replace('.', ',') + 'x')}</label></div>
      <div class="end"><button data-l>Odadan çık</button>${host ? '<button class="pri big" data-go>Oyunu başlat</button>' : '<p>Kurucunun başlatması bekleniyor…</p>'}</div></div>`;
    const on = (q, fn) => { for (const b of $$(q, this.el)) b.onclick = () => fn(b.dataset, b); };
    on('[data-t]', (d) => send({ m: 'team', team: +d.t })); on('[data-b]', (d) => send({ m: 'bot', team: +d.b, diff: 'orta' })); on('[data-k]', (d) => send({ m: 'kick', i: +d.k }));
    on('[data-df]', (d) => { const k = Object.keys(DIFFICULTY), c = m.slots[+d.df].bot; send({ m: 'diff', i: +d.df, diff: k[(k.indexOf(c) + 1) % 3] }); });
    on('[data-s]', (d) => send({ m: 'set', [d.s]: d.s === 'start' ? d.v : +d.v })); on('[data-go]', () => { unlock(); send({ m: 'start' }); });
    on('[data-l]', () => { send({ m: 'leave' }); this.show(); });
    on('[data-link]', async () => { const u = `${location.origin}/?oda=${m.code}`; try { await navigator.clipboard.writeText(u); toast('Bağlantı kopyalandı'); } catch { prompt('Bağlantı:', u); } });
  }
}
