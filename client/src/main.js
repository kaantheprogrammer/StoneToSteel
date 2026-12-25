import '@fontsource/eczar/600.css';
import '@fontsource/eczar/700.css';
import '@fontsource/barlow-semi-condensed/400.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
import '@fontsource/barlow-semi-condensed/700.css';
import './style.css';
import { AGES, RES_NAMES, TECHS, buildingName } from '../../shared/config.js';
import { play, unlock } from './audio.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Menu, showcase } from './menu.js';
import { State } from './state.js';
import { $, clock, toast } from './ui.js';
import { Engine, View } from './view.js';

const TEST = import.meta.env.DEV || location.hash === '#test'; // konsoldan inceleme için
const engine = new Engine($('#gl'));
let game = null; // {state, view, input, hud}
let demo = null;
if (TEST) window.demo_ = () => demo;

// ---------------------------------------------------------------- Bağlantı
const net = {
  ws: null, tries: 0,
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); else toast('Sunucuya bağlı değilsin', 'bad'); },
  open() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { this.tries = 0; $('#net').hidden = true; const s = session(); if (s) ws.send(JSON.stringify({ m: 'resume', ...s })); };
    ws.onmessage = (e) => receive(JSON.parse(e.data));
    ws.onclose = () => { $('#net').hidden = false; if (!game && menu.room) menu.show(); setTimeout(() => this.open(), Math.min(5000, 500 * 2 ** this.tries++)); };
  },
};
const session = () => { try { return JSON.parse(sessionStorage.getItem('oyun')); } catch { return null; } };
const menu = new Menu(net, engine);

function receive(m) {
  switch (m.m) {
    case 's': if (game) game.state.apply(m); break;
    case 'start': startGame(m); break;
    case 'rooms': menu.list(m.rooms); break;
    case 'room': menu.lobby(m); break;
    case 'err': toast(m.text, 'bad'); play('no', 0.6); break;
    case 'chat': if (game) { game.hud.chat(m); if (!m.sys) play('chat'); } break;
    case 'kicked': toast('Odadan çıkarıldın', 'bad'); menu.show(); break;
    case 'noresume': sessionStorage.removeItem('oyun'); if (game) quit(false); break;
    case 'over': if (game) { game.state.over = m; game.view.world.revealAll(); game.hud.results(m); play(m.team === game.state.team ? 'win' : 'lose'); sessionStorage.removeItem('oyun'); } break;
  }
}

// ---------------------------------------------------------------- Oyun oturumu
function startGame(m) {
  closeGame(); closeDemo(); menu.hide();
  sessionStorage.setItem('oyun', JSON.stringify({ code: m.code, token: m.token }));
  history.replaceState(null, '', location.pathname + location.hash);
  const state = new State(m), view = new View(engine, state), send = (c) => net.send({ m: 'cmd', ...c });
  view.world.loadSeen(m.seen);
  const st = state.map.starts[m.you];
  view.jump(st.x, st.z, true); view.look.dist = 52; view.goal.dist = 27;
  let input;
  const hud = new Hud(state, view, send, {
    build: (t) => input.startBuild(t), march: (ids, x, z) => input.march(ids, x, z), aim: () => input.aimMove(), select: (ids) => input.select(ids), unlock,
    chat: (text, ally) => net.send({ m: 'chat', text, ally: ally ? 1 : 0 }), quit: () => quit(true),
  });
  input = new Input($('#gl'), view, state, send, {
    toast, box: (r) => hud.box(r), refresh: () => { hud.sig = ''; hud.tick(); }, hotkey: (k, sh) => hud.hotkey(k, sh), chat: () => hud.openChat(), hint: (h) => hud.hint(h),
    escape: () => { if (!hud.close()) hud.leave(); }, sound: (n) => { unlock(); if (n) play(n); },
  });
  game = { state, view, input, hud };
  state.onEvent = (e) => onEvent(e, game);
  if (TEST) window.oyun = { ...game, engine };
}

