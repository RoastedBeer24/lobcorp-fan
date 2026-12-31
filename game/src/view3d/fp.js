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

/* A hammer's head is carried and brought down edge-on to the swing — its long side in the plane of the blow, as a
   hammer is held — not laid flat on its side; across-cuts turn it level. (The models are built broad side to the front.) */
const HAMMER = { rest: Math.PI / 2, sweepR: 0, sweepL: 0, spin: 0, cross: 0.5, diagR: Math.PI / 2 - 0.55, diagL: Math.PI / 2 + 0.55, shove: 0, guard: 0, whirl: 0 };
const PI = Math.PI, IDLE = [[5.4, -5.4, -8.6], [-1.72, 0.15, 0.5]], ROLL = {},
  // a blade is turned on its grip so that the edge leads every cut (the model's edge is on its +z side: left alone it
  // faced the wielder, and the sword looked held backwards). Angles about the grip: π = edge away / down.
  EDGE = { daredevil: { rest: PI, sweepR: PI * 1.5, sweepL: PI * 0.5, spin: PI * 1.5, cross: PI * 1.5, diagR: PI + 0.8, diagL: PI - 0.8, rise: PI * 2, overhead: PI, slam: PI, iaiDown: PI, iai: PI * 0.5, thrust: PI, chiburi: PI * 0.5 }, wrist: { rest: PI, diagR: PI + 0.8, diagL: PI - 0.8, thrust: PI }, lantern: HAMMER, logging: HAMMER, desire: HAMMER, christmas: HAMMER, redeyes: HAMMER, regret: HAMMER, wingbeat: HAMMER, penitence: HAMMER }, GUN = [[2.9, -8.2, -7.2], [0, PI + 0.06, 0]], AIM = [[0, -7.1, -7.2], [0, PI, 0]], GUN_SCALE = 1.25, MUZZLE = [0, 3.2, 6.4], PORT = [0.9, 4.2, 1.5], SCALE = 0.7;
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
/* Moves are written as the player sees them. A key says where on the screen the hand is and where the weapon's tip is:
   S(time, [hand x, hand y, hand distance], [tip x, tip y], ease). Screen units are half the view's height: y −1 is the
   bottom edge, +1 the top; x 0 the middle, about ±1.78 the sides of a 16:9 view (kept within ±1.5 so narrower screens
   still hold the move). From these the pose is solved for each weapon's own length (compile): the weapon reaches away
   from the eye until its tip lies on that point of the screen. So every weapon, long or short, puts its head where the
   move says — a wind-up that is seen, a blow that arrives at the aim point, a follow-through that stays in the picture.
   Rules kept by the table: the hand stays low (the forearm comes up from the bottom edge), the strike key (0.46–0.47 of
   the move, when the damage lands) has the tip at the aim point, blunt weapons only come down or across. */
const S = (t, g, tip, e = "out") => ({ t, g, tip, e }), TAN = Math.tan((72 / 2) * (Math.PI / 180));
/* per weapon: ext — the tip is carried this much further along hand→mark (a blade lands with its middle, and is seen
   along its length instead of end-on); scale — a gun's size in the hand */
