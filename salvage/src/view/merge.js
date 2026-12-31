// Many still pieces gathered into one mesh per material.
import * as THREE from "three";
const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
export class Merge {
  constructor() { this.by = new Map(); }
  // shade(x, y, z): how much of the general light gets to a point (corners are darker)
  add(piece, mx, shade = null) { nm.getNormalMatrix(mx); for (const [m, s] of piece.by) { let B = this.by.get(m); if (!B) this.by.set(m, (B = { pos: [], nor: [], uv: [], col: [], idx: [] })); const i0 = B.pos.length / 3; for (let i = 0; i < s.pos.length; i += 3) { v.set(s.pos[i], s.pos[i + 1], s.pos[i + 2]).applyMatrix4(mx); B.pos.push(v.x, v.y, v.z); n.set(s.nor[i], s.nor[i + 1], s.nor[i + 2]).applyMatrix3(nm).normalize(); B.nor.push(n.x, n.y, n.z); const k = shade ? shade(v.x, v.y, v.z) : 1; B.col.push(k, k, k); } for (const u of s.uv) B.uv.push(u); for (const k of s.idx) B.idx.push(k + i0); } return this; }
  build(bake, shadow = true) { const g = new THREE.Group(); for (const [m, b] of this.by) { const G = new THREE.BufferGeometry(); for (const [k, a, q] of [["position", b.pos, 3], ["normal", b.nor, 3], ["uv", b.uv, 2], ["color", b.col, 3]]) G.setAttribute(k, new THREE.Float32BufferAttribute(a, q)); const [s, f] = bake(b.pos, b.nor); G.setAttribute("bakeS", new THREE.BufferAttribute(s, 3)); G.setAttribute("bakeF", new THREE.BufferAttribute(f, 3)); G.setIndex(b.idx); const M = new THREE.Mesh(G, m); M.castShadow = shadow && !m.userData.glow; M.receiveShadow = true; g.add(M); } return g; }
}
