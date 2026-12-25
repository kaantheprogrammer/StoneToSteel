// Odalar: lobi, takım seçimi, bot ekleme, oyunun başlatılması ve bağlantı yönetimi.
import { randomBytes, randomInt } from 'node:crypto';
import { DIFFICULTY, PEACE_OPTIONS, SPEED_OPTIONS, START_RES, TEAM_COLORS, TICK } from '../shared/config.js';
import { Bot } from './bot.js';
import { Game } from './game.js';
import { ClientView } from './sync.js';

const MAX_PLAYERS = 8;
const BOT_NAMES = ['Alparslan', 'Tomris', 'Kürşad', 'Asena', 'Mete', 'Bilge', 'Umay', 'Attila', 'Selcen', 'Bumin', 'Aybüke', 'İltiriş'];
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);

export class Lobby {
  constructor() { this.rooms = new Map(); this.clients = new Set(); }

  connect(ws) {
    const c = { ws, room: null, slot: null, name: '', tokens: 60, last: Date.now() };
    this.clients.add(c);
    ws.on('message', (data) => {
      // Basit hız sınırı: saniyede 40 mesaj, 60'lık tampon
      const now = Date.now();
      c.tokens = Math.min(60, c.tokens + ((now - c.last) / 1000) * 40); c.last = now;
      if (c.tokens < 1) return;
      c.tokens--;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try { this.handle(c, m); } catch (e) { console.error('[mesaj hatası]', e); }
    });
    ws.on('close', () => { this.clients.delete(c); this.detach(c); });
    ws.on('error', () => {});
    this.send(c, { m: 'rooms', rooms: this.list() });
  }

  send(c, msg) { if (c.ws.readyState === 1) c.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); }
  err(c, text) { this.send(c, { m: 'err', text }); }

  list() {
    return [...this.rooms.values()].filter((r) => !r.game && !r.solo).map((r) => ({ code: r.code, host: r.host()?.name || '?', n: r.slots.length }));
  }
  broadcastList() {
    const msg = JSON.stringify({ m: 'rooms', rooms: this.list() });
    for (const c of this.clients) if (!c.room) this.send(c, msg);
  }

  handle(c, m) {
    if (m.m === 'create' || m.m === 'quick') {
      this.detach(c, true);
      c.name = clean(m.name, 16) || 'Oyuncu';
      const r = new Room(this, this.code());
      r.solo = m.m === 'quick';
      this.rooms.set(r.code, r);
      r.join(c, 0);
      if (r.solo) {
        const diff = Object.hasOwn(DIFFICULTY, m.diff) ? m.diff : 'orta';
        r.addBot(0, diff); r.addBot(1, diff); r.addBot(1, diff);
        r.settings.speed = SPEED_OPTIONS.includes(m.speed) ? m.speed : 1;
        r.start();
      } else r.sync();
      return this.broadcastList();
    }
    if (m.m === 'join') {
      const r = this.rooms.get(clean(m.code, 8).toUpperCase());
      if (!r) return this.err(c, 'Bu kodla açık bir oda yok');
      if (r.game) return this.err(c, 'Bu odada oyun başlamış');
      if (r.slots.length >= MAX_PLAYERS) return this.err(c, 'Oda dolu');
      this.detach(c, true);
      c.name = clean(m.name, 16) || 'Oyuncu';
      r.join(c, r.smallestTeam());
      r.sync();
      return this.broadcastList();
    }
    if (m.m === 'resume') {
      const r = this.rooms.get(clean(m.code, 8).toUpperCase());
      const s = r?.game && r.slots.find((x) => x.token && x.token === m.token);
      if (!s) return this.send(c, { m: 'noresume' });
      if (s.client && s.client !== c) { s.client.room = null; s.client.ws.close(); }
      c.name = s.name; c.room = r; c.slot = s; s.client = c; s.left = 0;
      return r.sendStart(s);
    }
    if (c.room) c.room.handle(c, m);
  }

  detach(c, leaving = false) {
    const r = c.room, s = c.slot;
    c.room = c.slot = null;
    if (!r || !s || s.client !== c) return;
    s.client = null;
    if (!r.game) r.remove(s);
    else {
      s.left = Date.now();
      if (leaving) s.token = null;
      r.sysChat(`${s.name} oyundan ayrıldı, köyünü bot yönetiyor.`);
    }
    if (!r.slots.some((x) => x.client)) r.closeSoon(leaving && r.solo ? 0 : r.game ? 60000 : 0);
    else if (!r.game) r.sync();
    this.broadcastList();
  }

  code() {
    const A = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
    let s;
    do { s = Array.from({ length: 4 }, () => A[randomInt(A.length)]).join(''); } while (this.rooms.has(s));
    return s;
  }
}

class Room {
  constructor(lobby, code) {
    this.lobby = lobby; this.code = code; this.slots = []; this.game = null; this.solo = false;
    this.settings = { peace: 3, start: 'normal', speed: 1 };
  }
  host() { return this.slots.find((s) => s.client) || null; }
  smallestTeam() {
    const n = [0, 1].map((t) => this.slots.filter((s) => s.team === t).length);
    return n[1] < n[0] ? 1 : 0;
  }
  join(c, team) {
    const s = { name: c.name, team, client: c, bot: null, token: randomBytes(12).toString('hex'), left: 0 };
    this.slots.push(s); c.room = this; c.slot = s;
  }
  addBot(team, diff) {
    if (this.slots.length >= MAX_PLAYERS) return;
    const used = new Set(this.slots.map((s) => s.name)), free = BOT_NAMES.filter((n) => !used.has(n));
    this.slots.push({ name: free[randomInt(free.length)], team, client: null, bot: diff, token: null, left: 0 });
  }
  remove(s) { this.slots = this.slots.filter((x) => x !== s); }
  all(msg) { const t = JSON.stringify(msg); for (const s of this.slots) if (s.client) this.lobby.send(s.client, t); }
  sysChat(text) { this.all({ m: 'chat', sys: 1, text }); }

