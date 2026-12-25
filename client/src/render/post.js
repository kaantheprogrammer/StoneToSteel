// Görüntü işleme: kenar yumuşatma, temas gölgeleri (SSAO), parlama, film tonlaması ve köşe karartma.
import * as THREE from 'three';

const VS = 'varying vec2 vU; void main(){ vU = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }';
const pass = (fragmentShader, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines, depthTest: false, depthWrite: false });
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.ao = target(); this.ao2 = target(); this.b1 = target(); this.b1t = target(); this.b2 = target(); this.b2t = target();
    this.mAO = pass(/* glsl */`varying vec2 vU; uniform sampler2D tD; uniform mat4 uInv; uniform vec2 uPx; uniform float uK;
      vec3 at(vec2 u){ vec4 p = uInv*vec4(vec3(u, texture2D(tD,u).r)*2.0-1.0, 1.0); return p.xyz/p.w; }
      void main(){ vec3 P = at(vU), a = at(vU+vec2(uPx.x,0.0))-P, b = P-at(vU-vec2(uPx.x,0.0)), c = at(vU+vec2(0.0,uPx.y))-P, d = P-at(vU-vec2(0.0,uPx.y));
        vec3 N = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d)); float R = 0.5 + 0.012*(-P.z), R2 = R*R, scr = min(0.12, R*uK/-P.z), sum = 0.0;
        float ph = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))))*6.2831853;
        for (int i=0;i<NS;i++){ float t = (float(i)+0.5)/float(NS), g = ph + float(i)*2.3999632; vec2 o = vec2(cos(g)*uPx.x/uPx.y, sin(g))*scr*t; vec3 v = at(vU+o)-P; float vv = dot(v,v), vn = dot(v,N)-0.012*(-P.z)*0.12, f = max(R2-vv,0.0); sum += f*f*f*max(vn/(0.01+vv),0.0); }
        gl_FragColor = vec4(clamp(1.0 - sum*4.2/(R2*R2*R2*float(NS))*R, 0.0, 1.0), -P.z, 0.0, 1.0); }`, { tD: null, uInv: new THREE.Matrix4(), uPx: new THREE.Vector2(), uK: 1 }, { NS: 12 });
    this.mBlurAO = pass(`varying vec2 vU; uniform sampler2D tA; uniform vec2 uDir; void main(){ vec2 c = texture2D(tA,vU).rg; float s = c.r, w = 1.0; for (int i=-3;i<=3;i++){ if(i==0) continue; vec2 q = texture2D(tA, vU+uDir*float(i)).rg; float k = exp(-float(i*i)*0.12)*max(0.0,1.0-abs(q.g-c.g)*3.0); s += q.r*k; w += k; } gl_FragColor = vec4(s/w, c.g, 0.0, 1.0); }`, { tA: null, uDir: new THREE.Vector2() });
    this.mBright = pass('varying vec2 vU; uniform sampler2D tA; uniform vec2 uPx; void main(){ vec3 s = vec3(0.0); for(int i=0;i<4;i++){ vec3 c = min(texture2D(tA, vU+uPx*(vec2(i&1,i>>1)*2.0-1.0)).rgb, vec3(8.0)); float l = max(c.r,max(c.g,c.b)); s += c*max(0.0,l-1.15)/max(l,0.001); } gl_FragColor = vec4(s*0.25,1.0); }', { tA: null, uPx: new THREE.Vector2() });
    this.mBlur = pass('varying vec2 vU; uniform sampler2D tA; uniform vec2 uDir; void main(){ vec3 s = texture2D(tA,vU).rgb*0.227; s += (texture2D(tA,vU+uDir*1.385).rgb+texture2D(tA,vU-uDir*1.385).rgb)*0.316; s += (texture2D(tA,vU+uDir*3.231).rgb+texture2D(tA,vU-uDir*3.231).rgb)*0.0703; gl_FragColor = vec4(s,1.0); }', { tA: null, uDir: new THREE.Vector2() });
    this.mOut = pass(/* glsl */`varying vec2 vU; uniform sampler2D tC, tA, tB1, tB2; uniform float uAO, uBloom, uExp; uniform vec2 uPx;
      vec3 aces(vec3 v){ v = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*v; v = (v*(v+0.0245786)-0.000090537)/(v*(0.983729*v+0.4329510)+0.238081); return clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*v,0.0,1.0); }
      void main(){ vec3 c = texture2D(tC,vU).rgb;
        #ifdef SHARP
        { vec3 n = texture2D(tC,vU+vec2(uPx.x,0.0)).rgb+texture2D(tC,vU-vec2(uPx.x,0.0)).rgb+texture2D(tC,vU+vec2(0.0,uPx.y)).rgb+texture2D(tC,vU-vec2(0.0,uPx.y)).rgb; c = max(min(c, vec3(4.0)) + clamp(c-n*0.25,-0.25,0.25)*0.38, 0.0); }
        #endif
        if(uAO>0.0){ float a = texture2D(tA,vU).r; a = mix(1.0,a,uAO); c *= mix(vec3(a), vec3(1.0), clamp(1.0-a,0.0,1.0)*vec3(0.10,0.06,0.03)); }
        if(uBloom>0.0) c += (texture2D(tB1,vU).rgb*0.55 + texture2D(tB2,vU).rgb*0.45)*uBloom;
        vec2 q = vU-0.5; c *= 1.0-dot(q,q)*0.42; c = aces(c*uExp/0.6); float l = dot(c,vec3(0.2126,0.7152,0.0722)); c = mix(vec3(l),c,1.0);
        c = mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055, step(0.0031308,c)); c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0; gl_FragColor = vec4(c,1.0); }`, { tC: null, tA: null, tB1: null, tB2: null, uAO: 1, uBloom: 0.5, uExp: 1, uPx: new THREE.Vector2() });
  }
  /** q: {ao, bloom, samples} */
  setup(w, h, q) {
    this.q = q; w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); this.w = w; this.h = h;
    if (!this.main || this.main.samples !== q.samples || this.main.width !== w || this.main.height !== h) {
      this.main?.depthTexture?.dispose(); this.main?.dispose(); const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.samples, depthTexture: d });
    }
    const s = (t, k) => t.setSize(Math.max(4, Math.round(w / k)), Math.max(4, Math.round(h / k))); s(this.ao, 2); s(this.ao2, 2); s(this.b1, 4); s(this.b1t, 4); s(this.b2, 12); s(this.b2t, 12);
    if (this.mAO.defines.NS !== q.ao) { this.mAO.defines.NS = q.ao || 1; this.mAO.needsUpdate = true; } const sharp = !!q.samples; if (sharp !== 'SHARP' in this.mOut.defines) { if (sharp) this.mOut.defines.SHARP = 1; else delete this.mOut.defines.SHARP; this.mOut.needsUpdate = true; }
  }
  run(m, out, u) { for (const k in u) { const v = m.uniforms[k]; if (v.value?.isVector2 && Array.isArray(u[k])) v.value.set(...u[k]); else v.value = u[k]; } this.quad.material = m; this.r.setRenderTarget(out); this.r.render(this.scene, this.cam); }
  render(scene, cam, over, exposure) {
    const { r, q, main } = this; r.setRenderTarget(main); r.render(scene, cam);
    r.shadowMap.autoUpdate = false; const info = r.info.autoReset; r.info.autoReset = false;
    if (q.ao) {
      const a = [1 / this.ao.width, 1 / this.ao.height]; this.run(this.mAO, this.ao, { tD: main.depthTexture, uInv: cam.projectionMatrixInverse, uPx: a, uK: cam.projectionMatrix.elements[5] * 0.5 });
      this.run(this.mBlurAO, this.ao2, { tA: this.ao.texture, uDir: [a[0], 0] }); this.run(this.mBlurAO, this.ao, { tA: this.ao2.texture, uDir: [0, a[1]] });
    }
    if (q.bloom) {
      const p = (t) => [1 / t.width, 1 / t.height], b = p(this.b1), c = p(this.b2); this.run(this.mBright, this.b1, { tA: main.texture, uPx: [1 / this.w, 1 / this.h] });
      this.run(this.mBlur, this.b1t, { tA: this.b1.texture, uDir: [b[0], 0] }); this.run(this.mBlur, this.b1, { tA: this.b1t.texture, uDir: [0, b[1]] }); this.run(this.mBlur, this.b2t, { tA: this.b1.texture, uDir: [c[0], 0] }); this.run(this.mBlur, this.b2, { tA: this.b2t.texture, uDir: [0, c[1]] });
    }
    this.run(this.mOut, null, { tC: main.texture, tA: this.ao.texture, tB1: this.b1.texture, tB2: this.b2.texture, uAO: q.ao ? 0.9 : 0, uBloom: q.bloom ? 0.55 : 0, uExp: exposure, uPx: [1 / this.w, 1 / this.h] });
    if (over) { const ac = r.autoClear; r.autoClear = false; r.render(over, cam); r.autoClear = ac; }
    r.info.autoReset = info; r.shadowMap.autoUpdate = true;
  }
}
