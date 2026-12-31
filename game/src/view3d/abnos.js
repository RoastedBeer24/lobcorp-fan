// Block models of the abnormalities as they sit in their units (fan designs, after this game's own 2D sprites).
// One entry per abnormality id: { make() → model root, pose(root, t, unit, scene) }. A new abnormality is one entry;
// anything without one falls back to its 2D picture (see view.js). Models face +z and stand on y = 0; the unit's
// ceiling is at WALL_H (42), so hanging ones start there.
import * as THREE from "three";
import { Model, murdererModel, poseMurderer, employeeModel, poseEmployee } from "./kit.js";
import { mat } from "./tex.js";

const TOP = 42;
// a chunky ball: three crossed slabs and a core
const ball = (M, p, m, cx, cy, cz, r) => { const a = r * 0.7, c = r * 0.86, d = r * 0.5;
  return M.box(p, m, cx - r, cy - a, cz - a, 2 * r, 2 * a, 2 * a).box(p, m, cx - a, cy - r, cz - a, 2 * a, 2 * r, 2 * a).box(p, m, cx - a, cy - a, cz - r, 2 * a, 2 * a, 2 * r)
    .box(p, m, cx - c, cy - c, cz - d, 2 * c, 2 * c, 2 * d).box(p, m, cx - c, cy - d, cz - c, 2 * c, 2 * d, 2 * c).box(p, m, cx - d, cy - c, cz - c, 2 * d, 2 * c, 2 * c); };
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const bone = () => mat("w_bone", { base: "#e8e0cc", amt: 0.04 }), dark = () => mat("dark"), steel = () => mat("steel"), steelD = () => mat("steelDark");

