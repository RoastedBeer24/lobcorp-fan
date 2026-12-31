// The first-person picture of a Sim: reads its state every frame, never changes it.
import * as THREE from "three";
import { CELL, LIGHT, ITEMS } from "../sim/data.js";
import { cellOf } from "../sim/map.js";
import { fwd, angDiff } from "../sim/sim.js";
import { Level } from "./level.js";
import { Fx, FXDEF } from "./fx.js";
import { FLICKER } from "./tex.js";
import { flow } from "./bb.js";
import { Actor } from "./bb.js";
import { agent, poseAgent, mannequin, poseMannequin, rewinder, poseRewinder, hands, poseHands } from "./models.js";
const lerp = (a, b, k) => a + (b - a) * k, PI = Math.PI;
const POST = { vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: `varying vec2 v; uniform sampler2D tD; uniform float uT, uHurt, uExp, uVig, uWater; uniform vec2 uR;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uT) * 43758.5453); }
  void main(){ vec2 q = v - .5; float r = dot(q, q); vec2 off = q * r * .006; vec2 w = v + vec2(sin(v.y*30.+uT*3.), cos(v.x*26.+uT*2.4)) * .004 * uWater;
    vec3 c = vec3(texture2D(tD, w + off).r, texture2D(tD, w).g, texture2D(tD, w - off).b) * uExp; c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c = clamp(c, 0., 1.);
    c = mix(c * 12.92, 1.055 * pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031308, c)); c *= 1. - r * uVig; c = mix(c, vec3(dot(c, vec3(.3,.6,.1))) * vec3(1.1,.35,.3), uHurt * smoothstep(.05,.5,r)); c += (h(floor(v * uR / 1.5)) - .5) * .035; gl_FragColor = vec4(c, 1.); }` };

