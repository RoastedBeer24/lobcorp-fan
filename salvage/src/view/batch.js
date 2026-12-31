// Shapes gathered into one mesh per material. In a model or a piece of furniture (sep) a box whose face would lie in the
// same plane as an earlier one is grown a hair until it does not, so nothing flickers.
import * as THREE from "three";
const UV = 0.5;   // one texture repeat = 2 m
const v = new THREE.Vector3(), n3 = new THREE.Vector3();
export class Batch {
  constructor(sep = false) { this.by = new Map(); this.sep = sep; this.bias = 0; }
  of(m) { let b = this.by.get(m); if (!b) this.by.set(m, (b = { pos: [], nor: [], uv: [], col: [], idx: [] })); return b; }
  quad(m, a, b, c, d, n, uv, col = null) { const B = this.of(m), i = B.pos.length / 3; for (const p of [a, b, c, d]) B.pos.push(...p); for (let k = 0; k < 4; k++) B.nor.push(...n); B.uv.push(...uv); for (let k = 0; k < 4; k++) { const s = col ? col[k] : 1; B.col.push(s, s, s); } B.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  poly(m, pts, nor, R, pv) {   // a flat convex face, counter-clockwise from outside
    const B = this.of(m), i0 = B.pos.length / 3; n3.set(...nor); const ax = Math.abs(nor[0]), ay = Math.abs(nor[1]), az = Math.abs(nor[2]);
    for (const p of pts) { const u = ay > ax && ay > az ? [p[0], -p[2]] : ax > az ? [-p[2] * Math.sign(nor[0]), p[1]] : [p[0] * Math.sign(nor[2] || 1), p[1]]; B.uv.push(u[0] * UV, u[1] * UV); if (R) { v.set(p[0] - pv[0], p[1] - pv[1], p[2] - pv[2]).applyMatrix4(R); B.pos.push(v.x + pv[0], v.y + pv[1], v.z + pv[2]); } else B.pos.push(...p); B.col.push(1, 1, 1); }
    if (R) n3.applyMatrix4(R); for (let k = 0; k < pts.length; k++) B.nor.push(n3.x, n3.y, n3.z); for (let k = 1; k + 1 < pts.length; k++) B.idx.push(i0, i0 + k, i0 + k + 1);
  }
  rot(o, c) { return o.r ? [new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r.map((d) => (d * Math.PI) / 180))), o.p || c] : [null, null]; }
  // box by its centre (x, z) and its underside y. o: { r: [deg], p: pivot, b: bevel of the top edge }
  box(m, x, y, z, w, h, d, o = {}) {
    let x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    if (this.sep && !o.r) { const L = (this.boxes ||= []), E = 0.0025; let g = this.bias, B; for (let n = 0; n < 14; n++) { B = [x0 - g, y0 - g, z0 - g, x1 + g, y1 + g, z1 + g]; let clash = false; for (const A of L) { for (let a = 0; a < 3 && !clash; a++) { const u = (a + 1) % 3, q = (a + 2) % 3; if (Math.min(A[u + 3], B[u + 3]) - Math.max(A[u], B[u]) < 0.002 || Math.min(A[q + 3], B[q + 3]) - Math.max(A[q], B[q]) < 0.002) continue; if (Math.abs(A[a] - B[a]) < E * 0.6 || Math.abs(A[a + 3] - B[a + 3]) < E * 0.6) clash = true; } if (clash) break; } if (!clash) break; g += E; } L.push(B); [x0, y0, z0, x1, y1, z1] = B; }
    const [R, pv] = this.rot(o, [x, y + h / 2, z]), t = o.b || 0, P = (a, b, c) => [a, b, c], X0 = x0 + t, X1 = x1 - t, Z0 = z0 + t, Z1 = z1 - t, S = t ? Math.SQRT1_2 : 0, ym = y1 - t;
    this.poly(m, [P(x1, y0, z1), P(x1, y0, z0), P(x1, ym, z0), P(x1, ym, z1)], [1, 0, 0], R, pv); this.poly(m, [P(x0, y0, z0), P(x0, y0, z1), P(x0, ym, z1), P(x0, ym, z0)], [-1, 0, 0], R, pv);
    this.poly(m, [P(x0, y0, z1), P(x1, y0, z1), P(x1, ym, z1), P(x0, ym, z1)], [0, 0, 1], R, pv); this.poly(m, [P(x1, y0, z0), P(x0, y0, z0), P(x0, ym, z0), P(x1, ym, z0)], [0, 0, -1], R, pv);
    this.poly(m, [P(X0, y1, Z1), P(X1, y1, Z1), P(X1, y1, Z0), P(X0, y1, Z0)], [0, 1, 0], R, pv); this.poly(m, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], [0, -1, 0], R, pv);
    if (t) { this.poly(m, [P(x1, ym, z1), P(x1, ym, z0), P(X1, y1, Z0), P(X1, y1, Z1)], [S, S, 0], R, pv); this.poly(m, [P(x0, ym, z0), P(x0, ym, z1), P(X0, y1, Z1), P(X0, y1, Z0)], [-S, S, 0], R, pv); this.poly(m, [P(x0, ym, z1), P(x1, ym, z1), P(X1, y1, Z1), P(X0, y1, Z1)], [0, S, S], R, pv); this.poly(m, [P(x1, ym, z0), P(x0, ym, z0), P(X0, y1, Z0), P(X1, y1, Z0)], [0, S, -S], R, pv); }
    return this;
  }
  // a round thing: stacked rings [y, radius] on n sides, smooth across the sides. o: { r, p, n, sx, sz: squash, ends }
  lathe(m, x, y, z, rings, o = {}) {
    const n = o.n || 10, sx = o.sx || 1, sz = o.sz || 1, last = rings[rings.length - 1], [R, pv] = this.rot(o, [x, y + (rings[0][0] + last[0]) / 2, z]), B = this.of(m), i0 = B.pos.length / 3;
    const put = (p, q) => { v.set(...p); if (R) { v.set(p[0] - pv[0], p[1] - pv[1], p[2] - pv[2]).applyMatrix4(R); v.x += pv[0]; v.y += pv[1]; v.z += pv[2]; } B.pos.push(v.x, v.y, v.z); n3.set(...q).normalize(); if (R) n3.applyMatrix4(R); B.nor.push(n3.x, n3.y, n3.z); B.col.push(1, 1, 1); };
    rings.forEach(([h, r], j) => { const a = rings[Math.max(0, j - 1)], b = rings[Math.min(rings.length - 1, j + 1)], sl = (a[1] - b[1]) / Math.max(1e-3, b[0] - a[0]); for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); put([x + c * r * sx, y + h, z + s * r * sz], [c / sx, Math.max(-4, Math.min(4, sl)), s / sz]); B.uv.push((i / n) * Math.max(0.25, r * 3), (y + h) * UV); } });
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = i0 + j * (n + 1) + i, b = a + n + 1; B.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const cap = ([h, r], up) => { if (r < 1e-3) return; const c = []; for (let i = 0; i < n; i++) { const t = ((up ? -i : i) / n) * Math.PI * 2; c.push([x + Math.cos(t) * r * sx, y + h, z + Math.sin(t) * r * sz]); } this.poly(m, c, [0, up ? 1 : -1, 0], R, pv); }; if (o.ends !== false) { cap(rings[0], false); cap(last, true); }
    return this;
  }
  cyl(m, x, y, z, r, h, o = {}) { const t = Math.min(0.02, r * 0.25, h * 0.25); return this.lathe(m, x, y, z, [[0, r - t], [t, r], [h - t, o.r2 || r], [h, (o.r2 || r) - t]], o); }
  // a bar between two points
  rod(m, a, b, r, o = {}) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q); return this.lathe(m, A.x, A.y, A.z, [[0, r], [l, o.r2 ?? r]], { n: o.n || 6, r: [e.x, e.y, e.z].map((t) => (t * 180) / Math.PI), p: a }); }
  add(o, mx) { const nm = new THREE.Matrix3().getNormalMatrix(mx); for (const [m, s] of o.by) { const B = this.of(m), i0 = B.pos.length / 3; for (let i = 0; i < s.pos.length; i += 3) { v.set(s.pos[i], s.pos[i + 1], s.pos[i + 2]).applyMatrix4(mx); B.pos.push(v.x, v.y, v.z); n3.set(s.nor[i], s.nor[i + 1], s.nor[i + 2]).applyMatrix3(nm).normalize(); B.nor.push(n3.x, n3.y, n3.z); } for (const u of s.uv) B.uv.push(u); for (const c of s.col) B.col.push(c); for (const k of s.idx) B.idx.push(k + i0); } return this; }
  build({ off = [0, 0, 0], bake = null, mats = (m) => m, shadow = true } = {}) {
    const g = new THREE.Group();
    for (const [m, b] of this.by) {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(b.pos); for (let i = 0; i < pos.length; i += 3) { pos[i] -= off[0]; pos[i + 1] -= off[1]; pos[i + 2] -= off[2]; }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3)); if (bake) { const [s, f] = bake(b.pos, b.nor); geo.setAttribute("bakeS", new THREE.BufferAttribute(s, 3)); geo.setAttribute("bakeF", new THREE.BufferAttribute(f, 3)); }
      geo.setIndex(b.idx); const M = mats(m), mesh = new THREE.Mesh(geo, M); mesh.castShadow = shadow && !M.transparent && !M.userData.glow; mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
}
/** a jointed model: parts with pivots, each a Batch */
export class Model {
  constructor() { this.parts = {}; this.part("root", [0, 0, 0], null); }
  part(name, pivot, parent = "root") { const b = new Batch(true); b.bias = Object.keys(this.parts).length * 0.0007; this.parts[name] = { pivot, parent, b }; return b; }
  get root() { return this.parts.root.b; }
  build(o = {}) { const G = {}; for (const [n, p] of Object.entries(this.parts)) { G[n] = p.b.build({ ...o, off: p.pivot }); G[n].name = n; } for (const [n, p] of Object.entries(this.parts)) if (p.parent) { const q = this.parts[p.parent].pivot; G[n].position.set(p.pivot[0] - q[0], p.pivot[1] - q[1], p.pivot[2] - q[2]); G[n].userData.y0 = G[n].position.y; G[p.parent].add(G[n]); } G.root.userData.P = G; return G.root; }
}
