// Parçacıklar, mermiler, can çubukları ve seçim halkaları.
import * as THREE from 'three';
import { projectileSpeed } from '../../../shared/config.js';
import { Model } from './build.js';
import { Pool } from './pool.js';
import { G, NOISE } from './shader.js';

const MAX = 5000, WHITE = new THREE.Color('#fff');
// c/c2: başlangıç ve bitiş rengi, b: ışıma çarpanı, s: boy, l: ömür, v: [yatay, dikey] hız, g: ivme, a: örtücülük, add: ışık gibi toplanma (0-1), hard: keskin tane
const KIND = {
  smoke: { c: '#a9a6a0', c2: '#cfcdc8', s: [0.22, 1.25], l: 3.4, v: [0.22, 0.75], g: 0.05, a: 0.34 },
  soot: { c: '#242220', c2: '#6d6966', s: [0.34, 1.9], l: 4.2, v: [0.3, 0.95], g: 0.05, a: 0.62 },
  fire: { c: '#ffb04a', c2: '#c8320c', b: 3.2, s: [0.34, 0.12], l: 0.75, v: [0.16, 0.85], g: 0.5, a: 0.85, add: 0.85 },
  spark: { c: '#ffd27a', c2: '#ff5a14', b: 4, s: [0.05, 0.02], l: 0.6, v: [1.1, 1.6], g: -3.5, a: 1, add: 1, hard: 1 },
  dust: { c: '#8f7b5c', c2: '#b5a688', s: [0.3, 1.25], l: 1.3, v: [0.9, 0.42], g: 0, a: 0.42 },
  blast: { c: '#ffc268', c2: '#a8300a', b: 3.4, s: [0.45, 1.5], l: 0.5, v: [1.7, 1.2], g: 0, a: 0.95, add: 0.6 },
  flash: { c: '#ffe2ac', c2: '#ff9a3c', b: 5, s: [1.0, 2.2], l: 0.12, v: [0, 0], g: 0, a: 0.9, add: 1 },
  chip: { c: '#6f665b', c2: '#544c44', s: [0.13, 0.1], l: 1.0, v: [2.4, 3.4], g: -8, a: 1, hard: 1 },
  ember: { c: '#ffc070', c2: '#d83a0a', b: 4, s: [0.06, 0.02], l: 1.5, v: [2.0, 3.0], g: -2.5, a: 1, add: 1, hard: 1 },
  hit: { c: '#ffe2b0', c2: '#b0361a', b: 1.6, s: [0.09, 0.04], l: 0.3, v: [1.7, 1.2], g: -4, a: 1, hard: 1 },
  gold: { c: '#ffe08a', c2: '#ffc23c', b: 2.4, s: [0.11, 0.03], l: 1.6, v: [1.6, 2.6], g: -1.2, a: 1, add: 0.6, hard: 1 },
  water: { c: '#cfe4ea', c2: '#e6f1f3', s: [0.05, 0.09], l: 0.6, v: [0.34, 0.75], g: -3.2, a: 0.5, hard: 1 },
  trail: { c: '#d6d2ca', c2: '#b7b3ab', s: [0.16, 0.85], l: 2.6, v: [0.1, 0.12], g: 0.03, a: 0.5 },
  jet: { c: '#ffe6b0', c2: '#ff6a14', b: 5, s: [0.3, 0.08], l: 0.11, v: [0.05, 0.05], g: 0, a: 1, add: 1 },
};
const cols = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, [new THREE.Color(v.c).multiplyScalar(v.b || 1), new THREE.Color(v.c2).multiplyScalar(v.b || 1)]]));
const ARC = { arrow: 0.12, stone: 0.38, boulder: 0.5, mortar: 0.62, bomb: 0.35, ball: 0.07, shell: 0.06, bullet: 0, rocket: 0.24, missile: 0.55 };
const IMPACT = { // patlama boyu
  shell: 1.15, bomb: 0.75, mortar: 1.45, rocket: 0.85, missile: 2.5 };