// 단 한 번의 악과 수백 가지의 선행: a grinning skull run through by a dark cross, a crown of thorns, a pale glow behind
function oneSin() {
  const M = new Model(), navy = mat("a_cross", { base: "#1c2450", pat: "wood", amt: 0.07 }), nd = mat("a_crossD", { base: "#10162e", amt: 0.06 }), b = bone(), bs = mat("a_boneS", { base: "#b8ae98", amt: 0.05 }), dk = dark(), th = mat("w_thorn", { base: "#5a1c18", amt: 0.1 }), thr = mat("a_thornR", { base: "#9a2c24", amt: 0.08 });
  M.part("float", [0, 20, 0]).part("jaw", [0, 16.5, 1], "float");
  // the cross: short arms with flared, notched ends, coming out of the skull
  const end = (x, y, w, h, vert) => { M.box("float", navy, x, y, -1.9, w, h, 3.8).box("float", nd, vert ? x + w / 2 - 0.7 : (x < 0 ? x - 0.05 : x + w - 0.75), vert ? (y > 20 ? y + h - 0.75 : y - 0.05) : y + h / 2 - 0.7, -2, vert ? 1.4 : 0.8, vert ? 0.8 : 1.4, 4); };
  M.box("float", navy, -2, 29, -1.5, 4, 7, 3).box("float", navy, -14.5, 21.6, -1.5, 8, 4, 3).box("float", navy, 6.5, 21.6, -1.5, 8, 4, 3).box("float", navy, -1.8, 5.5, -1.5, 3.6, 7, 3);
  end(-3.4, 36, 6.8, 2.6, true); end(-3, 3.4, 6, 2.2, true); end(-17, 20.2, 2.6, 6.8, false); end(14.4, 20.2, 2.6, 6.8, false);
  // skull
  M.box("float", b, -7, 18.5, -5.5, 14, 10.5, 12.5).box("float", b, -5.8, 29, -4.4, 11.6, 1.6, 10.4).box("float", b, -5.2, 15, -3.4, 10.4, 3.6, 10).box("float", bs, -7.2, 18.5, -3, 0.6, 5, 8).box("float", bs, 6.6, 18.5, -3, 0.6, 5, 8)
    .box("float", dk, -5.4, 20.4, 7, 4.2, 4.6, 0.3).box("float", dk, 1.2, 20.4, 7, 4.2, 4.6, 0.3).box("float", dk, -1, 17.8, 7, 2, 2.4, 0.3).box("float", dk, -4.6, 15.2, 6.6, 9.2, 0.5, 0.3);
  for (let i = 0; i < 6; i++) M.box("float", dk, -3.5 + i * 1.4, 15.6, 6.6, 0.3, 1.9, 0.3);
  M.box("jaw", b, -4.4, 11.6, -2.6, 8.8, 2.8, 8.6).box("jaw", dk, -3.8, 14, -1.6, 7.6, 0.8, 7.2); for (let i = 0; i < 5; i++) M.box("jaw", dk, -2.8 + i * 1.4, 12.8, 6, 0.3, 1.6, 0.3);
  // crown of thorns: two twisted bands across the brow, spikes all round
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * 8, z = 0.8 + Math.sin(a) * 7.2, up = (i % 2) * 1.1; M.box("float", i % 3 ? thr : th, x - 1.1, 25 + up, z - 1.1, 2.2, 1.5, 2.2); if (i % 2 === 0) M.box("float", th, x * 1.14 - 0.35, 25.4, 0.8 + (z - 0.8) * 1.14 - 0.35, 0.7, 2.6, 0.7, { r: [Math.sin(a) * 50, 0, -Math.cos(a) * 50] }); }
  M.box("float", thr, -7.3, 25.2, -5.8, 14.6, 1.1, 13.1).box("float", th, -7.5, 26.4, -6, 15, 0.7, 13.5);
  const root = M.build(), c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 64;
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "rgba(255,244,190,0.85)"); gr.addColorStop(0.45, "rgba(255,236,160,0.35)"); gr.addColorStop(1, "rgba(255,230,140,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })); halo.scale.set(38, 38, 1); halo.position.set(0, 2.5, -7); halo.renderOrder = 1; halo.userData.glow = true;
  root.userData.parts.float.add(halo); root.userData.parts.halo = halo;
  return root;
}
// 거미봉오리: a dark mass hanging from the ceiling, staring out of bloodshot eyes; black legs and white cocoons around it
function spiderBud() {
  const M = new Model(), pu = mat("a_bud", { base: "#241a34", pat: "iron", amt: 0.1 }), pd = mat("a_budD", { base: "#120c1c", amt: 0.08 }), wh = mat("a_budEye", { base: "#58c8a8", amt: 0.04 }), eye = mat("lampRed"), rd = mat("a_eyeR", { base: "#8a1418" }),   /* the eyes: green-blue, a red rose for an iris (after the original) */ web = mat("a_web", { base: "#d8d4c8", pat: "wrap", amt: 0.05 });
  M.part("bud", [0, TOP, 0]).part("c0", [-13, TOP, -4]).part("c1", [12, TOP, -6]).part("c2", [9, TOP, 9]).part("c3", [-10, TOP, 10]).part("c4", [-1, TOP, -13]);
  const L = [[7, 2.5, 5], [9.5, 3.5, 10], [13, 5, 15], [18, 5, 17.5], [23, 4.5, 16], [27.5, 4, 13], [31.5, 4.5, 10], [36, TOP - 36, 7]];
  for (const [y, h, w] of L) M.box("bud", pu, -w / 2, y, -w / 2, w, h, w);
  M.box("bud", pd, -1, 4.5, -1, 2, 2.5, 2);
  const E = (x, y, s, f) => { const w = y < 13 || y > 27 ? 5.6 : y < 18 || y > 23 ? 7.75 : 8.75, i = s * 0.56, q = s * 0.22;
    if (f === "s") M.box("bud", wh, x, y, w, s, s, 0.3).box("bud", rd, x + (s - i) / 2, y + (s - i) / 2, w + 0.3, i, i, 0.2).box("bud", eye, x + (s - i) / 2 + 0.3, y + (s - i) / 2 + 0.3, w + 0.5, i - 0.6, i - 0.6, 0.12).box("bud", pd, x + s / 2 - q / 2, y + s / 2 - q / 2, w + 0.62, q, q, 0.1);
    else if (f === "n") M.box("bud", wh, x, y, -w - 0.3, s, s, 0.3).box("bud", rd, x + (s - i) / 2, y + (s - i) / 2, -w - 0.5, i, i, 0.2);
    else if (f === "e") M.box("bud", wh, w, y, x, 0.3, s, s).box("bud", rd, w + 0.3, y + (s - i) / 2, x + (s - i) / 2, 0.2, i, i).box("bud", pd, w + 0.5, y + s / 2 - q / 2, x + s / 2 - q / 2, 0.1, q, q);
    else M.box("bud", wh, -w - 0.3, y, x, 0.3, s, s).box("bud", rd, -w - 0.5, y + (s - i) / 2, x + (s - i) / 2, 0.2, i, i).box("bud", pd, -w - 0.6, y + s / 2 - q / 2, x + s / 2 - q / 2, 0.1, q, q); };
  [[-5.5, 18.4, 5.4, "s"], [1.6, 23.6, 3.4, "s"], [1.4, 13.4, 3, "s"], [-4.6, 25, 2.4, "s"], [3.6, 19, 2.2, "s"], [-2.5, 19.4, 4.6, "e"], [-3, 13.6, 2.6, "e"], [2, 25, 2.4, "e"], [-1.5, 19, 4.2, "w"], [1.4, 14, 2.6, "w"], [-3, 20, 3.6, "n"], [2.4, 15, 2.4, "n"]].forEach((q) => E(...q));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4, x = Math.cos(a), z = Math.sin(a); M.box("bud", pd, x * 3.5 - 0.5, 30, z * 3.5 - 0.5, 1, 9, 1, { r: [z * 52, 0, -x * 52], p: [x * 3.5, 36, z * 3.5] }).box("bud", pd, x * 10 - 0.4, 17.5, z * 10 - 0.4, 0.8, 12, 0.8, { r: [-z * 12, 0, x * 12] }).box("bud", pd, x * 9 - 0.3, 12.6, z * 9 - 0.3, 0.6, 5.4, 0.6, { r: [-z * 30, 0, x * 30] }); }
  for (let i = 0; i < 7; i++) { const a = i * 2.2 + 1, r = 13 + (i % 3) * 2.5; M.box("bud", pd, Math.cos(a) * r, 26 - (i % 4) * 4, Math.sin(a) * r, 0.45, TOP - 26 + (i % 4) * 4, 0.45); }
  [["c0", -13, -4, 19, 4.4], ["c1", 12, -6, 25, 3.6], ["c2", 9, 9, 14, 3.2], ["c3", -10, 10, 22, 3.4], ["c4", -1, -13, 17, 3.8]].forEach(([p, x, z, y, w]) => M.box(p, web, x - w / 2, y, z - w / 2, w, w * 1.8, w).box(p, web, x - w * 0.36, y - 1, z - w * 0.36, w * 0.72, w * 1.8 + 2, w * 0.72).box(p, web, x - 0.25, y + w * 1.8, z - 0.25, 0.5, TOP - y - w * 1.8, 0.5).box(p, pd, x - w / 2 - 0.1, y + w * 0.7, z - w / 2 - 0.1, w + 0.2, 0.5, w + 0.2));
  return M.build();
}
// 부서져 가는 갑옷: black armour sitting in a spreading skirt of plates, a white crescent on the helmet, a red mark on the chest
function armor() {
  const M = new Model(), lac = mat("a_lac", { base: "#1a1a20", amt: 0.08 }), lac2 = mat("a_lac2", { base: "#2a2a34", pat: "plate", amt: 0.06 }), red = mat("a_armRed", { base: "#d8282c", emissive: true, amt: 0.04 }), b = bone(), dk = dark(), blue = mat("a_armBlue", { base: "#58b8ff", emissive: true });
  M.part("torso", [0, 9, 0]).part("head", [0, 22, 0], "torso");
  // the skirt: tiers of lamellar plates, wider toward the floor
  [[0, 3.4, 22], [3.2, 3.2, 19.5], [6.2, 3, 17], [9, 2.6, 14.5]].forEach(([y, h, w], i) => { M.box("root", i % 2 ? lac2 : lac, -w / 2, y, -w / 2, w, h, w); for (let k = 0; k < 5; k++) M.box("root", dk, -w / 2 + (k + 0.5) * (w / 5) - 0.2, y + 0.2, w / 2, 0.4, h - 0.4, 0.15); });
  // cuirass with the red crest
  M.box("torso", lac, -6.4, 11, -4.5, 12.8, 10.5, 9).box("torso", lac2, -6.8, 11, -4.9, 13.6, 1.6, 9.8).box("torso", lac2, -6.7, 19.6, -4.8, 13.4, 1.9, 9.6).box("torso", dk, -3, 21.4, -2.8, 6, 1, 5.6);
  [[-1.6, 14.2, 3.2, 3.2], [-3.4, 16.4, 2, 1.8], [1.6, 16.6, 2, 1.6], [-2.8, 13, 1.4, 1.4], [1.6, 12.8, 1.6, 1.6], [-0.5, 17.2, 1, 1.8], [-4.2, 14.6, 1, 1], [3.4, 14.8, 1, 1]].forEach(([x, y, w, h]) => M.box("torso", red, x, y, 4.5, w, h, 0.3));
  // layered shoulder guards and long plated arms resting by the skirt
  for (const sx of [-1, 1]) { const o = (x, w) => (sx < 0 ? -x - w : x);
    M.box("torso", lac2, o(5.6, 6.4), 17.4, -4.2, 6.4, 3.4, 8.4, { r: [0, 0, sx * -8] }).box("torso", lac, o(6.4, 6), 14.6, -3.8, 6, 3, 7.6, { r: [0, 0, sx * -14] });
    for (let i = 0; i < 4; i++) M.box("torso", i % 2 ? lac : lac2, o(8.2 + i * 0.5, 4.2), 11.4 - i * 2.6, -2.4, 4.2, 2.9, 5);
    M.box("torso", lac2, o(9.6, 4.4), 1.4, -1.6, 4.4, 2.4, 6.4); }
  // helmet: bowl, brim, wide neck guard, the white crescent and a blue point of light
  M.box("head", lac, -5, 23.6, -5, 10, 5.6, 10).box("head", lac, -4, 29.2, -4, 8, 1.4, 8).box("head", lac2, -5.8, 23.2, 4, 11.6, 1.3, 2.8)
    .box("head", lac2, -7.6, 20.4, -6.4, 15.2, 3.6, 3).box("head", lac2, -7.8, 20.4, -4, 2.8, 3.6, 8.4).box("head", lac2, 5, 20.4, -4, 2.8, 3.6, 8.4).box("head", dk, -3.8, 20.6, 3, 7.6, 2.8, 1.6)
    .box("head", blue, -0.6, 26.6, 5, 1.2, 1.2, 0.3).box("head", b, -1.6, 28.6, 4.6, 3.2, 2.4, 1.2);
  for (const sx of [-1, 1]) [[1.2, 29.4, 4.2, 1.8, 62], [4.2, 31.2, 4, 1.5, 30], [5.9, 34.4, 3.6, 1.2, 4], [5.8, 37.6, 2.4, 0.9, -16]].forEach(([x, y, len, w, r]) => M.box("head", b, sx * x - w / 2, y, 4.6, w, len, 1.1, { r: [0, 0, -sx * r], p: [sx * x, y, 5.1] }));
  return M.build();
}
// 1.76 MHz: nothing stands in the unit — the room itself is full of static
function mhz() {
  const root = new THREE.Group(), P = { root };
  const c = document.createElement("canvas"), g = c.getContext("2d"), R = rnd(176); c.width = 160; c.height = 112; g.fillStyle = "#15160f"; g.fillRect(0, 0, 160, 112);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 160; x += 2) { const v = R(); if (v < 0.42) continue; const k = Math.floor(70 + R() * 150); g.fillStyle = `rgb(${k},${k},${Math.floor(k * 0.92)})`; g.fillRect(x + (y % 2), y, 1 + (v > 0.9 ? 3 : 0), 1); }
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(230,230,220,${0.15 + R() * 0.3})`; g.fillRect(0, Math.floor(R() * 112), 160, 1); }
  [[-5, 1, 30, 25], [1, 0.55, 26, 21], [7, 0.4, 22, 18]].forEach(([z, op, w, h], i) => {
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 - i * 0.2, 1 - i * 0.2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: i > 0, opacity: op, side: THREE.DoubleSide, depthWrite: i === 0 })); m.position.set(0, 15.5, z); m.renderOrder = 2 + i; root.add(m); P[`p${i}`] = m; });
  root.userData.parts = P; return root;
}
// 요정의 축제: a mint-green fairy on four veined wings, glowing, her little ones circling
function fairy() {
  const M = new Model(), tl = mat("f_body", { base: "#9ae8cc", amt: 0.04 }), td = mat("f_bodyD", { base: "#5cc0a0", amt: 0.05 }), hair = mat("f_hair", { base: "#b8f4dc", pat: "hair", amt: 0.06 }), w = mat("f_wing", { base: "#d0fff0", emissive: true, alpha: 0.6 }), wv = mat("f_vein", { base: "#6ad8b8", emissive: true, alpha: 0.9 }), dk = dark(), gold = mat("f_gold", { base: "#f0d040", emissive: true }), sp = mat("f_spark", { base: "#e8fffc", emissive: true });
  M.part("body", [0, 20, 0]).part("wingL", [-1.6, 23, -1.6], "body").part("wingR", [1.6, 23, -1.6], "body").part("orbit", [0, 20, 0]);
  // head with two buns, a small face
  M.box("body", tl, -2.6, 26, -2.4, 5.2, 5, 4.8).box("body", hair, -2.9, 29.4, -2.7, 5.8, 2, 5.4).box("body", hair, -2.9, 26.6, -2.8, 5.8, 3.2, 1.6).box("body", hair, -5.4, 29.6, -1.4, 2.8, 2.8, 2.8).box("body", hair, 2.6, 29.6, -1.4, 2.8, 2.8, 2.8).box("body", hair, -2.4, 29, 2.2, 3.4, 1.3, 0.5)
    .box("body", dk, -1.7, 27.6, 2.4, 0.9, 1.2, 0.2).box("body", dk, 0.8, 27.6, 2.4, 0.9, 1.2, 0.2).box("body", td, -0.5, 26.5, 2.4, 1, 0.4, 0.2)
    // torso, hips, bare legs trailing, arms held out
    .box("body", tl, -0.8, 25, -0.8, 1.6, 1.2, 1.6).box("body", tl, -2.2, 20.4, -1.5, 4.4, 4.8, 3).box("body", td, -2.4, 22.4, -1.7, 4.8, 1.4, 3.4).box("body", tl, -2.8, 17, -1.8, 5.6, 3.6, 3.6).box("body", td, -2.9, 19.6, -1.9, 5.8, 0.8, 3.8)
    .box("body", tl, -2.4, 11.4, -1, 2, 5.8, 2, { r: [-14, 0, 4] }).box("body", tl, 0.4, 11, -0.6, 2, 6.2, 2, { r: [10, 0, -4] }).box("body", tl, -2.5, 7, 0.2, 1.7, 4.8, 1.7, { r: [22, 0, 0] }).box("body", tl, 0.6, 6.4, -1.6, 1.7, 5, 1.7, { r: [-8, 0, 0] })
    .box("body", gold, -2.7, 8.4, 0.3, 2.1, 0.7, 2.1, { r: [22, 0, 0] }).box("body", gold, 0.4, 7.6, -1.6, 2.1, 0.7, 2.1)
    .box("body", tl, -7.4, 22.4, -0.7, 5.4, 1.4, 1.4, { r: [0, 0, -14] }).box("body", tl, 2, 22.4, -0.7, 5.4, 1.4, 1.4, { r: [0, 0, 14] }).box("body", gold, -6.9, 21.5, -0.9, 0.8, 1.8, 1.8, { r: [0, 0, -14] }).box("body", gold, 6.1, 21.5, -0.9, 0.8, 1.8, 1.8, { r: [0, 0, 14] });
  for (const [p, s] of [["wingL", -1], ["wingR", 1]]) { const X = (a, wd) => (s < 0 ? -1.6 - a - wd : 1.6 + a);
    // upper wing sweeps up and out, lower wing down; long ovals built from three strips each, with veins
    [[0, 23, 8, 6], [7, 24, 9, 10], [15, 27, 8, 9]].forEach(([a, y, wd, h]) => M.box(p, w, X(a, wd), y, -1.9, wd, h, 0.3)); [[0, 15, 7, 7], [6, 10.5, 8, 10], [13, 8, 6, 8]].forEach(([a, y, wd, h]) => M.box(p, w, X(a, wd), y, -1.9, wd, h, 0.3));
    M.box(p, wv, X(0, 22), 27.4, -1.6, 22, 0.4, 0.15, { r: [0, 0, s * 12], p: [s * 1.6, 27.4, -1.6] }).box(p, wv, X(0, 18), 18, -1.6, 18, 0.4, 0.15, { r: [0, 0, s * -22], p: [s * 1.6, 18, -1.6] }).box(p, wv, X(8, 0.4), 24.4, -1.6, 0.4, 9, 0.15).box(p, wv, X(16, 0.4), 27.4, -1.6, 0.4, 8, 0.15).box(p, wv, X(7, 0.4), 11, -1.6, 0.4, 9, 0.15).box(p, wv, X(14, 0.4), 8.6, -1.6, 0.4, 7, 0.15); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, x = Math.cos(a) * 14, z = Math.sin(a) * 14, y = 20 + [4, -5, 7][i]; M.box("orbit", tl, x - 1, y, z - 1, 2, 2, 2).box("orbit", td, x - 0.6, y - 2.6, z - 0.6, 1.2, 2.6, 1.2).box("orbit", w, x + 0.8, y - 1.4, z - 0.2, 3.4, 3, 0.25).box("orbit", w, x - 4.2, y - 1.4, z - 0.2, 3.4, 3, 0.25); }
  for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 8 + (i % 3) * 4, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 10 + ((i * 5) % 22); M.box("orbit", sp, x - 0.25, y - 1, z - 0.25, 0.5, 2, 0.5).box("orbit", sp, x - 1, y - 0.25, z - 0.25, 2, 0.5, 0.5); }
  return M.build();
}
// 뚜껑 따인 웰치어스: a white vending machine plastered with purple cans, and two shrimp in overalls and rubber boots
function wellcheers() {
  const M = new Model(), body = mat("v_white", { base: "#e4e2dc", pat: "plate", amt: 0.04 }), bd = mat("v_bodyD", { base: "#2a2a32", amt: 0.06 }), pu = mat("v_purple", { base: "#7a34c8", emissive: true, amt: 0.05 }), pk = mat("v_pink", { base: "#f0c8f0", emissive: true }), grn = mat("v_free", { base: "#b8f03a", emissive: true }), red = mat("v_red", { base: "#e8282c", emissive: true }), dk = dark(), cy = mat("w_soda3", { base: "#56c8d8", emissive: true });
  M.box("root", body, -7.5, 0, -6, 15, 30, 10).box("root", bd, -7.7, 0, -6.2, 15.4, 1.4, 10.4).box("root", bd, -7.7, 29.4, -6.2, 15.4, 1, 10.4)
    // left column of can posters, the big poster, the FREE! sign, the dispenser with one can, the red arrow
    .box("root", bd, -6.6, 5, 4, 4, 23, 0.3).box("root", pu, 0.4, 19.6, 4, 6, 8.4, 0.3).box("root", pk, 1.2, 24.4, 4.3, 4.4, 2.2, 0.15).box("root", pk, 1.6, 21.4, 4.3, 3.6, 1.4, 0.15).box("root", cy, 1.2, 20.2, 4.3, 4.4, 0.7, 0.15)
    .box("root", grn, -1.6, 16.6, 4, 8.2, 2.4, 0.3).box("root", bd, -1.4, 9.4, 4, 7.8, 6.6, 0.3).box("root", pu, 1.4, 10, 4.3, 2.4, 4.4, 0.6).box("root", pk, 1.7, 11.6, 4.9, 1.8, 1.4, 0.1)
    .box("root", red, 1.8, 4, 4, 1.6, 4, 0.3).box("root", red, 0.6, 6.4, 4, 4, 1.2, 0.3).box("root", red, 1.4, 7.4, 4, 2.4, 0.9, 0.3).box("root", red, -1.2, 2, 4, 6, 1.4, 0.3);
  for (let i = 0; i < 4; i++) M.box("root", pu, -6, 6 + i * 5.5, 4.3, 2.8, 4.4, 0.2).box("root", pk, -5.6, 7.8 + i * 5.5, 4.5, 2, 1.2, 0.1);
  const sh = mat("s_shell", { base: "#f08a1e", amt: 0.05 }), shd = mat("s_shellD", { base: "#c84a14", amt: 0.06 }), ov = mat("s_overall", { base: "#2a3460", pat: "cloth" }), boot = mat("s_boot", { base: "#f0d020" });
  for (const [p, sx] of [["shL", -1], ["shR", 1]]) { const x = sx * 14.5; M.part(p, [x, 0, 0]).part(p + "H", [x, 19, 0], p);
    M.box(p, boot, x - 3.4, 0, -1.4, 2.8, 4, 4.8).box(p, boot, x + 0.6, 0, -1.4, 2.8, 4, 4.8).box(p, ov, x - 3.4, 4, -1.6, 2.9, 5, 3.6).box(p, ov, x + 0.5, 4, -1.6, 2.9, 5, 3.6).box(p, ov, x - 3.8, 9, -2.2, 7.6, 6.4, 4.8)
      .box(p, sh, x - 3.6, 15.4, -2, 7.2, 4.2, 4.4).box(p, ov, x - 2.8, 15.4, 2.4, 1.2, 4.2, 0.3).box(p, ov, x + 1.6, 15.4, 2.4, 1.2, 4.2, 0.3).box(p, ov, x - 2.8, 15.4, -2.3, 1.2, 4.2, 0.3).box(p, ov, x + 1.6, 15.4, -2.3, 1.2, 4.2, 0.3)
      .box(p, sh, x - 5.4, 8.4, -1, 1.7, 10, 2.4).box(p, sh, x + 3.7, 8.4, -1, 1.7, 10, 2.4);
    // the head: a long striped carapace reaching forward into a pointed snout, a black eye each side, two whiskers
    M.box(p + "H", sh, x - 3, 19, -3, 6, 6.6, 6.4).box(p + "H", sh, x - 2.4, 20.6, 3.4, 4.8, 4.4, 4).box(p + "H", sh, x - 1.6, 21.4, 7.4, 3.2, 2.8, 3.6).box(p + "H", sh, x - 0.8, 22, 11, 1.6, 1.6, 3)
      .box(p + "H", shd, x - 3.2, 19.6, -2.4, 6.4, 6.2, 1.2).box(p + "H", shd, x - 3.2, 19.6, 0.2, 6.4, 6.2, 1.2).box(p + "H", shd, x - 0.5, 25.6, -3, 1, 1.2, 14.6)
      .box(p + "H", dk, x - 2.7, 22.6, 4.6, 0.4, 1.6, 1.6).box(p + "H", dk, x + 2.3, 22.6, 4.6, 0.4, 1.6, 1.6).box(p + "H", dk, x - 1.2, 16.4, 9, 0.35, 5, 0.35, { r: [20, 0, 10] }).box(p + "H", dk, x + 0.8, 16.4, 9, 0.35, 5, 0.35, { r: [20, 0, -10] }); }
  return M.build();
}
// 오래전의 믿음과 약속: a dark glass ball full of stars, held in a ring of grey interlocking pieces, hanging on three threads
function oldFaith() {
  const M = new Model(), gr = mat("o_grey", { base: "#9a9ca8", pat: "iron", amt: 0.08 }), gd = mat("o_greyD", { base: "#5a5c68", amt: 0.07 }), orb = mat("o_orbN", { base: "#0c1020", amt: 0.06 }), star = mat("o_star", { base: "#f4f8ff", emissive: true }), neb = mat("o_neb", { base: "#5a6a9a", emissive: true, alpha: 0.5 }), dk = dark();
  M.part("rig", [0, TOP, 0]).part("orb", [0, 19, 0], "rig");
  for (const [x, z] of [[-5, 0], [5.4, 0.6], [0, -1]]) M.box("rig", dk, x - 0.2, 26.5, z - 0.2, 0.4, TOP - 26.5, 0.4).box("rig", gr, x - 0.7, 26, z - 0.7, 1.4, 1.4, 1.4);
  ball(M, "orb", orb, 0, 19, 0, 7); M.box("orb", star, -3.8, 21.4, 6.2, 3.4, 2.6, 0.4).box("orb", star, -1.2, 20.4, 6.6, 2, 1.4, 0.4).box("orb", neb, -4.4, 15, 6, 8, 5, 0.3).box("orb", neb, -6.9, 17, -2, 0.3, 5, 5).box("orb", neb, 6.6, 16, -3, 0.3, 6, 6);
  [[2.4, 17.2, 6.9], [-3, 16, 6.6], [0.6, 22.6, 6.5], [4, 20.4, 5.8], [-1.2, 14.2, 6], [3.2, 14.6, 5.6]].forEach(([x, y, z], i) => M.box("orb", star, x, y, z, 0.6 + (i % 2) * 0.4, 0.6 + (i % 2) * 0.4, 0.3));
  // the ring: jigsaw-like pieces around the ball (a "C" open toward the lower right), knobs and notches, two curls
  for (let i = 0; i < 13; i++) { const a = (i / 16) * Math.PI * 2 + 0.2, x = Math.cos(a) * 8.6, y = 19 + Math.sin(a) * 8.6, s = 3.4 + (i % 3) * 0.7; M.box("rig", i % 4 === 3 ? gd : gr, x - s / 2, y - s / 2, -2.2 - (i % 2) * 0.5, s, s, 4.4 + (i % 2)); M.box("rig", gr, x * 1.22 - 0.9, 19 + (y - 19) * 1.22 - 0.9, -1, 1.8, 1.8, 2); if (i % 3 === 0) M.box("rig", dk, x * 0.98 - 0.6, 19 + (y - 19) * 0.98 - 0.6, 2.3 + (i % 2) * 0.5, 1.2, 1.2, 0.2); }
  M.box("rig", gd, -12.5, 17.5, -0.5, 3.4, 0.8, 1).box("rig", gd, -13.2, 15.6, -0.5, 0.8, 2.6, 1).box("rig", gd, -12.6, 15.2, -0.5, 2, 0.8, 1).box("rig", gd, 8.4, 12.4, -0.5, 0.8, 2.6, 1).box("rig", gd, 8.4, 12, -0.5, 2.6, 0.8, 1);
  return M.build();
}
// 열망하는 심장: a red heart with a dark, glowing hollow, floating between the two plates of its machine
function heart() {
  const M = new Model(), red = mat("h_red", { base: "#c81c24", pat: "iron", amt: 0.1 }), rd = mat("h_redD", { base: "#70101a", amt: 0.08 }), hi = mat("h_hi", { base: "#ff5a50", emissive: true, amt: 0.05 }), core = mat("h_core", { base: "#2a060c", amt: 0.05 }), sd = steelD(), st = steel(), blue = mat("h_blue", { base: "#4aa8ff", emissive: true });
  M.part("heart", [0, 20, 0]);
  M.box("root", sd, -8, 0, -6, 16, 2, 12).box("root", st, -6.5, 2, -5, 13, 3, 10).box("root", sd, -5, 5, -4, 10, 1.2, 8).box("root", blue, -4, 6.2, -3, 8, 0.5, 6).box("root", blue, -6.6, 3, 5, 13.2, 0.8, 0.2)
    .box("root", sd, -8, TOP - 3, -6, 16, 3, 12).box("root", st, -6.5, TOP - 6.5, -5, 13, 3.5, 10).box("root", sd, -5, TOP - 8, -4, 10, 1.5, 8).box("root", blue, -4, TOP - 8.5, -3, 8, 0.5, 6).box("root", st, -1.2, TOP - 13, -1.2, 2.4, 4.6, 2.4);
  M.box("heart", red, -7.4, 20.6, -3.6, 7, 6.8, 7.2).box("heart", red, 0.4, 20.2, -3.6, 7, 6.6, 7.2).box("heart", red, -6.8, 16.4, -3.4, 13.6, 4.6, 6.8).box("heart", red, -5, 13.4, -3, 10, 3.2, 6).box("heart", red, -2.8, 11.4, -2.4, 5.6, 2.2, 4.8).box("heart", red, -1.2, 10, -1.6, 2.4, 1.6, 3.2)
    .box("heart", rd, -2.6, 26.6, -1.8, 2.6, 3.6, 3.2).box("heart", rd, 1, 26.2, -1.4, 2.4, 3, 2.6).box("heart", rd, 4.4, 25.4, -1, 1.8, 2.6, 2).box("heart", rd, -3, 29.6, -1.4, 1.6, 0.8, 2.4)
    .box("heart", core, -3.2, 16.2, 3.6, 6.4, 5.4, 0.3).box("heart", rd, -2.2, 15.4, 3.6, 4.4, 0.9, 0.35).box("heart", rd, -2.2, 21.4, 3.6, 4.4, 0.9, 0.35).box("heart", hi, -1, 18, 3.9, 2, 1.8, 0.2).box("heart", hi, -6.2, 23.4, 3.6, 2, 2.6, 0.2).box("heart", rd, 3.6, 13.6, 3.2, 0.7, 6, 0.3).box("heart", rd, -5.6, 14.6, 3.3, 0.7, 4.4, 0.3);
  return M.build();
}

// 늙은 여인: a gaunt old woman in a rocking chair — white bonnet and hollow eyes, a grey shawl, a long blue skirt; when
// her counter is spent the solitude stands around her as black shapes
function oldLady() {
  const M = new Model(), wood = mat("o_wood", { base: "#5a5a48", pat: "wood", amt: 0.08 }), skin = mat("o_skin", { base: "#e8e4dc", amt: 0.03 }), white = mat("o_bonnet", { base: "#f4f2ee", amt: 0.03 }), shawl = mat("o_shawl", { base: "#b0a8bc", pat: "cloth", amt: 0.06 }), blue = mat("o_skirt", { base: "#5c6c98", pat: "cloth", amt: 0.07 }), dk = dark(), sol = mat("o_sol", { base: "#08080c", alpha: 0.85 });
  M.part("rock", [0, 0, 0]).part("head", [0, 22, 2], "rock").part("sol", [0, 0, 0]);
  for (const sx of [-1, 1]) { M.box("rock", wood, sx * 6 - 0.6, 0, -8, 1.2, 1.2, 17).box("rock", wood, sx * 6 - 0.6, 0.8, -9.6, 1.2, 1.4, 2.4).box("rock", wood, sx * 6 - 0.6, 0.8, 8.4, 1.2, 1.2, 2.2).box("rock", wood, sx * 6 - 0.6, 1, -5, 1.2, 9, 1.2).box("rock", wood, sx * 6 - 0.6, 1, 4, 1.2, 9, 1.2).box("rock", wood, sx * 6 - 0.7, 14, -5, 1.4, 1.2, 10.4).box("rock", wood, sx * 6 - 0.6, 1, -5.6, 1.2, 27, 1.2); }
  M.box("rock", wood, -6, 9.4, -5, 12, 1.2, 10).box("rock", wood, -6, 26.4, -5.6, 12, 1.6, 1.2); for (let i = -2; i <= 2; i++) M.box("rock", wood, i * 2.2 - 0.4, 10.6, -5.5, 0.8, 16, 0.8);
  M.box("rock", blue, -5.2, 10.6, -3.6, 10.4, 3.4, 10).box("rock", blue, -5.6, 1.6, 3.4, 11.2, 10, 5.6).box("rock", blue, -6, 0.6, 5, 12, 2, 5.6)
    .box("rock", shawl, -4.6, 13.6, -3.6, 9.2, 8.4, 6).box("rock", shawl, -5.4, 18.4, -3.8, 10.8, 3.2, 6.6).box("rock", shawl, -5.6, 13.8, 0.6, 2.4, 2.2, 6.6).box("rock", shawl, 3.2, 13.8, 0.6, 2.4, 2.2, 6.6).box("rock", skin, -2.6, 13.8, 6.4, 5.2, 1.8, 1.8);
  M.box("head", skin, -3, 22, -1.6, 6, 7.4, 5.6).box("head", skin, -2.2, 20.8, -0.6, 4.4, 1.6, 4.4).box("head", dk, -2.2, 25.4, 3.9, 1.7, 1.9, 0.3).box("head", dk, 0.5, 25.4, 3.9, 1.7, 1.9, 0.3).box("head", dk, -0.4, 23.2, 3.9, 0.8, 1.4, 0.3).box("head", dk, -1.4, 21.8, 3.9, 2.8, 0.5, 0.3)
    .box("head", mat("o_cheek", { base: "#b8b4ac", amt: 0.03 }), -2.8, 22.6, 3.9, 1, 2.2, 0.2).box("head", mat("o_cheek", { base: "#b8b4ac", amt: 0.03 }), 1.8, 22.6, 3.9, 1, 2.2, 0.2).box("head", skin, -0.5, 24.2, 4, 1, 1.8, 0.9)
    .box("head", white, -4, 27.6, -3, 8, 3.4, 7.4).box("head", white, -3, 30.6, -2.4, 6, 1.4, 6).box("head", white, -4.6, 25.2, -3.4, 9.2, 3, 3.4).box("head", white, -4.8, 26, 0, 1.8, 4, 4).box("head", white, 3, 26, 0, 1.8, 4, 4);
  for (let i = 0; i < 6; i++) M.box("head", white, -4.4 + i * 1.6, 30.6, 1.6 - (i % 2), 1.4, 1.2, 1.4);
  for (let i = 0; i < 7; i++) M.box("rock", shawl, -5.2 + i * 1.5, 12.2, 2.6, 0.9, 1.6, 0.5);   // the shawl's fringe
  M.box("rock", skin, -3.4, 13.4, 6.2, 2.4, 1.2, 2.6).box("rock", skin, 1, 13.4, 6.2, 2.4, 1.2, 2.6).box("rock", mat("o_shoe", { base: "#2a2630" }), -3.6, 0, 8.4, 2.8, 1.6, 3.4).box("rock", mat("o_shoe", { base: "#2a2630" }), 0.8, 0, 8.4, 2.8, 1.6, 3.4);
  const R = rnd(31); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = 12 + R() * 6, h = 8 + R() * 22; M.box("sol", sol, Math.cos(a) * r - 1.6, 0, Math.sin(a) * r - 1.6, 3.2, h, 3.2).box("sol", sol, Math.cos(a) * r - 2.2, h, Math.sin(a) * r - 2.2, 4.4, 3.6, 4.4); }
  return M.build();
}
// 미녀와 야수: a brown beast on four legs — hind legs of dark shaggy fur with hooves, forelegs like arms with red-nailed
// hands — its face a pale disc crowded with green eyes, great curved horns hung with magenta flowers, a furred rump.
// Beaten down, it sinks and its flank opens in red claw marks.
function beast() {
  const M = new Model(), hide = mat("b_hide", { base: "#a8703c", amt: 0.07 }), hideL = mat("b_hideL", { base: "#c08850", amt: 0.06 }), fur = mat("b_hideD", { base: "#4a2e1c", pat: "wrap", amt: 0.1 }), horn = mat("b_horn", { base: "#8a8c70", amt: 0.06 }), fl = mat("b_flower", { base: "#c8287c", emissive: true, amt: 0.05 }), flD = mat("b_flowerD", { base: "#8a1c58", amt: 0.05 }), eyeW = mat("a_eyeW", { base: "#eeeae4", amt: 0.03 }), grn = mat("b_iris", { base: "#3a8a4a" }), red = mat("lampRed"), pale = mat("b_belly", { base: "#d8c8b0", amt: 0.04 }), dk = dark();
  M.part("body", [0, 12, 0]).part("head", [0, 17, 11], "body").part("wound", [0, 0, 0], "body");
  // trunk: deep chest forward, a rounded back, the rump tapering to a short tail; pale plates under the belly
  M.box("body", hide, -6, 11, -11, 12, 9, 21).box("body", hideL, -5, 19.6, -8, 10, 2.6, 15).box("body", hide, -4.4, 21.8, -4, 8.8, 1.4, 9).box("body", hide, -6.6, 12, 2, 13.2, 7.4, 8).box("body", fur, -5, 12.6, -16.6, 10, 6.6, 6).box("body", fur, -3.4, 14, -20.6, 6.8, 4, 4.4).box("body", fur, -1.6, 15, -23.6, 3.2, 2.2, 3.4);
  for (let i = 0; i < 4; i++) M.box("body", pale, -4.4, 9.8, -9 + i * 4.2, 8.8, 1.4, 3.6);
  for (const sx of [-1, 1]) {
    // hind legs: thick shaggy thigh, a bent shank, a hoof
    M.box("body", fur, sx * 5.6 - 1.9, 6, -15, 3.8, 9, 5.4).box("body", fur, sx * 5.8 - 1.4, 1.6, -17.6, 2.8, 5.6, 3).box("body", dk, sx * 5.8 - 1.6, 0, -18.2, 3.2, 1.8, 4.2);
    for (let k = 0; k < 3; k++) M.box("body", fur, sx * 7.4 - 0.4, 7 + k * 2.4, -14.6 + k * 0.8, 0.8, 1.6, 1.2);
    // forelegs: an arm with a long hand flat on the floor, red nails
    M.box("body", hide, sx * 6 - 1.5, 5, 5, 3, 8, 3.4).box("body", fur, sx * 6 - 1.6, 3.4, 4.9, 3.2, 3, 3.6).box("body", hideL, sx * 6 - 1.8, 0, 5.4, 3.6, 2, 6.4);
    for (let c = 0; c < 4; c++) M.box("body", red, sx * 6 - 1.7 + c * 0.9, 0.2, 11.6, 0.6, 0.9, 1.6); }
  // head: a short neck, a blunt skull; the face a pale disc full of eyes
  M.box("head", hide, -3.4, 14, 8, 6.8, 6.4, 5).box("head", hide, -4.4, 13.4, 12, 8.8, 9, 6.4).box("head", eyeW, -3.6, 14.2, 18.4, 7.2, 7.6, 0.6).box("head", eyeW, -2.6, 13.6, 18.2, 5.2, 8.8, 0.6);
  const R = rnd(7); for (let i = 0; i < 25; i++) { const x = -3.2 + (i % 5) * 1.35 + R() * 0.3, y = 14.5 + Math.floor(i / 5) * 1.4 + R() * 0.3, z = 19; M.box("head", grn, x, y, z, 0.95, 0.95, 0.2).box("head", dk, x + 0.3, y + 0.3, z + 0.15, 0.36, 0.36, 0.1); }
  for (const sx of [-1, 1]) { M.box("head", fur, sx * 2.4 - 0.5, 12.2, 18.2, 1, 2.4, 0.8, { r: [0, 0, sx * 18] });   // mandible-like tufts under the face
    const seg = [[4.2, 21.4, 2.2, 4, -20], [6.6, 24.2, 1.9, 3.8, -52], [9.4, 25.4, 1.6, 3.4, -88], [11.6, 24, 1.3, 3, -128], [12, 21.6, 1, 2.4, -170]];
    for (const [x, y, w, len, r] of seg) M.box("head", horn, sx * x - w / 2, y, 13.6 - w / 2, w, len, w, { r: [0, 0, sx * r] });
    for (const [x, y, sz, m] of [[4.6, 25.6, 2.6, fl], [8, 27.4, 2.2, fl], [11.4, 27, 2, flD], [13.4, 24.4, 2.2, fl], [12.6, 21, 1.8, flD], [6.2, 22.6, 1.6, flD], [10, 24.6, 1.6, fl]]) { ball(M, "head", m, sx * x, y, 14.4, sz * 0.5); M.box("head", flD, sx * x - 0.3, y - 0.3, 14.4 + sz * 0.5, 0.6, 0.6, 0.2); } }
  for (const [x, y, r] of [[-2.4, 16, 26], [-0.4, 15.2, 26], [1.6, 14.4, 26]]) for (const sd of [6.02, -6.22]) M.box("wound", red, sd, y - 2.4, x - 5, 0.2, 5.4, 0.8, { r: [r, 0, 0] });
  M.box("wound", red, -4.2, 22.25, -2, 4.4, 0.2, 0.8, { r: [0, 20, 0] }).box("wound", red, 0.6, 22.25, 1, 3.4, 0.2, 0.7, { r: [0, -24, 0] });
  return M.build();
}
// 벽을 보는 여인: a bare, pale woman kneeling upright, arms held straight out with her palms on the wall, her head bowed
// and her long black hair falling in front of her to the thighs. She is turned away from the door: what is seen is her
// back — the shoulder blades, the line of the spine, the waist, the hips — her calves and soles laid back on the floor.
function wallLady() {
  const M = new Model(), skin = mat("w_skin", { base: "#cdb48c", amt: 0.03 }), sh = mat("w_skinD", { base: "#a88e66", amt: 0.03 }), sh2 = mat("w_skinDD", { base: "#8a7250", amt: 0.03 }), hair = mat("w_hair", { base: "#0c0c10", pat: "wrap", amt: 0.06 }), wall = mat("w_wall", { base: "#3a3c44", pat: "plate", amt: 0.1 }), stain = mat("w_stain", { base: "#1e1e24", amt: 0.08 });
  M.part("torso", [0, 12, -2]).part("head", [0, 23, -5], "torso").part("hair", [0, 26, -6], "head");
  M.box("root", wall, -11, 0, -16.6, 22, 36, 1.6).box("root", stain, -5.4, 17, -15, 2.4, 8, 0.15).box("root", stain, 3, 17, -15, 2.4, 8, 0.15).box("root", stain, -8, 0, -15.1, 16, 2.6, 0.2);
  for (const sx of [-1, 1]) { const x = sx < 0 ? -3.3 : 0.3;
    // shin and calf laid back, the heel and the sole turned up; the thigh rising from the knee
    M.box("root", skin, x + 0.2, 0, -4, 2.6, 2.4, 12.6).box("root", skin, x, 0.6, -1, 3, 2.6, 6).box("root", sh, x + 0.4, 0.4, 8.4, 2.2, 2.6, 2.2).box("root", skin, x + 0.3, 1.2, 9.8, 2.4, 3, 1.4, { r: [-18, 0, 0] }).box("root", sh, x + 0.5, 3.6, 10.2, 2, 0.5, 1.2);
    for (let t = 0; t < 4; t++) M.box("root", sh, x + 0.4 + t * 0.55, 4, 10.6, 0.45, 0.5, 0.7);
    M.box("root", skin, x, 1.6, -5, 3, 9.6, 3.8).box("root", skin, x - 0.1, 6, -5.2, 3.2, 5, 4.4);
    // the hip and buttock: two rounded masses with the cleft between them
    M.box("torso", skin, x - 0.15, 9.6, -4.4, 3.3, 4.6, 5.6).box("torso", skin, x, 10.2, 0.8, 3, 3.6, 1).box("torso", skin, x + 0.2, 9.9, 1.2, 2.6, 2.6, 0.7).box("torso", sh, x + 0.1, 9.3, -3.6, 2.8, 0.5, 4.8); }
  M.box("torso", sh2, -0.3, 9.6, -2.4, 0.6, 4.2, 3.9).box("torso", sh, -0.3, 13.8, -1, 0.6, 1, 1.6);
  // waist, the long back leaning a little toward the wall, the groove of the spine, shoulder blades, shoulders
  M.box("torso", skin, -2.9, 13.6, -4.6, 5.8, 3.6, 4.2, { r: [-6, 0, 0] }).box("torso", skin, -3.3, 16.8, -5.6, 6.6, 5.4, 4.4, { r: [-10, 0, 0] }).box("torso", skin, -4.1, 20.6, -6.6, 8.2, 2.4, 4, { r: [-10, 0, 0] });
  M.box("torso", sh, -0.22, 13.8, -0.55, 0.44, 8.6, 0.3, { r: [-9, 0, 0] });
  for (const sx of [-1, 1]) M.box("torso", sh, sx * 1.9 - 0.9, 18.2, -1.5, 1.8, 2.6, 0.3, { r: [-10, 0, sx * 8] }).box("torso", sh, sx * 3 - 0.2, 14, -4.4, 0.4, 3, 3.6);
  // arms straight out to the wall, the hands flat on it
  for (const sx of [-1, 1]) M.box("torso", skin, sx * 4 - 0.85, 20.7, -11.6, 1.7, 1.9, 5.4).box("torso", skin, sx * 4 - 0.75, 20.9, -14.6, 1.5, 1.6, 3.2).box("torso", sh, sx * 4 - 0.8, 20.6, -11.8, 1.6, 0.4, 0.5).box("torso", skin, sx * 4 - 1.1, 20.4, -15, 2.2, 3.4, 0.7);
  M.box("head", skin, -1.1, 22.4, -7.4, 2.2, 1.6, 2.2).box("head", skin, -2.3, 23.4, -9.6, 4.6, 5, 4.8, { r: [-22, 0, 0] });
  // hair: a cap over the skull, then a curtain down the front, past the face and the breast to the thighs; little on the back
  M.box("hair", hair, -2.8, 24.6, -10.4, 5.6, 4.4, 6, { r: [-22, 0, 0] }).box("hair", hair, -2.6, 22.6, -6.4, 5.2, 3, 1.2).box("hair", hair, -3, 8, -12.4, 6, 18, 1.6).box("hair", hair, -3.2, 11, -11.2, 1.2, 14.6, 3.4).box("hair", hair, 2, 11, -11.2, 1.2, 14.6, 3.4);
  for (let k = 0; k < 6; k++) M.box("hair", hair, -3 + k * 1.05, 4.6 + (k % 3) * 1.3, -12.4 - (k % 2) * 0.5, 0.8, 4.4, 0.8);
  return M.build();
}
// 수줍은 오늘의 표정: a long sheet of skin stretched between two stained posts, its edges ragged and red, five faces
// side by side on it — a toothy grin, a smile, a blank look, a frown, bared teeth. Something small in a dark red robe
// hides behind the sheet, only its hem and its red feet showing: it stands behind today's face (u.vis.face) and that
// face is the one lit.
const SHY_X = [-17.2, -8.6, 0, 8.6, 17.2];
function shyLook() {
  const M = new Model(), skin = mat("s_sheet", { base: "#e8c0b8", amt: 0.05 }), skinL = mat("s_sheetL", { base: "#f4dcd4", amt: 0.03 }), raw = mat("s_raw", { base: "#b02828", amt: 0.07 }), rawD = mat("s_rawD", { base: "#6a1418", amt: 0.07 }), post = mat("s_post", { base: "#5a3a34", pat: "wood", amt: 0.1 }), dk = dark(), tooth = mat("s_tooth", { base: "#e8dca0", amt: 0.03 }), robe = mat("s_robe", { base: "#4a1a16", pat: "cloth", amt: 0.08 }), robeD = mat("s_robeD", { base: "#2e0e0c", amt: 0.06 }), red = mat("lampRed");
  M.part("sheet", [0, 22, 0]).part("hider", [0, 0, -3]);
  for (const sx of [-1, 1]) M.box("root", post, sx * 23.4 - 0.9, 2, -0.9, 1.8, 27, 1.8).box("root", rawD, sx * 23.4 - 2.4, 0, -2.4, 4.8, 1.6, 4.8).box("root", post, sx * 23.4 - 1.6, 1.4, -1.6, 3.2, 1.4, 3.2).box("root", rawD, sx * 23.4 - 1.1, 28.6, -1.1, 2.2, 1, 2.2).box("root", rawD, sx * 23.4 - 1, 12, -1, 2, 0.8, 2).box("root", rawD, sx * 23.4 - 1, 20, -1, 2, 0.8, 2);
  // the sheet, and its torn edges: a rim of raw red, ragged above and below
  M.box("sheet", skin, -22.4, 16.4, -0.3, 44.8, 11.6, 0.6).box("sheet", skinL, -21, 18, 0.3, 42, 8.4, 0.12).box("sheet", raw, -22.6, 27.4, -0.4, 45.2, 1, 0.8).box("sheet", raw, -22.6, 16, -0.4, 45.2, 1, 0.8).box("sheet", raw, -22.8, 16.4, -0.4, 0.9, 11.6, 0.8).box("sheet", raw, 21.9, 16.4, -0.4, 0.9, 11.6, 0.8);
  const R = rnd(21); for (let k = 0; k < 22; k++) { const x = -22 + k * 2.05, a = 0.8 + R() * 1.6, bt = 0.8 + R() * 1.8; M.box("sheet", k % 2 ? raw : rawD, x, 28.2, -0.35, 1.5, a, 0.7).box("sheet", k % 2 ? rawD : raw, x + 0.3, 16 - bt, -0.35, 1.4, bt, 0.7); }
  for (const x of [-13, -4.3, 4.3, 13]) M.box("sheet", raw, x - 0.15, 16.8, 0.32, 0.3, 10.8, 0.1);   // seams between the faces
  // the five faces (z just proud of the sheet)
  const Z = 0.44, eye = (p, x, y, w = 1, h = 1.3) => M.box(p, dk, x - w / 2, y, Z, w, h, 0.12);
  SHY_X.forEach((cx, i) => { const p = `f${i}`; M.part(p, [cx, 22, 0], "sheet"); M.part(`g${i}`, [cx, 22, 0], "sheet"); M.box(`g${i}`, skinL, cx - 4.1, 17, 0.36, 8.2, 10.4, 0.1); });
  // 1 — a wide grin full of teeth, eyes squeezed to arcs
  M.box("f0", dk, SHY_X[0] - 2.8, 19.2, Z, 5.6, 2.4, 0.12).box("f0", tooth, SHY_X[0] - 2.4, 19.6, Z + 0.1, 4.8, 1.6, 0.1); for (let t = 0; t < 5; t++) M.box("f0", dk, SHY_X[0] - 1.45 + t * 0.96, 19.6, Z + 0.2, 0.14, 1.6, 0.06);
  M.box("f0", dk, SHY_X[0] - 2.8, 21.4, Z, 0.7, 0.9, 0.12).box("f0", dk, SHY_X[0] + 2.1, 21.4, Z, 0.7, 0.9, 0.12); for (const sx of [-1, 1]) M.box("f0", dk, SHY_X[0] + sx * 1.7 - 0.9, 24.4, Z, 1.8, 0.5, 0.12).box("f0", dk, SHY_X[0] + sx * 1.7 - 1.2, 24, Z, 0.5, 0.5, 0.12).box("f0", dk, SHY_X[0] + sx * 1.7 + 0.7, 24, Z, 0.5, 0.5, 0.12);
  // 2 — a small closed smile
  M.box("f1", dk, SHY_X[1] - 1.8, 19.4, Z, 3.6, 0.5, 0.12).box("f1", dk, SHY_X[1] - 2.4, 19.9, Z, 0.7, 0.6, 0.12).box("f1", dk, SHY_X[1] + 1.7, 19.9, Z, 0.7, 0.6, 0.12); for (const sx of [-1, 1]) { eye("f1", SHY_X[1] + sx * 1.7, 23.4, 0.8, 1.6); M.box("f1", dk, SHY_X[1] + sx * 1.7 - 0.2, 22.6, Z, 1, 0.4, 0.12); }
  // 3 — nothing: two dots and a line
  M.box("f2", dk, SHY_X[2] - 1.4, 19.8, Z, 2.8, 0.45, 0.12); for (const sx of [-1, 1]) eye("f2", SHY_X[2] + sx * 1.6, 23.2, 0.8, 1.1); M.box("f2", dk, SHY_X[2] - 0.25, 21.2, Z, 0.5, 0.9, 0.12);
  // 4 — a frown, eyes wet
  M.box("f3", dk, SHY_X[3] - 1.8, 19.9, Z, 3.6, 0.5, 0.12).box("f3", dk, SHY_X[3] - 2.4, 19.3, Z, 0.7, 0.6, 0.12).box("f3", dk, SHY_X[3] + 1.7, 19.3, Z, 0.7, 0.6, 0.12); for (const sx of [-1, 1]) { eye("f3", SHY_X[3] + sx * 1.7, 23.2, 0.9, 1.4); M.box("f3", raw, SHY_X[3] + sx * 1.7 - 0.2, 21.4, Z, 0.4, 1.8, 0.1).box("f3", dk, SHY_X[3] + sx * 1.7 - 0.9, 25, Z, 1.8, 0.4, 0.12, { r: [0, 0, sx * 16] }); }
  // 5 — teeth bared, brows drawn down
  M.box("f4", dk, SHY_X[4] - 2.9, 18.8, Z, 5.8, 3, 0.12).box("f4", tooth, SHY_X[4] - 2.5, 19.2, Z + 0.1, 5, 0.9, 0.1).box("f4", tooth, SHY_X[4] - 2.5, 20.5, Z + 0.1, 5, 0.9, 0.1); for (let t = 0; t < 6; t++) M.box("f4", dk, SHY_X[4] - 1.7 + t * 0.84, 19.2, Z + 0.2, 0.14, 2.2, 0.06);
  for (const sx of [-1, 1]) { eye("f4", SHY_X[4] + sx * 1.8, 23, 1.1, 1.2); M.box("f4", red, SHY_X[4] + sx * 1.8 - 0.2, 23.3, Z + 0.1, 0.4, 0.5, 0.06).box("f4", dk, SHY_X[4] + sx * 1.9 - 1.2, 24.8, Z, 2.4, 0.6, 0.12, { r: [0, 0, sx * -24] }); }
  // the one hiding: a robe to the floor, red feet, fingers over the top of the sheet
  M.box("hider", robe, -3, 1, -4.4, 6, 15, 3.4).box("hider", robeD, -3.4, 1, -4.6, 6.8, 2.4, 3.8).box("hider", robe, -2.4, 16, -4.2, 4.8, 9, 3).box("hider", robeD, -1.2, 1, -2.9, 0.5, 14, 0.2).box("hider", robeD, 1, 1, -2.9, 0.4, 14, 0.2);
  for (const sx of [-1, 1]) M.box("hider", red, sx * 1.4 - 0.9, 0, -4, 1.8, 1.2, 3.4).box("hider", robe, sx * 2.6 - 0.5, 27.6, -1.8, 1, 1.2, 2.6).box("hider", rawD, sx * 2.6 - 0.6, 27, 0.5, 1.2, 1.6, 0.5);
  return M.build();
}
// 피의 욕조: a flesh-coloured tub on four small legs, brimming with blood; a raw arm reaches up beside it, and the hands
// of those it took float up one by one (u.vis.hands)
function bloodbath() {
  const M = new Model(), flesh = mat("t_flesh", { base: "#f0b890", amt: 0.05 }), fleshD = mat("t_fleshD", { base: "#d89868", amt: 0.06 }), blood = mat("t_blood", { base: "#e01410", emissive: true, amt: 0.03 }), bloodD = mat("t_bloodD", { base: "#8a0c0c" }), pale = mat("t_pale", { base: "#f0e6dc", amt: 0.03 }), dk = dark(), grn = mat("t_nail", { base: "#3a6a30" });
  M.part("tub", [0, 0, 0]).part("blood", [0, 13.4, 0], "tub").part("arm", [-9.5, 12, 0], "tub");
  M.box("tub", flesh, -10, 5, -6, 20, 9, 12).box("tub", fleshD, -10.6, 13, -6.6, 21.2, 1.6, 1.4).box("tub", fleshD, -10.6, 13, 5.2, 21.2, 1.6, 1.4).box("tub", fleshD, -10.6, 13, -5.2, 1.4, 1.6, 10.4).box("tub", fleshD, 9.2, 13, -5.2, 1.4, 1.6, 10.4);
  for (const [x, z] of [[-8.4, -4.6], [6.4, -4.6], [-8.4, 3], [6.4, 3]]) M.box("tub", fleshD, x, 1.4, z, 2, 3.6, 1.8).box("tub", grn, x - 0.2, 0, z - 0.2, 2.4, 1.4, 2.6);
  for (const x of [-5.6, 2.4]) { M.box("tub", dk, x, 8.4, 6, 3.4, 0.8, 0.1); for (let i = 0; i < 4; i++) M.box("tub", dk, x + 0.2 + i * 0.8, 7.2, 6, 0.4, 1.3, 0.1); }
  for (const [x, y, r] of [[6.6, 9.4, 30], [-8.4, 10.4, -24], [7.6, 6.6, 28]]) M.box("tub", bloodD, x, y, 6, 2.4, 0.4, 0.1, { r: [0, 0, r] });
  M.box("blood", blood, -9.2, 13.4, -5.2, 18.4, 1, 10.4).box("blood", bloodD, -6, 14.4, -2, 4, 0.1, 2.4).box("blood", bloodD, 2, 14.4, 1, 3, 0.1, 1.6);
  M.box("arm", dk, -9.9, 12, -0.4, 0.8, 12, 0.8).box("arm", flesh, -10.6, 14, -1, 2.2, 3, 2).box("arm", flesh, -10.6, 19.4, -1, 2.2, 3, 2).box("arm", fleshD, -10.8, 24, -1.6, 6.4, 3, 3.2).box("arm", pale, -5, 23, -1.2, 1.2, 3.6, 0.9).box("arm", pale, -6.6, 22.4, -1.2, 1.2, 4, 0.9).box("arm", pale, -8.2, 23, -1.2, 1.2, 3.4, 0.9);
  for (let i = 0; i < 9; i++) M.box("arm", dk, -13.4 + (i % 3) * 0.4, 20.6 + i * 0.9, -0.2 + (i % 2) * 0.5, 3.4, 0.14, 0.14, { r: [0, 0, -18 + i * 6] });   // needles
  for (const [x, h] of [[-7, 3.4], [-2.6, 2.2], [3.4, 4], [7.4, 2.6]]) M.box("tub", bloodD, x, 13 - h, 6.02, 0.7, h, 0.12);
  M.box("tub", bloodD, -10.7, 14.4, -6.7, 21.4, 0.3, 13.4);
  for (let i = 0; i < 3; i++) { const p = `h${i}`, x = -4 + i * 5.2; M.part(p, [x, 14.4, 0], "tub"); M.box(p, pale, x - 0.8, 14.4, -0.8, 1.6, 4.4, 1.6).box(p, pale, x - 1.5, 18.6, -1, 3, 2.4, 2); for (let f = 0; f < 4; f++) M.box(p, pale, x - 1.5 + f * 0.8, 21, -0.8, 0.6, 1.8, 0.7); }
  return M.build();
}
// a part's resting height (its pivot): motion is added to it, never put in its place
// 벚꽃의 무덤: a twisted dark-red trunk on spread roots, a hollow at its foot just wide enough for a person; bare limbs
// with a few buds (s0), then blossom along the limbs (s1), then thick clusters (s2), then one great cloud of pink (s3)
function cherryGrave() {
  const M = new Model(), bark = mat("c_bark", { base: "#4a1c18", pat: "wood", amt: 0.1 }), barkD = mat("c_barkD", { base: "#2e100e", amt: 0.08 }), barkL = mat("c_barkL", { base: "#6a2a20", amt: 0.08 }), hole = mat("dark"), gold = mat("c_gold", { base: "#c8a040", amt: 0.05 }),
    pk = mat("c_pk", { base: "#f8a8c8", amt: 0.04 }), pkL = mat("c_pkL", { base: "#ffd4e4", amt: 0.03 }), rose = mat("c_rose", { base: "#e8508c", amt: 0.05 }), deep = mat("c_deep", { base: "#c81860", amt: 0.05 });
  M.part("tree", [0, 0, 0]).part("s0", [0, 0, 0], "tree").part("s1", [0, 0, 0], "tree").part("s2", [0, 0, 0], "tree").part("s3", [0, 0, 0], "tree").part("fall", [0, 0, 0]);
  const R = rnd(77), tips = [], mids = [];
  // a limb as a run of small blocks from a to b, thinning; remembers points along it for the blossom
  const limb = (a, b, t0, t1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.ceil(L / 1.3));
    for (let i = 0; i <= n; i++) { const k = i / n, w = t0 + (t1 - t0) * k, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k; M.box("tree", i % 3 === 1 ? barkL : bark, x - w / 2, y - w / 2, z - w / 2, w, w + 0.5, w); if (t0 < 2.4 && i > n * 0.3 && i % 2 === 0) mids.push([x, y, z]); }
    tips.push(b); };
  // roots and the trunk (leaning, twisting), the hollow facing the door
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.4, r = 12 + R() * 5; limb([Math.cos(a) * 3, 2.4, Math.sin(a) * 3], [Math.cos(a) * r, 0.4, Math.sin(a) * r], 3.2, 1.2); }
  tips.length = 0; mids.length = 0;
  M.box("tree", bark, -6.5, 0, -6, 13, 7, 11).box("tree", barkD, -7.6, 0, -4.4, 15.2, 3.6, 8.6).box("tree", bark, -5.4, 6.6, -5, 10.4, 5, 9).box("tree", barkL, -3.8, 11, -4, 8.4, 4.4, 7.6).box("tree", bark, -2.2, 15, -3.2, 7.2, 4, 6.4)
    .box("tree", hole, -2.6, 0.4, 3.9, 5.2, 6.2, 1.6).box("tree", hole, -1.9, 6.4, 3.9, 3.8, 1.6, 1.3).box("tree", barkD, -3.4, 0, 4.9, 0.9, 7, 1).box("tree", barkD, 2.5, 0, 4.9, 0.9, 7, 1).box("tree", barkD, -2.6, 7.6, 4.9, 5.2, 0.9, 1)
    .box("tree", gold, -1.6, 0.5, 4.6, 3.2, 0.5, 0.6).box("tree", gold, -1.6, 4.6, 4.6, 3.2, 0.4, 0.6).box("tree", barkD, -1.3, 1, 4.5, 2.6, 3.6, 0.5);   // the lid of what lies inside
  const fork = [1.2, 18, 0];
  const main = [[-21, 25, 3], [20, 27, -2], [-6, 33, -14], [7, 32, 14], [-14, 30, 13], [15, 24, -13], [0, 38, 0], [-16, 21, -9], [13, 31, 9]];
  for (const e of main) { const m = [fork[0] + (e[0] - fork[0]) * 0.5 + (R() - 0.5) * 3, fork[1] + (e[1] - fork[1]) * 0.62, fork[2] + (e[2] - fork[2]) * 0.5 + (R() - 0.5) * 3]; limb(fork, m, 3.6, 2.3); limb(m, e, 2.3, 1.2);
    for (let j = 0; j < 3; j++) { const k = 0.3 + j * 0.3, p = [m[0] + (e[0] - m[0]) * k, m[1] + (e[1] - m[1]) * k, m[2] + (e[2] - m[2]) * k]; limb(p, [p[0] + (R() - 0.5) * 15, Math.min(40, p[1] + 2 + R() * 6), p[2] + (R() - 0.5) * 15], 1.1, 0.6); } }
  const C = [pk, pkL, rose, deep];
  for (const [i, p] of tips.entries()) M.box("s0", C[i % 2], p[0] - 0.6, p[1] + 0.2, p[2] - 0.6, 1.2, 1.2, 1.2);
  for (const [i, p] of mids.entries()) { if (i % 2 === 0) M.box("s1", C[i % 3], p[0] - 1 + (R() - 0.5) * 2, p[1] + 0.4 + R(), p[2] - 1 + (R() - 0.5) * 2, 2, 2, 2); }
  for (const [i, p] of tips.entries()) { M.box("s1", C[(i + 1) % 3], p[0] - 1.3, p[1] - 0.4, p[2] - 1.3, 2.6, 2.6, 2.6); ball(M, "s2", C[i % 4], p[0], Math.min(39, p[1] + 0.5), p[2], 2.4 + R() * 1.2); }
  for (const [i, p] of mids.entries()) if (i % 2 === 0) ball(M, "s2", C[(i + 2) % 4], p[0] + (R() - 0.5) * 3, p[1] + 1 + R() * 2, p[2] + (R() - 0.5) * 3, 1.8 + R());
  for (let i = 0; i < 70; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 23, y = 25 + R() * 13 - r * 0.22; ball(M, "s3", C[i % 7 === 0 ? 3 : i % 3], Math.cos(a) * r, Math.min(38.5, y), Math.sin(a) * r, 2.6 + R() * 1.8); }
  for (let i = 0; i < 90; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 25, y = 22 + R() * 17 - r * 0.2; M.box("s3", C[i % 2], Math.cos(a) * r - 0.7, Math.min(40, y), Math.sin(a) * r - 0.7, 1.4, 1.4, 1.4); }
  for (let i = 0; i < 16; i++) { const a = R() * Math.PI * 2, r = 4 + R() * 20; M.box("fall", C[i % 2], Math.cos(a) * r, R() * 26, Math.sin(a) * r, 0.9, 0.2, 0.9); }
  return M.build();
}
// 징벌 새: a tiny round white bird, a red patch on its breast. Struck, it is red all over and the patch is a mouth:
// the body split top to bottom, long curved teeth like ribs.
function bird(M, p, y) {   // parts: calm / rage / wing, at height y
  const wh = mat("pb_w", { base: "#f4f2ee", amt: 0.03 }), rd = mat("pb_r", { base: "#d82828", amt: 0.05 }), rdE = mat("pb_rE", { base: "#ff3828", emissive: true }), dk = dark(), yl = mat("pb_y", { base: "#f0b030", amt: 0.04 }), th = bone(), maw = mat("pb_maw", { base: "#5a0c10", amt: 0.06 });
  M.part("bird", [0, y, 0], p).part("calm", [0, y, 0], "bird").part("rage", [0, y, 0], "bird").part("wingL", [-1.8, y + 0.6, 0], "bird").part("wingR", [1.8, y + 0.6, 0], "bird");
  ball(M, "calm", wh, 0, y, 0, 2.2); M.box("calm", rd, -1, y - 1.4, 1.5, 2, 1.8, 0.5).box("calm", dk, -1.2, y + 0.5, 1.9, 0.5, 0.6, 0.2).box("calm", dk, 0.7, y + 0.5, 1.9, 0.5, 0.6, 0.2).box("calm", yl, -0.4, y - 0.1, 2, 0.8, 0.6, 1).box("calm", wh, -0.6, y - 0.4, -3, 1.2, 0.8, 1.4);
  M.box("wingL", wh, -3.6, y, -0.9, 2, 0.5, 1.8).box("wingR", wh, 1.6, y, -0.9, 2, 0.5, 1.8);
  // the angry form: bigger, red, the front opened
  ball(M, "rage", rd, 0, y, -1, 4); M.box("rage", maw, -2.6, y - 3.4, 2.4, 5.2, 6.8, 0.8).box("rage", rdE, -3, y + 2.6, 2.8, 1, 1, 0.3).box("rage", rdE, 2, y + 2.6, 2.8, 1, 1, 0.3);
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) M.box("rage", th, sx * 2.9 - 0.4, y - 3 + i * 1.4, 3, 0.8, 0.8, 2.6 + (i % 2), { r: [0, sx * -24, 0] });
  return M;
}
function birdUnit() {
  const M = new Model(), bk = mat("pb_branch", { base: "#16141a", amt: 0.08 });
  // the black branch it perches on: a crooked trunk leaning left to right, a few dead twigs
  let x = -6, y = 0; for (let i = 0; i < 12; i++) { const w = 2.2 - i * 0.12; M.box("root", bk, x - w / 2, y, -w / 2, w, 2.2, w); y += 1.9; x += i < 4 ? 0.5 : i < 8 ? 1.5 : 0.9; }
  M.box("root", bk, x - 1, y - 0.6, -0.5, 9, 0.9, 0.9).box("root", bk, -9, 5.6, -0.4, 3.6, 0.6, 0.6).box("root", bk, -2.6, 13.2, -0.4, 0.6, 3, 0.6).box("root", bk, 1.6, 17, -0.4, 3, 0.6, 0.6).box("root", bk, -11, 0, -1.4, 6, 0.8, 2.8);
  bird(M, "root", y + 2.4); const g = M.build(); g.userData.parts.bird.position.x = x + 5; g.userData.parts.rage.visible = false; return g;
}
function birdLoose() { const M = new Model(); bird(M, "root", 19); return M.build(); }
function poseBird(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, angry = !!b?.angry, loose = !!b; P.rage.visible = angry; P.calm.visible = !angry; P.wingL.visible = P.wingR.visible = !angry;
  const flap = loose ? Math.sin(t * 26) * 0.9 : Math.max(0, Math.sin(t * 1.3)) ** 8 * 0.8; P.wingL.rotation.z = flap; P.wingR.rotation.z = -flap;
  P.bird.position.y = y0(P.bird) + (loose ? Math.sin(t * 5) * 0.8 : 0); P.bird.rotation.x = ph === "peck" ? Math.max(0, Math.sin(t * 12)) * 0.7 : ph === "windup" ? -0.5 * k : 0; P.bird.rotation.y = loose ? 0 : Math.sin(t * 0.8) * 0.5;
  P.rage.scale.setScalar(angry ? 1 + (ph === "windup" ? k * 0.5 : Math.sin(t * 9) * 0.04) : 1);
}
// 뽀대: a small white pup — big dark eyes, a black muzzle, a curled tail. Loose: the same face on a great muscled body,
// thick forelegs, a round blue mark on the shoulder.
function ppodae(loose = false) {
  const M = new Model(), wh = mat("pp_w", { base: "#f8f6f2", amt: 0.03 }), sh = mat("pp_s", { base: "#d8d4cc", amt: 0.04 }), dk = dark(), mz = mat("pp_m", { base: "#4a4038", amt: 0.05 }), hi = mat("pp_hi", { base: "#ffffff", emissive: true }), bl = mat("pp_bl", { base: "#3a5ac8", amt: 0.05 });
  const s = loose ? 2.1 : 1, by = loose ? 12 : 4;
  M.part("body", [0, by, 0]).part("head", [0, by + 3 * s, 4 * s], "body").part("tail", [0, by + 3 * s, -5 * s], "body");
  for (const [n, sx, sz] of [["fl", -1, 1], ["fr", 1, 1], ["bl", -1, -1], ["br", 1, -1]]) { M.part(n, [sx * 2.4 * s, by, sz * 3.2 * s], "body"); const w = (loose && sz > 0 ? 2.6 : 1.8) * s; M.box(n, wh, sx * 2.4 * s - w / 2, 0, sz * 3.2 * s - w / 2, w, by + 0.4, w).box(n, sh, sx * 2.4 * s - w / 2 - 0.2, 0, sz * 3.2 * s - w / 2 + 0.2, w + 0.4, 1, w + 0.6); }
  M.box("body", wh, -3 * s, by, -5 * s, 6 * s, 4.6 * s, 10 * s).box("body", wh, -2.4 * s, by + 4.2 * s, -4 * s, 4.8 * s, 1 * s, 8 * s);
  if (loose) M.box("body", wh, -4.2 * s, by + 0.6 * s, 0.6 * s, 8.4 * s, 5 * s, 4.4 * s).box("body", sh, -3 * s, by - 0.4 * s, -4 * s, 6 * s, 0.6 * s, 7 * s).box("body", bl, -4.3 * s, by + 2 * s, 1.6 * s, 0.2, 2.6 * s, 2.6 * s).box("body", wh, -4.4 * s, by + 2.9 * s, 2.5 * s, 0.25, 0.8 * s, 0.8 * s);
  const hs = loose ? 1.5 : 1, hy = by + 3 * s, hz = 4 * s;
  M.box("head", wh, -3.2 * hs, hy, hz, 6.4 * hs, 5.6 * hs, 5 * hs).box("head", wh, -2.6 * hs, hy + 5.4 * hs, hz + 0.4, 5.2 * hs, 0.8 * hs, 4.2 * hs).box("head", sh, -4.2 * hs, hy + 2.6 * hs, hz + 0.6, 1.4 * hs, 3 * hs, 3 * hs).box("head", sh, 2.8 * hs, hy + 2.6 * hs, hz + 0.6, 1.4 * hs, 3 * hs, 3 * hs)
    .box("head", dk, -2.4 * hs, hy + 2.6 * hs, hz + 5 * hs, 1.6 * hs, 1.8 * hs, 0.2).box("head", dk, 0.8 * hs, hy + 2.6 * hs, hz + 5 * hs, 1.6 * hs, 1.8 * hs, 0.2).box("head", hi, -2 * hs, hy + 3.6 * hs, hz + 5.1 * hs, 0.5 * hs, 0.5 * hs, 0.1).box("head", hi, 1.2 * hs, hy + 3.6 * hs, hz + 5.1 * hs, 0.5 * hs, 0.5 * hs, 0.1)
    .box("head", mz, -1.3 * hs, hy + 0.4 * hs, hz + 5 * hs, 2.6 * hs, 2 * hs, 0.9 * hs).box("head", dk, -0.5 * hs, hy + 1.6 * hs, hz + 5.9 * hs, 1 * hs, 0.7 * hs, 0.2);
  M.box("tail", wh, -0.6 * s, by + 3 * s, -6 * s, 1.2 * s, 3 * s, 1.2 * s).box("tail", wh, -0.6 * s, by + 5.6 * s, -5.6 * s, 1.2 * s, 1.2 * s, 2.2 * s).box("tail", wh, -0.6 * s, by + 4.4 * s, -4 * s, 1.2 * s, 1.6 * s, 1.1 * s);
  return M.build();
}
function posePpodae(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, wind = ph === "windup" ? k : 0, rec = ph === "recover" ? 1 - k : 0;
  P.tail.rotation.z = Math.sin(t * (b ? 6 : 9)) * 0.5; P.head.rotation.z = b ? 0 : Math.sin(t * 0.9) * 0.18; P.head.rotation.x = -wind * 0.4 + rec * 0.5;
  P.body.rotation.x = -wind * 0.5 + rec * 0.45 + (ph === "stagger" ? 0.2 : 0); P.body.rotation.z = ph === "stagger" ? Math.sin(t * 14) * 0.12 : 0; P.body.position.y = y0(P.body) + Math.abs(Math.sin(t * 9)) * 0.8 * walk;
  const sw = Math.sin(t * 9) * 0.6 * walk; P.fl.rotation.x = sw - wind * 1.2 + rec * 0.8; P.fr.rotation.x = -sw - wind * 1.2 + rec * 0.8; P.bl.rotation.x = -sw; P.br.rotation.x = sw;
}
// 공허한 꿈: a floating bundle of grey-white wool with two eyes in it (green, pink), a violet sheep's head with its eyes
// shut and a horn curled at each side, small legs, a thin tail. Struck, it stands on two violet legs with a rooster's
// red comb and open black eyes.
function voidDream() {
  const M = new Model(), wl = mat("vd_wool", { base: "#e8e4dc", pat: "hair", amt: 0.06 }), wlD = mat("vd_woolD", { base: "#b8b4b0", amt: 0.05 }), vi = mat("vd_v", { base: "#a88ad8", amt: 0.05 }), viD = mat("vd_vD", { base: "#7a5ab0", amt: 0.05 }), hn = mat("vd_h", { base: "#ece4c8", amt: 0.05 }), hnD = mat("vd_hD", { base: "#a89c78", amt: 0.05 }),
    g = mat("vd_eG", { base: "#58d878", emissive: true }), p = mat("vd_eP", { base: "#d868c8", emissive: true }), dk = dark(), pk = mat("vd_n", { base: "#e8a0b8", amt: 0.04 }), rd = mat("vd_r", { base: "#e03838", amt: 0.05 }), yl = mat("vd_y", { base: "#f0c840", amt: 0.04 });
  M.part("float", [0, 20, 0]).part("sheep", [0, 20, 9], "float").part("cock", [0, 26, 7], "float").part("legs", [0, 14, 0], "float").part("stilts", [0, 14, 0], "float");
  ball(M, "float", wl, 0, 20, 0, 8.6); ball(M, "float", wl, -5, 23, -3, 4.6); ball(M, "float", wl, 5, 18, -4, 4.8); ball(M, "float", wlD, 3, 24.6, 2, 3.6); ball(M, "float", wl, -4, 16.6, 3, 4);
  M.box("float", g, 0.6, 23, 8.5, 3, 3, 0.5).box("float", dk, 1.6, 24, 8.9, 1, 1, 0.2).box("float", p, -5, 17.6, 7.6, 3, 3, 0.5).box("float", dk, -4, 18.6, 8, 1, 1, 0.2).box("float", wlD, -0.4, 16, -11, 0.8, 0.8, 5);
  for (const [x, z] of [[-3.4, 3], [3.4, 3], [-3.4, -3.4], [3.4, -3.4]]) M.box("legs", vi, x - 0.8, 10.4, z - 0.8, 1.6, 3, 1.6);
  // the sheep's head, low at the front
  M.box("sheep", vi, -3, 15, 8, 6, 5.4, 6.4).box("sheep", vi, -2.2, 14.2, 13.6, 4.4, 3.6, 2.4).box("sheep", pk, -0.8, 15, 16, 1.6, 1.2, 0.3).box("sheep", dk, -2.4, 18, 14.4, 1.6, 0.4, 0.2).box("sheep", dk, 0.8, 18, 14.4, 1.6, 0.4, 0.2).box("sheep", viD, -4.4, 18.6, 9, 1.6, 1.4, 2.4).box("sheep", viD, 2.8, 18.6, 9, 1.6, 1.4, 2.4);
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i / 9) * 5, rr = 3.4 - i * 0.3; M.box("sheep", i % 2 ? hn : hnD, sx * 4.6 - 1, 17 + Math.sin(a) * rr - 1, 10.4 + Math.cos(a) * rr - 1, 2, 2.2 - i * 0.1, 2.2 - i * 0.1); }
  // the rooster: a neck and a red head raised above the wool, two long legs
  M.box("cock", vi, -1.4, 24, 5, 2.8, 8, 2.8).box("cock", rd, -2.4, 31, 4, 4.8, 4.8, 5).box("cock", yl, -0.8, 31.6, 9, 1.6, 1.4, 2.4).box("cock", dk, -2.5, 33, 6.4, 0.3, 1.4, 1.4).box("cock", dk, 2.2, 33, 6.4, 0.3, 1.4, 1.4)
    .box("cock", rd, -0.5, 35.6, 4.4, 1, 2.4, 1.4).box("cock", rd, -0.5, 35.4, 6.2, 1, 1.8, 1.2).box("cock", rd, -0.5, 35.2, 7.6, 1, 1.2, 1).box("cock", rd, -0.5, 29.4, 8.4, 1, 1.8, 0.8);
  for (const sx of [-1, 1]) M.box("stilts", vi, sx * 3 - 0.7, 0.8, -0.7, 1.4, 13, 1.4).box("stilts", viD, sx * 3 - 1.2, 0, -1, 2.4, 0.9, 3.4);
  return M.build();
}
function poseDream(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, cock = !!b?.angry; P.sheep.visible = P.legs.visible = !cock; P.cock.visible = P.stilts.visible = cock;
  P.float.position.y = y0(P.float) + (cock ? -5 + Math.abs(Math.sin(t * 7)) * (ph === "move" ? 0.8 : 0) : Math.sin(t * 1.1) * 1.2); P.float.rotation.z = Math.sin(t * 0.7) * 0.04;
  P.sheep.rotation.x = Math.sin(t * 0.9) * 0.05; P.cock.rotation.x = ph === "crow" ? -0.5 * k : Math.sin(t * 2) * 0.06; P.cock.scale.setScalar(ph === "crow" ? 1 + 0.15 * k : 1);
}
// 고기 초롱: a low shaggy white mound with two small eyes, and from its head a stalk bending forward to hang a glowing
// flower. Buried, only the flower and a few white hairs show; stepped on, the jaws come up.
function lantern(loose = false) {
  const M = new Model(), wl = mat("ml_w", { base: "#f0ece8", pat: "hair", amt: 0.07 }), wlD = mat("ml_wD", { base: "#c8c0bc", amt: 0.05 }), dk = dark(), st = mat("ml_st", { base: "#d8d8c8", amt: 0.04 }), gl = mat("w_ln_g", { base: "#c8f060", emissive: true }), pt = mat("w_ln_p", { base: "#f4f0c0", emissive: true }), gum = mat("ml_gum", { base: "#a01c20", amt: 0.07 }), th = bone();
  M.part("stalk", [0, loose ? 0 : 7, 0]).part("jaws", [0, 0, 0]);
  if (!loose) { for (const [x, y, z, w, h, d] of [[-10, 0, -6, 20, 3, 12], [-8, 2.6, -5, 16, 3, 10], [-5, 5.2, -4, 11, 2.4, 8], [-12, 0, -3, 3, 1.6, 7], [9, 0, -4, 3.4, 1.8, 8]]) M.box("root", wl, x, y, z, w, h, d);
    for (let i = 0; i < 9; i++) M.box("root", wlD, -9 + i * 2.1, 2.2 + (i % 3), 5.2 - (i % 2), 0.5, 1.6, 0.5); M.box("root", dk, 0.4, 3.4, 5.1, 1, 1, 0.3).box("root", dk, 5, 2.8, 4.1, 1, 1, 0.3); }
  else for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, rr = 4 + (i % 3) * 2.4; M.box("root", wl, Math.cos(a) * rr - 0.2, 0, Math.sin(a) * rr - 0.2, 0.4, 1.6 + (i % 2), 0.4, { r: [Math.sin(a) * 24, 0, -Math.cos(a) * 24] }); }
  const y = loose ? 0 : 7; let px = 0, py = y, pz = 0;
  for (let i = 0; i < 10; i++) { M.box("stalk", st, px - 0.25, py, pz - 0.25, 0.5, 1.3, 0.5); py += i < 6 ? 1.15 : i < 8 ? 0.4 : -0.5; pz += i < 4 ? 0.2 : 1; }
  M.box("stalk", gl, px - 1.2, py - 2, pz - 0.6, 2.4, 2.4, 2.4).box("stalk", pt, px - 1.8, py - 1.4, pz, 3.6, 1.2, 1.2).box("stalk", pt, px - 0.6, py - 2.6, pz, 1.2, 3.6, 1.2).box("stalk", pt, px - 0.6, py - 1.4, pz - 1.2, 1.2, 1.2, 3.6);
  // the jaws: two red arcs of teeth that rise out of the floor
  for (const sz of [-1, 1]) { M.box("jaws", gum, -9, 0, sz * 6 - 1.2, 18, 12, 2.4).box("jaws", gum, -7, 12, sz * 5.4 - 1.2, 14, 5, 2.4); for (let i = 0; i < 6; i++) M.box("jaws", th, -7.4 + i * 2.6, 13 + (i % 2) * 2, sz * 4.2 - 0.6, 1.6, 4.4, 1.2); }
  M.box("jaws", gum, -9, 0, -6, 2.4, 10, 12).box("jaws", gum, 6.6, 0, -6, 2.4, 10, 12);
  return M.build();
}
function poseLantern(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts; P.stalk.rotation.x = Math.sin(t * 1.2) * 0.06; P.stalk.rotation.z = Math.sin(t * 0.8) * 0.05;
  const up = ph === "snap" ? k : ph === "recover" ? Math.max(0, 1 - k * 2.5) : 0; P.jaws.visible = !!b && up > 0.02; P.jaws.position.y = -17 + 17 * Math.min(1, up * 1.6); P.jaws.scale.set(1, 1, 1 - 0.55 * Math.max(0, up - 0.6) / 0.4);
}
// ---------------------------------------------------------------- HE
// 따뜻한 마음의 나무꾼: a hulk of galvanised steel, mossed at the shoulders, a knight's helm for a head, the chest an
// open cavity dark with blood (a red heart in it once it has taken one), a great axe in one hand
function woodsman(loose = false) {
  const M = new Model(), st = mat("wm_st", { base: "#8a9096", pat: "iron", amt: 0.09 }), sd = mat("wm_sd", { base: "#5a6066", amt: 0.07 }), ms = mat("wm_moss", { base: "#5a8a48", pat: "wrap", amt: 0.12 }), bl = mat("wm_bl", { base: "#5a0c10", amt: 0.07 }), ht = mat("wm_ht", { base: "#e02830", emissive: true }), k = mat("w_lg_k", { base: "#2a2a30", amt: 0.06 }), eg = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
  M.part("torso", [0, 16, 0]).part("head", [0, 31, 0], "torso").part("armL", [-9, 29, 0], "torso").part("armR", [9, 29, 0], "torso").part("legL", [-4, 16, 0]).part("legR", [4, 16, 0]).part("heart", [0, 24, 5.5], "torso");
  for (const [n, sx] of [["legL", -1], ["legR", 1]]) M.box(n, sd, sx * 4 - 2.6, 6, -2.6, 5.2, 10, 5.2).box(n, st, sx * 4 - 3.2, 0, -3.4, 6.4, 6.4, 7.4).box(n, ms, sx * 4 - 3.3, 5.6, -2.8, 2.4, 1.2, 5.6);
  M.box("torso", st, -8, 16, -4.6, 16, 6, 9.2).box("torso", st, -9, 21.6, -5.2, 18, 9.4, 10.4).box("torso", sd, -7, 30.6, -4, 14, 1.4, 8).box("torso", bl, -3.4, 21.6, 5.2, 6.8, 6, 0.5).box("torso", sd, -4, 21, 5.3, 0.8, 7.2, 0.6).box("torso", sd, 3.2, 21, 5.3, 0.8, 7.2, 0.6).box("torso", ms, -9.2, 28.6, -5.4, 6, 2.8, 6).box("torso", ms, 5, 26, 3.4, 4.2, 2.4, 2);
  M.box("heart", ht, -1.8, 23.4, 5.4, 1.6, 1.6, 0.6).box("heart", ht, 0.2, 23.4, 5.4, 1.6, 1.6, 0.6).box("heart", ht, -1.8, 22.4, 5.4, 3.6, 1.2, 0.6).box("heart", ht, -1, 21.6, 5.4, 2, 1, 0.6);
  M.box("head", st, -3.6, 31, -3.6, 7.2, 7, 7.2).box("head", sd, -3.8, 34.4, 2.6, 7.6, 1, 1.2).box("head", bl, -2.6, 34.6, 3.5, 5.2, 0.6, 0.2).box("head", sd, -0.5, 31.4, 3.6, 1, 3, 0.3).box("head", st, -2.6, 38, -2.6, 5.2, 1.2, 5.2).box("head", sd, -0.6, 39, -0.6, 1.2, 2.2, 1.2);
  for (const [n, sx] of [["armL", -1], ["armR", 1]]) M.box(n, st, sx * 11.4 - 2.6, 26.6, -3, 5.2, 4.6, 6).box(n, sd, sx * 11.6 - 2, 17, -2.2, 4, 10, 4.4).box(n, st, sx * 11.6 - 2.4, 12.4, -2.6, 4.8, 5, 5.2);
  // the axe in the right hand, head down by the foot
  M.box("armR", k, 11, 2, -0.5, 1, 26, 1).box("armR", sd, 9.6, 2.6, -1, 3.8, 5, 2).box("armR", st, 8.6, 1.4, 1, 5.8, 7.4, 4.6).box("armR", eg, 8.9, 0.8, 5.4, 5.2, 8.6, 0.8);
  const g = M.build(); g.userData.parts.heart.visible = loose; return g;
}
function poseWoodsman(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, wind = ph === "windup" ? k : 0, rec = ph === "recover" ? 1 - k : 0, fl = ph === "flurry" ? 1 : 0;
  P.legL.rotation.x = Math.sin(t * 4.5) * 0.4 * walk; P.legR.rotation.x = -Math.sin(t * 4.5) * 0.4 * walk; P.torso.rotation.x = 0.06 * walk - wind * 0.25 + rec * 0.4 + (ph === "stagger" ? 0.3 : 0); P.torso.rotation.z = ph === "stagger" ? Math.sin(t * 13) * 0.1 : Math.sin(t * (walk ? 4.5 : 0.8)) * 0.02;
  P.armR.rotation.x = -wind * 2.2 + rec * 0.9 - fl * (1.2 + Math.sin(t * 28) * 0.9) + Math.sin(t * 4.5) * 0.15 * walk; P.armL.rotation.x = -Math.sin(t * 4.5) * 0.25 * walk - fl * 0.4; P.head.rotation.y = b ? 0 : Math.sin(t * 0.5) * 0.15;
  if (b) P.heart.scale.setScalar(1 + Math.max(0, Math.sin(t * 5)) ** 4 * 0.3);
}
// 무엇이든 도와드립니다: a white egg of a body on two thin legs, red eyes, a small smile. Loose: four jointed sickle arms
function helper(loose = false) {
  const M = new Model(), wh = mat("hp_w", { base: "#f2f2f4", pat: "plate", amt: 0.04 }), gr = mat("hp_g", { base: "#9a9ca4", amt: 0.05 }), rd = mat("lampRed"), dk = dark(), st = steel(), bl = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
  M.part("body", [0, 16, 0]).part("arms", [0, 16, 0], "body");
  M.box("root", gr, -3.4, 0, -0.5, 0.9, 10.4, 0.9).box("root", gr, 2.5, 0, -0.5, 0.9, 10.4, 0.9).box("root", gr, -4, 0, -1, 2, 0.8, 2.4).box("root", gr, 2, 0, -1, 2, 0.8, 2.4);
  M.box("body", wh, -7, 11.6, -4.4, 14, 8.8, 8.8).box("body", wh, -8.4, 13, -3.6, 16.8, 6, 7.2).box("body", wh, -5.4, 10.4, -3.6, 10.8, 1.4, 7.2).box("body", wh, -5.4, 20.2, -3.6, 10.8, 1.2, 7.2)
    .box("body", rd, -4.2, 15.6, 4.4, 1.8, 2.6, 0.3).box("body", rd, 2.4, 15.6, 4.4, 1.8, 2.6, 0.3).box("body", dk, -1, 13.8, 4.4, 2, 0.5, 0.2).box("body", dk, -1.4, 14.2, 4.4, 0.5, 0.5, 0.2).box("body", dk, 0.9, 14.2, 4.4, 0.5, 0.5, 0.2);
  if (loose) for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const x0 = sx * 7, y0 = 16 + sy * 3; M.box("arms", st, sx > 0 ? x0 : x0 - 5, y0 - 0.4, -0.4, 5, 0.8, 0.8).box("arms", st, sx * 12 - 0.4, sy > 0 ? y0 : y0 - 6, -0.4, 0.8, 6.4, 0.8).box("arms", gr, sx * 12 - 0.7, y0 + sy * 6 - 0.7, -0.7, 1.4, 1.4, 1.4).box("arms", st, sx * 12 - 0.3, sy > 0 ? y0 + 6 : y0 - 13, -1.6, 0.6, 7, 0.6, { r: [sy * -18, 0, sx * -14] }).box("arms", bl, sx * 13.4 - 0.3, sy > 0 ? y0 + 11 : y0 - 14.6, -3.4, 0.6, 3.6, 0.6, { r: [sy * -40, 0, sx * -24] }); }
  return M.build();
}
function poseHelper(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, spin = ph === "lwind" || ph === "lunge"; P.body.position.y = y0(P.body) + (ph === "recover" && b ? -3.4 : Math.sin(t * 2) * 0.3); P.body.rotation.z = ph === "recover" && b ? 0.35 : Math.sin(t * 1.1) * 0.04;
  P.arms.userData.a = (P.arms.userData.a || 0) + (spin ? 0.25 + k * 0.5 : 0); P.arms.rotation.z = P.arms.userData.a; if (spin) P.body.rotation.y = P.arms.userData.a * 0.7; else P.body.rotation.y = 0;
}
// 썰매의 루돌타: a reindeer stitched of red, white and green with a red human face and a white beard, a bag of clear
// flesh sewn on its back (the "Santa"), dragging a brown sleigh that carries a black sack tied in yellow
function rudolta() {
  const M = new Model(), rd = mat("w_xm_r", { base: "#c83030", pat: "cloth", amt: 0.07 }), gn = mat("w_xm_g", { base: "#2e8a3a", pat: "cloth", amt: 0.07 }), wh = mat("w_xm_w", { base: "#eeeae4", pat: "cloth", amt: 0.05 }), fc = mat("rd_face", { base: "#d84a40", amt: 0.05 }), dk = dark(), hn = mat("rd_horn", { base: "#b8a890", amt: 0.05 }), fl = mat("rd_flesh", { base: "#e89aa0", alpha: 0.75, amt: 0.05 }), org = mat("rd_org", { base: "#a01c28", amt: 0.06 }), br = mat("rd_sl", { base: "#6a4630", pat: "wood", amt: 0.1 }), yl = mat("rd_y", { base: "#f0d020", emissive: true }), sv = steel();
  M.part("deer", [0, 12, 6]).part("head", [0, 22, 14], "deer").part("sack", [0, 6, -14]);
  for (const [x, z, m] of [[-3, 11, rd], [3, 11, wh], [-3, 1, gn], [3, 1, rd]]) M.box("deer", m, x - 1, 0, z - 1, 2, 12, 2).box("deer", dk, x - 1.2, 0, z - 1.2, 2.4, 1.4, 2.4).box("deer", sv, x - 1.3, 3, z - 1.3, 2.6, 0.8, 2.6);
  M.box("deer", rd, -4, 11, -1, 8, 6, 7).box("deer", wh, -4, 11, 6, 8, 6, 3.4).box("deer", gn, -4, 11, 9.4, 8, 6, 4).box("deer", dk, -4.05, 14, 5.9, 8.1, 0.2, 0.2).box("deer", dk, -4.05, 14, 9.3, 8.1, 0.2, 0.2)
    .box("deer", gn, -1.6, 15, 10.6, 3.2, 8, 3).box("deer", yl, -2, 18, 10.4, 0.8, 0.8, 0.8).box("deer", rd, 1.2, 19, 10.4, 0.8, 0.8, 0.8).box("deer", yl, 1.2, 16.6, 13.4, 0.8, 0.8, 0.8)
    .box("deer", fl, -3.4, 17, 0, 6.8, 6.4, 6.4).box("deer", org, -1.6, 18.2, 1.6, 3.2, 3.2, 3).box("deer", org, -1, 23.2, 2, 2, 2.4, 2).box("deer", wh, -0.6, 25.4, 2.4, 1.2, 1.2, 1.2);
  M.box("head", fc, -2.6, 22, 12.6, 5.2, 5, 4.6).box("head", wh, -2.2, 19.4, 16, 4.4, 3.4, 1.4).box("head", wh, -1.4, 17.8, 16.2, 2.8, 1.8, 1).box("head", mat("w_bone", { base: "#f4f0e8" }), -1.8, 22.6, 17.2, 3.6, 0.9, 0.2).box("head", wh, -2.2, 24.6, 17.2, 1.4, 1.4, 0.2).box("head", wh, 0.8, 24.6, 17.2, 1.4, 1.4, 0.2).box("head", dk, -1.8, 25, 17.3, 0.6, 0.6, 0.1).box("head", dk, 1.2, 25, 17.3, 0.6, 0.6, 0.1).box("head", fc, -0.6, 23.6, 17.2, 1.2, 1.2, 0.8)
    .box("head", hn, -3.4, 27, 13.6, 1.6, 3.4, 1.6).box("head", hn, 1.8, 27, 13.6, 1.6, 3.4, 1.6).box("head", hn, -4.4, 29.6, 13.4, 2.2, 2.2, 2.2).box("head", hn, 2.2, 29.6, 13.4, 2.2, 2.2, 2.2);
  // the sleigh and its sack, a string of lights back to the collar
  M.box("root", wh, -5.6, 0, -20, 1, 1, 13).box("root", wh, 4.6, 0, -20, 1, 1, 13).box("root", br, -5, 1, -19.4, 10, 3.4, 11).box("root", br, -5, 4.4, -19.4, 10, 2.6, 1.2).box("root", gn, -4.4, 3, -7.6, 1.6, 1.6, 3).box("root", gn, 2.8, 3, -7.6, 1.6, 1.6, 3).box("root", dk, -0.2, 10, -8, 0.4, 0.4, 7.4);
  ball(M, "sack", dk, 0, 9, -14, 4.6); M.box("sack", yl, -1.4, 13, -14.6, 2.8, 0.8, 1.2).box("sack", yl, -2.2, 13.6, -14.4, 1.4, 1.6, 0.8).box("sack", yl, 0.8, 13.6, -14.4, 1.4, 1.6, 0.8);
  return M.build();
}
function poseRudolta(r, t, ph = "idle", k = 0, b = null) { const P = r.userData.parts, w = b && ph === "move" ? 1 : 0; P.head.rotation.x = Math.sin(t * 0.9) * 0.1 + 0.1; P.head.rotation.z = Math.sin(t * 0.6) * 0.08; P.deer.position.y = y0(P.deer) + Math.abs(Math.sin(t * 3)) * 0.4 * w; P.sack.scale.setScalar(1 + Math.sin(t * 2.3) * 0.05 + Math.max(0, Math.sin(t * 0.9)) ** 8 * 0.12); }
// 지혜를 구하는 허수아비: a straw hat pulled down over the whole head, red checked sleeves, blue overalls, an orange bow
// tie, a rake for one hand and a hoe for the other, on a pole. Loose: the hat is gone — half a head, black eyes, a
// stitched grin — and the pole is two legs.
function scarecrow(loose = false) {
  const M = new Model(), sw = mat("sc_straw", { base: "#d8b860", pat: "wrap", amt: 0.12 }), hat = mat("sc_hat", { base: "#c8a048", pat: "wrap", amt: 0.1 }), rd = mat("sc_red", { base: "#c83a3a", pat: "cloth", amt: 0.07 }), bl = mat("sc_blue", { base: "#3a4a9a", pat: "cloth", amt: 0.07 }), og = mat("g_hv_o", { base: "#d88a30", amt: 0.05 }), wd = mat("w_hv_w", { base: "#6a4a34", pat: "wood", amt: 0.1 }), ir = mat("w_hv_i", { base: "#7a5a48", pat: "iron", amt: 0.1 }), dk = dark(), bd = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
  M.part("torso", [0, 16, 0]).part("head", [0, 28, 0], "torso").part("armL", [-5, 26, 0], "torso").part("armR", [5, 26, 0], "torso").part("legL", [-2, 16, 0]).part("legR", [2, 16, 0]);
  if (loose) for (const [n, sx] of [["legL", -1], ["legR", 1]]) M.box(n, bl, sx * 2 - 1.3, 3, -1.3, 2.6, 13, 2.6).box(n, sw, sx * 2 - 1.5, 2, -1.5, 3, 1.4, 3).box(n, dk, sx * 2 - 1.4, 0, -1.4, 2.8, 2.2, 4);
  else M.box("root", wd, -0.7, 0, -0.7, 1.4, 17, 1.4).box("root", wd, -3, 0, -3, 6, 0.8, 6);
  M.box("torso", bl, -3.8, 15.6, -2.4, 7.6, 6.4, 4.8).box("torso", sw, -3.4, 21.6, -2.1, 6.8, 5.6, 4.2).box("torso", bl, -2.6, 21.6, 2, 5.2, 3.4, 0.4).box("torso", og, -1.8, 26.6, 2, 1.5, 1.4, 0.5).box("torso", og, 0.3, 26.6, 2, 1.5, 1.4, 0.5).box("torso", bd, 1, 18, 2.4, 1.8, 1.6, 0.2).box("torso", bd, -3, 23, 2.2, 1.2, 1.2, 0.2);
  for (const [n, sx, tool] of [["armL", -1, 0], ["armR", 1, 1]]) { M.box(n, rd, sx * 7.4 - 2.6, 24, -1.6, 5.2, 3.2, 3.2).box(n, rd, sx * 10 - 1.4, 16.4, -1.4, 2.8, 8, 2.8).box(n, sw, sx * 10 - 1.6, 15, -1.6, 3.2, 1.6, 3.2).box(n, wd, sx * 10 - 0.4, 8, -0.4, 0.8, 7.4, 0.8);
    if (tool) for (let i = 0; i < 4; i++) M.box(n, ir, 8.4 + i * 1, 4.6, -0.3, 0.5, 3.6, 0.6); else M.box(n, ir, -11.8, 6.4, -0.4, 3.6, 2, 0.8); M.box(n, ir, sx * 10 - 2, 7.6, -0.5, 4, 0.8, 1); }
  if (!loose) M.box("head", hat, -6.4, 28.4, -6.4, 12.8, 1.2, 12.8).box("head", hat, -4.2, 27, -4.2, 8.4, 8, 8.4).box("head", hat, -3.2, 35, -3.2, 6.4, 1.6, 6.4).box("head", rd, -0.8, 36.4, -0.8, 1.6, 2, 1.6);
  else M.box("head", sw, -3.6, 28, -3.4, 7.2, 5.2, 6.8).box("head", sw, -3.6, 33, -3.4, 3, 1.8, 6.8).box("head", bd, -0.4, 33, -3, 3.8, 0.5, 6).box("head", dk, -2.6, 30.6, 3.4, 1.8, 2, 0.25).box("head", dk, 0.9, 30.6, 3.4, 1.8, 2, 0.25).box("head", dk, -2.4, 28.8, 3.4, 4.8, 0.4, 0.25).box("head", dk, -1.6, 28.4, 3.4, 0.3, 1.2, 0.25).box("head", dk, 0, 28.4, 3.4, 0.3, 1.2, 0.25).box("head", dk, 1.4, 28.4, 3.4, 0.3, 1.2, 0.25);
  return M.build();
}
function poseScarecrow(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, wind = ph === "windup" ? k : 0, rec = ph === "recover" ? 1 - k : 0, feed = ph === "feed" ? 1 : 0;
  P.legL.rotation.x = Math.sin(t * 8) * 0.6 * walk; P.legR.rotation.x = -Math.sin(t * 8) * 0.6 * walk; P.torso.rotation.x = 0.12 * walk - wind * 0.35 + rec * 0.5 + feed * 0.7; P.torso.rotation.z = ph === "stagger" ? Math.sin(t * 14) * 0.14 : Math.sin(t * 0.9) * 0.04;
  P.armR.rotation.x = -wind * 2.4 + rec * 1 + Math.sin(t * 8) * 0.3 * walk; P.armL.rotation.x = -wind * 1.2 - Math.sin(t * 8) * 0.3 * walk; P.armL.rotation.z = b ? 0 : -0.5; P.armR.rotation.z = b ? 0 : 0.5; P.head.rotation.z = Math.sin(t * 0.7) * 0.08 + feed * Math.sin(t * 14) * 0.05;
}
// 죽은 나비들의 장례: a tall mourner in black, a white butterfly for a head, a fifth arm in a white sleeve from the
// neck, a black coffin with a butterfly on its lid carried on the back
function butterflyFuneral() {
  const M = new Model(), bk = mat("bf_bk", { base: "#16161c", pat: "cloth", amt: 0.05 }), bd = mat("bf_bd", { base: "#26262e", amt: 0.05 }), wh = mat("bf_wh", { base: "#f4f4f6", amt: 0.03 }), whE = mat("bf_whE", { base: "#ffffff", emissive: true }), gr = mat("bf_gr", { base: "#9a9ca8", amt: 0.04 });
  M.part("torso", [0, 17, 0]).part("head", [0, 32, 0], "torso").part("wingL", [-0.6, 35, 0], "head").part("wingR", [0.6, 35, 0], "head").part("armL", [-5, 30, 0], "torso").part("armR", [5, 30, 0], "torso").part("legL", [-2, 17, 0]).part("legR", [2, 17, 0]).part("coffin", [0, 24, -5], "torso");
  for (const [n, sx] of [["legL", -1], ["legR", 1]]) M.box(n, bk, sx * 2 - 1.4, 1.2, -1.4, 2.8, 16, 2.8).box(n, bd, sx * 2 - 1.5, 0, -1.5, 3, 1.4, 4.4);
  M.box("torso", bk, -4.4, 17, -2.6, 8.8, 14, 5.2).box("torso", bk, -5.2, 10, -3, 10.4, 8, 1.4).box("torso", bd, -5.4, 29.4, -3, 10.8, 1.8, 6).box("torso", wh, -1, 24, 2.6, 2, 6.4, 0.3).box("torso", bd, -0.4, 24, 2.8, 0.8, 5, 0.2).box("torso", wh, -0.8, 31, -0.8, 1.6, 1.8, 1.6);
  for (const [n, sx] of [["armL", -1], ["armR", 1]]) M.box(n, bk, sx * 6.6 - 1.4, 18, -1.4, 2.8, 12.4, 2.8).box(n, wh, sx * 6.6 - 1, 15.6, -1, 2, 2.6, 2);
  M.box("torso", wh, -1.2, 22, 2.4, 2.4, 2, 5.4, { r: [-24, 0, 0] }).box("torso", wh, -0.9, 19.6, 7, 1.8, 1.8, 1.8);   // the fifth arm, held out
  M.box("head", wh, -0.6, 32.4, -0.6, 1.2, 5.4, 1.2).box("head", gr, -0.2, 37.4, 0.4, 0.3, 2.4, 0.3, { r: [0, 0, 18] }).box("head", gr, 0, 37.4, 0.4, 0.3, 2.4, 0.3, { r: [0, 0, -18] });
  for (const [n, sx] of [["wingL", -1], ["wingR", 1]]) M.box(n, whE, sx > 0 ? 0.6 : -5.6, 34.6, -0.2, 5, 4.6, 0.4).box(n, whE, sx > 0 ? 1.2 : -6.6, 36.6, -0.2, 5.4, 2.4, 0.4).box(n, wh, sx > 0 ? 0.6 : -4.2, 31.6, -0.2, 3.6, 3.2, 0.4).box(n, gr, sx > 0 ? 0.7 : -5, 36.2, 0.25, 4.3, 0.3, 0.1).box(n, gr, sx > 0 ? 0.7 : -3.6, 33.4, 0.25, 2.9, 0.3, 0.1);
  M.box("coffin", bd, -3.6, 12, -9, 7.2, 22, 3.6).box("coffin", bd, -4.6, 24, -9, 9.2, 6, 3.6).box("coffin", bk, -3.2, 34, -8.8, 6.4, 1.2, 3.2).box("coffin", wh, -1.6, 26, -9.2, 1.4, 1.8, 0.2).box("coffin", wh, 0.2, 26, -9.2, 1.4, 1.8, 0.2).box("coffin", wh, -1.2, 24.4, -9.2, 1, 1.4, 0.2).box("coffin", wh, 0.2, 24.4, -9.2, 1, 1.4, 0.2);
  return M.build();
}
function poseButterfly(r, t, ph = "idle", k = 0, b = null) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, aim = ph === "aim" ? Math.min(1, k * 3) : ph === "swarm" ? 1 : 0;
  P.legL.rotation.x = Math.sin(t * 5) * 0.4 * walk; P.legR.rotation.x = -Math.sin(t * 5) * 0.4 * walk; P.wingL.rotation.y = 0.3 + Math.sin(t * (aim ? 14 : 3)) * 0.5; P.wingR.rotation.y = -0.3 - Math.sin(t * (aim ? 14 : 3)) * 0.5;
  P.armL.rotation.x = -aim * 1.5 + Math.sin(t * 5) * 0.2 * walk; P.armR.rotation.x = -Math.sin(t * 5) * 0.2 * walk; P.torso.rotation.x = ph === "stagger" ? 0.25 : 0; P.torso.rotation.z = Math.sin(t * 0.8) * 0.02; P.coffin.rotation.x = ph === "swarm" ? -0.35 : 0;
}
// 포큐버스: a thick green stem coiled on itself and set with pale thorns, rising to a red flower with a yellow heart
// and two small eyes, a necklace with a red stone; loose, a spined bulb at the tail
function porccubus(loose = false) {
  const M = new Model(), gn = mat("pc_g", { base: "#3e9a3a", pat: "wrap", amt: 0.08 }), gd = mat("pc_gd", { base: "#2a742c", amt: 0.07 }), th = mat("w_pl_t", { base: "#e8e0a8", amt: 0.04 }), rd = mat("pc_r", { base: "#d82a30", amt: 0.05 }), rdD = mat("pc_rd", { base: "#9a1c24", amt: 0.05 }), yl = mat("w_pl_y", { base: "#f0c830", emissive: true }), dk = dark(), ch = mat("g_pl_c", { base: "#1e1e24", amt: 0.05 }), gem = mat("g_pl_r", { base: "#e02838", emissive: true });
  M.part("stem", [0, 6, 0]).part("head", [0, 24, 5], "stem").part("bulb", [-11, 4, -4]);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * 8.4, z = Math.sin(a) * 6.4; M.box("root", i % 2 ? gn : gd, x - 2.2, 0, z - 2.2, 4.4, 4.4, 4.4); if (i % 2) M.box("root", th, x * 1.3 - 0.3, 2.6, z * 1.3 - 0.3, 0.6, 0.6, 1.6, { r: [0, (-a * 180) / Math.PI + 90, 0] }); }
  let x = 6, y = 4, z = 0; for (let i = 0; i < 11; i++) { M.box("stem", i % 2 ? gn : gd, x - 2, y, z - 2, 4, 2.4, 4); if (i % 2 === 0) M.box("stem", th, x + (i % 4 ? 2 : -3.4), y + 0.8, z - 0.3, 1.4, 0.5, 0.6); y += 1.9; x -= i < 5 ? 1.1 : 0.2; z += i > 5 ? 0.9 : 0; }
  M.box("stem", ch, -1.6, 21, 2.2, 5, 0.7, 5).box("stem", gem, 0, 19.4, 7, 1.6, 2, 0.8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; M.box("head", i % 2 ? rd : rdD, Math.cos(a) * 5.4 - 2.6, 26 + Math.sin(a) * 5.4 - 2.6, 5, 5.2, 5.2, 1.6, { r: [0, 0, (a * 180) / Math.PI] }); }
  M.box("head", yl, -2.8, 23.2, 6, 5.6, 5.6, 1.6).box("head", dk, -1.8, 26.4, 7.6, 1, 1.2, 0.2).box("head", dk, 0.9, 26.4, 7.6, 1, 1.2, 0.2).box("head", gd, -1.6, 24.4, 2.4, 3.2, 3.2, 3);
  ball(M, "bulb", gd, -11, 4, -4, 3.6); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; M.box("bulb", th, -11 + Math.cos(a) * 4 - 0.3, 4 + Math.sin(a) * 3 - 0.3, -4 + Math.sin(a * 2) * 2, 0.6, 1.8, 0.6, { r: [0, 0, (a * 180) / Math.PI - 90] }); }
  const g = M.build(); g.userData.parts.bulb.visible = loose; return g;
}
function posePorccubus(r, t, ph = "idle", k = 0, b = null) { const P = r.userData.parts, wind = ph === "windup" ? k : 0, rec = ph === "recover" ? 1 - k : 0; P.stem.rotation.z = Math.sin(t * 0.9) * 0.06; P.stem.rotation.x = -wind * 0.3 + rec * 0.45; P.head.rotation.z = Math.sin(t * 1.3) * 0.12; P.head.scale.setScalar(1 + wind * 0.2); if (b) P.bulb.scale.setScalar(1 + Math.sin(t * 4) * 0.08); }
// 샤덴프로이데: an iron strongbox, a keyhole in its face with a grey eye behind it, two lenses. Loose: raw red flesh
// hanging beneath, four jointed iron legs ending in drills, a sawblade arm at each side.
function schaden(loose = false) {
  const M = new Model(), ir = mat("sf_iron", { base: "#5a5e68", pat: "iron", amt: 0.1 }), id = mat("sf_ironD", { base: "#34363e", amt: 0.07 }), dk = dark(), eye = mat("sf_eye", { base: "#c8ccd4", emissive: true }), gl = mat("sf_lens", { base: "#7ab0d0", emissive: true }), fl = mat("sf_flesh", { base: "#c02830", pat: "wrap", amt: 0.1 }), st = steel(), bl = mat("w_lg_b", { base: "#a01c1c", amt: 0.07 });
  const by = loose ? 18 : 0;
  M.part("box", [0, by + 7, 0]).part("lid", [0, by + 9.2, 5.3], "box").part("sawL", [-7.4, by + 7, 0], "box").part("sawR", [7.4, by + 7, 0], "box");
  M.box("box", ir, -7, by, -6, 14, 14, 12).box("box", id, -7.3, by, -6.3, 14.6, 1.4, 12.6).box("box", id, -7.3, by + 12.6, -6.3, 14.6, 1.4, 12.6).box("box", id, -7.3, by, -6.3, 1.4, 14, 12.6).box("box", id, 5.9, by, -6.3, 1.4, 14, 12.6)
    .box("box", dk, -1.6, by + 7.4, 6, 3.2, 3.6, 0.3).box("box", dk, -0.8, by + 3.6, 6, 1.6, 4.2, 0.3).box("box", eye, -1, by + 8, 6.2, 2, 2.2, 0.2).box("box", dk, -0.4, by + 8.6, 6.4, 0.8, 1, 0.1)
    .box("box", id, 2.8, by + 9.6, 6, 3.2, 3.2, 1).box("box", gl, 3.4, by + 10.2, 7, 2, 2, 0.3).box("box", id, -5.4, by + 1.8, 6, 2.2, 2.2, 0.8).box("box", gl, -5, by + 2.2, 6.8, 1.4, 1.4, 0.3);
  M.box("lid", id, -1.6, by + 9.2, 6.3, 3.2, 1.8, 0.2);   // the eyelid: comes down when it blinks
  if (loose) {
    for (const [x, y, z, w, h, d] of [[-5.4, 13, -4.6, 10.8, 5.4, 9.2], [-3.6, 9.4, -3, 7.2, 4, 6], [-1.6, 7, -1.4, 3.2, 2.8, 2.8]]) M.box("box", fl, x, y, z, w, h, d);
    for (const [n, sx, sz] of [["l0", -1, 1], ["l1", 1, 1], ["l2", -1, -1], ["l3", 1, -1]]) { M.part(n, [sx * 6, by + 2, sz * 5], "box"); M.box(n, st, sx * 6 - 0.6, by + 1.4, sz * 5 - 0.6, sx > 0 ? 8 : 1.2, 1.2, 1.2).box(n, st, sx > 0 ? 6 : -14, by + 1.4, sz * 5 - 0.6, 8, 1.2, 1.2).box(n, id, sx * 13.4 - 0.9, by + 0.8, sz * 5 - 0.9, 1.8, 2.4, 1.8).box(n, st, sx * 13.4 - 0.5, 3, sz * 5 - 0.5, 1, by - 1.4, 1).box(n, id, sx * 13.4 - 0.3, 0, sz * 5 - 0.3, 0.6, 3.2, 0.6); }
    for (const [n, sx] of [["sawL", -1], ["sawR", 1]]) { M.box(n, st, sx > 0 ? 7 : -13, by + 6.6, -0.5, 6, 1, 1).box(n, st, sx * 12.6 - 0.5, by + 6.6, -0.5, 1, 1, 9); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; M.box(n, i % 2 ? st : bl, sx * 12.6 - 0.3, by + 7 + Math.sin(a) * 3.4 - 0.7, 10 + Math.cos(a) * 3.4 - 0.7, 0.6, 1.4, 1.4, { r: [45 - (a * 180) / Math.PI, 0, 0] }); } M.box(n, id, sx * 12.6 - 0.4, by + 4.6, 7.6, 0.8, 4.8, 4.8); }
  }
  return M.build();
}
function poseSchaden(r, t, ph = "idle", k = 0, b = null, u = null) {
  const P = r.userData.parts, seen = b ? b.seen !== false : !!u?.vis?.seen, blink = Math.max(0, Math.sin(t * 0.9 + 1)) ** 30;
  P.lid.position.y = y0(P.lid) + (seen ? blink * -1.8 : -1.8) + 1.8;   // open while it is looked at
  if (!b) return;
  if (!seen) return;   // frozen as it stood
  const walk = ph === "move" ? 1 : 0, saw = ph === "saw" ? 1 : 0, wind = ph === "windup" ? k : 0;
  P.box.position.y = y0(P.box) + Math.abs(Math.sin(t * 9)) * 0.8 * walk; ["l0", "l1", "l2", "l3"].forEach((n, i) => { P[n].rotation.y = Math.sin(t * 9 + (i % 3 ? Math.PI : 0)) * 0.35 * walk; });
  P.sawL.rotation.x = saw ? t * 30 : -wind * 1.2; P.sawR.rotation.x = saw ? -t * 30 : 0; P.sawL.rotation.y = saw ? 0.5 : 0; P.sawR.rotation.y = saw ? -0.5 : 0;
}
// 빨간 구두: a pair of glossy red high heels on a lilac cushion on a white stand
function redShoes() {
  const M = new Model(), wh = mat("rs_wh", { base: "#f0eeea", amt: 0.03 }), li = mat("rs_li", { base: "#c8b8e8", pat: "cloth", amt: 0.05 }), rd = mat("rs_rd", { base: "#e01828", amt: 0.04 }), hi = mat("rs_hi", { base: "#ff8a98", emissive: true }), dk = mat("rs_dk", { base: "#5a0810", amt: 0.05 });
  M.part("shoes", [0, 16, 0]);
  M.box("root", wh, -6, 0, -6, 12, 1.4, 12).box("root", wh, -3, 1.4, -3, 6, 10, 6).box("root", wh, -5.4, 11.4, -5.4, 10.8, 1.6, 10.8).box("root", li, -6.4, 13, -5.6, 12.8, 2.6, 11.2).box("root", li, -5.6, 15.4, -4.8, 11.2, 0.8, 9.6);
  for (const sx of [-1, 1]) { const x = sx * 2.6; M.box("shoes", rd, x - 1.3, 16.4, 0, 2.6, 1.2, 4.4).box("shoes", rd, x - 1.3, 17.4, -2.6, 2.6, 1.2, 3.4).box("shoes", rd, x - 1.3, 18.4, -3.6, 2.6, 2.4, 1.6).box("shoes", dk, x - 0.4, 16.2, -3.4, 0.8, 2.4, 0.8).box("shoes", dk, x - 1, 17.7, -2.2, 2, 0.4, 2.6).box("shoes", hi, x - 0.9, 17.7, 2.2, 0.8, 0.15, 1.4); }
  return M.build();
}
// the one who put them on: their own body, red shoes and a red axe (the model is built from the wearer's look)
function shoesWearer(b) {
  const h = b?.host || {}, g = employeeModel({ look: h.look || {}, suit: h.suit, gifts: {}, weapon: "desire" }), red = new THREE.MeshBasicMaterial({ color: 0xe01828 });
  for (const n of ["legL", "legR"]) { const m = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2, 4.6), red); m.position.set(0, -9.4, 0.6); g.userData.parts[n]?.add(m); }
  return g;
}
function poseWearer(r, t, ph = "idle", k = 0) { poseEmployee(r, t, { walk: ph === "move" ? 1 : 0, swing: ph === "windup" ? k * 0.45 : ph === "recover" ? 0.5 + k * 0.5 : -1, anim: "overhead", panic: true }); }
// the tank the worn tools float in: an emitter plate on the floor and one hung from the ceiling, blue-lit
function tank(M) {
  const sd = steelD(), st = steel(), blue = mat("h_blue", { base: "#4aa8f0", emissive: true });
  M.box("root", sd, -7, 0, -5.5, 14, 2, 11).box("root", st, -5.6, 2, -4.4, 11.2, 2.6, 8.8).box("root", sd, -4.4, 4.6, -3.4, 8.8, 1, 6.8).box("root", blue, -3.4, 5.6, -2.6, 6.8, 0.4, 5.2)
    .box("root", sd, -7, TOP - 3, -5.5, 14, 3, 11).box("root", st, -5.6, TOP - 6, -4.4, 11.2, 3, 8.8).box("root", sd, -4.4, TOP - 7.4, -3.4, 8.8, 1.4, 6.8).box("root", blue, -3.4, TOP - 7.8, -2.6, 6.8, 0.4, 5.2);
  return M;
}
// 발광 팔찌: an open black band, a six-sided stone on it glowing blue-green
function bracelet() {
  const M = tank(new Model()), bk = mat("br_band", { base: "#1a1a20", amt: 0.06 }), gm = mat("br_gem", { base: "#3ae8b0", emissive: true }), gh = mat("br_gemH", { base: "#c0fff0", emissive: true });
  M.part("item", [0, 21, 0]);
  for (let i = 0; i < 13; i++) { const a = 0.5 + (i / 12) * (Math.PI * 2 - 1); M.box("item", bk, Math.cos(a) * 5.2 - 0.8, 21 + Math.sin(a) * 5.2 - 0.8, -1.1, 1.6, 1.6, 2.2, { r: [0, 0, (a * 180) / Math.PI] }); }
  M.box("item", bk, -6.9, 19.3, -1.6, 2.6, 3.4, 3.2).box("item", gm, -7.4, 19.7, -1.2, 0.7, 2.6, 2.4).box("item", gm, -7.2, 19.2, -0.7, 0.6, 3.6, 1.4).box("item", gh, -7.5, 20.4, -0.4, 0.3, 1, 0.8);
  const g = M.build(); g.userData.parts.item.rotation.set(0.5, 0.6, 0.2); return g;
}
// 행동교정: a thick black disc, a white eye drawn on its face, two blue lamps on the rim
function adjust() {
  const M = tank(new Model()), bk = mat("ad_body", { base: "#1c1e24", amt: 0.05 }), rim = mat("ad_rim", { base: "#34383f", amt: 0.05 }), wh = mat("ad_eye", { base: "#f0f4f8", emissive: true }), bl = mat("ad_lamp", { base: "#4ad0ff", emissive: true });
  M.part("item", [0, 21, 0]);
  M.box("item", rim, -5, 17, -1.4, 10, 8, 2.8).box("item", rim, -4, 16, -1.4, 8, 10, 2.8).box("item", rim, -6, 18.4, -1.4, 12, 5.2, 2.8).box("item", rim, -2.6, 15.2, -1.4, 5.2, 11.6, 2.8)
    .box("item", bk, -4.4, 17.6, 1.4, 8.8, 6.8, 0.5).box("item", bk, -3.4, 16.6, 1.4, 6.8, 8.8, 0.5)
    .box("item", wh, -3, 20.6, 1.9, 6, 0.5, 0.15).box("item", wh, -3, 21, 1.9, 0.6, 0.6, 0.15).box("item", wh, 2.4, 21, 1.9, 0.6, 0.6, 0.15).box("item", wh, -2.2, 21.6, 1.9, 4.4, 0.5, 0.15).box("item", wh, -2.2, 19.9, 1.9, 4.4, 0.5, 0.15)
    .box("item", wh, -0.9, 20.2, 2, 1.8, 1.8, 0.15).box("item", bk, -0.3, 20.7, 2.1, 0.9, 0.9, 0.1)
    .box("item", bl, 3.2, 23.2, 1.9, 1.1, 1.1, 0.3).box("item", bl, 4.2, 21.6, 1.9, 1.1, 1.1, 0.3);
  return M.build();
}
// 살갗 예언: a book of flesh lying open on a stand grown of the same — a stem on spread roots, bony fingers at the
// book's corners, the pages pale and crowded with red marks
function prophecy() {
  const M = new Model(), fl = mat("pr_flesh", { base: "#b82c30", pat: "wrap", amt: 0.1 }), fd = mat("pr_fleshD", { base: "#7a1820", amt: 0.08 }), pg = mat("pr_page", { base: "#e8b8a8", amt: 0.05 }), ink = mat("pr_ink", { base: "#a01820" }), bn = bone();
  M.part("book", [0, 20, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; M.box("root", fd, Math.cos(a) * 3 - 1, 0, Math.sin(a) * 3 - 1, 2, 1.2, 2).box("root", fd, Math.cos(a) * 6 - 0.8, 0, Math.sin(a) * 6 - 0.8, 1.6, 0.8, 1.6); }
  M.box("root", fl, -1.6, 0.6, -1.6, 3.2, 6, 3.2).box("root", fl, -1.2, 6.4, -1.2, 2.4, 7, 2.4).box("root", fd, -1.5, 13, -1.5, 3, 3, 3).box("root", fl, -2.6, 15.6, -2.2, 5.2, 2, 4.4).box("root", fd, -0.3, 4, 1.2, 0.6, 9, 0.5);
  // the open book, tilted toward the reader
  M.box("book", fd, -9.4, 17.2, -5, 18.8, 1.2, 9.6).box("book", fl, -9, 18.2, -4.6, 8.6, 1.4, 9).box("book", fl, 0.4, 18.2, -4.6, 8.6, 1.4, 9).box("book", pg, -8.6, 19.5, -4.2, 8, 0.4, 8.2).box("book", pg, 0.6, 19.5, -4.2, 8, 0.4, 8.2).box("book", fd, -0.4, 18.4, -4.8, 0.8, 1.8, 9.6);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { M.box("book", ink, -8 + c * 1.9, 19.9, -3.4 + r * 1.5, 1.2, 0.08, 0.7); M.box("book", ink, 1.2 + c * 1.9, 19.9, -3.4 + r * 1.5, 1.2, 0.08, 0.7); }
  for (const [x, z] of [[-9.6, 3.6], [-9.6, -4.4], [8.4, 3.6], [8.4, -4.4]]) M.box("book", bn, x, 17.4, z, 1.2, 2.6, 0.8).box("book", bn, x + 0.2, 19.6, z + (z > 0 ? -1 : 0.4), 0.8, 0.5, 1.4);
  for (const x of [-7, -3, 4, 7.4]) M.box("book", fd, x, 15.4 - (x % 2 ? 1 : 0), 4.2, 0.6, 2 + (x % 2 ? 1 : 0), 0.5);   // what drips from it
  const g = M.build(); g.userData.parts.book.rotation.x = 0.32; return g;
}
// 테레지아: a dark wooden table, on it a rust-red music box with a winding key, and on the box a white ballerina on
// one toe, arms out
function theresia() {
  const M = new Model(), wd = mat("th_wood", { base: "#3a2418", pat: "wood", amt: 0.1 }), bx = mat("th_box", { base: "#8a3428", pat: "iron", amt: 0.1 }), bd = mat("th_boxD", { base: "#5a1c18", amt: 0.08 }), gd = mat("th_gold", { base: "#c8a040", amt: 0.06 }), wh = mat("th_white", { base: "#f0ece8", amt: 0.03 }), sk = mat("th_skin", { base: "#e8d8d0", amt: 0.03 }), dk = dark();
  M.part("dancer", [0, 20.6, 0]).part("key", [6.6, 17.4, 0]);
  M.box("root", wd, -8, 12, -6, 16, 1.4, 12); for (const [x, z] of [[-7.4, -5.4], [5.8, -5.4], [-7.4, 3.8], [5.8, 3.8]]) M.box("root", wd, x, 0, z, 1.6, 12, 1.6); M.box("root", wd, -7.4, 4, -5, 14.8, 1, 1).box("root", wd, -7.4, 4, 4, 14.8, 1, 1);
  M.box("root", bx, -5.6, 13.4, -4.2, 11.2, 5.4, 8.4).box("root", bd, -6, 18.8, -4.6, 12, 1, 9.2).box("root", bx, -4.6, 19.8, -3.4, 9.2, 0.8, 6.8).box("root", gd, -4.4, 14.6, 4.2, 8.8, 0.5, 0.2).box("root", gd, -4.4, 17.2, 4.2, 8.8, 0.5, 0.2).box("root", gd, -1, 15.4, 4.2, 2, 1.6, 0.25).box("root", bd, -5.8, 13.4, -4.4, 0.8, 5.4, 0.8).box("root", bd, 5, 13.4, -4.4, 0.8, 5.4, 0.8).box("root", bd, -5.8, 13.4, 3.6, 0.8, 5.4, 0.8).box("root", bd, 5, 13.4, 3.6, 0.8, 5.4, 0.8);
  M.box("key", gd, 5.6, 17.1, -0.3, 2.4, 0.6, 0.6).box("key", gd, 7.8, 16, -0.3, 0.6, 2.8, 0.6).box("key", gd, 7.8, 15.6, -0.9, 0.6, 1, 1.8).box("key", gd, 7.8, 18.2, -0.9, 0.6, 1, 1.8);
  // the dancer: on one toe, the other leg back, a wide tutu, arms spread
  M.box("dancer", sk, -0.4, 20.6, -0.4, 0.8, 5.4, 0.8).box("dancer", sk, -0.4, 24.6, -3.6, 0.8, 0.8, 3.4).box("dancer", wh, -3.4, 25.6, -3.4, 6.8, 0.6, 6.8).box("dancer", wh, -2.4, 26.1, -2.4, 4.8, 0.5, 4.8).box("dancer", wh, -1, 26.4, -0.8, 2, 3, 1.6)
    .box("dancer", sk, -4.6, 28.6, -0.4, 3.6, 0.7, 0.7).box("dancer", sk, 1, 28.6, -0.4, 3.6, 0.7, 0.7).box("dancer", sk, -4.9, 29, -0.4, 0.7, 1.6, 0.7).box("dancer", sk, 4.2, 28, -0.4, 0.7, 1.2, 0.7)
    .box("dancer", sk, -0.9, 29.6, -0.9, 1.8, 2, 1.8).box("dancer", dk, -1, 31, -1.1, 2, 0.9, 2.1).box("dancer", dk, -0.5, 31.8, -1.4, 1, 1, 1);
  return M.build();
}
// 불타버린 소녀: a small figure burnt black and scored with pale scratches — a big square head with scribbled white
// eyes and mouth, one bun of ash-grey hair, stick legs — run through by a match as long as she is, its head still
// alight behind her. Loose, the eyes are red.
function scorchedGirl(loose = false) {
  const M = new Model(), ch = mat("sg_char", { base: "#3a363c", pat: "hair", amt: 0.24 }), chD = mat("sg_charD", { base: "#141214", amt: 0.1 }), ash = mat("sg_ash", { base: "#9a989c", pat: "hair", amt: 0.2 }), wood = mat("sg_wood", { base: "#5a3a24", pat: "wood", amt: 0.1 }),
    eye = mat(loose ? "sg_eyeR" : "sg_eyeW", { base: loose ? "#ff3020" : "#f0f0f0", emissive: true }), tip = mat("sg_tip", { base: "#c83020", amt: 0.06 }), f1 = mat("sg_f1", { base: "#ff8a20", emissive: true }), f2 = mat("sg_f2", { base: "#ffe07a", emissive: true });
  M.part("body", [0, 5, 0]).part("head", [0, 13, 0], "body").part("legL", [-1.6, 5, 0]).part("legR", [1.6, 5, 0]).part("flame", [-4.9, 11.5, -7], "body");
  M.box("legL", chD, -2, 0, -0.4, 0.8, 5.4, 0.8).box("legR", chD, 1.2, 0, -0.4, 0.8, 5.4, 0.8);
  M.box("body", ch, -3.6, 5, -2.6, 7.2, 3.4, 5.2).box("body", ch, -3.1, 8.2, -2.3, 6.2, 3, 4.6).box("body", ch, -2.5, 11, -2, 5, 2.4, 4).box("body", chD, -4, 4.6, -2.9, 8, 1, 5.8)
    .box("body", ch, -4.6, 8.4, -1, 1.2, 3.6, 2).box("body", ch, 3.4, 8.4, -1, 1.2, 3.6, 2);
  // the match: through the chest from behind her left to before her right
  M.box("body", wood, -0.7, 8.9, -8, 1.4, 1.4, 16, { r: [0, 35, 0] }).box("body", wood, 3.7, 8.6, 5.4, 2, 2, 2.4, { r: [0, 35, 0] }).box("body", tip, -6.2, 8.3, -8.3, 2.6, 2.6, 2.6, { r: [0, 35, 0] });
  M.box("flame", f1, -6.2, 10.6, -8.2, 2.6, 2.4, 2.6).box("flame", f1, -5.7, 12.8, -7.7, 1.6, 2, 1.6).box("flame", f2, -5.6, 10.9, -7.6, 1.4, 2.2, 1.4).box("flame", f2, -5.3, 14.4, -7.3, 0.8, 1.2, 0.8);
  M.box("head", ch, -5, 13, -4.4, 10, 8.6, 8.8).box("head", ch, -4.2, 21.4, -3.6, 8.4, 1.4, 7.2).box("head", chD, -4.2, 12.4, -3.6, 8.4, 0.8, 7.2)
    .box("head", eye, -3.6, 17, 4.4, 2.2, 2.4, 0.25).box("head", eye, 1.4, 17, 4.4, 2.2, 2.4, 0.25).box("head", eye, -1.5, 14.4, 4.4, 3, 1.1, 0.25).box("head", chD, -0.9, 14.7, 4.5, 1.8, 0.5, 0.25);
  ball(M, "head", ash, -7.4, 16.4, -0.6, 2.7); M.box("head", chD, -5.6, 16, -0.9, 0.8, 0.8, 0.8);
  return M.build();
}
// 우주 속의 조각: a black ball with three bright hearts on it, held up on four long thin legs, a stalk on top bearing
// one more heart. Loose, the hearts go dark crimson and the top one splits into a spiked mouth full of eyes.
function fragment(loose = false) {
  const M = new Model(), bk = mat("uf_body", { base: "#141018", pat: "hair", amt: 0.12 }), bkD = mat("uf_leg", { base: "#0c0a10", amt: 0.06 }), red = mat("uf_tip", { base: "#e02830", emissive: true }),
    H = loose ? [mat("uf_h0", { base: "#8a1420", emissive: true }), mat("uf_h1", { base: "#a01838", emissive: true }), mat("uf_h2", { base: "#6a1048", emissive: true })] : [mat("uf_a0", { base: "#f08a20", emissive: true }), mat("uf_a1", { base: "#e8287c", emissive: true }), mat("uf_a2", { base: "#a040e0", emissive: true })],
    hot = mat("uf_hot", { base: "#ff5a8a", emissive: true }), wh = mat("uf_wh", { base: "#fff4f0", emissive: true }), dk = mat("dark");
  M.part("body", [0, 22, 0]).part("top", [0, 31, 0], "body");
  for (const [n, sx, sz] of [["l0", -1, 1], ["l1", 1, 1], ["l2", -1, -1], ["l3", 1, -1]]) { M.part(n, [sx * 5, 25, sz * 3.5], "body");
    for (let i = 0; i < 5; i++) M.box(n, bkD, sx * (5 + i * 1.5) - 0.5, 25 + i * 0.9, sz * (3.5 + i * 0.5) - 0.5, 1.6, 1.3, 1);   // out and up from the shoulder
    M.box(n, bkD, sx * 12.4 - 0.45, 12, sz * 5.8 - 0.45, 0.9, 17.4, 0.9).box(n, bkD, sx * 13 - 0.4, 0.6, sz * 6.4 - 0.4, 0.8, 12, 0.8).box(n, red, sx * 13 - 0.5, 0, sz * 6.4 - 0.5, 1, 1, 1.6); }
  ball(M, "body", bk, 0, 22, 0, 8.2);
  const heart = (p, m, x, y, z, s) => M.box(p, m, x - 1.7 * s, y + 0.5 * s, z, 1.6 * s, 1.6 * s, 0.5).box(p, m, x + 0.1 * s, y + 0.5 * s, z, 1.6 * s, 1.6 * s, 0.5).box(p, m, x - 1.7 * s, y - 0.6 * s, z, 3.4 * s, 1.3 * s, 0.5).box(p, m, x - 1 * s, y - 1.6 * s, z, 2 * s, 1.1 * s, 0.5).box(p, m, x - 0.4 * s, y - 2.3 * s, z, 0.8 * s, 0.8 * s, 0.5);
  heart("body", H[0], -3.6, 25.6, 8.3, 1); heart("body", H[1], 2.6, 22.2, 8.3, 1.6); heart("body", H[2], -2.6, 18.8, 8.3, 1.2);
  // (the same marks on its flanks and back, so that it reads as what it is from any side)
  const side = (m, sx, y, z, s) => M.box("body", m, sx * 8.3 - 0.25, y + 0.5 * s, z - 1.7 * s, 0.5, 1.6 * s, 1.6 * s).box("body", m, sx * 8.3 - 0.25, y + 0.5 * s, z + 0.1 * s, 0.5, 1.6 * s, 1.6 * s).box("body", m, sx * 8.3 - 0.25, y - 0.6 * s, z - 1.7 * s, 0.5, 1.3 * s, 3.4 * s).box("body", m, sx * 8.3 - 0.25, y - 1.6 * s, z - 1 * s, 0.5, 1.1 * s, 2 * s).box("body", m, sx * 8.3 - 0.25, y - 2.3 * s, z - 0.4 * s, 0.5, 0.8 * s, 0.8 * s);
  side(H[2], -1, 23.6, 1, 1.4); side(H[0], -1, 19, -3, 0.9); side(H[0], 1, 23, -1, 1.3); side(H[1], 1, 18.6, 2.6, 1); heart("body", H[2], 1.4, 22.6, -8.8, 1.4);
  M.box("top", bkD, -0.4, 29.6, -0.4, 0.8, 4.4, 0.8);
  if (!loose) heart("top", H[1], 0.2, 37, -0.25, 1.5);
  else {   // the mouth: a ragged star of red with pale eyes crowded in it
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, L = i % 2 ? 4.4 : 6.6; M.box("top", i % 3 ? H[1] : hot, Math.cos(a) * L * 0.5 - 1.2, 36.4 + Math.sin(a) * L * 0.42 - 1, -0.5, 2.4, 2, 1, { r: [0, 0, (a * 180) / Math.PI] }).box("top", hot, Math.cos(a) * L - 0.6, 36.4 + Math.sin(a) * L * 0.7 - 0.6, -0.4, 1.2, 1.2, 0.8, { r: [0, 0, 45] });
      M.box("top", i % 3 ? H[1] : hot, -0.5, 36.4 + Math.sin(a) * L * 0.42 - 1, Math.cos(a) * L * 0.5 - 1.2, 1, 2, 2.4, { r: [-(a * 180) / Math.PI, 0, 0] }).box("top", hot, -0.4, 36.4 + Math.sin(a) * L * 0.7 - 0.6, Math.cos(a) * L - 0.6, 0.8, 1.2, 1.2, { r: [45, 0, 0] }); }   /* the star again, crossed: a mouth from every side */
    M.box("top", H[0], -3.6, 34.4, -0.6, 7.2, 4, 1.2); M.box("top", H[0], -0.6, 34.4, -3.6, 1.2, 4, 7.2);
    for (const [x, y] of [[-2.6, 36.6], [-0.6, 35.2], [1.4, 36.8], [2.8, 35.4], [-1.4, 37.6]]) M.box("top", wh, x, y, 0.6, 1.3, 1.1, 0.2).box("top", dk, x + 0.45, y + 0.3, 0.75, 0.45, 0.5, 0.1);
  }
  return M.build();
}
function poseScorched(r, t, ph = "idle", k = 0, loose = false) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, fuse = ph === "fuse" ? k : 0;
  P.legL.rotation.x = Math.sin(t * 7) * 0.5 * walk; P.legR.rotation.x = -Math.sin(t * 7) * 0.5 * walk;
  P.body.position.y = y0(P.body) + Math.abs(Math.sin(t * 7)) * 0.5 * walk; P.body.rotation.z = Math.sin(t * (walk ? 7 : 1.1)) * (walk ? 0.06 : 0.02) + (fuse ? Math.sin(t * 40) * 0.05 * (0.4 + fuse) : 0);
  P.body.rotation.x = ph === "stagger" ? 0.3 : 0; P.head.rotation.x = (loose ? 0.12 : 0.05) + Math.sin(t * 0.8) * 0.04; P.head.rotation.z = Math.sin(t * 0.6) * 0.05;
  const fl = 1 + Math.sin(t * 17) * 0.12 + Math.sin(t * 29) * 0.08 + fuse * 2.2; P.flame.scale.set(1 + fuse * 1.2, fl, 1 + fuse * 1.2);
}
function poseFragment(r, t, ph = "idle", k = 0) {
  const P = r.userData.parts, walk = ph === "move" ? 1 : 0, wind = ph === "windup" ? k : ph === "recover" ? 1 - k : 0, sing = ph === "sing" ? 1 : 0;
  P.body.position.y = y0(P.body) + Math.sin(t * (walk ? 6 : 1.3)) * (walk ? 0.6 : 0.3) - wind * 1.2; P.body.rotation.z = ph === "stagger" ? Math.sin(t * 14) * 0.15 : Math.sin(t * 0.9) * 0.02 + sing * Math.sin(t * 5) * 0.08;
  P.body.rotation.x = wind * -0.25 + (ph === "recover" ? 0.3 * (1 - k) : 0);
  ["l0", "l1", "l2", "l3"].forEach((n, i) => { const front = i < 2, sw = Math.sin(t * 6 + (i % 3 ? Math.PI : 0)) * 0.16 * walk; P[n].rotation.x = sw + (front ? -wind * 0.9 + (ph === "recover" ? 0.5 * (1 - k) : 0) : 0); P[n].rotation.z = (i % 2 ? -1 : 1) * (Math.sin(t * 1.3 + i) * 0.02 + sing * 0.08 * Math.sin(t * 5 + i)); });
  P.top.rotation.z = Math.sin(t * 1.7) * 0.08 + sing * Math.sin(t * 9) * 0.12; P.top.scale.setScalar(1 + Math.max(0, Math.sin(t * 5.2)) ** 4 * 0.08 + sing * (0.25 + 0.15 * Math.sin(t * 12)));
}
/** escaped abnormalities walking the facility: { make, pose(root, t, phase, k, breacher), h (height: where its bar sits) } — none: the murderer's */
export const BREACH3D = {
  scorched_girl: { make: () => scorchedGirl(true), pose: (r, t, ph, k) => poseScorched(r, t, ph, k, true), h: 24 },
  schadenfreude: { make: () => schaden(true), pose: poseSchaden, h: 36 }, red_shoes: { make: shoesWearer, pose: poseWearer, h: 31 },
  woodsman: { make: () => woodsman(true), pose: poseWoodsman, h: 43 }, helper: { make: () => helper(true), pose: poseHelper, h: 30 }, rudolta: { make: rudolta, pose: poseRudolta, h: 36 },
  scarecrow: { make: () => scarecrow(true), pose: poseScarecrow, h: 38 }, butterfly: { make: butterflyFuneral, pose: poseButterfly, h: 43 }, porccubus: { make: () => porccubus(true), pose: posePorccubus, h: 36 },
  punishing_bird: { make: birdLoose, pose: poseBird, h: 26, fly: true }, ppodae: { make: () => ppodae(true), pose: posePpodae, h: 40 },
  void_dream: { make: voidDream, pose: poseDream, h: 40 }, meat_lantern: { make: () => lantern(true), pose: poseLantern, h: 16 },
  universe_fragment: { make: () => fragment(true), pose: poseFragment, h: 41 },
};
const y0 = (o) => (o.userData.y0 ??= o.position.y);
const sway = (o, t, a = 0.04, sp = 0.9) => { o.rotation.z = Math.sin(t * sp) * a; o.rotation.x = Math.cos(t * sp * 0.8) * a * 0.7; };
export const ABNO3D = {
  one_sin: { make: oneSin, pose(r, t) { const P = r.userData.parts, f = P.float; f.position.y = 20 + Math.sin(t * 1.2) * 1.2; f.rotation.y = Math.sin(t * 0.5) * 0.12; P.jaw.rotation.x = 0.16 + Math.sin(t * 0.9) * 0.05; P.halo.material.opacity = 0.42 + Math.sin(t * 1.7) * 0.1; } },
  spider_bud: { make: spiderBud, pose(r, t, u) { const P = r.userData.parts; sway(P.bud, t, 0.035); for (let i = 0; i < 5; i++) { const c = P[`c${i}`]; c.visible = i < (u?.cocoons ?? 0); sway(c, t + i + 1, 0.06 + i * 0.006, 1.1 + i * 0.12); } } },   // one cocoon per worker taken
  murderer: { make: () => murdererModel(true), pose(r, t) { poseMurderer(r, t, "idle"); const P = r.userData.parts; P.head.rotation.x += 0.5; P.torso.rotation.x += 0.18; } },
  armor: { make: armor, pose(r, t) { const P = r.userData.parts; P.torso.rotation.x = 0.05 + Math.sin(t * 0.8) * 0.012; P.head.rotation.x = 0.16 + Math.sin(t * 0.6) * 0.03; } },
  mhz176: { make: mhz, pose(r, t) { const P = r.userData.parts, k = Math.floor(t * 20); for (let i = 0; i < 3; i++) { const h = Math.sin((k + i * 31) * 12.9898) * 43758.5453, a = h - Math.floor(h), m = P[`p${i}`]; m.material.map.offset.set(a, (a * 7.31) % 1); if (i) { m.position.x = (a - 0.5) * 2.4; m.scale.x = a > 0.85 ? 1.15 : 1; } } } },
  fairy_festival: { make: fairy, pose(r, t) { const P = r.userData.parts, f = Math.sin(t * 14) * 0.38; P.body.position.y = 20 + Math.sin(t * 1.8) * 1.3; P.body.rotation.x = 0.12; P.wingL.rotation.y = 0.2 + f; P.wingR.rotation.y = -0.2 - f; P.orbit.rotation.y = t * 0.7; P.orbit.position.y = 20 + Math.sin(t * 1.1) * 0.8; } },
  wellcheers: { make: wellcheers, pose(r, t) { const P = r.userData.parts; P.shL.rotation.y = 0.5; P.shR.rotation.y = -0.5; P.shL.position.y = Math.abs(Math.sin(t * 2.2)) * 0.4; P.shR.position.y = Math.abs(Math.sin(t * 2.2 + 1.4)) * 0.4; P.shLH.rotation.x = 0.3 + Math.sin(t * 1.4) * 0.08; P.shRH.rotation.x = 0.3 + Math.sin(t * 1.4 + 2) * 0.08; } },
  old_faith: { make: oldFaith, pose(r, t) { const P = r.userData.parts; sway(P.rig, t, 0.012, 0.7); P.orb.scale.setScalar(1 + Math.sin(t * 1.6) * 0.03); } },
  old_lady: { make: oldLady, pose(r, t, u) { const P = r.userData.parts; P.rock.rotation.x = Math.sin(t * 1.1) * 0.07; P.head.rotation.x = 0.12 + Math.sin(t * 0.7) * 0.04; P.sol.visible = !!u?.vis?.sol; P.sol.rotation.y = t * 0.15; } },
  beauty_beast: { make: beast, pose(r, t, u) { const P = r.userData.parts, w = !!u?.vis?.weak; P.body.rotation.y = 0.95; P.head.rotation.x = (w ? 0.5 : 0.18) + Math.sin(t * 0.9) * 0.04; P.body.position.y = y0(P.body) + (w ? -1.6 : 0) + Math.sin(t * 1.6) * 0.25; P.wound.visible = w; } },
  wall_lady: { make: wallLady, pose(r, t, u) { const P = r.userData.parts; P.head.rotation.x = Math.sin(t * 0.5) * 0.03; const sc = u?.vis?.scream; P.torso.rotation.x = Math.sin(t * 0.8) * 0.015; } },
  cherry_grave: { make: cherryGrave, pose(r, t, u, s) { const P = r.userData.parts, st = !u ? 2 : u.vis?.full || u.vis?.cap ? 3 : Math.max(0, Math.min(3, (u.data?.qliphoth_max ?? 3) - (u.qli ?? 3)));   /* (no unit: the picture for the UI) */
    P.s1.visible = st >= 1; P.s2.visible = st >= 2; P.s3.visible = st >= 3; P.fall.visible = st >= 2;
    const b = u?.vis?.burstAt && s ? Math.max(0, 1 - (s.time.now - u.vis.burstAt) / 2500) : 0;
    P.tree.rotation.z = Math.sin(t * 0.5) * 0.012; P.s3.scale.setScalar(1 + Math.sin(t * 0.9) * 0.012 + b * 0.25); P.s2.scale.setScalar(1 + b * 0.2);
    P.fall.position.y = 8 - ((t * (3 + b * 14)) % 8); P.fall.rotation.y = t * 0.25; } },
  scorched_girl: { make: () => scorchedGirl(false), pose(r, t) { poseScorched(r, t, "idle", 0, false); } },
  universe_fragment: { make: () => fragment(false), pose(r, t) { poseFragment(r, t, "idle", 0); } },
  bracelet: { make: bracelet, pose(r, t, u) { const it = r.userData.parts.item; it.visible = !u?.vis?.out; it.position.y = y0(it) + Math.sin(t * 1.2) * 0.6; it.rotation.y = 0.6 + t * 0.5; } },
  adjust: { make: adjust, pose(r, t, u) { const it = r.userData.parts.item; it.visible = !u?.vis?.out; it.position.y = y0(it) + Math.sin(t * 1.1) * 0.6; it.rotation.y = Math.sin(t * 0.6) * 0.5; } },
  prophecy: { make: prophecy, pose(r, t) { const b = r.userData.parts.book; b.position.y = y0(b) + Math.sin(t * 1.4) * 0.15; b.rotation.z = Math.sin(t * 0.7) * 0.015; } },
  theresia: { make: theresia, pose(r, t, u) { const P = r.userData.parts, on = !!u?.vis?.play; P.dancer.userData.a = (P.dancer.userData.a || 0) + (on ? 0.045 : 0); P.dancer.rotation.y = P.dancer.userData.a; P.key.rotation.x = on ? t * 3 : 0; } },
  punishing_bird: { make: birdUnit, pose(r, t) { poseBird(r, t, "idle", 0, null); } },
  ppodae: { make: () => ppodae(false), pose(r, t) { posePpodae(r, t, "idle", 0, null); } },
  void_dream: { make: voidDream, pose(r, t) { poseDream(r, t, "idle", 0, null); } },
  meat_lantern: { make: () => lantern(false), pose(r, t) { poseLantern(r, t, "idle", 0, null); } },
  woodsman: { make: () => woodsman(false), pose(r, t, u) { poseWoodsman(r, t, "idle", 0, null); r.userData.parts.armR.rotation.x = u?.vis?.ready ? -1.9 : 0; } },
  helper: { make: () => helper(false), pose(r, t) { poseHelper(r, t, "idle", 0, null); } }, rudolta: { make: rudolta, pose(r, t) { poseRudolta(r, t, "idle", 0, null); } },
  scarecrow: { make: () => scarecrow(false), pose(r, t) { poseScarecrow(r, t, "idle", 0, null); } }, butterfly: { make: butterflyFuneral, pose(r, t) { poseButterfly(r, t, "idle", 0, null); } },
  porccubus: { make: () => porccubus(false), pose(r, t) { posePorccubus(r, t, "idle", 0, null); } },
  schadenfreude: { make: () => schaden(false), pose(r, t, u) { poseSchaden(r, t, "idle", 0, null, u); } },
  red_shoes: { make: redShoes, pose(r, t, u) { const s = r.userData.parts.shoes; s.rotation.y = Math.sin(t * 0.7) * 0.15; s.position.y = y0(s) + (u && u.qli === 0 ? Math.abs(Math.sin(t * 6)) * 1.2 : 0); } },
  shy_look: { make: shyLook, pose(r, t, u) { const P = r.userData.parts, f = u?.vis?.face ?? 2; for (let i = 0; i < 5; i++) P[`g${i}`].visible = i === f;
    const h = P.hider; h.userData.x = (h.userData.x ?? SHY_X[f]) + (SHY_X[f] - (h.userData.x ?? SHY_X[f])) * 0.12; h.position.x = h.userData.x; h.rotation.z = Math.sin(t * 1.3) * 0.03; P.sheet.rotation.x = Math.sin(t * 0.9) * 0.02; } },
  bloodbath: { make: bloodbath, pose(r, t, u) { const P = r.userData.parts, n = u?.vis?.hands || 0; P.blood.position.y = y0(P.blood) + Math.sin(t * 1.3) * 0.15; P.arm.rotation.z = Math.sin(t * 0.9) * 0.05; for (let i = 0; i < 3; i++) { const h = P[`h${i}`]; h.visible = i < n; h.position.y = y0(h) + Math.sin(t * 1.5 + i * 2) * 0.5; h.rotation.z = Math.sin(t * 1.1 + i) * 0.12; } } },
  heart: { make: heart, pose(r, t, u, s) { const h = r.userData.parts.heart; h.position.y = 20 + Math.sin(t * 1.3) * 0.5; const b = Math.max(0, Math.sin(t * 5.2)) ** 6 + 0.5 * Math.max(0, Math.sin(t * 5.2 - 0.9)) ** 6; h.scale.setScalar(1 + b * 0.09); h.visible = !s?.heartHeld; } },
};
