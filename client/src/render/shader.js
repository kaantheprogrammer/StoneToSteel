// Ortak gölgelendirici parçaları: doku katmanları, kabartma, savaş sisi, takım rengi,
// köşe gölgelendiricisinde parça animasyonu ve inşaat kırpması.
import * as THREE from 'three';

const px = (v) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; };
const px3 = (v) => { const t = new THREE.DataArrayTexture(new Uint8Array(v), 1, 1, 1); t.needsUpdate = true; return t; };

export const MIST = new THREE.Color('#8fa3b0');
export const G = {
  uFow: { value: px([255, 255, 0, 255]) }, uMap: { value: 1 }, uTime: { value: 0 }, uMist: { value: MIST }, uTerr: { value: px([0, 0, 0, 0]) }, uDirt: { value: px([0, 0, 0, 0]) }, uGrid: { value: 0 },
  uAlb: { value: px3([128, 128, 128, 255]) }, uNrm: { value: px3([128, 128, 255, 255]) }, uLeaf: { value: px([128, 128, 128, 255]) },
};

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;

const COMMON_FRAG = /* glsl */`
uniform sampler2D uFow, uLeaf; uniform float uMap, uTime; uniform vec3 uMist;
uniform mediump sampler2DArray uAlb, uNrm;
varying vec3 vWPos;
float gAO = 1.0;
${NOISE}
vec3 applyFow(vec3 c){
  vec4 fw = texture2D(uFow, vWPos.xz / uMap);
  vec2 q = vWPos.xz*0.11 + uTime*0.02;
  float cloud = vnoise(q)*0.5 + vnoise(q*2.3 - uTime*0.03)*0.3 + vnoise(q*5.1 + uTime*0.02)*0.2;
  vec3 mist = uMist * (0.62 + 0.62*cloud);
  float grey = dot(c, vec3(0.3,0.59,0.11));
  vec3 dim = mix(vec3(grey), c, 0.5) * vec3(0.40,0.45,0.55);
  return mix(mist, mix(dim, c, fw.r), smoothstep(0.12, 0.88, fw.g + (cloud-0.5)*0.5*step(0.02,fw.g)*step(fw.g,0.98)));
}
// Doku türevlerinden teğet uzayı kurup kabartmayı uygular
vec3 bump(vec3 N, vec3 eye, vec2 uv, vec2 nxy){
  vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 a = cross(q1, N), b = cross(N, q0), T = a*s0.x + b*s1.x, B = a*s0.y + b*s1.y;
  float d = max(dot(T,T), dot(B,B)), k = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(T*(nxy.x*k) + B*(nxy.y*k) + N*sqrt(max(0.05, 1.0 - dot(nxy,nxy))));
}
`;

// aPart.x tam kısmı: 1/2 bacak, 3 silah kolu, 4 dönen teker, 5 ileri/geri kayma (aPart.y = miktar), 6 sürekli dönen,
// 7/8 baldır (ondalık kısım = kalça-diz uzaklığı), 9 boştaki kol
const ANIM = /* glsl */`
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, p.y*c - p.z*s, p.y*s + p.z*c); }
void animate(inout vec3 p, inout vec3 n){
  float pt = floor(aPart.x + 0.001), ph = iAnim.x, w = iAnim.y;
  if (pt == 5.0) p.z += iAnim.z * aPart.y;
  else if (pt > 0.5) {
    vec3 c = aPart.yzw; float a = 0.0;
    if (pt == 1.0) a = sin(ph)*0.62*w;
    else if (pt == 2.0) a = -sin(ph)*0.62*w;
    else if (pt == 3.0) a = iAnim.z*1.7 + sin(ph)*0.22*w;
    else if (pt == 4.0) a = ph;
    else if (pt == 6.0) a = ph*0.35;
    else if (pt == 9.0) a = -sin(ph)*0.5*w;
    else { float s = pt == 7.0 ? 1.0 : -1.0, k = (max(0.0, -cos(ph)*s)*0.95 + 0.08)*w; vec3 kn = c - vec3(0.0, fract(aPart.x + 0.0001), 0.0);
      p = rotX(p - kn, k) + kn; n = rotX(n, k); a = sin(ph)*0.62*w*s; }
    p = rotX(p - c, a) + c; n = rotX(n, a);
  }
  p.y += abs(sin(ph)) * 0.035 * w;
}
`;
const SURF_VERT = /* glsl */`
attribute vec4 aMat; attribute vec4 aPart;
varying vec2 vTuv; varying vec4 vMat;
`;
const LEAF_CUT = /* glsl */`
  vec4 lf = vec4(0.0);
  if (vMat.x < -0.5) { lf = texture2D(uLeaf, vTuv); vec2 dx = dFdx(vTuv*1024.0), dy = dFdy(vTuv*1024.0); float mip = max(0.0, 0.5*log2(max(dot(dx,dx), dot(dy,dy)))); if (lf.a*(1.0 + mip*0.28) < 0.5) discard; }
`;

