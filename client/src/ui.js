// Arayüz yardımcıları: simgeler, bedel gösterimi, ipucu kutusu, bildirimler.
import { RES, RES_NAMES } from '../../shared/config.js';
import { thumb } from './render/models.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const fmt = (n) => Math.floor(n).toLocaleString('tr-TR');
export const dec = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('tr-TR');
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
export const ICON = {
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  up: svg('<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>'), repair: svg('<path d="m4 20 8.5-8.5M10 8l6 6 4.5-4.5-3-3-1.5 1L13 4.5C11 3.500 8.500 4 7 5.500z"/>'),
  raze: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5"/>'), attack: svg('<path d="M4 4l11 11M20 4 9 15M13 17l4-4M7 13l4 4M4 20l4-4M20 20l-4-4"/>'), stop: svg('<rect x="6" y="6" width="12" height="12" rx="1.500"/>'),
  sound: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'), mute: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'),
  help: svg('<path d="M9 9a3 3 0 1 1 4.200 2.800c-.8.4-1.200 1-1.200 2.200M12 17.500v.01"/><circle cx="12" cy="12" r="9.500"/>'), exit: svg('<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'), send: svg('<path d="M3 12h13M11 6l6 6-6 6M21 5v14"/>'),
  time: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'), check: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'), lock: svg('<rect x="5.500" y="11" width="13" height="9" rx="1.500"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'), peace: svg('<path d="M12 3 5 6v5.500c0 4.500 3 7.500 7 9.500 4-2 7-5 7-9.500V6z"/>'),
};

export const resImg = (r) => `<img class="ri" src="${thumb('r/' + r, '#3fc0b4')}" alt="${RES_NAMES[r] || 'Nüfus'}">`;
export function costHtml(cost, have) {
  return RES.filter((r) => cost[r]).map((r) => `<span class="cost${have && have[RES.indexOf(r)] < cost[r] ? ' no' : ''}">${resImg(r)}${fmt(cost[r])}</span>`).join('');
}

/** Grafik kalitesi seçici. */
export const gfxSeg = (eng) => `<div class="seg" role="group" aria-label="Grafik kalitesi">${['Otomatik', 'Düşük', 'Orta', 'Yüksek'].map((n, i) => `<button type="button" data-gfx="${i - 1}" aria-pressed="${eng.auto ? i === 0 : i - 1 === eng.q}">${n}</button>`).join('')}</div>`;
export function bindGfx(root, eng) { const l = $$('[data-gfx]', root); for (const b of l) b.onclick = () => { eng.setQuality(+b.dataset.gfx); for (const x of l) x.setAttribute('aria-pressed', x === b); }; }

export function toast(text, kind = '') {
  const box = $('#toasts'), el = document.createElement('div');
  if ([...box.children].some((c) => c.textContent === text && !c.classList.contains('out'))) return;
  el.className = 'toast ' + kind; el.textContent = text; box.append(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, kind === 'big' ? 5200 : 3200);
}

let tipFor = null;
export function showTip(el, html) {
  const t = $('#tip'); tipFor = el;
  t.innerHTML = html; t.hidden = false;
  const e = el.getBoundingClientRect(), b = t.getBoundingClientRect(), panel = el.closest('#cmd')?.getBoundingClientRect();
  const r = panel ? { left: e.left, width: e.width, top: panel.top, bottom: e.bottom } : e;
  t.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2)) + 'px';
  t.style.top = (r.top > b.height + 18 ? r.top - b.height - 10 : r.bottom + 10) + 'px';
}
export function hideTip(el) { if (!el || el === tipFor) { $('#tip').hidden = true; tipFor = null; } }
/** Fare ve klavye odağıyla açılan ipucu. */
export function tipOn(el, fn) {
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showTip(el, fn()); });
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) showTip(el, fn()); });
  for (const ev of ['pointerleave', 'blur', 'pointerdown']) el.addEventListener(ev, () => hideTip(el));
}
