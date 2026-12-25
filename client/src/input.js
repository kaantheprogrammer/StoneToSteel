// Fare, klavye ve dokunma girdileri → seçim, kamera ve sunucu komutları.
import { BUILDINGS, canAfford } from '../../shared/config.js';
import { depositEfficiency, placementError } from '../../shared/map.js';

const SWORD = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="#10264d" stroke-width="1.600" stroke-linejoin="round"><path d="M2 2l5 1 14 14-4 4L3 7z" fill="#f4f7fa"/><path d="M14 23l9-9 2 2-3.500 3.500 6 6-3 3-6-6L16 25z" fill="#e2553d"/></g></svg>')}") 2 2, crosshair`;

export class Input {
  /** ui: {toast, box, refresh, hotkey, escape, chat, sound} */
  constructor(canvas, view, state, send, ui) {
    Object.assign(this, { canvas, view, s: state, send, ui });
    this.keys = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }; this.groups = {}; this.mode = null; this.drag = null; this.touches = new Map(); this.lastClick = { t: 0 };
    this.ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { signal: this.ac.signal, ...o });
    on(canvas, 'pointerdown', (e) => this.down(e)); on(window, 'pointermove', (e) => this.move(e)); on(window, 'pointerup', (e) => this.up(e)); on(window, 'pointercancel', (e) => { this.touches.delete(e.pointerId); this.drag = null; this.ui.box(null); });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.sign(e.deltaY) * 0.14), e.clientX, e.clientY); }, { passive: false });
    on(window, 'keydown', (e) => this.key(e)); on(window, 'keyup', (e) => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.mouse.in = false; });
    on(document, 'mouseleave', () => { this.mouse.in = false; });
  }
  dispose() { this.ac.abort(); }

  zoom(f, x, y) {
    const g = this.view.goal, a = this.view.groundAt(x, y), d = g.dist;
    g.dist = Math.min(62, Math.max(9, d * f));
    if (a && f < 1) { const k = 1 - g.dist / d; g.x += (a.x - g.x) * k; g.z += (a.z - g.z) * k; }
  }
  pan(dx, dz) { const g = this.view.goal, c = Math.cos(g.yaw), n = Math.sin(g.yaw); g.x += dx * c + dz * n; g.z += -dx * n + dz * c; }

  update(dt) {
    const k = this.keys, sp = this.view.goal.dist * 1.05 * dt;
    let x = 0, z = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x--; if (k.has('KeyD') || k.has('ArrowRight')) x++;
    if (k.has('KeyW') || k.has('ArrowUp')) z--; if (k.has('KeyS') || k.has('ArrowDown')) z++;
    if (this.mouse.in && !this.drag) { const m = this.mouse, e = 3; if (m.x <= e) x--; if (m.x >= innerWidth - 1 - e) x++; if (m.y <= e) z--; if (m.y >= innerHeight - 1 - e) z++; }
    if (x || z) this.pan(x * sp, z * sp);
    if (k.has('KeyQ')) this.view.goal.yaw -= dt * 1.7; if (k.has('KeyE')) this.view.goal.yaw += dt * 1.7;
    if (this.mode?.type) this.aimGhost();
    else if (this.mouse.in && !this.drag && this.mouse.over) this.view.hover = this.view.unitAt(this.mouse.x, this.mouse.y) || this.view.buildingAt(this.mouse.x, this.mouse.y);
    else this.view.hover = null;
    this.canvas.style.cursor = this.mode?.aim || (!this.mode && this.view.sel.size && this.view.hover && !this.s.ally(this.view.hover.o)) ? SWORD : this.mode ? 'crosshair' : this.view.hover ? 'pointer' : 'default';
  }

  // ------------------------------------------------------------ Fare / dokunma
  down(e) {
    this.canvas.setPointerCapture?.(e.pointerId); document.activeElement?.blur?.(); this.ui.sound();
    const m = { x: e.clientX, y: e.clientY };
    this.mouse = { ...m, in: e.pointerType === 'mouse', over: true };
    if (e.pointerType === 'touch') { this.touches.set(e.pointerId, { ...m, sx: m.x, sy: m.y, t: performance.now() }); if (this.mode?.type) this.aimGhost(); return; }
    if (e.button === 1) { e.preventDefault(); this.drag = { pan: true, ...m }; return; }
    if (e.button === 2) { if (this.mode) this.cancel(); else this.order(m.x, m.y); return; }
    if (this.mode?.type) { this.aimGhost(); this.drag = { place: true, from: this.tile }; return; }
    if (this.mode?.aim) { this.order(m.x, m.y, true); this.mode = null; return; }
    if (this.mode?.ping) { const g = this.view.groundAt(m.x, m.y); if (g) this.send({ c: 'ping', x: g.x, z: g.z }); this.mode = null; return; }
    this.drag = { sel: true, sx: m.x, sy: m.y, add: e.shiftKey };
  }
  move(e) {
    const m = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'touch') {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      if (this.touches.size === 2) {
        const [a, b] = [...this.touches.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); t.x = m.x; t.y = m.y;
        const d1 = Math.hypot(a.x - b.x, a.y - b.y); if (d1 > 5) this.view.goal.dist *= d0 / d1; t.moved = true; return;
      }
      const k = this.view.goal.dist * 0.0017;
      if (this.mode?.type) { this.mouse.x = m.x; this.mouse.y = m.y; this.aimGhost(); } else if (t.moved || Math.hypot(m.x - t.sx, m.y - t.sy) > 9) { t.moved = true; this.pan(-(m.x - t.x) * k, -(m.y - t.y) * k); }
      t.x = m.x; t.y = m.y; return;
    }
    this.mouse = { ...m, in: true, over: e.target === this.canvas };
    const d = this.drag;
    if (d?.pan) { const k = this.view.goal.dist * 0.0014; this.pan(-(m.x - d.x) * k, -(m.y - d.y) * k); d.x = m.x; d.y = m.y; }
    if (d?.sel && Math.hypot(m.x - d.sx, m.y - d.sy) > 6) d.on = true;
    if (d?.on) this.ui.box([Math.min(m.x, d.sx), Math.min(m.y, d.sy), Math.abs(m.x - d.sx), Math.abs(m.y - d.sy)]);
  }
  up(e) {
    if (e.pointerType === 'touch') {
      const t = this.touches.get(e.pointerId); this.touches.delete(e.pointerId);
      if (!t || t.moved) return;
      if (this.mode?.type) { this.drag = { from: this.tile }; this.place(false); this.drag = null; return; }
      const hit = this.view.unitAt(t.x, t.y) || this.view.buildingAt(t.x, t.y);
      if (this.view.sel.size && (!hit || hit.o !== this.s.you)) this.order(t.x, t.y, true); else this.click(t.x, t.y, false);
      return;
    }
    const d = this.drag; this.drag = null; this.ui.box(null);
    if (!d) return;
    if (d.place) { this.drag = d; this.place(e.shiftKey); this.drag = null; }
    else if (d.on) {
      const us = this.view.unitsIn(Math.min(e.clientX, d.sx), Math.min(e.clientY, d.sy), Math.max(e.clientX, d.sx), Math.max(e.clientY, d.sy));
      this.select(us.map((u) => u.id), d.add);
    } else if (d.sel) this.click(e.clientX, e.clientY, d.add);
  }
  click(x, y, add) {
    const u = this.view.unitAt(x, y), now = performance.now(), dbl = now - this.lastClick.t < 320 && Math.hypot(x - this.lastClick.x, y - this.lastClick.y) < 8;
    this.lastClick = { t: now, x, y };
    if (u && u.o === this.s.you) {
      if (dbl) this.select(this.view.unitsIn(0, 0, innerWidth, innerHeight).filter((v) => v.line === u.line).map((v) => v.id), add);
      else if (add && this.view.sel.has(u.id)) { this.view.sel.delete(u.id); this.ui.refresh(); } else this.select([u.id], add);
      return;
    }
    const b = u ? null : this.view.buildingAt(x, y);
    this.view.sel.clear(); this.view.selB = b && b.type !== 'wall' ? b.id : b ? b.id : 0; this.view.look3 = u ? u.id : 0;
    this.ui.refresh();
  }
  select(ids, add) {
    const v = this.view;
    if (!add) v.sel.clear();
    if (ids.length || !add) v.selB = 0;
    for (const id of ids) v.sel.add(id);
    this.ui.refresh();
  }

  // ------------------------------------------------------------ Emirler
  order(px, py, amove = false) {
    const v = this.view, s = this.s, hit = v.unitAt(px, py) || v.buildingAt(px, py), g = v.groundAt(px, py);
    if (v.sel.size) {
      const ids = [...v.sel];
      if (hit && !s.ally(hit.o)) { this.send({ c: 'attack', ids, t: hit.id, x: hit.rx ?? hit.cx, z: hit.rz ?? hit.cz }); v.fx.pulse(hit.rx ?? hit.cx, v.h(hit.rx ?? hit.cx, hit.rz ?? hit.cz), hit.rz ?? hit.cz, '#ff5b45', (hit.size || 1) * 0.8); }
      else if (g) this.march(ids, g.x, g.z, amove);
      return;
    }
    const b = s.buildings.get(v.selB);
    if (b && b.o === s.you && ['barracks', 'range', 'stable', 'siege', 'factory'].includes(b.type) && g) { this.send({ c: 'rally', id: b.id, x: g.x, z: g.z }); v.fx.pulse(g.x, v.h(g.x, g.z), g.z, s.mine.color); }
  }
  /** Yürüyüş emri. Hedef düşmana yakınsa askerler savaşarak ilerler; çatışmadaki birlik için geri çekilme sayılır. */
  march(ids, x, z, amove = false) {
    const v = this.view, s = this.s, fighting = ids.some((id) => s.units.get(id)?.st === 2);
    const war = amove || (!fighting && this.enemyNear(x, z));
    this.send({ c: 'move', ids, x, z, a: war ? 1 : 0 }); v.fx.pulse(x, v.h(x, z), z, war ? '#ff9b3d' : '#8ff0a0');
  }
  enemyNear(x, z) {
    const s = this.s;
    for (const b of s.buildings.values()) if (!s.ally(b.o) && Math.hypot(b.cx - x, b.cz - z) < 11) return true;
    for (const u of s.units.values()) if (!s.ally(u.o) && Math.hypot(u.rx - x, u.rz - z) < 8) return true;
    return s.players.some((p, i) => p.alive && !s.ally(i) && Math.hypot(s.map.starts[i].x - x, s.map.starts[i].z - z) < 12);
  }
  startBuild(type) { this.mode = { type }; this.view.sel.clear(); this.view.selB = 0; this.drag = null; }
  aimMove() { if (this.view.sel.size) this.mode = { aim: true }; }
  cancel() { this.mode = null; this.drag = null; this.view.ghost = null; this.ui.hint(null); }

  aimGhost() {
    const { type } = this.mode, d = BUILDINGS[type], s = this.s, g = this.view.groundAt(this.mouse.x, this.mouse.y);
    if (!g) { this.view.ghost = null; return; }
    const tx = Math.round(g.x - d.size / 2), tz = Math.round(g.z - d.size / 2); this.tile = [tx, tz];
    const own = s.own().map((b) => b), occ = (k) => s.occ[k] !== 0;
    const cells = d.line && this.drag?.from ? line(this.drag.from, this.tile).slice(0, 60) : [this.tile];
    const errs = cells.map(([x, z]) => placementError(s.map, own, s.mine.age, occ, type, x, z));
    const ok = cells.filter((_, i) => !errs[i]), n = Math.max(1, ok.length), cost = Object.fromEntries(Object.entries(d.cost).map(([r, v]) => [r, v * n]));
    const res = Object.fromEntries(['gold', 'food', 'wood', 'stone', 'metal'].map((r, i) => [r, s.me?.res[i] ?? 0]));
    const poor = !canAfford(res, cost), err = ok.length ? (poor ? 'Kaynak yetersiz' : null) : errs[0];
    this.view.ghost = { type, cells: ok.length ? ok : cells, bad: !!err };
    this.ok = ok; this.err = err;
    this.ui.hint({ x: this.mouse.x, y: this.mouse.y, type, err, cost, n: ok.length, eff: d.deposit ? depositEfficiency(s.map, type, tx + d.size / 2, tz + d.size / 2) : null });
  }
  place(keep) {
    this.aimGhost();
    const { type } = this.mode, d = BUILDINGS[type];
    if (this.err) { this.ui.toast(this.err, 'bad'); this.ui.sound('no'); return; }
    this.send(d.line ? { c: 'build', type, cells: this.ok } : { c: 'build', type, x: this.tile[0], z: this.tile[1] });
    this.ui.sound('place');
    if (!keep && !d.line) this.cancel();
  }

  // ------------------------------------------------------------ Klavye
  key(e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
    this.keys.add(e.code);
    if (e.repeat) return;
    const v = this.view, n = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (n) {
      if (e.shiftKey) { this.groups[n] = [...v.sel]; if (v.sel.size) this.ui.toast(`${n}. grup kaydedildi`); return; }
      const ids = (this.groups[n] || []).filter((id) => this.s.units.has(id));
      if (!ids.length) return;
      if (this.lastGroup === n && performance.now() - this.groupT < 400) { const u = this.s.units.get(ids[0]); v.jump(u.rx, u.rz); }
      this.lastGroup = n; this.groupT = performance.now(); this.select(ids);
      return;
    }
    switch (e.code) {
      case 'Escape': if (this.mode) this.cancel(); else if (v.sel.size || v.selB) { v.sel.clear(); v.selB = 0; this.ui.refresh(); } else this.ui.escape(); break;
      case 'Space': { e.preventDefault(); const c = this.alarm && performance.now() - this.alarm.t < 9000 ? this.alarm : this.s.center(); if (c) v.jump(c.cx ?? c.x, c.cz ?? c.z); break; }
      case 'Enter': e.preventDefault(); this.ui.chat(); break;
      case 'KeyC': this.aimMove(); break;
      case 'KeyX': if (v.sel.size) this.send({ c: 'stop', ids: [...v.sel] }); break;
      case 'KeyV': this.select([...this.s.units.values()].filter((u) => u.o === this.s.you).map((u) => u.id)); break;
      case 'KeyB': v.sel.clear(); v.selB = 0; this.cancel(); this.ui.refresh(); break;
      case 'KeyP': this.mode = { ping: true }; break;
      default: this.ui.hotkey(e.code.replace('Key', ''), e.shiftKey);
    }
  }
}

/** Köşeden bağlı karo çizgisi: sur çizerken arada boşluk kalmaz. */
function line([x0, z0], [x1, z1]) {
  const out = [[x0, z0]], dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0), sx = Math.sign(x1 - x0), sz = Math.sign(z1 - z0);
  for (let x = x0, z = z0, i = 0, j = 0; i < dx || j < dz;) {
    if (j >= dz || (i < dx && (i + 0.5) / dx < (j + 0.5) / dz)) { x += sx; i++; } else { z += sz; j++; }
    out.push([x, z]);
  }
  return out;
}
