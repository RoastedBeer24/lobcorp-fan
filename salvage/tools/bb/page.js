// Runs inside Blockbench (web.blockbench.net): builds one model as a project there — groups, cubes, meshes, painted sheets,
// keyframes — and has Blockbench write the file.
import * as T from "three";
import { Batch } from "../../src/view/batch.js";
import { FURN, LOOT } from "./furniture.js";
import * as C from "./creatures.js";
import { X, Sheets, reseed } from "./paint.js";
const U = 16;   // Blockbench units per metre
class Rec extends Batch {   // the same calls as a Batch, but each shape is kept as a Blockbench element
  constructor() { super(true); this.els = []; }
  poly(m, pts, nor, R, pv) { const v = new T.Vector3(), q = R ? pts.map((p) => { v.set(p[0] - pv[0], p[1] - pv[1], p[2] - pv[2]).applyMatrix4(R); return [v.x + pv[0], v.y + pv[1], v.z + pv[2]]; }) : pts; this.cur.faces.push({ pts: q, flat: pts, nor }); }
  box(m, x, y, z, w, h, d, o = {}) { const E = (this.cur = { kind: o.b ? "mesh" : "cube", m, o, faces: [] }); super.box(m, x, y, z, w, h, d, o); if (!o.b) { E.c = [x, y + h / 2, z]; const P = E.faces.flatMap((f) => f.flat); E.from = [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i]))); E.to = [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i]))); } this.els.push(E); return this; }
  lathe(m, x, y, z, rings, o = {}) {
    const n = o.n || 10, sx = o.sx || 1, sz = o.sz || 1, last = rings[rings.length - 1], [R, pv] = this.rot(o, [x, y + (rings[0][0] + last[0]) / 2, z]), v = new T.Vector3(), E = (this.cur = { kind: "mesh", m, o, faces: [], smooth: true }), at = (h, r, t, dx = 0) => { v.set(x + dx + Math.cos(t) * r * sx, y + h, z + Math.sin(t) * r * sz); if (R) { v.x -= pv[0]; v.y -= pv[1]; v.z -= pv[2]; v.applyMatrix4(R); v.x += pv[0]; v.y += pv[1]; v.z += pv[2]; } return [v.x, v.y, v.z]; };
    const G = (E.grid = rings.map(([h, r, dx]) => Array.from({ length: n }, (_, i) => at(h, r, (i / n) * Math.PI * 2, dx)))), mr = Math.max(...rings.map((r) => r[1])); let len = 0; E.v = rings.map((r, j) => (j ? (len += Math.hypot(r[0] - rings[j - 1][0], r[1] - rings[j - 1][1])) : 0)); E.len = len; E.circ = 2 * Math.PI * mr * Math.max(sx, sz); void G;
    const cap = ([h, r], up) => { if (r < 2e-3) return; const c = []; for (let i = 0; i < n; i++) { const t = ((up ? -i : i) / n) * Math.PI * 2; c.push([x + Math.cos(t) * r * sx, y + h, z + Math.sin(t) * r * sz]); } this.poly(m, c, [0, up ? 1 : -1, 0], R, pv); }; if (o.ends !== false) { cap(rings[0], false); cap(last, true); } this.els.push(E); return this;
  }
}
class Rig { constructor() { this.parts = {}; } part(name, pivot, parent = null) { const b = new Rec(); b.bias = Object.keys(this.parts).length * 0.0007; this.parts[name] = { pivot, parent, b }; return b; } }
const axes = (n) => { const a = n.map(Math.abs); return a[1] > a[0] && a[1] > a[2] ? (p) => [p[0], p[2] * Math.sign(n[1])] : a[0] > a[2] ? (p) => [-p[2] * Math.sign(n[0]), -p[1]] : (p) => [p[0] * Math.sign(n[2] || 1), -p[1]]; };
const DENS = { hands: 260, agent: 110, mannequin: 90, rewinder: 84, tooth: 96, train: 26, pillar: 40 }, FRONT = { agent: -1, rewinder: -1, hands: -1 };
const deg = (e) => { const q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...e, "XYZ")), "ZYX"); return [q.x, q.y, q.z].map((v) => +((v * 180) / Math.PI).toFixed(3)); }, r4 = (a) => a.map((v) => +(v * U).toFixed(4));

