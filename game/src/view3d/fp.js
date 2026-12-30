// The first-person body: forearms and hands holding the weapon, and how each move looks from the inside.
// Every attack is a track of key poses in three beats — gather (slow), strike (fast), recover (settling) — the hand
// travels a curve through them, the forearms follow the hands, the weapon's tip draws a ribbon in the weapon's colour,
// and the camera leans with the blow (off: yaw / pitch / roll / drop / fov, added by view.js). A landed hit holds the
// pose for a few frames (screen feel only: the game's timing is untouched). Skills have gestures of their own.
// A swing starts from wherever the hands are (so a combo flows from one follow-through into the next gather) and, after
// its last key, settles back to the ready pose in its own time — the game's swing may be long over by then.
import * as THREE from "three";
import { weaponModel, suitOf, setWeaponStage } from "./kit.js";
import { MOVESETS } from "../game/rules.js";

const PI = Math.PI, IDLE = [[4.8, -6, -9.4], [-0.35, 0.3, -0.25]], GUN = [[3.2, -3.9, -9.6], [0.03, PI, 0]], SCALE = 0.7;
// key: [time 0..1, hand position, weapon rotation (x, y, z), ease into this key]. The weapon points up its own +y:
// rotation x < 0 tips it forward, z > 0 tips it left. Idle is added at both ends. Hands stay 8.5 or more in front of
// the eye (nearer, they swell to fill the screen), and a blade in mid-swing is kept at an angle, never end-on.
const K = (t, p, r, e = "out") => ({ t, p, r, e });
const TRACKS = {
  diagR: [K(0.28, [6.4, -1.2, -9.4], [0.3, 0.2, -0.6]), K(0.47, [2.6, -2.6, -9.6], [-0.85, 0.3, 0.5], "in"), K(0.6, [-2.4, -6.4, -9.4], [-1.3, 0.4, 1.3], "lin")],
  diagL: [K(0.28, [1.4, -1.2, -9.4], [0.3, -0.2, 0.7]), K(0.47, [4.4, -2.6, -9.6], [-0.85, -0.2, -0.6], "in"), K(0.6, [8.6, -6.4, -9.2], [-1.3, -0.2, -1.4], "lin")],
  thrust: [K(0.3, [5.8, -4.6, -8.5], [-1, 0.2, -0.25]), K(0.46, [2.2, -3, -13.5], [-1.2, 0.05, 0.15], "in"), K(0.64, [2.4, -3.1, -12.6], [-1.2, 0.05, 0.15], "lin")],
  overhead: [K(0.32, [4, 0.8, -9], [0.8, 0, -0.1]), K(0.48, [3.2, -1.8, -9.8], [-0.7, 0, -0.05], "in"), K(0.6, [3, -6.8, -9.8], [-1.5, 0, 0], "lin")],
  rise: [K(0.3, [5.6, -8.6, -9], [-1.8, 0.2, -0.3]), K(0.47, [3.8, -3.4, -10], [-0.9, 0.1, 0], "in"), K(0.6, [3, 0.4, -9.2], [0.45, 0, 0.2], "lin")],
  sweepR: [K(0.3, [8, -2.4, -9.4], [-0.4, 0, -1.1]), K(0.46, [2.4, -2.8, -9.8], [-0.9, 0, 0], "in"), K(0.6, [-4.6, -3.6, -9.2], [-0.7, 0, 1.5], "lin")],
  sweepL: [K(0.3, [-3.6, -2.4, -9.4], [-0.4, 0, 1.1]), K(0.46, [2.4, -2.8, -9.8], [-0.9, 0, 0], "in"), K(0.6, [8.6, -3.6, -9.2], [-0.7, 0, -1.5], "lin")],
  spin: [K(0.18, [8, -2.4, -9.4], [-0.4, 0, -1.1]), K(0.3, [2.4, -2.8, -9.8], [-0.9, 0, 0], "in"), K(0.42, [-5.8, -3.6, -9], [-0.7, 0, 1.9], "lin"), K(0.56, [2.4, -2.4, -10], [-0.9, 0, 0], "in"), K(0.7, [10, -3.2, -9], [-0.7, 0, -1.9], "lin")],
  iai: [K(0.16, [-5.2, -7.4, -8.8], [-1, 0.9, 1.6]), K(0.36, [2.6, -2.8, -9.8], [-0.9, 0, 0.3], "in"), K(0.5, [10.6, -1.6, -9], [-0.65, -0.3, -1.9], "lin"), K(0.74, [9.6, -2.6, -9], [-0.65, -0.3, -1.75])],
  flick: [K(0.3, [4.9, -4, -8.8], [0.3, 0.3, -0.3]), K(0.5, [3.6, -3.6, -10], [-1, 0.25, -0.1], "in")],
  jab: [K(0.3, [4.6, -4.4, -8.8], [-0.7, 0.2, -0.2]), K(0.47, [2.8, -3.2, -12.8], [-1.05, 0.05, 0.1], "in"), K(0.62, [2.9, -3.3, -12.2], [-1.05, 0.05, 0.1], "lin")],
  slam: [K(0.36, [2.4, 0.6, -9.6], [0.55, 0, 0]), K(0.5, [2.2, -2.2, -10.2], [-0.8, 0, 0], "in"), K(0.62, [2, -8.6, -10.4], [-1.6, 0, 0], "lin"), K(0.82, [2, -8.2, -10.4], [-1.55, 0, 0])],
  cross: [K(0.2, [8, -1, -9.4], [-0.3, 0, -1.1]), K(0.32, [2, -3, -10.4], [-0.95, 0, 0.2], "in"), K(0.42, [-6, -5.4, -9], [-0.9, 0, 1.9], "lin"), K(0.52, [-5.4, -1.6, -9], [-0.5, 0, 1.7]), K(0.6, [2.6, -3, -10.6], [-0.95, 0, -0.2], "in"), K(0.72, [10, -5.2, -9], [-0.9, 0, -1.9], "lin")],
  quake: [K(0.18, [8, -2, -9.4], [-0.4, 0, -1.1]), K(0.36, [3, 1, -9.6], [0.6, 0, -0.3]), K(0.5, [2.4, -2, -10.2], [-0.8, 0, 0], "in"), K(0.6, [2, -8.8, -10.4], [-1.65, 0, 0], "lin"), K(0.84, [2, -8.4, -10.4], [-1.6, 0, 0])],
  flickL: [K(0.3, [2.6, -4, -8.8], [0.3, -0.3, 0.5]), K(0.5, [4.6, -3.4, -10], [-1, -0.2, -0.5], "in")],
  // skills
  shove: [K(0.3, [1.6, -4.6, -8.6], [-0.25, 0, 1.4]), K(0.5, [0.6, -3.8, -13.4], [-0.2, 0, 1.45], "in"), K(0.7, [0.8, -4, -12.4], [-0.2, 0, 1.45], "lin")],
  atone: [K(0.36, [3, 2.2, -9.5], [0.25, 0, 0]), K(0.5, [2, -9.4, -11], [-0.08, 0, 0], "in"), K(0.84, [2, -9.2, -11], [-0.08, 0, 0], "lin")],
  web: [K(0.3, [5.8, -5, -8.5], [-1.1, 0.2, -0.2]), K(0.46, [1.6, -3.6, -14.5], [-1.2, 0, 0.5], "in"), K(0.7, [1.8, -3.7, -13.5], [-1.2, 0, 0.5], "lin")],
  guard: [K(0.3, [0.8, -5.4, -8.6], [-0.2, 0, 0.95]), K(0.78, [0.8, -5.2, -8.6], [-0.2, 0, 0.95], "lin")],
  bless: [K(0.4, [3, 1.8, -9.5], [0.12, 0, 0]), K(0.8, [3, 2.2, -9.5], [0.12, 0.6, 0], "lin")],
  can: [K(0.4, [1.2, -3.2, -8.6], [0.9, PI, 0]), K(0.78, [1.2, -3, -8.6], [1.1, PI, 0], "lin")],
};
const SKILL_MS = { shove: 380, atone: 900, web: 460, guard: 650, bless: 850, can: 750 };
const EASE = { out: (u) => 1 - (1 - u) ** 3, in: (u) => u * u, lin: (u) => u, io: (u) => u * u * (3 - 2 * u) };
const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);   // Catmull-Rom: the hand moves through the keys on a curve

