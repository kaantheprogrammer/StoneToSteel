// Aynı modelden yüzlercesini tek çizim çağrısında gösteren havuz.
import * as THREE from 'three';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Pool {
  constructor(scene, geo, mat, depth, { shadow = true, cap = 16 } = {}) {
    this.scene = scene; this.src = geo; this.mat = mat; this.depth = depth; this.shadow = shadow; this.n = 0;
    this.make(cap);
  }
  make(cap) {
    const old = this.mesh, g = this.src.clone();
    g.userData = this.src.userData;
    this.cap = cap;
    this.team = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iTeam', this.team); g.setAttribute('iAnim', this.anim);
    const m = new THREE.InstancedMesh(g, this.mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true;
    if (this.depth) m.customDepthMaterial = this.depth;
    if (old) {
      m.instanceMatrix.array.set(old.instanceMatrix.array); this.team.array.set(old.geometry.attributes.iTeam.array); this.anim.array.set(old.geometry.attributes.iAnim.array);
      this.scene.remove(old); old.geometry.dispose(); old.dispose();
    }
    this.mesh = m; m.count = 0;
    this.scene.add(m);
  }
  begin() { this.n = 0; }
  push(x, y, z, rot, scale, color, a0 = 0, a1 = 0, a2 = 0, clip = 1e6) {
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, rot), typeof scale === 'number' ? S.setScalar(scale) : S.set(...scale));
    this.pushM(M, color, a0, a1, a2, clip);
  }
  pushM(mat, color, a0 = 0, a1 = 0, a2 = 0, clip = 1e6) {
    if (this.n >= this.cap) this.make(this.cap * 2);
    const i = this.n++;
    mat.toArray(this.mesh.instanceMatrix.array, i * 16);
    this.team.array.set([color.r, color.g, color.b], i * 3);
    this.anim.array.set([a0, a1, a2, clip], i * 4);
  }
  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = this.team.needsUpdate = this.anim.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
