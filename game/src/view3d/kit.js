// Block-model kit for the 3D view: boxes batched into one mesh per material (few draw calls), with one texel per
// unit on every face (16 units = one facility tile), and models made of named parts with pivots for animation.
// Models: employees built from a member's look / suit / weapon / gifts, weapons, 버려진 살인마 (all fan designs).
import * as THREE from "three";
import { mat, colorMat, COMMON } from "./tex.js";
COMMON();   // the shared materials exist before any model asks for them by name

const TS = 32;   // texels per tile texture
/** collects boxes and turns them into one mesh per material */
export class Batch {
  constructor() { this.by = new Map(); }
  // box from corner (x,y,z) with size (w,h,d). o: { r: [deg x,y,z], p: pivot, skip: "faces to leave out, e.g. 'b' bottom" }
  box(m, x, y, z, w, h, d, o = {}) {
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
  part(name, pivot, parent = "root") { this.parts[name] = { pivot, parent, b: new Batch() }; return this; }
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
  // 제압봉: a black riot baton with a side handle and a yellow band
  baton(b, P) {
    const blk = mat("w_bat", { base: "#1e1e26", amt: 0.07 }), rub = mat("w_grip", { base: "#2c2c36", pat: "wrap" }), yel = mat("w_yel", { base: "#e8b020", amt: 0.04 });
    b.box(P, rub, -0.75, -1.8, -0.75, 1.5, 4.6, 1.5).box(P, blk, -1, -2.4, -1, 2, 0.7, 2).box(P, blk, -0.6, 2.8, -0.6, 1.2, 11.4, 1.2).box(P, yel, -0.7, 4.2, -0.7, 1.4, 0.8, 1.4)
      .box(P, blk, -0.5, 3, 0.6, 1, 1, 2.6).box(P, rub, -0.6, 2.9, 3.2, 1.2, 1.2, 0.8).box(P, blk, -0.75, 14.2, -0.75, 1.5, 0.9, 1.5);
  },
  // 참회: a navy cross on a dark handle, a small skull at the crossing, bound in thorns
  penitence(b, P) {
    const navy = mat("a_cross", { base: "#2a3466", pat: "wood", amt: 0.07 }), th = mat("w_thorn", { base: "#541c18", amt: 0.1 }), thr = mat("a_thornR", { base: "#9a3428", amt: 0.08 }), bone = mat("w_bone", { base: "#e8e0cc", amt: 0.04 }), dk = mat("dark");
    b.box(P, mat("w_grip2", { base: "#22202c", pat: "wrap" }), -0.7, -1.8, -0.7, 1.4, 5, 1.4).box(P, th, -1, -2.6, -1, 2, 0.9, 2).box(P, navy, -0.8, 3.2, -0.8, 1.6, 12.4, 1.6).box(P, navy, -3.6, 10, -0.8, 7.2, 1.8, 1.6)
      .box(P, bone, -1.5, 9.2, 0.8, 3, 3, 1.5).box(P, bone, -1, 8.2, 0.9, 2, 1.1, 1.3).box(P, dk, -1.1, 10.3, 2.3, 0.8, 0.9, 0.15).box(P, dk, 0.3, 10.3, 2.3, 0.8, 0.9, 0.15)
      .box(P, thr, -1.7, 12.1, 0.6, 3.4, 0.6, 1.9).box(P, thr, -1, 5, -1, 2, 0.6, 2).box(P, thr, -1, 7, -1, 2, 0.6, 2);
    [[-3.4, 11.8, 0.2], [2.6, 9.4, -1.1], [-1.3, 14.6, 0.5], [0.6, 6, 0.8], [-1.3, 4.2, -1.2], [2.9, 11.7, 0.4]].forEach(([x, y, z]) => b.box(P, th, x, y, z, 0.7, 0.7, 0.7));
  },
  // 적안: a dark bulb on a stalk, covered in red eyes, with spider legs curling from it
  redeyes(b, P) {
    const d = mat("w_red_d", { base: "#221a2c", amt: 0.08 }), e = mat("lampRed"), rim = mat("w_red_rim", { base: "#5a3a66", amt: 0.05 });
    b.box(P, d, -0.6, -1.8, -0.6, 1.2, 10, 1.2).box(P, rim, -0.8, -2.4, -0.8, 1.6, 0.7, 1.6).box(P, rim, -0.9, 7.6, -0.9, 1.8, 0.8, 1.8)
      .box(P, d, -2.8, 9, -2, 5.6, 4.4, 4).box(P, d, -2, 8.2, -2.8, 4, 6, 5.6).box(P, d, -2, 8.2, -2, 4, 6.6, 4);
    [[-1.7, 11.6, 2.8, 1.5, 1.5, 0.3], [0.4, 9.4, 2.8, 1.1, 1.1, 0.3], [2.8, 10.4, -0.6, 0.3, 1.4, 1.4], [-3.1, 10.2, 0.2, 0.3, 1.2, 1.2], [-0.6, 11, -3.1, 1.3, 1.3, 0.3], [-0.5, 14.8, -0.5, 1, 0.3, 1]].forEach((q) => b.box(P, e, ...q));
    [[-3.6, 30], [2.8, -30]].forEach(([x, r]) => b.box(P, d, x, 6.4, -0.3, 0.8, 4.4, 0.6, { r: [0, 0, r] }).box(P, d, x, 6.4, 1.2, 0.8, 3.6, 0.6, { r: [20, 0, r] }));
  },
  // 후회: a sledgehammer — an iron block strapped and chained to a bandaged handle
  regret(b, P) {
    const c = mat("w_reg_c", { base: "#d8c8a0", pat: "cloth" }), k = mat("w_reg_k", { base: "#2a2a30", amt: 0.06 }), iron = mat("a_iron", { base: "#5a5c66", pat: "iron", amt: 0.1 }), idk = mat("a_ironD", { base: "#2e2f36", amt: 0.1 });
    b.box(P, c, -0.6, -2, -0.6, 1.2, 14.4, 1.2); for (let i = 0; i < 4; i++) b.box(P, k, -0.7, -1 + i * 3.2, -0.7, 1.4, 0.9, 1.4);
    b.box(P, iron, -4.2, 11.4, -2.4, 8.4, 5.2, 4.8).box(P, idk, -4.5, 11, -2.7, 1.2, 6, 5.4).box(P, idk, 3.3, 11, -2.7, 1.2, 6, 5.4).box(P, k, -1.1, 11.1, -2.6, 2.2, 5.8, 5.2).box(P, mat("steel"), -0.5, 13.4, 2.6, 1, 1.2, 0.3)
      .box(P, idk, -0.4, 8.4, 0.7, 0.8, 2.8, 0.5).box(P, idk, -0.4, 6.2, 0.9, 0.8, 1.6, 0.5);
  },
  // 필사즉생: a long katana — wrapped navy hilt, brass guard, pale blade with a darker spine
  daredevil(b, P) {
    const bl = mat("w_dd_b", { base: "#d4d8e4", amt: 0.04 }), sp = mat("w_dd_s", { base: "#7a8094", amt: 0.05 }), g = mat("w_dd_g", { base: "#1e2440", pat: "wrap" }), br = mat("w_dd_br", { base: "#c8a040", amt: 0.06 }), red = mat("w_dd_r", { base: "#b02a2a", amt: 0.05 });
    b.box(P, g, -0.55, -2.4, -0.7, 1.1, 5.6, 1.4).box(P, br, -0.65, -2.9, -0.8, 1.3, 0.6, 1.6).box(P, red, -0.6, -0.4, -0.75, 1.2, 0.5, 1.5).box(P, br, -1.5, 3.2, -1.3, 3, 0.6, 2.6)
      .box(P, bl, -0.25, 3.8, -0.75, 0.5, 13.6, 1.3).box(P, sp, -0.3, 3.8, -0.95, 0.6, 13.2, 0.4).box(P, bl, -0.25, 17.4, -0.75, 0.5, 1.1, 0.9).box(P, bl, -0.25, 18.5, -0.75, 0.5, 0.7, 0.5);
  },
  // 날갯짓: a green wand, a pale-blue crystal at the tip, two small glowing wings
  wingbeat(b, P) {
    const t = mat("w_wb_t", { base: "#3c9a72", pat: "wrap", amt: 0.05 }), cr = mat("w_wb_c", { base: "#9af0e8", emissive: true, amt: 0.04 }), w = mat("w_wb_w", { base: "#d8f8f6", emissive: true, alpha: 0.85 }), gd = mat("w_dd_br", { base: "#c8a040", amt: 0.06 });
    b.box(P, t, -0.5, -1.8, -0.5, 1, 10.6, 1).box(P, gd, -0.7, -2.3, -0.7, 1.4, 0.6, 1.4).box(P, gd, -0.9, 8.6, -0.9, 1.8, 0.8, 1.8)
      .box(P, cr, -1.4, 9.8, -1.4, 2.8, 2.4, 2.8).box(P, cr, -1.9, 10.4, -0.9, 3.8, 1.2, 1.8).box(P, cr, -0.9, 10.4, -1.9, 1.8, 1.2, 3.8).box(P, cr, -0.8, 12.2, -0.8, 1.6, 1.4, 1.6).box(P, cr, -0.4, 13.6, -0.4, 0.8, 0.9, 0.8)
      .box(P, w, 1.6, 7.6, -0.15, 3.6, 3, 0.3, { r: [0, 0, -20] }).box(P, w, -5.2, 7.6, -0.15, 3.6, 3, 0.3, { r: [0, 0, 20] });
  },
  // 소다: a grey pistol fed by a purple can, a cyan sight
  soda(b, P) {
    const m = mat("w_soda", { base: "#7a7e8c", amt: 0.05 }), dk = mat("w_soda_d", { base: "#3a3c48", amt: 0.05 }), pu = mat("w_soda2", { base: "#984caa", emissive: true }), cy = mat("w_soda3", { base: "#56c8d8", emissive: true });
    b.box(P, dk, -0.6, -1.8, -0.8, 1.2, 4.2, 1.8).box(P, m, -0.75, 2.2, -1.2, 1.5, 2, 7).box(P, dk, -0.5, 2.6, 5.8, 1, 1.1, 1).box(P, pu, -0.9, -0.6, 1.2, 1.8, 2.8, 1.8).box(P, mat("steel"), -0.8, 2.2, 1.3, 1.6, 0.4, 1.6)
      .box(P, cy, -0.3, 4.2, 4.6, 0.6, 0.5, 0.6).box(P, pu, -0.8, 2.7, 0.2, 1.6, 0.6, 3).box(P, dk, -0.3, 1, -0.2, 0.6, 1.2, 1.4);
  },
  pistol(b, P) { const m = mat("w_pistol", { base: "#1e1c28", amt: 0.06 }); b.box(P, m, -0.5, -1.8, -0.7, 1, 3.9, 1.5).box(P, m, -0.6, 2, -0.9, 1.2, 1.6, 5.4).box(P, mat("steel"), -0.3, 2.4, 4.5, 0.6, 0.7, 0.5).box(P, m, -0.25, 3.6, 3.6, 0.5, 0.4, 0.5).box(P, m, -0.25, 0.8, 0.6, 0.5, 1.2, 1.2); },
};
export function weaponModel(id) { const m = new Model(); (W[id] || W.baton)(m, "root"); return m.build(); }

// ---------------------------------------------------------------- employees (25.5 units tall — head 8, long legs; face +z)
const SUITS = {
  standard: { coat: "#2e2e3a", pants: "#24242e", shirt: "#eeeef2" }, clerk: { coat: "#6a6878", pants: "#3a3846", shirt: "#dcdae4", tie: "#3a3a48" },
  penitence: { coat: "#2a3460", pants: "#242a52", wrap: "#7c2a28" }, redeyes: { coat: "#1e1a22", pants: "#161218", studs: "#e8302a" }, regret: { coat: "#d8c8a0", pants: "#5a5040", wrap: "#2a2a30" },
  wingbeat: { coat: "#469994", pants: "#24242e", wrap: "#b4f2e8" }, soda: { coat: "#626672", pants: "#24242e", wrap: "#984caa" }, noise: { coat: "#3a3a48", pants: "#2a2a34", wrap: "#a8a6b8" }, daredevil: { coat: "#5a2a30", pants: "#2a1a1e", wrap: "#c8c8d0" },
};
const HAIR_KIND = { short: "cap", side: "cap", center: "cap", messy: "spiky", spiky: "spiky", curly: "afro", afro: "afro", mohawk: "mohawk", long: "long", wavy: "long", hime: "long", longbang: "cap", bob: "bob", pony: "pony", sidepony: "pony", braid: "pony", twin: "twin", bun: "bun", buzz: "buzz", bald: "bald" };
/** signature of everything that changes a member's model */
export const lookSig = (m) => JSON.stringify([m.look, m.suit, m.weapon, m.gifts, m.armorStage, m.clerk]);
export function employeeModel(m) {
  const L = m.look || {}, S = SUITS[m.suit] || SUITS[m.clerk ? "clerk" : "standard"], M = new Model();
  const skin = colorMat(L.skin || "#f2ccb0", "flat", 0.025), hair = colorMat(L.hairColor || "#42302c", "hair", 0.09), coat = colorMat(S.coat, "cloth"), pants = colorMat(S.pants, "cloth"), shoe = mat("shoe", { base: "#16161c" });
  const eye = colorMat(L.eyeColor || "#1e1c28", "flat", 0), dark = mat("dark");
  // proportions: legs 10.5, torso 7, head 8 (25.5 tall). The torso, arms and face below are laid out on simpler grids
  // (torso 8..16, head 11×10×10 from y 12) and mapped onto the real ones here.
  { const box0 = M.box.bind(M), sx = 8 / 11, sy = 0.8, sz = 0.76, ty = (y) => 10.5 + (y - 8) * 0.875;
    M.box = (part, mt, x, y, z, w, h, d, o) => part === "head" ? box0(part, mt, x * sx, 17.5 + (y - 12) * sy, z * sz, w * sx, h * sy, Math.max(0.2, d * sz), o?.p ? { ...o, p: [o.p[0] * sx, 17.5 + (o.p[1] - 12) * sy, o.p[2] * sz] } : o)
      : part === "body" || part === "armL" || part === "armR" ? box0(part, mt, x, ty(y), z, w, h * 0.875, d, o?.p ? { ...o, p: [o.p[0], ty(o.p[1]), o.p[2]] } : o) : box0(part, mt, x, y, z, w, h, d, o); }
  M.part("body", [0, 10.5, 0]).part("head", [0, 17.5, 0], "body").part("armL", [-4.7, 16.8, 0], "body").part("armR", [4.7, 16.8, 0], "body").part("legL", [-1.8, 10.5, 0]).part("legR", [1.8, 10.5, 0]);
  for (const [g, x] of [["legL", -3.4], ["legR", 0.4]]) M.box(g, pants, x, 1.2, -1.5, 3, 9.6, 3).box(g, pants, x - 0.1, 5.2, -1.6, 3.2, 0.5, 3.2).box(g, shoe, x - 0.1, 0, -1.6, 3.2, 1.4, 4.4);
  M.box("body", coat, -3.6, 8, -2, 7.2, 8, 4).box("body", coat, -4.6, 14.3, -2.1, 9.2, 1.8, 4.2).box("body", skin, -1.2, 15.6, -1.1, 2.4, 1, 2.2).box("body", colorMat(S.belt || "#16161c"), -3.7, 8, -2.1, 7.4, 1, 4.2);
  for (const [g, x] of [["armL", -5.9], ["armR", 3.6]]) M.box(g, coat, x, 9.4, -1.35, 2.3, 6.4, 2.7).box(g, skin, x + 0.2, 7.8, -1.1, 1.9, 1.7, 2.2);
  const F = 2, band = (c, y, h) => M.box("body", c, -3.75, y, -2.15, 7.5, h, 4.3);   // F: the chest's front face
  const sid = SUITS[m.suit] ? m.suit : "";
  if (sid === "penitence") { const bone = mat("w_bone", { base: "#e8e0cc", amt: 0.04 }), th = mat("a_thornR", { base: "#9a3428", amt: 0.08 }); M.box("body", bone, -0.5, 9.8, F, 1, 5, 0.3).box("body", bone, -1.8, 12.4, F, 3.6, 1, 0.3); band(th, 9, 0.7); for (const g of ["armL", "armR"]) M.box(g, th, g === "armL" ? -6 : 3.5, 10.2, -1.45, 2.5, 0.7, 2.9); }
  else if (sid === "redeyes") { const e = mat("lampRed"), rim = mat("w_red_rim", { base: "#5a3a66", amt: 0.05 }); for (const [x, y, w] of [[-2.6, 12.6, 1.5], [1.2, 12.2, 1.2], [-0.6, 10, 1.3], [1.6, 9.6, 0.8]]) M.box("body", rim, x - 0.25, y - 0.25, F, w + 0.5, w + 0.5, 0.2).box("body", e, x, y, F + 0.2, w, w, 0.2); for (const g of ["armL", "armR"]) M.box(g, e, g === "armL" ? -6.05 : 5.75, 13.4, -0.5, 0.3, 1.1, 1.1); }
  else if (sid === "regret") { const k = colorMat(S.wrap, "wrap", 0.07), st = mat("steel"); band(k, 13.2, 1); band(k, 11, 1); M.box("body", k, -0.55, 9, F, 1.1, 5.2, 0.3).box("body", st, -0.7, 13.1, F + 0.3, 1.4, 1.2, 0.2).box("body", st, -0.7, 10.9, F + 0.3, 1.4, 1.2, 0.2); for (const g of ["armL", "armR"]) M.box(g, k, g === "armL" ? -6 : 3.5, 9.6, -1.45, 2.5, 0.9, 2.9).box(g, k, g === "armL" ? -6 : 3.5, 12.6, -1.45, 2.5, 0.9, 2.9); }
  else if (sid === "wingbeat") { const pale = colorMat(S.wrap, "cloth", 0.04), w = mat("w_wb_w", { base: "#d8f8f6", emissive: true, alpha: 0.85 }); band(pale, 14.6, 0.8); M.box("body", pale, -0.5, 9, F, 1, 5.6, 0.25).box("body", mat("w_wb_c", { base: "#9af0e8", emissive: true }), -0.7, 13, F + 0.25, 1.4, 1.4, 0.25).box("body", w, 0.6, 11, -2.5, 5.4, 4.4, 0.3, { r: [0, -25, -15] }).box("body", w, -6, 11, -2.5, 5.4, 4.4, 0.3, { r: [0, 25, 15] }); }
  else if (sid === "soda") { const pu = mat("w_soda2", { base: "#984caa", emissive: true }), cy = mat("w_soda3", { base: "#56c8d8", emissive: true }); band(colorMat(S.wrap, "cloth", 0.05), 12.4, 1.6); M.box("body", pu, -2.8, 9.4, F, 1.2, 2.2, 0.3).box("body", mat("steel"), -2.8, 11.6, F, 1.2, 0.4, 0.3).box("body", cy, 1.4, 12.8, F + 0.2, 1, 0.8, 0.2); }
  else if (sid === "noise") { const cols = ["#e8e8f0", "#a8a8b8", "#6a6a78", "#4fc8d0"]; for (let i = 0; i < 14; i++) M.box("body", mat(`n_sp${i % 4}`, { base: cols[i % 4], emissive: true }), -3.3 + ((i * 37) % 60) / 10, 9.2 + ((i * 53) % 52) / 10, F, 0.6 + (i % 3) * 0.5, 0.4, 0.2); band(colorMat(S.wrap, "flat", 0.08), 14.6, 0.6); }
  else if (sid === "daredevil") { const lac = mat("a_lac", { base: "#1c1c22", amt: 0.08 }), red = mat("w_dd_r", { base: "#b02a2a", amt: 0.05 }), br = mat("w_dd_br", { base: "#c8a040", amt: 0.06 }); M.box("body", lac, -3.8, 10, -2.2, 7.6, 5, 4.4).box("body", red, -3.9, 12.2, -2.3, 7.8, 0.5, 4.6).box("body", red, -3.9, 10.8, -2.3, 7.8, 0.5, 4.6).box("body", br, -0.8, 13, F + 0.2, 1.6, 1.4, 0.25); for (const x of [-3.9, -1.2, 1.5]) M.box("body", lac, x, 5.6, 1.6, 2.4, 3.2, 0.8).box("body", red, x, 6.6, 2.4, 2.4, 0.4, 0.15); for (const g of ["armL", "armR"]) M.box(g, lac, g === "armL" ? -6.6 : 3.4, 12, -1.9, 3.2, 4, 3.8).box(g, red, g === "armL" ? -6.7 : 3.3, 13.4, -2, 3.4, 0.5, 4); }
  else if (S.wrap) { const w = colorMat(S.wrap, "wrap", 0.07); band(w, 12.6, 1.4); band(w, 9.8, 1.1); }
  else {   // the company suit: shirt, tie, lapels, buttons
    M.box("body", colorMat(S.shirt || "#eeeef2"), -1.3, 11.4, F, 2.6, 4.4, 0.2).box("body", colorMat(S.tie || L.tie || "#c42c34"), -0.45, 9.6, F + 0.2, 0.9, 5.8, 0.2).box("body", colorMat(S.tie || L.tie || "#c42c34"), -0.7, 14.6, F + 0.2, 1.4, 0.9, 0.25)
      .box("body", pants, -2.7, 11.6, F, 1.4, 4.2, 0.35).box("body", pants, 1.3, 11.6, F, 1.4, 4.2, 0.35).box("body", dark, 0.9, 10.2, F, 0.5, 0.5, 0.3).box("body", dark, 0.9, 9.2, F, 0.5, 0.5, 0.3);
    if (m.clerk) M.box("body", colorMat("#e8e6e0"), 1.6, 12.8, F + 0.35, 1.4, 1, 0.15);   // a clerk's name badge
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
  if (g.brooch === "noise") M.box("body", mat("lampCold"), 1.4, 12.6, 2.4, 1.4, 1.4, 0.3);
  const root = M.build();
  // the weapon rides in the right hand, pointing forward
  const w = weaponModel(m.weapon || "baton"); w.position.set(0.05, -5.9, 0.4); w.rotation.x = Math.PI / 2; w.scale.setScalar(0.8); root.userData.parts.armR.add(w); root.userData.weapon = w;
  return root;
}
// walking / idle / swing / panic / work poses
export function poseEmployee(root, t, { walk = 0, swing = -1, panic = false, work = false, dead = false, look = 0 } = {}) {
  const P = root.userData.parts, s = Math.sin(t * 9) * walk;
  P.legL.rotation.x = s * 0.7; P.legR.rotation.x = -s * 0.7; P.armL.rotation.x = -s * 0.6; P.armR.rotation.x = s * 0.6 - 0.35;
  const y0 = (P.body.userData.y0 ??= P.body.position.y);   // the hip height: the bob is added to it, never replaces it
  P.body.position.y = y0 + Math.abs(Math.cos(t * 9)) * 0.5 * walk + Math.sin(t * 2) * 0.12 * (1 - walk);
  P.head.rotation.set(Math.sin(t * 1.3) * 0.03, look, 0); P.armL.rotation.z = P.armR.rotation.z = 0;
  if (swing >= 0 && swing < 1) P.armR.rotation.x = -2.2 + Math.sin(swing * Math.PI) * 2.4 - 0.4;
  if (work) { P.armL.rotation.x = P.armR.rotation.x = -1.2 + Math.sin(t * 5) * 0.15; }
  if (panic) { P.armL.rotation.x = P.armR.rotation.x = -2.7; P.armL.rotation.z = -0.4 + Math.sin(t * 20) * 0.15; P.armR.rotation.z = 0.4 - Math.sin(t * 20) * 0.15; P.head.rotation.z = Math.sin(t * 16) * 0.12; }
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
  if (contained) {   // in the unit: a gaunt man with a fixed grin; the iron comes out when he breaks loose
    const sk = mat("a_pale", { base: "#d8d0c4", amt: 0.04 }), hr = mat("a_hairD", { base: "#2a2428", pat: "hair", amt: 0.1 }), dk = mat("dark");
    M.box("head", sk, -3.6, 19.4, -3.2, 7.2, 7.4, 7).box("head", hr, -3.9, 25.2, -3.5, 7.8, 1.9, 7.6).box("head", hr, -3.9, 21.5, -3.6, 7.8, 4, 2).box("head", hr, -3.2, 24, 3.4, 3, 1.4, 0.5)
      .box("head", dk, -2.5, 23, 3.8, 1.5, 1.2, 0.2).box("head", dk, 1, 23, 3.8, 1.5, 1.2, 0.2).box("head", mat("lampRed"), 1.5, 23.3, 3.95, 0.5, 0.5, 0.1).box("head", mat("w_bone", { base: "#e8e0cc" }), -2.2, 20.4, 3.8, 4.4, 1, 0.2).box("head", dk, -2.4, 20.2, 3.75, 4.8, 0.25, 0.2)
      .box("head", st, -3.8, 21.8, -3.4, 7.6, 0.8, 7.4, { skip: "s" });
    return M.build();
  }
  M.box("head", iron, -7, 19.5, -5.5, 14, 11, 12).box("head", idk, -7.4, 27, -5.9, 14.8, 2, 12.8).box("head", idk, -6.4, 18.6, -4.4, 12.8, 0.9, 10.6)
    .box("head", mat("dark"), -4.5, 24, 6.5, 9, 1.2, 0.3).box("head", mat("lampRed"), 1.2, 24.2, 6.6, 1.6, 0.8, 0.3).box("head", idk, 3, 20, 6.5, 0.8, 3.6, 0.3).box("head", rust, -7.3, 20, 2, 0.3, 5, 3).box("head", rust, 2, 29, -3, 4, 0.3, 5);
  for (const [x, y] of [[-5.5, 21], [4.5, 21], [-5.5, 25.6], [4.5, 25.6]]) M.box("head", mat("steel"), x, y, 6.5, 1.2, 1.2, 0.5);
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