export class View {
  constructor(canvas, sim, me, opt) {
    this.sim = sim; this.me = me; this.opt = opt; this.t = 0; this.drops = []; this.shake = 0; this.kick = 0; this.bob = 0; this.hurtK = 0; this.eye = 1.62; this.sway = { x: 0, y: 0 }; this.spec = null;
    const R = (this.r = View.renderer ||= new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
    this.s = new THREE.Scene(); this.fx = new Fx(this.s); this.s.background = new THREE.Color("#030506"); this.s.fog = new THREE.FogExp2("#05090b", 0.042); this.cam = new THREE.PerspectiveCamera(opt.fov, 1, 0.05, 70); this.cam.rotation.order = "YXZ"; this.s.add(this.cam);
    this.level = new Level(sim); this.s.add(this.level.group); this.hemi = new THREE.HemisphereLight("#8fb2c8", "#4a4438", 0.42); this.s.add(this.hemi);
    const cookie = this.torch(); this.beams = sim.people.map((p, i) => { const L = new THREE.SpotLight("#fff1da", 0, 26, LIGHT.cone * 1.22, 0.8, 1.08); L.map = cookie; L.castShadow = true; L.shadow.mapSize.setScalar(p === me ? 1024 : 512); L.shadow.camera.near = 0.12; L.shadow.camera.far = 26; L.shadow.bias = -0.0008; L.shadow.normalBias = 0.02; L.target = new THREE.Object3D(); this.s.add(L, L.target); return L; });
    this.bounce = new THREE.PointLight("#ffe9cc", 0, 9, 1.6); this.flash = new THREE.PointLight("#ffd9a0", 0, 14, 1.4); this.s.add(this.bounce, this.flash);
    this.agents = new Map(sim.people.map((p) => { const g = agent(p); this.s.add(g.root); return [p.id, g]; }));
    this.items = new Map(); this.figs = new Map(); this.rew = null; this.buildHazards(); this.particles(); this.water();
    this.vs = new THREE.Scene(); this.vfx = new Fx(this.vs); this.vcam = new THREE.PerspectiveCamera(58, 1, 0.01, 5); this.hands = hands(me.color); this.vs.add(this.hands.root); this.vl = new THREE.DirectionalLight("#fff1da", 0); this.vl.position.set(0.3, 0.8, 1); this.vs.add(this.vl, new THREE.HemisphereLight("#9fb8c8", "#3a3630", 0.35)); this.vf = new THREE.PointLight("#ffc880", 0, 3); this.vf.position.set(0.1, 0, -0.7); this.vs.add(this.vf);
    this.post = new THREE.Scene(); this.pm = new THREE.ShaderMaterial({ ...POST, depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, uT: { value: 0 }, uHurt: { value: 0 }, uExp: { value: 1.25 }, uVig: { value: 0.9 }, uWater: { value: 0 }, uR: { value: new THREE.Vector2() } } }); this.post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pm)); this.pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.resize();
  }
  // (a projected picture has to fill its file: the first frame is cut out of the sheet)
  torch() { if (View.tq) return View.tq; const t = (View.tq = new THREE.Texture()); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const D = FXDEF.lights, i = new Image(); i.onload = () => createImageBitmap(i, D.f[0][0], D.f[0][1], D.w, D.h).then((b) => { t.image = b; t.needsUpdate = true; }); i.src = "./assets/fx/lights.png"; return t; }
  // pictures of light, from PixelFX (assets/fx/sv-lights.js): 0 the torch's pattern, 1 a glow, 2 a mote of dust
  light(n) { const k = "lt" + n; if (View[k]) return View[k]; const D = FXDEF.lights, t = new THREE.TextureLoader().load("./assets/fx/lights.png"); t.repeat.set(D.w / D.W, D.h / D.H); t.offset.set(D.f[n][0] / D.W, 1 - (D.f[n][1] + D.h) / D.H); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return (View[k] = t); }
  glow(color, s) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.light(1), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); q.scale.setScalar(s); return q; }
  resize() { const w = window.innerWidth, h = window.innerHeight, q = this.opt.quality, pr = Math.min(window.devicePixelRatio || 1, q === "high" ? 1.5 : 1) * (q === "low" ? 0.66 : 1); this.r.setPixelRatio(1); this.r.setSize(w, h, false); const W = Math.round(w * pr), H = Math.round(h * pr); this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q === "low" ? 0 : 4 }); this.pm.uniforms.tD.value = this.rt.texture; this.pm.uniforms.uR.value.set(W, H); for (const c of [this.cam, this.vcam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }

  // ---- what lives here
  buildHazards() {
    this.haz = new Map();
    for (const e of this.sim.ents) {
      if (e.type === "teeth") {
        const T = new Actor("tooth"), one = T.P.tooth.children[0], mv = T.mv, per = 15, m = new THREE.InstancedMesh(one.geometry, one.material, e.cells.length * per), D = []; const am = this.level.ambient(e.x, 0.3, e.z, 1); mv.amb.setRGB(...am);
        for (const c of e.cells) for (let i = 0; i < per; i++) { const a = (i * 7 + c.k * 3) % 15, gx = (a % 4) - 1.5, gz = Math.floor(a / 4) - 1.5; D.push({ x: c.x + (gx + (Math.random() - 0.5) * 0.7) * 0.34, z: c.z + (gz + (Math.random() - 0.5) * 0.7) * 0.34, r: Math.random() * 6.3, h: 0.5 + Math.random() * 0.75, s: 0.8 + Math.random() * 0.9, d: Math.random() }); }
        m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.s.add(m); this.haz.set(e, { m, D, k: 0, last: -1 });
      } else if (e.type === "ceiling") {   // one hanging piece per cell; a lip only where the water ends
        const L = e.cells.map((c) => { const A = new Actor("env_hang", { shadow: false }); A.root.position.set(c.x, e.h, c.z); A.light(this.level.ambient(c.x, 1.6, c.z, 1)); for (const [n, dx, dz] of [["n", 0, -1], ["s", 0, 1], ["w", -1, 0], ["e", 1, 0]]) A.P["lip_" + n].visible = !e.cells.some((o) => Math.abs(o.x - c.x - dx * CELL) < 0.1 && Math.abs(o.z - c.z - dz * CELL) < 0.1); A.ph = c.k * 0.37; this.s.add(A.root); return A; }); this.haz.set(e, { L, q: 0 });
      } else if (e.type === "rewind") { this.rew = rewinder(); this.s.add(this.rew.root); }
    }
  }
  particles() { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 12; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: this.light(2), color: "#c8c0b0", size: 0.016, transparent: true, opacity: 0.0, depthWrite: false })); this.dust.frustumCulled = false; this.s.add(this.dust); }
  water() { const A = new Actor("env_flood"), one = A.P.body.children[0], m = this.sim.map, L = []; for (let i = 0; i < m.kind.length; i++) if (m.kind[i]) L.push(i); this.wat = new THREE.InstancedMesh(one.geometry, one.material, L.length); const q = new THREE.Matrix4(); L.forEach((k, i) => this.wat.setMatrixAt(i, q.makeTranslation(((k % m.W) + 0.5) * CELL, 0, (Math.floor(k / m.W) + 0.5) * CELL))); this.wat.frustumCulled = false; this.wat.visible = false; this.s.add(this.wat); A.mv.amb.setRGB(0.25, 0.3, 0.32); }

  // an effect at a place, lit by whatever torches reach it; one that would open inside my head is set a step ahead of me
  fxAt(n, x, y, z, o = {}) { const w = this.watch || this.me, c = this.cam.position; if (!o.flat && Math.hypot(x - c.x, z - c.z) < 0.9) { const f = fwd(w.yaw); x = c.x + f.x * 1.1; z = c.z + f.z * 1.1; } const lit = this.sim.people.some((p) => this.sim.lit(p, x, Math.max(0.6, y), z)), am = this.level.ambient(x, y + 0.4, z, 1), a = Math.min(1, (am[0] + am[1] + am[2]) * 0.35 + 0.16); return this.fx.play(n, x, y, z, { light: lit ? 0.72 : a * 0.72, ...o }); }

  // ---- things that happened (from sim.emit)
  on(type, d) {
    const me = this.me;
    if (type === "hurt" && d.id === me.id) { this.hurtK = 1; this.shake = Math.max(this.shake, 0.5); }
    if (type === "shot") { this.flash.position.set(d.x, 1.5, d.z); this.flash.intensity = 34; const dx = d.tx - d.x, dz = d.tz - d.z, l = Math.hypot(dx, dz) || 1, y = Math.max(0.1, Math.min(2.4, 1.45 + Math.tan(this.sim.people.find((p) => p.id === d.id)?.pitch || 0) * l)); if (d.id === me.id) { this.kick = 1; this.shotT = 0; this.vfx.play("muzzle", 0, 0.105, -0.21, { px: 0.0066, glow: true, on: this.hands.P.gun }); this.mT = 0.05; } else this.fxAt("muzzle", d.x + (dx / l) * 0.85, 1.4, d.z + (dz / l) * 0.85, { px: 0.016, glow: true }); this.fxAt("spark", d.tx - (dx / l) * 0.15, d.hit ? 1.25 : y, d.tz - (dz / l) * 0.15, { px: 0.018 }); }
    if (type === "break") this.fxAt("plaster", d.x, 1.0, d.z, { px: 0.0235 }); if (type === "thud") { const f = fwd(Math.atan2(-(d.x - me.x), -(d.z - me.z))); this.fxAt("spark", d.x - f.x * 0.25, 1.25, d.z - f.z * 0.25, { px: 0.02 }); if (d.id === me.id) this.shake = Math.max(this.shake, 0.22); }
    if (type === "lash" && this.rew) { this.rew.lash = this.sim.t; const e = this.sim.ents.find((q) => q.type === "rewind"), f = fwd(e.yaw); this.fxAt("lash", d.x + f.x * 1.1, 1.15, d.z + f.z * 1.1, { px: 0.02, flip: Math.random() < 0.5 }); } if (type === "rewinddead") this.fxAt("tape", d.x, 1.2, d.z, { px: 0.024 }); if (type === "echo") { const e = this.sim.ents.find((q) => q.type === "rewind"), f = fwd(e.yaw); this.fxAt("echo", d.x + f.x * 0.35, 2.0, d.z + f.z * 0.35, { px: 0.024, glow: true }); }
    if (type === "ceilfall") { const e = this.sim.ents.find((q) => q.type === "ceiling" && q.x === d.x && q.z === d.z); (e?.cells || []).forEach((c, i) => { if (i % 2 === 0) this.fxAt("fall", c.x, 0.03, c.z, { px: 0.0268, delay: i * 0.015, flip: i % 4 === 0 }); }); const k = Math.hypot(d.x - me.x, d.z - me.z); if (k < 16) this.shake = Math.max(this.shake, 0.9 * (1 - k / 16)); }
    if (type === "teethout") { const e = this.sim.ents.find((q) => q.type === "teeth" && q.x === d.x && q.z === d.z); (e?.cells || []).forEach((c, i) => { if (i % 2 === 0) this.fxAt("teeth", c.x, 0.05, c.z, { px: 0.021, delay: i * 0.012, flip: i % 4 === 0 }); }); const k = Math.hypot(d.x - me.x, d.z - me.z); if (k < 9) this.shake = Math.max(this.shake, 0.35); }
  }

  frame(dt) {
    const S = this.sim, t = (this.t += dt), me = this.me, watch = me.state === "ok" || me.state === "down" ? me : this.spec && ["ok", "down"].includes(this.spec.state) ? this.spec : S.alive()[0] || me, self = watch === me; this.watch = watch;
    const fl = (Math.sin(t * 31) * Math.sin(t * 7.3) > -0.25 ? 1 : 0.15) * (Math.sin(t * 0.83) > -0.4 ? 1 : 0.25); FLICKER.value = lerp(FLICKER.value, fl, Math.min(1, dt * 26)); this.fl = FLICKER.value;
    // camera
    const down = watch.state === "down", sp = watch.moved || 0, C = this.cam; this.eye = lerp(this.eye, down ? 0.42 : watch.crouch ? 1.02 : 1.62, Math.min(1, dt * 9)); this.bob += dt * sp * 2.15; const ba = Math.min(1, sp / 3) * this.opt.bob * (watch.running ? 1.5 : 1); this.shake = Math.max(0, this.shake - dt * 1.7); this.kick = Math.max(0, this.kick - dt * 5.5); this.hurtK = Math.max(0, this.hurtK - dt * 1.3); const sh = this.shake * this.shake;
    C.position.set(watch.x + Math.cos(watch.yaw) * Math.sin(this.bob) * 0.018 * ba, this.eye + Math.abs(Math.cos(this.bob)) * 0.035 * ba, watch.z - Math.sin(watch.yaw) * Math.sin(this.bob) * 0.018 * ba); C.rotation.set(watch.pitch + (Math.random() - 0.5) * sh * 0.09 + this.kick * 0.035, watch.yaw + (Math.random() - 0.5) * sh * 0.09, (Math.random() - 0.5) * sh * 0.05 + (down ? 0.25 : 0) + Math.sin(this.bob) * 0.003 * ba, "YXZ"); const fv = this.opt.fov + (watch.running ? 5 : 0); this.fv = lerp(this.fv ?? fv, fv, Math.min(1, dt * 7)); if (Math.abs(C.fov - this.fv) > 0.05) { C.fov = this.fv; C.updateProjectionMatrix(); } C.updateMatrixWorld();
    this.people(dt, t, watch); this.torches(dt, t, watch); this.things(dt, t, watch); this.level.update(S, t, dt, this.fl);
    // the flood
    const lv = S.level; this.wat.visible = lv > 0.02; this.wat.position.y = lv + Math.sin(t * 1.1) * 0.012; flow(t);
    this.effects(dt); this.viewmodel(dt, t, self);
    const u = this.pm.uniforms; u.uT.value = (t * 7.13) % 50; u.uHurt.value = Math.max(this.hurtK, watch.state === "down" ? 0.8 : watch.hp < 35 ? 0.25 + Math.sin(t * 5) * 0.12 : 0); u.uExp.value = 1.3 * this.opt.bright; u.uWater.value = lerp(u.uWater.value, C.position.y < lv ? 1 : 0, 0.1);
    const R = this.r; R.info.reset(); R.setRenderTarget(this.rt); R.clear(); R.render(this.s, C); if (self && me.state === "ok") { R.clearDepth(); const sm = R.shadowMap.enabled; R.shadowMap.autoUpdate = false; R.render(this.vs, this.vcam); R.shadowMap.autoUpdate = true; void sm; } R.setRenderTarget(null); R.clear(); R.render(this.post, this.pc);
  }
  people(dt, t, watch) {
    this.tags = []; this.pv ||= new THREE.Vector3();
    for (const p of this.sim.people) { const g = this.agents.get(p.id); g.root.visible = p.state !== "out" && p !== watch; if (!g.root.visible) continue; const f = fwd(p.yaw), a = { sp: p.state === "ok" ? p.moved || 0 : 0, dir: p.vx * f.x + p.vz * f.z >= -0.1 ? 1 : -1, lie: g.lie ?? p.yaw };
      if ((p.state === "down" || p.state === "dead") && g.lie === undefined) { let best = p.yaw, bs = -1; for (let i = 0; i < 24; i++) { const y = p.yaw + (i / 24) * PI * 2; let s = 0; for (const [k, o] of [-0.92, -0.5, 0.1, 0.5, 0.88].flatMap((k) => [[k, 0.24], [k, -0.24]])) { const x = p.x + Math.sin(y) * k + Math.cos(y) * o, z = p.z + Math.cos(y) * k - Math.sin(y) * o, q = { x, z }; this.sim.nav.slide(q, 0.12); if (Math.hypot(q.x - x, q.z - z) < 0.02) s++; } if (s > bs) { bs = s; best = y; } } a.lie = g.lie = best; } else if (p.state === "ok") g.lie = undefined;   // (lie where there is room)
      poseAgent(g, p, this.sim.t, dt, a); g.light(this.level.ambient(p.x, 1.1, p.z, this.fl)); const d = Math.hypot(p.x - watch.x, p.z - watch.z); if (p.state === "ok" && d < 14 && this.sim.nav.see(watch.x, watch.z, p.x, p.z, 1.9)) { this.pv.set(p.x, 2.02 - (p.crouch ? 0.4 : 0), p.z).project(this.cam); if (this.pv.z < 1) this.tags.push({ name: p.name, color: p.color, x: this.pv.x * 50 + 50, y: 50 - this.pv.y * 50, o: Math.max(0.3, 1 - d / 14), s: Math.max(11, Math.min(17, 34 / d)) }); } }
  }
  torches(dt, t, watch) {
    const S = this.sim, near = S.people.filter((p) => p !== watch).sort((a, b) => Math.hypot(a.x - watch.x, a.z - watch.z) - Math.hypot(b.x - watch.x, b.z - watch.z)).slice(0, this.opt.quality === "low" ? 0 : this.opt.quality === "mid" ? 1 : 2);
    S.people.forEach((p, i) => {
      const L = this.beams[i], me = p === watch, low = p.battery < 12 && p.light ? (Math.sin(t * 37 + i) * Math.sin(t * 11) > 0.3 ? 0.25 : 0.9) : 1, on = p.light && p.state === "ok" ? 1 : 0; L.userData.k = lerp(L.userData.k || 0, on * low, Math.min(1, dt * 22)); const d = Math.hypot(p.x - watch.x, p.z - watch.z); L.intensity = (me ? 34 : 22) * L.userData.k * (d > 32 ? 0 : 1); L.shadow.autoUpdate = me || near.includes(p); L.shadow.intensity = L.shadow.autoUpdate ? 1 : 0; /* a torch without shadows would shine through walls: only shown when its owner is in sight */ if (!L.shadow.autoUpdate && !L.userData.once) L.shadow.needsUpdate = L.userData.once = true; if (!L.shadow.autoUpdate) L.intensity *= this.sim.nav.see(watch.x, watch.z, p.x, p.z, 9) ? 0.5 : 0;
      const f = fwd(p.yaw), cp = Math.cos(p.pitch), ex = Math.cos(p.yaw) * 0.14, ez = -Math.sin(p.yaw) * 0.14, y = me ? this.cam.position.y + 0.02 : p.crouch ? 1.2 : 1.67; L.position.set(p.x + ex + f.x * (me ? 0.02 : 0.2), y, p.z + ez + f.z * (me ? 0.02 : 0.2)); const T = L.target.position, s = 8, lag = me ? Math.min(1, dt * 20) : 1; const tx = p.x + f.x * cp * s, ty = y + Math.sin(p.pitch) * s - 0.15, tz = p.z + f.z * cp * s; const far = Math.hypot(T.x - tx, T.z - tz) > 9; T.x = far ? tx : lerp(T.x, tx, lag); T.y = far ? ty : lerp(T.y, ty, lag); T.z = far ? tz : lerp(T.z, tz, lag); });
    // a little of my beam comes back off whatever it lands on
    const f = fwd(watch.yaw), k = this.beams[watch.n].userData.k, cp = Math.cos(watch.pitch); let d = 0.4; for (; d < 9; d += 0.3) { const y = 1.6 + Math.sin(watch.pitch) * d; if (y < 0.1 || y > 2.5 || this.sim.nav.blocked(...cellOf(watch.x + f.x * cp * d, watch.z + f.z * cp * d))) break; } d = Math.max(0.3, d - 0.6); this.bd = lerp(this.bd ?? d, d, Math.min(1, dt * 9)); this.bounce.position.set(watch.x + f.x * cp * this.bd, Math.min(2.2, Math.max(0.4, 1.6 + Math.sin(watch.pitch) * this.bd)), watch.z + f.z * cp * this.bd); this.bounce.intensity = 2.6 * k * (1.2 - this.bd / 14); this.flash.intensity = Math.max(0, this.flash.intensity - dt * 420);
    const D = this.dust.geometry.attributes.position, c = this.cam.position; for (let i = 0; i < D.count; i++) { D.setY(i, D.getY(i) - dt * 0.035 + Math.sin(t * 0.7 + i) * dt * 0.03); D.setX(i, D.getX(i) + Math.sin(t * 0.4 + i * 2) * dt * 0.05); for (const [g, st, o] of [["getX", "setX", c.x], ["getZ", "setZ", c.z]]) { let v = D[g](i); while (v < o - 6) v += 12; while (v > o + 6) v -= 12; D[st](i, v); } let y = D.getY(i); while (y < 0) y += 3; while (y > 3) y -= 3; D.setY(i, y); } D.needsUpdate = true; this.dust.material.opacity = 0.05 + 0.3 * k;
  }
  things(dt, t, watch) {
    const S = this.sim, seen = new Set();
    for (const it of S.items) { seen.add(it.id); let g = this.items.get(it.id); const d = Math.hypot(it.x - watch.x, it.z - watch.z); if (!g) { const A = new Actor("loot_" + it.kind); A.light(this.level.ambient(it.x, it.y + 0.3, it.z, 1)); g = A.root; g.position.set(it.x, it.y + 0.004, it.z); g.rotation.y = it.rot; const q = this.glow(ITEMS[it.kind].supply ? "#5dffa8" : ITEMS[it.kind].v >= 200 ? "#ffb24a" : "#7fd0ff", 0.34); q.position.y = 0.2; g.add(q); g.userData.q = q; this.s.add(g); this.items.set(it.id, g); } g.visible = d < 24; const q = g.userData.q, tar = this.aim?.type === "item" && this.aim.id === it.id; q.material.opacity = tar ? 0.75 : Math.max(0, 0.32 - d * 0.03) * (0.7 + 0.3 * Math.sin(t * 2.4 + it.id)); q.scale.setScalar(tar ? 0.6 : 0.4); }
    for (const [id, g] of this.items) if (!seen.has(id)) { this.s.remove(g); this.items.delete(id); }
    const live = new Set(); for (const e of S.ents) {
      if (e.type === "row") for (const f of e.fig) { live.add(f); let g = this.figs.get(f); if (!g) { g = mannequin(f.i); this.s.add(g.root); this.figs.set(f, g); } const vis = S.looking(watch, f.x, f.z, 14, 0.75); if (!vis || f.walk) { const w = Math.max(-1.1, Math.min(1.1, angDiff(Math.atan2(-(watch.x - f.x), -(watch.z - f.z)), f.yaw))); g.look = Math.hypot(watch.x - f.x, watch.z - f.z) < 12 ? w : 0; } poseMannequin(g, f, S.t, dt); g.light(this.level.ambient(f.x, 1.1, f.z, this.fl)); }
      else if (e.type === "rewind") { poseRewinder(this.rew, e, S.t, dt); this.rew.light(this.level.ambient(e.x, 1.3, e.z, this.fl)); }
      else if (e.type === "teeth") { const h = this.haz.get(e), g = e.out ? 1 : Math.min(0.32, e.grow * 0.3); h.k = lerp(h.k, g, Math.min(1, dt * (e.out ? 16 : 4))); if (Math.abs(h.k - h.last) > 0.002) { h.last = h.k; const o = new THREE.Object3D(); h.D.forEach((q, i) => { const k = Math.max(0.055, Math.min(1, h.k * (1.25 - q.d * 0.3))); o.position.set(q.x, 0, q.z); o.rotation.y = q.r; o.scale.set(q.s, q.h * k * 0.62, q.s); o.updateMatrix(); h.m.setMatrixAt(i, o.matrix); }); h.m.instanceMatrix.needsUpdate = true; } }
      else if (e.type === "ceiling") { const h = this.haz.get(e), st = e.state, far = Math.hypot(e.x - watch.x, e.z - watch.z) > 24; if (st !== h.st) { h.st = st; h.t0 = S.t; } h.q = lerp(h.q, st === "hang" ? e.charge : 0, Math.min(1, dt * 5)); const k = S.t - h.t0; for (const A of h.L) { A.root.visible = !far; if (far) continue; A.pose(st === "shake" ? [["shake", t + A.ph, 1]] : st === "down" ? [k < 0.42 ? ["fall", k, 1] : ["lie", t + A.ph, 1]] : st === "rise" ? [["rise", 6 - e.t, 1]] : [["still", t + A.ph, 1 - h.q], ["swell", t + A.ph, h.q]]); } if (!far && st === "hang" && Math.random() < dt * (1.2 + e.charge * 16)) { const c = e.cells[(Math.random() * e.cells.length) | 0]; this.drop(c.x + (Math.random() - 0.5) * 1.2, e.h - 0.2, c.z + (Math.random() - 0.5) * 1.2); } }
    }
    for (const [f, g] of this.figs) if (!live.has(f)) { this.s.remove(g.root); this.figs.delete(f); }
  }
  drop(x, y, z) { const A = new Actor("env_drop", { shadow: false }); A.light([0.5, 0.6, 0.65]); A.root.position.set(x, y, z); this.s.add(A.root); this.drops.push({ m: A.root, fall: 0 }); }
  effects(dt) { this.fx.step(dt); this.vfx.step(dt); for (const f of [...this.drops]) { f.fall += dt * 9.8; f.m.position.y -= f.fall * dt; if (f.m.position.y < 0.03) { this.s.remove(f.m); this.drops.splice(this.drops.indexOf(f), 1); this.fxAt("ripple", f.m.position.x, 0.012 + this.sim.level, f.m.position.z, { px: 0.013, flat: true }); } } }
  viewmodel(dt, t, self) {
    const p = this.me, H = this.hands; for (const k of ["x", "y"]) this.sway[k] = lerp(this.sway[k], 0, Math.min(1, dt * 7)); this.shotT = (this.shotT ?? 9) + dt; poseHands(H, p, t, dt, { bob: this.bob, sway: this.sway, kick: this.shotT });
    this.mT = (this.mT || 0) - dt; this.vf.intensity = this.mT > 0 ? 3 : 0;
    this.vl.intensity = 0.15 + this.beams[p.n].userData.k * 1.1; H.light(this.level.ambient(p.x, 1.3, p.z, this.fl)); H.root.visible = self;
  }
  dispose() { this.level.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });   /* (the Blockbench shapes are shared and stay) */ for (const L of this.beams) L.dispose(); this.rt.dispose(); }
}
