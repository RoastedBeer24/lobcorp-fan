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

const PI = Math.PI, IDLE = [[5.4, -5.4, -8.6], [-1.72, 0.15, 0.5]], ROLL = { penitence: 1.5 },
  // a blade is turned on its grip so that the edge leads every cut (the model's edge is on its +z side: left alone it
  // faced the wielder, and the sword looked held backwards). Angles about the grip: π = edge away / down.
  EDGE = { daredevil: { rest: PI, sweepR: PI * 1.5, sweepL: PI * 0.5, spin: PI * 1.5, cross: PI * 1.5, diagR: PI + 0.8, diagL: PI - 0.8, rise: PI * 2, overhead: PI, slam: PI, iaiDown: PI, iai: PI * 0.5, thrust: PI, chiburi: PI * 0.5 } }, GUN = [[2.9, -8.2, -7.2], [0, PI + 0.06, 0]], AIM = [[0, -7.1, -7.2], [0, PI, 0]], GUN_SCALE = 1.25, MUZZLE = [0, 3.2, 6.4], PORT = [0.9, 4.2, 1.5], SCALE = 0.7;
// guns: carried low at the right hip pointing a little inward; the right button brings the sights up to the eye (AIM).
// Reloading and 소다's can are acted out by the left hand (LH: where it is, in view space) with a prop in it.
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], sm = (u, a, b) => { const k = Math.max(0, Math.min(1, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
// The ready pose (IDLE) is the reference's: the weapon low at the side, head toward the floor ahead — the ornament is
// never held up in front of the face.
// key: [time 0..1, hand position, weapon rotation (x, y, z), ease into this key]. The weapon points up its own +y:
// rotation x < 0 tips it forward, z > 0 tips it left. Idle is added at both ends. Hands stay 8.5 or more in front of
// the eye (nearer, they swell to fill the screen), and a blade in mid-swing is kept at an angle, never end-on.
// The strike key of every move sits near the middle of the view (x about 1, a little below the aim point, reaching
// forward): that is where the target is, so the weapon is seen to go to it.
const K = (t, p, r, e = "out") => ({ t, p, r, e });
const TRACKS = {
  diagR: [K(0.28, [5.6, -0.6, -9.8], [-0.15, 0.2, -0.8]), K(0.47, [1, -2.2, -10.8], [-0.85, 0.3, 0.5], "in"), K(0.6, [-2.4, -6, -10], [-1.3, 0.4, 1.2], "lin")],
  diagL: [K(0.28, [0.4, -0.6, -9.8], [-0.15, -0.2, 0.8]), K(0.47, [2.2, -2.2, -10.8], [-0.85, -0.2, -0.6], "in"), K(0.6, [5.6, -6, -10], [-1.3, -0.2, -1.2], "lin")],
  thrust: [K(0.3, [5.8, -4.6, -8.5], [-1, 0.2, -0.25]), K(0.46, [0.8, -2.6, -13.5], [-1.25, 0.05, 0.1], "in"), K(0.64, [1, -2.7, -12.6], [-1.25, 0.05, 0.1], "lin")],
  overhead: [K(0.32, [3.6, -0.4, -10], [0.18, 0, -0.1]), K(0.46, [1.4, -1.6, -10.8], [-0.7, 0, -0.05], "in"), K(0.6, [1.2, -6.2, -11], [-1.45, 0, 0], "lin")],
  rise: [K(0.3, [5, -7.4, -9.6], [-1.5, 0.2, -0.4]), K(0.47, [1.6, -3, -10.9], [-0.9, 0.1, 0], "in"), K(0.6, [1.4, -0.4, -10.2], [0.1, 0, 0.2], "lin")],
  sweepR: [K(0.3, [5.6, -2, -10], [-0.3, 0, -0.7]), K(0.46, [1, -2.4, -10.9], [-0.9, 0, 0], "in"), K(0.6, [-1.8, -3.4, -10.4], [-0.75, 0, 0.8], "lin")],
  sweepL: [K(0.3, [-1.2, -2, -10], [-0.3, 0, 0.7]), K(0.46, [1, -2.4, -10.9], [-0.9, 0, 0], "in"), K(0.6, [4.6, -3.4, -10.4], [-0.75, 0, -0.75], "lin")],
  spin: [K(0.18, [5.6, -2, -10], [-0.3, 0, -0.7]), K(0.3, [1, -2.4, -10.9], [-0.9, 0, 0], "in"), K(0.42, [-2.4, -3.6, -10], [-0.75, 0, 1.05], "lin"), K(0.56, [1, -2.2, -10.9], [-0.9, 0, 0], "in"), K(0.7, [5.8, -3.2, -10], [-0.75, 0, -0.9], "lin")],
  iai: [K(0.16, [-2.6, -5.6, -9.6], [-1, 0.9, 1.3]), K(0.36, [1.8, -3, -10.2], [-0.9, 0, 0.3], "in"), K(0.5, [5.8, -2, -10], [-0.7, -0.2, -1], "lin"), K(0.74, [5.4, -2.6, -10], [-0.7, -0.2, -0.9])],   // from the hip across to the right, all of it inside the picture
  flick: [K(0.3, [4.9, -3.4, -9.6], [-0.1, 0.3, -0.5]), K(0.46, [1.6, -2.8, -11], [-1, 0.25, -0.1], "in")],
  jab: [K(0.3, [4.6, -4.4, -8.8], [-0.7, 0.2, -0.2]), K(0.47, [1, -2.8, -12.8], [-1.1, 0.05, 0.1], "in"), K(0.62, [1.1, -2.9, -12.2], [-1.1, 0.05, 0.1], "lin")],
  slam: [K(0.34, [2.4, -0.4, -10.2], [0.18, 0, 0]), K(0.47, [0.8, -1.8, -10.9], [-0.8, 0, 0], "in"), K(0.62, [0.8, -6.2, -11.2], [-1.45, 0, 0], "lin"), K(0.82, [0.8, -5.9, -11.2], [-1.4, 0, 0])],
  cross: [K(0.2, [3.8, -1.2, -10.2], [-0.25, 0, -0.5]), K(0.32, [0.8, -2.6, -10.9], [-0.95, 0, 0.2], "in"), K(0.42, [-2.4, -4.6, -10], [-0.85, 0, 1.05], "lin"), K(0.52, [-2, -1.6, -10], [-0.4, 0, 0.85]), K(0.6, [1, -2.6, -10.9], [-0.95, 0, -0.2], "in"), K(0.72, [5.8, -4.6, -10], [-0.85, 0, -0.9], "lin")],
  quake: [K(0.18, [4.4, -2, -10.2], [-0.3, 0, -0.5]), K(0.36, [3, -0.6, -10.2], [0.2, 0, -0.3]), K(0.5, [0.8, -1.8, -10.9], [-0.8, 0, 0], "in"), K(0.6, [0.8, -6.4, -11.2], [-1.5, 0, 0], "lin"), K(0.84, [0.8, -6, -11.2], [-1.45, 0, 0])],
  flickL: [K(0.3, [1.6, -3.4, -9.6], [-0.1, -0.3, 0.6]), K(0.46, [2.2, -2.8, -11], [-1, -0.2, -0.5], "in")],
  // skills
  shove: [K(0.3, [1.6, -4.6, -8.6], [-0.25, 0, 1.4]), K(0.5, [0.6, -3.8, -13.4], [-0.2, 0, 1.45], "in"), K(0.7, [0.8, -4, -12.4], [-0.2, 0, 1.45], "lin")],
  atone: [K(0.36, [3, 2.2, -9.5], [0.25, 0, 0]), K(0.5, [2, -9.4, -11], [-0.08, 0, 0], "in"), K(0.84, [2, -9.2, -11], [-0.08, 0, 0], "lin")],
  devour: [K(0.3, [3.2, -0.2, -10], [0.15, 0, -0.2]), K(0.44, [2.4, -3.4, -12.4], [-0.95, 0, 0], "in"), K(0.56, [2.2, -6.6, -12], [-1.45, 0, 0], "lin"), K(0.8, [2.2, -6.2, -12], [-1.4, 0, 0])],   // the head brought down on it like a bite
  confess: [K(0.35, [1.2, -3.4, -9.4], [-0.1, 0, 0.1]), K(0.8, [1.2, -2.8, -9.4], [-0.05, 0, 0.1], "lin")],   // the cross held upright before the face
  // 거합 베기: gathered at the left hip (the wind-up holds the first key), drawn up over the head and brought straight down
  iaiDown: [K(0.16, [-2.6, -5.6, -9.6], [-1, 0.9, 1.3]), K(0.36, [2.2, -0.6, -10.2], [0.15, 0, -0.15]), K(0.5, [0.8, -2, -10.9], [-0.85, 0, 0], "in"), K(0.6, [0.8, -6.2, -11.2], [-1.45, 0, 0], "lin"), K(0.82, [0.8, -5.9, -11.2], [-1.4, 0, 0])],
  // 치부리: the blade drawn back across the body, then snapped out and down to the right as if shaking it clean
  chiburi: [K(0.28, [-1.6, -2.2, -9.8], [-0.4, 0.3, 0.9]), K(0.42, [2.6, -3.2, -10.6], [-0.95, 0, 0], "in"), K(0.55, [4.6, -4.4, -10.4], [-1.15, -0.2, -0.8], "lin"), K(0.8, [4.4, -4.6, -10.4], [-1.15, -0.2, -0.75])],
  web: [K(0.3, [5.8, -5, -8.5], [-1.1, 0.2, -0.2]), K(0.46, [1.6, -3.6, -14.5], [-1.2, 0, 0.5], "in"), K(0.7, [1.8, -3.7, -13.5], [-1.2, 0, 0.5], "lin")],
  guard: [K(0.3, [0.8, -5.4, -8.6], [-0.2, 0, 0.95]), K(0.78, [0.8, -5.2, -8.6], [-0.2, 0, 0.95], "lin")],
  bless: [K(0.4, [3, 1.8, -9.5], [0.12, 0, 0]), K(0.8, [3, 2.2, -9.5], [0.12, 0.6, 0], "lin")],
  can: [K(0.4, [1.2, -3.2, -8.6], [0.9, PI, 0]), K(0.78, [1.2, -3, -8.6], [1.1, PI, 0], "lin")],
};
const SKILL_MS = { chiburi: 520, devour: 620, confess: 900, shove: 380, atone: 900, web: 460, guard: 650, bless: 850, can: 1500 };
const EASE = { out: (u) => 1 - (1 - u) ** 3, in: (u) => u * u, lin: (u) => u, io: (u) => u * u * (3 - 2 * u) };
const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);   // Catmull-Rom: the hand moves through the keys on a curve

/* PixelFX projectiles/lc-streak: 4 frames stacked (64×12 each), head at the right, sharp edge on top. One texture for
   every weapon trail and bullet path, tinted by its material. */
let _streak = null;
export function streakTex() { if (!_streak) { _streak = new THREE.TextureLoader().load("assets/fx/fx_streak.png"); _streak.magFilter = _streak.minFilter = THREE.NearestFilter; _streak.colorSpace = THREE.SRGBColorSpace; _streak.repeat.set(1, 0.25); } return _streak; }
export const streakFrame = (time) => { streakTex().offset.y = 1 - (Math.floor(time / 45) % 4 + 1) / 4; };
let _sg = null;
/** a bullet's path from the origin along +z, one unit long (scale.z = its length): two crossed planes of the streak */
export function streakMesh(color, wide) {
  if (!_sg) { _sg = new THREE.PlaneGeometry(1, 1); _sg.rotateY(-Math.PI / 2); _sg.translate(0, 0, 0.5); }
  const mat = new THREE.MeshBasicMaterial({ map: streakTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), g = new THREE.Group();
  for (const r of [0, Math.PI / 2]) { const m = new THREE.Mesh(_sg, mat); m.rotation.z = r; m.scale.set(wide, wide, 1); g.add(m); } g.userData.mat = mat; return g;
}
export class FpRig {
  constructor(view) {
    this.v = view; this.rig = new THREE.Group(); view.cam.add(this.rig);
    this.off = { yaw: 0, pitch: 0, roll: 0, y: 0, fov: 0 }; this.P = IDLE[0].slice(); this.R = IDLE[1].slice(); this.hold = 0; this.samples = []; this.wid = null;
    const arm = () => { const g = new THREE.BoxGeometry(1.9, 1.9, 1); g.translate(0, 0, 0.5); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x2e2e3a })); this.rig.add(m); return m; };
    const hand = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), new THREE.MeshLambertMaterial({ color: 0xf2ccb0 })); this.rig.add(m); return m; };
    this.armR = arm(); this.armL = arm(); this.handR = hand(); this.handL = hand();
    const prop = (w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.visible = false; this.rig.add(m); return m; };
    this.mag = prop(0.75, 2.6, 1.3, 0x2a2440);   // a magazine
    this.can = prop(1.7, 2.9, 1.7, 0x7a3ad8); { const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 1.5), new THREE.MeshLambertMaterial({ color: 0xd8d8e0 })); top.position.y = 1.55; this.can.add(top); const band = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.9, 1.76), new THREE.MeshLambertMaterial({ color: 0xf0c8f0 })); band.position.y = 0.1; this.can.add(band); }
    this.aimK = 0;
    // the ribbon the weapon's tip leaves
    this.N = 18; const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.N * 4), 2));
    const idx = []; for (let i = 0; i < this.N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setIndex(idx); geo.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: streakTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.trail.frustumCulled = false; this.trail.renderOrder = 10; view.cam.add(this.trail);
    const mz = new THREE.TextureLoader().load("assets/fx/fx_muzzle.png"); mz.magFilter = mz.minFilter = THREE.NearestFilter; mz.colorSpace = THREE.SRGBColorSpace; mz.repeat.set(1 / 3, 1 / 3);   // PixelFX projectiles/lc-muzzle: 7 frames, 3 columns
    this.casings = []; this.tracers = [];
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: mz, color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, side: THREE.DoubleSide })); this.flash.visible = false; this.flash.renderOrder = 11;
  }
  setWeapon(id, e) {
    if (this.weapon) this.rig.remove(this.weapon);
    this.ms = MOVESETS[id] || MOVESETS.baton; this.gun = !!this.ms.ammo; const sc = this.gun ? GUN_SCALE : SCALE;
    const wm = (this.wm = weaponModel(id)), w = (this.weapon = new THREE.Group()); w.add(wm); this.roll = 0; w.scale.setScalar(sc); this.rig.add(w); this.wid = id; this.roll = EDGE[id]?.rest || 0; wm.rotation.y = this.roll;
    w.updateMatrixWorld(true); this.tipLen = new THREE.Box3().setFromObject(w).max.y / sc; this.two = id === "regret" || id === "daredevil";
    if (this.gun) { w.add(this.flash); this.flash.position.set(MUZZLE[0], MUZZLE[1] + 0.3, MUZZLE[2] + 0.6); } else this.flash.removeFromParent();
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
    setWeaponStage(this.wm, s.stageOf && s.G ? s.stageOf("me") : 0);
    const show = s.started && !s.state.dead && (!s.state.working || s.workAct?.cur?.workId === "repression"); this.rig.visible = show; if (!show) { this.trail.geometry.setDrawRange(0, 0); this.samples.length = 0; return; }
    const idle = this.gun ? GUN : IDLE, cs = s._cs || {}, sw = s.swing, sk = s.skillAnim && time - s.skillAnim.start < (SKILL_MS[s.skillAnim.id] || 500) ? s.skillAnim : null, o = this.off;
    // a landed hit holds the pose for a few frames
    if (sw !== this._sw) { this._sw = sw; if (sw && sw.anim !== "shot") { this.hold = 0; this.cur = { anim: sw.anim, start: sw.start, dur: sw.dur, heavy: !!sw.heavy, fin: !!sw.fin, total: sw.total || 0, from: [this.P.slice(), this.R.slice()] }; } }
    const cur = sk || s.heavy || time < (cs.stanceUntil || 0) ? (this.cur = null) : this.cur;
    if (cur && s.hitAt && time - s.hitAt < (cur.heavy ? 150 : cur.fin ? 125 : 80) && s.hitAt >= cur.start) this.hold += dt * 1000;
    // the blow lands: the view is thrown along the weapon's travel and springs back (screen only)
    if (s.hitAt && s.hitAt !== this._hitAt) { this._hitAt = s.hitAt; const k = s.hitBig ? 1.9 : 1, vx = this.P[0] - (this._pp?.[0] ?? this.P[0]), vy = this.P[1] - (this._pp?.[1] ?? this.P[1]), n = Math.hypot(vx, vy) || 1; this.punch = { yaw: (-vx / n) * 0.02 * k, pitch: (vy / n) * 0.016 * k - 0.006 * k, roll: (vx / n) * 0.012 * k, at: time }; }
    this._pp = this.P.slice();
    let striking = false, heavyK = 0, recoil = 0;
    for (let j = 0; j < 3; j++) { this.P[j] = idle[0][j]; this.R[j] = idle[1][j]; }
    if (sk) this.at(TRACKS[sk.id] || TRACKS.thrust, (time - sk.start) / (SKILL_MS[sk.id] || 500), idle, idle);
    else if (this.gun && this.shotAt != null && time >= this.shotAt && time - this.shotAt < 170) recoil = 1 - (time - this.shotAt) / 170;
    else if (cur) {   // the swing itself, then the follow-through easing back to the ready pose
      const tr = TRACKS[cur.anim] || TRACKS.diagR, last = tr[tr.length - 1].t, el = time - cur.start - this.hold, u = Math.max(0, el / cur.dur);
      this.at(tr, u, cur.from); striking = u > tr[0].t - 0.06 && u < last + 0.04;
      // after the blow the weapon is never just parked: it hangs in the follow-through for a beat (the weight of it), then
      // comes back to the ready pose over the rest of the attack interval, arriving as the next attack becomes possible
      if (u > last) { // (a short hang, a quick return, then the ready pose until the next input — as action games do; never a slow drift)
        const rest = Math.min(cur.heavy || cur.fin ? 520 : 400, Math.max(cur.heavy || cur.fin ? 380 : 260, (cur.total || 0) - last * cur.dur - 30)), v = (el - last * cur.dur) / rest, hang = cur.fin || cur.heavy ? 0.34 : 0.25, k = v < hang ? 0.06 * (v / hang) : 0.06 + 0.94 * EASE.io(Math.min(1, (v - hang) / (1 - hang))); for (let j = 0; j < 3; j++) { this.P[j] += (idle[0][j] - this.P[j]) * k; this.R[j] += (idle[1][j] - this.R[j]) * k; } if (v >= 1) this.cur = null; }
    }
    else if (s.heavy && !this.gun) {   // gathering: ease into the move's first pose and tremble there
      const tr = TRACKS[s.heavy.anim] || TRACKS.overhead, w = heavyK = Math.min(1, (time - s.heavy.start) / s.heavy.wind), k = EASE.out(w), g = tr[0];
      for (let j = 0; j < 3; j++) { this.P[j] = idle[0][j] + (g.p[j] - idle[0][j]) * k; this.R[j] = idle[1][j] + (g.r[j] - idle[1][j]) * k; } this.P[0] += Math.sin(t * 55) * 0.1 * w; this.P[1] += Math.cos(t * 47) * 0.08 * w;
    } else if (s.heavy) heavyK = Math.min(1, (time - s.heavy.start) / s.heavy.wind);
    else if (time < (cs.stanceUntil || 0)) { this.P = [-2.6, -5.6, -9.6]; this.R = [-1, 0.9, 1.3]; }   // 납도: the sword at the left hip, in view
    let LH = null, LR = null; this.mag.visible = this.can.visible = false;
    if (this.gun) {
      // sights up to the eye while the right button is held (not while reloading or drinking)
      const canSk = sk && sk.id === "can" ? (time - sk.start) / SKILL_MS.can : -1, rl = cs.reloadUntil && this.ms.ammo ? 1 - Math.max(0, cs.reloadUntil - time) / this.ms.ammo.reload : -1;
      this.aimK += ((s.aiming && rl < 0 && canSk < 0 ? 1 : 0) - this.aimK) * Math.min(1, dt * 14); const ak = this.aimK * this.aimK * (3 - 2 * this.aimK);
      if (canSk < 0) { this.P = lerp3(idle[0], AIM[0], ak); this.R = lerp3(idle[1], AIM[1], ak); }
      if (rl >= 0) {   // tip the gun over, drop the magazine, bring a fresh one up from the belt, seat it with the palm
        const tip = sm(rl, 0, 0.14) * (1 - sm(rl, 0.86, 1)); this.P[0] -= 2.6 * tip; this.P[1] += 2.2 * tip; this.R[0] += 0.45 * tip; this.R[2] += 0.9 * tip; this.P[1] += 0.5 * Math.sin(sm(rl, 0.76, 0.86) * PI);
        const well = new THREE.Vector3(0, -1.6, 0.1), below = new THREE.Vector3(-2.2, -8.6, -9);   // the magazine well (gun space) and the belt (view space)
        this.weapon.position.set(this.P[0], this.P[1], this.P[2]); this.weapon.rotation.set(this.R[0], this.R[1], this.R[2]); this.weapon.updateMatrix(); const W = well.clone().applyMatrix4(this.weapon.matrix);
        const k = rl < 0.2 ? 0 : rl < 0.36 ? sm(rl, 0.2, 0.36) : rl < 0.56 ? 1 : 1 - sm(rl, 0.56, 0.76); LH = W.clone().lerp(below, k); this.mag.visible = (rl > 0.16 && rl < 0.36) || (rl > 0.56 && rl < 0.8); LR = [this.R[0], this.R[1], this.R[2]];
      } else if (canSk >= 0) {   // 뚜껑 따인 음료수: the magazine is pulled out of the gun — it is a can; the tab is popped, it is tipped back, the gun waits at the hip
        const tip = sm(canSk, 0, 0.1) * (1 - sm(canSk, 0.16, 0.26)), dn = sm(canSk, 0.18, 0.3) * (1 - sm(canSk, 0.86, 1));
        this.P = lerp3(idle[0], [6.6, -7.4, -9.6], dn); this.R = lerp3(idle[1], [0.5, PI + 0.5, -0.3], dn); this.P[0] -= 2.2 * tip; this.P[1] += 1.8 * tip; this.R[0] += 0.4 * tip; this.R[2] += 0.85 * tip;
        this.weapon.position.set(this.P[0], this.P[1], this.P[2]); this.weapon.rotation.set(this.R[0], this.R[1], this.R[2]); this.weapon.updateMatrix(); const W = new THREE.Vector3(0, -1.6, 0.1).applyMatrix4(this.weapon.matrix);
        const out = sm(canSk, 0.1, 0.2), up = sm(canSk, 0.2, 0.36) * (1 - sm(canSk, 0.8, 0.96)), drink = sm(canSk, 0.5, 0.62) * (1 - sm(canSk, 0.72, 0.82)), pop = Math.sin(sm(canSk, 0.38, 0.46) * PI);
        const low = W.clone().lerp(new THREE.Vector3(-1.4, -6.4, -9), out), hi = new THREE.Vector3(...lerp3([-0.6, -3.6, -8.6], [0, -1.4, -6.2], drink));
        LH = canSk > 0.86 ? hi.clone().lerp(new THREE.Vector3(-3, -12, -7), sm(canSk, 0.86, 1)) : low.lerp(hi, up); LH.y += pop * 0.5; LR = [0.1 * up + drink * 1.15, 0, pop * -0.25]; this.can.visible = canSk > 0.08 && canSk < 0.97;
    }
    }
    if (recoil) { const r = recoil * recoil; this.P[1] += 1 * r; this.P[2] += 1.7 * r; this.R[0] -= 0.42 * r; }
    { const E = EDGE[this.wid], want = E ? E[sk ? sk.id : cur ? cur.anim : s.heavy ? s.heavy.anim : "rest"] ?? E.rest : cur || sk || s.heavy || this.gun || time < (cs.stanceUntil || 0) ? 0 : ROLL[this.wid] || 0;
      this.roll += (want - this.roll) * Math.min(1, dt * (E ? 22 : 12)); this.wm.rotation.y = this.roll; }
    const sway = moving ? Math.sin(t * 9) : 0, breathe = Math.sin(t * 1.7) * 0.08;
    const w = this.weapon; w.position.set(this.P[0] + sway * 0.18, this.P[1] + Math.abs(sway) * 0.22 + breathe, this.P[2]); w.rotation.set(this.R[0], this.R[1], this.R[2]);
    { if (sw && sw.anim === "shot" && sw !== this._shotSw) this.shotAt = sw.start;   // the rig keeps the shot's time itself: the scene forgets a shot before its flash is over
      const fr = this.shotAt != null && time >= this.shotAt ? Math.floor((time - this.shotAt) / 33) : 9; this.flash.visible = this.gun && fr < 5; if (fr < 5) { const m = this.flash.material.map; m.offset.set((fr % 3) / 3, 1 - (Math.floor(fr / 3) + 1) / 3); this.flash.material.color.set(this.ms.trail || 0xffe9a0); }
      // every shot: a streak from the muzzle to where the sights point, and a spent casing out of the port
      if (sw && sw.anim === "shot" && sw !== this._shotSw) { this._shotSw = sw; w.updateMatrix(); const col = this.ms.trail || 0xffe9a0;
        const M = new THREE.Vector3(...MUZZLE).applyMatrix4(w.matrix), E = new THREE.Vector3(0, -0.4, -150), d = E.clone().sub(M), L = d.length();
        const tr = streakMesh(col, 0.5); tr.position.copy(M); tr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()); tr.scale.z = L; this.rig.add(tr); this.tracers.push({ m: tr, at: time });
        if (this.ms.ammo?.casing !== false) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), new THREE.MeshLambertMaterial({ color: 0xd8a830 })); c.position.copy(new THREE.Vector3(...PORT).applyMatrix4(w.matrix)); this.rig.add(c); this.casings.push({ m: c, v: [2.6 + Math.random() * 1.6, 3.6 + Math.random() * 1.6, 0.6], at: time }); } }   /* ammo.casing: false — an E.G.O that throws no brass (소다) */
      for (let i = this.tracers.length - 1; i >= 0; i--) { const x = this.tracers[i], k = (time - x.at) / 90; if (k >= 1 || k < 0 || !show) { this.rig.remove(x.m); x.m.userData.mat.dispose(); this.tracers.splice(i, 1); } else x.m.userData.mat.opacity = 1 - k; }
      for (let i = this.casings.length - 1; i >= 0; i--) { const c = this.casings[i]; c.v[1] -= 30 * dt; c.m.position.x += c.v[0] * dt; c.m.position.y += c.v[1] * dt; c.m.position.z += c.v[2] * dt; c.m.rotation.x += dt * 19; c.m.rotation.z += dt * 13; if (time - c.at > 600 || time < c.at || !show) { this.rig.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); this.casings.splice(i, 1); } } }
    // forearms from the elbows (off the bottom of the screen) to the hands on the grip
    w.updateMatrix(); const grip = new THREE.Vector3(0, this.gun ? -0.6 : 0.4, 0).applyMatrix4(w.matrix), grip2 = new THREE.Vector3(0, this.gun ? -0.2 : -3.4, this.gun ? 2.4 : 0).applyMatrix4(w.matrix);
    const place = (arm, hand, H, ex) => { const E = new THREE.Vector3(ex, -17, 1.5), d = H.clone().sub(E), L = d.length(); arm.position.copy(E); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); arm.scale.set(1, 1, Math.max(1, L - 1)); hand.position.copy(H); hand.quaternion.copy(arm.quaternion); };
    place(this.armR, this.handR, grip, 9.5);
    const left = this.two || !!sk || !!LH || (this.gun && this.aimK > 0.5) || heavyK > 0 || /slam|quake|iaiDown/.test(cur?.anim || ""); this.armL.visible = this.handL.visible = left; if (left) place(this.armL, this.handL, LH || grip2, -9.5);
    if (LH) for (const m of [this.mag, this.can]) if (m.visible) { m.position.copy(LH); m.position.y += m === this.can ? 1.2 : 0.9; m.rotation.set(LR[0], LR[1] || 0, LR[2] || 0); }
    // the body follows the weapon: the camera turns, tips and drops a little with the hand
    const tgt = { yaw: -(this.P[0] - idle[0][0]) * 0.0075, pitch: (this.P[1] - idle[0][1]) * 0.0045 - recoil * 0.012, roll: (this.R[2] - idle[1][2]) * 0.022, y: -1.3 * heavyK, fov: -5 * heavyK - 13 * (this.gun ? this.aimK : 0) + (s.hitAt && time >= s.hitAt && time - s.hitAt < 140 ? (cur?.fin || cur?.heavy ? 7 : 4) * (1 - (time - s.hitAt) / 140) : 0) };
    if (this.punch) { const a = (time - this.punch.at) / 190; if (a >= 1 || a < 0) this.punch = null; else { const w = Math.cos(a * Math.PI * 1.5) * (1 - a) ** 2; tgt.yaw += this.punch.yaw * w * 3; tgt.pitch += this.punch.pitch * w * 3; tgt.roll += this.punch.roll * w * 3; } }
    for (const k2 of Object.keys(o)) o[k2] += (tgt[k2] - o[k2]) * Math.min(1, dt * (this.punch ? 40 : 18));
    this.ribbon(time, striking && !this.gun);
  }
  // the tip's path as a fading ribbon (camera space)
  ribbon(time, on) {
    const S = this.samples, cam = this.v.cam, w = this.weapon;
    if (on) { w.updateWorldMatrix(true, false); const tip = cam.worldToLocal(w.localToWorld(new THREE.Vector3(0, this.tipLen, 0))), mid = cam.worldToLocal(w.localToWorld(new THREE.Vector3(0, this.tipLen * 0.74, 0))); S.push({ tip, mid, at: time }); if (S.length > this.N) S.shift(); }
    while (S.length && time - S[0].at > 190) S.shift();
    streakFrame(time); const geo = this.trail.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array, uv = geo.attributes.uv.array, c = new THREE.Color(this.ms.trail || 0xe8e6e0);
    S.forEach((q, i) => { const k = Math.max(0, 1 - (time - q.at) / 190) * (i / Math.max(1, S.length - 1)) ** 0.6; pos.set([q.tip.x, q.tip.y, q.tip.z, q.mid.x, q.mid.y, q.mid.z], i * 6); col.set([c.r * k * 0.85, c.g * k * 0.85, c.b * k * 0.85, c.r * k * 0.25, c.g * k * 0.25, c.b * k * 0.25], i * 6); const u = i / Math.max(1, S.length - 1); uv.set([u, 1, u, 0], i * 4); });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.uv.needsUpdate = true; geo.setDrawRange(0, Math.max(0, S.length - 1) * 6);
  }
}
