// Oyun içi arayüz: kaynaklar, çağ paneli, komut paneli, küçük harita, sohbet.
import {
  ACH_NEEDED, AGES, BUILDINGS, CLASS_NAMES, MAX_AGE, RES, RES_NAMES, TEAM_NAMES, TECHS, TECH_KEYS, TRADE_RATE, UNITS, UNIT_KEYS,
  ageProdMul, buildingAttack, buildingMaxHp, buildingName, buildingPop, levelMul, maxLevel, techCap, techCost, techTime, trainSpeed, unitCost,
  unitName, unitStats, upgradeCost, upgradeTime,
} from '../../shared/config.js';
import { T } from '../../shared/map.js';
import { isMuted, play, toggleMute } from './audio.js';
import { thumb } from './render/models.js';
import { $, $$, ICON, ROMAN, bindGfx, clock, costHtml, dec, esc, fmt, gfxSeg, hideTip, resImg, tipOn, toast } from './ui.js';

const KEYS = ['R', 'T', 'Y', 'U', 'I', 'O', 'F', 'G', 'H', 'J', 'K', 'L'];
const CATS = { eko: 'Ekonomi', ordu: 'Ordu', savunma: 'Savunma' };
const num = (v, u = '') => `<b>${v}</b>${u}`;

export class Hud {
  constructor(state, view, send, actions) {
    Object.assign(this, { s: state, view, send, act: actions });
    this.cat = 'eko'; this.sig = ''; this.btns = []; this.trade = { from: 'wood', to: 'gold' }; this.pings = []; this.sendTo = null;
    const h = this.el = $('#hud');
    h.hidden = false;
    h.innerHTML = `
      <div id="res" class="panel">${RES.map((r) => `<div class="res" data-r="${r}">${resImg(r)}<b>0</b><i>+0</i></div>`).join('')}<div class="res" data-r="pop">${resImg('pop')}<b>0/0</b><i></i></div></div>
      <button id="age" class="panel" aria-expanded="true"><span class="num"></span><span class="nm"><b></b><i></i></span><span class="pips"></span><span class="bar"><u></u></span></button>
      <div id="ach" class="panel"></div>
      <div id="advice" hidden></div>
      <div id="side"><div id="sys" class="panel"><span id="peace" hidden></span><span id="time">0:00</span><button data-a="mute" aria-label="Sesi aç/kapat">${isMuted() ? ICON.mute : ICON.sound}</button><button data-a="gfx" aria-label="Grafik ayarı" title="Grafik ayarı">${ICON.gear}</button><button data-a="help" aria-label="Yardım">${ICON.help}</button><button data-a="exit" aria-label="Oyundan çık">${ICON.exit}</button></div><div id="teams" class="panel"></div></div>
      <div id="map"><canvas width="380" height="380" aria-label="Küçük harita"></canvas></div>
      <div id="chat"><div class="log"></div><form hidden><button type="button" class="ch"></button><input maxlength="160" placeholder="Mesaj yaz" aria-label="Mesaj"></form></div>
      <div id="cmd" class="panel"></div>
      <div id="hint" hidden></div><div id="box" hidden></div><div id="modal" hidden></div>`;
    h.addEventListener('contextmenu', (e) => e.preventDefault());
    h.addEventListener('pointerdown', () => actions.unlock());
    const age = $('#age'), ach = $('#ach');
    if (innerWidth < 900) { ach.hidden = true; age.setAttribute('aria-expanded', 'false'); }
    age.onclick = () => { ach.hidden = !ach.hidden; age.setAttribute('aria-expanded', String(!ach.hidden)); play('click'); };
    $('[data-a=mute]').onclick = (e) => { e.currentTarget.innerHTML = toggleMute() ? ICON.mute : ICON.sound; };
    $('[data-a=help]').onclick = () => this.help(); $('[data-a=gfx]').onclick = () => bindGfx(this.modal(`<h2>Grafik kalitesi</h2><p>Oyun takılırsa düşür. Otomatikte bilgisayarına göre kendisi ayarlanır.</p>${gfxSeg(this.view.eng)}<div class="end"><button class="pri" data-x>Tamam</button></div>`), this.view.eng); $('[data-a=exit]').onclick = () => this.leave();
    for (const el of $$('.res', h)) tipOn(el, () => (el.dataset.r === 'pop' ? '<h4>Nüfus</h4><p>Askerler ve üretim yapılarında çalışan köylüler. Ev kurarak sınırı artır.</p>' : `<h4>${RES_NAMES[el.dataset.r]}</h4><p>Dakikada ${fmt(this.s.me?.rate[RES.indexOf(el.dataset.r)] || 0)} üretiyorsun.</p>`));
    this.initMap(); this.initChat();
    this.tick();
  }

  // ------------------------------------------------------------ Sürekli güncellenenler
  tick() {
    const { s } = this, me = s.me;
    $('#time').textContent = clock(s.time);
    const pe = $('#peace'); pe.hidden = !(s.peace > 0);
    if (s.peace > 0) pe.innerHTML = `${ICON.peace} Barış ${clock(s.peace)}`;
    if (!me) return;
    this.el.dataset.age = me.age;
    $$('.res', this.el).forEach((el, i) => {
      const b = $('b', el), n = $('i', el);
      if (i < 5) { b.textContent = fmt(me.res[i]); n.textContent = '+' + fmt(me.rate[i]); }
      else { b.textContent = `${me.pop}/${me.cap}`; n.textContent = `${me.army} asker`; el.classList.toggle('warn', me.pop >= me.cap - 1); }
    });
    this.agePanel(me); this.teams();
    const sig = this.signature();
    if (sig !== this.sig) { this.sig = sig; this.renderCmd(); }
    for (const b of this.btns) if (b.cost) b.el.classList.toggle('poor', RES.some((r, i) => (b.cost[r] || 0) > me.res[i]));
    this.progress(); this.advice(me); this.drawMap();
  }