  sync() {
    const h = this.host();
    this.slots.forEach((s) => s.client && this.lobby.send(s.client, {
      m: 'room', code: this.code, you: this.slots.indexOf(s), host: this.slots.indexOf(h), settings: this.settings,
      slots: this.slots.map((x) => ({ name: x.name, team: x.team, bot: x.bot })),
    }));
  }

  handle(c, m) {
    const s = c.slot, isHost = this.host() === s;
    if (m.m === 'chat') {
      const text = clean(m.text, 160);
      if (!text) return;
      const out = { m: 'chat', from: s.name, team: s.team, ally: m.ally ? 1 : 0, text };
      for (const x of this.slots) if (x.client && (!m.ally || x.team === s.team)) this.lobby.send(x.client, out);
      return;
    }
    if (m.m === 'leave') { this.lobby.detach(c, true); this.lobby.send(c, { m: 'rooms', rooms: this.lobby.list() }); return; }
    if (this.game) {
      if (m.m === 'cmd') {
        const e = this.game.command(this.slots.indexOf(s), m);
        if (e) this.lobby.err(c, e);
      }
      return;
    }
    const slot = this.slots[m.i];
    if (m.m === 'team' && [0, 1, 2, 3].includes(m.team)) {
      const t = m.i === undefined ? s : isHost && slot ? slot : null;
      if (t) t.team = m.team;
    } else if (!isHost) return;
    else if (m.m === 'bot' && [0, 1, 2, 3].includes(m.team)) this.addBot(m.team, Object.hasOwn(DIFFICULTY, m.diff) ? m.diff : 'orta');
    else if (m.m === 'diff' && slot?.bot && Object.hasOwn(DIFFICULTY, m.diff)) slot.bot = m.diff;
    else if (m.m === 'kick' && slot && slot !== s) {
      if (slot.client) { const k = slot.client; k.room = k.slot = null; slot.client = null; this.lobby.send(k, { m: 'kicked' }); }
      this.remove(slot);
    } else if (m.m === 'set') {
      if (PEACE_OPTIONS.includes(m.peace)) this.settings.peace = m.peace;
      if (SPEED_OPTIONS.includes(m.speed)) this.settings.speed = m.speed;
      if (Object.hasOwn(START_RES, m.start)) this.settings.start = m.start;
    } else if (m.m === 'start') {
      if (new Set(this.slots.map((x) => x.team)).size < 2) return this.lobby.err(c, 'Başlamak için en az iki farklı takım gerekli');
      this.start();
      return this.lobby.broadcastList();
    }
    this.sync();
    this.lobby.broadcastList();
  }

  start() {
    // Takım arkadaşları haritada yan yana düşsün
    this.slots.sort((a, b) => a.team - b.team);
    const n = {};
    for (const s of this.slots) { n[s.team] = (n[s.team] ?? -1) + 1; s.color = TEAM_COLORS[s.team][n[s.team] % 4]; }
    this.game = new Game({ seed: randomInt(1, 2 ** 30), settings: this.settings, players: this.slots.map((s) => ({ name: s.name, team: s.team, color: s.color, bot: !!s.bot })) });
    this.slots.forEach((s, i) => { if (s.bot) s.ai = new Bot(this.game, i, s.bot); });
    for (const s of this.slots) if (s.client) this.sendStart(s);
    this.lastT = performance.now(); this.acc = 0;
    this.timer = setInterval(() => this.loop(), 25);
  }

  sendStart(s) {
    const g = this.game, i = this.slots.indexOf(s);
    s.view = new ClientView(g, i);
    this.lobby.send(s.client, {
      m: 'start', code: this.code, token: s.token, you: i, seed: g.seed, settings: this.settings, solo: this.solo, seen: s.view.explored(),
      players: g.players.map((p) => ({ name: p.name, team: p.team, color: p.color, bot: p.isBot })),
    });
    if (g.over) this.lobby.send(s.client, { m: 'over', team: g.winner, res: ClientView.results(g) });
  }

  loop() {
    const now = performance.now();
    this.acc = Math.min(0.5, this.acc + ((now - this.lastT) / 1000) * this.settings.speed);
    this.lastT = now;
    const g = this.game;
    try {
      while (this.acc >= TICK) {
        this.acc -= TICK;
        this.slots.forEach((s, i) => {
          // Bağlantısı kopan oyuncunun yerine 15 sn sonra bot geçer, dönünce kontrol geri verilir
          const away = !s.bot && !s.client && Date.now() - s.left > 15000;
          g.players[i].afk = away;
          if (away && !s.ai) s.ai = new Bot(g, i, 'orta');
          if (s.ai && (s.bot || away)) s.ai.update();
        });
        g.step(TICK);
        const ev = g.events; g.events = [];
        for (const s of this.slots) if (s.client && s.view) this.lobby.send(s.client, s.view.snapshot(ev));
        if (g.over) {
          this.all({ m: 'over', team: g.winner, res: ClientView.results(g) });
          clearInterval(this.timer);
          return;
        }
      }
    } catch (e) {
      console.error('[oyun hatası]', this.code, e);
    }
  }

  closeSoon(ms) {
    clearTimeout(this.closing);
    const close = () => {
      if (this.slots.some((s) => s.client)) return;
      clearInterval(this.timer);
      this.lobby.rooms.delete(this.code);
      this.lobby.broadcastList();
    };
    if (ms) this.closing = setTimeout(close, ms).unref(); else close();
  }
}
