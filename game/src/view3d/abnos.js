// Block models of the abnormalities as they sit in their units (fan designs, after this game's own 2D sprites).
// One entry per abnormality id: { make() → model root, pose(root, t, unit, scene) }. A new abnormality is one entry;
// anything without one falls back to its 2D picture (see view.js). Models face +z and stand on y = 0; the unit's
// ceiling is at WALL_H (42), so hanging ones start there.
import { Model, murdererModel, poseMurderer } from "./kit.js";
import { mat } from "./tex.js";

const TOP = 42;
// a chunky ball: three crossed slabs and a core
const ball = (M, p, m, cx, cy, cz, r) => { const a = r * 0.7, c = r * 0.86, d = r * 0.5;
  return M.box(p, m, cx - r, cy - a, cz - a, 2 * r, 2 * a, 2 * a).box(p, m, cx - a, cy - r, cz - a, 2 * a, 2 * r, 2 * a).box(p, m, cx - a, cy - a, cz - r, 2 * a, 2 * a, 2 * r)
    .box(p, m, cx - c, cy - c, cz - d, 2 * c, 2 * c, 2 * d).box(p, m, cx - c, cy - d, cz - c, 2 * c, 2 * d, 2 * c).box(p, m, cx - d, cy - c, cz - c, 2 * d, 2 * c, 2 * c); };
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const bone = () => mat("w_bone", { base: "#e8e0cc", amt: 0.04 }), dark = () => mat("dark"), steel = () => mat("steel"), steelD = () => mat("steelDark");

