// Block-model kit for the 3D view: boxes batched into one mesh per material (few draw calls), with one texel per
// unit on every face (16 units = one facility tile), and models made of named parts with pivots for animation.
// Models: employees built from a member's look / suit / weapon / gifts, weapons, 버려진 살인마 (all fan designs).
import * as THREE from "three";
import { MOVESETS } from "../game/rules.js";
import { mat, colorMat, COMMON } from "./tex.js";
COMMON();   // the shared materials exist before any model asks for them by name

const TS = 32;   // texels per tile texture
/** collects boxes and turns them into one mesh per material */
export class Batch {
  constructor() { this.by = new Map(); }
  // box from corner (x,y,z) with size (w,h,d). o: { r: [deg x,y,z], p: pivot, skip: "faces to leave out, e.g. 'b' bottom" }
  box(m, x, y, z, w, h, d, o = {}) {
    // Two faces in one plane, facing the same way and overlapping, flicker (the depth buffer cannot order them). In a
    // model (sep: set by Model) a box that would share such a face with an earlier one is grown a hair until it does
    // not: later boxes are the details, so they end up just proud of what they sit on. `bias` keeps the parts of one
    // model (arm against body) off each other's planes the same way.
    if (this.sep && !o.r) {
      const E = 0.03, L = (this.boxes ||= []); let g = this.bias || 0, B;
      for (let n = 0; n < 12; n++) { B = [x - g, y - g, z - g, x + w + g, y + h + g, z + d + g]; let clash = false;
        for (const A of L) { for (let a = 0; a < 3 && !clash; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; if (Math.min(A[u + 3], B[u + 3]) - Math.max(A[u], B[u]) < 0.03 || Math.min(A[v + 3], B[v + 3]) - Math.max(A[v], B[v]) < 0.03) continue; if (Math.abs(A[a] - B[a]) < E * 0.6 || Math.abs(A[a + 3] - B[a + 3]) < E * 0.6) clash = true; } if (clash) break; }
        if (!clash) break; g += E; }
      L.push(B); x = B[0]; y = B[1]; z = B[2]; w = B[3] - B[0]; h = B[4] - B[1]; d = B[5] - B[2];
    }
    let b = this.by.get(m); if (!b) this.by.set(m, (b = { pos: [], nor: [], uv: [], idx: [] }));
    const x1 = x + w, y1 = y + h, z1 = z + d, skip = o.skip || "";
    const F = [   // corners (counter-clockwise seen from outside), normal, uv axes
      ["e", [[x1, y, z1], [x1, y, z], [x1, y1, z], [x1, y1, z1]], [1, 0, 0], (p) => [-p[2], p[1]]], ["w", [[x, y, z], [x, y, z1], [x, y1, z1], [x, y1, z]], [-1, 0, 0], (p) => [p[2], p[1]]],
      ["t", [[x, y1, z1], [x1, y1, z1], [x1, y1, z], [x, y1, z]], [0, 1, 0], (p) => [p[0], -p[2]]], ["b", [[x, y, z], [x1, y, z], [x1, y, z1], [x, y, z1]], [0, -1, 0], (p) => [p[0], p[2]]],
      ["s", [[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]], [0, 0, 1], (p) => [p[0], p[1]]], ["n", [[x1, y, z], [x, y, z], [x, y1, z], [x1, y1, z]], [0, 0, -1], (p) => [-p[0], p[1]]],
    ];
    let R = null, pv = null;
    if (o.r) { R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r.map((v) => (v * Math.PI) / 180))); pv = o.p || [x + w / 2, y + h / 2, z + d / 2]; }
    const v = new THREE.Vector3();
    for (const [id, cs, n, uvf] of F) {
      if (skip.includes(id)) continue;
      const i0 = b.pos.length / 3;
      for (const c of cs) {
        const [u, w2] = uvf(c); b.uv.push(u / TS, w2 / TS);
        if (R) { v.set(c[0] - pv[0], c[1] - pv[1], c[2] - pv[2]).applyMatrix4(R); b.pos.push(v.x + pv[0], v.y + pv[1], v.z + pv[2]); } else b.pos.push(c[0], c[1], c[2]);
      }
      if (R) { v.set(...n).applyMatrix4(R); for (let k = 0; k < 4; k++) b.nor.push(v.x, v.y, v.z); } else for (let k = 0; k < 4; k++) b.nor.push(...n);
      b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
    return this;
  }
  build(offset = [0, 0, 0]) {
    const g = new THREE.Group();
    for (const [m, b] of this.by) {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(b.pos);
      if (offset[0] || offset[1] || offset[2]) for (let i = 0; i < pos.length; i += 3) { pos[i] -= offset[0]; pos[i + 1] -= offset[1]; pos[i + 2] -= offset[2]; }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setIndex(b.idx);
      const mesh = new THREE.Mesh(geo, m); if (m.userData.alpha) mesh.renderOrder = 2;
      g.add(mesh);
    }
    return g;
  }
}

/** a model made of parts (each a Batch at a pivot, parented to another part) */
export class Model {
  constructor() { this.parts = {}; this.part("root", [0, 0, 0], null); }
  part(name, pivot, parent = "root") { const b = new Batch(); b.sep = true; b.bias = Object.keys(this.parts).length * 0.007; this.parts[name] = { pivot, parent, b }; return this; }
  box(part, m, x, y, z, w, h, d, o) { this.parts[part].b.box(m, x, y, z, w, h, d, o); return this; }
  build() {
    const G = {};
    for (const [n, p] of Object.entries(this.parts)) { G[n] = p.b.build(p.pivot); G[n].name = n; }
    for (const [n, p] of Object.entries(this.parts)) {
      if (!p.parent) continue;
      const pp = this.parts[p.parent].pivot; G[n].position.set(p.pivot[0] - pp[0], p.pivot[1] - pp[1], p.pivot[2] - pp[2]); G[p.parent].add(G[n]);
    }
    G.root.userData.parts = G;
    return G.root;
  }
}