export class FpRig {
  constructor(view) {
    this.v = view; this.rig = new THREE.Group(); view.cam.add(this.rig);
    this.off = { yaw: 0, pitch: 0, roll: 0, y: 0, fov: 0 }; this.P = IDLE[0].slice(); this.R = IDLE[1].slice(); this.hold = 0; this.samples = []; this.wid = null;
    const arm = () => { const g = new THREE.BoxGeometry(1.9, 1.9, 1); g.translate(0, 0, 0.5); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x2e2e3a })); this.rig.add(m); return m; };
    const hand = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), new THREE.MeshLambertMaterial({ color: 0xf2ccb0 })); this.rig.add(m); return m; };
    this.armR = arm(); this.armL = arm(); this.handR = hand(); this.handL = hand();
    // the ribbon the weapon's tip leaves
    this.N = 18; const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.N * 6), 3));
    const idx = []; for (let i = 0; i < this.N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setIndex(idx); geo.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.trail.frustumCulled = false; this.trail.renderOrder = 10; view.cam.add(this.trail);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.flash.visible = false; this.flash.renderOrder = 11;
  }
  setWeapon(id, e) {
    if (this.weapon) this.rig.remove(this.weapon);
    this.ms = MOVESETS[id] || MOVESETS.baton; this.gun = !!this.ms.ammo; const sc = this.gun ? SCALE * 1.5 : SCALE;
    const w = this.weapon = weaponModel(id); w.scale.setScalar(sc); this.rig.add(w); this.wid = id;
    w.updateMatrixWorld(true); this.tipLen = new THREE.Box3().setFromObject(w).max.y / sc; this.two = id === "regret" || id === "daredevil";
    if (this.gun) { w.add(this.flash); this.flash.position.set(0, 3.2, 8.5); } else this.flash.removeFromParent();
    const S = suitOf(e || {}); this.armR.material.color.set(S.coat); this.armL.material.color.set(S.coat); const skin = e?.look?.skin || "#f2ccb0"; this.handR.material.color.set(skin); this.handL.material.color.set(skin);
    this.sig = id + (e?.suit || "") + skin;
  }
  // pose of a track at progress u (0..1); `from` is the pose it starts in, `end` the one it ends in (skills return to idle inside the track)
  at(track, u, from, end) {
    const ks = [K(0, from[0], from[1]), ...track]; if (end) ks.push(K(1, end[0], end[1], "out")); let i = 0; u = Math.min(u, ks[ks.length - 1].t); while (i < ks.length - 2 && u > ks[i + 1].t) i++;
    const a = ks[i], b = ks[i + 1], p0 = ks[Math.max(0, i - 1)], p3 = ks[Math.min(ks.length - 1, i + 2)], k = EASE[b.e || "out"](Math.max(0, Math.min(1, (u - a.t) / (b.t - a.t))));
    for (let j = 0; j < 3; j++) { this.P[j] = cr(p0.p[j], a.p[j], b.p[j], p3.p[j], k); this.R[j] = a.r[j] + (b.r[j] - a.r[j]) * k; }
  }
  update(time, dt, moving, t) {
    const s = this.v.s, e = s.G?.employee, id = e?.weapon || "baton", sig = id + (e?.suit || "") + (e?.look?.skin || "#f2ccb0");
    if (this.sig !== sig) this.setWeapon(id, e);
    setWeaponStage(this.weapon, s.stageOf && s.G ? s.stageOf("me") : 0);
    const show = s.started && !s.state.dead && (!s.state.working || s.workAct?.cur?.workId === "repression"); this.rig.visible = show; if (!show) { this.trail.geometry.setDrawRange(0, 0); this.samples.length = 0; return; }
    const idle = this.gun ? GUN : IDLE, cs = s._cs || {}, sw = s.swing, sk = s.skillAnim && time - s.skillAnim.start < (SKILL_MS[s.skillAnim.id] || 500) ? s.skillAnim : null, o = this.off;
    // a landed hit holds the pose for a few frames
    if (sw !== this._sw) { this._sw = sw; if (sw && sw.anim !== "shot") { this.hold = 0; this.cur = { anim: sw.anim, start: sw.start, dur: sw.dur, heavy: !!sw.heavy, fin: !!sw.fin, from: [this.P.slice(), this.R.slice()] }; } }
    const cur = sk || s.heavy || time < (cs.stanceUntil || 0) ? (this.cur = null) : this.cur;
    if (cur && s.hitAt && time - s.hitAt < (cur.heavy ? 150 : cur.fin ? 125 : 80) && s.hitAt >= cur.start) this.hold += dt * 1000;
    // the blow lands: the view is thrown along the weapon's travel and springs back (screen only)
    if (s.hitAt && s.hitAt !== this._hitAt) { this._hitAt = s.hitAt; const k = s.hitBig ? 1.9 : 1, vx = this.P[0] - (this._pp?.[0] ?? this.P[0]), vy = this.P[1] - (this._pp?.[1] ?? this.P[1]), n = Math.hypot(vx, vy) || 1; this.punch = { yaw: (-vx / n) * 0.02 * k, pitch: (vy / n) * 0.016 * k - 0.006 * k, roll: (vx / n) * 0.012 * k, at: time }; }
    this._pp = this.P.slice();
    let striking = false, heavyK = 0, recoil = 0;
    for (let j = 0; j < 3; j++) { this.P[j] = idle[0][j]; this.R[j] = idle[1][j]; }
    if (sk) this.at(TRACKS[sk.id] || TRACKS.thrust, (time - sk.start) / (SKILL_MS[sk.id] || 500), idle, idle);
    else if (sw && sw.anim === "shot") recoil = 1 - Math.min(1, (time - sw.start) / sw.dur);
    else if (cur) {   // the swing itself, then the follow-through easing back to the ready pose
      const tr = TRACKS[cur.anim] || TRACKS.diagR, last = tr[tr.length - 1].t, el = time - cur.start - this.hold, u = Math.max(0, el / cur.dur);
      this.at(tr, u, cur.from); striking = u > tr[0].t - 0.06 && u < last + 0.04;
      if (u > last) { const v = (el - last * cur.dur) / (cur.heavy || cur.fin ? 420 : 300), k = EASE.io(Math.min(1, v)); for (let j = 0; j < 3; j++) { this.P[j] += (idle[0][j] - this.P[j]) * k; this.R[j] += (idle[1][j] - this.R[j]) * k; } if (v >= 1) this.cur = null; }
    }
    else if (s.heavy && !this.gun) {   // gathering: ease into the move's first pose and tremble there
      const tr = TRACKS[s.heavy.anim] || TRACKS.overhead, w = heavyK = Math.min(1, (time - s.heavy.start) / s.heavy.wind), k = EASE.out(w), g = tr[0];
      for (let j = 0; j < 3; j++) { this.P[j] = idle[0][j] + (g.p[j] - idle[0][j]) * k; this.R[j] = idle[1][j] + (g.r[j] - idle[1][j]) * k; } this.P[0] += Math.sin(t * 55) * 0.1 * w; this.P[1] += Math.cos(t * 47) * 0.08 * w;
    } else if (s.heavy) heavyK = Math.min(1, (time - s.heavy.start) / s.heavy.wind);
    else if (time < (cs.stanceUntil || 0)) { this.P = [-5.2, -7.6, -8.8]; this.R = [-1, 0.9, 1.6]; }
    else if (cs.reloadUntil) { const am = this.ms.ammo, u = am ? 1 - Math.max(0, cs.reloadUntil - time) / am.reload : 0, d = Math.sin(Math.min(1, u * 1.15) * PI); this.P[1] -= 3.2 * d; this.P[0] -= 1 * d; this.R[0] += 0.95 * d; this.R[2] += 0.5 * d + Math.sin(t * 16) * 0.05 * d; }
    if (recoil) { const r = recoil * recoil; this.P[1] += 1 * r; this.P[2] += 1.7 * r; this.R[0] -= 0.42 * r; }
    const sway = moving ? Math.sin(t * 9) : 0, breathe = Math.sin(t * 1.7) * 0.08;
    const w = this.weapon; w.position.set(this.P[0] + sway * 0.18, this.P[1] + Math.abs(sway) * 0.22 + breathe, this.P[2]); w.rotation.set(this.R[0], this.R[1], this.R[2]);
    this.flash.visible = recoil > 0.55; if (this.flash.visible) this.flash.rotation.z = t * 40;
    // forearms from the elbows (off the bottom of the screen) to the hands on the grip
    w.updateMatrix(); const grip = new THREE.Vector3(0, this.gun ? -0.6 : 0.4, 0).applyMatrix4(w.matrix), grip2 = new THREE.Vector3(0, this.gun ? -0.2 : -3.4, this.gun ? 2.4 : 0).applyMatrix4(w.matrix);
    const place = (arm, hand, H, ex) => { const E = new THREE.Vector3(ex, -17, 1.5), d = H.clone().sub(E), L = d.length(); arm.position.copy(E); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); arm.scale.set(1, 1, Math.max(1, L - 1)); hand.position.copy(H); hand.quaternion.copy(arm.quaternion); };
    place(this.armR, this.handR, grip, 9.5);
    const left = this.two || !!sk || (this.gun && !!cs.reloadUntil) || heavyK > 0 || /slam|quake/.test(cur?.anim || ""); this.armL.visible = this.handL.visible = left; if (left) place(this.armL, this.handL, grip2, -9.5);
    // the body follows the weapon: the camera turns, tips and drops a little with the hand
    const tgt = { yaw: -(this.P[0] - idle[0][0]) * 0.0075, pitch: (this.P[1] - idle[0][1]) * 0.0045 - recoil * 0.012, roll: (this.R[2] - idle[1][2]) * 0.022, y: -1.3 * heavyK, fov: -5 * heavyK + (s.hitAt && time - s.hitAt < 140 ? (cur?.fin || cur?.heavy ? 7 : 4) * (1 - (time - s.hitAt) / 140) : 0) };
    if (this.punch) { const a = (time - this.punch.at) / 190; if (a >= 1) this.punch = null; else { const w = Math.cos(a * Math.PI * 1.5) * (1 - a) ** 2; tgt.yaw += this.punch.yaw * w * 3; tgt.pitch += this.punch.pitch * w * 3; tgt.roll += this.punch.roll * w * 3; } }
    for (const k2 of Object.keys(o)) o[k2] += (tgt[k2] - o[k2]) * Math.min(1, dt * (this.punch ? 40 : 18));
    this.ribbon(time, striking && !this.gun);
  }
  // the tip's path as a fading ribbon (camera space)
  ribbon(time, on) {
    const S = this.samples, cam = this.v.cam, w = this.weapon;
    if (on) { w.updateWorldMatrix(true, false); const tip = cam.worldToLocal(w.localToWorld(new THREE.Vector3(0, this.tipLen, 0))), mid = cam.worldToLocal(w.localToWorld(new THREE.Vector3(0, this.tipLen * 0.42, 0))); S.push({ tip, mid, at: time }); if (S.length > this.N) S.shift(); }
    while (S.length && time - S[0].at > 190) S.shift();
    const geo = this.trail.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array, c = new THREE.Color(this.ms.trail || 0xe8e6e0);
    S.forEach((q, i) => { const k = Math.max(0, 1 - (time - q.at) / 190) * (i / Math.max(1, S.length - 1)) ** 0.6; pos.set([q.tip.x, q.tip.y, q.tip.z, q.mid.x, q.mid.y, q.mid.z], i * 6); col.set([c.r * k, c.g * k, c.b * k, c.r * k * 0.25, c.g * k * 0.25, c.b * k * 0.25], i * 6); });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, Math.max(0, S.length - 1) * 6);
  }
}
