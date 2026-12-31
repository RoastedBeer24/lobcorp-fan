// The crew and the things down here. Every model faces −z; units are metres.
import * as THREE from "three";
import { Model, Batch } from "./batch.js";
import { M, mat, moving, label } from "./tex.js";
const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k;

function barShape(b, m, x, y, z) { b.rod(m.red, [x, y - 0.16, z], [x, y + 0.5, z], 0.017, { n: 6 }).rod(m.red, [x, y + 0.5, z], [x, y + 0.58, z - 0.07], 0.017, { r2: 0.012, n: 6 }).rod(m.steel, [x, y + 0.57, z - 0.06], [x, y + 0.56, z - 0.13], 0.013, { r2: 0.006, n: 5 }).rod(m.red, [x, y - 0.16, z], [x, y - 0.2, z - 0.035], 0.016, { r2: 0.007, n: 5 }).rod(m.rubber, [x, y - 0.09, z], [x, y + 0.09, z], 0.022, { n: 7 }); }
function gunShape(b, m, x, y, z) { b.box(m.dark, x, y + 0.035, z - 0.07, 0.032, 0.042, 0.2, { b: 0.005 }).box(m.steel, x, y + 0.012, z - 0.06, 0.028, 0.022, 0.17).box(m.rubber, x, y - 0.1, z + 0.012, 0.03, 0.115, 0.05, { r: [-12, 0, 0] }).box(m.dark, x, y - 0.018, z - 0.05, 0.012, 0.006, 0.06).box(m.dark, x, y - 0.018, z - 0.08, 0.012, 0.03, 0.006).box(m.gG, x, y + 0.078, z + 0.022, 0.006, 0.006, 0.006).box(m.gG, x, y + 0.078, z - 0.16, 0.006, 0.006, 0.006); }

