// Fotoğraf dokuları (Poly Haven, CC0) ve kodla çizilen yaprak dokusu.
import * as THREE from 'three';
import { G } from './shader.js';

export const Z = 512, LAYERS = 26;

async function layers(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'), data = new Uint8Array(Z * Z * 4 * LAYERS); c.width = c.height = Z;
  const x = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < LAYERS; i++) { x.drawImage(img, 0, i * Z, Z, Z, 0, 0, Z, Z); data.set(x.getImageData(0, 0, Z, Z).data, i * Z * Z * 4); }
  const t = new THREE.DataArrayTexture(data, Z, Z, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export async function loadTextures(anisotropy = 4) {
  const [a, n] = await Promise.all([layers('/doku/renk.webp'), layers('/doku/kabartma.webp')]);
  a.anisotropy = n.anisotropy = anisotropy;
  G.uAlb.value = a; G.uNrm.value = n; G.uLeaf.value = leafAtlas(anisotropy);
}

/** Dört hücre: geniş yaprak, çam dalı, servi/çalı, çimen. Renk çarpan olarak kullanılır (0,5 = değişmez). */
function leafAtlas(anisotropy) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S * 2;
  const x = c.getContext('2d'); let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const tone = (k, warm = 0) => `rgb(${Math.min(255, 128 * k * (1 + warm))},${Math.min(255, 128 * k)},${Math.min(255, 128 * k * (1 - warm * 1.4))})`;
  const leaf = (px, py, l, w, a, k, warm) => {
    x.save(); x.translate(px, py); x.rotate(a);
    x.fillStyle = tone(k, warm); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, l * 0.45, 0, l); x.quadraticCurveTo(-w, l * 0.45, 0, 0); x.fill();
    x.fillStyle = tone(k * 1.22, warm); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, l * 0.45, 0, l); x.quadraticCurveTo(w * 0.15, l * 0.5, 0, 0); x.fill();
    x.restore();
  };
  // Geniş yapraklı küme: içten dışa, alttakiler koyu
  const twigs = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4 + r(), d = 50 + 130 * Math.sqrt((i + 0.5) / 15); return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a]; });
  for (const [tx, ty] of twigs) { x.strokeStyle = tone(0.42, 0.25); x.lineWidth = 5; x.beginPath(); x.moveTo(256, 256); x.quadraticCurveTo((256 + tx) / 2 + 14, (256 + ty) / 2 - 10, tx, ty); x.stroke(); }
  for (let i = 0; i < 400; i++) {
    const k = i / 400, [tx, ty, ta] = twigs[(r() * 15) | 0], a = r() * 6.283, d = Math.sqrt(r()) * 62, px = tx + Math.cos(a) * d, py = ty + Math.sin(a) * d;
    leaf(px, py, 30 + r() * 20, 11 + r() * 6, ta - Math.PI / 2 + (r() - 0.5) * 2.4, 0.5 + 0.56 * k + r() * 0.22, r() * 0.16 - 0.03);
  }
  // Köknar dalı: gövdeye bağlandığı yer üstte, ucu altta; iki yana öne eğik sürgünler ve iğneler
  x.lineCap = 'round'; x.strokeStyle = tone(0.55, 0.25); x.lineWidth = 8; x.beginPath(); x.moveTo(S + 256, 6); x.lineTo(S + 256, 470); x.stroke();
  for (let q = 0; q < 2; q++) for (let b = 0; b < 17; b++) for (const side of [-1, 1]) {
    const t0 = (b + q * 0.5) / 17, y = 8 + t0 * 450, L = (205 * (1 - t0 ** 1.4) + 26) * (0.74 + r() * 0.36), s = q ? 1.05 : 0.7, sx = S + 256, ex = sx + side * L, ey = Math.min(504, y + L * 0.46 + 12), n = 8 + L / 9;
    x.strokeStyle = tone(0.6, 0.2); x.lineWidth = 3; x.beginPath(); x.moveTo(sx, y); x.lineTo(ex, ey); x.stroke();
    for (let i = 0; i < n; i++) { const t = (i + r()) / n, px = sx + (ex - sx) * t, py = y + (ey - y) * t; for (const up of [-1, 1]) { x.strokeStyle = tone(s * (0.78 + r() * 0.5) * (0.85 + t * 0.3), 0.03); x.lineWidth = 2.2 + r() * 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + side * (6 + r() * 7), Math.min(508, py + up * (6 + r() * 7) + 5)); x.stroke(); } }
  }
  // Servi ve çalı: yukarı bakan sık sürgünler
  for (let i = 0; i < 1500; i++) {
    const k = i / 1500, u = (r() - 0.5) * 2, v = r() ** 1.25, w = 200 * (v < 0.28 ? Math.sqrt(0.12 + (v / 0.28) * 0.88) : (1 - (v - 0.28) / 0.72) ** 0.72) * (0.86 + r() * 0.2);
    leaf(256 + u * w, S + 480 - v * 440, 15 + r() * 12, 4 + r() * 3, Math.PI + u * 0.5 + (r() - 0.5) * 0.7, 0.45 + 0.6 * k + r() * 0.15, 0);
  }
  // Çimen: tabandan yelpaze
  for (let i = 0; i < 95; i++) {
    const px = S + 256 + (r() - 0.5) * 330, h = 150 + r() * 300 * (1 - Math.abs(px - S - 256) / 330), lean = (px - S - 256) * 0.35 + (r() - 0.5) * 110, k = 0.55 + r() * 0.65, w = 5 + r() * 5;
    const g = x.createLinearGradient(0, S * 2, 0, S * 2 - h); g.addColorStop(0, tone(k * 0.55)); g.addColorStop(1, tone(k * 1.2, 0.12)); x.fillStyle = g;
    x.beginPath(); x.moveTo(px - w, S * 2); x.quadraticCurveTo(px - w * 0.6 + lean * 0.3, S * 2 - h * 0.6, px + lean, S * 2 - h); x.quadraticCurveTo(px + w * 0.8 + lean * 0.3, S * 2 - h * 0.55, px + w, S * 2); x.fill();
  }
  // Saydam yerlerin rengi kenarda sızmasın
  const im = x.getImageData(0, 0, S * 2, S * 2), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) d[i] = d[i + 1] = d[i + 2] = 92;
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S * 2, S * 2);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}