// 단 한 번의 악과 수백 가지의 선행: a skull crowned with thorns on a floating navy cross
function oneSin() {
  const M = new Model(), navy = mat("a_cross", { base: "#2a3466", pat: "wood", amt: 0.07 }), nd = mat("a_crossD", { base: "#1a2046", amt: 0.06 }), b = bone(), bs = mat("a_boneS", { base: "#b8ae98", amt: 0.05 }), dk = dark(), th = mat("w_thorn", { base: "#541c18", amt: 0.1 }), thr = mat("a_thornR", { base: "#9a3428", amt: 0.08 });
  M.part("float", [0, 20, 0]);
  M.box("float", navy, -2.4, 5, -1.7, 4.8, 31, 3.4).box("float", navy, -12, 23, -1.7, 24, 4.8, 3.4)
    .box("float", nd, -2.9, 4, -2.2, 5.8, 1.6, 4.4).box("float", nd, -2.9, 35.4, -2.2, 5.8, 1.4, 4.4).box("float", nd, -13, 22.5, -2.2, 1.4, 5.8, 4.4).box("float", nd, 11.6, 22.5, -2.2, 1.4, 5.8, 4.4)
    .box("float", nd, -1, 8, 1.7, 2, 12, 0.3).box("float", nd, -9.5, 24.9, 1.7, 5, 1, 0.3).box("float", nd, 4.5, 24.9, 1.7, 5, 1, 0.3);
  // the skull, in front of the crossing
  M.box("float", b, -5, 21.6, 1.7, 10, 8.4, 7).box("float", b, -4.2, 29.8, 2.3, 8.4, 1.2, 5.8).box("float", b, -3.4, 18, 2.6, 6.8, 3.8, 5.4).box("float", bs, -5.2, 21.6, 1.9, 1, 3, 6.6).box("float", bs, 4.2, 21.6, 1.9, 1, 3, 6.6)
    .box("float", dk, -3.7, 23.4, 8.7, 2.9, 3.2, 0.25).box("float", dk, 0.8, 23.4, 8.7, 2.9, 3.2, 0.25).box("float", dk, -0.7, 21.4, 8.7, 1.4, 1.7, 0.25).box("float", dk, -3, 19.9, 8, 6, 0.4, 0.25)
    .box("float", mat("lampRed"), -2.6, 24.4, 8.8, 0.8, 0.8, 0.2).box("float", mat("lampRed"), 1.9, 24.4, 8.8, 0.8, 0.8, 0.2);
  for (let i = 0; i < 5; i++) M.box("float", dk, -2.5 + i * 1.15, 18.2, 8, 0.3, 1.8, 0.2);
  // crown of thorns
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 5.9, z = 5.2 + Math.sin(a) * 4.4; M.box("float", i % 2 ? thr : th, x - 0.9, 27.6 + (i % 3) * 0.3, z - 0.9, 1.8, 1.5, 1.8); if (i % 2) M.box("float", th, x * 1.16 - 0.4, 28.2, 5.2 + (z - 5.2) * 1.2 - 0.4, 0.8, 2.2 + (i % 4) * 0.4, 0.8, { r: [Math.sin(a) * 25, 0, -Math.cos(a) * 25] }); }
  return M.build();
}
// 거미봉오리: a dark bud hanging from its thread, weeping red eyes; white cocoons around it
function spiderBud() {
  const M = new Model(), pu = mat("a_bud", { base: "#2a1c3a", pat: "iron", amt: 0.1 }), pd = mat("a_budD", { base: "#181024", amt: 0.08 }), rim = mat("a_budRim", { base: "#8ac8a0", amt: 0.05 }), eye = mat("lampRed"), web = mat("a_web", { base: "#d8d4c8", pat: "wrap", amt: 0.05 });
  M.part("bud", [0, TOP, 0]).part("c0", [-13, TOP, -4]).part("c1", [12, TOP, -6]).part("c2", [9, TOP, 9]);
  const L = [[6, 2.5, 5], [8.5, 3.5, 10], [12, 5, 15], [17, 5, 17.5], [22, 4.5, 15.5], [26.5, 3.5, 11.5], [30, 3, 7], [33, 2.5, 4]];
  for (const [y, h, w] of L) M.box("bud", pu, -w / 2, y, -w / 2, w, h, w);
  M.box("bud", pd, -1, 3.5, -1, 2, 2.5, 2).box("bud", web, -0.35, 35.5, -0.35, 0.7, TOP - 35.5, 0.7);
  for (const [x, y, s, f] of [[-3.5, 18, 3.4, "s"], [2.6, 23.4, 2.4, "s"], [1.8, 12.6, 2.2, "s"], [-5, 24, 1.8, "s"], [0, 20, 3, "e"], [-2, 13, 2.2, "e"], [1, 25, 2, "w"], [-1, 15, 2.6, "w"], [-2, 21, 2.6, "n"], [3, 15, 2, "n"]]) {
    const w = y < 12 || y > 26 ? 5.8 : y < 17 || y > 22 ? 7.75 : 8.75;
    if (f === "s") M.box("bud", rim, x - 0.4, y - 0.4, w, s + 0.8, s + 0.8, 0.25).box("bud", eye, x, y, w + 0.25, s, s, 0.25).box("bud", pd, x + s * 0.3, y + s * 0.2, w + 0.5, s * 0.4, s * 0.6, 0.12);
    else if (f === "n") M.box("bud", rim, x - 0.4, y - 0.4, -w - 0.25, s + 0.8, s + 0.8, 0.25).box("bud", eye, x, y, -w - 0.5, s, s, 0.25);
    else if (f === "e") M.box("bud", rim, w, y - 0.4, x - 0.4, 0.25, s + 0.8, s + 0.8).box("bud", eye, w + 0.25, y, x, 0.25, s, s);
    else M.box("bud", rim, -w - 0.25, y - 0.4, x - 0.4, 0.25, s + 0.8, s + 0.8).box("bud", eye, -w - 0.5, y, x, 0.25, s, s);
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4, x = Math.cos(a), z = Math.sin(a); M.box("bud", pd, x * 3 - 0.45, 31, z * 3 - 0.45, 0.9, 7, 0.9, { r: [z * 48, 0, -x * 48], p: [x * 3, 34, z * 3] }).box("bud", pd, x * 8.4 - 0.4, 24.5, z * 8.4 - 0.4, 0.8, 7, 0.8, { r: [-z * 14, 0, x * 14] }); }
  [["c0", -13, -4, 19, 4.4], ["c1", 12, -6, 25, 3.6], ["c2", 9, 9, 14, 3.2]].forEach(([p, x, z, y, w]) => M.box(p, web, x - w / 2, y, z - w / 2, w, w * 1.8, w).box(p, web, x - w * 0.36, y - 1, z - w * 0.36, w * 0.72, w * 1.8 + 2, w * 0.72).box(p, web, x - 0.25, y + w * 1.8, z - 0.25, 0.5, TOP - y - w * 1.8, 0.5).box(p, pd, x - w / 2 - 0.1, y + w * 0.7, z - w / 2 - 0.1, w + 0.2, 0.5, w + 0.2));
  return M.build();
}
// 부서져 가는 갑옷: an empty suit of black lacquered armour kneeling behind its sword
function armor() {
  const M = new Model(), lac = mat("a_lac", { base: "#1c1c22", amt: 0.08 }), lac2 = mat("a_lac2", { base: "#2c2c36", pat: "plate", amt: 0.06 }), red = mat("w_dd_r", { base: "#b02a2a", amt: 0.05 }), br = mat("w_dd_br", { base: "#c8a040", amt: 0.06 }), b = bone(), dk = dark();
  M.part("torso", [0, 6, 0]).part("head", [0, 19, 0], "torso");
  // folded legs and the skirt plates
  M.box("root", lac, -8, 0, -8, 6.5, 4.5, 15).box("root", lac, 1.5, 0, -8, 6.5, 4.5, 15).box("root", lac2, -8.6, 0, 4, 7.6, 3, 4).box("root", lac2, 1, 0, 4, 7.6, 3, 4);
  for (const x of [-8.4, -2.7, 3]) M.box("root", lac2, x, 3.4, 2.4, 5.4, 4.6, 1.2, { r: [-22, 0, 0] }).box("root", red, x, 5.6, 3.3, 5.4, 0.5, 0.3, { r: [-22, 0, 0], p: [x + 2.7, 5.7, 3] }).box("root", red, x, 4.2, 3.9, 5.4, 0.5, 0.3, { r: [-22, 0, 0], p: [x + 2.7, 5.7, 3] });
  // cuirass, cords, the red crest on the chest
  M.box("torso", lac, -6.5, 6, -4.5, 13, 12, 8.5).box("torso", lac2, -6.8, 6, -4.8, 13.6, 2, 9.1).box("torso", red, -6.7, 10.4, -4.7, 13.4, 0.6, 8.9).box("torso", red, -6.7, 13.4, -4.7, 13.4, 0.6, 8.9).box("torso", red, -6.7, 16, -4.7, 13.4, 0.6, 8.9)
    .box("torso", red, -2.4, 11.4, 4, 4.8, 1.6, 0.35).box("torso", red, -0.8, 9.9, 4, 1.6, 4.6, 0.35).box("torso", br, -0.6, 17, 4, 1.2, 1, 0.3).box("torso", dk, -3.4, 17.6, -3, 6.8, 1.2, 6);
  // shoulder guards and arms resting on the thighs
  for (const sx of [-1, 1]) { const x0 = sx < 0 ? -11.6 : 6.8; M.box("torso", lac2, x0, 11, -4, 4.8, 7.4, 8, { r: [0, 0, sx * 10] }).box("torso", red, x0 - 0.1, 14.4, -4.1, 5, 0.6, 8.2, { r: [0, 0, sx * 10], p: [x0 + 2.4, 14.7, 0] }).box("torso", br, x0 - 0.1, 11, -4.1, 5, 0.6, 8.2, { r: [0, 0, sx * 10], p: [x0 + 2.4, 14.7, 0] })
    .box("torso", lac, sx < 0 ? -10 : 6.8, 5.4, -1.5, 3.2, 7, 4.4).box("torso", lac2, sx < 0 ? -9.8 : 6.6, 4.4, 1, 3.2, 2.6, 6); }
  // helmet: bowl, brim, neck guard, the pale horns; nothing inside but a faint light
  M.box("head", lac, -5, 20.6, -5, 10, 5.4, 10).box("head", lac, -4, 26, -4, 8, 1.4, 8).box("head", lac2, -5.8, 20.2, 4, 11.6, 1.2, 3).box("head", br, -1, 21.6, 5, 2, 3.2, 0.4)
    .box("head", lac2, -7, 16.6, -7, 14, 4.4, 3.4, { r: [14, 0, 0] }).box("head", lac2, -7.4, 16.6, -4.6, 2.6, 4.4, 8).box("head", lac2, 4.8, 16.6, -4.6, 2.6, 4.4, 8).box("head", red, -7.5, 18.4, -4.7, 2.8, 0.5, 8.2).box("head", red, 4.7, 18.4, -4.7, 2.8, 0.5, 8.2)
    .box("head", dk, -3.6, 17, 3, 7.2, 3.6, 1.6).box("head", mat("lampCold"), -2.2, 18.6, 4.6, 1, 0.6, 0.15).box("head", mat("lampCold"), 1.2, 18.6, 4.6, 1, 0.6, 0.15)
    .box("head", b, -1.8, 24.6, 4.4, 1.6, 8.6, 1.2, { r: [0, 0, 28], p: [-1, 24.6, 5] }).box("head", b, 0.2, 24.6, 4.4, 1.6, 8.6, 1.2, { r: [0, 0, -28], p: [1, 24.6, 5] }).box("head", b, -5.6, 31.2, 4.5, 1.1, 3, 1, { r: [0, 0, 10] }).box("head", b, 4.5, 31.2, 4.5, 1.1, 3, 1, { r: [0, 0, -10] });
  // the sword laid before it
  M.box("root", mat("w_dd_b", { base: "#d4d8e4", amt: 0.04 }), -10.5, 0.2, 11.4, 15, 0.4, 1.2).box("root", br, 4.5, 0.1, 10.8, 0.7, 0.7, 2.4).box("root", mat("w_dd_g", { base: "#1e2440", pat: "wrap" }), 5.2, 0.15, 11.4, 5.2, 0.7, 1.2);
  return M.build();
}
// 1.76 MHz: not a thing but a signal — a restless cloud of static and scan lines
function mhz() {
  const M = new Model(), R = rnd(176), cols = ["#f0f0f8", "#b8b8c8", "#7a7a8a", "#44444e", "#e8574a", "#4fc8d0"];
  for (let g = 0; g < 5; g++) M.part(`n${g}`, [0, 19, 0]);
  for (let i = 0; i < 84; i++) {
    const a = R() * Math.PI * 2, e = Math.acos(R() * 2 - 1), r = Math.cbrt(R()), x = Math.sin(e) * Math.cos(a) * 14 * r, y = 19 + Math.cos(e) * 9.5 * r, z = Math.sin(e) * Math.sin(a) * 9 * r;
    const c = R() < 0.07 ? 4 + (i % 2) : Math.floor(R() * R() * 4), line = R() < 0.3, w = line ? 4 + R() * 12 : 0.8 + R() * 2.6, h = line ? 0.45 : 0.8 + R() * 2.2;
    M.box(`n${i % 5}`, mat(`n_c${c}`, { base: cols[c], emissive: c !== 3 }), x - w / 2, y - h / 2, z - 0.6, w, h, line ? 0.5 : 0.8 + R() * 1.6);
  }
  ball(M, "n0", mat("n_core", { base: "#0c0c12" }), 0, 19, 0, 4.2);
  return M.build();
}
// 요정의 축제: a small queen with glassy wings and her court circling her
function fairy() {
  const M = new Model(), tl = mat("f_body", { base: "#8ee8dc", amt: 0.04 }), td = mat("f_bodyD", { base: "#4cb8ac", amt: 0.05 }), w = mat("w_wb_w", { base: "#d8f8f6", emissive: true, alpha: 0.85 }), wv = mat("f_vein", { base: "#7ee8f0", emissive: true, alpha: 0.85 }), dk = dark(), pk = mat("f_pink", { base: "#f08aa0" }), sp = mat("f_spark", { base: "#e8fffc", emissive: true });
  M.part("body", [0, 21, 0]).part("wingL", [-2, 22, -1.6], "body").part("wingR", [2, 22, -1.6], "body").part("orbit", [0, 21, 0]);
  ball(M, "body", tl, 0, 26, 0, 4.2);
  M.box("body", dk, -2.2, 25.6, 3.9, 1, 1.5, 0.3).box("body", dk, 1.2, 25.6, 3.9, 1, 1.5, 0.3).box("body", pk, -3.2, 24.3, 3.6, 1.2, 0.8, 0.3).box("body", pk, 2, 24.3, 3.6, 1.2, 0.8, 0.3).box("body", pk, -0.5, 24.2, 4, 1, 0.5, 0.25)
    .box("body", td, -1.6, 30, -0.3, 0.6, 3, 0.6, { r: [0, 0, 18] }).box("body", td, 1, 30, -0.3, 0.6, 3, 0.6, { r: [0, 0, -18] }).box("body", sp, -2.9, 32.6, -0.5, 1, 1, 1).box("body", sp, 1.9, 32.6, -0.5, 1, 1, 1)
    .box("body", tl, -2.8, 16.4, -2.2, 5.6, 6, 4.4).box("body", td, -2.2, 13.4, -1.8, 4.4, 3.2, 3.6).box("body", td, -1.4, 10.6, -1.4, 3, 3, 2.8).box("body", td, -0.2, 8.6, -1.1, 2.4, 2.2, 2.2).box("body", td, 1.4, 7.8, -0.9, 2.6, 1.6, 1.8).box("body", td, 3.2, 8.8, -0.8, 1.4, 2.2, 1.6)
    .box("body", tl, -4.6, 18.4, -1, 1.8, 3.4, 2).box("body", tl, 2.8, 18.4, -1, 1.8, 3.4, 2);
  for (const [p, s] of [["wingL", -1], ["wingR", 1]]) { const x = (a, wd) => (s < 0 ? -2 - a - wd : 2 + a);
    M.box(p, w, x(0, 11), 22, -1.8, 11, 7.5, 0.35).box(p, w, x(2, 8), 29.5, -1.8, 8, 2.4, 0.35).box(p, w, x(0, 8), 15.4, -1.8, 8, 6, 0.35).box(p, w, x(1, 5), 12.6, -1.8, 5, 2.8, 0.35)
      .box(p, wv, x(0, 10), 25.4, -1.4, 10, 0.5, 0.15).box(p, wv, x(0, 7), 18.2, -1.4, 7, 0.5, 0.15).box(p, wv, x(5, 0.5), 22.4, -1.4, 0.5, 6.6, 0.15); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, x = Math.cos(a) * 13, z = Math.sin(a) * 13, y = 21 + [3, -4, 6][i]; ball(M, "orbit", tl, x, y, z, 1.5); M.box("orbit", td, x - 0.7, y - 3.4, z - 0.7, 1.4, 2.2, 1.4).box("orbit", w, x + 1, y - 1.5, z - 0.2, 3.2, 3, 0.3).box("orbit", w, x - 4.2, y - 1.5, z - 0.2, 3.2, 3, 0.3); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 8 + (i % 3) * 4, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 12 + ((i * 5) % 19); M.box("orbit", sp, x - 0.3, y - 1.1, z - 0.3, 0.6, 2.2, 0.6).box("orbit", sp, x - 1.1, y - 0.3, z - 0.3, 2.2, 0.6, 0.6); }
  return M.build();
}
// 뚜껑 따인 웰치어스: a humming vending machine and its two shrimp attendants
function wellcheers() {
  const M = new Model(), body = mat("v_body", { base: "#7a7e8c", pat: "plate", amt: 0.05 }), bd = mat("v_bodyD", { base: "#3a3c48", amt: 0.06 }), pu = mat("w_soda2", { base: "#984caa", emissive: true }), cy = mat("w_soda3", { base: "#56c8d8", emissive: true }), glass = mat("v_glass", { base: "#141a24" }), dk = dark();
  M.box("root", body, -7, 0, -6, 14, 27, 10).box("root", bd, -7.3, 0, -6.3, 14.6, 1.6, 10.6).box("root", bd, -7.3, 26, -6.3, 14.6, 1.6, 10.6).box("root", cy, -6, 22.6, 4, 12, 2.8, 0.3).box("root", pu, -5, 23.4, 4.3, 5.4, 1.2, 0.2)
    .box("root", glass, -6, 9.6, 4, 8.2, 12, 0.3).box("root", bd, 3, 9.6, 4, 3.2, 12, 0.3).box("root", pu, 3.5, 18.4, 4.3, 2.2, 2.4, 0.2).box("root", dk, 3.9, 15.6, 4.3, 1.4, 0.5, 0.2).box("root", glass, -5, 2.6, 4, 8, 4, 0.3).box("root", pu, -2.4, 3, 4.3, 3, 1.5, 0.6);
  const cans = ["#56c8d8", "#e8574a", "#984caa", "#4fd17a", "#f0b429"];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) M.box("root", mat(`v_can${(r + c * 2) % 5}`, { base: cans[(r + c * 2) % 5], emissive: true }), -5.3 + c * 1.85, 10.4 + r * 2.8, 4.3, 1.2, 1.9, 0.2);
  for (let i = 0; i < 3; i++) M.box("root", mat(`v_can${i}`, { base: cans[i], emissive: true }), 3.6 + (i % 2) * 1.2, 12 + i * 1.1, 4.3, 0.8, 0.7, 0.2);
  M.box("root", mat("steel"), 1.5, 27.6, -1, 2.6, 3.6, 2.6).box("root", pu, 1.4, 28.4, -1.1, 2.8, 1.6, 2.8).box("root", dk, 2.2, 31.2, -0.3, 1.2, 0.15, 1.2);
  const sh = mat("s_shell", { base: "#f08a5a", amt: 0.06 }), shd = mat("s_shellD", { base: "#c8603a", amt: 0.06 }), suit = mat("s_suit", { base: "#5a5e6c", pat: "cloth" }), boot = mat("s_boot", { base: "#f0c020" }), wh = mat("s_shirt", { base: "#eeeef2" });
  for (const [p, sx] of [["shL", -1], ["shR", 1]]) { const x = sx * 13.5; M.part(p, [x, 0, 1]).part(p + "H", [x, 13, 1], p);
    M.box(p, boot, x - 2.6, 0, -0.6, 2.2, 3, 3.6).box(p, boot, x + 0.4, 0, -0.6, 2.2, 3, 3.6).box(p, suit, x - 2.4, 3, -0.2, 2, 3, 2.4).box(p, suit, x + 0.4, 3, -0.2, 2, 3, 2.4).box(p, suit, x - 3, 6, -0.8, 6, 7, 3.6).box(p, wh, x - 0.8, 9, 2.8, 1.6, 4, 0.25).box(p, pu, x - 0.3, 8.6, 3, 0.6, 3.6, 0.2)
      .box(p, suit, x - 4.4, 7, 0, 1.4, 5.4, 2).box(p, suit, x + 3, 7, 0, 1.4, 5.4, 2).box(p, sh, x - 4.4, 5.6, 0.1, 1.4, 1.4, 1.8).box(p, sh, x + 3, 5.6, 0.1, 1.4, 1.4, 1.8);
    M.box(p + "H", sh, x - 2.6, 13, -1.6, 5.2, 5.4, 5.2).box(p + "H", shd, x - 2.8, 16.4, -1.8, 5.6, 1, 5.6).box(p + "H", shd, x - 2.8, 14.4, -1.8, 5.6, 0.7, 5.6).box(p + "H", sh, x - 1.2, 13.4, 3.6, 2.4, 2.4, 2.2).box(p + "H", dk, x - 2.9, 15.4, 2, 0.4, 1.2, 1.2).box(p + "H", dk, x + 2.5, 15.4, 2, 0.4, 1.2, 1.2)
      .box(p + "H", shd, x - 1.6, 18.4, 0.6, 0.6, 6, 0.6, { r: [-20, 0, 14] }).box(p + "H", shd, x + 1, 18.4, 0.6, 0.6, 6, 0.6, { r: [-20, 0, -14] }); }
  return M.build();
}
// 오래전의 믿음과 약속: a pale clamp on rods from the ceiling, holding a blue glass orb
function oldFaith() {
  const M = new Model(), wh = mat("o_white", { base: "#e8e4dc", pat: "plate", amt: 0.04 }), whd = mat("o_whiteD", { base: "#b8b2a6", amt: 0.05 }), st = steel(), sd = steelD(), orb = mat("o_orb", { base: "#8ac8f0", emissive: true, amt: 0.05 }), hi = mat("o_orbHi", { base: "#e8f6ff", emissive: true }), cy = mat("lampCold");
  M.part("rig", [0, TOP, 0]).part("orb", [0, 19, 0], "rig");
  M.box("rig", sd, -4.4, 30, -0.7, 1.4, TOP - 30, 1.4).box("rig", sd, 3, 30, -0.7, 1.4, TOP - 30, 1.4).box("rig", st, -5.4, 34, -1.2, 10.8, 1.2, 2.4);
  for (const [y, f] of [[24.6, 1], [8.6, -1]]) { M.box("rig", wh, -7.5, y, -4.5, 15, 5, 9).box("rig", whd, -7.8, y + (f > 0 ? 4.2 : 0), -4.8, 15.6, 0.9, 9.6).box("rig", wh, -11.4, y + 1, -3, 4, 3.2, 6).box("rig", wh, 7.4, y + 1, -3, 4, 3.2, 6).box("rig", sd, -10.6, y + 1.9, 3, 1.4, 1.4, 0.4).box("rig", sd, 9.2, y + 1.9, 3, 1.4, 1.4, 0.4)
    .box("rig", cy, -5.6, y + 2, 4.5, 1.4, 1, 0.25).box("rig", cy, 4.2, y + 2, 4.5, 1.4, 1, 0.25).box("rig", sd, -0.4, y + 0.6, 4.5, 0.8, 3.8, 0.25).box("rig", whd, -4.5, f > 0 ? y - 1.4 : y + 5, -3, 9, 1.4, 6); for (const x of [-6.6, 5.6]) M.box("rig", sd, x, y + 0.5, 4.5, 1, 1, 0.3).box("rig", sd, x, y + 3.5, 4.5, 1, 1, 0.3); }
  M.box("rig", whd, -2.2, 5.6, -2.2, 4.4, 3, 4.4).box("rig", sd, -1.1, 2.6, -1.1, 2.2, 3, 2.2).box("rig", sd, -0.45, 0.8, -0.45, 0.9, 1.8, 0.9);
  ball(M, "orb", orb, 0, 19, 0, 6.4); M.box("orb", hi, -3.6, 21.2, 5.2, 1.8, 2.2, 0.5).box("orb", hi, -1.4, 23.4, 5, 1, 0.8, 0.4);
  return M.build();
}
// 열망하는 심장: a red heart beating on its stand
function heart() {
  const M = new Model(), red = mat("h_red", { base: "#b01c24", pat: "iron", amt: 0.1 }), rd = mat("h_redD", { base: "#701018", amt: 0.08 }), hi = mat("h_hi", { base: "#e84a4a", amt: 0.05 }), sd = steelD();
  M.part("heart", [0, 18, 0]);
  M.box("root", sd, -6, 0, -6, 12, 1.6, 12).box("root", steel(), -1.2, 1.6, -1.2, 2.4, 7.4, 2.4).box("root", sd, -4, 9, -4, 8, 1.2, 8);
  M.box("heart", red, -7, 18.4, -3.4, 6.6, 6.6, 6.8).box("heart", red, 0.4, 18.4, -3.4, 6.6, 6.6, 6.8).box("heart", red, -6.4, 14.4, -3.2, 12.8, 4.4, 6.4).box("heart", red, -4.6, 11.8, -2.8, 9.2, 3, 5.6).box("heart", red, -2.4, 10.2, -2.2, 4.8, 2, 4.4)
    .box("heart", rd, -1.4, 24.4, -1.6, 2.8, 3.4, 3.2).box("heart", rd, 2.6, 24.6, -1.2, 2, 2.2, 2.4).box("heart", rd, -0.3, 13, 3.2, 0.7, 8, 0.3).box("heart", rd, -4.4, 16.6, 3.3, 4.2, 0.6, 0.3).box("heart", rd, 1.6, 20.4, 3.4, 3.4, 0.6, 0.3)
    .box("heart", hi, -5.6, 21.4, 3.4, 2, 2.4, 0.3).box("heart", hi, 2, 22.2, 3.4, 1.4, 1.4, 0.3);
  return M.build();
}