// ---------------------------------------------------------------- weapons (grip at the origin, pointing up)
const W = {
  // 제압봉: a straight riot stick — ribbed grip between a pommel and a thicker body, a steel collar, then the long
  // barrel with green lines running its length, capped in steel (no side handle, no bands: after the original's)
  baton(b, P) {
    const blk = mat("w_bat", { base: "#1e1e26", amt: 0.07 }), body = mat("w_bat_b", { base: "#2a2830", amt: 0.06 }), rub = mat("w_grip", { base: "#2c2c36", pat: "wrap" }), st = mat("steel"), brl = mat("w_bat_brl", { base: "#23282c", amt: 0.05 }), grn = mat("w_bat_g", { base: "#1fb88a", emissive: true });
    b.box(P, body, -0.85, -2.7, -0.85, 1.7, 1.2, 1.7).box(P, st, -0.6, -3, -0.6, 1.2, 0.3, 1.2).box(P, rub, -0.62, -1.5, -0.62, 1.24, 3.9, 1.24);
    for (let i = 0; i < 5; i++) b.box(P, blk, -0.7, -1.2 + i * 0.78, -0.7, 1.4, 0.26, 1.4);
    b.box(P, body, -0.85, 2.4, -0.85, 1.7, 2.3, 1.7).box(P, mat("lampRed"), -0.2, 2.9, 0.85, 0.3, 0.3, 0.06).box(P, st, -0.95, 4.7, -0.95, 1.9, 0.6, 1.9)
      .box(P, brl, -0.8, 5.3, -0.8, 1.6, 9, 1.6).box(P, st, -0.72, 14.3, -0.72, 1.44, 0.7, 1.44).box(P, st, -0.5, 15, -0.5, 1, 0.25, 1);
    for (const o of [-0.45, 0, 0.45]) { b.box(P, grn, o - 0.07, 5.7, 0.8, 0.14, 8.2, 0.05).box(P, grn, o - 0.07, 5.7, -0.85, 0.14, 8.2, 0.05).box(P, grn, 0.8, 5.7, o - 0.07, 0.05, 8.2, 0.14).box(P, grn, -0.85, 5.7, o - 0.07, 0.05, 8.2, 0.14); }
  },
  // 참회: a long black shaft ending in a dark cross with flared ends; a thorn-bound skull at the crossing
  penitence(b, P) {
    const navy = mat("a_cross", { base: "#1c2450", pat: "wood", amt: 0.07 }), sil = mat("w_pen_s", { base: "#8a90a8", amt: 0.05 }), th = mat("w_thorn", { base: "#5a1c18", amt: 0.1 }), thr = mat("a_thornR", { base: "#9a2c24", amt: 0.08 }), bone = mat("w_bone", { base: "#e8e0cc", amt: 0.04 }), dk = mat("dark"), blk = mat("w_bat", { base: "#1e1e26", amt: 0.07 });
    b.box(P, blk, -0.45, -2.4, -0.45, 0.9, 11.6, 0.9).box(P, sil, -0.6, -2.8, -0.6, 1.2, 0.6, 1.2).box(P, sil, -0.6, 2.4, -0.6, 1.2, 0.4, 1.2)
      .box(P, navy, -1.3, 8.4, -0.8, 2.6, 9.4, 1.6).box(P, navy, -4.6, 11.4, -0.8, 9.2, 2.7, 1.6).box(P, sil, -0.75, 7.6, -0.75, 1.5, 0.8, 1.5);
    for (const [x, y, w, h] of [[-2.1, 17.2, 4.2, 1.7], [-5.9, 10.5, 1.6, 4.5], [4.3, 10.5, 1.6, 4.5], [-1.9, 8.2, 3.8, 1.2]]) b.box(P, navy, x, y, -1, w, h, 2).box(P, sil, x - 0.12, y - 0.12, -0.5, w + 0.24, h + 0.24, 1);
    b.box(P, bone, -1.6, 11.2, 0.8, 3.2, 3.2, 1.7).box(P, bone, -1.1, 10.2, 0.9, 2.2, 1.1, 1.4).box(P, dk, -1.2, 12.3, 2.5, 0.9, 1.1, 0.15).box(P, dk, 0.3, 12.3, 2.5, 0.9, 1.1, 0.15).box(P, dk, -0.2, 11.3, 2.5, 0.4, 0.6, 0.15)
      .box(P, thr, -2, 13.6, 0.5, 4, 0.7, 2.2).box(P, th, -2.2, 10.6, 0.4, 0.7, 3.4, 2.3).box(P, th, 1.5, 10.6, 0.4, 0.7, 3.4, 2.3);
    [[-2.6, 14.2, 1.4], [2, 14.4, 0.6], [-0.4, 14.6, 2.6], [-2.9, 11.6, 2.4], [2.3, 10.2, 2.2]].forEach(([x, y, z]) => b.box(P, th, x, y, z, 0.6, 0.6, 0.6));
    // 참회 stacks (setWeaponStage): no halo → a faint ring (경계) → a bright ring with rays (고해), behind the skull
    b.part("st1", [0, 0, 0]).part("st2", [0, 0, 0]);
    const dim = mat("w_halo1", { base: "#c9962a", emissive: true, alpha: 0.75 }), lit = mat("w_halo2", { base: "#ffe080", emissive: true }), core = mat("w_halo3", { base: "#fff6d0", emissive: true });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      b.box("st1", dim, c * 5 - 0.5, 12.7 + sn * 5 - 0.5, -1.9, 1, 1, 0.4, { r: [0, 0, (a * 180) / Math.PI] });
      b.box("st2", lit, c * 5.6 - 0.65, 12.7 + sn * 5.6 - 0.65, -1.9, 1.3, 1.3, 0.5, { r: [0, 0, (a * 180) / Math.PI] });
      if (i % 2 === 0) b.box("st2", core, c * 7.6 - 0.3, 12.7 + sn * 7.6 - 0.3, -1.8, 0.6, i % 4 ? 1.6 : 2.6, 0.3, { r: [0, 0, (a * 180) / Math.PI - 90] }); }
  },
  // 적안: a black teardrop on a black rod, bulging with white-and-red eyes
  redeyes(b, P) {
    const d = mat("w_red_d", { base: "#17131c", amt: 0.08 }), wh = mat("a_eyeW", { base: "#eeeae4", amt: 0.03 }), e = mat("lampRed"), pk = mat("w_red_pk", { base: "#c88a90", amt: 0.04 }), dk = mat("dark");
    b.box(P, d, -0.45, -2.4, -0.45, 0.9, 10.4, 0.9).box(P, mat("steel"), -0.6, -2.9, -0.6, 1.2, 0.7, 1.2).box(P, mat("steel"), -0.6, 7.2, -0.6, 1.2, 0.5, 1.2);
    for (const [y, h, w] of [[7.7, 1.2, 1.8], [8.9, 1.6, 3.2], [10.5, 2.2, 4.8], [12.7, 2.8, 5.8], [15.5, 2, 4.8], [17.5, 1.2, 3]]) b.box(P, d, -w / 2, y, -w * 0.4, w, h, w * 0.8);
    // 적안 stacks (setWeaponStage): lids shut → half open (경계) → wide open and burning (포식)
    b.part("sa", [0, 0, 0]).part("st0", [0, 0, 0]).part("st1", [0, 0, 0]).part("st2", [0, 0, 0]);
    const lid = mat("w_red_lid", { base: "#3a2a34", amt: 0.05 }), hot = mat("w_red_hot", { base: "#ff5040", emissive: true });
    const eye = (x, y, s, z, f) => { const o = z > 0 ? 1 : -1;
      if (f) { const h = s * 0.62, y0 = y + (s - h) / 2;   // an almond: wide, low, drawn to a point at each end; a red iris with a dark centre
        b.box(P, pk, x - 0.15, y0 - 0.15, z, s + 0.3, h + 0.3, 0.2).box(P, pk, x - 0.5, y0 + h * 0.25, z, s + 1, h * 0.5, 0.18)
          .box("sa", wh, x, y0, z + o * 0.2, s, h, 0.2).box("sa", wh, x - 0.3, y0 + h * 0.3, z + o * 0.18, s + 0.6, h * 0.4, 0.2).box("sa", e, x + s * 0.28, y0 + h * 0.06, z + o * 0.4, s * 0.44, h * 0.88, 0.15).box("sa", dk, x + s * 0.43, y0 + h * 0.34, z + o * 0.52, s * 0.14, h * 0.32, 0.1);
        b.box("st0", lid, x - 0.35, y0 - 0.05, z + o * 0.25, s + 0.7, h + 0.1, 0.3).box("st0", dk, x - 0.2, y0 + h * 0.42, z + o * 0.45, s + 0.4, h * 0.16, 0.2).box("st1", lid, x - 0.35, y0 + h * 0.5, z + o * 0.25, s + 0.7, h * 0.56, 0.45);
        b.box("st2", hot, x + s * 0.22, y0 + h * 0.02, z + o * 0.45, s * 0.56, h * 0.96, 0.12); }
      else { b.box("sa", wh, z, y, x, 0.2, s, s).box("sa", e, z + o * 0.2, y + s * 0.25, x + s * 0.25, 0.15, s * 0.5, s * 0.5); b.box("st0", lid, z + o * 0.05, y - 0.05, x - 0.05, 0.3, s + 0.1, s + 0.1).box("st1", lid, z + o * 0.05, y + s * 0.5, x - 0.05, 0.42, s * 0.55, s + 0.1).box("st2", hot, z + o * 0.25, y + s * 0.15, x + s * 0.15, 0.12, s * 0.7, s * 0.7); } };
    eye(-2.5, 12.7, 2.6, 2.32, 1); eye(0.4, 14.9, 1.9, 1.92, 1); eye(0.3, 10.5, 1.9, 1.92, 1); eye(-2, 15.3, 1.6, 1.92, 1); eye(-1.9, 9.1, 1.5, 1.28, 1); eye(-0.7, 17.2, 1.4, 1.2, 1); eye(-2.2, 12.9, 2.3, -2.52, 1); eye(0.4, 10.6, 1.8, -2.12, 1); eye(0.2, 15, 1.7, -2.12, 1); eye(-1, 12.8, 1.8, 2.9, 0); eye(-0.6, 13.4, 1.6, -3.1, 0);
  },
  // 후회: a thin black haft (red marks, a red stone at its end) into a great bundle of iron bands — the Murderer's own
  // head — lashed on with bandage; pale lavender steel catching the light
  regret(b, P) {
    const k = mat("w_reg_k", { base: "#1e1e26", amt: 0.06 }), iron = mat("a_lump", { base: "#a8a4c0", pat: "iron", amt: 0.09 }), idk = mat("a_lumpD", { base: "#4c4860", amt: 0.08 }), hi = mat("w_reg_hi", { base: "#f0eeff", amt: 0.02 }), red = mat("lampRed"), wrap = mat("w_reg_w", { base: "#d8c8a0", pat: "wrap", amt: 0.06 });
    b.box(P, k, -0.4, -2.2, -0.4, 0.8, 12.4, 0.8).box(P, red, -0.5, -2.9, -0.5, 1, 0.7, 1).box(P, k, -0.55, -2.4, -0.55, 1.1, 0.4, 1.1);
    for (const y of [1.6, 4.4, 7]) b.box(P, red, -0.12, y, 0.4, 0.24, 0.24, 0.06);
    b.box(P, wrap, -0.7, 8.4, -0.7, 1.4, 2.2, 1.4).box(P, k, -0.75, 8.9, -0.75, 1.5, 0.25, 1.5).box(P, k, -0.75, 9.7, -0.75, 1.5, 0.25, 1.5);
    [[-5.4, 2, 6.8, 5.4, 0.3], [-3.4, 2, 8.4, 6.4, -0.2], [-1.4, 2, 9.4, 7, 0.4], [0.6, 2, 8.8, 6.6, -0.1], [2.6, 2, 7.6, 5.6, 0.5], [4.4, 1.4, 5.6, 4.2, 0]].forEach(([x, w, h, d, up]) => {
      const y = 14.6 - h / 2 + up; b.box(P, iron, x, y, -d / 2, w - 0.35, h, d).box(P, idk, x + w - 0.35, y + 0.7, -d / 2 + 0.6, 0.35, h - 1.4, d - 1.2).box(P, hi, x + 0.3, y + h * 0.62, d / 2, 0.7, 0.5, 0.06).box(P, hi, x + 0.5, y + h * 0.3, d / 2, 0.4, 0.3, 0.06); });
    b.box(P, idk, -6, 12.2, -1.6, 0.7, 4.4, 3.2);
  },
  // 필사즉생: a long, slender sword with a slight curve — dark steel, a paler wave of temper along the edge — a small
  // angular guard with a red point, a grey hilt ending in a round pommel (no teeth: after the original's)
  daredevil(b, P) {
    const bl = mat("w_dd_b", { base: "#2a2a32", amt: 0.06 }), ed = mat("w_dd_s", { base: "#7c7c88", amt: 0.05 }), g = mat("w_dd_g", { base: "#4a4a54", pat: "wrap" }), gd = mat("w_dd_gd", { base: "#34343c", amt: 0.06 });
    b.box(P, g, -0.45, -2.2, -0.6, 0.9, 5.4, 1.2).box(P, gd, -0.7, -3.4, -0.8, 1.4, 1.3, 1.6).box(P, gd, -0.5, -3.7, -0.55, 1, 0.3, 1.1)
      .box(P, gd, -0.75, 3.2, -1.3, 1.5, 0.7, 2.7).box(P, gd, -0.55, 3.9, 0.5, 1.1, 0.8, 1.1).box(P, mat("lampRed"), 0.75, 3.4, -0.2, 0.06, 0.3, 0.3).box(P, mat("lampRed"), -0.81, 3.4, -0.2, 0.06, 0.3, 0.3);
    const N = 10, L = 16.6; for (let i = 0; i < N; i++) { const t = i / N, y = 3.9 + t * L, z = -1.5 * t * t, w = 1.5 - 0.5 * t * t, wave = i % 2 ? 0.55 : 0.32;   // the curve leans back from the edge (the edge is on +z)
      b.box(P, bl, -0.22, y, z - 0.75, 0.44, L / N + 0.02, w).box(P, ed, -0.16, y, z - 0.75 + w - 0.02, 0.32, L / N + 0.02, 0.22).box(P, ed, -0.24, y, z - 0.75 + w - wave, 0.48, L / N + 0.02, wave - 0.1); }
    b.box(P, bl, -0.2, 3.9 + L, -2.2, 0.4, 0.9, 0.7).box(P, ed, -0.15, 3.9 + L, -1.55, 0.3, 0.6, 0.2);
  },
  // 날갯짓: a short steel rod carrying a rounded cyan head crossed by two pairs of yellow bands, a fairy's green wings
  // of light standing from it
  wingbeat(b, P) {
    const rod = mat("w_wb_r", { base: "#70727e", amt: 0.05 }), cr = mat("w_wb_c", { base: "#5ce8e0", emissive: true, amt: 0.04 }), yl = mat("w_wb_y", { base: "#f4e020", emissive: true }), w = mat("w_wb_w", { base: "#8af8c8", emissive: true, alpha: 0.6 }), w2 = mat("w_wb_w2", { base: "#c8ffe8", emissive: true, alpha: 0.5 });
    b.box(P, rod, -0.35, -2.4, -0.35, 0.7, 11, 0.7).box(P, mat("steel"), -0.55, -2.8, -0.55, 1.1, 0.5, 1.1).box(P, mat("steel"), -0.6, 8.4, -0.6, 1.2, 0.6, 1.2);
    [[3.4, 2.4], [5.2, 3.4], [6.2, 4], [6.4, 4.2], [6.2, 4], [5.2, 3.4], [3.4, 2.4]].forEach(([wd, dp], i) => b.box(P, cr, -wd / 2, 9 + i * 0.8, -dp / 2, wd, 0.82, dp));
    for (const sg of [-1, 1]) for (const o of [0, 1]) b.box(P, yl, sg * (1.1 + o * 0.95) - 0.22, 9.2, -2.14, 0.44, 5.2, 4.28, { r: [0, 0, sg * 14] });
    for (const sg of [-1, 1]) { b.box(P, w, sg * 1.9 - 1.3, 14.2, -0.15, 2.6, 4.6, 0.3, { r: [0, 0, -sg * 24] }).box(P, w2, sg * 2.2 - 0.7, 15, -0.2, 1.4, 3, 0.4, { r: [0, 0, -sg * 24] }).box(P, w, sg * 3 - 0.9, 13.4, -0.1, 1.8, 2.6, 0.2, { r: [0, 0, -sg * 50] }); }
  },
  // 소다: a heavy pistol — purple slide scrawled in pink under a black top, a black grip with pink stripes
  soda(b, P) {
    const pu = mat("w_soda_p", { base: "#6a2ac8", amt: 0.06 }), pd = mat("w_soda_pd", { base: "#3a1670", amt: 0.06 }), pk = mat("v_pink", { base: "#f0c8f0", emissive: true }), mg = mat("w_soda_m", { base: "#c040d0", emissive: true }), dk = mat("dark"), bk = mat("w_soda_k", { base: "#17141c", amt: 0.05 });
    b.box(P, bk, -0.6, -1.8, -0.9, 1.2, 4.2, 2).box(P, pu, -0.75, 2.2, -1.4, 1.5, 2.1, 7.2).box(P, bk, -0.8, 3.9, -1.5, 1.6, 0.5, 7.4).box(P, bk, -0.78, 2.2, -1.5, 1.56, 1.8, 1.3).box(P, dk, -0.35, 2.7, 5.8, 0.7, 0.9, 0.3).box(P, pu, -0.3, 0.8, 0.9, 0.6, 1.4, 1.5).box(P, pu, -0.25, 0.6, 1.1, 0.5, 0.3, 1.6)
      .box(P, pk, 0.75, 2.8, 0.2, 0.1, 0.6, 2.4).box(P, pk, -0.85, 2.8, 0.8, 0.1, 0.6, 2).box(P, pk, 0.75, 3.3, 3, 0.1, 0.35, 1.6).box(P, pk, -0.85, 3.3, 3.2, 0.1, 0.35, 1.4).box(P, bk, -0.3, 4.4, 4.6, 0.6, 0.4, 0.6).box(P, mat("lampRed"), -0.15, 4.4, -1.2, 0.3, 0.12, 0.5);
    for (const y of [-1, -0.2, 0.6]) b.box(P, mg, 0.6, y, -0.5, 0.06, 0.28, 1.2).box(P, mg, -0.66, y, -0.5, 0.06, 0.28, 1.2);
  },
  // 외로움: a long-barrelled grey revolver, its grip wrapped in dark blue fur
  solitude(b, P) {
    const g = mat("w_sol_g", { base: "#6c6a70", amt: 0.06 }), gd = mat("w_sol_d", { base: "#4a484e", amt: 0.06 }), fur = mat("w_sol_f", { base: "#28303e", pat: "wrap", amt: 0.1 });
    b.box(P, fur, -0.65, -2.2, -1.3, 1.3, 4.4, 2.2, { r: [14, 0, 0] }).box(P, g, -0.7, 2, -1.6, 1.4, 2.2, 3.4).box(P, gd, -0.85, 2.2, -0.4, 1.7, 1.8, 1.8).box(P, g, -0.4, 3, 1.6, 0.8, 0.9, 7.6).box(P, gd, -0.3, 2.4, 1.6, 0.6, 0.5, 5).box(P, gd, -0.2, 3.9, 8.4, 0.4, 0.4, 0.5).box(P, gd, -0.3, 4.1, -1.9, 0.6, 0.7, 0.9).box(P, gd, -0.25, 0.9, 0.7, 0.5, 1.2, 1.3);
    for (const y of [2.5, 3.1, 3.7]) b.box(P, gd, 0.85, y - 0.1, -0.2, 0.06, 0.2, 1.4).box(P, gd, -0.91, y - 0.1, -0.2, 0.06, 0.2, 1.4);
  },
  // 오늘의 표정: a pistol sewn from patches of skin — a mouth on its side — on a brown grip with a dark foot
  expression(b, P) {
    const sk = mat("w_exp_s", { base: "#eeb0a8", amt: 0.06 }), skD = mat("w_exp_d", { base: "#c88080", amt: 0.06 }), br = mat("w_exp_b", { base: "#7a3a30", pat: "wrap", amt: 0.08 }), ft = mat("w_exp_f", { base: "#3a3a42", amt: 0.05 }), dk = mat("dark"), lip = mat("w_exp_l", { base: "#b84a40" });
    b.box(P, br, -0.6, -1.2, -1, 1.2, 3.6, 2, { r: [12, 0, 0] }).box(P, ft, -0.8, -2.6, -1.5, 1.6, 1.5, 2.6).box(P, sk, -0.8, 2.2, -1.4, 1.6, 2.4, 3.2).box(P, skD, -0.75, 2.4, 1.8, 1.5, 2.2, 2.2).box(P, sk, -0.8, 2.2, 4, 1.6, 2.4, 2.4).box(P, dk, -0.3, 3, 6.3, 0.6, 0.8, 0.2).box(P, br, -0.25, 0.9, 0.9, 0.5, 1.2, 1.3);
    for (const sd of [0.81, -0.87]) { b.box(P, lip, sd, 2.7, 1.6, 0.06, 0.5, 1.6).box(P, dk, sd, 2.9, 1.9, 0.07, 0.12, 1).box(P, dk, sd, 3.7, -0.6, 0.06, 0.3, 0.3).box(P, dk, sd, 3.7, 4.8, 0.06, 0.3, 0.3).box(P, mat("lampRed"), sd, 3.9, 3.4, 0.06, 0.2, 0.3); }
  },
  // 비명쐐기: a crossbow bound in black hair — banded wooden limbs swept back, a long black bolt on the stock
  wedge(b, P) {
    const wd = mat("w_wdg_w", { base: "#8a785a", pat: "wood", amt: 0.08 }), bk = mat("w_wdg_k", { base: "#15131a", pat: "wrap", amt: 0.08 }), dk = mat("dark"), st = mat("steel");
    b.box(P, bk, -0.6, -1.8, -1, 1.2, 3.8, 1.8, { r: [10, 0, 0] }).box(P, wd, -0.7, 2, -3.4, 1.4, 1.6, 9).box(P, bk, -0.8, 1.9, -1.6, 1.6, 1.8, 4.4).box(P, wd, -0.6, 2.2, 5.4, 1.2, 1.2, 2).box(P, dk, -0.18, 3.5, -1, 0.36, 0.36, 9.6).box(P, dk, -0.3, 3.4, 8.4, 0.6, 0.6, 1.6).box(P, bk, -0.25, 0.9, 0.9, 0.5, 1.2, 1.3);
    for (const sx of [-1, 1]) { b.box(P, wd, sx * 2.2 - 1.9, 2.3, 5, 3.8, 0.9, 1.2, { r: [0, sx * -24, 0] }).box(P, wd, sx * 5.2 - 1.6, 2.3, 3.2, 3.2, 0.8, 1, { r: [0, sx * -48, 0] }).box(P, dk, sx * 3.4 - 0.1, 2.7, -0.4, 0.2, 0.15, 4.6, { r: [0, sx * 34, 0] }); for (let i = 0; i < 3; i++) b.box(P, bk, sx * (1.6 + i * 1.7) - 0.25, 2.1, 4.6 - i * 0.8, 0.5, 1.3, 1.5, { r: [0, sx * -30, 0] }); }
    for (let i = 0; i < 4; i++) b.box(P, bk, -0.85 + (i % 2) * 1.5, 0.6 - i * 0.2, -2.6 + i * 1.6, 0.2, 1.4, 0.2);
  },
  // 뿔: a black spear whose head is a ball of small eyes between two curved horns hung with magenta flowers
  horn(b, P) {
    const sh = mat("w_bat", { base: "#1e1e26", amt: 0.07 }), hn = mat("b_horn", { base: "#8a8c70", amt: 0.06 }), fl = mat("b_flower", { base: "#c8287c", emissive: true, amt: 0.05 }), ew = mat("a_eyeW", { base: "#eeeae4", amt: 0.03 }), gr = mat("b_iris", { base: "#3a8a4a" }), red = mat("lampRed"), dk = mat("dark");
    b.box(P, sh, -0.4, -6, -0.4, 0.8, 18, 0.8).box(P, dk, -0.55, -6.6, -0.55, 1.1, 0.8, 1.1).box(P, red, -0.5, 9, -0.5, 1, 0.3, 1).box(P, red, -0.5, 9.8, -0.5, 1, 0.3, 1).box(P, sh, -0.9, 10.4, -0.9, 1.8, 1.4, 1.8)
      .box(P, ew, -1.7, 11.6, -1.5, 3.4, 3.2, 3).box(P, ew, -1.3, 11.2, -1.2, 2.6, 4, 2.4).box(P, sh, -0.7, 15, -0.7, 1.4, 1.4, 1.4).box(P, dk, -0.45, 16.2, -0.45, 0.9, 2.6, 0.9).box(P, dk, -0.25, 18.6, -0.25, 0.5, 1.6, 0.5);
    for (let i = 0; i < 9; i++) b.box(P, gr, -1.3 + (i % 3) * 0.95, 11.9 + Math.floor(i / 3) * 0.95, 1.5, 0.6, 0.6, 0.1).box(P, gr, -1.3 + (i % 3) * 0.95, 11.9 + Math.floor(i / 3) * 0.95, -1.6, 0.6, 0.6, 0.1);
    for (const sx of [-1, 1]) { b.box(P, hn, sx * 2.6 - 0.6, 12.6, -0.6, 1.2, 2.6, 1.2, { r: [0, 0, sx * -50] }).box(P, hn, sx * 4.2 - 0.5, 14.2, -0.5, 1, 2.6, 1, { r: [0, 0, sx * -14] }).box(P, hn, sx * 4 - 0.4, 16.4, -0.4, 0.8, 2, 0.8, { r: [0, 0, sx * 30] });
      for (const [x, y, sz] of [[3.2, 12.4, 0.9], [4.9, 14.6, 0.8], [4.4, 17, 0.7], [2.9, 18, 0.6]]) b.box(P, fl, sx * x - sz / 2, y, -sz / 2, sz, sz, sz); }
  },
  // 손목긋개: a broad red blade with a notched back, a wooden guard, a bandaged hilt stained with blood (edge on +z)
  wrist(b, P) {
    const rd = mat("w_wr_r", { base: "#c01818", amt: 0.05 }), rdD = mat("w_wr_d", { base: "#3a1014", amt: 0.05 }), wd = mat("w_wr_w", { base: "#c89858", pat: "wood", amt: 0.07 }), bd = mat("w_wr_b", { base: "#d8a070", pat: "wrap", amt: 0.07 }), bl = mat("lampRed");
    b.box(P, bd, -0.55, -2.4, -0.7, 1.1, 4.8, 1.4).box(P, wd, -0.7, -3.2, -0.9, 1.4, 0.9, 1.8).box(P, wd, -0.8, 2.4, -1.7, 1.6, 0.8, 3.4).box(P, bl, 0.56, -1, -0.3, 0.05, 0.9, 0.5).box(P, bl, -0.61, 0.6, 0, 0.05, 0.7, 0.5)
      .box(P, rd, -0.3, 3.2, -1.2, 0.6, 8.4, 2.3).box(P, rdD, -0.32, 3.2, 0.9, 0.64, 8.2, 0.5).box(P, rd, -0.3, 11.6, -1, 0.6, 1.2, 1.7).box(P, rd, -0.3, 12.8, -0.6, 0.6, 1, 1.1);
    for (let i = 0; i < 6; i++) b.box(P, rdD, -0.32, 4 + i * 1.3, -1.55, 0.64, 0.7, 0.4);
  },
  // 벚꽃: a folding fan spread upward and forward — dark ribs from a green rivet, crimson leaves, a pale blossom on each
  cherry(b, P) {
    const rib = mat("w_ch_rib", { base: "#3a1020", amt: 0.06 }), leaf = mat("w_ch_leaf", { base: "#c8204a", pat: "cloth", amt: 0.06 }), leafD = mat("w_ch_leafD", { base: "#8a1434", amt: 0.05 }), pk = mat("w_ch_pk", { base: "#f8a8c8", amt: 0.03 }), gem = mat("w_ch_gem", { base: "#3ad890", emissive: true });
    b.box(P, rib, -0.45, -2.4, -0.6, 0.9, 3, 1.2).box(P, gem, -0.6, -0.3, -0.5, 1.2, 1, 1);
    for (let i = 0; i < 7; i++) { const a = -51 + i * 17, r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);   // spread flat toward the one who holds it
      b.box(P, rib, s * 3.4 - 0.25, c * 3.4 - 3.4, -0.2, 0.5, 6.8, 0.4, { r: [0, 0, -a] })
        .box(P, i % 2 ? leafD : leaf, s * 7.2 - 1.15, c * 7.2 - 2.6, -0.14, 2.3, 5.2, 0.28, { r: [0, 0, -a] })
        .box(P, pk, s * 7.6 - 0.5, c * 7.6 - 0.5, -0.2, 1, 1, 0.4, { r: [0, 0, -a + 45] }); }
  },
  // 4번째 성냥불: a grey cannon casing clamped round a great matchstick, the burnt head forward, a red dial on the breech
  match(b, P) {
    const gr = mat("w_mt_g", { base: "#b8b8bc", pat: "plate", amt: 0.05 }), gd = mat("w_mt_d", { base: "#5a5c62", amt: 0.06 }), wood = mat("sg_wood", { base: "#5a3a24", pat: "wood", amt: 0.1 }), ch = mat("w_mt_c", { base: "#1c1a1c", amt: 0.1 }), rd = mat("lampRed");
    b.box(P, wood, -0.8, -2.6, -1, 1.6, 4, 1.8, { r: [16, 0, 0] }).box(P, wood, -0.9, 1.6, -4.6, 1.8, 1.8, 15).box(P, ch, -1.1, 1.4, 10.2, 2.2, 2.2, 2.6)
      .box(P, gr, -1.6, 0.8, -3.6, 3.2, 3.6, 4.4).box(P, gd, -1.7, 1.2, 0.8, 3.4, 2.8, 1).box(P, gr, -1.5, 0.9, 1.8, 3, 3.2, 3.6).box(P, gd, -1.3, 1.1, 5.4, 2.6, 2.8, 0.8).box(P, gr, -1.4, 1, 6.2, 2.8, 3, 3.6)
      .box(P, gd, -1.75, 1.8, -2.8, 0.2, 1.8, 1.8).box(P, rd, -1.82, 2.2, -2.4, 0.12, 1, 1).box(P, gd, 1.55, 1.8, -2.8, 0.2, 1.8, 1.8).box(P, rd, 1.7, 2.2, -2.4, 0.12, 1, 1).box(P, gd, -0.3, 4.4, 2.4, 0.6, 0.6, 2);
  },
  // 어딘가의 조각: a black shaft streaked orange, yellow and violet, a broad head of magenta round an orange core
  fragment(b, P) {
    const sh = mat("w_fr_s", { base: "#141018", amt: 0.08 }), og = mat("w_fr_o", { base: "#f08a20", emissive: true }), yl = mat("w_fr_y", { base: "#f4d040", emissive: true }), vi = mat("w_fr_v", { base: "#a040e0", emissive: true }), mg = mat("w_fr_m", { base: "#e8287c", emissive: true }), rd = mat("w_fr_r", { base: "#d83a30", emissive: true });
    b.box(P, sh, -0.45, -9, -0.45, 0.9, 26, 0.9).box(P, vi, -0.5, -4, -0.5, 1, 5, 1).box(P, og, -0.5, 5, -0.5, 1, 3, 1).box(P, yl, -0.5, 8, -0.5, 1, 3.4, 1).box(P, rd, -0.4, -10.6, -0.4, 0.8, 1.6, 0.8)
      .box(P, mg, -1.9, 17, -0.4, 3.8, 3, 0.8).box(P, mg, -1.5, 20, -0.4, 3, 2.6, 0.8).box(P, mg, -1, 22.6, -0.35, 2, 2.2, 0.7).box(P, mg, -0.5, 24.8, -0.3, 1, 2, 0.6).box(P, og, -0.8, 17.6, -0.5, 1.6, 5.4, 1).box(P, sh, -2.3, 16.4, -0.45, 4.6, 0.8, 0.9);
  },
  // 부리: a white pistol splashed red along the slide, a grey grip
  beak(b, P) {
    const wh = mat("w_bk_w", { base: "#f0f0f4", pat: "plate", amt: 0.04 }), gr = mat("w_bk_g", { base: "#8a94a8", amt: 0.06 }), rd = mat("w_bk_r", { base: "#c82020", amt: 0.06 });
    b.box(P, gr, -0.6, -2.2, -1.2, 1.2, 4.2, 2, { r: [14, 0, 0] }).box(P, wh, -0.7, 2, -1.6, 1.4, 2.2, 9.6).box(P, gr, -0.5, 1.6, 0.2, 1, 0.6, 1.6).box(P, gr, -0.25, 0.9, 0.7, 0.5, 1, 1.2)
      .box(P, rd, -0.76, 2.6, 0.6, 1.52, 1.4, 2.4).box(P, rd, -0.76, 2.2, 1.6, 1.52, 0.6, 1.6).box(P, rd, -0.76, 3.4, 3, 1.52, 0.5, 1.2).box(P, gr, -0.3, 4.2, 7, 0.6, 0.4, 0.6).box(P, mat("dark"), -0.3, 2.7, 8, 0.6, 0.7, 0.1);
  },
  // 너무 귀여워!!!: a great white paw over the fist, four pale claws
  cute(b, P) {
    const wh = mat("w_cu_w", { base: "#f6f4f0", pat: "hair", amt: 0.05 }), pad = mat("w_cu_p", { base: "#e8b0b0", amt: 0.04 }), cl = mat("w_cu_c", { base: "#d8d0b0", amt: 0.05 }), dk = mat("w_cu_d", { base: "#3a3a44", amt: 0.05 });
    b.box(P, dk, -1.6, -3, -1.6, 3.2, 1.6, 3.2).box(P, wh, -2.4, -1.6, -2.2, 4.8, 5, 4.4).box(P, wh, -2.8, 0.2, -2.6, 5.6, 3.4, 5.2).box(P, pad, -1.4, 0.6, 2.6, 2.8, 2, 0.2);
    for (let i = 0; i < 4; i++) b.box(P, wh, -2.7 + i * 1.4, 3.2, -1.2, 1.2, 1.6, 2.4).box(P, cl, -2.4 + i * 1.4, 4.6, -0.2, 0.6, 2, 0.8, { r: [18, 0, 0] });
  },
  // 황홀한 꿈: a short staff, at its end the rooster's red head on a puff of wool
  dream(b, P) {
    const st = mat("w_dr_s", { base: "#7a5ab0", amt: 0.06 }), wl = mat("w_dr_w", { base: "#f0ead8", pat: "hair", amt: 0.05 }), rd = mat("w_dr_r", { base: "#d84a4a", amt: 0.05 }), pu = mat("w_dr_p", { base: "#b89ad8", amt: 0.05 }), yl = mat("w_dr_y", { base: "#f0c840", emissive: true }), dk = mat("dark");
    b.box(P, st, -0.4, -2.6, -0.4, 0.8, 9, 0.8).box(P, wl, -2, 6, -2, 4, 3.6, 4).box(P, wl, -2.6, 6.8, -1.4, 5.2, 2.2, 2.8).box(P, wl, -1.4, 6.8, -2.6, 2.8, 2.2, 5.2)
      .box(P, pu, -1.2, 9.4, -0.6, 2.4, 1.6, 3).box(P, rd, -1.4, 10.6, 0.4, 2.8, 2.8, 3.4).box(P, yl, -1.45, 11.6, 2, 2.9, 0.9, 0.9).box(P, dk, -1.5, 11.8, 2.2, 3, 0.4, 0.4).box(P, yl, -0.5, 10.8, 3.8, 1, 0.8, 1.4)
      .box(P, rd, -0.4, 13.4, 0.6, 0.8, 1.4, 1).box(P, rd, -0.4, 13.2, 1.9, 0.8, 1, 0.9).box(P, rd, -0.4, 12.9, -0.5, 0.8, 1.2, 0.8).box(P, rd, -0.5, 9.4, 2.6, 1, 1.4, 0.8);
  },
  // 초롱: a long dark haft, a shaggy white head studded with red teeth, the glowing flower on its stalk
  lantern(b, P) {
    const k = mat("w_ln_k", { base: "#1e1e24", amt: 0.06 }), wl = mat("w_ln_w", { base: "#f0e8e4", pat: "hair", amt: 0.07 }), th = mat("w_ln_t", { base: "#d84030", amt: 0.05 }), gl = mat("w_ln_g", { base: "#c8f060", emissive: true }), pt = mat("w_ln_p", { base: "#f4f0c0", emissive: true });
    b.box(P, k, -0.4, -2.4, -0.4, 0.8, 13.6, 0.8).box(P, k, -0.6, -2.8, -0.6, 1.2, 0.6, 1.2).box(P, k, -0.6, 10.6, -0.6, 1.2, 0.5, 1.2)
      .box(P, wl, -4.6, 11, -3, 9.2, 6, 6).box(P, wl, -3.8, 10.2, -3.6, 7.6, 7.6, 7.2).box(P, wl, -5.2, 12, -2.2, 10.4, 4, 4.4);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; b.box(P, th, Math.cos(a) * 4.6 - 0.5, 13.6 + Math.sin(a) * 3 - 0.5, 3.4, 1, 1.4, 0.9, { r: [0, 0, (a * 180) / Math.PI - 90] }).box(P, th, Math.cos(a + 0.4) * 4.4 - 0.5, 13.6 + Math.sin(a + 0.4) * 3 - 0.5, -4.3, 1, 1.4, 0.9); }
    b.box(P, k, -0.2, 18, -0.2, 0.4, 2.6, 0.4).box(P, k, -0.2, 20.4, -0.2, 0.4, 0.4, 2).box(P, gl, -0.9, 19.2, 1.6, 1.8, 1.8, 1.8).box(P, pt, -1.3, 19.6, 2, 2.6, 1, 1).box(P, pt, -0.5, 18.8, 2, 1, 2.6, 1);
  },
  // 벌목: a long dark haft, a broad grey axe head with a toothed gear behind it, the edge bloodied
  logging(b, P) {
    const k = mat("w_lg_k", { base: "#2a2a30", amt: 0.06 }), st = mat("w_lg_s", { base: "#8a8e94", pat: "iron", amt: 0.09 }), sd = mat("w_lg_d", { base: "#55595f", amt: 0.07 }), bl = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
    b.box(P, k, -0.4, -2.4, -0.4, 0.8, 15, 0.8).box(P, k, -0.6, -2.8, -0.6, 1.2, 0.6, 1.2).box(P, sd, -1, 9.6, -1.4, 2, 3.6, 2.8).box(P, sd, -0.5, 10.2, -3, 1, 2.4, 1.6).box(P, sd, -0.5, 10, -4.2, 1, 0.8, 1.2).box(P, sd, -0.5, 12, -4.2, 1, 0.8, 1.2)
      .box(P, st, -0.5, 8.6, 1.4, 1, 5.6, 2.4).box(P, st, -0.45, 7.4, 3.6, 0.9, 8, 2.2).box(P, st, -0.35, 6.4, 5.6, 0.7, 10, 1.4).box(P, bl, -0.3, 6.6, 6.9, 0.6, 9.6, 0.5).box(P, bl, -0.4, 7.6, 4.6, 0.8, 2.4, 1.6);
  },
  // 분쇄기 Mk4: a toothed white disc with red eyes on a slim haft
  grinder(b, P) {
    const k = mat("w_gr_k", { base: "#3a3c44", amt: 0.06 }), wh = mat("w_gr_w", { base: "#f0f0f2", pat: "plate", amt: 0.04 }), st = mat("steel"), rd = mat("lampRed"), bl = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
    b.box(P, k, -0.35, -2.4, -0.35, 0.7, 13, 0.7).box(P, st, -0.6, 10, -0.6, 1.2, 1, 1.2);
    b.box(P, wh, -0.6, 11, -3, 1.2, 6, 6).box(P, wh, -0.6, 12, -3.6, 1.2, 4, 7.2).box(P, wh, -0.6, 10.4, -2, 1.2, 7.2, 4).box(P, rd, 0.6, 14.4, -1.6, 0.15, 1, 0.8).box(P, rd, 0.6, 14.4, 0.8, 0.15, 1, 0.8).box(P, k, 0.6, 13, -0.6, 0.15, 0.4, 1.2);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.box(P, i % 3 ? st : bl, -0.3, 14 + Math.sin(a) * 4.2 - 0.6, Math.cos(a) * 4.2 - 0.6, 0.6, 1.2, 1.2, { r: [45 - (a * 180) / Math.PI, 0, 0] }); }
  },
  // 크리스마스: a heavy club of red, white and green cloth stitched together
  christmas(b, P) {
    const k = mat("w_xm_k", { base: "#3a3a40", amt: 0.06 }), rd = mat("w_xm_r", { base: "#c83030", pat: "cloth", amt: 0.07 }), gn = mat("w_xm_g", { base: "#2e8a3a", pat: "cloth", amt: 0.07 }), wh = mat("w_xm_w", { base: "#eeeae4", pat: "cloth", amt: 0.05 }), th = mat("dark");
    b.box(P, k, -0.45, -2.4, -0.45, 0.9, 8, 0.9).box(P, k, -0.7, -2.8, -0.7, 1.4, 0.6, 1.4).box(P, wh, -1, 5.4, -1, 2, 2, 2).box(P, gn, -1.5, 7.2, -1.5, 3, 2.4, 3).box(P, rd, -2.1, 9.4, -2.1, 4.2, 3.4, 4.2).box(P, wh, -2.4, 12.6, -2.4, 4.8, 2.6, 4.8).box(P, gn, -2.1, 15, -2.1, 4.2, 1.8, 4.2).box(P, rd, -1.5, 16.6, -1.5, 3, 1.2, 3)
      .box(P, gn, -2.2, 10, 0.4, 2, 2, 1.8).box(P, rd, 0.6, 13, -2.5, 1.9, 1.8, 2).box(P, th, -2.15, 12.5, -2.15, 4.3, 0.15, 4.3).box(P, th, -1.55, 9.35, -1.55, 3.1, 0.15, 3.1);
  },
  // 수확: a rake — a rusty bar across the haft, four long curved red-stained tines
  harvest(b, P) {
    const wd = mat("w_hv_w", { base: "#6a4a34", pat: "wood", amt: 0.1 }), ir = mat("w_hv_i", { base: "#7a5a48", pat: "iron", amt: 0.1 }), tn = mat("w_hv_t", { base: "#c8c0b4", amt: 0.05 }), bl = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
    b.box(P, wd, -0.4, -6, -0.4, 0.8, 22, 0.8).box(P, ir, -3.6, 15.4, -0.7, 7.2, 1.6, 1.4);
    for (let i = 0; i < 4; i++) { const x = -3 + i * 2; b.box(P, tn, x - 0.35, 16.8, -0.3, 0.7, 3, 0.7).box(P, tn, x - 0.3, 19.6, 0, 0.6, 2.4, 0.7, { r: [20, 0, 0] }).box(P, bl, x - 0.25, 21.6, 0.9, 0.5, 2, 0.6, { r: [42, 0, 0] }); }
  },
  // 엄숙한 애도: a long black pistol, a white butterfly inlaid along the slide (its twin is white)
  lament(b, P) {
    const bk = mat("w_lm_b", { base: "#16161c", amt: 0.05 }), wh = mat("w_lm_w", { base: "#f2f2f4", amt: 0.03 }), gr = mat("w_lm_g", { base: "#8a8c94", amt: 0.05 });
    b.box(P, bk, -0.6, -2.2, -1.2, 1.2, 4.2, 2, { r: [14, 0, 0] }).box(P, bk, -0.7, 2, -1.8, 1.4, 2.3, 11).box(P, wh, -0.76, 3.6, -1.6, 1.52, 0.4, 10.6).box(P, gr, -0.5, 1.6, 0.2, 1, 0.6, 1.6).box(P, bk, -0.25, 0.9, 0.7, 0.5, 1, 1.2)
      .box(P, wh, -0.76, 2.5, 2, 1.52, 0.9, 1.6).box(P, wh, -0.76, 2.3, 4, 1.52, 1.2, 1.4).box(P, wh, -0.76, 2.7, 3.5, 1.52, 0.3, 0.6).box(P, bk, -0.3, 4.3, 8.2, 0.6, 0.4, 0.6).box(P, gr, -0.3, 2.8, 9.2, 0.6, 0.7, 0.1);
  },
  // 쾌락: a green stalk set with pale thorns, a red flower at its head, a spined bulb below it
  pleasure(b, P) {
    const gn = mat("w_pl_g", { base: "#3e9a3a", amt: 0.07 }), th = mat("w_pl_t", { base: "#e8e0a8", amt: 0.04 }), rd = mat("w_pl_r", { base: "#d82a30", amt: 0.05 }), yl = mat("w_pl_y", { base: "#f0c830", emissive: true }), k = mat("w_gr_k", { base: "#3a3c44", amt: 0.06 });
    b.box(P, k, -0.35, -6, -0.35, 0.7, 10, 0.7).box(P, gn, -0.5, 4, -0.5, 1, 12, 1).box(P, gn, -1.3, 13.4, -1.3, 2.6, 3, 2.6);
    for (let i = 0; i < 6; i++) { const a = i * 2.1, y = 5 + i * 1.5; b.box(P, th, Math.cos(a) * 0.9 - 0.2, y, Math.sin(a) * 0.9 - 0.2, 0.4, 0.4, 1.4, { r: [0, (-a * 180) / Math.PI + 90, 0] }); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; b.box(P, rd, Math.cos(a) * 2.6 - 1.3, 17.4, Math.sin(a) * 2.6 - 1.3, 2.6, 0.9, 2.6).box(P, th, Math.cos(a) * 1.6 - 0.2, 14.2, Math.sin(a) * 1.6 - 0.2, 0.4, 1.2, 0.4); }
    b.box(P, yl, -1.1, 17.8, -1.1, 2.2, 1.2, 2.2).box(P, rd, -1.6, 19, -1.6, 3.2, 0.8, 3.2).box(P, yl, -0.6, 19.6, -0.6, 1.2, 0.8, 1.2);
  },
  // 시선: a long dark pole, at its end a black disc ringed with red-tipped teeth
  gaze(b, P) {
    const k = mat("w_gz_k", { base: "#2a3438", amt: 0.06 }), dk = mat("w_gz_d", { base: "#141418", amt: 0.05 }), rd = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 }), eye = mat("sf_eye", { base: "#c8ccd4", emissive: true });
    b.box(P, k, -0.35, -6, -0.35, 0.7, 20, 0.7).box(P, dk, -0.5, 14, -3, 1, 6, 6).box(P, dk, -0.5, 13, -2, 1, 8, 4).box(P, dk, -0.5, 15, -4, 1, 4, 8).box(P, eye, 0.5, 16.4, -0.8, 0.15, 1.2, 1.6);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box(P, i % 2 ? rd : dk, -0.25, 17 + Math.sin(a) * 4.6 - 0.6, Math.cos(a) * 4.6 - 0.6, 0.5, 1.2, 1.2, { r: [45 - (a * 180) / Math.PI, 0, 0] }); }
  },
  // 피의 욕망: a short dark grip, a broad red axe blade
  desire(b, P) {
    const k = mat("w_ds_k", { base: "#2a2428", amt: 0.06 }), rd = mat("rs_rd", { base: "#e01828", amt: 0.04 }), dk = mat("rs_dk", { base: "#5a0810", amt: 0.05 }), hi = mat("w_ds_h", { base: "#f4c8cc", amt: 0.03 });
    b.box(P, k, -0.45, -2.4, -0.45, 0.9, 9, 0.9).box(P, k, -0.6, 5.6, -0.8, 1.2, 2.6, 1.6).box(P, rd, -0.4, 4.4, 0.8, 0.8, 5, 2.4).box(P, rd, -0.35, 3.2, 3, 0.7, 7.4, 2.2).box(P, rd, -0.3, 2.2, 5, 0.6, 9.4, 1.4).box(P, hi, -0.25, 2.4, 6.3, 0.5, 9, 0.4).box(P, dk, -0.42, 5.4, 1.6, 0.84, 2, 2.6);
  },
  pistol(b, P) { const m = mat("w_pistol", { base: "#1e1c28", amt: 0.06 }); b.box(P, m, -0.5, -1.8, -0.7, 1, 3.9, 1.5).box(P, m, -0.6, 2, -0.9, 1.2, 1.6, 5.4).box(P, mat("steel"), -0.3, 2.4, 4.5, 0.6, 0.7, 0.5).box(P, m, -0.25, 3.6, 3.6, 0.5, 0.4, 0.5).box(P, m, -0.25, 0.8, 0.6, 0.5, 1.2, 1.2); },
};
// E.G.O gifts as small objects (UI pictures)
const G = {
  penitence(b, P) { const th = mat("w_thorn", { base: "#5a1c18", amt: 0.1 }), thr = mat("a_thornR", { base: "#9a2c24", amt: 0.08 }); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, x = Math.cos(a) * 6, z = Math.sin(a) * 4; b.box(P, i % 2 ? thr : th, x - 1.1, 3 + (i % 3) * 0.4, z - 1.1, 2.2, 1.6, 2.2); if (i % 2) b.box(P, th, x * 1.2 - 0.35, 3.6, z * 1.2 - 0.35, 0.7, 2.6, 0.7, { r: [Math.sin(a) * 40, 0, -Math.cos(a) * 40] }); } },
  redeyes(b, P) { const dk = mat("dark"), ln = mat("g_lens", { base: "#8a8c9c", amt: 0.03 }); b.box(P, dk, -6.4, 2, 0, 5.6, 4.4, 0.8).box(P, dk, 0.8, 2, 0, 5.6, 4.4, 0.8).box(P, ln, -5.7, 2.7, 0.5, 4.2, 3, 0.5).box(P, ln, 1.5, 2.7, 0.5, 4.2, 3, 0.5).box(P, dk, -0.8, 4.2, 0, 1.6, 0.8, 0.8).box(P, dk, -6.6, 4.6, -5, 0.6, 0.8, 5).box(P, dk, 6, 4.6, -5, 0.6, 0.8, 5); },
  regret(b, P) { const k = mat("w_reg_k", { base: "#1e1e26", amt: 0.06 }), st = mat("steel"); b.box(P, k, -8, 2, -0.6, 16, 3.2, 1.2).box(P, st, -1.8, 1.6, 0.4, 3.6, 4, 0.5).box(P, k, -1, 2.4, 0.8, 2, 2.4, 0.3).box(P, st, 4, 2.6, 0.5, 2, 2, 0.4); },
  wingbeat(b, P) { const c = mat("w_wb_c", { base: "#5ce8e0", emissive: true, amt: 0.04 }), hi = mat("o_orbHi", { base: "#e8f6ff", emissive: true }); b.box(P, c, -3, 1, -2, 6, 6, 4).box(P, c, -2, 0, -1.4, 4, 8, 2.8).box(P, c, -4, 2, -1.4, 8, 4, 2.8).box(P, hi, -1.8, 5, 2, 1.4, 1.4, 0.3); },
  soda(b, P) { const sk = mat("g_skin", { base: "#f2ccb0", amt: 0.02 }), dk = mat("dark"); b.box(P, sk, -6, 0, 0, 12, 6, 0.6); for (const [x, y] of [[-4, 4], [-2.4, 3], [-0.8, 4.2], [0.8, 3], [2.4, 4.2], [4, 3.2], [-3.2, 1.6], [-1.2, 1.2], [1, 1.6], [3, 1.2], [-4.6, 2.4], [4.8, 1.8]]) b.box(P, dk, x, y, 0.6, 0.7, 0.9, 0.2); },
  solitude(b, P) { const dk = mat("dark"), gl = mat("g_lensW", { base: "#d8dcec", amt: 0.03 }), st = mat("steel"); b.box(P, st, -6, 2, 0, 5, 4, 0.5).box(P, st, 1, 2, 0, 5, 4, 0.5).box(P, gl, -5.4, 2.6, 0.3, 3.8, 2.8, 0.4).box(P, gl, 1.6, 2.6, 0.3, 3.8, 2.8, 0.4).box(P, st, -1, 4, 0, 2, 0.6, 0.5).box(P, st, -6.2, 4.4, -5, 0.5, 0.6, 5).box(P, st, 5.7, 4.4, -5, 0.5, 0.6, 5).box(P, dk, -5, 1.2, 0.3, 0.3, 1, 0.2); },
  horn(b, P) { const hn = mat("b_horn", { base: "#8a8c70", amt: 0.06 }), fl = mat("b_flower", { base: "#c8287c", emissive: true, amt: 0.05 }); for (const sx of [-1, 1]) { b.box(P, hn, sx * 3 - 0.9, 0, -0.9, 1.8, 3.4, 1.8, { r: [0, 0, sx * -20] }).box(P, hn, sx * 4.6 - 0.7, 3, -0.7, 1.4, 3, 1.4, { r: [0, 0, sx * -44] }).box(P, hn, sx * 6.6 - 0.5, 4.6, -0.5, 1, 2.4, 1, { r: [0, 0, sx * -80] }); b.box(P, fl, sx * 5 - 1, 5.4, -1, 2, 2, 2).box(P, fl, sx * 7.4 - 0.8, 3.6, -0.8, 1.6, 1.6, 1.6); } },
  expression(b, P) { const sk = mat("s_mask", { base: "#e8c8a8", amt: 0.04 }), dk = mat("dark"); b.box(P, sk, -4.6, 0, 0, 9.2, 10, 0.8).box(P, dk, -3.2, 5.6, 0.8, 2, 1.8, 0.2).box(P, dk, 1.2, 5.6, 0.8, 2, 1.8, 0.2).box(P, dk, -2, 2.2, 0.8, 4, 0.8, 0.2).box(P, dk, -2.6, 2.8, 0.8, 0.8, 0.7, 0.2).box(P, dk, 1.8, 2.8, 0.8, 0.8, 0.7, 0.2); },
  wrist(b, P) { const bd = mat("w_wr_b", { base: "#d8a070", pat: "wrap", amt: 0.07 }), bl = mat("lampRed"); b.box(P, bd, -3, 0, -2, 6, 5, 4).box(P, bd, -3.3, 1.2, -2.3, 6.6, 0.8, 4.6).box(P, bd, -3.3, 3.2, -2.3, 6.6, 0.8, 4.6).box(P, bl, -1.4, 2.1, 2.3, 2.8, 0.5, 0.1); },
  cherry(b, P) { const cb = mat("w_ch_leafD", { base: "#8a1434", amt: 0.05 }), pk = mat("w_ch_pk", { base: "#f8a8c8", amt: 0.03 }), ct = mat("g_ch_c", { base: "#c81860" }), gn = mat("w_ch_gem", { base: "#3ad890", emissive: true });
    b.box(P, cb, -7, 5, 0, 9, 1.6, 0.7); for (let i = 0; i < 7; i++) b.box(P, cb, -6.8 + i * 1.3, 0.6 + i * 0.2, 0, 0.7, 4.6 - i * 0.2, 0.6);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; b.box(P, pk, 3.6 + Math.cos(a) * 2.6 - 1.5, 5.4 + Math.sin(a) * 2.6 - 1.5, 0.4, 3, 3, 0.6, { r: [0, 0, 45 + i * 72] }); }
    b.box(P, ct, 2.8, 4.6, 0.9, 1.6, 1.6, 0.4).box(P, gn, 4.6, 0.4, 0.3, 0.9, 2.2, 0.5).box(P, pk, 4.4, -1.2, 0.3, 1.3, 1.6, 0.5); },
  match(b, P) { const wood = mat("sg_wood", { base: "#5a3a24", pat: "wood", amt: 0.1 }), tip = mat("sg_tip", { base: "#c83020", amt: 0.06 }), f1 = mat("sg_f1", { base: "#ff8a20", emissive: true }), f2 = mat("sg_f2", { base: "#ffe07a", emissive: true });
    b.box(P, wood, -6, 2, -0.6, 10, 1.2, 1.2).box(P, tip, 3.6, 1.5, -1.1, 2.4, 2.2, 2.2).box(P, f1, 3.8, 3.6, -0.9, 2, 2.6, 1.8).box(P, f2, 4.2, 3.8, -0.5, 1.2, 1.8, 1).box(P, f1, 4.4, 6, -0.5, 0.9, 1.4, 0.9); },
  fragment(b, P) { const a = mat("uf_a1", { base: "#e8287c", emissive: true }), o = mat("uf_a0", { base: "#f08a20", emissive: true }), dk = mat("uf_leg", { base: "#0c0a10", amt: 0.06 });
    const heart = (m, x, y, z, s) => b.box(P, m, x - 1.7 * s, y + 0.5 * s, z, 1.6 * s, 1.6 * s, 0.6).box(P, m, x + 0.1 * s, y + 0.5 * s, z, 1.6 * s, 1.6 * s, 0.6).box(P, m, x - 1.7 * s, y - 0.6 * s, z, 3.4 * s, 1.3 * s, 0.6).box(P, m, x - 1 * s, y - 1.6 * s, z, 2 * s, 1.1 * s, 0.6).box(P, m, x - 0.4 * s, y - 2.3 * s, z, 0.8 * s, 0.8 * s, 0.6);
    heart(dk, -0.6, 5, -0.3, 2.35); heart(a, -0.6, 5, 0, 2); heart(dk, 2.6, 2.4, 0.5, 1.35); heart(o, 2.6, 2.4, 0.8, 1.1); },
  beak(b, P) { const gd = mat("g_bk_g", { base: "#e8c040", amt: 0.04 }), dk = mat("g_bk_d", { base: "#3a3a44", amt: 0.05 }); for (let i = 0; i < 11; i++) { const a = Math.PI + (i / 10) * Math.PI; b.box(P, gd, Math.cos(a) * 5 - 0.6, 7 + Math.sin(a) * 5 - 0.6, 0, 1.2, 1.2, 1.2); } b.box(P, dk, -1.2, -0.4, -0.1, 2.4, 2.2, 1.4).box(P, dk, -0.7, -1.8, 0.1, 1.4, 1.6, 1).box(P, dk, -0.3, -2.8, 0.3, 0.6, 1.2, 0.6); },
  cute(b, P) { const wh = mat("w_cu_w", { base: "#f6f4f0", pat: "hair", amt: 0.05 }), dk = mat("dark"); b.box(P, dk, -3.6, -0.3, -0.3, 7.2, 8.6, 0.6).box(P, wh, -3, 2, 0, 6, 6, 1).box(P, wh, -2.2, 0.6, 0, 4.6, 1.6, 1).box(P, wh, -3.2, 5, 0, 4, 3, 1).box(P, wh, 0, 0, 0, 2.6, 1.2, 1); },
  dream(b, P) { const hn = mat("g_dr_h", { base: "#ece4c8", amt: 0.05 }), dk = mat("g_dr_d", { base: "#8a8068", amt: 0.05 }); for (let i = 0; i < 10; i++) { const a = -0.6 + (i / 9) * 4.6, r = 4.6 - i * 0.36; b.box(P, i % 2 ? hn : dk, Math.cos(a) * r - 1, 4 + Math.sin(a) * r - 1, 0, 2.2 - i * 0.08, 2.2 - i * 0.08, 1.4); } },
  lantern(b, P) { const gm = mat("g_ln_g", { base: "#3a1c20", amt: 0.05 }), th = mat("g_ln_t", { base: "#f0d8d0", amt: 0.04 }), rd = mat("w_ln_t", { base: "#d84030", amt: 0.05 }); b.box(P, gm, -6, 3.4, 0, 12, 1.6, 1); for (let i = 0; i < 4; i++) b.box(P, th, -5.4 + i * 2.9, 0.6, 0.2, 2.2, 3, 0.8).box(P, rd, -4.9 + i * 2.9, 0.9, 0.9, 1.2, 1.4, 0.2).box(P, th, -4.8 + i * 2.9, -0.4, 0.2, 1, 1.2, 0.8); },
  logging(b, P) { const rd = mat("g_lg_r", { base: "#c82830", amt: 0.06 }), dk = mat("g_lg_d", { base: "#3a2a2c", amt: 0.06 }), pk = mat("g_lg_p", { base: "#f0b0a8", amt: 0.04 }); b.box(P, rd, -3.4, 2.6, 0, 3.2, 3.2, 1.6).box(P, rd, 0.2, 2.6, 0, 3.2, 3.2, 1.6).box(P, rd, -3.4, 0.6, 0, 6.8, 2.4, 1.6).box(P, rd, -2, -1.2, 0, 4, 2, 1.6).box(P, rd, -0.8, -2.4, 0, 1.6, 1.4, 1.6).box(P, pk, -1.4, 1, 1.6, 2.8, 2.8, 0.3).box(P, dk, -0.6, 1.8, 1.9, 1.2, 1.2, 0.2); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(P, dk, Math.cos(a) * 2.2 - 0.4, 2.4 + Math.sin(a) * 2.2 - 0.4, 1.6, 0.8, 0.8, 0.3); } },
  grinder(b, P) { const st = mat("g_gr_s", { base: "#8a8c94", amt: 0.05 }), gl = mat("g_gr_l", { base: "#9a9ca4", amt: 0.03 }); for (const x of [-4.4, 1]) b.box(P, st, x - 0.3, 1.7, 0, 4, 4, 0.5).box(P, st, x + 0.4, 1, 0, 2.6, 5.4, 0.5).box(P, gl, x + 0.2, 2.2, 0.3, 3, 3, 0.4); b.box(P, st, -1, 3.4, 0, 2, 0.6, 0.5); },
  christmas(b, P) { const rd = mat("w_xm_r", { base: "#c83030", pat: "cloth", amt: 0.07 }), wh = mat("w_xm_w", { base: "#eeeae4", pat: "cloth", amt: 0.05 }), gn = mat("w_xm_g", { base: "#2e8a3a", pat: "cloth", amt: 0.07 }); b.box(P, wh, -4, 0, -2, 8, 2.4, 4).box(P, rd, -3.2, 2.4, -1.6, 6.4, 2.8, 3.2).box(P, wh, -2.6, 5.2, -1.4, 5.2, 1.6, 2.8).box(P, rd, -1.8, 6.8, -1.2, 3.6, 2.4, 2.4).box(P, gn, -1, 9.2, -0.8, 2, 1.6, 1.6); },
  harvest(b, P) { const og = mat("g_hv_o", { base: "#d88a30", amt: 0.05 }), wh = mat("g_hv_w", { base: "#f4f0e8", amt: 0.03 }), dk = mat("dark"); b.box(P, og, -6, 0.6, 0, 5, 5.6, 1.2, { r: [0, 0, 8] }).box(P, og, 1, 0.6, 0, 5, 5.6, 1.2, { r: [0, 0, -8] }).box(P, og, -1.2, 2, 0.2, 2.4, 2.8, 1.4); for (const [x, y] of [[-4.6, 3.6], [-3, 1.6], [3.4, 3.8], [2.2, 1.4], [-0.4, 3]]) b.box(P, wh, x, y, 1.2, 1.3, 1.3, 0.3); },
  lament(b, P) { const bk = mat("w_lm_b", { base: "#16161c", amt: 0.05 }), wh = mat("w_lm_w", { base: "#f2f2f4", amt: 0.03 }); b.box(P, bk, -2.4, -4, 0, 4.8, 12, 1.4).box(P, bk, -3.2, 2, 0, 6.4, 4, 1.4).box(P, bk, -1.8, 8, 0, 3.6, 1.2, 1.4).box(P, wh, -1.6, 3.4, 1.4, 1.2, 1.6, 0.2).box(P, wh, 0.4, 3.4, 1.4, 1.2, 1.6, 0.2).box(P, wh, -1.2, 1.8, 1.4, 0.9, 1.2, 0.2).box(P, wh, 0.3, 1.8, 1.4, 0.9, 1.2, 0.2).box(P, wh, -0.2, 1.6, 1.4, 0.4, 3.4, 0.2); },
  pleasure(b, P) { const bk = mat("g_pl_c", { base: "#1e1e24", amt: 0.05 }), rd = mat("g_pl_r", { base: "#e02838", emissive: true }); for (let i = 0; i < 11; i++) { const a = Math.PI + (i / 10) * Math.PI; b.box(P, bk, Math.cos(a) * 5 - 0.7, 7 + Math.sin(a) * 5 - 0.5, 0, 1.4, 1, 0.8); } b.box(P, rd, -1.3, -1.4, -0.2, 2.6, 2.8, 1.2).box(P, rd, -0.8, -2.6, -0.2, 1.6, 1.4, 1.2).box(P, rd, -0.8, 1.2, -0.2, 1.6, 0.8, 1.2); },
  gaze(b, P) { const fl = mat("sf_flesh", { base: "#c02830", pat: "wrap", amt: 0.1 }), fd = mat("g_gz_d", { base: "#7a1418", amt: 0.07 }); b.box(P, fl, -3, 0, -1.6, 6, 6, 3.2).box(P, fd, -3.4, 5.6, -1.8, 6.8, 1.6, 3.6); for (let i = 0; i < 4; i++) b.box(P, i % 2 ? fl : fd, -3 + i * 1.6, -3.2 - (i % 2), -1, 1.3, 3.6 + (i % 2), 2); b.box(P, fl, 3, 1, -1, 1.4, 3, 2); },
  desire(b, P) { const rd = mat("rs_rd", { base: "#e01828", amt: 0.04 }), dk = mat("rs_dk", { base: "#5a0810", amt: 0.05 }); b.box(P, rd, -6, 2.2, 0, 12, 1.8, 1).box(P, rd, -4.6, 3.8, 0, 3.6, 1.4, 1).box(P, rd, 1, 3.8, 0, 3.6, 1.4, 1).box(P, rd, -4.4, 0.6, 0, 8.8, 1.8, 1).box(P, rd, -2.6, -0.6, 0, 5.2, 1.4, 1).box(P, dk, -5.4, 2.6, 0.9, 10.8, 0.5, 0.2); },
  noise(b, P) { const dk = mat("dark"), cols = ["#e84a9a", "#3ad84a", "#7a3ac8", "#e8e8f0", "#4fc8d0"]; b.box(P, dk, -4, 0, 0, 8, 8, 1); for (let i = 0; i < 9; i++) b.box(P, mat(`n_g${i % 5}b`, { base: cols[i % 5], emissive: true }), -3.2 + (i % 3) * 2.2, 0.8 + Math.floor(i / 3) * 2.2, 1, 1.8, 1.8, 0.3); },
};
export function giftModel(id) { const m = new Model(); (G[id] || G.noise)(m, "root"); return m.build(); }
export function weaponModel(id) { const m = new Model(); (W[id] || W.baton)(m, "root"); const r = m.build(); setWeaponStage(r, 0); return r; }
/** a suit that changes with its weapon's stage (ss0 / ss1 / ss2 parts, e.g. 적안's cloak): one of them shows */
export function setSuitStage(root, st) { const P = root?.userData.parts; if (!P || !P.ss0 || root.userData.suitStage === st) return; root.userData.suitStage = st; for (const k of ["ss0", "ss1", "ss2"]) if (P[k]) P[k].visible = +k[2] === st; }
/** a weapon's stage look (rules.RESOURCES): st0 / st1 / st2 show at that stage only, sa at any stage above 0 */
export function setWeaponStage(root, st) { const P = root?.userData.parts; if (!P || root.userData.stage === st) return; root.userData.stage = st; for (const k of ["st0", "st1", "st2"]) if (P[k]) P[k].visible = +k[2] === st; if (P.sa) P.sa.visible = st > 0; }

