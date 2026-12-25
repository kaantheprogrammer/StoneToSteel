// Model önbelleği ve arayüz için küçük 3D resimler.
import * as THREE from 'three';
import { Model } from './build.js';
import { buildingModel, ruinModel, scaffoldModel } from './buildings.js';
import { entityMaterial } from './shader.js';
import { unitModel } from './units.js';

const cache = new Map();
/** key: "b/house/3/0", "u/infantry/2", "s/3" (iskele), "x/3/4" (enkaz), "r/gold" (kaynak). Sonda "~": uzaktan bakış için sade model */
export function geo(key) {
  let g = cache.get(key);
  if (!g) {
    const far = key.endsWith('~'), q = far ? 0.5 : 1, [k, a, b, c] = (far ? key.slice(0, -1) : key).split('/');
    g = k === 'b' ? buildingModel(a, +b, +c, q) : k === 'u' ? unitModel(a, +b, q) : k === 's' ? scaffoldModel(+a) : k === 'x' ? ruinModel(+a, +b) : resModel(a);
    cache.set(key, g);
  }
  return g;
}

function resModel(r) {
  const m = new Model(11);
  if (r === 'gold') for (const [x, z, n] of [[-0.24, 0, 5], [0.24, 0.05, 3], [0.02, 0.32, 2]]) for (let i = 0; i < n; i++) m.cyl(0.24, 0.24, 0.085, x + (i % 2) * 0.02, i * 0.1, z, i % 2 ? '#e8b43c|metal' : '#d99f2c|metal', { n: 22 });
  if (r === 'food') { for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.09, x = (i - 4) * 0.04; m.limb([x, 0, 0], [x + Math.sin(a) * 0.75, 0.75 * Math.cos(a), 0], 0.014, 0.012, '#c29a3c|straw', { n: 5 }); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) m.ball(0.045, x + Math.sin(a) * (0.68 + k * 0.07) + s * 0.03, (0.68 + k * 0.07) * Math.cos(a), 0, i % 2 ? '#dcae48|skin' : '#c9973a|skin', { s: [0.6, 1.3, 0.6], r: [0, 0, -a - s * 0.35] }); } m.ring(0.13, 0.035, 0, 0.32, 0, '#a5452f|cloth', { r: [Math.PI / 2, 0, 0], s: [1.3, 0.6, 1] }); }
  if (r === 'wood') for (const [x, y] of [[-0.2, 0.17], [0.2, 0.17], [0, 0.5]]) m.cyl(0.18, 0.18, 1, x, y, -0.5, '#80603f|log', { n: 18, r: [Math.PI / 2, 0, 0] }).cyl(0.155, 0.155, 0.02, x, y, 0.5, '#d2a670|wood', { n: 18, r: [Math.PI / 2, 0, 0] }).ring(0.08, 0.008, x, y, 0.522, '#a97d4c|wood', { n: 16 });
  if (r === 'stone') m.rock(0.36, -0.12, 0.2, 0, '#aaa498').rock(0.27, 0.32, 0.14, 0.12, '#928c82').rock(0.2, 0.02, 0.1, 0.38, '#b8b2a6');
  if (r === 'metal') for (const [x, y, z] of [[-0.24, 0, 0], [0.24, 0, 0], [0, 0.21, 0]]) m.box(0.4, 0.19, 0.78, x, y, z, '#a3b0ba|metal', { b: 0.05 });
  if (r === 'pop') { m.ball(0.19, 0, 0.9, 0, '#c08a64|skin', { s: [0.9, 1.12, 1] }).lathe([[0.3, 0.1], [0.29, 0.35], [0.24, 0.55], [0.1, 0.68], [0.07, 0.75]], 0, 0, 0, '#ffffff|cloth', { t: 1 }).ball(0.195, 0, 0.95, -0.035, '#3a281c|plain', { s: [0.95, 1.05, 0.98] }); }
  return m.build();
}

// ------------------------------------------------------------ Küçük resimler
let shot = null; const S = 224, O = 112;
const pics = new Map();
/** Resimler ana çizicide üretilir; dokular ikinci kez yüklenmez. */
export function initThumbs(renderer, env) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100), sun = new THREE.DirectionalLight('#ffe9c8', 4.2); sun.position.set(-3, 5, 4); scene.add(sun); scene.environment = env; scene.environmentIntensity = 1.0;
  const cv = document.createElement('canvas'); cv.width = cv.height = O;
  shot = { r: renderer, scene, cam, mat: entityMaterial(false), rt: new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: 4 }), buf: new Uint16Array(S * S * 4), cv, x: cv.getContext('2d') };
}
export function thumb(key, color = '#2f6fd8') {
  const id = key + color;
  if (pics.has(id)) return pics.get(id);
  const g = geo(key).clone(), c = new THREE.Color(color), { r } = shot;
  g.setAttribute('iTeam', new THREE.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b]), 3));
  g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1e6]), 4));
  const m = new THREE.InstancedMesh(g, shot.mat, 1);
  m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false;
  const box = g.boundingBox.clone(); if (key[0] === 'b') box.min.y = 0;
  const ctr = box.getCenter(new THREE.Vector3()), rad0 = box.getSize(new THREE.Vector3()).length() / 2;
  // Uzun mızrak ve namlular kadrajı büyütmesin
  const lim = key[0] !== 'u' ? 0 : /tank|siege|cannon|rocket/.test(key) ? 1.0 : /cavalry|raider/.test(key) ? 0.8 : 0.6, rad = lim ? Math.min(rad0, lim) : rad0;
  if (lim) ctr.set(0, Math.min(ctr.y, lim * 0.9), 0);
  const dir = key[0] === 'u' ? new THREE.Vector3(-0.75, 0.42, 1) : key[0] === 'r' ? new THREE.Vector3(-0.5, 0.5, 1) : new THREE.Vector3(-0.8, 0.8, 1.1);
  shot.cam.position.copy(ctr).addScaledVector(dir.normalize(), (rad * 0.92) / Math.sin((12 * Math.PI) / 180)); shot.cam.lookAt(ctr);
  const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
  shot.scene.add(m); r.setRenderTarget(shot.rt); r.clear(); r.render(shot.scene, shot.cam); r.readRenderTargetPixels(shot.rt, 0, 0, S, S, shot.buf); r.setRenderTarget(null); shot.scene.remove(m); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sh;
  // 2x2 örnekleme, film tonu ve sRGB
  const im = shot.x.createImageData(O, O), h = THREE.DataUtils.fromHalfFloat, b = shot.buf, tone = (v) => { v *= 1.25; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return 255 * Math.min(1, v) ** (1 / 2.2); };
  for (let y = 0; y < O; y++) for (let x = 0; x < O; x++) {
    let R = 0, Gr = 0, B = 0, A = 0; for (const q of [0, 1]) for (const w of [0, 1]) { const i = ((S - 1 - (y * 2 + q)) * S + x * 2 + w) * 4, a = Math.min(1, h(b[i + 3])); R += Math.min(6, h(b[i])); Gr += Math.min(6, h(b[i + 1])); B += Math.min(6, h(b[i + 2])); A += a; }
    const o = (y * O + x) * 4, k = A > 0.01 ? 1 / A : 0; im.data[o] = tone(R * k); im.data[o + 1] = tone(Gr * k); im.data[o + 2] = tone(B * k); im.data[o + 3] = (A / 4) * 255;
  }
  shot.x.putImageData(im, 0, 0); const url = shot.cv.toDataURL();
  g.dispose(); m.dispose(); pics.set(id, url);
  return url;
}