window.BBnames = () => ["agent", "mannequin", "rewinder", "hands", "tooth", ...Object.keys(FURN).map((k) => "furn_" + k), ...Object.keys(LOOT).map((k) => "loot_" + k)];
window.BBmake = (name) => {
  reseed(name.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646 || 1); const rig = new Rig(), short = name.replace(/^(furn|loot)_/, ""); if (name.startsWith("furn_")) FURN[short](rig.part("body", [0, 0, 0]), X, short === "pillar" ? 4.4 : undefined); else if (name.startsWith("loot_")) LOOT[short](rig.part("body", [0, 0, 0]), X); else C[name](rig, X);
  const S = new Sheets(DENS[short] || (name.startsWith("loot_") ? 190 : 64)), low = name.startsWith("furn_") || name === "agent", front = FRONT[name] || 1;
  // patches first: the sheets have to be packed before faces can point into them
  for (const P of Object.values(rig.parts)) for (const E of P.b.els) {
    let big = null; for (const f of E.faces) { const ax = axes(f.nor), q = f.flat.map(ax), x0 = Math.min(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), w = Math.max(...q.map((p) => p[0])) - x0, h = Math.max(...q.map((p) => p[1])) - y0; f.q = q.map((p) => [w ? (p[0] - x0) / w : 0, h ? (p[1] - y0) / h : 0]); f.p = S.patch(E.m, w, h, { up: f.nor[1] > 0.6, down: f.nor[1] < -0.6, low: low ? Math.min(...f.pts.map((p) => p[1])) : undefined }); if (f.nor[2] * front > 0.9) big = f; } if (E.o.art && big) big.p.info.art = E.o.art;
    if (E.grid) E.p = S.patch(E.m, E.circ, E.len, { strip: true, low: low ? Math.min(...E.grid.flat().map((p) => p[1])) : undefined });
  }
  S.pack(); const img = S.paint(); newProject(Formats.free); Project.name = name; Project.texture_width = Project.texture_height = 16; const tex = {}; for (const [kind, i] of Object.entries(img)) { const t = new Texture({ name: `${short}_${kind}.png` }).fromDataURL(i.url).add(false); t.uv_width = i.W; t.uv_height = i.H; t.width = i.W; t.height = i.H; tex[kind] = t; }
  const G = {}; for (const [n, P] of Object.entries(rig.parts)) { const g = new Group({ name: n, origin: r4(P.pivot) }); if (P.parent) g.addTo(G[P.parent]); G[n] = g.init(); }
  let k = 0; for (const [n, P] of Object.entries(rig.parts)) for (const E of P.b.els) {
    const id = `${E.m}_${++k}`;
    if (E.kind === "cube") { const c = new Cube({ name: id, from: r4(E.from), to: r4(E.to), box_uv: false }); if (E.o.r) { c.origin = r4(E.o.p || E.c); c.rotation = deg(E.o.r.map((d) => (d * Math.PI) / 180)); } else c.origin = r4(E.c); c.addTo(G[n]).init(); ["east", "west", "south", "north", "up", "down"].forEach((s, i) => { const { p } = E.faces[i]; c.faces[s].uv = [p.x, p.y, p.x + p.w, p.y + p.h]; c.faces[s].texture = tex[p.kind].uuid; }); }
    else {
      const o = E.grid ? E.grid[0][0].map((_, i) => E.grid.flat().reduce((a, p) => a + p[i], 0) / E.grid.flat().length) : E.faces[0].pts[0], M = new Mesh({ name: id, vertices: {}, origin: r4(o) }), rel = (p) => r4(p.map((v, i) => v - o[i])), F = (vs, uv, t) => { const u = {}; vs.forEach((v, i) => (u[v] = uv[i])); M.addFaces(new MeshFace(M, { vertices: vs, uv: u, texture: tex[t].uuid })); }; M.shading = E.smooth ? "smooth" : "flat";
      if (E.grid) { const n2 = E.grid[0].length, V = E.grid.map((r) => M.addVertices(...r.map(rel))), { x, y, w, h, kind } = E.p; for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i < n2; i++) { const i2 = (i + 1) % n2, a = x + (i / n2) * w, b = x + ((i + 1) / n2) * w, c = y + h - (E.v[j] / E.len) * h, d = y + h - (E.v[j + 1] / E.len) * h; const pt = E.grid[j + 1][0], same = Math.hypot(...pt.map((v, q) => v - E.grid[j + 1][1][q])) < 1e-5; if (same) F([V[j][i], V[j + 1][i], V[j][i2]], [[a, c], [(a + b) / 2, d], [b, c]], kind); else F([V[j][i], V[j + 1][i], V[j + 1][i2], V[j][i2]], [[a, c], [a, d], [b, d], [b, c]], kind); } }
      for (const f of E.faces) { const V = M.addVertices(...f.pts.map(rel)), { x, y, w, h, kind } = f.p, uv = f.q.map(([a, b]) => [x + a * w, y + b * h]); for (let i = 1; i + 1 < V.length; i += 2) { const L = [0, i, i + 1]; if (i + 2 < V.length) L.push(i + 2); F(L.map((q) => V[q]), L.map((q) => uv[q]), kind); } }
      M.addTo(G[n]).init();
    }
  }
  for (const [an, A] of Object.entries(C.MOVES[name] || {})) { const a = new Animation({ name: an, length: A.len, loop: A.loop ? "loop" : "hold", snapping: 60 }).add(false); const n = A.n; for (let i = 0; i <= (n > 1 ? n : 0); i++) { const t = n > 1 ? i / n : 0, pose = A.f(t); for (const [g, v] of Object.entries(pose)) { if (!G[g]) throw new Error(`${name}/${an}: no group ${g}`); const ba = a.getBoneAnimator(G[g]), kf = (channel, [x, y, z]) => ba.addKeyframe({ channel, time: +(t * A.len).toFixed(4), interpolation: A.step ? "step" : "linear", data_points: [{ x, y, z }] }); if (v.r) kf("rotation", deg(v.r)); if (v.p) kf("position", r4(v.p)); } } }
  const text = Codecs.project.compile({ raw: false }), stat = { name, cubes: Cube.all.length, meshes: Mesh.all.length, groups: Group.all.length, clips: Animation.all.length, sheets: Object.entries(img).map(([a, b]) => `${a} ${b.W}×${b.H}`).join(", ") }; Project.saved = true; Project.close(true); return { text, stat };
};
// open a saved file again the way File › Open does, and report what is really in it (and where the groups stand in each move)
window.BBopen = (name, text, times) => { const j = JSON.parse(text); Codecs.project.load(j, { path: name + ".bbmodel", name: name + ".bbmodel", content: text }); const res = { cubes: Cube.all.length, meshes: Mesh.all.length, groups: Group.all.length, tex: Texture.all.map((t) => [t.name, t.error || 0]), noTex: Cube.all.filter((c) => Object.values(c.faces).some((f) => !f.getTexture())).length + Mesh.all.filter((m) => Object.values(m.faces).some((f) => !f.getTexture())).length, pose: [] }; Modes.options.animate.select(); for (const a of Animation.all) for (const k of times) { a.select(); Timeline.setTime(k * a.length); Animator.preview(); scene.updateMatrixWorld(true); res.pose.push([a.name, k * a.length, Object.fromEntries(Group.all.map((g) => [g.name, g.mesh.matrixWorld.elements.map((v) => +v.toFixed(4))]))]); } return res; };
window.BBshot = (yaw, h, dist, anim, t) => { if (anim) { Modes.options.animate.select(); Animation.all.find((a) => a.name === anim).select(); Timeline.setTime(t); Animator.preview(); } else Modes.options.edit.select(); unselectAllElements?.(); const p = Preview.selected; p.setProjectionMode(false); p.camera.position.set(Math.sin(yaw) * dist, h * 1.25, -Math.cos(yaw) * dist); p.controls.target.set(0, h * 0.5, 0); p.controls.update(); p.render(); return p.canvas.toDataURL(); };
window.BBclose = () => { Project.saved = true; Project.close(true); };
