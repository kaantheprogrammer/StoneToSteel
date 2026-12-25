// Three.js malzemelerine eklenen ortak gölgelendirici parçaları:
// savaş sisi, takım rengi, köşe gölgelendiricisinde parça animasyonu ve inşaat kırpması.
import * as THREE from 'three';

const blank = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1);
blank.needsUpdate = true;
const noTerr = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
noTerr.needsUpdate = true;

export const MIST = new THREE.Color('#8fa9b8');
export const G = {
  uFow: { value: blank }, uMap: { value: 1 }, uTime: { value: 0 }, uMist: { value: MIST }, uTerr: { value: noTerr }, uGrid: { value: 0 },
};

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;

const FOW_PARS = /* glsl */`
uniform sampler2D uFow; uniform float uMap; uniform float uTime; uniform vec3 uMist;
varying vec3 vWPos;
${NOISE}
vec3 applyFow(vec3 c){
  vec4 fw = texture2D(uFow, vWPos.xz / uMap);
  float cloud = vnoise(vWPos.xz*0.16 + uTime*0.05)*0.6 + vnoise(vWPos.xz*0.42 - uTime*0.04)*0.4;
  vec3 mist = uMist * (0.84 + 0.3*cloud);
  float grey = dot(c, vec3(0.3,0.59,0.11));
  vec3 dim = mix(vec3(grey), c, 0.55) * vec3(0.46,0.5,0.58);
  return mix(mist, mix(dim, c, fw.r), smoothstep(0.15, 0.85, fw.g + (cloud-0.5)*0.35*step(0.02,fw.g)*step(fw.g,0.98)));
}
`;

const ENT_VERT_PARS = /* glsl */`
attribute float aTeam; attribute vec4 aPart;
attribute vec3 iTeam; attribute vec4 iAnim;
varying float vTeam; varying vec3 vTeamCol; varying float vClip;
`;
// aPart.x: 1/2 bacak, 3 silah kolu, 4 dönen parça, 5 ileri/geri kayma (aPart.y = miktar), 6 sürekli dönen (değirmen)
const ENT_ANIM = /* glsl */`
{
  float pt = aPart.x;
  if (pt > 4.5 && pt < 5.5) transformed.z += iAnim.z * aPart.y;
  else if (pt > 0.5) {
    float an = 0.0;
    if (pt < 1.5) an = sin(iAnim.x) * 0.8 * iAnim.y;
    else if (pt < 2.5) an = -sin(iAnim.x) * 0.8 * iAnim.y;
    else if (pt < 3.5) an = iAnim.z * 1.7 + 0.22 * sin(iAnim.x) * iAnim.y;
    else if (pt < 4.5) an = iAnim.x;
    else an = iAnim.x * 0.35;
    vec3 q = transformed - aPart.yzw; float cc = cos(an), ss = sin(an);
    transformed = vec3(q.x, q.y*cc - q.z*ss, q.y*ss + q.z*cc) + aPart.yzw;
  }
  transformed.y += abs(sin(iAnim.x)) * 0.05 * iAnim.y;
}
`;

