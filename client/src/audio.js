// Bütün sesler anlık üretilir, dosya yok.
let ctx = null, out = null, noise = null;
let muted = localStorage.getItem('ses') === '0';
const last = {};

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5;
  const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; localStorage.setItem('ses', muted ? '0' : '1'); if (out) out.gain.value = muted ? 0 : 0.5; return muted; }

function tone(f0, f1, len, vol, type = 'sine', at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(f, q, len, vol, type = 'bandpass', at = 0, f1 = f) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
const S = {
  click: (v) => tone(620, 480, 0.06, 0.12 * v, 'triangle'),
  no: (v) => { tone(190, 150, 0.14, 0.2 * v, 'square'); },
  place: (v) => { hiss(300, 1, 0.16, 0.6 * v, 'lowpass'); tone(150, 80, 0.14, 0.35 * v); },
  built: (v) => { for (let i = 0; i < 3; i++) { hiss(2400, 5, 0.05, 0.35 * v, 'bandpass', i * 0.11); tone(500 + i * 90, 400, 0.08, 0.12 * v, 'triangle', i * 0.11); } },
  coin: (v) => { tone(990, 990, 0.08, 0.16 * v, 'triangle'); tone(1480, 1480, 0.22, 0.16 * v, 'triangle', 0.07); },
  clash: (v) => { const f = 1700 + Math.random() * 1600; tone(f, f * 0.96, 0.13, 0.09 * v, 'triangle'); hiss(3800, 3, 0.07, 0.22 * v); },
  thud: (v) => { hiss(420, 1, 0.1, 0.4 * v, 'lowpass'); tone(170, 90, 0.08, 0.2 * v); },
  arrow: (v) => hiss(2600, 2, 0.16, 0.16 * v, 'bandpass', 0, 1100),
  bullet: (v) => { hiss(1500, 0.6, 0.13, 0.42 * v, 'lowpass', 0, 280); },
  fling: (v) => { hiss(300, 1.2, 0.3, 0.5 * v, 'bandpass', 0, 900); tone(120, 70, 0.16, 0.35 * v); hiss(420, 1, 0.12, 0.4 * v, 'lowpass', 0.05); },
  rocket: (v) => { hiss(500, 0.6, 0.9, 0.55 * v, 'bandpass', 0, 2600); hiss(160, 0.7, 0.7, 0.5 * v, 'lowpass', 0, 90); },
  horn: (v) => { for (const [f, t, l] of [[196, 0, 0.45], [294, 0.4, 0.9]]) { tone(f, f, l, 0.2 * v, 'sawtooth', t); tone(f * 1.5, f * 1.5, l, 0.07 * v, 'sawtooth', t); tone(f / 2, f / 2, l, 0.16 * v, 'triangle', t); } },
  boom: (v) => { hiss(700, 0.5, 0.55, 0.85 * v, 'lowpass', 0, 70); tone(95, 34, 0.5, 0.65 * v); },
  fall: (v) => { hiss(500, 0.5, 0.95, 0.9 * v, 'lowpass', 0, 60); tone(80, 28, 0.8, 0.5 * v); for (let i = 0; i < 5; i++) hiss(900, 2, 0.08, 0.35 * v, 'bandpass', 0.1 + Math.random() * 0.5); },
  alarm: (v) => { for (let i = 0; i < 2; i++) { tone(233, 236, 0.34, 0.2 * v, 'sawtooth', i * 0.42); tone(349, 352, 0.34, 0.1 * v, 'sawtooth', i * 0.42); } },
  ach: (v) => [523, 659, 784].forEach((f, i) => tone(f, f, 0.26, 0.17 * v, 'triangle', i * 0.09)),
  age: (v) => { [[262, 0], [330, 0.16], [392, 0.32], [523, 0.5], [392, 0.5], [659, 0.5]].forEach(([f, t]) => { tone(f, f, t >= 0.5 ? 1.5 : 0.24, 0.16 * v, 'sawtooth', t); tone(f / 2, f / 2, t >= 0.5 ? 1.5 : 0.24, 0.14 * v, 'triangle', t); }); hiss(5200, 0.7, 1.3, 0.16 * v, 'highpass', 0.5); },
  win: (v) => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 4 ? 1.7 : 0.3, 0.2 * v, 'sawtooth', i * 0.17)),
  lose: (v) => [392, 349, 311, 262].forEach((f, i) => tone(f, f * 0.98, 0.65, 0.18 * v, 'triangle', i * 0.34)),
  chat: (v) => tone(880, 880, 0.09, 0.09 * v, 'sine'),
};
const GAP = { clash: 70, thud: 80, arrow: 60, bullet: 55, boom: 110, rocket: 90, fling: 120, fall: 160, built: 200 };

export function play(name, vol = 1) {
  if (!ctx || muted || vol < 0.03 || !S[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < (GAP[name] || 40)) return;
  last[name] = now;
  S[name](vol);
}