const sway = (o, t, a = 0.04, sp = 0.9) => { o.rotation.z = Math.sin(t * sp) * a; o.rotation.x = Math.cos(t * sp * 0.8) * a * 0.7; };
export const ABNO3D = {
  one_sin: { make: oneSin, pose(r, t) { const f = r.userData.parts.float; f.position.y = 20 + Math.sin(t * 1.2) * 1.2; f.rotation.y = Math.sin(t * 0.5) * 0.12; } },
  spider_bud: { make: spiderBud, pose(r, t) { const P = r.userData.parts; sway(P.bud, t, 0.035); sway(P.c0, t + 1, 0.07, 1.3); sway(P.c1, t + 2, 0.06, 1.1); sway(P.c2, t + 3, 0.08, 1.5); } },
  murderer: { make: () => murdererModel(true), pose(r, t) { poseMurderer(r, t, "idle"); } },
  armor: { make: armor, pose(r, t) { const P = r.userData.parts; P.torso.rotation.x = 0.06 + Math.sin(t * 0.8) * 0.012; P.head.rotation.x = 0.2 + Math.sin(t * 0.6) * 0.03; } },
  mhz176: { make: mhz, pose(r, t) { const P = r.userData.parts, k = Math.floor(t * 18); for (let g = 0; g < 5; g++) { const n = P[`n${g}`], h = Math.sin((k + g * 7) * 12.9898) * 43758.5453, a = h - Math.floor(h), b = (a * 7.13) % 1; n.position.x = (a - 0.5) * (g ? 3.4 : 0.6); n.position.y = 19 + (b - 0.5) * (g ? 1.6 : 0.4); n.scale.x = g && a > 0.86 ? 1.5 : 1; n.visible = !(g && b > 0.9); } } },
  fairy_festival: { make: fairy, pose(r, t) { const P = r.userData.parts, f = Math.sin(t * 13) * 0.5; P.body.position.y = 21 + Math.sin(t * 1.8) * 1.3; P.wingL.rotation.y = 0.25 + f; P.wingR.rotation.y = -0.25 - f; P.orbit.rotation.y = t * 0.7; P.orbit.position.y = 21 + Math.sin(t * 1.1) * 0.8; } },
  wellcheers: { make: wellcheers, pose(r, t) { const P = r.userData.parts; P.shL.position.y = Math.abs(Math.sin(t * 2.2)) * 0.5; P.shR.position.y = Math.abs(Math.sin(t * 2.2 + 1.4)) * 0.5; P.shLH.rotation.z = Math.sin(t * 1.4) * 0.12; P.shRH.rotation.z = Math.sin(t * 1.4 + 2) * 0.12; P.shLH.rotation.y = 0.35; P.shRH.rotation.y = -0.35; } },
  old_faith: { make: oldFaith, pose(r, t) { const P = r.userData.parts; sway(P.rig, t, 0.012, 0.7); P.orb.scale.setScalar(1 + Math.sin(t * 1.6) * 0.03); } },
  heart: { make: heart, pose(r, t, u, s) { const h = r.userData.parts.heart, b = Math.max(0, Math.sin(t * 5.2)) ** 6 + 0.5 * Math.max(0, Math.sin(t * 5.2 - 0.9)) ** 6; h.scale.setScalar(1 + b * 0.09); h.visible = !s?.heartHeld; } },
};
ABNO3D.abno_176mhz = ABNO3D.mhz176;
