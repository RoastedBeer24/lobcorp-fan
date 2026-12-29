// 3D preview (not the game): block models from models.js, pixel textures from tex.js, PixelFX sheets as billboards.
// Views: first person walk, top view (the current game's angle), and turntables for the abnormality, employees, equipment.
import * as THREE from "./three.module.min.js";
import { MATS, tile } from "./tex.js";
import { facility, employee, murderer, WEAPONS } from "./models.js";

const $ = (i) => document.getElementById(i);
const canvas = $("view"), hint = $("hint");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
let pixel = true;

// ---------- materials ----------
const mats = {};
function mat(name) {
  if (mats[name]) return mats[name];
  const M = MATS[name], t = new THREE.DataTexture(flipY(tile(name)), 16, 16, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const o = { map: t, transparent: M.alpha != null, opacity: 1, depthWrite: M.alpha == null };
  return (mats[name] = M.emissive ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial(o));
}
function flipY(px) { const o = new Uint8Array(px.length); for (let y = 0; y < 16; y++) o.set(px.subarray(y * 64, y * 64 + 64), (15 - y) * 64); return o; }

// a cube with one texel per unit on every face (tiles repeat on big faces)
function cubeMesh(c) {
  const w = c.t[0] - c.f[0], h = c.t[1] - c.f[1], d = c.t[2] - c.f[2], g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h, c.f[2], c.f[1]], [d, h, c.f[2], c.f[1]], [w, d, c.f[0], c.f[2]], [w, d, c.f[0], c.f[2]], [w, h, c.f[0], c.f[1]], [w, h, c.f[0], c.f[1]]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, [du, dv, ou, ov] = dims[f]; uv.setXY(i, (uv.getX(i) * du + ou) / 16, (uv.getY(i) * dv + ov) / 16); }
  const m = new THREE.Mesh(g, mat(c.m));
  m.castShadow = !MATS[c.m].emissive && MATS[c.m].alpha == null && !c.ceil; m.receiveShadow = !MATS[c.m].emissive;
  return m;
}
// model → THREE.Group, with named sub-groups at their pivots (for animation)
function build(model) {
  const root = new THREE.Group(), G = {}, abs = {};
  const groupOf = (n) => {
    if (!n || !model.groups[n]) return { g: root, p: [0, 0, 0] };
    if (G[n]) return { g: G[n], p: abs[n] };
    const def = model.groups[n], par = groupOf(def.parent), g = new THREE.Group();
    g.position.set(def.pivot[0] - par.p[0], def.pivot[1] - par.p[1], def.pivot[2] - par.p[2]); par.g.add(g);
    G[n] = g; abs[n] = def.pivot; return { g, p: def.pivot };
  };
  for (const c of model.cubes) {
    const { g, p } = groupOf(c.g), m = cubeMesh(c), cx = (c.f[0] + c.t[0]) / 2, cy = (c.f[1] + c.t[1]) / 2, cz = (c.f[2] + c.t[2]) / 2;
    if (c.r) {
      const pv = new THREE.Group(), o = c.o || [cx, cy, cz];
      pv.position.set(o[0] - p[0], o[1] - p[1], o[2] - p[2]); pv.rotation.set(...c.r.map((v) => (v * Math.PI) / 180));
      m.position.set(cx - o[0], cy - o[1], cz - o[2]); pv.add(m); g.add(pv);
    } else { m.position.set(cx - p[0], cy - p[1], cz - p[2]); g.add(m); }
    m.userData.cube = c;
  }
  root.userData.groups = G; root.userData.model = model;
  return root;
}
function textPlane(text, w, h, color, bg = "#16161c") {
  const c = document.createElement("canvas"); c.width = Math.round(w * 6); c.height = Math.round(h * 6);
  const g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = color; g.font = `${Math.round(c.height * 0.62)}px Galmuri11, monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width / 2, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: bg === "none" }));
}
// PixelFX sheet as an animated plane: [frames, frame w, frame h]
const FX = { telegraph: [19, 40, 24], slam: [16, 48, 32], pebox: [19, 40, 40], hit_RED: [9, 24, 22], daze: [37, 26, 14] };
const loader = new THREE.TextureLoader(), fxTex = {};
function fxPlane(key, scale = 1) {
  const [frames, fw, fh] = FX[key];
  const base = (fxTex[key] ||= loader.load(`./assets/fx_${key}.png`, (t) => { t.userData.ready = true; }));
  const t = base.clone(); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(fw * scale, fh * scale), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.userData.fx = { key, frames, fw, fh, t: 0, playing: false, loop: false, base };
  m.visible = false;
  return m;
}
function fxPlay(m, loop = false) { m.userData.fx.t = 0; m.userData.fx.playing = true; m.userData.fx.loop = loop; m.visible = true; }
function fxStep(m, dt) {
  const f = m.userData.fx; if (!f.playing) return;
  const img = f.base.image; if (!img || !img.width) return;
  const cols = Math.floor(img.width / f.fw), rows = Math.ceil(f.frames / cols); f.t += dt;
  let i = Math.floor(f.t * 30); if (i >= f.frames) { if (f.loop) { f.t = 0; i = 0; } else { f.playing = false; m.visible = false; return; } }
  const t = m.material.map; t.repeat.set(1 / cols, 1 / rows); t.offset.set((i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows); if (!f.up) { t.needsUpdate = true; f.up = true; }
}

// ---------- animation ----------
function animEmployee(root, time, walk = 0, look = 0) {
  const G = root.userData.groups, s = Math.sin(time * 9) * walk;
  G.legL.rotation.x = s * 0.7; G.legR.rotation.x = -s * 0.7; G.armL.rotation.x = -s * 0.6; if (!root.userData.swing) G.armR.rotation.x = s * 0.6 - (root.userData.model.cubes.some((c) => c.n === "shaft") ? 0.5 : 0);
  G.body.position.y = 5 + Math.abs(Math.cos(time * 9)) * 0.5 * walk + Math.sin(time * 2) * 0.12 * (1 - walk);
  G.head.rotation.y = look; G.head.rotation.x = Math.sin(time * 1.3) * 0.03;
}
// idle sway → raise (wind-up) → slam → recover; returns the phase for effects
function animMurderer(root, time) {
  const G = root.userData.groups, c = time % 5.2; let ph = "idle", torso = Math.sin(time * 1.6) * 0.05, head = Math.sin(time * 1.1) * 0.12, hy = Math.sin(time * 0.7) * 0.2;
  if (c > 3.4 && c <= 4.1) { ph = "windup"; const k = (c - 3.4) / 0.7; torso = -0.45 * k; head = -0.6 * k; hy = 0; }
  else if (c > 4.1 && c <= 4.25) { ph = "slam"; const k = (c - 4.1) / 0.15; torso = -0.45 + 1.35 * k; head = -0.6 + 1.3 * k; hy = 0; }
  else if (c > 4.25) { ph = "recover"; const k = (c - 4.25) / 0.95; torso = 0.9 * (1 - k); head = 0.7 * (1 - k); hy = 0; }
  G.torso.rotation.x = torso; G.head.rotation.x = head; G.head.rotation.y = hy;
  return ph;
}

// ---------- the facility scene ----------
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07070a); scene.fog = new THREE.Fog(0x07070a, 60, 260);
const fac = facility(), facRoot = build(fac); scene.add(facRoot);
scene.add(new THREE.HemisphereLight(0xa8b0d0, 0x2a2a34, 1.25));
const blinkers = [];
for (const L of fac.lights) {
  let l;
  if (L.type === "spot") { l = new THREE.SpotLight(L.color, L.power * 2600, 170, 1.15, 0.7, 1.5); l.target.position.set(L.pos[0], 0, L.pos[2]); scene.add(l.target); if (L.shadow) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 4; l.shadow.camera.far = 80; } }
  else { l = new THREE.PointLight(L.color, L.power * 900, L.dist || 80, 1.6); if (L.blink) blinkers.push(l); }
  l.position.set(...L.pos); scene.add(l);
}
for (const s of fac.signs) { const p = textPlane(s.text, s.w, s.h, s.color); p.position.set(...s.pos); if (s.ry) p.rotation.y = s.ry; scene.add(p); }
const ceilings = [], cuts = []; facRoot.traverse((o) => { if (o.userData.cube?.ceil) ceilings.push(o); if (o.userData.cube?.cut) cuts.push(o); });
const solids = fac.cubes.filter((c) => c.solid).map((c) => ({ x0: c.f[0], x1: c.t[0], z0: c.f[2], z1: c.t[2] }));
const doorG = facRoot.userData.groups.door; let doorOpen = 0;
const doorL = doorG.children[0], doorR = doorG.children[1], dl0 = doorL.position.x, dr0 = doorR.position.x;
// people in the scene
const abno = build(murderer()); abno.position.set(120, 0.6, -60); scene.add(abno);
const npcA = build(employee({ hair: "pony", hairMat: "hairBlonde", weapon: "baton" })); npcA.position.set(40, 0, 30); scene.add(npcA);
const npcB = build(employee({ skin: "skin2", hair: "long", hairMat: "hairBlack", suit: "penitence", weapon: "penitence", crown: true })); npcB.position.set(214, 0, 30); npcB.rotation.y = -1.9; scene.add(npcB);
const bubble = textPlane("오늘은 조용하네요.", 34, 6, "#1a1420", "#f4f1e8"); scene.add(bubble);
const teleFx = fxPlane("telegraph", 0.9); teleFx.rotation.x = -Math.PI / 2; teleFx.position.set(120, 0.9, -40); scene.add(teleFx);
const slamFx = fxPlane("slam", 0.9); slamFx.position.set(120, 12, -40); scene.add(slamFx);
const peFx = fxPlane("pebox", 0.5); peFx.position.set(96.5, 24, 5); scene.add(peFx); fxPlay(peFx, true);
const hitFx = fxPlane("hit_RED", 0.6); scene.add(hitFx);
const allFx = [teleFx, slamFx, peFx, hitFx];

// ---------- cameras and input ----------
const cam = new THREE.PerspectiveCamera(70, 1, 0.5, 600); scene.add(cam);
const me = { x: 20, z: 24, yaw: -Math.PI / 2, pitch: -0.05, eye: 19 };
// the baton in hand (first person)
const hand = build(WEAPONS.baton()); hand.scale.setScalar(0.5); hand.position.set(5.6, -6.2, -9); hand.rotation.set(-0.5, 0.25, -0.35); cam.add(hand); let swing = 0;
hand.traverse((o) => { o.castShadow = false; });
const keys = {}; let mode = "fp", locked = false, drag = null, orbit = { yaw: 0.5, pitch: 0.95, dist: 190 }, touchMove = null;
addEventListener("keydown", (e) => { keys[e.code] = true; if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault(); });
addEventListener("keyup", (e) => { keys[e.code] = false; });
canvas.addEventListener("click", () => { if (mode !== "fp") return; if (!locked) { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* refused: drag to look */ } } swing = 0.28; });
document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; });
addEventListener("mousemove", (e) => { if (mode === "fp" && locked) { me.yaw -= e.movementX * 0.0026; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - e.movementY * 0.0026)); } });
canvas.addEventListener("pointerdown", (e) => {
  if (mode === "fp" && e.pointerType === "touch" && e.clientX < innerWidth / 2) { touchMove = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; return; }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener("pointermove", (e) => {
  if (touchMove && e.pointerId === touchMove.id) { touchMove.dx = (e.clientX - touchMove.x) / 50; touchMove.dy = (e.clientY - touchMove.y) / 50; return; }
  if (!drag || e.pointerId !== drag.id || locked) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (mode === "fp") { me.yaw -= dx * 0.005; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - dy * 0.005)); }
  else { orbit.yaw -= dx * 0.008; orbit.pitch = Math.max(0.15, Math.min(1.45, orbit.pitch + dy * 0.006)); }
});
addEventListener("pointerup", (e) => { if (touchMove && e.pointerId === touchMove.id) touchMove = null; if (drag && e.pointerId === drag.id) drag = null; });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); orbit.dist = Math.max(30, Math.min(320, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });

function blocked(x, z, r = 3.5) {
  for (const s of solids) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return true;
  if (doorOpen < 0.7 && x > 112 - r && x < 128 + r && z > -5 - r && z < 0 + r) return true;   // the unit's door while it is shut
  return false;
}
function walk(dt) {
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (keys.ArrowLeft) me.yaw += dt * 2; if (keys.ArrowRight) me.yaw -= dt * 2;
  if (touchMove) { f = -Math.max(-1, Math.min(1, touchMove.dy)); s = Math.max(-1, Math.min(1, touchMove.dx)); }
  const sp = (keys.ShiftLeft || keys.ShiftRight ? 62 : 38) * dt, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
  const dx = (-sin * f + cos * s) * sp, dz = (-cos * f - sin * s) * sp;
  if (!blocked(me.x + dx, me.z)) me.x += dx; if (!blocked(me.x, me.z + dz)) me.z += dz;
  return Math.hypot(f, s) > 0.1;
}

// ---------- turntable stage (models on their own) ----------
const stage = new THREE.Scene(); stage.background = new THREE.Color(0x101016);
stage.add(new THREE.HemisphereLight(0xb0b8d8, 0x202028, 1.1)); const key = new THREE.DirectionalLight(0xffeed0, 1.6); key.position.set(30, 60, 40); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 200 }); stage.add(key);
const disc = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 2, 40), new THREE.MeshLambertMaterial({ color: 0x2a2c36 })); disc.position.y = -1; disc.receiveShadow = true; stage.add(disc);
const stageCam = new THREE.PerspectiveCamera(40, 1, 0.5, 600), turn = new THREE.Group(); stage.add(turn);
const sets = {
  abno: () => { const m = build(murderer()); m.userData.kind = "abno"; return { items: [m], dist: 78, y: 15, label: "환상체 — 버려진 살인마 (팬 디자인). 묶인 채 무릎 꿇은 사람, 쇳덩이 머리를 들어 내려칩니다." }; },
  emp: () => {
    const a = build(employee({ hair: "short", hairMat: "hairBrown" })), b = build(employee({ skin: "skin2", hair: "pony", hairMat: "hairPink" })), c = build(employee({ skin: "skin3", hair: "long", hairMat: "hairBlack" }));
    a.position.x = -18; c.position.x = 18; for (const m of [a, b, c]) m.userData.kind = "emp";
    return { items: [a, b, c], dist: 74, y: 11, label: "직원 — 2~3등신 블록 캐릭터. 머리 모양·색·피부는 지금의 외형 편집과 같은 항목으로 바뀝니다." };
  },
  gear: () => {
    const e = build(employee({ skin: "skin", hair: "long", hairMat: "hairBlonde", suit: "penitence", weapon: "penitence", crown: true })); e.position.x = -16; e.userData.kind = "emp";
    const w = build(WEAPONS.penitence()); w.scale.setScalar(1.5); w.position.set(18, 6, 4); w.rotation.z = -0.25; w.userData.spin = true;
    const bt = build(WEAPONS.baton()); bt.scale.setScalar(1.3); bt.position.set(34, 4, 0); bt.rotation.z = 0.3;
    return { items: [e, w, bt], dist: 92, y: 11, label: "장비 — E.G.O 참회 (팬 디자인): 무기 · 방어구 · 가시관 기프트를 입은 모습과 무기 확대, 옆은 기본 제압봉." };
  },
};
let cur = null;
function show(name) {
  mode = name; document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("on", b.dataset.v === name));
  if (document.pointerLockElement) document.exitPointerLock?.();
  ceilings.forEach((c) => (c.visible = name === "fp")); cuts.forEach((c) => (c.visible = name === "fp")); hand.visible = name === "fp"; scene.fog.far = name === "fp" ? 260 : 900;
  turn.clear(); cur = null;
  if (sets[name]) { cur = sets[name](); cur.items.forEach((m) => turn.add(m)); orbit = { yaw: 0.6, pitch: 1.15, dist: cur.dist }; }
  if (name === "top") orbit = { yaw: 0, pitch: 0.95, dist: 230 };
  hint.textContent = name === "fp" ? "1인칭 — 화면을 클릭하면 마우스로 둘러봅니다 (Esc로 해제). WASD 이동 · Shift 달리기 · 클릭 공격. 터치: 왼쪽 끌기 이동, 오른쪽 끌기 시점. 격리실 문에 다가가면 열립니다."
    : name === "top" ? "위에서 보기 — 지금 게임과 비슷한 시점. 끌어서 돌리기 · 휠로 확대." : cur.label + " 끌어서 돌리기 · 휠로 확대.";
}
document.querySelectorAll("nav button[data-v]").forEach((b) => b.addEventListener("click", () => show(b.dataset.v)));
$("px").addEventListener("click", () => { pixel = !pixel; $("px").classList.toggle("on", pixel); resize(); });

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = pixel ? Math.max(1, Math.round(h / 300)) : 1 / Math.min(2, devicePixelRatio || 1);
  renderer.setSize(Math.round(w / k), Math.round(h / k), false);
  cam.aspect = stageCam.aspect = w / h; cam.updateProjectionMatrix(); stageCam.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);

// ---------- loop ----------
let last = performance.now(), time = 0, lastPh = "idle", npcDir = 1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  for (const f of allFx) fxStep(f, dt);
  if (mode === "fp" || mode === "top") {
    const moving = mode === "fp" ? walk(dt) : false;
    // door: opens when someone stands near it
    const near = mode === "fp" && Math.hypot(me.x - 120, me.z + 2) < 30; doorOpen += ((near ? 1 : 0) - doorOpen) * Math.min(1, dt * 5);
    doorL.position.x = dl0 - 7.4 * doorOpen; doorR.position.x = dr0 + 7.4 * doorOpen;
    for (const l of blinkers) l.intensity = (Math.floor(time * 2) % 2 ? 1 : 0.15) * 800;
    // the abnormality's attack cycle with PixelFX
    const ph = animMurderer(abno, time);
    if (ph !== lastPh) { if (ph === "windup") fxPlay(teleFx); if (ph === "recover") { fxPlay(slamFx); } lastPh = ph; }
    // a colleague pacing the corridor, another standing by the lockers
    npcA.position.x += npcDir * 14 * dt; if (npcA.position.x > 92) npcDir = -1; if (npcA.position.x < 28) npcDir = 1; npcA.rotation.y = npcDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    animEmployee(npcA, time, 1); animEmployee(npcB, time, 0, Math.sin(time * 0.6) * 0.7);
    bubble.position.set(npcA.position.x, 30, npcA.position.z); bubble.visible = time % 9 < 4 && (mode !== "fp" || Math.hypot(me.x - npcA.position.x, me.z - npcA.position.z) < 90);
    if (mode === "fp") {
      cam.fov = 70; cam.updateProjectionMatrix();
      cam.position.set(me.x, me.eye + (moving ? Math.abs(Math.sin(time * 9)) * 0.5 : 0), me.z); cam.rotation.set(me.pitch, me.yaw, 0, "YXZ");
      if (swing > 0) { swing -= dt; const k = 1 - swing / 0.28; hand.rotation.x = -0.5 - Math.sin(k * Math.PI) * 1.1; hand.position.z = -9 - Math.sin(k * Math.PI) * 2; if (k > 0.4 && !hitFx.visible && swing > 0.1) { const d = new THREE.Vector3(0, 0, -14).applyEuler(cam.rotation); hitFx.position.copy(cam.position).add(d); hitFx.lookAt(cam.position); fxPlay(hitFx); } }
      else { hand.rotation.x = -0.5 + Math.sin(time * 2) * 0.02; hand.position.z = -9; hand.position.y = -6.2 + (moving ? Math.sin(time * 9) * 0.25 : 0); }
      bubble.lookAt(cam.position);
    } else {
      cam.fov = 38; cam.updateProjectionMatrix();
      const t = new THREE.Vector3(134, 0, -22), y = Math.sin(orbit.pitch) * orbit.dist, r = Math.cos(orbit.pitch) * orbit.dist;
      cam.position.set(t.x + Math.sin(orbit.yaw) * r, y, t.z + Math.cos(orbit.yaw) * r); cam.lookAt(t); bubble.lookAt(cam.position);
    }
    slamFx.lookAt(cam.position.x, slamFx.position.y, cam.position.z);
    renderer.render(scene, cam);
  } else if (cur) {
    if (!drag) orbit.yaw += dt * 0.35;
    for (const m of cur.items) { if (m.userData.kind === "emp") animEmployee(m, time, 1); else if (m.userData.kind === "abno") animMurderer(m, time); if (m.userData.spin) m.rotation.y = time * 0.8; }
    const y = Math.cos(orbit.pitch) * orbit.dist, r = Math.sin(orbit.pitch) * orbit.dist;
    stageCam.position.set(Math.sin(orbit.yaw) * r, cur.y + y, Math.cos(orbit.yaw) * r); stageCam.lookAt(0, cur.y, 0);
    renderer.render(stage, stageCam);
  }
  requestAnimationFrame(frame);
}
resize(); show(location.hash === "#top" ? "top" : ["#abno", "#emp", "#gear"].includes(location.hash) ? location.hash.slice(1) : "fp");
requestAnimationFrame(frame);
window.__p3d = { me, show, scene, cam };
