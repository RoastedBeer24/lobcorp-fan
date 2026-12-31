// First-person 3D view of the facility. The game itself (rules, AI, collisions, networking, DOM UI) is unchanged and
// keeps running in the Phaser scene; this only draws the same state from the player's eyes and turns mouse / touch
// into looking around. World x → x, world y → z, 16 units per tile. Loaded on demand (three.js).
import * as THREE from "three";
import { buildFloor, textPlane, WALL_H } from "./world.js";
import { employeeModel, poseEmployee, murdererModel, poseMurderer, weaponModel, giftModel, lookSig, setWeaponStage, setSuitStage } from "./kit.js";
import "./icons.js";
import { initSoftCursor } from "../ui/softcursor.js";
import { DEPT_PAL } from "./tex.js";
import { ABNO3D, BREACH3D } from "./abnos.js";
import { FpRig, streakMesh } from "./fp.js";
import { T, FLOOR_H, MAP, MAP_W, UNIT_SLOTS, UNITS_PER_FLOOR, floorOf, MAIN_F } from "../scenes/layout.js";
import { FXDEF, FX_VARIANTS } from "../scenes/consts.js";
import { MOVESETS, RESOURCES, resStage, maxHp, maxSp } from "../game/rules.js";
import { zoneRect } from "../scenes/sys/radio.js";

