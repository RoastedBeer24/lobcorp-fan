// The facility put together from its Blockbench pieces: a floor, a ceiling and up to four walls for every cell, pipes, lamps,
// signs, furniture. The light of the lamps is worked out once per vertex, so it never leaks through a wall.
import * as THREE from "three";
import { CELL } from "../sim/data.js";
import { W, H, idx, D4, cellOf, flood } from "../sim/map.js";
import { rng } from "../sim/rng.js";
import { Merge } from "./merge.js";
import { still, Actor } from "./bb.js";
const FLOOR = { hall: "ftile", shops: "ftile", platform: "ftile", machine: "plate", drain: "wetf", storage: "slab", office: "carpet", corr: "slab", car: "plate" }, CEIL = { machine: "ceilc", drain: "ceilc", storage: "ceilc" };
export class Level {
  constructor(sim) {
    const m = (this.m = sim.map), R = rng(m.seed ^ 0x2f6e2b1), kind = m.kind, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : kind[idx(x, y)]), b = new Merge(), quiet = new Merge(), look = (k) => (kind[k] === 3 ? "car" : m.roomAt[k] >= 0 ? m.rooms[m.roomAt[k]].type : "corr"), mx = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3();
    this.nav = sim.nav; this.group = new THREE.Group(); this.lampSee(); const put = (n, x, y, z, rot, shade, sy = 1, part = null) => (/^env_(floor|ceil|pipe|lamp|sign|glyph|car)/.test(n) ? quiet : b).add(still(n, part), mx.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, rot), S.set(1, sy, 1)), shade);
    const corner = (x, y) => { let n = 0; for (const [a, c] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) if (!at(a, c)) n++; return n ? 0.58 : 1; }, flat = (px, _, pz) => { const u = px / CELL, v = pz / CELL, x = Math.min(W - 2, Math.floor(u + 1e-4)), y = Math.min(H - 2, Math.floor(v + 1e-4)), a = Math.min(1, Math.max(0, u - x)), c = Math.min(1, Math.max(0, v - y)); return (corner(x, y) * (1 - a) + corner(x + 1, y) * a) * (1 - c) + (corner(x, y + 1) * (1 - a) + corner(x + 1, y + 1) * a) * c; };
    const vary = (l) => { const r = R.next(); return l.length > 3 ? (r < 0.62 ? l[0] : r < 0.75 ? l[1] : r < 0.87 ? l[2] : l[3]) : r < 0.7 ? l[0] : r < 0.88 ? l[1] : l[2] || l[1]; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = idx(x, y); if (!kind[k]) continue; const t = look(k), h = m.height[k], cx = (x + 0.5) * CELL, cz = (y + 0.5) * CELL, bed = m.hazards.teeth.some((q) => q.cells.some(([a, d]) => a === x && d === y)), wet = m.hazards.ceiling.some((q) => q.cells.some(([a, d]) => a === x && d === y)), lamp = m.lamps.some((q) => Math.abs(q.x - cx) < 0.1 && Math.abs(q.z - cz) < 0.1), quarter = (R.int(0, 3) * Math.PI) / 2;
      put(bed ? `floor_crack_${vary(["a", "b", "b"])}`.replace(/^/, "env_") : `env_floor_${FLOOR[t]}_${t === "car" ? "a" : vary(["a", "b", "c"])}`, cx, 0, cz, quarter, flat); put(t === "car" ? "env_ceil_car_a" : `env_ceil_${CEIL[t] || "ceilp"}_${wet || lamp ? "a" : vary(["a", "b", "c"])}`, cx, h, cz, R.int(0, 1) * Math.PI, flat);
      D4.forEach(([dx, dy], r) => {
        const nk = at(x + dx, y + dy), nh = nk ? m.height[idx(x + dx, y + dy)] : 0, wx = cx + dx * CELL * 0.5, wz = cz + dy * CELL * 0.5, rot = (r * Math.PI) / 2, sy = r & 1 ? 1.004 : 1; if (nk && (nh >= h || kind[k] === 3)) return;   // (a hair taller one way round, so trims meeting in a corner do not lie in one plane)
        if (nk) { put(nk === 3 ? "env_lintel_lift" : "env_lintel_" + t, wx, 0, wz, rot, () => 0.8); return; }
        const s = m.solid[k], prop = s >= 0; put(`env_wall_${t}_${t === "car" ? "a" : prop ? "a" : vary(["a", "b", "c", "d"])}`, wx, 0, wz, rot, (_, py) => 0.55 + 0.45 * Math.min(1, py / 0.9) - 0.35 * Math.max(0, (py - h + 0.8) / 0.8), sy);
        if ((t === "corr" || t === "machine" || t === "drain") && r < 2) put(r ? "env_pipe_b" : "env_pipe_a", wx, h, wz, rot);
      });
    }
    for (const p of m.props) put("furn_" + p.type, p.x, 0, p.z, (p.rot * Math.PI) / 2);
    this.tubes = {}; for (const l of m.lamps) { put("env_lamp", l.x, l.y, l.z, 0); const n = !l.on ? "dead" : (l.bad ? "bad" : "good") + (l.warm ? "Warm" : ""); mx.makeTranslation(l.x, l.y, l.z); (this.tubes[n] ||= new Merge()).add(still("env_lamptube"), mx); }
    this.signs(put); const F = m.lift; put("env_liftframe", F.x, 0, F.doorZ, Math.PI); put("env_carlight", F.x, 2.5, F.z, 0);
    this.group.add(b.build((p, n) => this.bake(p, n)), quiet.build((p, n) => this.bake(p, n), false));   /* (floors, ceilings and what is fixed to them throw no shadow anyone could see) */ for (const [n, T] of Object.entries(this.tubes)) { const g = T.build((p, q) => this.bake(p, q)); for (const o of g.children) o.material = o.material.clone(); this.group.add(g); this.tubes[n] = g.children.map((o) => o.material); } this.lift();
  }
  // which cells each burning lamp can see
  lampSee() { for (const l of this.m.lamps) { if (!l.on) continue; l.see = new Set(); const [cx, cy] = cellOf(l.x, l.z); for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) if (!this.nav.wall(x, y) && this.nav.see(l.x, l.z, (x + 0.5) * CELL, (y + 0.5) * CELL, 3)) l.see.add(y * W + x); } this.on = this.m.lamps.filter((l) => l.on); }
  lightAt(x, y, z, nx, ny, nz, S, F) {
    const px = x + nx * 0.12, pz = z + nz * 0.12, [cx, cy] = cellOf(px, pz), k = cy * W + cx;
    for (const l of this.on) { const dx = l.x - x, dz = l.z - z, dy = l.y - 0.15 - y, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 90 || !l.see.has(k)) continue; const d = Math.sqrt(d2), c = Math.max(0.12, (dx * nx + dy * ny + dz * nz) / d), v = ((c * 7.5) / (1 + d2 * 0.55)) * Math.max(0, 1 - d2 / 90), T = l.bad ? F : S, w = l.warm ? [1, 0.66, 0.36] : [0.72, 0.92, 1]; T[0] += v * w[0]; T[1] += v * w[1]; T[2] += v * w[2]; }
  }
  bake(pos, nor) { const n = pos.length, s = new Float32Array(n), f = new Float32Array(n), S = [0, 0, 0], F = [0, 0, 0]; for (let i = 0; i < n; i += 3) { S.fill(0); F.fill(0); this.lightAt(pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2], S, F); s.set(S, i); f.set(F, i); } return [s, f]; }
  ambient(x, y, z, fl) { const S = [0, 0, 0], F = [0, 0, 0]; this.lightAt(x, y, z, 0, 0, 0, S, F); return [0, 1, 2].map((i) => (S[i] + F[i] * fl) * 3.2); }
  // which way out, along the corridors, and the name of every room
  signs(put) {
    const m = this.m, F = flood(m, m.lift.cx, m.lift.cy - 1), placed = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = idx(x, y); if (m.kind[k] !== 2 || F[k] < 3 || placed.some(([a, c]) => Math.hypot(a - x, c - y) < 6)) continue; for (let r = 0; r < 4; r++) { const [dx, dy] = D4[r]; if (m.kind[idx(x + dx, y + dy)]) continue; const a = F[idx(x + dy, y + dx)], c = F[idx(x - dy, y - dx)]; if (a < 0 || c < 0 || a === c) continue; const s = a < c ? 1 : -1, tx = dy * s, tz = dx * s, right = tx * -dy + tz * dx > 0; /* the way home along this wall, to the right hand of someone facing it */ put(right ? "env_sign_right" : "env_sign_left", (x + 0.5 + dx * 0.485) * CELL, 1.82, (y + 0.5 + dy * 0.485) * CELL, (r * Math.PI) / 2); placed.push([x, y]); (this.ways ||= []).push({ x: (x + 0.5 + dx * 0.5) * CELL, z: (y + 0.5 + dy * 0.5) * CELL, nx: -dx, nz: -dy }); break; } }
    m.rooms.forEach((r, i) => { r.code = "ABCDEF"[i % 6] + "-" + (11 + i * 7) % 100; let done = false; for (let x = r.x + 1; x < r.x + r.w - 1 && !done; x++) for (const [y, dy, rot] of [[r.y, -1, 0], [r.y + r.h - 1, 1, Math.PI]]) { if (done || m.kind[idx(x, y + dy)] || m.kind[idx(x + 1, y + dy)] || m.kind[idx(x - 1, y + dy)]) continue; const s = m.solid[idx(x, y)]; if (s >= 0 && m.props[s].h > 1.9) continue; const cx = (x + 0.5) * CELL, wz = (y + 0.5 + dy * 0.485) * CELL; put("env_sign_" + r.type, cx, 2.24, wz, rot); [...r.code].forEach((g, j) => { const lx = -0.55 + j * 0.1; put("env_glyphs", cx + lx * Math.cos(rot), 2.284, wz - dy * 0.0275, rot, null, 1, "g" + g); }); done = true; (this.names ||= []).push({ x: cx, z: wz, nz: -dy }); } });
  }
  lift() {
    const L = this.m.lift, add = (n, x, y, z, ry) => { const A = new Actor(n); A.root.position.set(x, y, z); A.root.rotation.y = ry; A.light(this.ambient(x, y + 1, z - 0.3, 1)); this.group.add(A.root); return A; };
    this.doors = [-1, 1].map((s) => add("env_liftdoor", L.x + (s * L.w) / 4, 0, L.doorZ + 0.075, Math.PI)); this.panels = [add("env_liftpanel", L.panel.x, 1.25, L.doorZ, Math.PI), add("env_liftpanel", L.x - L.w / 2, 1.3, L.z - 0.9, Math.PI / 2)]; this.board = add("env_board", L.x, 2.82, L.doorZ, Math.PI); this.openK = 0;
  }
  update(sim, t, dt, fl) {
    const L = sim.lift, M0 = this.m.lift; this.openK += ((L.state === "open" ? 1 : 0) - this.openK) * Math.min(1, dt * 3.2); this.doors.forEach((d, i) => { const s = i ? 1 : -1; d.root.position.x = M0.x + (s * M0.w) / 4 + s * this.openK * (M0.w / 2 - 0.02); });
    for (const p of this.panels) for (const n of ["idle", "called", "open"]) p.P[n].visible = L.state === n && (n !== "called" || Math.sin(t * 8) > -0.2); const sec = Math.min(99, Math.ceil(L.t)); for (const n of ["idle", "called", "open"]) this.board.P[n].visible = L.state === n; for (let i = 0; i < 10; i++) { this.board.P["t" + i].visible = L.state !== "idle" && Math.floor(sec / 10) === i && i > 0; this.board.P["u" + i].visible = L.state !== "idle" && sec % 10 === i; }
    for (const [n, L2] of Object.entries(this.tubes)) for (const q of L2) { const v = n === "dead" ? 0 : n.startsWith("bad") ? fl : 1, c = n.endsWith("Warm") ? [1.6, 1.05, 0.6] : [1.15, 1.45, 1.55]; q.color.setRGB(...c.map((a) => 0.09 + a * v)); }
  }
}