export function agent(color, n) {
  const X = M(), A = mat("agent" + n, { color, pat: "cloth", amt: 0.05, rough: 0.7 }), AG = mat("agentg" + n, { color, glow: 1.2 }), su = mat("suit", { color: "#3d434b", pat: "cloth", amt: 0.07, rough: 0.9 }), su2 = mat("suit2", { color: "#2a2e34", pat: "cloth", amt: 0.07, rough: 0.9 }), D = new Model();
  const hip = D.part("hip", [0, 0.94, 0]), tor = D.part("torso", [0, 1.0, 0], "hip"), hd = D.part("head", [0, 1.5, 0], "torso");
  hip.lathe(su2, 0, 0.84, 0, [[0, 0.13], [0.06, 0.17], [0.16, 0.165]], { sz: 0.72 }).box(X.rubber, 0, 0.965, 0, 0.35, 0.05, 0.255).box(X.dark, 0.13, 0.9, -0.12, 0.09, 0.12, 0.05).box(X.dark, -0.15, 0.88, 0.07, 0.06, 0.14, 0.1);
  tor.lathe(su, 0, 1.0, 0, [[0, 0.16], [0.14, 0.175], [0.34, 0.205], [0.44, 0.19], [0.5, 0.09]], { sz: 0.66, n: 12 }).box(A, 0, 1.12, -0.015, 0.33, 0.29, 0.27, { b: 0.03 }).box(X.dark, 0, 1.18, -0.155, 0.2, 0.12, 0.03).box(AG, 0, 1.315, -0.153, 0.12, 0.022, 0.008).box(X.dark, 0, 1.08, 0.2, 0.32, 0.38, 0.15, { b: 0.03 }).box(A, 0, 1.24, 0.282, 0.2, 0.1, 0.012).cyl(X.steel, 0.13, 1.1, 0.29, 0.035, 0.22, { n: 8 });
  for (const s of [-1, 1]) tor.box(X.rubber, s * 0.1, 1.38, -0.02, 0.045, 0.09, 0.28);
  hd.lathe(su2, 0, 1.47, 0, [[0, 0.065], [0.09, 0.065]], { n: 8 }).lathe(X.cream, 0, 1.55, 0.005, [[0, 0.1], [0.05, 0.128], [0.14, 0.137], [0.2, 0.118], [0.245, 0.06], [0.255, 0.01]], { n: 12, sz: 1.08 }).box(X.glass, 0, 1.6, -0.112, 0.19, 0.085, 0.06, { b: 0.012 }).box(AG, 0, 1.69, -0.139, 0.1, 0.012, 0.01).box(X.dark, 0, 1.535, -0.12, 0.1, 0.065, 0.07).cyl(X.dark, 0.065, 1.53, -0.13, 0.03, 0.06, { n: 8 }).cyl(X.dark, -0.065, 1.53, -0.13, 0.03, 0.06, { n: 8 }).box(X.dark, 0.14, 1.65, -0.05, 0.035, 0.05, 0.1).box(X.gW, 0.14, 1.662, -0.103, 0.024, 0.026, 0.006).box(A, 0, 1.79, 0.02, 0.05, 0.022, 0.2);
  for (const [side, s] of [["L", -1], ["R", 1]]) {
    const u = D.part("arm" + side, [s * 0.215, 1.42, 0], "torso"), f = D.part("fore" + side, [s * 0.235, 1.15, 0], "arm" + side), t = D.part("leg" + side, [s * 0.09, 0.9, 0], "hip"), sh = D.part("shin" + side, [s * 0.095, 0.5, 0], "leg" + side);
    u.lathe(su, s * 0.225, 1.14, 0, [[0, 0.05], [0.2, 0.06], [0.29, 0.066], [0.33, 0.035]], { n: 8 }).box(A, s * 0.245, 1.32, 0, 0.09, 0.09, 0.125, { b: 0.02 }); f.lathe(su, s * 0.235, 0.92, 0, [[0, 0.042], [0.2, 0.052], [0.25, 0.045]], { n: 8 }).box(X.rubber, s * 0.235, 0.82, -0.005, 0.07, 0.11, 0.085, { b: 0.012 }).box(X.dark, s * 0.235, 0.94, 0, 0.09, 0.035, 0.1);
    t.lathe(su2, s * 0.093, 0.48, 0, [[0, 0.062], [0.2, 0.078], [0.42, 0.086]], { n: 8 }).box(X.dark, s * 0.095, 0.47, -0.055, 0.1, 0.12, 0.05, { b: 0.012 }); sh.lathe(su2, s * 0.095, 0.2, 0, [[0, 0.055], [0.2, 0.066], [0.3, 0.06]], { n: 8 }).box(X.rubber, s * 0.095, 0.03, -0.035, 0.105, 0.09, 0.27, { b: 0.02 }).box(X.rubber, s * 0.095, 0.1, 0.01, 0.12, 0.13, 0.14).box(X.dark, s * 0.095, 0, -0.035, 0.115, 0.03, 0.285);
  }
  barShape(D.part("bar", [0.235, 0.87, -0.02], "foreR"), X, 0.235, 0.87, -0.02); gunShape(D.part("gun", [0.235, 0.87, -0.02], "foreR"), X, 0.235, 0.86, -0.05);
  for (let i = 0; i < 4; i++) D.part("load" + i, [0, 1.46, 0.2], "torso").box(i & 1 ? X.card : X.steel, 0, 1.465 + i * 0.105, 0.2, 0.28 - i * 0.02, 0.1, 0.15, { b: 0.008 });
  const mv = moving(), r = D.build({ mats: mv }), P = r.userData.P; r.userData.mv = mv; P.bar.rotation.x = -PI / 2 + 0.25; P.gun.rotation.x = -PI / 2;
  const tg = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(" ", { w: 8, h: 8 }), transparent: true, depthWrite: false, fog: false })); tg.position.y = 2.02; tg.scale.set(0.62, 0.155, 1); r.add(tg); r.userData.tag = tg; r.userData.walk = 0; r.userData.k = {}; return r;
}
export function poseAgent(r, p, t, dt, a) {   // a: { sp: speed along the ground, dir: moving forward (1) or back (−1), lie: heading to lie along }
  const U = r.userData, P = U.P, K = U.k, e = (n, v, s = 10) => (K[n] = lerp(K[n] ?? v, v, Math.min(1, dt * s))), down = p.state === "down" || p.state === "dead", mv = e("mv", Math.min(1, a.sp / 2.4), 9), run = e("run", p.running ? 1 : 0, 6), cr = e("cr", p.crouch ? 1 : 0, 8), dn = e("dn", down ? 1 : 0, 5);
  U.walk += dt * a.sp * (3.6 - run * 0.9) * (a.dir < 0 ? -1 : 1); const s = Math.sin(U.walk), c = Math.cos(U.walk), am = mv * (0.5 + run * 0.35) * (1 - dn);
  const bend = cr * 0.95; P.hip.position.y = P.hip.userData.y0 - cr * 0.34 - Math.abs(c) * 0.03 * mv; P.torso.rotation.x = -cr * 0.45 - run * 0.2 * mv; P.torso.rotation.y = s * 0.1 * mv; P.hip.rotation.z = s * 0.03 * mv;
  P.legL.rotation.x = s * am + bend; P.legR.rotation.x = -s * am + bend; P.shinL.rotation.x = -bend * 1.75 - Math.max(0, -c) * am * 1.2; P.shinR.rotation.x = -bend * 1.75 - Math.max(0, c) * am * 1.2;
  P.head.rotation.x = p.pitch * 0.7 * (1 - dn) + cr * 0.4; P.head.rotation.y = Math.sin(t * 0.7 + p.n * 2) * 0.08 * (1 - mv);
  const gun = p.weapon === "gun", sw = p.swing > 0 ? 1 - p.swing / 0.72 : -1; P.bar.visible = !gun; P.gun.visible = gun;
  let rx = -s * am * 0.6 + 0.35, fx = 0.75, rz = 0.06, lx = s * am * 0.8 + 0.12, lf = 0.35, lz = -0.06;   // arm swing; + is forward
  if (gun) { rx = 1.35 + p.pitch; fx = 0.12; rz = -0.16; lx = 1.25 + p.pitch; lf = 0.45; lz = 0.42; if (p.reload > 0) { lx = 0.7; lf = 1.4; } }
  if (sw >= 0) { rx = sw < 0.3 ? lerp(0.6, 2.9, sw / 0.3) : sw < 0.48 ? lerp(2.9, 0.75, (sw - 0.3) / 0.18) : lerp(0.75, 0.4, (sw - 0.48) / 0.52); fx = sw < 0.3 ? 0.9 : 0.25; }
  if (p.useT > 0.05 || p.reviving) { rx = 0.9; fx = 0.5; lx = 0.9; lf = 0.5; }
  P.armR.rotation.x = e("rx", rx, sw >= 0 ? 40 : 14); P.foreR.rotation.x = e("fx", fx, sw >= 0 ? 40 : 14); P.armR.rotation.z = e("rz", rz); P.armL.rotation.x = e("lx", lx, 14); P.foreL.rotation.x = e("lf", lf, 14); P.armL.rotation.z = e("lz", lz);
  for (let i = 0; i < 4; i++) P["load" + i].visible = i < p.inv.length;
  r.rotation.set(0, lerp(p.yaw, down ? a.lie : p.yaw, dn), 0, "YXZ"); r.rotation.x = -dn * PI / 2 * 0.98; r.position.set(p.x, 0, p.z); if (dn > 0.01) { const f = [Math.sin(a.lie), Math.cos(a.lie)]; r.position.x += f[0] * 0.88 * dn; r.position.z += f[1] * 0.88 * dn; r.position.y = 0.2 * dn; for (const q of ["armL", "armR"]) P[q].rotation.x *= 1 - dn * 0.8; P.armL.rotation.z -= 0.5 * dn; P.armR.rotation.z += 0.5 * dn; if (p.state === "down") P.head.rotation.x = Math.sin(t * 2.2) * 0.12; }
}

