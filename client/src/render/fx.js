// Parçacıklar, mermiler, can çubukları ve seçim halkaları.
import * as THREE from 'three';
import { projectileSpeed } from '../../../shared/config.js';
import { Model } from './build.js';
import { Pool } from './pool.js';
import { G } from './shader.js';

const MAX = 4000, WHITE = new THREE.Color('#fff');
const KIND = {
  smoke: { c: '#d8d6d0', c2: '#ffffff', s: [0.35, 1.3], l: 3.2, v: [0.25, 0.75], g: 0.05, a: 0.35 },
  soot: { c: '#4e4c4b', c2: '#8d8b88', s: [0.45, 1.9], l: 4, v: [0.3, 0.9], g: 0.05, a: 0.5 },
  fire: { c: '#ffb545', c2: '#5b4a40', s: [0.4, 0.7], l: 1.1, v: [0.2, 1.1], g: 0.1, a: 0.75 },
  spark: { c: '#ffe08a', c2: '#ff7a26', s: [0.09, 0.03], l: 0.6, v: [1.1, 1.6], g: -3.5, a: 1 },
  dust: { c: '#cbb88f', c2: '#d8cba9', s: [0.4, 1.3], l: 1.1, v: [0.9, 0.5], g: 0, a: 0.5 },
  blast: { c: '#ffd070', c2: '#6b5a50', s: [0.6, 1.9], l: 0.75, v: [1.6, 1.0], g: 0, a: 0.85 },
  chip: { c: '#8d8174', c2: '#6b6057', s: [0.17, 0.13], l: 0.9, v: [2.4, 3.2], g: -8, a: 1 },
  hit: { c: '#fff3d0', c2: '#d0603a', s: [0.12, 0.05], l: 0.32, v: [1.7, 1.2], g: -4, a: 1 },
  gold: { c: '#ffe08a', c2: '#ffd45c', s: [0.2, 0.05], l: 1.6, v: [1.6, 2.6], g: -1.2, a: 1 },
};
const cols = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, [new THREE.Color(v.c), new THREE.Color(v.c2)]]));

export class Fx {
  constructor(scene, mat, depth) {
    this.scene = scene; this.i = 0; this.proj = []; this.t = 0;
    const g = new THREE.BufferGeometry(), at = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = { position: at('position', 3), vel: at('vel', 4), life: at('life', 4), c1: at('c1', 4), c2: at('c2', 3) };
    this.pmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uH: { value: 800 }, uFow: G.uFow, uMap: G.uMap },
      vertexShader: `attribute vec4 vel, life, c1; attribute vec3 c2; uniform float uTime, uH; varying vec4 vC; varying vec2 vXZ;
        void main(){ float a = (uTime - life.x)/life.y; vec3 p = position + vel.xyz*(uTime-life.x)*(1.0-0.35*a) + vec3(0.0, 0.5*vel.w*(uTime-life.x)*(uTime-life.x), 0.0);
          vXZ = p.xz; vC = vec4(mix(c1.rgb,c2,smoothstep(0.0,0.7,a)), c1.a*(1.0-a)*smoothstep(0.0,0.08,a+0.03));
          vec4 mv = viewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = mix(life.z,life.w,a)*uH/-mv.z;
          if (a<0.0||a>1.0||life.y<=0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `varying vec4 vC; varying vec2 vXZ; uniform sampler2D uFow; uniform float uMap;
        void main(){ float d = length(gl_PointCoord-0.5)*2.0; float k = 1.0-smoothstep(0.55,1.0,d); if(k<=0.01||texture2D(uFow,vXZ/uMap).r<0.4) discard; gl_FragColor = vec4(vC.rgb, vC.a*k);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.pmat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);