const HITS = { arrow: ['arrow', 0.5], bullet: ['bullet', 0.55], stone: ['fling', 0.8], boulder: ['fling', 1], mortar: ['boom', 0.8], rocket: ['rocket', 0.6], missile: ['rocket', 1], ball: ['boom', 0.6], shell: ['boom', 0.7], bomb: ['boom', 0.45] };
function onEvent(e, g) {
  const { state: s, view, hud, input } = g;
  view.event(e);
  const vol = (x, z) => Math.max(0, 1 - Math.hypot(x - view.look.x, z - view.look.z) / (view.look.dist * 1.3)) * 0.8;
  switch (e.k) {
    case 'atk': { const [n, v] = HITS[e.p] || [s.units.has(e.t) ? 'clash' : 'thud', 0.6]; play(n, vol(e.a[0], e.a[1]) * v); break; }
    case 'fall': play('fall', vol(e.x, e.z)); break;
    case 'built': { const b = s.buildings.get(e.id); if (e.t !== 'wall') play('built', b ? 0.4 + vol(b.cx, b.cz) * 0.6 : 0.4); break; }
    case 'upg': play('ach', 0.7); toast(`${buildingName(e.t, s.mine.age)} ${e.l}. seviyeye yükseldi`, 'good'); break;
    case 'tech': play('ach'); toast(`${TECHS[e.tech].name} ${e.l}. seviye tamamlandı`, 'good'); break;
    case 'ach': { const a = AGES.flatMap((x) => x?.achievements || []).find((x) => x.id === e.id); play('ach'); toast(`Başarım: ${a.name}. +${e.bonus} para`, 'good'); break; }
    case 'age': {
      s.players[e.o].age = e.age; s.bver++; const me = e.o === s.you;
      if (me) { play('age'); hud.sig = ''; toast(`${AGES[e.age].name} başladı. ${AGES[e.age].blurb}`, 'big good'); } else toast(`${s.players[e.o].name}, ${AGES[e.age].to} geçti`, s.ally(e.o) ? 'good' : '');
      break;
    }
    case 'gift': play('coin'); toast(`${s.players[e.from].name} sana ${e.n} ${RES_NAMES[e.res].toLocaleLowerCase('tr')} gönderdi`, 'good'); break;
    case 'alarm': play('alarm', 0.8); input.alarm = { x: e.x, z: e.z, t: performance.now() }; hud.ping(e.x, e.z, '#ff5b45'); toast(e.o === s.you ? 'Köyün saldırı altında! (Boşluk: oraya git)' : `${s.players[e.o].name} saldırı altında!`, 'bad'); break;
    case 'wait': toast(`Barış sürüyor. Askerlerin yerini alacak, ${clock(e.sec)} sonra saldıracak.`); break;
    case 'assault': hud.warAt = s.time; toast(`${e.n} asker ${s.players[e.foe].name} köyüne yürüyor`, 'good'); break;
    case 'ping': play('chat'); hud.ping(e.x, e.z, s.players[e.o].color); break;
    case 'out': toast(e.o === s.you ? 'Köy merkezin yıkıldı. Takımını izleyebilirsin.' : `${s.players[e.o].name} elendi`, 'big ' + (s.ally(e.o) ? 'bad' : 'good')); break;
  }
}

function closeGame() { if (!game) return; game.input.dispose(); game.hud.dispose(); game.view.dispose(); game = null; }
function closeDemo() { if (!demo) return; demo.view.dispose(); demo = null; }
function quit(tell) { if (tell) net.send({ m: 'leave' }); sessionStorage.removeItem('oyun'); closeGame(); openMenu(); }

function openMenu() {
  const state = showcase(), view = new View(engine, state);
  view.world.revealAll(); view.world.fowF.fill(255); view.bver = state.bver; // menüde sınır çizgisi yok
  view.paths();
  demo = { state, view, t: 0, i: 0 };
  menu.show(); aimDemo(true);
}
function aimDemo(hard) {
  const { view, state, i } = demo, p = state.map.starts[i], g = view.goal, wide = innerWidth > 900;
  g.yaw = Math.PI / 2 - (p.a + Math.PI) + (g.yaw ? Math.round((g.yaw - (Math.PI / 2 - (p.a + Math.PI))) / (Math.PI * 2)) * Math.PI * 2 : 0);
  // Köy, menü panelinin kapattığı alanın dışında kalsın
  const off = wide ? 4 : 0, inn = 2.5; g.dist = wide ? 23 : 28;
  view.jump(p.x + Math.cos(p.a + Math.PI) * inn - Math.cos(g.yaw) * off, p.z + Math.sin(p.a + Math.PI) * inn + Math.sin(g.yaw) * off, hard);
  menu.caption(i + 1);
}

// ---------------------------------------------------------------- Kare döngüsü
let last = performance.now(), hudT = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (game) {
    game.input.update(dt); game.view.frame(dt, now / 1000);
    hudT -= dt; if (hudT <= 0) { hudT = 0.15; game.hud.tick(); }
  } else if (demo) {
    demo.t += dt;
    if (!still) demo.view.goal.yaw += dt * 0.035;
    if (demo.t > 8) { demo.t = 0; demo.i = (demo.i + 1) % 6; aimDemo(still); }
    demo.view.frame(dt * (Math.abs(demo.view.goal.x - demo.view.look.x) > 0.5 ? 0.16 : 1), now / 1000);
  }
  engine.adapt(dt);
}

// Dokular gelmeden sahne kurulmaz
engine.load().then(() => { $('#load')?.remove(); openMenu(); net.open(); requestAnimationFrame(frame); }, () => { const l = $('#load'); if (l) l.textContent = 'Dokular yüklenemedi. Sayfayı yenile.'; });