// 마네킹: a shop figure of cracked plaster, jointed with dark balls, no face at all
export function mannequin(i) {
  const X = M(), D = new Model(), pl = X.plaster, j = X.dark, hip = D.part("hip", [0, 0.95, 0]), tor = D.part("torso", [0, 1.02, 0], "hip"), hd = D.part("head", [0, 1.52, 0], "torso");
  hip.lathe(pl, 0, 0.84, 0, [[0, 0.08], [0.05, 0.14], [0.13, 0.145], [0.19, 0.11]], { sz: 0.7, n: 12 }); tor.lathe(pl, 0, 1.03, 0, [[0, 0.1], [0.08, 0.108], [0.24, 0.155], [0.36, 0.165], [0.42, 0.12], [0.46, 0.05]], { sz: 0.62, n: 12 }).lathe(j, 0, 1.0, 0, [[0, 0.07], [0.05, 0.07]], { n: 10 });
  hd.lathe(pl, 0, 1.47, 0, [[0, 0.045], [0.07, 0.042]], { n: 8 }).lathe(pl, 0, 1.54, -0.01, [[0, 0.04], [0.04, 0.078], [0.12, 0.096], [0.19, 0.088], [0.24, 0.05], [0.255, 0.01]], { n: 12, sz: 1.18 }).box(j, 0, 1.53, 0.09, 0.02, 0.05, 0.02);
  for (const [side, s] of [["L", -1], ["R", 1]]) {
    const u = D.part("arm" + side, [s * 0.185, 1.42, 0], "torso"), f = D.part("fore" + side, [s * 0.195, 1.13, 0], "arm" + side), t = D.part("leg" + side, [s * 0.075, 0.88, 0], "hip"), sh = D.part("shin" + side, [s * 0.075, 0.48, 0], "leg" + side);
    u.lathe(j, s * 0.185, 1.385, 0, [[0, 0.03], [0.035, 0.045], [0.07, 0.03]], { n: 8 }).lathe(pl, s * 0.19, 1.15, 0, [[0, 0.03], [0.12, 0.04], [0.25, 0.042]], { n: 8 }); f.lathe(j, s * 0.195, 1.11, 0, [[0, 0.025], [0.02, 0.034], [0.045, 0.025]], { n: 8 }).lathe(pl, s * 0.195, 0.88, 0, [[0, 0.022], [0.15, 0.034], [0.235, 0.03]], { n: 8 }).box(pl, s * 0.195, 0.78, -0.004, 0.03, 0.1, 0.06, { b: 0.008 }).box(pl, s * 0.18, 0.71, -0.012, 0.012, 0.08, 0.012).box(pl, s * 0.196, 0.7, 0.0, 0.012, 0.09, 0.012).box(pl, s * 0.2, 0.71, 0.014, 0.012, 0.08, 0.012);
    t.lathe(pl, s * 0.075, 0.5, 0, [[0, 0.045], [0.2, 0.066], [0.36, 0.074]], { n: 10 }); sh.lathe(j, s * 0.075, 0.46, 0, [[0, 0.036], [0.025, 0.046], [0.05, 0.036]], { n: 8 }).lathe(pl, s * 0.075, 0.08, 0, [[0, 0.028], [0.22, 0.054], [0.38, 0.042]], { n: 10 }).box(pl, s * 0.075, 0, -0.045, 0.068, 0.08, 0.21, { b: 0.02 });
  }
  const mv = moving(), r = D.build({ mats: mv }); r.userData.mv = mv; r.userData.pose = [[0.1, 0.15, -0.1, 0.1], [0.5, 1.3, 0.05, 0.2], [0.05, 0.1, 0.9, 1.1], [1.1, 0.7, 0.1, 0.2], [0.2, 1.9, 0.2, 1.8], [0, 0, 1.5, 0.3], [0.3, 0.5, 0.3, 0.5], [0.15, 0.2, 0.1, 1.6]][i % 8]; r.userData.walk = i; return r;
}
export function poseMannequin(r, f, t, dt, look) {
  const U = r.userData, P = U.P, w = (U.w = lerp(U.w || 0, f.walk ? 1 : 0, Math.min(1, dt * 7))); if (f.walk) U.walk += dt * 6.6; const s = Math.sin(U.walk), q = Math.round(s * 5) / 5;   // (it moves in small ticks, like something wound up)
  P.legL.rotation.x = q * 0.42 * w; P.legR.rotation.x = -q * 0.42 * w; P.shinL.rotation.x = -Math.max(0, -q) * 0.3 * w; P.shinR.rotation.x = -Math.max(0, q) * 0.3 * w; const g = f.grab && t - f.grab < 0.5 ? Math.sin(((t - f.grab) / 0.5) * PI) : 0, A = U.pose;
  P.armL.rotation.x = lerp(A[0], 1.25, Math.max(w * 0.75, g)) + g * 0.4; P.foreL.rotation.x = lerp(A[1], 0.25, w); P.armR.rotation.x = lerp(A[2], 1.35, Math.max(w * 0.75, g)) + g * 0.4; P.foreR.rotation.x = lerp(A[3], 0.2, w); P.armL.rotation.z = -0.07; P.armR.rotation.z = 0.07; P.head.rotation.y = look; P.torso.rotation.z = w * s * 0.05; const h = f.hitT && t - f.hitT < 0.3 ? 1 - (t - f.hitT) / 0.3 : 0; P.torso.rotation.x = h * 0.4; r.position.set(f.x, 0, f.z); r.rotation.y = f.yaw;
}

