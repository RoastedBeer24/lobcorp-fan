// How the crew and the things down here move: which Blockbench moves play, how strongly, and the few turns that depend on
// the moment (where someone looks, a reel that spins). The shapes and the moves themselves are in models/*.bbmodel.
import * as THREE from "three";
import { Actor } from "./bb.js";
import { label } from "./tex.js";
const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k, near = (K, n, v, dt, s = 10) => (K[n] = lerp(K[n] ?? v, v, Math.min(1, dt * s)));

export function agent(p) {
  const A = new Actor("agent", { tint: p.color }), tg = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(p.name, { w: 256, h: 64, fg: p.color, font: 40 }), transparent: true, depthWrite: false, fog: false })); tg.position.y = 2.02; tg.scale.set(0.62, 0.155, 1); A.root.add(tg); A.tag = tg; A.k = {}; A.ph = p.n * 0.2; return A;
}
export function poseAgent(A, p, t, dt, a) {   // a: { sp: ground speed, dir: forward 1 / back −1, lie: heading to lie along }
  const K = A.k, P = A.P, e = (n, v, s) => near(K, n, v, dt, s), down = p.state === "down" || p.state === "dead"; if (down && !K.fell) K.fell = t; if (!down) K.fell = 0;
  const mv = e("mv", Math.min(1, a.sp / 1.2), 10), run = e("run", p.running ? 1 : 0, 7), cr = e("cr", p.crouch ? 1 : 0, 9), dn = e("dn", down ? 1 : 0, 30), id = t + p.n * 0.7; A.ph += (dt * a.sp * (a.dir < 0 ? -1 : 1)) / lerp(lerp(1.55, 2.5, run), 1.1, cr);
  const f = down ? t - K.fell : 0, base = [["idle", id, (1 - mv) * (1 - cr) * (1 - dn)], ["walk", A.ph, mv * (1 - run) * (1 - cr) * (1 - dn)], ["run", A.ph, mv * run * (1 - cr) * (1 - dn)], ["crouch", id, cr * (1 - mv) * (1 - dn)], ["sneak", A.ph, cr * mv * (1 - dn)], [f < 0.7 ? "fall" : p.state === "dead" ? "dead" : "downed", f < 0.7 ? f : id, dn]];
  const gun = p.weapon === "gun" && !down, use = e("use", p.useT > 0.05 ? 1 : 0, 12), over = [["aim", 0, e("aim", gun ? 1 : 0, 12)], ["reload", 1.7 - p.reload, e("rl", gun && p.reload > 0 ? 1 : 0, 14)], ["use", t, use * (1 - dn)]]; if (p.swing > 0 && !gun) over.push(["swing", 0.72 - p.swing, 1]); A.pose(base, over);
  if (!down) { P.head.rotation.x += p.pitch * 0.7; if (gun && !p.reload) { P.armL.rotation.x += p.pitch; P.armR.rotation.x += p.pitch; } } P.bar.visible = !gun; P.gun.visible = gun; for (let i = 0; i < 4; i++) P["load" + i].visible = i < p.inv.length;
  A.root.position.set(p.x, 0, p.z); A.root.rotation.y = down ? a.lie : p.yaw;
}
export function mannequin(i) { const A = new Actor("mannequin"); A.i = i % 8; A.k = {}; A.ph = i * 0.13; A.look = 0; return A; }
export function poseMannequin(A, f, t, dt) {
  const w = near(A.k, "w", f.walk ? 1 : 0, dt, 9); if (f.walk) A.ph += dt; const over = []; if (f.grab && t - f.grab < 0.5) over.push(["grab", t - f.grab, 1]); A.pose([["pose" + A.i, 0, 1 - w], ["walk", A.ph, w]], over); if (f.hitT && t - f.hitT < 0.35) { const k = Math.sin(((t - f.hitT) / 0.35) * PI); A.P.torso.rotation.x += 0.4 * k; A.P.head.rotation.z += 0.35 * k; } A.P.head.rotation.y += A.look; A.root.position.set(f.x, 0, f.z); A.root.rotation.y = f.yaw;
}
export function rewinder() { const A = new Actor("rewinder"); A.k = {}; A.ph = 0; A.spin = 0; return A; }
export function poseRewinder(A, e, t, dt) {
  const K = A.k, w = near(K, "w", e.walk ? 1 : 0, dt, 7), pl = near(K, "pl", e.state === "play" ? 1 : 0, dt, 8), dead = e.state === "dead"; if (dead && !K.died) K.died = t; A.ph += (dt * (e.walk || 0)) / 2.1; const over = []; if (e.wind > 0) over.push(["windup", 0.5 - e.wind, 1]); else if (A.lash && t - A.lash < 0.45) over.push(["lash", t - A.lash, 1]);
  if (dead) A.pose([["dead", t - K.died, 1]]); else A.pose([["idle", t, (1 - w) * (1 - pl)], ["walk", A.ph, w], ["play", t, pl * (1 - w)]], over); A.spin += dt * (dead ? 0 : e.state === "play" ? 9 : 0.8 + w * 2.4); A.P.reelL.rotation.z -= A.spin; A.P.reelR.rotation.z -= A.spin * 1.25; A.root.position.set(e.x, 0, e.z); A.root.rotation.y = e.yaw;
}
export function hands(color) { const A = new Actor("hands", { tint: color, shadow: false }); A.k = {}; return A; }
export function poseHands(A, p, t, dt, { bob, sway, kick }) {   // sway: how far the view has just turned; kick: seconds since the last shot
  const K = A.k, gun = p.weapon === "gun", ba = Math.min(1, (p.moved || 0) / 3), busy = near(K, "b", p.use?.hold ? 1 : 0, dt, 12), run = near(K, "r", p.running ? 1 : 0, dt, 9); if (K.wp !== p.weapon) { K.wp = p.weapon; K.draw = 1; } K.draw = Math.max(0, (K.draw || 0) - dt * 3.4); const W = gun ? "gun" : "bar", over = [["busy", 0, busy]]; if (!gun && p.swing > 0) over.push(["bar_swing", 0.72 - p.swing, 1]); if (gun && p.reload > 0) over.push(["gun_reload", 1.7 - p.reload, 1]); else if (gun && kick < 0.2) over.push(["gun_fire", kick, 1]);
  A.pose([[W + "_hold", t, 1 - run], [W + "_run", t, run]], over); const d = K.draw * K.draw; A.P.bar.visible = !gun; A.P.gun.visible = gun; A.P.L.visible = gun; A.root.position.set(Math.sin(bob) * 0.012 * ba - sway.x, -Math.abs(Math.cos(bob)) * 0.014 * ba - sway.y - d * 0.45, 0); A.root.rotation.set(d * -0.5, -sway.x * 1.5, Math.sin(bob) * 0.012 * ba * (1 + run));
}