    const mk = (fn) => { const m = new Model(1); fn(m); return new Pool(scene, m.build(), mat, depth, { cap: 32 }); };
    this.pools = {
      arrow: mk((m) => m.box(0.025, 0.025, 0.5, 0, 0, 0, '#e8dcc0').cone(0.035, 0.1, 0, 0.012, 0.25, '#c3cad0', { r: [Math.PI / 2, 0, 0], n: 4 }).box(0.08, 0.02, 0.1, 0, 0, -0.22, '#f4efe2')),
      stone: mk((m) => m.rock(0.19, 0, 0, 0, '#a8a298')), ball: mk((m) => m.ball(0.12, 0, 0, 0, '#33383c', { d: 0 })),
      shell: mk((m) => m.box(0.08, 0.08, 0.34, 0, 0, 0, '#ffd070', { t: 2 })), bomb: mk((m) => m.ball(0.09, 0, 0, 0, '#33302f', { d: 0 })),
      bullet: mk((m) => m.box(0.03, 0.03, 0.75, 0, 0, 0, '#ffe9a0', { t: 2 })),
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
    this.bars.frustumCulled = false; this.bars.renderOrder = 10; this.nb = 0; scene.add(this.bars);

    // Seçim halkaları
    const rg = new THREE.RingGeometry(0.88, 1, 28).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }), 600);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3); this.rings.frustumCulled = false; this.rings.renderOrder = 3; this.nr = 0; scene.add(this.rings);
    this.pulses = [];
  }

  part(kind, x, y, z, n = 1, spread = 0.1, size = 1) {
    const k = KIND[kind], [c1, c2] = cols[kind], A = this.a;
    for (let q = 0; q < n; q++) {
      const i = this.i = (this.i + 1) % MAX, a = Math.random() * 6.28, r = Math.random();
      A.position.array.set([x + Math.cos(a) * spread * r, y, z + Math.sin(a) * spread * r], i * 3);
      A.vel.array.set([Math.cos(a) * k.v[0] * r, k.v[1] * (0.5 + Math.random() * 0.7), Math.sin(a) * k.v[0] * r, k.g], i * 4);
      A.life.array.set([this.t, k.l * (0.7 + Math.random() * 0.6), k.s[0] * size, k.s[1] * size], i * 4);
      A.c1.array.set([c1.r, c1.g, c1.b, k.a], i * 4); A.c2.array.set([c2.r, c2.g, c2.b], i * 3);
    }
    this.dirty = true;
  }
  emit(f, dt, x, y, z, scale = 1) { if (Math.random() < f.rate * dt * 4) this.part(f.kind, x, y, z, 1, 0.08, scale); }

  shoot(kind, a, b) { this.proj.push({ kind, a, b, t: 0, d: Math.max(0.05, Math.hypot(b[0] - a[0], b[2] - a[2]) / projectileSpeed(kind)) }); if (kind === 'ball' || kind === 'shell') this.part('smoke', ...a, 5, 0.15, 0.7); else if (kind === 'bullet') this.part('smoke', ...a, 1, 0.05, 0.35); }
  explode(x, y, z, s = 1) { this.part('blast', x, y + 0.2, z, 10 * s, 0.3 * s, s); this.part('chip', x, y + 0.1, z, 10 * s, 0.3 * s); this.part('dust', x, y, z, 6 * s, 0.6 * s, s); }
  pulse(x, y, z, color, r = 0.8) { this.pulses.push({ x, y, z, color: new THREE.Color(color), r, t: 0 }); }

  begin() { this.nb = this.nr = 0; }
  addBar(x, y, z, hp, w, c) { if (this.nb >= 1600) return; const i = this.nb++; this.bar.array.set([x, y, z, hp], i * 4); this.barS.array.set([w, c.r, c.g, c.b], i * 4); }
  addRing(x, y, z, r, c) { if (this.nr >= 600) return; const i = this.nr++; M.makeScale(r, 1, r).setPosition(x, y + 0.07, z); this.rings.setMatrixAt(i, M); this.rings.setColorAt(i, c); }

  update(dt, time, heightPx) {
    this.t = time; this.pmat.uniforms.uH.value = heightPx;
    if (this.dirty) { for (const k in this.a) this.a[k].needsUpdate = true; this.dirty = false; }
    for (const k in this.pools) this.pools[k].begin();
    this.proj = this.proj.filter((p) => {
      p.t += dt;
      const k = p.t / p.d;
      if (k >= 1) { const [x, y, z] = p.b; if (p.kind === 'shell' || p.kind === 'bomb') this.explode(x, y, z, p.kind === 'shell' ? 1.1 : 0.8); else if (p.kind === 'stone' || p.kind === 'ball') { this.part('dust', x, y, z, 6, 0.3); this.part('chip', x, y, z, 7, 0.2); } else this.part('hit', x, y, z, 2, 0.05); return false; }
      const arc = { arrow: 0.12, stone: 0.38, bomb: 0.35, ball: 0.07, shell: 0.05, bullet: 0 }[p.kind], L = Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]);
      P1.set(p.a[0] + (p.b[0] - p.a[0]) * k, p.a[1] + (p.b[1] - p.a[1]) * k + 4 * arc * L * k * (1 - k), p.a[2] + (p.b[2] - p.a[2]) * k);
      const k2 = Math.min(1, k + 0.03); P2.set(p.a[0] + (p.b[0] - p.a[0]) * k2, p.a[1] + (p.b[1] - p.a[1]) * k2 + 4 * arc * L * k2 * (1 - k2), p.a[2] + (p.b[2] - p.a[2]) * k2);
      M.lookAt(P2, P1, UP); M.setPosition(P1); this.pools[p.kind].pushM(M, WHITE);
      if (p.kind === 'shell' && Math.random() < 0.5) this.part('smoke', P1.x, P1.y, P1.z, 1, 0.02, 0.4);
      return true;
    });
    for (const k in this.pools) this.pools[k].end();
    this.pulses = this.pulses.filter((p) => { p.t += dt; const k = p.t / 0.5; if (k >= 1) return false; this.addRing(p.x, p.y, p.z, p.r * (1.2 - k * 0.9), p.color); return true; });
    this.bars.geometry.instanceCount = this.nb; this.bars.visible = this.nb > 0; this.bar.needsUpdate = this.barS.needsUpdate = true;
    this.rings.count = this.nr; this.rings.visible = this.nr > 0; this.rings.instanceMatrix.needsUpdate = this.rings.instanceColor.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.points, this.bars, this.rings); this.points.geometry.dispose(); this.pmat.dispose(); this.bars.geometry.dispose(); this.bars.material.dispose(); this.rings.geometry.dispose(); this.rings.material.dispose(); this.rings.dispose(); for (const k in this.pools) this.pools[k].dispose(); }
}
const M = new THREE.Matrix4(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