const UPRIGHT = { g: [1.02, -0.96, 9.2], tip: [0.66, 0.28] };   // a hammer at the ready: haft in the fist low on the right, head up beside the view — not laid out flat ahead
// (후회 is carried low, haft level and head ahead near the floor, as in its reference clips — too heavy to hold up)
const HOLD = { horn: { ext: 0.3 }, fragment: { ext: 0.3 }, wrist: { ext: 0.55 }, daredevil: { ext: 0.55 }, baton: { ext: 0.6 }, penitence: { ext: 0.25 }, redeyes: { idle: UPRIGHT, ext: 0.25 }, regret: { ext: 0.2 }, lantern: { ext: 0.2 }, gaze: { ext: 0.3 }, desire: { ext: 0.5 }, logging: { ext: 0.2 }, christmas: { ext: 0.25 }, grinder: { ext: 0.3 }, harvest: { ext: 0.3 }, pleasure: { ext: 0.3 }, dream: { scale: 0.62 }, cherry: { scale: 0.8 }, cute: { ext: 0.6 }, wingbeat: { idle: UPRIGHT, ext: 0.3 } };   // (the pistol is the clerks' sidearm: never in a player's hand)
const IDLE_S = { g: [0.95, -0.9, 8.8], tip: [-0.5, -0.32] };
const down = (t0, t1, t2, t3) => [S(t0, [0.5, -0.3, 9.4], [0.38, 0.9]), S(t1, [0.32, -0.52, 10.6], [0.02, 0.14], "in"), S(t2, [0.25, -0.86, 10.8], [0.02, -0.5], "lin"), S(t3, [0.25, -0.84, 10.8], [0.02, -0.46])];
const MOVES = {
  // from the upper right down to the lower left, and its mirror
  diagR: [S(0.28, [1.05, -0.4, 9.6], [1.25, 0.82]), S(0.46, [0.38, -0.58, 10.6], [0, 0.1], "in"), S(0.6, [-0.2, -0.82, 10], [-0.95, -0.5], "lin")],
  diagL: [S(0.28, [0.25, -0.4, 9.6], [-0.85, 0.82]), S(0.46, [0.45, -0.58, 10.6], [0.04, 0.1], "in"), S(0.6, [0.95, -0.82, 10], [1.3, -0.5], "lin")],
  // level cuts
  sweepR: [S(0.3, [1.15, -0.52, 9.6], [1.5, 0.3]), S(0.46, [0.4, -0.58, 10.6], [0, 0.04], "in"), S(0.6, [-0.15, -0.62, 10], [-1.1, -0.12], "lin")],
  sweepL: [S(0.3, [0.05, -0.52, 9.6], [-1.2, 0.3]), S(0.46, [0.45, -0.58, 10.6], [0.02, 0.04], "in"), S(0.6, [0.95, -0.62, 10], [1.4, -0.12], "lin")],
  // straight down: raised (head at the top of the view), onto the aim point, through to the floor, held there a beat
  slam: down(0.34, 0.47, 0.62, 0.82), overhead: down(0.32, 0.46, 0.6, 0.78),
  quake: [S(0.18, [1.1, -0.55, 9.6], [1.4, 0.2]), ...down(0.36, 0.5, 0.6, 0.84)],
  // the blade only: an upward cut from low on the right, and a thrust
  rise: [S(0.3, [0.8, -0.92, 9.6], [-0.15, -0.72]), S(0.47, [0.45, -0.58, 10.6], [0.02, 0], "in"), S(0.6, [0.6, -0.25, 10], [0.95, 0.85], "lin")],
  thrust: [S(0.3, [0.95, -0.62, 8.6], [0.4, -0.22]), S(0.46, [0.22, -0.4, 12.6], [0, 0.02], "in"), S(0.64, [0.24, -0.42, 12], [0, 0.02], "lin")],
  jab: [S(0.3, [0.95, -0.62, 8.6], [0.4, -0.22]), S(0.46, [0.22, -0.4, 12.4], [0, 0.02], "in"), S(0.62, [0.24, -0.42, 12], [0, 0.02], "lin")],
  // a light head snapped onto the mark from either side (날갯짓)
  flick: [S(0.3, [0.9, -0.55, 9.6], [1.1, 0.45]), S(0.46, [0.5, -0.58, 10.4], [0.08, 0.08], "in")],
  flickL: [S(0.3, [0.3, -0.55, 9.6], [-0.6, 0.45]), S(0.46, [0.5, -0.58, 10.4], [0.02, 0.08], "in")],
  // twice across: there and back around
  spin: [S(0.18, [1.15, -0.52, 9.6], [1.5, 0.3]), S(0.3, [0.4, -0.58, 10.6], [0, 0.04], "in"), S(0.42, [-0.2, -0.62, 10], [-1.15, -0.12], "lin"), S(0.56, [0.4, -0.58, 10.6], [0, 0.04], "in"), S(0.7, [0.95, -0.62, 10], [1.4, -0.12], "lin")],
  cross: [S(0.2, [1, -0.4, 9.6], [1.2, 0.8]), S(0.32, [0.38, -0.58, 10.6], [0, 0.1], "in"), S(0.42, [-0.2, -0.8, 10], [-0.95, -0.5], "lin"), S(0.52, [0.2, -0.42, 9.6], [-0.85, 0.8]), S(0.6, [0.45, -0.58, 10.6], [0.04, 0.1], "in"), S(0.72, [0.95, -0.82, 10], [1.3, -0.5], "lin")],
  // 거합: from the left hip (the wind-up holds the first key) — across (iai), or up over the head and straight down (iaiDown)
  iai: [S(0.16, [-0.4, -0.85, 9.6], [-1.3, -0.6]), S(0.36, [0.3, -0.58, 10.4], [0.05, 0.05], "in"), S(0.5, [0.95, -0.5, 10], [1.45, 0.1], "lin"), S(0.74, [0.92, -0.55, 10], [1.4, 0.02])],
  iaiDown: [S(0.16, [-0.4, -0.85, 9.6], [-1.3, -0.6]), ...down(0.36, 0.5, 0.6, 0.82)],
  // 치부리: drawn back across the body, snapped out and down to the right as if shaking the blade clean
  chiburi: [S(0.28, [-0.1, -0.5, 9.8], [-1.1, 0.25]), S(0.42, [0.4, -0.58, 10.6], [0.02, 0.05], "in"), S(0.55, [0.85, -0.7, 10.4], [1.35, -0.55], "lin"), S(0.8, [0.82, -0.72, 10.4], [1.3, -0.6])],
  // skills
  shove: [S(0.3, [0.75, -0.6, 8.8], [-0.7, -0.45]), S(0.5, [0.55, -0.45, 12.5], [-0.6, -0.3], "in"), S(0.7, [0.57, -0.47, 12], [-0.6, -0.32], "lin")],   // the baton across the chest, driven forward
  atone: [S(0.36, [0.45, -0.4, 9.5], [0.4, 0.85]), S(0.5, [0.3, -0.95, 11], [0.28, -0.2], "in"), S(0.84, [0.3, -0.94, 11], [0.28, -0.18], "lin")],
  devour: [S(0.3, [0.5, -0.3, 9.6], [0.42, 0.88]), S(0.44, [0.34, -0.5, 11.6], [0.03, 0.12], "in"), S(0.56, [0.3, -0.85, 11.6], [0.03, -0.45], "lin"), S(0.8, [0.3, -0.83, 11.6], [0.03, -0.42])],   // the head brought down on it like a bite
  confess: [S(0.35, [0.2, -0.9, 9.6], [0.12, 0.6]), S(0.8, [0.2, -0.86, 9.6], [0.12, 0.64], "lin")],   // the cross held upright before the face, its head inside the view
  web: [S(0.3, [1, -0.65, 8.6], [0.5, -0.2]), S(0.46, [0.3, -0.45, 13.5], [-0.1, -0.05], "in"), S(0.7, [0.32, -0.46, 13], [-0.1, -0.05], "lin")],
  whirl: [S(0.14, [0.95, -0.5, 10.4], [-0.75, -0.02]), S(0.86, [0.95, -0.5, 10.4], [-0.75, -0.06], "lin")],   // the hammer held out level across the view while the body turns (the view turns with it: off.spin)
  guard: [S(0.3, [0.75, -0.75, 9], [-0.75, 0.1]), S(0.78, [0.75, -0.73, 9], [-0.75, 0.12], "lin")],   // the haft held across the body
  bless: [S(0.4, [0.5, -0.65, 9.5], [0.4, 0.72]), S(0.8, [0.5, -0.6, 9.5], [0.42, 0.78], "lin")],
};
// one screen key → the hand's place and the weapon's turn, for a weapon of length L
// (xs: the table is written for a wide view; a narrower one — the play view between the side panels — draws the move in)
function solve(k0, L, xs = 1, ext = 0) {
  const k = ext ? { g: k0.g, tip: [Math.max(-1.6, Math.min(1.6, k0.tip[0] + (k0.tip[0] - k0.g[0]) * ext)), Math.max(-0.97, Math.min(0.97, k0.tip[1] + (k0.tip[1] - k0.g[1]) * ext))] } : k0;
  const d = k.g[2], P = [k.g[0] * xs * TAN * d, k.g[1] * TAN * d, -d], rl = Math.hypot(k.tip[0] * xs * TAN, k.tip[1] * TAN, 1), r = [(k.tip[0] * xs * TAN) / rl, (k.tip[1] * TAN) / rl, -1 / rl];
  const b = P[0] * r[0] + P[1] * r[1] + P[2] * r[2], c = P[0] * P[0] + P[1] * P[1] + P[2] * P[2] - L * L, disc = b * b - c, sl = b + Math.sqrt(Math.max(0, disc));   // the far crossing: the weapon reaches away from the eye
  const D = [sl * r[0] - P[0], sl * r[1] - P[1], sl * r[2] - P[2]], n = Math.hypot(...D) || 1, dx = D[0] / n, dy = D[1] / n, dz = D[2] / n;
  return [P, [Math.atan2(dz, dy), 0, -Math.asin(Math.max(-1, Math.min(1, dx)))]];
}
function compile(L, aspect = 1.6, ext = 0, idleS = IDLE_S) { const xs = Math.min(1, Math.max(0.55, aspect / 1.62)), T = {}; for (const [name, ks] of Object.entries(MOVES)) T[name] = ks.map((k) => { const [p, r] = solve(k, L, xs, ext); return K(k.t, p, r, k.e); }); T.can = RAW_CAN; return { T, idle: solve(idleS, L, Math.max(xs, 0.8)) }; }
const RAW_CAN = [K(0.4, [1.2, -3.2, -8.6], [0.9, PI, 0]), K(0.78, [1.2, -3, -8.6], [1.1, PI, 0], "lin")];
const SKILL_MS = { chiburi: 520, devour: 620, confess: 900, shove: 380, atone: 900, web: 460, guard: 650, bless: 850, can: 1500, whirl: 920 };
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
    this.ms = MOVESETS[id] || MOVESETS.baton; this.gun = !!this.ms.ammo; const sc = HOLD[id]?.scale || (this.gun ? GUN_SCALE : SCALE);
    const wm = (this.wm = weaponModel(id)), w = (this.weapon = new THREE.Group()); w.add(wm); this.roll = 0; w.scale.setScalar(sc); this.rig.add(w); this.wid = id; this.roll = EDGE[id]?.rest || 0; wm.rotation.y = this.roll;
    w.updateMatrixWorld(true); this.tipLen = new THREE.Box3().setFromObject(w).max.y / sc; this.fit(); this.two = id === "regret" || id === "lantern" || id === "logging" || id === "daredevil";
    if (this.gun) { w.add(this.flash); this.flash.position.set(MUZZLE[0], MUZZLE[1] + 0.3, MUZZLE[2] + 0.6); } else this.flash.removeFromParent();
    const S = suitOf(e || {}); this.armR.material.color.set(S.coat); this.armL.material.color.set(S.coat); const skin = e?.look?.skin || "#f2ccb0"; this.handR.material.color.set(skin); this.handL.material.color.set(skin);
    this.sig = id + (e?.suit || "") + skin;
  }
  // the moves solved for this weapon's length and this view's shape
  fit() { const a = this.v.cam.aspect; this._asp = a; const c = compile(this.tipLen * (this.gun ? GUN_SCALE : SCALE), a, HOLD[this.wid]?.ext || 0, HOLD[this.wid]?.idle); this.T = c.T; this.idle = c.idle; }
  // pose of a track at progress u (0..1); `from` is the pose it starts in, `end` the one it ends in (skills return to idle inside the track)
  at(track, u, from, end) {
    const ks = [K(0, from[0], from[1]), ...track]; if (end) ks.push(K(1, end[0], end[1], "out")); let i = 0; u = Math.min(u, ks[ks.length - 1].t); while (i < ks.length - 2 && u > ks[i + 1].t) i++;
    const a = ks[i], b = ks[i + 1], p0 = ks[Math.max(0, i - 1)], p3 = ks[Math.min(ks.length - 1, i + 2)], k = EASE[b.e || "out"](Math.max(0, Math.min(1, (u - a.t) / (b.t - a.t))));
    for (let j = 0; j < 3; j++) { this.P[j] = cr(p0.p[j], a.p[j], b.p[j], p3.p[j], k); this.R[j] = a.r[j] + (b.r[j] - a.r[j]) * k; }
  }
  update(time, dt, moving, t) {
    const s = this.v.s, e = s.G?.employee, id = e?.weapon || "baton", sig = id + (e?.suit || "") + (e?.look?.skin || "#f2ccb0");
    if (this.sig !== sig) this.setWeapon(id, e); else if (this._asp !== this.v.cam.aspect) this.fit();
    setWeaponStage(this.wm, s.stageOf && s.G ? s.stageOf("me") : 0);
    const show = s.started && !s.state.dead && (!s.state.working || s.workAct?.cur?.workId === "repression"); this.rig.visible = show; if (!show) { this.trail.geometry.setDrawRange(0, 0); this.samples.length = 0; return; }
    const idle = this.gun ? GUN : this.idle, TRACKS = this.T, cs = s._cs || {}, sw = s.swing, sk = s.skillAnim && time - s.skillAnim.start < (SKILL_MS[s.skillAnim.id] || 500) ? s.skillAnim : null, o = this.off;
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
    { const u = sk?.id === "whirl" ? Math.max(0, Math.min(1, (time - sk.start - 100) / 780)) : 0; o.spin = u > 0 && u < 1 ? -Math.PI * 2 * 3 * (u * u * (3 - 2 * u)) : 0; if (o.spin) striking = true; }   // three turns, one for each blow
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