// ---------------------------------------------------------------- employees (25.5 units tall — head 8, long legs; face +z)
const SUITS = {
  standard: { coat: "#2e2e3a", pants: "#24242e", shirt: "#eeeef2" }, clerk: { coat: "#6a6878", pants: "#3a3846", shirt: "#dcdae4", tie: "#3a3a48" },
  solitude: { coat: "#c8c4d8", pants: "#6a86b0", knee: "#7a8468" }, horn: { coat: "#1c1c22", pants: "#2a2a30", knee: "#3a2a20" }, wedge: { coat: "#7a6a5a", pants: "#8a7a64", knee: "#1c1c22" },
  expression: { coat: "#3a1a1c", pants: "#3a1a1c", knee: "#e8b8a8" }, cherry: { coat: "#5a1024", pants: "#5a1024", shoe: "#3a2018" }, match: { coat: "#2c2a2e", pants: "#1c1a1e" }, gaze: { coat: "#3a4a4c", pants: "#8a2a30", knee: "#2a3438" }, desire: { coat: "#e01828", pants: "#1c1a1e", shoe: "#e01828" }, logging: { coat: "#4a5248", pants: "#3a403a", knee: "#6a7a5a" }, grinder: { coat: "#f0f0f2", pants: "#e8e8ec", shoe: "#c8c8cc" },
  christmas: { coat: "#c83030", pants: "#eeeae4", knee: "#2e8a3a" }, harvest: { coat: "#c83a3a", pants: "#3a4a9a", shoe: "#3a2a20" }, lament: { coat: "#141418", pants: "#141418" }, pleasure: { coat: "#e8e0b8", pants: "#3e9a3a", knee: "#2e7a2e" }, beak: { coat: "#f0f0f4", pants: "#c82020", knee: "#f0f0f4" }, cute: { coat: "#f6f4f0", pants: "#2c3a78", knee: "#5a4636" },
  dream: { coat: "#f0ead8", pants: "#f0ead8", shoe: "#b8a888" }, lantern: { coat: "#d8d4cc", pants: "#c8c4bc", knee: "#a8a49c" }, fragment: { coat: "#8a3ad0", pants: "#1c1a22" }, wrist: { coat: "#d0a060", pants: "#c89858", knee: "#c01818" },
  penitence: { coat: "#1e2a4a", pants: "#1c2440", knee: "#6a2428" }, redeyes: { coat: "#17131c", pants: "#121016" }, regret: { coat: "#cdbd9c", pants: "#1a1a20" },
  wingbeat: { coat: "#5ccab0", pants: "#4ab89e", knee: "#3a9a86", shoe: "#1c1c24" }, soda: { coat: "#e08a2a", pants: "#2c2a78", shoe: "#d8c820", knee: "#a8a020" }, noise: { coat: "#5cb8a0", pants: "#4a8a7c" }, daredevil: { coat: "#1a1a20", pants: "#141418" },
};
export const suitOf = (m) => SUITS[m.suit] || SUITS[m.clerk ? "clerk" : "standard"];
const HAIR_KIND = { short: "cap", side: "cap", center: "cap", messy: "spiky", spiky: "spiky", curly: "afro", afro: "afro", mohawk: "mohawk", long: "long", wavy: "long", hime: "long", longbang: "cap", bob: "bob", pony: "pony", sidepony: "pony", braid: "pony", twin: "twin", bun: "bun", buzz: "buzz", bald: "bald" };
/** signature of everything that changes a member's model */
export const lookSig = (m) => JSON.stringify([m.look, m.suit, m.weapon, m.gifts, m.armorStage, m.clerk]);
export function employeeModel(m) {
  const L = m.look || {}, S = SUITS[m.suit] || SUITS[m.clerk ? "clerk" : "standard"], M = new Model();
  const skin = colorMat(L.skin || "#f2ccb0", "flat", 0.025), hair = colorMat(L.hairColor || "#42302c", "hair", 0.09), coat = colorMat(S.coat, "cloth"), pants = colorMat(S.pants, "cloth"), shoe = S.shoe ? colorMat(S.shoe, "flat", 0.04) : mat("shoe", { base: "#16161c" });
  const eye = colorMat(L.eyeColor || "#1e1c28", "flat", 0), dark = mat("dark");
  // proportions: legs 10.5, torso 7, head 8 (25.5 tall). The torso, arms and face below are laid out on simpler grids
  // (torso 8..16, head 11×10×10 from y 12) and mapped onto the real ones here.
  { const box0 = M.box.bind(M), sx = 8 / 11, sy = 0.8, sz = 0.76, ty = (y) => 10.5 + (y - 8) * 0.875;
    M.box = (part, mt, x, y, z, w, h, d, o) => part === "head" ? box0(part, mt, x * sx, 17.5 + (y - 12) * sy, z * sz, w * sx, h * sy, Math.max(0.2, d * sz), o?.p ? { ...o, p: [o.p[0] * sx, 17.5 + (o.p[1] - 12) * sy, o.p[2] * sz] } : o)
      : part === "body" || part === "armL" || part === "armR" || part.startsWith("ss") ? box0(part, mt, x, ty(y), z, w, h * 0.875, d, o?.p ? { ...o, p: [o.p[0], ty(o.p[1]), o.p[2]] } : o) : box0(part, mt, x, y, z, w, h, d, o); }
  M.part("body", [0, 10.5, 0]).part("head", [0, 17.5, 0], "body").part("armL", [-4.7, 16.8, 0], "body").part("armR", [4.7, 16.8, 0], "body").part("legL", [-1.8, 10.5, 0]).part("legR", [1.8, 10.5, 0]);
  for (const [g, x] of [["legL", -3.4], ["legR", 0.4]]) M.box(g, pants, x, 1.2, -1.5, 3, 9.6, 3).box(g, pants, x - 0.1, 5.2, -1.6, 3.2, 0.5, 3.2).box(g, shoe, x - 0.1, 0, -1.6, 3.2, S.shoe ? 3 : 1.4, 4.4);
  if (S.knee) { const kn = colorMat(S.knee, "plate", 0.05); for (const [g, x] of [["legL", -3.5], ["legR", 0.3]]) M.box(g, kn, x, 5.4, -1.65, 3.2, 2.2, 3.3); }
  M.box("body", coat, -3.6, 8, -2, 7.2, 8, 4).box("body", coat, -4.6, 14.3, -2.1, 9.2, 1.8, 4.2).box("body", skin, -1.2, 15.6, -1.1, 2.4, 1, 2.2).box("body", colorMat(S.belt || "#16161c"), -3.7, 8, -2.1, 7.4, 1, 4.2);
  for (const [g, x] of [["armL", -5.9], ["armR", 3.6]]) M.box(g, coat, x, 9.4, -1.35, 2.3, 6.4, 2.7).box(g, skin, x + 0.2, 7.8, -1.1, 1.9, 1.7, 2.2);
  const F = 2, band = (c, y, h) => M.box("body", c, -3.75, y, -2.15, 7.5, h, 4.3);   // F: the chest's front face
  const sid = SUITS[m.suit] ? m.suit : "";
  const collar = () => M.box("body", colorMat("#eeeef2"), -1.5, 14.9, -1.6, 3, 1, 3.7), tie = (c = "#c42c34") => M.box("body", colorMat(c), -0.45, 10.6, F + 0.15, 0.9, 4.8, 0.2).box("body", colorMat(c), -0.7, 14.5, F + 0.15, 1.4, 0.8, 0.25);
  if (sid === "penitence") {   // navy, with a dark-red breast and shoulder
    const mr = colorMat("#6a2428", "plate", 0.06), md = colorMat("#4a181c", "flat", 0.05); collar();
    M.box("body", mr, -2.9, 10, F, 5.8, 5, 0.4).box("body", md, -2.3, 10.6, F + 0.4, 4.6, 0.5, 0.15).box("body", md, -0.3, 10.6, F + 0.4, 0.6, 4, 0.15).box("body", mr, -4.75, 13.4, -2.25, 3, 3, 4.5).box("body", mr, -3.8, 8, -2.2, 7.6, 1.6, 4.4);
    M.box("armL", mr, -6.1, 13.2, -1.5, 2.6, 2.8, 3).box("armR", colorMat("#eeeef2"), 3.5, 9.4, -1.45, 2.5, 0.7, 2.9).box("armL", colorMat("#eeeef2"), -6, 9.4, -1.45, 2.5, 0.7, 2.9);
  } else if (sid === "redeyes") {   // a black cloak scattered with red diamonds
    const e = mat("lampRed"), cl = colorMat("#17131c", "cloth", 0.06); collar(); tie();
    M.box("body", cl, -4.6, 8, -2.5, 3.4, 7.4, 5).box("body", cl, 1.2, 8, -2.5, 3.4, 7.4, 5).box("body", cl, -4.9, 4.4, -2.7, 3.6, 4, 5.4).box("body", cl, 1.3, 4.4, -2.7, 3.6, 4, 5.4).box("body", cl, -4.6, 5, -2.9, 9.2, 10.4, 0.6);
    // the cloak's eyes follow 적안's stacks with the weapon (setSuitStage): shut (dull slits) → half open → open and burning
    for (const k of ["ss0", "ss1", "ss2"]) M.part(k, [0, 10.5, 0], "body");
    const shut = colorMat("#4a1a20", "flat", 0.04), half = colorMat("#a0242a", "flat", 0.04);
    for (const [x, y] of [[-3.6, 13], [-2.6, 10.2], [-4, 7.4], [-2.8, 5], [2.4, 12.2], [3.4, 9.4], [2.2, 6.8], [3.3, 4.6]]) {
      M.box("ss0", shut, x - 0.5, y - 0.12, F + 0.5, 1, 0.24, 0.2);
      M.box("ss1", half, x - 0.5, y - 0.3, F + 0.5, 1, 0.6, 0.2).box("ss1", dark, x - 0.15, y - 0.15, F + 0.7, 0.3, 0.3, 0.1);
      M.box("ss2", e, x - 0.5, y - 0.5, F + 0.5, 1, 1, 0.2, { r: [0, 0, 45] }).box("ss2", dark, x - 0.2, y - 0.2, F + 0.7, 0.4, 0.4, 0.1, { r: [0, 0, 45] }); }
    for (const [k, mt, hh] of [["ss0", shut, 0.3], ["ss1", half, 0.6], ["ss2", e, 1]]) for (const sd of [-6.05, 5.75]) M.box(k, mt, sd, 12.4 - hh / 2 + 0.5, -0.5, 0.3, hh, 1);
  } else if (sid === "regret") {   // a pale straitjacket coat hanging open like a cape, cinched with black belts
    const cp = colorMat("#cdbd9c", "cloth", 0.06), k = colorMat("#1a1a20", "flat", 0.06), st = mat("steel"); collar(); tie();
    M.box("body", cp, -4.9, 6.4, -2.6, 3.7, 9, 5.2).box("body", cp, 1.2, 6.4, -2.6, 3.7, 9, 5.2).box("body", cp, -4.9, 6, -2.9, 9.8, 9.4, 0.6).box("body", cp, -5.2, 4.2, -2.7, 3.2, 2.4, 5.2, { r: [0, 0, -12] }).box("body", cp, 2, 4.2, -2.7, 3.2, 2.4, 5.2, { r: [0, 0, 12] });
    for (const y of [12.6, 9.4]) M.box("body", k, -5, y, -2.75, 10, 0.9, 5.5).box("body", st, -4.3, y - 0.15, F + 0.75, 1.2, 1.2, 0.2).box("body", st, 3.1, y - 0.15, F + 0.75, 1.2, 1.2, 0.2);
    for (const g of ["armL", "armR"]) M.box(g, k, g === "armL" ? -6 : 3.5, 9.8, -1.45, 2.5, 0.8, 2.9).box(g, k, g === "armL" ? -6 : 3.5, 12.8, -1.45, 2.5, 0.8, 2.9).box(g, st, g === "armL" ? -6.1 : 5.7, 9.7, -0.5, 0.4, 1, 1);
  } else if (sid === "wingbeat") {   // mint work clothes with a pale apron panel, a yellow armband, wings of light at the shoulder
    const ap = colorMat("#b8c8c2", "plate", 0.04), yl = mat("w_wb_y", { base: "#f4e020", emissive: true }), w = mat("w_wb_w", { base: "#8af8c8", emissive: true, alpha: 0.7 }); collar(); tie("#3a9a86");
    M.box("body", ap, -2.6, 8.6, F, 5.2, 4.6, 0.35).box("body", ap, -3.3, 8.6, F + 0.1, 6.6, 1.4, 0.3).box("body", colorMat("#3a9a86"), -2.2, 10.4, F + 0.35, 4.4, 0.5, 0.15).box("body", ap, -4.75, 14.2, -2.25, 9.5, 0.8, 4.5);
    M.box("armL", yl, -6.05, 11.4, -1.5, 2.6, 1.6, 3).box("armR", colorMat("#eeeef2"), 3.5, 9.4, -1.45, 2.5, 0.7, 2.9).box("armL", colorMat("#eeeef2"), -6, 9.4, -1.45, 2.5, 0.7, 2.9)
      .box("body", w, 2.4, 13.6, -2.6, 4.6, 3.6, 0.3, { r: [0, -20, 25] }).box("body", w, 3, 11.4, -2.6, 3.4, 2.6, 0.3, { r: [0, -20, -10] });
  } else if (sid === "solitude") {   // a pale lavender jacket under an olive breastplate, blue trousers
    const ol = colorMat("#7a8468", "plate", 0.06), od = colorMat("#5c644e", "flat", 0.05); collar();
    M.box("body", ol, -3, 9.4, F, 6, 5.6, 0.45).box("body", od, -2.4, 12.6, F + 0.45, 4.8, 0.5, 0.15).box("body", od, -1.6, 10.2, F + 0.45, 3.2, 1.6, 0.15).box("body", ol, -3.9, 7.4, -2.25, 7.8, 2.2, 4.5).box("body", ol, 2.9, 13.6, -2.2, 1.9, 1.5, 4.4).box("body", ol, -4.8, 13.6, -2.2, 1.9, 1.5, 4.4);
  } else if (sid === "cherry") {   // deep crimson cloth strewn with blossoms, pale and red; white at the collar, the cuffs and the ankles
    const pk = colorMat("#f4a0c0", "flat", 0.03), rd = colorMat("#c82848", "flat", 0.04), wh = colorMat("#f4f0ee"); collar(); tie("#f4f0ee");
    const dot = (g, x, y, z, big, m) => { const s = big ? 1.5 : 0.9; M.box(g, m, x, y + s * 0.3, z, s, s * 0.4, 0.14).box(g, m, x + s * 0.3, y, z, s * 0.4, s, 0.14); };
    for (const [x, y, b, c] of [[-3.6, 12.2, 1, 0], [1.6, 12.8, 0, 1], [-1.2, 10.2, 0, 1], [2, 9.2, 1, 0], [-3.4, 8, 0, 0], [0.2, 7.4, 0, 1]]) dot("body", x, y, F, b, c ? rd : pk);
    for (const [g, x0] of [["armL", -6.05], ["armR", 3.45]]) { M.box(g, wh, x0 - 0.05, 8.2, -1.55, 2.7, 0.9, 3.1); dot(g, x0 + 0.5, 12, 1.5, 1, pk); dot(g, x0 + 1.2, 10, 1.5, 0, rd); }
    for (const [g, x0] of [["legL", -3.4], ["legR", 0.6]]) { dot(g, x0 + 0.3, 5.4, 1.55, 1, pk); dot(g, x0 + 1.5, 3.2, 1.55, 0, rd); dot(g, x0 + 0.2, 1.6, 1.55, 0, pk); M.box(g, wh, x0 - 0.05, 0.9, -1.45, 2.9, 0.7, 3.1); }
  } else if (sid === "match") {   // a charred coat, ash-grey and ragged at the shoulders and hem, a red tie
    const ashM = colorMat("#8a888c", "wrap", 0.12), dkM = colorMat("#141214", "flat", 0.08); collar(); tie("#d82820");
    M.box("body", ashM, -5, 13.2, -2.5, 3.4, 1.8, 5).box("body", ashM, 1.6, 13.2, -2.5, 3.4, 1.8, 5).box("body", dkM, -1.9, 7.4, F, 3.8, 5.2, 0.25);
    for (let i = 0; i < 6; i++) M.box("body", i % 2 ? ashM : dkM, -4.6 + i * 1.6, 5.2 - (i % 3) * 0.5, -2.4, 1.3, 2 + (i % 3) * 0.5, 4.9);
    for (const [g, x0] of [["armL", -6.05], ["armR", 3.45]]) for (let i = 0; i < 3; i++) M.box(g, i % 2 ? dkM : ashM, x0 - 0.1 + i * 0.1, 8 + i * 1.9, -1.6, 2.8, 1.1, 3.2);
  } else if (sid === "fragment") {   // a violet coat over a darker waistcoat, a heart sewn on the sleeve, black trousers
    const vd = colorMat("#5a2090", "plate", 0.05), hm = colorMat("#e8287c"), ho = colorMat("#f08a20"), wh = colorMat("#f4f0ee"); collar(); tie("#2a1040");
    M.box("body", vd, -2.4, 7.2, F, 4.8, 6, 0.3).box("body", colorMat("#3a1060"), -0.3, 7.6, F + 0.3, 0.6, 5, 0.12);
    M.box("armL", hm, -6.2, 10.6, -0.9, 0.2, 1, 1).box("armL", hm, -6.2, 10.6, 0.3, 0.2, 1, 1).box("armL", hm, -6.2, 9.6, -0.9, 0.2, 1.1, 2.2).box("armL", ho, -6.2, 8.8, -0.4, 0.2, 0.9, 1.2).box("armR", wh, 3.4, 8.2, -1.55, 2.7, 0.8, 3.1).box("armL", wh, -6.1, 8.2, -1.55, 2.7, 0.8, 3.1);
  } else if (sid === "beak") {   // white, a red breastplate split down the middle, red at the hips and knees
    const rd = colorMat("#c82020", "plate", 0.06), rdD = colorMat("#8a1414"); collar(); tie("#c82020");
    M.box("body", rd, -2.9, 8.4, F, 5.8, 6.2, 0.45).box("body", rdD, -0.25, 8.6, F + 0.45, 0.5, 5.8, 0.15).box("body", rdD, -2.2, 11.4, F + 0.45, 4.4, 0.4, 0.15).box("body", rd, -3.9, 6.6, -2.25, 7.8, 1.6, 4.5);
  } else if (sid === "cute") {   // a white coat, a brown leather plate at the chest, the blue mark on the shoulder
    const br = colorMat("#5a4636", "plate", 0.07), bl = colorMat("#3a5ac8"); collar(); tie("#2c3a78");
    M.box("body", br, -2.8, 8.6, F, 5.6, 5.4, 0.4).box("body", colorMat("#3e3024"), -2.2, 11.6, F + 0.4, 4.4, 0.5, 0.15).box("armL", bl, -6.15, 11.2, -1, 0.15, 2.4, 2).box("armL", colorMat("#f6f4f0"), -6.2, 11.9, -0.4, 0.15, 1, 0.8);
  } else if (sid === "dream") {   // wool all over, two eyes looking out of it
    const wl = colorMat("#fbf6e8", "wrap", 0.08), g = mat("vd_eG", { base: "#58d878", emissive: true }), p = mat("vd_eP", { base: "#d868c8", emissive: true }), dk = colorMat("#141418"); collar();
    for (const [x, y, w] of [[-4.9, 12.6, 9.8], [-4.4, 9.4, 8.8], [-4.9, 6.4, 9.8]]) M.box("body", wl, x, y, -2.5, w, 2.2, 5);
    for (const [g2, x0] of [["armL", -6.2], ["armR", 3.3]]) M.box(g2, wl, x0, 10.6, -1.7, 2.9, 2.4, 3.4).box(g2, wl, x0, 7.8, -1.7, 2.9, 1.8, 3.4);
    for (const [g2, x0] of [["legL", -3.5], ["legR", 0.5]]) M.box(g2, wl, x0, 2.6, -1.6, 3, 2.4, 3.2);
    M.box("body", g, -2.6, 10.6, F + 0.1, 1.8, 1.8, 0.3).box("body", dk, -2, 11.2, F + 0.4, 0.7, 0.7, 0.1).box("body", p, 1, 8, F + 0.1, 1.6, 1.6, 0.3).box("body", dk, 1.5, 8.5, F + 0.4, 0.6, 0.6, 0.1);
  } else if (sid === "lantern") {   // pale shaggy cloth, the glowing flower at the breast, red teeth down one arm
    const gl = mat("w_ln_g", { base: "#c8f060", emissive: true }), pt = mat("w_ln_p", { base: "#f4f0c0", emissive: true }), th = colorMat("#d84030"), sh = colorMat("#a8a49c", "wrap", 0.08); collar();
    M.box("body", sh, -4.9, 6.2, -2.4, 9.8, 1.6, 4.9).box("body", sh, -2.8, 8.2, F, 5.6, 5.6, 0.3).box("body", gl, -2.6, 11, F + 0.3, 1.6, 1.6, 0.4).box("body", pt, -3, 11.4, F + 0.5, 2.4, 0.8, 0.3).box("body", pt, -2.2, 10.6, F + 0.5, 0.8, 2.4, 0.3);
    for (const y of [9, 10.6, 12.2]) M.box("armR", th, 5.9, y, -0.5, 0.5, 0.9, 1);
  } else if (sid === "logging") {   // dark steel plate over grey-green, moss at the shoulders, a red heart-space at the breast
    const pl = colorMat("#6a6e72", "plate", 0.08), ms = colorMat("#5a8a48", "wrap", 0.1), rd = colorMat("#a01c1c"); collar(); tie("#a01c1c");
    M.box("body", pl, -3.2, 8, F, 6.4, 6.4, 0.5).box("body", rd, -1.2, 10, F + 0.5, 2.4, 2.6, 0.15).box("body", pl, -5, 13.2, -2.4, 3.2, 1.8, 4.8).box("body", pl, 1.8, 13.2, -2.4, 3.2, 1.8, 4.8).box("body", ms, -5.1, 14.6, -1.6, 2, 0.6, 3).box("body", ms, 2.6, 8.4, F + 0.5, 1.6, 1.4, 0.15).box("body", pl, -4, 6.4, -2.3, 8, 1.4, 4.6);
  } else if (sid === "grinder") {   // a white coat over a grey waistcoat, old blood at the hem and cuffs
    const gr = colorMat("#8a8c94", "plate", 0.05), bl = colorMat("#a01c1c"); collar(); tie("#c82828");
    M.box("body", gr, -2.4, 7.4, F, 4.8, 6, 0.3).box("body", colorMat("#6a6c74"), -0.3, 7.8, F + 0.3, 0.6, 5, 0.12).box("body", bl, -4.6, 5.4, F, 2.2, 1.2, 0.2).box("body", bl, 2.8, 6, F, 1.6, 1.6, 0.2).box("armL", bl, -6.1, 8, -1.5, 2.7, 0.9, 3.1).box("legR", bl, 0.6, 1, 1.5, 2, 1.4, 0.15);
  } else if (sid === "christmas") {   // patches of red, white and green, stitched in black
    const gn = colorMat("#2e8a3a", "cloth", 0.07), wh = colorMat("#eeeae4", "cloth", 0.05), th = colorMat("#141418"); collar();
    M.box("body", gn, -4.8, 10.6, F - 0.05, 4.6, 3.6, 0.35).box("body", wh, 0.4, 7, F - 0.05, 4.4, 3.6, 0.35).box("body", gn, 1.2, 12, F, 3.4, 2, 0.3).box("body", th, -0.1, 6.6, F + 0.3, 0.2, 7.8, 0.1).box("body", th, -4.6, 10.4, F + 0.3, 9.2, 0.2, 0.1);
    M.box("armL", gn, -6.1, 10.4, -1.5, 2.7, 2.6, 3.1).box("armR", wh, 3.4, 8.2, -1.5, 2.7, 2.4, 3.1).box("legL", colorMat("#c83030", "cloth", 0.07), -3.45, 3.4, -1.55, 3, 2.6, 3.2).box("legR", gn, 0.5, 1, -1.55, 3, 2.2, 3.2);
  } else if (sid === "harvest") {   // red plaid sleeves, blue overalls with a bib, straw at the cuffs
    const bl = colorMat("#3a4a9a", "cloth", 0.07), wh = colorMat("#f0e8e0"), sw = colorMat("#d8b860", "wrap", 0.1); collar();
    M.box("body", bl, -3, 6.6, F, 6, 6.4, 0.4).box("body", bl, -3.2, 12.8, F, 1, 2.4, 0.3).box("body", bl, 2.2, 12.8, F, 1, 2.4, 0.3).box("body", colorMat("#e8a030"), -0.9, 13.4, F + 0.3, 1.8, 1, 0.3);
    for (const [g, x0] of [["armL", -6.05], ["armR", 3.45]]) { for (const y of [9.6, 11.6, 13.2]) M.box(g, wh, x0 - 0.05, y, -1.55, 2.7, 0.3, 3.1); M.box(g, wh, x0 + 1.1, 8.4, -1.55, 0.3, 6.6, 3.1).box(g, sw, x0, 7.8, -1.5, 2.6, 0.8, 3); }
  } else if (sid === "lament") {   // a mourner's long black coat, a white inner sleeve, a white butterfly at the lapel
    const wh = colorMat("#f2f2f4"), bd = colorMat("#24242a", "plate", 0.04); collar(); tie("#f2f2f4");
    M.box("body", bd, -4.9, 3.4, -2.45, 9.8, 4, 4.9).box("body", bd, -3, 8, F, 2, 6.4, 0.3).box("body", bd, 1, 8, F, 2, 6.4, 0.3).box("body", wh, -2.9, 12.2, F + 0.3, 0.8, 1, 0.12).box("body", wh, -1.9, 12.2, F + 0.3, 0.8, 1, 0.12).box("body", wh, -2.6, 11.4, F + 0.3, 0.6, 0.7, 0.12).box("body", wh, -1.9, 11.4, F + 0.3, 0.6, 0.7, 0.12).box("armR", wh, 3.4, 8.2, -1.55, 2.7, 2.2, 3.1);
  } else if (sid === "pleasure") {   // cream above, green below, the red flower over the heart, thorns along the legs
    const rd = colorMat("#d82a30"), yl = mat("w_pl_y", { base: "#f0c830", emissive: true }), th = colorMat("#e8e0a8"); collar(); tie("#3e9a3a");
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; M.box("body", rd, -2.2 + Math.cos(a) * 1.5 - 0.9, 10.6 + Math.sin(a) * 1.5 - 0.9, F, 1.8, 1.8, 0.35); } M.box("body", yl, -2.9, 9.9, F + 0.35, 1.4, 1.4, 0.2);
    for (const [g, x0] of [["legL", -3.4], ["legR", 0.6]]) for (const y of [2, 4, 6]) M.box(g, th, x0 + 2.7, y, -0.2, 0.7, 0.4, 0.4);
  } else if (sid === "gaze") {   // dark teal plate, a lens at the collar and one at the knee, red below
    const pl = colorMat("#2a3438", "plate", 0.07), gl = mat("sf_lens", { base: "#7ab0d0", emissive: true }); collar(); tie("#141418");
    M.box("body", pl, -3, 8.2, F, 6, 6.2, 0.45).box("body", pl, -4.9, 13.2, -2.4, 9.8, 1.6, 4.8).box("body", colorMat("#141418"), -1.2, 9.6, F + 0.45, 2.4, 2.6, 0.2).box("body", gl, 1.6, 12.4, F + 0.5, 1.4, 1.4, 0.2).box("legL", gl, -2.6, 5, 1.6, 1.4, 1.4, 0.15);
  } else if (sid === "desire") {   // a long red coat open over white, white at the cuffs and hem
    const wh = colorMat("#f4f0ee"); collar(); tie("#e01828");
    M.box("body", wh, -1.8, 7, F, 3.6, 7.4, 0.3).box("body", colorMat("#e01828", "cloth"), -4.9, 3.6, -2.45, 9.8, 3.6, 4.9).box("body", wh, -4.95, 3.4, -2.5, 9.9, 0.7, 5).box("armL", wh, -6.1, 8, -1.55, 2.7, 1, 3.1).box("armR", wh, 3.4, 8, -1.55, 2.7, 1, 3.1);
  } else if (sid === "horn") {   // black, a brown leather apron, the magenta flower at the breast
    const lt = colorMat("#4a3424", "plate", 0.07), fl = mat("b_flower", { base: "#c8287c", emissive: true, amt: 0.05 }); collar(); tie();
    M.box("body", lt, -3.2, 6.6, F, 6.4, 4.4, 0.4).box("body", lt, -3.9, 6.4, -2.25, 7.8, 1.6, 4.5).box("body", fl, -3, 11.6, F + 0.1, 2.2, 2.2, 0.5).box("body", fl, -2.6, 12, F + 0.6, 1.4, 1.4, 0.3).box("body", colorMat("#2a2a30"), 2.9, 13.4, -2.2, 2, 1.7, 4.4);
  } else if (sid === "wedge") {   // dun cloth under a black vest, the arms bound in bandage
    const bk = colorMat("#1c1c22", "plate", 0.06), bd = colorMat("#a89878", "wrap", 0.08); collar();
    M.box("body", bk, -2.9, 8.6, F, 5.8, 6.4, 0.4).box("body", colorMat("#34343c"), -2.2, 11.4, F + 0.4, 4.4, 0.5, 0.15).box("body", bk, -3.8, 8.4, -2.3, 7.6, 1.4, 0.4);
    for (const [g, x] of [["armL", -6.05], ["armR", 3.45]]) for (const y of [9.6, 11.2, 12.8]) M.box(g, bd, x, y, -1.5, 2.6, 0.7, 3);
  } else if (sid === "expression") {   // dark red cloth patched with faces of skin: at the chest, the belly, the knees
    const sk = colorMat("#eeb8a8", "flat", 0.04), dk = colorMat("#2a1014"), lip = colorMat("#b84a40"); collar();
    const face = (g, x, y, w, h, z, sad) => { M.box(g, sk, x, y, z, w, h, 0.35).box(g, dk, x + w * 0.2, y + h * 0.6, z + 0.35, w * 0.16, h * 0.16, 0.1).box(g, dk, x + w * 0.64, y + h * 0.6, z + 0.35, w * 0.16, h * 0.16, 0.1).box(g, sad ? dk : lip, x + w * 0.28, y + h * 0.22, z + 0.35, w * 0.44, h * 0.14, 0.1); };
    face("body", -2.8, 11.2, 3.6, 3.4, F, false); face("body", -0.6, 7.6, 3.4, 3, F, true); face("body", 1.2, 11.6, 2.2, 2.2, F, true);
    face("legL", -3.3, 3.4, 2.6, 2.4, 1.55, true); face("legR", 0.7, 3.4, 2.6, 2.4, 1.55, false);
  } else if (sid === "wrist") {   // an ochre coat scored with cuts, a red breastplate and red knees
    const rd = colorMat("#c01818", "plate", 0.06), rdD = colorMat("#8a1010", "flat", 0.05), cut = colorMat("#a03020"); collar();
    M.box("body", rd, -2.8, 9.6, F, 5.6, 5.4, 0.45).box("body", rdD, -2.2, 12.4, F + 0.45, 4.4, 0.5, 0.15).box("body", rd, -3.4, 7.4, F - 0.1, 6.8, 2.2, 0.5).box("body", rd, 2.9, 13.5, -2.2, 1.9, 1.6, 4.4).box("body", rd, -4.8, 13.5, -2.2, 1.9, 1.6, 4.4);
    M.box("armR", cut, 5.95, 10.4, -0.9, 0.12, 0.3, 2.2, { r: [30, 0, 0] }).box("armR", cut, 5.95, 11.6, -0.6, 0.12, 0.3, 1.8, { r: [-30, 0, 0] }).box("legR", cut, 1.4, 1.6, 1.56, 1.6, 0.25, 0.1, { r: [0, 0, 30] });
  } else if (sid === "soda") {   // an orange jacket over a purple shirt, yellow boots
    const pu = colorMat("#6a2ac8", "cloth", 0.05), pk = mat("v_pink", { base: "#f0c8f0", emissive: true }); collar(); tie();
    M.box("body", pu, -2.4, 8, F, 4.8, 6.6, 0.3).box("body", pk, -1.6, 11.6, F + 0.3, 3.2, 0.6, 0.12).box("body", pk, -1.2, 10.4, F + 0.3, 2.4, 0.5, 0.12).box("body", pu, -3.8, 6.6, -2.2, 7.6, 1.6, 4.4).box("body", colorMat("#c8721c"), -4.7, 8, -2.25, 2.1, 6.6, 4.5).box("body", colorMat("#c8721c"), 2.6, 8, -2.25, 2.1, 6.6, 4.5);
    for (const g of ["armL", "armR"]) M.box(g, colorMat("#eeeef2"), g === "armL" ? -6 : 3.5, 9.4, -1.45, 2.5, 0.7, 2.9);
  } else if (sid === "noise") {   // mint cloth breaking up into coloured interference
    const cols = ["#e84a9a", "#3ad84a", "#7a3ac8", "#17131c", "#e8e8f0", "#f0d040"]; collar(); tie();
    for (let i = 0; i < 26; i++) { const c = mat(`n_g${i % 6}`, { base: cols[i % 6], emissive: i % 6 !== 3 }), x = -3.5 + ((i * 37) % 62) / 10, y = 8.2 + ((i * 53) % 66) / 10, w = 0.6 + (i % 4) * 0.55; M.box("body", c, Math.min(x, 3.6 - w), y, F, w, 0.45 + (i % 3) * 0.3, 0.2); if (i % 3 === 0) M.box("body", c, Math.min(x, 3.6 - w), y, -2.2, w, 0.5, 0.2); }
    for (const [g, x] of [["armL", -6.05], ["armR", 3.55]]) for (let i = 0; i < 5; i++) M.box(g, mat(`n_g${(i * 2 + (x > 0 ? 1 : 0)) % 6}`, { base: cols[(i * 2 + (x > 0 ? 1 : 0)) % 6], emissive: true }), x, 9.8 + i * 1.2, -1.45, 2.4, 0.5, 2.9);
    for (const [g, x] of [["legL", -3.5], ["legR", 0.3]]) for (let i = 0; i < 4; i++) M.box(g, mat(`n_g${(i + (x > 0 ? 3 : 0)) % 6}`, { base: cols[(i + (x > 0 ? 3 : 0)) % 6], emissive: true }), x, 2.4 + i * 2.1, -1.6, 3.2, 0.5, 3.2);
  } else if (sid === "daredevil") {   // black lamellar armour with the red mark on the chest
    const lac = mat("a_lac2", { base: "#2a2a34", pat: "plate", amt: 0.06 }), red = mat("a_armRed", { base: "#d8282c", emissive: true, amt: 0.04 }); collar();
    M.box("body", lac, -3.9, 9.6, -2.25, 7.8, 5.2, 4.5); for (const [x, y, w, h] of [[-1.2, 11.2, 2.4, 2.2], [-2.4, 12.8, 1.2, 1.2], [1.2, 12.9, 1.2, 1], [-1.9, 10.4, 1, 0.9], [1, 10.2, 1.1, 1.1], [-0.4, 13.4, 0.8, 1.1]]) M.box("body", red, x, y, F + 0.25, w, h, 0.2);
    for (const x of [-3.9, -1.25, 1.4]) M.box("body", lac, x, 4.2, -2.3, 2.5, 4, 4.6); for (const g of ["armL", "armR"]) { const x = g === "armL" ? -6.6 : 3.4; M.box(g, lac, x, 12.6, -1.9, 3.2, 3.4, 3.8).box(g, lac, x + 0.2, 10.4, -1.7, 2.8, 2.2, 3.4).box(g, colorMat("#eeeef2"), x + 0.5, 9.4, -1.45, 2.5, 0.7, 2.9); }
  } else {   // the company suit: shirt, tie, lapels, buttons
    M.box("body", colorMat(S.shirt || "#eeeef2"), -1.3, 11.4, F, 2.6, 4.4, 0.2).box("body", colorMat(S.tie || L.tie || "#c42c34"), -0.45, 9.6, F + 0.2, 0.9, 5.8, 0.2).box("body", colorMat(S.tie || L.tie || "#c42c34"), -0.7, 14.6, F + 0.2, 1.4, 0.9, 0.25)
      .box("body", pants, -2.7, 11.6, F, 1.4, 4.2, 0.35).box("body", pants, 1.3, 11.6, F, 1.4, 4.2, 0.35).box("body", dark, 0.9, 10.2, F, 0.5, 0.5, 0.3).box("body", dark, 0.9, 9.2, F, 0.5, 0.5, 0.3);
    if (m.clerk) M.box("body", colorMat("#e8e6e0"), 1.6, 12.8, F + 0.35, 1.4, 1, 0.15)   // a clerk's name badge
      .box("legR", mat("w_holster", { base: "#2a2420", amt: 0.06 }), 3.45, 6.2, -1, 0.9, 3, 2).box("legR", mat("w_holster", { base: "#2a2420", amt: 0.06 }), 3.42, 9.2, -1.3, 0.75, 0.5, 2.6);   // a holster on the right thigh
  }
  // head and face
  M.box("head", skin, -5.5, 12, -5, 11, 10, 10);
  const ex = L.eyes === "wide" ? 2.4 : 1.6, eh = L.eyes === "tall" || L.eyes === "big" || L.eyes === "shine" ? 3 : L.eyes === "closed" || L.eyes === "sleepy" ? 0.8 : 2.2;
  M.box("head", eye, -3.4, 15.4, 5, ex, eh, 0.25).box("head", eye, 3.4 - ex, 15.4, 5, ex, eh, 0.25);
  if (L.eyes === "big" || L.eyes === "shine") { const w = colorMat("#ffffff", "flat", 0); M.box("head", w, -3.4, 17.6, 5.2, 0.7, 0.7, 0.1).box("head", w, 2.5, 17.6, 5.2, 0.7, 0.7, 0.1); }
  if (L.brows && L.brows !== "none") { const t = L.brows === "thick" ? 1 : 0.6, r = L.brows === "angry" ? 14 : L.brows === "worried" ? -14 : 0; M.box("head", hair, -3.8, 18.6, 5, 2.4, t, 0.25, { r: [0, 0, -r] }).box("head", hair, 1.4, 18.6, 5, 2.4, t, 0.25, { r: [0, 0, r] }); }
  if (L.blush) { const bl = colorMat("#e07a7a", "flat", 0); M.box("head", bl, -4.7, 14, 5, 1.4, 0.9, 0.15).box("head", bl, 3.3, 14, 5, 1.4, 0.9, 0.15); }
  if (L.mouth && L.mouth !== "none") M.box("head", L.mouth === "grin" ? colorMat("#f4f1e8") : dark, -1, 13.3, 5, 2, L.mouth === "open" ? 1.2 : 0.5, 0.2);
  if (L.beard === "full") M.box("head", hair, -5.7, 12, 3.6, 11.4, 3.4, 1.7).box("head", hair, -5.7, 12, -1, 1, 4, 5).box("head", hair, 4.7, 12, -1, 1, 4, 5);
  else if (L.beard === "goatee") M.box("head", hair, -1.2, 12, 5, 2.4, 1.4, 0.5); else if (L.beard === "mustache") M.box("head", hair, -2, 14.2, 5, 4, 0.7, 0.45);
  // hair
  const K = HAIR_KIND[L.hair] || "cap", H = (x, y, z, w, h, d, o) => M.box("head", hair, x, y, z, w, h, d, o);
  if (K !== "bald") {
    if (K === "buzz") H(-5.7, 20.6, -5.2, 11.4, 1.6, 10.4);
    else if (K === "mohawk") H(-1.5, 20, -5.4, 3, 4.5, 10.6);
    else if (K === "afro") { H(-7, 18, -6.5, 14, 6.5, 13); H(-7, 14, -6.5, 14, 4, 4); }
    else { H(-6, 20.5, -5.5, 12, 2.2, 11); H(-6, K === "long" ? 8 : K === "bob" ? 12.5 : 14.5, -5.8, 12, K === "long" ? 13 : K === "bob" ? 8.5 : 6.5, 1.8); H(-6.2, K === "long" ? 10 : K === "bob" ? 13 : 17, -4.2, 1.4, K === "long" ? 11 : K === "bob" ? 8 : 4, 8); H(4.8, K === "long" ? 10 : K === "bob" ? 13 : 17, -4.2, 1.4, K === "long" ? 11 : K === "bob" ? 8 : 4, 8); }
    if (K !== "buzz" && K !== "mohawk") { if (L.hair === "hime" || L.hair === "longbang" || L.hair === "bob") H(-5.5, L.hair === "longbang" ? 16.6 : 18.4, 4.7, 11, L.hair === "longbang" ? 4.2 : 2.4, 1); else if (L.hair === "center") { H(-5.5, 18.8, 4.7, 4, 2, 1); H(1.5, 18.8, 4.7, 4, 2, 1); } else H(-5.5, 19, 4.7, L.hair === "side" ? 8 : 6, 2, 1); }
    if (K === "spiky") for (const x of [-4.5, -1, 2.5]) H(x, 22.4, -2 + (x % 2), 2, 2.2, 2, { r: [0, 0, x * 3] });
    if (K === "pony") H(-1.5, 9, -8.6, 3, 10, 3, { r: [14, 0, 0], p: [0, 19, -6] });
    if (K === "twin") { H(-8.6, 9, -2, 2.6, 10, 2.6); H(6, 9, -2, 2.6, 10, 2.6); }
    if (K === "bun") H(-2.5, 22, -5, 5, 3.6, 5);
  }
  // accessories
  const acc = colorMat(L.accColor || "#e8574a", "flat", 0.03);
  if (L.face === "glasses" || L.face === "monocle") { if (L.face === "glasses") M.box("head", dark, -4.2, 14.8, 5.25, 3.2, 3.4, 0.2, { skip: "" }); M.box("head", dark, 1, 14.8, 5.25, 3.2, 3.4, 0.2).box("head", colorMat("#cfe8f0", "flat", 0), 1.5, 15.3, 5.35, 2.2, 2.4, 0.15); if (L.face === "glasses") M.box("head", colorMat("#cfe8f0", "flat", 0), -3.7, 15.3, 5.35, 2.2, 2.4, 0.15).box("head", dark, -1, 16.4, 5.25, 2, 0.6, 0.2); }
  else if (L.face === "shades") M.box("head", dark, -4.6, 15, 5.25, 9.2, 2.6, 0.3);
  else if (L.face === "eyepatch") M.box("head", dark, 1, 14.8, 5.25, 3.4, 3.4, 0.3).box("head", dark, -5.6, 18.2, -5.1, 11.2, 0.7, 10.4);
  else if (L.face === "mask") M.box("head", colorMat(L.accColor === "#1e1c28" ? "#e8e6e0" : L.accColor || "#e8e6e0"), -4.6, 12.2, 5, 9.2, 3.4, 0.4);
  else if (L.face === "bandage") M.box("head", colorMat("#f4e8d8"), -4.8, 13.4, 5, 2.4, 1, 0.2);
  if (L.head === "ribbon") M.box("head", acc, 2, 22.6, -1, 4.4, 2.4, 1.4).box("head", acc, 3.6, 22.2, -1.2, 1.2, 1.6, 1.8);
  else if (L.head === "hairpin") M.box("head", acc, -5.2, 19.6, 5.75, 3, 0.9, 0.3);
  else if (L.head === "headband") M.box("head", acc, -6.1, 19.6, -5.6, 12.2, 1.2, 11.4);
  else if (L.head === "flower") M.box("head", acc, 3.6, 21.6, 2, 2.6, 2.6, 1).box("head", colorMat("#f0d860"), 4.4, 22.4, 2.9, 1, 1, 0.3);
  else if (L.head === "earring") M.box("head", acc, -6, 13.4, 0, 0.5, 1.4, 1).box("head", acc, 5.5, 13.4, 0, 0.5, 1.4, 1);
  // gifts
  const g = m.gifts || {};
  if (g.hat === "penitence") for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; M.box("head", mat(i % 2 ? "w_thorn" : "w_penwrap", { base: i % 2 ? "#541c18" : "#7c2a28" }), Math.cos(a) * 5.2 - 0.7, 22.7, Math.sin(a) * 4.8 - 0.7, 1.4, i % 2 ? 2.6 : 1.6, 1.4); }
  if (g.hat === "armor") M.box("head", mat(`flame${m.armorStage || 0}`, { base: ["#3a6ae8", "#7ac8f0", "#f09a29", "#e8574a"][Math.min(3, m.armorStage || 0)], emissive: true }), -1.2, 22.8, -1.2, 2.4, 3.4, 2.4);
  if (g.eye === "redeyes") M.box("head", dark, -4.6, 14.6, 5.2, 4, 3.2, 0.25).box("head", dark, 0.6, 14.6, 5.2, 4, 3.2, 0.25).box("head", colorMat("#8a8c9c", "flat", 0.02), -4.1, 15.1, 5.4, 3, 2.2, 0.15).box("head", colorMat("#8a8c9c", "flat", 0.02), 1.1, 15.1, 5.4, 3, 2.2, 0.15).box("head", dark, -0.8, 16.2, 5.2, 1.6, 0.6, 0.25).box("head", dark, -5.6, 16.4, -2, 0.3, 0.6, 7.4).box("head", dark, 5.3, 16.4, -2, 0.3, 0.6, 7.4);
  if (g.hat === "cherry") { const pk = colorMat("#f8a8c8", "flat", 0.03), cb = colorMat("#8a1434"); M.box("head", cb, 3.2, 20.2, 0.4, 2.6, 0.7, 3.4, { r: [0, 0, -18] }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; M.box("head", pk, 5.3, 20.6 + Math.sin(a) * 1.3 - 0.8, 2.2 + Math.cos(a) * 1.3 - 0.8, 0.5, 1.6, 1.6); } M.box("head", colorMat("#c81860"), 5.6, 20.2, 1.8, 0.4, 0.8, 0.8); }
  if (g.mouth2 === "match") M.box("head", colorMat("#5a3a24"), 1, 12.5, 5.2, 0.7, 0.7, 3).box("head", colorMat("#c83020"), 0.8, 12.3, 8, 1.1, 1.1, 1.1).box("head", mat("sg_f1", { base: "#ff8a20", emissive: true }), 0.9, 13.4, 8.1, 0.9, 1.3, 0.9);
  if (g.brooch === "fragment") M.box("body", colorMat("#e8287c"), -3.6, 11.6, 2.75, 1, 1, 0.3).box("body", colorMat("#e8287c"), -2.4, 11.6, 2.75, 1, 1, 0.3).box("body", colorMat("#e8287c"), -3.6, 10.8, 2.75, 2.2, 0.9, 0.3).box("body", colorMat("#f08a20"), -3, 10.1, 2.75, 1, 0.8, 0.3);
  if (g.neck === "beak") { const gd = colorMat("#e8c040"); for (let i = 0; i < 5; i++) M.box("body", gd, -2.4 + i * 1.05, 13.2 - Math.sin((i / 4) * Math.PI) * 1.2, 2.6, 0.7, 0.7, 0.4); M.box("body", colorMat("#3a3a44"), -0.5, 10.6, 2.6, 1, 1.6, 0.4); }
  if (g.hat === "cute") { const wh = colorMat("#f6f4f0", "flat", 0.04); M.box("head", wh, -5.6, 19.4, -1, 2.2, 3.6, 2.6).box("head", wh, 3.4, 19.4, -1, 2.2, 3.6, 2.6).box("head", wh, -5.8, 18.2, -0.6, 1.6, 1.6, 2).box("head", wh, 4.2, 18.2, -0.6, 1.6, 1.6, 2); }
  if (g.hat === "dream") { const hn = colorMat("#ece4c8", "flat", 0.05), hd = colorMat("#b8ac88"); for (const sx of [-1, 1]) M.box("head", hn, sx * 5.4 - 1.3, 16.6, -1.6, 2.6, 4, 3.4).box("head", hd, sx * 6.3 - 0.9, 17.4, -0.8, 1.8, 2.4, 1.8).box("head", hn, sx * 5.2 - 1, 15.2, 0.6, 2, 1.8, 2); }
  if (g.mouth2 === "lantern") for (let i = 0; i < 4; i++) M.box("head", colorMat("#f0d8d0"), -2.4 + i * 1.3, 12.4, 5.2, 1, 1.3, 0.3).box("head", colorMat("#d84030"), -2.2 + i * 1.3, 12.7, 5.5, 0.6, 0.6, 0.1);
  if (g.brooch === "logging") M.box("body", colorMat("#c82830"), -3.6, 11.4, 2.75, 1, 1, 0.3).box("body", colorMat("#c82830"), -2.4, 11.4, 2.75, 1, 1, 0.3).box("body", colorMat("#c82830"), -3.6, 10.4, 2.75, 2.2, 1.1, 0.3).box("body", colorMat("#3a2a2c"), -2.9, 10.8, 3, 0.8, 0.8, 0.15);
  if (g.eye === "grinder") { const st = colorMat("#8a8c94"), gl = colorMat("#c8ccd4", "flat", 0.02); M.box("head", st, -4.6, 14.4, 5.2, 4, 3.4, 0.2).box("head", st, 0.6, 14.4, 5.2, 4, 3.4, 0.2).box("head", gl, -4.1, 14.9, 5.35, 3, 2.4, 0.15).box("head", gl, 1.1, 14.9, 5.35, 3, 2.4, 0.15).box("head", st, -0.6, 16.2, 5.2, 1.2, 0.5, 0.2); }
  if (g.hat === "christmas") { const rd = colorMat("#c83030", "cloth", 0.07), wh = colorMat("#eeeae4"); M.box("head", wh, -5.4, 20.4, -5, 10.8, 1.6, 10).box("head", rd, -4.4, 22, -4, 8.8, 2.2, 8).box("head", rd, -3, 24.2, -3, 6, 1.8, 6).box("head", rd, -1.4, 26, -2.4, 3.4, 1.4, 3.4).box("head", colorMat("#2e8a3a"), 0.6, 26.8, -2.6, 1.8, 1.8, 1.8); }
  if (g.neck === "harvest") { const og = colorMat("#d88a30"), wh = colorMat("#f4f0e8"); M.box("body", og, -2.6, 12.6, 2.6, 2.2, 1.8, 0.5).box("body", og, 0.4, 12.6, 2.6, 2.2, 1.8, 0.5).box("body", og, -0.5, 13, 2.7, 1, 1, 0.6).box("body", wh, -2, 13.4, 3.1, 0.6, 0.6, 0.1).box("body", wh, 1.4, 13, 3.1, 0.6, 0.6, 0.1); }
  if (g.back === "lament") { const bk = colorMat("#16161c"), wh = colorMat("#f2f2f4"); M.box("body", bk, -2.6, 4, -4.6, 5.2, 12, 2.1).box("body", bk, -3.2, 9.6, -4.6, 6.4, 3.6, 2.1).box("body", wh, -1.2, 10.4, -4.75, 1, 1.4, 0.15).box("body", wh, 0.2, 10.4, -4.75, 1, 1.4, 0.15); }
  if (g.neck === "pleasure") { const bk = colorMat("#1e1e24"); for (let i = 0; i < 5; i++) M.box("body", bk, -2.4 + i * 1.05, 13.2 - Math.sin((i / 4) * Math.PI) * 1.2, 2.6, 0.8, 0.6, 0.4); M.box("body", mat("g_pl_r", { base: "#e02838", emissive: true }), -0.6, 10.4, 2.6, 1.2, 1.6, 0.5); }
  if (g.hand2 === "gaze") M.box("armR", colorMat("#c02830", "wrap", 0.1), 3.35, 6.6, -1.6, 2.8, 2.6, 3.2).box("armR", colorMat("#7a1418"), 3.3, 9, -1.65, 2.9, 0.6, 3.3);
  if (g.mouth2 === "desire") M.box("head", colorMat("#e01828"), -2, 12.6, 5.2, 4, 1, 0.3).box("head", colorMat("#e01828"), -1.4, 12, 5.2, 2.8, 0.7, 0.3);
  if (g.eye === "solitude") { const st = mat("steel"), gl = colorMat("#d8dcec", "flat", 0.02); M.box("head", st, -4.6, 14.5, 5.2, 4, 3.2, 0.2).box("head", st, 0.6, 14.5, 5.2, 4, 3.2, 0.2).box("head", gl, -4.1, 15, 5.35, 3, 2.2, 0.15).box("head", gl, 1.1, 15, 5.35, 3, 2.2, 0.15).box("head", st, -0.6, 16.2, 5.2, 1.2, 0.5, 0.2); }
  if (g.eye === "expression") { const sk = colorMat("#e8c8a8", "flat", 0.04); M.box("head", sk, -5.2, 12.2, 5.2, 10.4, 9.6, 0.5).box("head", dark, -3.6, 17, 5.7, 2, 1.8, 0.15).box("head", dark, 1.6, 17, 5.7, 2, 1.8, 0.15).box("head", dark, -2, 14, 5.7, 4, 0.7, 0.15); }
  if (g.hat === "horn") { const hn = mat("b_horn", { base: "#8a8c70", amt: 0.06 }), fl = mat("b_flower", { base: "#c8287c", emissive: true, amt: 0.05 }); for (const sx of [-1, 1]) M.box("head", hn, sx * 3.6 - 0.7, 22, -0.7, 1.4, 2.8, 1.4, { r: [0, 0, sx * -24] }).box("head", hn, sx * 5.2 - 0.6, 24, -0.6, 1.2, 2.4, 1.2, { r: [0, 0, sx * -56] }).box("head", fl, sx * 6.4 - 0.8, 25.2, -0.8, 1.6, 1.6, 1.6); }
  if (g.hand === "wrist") { const bd = colorMat("#d8a070", "wrap", 0.07); M.box("armL", bd, -6.15, 7.4, -1.55, 2.8, 2, 3.1).box("armL", mat("lampRed"), -6.2, 8.2, 0.4, 0.1, 0.4, 1); }
  if (g.mouth === "regret") M.box("head", dark, -5.65, 12.4, -5.15, 11.3, 2, 10.3).box("head", mat("steel"), -1.2, 12.5, 5.2, 2.4, 1.8, 0.3);
  if (g.mouth2 === "soda") for (const [x, y] of [[-2.4, 13.6], [-1.2, 13], [0, 13.6], [1.2, 13], [2.4, 13.6], [-1.8, 12.4], [0.6, 12.4]]) M.box("head", dark, x, y, 5, 0.5, 0.4, 0.2);
  if (g.hand === "wingbeat") M.box("armL", mat("w_wb_c", { base: "#5ce8e0", emissive: true }), -6.3, 7.9, -0.9, 0.5, 1.6, 1.6);
  if (g.brooch === "noise") M.box("body", mat("lampCold"), 1.4, 12.6, 2.4, 1.4, 1.4, 0.3);
  const root = M.build();
  // the weapon rides in the right hand, pointing forward
  // (a hammer hangs and swings with its head edge-on to the blow, not broad side out: turned a quarter about its haft)
  const wm0 = weaponModel(m.weapon || "baton"), w = new THREE.Group(); w.add(wm0); w.userData = wm0.userData; if (/redeyes|regret|wingbeat|penitence|lantern|logging|christmas|desire/.test(m.weapon || "")) wm0.rotation.y = Math.PI / 2; root.userData.hammer = /redeyes|wingbeat/.test(m.weapon || "");   /* carried upright (후회, the heavy one, hangs low like the rest) */
  w.position.set(0.05, -5.9, 0.4); w.rotation.x = Math.PI / 2; w.scale.setScalar(0.8); root.userData.parts.armR.add(w); root.userData.weapon = w; root.userData.gun = !!MOVESETS[m.weapon || "baton"]?.ammo; setSuitStage(root, 0);
  return root;
}
// walking / idle / swing / panic / work poses
// how far the weapon is laid over from the forearm in a blow: level cuts and thrusts carry it out along the arm, blows
// from above keep it cocked forward of the arm
const WRIST = (anim) => (/sweep|spin|iai$|cross|thrust|jab/.test(anim) ? 2.75 : anim === "rise" ? 2.5 : /slam|quake|iaiDown|overhead|diag|flick/.test(anim) ? 2.1 : Math.PI / 2);
export function poseEmployee(root, t, { walk = 0, swing = -1, anim = "", reload = false, guard = false, panic = false, work = false, dead = false, look = 0, aim = 0 } = {}) {
  const P = root.userData.parts, s = Math.sin(t * 9) * walk;
  P.legL.rotation.x = s * 0.7; P.legR.rotation.x = -s * 0.7; P.armL.rotation.x = -s * 0.6; P.armR.rotation.x = s * 0.22 - 0.35;   // the weapon arm barely swings: the weapon stays clear of the legs
  const y0 = (P.body.userData.y0 ??= P.body.position.y);   // the hip height: the bob is added to it, never replaces it
  P.body.position.y = y0 + Math.abs(Math.cos(t * 9)) * 0.5 * walk + Math.sin(t * 2) * 0.12 * (1 - walk);
  P.head.rotation.set(Math.sin(t * 1.3) * 0.03, look, 0); P.armL.rotation.z = P.armR.rotation.z = 0;
  P.body.rotation.y = 0; P.body.rotation.x = 0;
  if (aim > 0) {   // a drawn pistol: the hand comes up from the hip, the other steadies it; each shot kicks the muzzle up
    const k = aim * aim * (3 - 2 * aim), kick = swing >= 0 && swing < 1 ? (1 - swing) ** 2 * 0.35 : 0;
    P.armR.rotation.x += (-1.5 - kick - P.armR.rotation.x) * k; P.armR.rotation.z = -0.12 * k; P.armL.rotation.x += (-1.25 - kick * 0.6 - P.armL.rotation.x) * k; P.armL.rotation.z = 0.5 * k; P.body.rotation.y = -0.25 * k; P.head.rotation.y = look + 0.25 * k;
  }
  if (reload) { P.armR.rotation.x = -0.9; P.armL.rotation.x = -1 + Math.sin(t * 12) * 0.15; P.armL.rotation.z = 0.5; P.head.rotation.x = 0.3; }
  if (guard) { P.armR.rotation.x = -0.4; P.armR.rotation.z = -0.9; P.body.rotation.y = -0.5; }
  if (swing >= 0 && swing < 1) {   // three beats: gather (g), strike (k), recover (r); the body turns and leans into the blow
    const g = Math.min(1, swing / 0.3), gk = 1 - (1 - g) ** 3, k = swing < 0.3 ? 0 : Math.min(1, (swing - 0.3) / 0.25) ** 2, r = swing < 0.55 ? 0 : 1 - (1 - (swing - 0.55) / 0.45) ** 3, L = (a, b, c) => (a + (b - a) * gk + (c - b) * k) * (1 - r) + -0.35 * r * (a === -0.35 ? 1 : 0);
    const lean = 0.16 * k * (1 - r);
    if (anim === "shot" || aim > 0) { if (!aim) P.armR.rotation.x = -1.55 - (1 - swing) * 0.3; }
    else if (/sweep|iai|cross/.test(anim)) { const d = anim === "sweepL" ? -1 : 1; P.armR.rotation.x = -1.45 * (1 - r) - 0.35 * r; P.armR.rotation.z = d * (1.2 * gk - 2.3 * k) * (1 - r); P.body.rotation.y = d * (0.7 * gk - 1.5 * k) * (1 - r); P.armL.rotation.x = -0.6 * (1 - r); }
    else if (anim === "spin") { P.armR.rotation.x = -1.45 * (1 - r) - 0.35 * r; P.armR.rotation.z = -0.9 * (1 - r); P.body.rotation.y = (0.6 * gk - (0.6 + Math.PI * 2) * k) * (1 - r) + 0; if (r > 0) P.body.rotation.y = 0; }
    else if (anim === "thrust" || anim === "jab") { P.armR.rotation.x = L(-0.35, -0.9, -1.55); P.body.rotation.y = (0.6 * gk - 0.9 * k) * (1 - r); P.body.rotation.x = lean; }
    else if (anim === "rise") { P.armR.rotation.x = L(-0.35, 0.7, -2.7); P.body.rotation.x = -lean * 0.6; }
    else if (anim === "slam" || anim === "quake" || anim === "iaiDown") { P.armR.rotation.x = P.armL.rotation.x = L(-0.35, -3.1, -0.2); P.armL.rotation.z = -0.35 * (1 - r); P.armR.rotation.z = 0.2 * (1 - r); P.body.rotation.x = -0.18 * gk * (1 - k) + lean * 2.2; }   // both hands up, then the whole back into it
    else if (/diag|flick/.test(anim)) { const d = /L$/.test(anim) ? -1 : 1; P.armR.rotation.x = L(-0.35, -2.6, -0.1); P.armR.rotation.z = d * (0.7 * gk - 1.5 * k) * (1 - r); P.body.rotation.y = d * (0.45 * gk - 0.9 * k) * (1 - r); P.body.rotation.x = lean; }
    else { P.armR.rotation.x = L(-0.35, -3.05, 0.35); P.armL.rotation.x = -0.5 * gk * (1 - r); P.body.rotation.x = lean; }   // overhead, diagonals, flicks
  } else P.body.rotation.x = 0;
  if (work) { P.armL.rotation.x = P.armR.rotation.x = -1.2 + Math.sin(t * 5) * 0.15; }
  if (panic) { P.armL.rotation.x = P.armR.rotation.x = -2.7; P.armL.rotation.z = -0.4 + Math.sin(t * 20) * 0.15; P.armR.rotation.z = 0.4 - Math.sin(t * 20) * 0.15; P.head.rotation.z = Math.sin(t * 16) * 0.12; }
  // the wrist: at rest a melee weapon hangs at the side, head down and out, a little forward (as in the reference:
  // the arm down, the head near the floor — not raised, not levelled at whoever stands ahead); in a swing it straightens
  // out along the blow. A gun hangs along the arm and points where the arm does.
  { const w = root.userData.weapon; if (w && !root.userData.gun) { const act = swing >= 0 && swing < 1 ? Math.min(1, swing / 0.2) * (1 - Math.max(0, (swing - 0.75) / 0.25)) : 0, up = panic || work ? 1 : act;
      const wr = panic || work ? Math.PI / 2 : WRIST(anim);
      // a hammer is carried upright — forearm raised, head up by the shoulder — everything else hangs at the side
      if (root.userData.hammer) { const rest = 1 - up; if (rest > 0 && !dead) { P.armR.rotation.x += (-0.95 + s * 0.1 - P.armR.rotation.x) * rest; } w.rotation.set(0.62 + (wr - 0.62) * up, 0, 0); }
      else w.rotation.set(0.3 + (wr - 0.3) * up, 0, -2.3 * (1 - up)); } }
  if (dead) { P.armL.rotation.x = -0.3; P.armR.rotation.x = 0.2; P.legL.rotation.x = 0.15; P.legR.rotation.x = -0.1; P.body.position.y = y0; }
}