  agePanel(me) {
    const a = AGES[me.age], el = $('#age'), next = AGES[me.age + 1];
    $('.num', el).textContent = ROMAN[me.age]; $('.nm b', el).textContent = a.name;
    const up = me.up ? Math.min(1, (me.up[0] + this.s.since(this.s.at)) / me.up[1]) : 0;
    $('.nm i', el).textContent = !next ? 'Son çağdasın' : me.up ? `${next.name} geliyor, ${Math.ceil(me.up[1] * (1 - up))} sn` : me.done >= ACH_NEEDED ? 'Çağ atlamaya hazırsın' : `${me.done}/${ACH_NEEDED} başarım`;
    $('.pips', el).innerHTML = next ? Array.from({ length: ACH_NEEDED }, (_, i) => `<s class="${i < me.done ? 'on' : ''}"></s>`).join('') : '';
    $('.bar u', el).style.width = up * 100 + '%';
    el.classList.toggle('ready', !!next && !me.up && me.done >= ACH_NEEDED);
    const box = $('#ach'), sig = `${me.age}|${me.done}|${!!me.up}`;
    if (this.achSig !== sig) {
      this.achSig = sig;
      box.innerHTML = next ? `<h3>${next.to} geçmek için ${ACH_NEEDED} başarım</h3><ul>${a.achievements.map((x) => `<li><span class="tick">${ICON.check}</span><div><b>${x.name}</b><span>${x.desc}</span><em><u></u></em></div><i></i></li>`).join('')}</ul>
        <button class="go">${me.up ? 'Çağ atlanıyor…' : `${next.to} geç`}<span>${costHtml(next.cost)}</span></button>` : `<h3>${a.name}</h3><p>${a.blurb} Artık tek hedef: düşman köy merkezleri.</p>`;
      const go = $('.go', box);
      if (go) { go.disabled = me.done < ACH_NEEDED || !!me.up; go.onclick = () => { this.send({ c: 'ageup' }); play('click'); }; tipOn(go, () => `<h4>${next.name}</h4><p>${next.blurb}</p><p class="good">Bütün birliklerin ve yapıların anında gelişir.</p>${this.unlocks(me.age + 1)}`); }
    }
    if (!next) return;
    $$('li', box).forEach((li, i) => { const x = a.achievements[i], v = me.ach[i] || 0; li.classList.toggle('done', v >= x.target); $('i', li).textContent = `${fmt(v)}/${fmt(x.target)}`; $('u', li).style.width = Math.min(100, (v / x.target) * 100) + '%'; });
    const go = $('.go', box);
    if (go) $$('.cost', go).forEach((c, i) => { const r = RES.filter((q) => next.cost[q])[i]; c.classList.toggle('no', me.res[RES.indexOf(r)] < next.cost[r]); });
  }
  unlocks(age) {
    const b = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].age === age).map((k) => buildingName(k, age)), u = UNIT_KEYS.filter((k) => UNITS[k].age === age).map((k) => unitName(k, age));
    return b.length + u.length ? `<p>Yeni: ${[...b, ...u].join(', ')}</p>` : '';
  }

  teams() {
    const { s } = this, sig = s.players.map((p) => `${p.age}${p.alive}${p.score}${p.pop}${p.afk}`).join() + this.sendTo;
    if (sig === this.teamSig) return;
    this.teamSig = sig;
    const teams = [...new Set(s.players.map((p) => p.team))].sort((a, b) => (b === s.team) - (a === s.team) || a - b);
    $('#teams').innerHTML = teams.map((t) => `<section><h3>${TEAM_NAMES[t]}${t === s.team ? ' <small>senin takımın</small>' : ''}</h3>${s.players.filter((p) => p.team === t).map((p) => `
      <div class="pl${p.alive ? '' : ' dead'}"><s style="background:${p.color}"></s><b>${esc(p.name)}${p.id === s.you ? ' (sen)' : ''}</b><i title="${AGES[p.age].name}">${p.alive ? ROMAN[p.age] : 'elendi'}</i><em>${fmt(p.score)}</em>${t !== s.team && p.alive ? `<button class="war" data-foe="${p.id}" aria-label="${esc(p.name)} köyüne saldır">${ICON.attack}</button>` : ''}${t === s.team && p.id !== s.you && p.alive ? `<button data-to="${p.id}" aria-label="${esc(p.name)} oyuncusuna kaynak gönder" aria-expanded="${this.sendTo === p.id}">${ICON.send}</button>` : ''}</div>
      ${this.sendTo === p.id && p.alive ? `<div class="gift">${RES.map((r) => `<button data-r="${r}">${resImg(r)}100</button>`).join('')}<p>Shift ile 500 gönder</p></div>` : ''}`).join('')}</section>`).join('');
    for (const b of $$('[data-to]', $('#teams'))) { b.onclick = () => { this.sendTo = this.sendTo === +b.dataset.to ? null : +b.dataset.to; this.teamSig = ''; this.teams(); }; tipOn(b, () => '<h4>Kaynak gönder</h4><p>Takım arkadaşına yardım et.</p>'); }
    for (const b of $$('[data-foe]', $('#teams'))) { const id = +b.dataset.foe; b.onclick = () => this.assault(id); tipOn(b, () => `<h4>Köyüne saldır</h4><p>${this.view.sel.size ? 'Seçili askerlerin' : 'Bütün ordun'} ${esc(s.players[id].name)} köyüne yürür, yoluna çıkanla savaşır ve yapıları yıkar.</p>`); }
    for (const b of $$('.gift [data-r]', $('#teams'))) b.onclick = (e) => { this.send({ c: 'send', to: this.sendTo, res: b.dataset.r, n: e.shiftKey ? 500 : 100 }); play('coin'); };
  }

  /** Seçili askerleri, seçim yoksa bütün orduyu düşman köyüne yollar. */
  assault(foe) {
    this.act.unlock();
    this.send({ c: 'assault', foe, ids: [...this.view.sel] }); play('horn');
    const st = this.s.map.starts[foe]; this.ping(st.x, st.z, '#ff5b45');
  }

  advice(me) {
    const c = me.count, el = $('#advice');
    let t = null;
    if (me.up || this.s.over) t = null;
    else if (me.done >= ACH_NEEDED && me.age < MAX_AGE) t = 'Başarımlar tamam. Bedeli topla ve çağ atla.';
    else if (me.pop >= me.cap - 1 && me.cap < 160) t = 'Nüfus sınırına dayandın. Ev kur.';
    else if (me.army >= 10 && !this.s.peace && this.s.time - (this.warAt ?? -1e9) > 240 && c.barracks) t = 'Ordun hazır. Sağdaki listede düşmanın yanındaki kılıca basıp saldır.';
    else if (me.age === 1) t = !c.lumber ? 'Ormanın yanına bir Oduncu kur.' : !c.farm ? 'Askerler ve çağ için yemek gerek. Tarla kur.' : !c.quarry ? 'Kayalıkların yanına bir Taş Ocağı kur.' : (c.house || 0) < 3 ? '3 ev kur: hem nüfus hem başarım.' : !c.barracks ? 'Ordunun ilk adımı: Kışla kur.' : me.bu[0] < me.bu[1] && (c.farm || 0) < 3 ? 'Boşta usta var, ekonomini büyüt.' : null;
    else if (me.age === 2 && !c.mine) t = 'Cevher damarının yanına Maden kur; metal olmadan ilerleyemezsin.';
    else if (me.age === 2 && !c.market) t = 'Pazar kur: para kazandırır ve takas açar.';
    else if (me.age >= 2 && !c.siege && c.barracks) t = `${buildingName('siege', me.age)} kur: yapıları uzaktan yıkan ağır silahlar burada üretilir.`;
    else if (me.age === 3 && !c.blacksmith) t = 'Demirci kur ve silahlarını geliştir.';
    else if (me.age === 4 && !c.castle) t = 'Bir Kale hem başarım hem güçlü savunma demek.';
    if (el.textContent !== (t || '')) el.textContent = t || '';
    el.hidden = !t;
  }

  // ------------------------------------------------------------ Komut paneli
  signature() {
    const { s, view } = this, me = s.me;
    if (view.sel.size) {
      for (const id of view.sel) if (!s.units.has(id)) view.sel.delete(id);
      if (view.sel.size) { const c = {}; let hp = 0; for (const id of view.sel) { const u = s.units.get(id); c[u.line] = (c[u.line] || 0) + 1; hp += u.hp; } return 'u' + JSON.stringify(c) + me.age + JSON.stringify(me.tech) + (view.sel.size === 1 ? Math.ceil(hp) : Math.round(hp / view.sel.size / 5)); }
    }
    const b = s.buildings.get(view.selB);
    if (b) return ['b', b.id, b.level, b.done, !!b.up, b.rp, b.q?.join('.'), b.bl, b.rs?.[0], Math.round(b.hp / 2), me.age, Object.values(me.tech).join(''), this.trade.from, this.trade.to, s.players[b.o].age].join('|');
    view.selB = 0;
    const u = s.units.get(view.look3);
    if (u) return `e${u.id}${u.hp}`;
    return ['m', this.cat, me.age, me.bu.join('/'), JSON.stringify(me.count)].join('|');
  }

  renderCmd() {
    const { s, view } = this, el = $('#cmd'), b = s.buildings.get(view.selB), u = s.units.get(view.look3);
    this.btns = []; hideTip();
    el.innerHTML = '<div class="info"></div><div class="acts"></div>';
    const info = $('.info', el), acts = $('.acts', el);
    if (view.sel.size) this.unitPanel(info, acts);
    else if (b) this.buildingPanel(b, info, acts);
    else if (u) this.foeUnit(u, info);
    else this.buildMenu(info, acts);
    el.classList.toggle('solo', !acts.children.length);
    let k = 0;
    for (const x of this.btns) if (!x.noKey) { x.key = KEYS[k++]; if (x.key) $('kbd', x.el).textContent = x.key; }
    const me = s.me;
    for (const x of this.btns) if (x.cost) x.el.classList.toggle('poor', RES.some((r, i) => (x.cost[r] || 0) > me.res[i]));
  }
  hotkey(k, shift) { const b = this.btns.find((x) => x.key === k); if (b && !b.locked) { b.run(shift); b.el.classList.add('hit'); setTimeout(() => b.el.classList.remove('hit'), 130); } }

  /** {img|icon, label, cost, tip, run, locked, badge, wide} */
  btn(parent, o) {
    const e = document.createElement('button');
    e.className = 'act' + (o.locked ? ' locked' : '') + (o.icon ? ' ic' : '') + (o.cls ? ' ' + o.cls : '');
    e.innerHTML = `${o.img ? `<img src="${o.img}" alt="">` : o.icon}<span>${o.label}</span>${o.badge ? `<em>${o.badge}</em>` : ''}<kbd></kbd>`;
    if (o.locked) e.setAttribute('aria-disabled', 'true');
    e.onclick = (ev) => { if (o.locked) { play('no'); return; } play('click'); o.run(ev.shiftKey); };
    if (o.tip) tipOn(e, o.tip);
    parent.append(e); this.btns.push({ ...o, el: e });
    return e;
  }
  group(parent, title) { const d = document.createElement('div'); d.className = 'grp'; d.innerHTML = `<h4>${title}</h4><div></div>`; parent.append(d); return d.lastChild; }
  tint(o = this.s.you) { return this.s.players[o].color; }
  res() { return this.s.me.res; }

  buildMenu(info, acts) {
    const { s } = this, me = s.me;
    info.innerHTML = `<div class="tabs" role="tablist">${Object.entries(CATS).map(([k, v]) => `<button role="tab" aria-selected="${this.cat === k}" data-k="${k}">${v}</button>`).join('')}</div><p class="note">${me.bu[1] - me.bu[0] > 0 ? `${me.bu[1] - me.bu[0]} usta boşta` : 'Bütün ustalar çalışıyor'}<br><small>Aynı anda ${me.bu[1]} inşaat yürüyebilir.</small></p>`;
    for (const t of $$('[data-k]', info)) t.onclick = () => { this.cat = t.dataset.k; this.sig = ''; play('click'); this.tick(); };
    for (const [type, d] of Object.entries(BUILDINGS)) {
      if (d.cat !== this.cat) continue;
      const lockAge = d.age > me.age, full = d.limit && (me.count[type] || 0) >= d.limit, a = Math.max(d.age, me.age);
      this.btn(acts, {
        img: thumb(`b/${type}/${a}/0`, this.tint()), label: buildingName(type, a), cost: lockAge ? null : d.cost, locked: lockAge || full, badge: lockAge ? ROMAN[d.age] : me.count[type] || '',
        run: () => this.act.build(type), tip: () => this.buildTip(type, d, a, lockAge, full),
      });
    }
  }
  buildTip(type, d, a, lockAge, full) {
    const at = buildingAttack(type, 1, a), out = [];
    for (const r in d.prod || {}) out.push(`<li>${resImg(r)} Dakikada ${num(fmt(d.prod[r] * ageProdMul(a)))}${d.deposit ? ' (tam verimle)' : ''}</li>`);
    if (d.pop) out.push(`<li>Nüfus sınırı ${num('+' + d.pop)}</li>`);
    if (d.workers) out.push(`<li>${num(d.workers)} köylü çalışır</li>`);
    if (at) out.push(`<li>Saldırı ${num(dec(at.atk))}, menzil ${num(dec(at.range))}</li>`);
    const tr = UNIT_KEYS.filter((l) => UNITS[l].at === type && UNITS[l].age <= a);
    if (tr.length) out.push(`<li>Yetiştirir: ${tr.map((l) => unitName(l, a)).join(', ')}</li>`);
    out.push(`<li>Dayanıklılık ${num(fmt(buildingMaxHp(type, 1, a)))}</li>`);
    return `<h4>${buildingName(type, a)}</h4><p>${d.desc}</p><ul>${out.join('')}</ul><div class="row">${costHtml(d.cost, this.res())}<span class="cost">${ICON.time}${d.time} sn</span></div>${lockAge ? `<p class="bad">${AGES[d.age].name} ile açılır</p>` : full ? `<p class="bad">En fazla ${d.limit} tane kurulabilir</p>` : ''}`;
  }

  statList(st) {
    return `<ul class="stats"><li>Can ${num(fmt(st.hp))}</li><li>Saldırı ${num(dec(st.atk))}</li><li>Saniyede hasar ${num(dec((st.atk * st.salvo) / st.rate))}</li><li>Menzil ${st.range ? num(dec(st.range)) : num('yakın')}</li><li>Zırh ${num(dec(st.armor))}</li><li>Hız ${num(dec(st.speed))}</li></ul>`;
  }
  volley(l, a) { const st = unitStats(l, a, this.s.me.tech); return UNITS[l].vsB > 1 ? `<p class="good">Yapılara atış başına ${num(fmt(st.atk * st.vsB * st.salvo))} hasar${st.salvo > 1 ? `, ${st.salvo} mermilik salvo` : ''}</p>` : ''; }
  strong(l) { const b = Object.keys(UNITS[l].bonus || {}).map((c) => CLASS_NAMES[c]); if (UNITS[l].vsB > 1) b.push('yapı'); return b.length ? `<p class="good">Güçlü olduğu: ${b.join(', ')}</p>` : ''; }

  unitPanel(info, acts) {
    const { s, view } = this, me = s.me, by = {};
    for (const id of view.sel) { const u = s.units.get(id); (by[u.line] ||= []).push(u); }
    const lines = Object.keys(by), one = lines.length === 1 ? lines[0] : null;
    if (one) {
      const st = unitStats(one, me.age, me.tech), us = by[one], hp = us.reduce((a, u) => a + u.hp, 0) / us.length;
      info.innerHTML = `<img class="pic" src="${thumb(`u/${one}/${me.age}`, this.tint())}" alt=""><div><h2>${unitName(one, me.age)}${us.length > 1 ? ` <small>×${us.length}</small>` : ''}</h2><p class="sub">${UNITS[one].weapons[me.age]}</p><div class="hp"><u style="width:${hp}%"></u></div>${this.statList(st)}</div>`;
    } else info.innerHTML = `<div><h2>${view.sel.size} asker seçili</h2><div class="squad">${lines.map((l) => `<button data-l="${l}"><img src="${thumb(`u/${l}/${me.age}`, this.tint())}" alt=""><b>${by[l].length}</b></button>`).join('')}</div></div>`;
    for (const b of $$('[data-l]', info)) { b.onclick = () => this.act.select(by[b.dataset.l].map((u) => u.id)); tipOn(b, () => `<h4>${unitName(b.dataset.l, me.age)}</h4><p>Yalnızca bunları seç</p>`); }
    const add = (icon, label, k, tip, run) => { const e = this.btn(acts, { icon, label, run, noKey: true, tip: () => `<h4>${label}</h4><p>${tip}</p>` }); $('kbd', e).textContent = k; };
    add(ICON.attack, 'Saldırarak ilerle', 'C', 'Yol üstündeki düşmanlarla savaşarak seçtiğin yere gider.', () => this.act.aim());
    for (const p of s.players) if (p.alive && p.team !== s.team) {
      const e = this.btn(acts, { icon: ICON.attack, label: `${esc(p.name)} köyüne saldır`, cls: 'war', noKey: true, run: () => this.assault(p.id), tip: () => `<h4>${esc(p.name)} köyüne saldır</h4><p>Seçili askerler düşman köyüne yürür, yoluna çıkanla savaşır ve yapıları yıkar.</p>` });
      e.style.setProperty('--foe', p.color);
    }
    add(ICON.stop, 'Dur', 'X', 'Emri iptal eder, olduğu yerde savunur.', () => this.send({ c: 'stop', ids: [...view.sel] }));
  }
  foeUnit(u, info) {
    const p = this.s.players[u.o], a = Math.max(p.age, UNITS[u.line].age);
    info.innerHTML = `<img class="pic" src="${thumb(`u/${u.line}/${a}`, p.color)}" alt=""><div><h2>${unitName(u.line, a)}</h2><p class="sub">${esc(p.name)}, ${UNITS[u.line].weapons[a]}</p><div class="hp"><u style="width:${u.hp}%"></u></div>${this.statList(unitStats(u.line, a))}</div>`;
  }

  prodLines(b, level, age) {
    const d = BUILDINGS[b.type], tools = 1 + 0.08 * (this.s.me.tech.tools || 0);
    return Object.entries(d.prod || {}).map(([r, v]) => [r, v * levelMul(level) * ageProdMul(age) * (b.eff ?? 1) * tools]);
  }
  buildingPanel(b, info, acts) {
    const { s } = this, me = s.me, p = s.players[b.o], d = BUILDINGS[b.type], mine = b.o === s.you, max = buildingMaxHp(b.type, b.level, p.age), lv = maxLevel(b.type, 6);
    const st = [];
    if (s.ally(b.o) && b.done) {
      const pr = this.prodLines(b, b.level, p.age);
      if (pr.length) st.push(`<li class="wide">${pr.map(([r, v]) => `<span class="cost">${resImg(r)}+${fmt(v)}</span>`).join('')} /dk</li>`);
      if (d.deposit) st.push(`<li>Konum verimi ${num('%' + Math.round(b.eff * 100))}</li>`);
      if (d.pop) st.push(`<li>Nüfus ${num('+' + buildingPop(b.type, b.level))}</li>`);
    }
    const at = buildingAttack(b.type, b.level, p.age); if (at) st.push(`<li>Saldırı ${num(dec(at.atk))}</li><li>Menzil ${num(dec(at.range))}</li>`);
    info.innerHTML = `<img class="pic" src="${thumb(`b/${b.type}/${Math.max(d.age, p.age)}/${b.level >= 3 ? 1 : 0}`, p.color)}" alt=""><div><h2>${buildingName(b.type, Math.max(d.age, p.age))}</h2><p class="sub">${mine ? '' : esc(p.name) + ', '}${lv > 1 ? `${b.level}. seviye` : b.type === 'wall' ? 'savunma hattı' : 'takım geçidi'}</p><div class="hp"><u style="width:${b.hp}%"></u></div><p class="hpn">${fmt((max * b.hp) / 100)} / ${fmt(max)}</p><ul class="stats">${st.join('')}</ul><div class="prog" hidden><span></span><em><u></u></em></div></div>`;
    if (!mine) return;
    if (b.done) {
      const lines = UNIT_KEYS.filter((l) => UNITS[l].at === b.type);
      if (lines.length) {
        const g = this.group(acts, 'Eğit');
        for (const l of lines) {
          const lock = UNITS[l].age > me.age, a = Math.max(me.age, UNITS[l].age), cost = unitCost(l, a);
          this.btn(g, { img: thumb(`u/${l}/${a}`, this.tint()), label: unitName(l, a), cost: lock ? null : cost, locked: lock, badge: lock ? ROMAN[UNITS[l].age] : '', run: (sh) => this.send({ c: 'train', id: b.id, line: l, n: sh ? 5 : 1 }),
            tip: () => `<h4>${unitName(l, a)}</h4><p>${UNITS[l].desc}</p><p class="sub">Silah: ${UNITS[l].weapons[a]}</p>${this.statList(unitStats(l, a, me.tech))}${this.volley(l, a)}${this.strong(l)}<div class="row">${costHtml(cost, this.res())}<span class="cost">${resImg('pop')}${UNITS[l].pop}</span><span class="cost">${ICON.time}${dec(UNITS[l].time / trainSpeed(b.level, me.tech))} sn</span></div>${lock ? `<p class="bad">${AGES[UNITS[l].age].name} ile açılır</p>` : '<p class="sub">Shift ile 5 tane</p>'}` });
        }
        if (b.q) {
          const q = document.createElement('div'); q.className = 'queue'; q.innerHTML = b.q.map((l, i) => `<button data-i="${i}" aria-label="Eğitimi iptal et"><img src="${thumb(`u/${UNIT_KEYS[l]}/${me.age}`, this.tint())}" alt=""></button>`).join('') + (b.bl ? '<span class="bad">Nüfus dolu, ev kur</span>' : ''); info.lastElementChild.append(q);
          for (const x of $$('[data-i]', q)) x.onclick = () => this.send({ c: 'untrain', id: b.id, i: +x.dataset.i });
        }
      }
      if (b.type === 'blacksmith') {
        const g = this.group(acts, 'Geliştir');
        for (const t of TECH_KEYS) {
          const l = me.tech[t], cap = techCap(me.age), cost = techCost(t, l), full = l >= cap;
          this.btn(g, { icon: `<b class="lv">${l}</b>`, label: TECHS[t].name, cost, locked: full || !!b.rs, run: () => this.send({ c: 'research', id: b.id, tech: t }), tip: () => `<h4>${TECHS[t].name} ${l + 1}</h4><p>${TECHS[t].desc}</p><div class="row">${costHtml(cost, this.res())}<span class="cost">${ICON.time}${Math.round(techTime(l, b.level))} sn</span></div>${full ? `<p class="bad">${me.age < MAX_AGE ? 'Devamı sonraki çağda' : 'En üst seviye'}</p>` : ''}` });
        }
      }
      if (b.type === 'market') {
        const g = this.group(acts, `Takas (100 ver, ${Math.floor(100 * TRADE_RATE)} al)`); g.className = 'trade';
        for (const [k, t] of [['from', 'Ver'], ['to', 'Al']]) g.insertAdjacentHTML('beforeend', `<div><span>${t}</span>${RES.map((r) => `<button data-t="${k}" data-r="${r}" aria-pressed="${this.trade[k] === r}" title="${RES_NAMES[r]}">${resImg(r)}</button>`).join('')}</div>`);
        for (const x of $$('[data-t]', g)) x.onclick = () => { const k = x.dataset.t, o = k === 'from' ? 'to' : 'from'; if (this.trade[o] === x.dataset.r) this.trade[o] = this.trade[k]; this.trade[k] = x.dataset.r; this.sig = ''; this.tick(); };
        const w = document.createElement('div'); w.className = 'do'; g.append(w);
        for (const n of [100, 500]) { const x = document.createElement('button'); x.textContent = `${n} takas et`; x.onclick = () => { this.send({ c: 'trade', ...this.trade, n }); play('coin'); }; w.append(x); }
      }
      if (b.type === 'center' && me.age < MAX_AGE) {
        const n = AGES[me.age + 1];
        this.btn(this.group(acts, 'Çağ'), { img: thumb(`b/center/${me.age + 1}/0`, this.tint()), label: n.name, cost: n.cost, locked: me.done < ACH_NEEDED || !!me.up, badge: ROMAN[me.age + 1], run: () => this.send({ c: 'ageup' }), tip: () => `<h4>${n.name}</h4><p>${n.blurb}</p>${this.unlocks(me.age + 1)}<div class="row">${costHtml(n.cost, this.res())}<span class="cost">${ICON.time}${n.time} sn</span></div>${me.done < ACH_NEEDED ? `<p class="bad">${me.done}/${ACH_NEEDED} başarım tamam</p>` : ''}` });
      }
    }
    const g = this.group(acts, 'Yapı');
    if (b.done && lv > 1) {
      const cap = maxLevel(b.type, me.age), full = b.level >= cap, cost = upgradeCost(b.type, b.level);
      this.btn(g, { icon: ICON.up, label: full ? 'Seviye sınırı' : `${b.level + 1}. seviye`, cost: full ? null : cost, locked: full || !!b.up, run: () => this.send({ c: 'upgrade', id: b.id }), tip: () => {
        if (full) return `<h4>Yükselt</h4><p class="bad">${b.level >= lv ? 'En üst seviyede' : 'Devamı için çağ atla'}</p>`;
        const L = [], cmp = (n, x, y) => L.push(`<li>${n} ${num(x)} → ${num(y)}</li>`), next = this.prodLines(b, b.level + 1, me.age);
        this.prodLines(b, b.level, me.age).forEach(([r, v], i) => cmp(resImg(r) + ' /dk', fmt(v), fmt(next[i][1])));
        if (d.pop) cmp('Nüfus', buildingPop(b.type, b.level), buildingPop(b.type, b.level + 1));
        if (lines0(b.type)) cmp('Eğitim hızı', '%' + Math.round(trainSpeed(b.level) * 100), '%' + Math.round(trainSpeed(b.level + 1) * 100));
        if (d.atk) cmp('Saldırı', dec(at.atk), dec(buildingAttack(b.type, b.level + 1, me.age).atk));
        cmp('Dayanıklılık', fmt(max), fmt(buildingMaxHp(b.type, b.level + 1, me.age)));
        return `<h4>${b.level + 1}. seviyeye yükselt</h4><ul>${L.join('')}</ul><div class="row">${costHtml(cost, this.res())}<span class="cost">${ICON.time}${Math.round(upgradeTime(b.type, b.level))} sn</span></div>`;
      } });
    }
    if (b.done && b.hp < 100) this.btn(g, { icon: ICON.repair, label: b.rp ? 'Onarımı durdur' : 'Onar', cls: b.rp ? 'on' : '', run: () => this.send({ c: 'repair', id: b.id }), tip: () => '<h4>Onar</h4><p>Kuruluş bedelinin yarısına kadar kaynak harcayarak tamir eder.</p>' });
    if (b.type !== 'center') this.btn(g, { icon: ICON.raze, label: b.done ? 'Yık' : 'İptal et', cls: 'danger', noKey: true, run: () => { if (this.razing === b.id || !b.done) { this.send({ c: 'demolish', id: b.id }); this.razing = 0; } else { this.razing = b.id; toast('Yıkmak için bir kez daha bas'); setTimeout(() => { this.razing = 0; }, 3000); } }, tip: () => `<h4>${b.done ? 'Yapıyı yık' : 'İnşaatı iptal et'}</h4><p>Bedelin ${b.done ? 'bir kısmı' : 'çoğu'} geri verilir.</p>` });
  }

  /** Seçili yapının ilerleme çubuğu. */
  progress() {
    const { s, view } = this, el = $('#cmd .prog'), b = s.buildings.get(view.selB);
    if (!el || !b) return;
    let k = null, t = '';
    const e = s.since(b.at);
    if (!b.done) { k = b.prog ?? b.p; t = `İnşa ediliyor, ${Math.ceil(b.d * (1 - k))} sn`; }
    else if (b.up) { k = (b.up[0] + e) / b.up[1]; t = `Yükseltiliyor, ${Math.max(0, Math.ceil(b.up[1] - b.up[0] - e))} sn`; }
    else if (b.rs) { k = (b.rs[1] + e) / b.rs[2]; t = `${TECHS[b.rs[0]].name}, ${Math.max(0, Math.ceil(b.rs[2] - b.rs[1] - e))} sn`; }
    else if (b.q) { k = view.trainProgress(b); t = `${unitName(UNIT_KEYS[b.q[0]], s.me.age)} eğitiliyor`; }
    el.hidden = k === null;
    if (k !== null) { $('span', el).textContent = t; $('u', el).style.width = Math.min(100, k * 100) + '%'; }
  }

  // ------------------------------------------------------------ Küçük harita
  initMap() {
    const { s } = this, N = s.N, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), im = x.createImageData(N, N), col = { [T.GRASS]: [128, 164, 82], [T.WATER]: [24, 74, 120], [T.FOREST]: [66, 104, 58], [T.STONE]: [198, 192, 180], [T.ORE]: [206, 122, 52], [T.ROCK]: [126, 122, 116] };
    for (let i = 0; i < N * N; i++) im.data.set([...col[s.map.tiles[i]], 255], i * 4);
    x.putImageData(im, 0, 0); this.base = c;
    const V = this.view.world.V; this.fogC = document.createElement('canvas'); this.fogC.width = this.fogC.height = V; this.fogI = new ImageData(V, V);
    const cv = $('#map canvas'), at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * N, ((e.clientY - r.top) / r.height) * N]; };
    let down = false;
    cv.onpointerdown = (e) => { const [mx, mz] = at(e); if (e.button === 2) { if (this.view.sel.size) this.act.march([...this.view.sel], mx, mz); return; } down = true; cv.setPointerCapture(e.pointerId); this.view.jump(mx, mz); };
    cv.onpointermove = (e) => { if (down) this.view.jump(...at(e)); }; cv.onpointerup = cv.onpointercancel = () => { down = false; };
  }
  drawMap() {
    const cv = $('#map canvas'), x = cv.getContext('2d'), { s, view } = this, N = s.N, S = cv.width, k = S / N, w = view.world, d = this.fogI.data;
    x.save(); x.clearRect(0, 0, S, S); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 2, 0, 7); x.clip();
    x.imageSmoothingEnabled = true; x.drawImage(this.base, 0, 0, S, S);
    for (let i = 0; i < w.now.length; i++) d.set([20, 38, 74, w.now[i] ? 0 : w.seen[i] ? 105 : 238], i * 4);
    this.fogC.getContext('2d').putImageData(this.fogI, 0, 0); x.drawImage(this.fogC, 0, 0, w.V * 2 * k, w.V * 2 * k);
    for (const b of s.buildings.values()) { const q = Math.max(b.type === 'wall' ? 2 : 5, b.size * k); x.fillStyle = s.players[b.o].color; x.fillRect(b.cx * k - q / 2, b.cz * k - q / 2, q, q); if (b.type === 'center') { x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(b.cx * k - q / 2, b.cz * k - q / 2, q, q); } }
    for (const u of s.units.values()) { x.fillStyle = view.sel.has(u.id) ? '#fff' : s.players[u.o].color; x.fillRect(u.rx * k - 2, u.rz * k - 2, 4, 4); }
    // Düşman köyleri: keşfedilmemiş olsa da yeri bellidir
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const p of s.players) if (p.alive && p.team !== s.team) {
      const st = s.map.starts[p.id], px = st.x * k, pz = st.z * k;
      x.fillStyle = p.color; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(px - 11, pz - 12); x.lineTo(px + 11, pz - 12); x.lineTo(px + 11, pz + 2); x.lineTo(px, pz + 14); x.lineTo(px - 11, pz + 2); x.closePath(); x.fill(); x.stroke();
      x.lineWidth = 2.5; x.beginPath(); x.moveTo(px - 5, pz - 7); x.lineTo(px + 5, pz + 4); x.moveTo(px + 5, pz - 7); x.lineTo(px - 5, pz + 4); x.stroke();
    }
    const E = view.eng, pts = [[0, 0], [E.w, 0], [E.w, E.h], [0, E.h]].map(([a, b]) => view.groundAt(a, b));
    if (pts.every(Boolean)) { x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x * k, p.z * k)); x.closePath(); x.stroke(); }
    const now = performance.now(); this.pings = this.pings.filter((p) => now - p.t < 4000);
    for (const p of this.pings) { const q = ((now - p.t) % 900) / 900; x.strokeStyle = p.color; x.globalAlpha = 1 - q; x.lineWidth = 4; x.beginPath(); x.arc(p.x * k, p.z * k, 4 + q * 26, 0, 7); x.stroke(); x.globalAlpha = 1; }
    x.restore();
  }
  ping(x, z, color) { this.pings.push({ x, z, color, t: performance.now() }); }

  // ------------------------------------------------------------ Sohbet
  initChat() {
    const f = $('#chat form'), i = $('input', f), ch = $('.ch', f); this.allyOnly = true;
    const lab = () => { ch.textContent = this.allyOnly ? 'Takım' : 'Herkes'; }; lab();
    ch.onclick = () => { this.allyOnly = !this.allyOnly; lab(); i.focus(); };
    f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim()) this.act.chat(i.value.trim(), this.allyOnly); i.value = ''; f.hidden = true; i.blur(); };
    i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') { f.hidden = true; i.blur(); } if (e.key === 'Tab') { e.preventDefault(); ch.click(); } };
  }
  openChat() { const f = $('#chat form'); f.hidden = false; $('input', f).focus(); }
  chat(m) {
    const log = $('#chat .log'), d = document.createElement('p');
    if (m.sys) { d.className = 'sys'; d.textContent = m.text; } else { const p = this.s.players.find((q) => q.name === m.from); d.innerHTML = `<b style="color:${p ? p.color : '#fff'}">${esc(m.from)}</b>${m.ally ? ' <i>takıma</i>' : ''} ${esc(m.text)}`; }
    log.append(d); while (log.children.length > 7) log.firstChild.remove(); setTimeout(() => d.classList.add('old'), 14000);
  }

  // ------------------------------------------------------------ Diğer
  hint(h) {
    const el = $('#hint'); if (!el) return;
    el.hidden = !h; if (!h) return;
    el.innerHTML = `<b>${buildingName(h.type, Math.max(BUILDINGS[h.type].age, this.s.mine.age))}${h.n > 1 ? ` ×${h.n}` : ''}</b><div class="row">${costHtml(h.cost, this.res())}</div>${h.eff !== null ? `<p class="${h.eff >= 0.9 ? 'good' : h.eff < 0.6 ? 'bad' : ''}">Konum verimi %${Math.round(h.eff * 100)}</p>` : ''}${h.err ? `<p class="bad">${h.err}</p>` : ''}`;
    const r = el.getBoundingClientRect(); el.style.left = Math.min(innerWidth - r.width - 8, h.x + 22) + 'px'; el.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, h.y - 20)) + 'px';
  }
  box(r) { const el = $('#box'); if (!el) return; el.hidden = !r; if (r) Object.assign(el.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' }); }
  modal(html) { const m = $('#modal'); m.hidden = false; m.innerHTML = `<div class="card">${html}</div>`; const c = $('[data-x]', m); if (c) { c.onclick = () => this.close(); c.focus(); } m.onclick = (e) => { if (e.target === m && c) this.close(); }; return m; }
  close() { const m = $('#modal'); const open = !m.hidden; m.hidden = true; return open; }
  leave() { const m = this.modal(`<h2>Oyundan çık</h2><p>${this.s.solo ? 'Bu oyun silinir.' : 'Köyünü bir bot yönetmeye başlar ve geri dönemezsin.'}</p><div class="end"><button data-x>Oyuna dön</button><button class="pri danger" data-q>Çık</button></div>`); $('[data-q]', m).onclick = () => this.act.quit(); }
  help() {
    const k = (a, b) => `<li><kbd>${a}</kbd><span>${b}</span></li>`;
    this.modal(`<h2>Nasıl oynanır</h2><div class="cols"><div><h3>Amaç</h3><p>Köyünü büyüt, başarımları tamamlayıp çağ atla ve düşman takımların köy merkezlerini yık. Takım arkadaşlarınla birbirinize zarar veremezsiniz; görüşünüzü paylaşır, kaynak gönderebilirsiniz.</p><h3>Üstünlükler</h3><p>Mızraklı atlıyı, atlı menzilliyi, menzilli yayayı, yaya mızraklıyı yener.</p><h3>Saldırı</h3><p>Sağdaki listede düşmanın yanındaki kılıca bas: ordun köyüne yürür. Ya da asker seçip düşmana sağ tıkla. Mancınık, top ve füzeler yapıları kulelerin menzili dışından yıkar, ama korumasız kalınca kolay avdır.</p><h3>Üretim</h3><p>Oduncu, Taş Ocağı ve Maden yataklara ne kadar yakınsa o kadar verimlidir. Kule ve Kale toprağını genişletir.</p></div>
      <ul class="keys">${k('Sol tık', 'Seç, sürükleyerek çoklu seç')}${k('Çift tık', 'Ekrandaki aynı tür askerler')}${k('Sağ tık', 'Yürü, saldır, toplanma noktası')}${k('WASD', 'Kamerayı kaydır')}${k('Q E', 'Kamerayı döndür')}${k('Tekerlek', 'Yakınlaş, uzaklaş')}${k('B', 'İnşaat menüsü')}${k('C', 'Saldırarak ilerle')}${k('X', 'Dur')}${k('V', 'Bütün ordu')}${k('Shift 1-9', 'Grup kaydet, 1-9 ile çağır')}${k('Boşluk', 'Köye ya da saldırıya git')}${k('P', 'Haritada işaretle')}${k('Enter', 'Sohbet')}</ul></div><div class="end"><button class="pri" data-x>Tamam</button></div>`);
  }
  results(m) {
    const { s } = this, win = m.team === s.team, el = this.modal(`<h2 class="${win ? 'good' : 'bad'}">${win ? 'Zafer sizin' : 'Yenildiniz'}</h2><p>${TEAM_NAMES[m.team] ? `${TEAM_NAMES[m.team]} ${clock(s.time)} süren savaşı kazandı.` : 'Kazanan yok.'}</p>
      <div class="scroll"><table><thead><tr><th>Oyuncu</th><th>Çağ</th><th>Asker</th><th>Yenilen düşman</th><th>Kayıp</th><th>Yıkılan yapı</th><th>Kaynak</th><th>Puan</th></tr></thead><tbody>${[...m.res].sort((a, b) => (b.team === m.team) - (a.team === m.team) || b.score - a.score).map((r) => `<tr><td><s style="background:${r.color}"></s>${esc(r.name)}</td><td>${ROMAN[r.age]}</td><td>${fmt(r.trained)}</td><td>${fmt(r.kills)}</td><td>${fmt(r.lost)}</td><td>${fmt(r.razed)}</td><td>${fmt(r.gathered)}</td><td><b>${fmt(r.score)}</b></td></tr>`).join('')}</tbody></table></div><div class="end"><button data-x>Haritaya bak</button><button class="pri" data-q>Ana menü</button></div>`);
    $('[data-q]', el).onclick = () => this.act.quit();
  }
  dispose() { this.el.hidden = true; this.el.innerHTML = ''; hideTip(); }
}
const lines0 = (type) => UNIT_KEYS.some((l) => UNITS[l].at === type);