export class Fx {
  constructor(scene, mat, depth) {
    this.scene = scene; this.over = new THREE.Scene(); this.i = 0; this.proj = []; this.t = 0; this.glow = 0; this.onBoom = () => {};
    const g = new THREE.BufferGeometry(), at = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = { position: at('position', 3), vel: at('vel', 4), life: at('life', 4), c1: at('c1', 4), c2: at('c2', 4) };
    this.pmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: G.uTime, uH: { value: 800 }, uFow: G.uFow, uMap: G.uMap },
      vertexShader: `attribute vec4 vel, life, c1, c2; uniform float uTime, uH; varying vec4 vC; varying vec2 vXZ; varying vec4 vS;
        void main(){ float t = uTime - life.x, a = t/life.y; vec3 p = position + vel.xyz*t*(1.0-0.35*a) + vec3(0.0, 0.5*vel.w*t*t, 0.0);
          float sd = fract(sin(life.x*91.7+position.x*37.1+vel.x*71.3)*4375.5), kind = floor(c2.w); vXZ = p.xz; vS = vec4(sd*60.0 + a*0.6, sd*6.28 + a*1.2*(sd-0.5), a, kind);
          vC = vec4(mix(c1.rgb,c2.rgb,smoothstep(0.0,0.7,a)), c1.a*(1.0-a)*smoothstep(0.0,0.08,a+0.03));
          vec4 mv = viewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = min(700.0, mix(life.z,life.w,sqrt(max(a,0.0)))*uH/-mv.z);
          if (a<0.0||a>1.0||life.y<=0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec4 vC, vS; varying vec2 vXZ; uniform sampler2D uFow; uniform float uMap;
        ${NOISE}
        void main(){ vec2 q = gl_PointCoord-0.5; float d = length(q)*2.0; if (d>1.0) discard; float fog = texture2D(uFow,vXZ/uMap).r; if (fog<0.4) discard;
          float hard = step(1.5, mod(vS.w,4.0)), add = floor(vS.w/4.0)/10.0, k; vec3 c = vC.rgb;
          if (hard>0.5) k = 1.0-smoothstep(0.55,0.95,d);
          else { float s = sin(vS.y), o = cos(vS.y); vec2 r = mat2(o,-s,s,o)*q; float n = vnoise(r*4.5+vS.x)*0.55 + vnoise(r*10.0-vS.x*1.7)*0.3 + vnoise(r*21.0+vS.x)*0.15;
            k = smoothstep(0.08, 0.62, (1.0-d) + (n-0.55)*0.95)*smoothstep(1.0,0.75,d); k *= mix(1.0, pow(1.0-d, 1.6)*(0.7+n*0.9), smoothstep(0.7, 1.0, add)); c *= mix(0.62 + 0.62*n + (-q.y - q.x)*0.55, 1.0, add); }
          float al = vC.a*k; if (al<0.004) discard; gl_FragColor = vec4(c*al, al*(1.0-add)); }`,
    });
    this.points = new THREE.Points(g, this.pmat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.lamp = new THREE.PointLight('#ffb060', 0, 16, 1.8); scene.add(this.points, this.lamp);

    const mk = (fn) => { const m = new Model(1); fn(m); return new Pool(scene, m.build(), mat, depth, { cap: 32 }); }, R = [Math.PI / 2, 0, 0];
    this.pools = {
      arrow: mk((m) => m.cyl(0.008, 0.008, 0.5, 0, 0, -0.25, '#d6c79e|wood', { r: R, n: 5 }).cone(0.02, 0.07, 0, 0, 0.25, '#a9b0b5|metal', { r: R, n: 4 }).box(0.05, 0.004, 0.09, 0, 0, -0.2, '#eee6d4|cloth').box(0.004, 0.05, 0.09, 0, -0.025, -0.2, '#eee6d4|cloth')),
      stone: mk((m) => m.rock(0.14, 0, 0, 0, '#99948a')), boulder: mk((m) => m.rock(0.24, 0, 0, 0, '#8f897f')), ball: mk((m) => m.ball(0.1, 0, 0, 0, '#26282a|metal')), mortar: mk((m) => m.ball(0.15, 0, 0, 0, '#26282a|metal').ball(0.04, 0, 0, -0.15, '#ff9a3c', { t: 2, e: 5 })),
      shell: mk((m) => m.lathe([[0.035, 0], [0.035, 0.14], [0.02, 0.22], [0, 0.26]], 0, 0, 0, '#ffc060', { r: R, t: 2, e: 4 })), bomb: mk((m) => m.ball(0.07, 0, 0, 0, '#26282a|metal').ball(0.025, 0, 0.07, 0, '#ff9a3c', { t: 2, e: 5 })),
      bullet: mk((m) => m.box(0.014, 0.014, 0.6, 0, 0, 0, '#ffd890', { t: 2, e: 3.5, b: 0 })),
      rocket: mk((m) => m.cyl(0.04, 0.04, 0.4, 0, 0, -0.2, '#a5452f|leather', { r: R }).cone(0.05, 0.14, 0, 0, 0.2, '#c08440|metal', { r: R }).cyl(0.007, 0.007, 0.5, 0, -0.05, -0.62, '#d6c79e|wood', { r: R, n: 4 })),
      missile: mk((m) => { m.lathe([[0.05, 0], [0.08, 0.04], [0.08, 0.85], [0.06, 1.0], [0.025, 1.14], [0, 1.2]], 0, 0, -0.6, '#cfd2cc|paint', { r: R }).cyl(0.083, 0.083, 0.04, 0, 0, 0.2, '#b0372a|paint', { r: R }); for (const f of [0, 1]) m.box(f ? 0.012 : 0.3, f ? 0.3 : 0.012, 0.2, 0, f ? -0.15 : 0, -0.5, '#4c5241|paint', { b: 0 }); }),
    };

    // Can çubukları: her zaman kameraya bakan dörtgenler
    const q = new THREE.InstancedBufferGeometry(); q.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    this.bar = new THREE.InstancedBufferAttribute(new Float32Array(1600 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.barS = new THREE.InstancedBufferAttribute(new Float32Array(1600 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('iP', this.bar); q.setAttribute('iS', this.barS);
    this.bars = new THREE.Mesh(q, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'attribute vec4 iP, iS; varying vec2 vU; varying float vH; varying vec3 vC; varying float vW; void main(){ vU = position.xy+0.5; vH = iP.w; vC = iS.yzw; vW = iS.x; vec4 mv = viewMatrix*vec4(iP.xyz,1.0); mv.xy += position.xy*vec2(iS.x,0.15); gl_Position = projectionMatrix*mv; }',
      fragmentShader: `varying vec2 vU; varying float vH; varying vec3 vC; varying float vW; void main(){ float bx = 0.03/vW; bool e = vU.x<bx||vU.x>1.0-bx||vU.y<0.2||vU.y>0.8; vec3 c = vU.x<vH ? vC : vec3(0.03,0.05,0.1); gl_FragColor = vec4(e?vec3(0.02,0.04,0.09):c, e?0.8:0.95);
        #include <colorspace_fragment>
      }`,
    }));
    this.bars.frustumCulled = false; this.bars.renderOrder = 10; this.nb = 0; this.over.add(this.bars);

    // Seçim halkaları
    const rg = new THREE.RingGeometry(0.88, 1, 28).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }), 600);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3); this.rings.frustumCulled = false; this.rings.renderOrder = 3; this.nr = 0; scene.add(this.rings);
    this.pulses = [];
  }

  part(kind, x, y, z, n = 1, spread = 0.1, size = 1) {
    const k = KIND[kind], [c1, c2] = cols[kind], A = this.a, code = (k.hard ? 2 : 0) + 4 * Math.round((k.add || 0) * 10);
    for (let q = 0; q < n; q++) {
      const i = this.i = (this.i + 1) % MAX, a = Math.random() * 6.28, r = Math.random();
      A.position.array.set([x + Math.cos(a) * spread * r, y, z + Math.sin(a) * spread * r], i * 3);
      A.vel.array.set([Math.cos(a) * k.v[0] * r, k.v[1] * (0.5 + Math.random() * 0.7), Math.sin(a) * k.v[0] * r, k.g], i * 4);
      A.life.array.set([this.t, k.l * (0.7 + Math.random() * 0.6), k.s[0] * size, k.s[1] * size], i * 4);
      A.c1.array.set([c1.r, c1.g, c1.b, k.a], i * 4); A.c2.array.set([c2.r, c2.g, c2.b, code], i * 4);
    }
    this.dirty = true;
  }
  emit(f, dt, x, y, z, scale = 1) { if (Math.random() < f.rate * dt * (f.kind === 'fire' ? 9 : 4)) this.part(f.kind, x, y, z, 1, 0.08, scale); }

  /** a: namlu, b: hedef */
  shoot(kind, a, b) {
    this.proj.push({ kind, a, b, t: 0, d: Math.max(0.05, Math.hypot(b[0] - a[0], b[2] - a[2]) / projectileSpeed(kind)), s: 0 });
    if (kind === 'ball' || kind === 'shell' || kind === 'mortar') { this.part('flash', ...a, 1, 0, 1); this.part('blast', ...a, 3, 0.1, 0.4); this.part('smoke', ...a, 9, 0.25, 0.85); this.light(a[0], a[1], a[2], 14); }
    else if (kind === 'missile') { this.part('smoke', ...a, 12, 0.5, 1.1); this.part('fire', ...a, 6, 0.2, 1.1); this.light(a[0], a[1], a[2], 24); }
    else if (kind === 'rocket') { this.part('smoke', ...a, 3, 0.2, 0.6); this.part('spark', ...a, 5, 0.1); }
    else if (kind === 'bullet') { this.part('flash', ...a, 1, 0, 0.28); this.part('smoke', ...a, 1, 0.05, 0.35); }
  }
  light(x, y, z, power) { if (power < this.lamp.intensity) return; this.lamp.position.set(x, y + 1.2, z); this.lamp.intensity = power; }
  explode(x, y, z, s = 1) {
    this.part('flash', x, y + 0.3, z, 1, 0, 1.3 * s); this.part('blast', x, y + 0.2, z, Math.round(9 * s), 0.35 * s, s); this.part('soot', x, y + 0.3, z, Math.round(6 * s), 0.45 * s, 0.9 * s); this.part('ember', x, y + 0.2, z, Math.round(10 * s), 0.2 * s, 1); this.part('chip', x, y + 0.1, z, Math.round(9 * s), 0.3 * s); this.part('dust', x, y, z, Math.round(6 * s), 0.7 * s, s);
    this.light(x, y, z, 26 * s);
  }
  pulse(x, y, z, color, r = 0.8) { this.pulses.push({ x, y, z, color: new THREE.Color(color), r, t: 0 }); }

  begin() { this.nb = this.nr = 0; }
  addBar(x, y, z, hp, w, c) { if (this.nb >= 1600) return; const i = this.nb++; this.bar.array.set([x, y, z, hp], i * 4); this.barS.array.set([w, c.r, c.g, c.b], i * 4); }
  addRing(x, y, z, r, c) { if (this.nr >= 600) return; const i = this.nr++; M.makeScale(r, 1, r).setPosition(x, y + 0.07, z); this.rings.setMatrixAt(i, M); this.rings.setColorAt(i, c); }

  update(dt, time, heightPx) {
    this.t = time; this.pmat.uniforms.uH.value = heightPx;
    if (this.dirty) { for (const k in this.a) this.a[k].needsUpdate = true; this.dirty = false; }
    this.lamp.intensity *= Math.exp(-dt * 9); if (this.lamp.intensity < 0.05) this.lamp.intensity = 0;
    for (const k in this.pools) this.pools[k].begin();
    const pt = (p, k, L, o) => { const h = p.kind === 'missile' ? Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 0.8 : 4 * k * (1 - k); return o.set(p.a[0] + (p.b[0] - p.a[0]) * k, p.a[1] + (p.b[1] - p.a[1]) * k + ARC[p.kind] * L * h, p.a[2] + (p.b[2] - p.a[2]) * k); };
    this.proj = this.proj.filter((p) => {
      p.t += dt;
      const k = p.t / p.d, L = Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]);
      if (k >= 1) {
        const [x, y, z] = p.b, s = IMPACT[p.kind]; if (s) { this.explode(x, y, z, s); this.onBoom(p.kind, x, z, s); }
        else if (p.kind === 'stone' || p.kind === 'ball' || p.kind === 'boulder') { const w = p.kind === 'boulder' ? 1.7 : 1; this.part('dust', x, y, z, 7 * w, 0.35 * w, w); this.part('chip', x, y, z, 9 * w, 0.2); if (w > 1) this.onBoom(p.kind, x, z, 1); } else this.part('hit', x, y, z, 2, 0.05);
        return false;
      }
      pt(p, k, L, P1); pt(p, Math.min(1, k + 0.03), L, P2); M.lookAt(P2, P1, UP); if (p.kind === 'stone' || p.kind === 'boulder') M.makeRotationFromEuler(E1.set(p.t * 5, p.t * 3, 0)); M.setPosition(P1); this.pools[p.kind].pushM(M, WHITE);
      // İz: kat edilen yola göre eşit aralıklı duman
      const gap = { missile: 0.32, rocket: 0.38, mortar: 0.5, shell: 0.6, bomb: 0.6 }[p.kind];
      if (gap) { p.s += (dt / p.d) * L; let n = 0; while (p.s > gap && n++ < 12) { p.s -= gap; pt(p, Math.max(0, k - p.s / L), L, P2); this.part('trail', P2.x, P2.y, P2.z, 1, 0.03, p.kind === 'missile' ? 1.25 : p.kind === 'rocket' ? 0.75 : 0.45); } if (p.kind === 'missile' || p.kind === 'rocket') { const back = p.kind === 'missile' ? 0.72 : 0.3, st = (dt / p.d) * L, m = Math.min(5, Math.ceil(st / 0.09)); for (let i = 0; i < m; i++) { pt(p, Math.max(0, k - (back + (st * i) / m) / L), L, P2); this.part('jet', P2.x, P2.y, P2.z, 1, 0.02, p.kind === 'missile' ? 1.5 : 0.8); } } }
      return true;
    });
    for (const k in this.pools) this.pools[k].end();
    this.pulses = this.pulses.filter((p) => { p.t += dt; const k = p.t / 0.5; if (k >= 1) return false; this.addRing(p.x, p.y, p.z, p.r * (1.2 - k * 0.9), p.color); return true; });
    this.bars.geometry.instanceCount = this.nb; this.bars.visible = this.nb > 0; this.bar.needsUpdate = this.barS.needsUpdate = true;
    this.rings.count = this.nr; this.rings.visible = this.nr > 0; this.rings.instanceMatrix.needsUpdate = this.rings.instanceColor.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.points, this.lamp, this.rings); this.over.clear(); this.lamp.dispose(); this.points.geometry.dispose(); this.pmat.dispose(); this.bars.geometry.dispose(); this.bars.material.dispose(); this.rings.geometry.dispose(); this.rings.material.dispose(); this.rings.dispose(); for (const k in this.pools) this.pools[k].dispose(); }
}
const E1 = new THREE.Euler(), M = new THREE.Matrix4(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