// ---------------------------------------------------------------- 버려진 살인마: a bound man on his knees, an iron block for a head
export function murdererModel(contained = false) {
  const M = new Model(), jk = mat("a_jacket", { base: "#c8b890", pat: "cloth", amt: 0.06 }), st = mat("a_strap", { base: "#3a2e28", amt: 0.08 }), iron = mat("a_iron", { base: "#5a5c66", pat: "iron", amt: 0.1 }), idk = mat("a_ironD", { base: "#2e2f36", amt: 0.1 }), fl = mat("a_flesh", { base: "#b89a80", amt: 0.05 }), rust = mat("a_rust", { base: "#7a4a30", amt: 0.12 });
  M.part("torso", [0, 7, -1]).part("head", [0, 19, 1], "torso");
  M.box("root", jk, -6, 0, -3, 5, 4, 10).box("root", jk, 1, 0, -3, 5, 4, 10).box("root", st, -6, 0, -9.5, 4.5, 3, 6.5).box("root", st, 1.5, 0, -9.5, 4.5, 3, 6.5).box("root", fl, -5.6, 0, -11.6, 3.6, 2, 2.1).box("root", fl, 2, 0, -11.6, 3.6, 2, 2.1);
  M.box("torso", jk, -6, 4, -4, 12, 4, 7).box("torso", jk, -7, 8, -4.5, 14, 10, 8).box("torso", st, -7.25, 15, -4.75, 14.5, 1.4, 8.5).box("torso", st, -7.25, 11.4, -4.75, 14.5, 1.4, 8.5).box("torso", st, -6.25, 5.6, -4.25, 12.5, 1.2, 7.5)
    .box("torso", mat("steel"), -1.2, 11, 3.75, 2.4, 2.2, 0.5).box("torso", fl, -2, 18, -1.5, 4, 1.5, 4)
    .box("torso", jk, -9.4, 9, -3, 2.4, 8.6, 5).box("torso", jk, 7, 9, -3, 2.4, 8.6, 5).box("torso", jk, -8.4, 8.6, 3.6, 13, 2.8, 2.6).box("torso", jk, -4.6, 12.2, 3.9, 13, 2.8, 2.6)
    .box("torso", st, 3.2, 8.4, 3.4, 1.6, 3.2, 3).box("torso", st, -5, 12, 3.7, 1.6, 3.2, 3);
  for (const y of [9.4, 13.4, 17]) M.box("torso", mat("steel"), 2.6, y - 0.1, 3.5, 1.4, 1.6, 0.4);
  M.box("root", st, -6.2, 1.4, -1, 5.4, 1, 8.4).box("root", st, 0.8, 1.4, -1, 5.4, 1, 8.4).box("root", st, -6.2, 1, -8.4, 4.9, 0.9, 5.6).box("root", st, 1.3, 1, -8.4, 4.9, 0.9, 5.6);
  if (contained) {   // in the unit: a great pale, hairless head hanging forward, one sunken eye
    const sk = mat("a_pale", { base: "#dcd8ea", amt: 0.04 }), skd = mat("a_paleD", { base: "#a8a2bc", amt: 0.05 }), dk = mat("dark");
    M.box("head", sk, -5, 19.2, -4.4, 10, 10, 10).box("head", sk, -4, 29, -3.4, 8, 1.4, 8).box("head", sk, -3.6, 17.6, -1.6, 7.2, 1.8, 6.6).box("head", skd, -5.2, 19.6, -4.6, 10.4, 2.4, 3)
      .box("head", dk, -3.6, 23, 5.6, 2.4, 2.6, 0.25).box("head", mat("w_bone", { base: "#f4f0e8" }), -3, 23.6, 5.8, 1, 1, 0.15).box("head", dk, 1.6, 23.6, 5.6, 2, 0.5, 0.25).box("head", skd, -0.6, 20.8, 5.6, 1.2, 1.6, 0.25).box("head", dk, -2, 19.2, 5.6, 4.2, 0.4, 0.25)
      .box("head", skd, 2.4, 26.4, 5.6, 0.3, 2.4, 0.2).box("head", skd, -4.4, 27, 5.6, 2, 0.3, 0.2);
    return M.build();
  }
  // loose: the head has swollen into ribbed iron
  { const lump = mat("a_lump", { base: "#9a96ac", pat: "iron", amt: 0.09 }), ld = mat("a_lumpD", { base: "#4c4860", amt: 0.08 });
    [[-6.4, 9, 9], [-3.8, 12.4, 12], [-1.2, 14.4, 13.4], [1.4, 15, 14], [4, 13.6, 12.6], [6.6, 11, 10], [9, 7.6, 7]].forEach(([z, w, h]) => M.box("head", lump, -w / 2, 25.5 - h / 2, z, w, h, 2.2).box("head", ld, -w / 2 + 0.8, 25.5 - h / 2 + 0.8, z + 2.2, w - 1.6, h - 1.6, 0.4));
    M.box("head", ld, -2.6, 18.6, -3, 5.2, 1.6, 5).box("head", mat("lampRed"), -1, 24.8, 11.2, 2, 1, 0.3);
    return M.build(); }
  return M.build();
}
// phase: idle | move | windup | recover (slam) | lwind | lunge | stagger ; k: 0..1 progress within the phase
export function poseMurderer(root, t, phase = "idle", k = 0) {
  const P = root.userData.parts; let torso = Math.sin(t * 1.6) * 0.05, head = Math.sin(t * 1.1) * 0.12, hy = Math.sin(t * 0.7) * 0.2, rz = 0;
  if (phase === "move") { torso = 0.25 + Math.sin(t * 8) * 0.08; head = 0.1; hy = 0; }
  else if (phase === "windup") { torso = -0.5 * k; head = -0.7 * k; hy = 0; }
  else if (phase === "recover") { torso = 0.95 * (1 - k * 0.6); head = 0.75 * (1 - k * 0.6); hy = 0; }
  else if (phase === "lwind") { torso = -0.25 * k; head = 0.5 * k; hy = 0; }
  else if (phase === "lunge") { torso = 0.7; head = 0.4; hy = 0; }
  else if (phase === "stagger") { rz = Math.sin(t * 14) * 0.18; head = 0.3; hy = Math.sin(t * 9) * 0.5; }
  P.torso.rotation.set(torso, 0, rz); P.head.rotation.set(head, hy, 0);
}