function patch(mat, { entity = false, sway = false, depth = false, fow = true, frag = '', fragPars = '', key = '' }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime;\n${entity ? ENT_VERT_PARS : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${entity ? ENT_ANIM : ''}${sway ? `
        #ifdef USE_INSTANCING
        { float ph = instanceMatrix[3].x*0.7 + instanceMatrix[3].z*0.5; transformed.x += sin(uTime*1.3+ph)*0.035*max(0.0,position.y-0.3); }
        #endif` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWPos = (modelMatrix * wp).xyz; }
        ${entity ? 'vTeam = aTeam; vTeamCol = iTeam; vClip = iAnim.w;' : ''}`);
    const clip = entity ? 'if (vWPos.y > vClip) discard;' : '';
    if (depth) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; ${entity ? 'varying float vClip;' : ''}`)
        .replace('#include <map_fragment>', `${clip}\n#include <map_fragment>`);
      return;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FOW_PARS}\n${fragPars}\n${entity ? 'varying float vTeam; varying vec3 vTeamCol; varying float vClip;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${entity ? `${clip}
        if (vTeam > 0.5 && vTeam < 1.5) diffuseColor.rgb *= vTeamCol;` : ''}\n${frag}`)
      .replace('#include <opaque_fragment>', `${entity ? 'if (vTeam > 1.5) outgoingLight = max(outgoingLight, diffuseColor.rgb * (1.15 + 0.2*sin(uTime*7.0 + vWPos.x*3.0)));' : ''}
        #include <opaque_fragment>
        ${fow ? 'gl_FragColor.rgb = applyFow(gl_FragColor.rgb);' : ''}`);
  };
  mat.customProgramCacheKey = () => [key, entity, sway, depth, fow].join('|');
  return mat;
}

export const entityMaterial = (fow = true) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { entity: true, fow });
export const entityDepth = () => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { entity: true, depth: true });
export const sceneryMaterial = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { sway: true });

/** Yüzeyde ince doku + takım toprağı sınır çizgisi. */
export const terrainMaterial = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  key: 'terrain',
  fragPars: 'uniform sampler2D uTerr; uniform float uGrid;',
  frag: /* glsl */`
    { float n = vnoise(vWPos.xz*1.7)*0.5 + vnoise(vWPos.xz*5.5)*0.35 + vnoise(vWPos.xz*17.0)*0.15;
      diffuseColor.rgb *= 0.86 + 0.28*n;
      vec4 tr = texture2D(uTerr, vWPos.xz / uMap);
      float band = smoothstep(0.3,0.42,tr.a) * (1.0 - smoothstep(0.52,0.66,tr.a));
      vec3 tc = tr.rgb / max(tr.a, 0.001);
      diffuseColor.rgb = mix(diffuseColor.rgb, tc, band*0.75 + tr.a*0.05);
      if (uGrid > 0.0) { vec2 g = abs(fract(vWPos.xz)-0.5); float l = smoothstep(0.455,0.49,max(g.x,g.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), l*0.22*uGrid*smoothstep(0.5,0.9,tr.a)); }
    }`,
});

/** Derinliğe göre renk değiştiren, kıyıda köpüren deniz. */
export function waterMaterial(heightTex, size, level) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true });
  patch(m, {
    key: 'water',
    fragPars: 'uniform sampler2D uHeight;',
    frag: /* glsl */`
      { vec2 uv = (vWPos.xz + 0.5) / (uMap + 1.0);
        float inside = step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
        float dep = mix(2.5, ${level.toFixed(3)} - texture2D(uHeight, uv).r, inside);
        float w1 = vnoise(vWPos.xz*0.9 + vec2(uTime*0.35, uTime*0.2)), w2 = vnoise(vWPos.xz*2.3 - vec2(uTime*0.3, -uTime*0.25));
        vec3 shallow = vec3(0.12,0.55,0.55), deep = vec3(0.015,0.12,0.30);
        vec3 c = mix(shallow, deep, smoothstep(0.0,1.6,dep));
        c += vec3(0.05,0.08,0.09) * smoothstep(0.45,0.85,w1*0.6+w2*0.5) + vec3(0.22) * smoothstep(0.86,0.93,vnoise(vWPos.xz*vec2(3.2,7.0) + uTime*0.5));
        float foam = smoothstep(0.2,0.02, dep + 0.07*sin(uTime*1.1 + w1*7.0) + 0.05*w2);
        diffuseColor.rgb = mix(c, vec3(0.92,0.97,0.96), foam*0.8);
        diffuseColor.a = mix(0.62, 0.96, smoothstep(0.0,0.9,dep)); }`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { base(sh, r); sh.uniforms.uHeight = { value: heightTex }; };
  return m;
}
