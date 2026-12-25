// Model önbelleği ve arayüz için küçük 3D resimler.
import * as THREE from 'three';
import { Model } from './build.js';
import { buildingModel, scaffoldModel } from './buildings.js';
import { entityMaterial } from './shader.js';
import { unitModel } from './units.js';

const cache = new Map();
/** key: "b/house/3/0", "u/infantry/2", "s/3" (iskele), "r/gold" (kaynak) */
export function geo(key) {
  let g = cache.get(key);
  if (!g) {
    const [k, a, b, c] = key.split('/');
    g = k === 'b' ? buildingModel(a, +b, +c) : k === 'u' ? unitModel(a, +b) : k === 's' ? scaffoldModel(+a) : resModel(a);
    cache.set(key, g);
  }
  return g;
}

function resModel(r) {
  const m = new Model(11);
  if (r === 'gold') for (const [x, z, n] of [[-0.24, 0, 5], [0.24, 0.05, 3], [0.02, 0.32, 2]]) for (let i = 0; i < n; i++) m.cyl(0.24, 0.24, 0.085, x + (i % 2) * 0.02, i * 0.1, z, i % 2 ? '#ffd45c' : '#f0b93a', { n: 14 });
  if (r === 'food') { for (let i = 0; i < 7; i++) m.cyl(0.018, 0.018, 0.75, (i - 3) * 0.05, 0, 0, '#c9a03a', { n: 4, r: [0, 0, -(i - 3) * 0.11] }).ball(0.09, (i - 3) * 0.135, 0.82, 0, i % 2 ? '#f0c64a' : '#e0b03a', { s: [0.7, 1.7, 0.7], r: [0, 0, -(i - 3) * 0.11] }); m.box(0.3, 0.09, 0.16, 0, 0.3, 0, '#c4523a'); }
  if (r === 'wood') for (const [x, y] of [[-0.2, 0.17], [0.2, 0.17], [0, 0.5]]) m.cyl(0.18, 0.18, 1, x, y, -0.5, '#8a5c34', { n: 9, r: [Math.PI / 2, 0, 0] }).cyl(0.14, 0.14, 0.02, x, y, 0.5, '#d9ae74', { n: 9, r: [Math.PI / 2, 0, 0] });
  if (r === 'stone') m.rock(0.36, -0.12, 0.28, 0, '#c9c4b9').rock(0.27, 0.32, 0.2, 0.12, '#aaa498').rock(0.2, 0.02, 0.16, 0.38, '#dcd8ce');
  if (r === 'metal') for (const [x, y, z] of [[-0.24, 0, 0], [0.24, 0, 0], [0, 0.21, 0]]) m.box(0.4, 0.19, 0.78, x, y, z, '#9fb0bd').box(0.28, 0.02, 0.62, x, y + 0.19, z, '#c6d3dc');
  if (r === 'pop') { m.ball(0.17, 0, 0.92, 0, '#e2b08a').cyl(0.14, 0.27, 0.55, 0, 0.2, 0, '#ffffff', { t: 1, n: 9 }).cyl(0.18, 0.12, 0.08, 0, 1.0, 0, '#5b3a24', { n: 9 }); }
  return m.build();
}

// ------------------------------------------------------------ Küçük resimler
let shot = null;
const pics = new Map();
export function thumb(key, color = '#2f6fd8') {
  const id = key + color;
  if (pics.has(id)) return pics.get(id);
  if (!shot) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(112, 112, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(-3, 5, 4);
    scene.add(sun, new THREE.HemisphereLight('#e3eefc', '#8a8468', 1.9));
    shot = { r, scene, cam, mat: entityMaterial(false) };
  }
  const g = geo(key).clone(), c = new THREE.Color(color);
  g.setAttribute('iTeam', new THREE.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b]), 3));
  g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1e6]), 4));
  const m = new THREE.InstancedMesh(g, shot.mat, 1);
  m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false;
  const box = g.boundingBox.clone(); if (key[0] === 'b') box.min.y = 0;
  const ctr = box.getCenter(new THREE.Vector3()), rad0 = box.getSize(new THREE.Vector3()).length() / 2;
  // Uzun mızrak ve namlular kadrajı büyütmesin
  const lim = key[0] !== 'u' ? 0 : /tank|siege/.test(key) ? 0.95 : /cavalry|raider/.test(key) ? 0.8 : 0.58, rad = lim ? Math.min(rad0, lim) : rad0;
  if (lim) ctr.set(0, Math.min(ctr.y, lim * 0.9), 0);
  const dir = key[0] === 'u' ? new THREE.Vector3(-0.75, 0.42, 1) : key[0] === 'r' ? new THREE.Vector3(-0.5, 0.5, 1) : new THREE.Vector3(-0.8, 0.8, 1.1);
  shot.cam.position.copy(ctr).addScaledVector(dir.normalize(), (rad * 0.92) / Math.sin((12 * Math.PI) / 180)); shot.cam.lookAt(ctr);
  shot.scene.add(m); shot.r.render(shot.scene, shot.cam); shot.scene.remove(m);
  const url = shot.r.domElement.toDataURL();
  g.dispose(); m.dispose(); pics.set(id, url);
  return url;
}