function patch(mat, { entity = false, sway = false, depth = false, fow = true, surf = true, normal = '', frag = '', fragPars = '', vert = '', vertPars = '', key = '' }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime;\n${surf ? SURF_VERT : ''}${entity ? `attribute vec3 iTeam; attribute vec4 iAnim; varying vec3 vTeamCol; varying float vClip;\n${ANIM}` : ''}${vertPars}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${entity ? '{ vec3 pp = position; animate(pp, objectNormal); }' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${entity ? '{ vec3 nn = vec3(0.0); animate(transformed, nn); }' : ''}${sway ? `
        #ifdef USE_INSTANCING
        { float ph = instanceMatrix[3].x*0.7 + instanceMatrix[3].z*0.5, h = max(0.0, position.y - 0.05), g = vMat0(); transformed.x += (sin(uTime*1.3+ph)*0.6 + sin(uTime*2.9+ph*1.7+position.y*2.0)*0.4)*0.03*h*g; transformed.z += sin(uTime*1.1+ph*1.3)*0.018*h*g; }
        #endif` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWPos = (modelMatrix * wp).xyz; }
        ${surf ? 'vTuv = uv; vMat = aMat;' : ''}${entity ? 'vTeamCol = iTeam; vClip = iAnim.w;' : ''}${vert}`);
    if (sway) sh.vertexShader = sh.vertexShader.replace('void main() {', 'float vMat0(){ return aMat.x < -0.5 ? 1.0 : 0.35; }\nvoid main() {');
    const clip = entity ? 'if (vWPos.y > vClip) discard;' : '';
    if (depth) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; varying vec2 vTuv; varying vec4 vMat; uniform sampler2D uLeaf; ${entity ? 'varying float vClip;' : ''}`)
        .replace('#include <map_fragment>', `${clip}${LEAF_CUT}\n#include <map_fragment>`);
      return;
    }
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON_FRAG}\n${fragPars}\n${surf ? 'varying vec2 vTuv; varying vec4 vMat;' : ''}${entity ? 'varying vec3 vTeamCol; varying float vClip;' : ''}`);
    if (surf) f = f
      .replace('#include <color_fragment>', `#include <color_fragment>\n${clip}${LEAF_CUT}
        bool leafy = vMat.x < -0.5; vec2 sUv = vec2(vTuv.x, -vTuv.y); float lay = floor(max(0.0, vMat.x) + 0.5);
        { vec3 al = leafy ? lf.rgb*2.0 : texture(uAlb, vec3(sUv, lay)).rgb*2.0; diffuseColor.rgb *= al*al;
          float gr = vnoise(vWPos.xz*1.1 + vWPos.y*1.9)*0.6 + vnoise(vWPos.xy*3.7 + vWPos.z*2.9)*0.4; diffuseColor.rgb *= 0.80 + 0.36*gr;
          ${entity ? 'if (vMat.w > 0.5 && vMat.w < 1.5) diffuseColor.rgb *= mix(vec3(dot(vTeamCol, vec3(0.3,0.59,0.11))), vTeamCol, 0.88) * 0.80;' : ''} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vMat.w > 1.5 ? 1.0 : vMat.y;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMat.z;')
      .replace('#include <normal_fragment_maps>', `
        if (leafy) normal = normalize(vNormal);
        else if (lay > 0.5) { vec3 nm = texture(uNrm, vec3(sUv, lay)).xyz; normal = bump(normal, -vViewPosition, vTuv, (nm.xy*2.0 - 1.0)*0.9); gAO = nm.z; }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO*gAO; reflectedLight.directDiffuse *= mix(1.0, gAO, 0.35);
        if (leafy) reflectedLight.indirectDiffuse += diffuseColor.rgb*0.16;`);
    else f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`).replace('#include <normal_fragment_maps>', normal)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO*gAO;');
    sh.fragmentShader = f.replace('#include <opaque_fragment>', `${surf ? 'if (vMat.w > 1.5) outgoingLight = diffuseColor.rgb * vMat.y * (1.0 + 0.18*sin(uTime*7.0 + vWPos.x*3.0));' : ''}
        #include <opaque_fragment>
        ${fow ? 'gl_FragColor.rgb = applyFow(gl_FragColor.rgb);' : ''}`);
  };
  mat.customProgramCacheKey = () => [key, entity, sway, depth, fow, surf].join('|');
  return mat;
}

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1, ...o });
export const entityMaterial = (fow = true) => patch(std(), { entity: true, fow });
export const entityDepth = () => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { entity: true, depth: true });
export const sceneryMaterial = () => patch(std({ side: THREE.DoubleSide }), { sway: true });
export const sceneryDepth = () => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), { sway: true, depth: true });

/** Altı katmanlı zemin: çimen, koyu çimen, toprak, kum, kaya, orman altı. Üstünde takım sınırı ve inşaat ızgarası. */
export const terrainMaterial = () => patch(std({ roughness: 0.96, metalness: 0 }), {
  key: 'terrain', surf: false,
  vertPars: 'attribute vec4 aW0; attribute vec2 aW1; varying vec4 vW0; varying vec2 vW1; varying vec3 vWN;', vert: 'vW0 = aW0; vW1 = aW1; vWN = normal;',
  fragPars: /* glsl */`uniform sampler2D uTerr, uDirt; uniform float uGrid; varying vec4 vW0; varying vec2 vW1; varying vec3 vWN; vec3 gN = vec3(0.0);
    const vec3 PAL[6] = vec3[6](vec3(0.150,0.198,0.058), vec3(0.098,0.142,0.042), vec3(0.235,0.166,0.098), vec3(0.545,0.440,0.285), vec3(0.265,0.245,0.215), vec3(0.128,0.120,0.055));`,
  frag: /* glsl */`
    { vec2 p = vWPos.xz; float big = vnoise(p*0.09)*0.6 + vnoise(p*0.23 + 7.0)*0.4, mid = vnoise(p*0.9)*0.6 + vnoise(p*2.7)*0.4;
      vec4 dm = texture2D(uDirt, p / uMap); float dirt = smoothstep(0.22, 0.78, dm.r + (mid - 0.5)*0.62);
      float w[6]; w[0] = vW0.x*smoothstep(0.75, 0.25, big); w[1] = vW0.x*smoothstep(0.25, 0.75, big) + vW0.y; w[2] = vW0.z + dirt*1.6; w[3] = vW0.w; w[4] = vW1.x*1.2; w[5] = vW1.y;
      w[0] *= 1.0 - dirt*0.92; w[1] *= 1.0 - dirt*0.92; w[5] *= 1.0 - dirt*0.9;
      vec3 col = vec3(0.0); vec2 nn = vec2(0.0); float ao = 0.0, tot = 0.0;
      vec2 ua = p/3.4, ub = mat2(0.8,0.6,-0.6,0.8)*p/8.7, ax = dFdx(ua), ay = dFdy(ua), bx = dFdx(ub), by = dFdy(ub); float mixer = smoothstep(0.3, 0.7, vnoise(p*0.31 + 3.0))*0.65;
      for (int i = 0; i < 6; i++) { if (w[i] < 0.02) continue; float l = 20.0 + float(i);
        vec3 a = mix(textureGrad(uAlb, vec3(ua, l), ax, ay).rgb, textureGrad(uAlb, vec3(ub, l), bx, by).rgb, mixer)*2.0, n = mix(textureGrad(uNrm, vec3(ua, l), ax, ay).xyz, textureGrad(uNrm, vec3(ub, l), bx, by).xyz, mixer*0.6);
        if (i == 4) { // dik yamaçta doku uzamasın: yandan izdüşüm
          vec3 bw = abs(normalize(vWN)); bw = pow(bw, vec3(4.0)); bw /= bw.x + bw.y + bw.z; vec2 yz = vWPos.zy/3.4, xy = vWPos.xy/3.4;
          a = a*bw.y + texture(uAlb, vec3(yz, l)).rgb*2.0*bw.x + texture(uAlb, vec3(xy, l)).rgb*2.0*bw.z; n = mix(vec3(0.5,0.5,1.0), n, bw.y); vec3 nx = texture(uNrm, vec3(yz, l)).xyz, nz = texture(uNrm, vec3(xy, l)).xyz; n.xy += (nx.yx - 0.5)*bw.x + (nz.xy - 0.5)*bw.z; }
        a *= a; float ht = 0.12 + dot(a, vec3(0.33)), k = w[i]*w[i]*ht*ht; col += a*PAL[i]*k; nn += (n.xy*2.0 - 1.0)*vec2(1.0,-1.0)*k; ao += n.z*k; tot += k; }
      col /= tot; gN = vec3(nn/tot, 1.0); gAO = ao/tot;
      col *= 0.84 + 0.34*big; col = mix(col, col*vec3(1.22,1.10,0.72), smoothstep(0.55, 0.85, vnoise(p*0.17 + 31.0))*vW0.x*0.55);
      diffuseColor.rgb = col * vColor.rgb;
      vec4 tr = texture2D(uTerr, p / uMap); vec3 tc = tr.rgb / max(tr.a, 0.001);
      float band = smoothstep(0.40,0.47,tr.a) * (1.0 - smoothstep(0.53,0.60,tr.a));
      diffuseColor.rgb = mix(diffuseColor.rgb, tc*0.9, band*0.8*(0.65 + 0.35*step(0.5, fract((p.x + p.y)*0.7))));
      if (uGrid > 0.0) { vec2 g = abs(fract(p)-0.5); float l = smoothstep(0.455,0.49,max(g.x,g.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), l*0.3*uGrid*smoothstep(0.5,0.9,tr.a)); }
    }`,
  normal: 'normal = bump(normal, -vViewPosition, vWPos.xz, gN.xy*0.85);',
});

/** Derinliğe göre renk değiştiren, dalgalı, gökyüzünü yansıtan ve kıyıda köpüren deniz. */
export function waterMaterial(heightTex, size, level) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, roughness: 0.12, metalness: 0, envMapIntensity: 1.5 });
  patch(m, {
    key: 'water', surf: false,
    fragPars: /* glsl */`uniform sampler2D uHeight; vec2 gW = vec2(0.0); float gFoam = 0.0;
      float wav(vec2 p){ return vnoise(p*0.55 + uTime*vec2(0.22,0.13))*0.55 + vnoise(p*1.35 - uTime*vec2(0.25,-0.31))*0.28 + vnoise(p*3.4 + uTime*vec2(-0.5,0.42))*0.13 + vnoise(p*7.9 + uTime*vec2(0.7,0.6))*0.05; }`,
    frag: /* glsl */`
      { vec2 p = vWPos.xz, uv = (p + 0.5) / (uMap + 1.0);
        float inside = step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
        float dep = mix(2.5, ${level.toFixed(3)} - texture2D(uHeight, uv).r, inside), e = 0.08, h = wav(p);
        gW = vec2(wav(p + vec2(e,0.0)) - h, wav(p + vec2(0.0,e)) - h)/e;
        vec3 c = mix(vec3(0.085,0.205,0.185), vec3(0.008,0.042,0.075), smoothstep(0.0,1.5,dep));
        float lace = vnoise(p*3.1 + uTime*0.25)*0.6 + vnoise(p*7.3 - uTime*0.3)*0.4, wash = 0.5 + 0.5*sin(uTime*0.9 + dep*16.0 + vnoise(p*0.8)*6.0);
        gFoam = smoothstep(0.62, 0.30, dep*3.2 + lace*0.75 - wash*0.12)*0.85 + smoothstep(0.84,1.04,h*1.15 + lace*0.12)*0.16;
        diffuseColor.rgb = mix(c, vec3(0.72,0.78,0.78), gFoam);
        diffuseColor.a = mix(0.50, 0.97, smoothstep(0.0,1.0,dep)) * smoothstep(-0.06, 0.05, dep); diffuseColor.a = max(diffuseColor.a, gFoam*0.8*smoothstep(-0.06,0.03,dep)); }`,
    normal: 'normal = normalize(normal + (viewMatrix * vec4(-gW.x, 0.0, -gW.y, 0.0)).xyz * 0.55 * (1.0 - gFoam*0.6)); roughnessFactor = mix(roughnessFactor, 0.9, gFoam);',
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { base(sh, r); sh.uniforms.uHeight = { value: heightTex }; };
  return m;
}
