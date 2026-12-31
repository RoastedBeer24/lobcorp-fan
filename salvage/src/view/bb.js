// Blockbench models in the game. The files in models/ are the originals: open one in Blockbench, change it, save it, and the
// game shows it at the next build. The end of a sheet's name says what it is made of: _matte _metal _gloss _glow _satin _water, and
// _accent / _accentglow for what takes the colour of an agent.
import * as THREE from "three";
import { sample } from "./bbparse.js";
import { surface, glowing, moving } from "./tex.js";
const raw = import.meta.glob("../../models/*.bbmodel", { eager: true, import: "default" }), FILES = Object.fromEntries(Object.entries(raw).map(([p, m]) => [p.split("/").pop().replace(".bbmodel", ""), m])), mats = new Map();
const LOOK = { matte: { rough: 0.88, relief: 0.8 }, accent: { rough: 0.8, relief: 0.8 }, metal: { rough: 0.5, metal: 0.4, relief: 0.8 }, gloss: { rough: 0.3, metal: 0.05, relief: 0.4 }, satin: { rough: 0.46, relief: 0.6 }, water: { rough: 0.07, metal: 0.2, alpha: 0.86 } };
export const file = (n) => { const f = FILES[n]; if (!f) throw new Error("no model " + n); return f; };
function material(name, t, tint) {
  const kind = t.name.split("_").pop(), key = `${name}/${t.name}/${(kind.startsWith("accent") && tint) || ""}`; if (mats.has(key)) return mats.get(key); const tx = (t.img ||= Object.assign(new THREE.TextureLoader().load(t.url), { magFilter: THREE.NearestFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, colorSpace: THREE.SRGBColorSpace }));
  const m = kind.endsWith("glow") ? glowing(tx) : surface(tx, LOOK[kind] || LOOK.matte); if (kind.startsWith("accent") && tint) m.color.multiply(new THREE.Color(tint)); mats.set(key, m); return m;
}
/** the shapes of a still model as { material → numbers }, to be merged into the level (view/batch.js Batch.add) */
const stills = new Map();
export function still(name, part = null) { const key = name + "/" + (part || ""); if (stills.has(key)) return stills.get(key); const F = file(name), by = new Map(); for (const p of F.parts) if (!part || p.name === part) for (const [t, g] of Object.entries(p.geo)) { const m = material(name, F.tex[t]), o = by.get(m) || { pos: [], nor: [], uv: [], col: [], idx: [] }, i0 = o.pos.length / 3; o.pos = o.pos.concat(g.pos); o.nor = o.nor.concat(g.nor); o.uv = o.uv.concat(g.uv); o.col = o.col.concat(new Array(g.pos.length).fill(1)); o.idx = o.idx.concat(g.idx.map((i) => i + i0)); by.set(m, o); } const r = { by }; stills.set(key, r); return r; }
/** water runs through its frames: every sheet with several frames moves on */
export function flow(t) { for (const F of Object.values(FILES)) for (const x of F.tex) if (x.n > 1 && x.img) x.img.offset.y = -(Math.floor((t * 1000) / x.ms) % x.n) / x.n; }
/** every sheet read and decoded before the first deployment, so nothing shows up black for a moment */
export const ready = Promise.all(Object.values(FILES).flatMap((F) => F.tex.map((t) => new Promise((ok) => { t.img = Object.assign(new THREE.TextureLoader().load(t.url, ok, undefined, ok), { magFilter: THREE.NearestFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, colorSpace: THREE.SRGBColorSpace }); }))));
const geos = new Map();
export class Actor {   // a model that moves: its parts by name, its moves blended by weight
  constructor(name, { tint = null, shadow = true } = {}) {
    const F = (this.F = file(name)); this.mv = moving(); this.P = {}; this.w = {}; this.t = {}; this.root = new THREE.Group();
    F.parts.forEach((p, i) => { const g = new THREE.Group(); g.name = p.name; g.rotation.order = "ZYX"; const q = F.parts.find((o) => o.name === p.parent); g.userData.o = p.pivot.map((v, k) => v - (q ? q.pivot[k] : 0)); g.userData.r = p.rot; g.position.set(...g.userData.o); g.rotation.set(...p.rot); (q ? this.P[p.parent] : this.root).add(g); this.P[p.name] = g;
      for (const [t, s] of Object.entries(p.geo)) { const key = `${name}:${i}:${t}`; let geo = geos.get(key); if (!geo) { geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(s.pos.map((v, k) => v - p.pivot[k % 3]), 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(s.nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(s.uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(s.pos.length).fill(1), 3)); geo.setIndex(s.idx); geos.set(key, geo); } const m = this.mv(material(name, F.tex[t], tint)), mesh = new THREE.Mesh(geo, m); mesh.castShadow = shadow && !m.userData.glow && !m.transparent; mesh.receiveShadow = true; g.add(mesh); } });
    this.acc = Object.fromEntries(F.parts.map((p) => [p.name, { r: [0, 0, 0], p: [0, 0, 0], s: [1, 1, 1] }]));
  }
  show(names, on) { for (const n of names) this.P[n].visible = on; }
  light(c) { this.mv.amb.setRGB(...c); }
  len(c) { return this.F.clips[c].len; }
  /** base: [[move, time, weight]…] are mixed; over: the same, laid on top — only on the groups the move has keys for */
  pose(base, over = []) {
    for (const a of Object.values(this.acc)) { a.r.fill(0); a.p.fill(0); a.s.fill(1); } let sum = 0; for (const [, , w] of base) sum += w; sum ||= 1;
    const at = (c, t) => (c.loop ? ((t % c.len) + c.len) % c.len : Math.max(0, Math.min(c.len, t)));
    for (const [n, t, w] of base) { if (w < 0.003) continue; const c = this.F.clips[n], q = at(c, t); for (const [g, ch] of Object.entries(c.ch)) for (const k of ["r", "p", "s"]) if (ch[k]) { const v = sample(ch[k], q), a = this.acc[g][k], z = k === "s" ? 1 : 0; for (let i = 0; i < 3; i++) a[i] += ((v[i] - z) * w) / sum; } }
    for (const [n, t, w] of over) { if (w < 0.003) continue; const c = this.F.clips[n], q = at(c, t); for (const [g, ch] of Object.entries(c.ch)) for (const k of ["r", "p"]) if (ch[k]) { const v = sample(ch[k], q), a = this.acc[g][k]; for (let i = 0; i < 3; i++) a[i] += (v[i] - a[i]) * w; } }
    for (const [g, a] of Object.entries(this.acc)) { const G = this.P[g], { o, r } = G.userData; G.position.set(o[0] + a.p[0], o[1] + a.p[1], o[2] + a.p[2]); G.scale.set(...a.s); G.rotation.set(r[0] + a.r[0], r[1] + a.r[1], r[2] + a.r[2]); }
  }
}