// 되감는 것: very tall and thin; a tape deck for a chest, a horn where the head should be, arms and skirts of brown tape
export function rewinder() {
  const X = M(), D = new Model(), T = X.tapeb, hip = D.part("hip", [0, 1.12, 0]), tor = D.part("torso", [0, 1.2, 0], "hip"), hd = D.part("horn", [0, 1.98, 0], "torso");
  hip.lathe(X.dark, 0, 1.04, 0, [[0, 0.09], [0.08, 0.13], [0.16, 0.1]], { sz: 0.7 }); tor.box(X.dark, 0, 1.24, 0, 0.62, 0.62, 0.24, { b: 0.03 }).box(X.steel, 0, 1.28, -0.125, 0.56, 0.54, 0.012).cyl(X.dark, 0, 1.86, 0, 0.045, 0.12).box(X.dark, 0, 1.31, -0.135, 0.2, 0.09, 0.03).box(X.gR, 0.2, 1.34, -0.135, 0.03, 0.03, 0.01); for (const s of [-1, 1]) tor.box(T, s * 0.08, 1.4, -0.14, 0.012, 0.16, 0.004, { r: [0, 0, s * 26] });
  hd.lathe(X.rust, 0, 1.98, -0.02, [[-0.06, 0.05], [0.05, 0.055], [0.14, 0.1], [0.22, 0.19], [0.27, 0.27], [0.28, 0.275]], { n: 14, r: [-90, 0, 0], p: [0, 1.98, -0.02], ends: false }).lathe(X.dark, 0, 1.98, -0.02, [[0.04, 0.05], [0.14, 0.095], [0.22, 0.183], [0.268, 0.262]].reverse().map(([h, r]) => [h, r]), { n: 14, r: [-90, 0, 0], p: [0, 1.98, -0.02], ends: false }).cyl(X.dark, 0, 1.92, 0.02, 0.07, 0.12);
  for (const [n, s] of [["reelL", -1], ["reelR", 1]]) { const q = D.part(n, [s * 0.145, 1.64, -0.145], "torso"); q.cyl(T, s * 0.145, 1.64, -0.145, s < 0 ? 0.1 : 0.075, 0.018, { n: 16, r: [90, 0, 0], p: [s * 0.145, 1.64, -0.145] }); for (let i = 0; i < 3; i++) q.box(X.cream, s * 0.145, 1.64 - 0.012, -0.162, 0.25, 0.024, 0.006, { r: [0, 0, i * 60], p: [s * 0.145, 1.64, -0.162] }); q.cyl(X.dark, s * 0.145, 1.64, -0.166, 0.025, 0.014, { n: 8, r: [90, 0, 0], p: [s * 0.145, 1.64, -0.166] }); }
  for (const [side, s] of [["L", -1], ["R", 1]]) {
    const u = D.part("arm" + side, [s * 0.35, 1.78, 0], "torso"), f = D.part("fore" + side, [s * 0.38, 1.28, 0], "arm" + side), t = D.part("leg" + side, [s * 0.08, 1.06, 0], "hip"), sh = D.part("shin" + side, [s * 0.09, 0.56, 0], "leg" + side);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; u.rod(T, [s * 0.34 + Math.cos(a) * 0.02, 1.8, Math.sin(a) * 0.025], [s * 0.38 + Math.cos(a + 2) * 0.024, 1.28, Math.sin(a + 2) * 0.024], 0.024, { n: 5 }); f.rod(T, [s * 0.38 + Math.cos(a) * 0.022, 1.28, Math.sin(a) * 0.022], [s * 0.38 + Math.cos(a + 2) * 0.016, 0.74, Math.sin(a + 2) * 0.016], 0.02, { r2: 0.012, n: 5 }); f.rod(T, [s * 0.38 + Math.cos(a) * 0.016, 0.75, Math.sin(a) * 0.016], [s * 0.38 + Math.cos(a) * 0.075, 0.5, Math.sin(a) * 0.075 - 0.03], 0.012, { r2: 0.003, n: 4 }); }
    t.rod(X.steel, [s * 0.08, 1.08, 0], [s * 0.09, 0.56, 0], 0.03, { n: 7 }).rod(T, [s * 0.05, 1.08, 0.02], [s * 0.11, 0.6, 0.02], 0.022, { n: 5 }); sh.cyl(X.dark, s * 0.09, 0.53, 0, 0.045, 0.06).rod(X.steel, [s * 0.09, 0.56, 0], [s * 0.09, 0.04, 0], 0.024, { n: 7 }).box(X.dark, s * 0.09, 0, -0.03, 0.1, 0.05, 0.24, { b: 0.012 });
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.1, L = 0.5 + ((i * 37) % 10) * 0.045; D.part("rib" + i, [x, 1.2, z], "hip").box(T, x, 1.2 - L, z, 0.045, L, 0.006, { r: [0, (-a * 180) / PI + 90, 0] }); }
  const mv = moving(), r = D.build({ mats: mv }); r.userData.mv = mv; r.userData.walk = 0; r.userData.spin = 0; return r;
}
export function poseRewinder(r, e, t, dt) {
  const U = r.userData, P = U.P, dead = (U.dead = lerp(U.dead || 0, e.state === "dead" ? 1 : 0, Math.min(1, dt * 3))), w = (U.w = lerp(U.w || 0, e.walk ? 1 : 0, Math.min(1, dt * 6))); U.walk += dt * (2 + (e.walk || 0) * 2.2) * (e.walk ? 1 : 0); const s = Math.sin(U.walk), c = Math.cos(U.walk), play = e.state === "play", wind = e.wind > 0 ? 1 - e.wind / 0.5 : 0, lash = U.lash && t - U.lash < 0.35 ? 1 - (t - U.lash) / 0.35 : 0;
  U.spin += dt * (play ? 9 : 0.8 + w * 2.4) * (1 - dead); P.reelL.rotation.z = -U.spin; P.reelR.rotation.z = -U.spin * 1.25; P.legL.rotation.x = s * 0.55 * w; P.legR.rotation.x = -s * 0.55 * w; P.shinL.rotation.x = -Math.max(0, -c) * 0.7 * w; P.shinR.rotation.x = -Math.max(0, c) * 0.7 * w; P.torso.rotation.x = -0.1 - w * 0.12 + (play ? Math.sin(t * 22) * 0.012 : 0) + lash * -0.35 + wind * 0.2; P.torso.rotation.z = s * 0.06 * w; P.horn.rotation.y = play ? 0 : Math.sin(t * 0.9) * 0.45; P.horn.rotation.x = play ? 0.25 : 0;
  const up = wind * 2.3 + lash * 1.5; P.armL.rotation.x = -s * 0.3 * w + up; P.armR.rotation.x = s * 0.3 * w + up; P.foreL.rotation.x = 0.15 + wind * 0.5; P.foreR.rotation.x = 0.15 + wind * 0.5; P.armL.rotation.z = -0.1 - wind * 0.3; P.armR.rotation.z = 0.1 + wind * 0.3; for (let i = 0; i < 9; i++) { P["rib" + i].rotation.x = Math.sin(t * 1.6 + i) * 0.07 + w * 0.25; P["rib" + i].rotation.z = Math.cos(t * 1.3 + i * 2) * 0.06; }
  r.position.set(e.x, -dead * 0.72, e.z); r.rotation.y = e.yaw; P.legL.rotation.x += dead * 1.45; P.legR.rotation.x += dead * 1.45; P.torso.rotation.x -= dead * 0.75; P.armL.rotation.x += dead * 0.6; P.armR.rotation.x += dead * 0.6;
}