const EYE = 21, RES_H = 500;
const POST = {
  uniforms: { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.4 }, far: { value: 700 }, hurt: { value: 0 }, charm: { value: 0 }, fade: { value: 0 }, alarm: { value: 0 }, time: { value: 0 }, flash: { value: new THREE.Vector4(0, 0, 0, 0) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  // ink outlines from depth edges, a vignette, a red pulse when hurt or while an alarm is on
  fragmentShader: `varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px; uniform float near, far, hurt, charm, fade, alarm, time; uniform vec4 flash;
    float lin(vec2 uv){ float z = max(0., (texture2D(tD, uv).x - 0.1) / 0.9) * 2. - 1.; /* the world's depth sits in 0.1..1, my hands and weapon in front of it */ return 2. * near * far / (far + near - z * (far - near)); }
    void main(){
      vec3 c = texture2D(tC, vUv).rgb; float d = lin(vUv);
      float e = abs(lin(vUv + vec2(px.x, 0.)) - d) + abs(lin(vUv - vec2(px.x, 0.)) - d) + abs(lin(vUv + vec2(0., px.y)) - d) + abs(lin(vUv - vec2(0., px.y)) - d);
      float a = 3. + d * 0.07;   // only real silhouettes (a body against the room), never the folds of one model: those flickered
      float edge = smoothstep(a, a * 1.8, e) * (1. - smoothstep(110., 230., d));
      c *= 1. - 0.8 * edge;
      float r = length(vUv - .5), v = smoothstep(0.78, 0.3, r);
      c *= mix(0.62, 1., v);
      c += vec3(0.5, 0.02, 0.02) * (1. - v) * (hurt + alarm * (0.25 + 0.2 * sin(time * 6.)));
      c += vec3(0.95, 0.4, 0.62) * (1. - v) * (1. - v) * charm * (0.42 + 0.14 * sin(time * 3.));   // drawn to the cherry tree: the rim of the world turns pink
      c += flash.rgb * flash.a * (0.35 + 0.65 * (1. - v));   // a hit of weight: the weapon's colour for a few frames, strongest at the rim
      gl_FragColor = vec4(c * (1. - fade), 1.);
      #include <colorspace_fragment>
    }`,
};

export class View3D {
  constructor(scene) {
    const s = (this.s = scene); this.active = true;
    const host = document.getElementById("game"), cv = (this.canvas = document.createElement("canvas"));
    cv.id = "view3d"; cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;touch-action:none;cursor:crosshair;display:block";
    host.appendChild(cv); s.game.canvas.style.display = "none";
    this.aim = document.createElement("div"); this.aim.className = "aim"; host.appendChild(this.aim);   // the point attacks and looks go to
    this.lite = !!navigator.webdriver && !/view=3d/.test(location.search);   // automated tests: a tiny picture, a few frames a second
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: "high-performance" });
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x060608); this.scene.fog = new THREE.Fog(0x060608, 90, 360);
    this.cam = new THREE.PerspectiveCamera(72, 1, 0.4, 700); this.scene.add(this.cam);
    this.hemi = new THREE.HemisphereLight(0xb8b8c0, 0x34343c, 1.05); this.scene.add(this.hemi);
    this.lights = Array.from({ length: 7 }, () => { const l = new THREE.PointLight(0xffffff, 0, 150, 1); this.scene.add(l); return l; });
    this.target = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4), magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    this.postMat = new THREE.ShaderMaterial(POST); this.postScene = new THREE.Scene(); this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));
    this.floors = {}; this.curFloor = -1; this.yaw = 0; this.pitch = 0; this.locked = false;
    this.ents = new Map(); this.brs = new Map(); this.abnos = {}; this.bubbles = new Map(); this.fxs = []; this.texts = []; this.zones = new Map(); this.corpses = [];
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.tex = new THREE.TextureLoader(); this.fxBase = {}; this.preloadFx(); this.hp = null; this.hurt = 0;
    this.bindInput(); this.buildMinimap(); this.fp = new FpRig(this);
    new ResizeObserver(() => this.resize()).observe(cv); this.resize();
    s.events.on("postupdate", (t, d) => this.update(t, d));
    s.fpDir = () => (this.active ? { x: -Math.sin(this.yaw), y: -Math.cos(this.yaw) } : null);
  }
  resize() {
    const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2, k = Math.max(1, h / (this.lite ? 48 : RES_H)), W = Math.round(w / k), H = Math.round(h / k);
    this.r.setSize(W, H, false); this.target.setSize(W, H); this.postMat.uniforms.px.value.set(1 / W, 1 / H);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // ---------- input: mouse look (pointer lock), touch drag look, attack with the mouse button ----------
  bindInput() {
    const cv = this.canvas, s = this.s; let drag = null;
    cv.addEventListener("mousedown", (e) => {
      if (s.ui.modalOpen || s.ui.consoleOpen) return;
      if (!this.locked) { try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: drag to look */ } }
      if (!this.locked) return;
      if (e.altKey && e.button === 0) s.startHeavy(); else if (e.altKey && e.button === 2) s.useSkill(); else if (e.button === 2) s.aiming = !!s.moveset?.(s.G?.employee).ammo; else if (e.button === 0) s.atkHeld = true;   // right button alone: aim a gun
    });
    addEventListener("mouseup", (e) => { if (e.button === 2) s.aiming = false; else s.atkHeld = false; });
    document.addEventListener("pointerlockchange", () => { this.locked = document.pointerLockElement === cv; });
    this.soft = initSoftCursor({ isLocked: () => this.locked, wants: () => !!s.ui.modalOpen && s.settings.softCursor !== false });
    addEventListener("mousemove", (e) => { if (this.locked && !this.soft.on && !s.ui.consoleOpen) this.look(e.movementX * 0.0025, e.movementY * 0.0025); });
    cv.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || !this.locked) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, mouse: e.pointerType === "mouse" && e.button === 0 }; });
    addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id || this.locked) return; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); this.look((e.clientX - drag.x) * 0.006, (e.clientY - drag.y) * 0.006); drag.x = e.clientX; drag.y = e.clientY; });
    // where the mouse cannot be captured (some embedded frames): drag to look, a plain click attacks
    addEventListener("pointerup", (e) => { if (!drag || e.pointerId !== drag.id) return; if (drag.mouse && drag.moved < 5 && !this.locked && !s.ui.modalOpen) e.altKey ? s.startHeavy() : s.startSwing(s.player.x + (s.fpDir().x >= 0 ? 10 : -10)); drag = null; });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    addEventListener("keydown", (e) => { if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "")) return; if (e.code === "ArrowLeft" && !s.settings.arrows) this.yaw += 0.08; if (e.code === "ArrowRight" && !s.settings.arrows) this.yaw -= 0.08; });
  }
  look(dx, dy) { if (this.s.state.dead) return; this.yaw -= dx; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy)); }
  // walking input (screen-relative) → world axes
  rotateInput(vx, vy) { const f = -vy, r = vx, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); return [-sn * f + cs * r, -cs * f - sn * r]; }

  // ---------- effects (PixelFX sheets as billboards) and floating texts, called by the scene ----------
  fx(name, x, y, o) {
    const def = FXDEF[name]; if (!def) return;
    const vs = FX_VARIANTS[name], v = vs ? (vs.includes(String(o.v)) ? String(o.v) : vs[0]) : null, key = v ? `fx_${name}_${v}` : `fx_${name}`, [frames, fw, fh] = def;
    const base = (this.fxBase[key] ||= this.tex.load(`assets/fx/${key}.png`)), t = base.clone(); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    const flat = name === "telegraph" || name === "radio_burst" || name === "soda_wave";
    let m;
    if (flat) { m = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.5, y); }
    else { m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); const k = name === "pillar" ? WALL_H / fh : 0.8 * (o.k || 1); m.scale.set(fw * k * (o.flip && name === "slash" ? -1 : 1), fh * k, 1); m.position.set(x, name === "pillar" ? WALL_H * 0.42 : name === "slam" || name === "run" || name === "dash" || name === "lift" || name === "shield" || name === "stage" ? fh * 0.4 : name === "slash" || name === "devour" ? 15 : 13, y); if (o.h != null) m.position.y = o.h;
      // o.a: the effect's height as a share of the view (my own blows land a few steps from my eye: sized by the world they
      // would fill the screen), whatever the distance
      if (o.a) { const d = Math.max(3, m.position.distanceTo(this.cam.position)), hh = o.a * 1.45 * d, sg = Math.sign(m.scale.x) || 1; m.scale.set((fw / fh) * hh * sg, hh, 1); }
      if (o.c != null) m.material.color.set(o.c); if (o.r) m.material.rotation = o.r; if (name === "slash" || name === "finisher" || name === "pillar" || name === "stage" || name === "splash" || name === "muzzle") { m.material.blending = THREE.AdditiveBlending; }
      if (o.op != null) m.material.opacity = o.op;
      // on a body's surface and not lost inside the model — but never through a wall or a pane: drawn with depth, a
      // little nearer the eye than where it happened
      if (!o.a && /^(hit|devour|sink|bleed|tremor|tremorburst|parry|slash|finisher|splash|stage)$/.test(name)) { const to = this.cam.position.clone().sub(m.position), d = to.length(); if (d > 1) m.position.addScaledVector(to, Math.min(7, d * 0.45) / d); } }
    // my own blow's effects go on the camera's layer, in front of my weapon (the weapon is always drawn over the world)
    if (o.a && !flat) { this.cam.updateMatrixWorld(); this.cam.worldToLocal(m.position); m.material.depthTest = false; m.renderOrder = 12; this.cam.add(m); }
    else { m.renderOrder = 5; this.dyn.add(m); }
    this.fxs.push({ m, t, base, frames, fw, fh, age: -(o.wait || 0) }); if (o.wait) m.visible = false;
  }
  // the regenerator: its liquid stands as high as the gauge; when the gauge empties the room gets the gas
  syncRegen(F, f, t, dt) {
    const s = this.s, k = Math.max(0, Math.min(1, (s.regen?.[f] || 0) / (s.regenMs?.(f) || 15000))), L = F.regenLiq; if (!L) return;
    // let out: the level does not vanish, it drains (and the gas goes into the room as it does)
    if (F._rk > 0.8 && k < 0.2) { const M = MAIN_F(f); for (let i = 0; i < 7; i++) this.fx("gas", M.x1 + 16 + Math.random() * (M.x2 - M.x1 - 32), M.y1 + 20 + Math.random() * (M.y2 - M.y1 - 40), { c: 0x58f0a0, k: 1.5 + Math.random() * 0.6, op: 0.28, h: 17, wait: i * 0.07 }); }
    F._rk = k; const draining = L.shown > k + 0.02; L.shown = draining ? Math.max(k, L.shown - dt * 1.3) : k;
    const U = L.liq.material.uniforms; U.level.value = 23 * L.shown; U.t.value = t; U.amp.value += ((draining ? 0.75 : 0.22) - U.amp.value) * Math.min(1, dt * 4); L.liq.visible = L.shown > 0.01;
  }
  // every effect sheet loaded ahead: an effect's first frames are its point (a parry's flash), a sheet still loading loses them
  preloadFx() { for (const name of Object.keys(FXDEF)) for (const v of FX_VARIANTS[name] || [null]) { const key = v ? `fx_${name}_${v}` : `fx_${name}`; this.fxBase[key] ||= this.tex.load(`assets/fx/${key}.png`); } }
  // an effect that is mine (SELF_FX): played in front of the camera, low in the middle of the view, in the effect's colour
  fxCam(name, o = {}) {
    const def = FXDEF[name]; if (!def) return; const [frames, fw, fh] = def, key = `fx_${name}`;
    const base = (this.fxBase[key] ||= this.tex.load(`assets/fx/${key}.png`)), t = base.clone(); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, blending: name === "shield" || name === "drink" ? THREE.NormalBlending : THREE.AdditiveBlending }));
    const L = { stage: [0, -2, -9, 0.27], shield: [0, -1.2, -9, 0.27], drink: [-0.4, -2.6, -8.5, 0.16], parry: [0.6, -1.2, -9.5, 0.2] }[name] || [0, -2, -9, 0.2];
    m.scale.set(fw * L[3], fh * L[3], 1); m.position.set(L[0], L[1], L[2]); if (o.c != null) m.material.color.set(o.c); m.renderOrder = 12; this.cam.add(m); this.fxs.push({ m, t, base, frames, fw, fh, age: 0 });
  }
  // a short wash of colour over the picture (big hits, stage-ups, skills)
  flash(color, k = 0.3) { const c = new THREE.Color(color); this.postMat.uniforms.flash.value.set(c.r, c.g, c.b, Math.max(this.postMat.uniforms.flash.value.w, k)); }
  floatText(x, z, str, color = "#e8e6e0", size = 1) {
    const p = textPlane(str, Math.max(12, str.length * 4.4), 6.4, color, "none", 10), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.material.map, transparent: true, depthTest: false }));
    sp.position.set(x, 24, z); sp.renderOrder = 9; this.dyn.add(sp); this.texts.push({ m: sp, age: 0, w: p.geometry.parameters.width * size, h: 6.4 * size, big: size > 1.05 });
  }

  // ---------- minimap (the overview the top-down view used to give) ----------
  buildMinimap() {
    const c = (this.mini = document.createElement("canvas")); c.width = MAP_W * 4; c.height = FLOOR_H * 4; c.id = "mini3d";
    c.style.cssText = "position:absolute;right:6px;top:6px;width:" + MAP_W * 4 + "px;height:" + FLOOR_H * 4 + "px;image-rendering:pixelated;border:1px solid #3a3b48;background:#0c0c10cc;z-index:2;pointer-events:none";
    document.getElementById("stage").appendChild(c);
    const x = (this.cross = document.createElement("div")); x.style.cssText = "position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#e8e6e0aa;z-index:2;pointer-events:none"; 
  }
  drawMinimap(f) {
    const g = this.mini.getContext("2d"), s = this.s, r0 = f * FLOOR_H, k = 4 / T, oy = r0 * T;
    g.clearRect(0, 0, this.mini.width, this.mini.height);
    for (let y = 0; y < FLOOR_H; y++) for (let x = 0; x < MAP_W; x++) { const ch = MAP[r0 + y][x]; if (ch === "#") continue; g.fillStyle = ch === "E" ? "#f0b429" : ch === "c" ? "#23252e" : ch === "D" ? "#5a5f70" : "#34374a"; g.fillRect(x * 4, y * 4, 4, 4); }
    for (let i = f * UNITS_PER_FLOOR; i < (f + 1) * UNITS_PER_FLOOR; i++) { const u = s.units[i]; if (!u?.data) continue; g.fillStyle = (u.breach && !u.breach.hidden) ? "#ff4030" : u.melt ? (Math.floor(performance.now() / 300) % 2 ? "#ff4030" : "#7a1c18") : u.user || u.busy ? "#4fd17a" : "#8a8c9c"; g.fillRect(u.slot.door.x * k - 3, (u.slot.door.y - oy) * k - 3, 6, 6); }
    const dot = (o, c, r = 2) => { g.fillStyle = c; g.fillRect(o.x * k - r / 2, (o.y - oy) * k - r / 2, r, r); };
    for (const a of this.people()) if (a.alive !== false && floorOf(a) === f && s.visibleToMe(a)) dot(a, a.panic ? "#e8574a" : a.isClerk ? "#8a8c9c" : "#e8e6e0");
    for (const b of this.breachList()) if (b.alive !== false && !b.hidden && floorOf(b) === f && s.visibleToMe(b)) dot(b, "#ff4030", 4);
    const p = s.player; g.save(); g.translate(p.x * k, (p.y - oy) * k); g.rotate(-this.yaw); g.fillStyle = "#f0b429"; g.beginPath(); g.moveTo(0, -4); g.lineTo(3, 3); g.lineTo(-3, 3); g.fill(); g.restore();
  }
  breachList() { const s = this.s; return s.isClient ? [...(s.brPuppets?.values() || [])] : s.breachers || []; }
  people() { const s = this.s; return s.isClient ? [...(s.puppets?.values() || [])] : s.agents || []; }

  // ---------- per frame ----------
  floorData(f) { if (!this.floors[f]) { const d = buildFloor(f); d.group.visible = false; this.scene.add(d.group); this.floors[f] = d; } return this.floors[f]; }
  update(time, delta) {
    const s = this.s; if (!this.active || !s.player) return;
    const dt = Math.min(0.05, delta / 1000), t = time / 1000, p = (s.state.dead && s.spectateTarget?.()) || s.player, f = floorOf(p), e = s.G?.employee;   // dead in co-op: through a living colleague's eyes
    if (s.ui.modalOpen && this.locked && s.settings.softCursor === false) document.exitPointerLock?.();   // (else the game's own cursor points inside windows: ui/softcursor.js)
    this.soft?.sync();
    if (f !== this.curFloor) {
      if (this.floors[this.curFloor]) this.floors[this.curFloor].group.visible = false;
      this.curFloor = f; this.floorData(f).group.visible = true;
      const P = DEPT_PAL[f % 4]; this.hemi.color.setHex(P.amb); this.scene.fog.color.setHex(P.fog); this.scene.background.setHex(P.fog);
    }
    const F = this.floorData(f);
    this.syncRegen(F, f, t, dt);
    // camera
    const working = s.state.working && s.state.unit;
    void working;
    const moving = p.body && (Math.abs(p.body.velocity.x) + Math.abs(p.body.velocity.y) > 5), bob = moving && !s.state.dead ? Math.abs(Math.sin(t * 9)) * 0.5 : 0;
    this.deadK = (this.deadK || 0) + ((s.state.dead ? 1 : 0) - (this.deadK || 0)) * Math.min(1, dt * 3);
    const O = this.fp.off;
    this.cam.position.set(p.x, EYE + bob + O.y - this.deadK * 15, p.y);
    this.kick = Math.max(0, (this.kick || 0) - dt * 4);
    { const fd = s.fpDir(), p = s.player, hot = !!fd && (s.breachers || []).some((b) => { if (!b.alive) return false; const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); return d < 44 && (dx * fd.x + dy * fd.y) / (d || 1) > 0.8; });
      this.aim.className = "aim" + (hot ? " hot" : ""); this.aim.style.display = s.started && !s.state.dead && !s.ui.modalOpen && !document.body.classList.contains("mobile") ? "" : "none"; }
    const shake = (s.state.panic ? Math.sin(t * 23) * 0.03 : 0) + Math.sin(t * 60) * 0.05 * this.kick;
    this.cam.rotation.set(this.pitch * (1 - this.deadK) - this.deadK * 0.9 + shake + O.pitch, this.yaw + shake + O.yaw + (O.spin || 0), this.deadK * 0.5 + O.roll, "YXZ");
    this.cam.fov += ((s.dash && time < s.dash.until ? 84 : 72) + O.fov - this.cam.fov) * Math.min(1, dt * 14); this.cam.updateProjectionMatrix();
    if (e) { if (this.hp != null && e.hp < this.hp - 0.01) this.hurt = 1; this.hp = e.hp; } this.hurt = Math.max(0, this.hurt - dt * 2);
    // lights: the nearest lamps of this floor take the light pool
    const near = F.lamps.map((l) => ({ l, d: Math.hypot(l.x - p.x, l.z - p.y) })).sort((a, b) => a.d - b.d).slice(0, this.lights.length);
    this.lights.forEach((L, i) => { const n = near[i]; if (!n) { L.intensity = 0; return; } L.position.set(n.l.x, n.l.y, n.l.z); L.color.setHex(n.l.color); L.intensity = n.l.weak ? 11 : 44; L.distance = n.l.weak ? 70 : 190; });
    // units: doors, signs, warning lamps, the abnormality inside
    let alarm = 0;
    for (let i = f * UNITS_PER_FLOOR; i < (f + 1) * UNITS_PER_FLOOR; i++) {
      const u = s.units[i], d = F.doors[i], sl = UNIT_SLOTS[i]; if (!u || !d) continue;
      const open = u.doorOpen ? 1 : 0;
      d.open += (open - d.open) * Math.min(1, dt * 7); d.L.position.x = d.x0 - d.w * 0.92 * d.open; d.R.position.x = d.x0 + d.w + d.w * 0.92 * d.open;
      const D = u.data, blink = Math.floor(t * 3) % 2;
      if (D && (u.melt || (u.breach && !u.breach.hidden))) alarm = 1;
      F.warn[i].material.color.setHex(D && (u.melt || (u.breach && !u.breach.hidden)) ? (blink ? 0xff4030 : 0x551512) : 0x33100e);
      const w = u.workInfo;
      F.signs[i].userData.set(!D ? "비어 있음" : (u.breach && !u.breach.hidden) ? `${D.code} 탈출!` : u.melt ? `${D.code} 폭주 ${Math.ceil(((typeof u.melt === "object" ? u.melt.left : +u.melt) || 0) / 1000)}초` : w ? `${D.code} PE ${w.pe} NE ${w.ne}/${w.max}` : D.code, !D ? "#6a6c7c" : (u.breach && !u.breach.hidden) || u.melt ? "#ff5040" : w ? "#4fd17a" : "#f0b429");
      this.syncAbno(i, u, sl, t);
      const hot = D && !!u.melt; let mf = (this.meltFx ||= {})[i];
      if (hot && !mf) { mf = this.meltFx[i] = new THREE.Mesh(new THREE.PlaneGeometry(sl.rect.x2 - sl.rect.x1 - 2, 7 * T - 2), new THREE.MeshBasicMaterial({ color: 0xff2818, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })); mf.rotation.x = -Math.PI / 2; mf.position.set((sl.rect.x1 + sl.rect.x2) / 2, 0.5, sl.abno.y + (sl.top ? 12 : -12)); mf.renderOrder = 3; this.dyn.add(mf); }
      if (mf) { mf.visible = hot; if (hot) mf.material.opacity = Math.random() < 0.06 ? 0.5 : 0.2 + 0.12 * Math.sin(t * 7); }
    }
    for (const k of Object.keys(this.abnos)) if (Math.floor(k / UNITS_PER_FLOOR) !== f) this.abnos[k].o.visible = false;
    this.syncPeople(t, dt, f); this.syncBreachers(t, dt, f, time); this.syncBubbles(); this.syncZones(f, t); this.syncCorpses(f);
    // effects and floating texts
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const x = this.fxs[i], img = x.base.image; if (!img?.width) continue; x.age += dt; if (x.age < 0) continue; x.m.visible = true;
      if (!x.up) { x.t.needsUpdate = true; x.up = true; }
      const fr = Math.floor(x.age * 30); if (fr >= x.frames) { x.m.removeFromParent(); x.m.material.dispose(); x.t.dispose(); this.fxs.splice(i, 1); continue; }
      const cols = Math.floor(img.width / x.fw), rows = Math.ceil(x.frames / cols); x.t.repeat.set(1 / cols, 1 / rows); x.t.offset.set((fr % cols) / cols, 1 - (Math.floor(fr / cols) + 1) / rows);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) { const x = this.texts[i]; x.age += dt; const life = x.big ? 1.15 : 0.9, pop = 1 + (x.big ? 0.7 : 0.35) * Math.max(0, 1 - x.age / 0.14);   // numbers punch out, then settle and rise
      const dk = Math.max(0.2, Math.min(1, x.m.position.distanceTo(this.cam.position) / 46)); x.m.scale.set(x.w * pop * dk, x.h * pop * dk, 1); x.m.position.y += dt * (x.age < 0.14 ? 26 : 6); x.m.material.opacity = Math.max(0, Math.min(1, (life - x.age) / 0.35)); if (x.age > life) { this.dyn.remove(x.m); x.m.material.map.dispose(); x.m.material.dispose(); this.texts.splice(i, 1); } }
    this.fp.update(time, dt, moving, t);
    if (time > (this._miniT || 0)) { this._miniT = time + 150; this.drawMinimap(f); }
    this.cross.style.display = s.started && !s.ui.modalOpen ? "block" : "none"; this.mini.style.display = s.started ? "block" : "none";
    // render with the post pass
    this.syncWork(t); this.syncFx3(time);
    if (this.lite && (this._fr = (this._fr || 0) + 1) % 6) return;
    this.syncCctv(F, f, p);
    const U = this.postMat.uniforms; U.tC.value = this.target.texture; U.tD.value = this.target.depthTexture; this.fade = Math.max(0, (this.fade || 0) - dt * 2.5); U.hurt.value = this.hurt * 0.8; U.charm.value += ((this.s.state.captive ? 1 : this.s.state.asleep ? 0.7 : 0) - U.charm.value) * Math.min(1, dt * 4); U.fade.value = Math.min(1, this.fade * 2); U.alarm.value = alarm; U.time.value = t; U.flash.value.w = Math.max(0, U.flash.value.w - dt * 2.6);
    // two passes into one picture: the world in the far nine tenths of the depth range, then my own hands, weapon and
    // camera effects in the near tenth — so they are never lost inside whatever I am standing against
    { const gl = this.r.getContext(), kids = this.cam.children, world = this.scene.children.filter((c) => c !== this.cam && !c.isLight), bg = this.scene.background;
      this.r.setRenderTarget(this.target); const kv = kids.map((c) => c.visible); kids.forEach((c) => { c.visible = false; }); gl.depthRange(0.1, 1); this.r.render(this.scene, this.cam);
      kids.forEach((c, i) => { c.visible = kv[i]; }); const wv = world.map((c) => c.visible); world.forEach((c) => { c.visible = false; }); this.scene.background = null; this.r.autoClear = false; gl.depthRange(0, 0.1); this.r.render(this.scene, this.cam);
      gl.depthRange(0, 1); this.r.autoClear = true; this.scene.background = bg; world.forEach((c, i) => { c.visible = wv[i]; }); }
    this.r.setRenderTarget(null); this.r.render(this.postScene, this.postCam);
  }
  // the markers of the work being done (game/workact.js): the spot to go to, the circling companion marker and its
  // ring, the part to watch or strike, the floor about to be struck
  syncWork(t) {
    const c = this.s.workAct?.cur, W = (this.wk ||= (() => {
      const flat = (geo, color) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; this.dyn.add(m); return m; };
      const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = 32; g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeRect(5, 5, 22, 22); g.fillStyle = "#fff"; g.fillRect(14, 0, 4, 9); g.fillRect(14, 23, 4, 9); g.fillRect(0, 14, 9, 4); g.fillRect(23, 14, 9, 4);
      const tx = new THREE.CanvasTexture(cv); tx.magFilter = tx.minFilter = THREE.NearestFilter;
      const ret = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); ret.renderOrder = 9; this.dyn.add(ret);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 1.2), new THREE.MeshBasicMaterial({ color: 0x58f090, transparent: true, opacity: 0.35, depthWrite: false })); this.dyn.add(beam);
      return { spot: flat(new THREE.RingGeometry(4.5, 7, 20), 0x58f090), ring: flat(new THREE.RingGeometry(0.97, 1, 48), 0xf0b429), zone: flat(new THREE.CircleGeometry(1, 24), 0xff3020), ret, beam };
    })());
    W.spot.visible = W.beam.visible = !!c?.mark; W.ring.visible = !!c?.ring; W.ret.visible = !!c?.target; W.zone.visible = !!c?.zone;
    if (!c) return;
    if (c.mark) { const ok = c.mark.ok !== false, col = c.workId === "attachment" ? (c.mark.ok ? 0x58f090 : 0xf0b429) : 0x58f090; W.spot.position.set(c.mark.x, 0.5, c.mark.y); W.spot.material.color.setHex(col); W.spot.scale.setScalar(1 + Math.sin(t * 6) * 0.08); W.beam.position.set(c.mark.x, 15, c.mark.y); W.beam.material.color.setHex(col); void ok; }
    if (c.ring) { W.ring.position.set(c.ring.x, 0.45, c.ring.y); W.ring.scale.setScalar(c.ring.r); }
    if (c.target) { const k = c.target.ok ? 5 : 6.5 + Math.sin(t * 8) * 0.5; W.ret.position.set(c.target.x, c.target.h, c.target.y); W.ret.scale.set(k, k, 1); W.ret.material.color.setHex(c.target.ok ? 0x58f090 : c.workId === "repression" ? 0xff5040 : 0xf0b429); }
    if (c.zone) { W.zone.position.set(c.zone.x, 0.55, c.zone.y); W.zone.scale.setScalar(c.zone.r); W.zone.material.opacity = 0.3 + 0.5 * Math.min(1, c.zone.k || 0); }
  }
  // CCTV: while you stand in a control room, its screens show this department's units, one refreshed per frame
  syncCctv(F, f, p) {
    const s = this.s, tx = p.x / T, ty = p.y / T - f * FLOOR_H; if (!(tx > 1 && tx < 10 && ty > 1 && ty < 8)) return;
    this.cctvCam ||= new THREE.PerspectiveCamera(74, 1.6, 0.5, 400);
    const n = (this._cctvN = ((this._cctvN || 0) + 1) % F.cctv.length), c = F.cctv[n], sl = UNIT_SLOTS[c.i], u = s.units[c.i];
    if (!c.rt) { c.rt = new THREE.WebGLRenderTarget(176, 110, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }); c.scr.material.map = c.rt.texture; c.scr.material.color.setHex(0xb8ffd8); c.scr.material.needsUpdate = true; }
    c.tag.userData.set(u?.data ? `${u.data.code}${(u.breach && !u.breach.hidden) ? " 탈출" : ""}` : "— 비어 있음 —", (u?.breach && !u.breach.hidden) ? "#ff5040" : "#58f090");
    const back = sl.top ? sl.rect.y1 + T + 3 : sl.rect.y2 - T - 3, cam = this.cctvCam;   // high on the wall behind the door, looking down the room
    cam.position.set(sl.abno.x + 44, 37, sl.top ? sl.rect.y2 - 2 * T - 4 : sl.rect.y1 + 2 * T + 4); cam.lookAt(sl.abno.x, 13, (sl.abno.y + back) / 2);
    const hi = this.hemi.intensity, hv = this.fp.rig.visible; this.hemi.intensity = 2.6; this.fp.rig.visible = false; const fog = this.scene.fog; this.scene.fog = null;
    c.scr.visible = false;   // a screen never films itself
    this.r.setRenderTarget(c.rt); this.r.render(this.scene, cam); this.r.setRenderTarget(null); c.scr.visible = true;
    this.hemi.intensity = hi; this.fp.rig.visible = hv; this.scene.fog = fog;
  }
  // effects of skills and heavy moves in the world: a pillar of light, a burst
  syncFx3(time) {
    const s = this.s, q = s._fx3; if (q?.length) { for (const f of q.splice(0)) {
      const col = f.kind === "pillar" ? 0xffe080 : f.c || 0xe8e6e0, mk = (geo, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      if (f.kind === "tracer") { const dx = f.x2 - f.x, dz = f.y2 - f.y, L = Math.hypot(dx, dz) || 1, m = streakMesh(col, 1.6); m.position.set(f.x, 15.5, f.y); m.rotation.y = Math.atan2(dx, dz); m.scale.z = L; this.dyn.add(m); (this.fx3s ||= []).push({ g: m, at: time, life: 110, kind: "tracer" }); continue; }
      if (f.kind === "pillar") this.fx("pillar", f.x, f.y, {}); else this.fx("finisher", f.x, f.y, { c: col, k: 1.5 }); } }
    for (let i = (this.fx3s ||= []).length - 1; i >= 0; i--) { const x = this.fx3s[i], k = (time - x.at) / x.life; if (k >= 1) { this.dyn.remove(x.g); x.g.userData.mat.dispose(); this.fx3s.splice(i, 1); continue; }
      x.g.userData.mat.opacity = 1 - k; }
  }
  syncAbno(i, u, sl, t) {
    const D = u.data, want = D && !u.breach ? D.id : null; let a = this.abnos[i];
    if (a && a.id !== want) { this.dyn.remove(a.o); delete this.abnos[i]; a = null; }
    if (!want) return;
    if (!a) {
      let o;
      const def = ABNO3D[D.id];
      if (def) { o = def.make(); o.rotation.y = Math.atan2(sl.workSpot.x - sl.abno.x, sl.workSpot.y - sl.abno.y); o.userData.pose = def.pose; }   // faces whoever works on it
      else {   // not modelled yet: the abnormality's own picture, standing in the room
        const tx = this.tex.load(`assets/${D.portrait}.png`, (x) => { const k = 26 / x.image.height; o.scale.set(x.image.width * k, 26, 1); }); tx.magFilter = tx.minFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace;
        o = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, alphaTest: 0.4 })); o.scale.set(26, 26, 1);
      }
      this.dyn.add(o); a = this.abnos[i] = { id: want, o, model: !!o.userData.pose };
    }
    a.o.visible = true;
    if (a.model) { a.o.position.set(sl.abno.x, 0.6, sl.abno.y); a.o.userData.pose(a.o, t + i, u, this.s); } else a.o.position.set(sl.abno.x, 14 + Math.sin(t * 1.5 + i) * 0.6, sl.abno.y);
  }
  // a soft round glow (auras, fairies)
  glowTex() { if (!this._glow) { const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 32; const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); this._glow = new THREE.CanvasTexture(c); } return this._glow; }
  shoeTex() {
    if (this._shoe) return this._shoe;
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 64;
    g.fillStyle = "#e01828"; g.strokeStyle = "#5a0810"; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 40); g.quadraticCurveTo(20, 22, 40, 30); g.lineTo(56, 18); g.lineTo(58, 26); g.lineTo(52, 34); g.lineTo(52, 54); g.lineTo(47, 54); g.lineTo(46, 40); g.quadraticCurveTo(30, 50, 8, 48); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#ff8a98"; g.fillRect(16, 36, 12, 3);
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace; return (this._shoe = tx);
  }
  blossomTex() {
    if (this._blossom) return this._blossom;
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 64; g.translate(32, 32);
    for (let i = 0; i < 5; i++) { g.save(); g.rotate((i / 5) * Math.PI * 2);   /* five notched petals */
      g.beginPath(); g.moveTo(0, -3); g.bezierCurveTo(-15, -10, -12, -27, -4, -29); g.lineTo(0, -24); g.lineTo(4, -29); g.bezierCurveTo(12, -27, 15, -10, 0, -3); g.closePath();
      g.fillStyle = "#ffa8cc"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#7a1838"; g.stroke(); g.strokeStyle = "#e8548c"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -17); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fillStyle = "#c81860"; g.fill(); g.fillStyle = "#ffe07a"; for (let i = 0; i < 5; i++) g.fillRect(Math.cos(i * 1.257 + 0.6) * 3 - 1, Math.sin(i * 1.257 + 0.6) * 3 - 1, 2, 2);
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace; return (this._blossom = tx);
  }
  glow(color, size) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(size, size, 1); return sp; }
  // what the 2D view used to draw around people: the kind of panic, the Crumbling Armor aura, the fairies' care, a flash when hit
  marks(a, r, t, dead) {
    const pt = !dead && a.panic ? a.panic.type || "panic" : null;
    if (pt !== r.panT) { r.panT = pt; if (r.pan) { r.o.remove(r.pan); r.pan.material.map.dispose(); r.pan = null; }
      if (pt) { const [txt, col] = { fortitude: ["살인", "#e8443c"], prudence: ["자살", "#f4f1e8"], temperance: ["배회", "#b07ae8"], justice: ["격리실 개방", "#4fc8d0"] }[pt] || ["패닉", "#e8574a"], p = textPlane(`! ${txt}`, 16, 4.4, col, "#14141acc", 9);
        r.pan = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.material.map, transparent: true, depthWrite: false })); r.pan.scale.set(16, 4.4, 1); r.pan.position.y = 33; r.o.add(r.pan); } }
    if (r.pan) r.pan.position.y = 33 + Math.sin(t * 9) * 0.4;
    const bm = !dead && !!(a.bombMark ?? this.s.bombMarkOn?.(a));   // 불타버린 소녀's mark: she is coming for this one
    if (bm !== !!r.bmk) { if (r.bmk) { r.o.remove(r.bmk); r.bmk = null; } if (bm) { const p = textPlane("! 성냥의 표적", 20, 4.4, "#ff9a40", "#14141acc", 9); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.material.map, transparent: true, depthWrite: false })); sp.scale.set(20, 4.4, 1); r.bmk = new THREE.Group(); r.bmk.position.y = 38; const g = this.glow(0xff7a20, 16); g.position.y = -4; r.bmk.add(g, sp); r.o.add(r.bmk); } }
    const zz = !dead && !!a.asleep;   // 공허한 꿈: asleep on a cloud — strike them to wake them
    if (zz !== !!r.zz) { if (r.zz) { r.o.remove(r.zz); r.zz = null; } if (zz) { const p = textPlane("Zzz", 10, 4.6, "#c8b0ff", "#14141acc", 9), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.material.map, transparent: true, depthWrite: false })); sp.scale.set(10, 4.6, 1); r.zz = new THREE.Group(); const cl = this.glow(0xe0e0ff, 15); cl.material.opacity = 0.5; cl.position.y = -33; r.zz.add(cl, sp); r.zz.position.y = 36; r.o.add(r.zz); } }
    if (r.zz) r.zz.position.y = 36 + Math.sin(t * 2 + r.h) * 0.8;
    const cp = !dead && !!a.captive;   // 벚꽃의 무덤: a blossom over the head of the one it draws — strike them to wake them
    const ck = cp ? (a.captive?.data?.special === "shoes" ? 2 : 1) : 0;   // (빨간 구두's call: a red shoe in a pink cloud)
    if (ck !== (r.capK || 0)) { r.capK = ck; if (r.cap) { r.o.remove(r.cap); r.cap = null; } if (cp) { r.cap = new THREE.Group(); const g = this.glow(ck === 2 ? 0xff3a7a : 0xff6aa8, ck === 2 ? 26 : 20), b = new THREE.Sprite(new THREE.SpriteMaterial({ map: ck === 2 ? this.shoeTex() : this.blossomTex(), transparent: true, depthWrite: false })); b.scale.set(9, 9, 1); r.cap.add(g, b); r.cap.position.y = 37; r.o.add(r.cap); } }
    if (r.cap) { r.cap.position.y = 37 + Math.sin(t * 3 + r.h) * 0.8; r.cap.children[1].material.rotation = Math.sin(t * 1.4 + r.h) * 0.3; r.cap.children[0].material.opacity = 0.5 + Math.sin(t * 5) * 0.2; }
    const st = !dead && a.m?.gifts?.hat === "armor" ? Math.min(3, a.m.armorStage || 0) : -1;
    if (st !== r.auraSt) { r.auraSt = st; if (r.aura) { r.o.remove(r.aura); r.aura = null; } if (st >= 0) { r.aura = this.glow([0x3a6ae8, 0x7ac8f0, 0xf09a29, 0xe8574a][st], 30); r.aura.position.set(0, 13, -1.5); r.o.add(r.aura); } }
    if (r.aura) r.aura.material.opacity = 0.45 + Math.sin(t * 4 + r.h) * 0.15;
    const fy = !dead && !!this.s.fairyOn?.(a);
    if (fy !== !!r.fairy) { if (r.fairy) { r.o.remove(r.fairy); r.fairy = null; } if (fy) { r.fairy = new THREE.Group(); for (let i = 0; i < 3; i++) { const g = this.glow(0x8af8c8, 4.5); g.position.set(Math.cos(i * 2.1) * 6, 18 + i * 3, Math.sin(i * 2.1) * 6); r.fairy.add(g); } r.o.add(r.fairy); } }
    if (r.fairy) r.fairy.rotation.y = t * 2.2;
    if (a.hitT && a.hitT !== r.hitT) { r.hitT = a.hitT; r.flash = 1; }
    r.flash = Math.max(0, (r.flash || 0) - 0.09); r.o.scale.setScalar(1 + 0.1 * r.flash);
  }
  syncPeople(t, dt, f) {
    const s = this.s, seen = new Set(), me = s.player;
    for (const a of this.people()) {
      if (a.state === "gone") continue; seen.add(a);
      let r = this.ents.get(a); const sig = lookSig(a.m);
      if (!r || r.sig !== sig) {
        if (r) this.dyn.remove(r.o);
        const o = employeeModel(a.m), tag = textPlane(`${a.isClerk ? "사무직 " : ""}${a.name || ""}`, 30, 4.4, a.isClerk ? "#a8a6b8" : "#e8e6e0", "none", 9), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag.material.map, transparent: true, depthWrite: false }));
        sp.scale.set(22, 3.2, 1); sp.position.y = 29; o.add(sp);
        this.dyn.add(o); r = { o, sig, x: a.x, z: a.y, h: r?.h ?? Math.random() * 6, walk: 0, tag: sp }; this.ents.set(a, r);
      }
      const vis = floorOf(a) === f && !a.disposed && Math.hypot(a.x - me.x, a.y - me.y) > 5.5; r.o.visible = vis;   // nobody is drawn with the camera inside them if (!vis) { r.x = a.x; r.z = a.y; continue; }
      const dx = a.x - r.x, dz = a.y - r.z, sp = Math.hypot(dx, dz) / Math.max(dt, 0.001); r.x = a.x; r.z = a.y;
      const dead = a.state === "dead" || a.alive === false;
      let want = r.h;
      if (sp > 4 && !dead) want = Math.atan2(dx, dz);
      else if (a.chat?.with) want = Math.atan2(a.chat.with.x - a.x, a.chat.with.y - a.y);
      else if (a.task?.target && a.task.target.x != null) want = Math.atan2(a.task.target.x - a.x, a.task.target.y - a.y);
      else if (a.state === "work") { const u = s.units.find((x) => x.user === a); if (u) want = Math.atan2(u.slot.abno.x - a.x, u.slot.abno.y - a.y); }
      let d = want - r.h; d = Math.atan2(Math.sin(d), Math.cos(d)); r.h += d * Math.min(1, dt * 10);
      r.walk += ((sp > 4 ? 1 : 0) - r.walk) * Math.min(1, dt * 10);
      const sr = a.swingT >= 0 ? (s.time.now - a.swingT) / (a.swingDur || 380) : -9, sw = sr < 0 && sr > -2.2 ? 0.29 * Math.max(0, 1 + sr * 0.55) : sr;
      r.aim = (r.aim || 0) + ((a.drawn && !dead ? 1 : 0) - (r.aim || 0)) * Math.min(1, dt * 7);
      { const w = r.o.userData.weapon, st = a.m ? resStage(RESOURCES[a.m.weapon], a._cs?.res ?? a.resN ?? 0) : 0; if (w) { if (a.isClerk) w.visible = r.aim > 0.12; setWeaponStage(w, st); }
        setSuitStage(r.o, a.m && a.m.suit === a.m.weapon ? st : 0); }   // the suit of the same E.G.O wakes with its weapon
      poseEmployee(r.o, t + r.h, { aim: r.aim, walk: dead ? 0 : r.walk, swing: sw, anim: a.swingAnim, reload: !!a.reloadEnd, guard: s.time.now < (a._cs?.parryUntil || 0), panic: !!a.panic && !dead, work: a.state === "work" && sw < 0, dead });
      this.marks(a, r, t, dead);
      r.o.position.set(a.x + (a.panic?.type === "prudence" ? Math.sin(t * 40) * 0.3 : 0), dead ? 2.4 : 0, a.y);
      r.o.rotation.set(dead ? -Math.PI / 2 : 0, r.h, 0, "YXZ");
      { const dd = Math.hypot(a.x - me.x, a.y - me.y); r.tag.visible = !dead && dd < 120 && dd > 16; }
      // G.O 시각화 (정보팀 research): health and sanity bars over the head
      const gv = !dead && !!s.infoLevel("govis") && a.m?.stats && a.hp != null;
      if (gv && !r.hpB) { for (const [k, c, y] of [["hpB", 0xe8443c, 30.4], ["spB", 0x4f9ee8, 29.5]]) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthWrite: false })); b.position.y = y; r.o.add(b); r[k] = b; } }
      if (r.hpB) { r.hpB.visible = r.spB.visible = !!gv; if (gv) { r.hpB.scale.set(Math.max(0.01, Math.min(1, a.hp / maxHp(a.m)) * 9), 0.6, 1); r.spB.scale.set(Math.max(0.01, Math.min(1, (a.sp ?? 0) / maxSp(a.m)) * 9), 0.6, 1); r.spB.material.color.setHex(a.panic ? 0x7a52b8 : 0x4f9ee8); } }
    }
    for (const [a, r] of this.ents) if (!seen.has(a)) { this.dyn.remove(r.o); this.ents.delete(a); }
  }
  // 공허한 꿈's sleep, thrown in straight lines: a pale light with a violet halo
  syncOrbs(f) {
    const list = this.s.orbs || [], pool = (this.orbSp ||= []);
    while (pool.length < list.length) { const g = new THREE.Group(); g.add(this.glow(0xa070ff, 16), this.glow(0xffffff, 6)); this.dyn.add(g); pool.push(g); }
    pool.forEach((g, i) => { const b = list[i]; g.visible = !!b && floorOf(b) === f; if (b) g.position.set(b.x, 15, b.y); });
  }
  syncBreachers(t, dt, f, time) {
    this.syncOrbs(f);
    const s = this.s, seen = new Set();
    for (const b of this.breachList()) {
      if (b.alive === false) continue; seen.add(b);
      let r = this.brs.get(b);
      if (!r) {
        const B = BREACH3D[b.data?.id || b.an] || null, o = B ? B.make(b) : murdererModel(), zone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.4, depthWrite: false })); zone.rotation.x = -Math.PI / 2; zone.renderOrder = 4;
        const ex = textPlane("!", 5, 7, "#ff5040", "none", 10), mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: ex.material.map, transparent: true, depthTest: false })); mark.scale.set(5, 7, 1); mark.position.y = (B?.h || 33.5) + 4.5; o.add(mark);
        const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xe8574a, depthTest: false })); bar.position.y = B?.h || 33.5; o.add(bar);
        this.dyn.add(o); this.dyn.add(zone); r = { o, zone, mark, bar, B, x: b.x, z: b.y, h: 0, ph: "", at: 0 }; this.brs.set(b, r);
      }
      const vis = floorOf(b) === f && Math.hypot(b.x - s.player.x, b.y - s.player.y) > 6; r.o.visible = vis; if (!vis) { r.zone.visible = false; continue; }
      const ph = b.phase ?? b.ph ?? "move", dx = b.x - r.x, dz = b.y - r.z; r.x = b.x; r.z = b.y;
      if (ph !== r.ph) { r.ph = ph; r.at = t; }
      const box = b.threat ? b.threat()?.box : b.box, dir = b.lunge?.dir || b.dir;
      let want = r.h; if (Math.hypot(dx, dz) > 0.05) want = Math.atan2(dx, dz); if ((ph === "lwind" || ph === "lunge") && dir) want = Math.atan2(dir.x, dir.y); else if (ph === "windup" || ph === "recover") want = (b.facing ?? b.f ?? 1) > 0 ? Math.PI / 2 : -Math.PI / 2;
      let d = want - r.h; d = Math.atan2(Math.sin(d), Math.cos(d)); r.h += d * Math.min(1, dt * 12);
      const dur = { windup: b.b?.attack?.windup || b.tt || 0.6, recover: 0.35, lwind: 0.75, fuse: b.fuseT || b.tt || 5, snap: 0.45, crow: 1, saw: 2, lwind: b.b?.lunge?.windup || 0.75, aim: b.b?.ranged?.windup || 0.8 }[ph] || 1, moving = ph === "move" && Math.hypot(dx, dz) > 0.02;
      (r.B ? r.B.pose : poseMurderer)(r.o, t, ph === "move" ? (moving ? "move" : "idle") : ph, Math.min(1, (t - r.at) / dur), b);
      if (b.hitT && b.hitT !== r.hitT) { r.hitT = b.hitT; r.flash = 1; } if (b.hitT && b.hitT !== r.hitT2) { r.hitT2 = b.hitT; if (!b.hitDot) { r.flinch = b.hitBig ? 1 : 0.5; const pl = s.player; r.fa = Math.atan2(b.x - pl.x, b.y - pl.y); } }
      r.flash = Math.max(0, (r.flash || 0) - 0.09); r.flinch = Math.max(0, (r.flinch || 0) - dt * 4.5); r.o.scale.setScalar(1 + 0.07 * r.flash); r.hp = b.hp;
      // struck: it rocks away from the blow and is shoved a little (the picture only), then comes back
      { const f = Math.sin(r.flinch * Math.PI) * (0.6 + r.flinch * 0.4), sx = Math.sin(r.fa || 0), sz = Math.cos(r.fa || 0); r.o.position.set(b.x + sx * f * 2.2, 0, b.y + sz * f * 2.2); r.o.rotation.set(-f * 0.22 * Math.cos((r.fa || 0) - r.h), r.h, f * 0.22 * Math.sin((r.fa || 0) - r.h), "YXZ"); }
      { const bl = (b.bleed || 0) * 10000 + (b.sink || 0) * 100 + (b.tremor || 0); if (bl !== r.bl) { r.bl = bl; if (!r.bleedTag) { const tp = textPlane("", 30, 4.2, "#ff5a50", "none", 9); r.bleedTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tp.material.map, transparent: true, depthTest: false })); r.bleedTag.userData.set = tp.userData.set; r.bleedTag.scale.set(30, 4.2, 1); r.bleedTag.position.y = 44; r.bleedTag.renderOrder = 9; r.o.add(r.bleedTag); } r.bleedTag.userData.set([b.bleed > 0 ? `출혈 ${b.bleed}` : "", b.sink > 0 ? `침잠 ${b.sink}` : "", b.tremor > 0 ? `진동 ${b.tremor}` : ""].filter(Boolean).join(" · "), b.bleed > 0 ? "#ff5a50" : b.sink > 0 ? "#a890f0" : "#d0cce8"); r.bleedTag.visible = bl > 0; } }
      const warn = (ph === "windup" || ph === "lwind" || ph === "fuse" || ph === "snap" || ph === "flurry" || ph === "aim" || ph === "swarm" || ph === "saw") && box; r.zone.visible = r.mark.visible = !!warn;
      if (warn) { r.zone.position.set(box.x, 0.6, box.y); r.zone.scale.set(box.w, box.h, 1); r.zone.material.opacity = 0.3 + 0.25 * Math.abs(Math.sin(time / 60)) + 0.25 * Math.min(1, (t - r.at) / dur); }
      const hm = b.hpMax ?? b.hpM ?? 1; r.bar.visible = !!s.infoLevel("govis") && !b.hidden; r.bar.scale.set(Math.max(0.01, (b.hp / hm) * 12), 0.8, 1);
    }
    // suppressed: it pitches forward and sinks before it is gone (it reappears in its unit)
    for (const [b, r] of this.brs) if (!seen.has(b)) { this.dyn.remove(r.zone); this.brs.delete(b); if (r.o.visible && r.hp != null) { r.mark.visible = r.bar.visible = false; (this.falls ||= []).push({ o: r.o, at: time }); } else this.dyn.remove(r.o); }
    for (let i = (this.falls ||= []).length - 1; i >= 0; i--) { const x = this.falls[i], k = (time - x.at) / 1100; if (k >= 1) { this.dyn.remove(x.o); this.falls.splice(i, 1); continue; } x.o.rotation.x = Math.min(1, k * 2.2) ** 2 * 1.45; x.o.position.y = -Math.max(0, k - 0.55) * 22; }
  }
  syncBubbles() {
    const s = this.s, live = new Set();
    for (const [k, b] of s._bubbles || []) {
      live.add(k); let r = this.bubbles.get(k); const text = b.text;
      if (!r || r.text !== text) {
        if (r) { this.dyn.remove(r.m); r.m.material.map.dispose(); }
        const c = document.createElement("canvas"), g = c.getContext("2d"); g.font = "20px Galmuri11, monospace";
        const lines = []; let cur = ""; for (const ch of text) { if (g.measureText(cur + ch).width > 230 && cur) { lines.push(cur); cur = ch; } else cur += ch; } if (cur) lines.push(cur);
        c.width = 256; c.height = lines.length * 26 + 12; g.fillStyle = "#f4f1e8"; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#1a1420"; g.lineWidth = 3; g.strokeRect(1.5, 1.5, c.width - 3, c.height - 3);
        g.font = "20px Galmuri11, monospace"; g.fillStyle = "#1a1420"; g.textAlign = "center"; g.textBaseline = "middle"; lines.forEach((l, i) => g.fillText(l, 128, 19 + i * 26));
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); m.scale.set(32, (32 * c.height) / 256, 1); m.renderOrder = 8;
        this.dyn.add(m); r = { m, text, h: (32 * c.height) / 256 }; this.bubbles.set(k, r);
      }
      r.m.position.set(b.o.x, 31.5 + r.h / 2, b.o.y); r.m.visible = k !== "me";
    }
    for (const [k, r] of this.bubbles) if (!live.has(k)) { this.dyn.remove(r.m); r.m.material.map.dispose(); r.m.material.dispose(); this.bubbles.delete(k); }
  }
  // 1.76 MHz noise zones: a flickering red sheet over the floor of the corrupted area
  syncZones(f, t) {
    const s = this.s, ids = new Set(s.radioZones || []);
    for (const id of ids) {
      if (this.zones.has(id)) continue; const z = zoneRect(id); if (!z) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x2 - z.x1, z.y2 - z.y1), new THREE.MeshBasicMaterial({ color: 0xff3828, transparent: true, opacity: 0.25, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((z.x1 + z.x2) / 2, 0.45, (z.y1 + z.y2) / 2); m.renderOrder = 3;
      this.dyn.add(m); this.zones.set(id, m);
    }
    for (const [id, m] of this.zones) { if (!ids.has(id)) { this.dyn.remove(m); this.zones.delete(id); } else m.material.opacity = 0.18 + 0.14 * Math.abs(Math.sin(t * 7 + m.position.x)); }
  }
  syncCorpses(f) {
    const s = this.s, list = (s.isClient ? s.netCorpses || [] : (s.corpses || []).filter((c) => !c.who || this.ents.get(c.who) == null)).filter((c) => !c.carrier && !c.carried && floorOf(c) === f);
    while (this.corpses.length < list.length) { const o = employeeModel({ look: {}, suit: "standard" }); o.userData.weapon.visible = false; poseEmployee(o, 0, { dead: true }); o.rotation.set(-Math.PI / 2, 0, 0, "YXZ"); this.dyn.add(o); this.corpses.push(o); }
    this.corpses.forEach((o, i) => { const c = list[i]; o.visible = !!c; if (c) o.position.set(c.x, 2.4, c.y); });
  }
}
void WALL_H; void T;
// tools/render-sprites.mjs draws the 2D sprites from these same models
if (typeof window !== "undefined") window.__view3d = { THREE, ABNO3D, BREACH3D, employeeModel, poseEmployee, setWeaponStage, weaponModel, giftModel, murdererModel, poseMurderer };