// what I hold: sleeves, gloves and the tool, drawn over everything so it never sinks into a wall
export function hands(color) {
  const X = M(), A = mat("hand" + color, { color, pat: "cloth", amt: 0.05 }), su = mat("suit"), D = new Model(), R = D.part("R", [0, 0, 0]), L = D.part("L", [0, 0, 0]);
  R.lathe(su, 0, -0.03, 0.05, [[0, 0.036], [0.2, 0.05], [0.42, 0.06]], { n: 10, r: [78, 0, 0], p: [0, -0.03, 0.05] }).lathe(A, 0, -0.03, 0.05, [[0.06, 0.047], [0.1, 0.049]], { n: 10, r: [78, 0, 0], p: [0, -0.03, 0.05] }).box(X.rubber, 0.004, -0.05, 0.0, 0.062, 0.085, 0.075, { b: 0.012 }).box(X.rubber, -0.03, -0.012, -0.03, 0.022, 0.03, 0.06, { r: [0, 18, 0] }); for (let i = 0; i < 4; i++) R.box(X.rubber, 0.002, -0.045 + i * 0.021, -0.046, 0.058, 0.019, 0.032, { b: 0.004 });
  barShape(D.part("bar", [0, 0, -0.03], "R"), X, 0, 0.0, -0.032); gunShape(D.part("gun", [0, 0, -0.03], "R"), X, 0, 0.055, -0.045);
  L.lathe(su, 0, -0.03, 0.05, [[0, 0.036], [0.2, 0.05], [0.42, 0.06]], { n: 10, r: [78, 0, 0], p: [0, -0.03, 0.05] }).box(X.rubber, -0.004, -0.05, 0, 0.062, 0.085, 0.075, { b: 0.012 }).box(X.rubber, 0.03, -0.012, -0.03, 0.022, 0.03, 0.06, { r: [0, -18, 0] }); for (let i = 0; i < 4; i++) L.box(X.rubber, -0.002, -0.045 + i * 0.021, -0.046, 0.058, 0.019, 0.032, { b: 0.004 });
  const mv = moving(), r = D.build({ mats: mv, shadow: false }); r.userData.mv = mv; return r;
}
