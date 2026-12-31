// The facility as meshes: floors, walls, ceilings, pipes, signs, furniture — merged per material, with the light of the
// lamps worked out once per vertex (so it never leaks through a wall and costs nothing to draw).
import * as THREE from "three";
import { CELL, ROOM_KO } from "../sim/data.js";
import { W, H, idx, D4, cellOf, flood } from "../sim/map.js";
import { Batch } from "./batch.js";
import { M, label } from "./tex.js";
import { furniture } from "./furniture.js";
const LOOK = { hall: ["tile", "wdark", "wtile"], shops: ["tile", "wtile", "paint"], platform: ["tile", "wdark", "wtile"], machine: ["plate", "concd", "conc"], drain: ["wetf", "concd", "concd"], storage: ["slab", "conc", "conc"], office: ["carpet", "paint", "paint"], corr: ["slab", "wtile", "conc"], car: ["plate", "steel", "steel"] };
export class Level {
  constructor(sim) {
    const m = (this.m = sim.map), X = M(), b = new Batch(), kind = m.kind, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : kind[idx(x, y)]); this.nav = sim.nav; this.group = new THREE.Group(); const lookOf = (k) => LOOK[kind[k] === 3 ? "car" : m.roomAt[k] >= 0 ? m.rooms[m.roomAt[k]].type : "corr"];
    this.lampSee();
    const shade = (x, y) => { let n = 0; for (const [a, c] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) if (!at(a, c)) n++; return n ? 0.58 : 1; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = idx(x, y); if (!kind[k]) continue; const [f, lo, hi] = lookOf(k), h = m.height[k], x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL, U = (a, c) => [a / 2, c / 2], c = [shade(x, y + 1), shade(x + 1, y + 1), shade(x + 1, y), shade(x, y)];
      const teeth = m.hazards.teeth.some((t) => t.cells.some(([a, d]) => a === x && d === y));
      b.quad(X[teeth ? "crack" : f], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], [...U(x0, -z1), ...U(x1, -z1), ...U(x1, -z0), ...U(x0, -z0)], c); b.quad(X.ceil, [x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0], [...U(x0, z0), ...U(x1, z0), ...U(x1, z1), ...U(x0, z1)], [c[3], c[2], c[1], c[0]]);
      for (const [dx, dy] of D4) {
        const nk = at(x + dx, y + dy), nh = nk ? m.height[idx(x + dx, y + dy)] : 0; if (nk && nh >= h) continue; if (kind[k] === 3 !== (nk === 3) && nk) { if (kind[k] === 3) continue; }
        const P = dy < 0 ? [[x0, z0], [x1, z0]] : dy > 0 ? [[x1, z1], [x0, z1]] : dx < 0 ? [[x0, z1], [x0, z0]] : [[x1, z0], [x1, z1]], n = [-dx, 0, -dy], ua = dy ? P[0][0] : P[0][1], ub = dy ? P[1][0] : P[1][1];
        const strip = (mt, a, d, s0, s1) => b.quad(X[mt], [P[0][0], a, P[0][1]], [P[1][0], a, P[1][1]], [P[1][0], d, P[1][1]], [P[0][0], d, P[0][1]], n, [ua / 2, a / 2, ub / 2, a / 2, ub / 2, d / 2, ua / 2, d / 2], [s0, s0, s1, s1]);
        if (nh) strip(hi, nh, h, 0.8, 0.6); else { strip(lo, 0, 1.25, 0.55, 1); strip(hi, 1.25, h, 1, 0.6); }
      }
    }
    // the wall over and beside the lift door has a frame; pipes run along the ceilings of the corridors
    const pipes = new Batch(); for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) { const k = idx(x, y); if (kind[k] !== 2 && !(kind[k] === 1 && ["machine", "drain"].includes(m.rooms[m.roomAt[k]].type))) continue; const h = m.height[k], cx = (x + 0.5) * CELL, cz = (y + 0.5) * CELL; if (!at(x, y - 1)) pipes.lathe(X.rust, cx, h - 0.2, y * CELL + 0.13, [[-CELL / 2, 0.055], [CELL / 2, 0.055]], { n: 7, r: [0, 0, 90], p: [cx, h - 0.2, y * CELL + 0.13], ends: false }).box(X.dark, cx, h - 0.28, y * CELL + 0.07, 0.05, 0.28, 0.14); if (!at(x - 1, y)) pipes.lathe(X.steel, x * CELL + 0.1, h - 0.42, cz, [[-CELL / 2, 0.04], [CELL / 2, 0.04]], { n: 7, r: [90, 0, 0], p: [x * CELL + 0.1, h - 0.42, cz], ends: false }).box(X.dark, x * CELL + 0.055, h - 0.48, cz, 0.11, 0.05, 0.05); }
    b.add(pipes, new THREE.Matrix4());
    for (const p of m.props) { const q = furniture(p.type, p.type === "pillar" ? m.height[idx(...p.cells[0])] : p.h), mx = new THREE.Matrix4().makeRotationY((p.rot * Math.PI) / 2); mx.setPosition(p.x, 0, p.z); b.add(q, mx); }
    this.lampMeshes = []; for (const l of m.lamps) { const q = new Batch(true); q.box(X.dark, l.x, l.y - 0.07, l.z, 1.0, 0.07, 0.24); b.add(q, new THREE.Matrix4()); const g = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.025, 0.14), new THREE.MeshBasicMaterial({ color: "#33383c" })); g.position.set(l.x, l.y - 0.083, l.z); this.group.add(g); this.lampMeshes.push([g, l]); }
    this.group.add(b.build({ bake: (p, n) => this.bake(p, n) })); this.signs(sim); this.lift(sim, X);
  }
  // which cells each burning lamp can see
  lampSee() { for (const l of this.m.lamps) { if (!l.on) continue; l.see = new Set(); const [cx, cy] = cellOf(l.x, l.z); for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) if (!this.nav.wall(x, y) && this.nav.see(l.x, l.z, (x + 0.5) * CELL, (y + 0.5) * CELL, 3)) l.see.add(y * W + x); } this.on = this.m.lamps.filter((l) => l.on); }
  lightAt(x, y, z, nx, ny, nz, S, F) {
    const px = x + nx * 0.12, pz = z + nz * 0.12, [cx, cy] = cellOf(px, pz), k = cy * W + cx;
    for (const l of this.on) { const dx = l.x - x, dz = l.z - z, dy = l.y - 0.15 - y, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 90 || !l.see.has(k)) continue; const d = Math.sqrt(d2), c = Math.max(0.12, (dx * nx + dy * ny + dz * nz) / d), v = ((c * 7.5) / (1 + d2 * 0.55)) * Math.max(0, 1 - d2 / 90), T = l.bad ? F : S, w = l.warm ? [1, 0.66, 0.36] : [0.72, 0.92, 1]; T[0] += v * w[0]; T[1] += v * w[1]; T[2] += v * w[2]; }
  }
  bake(pos, nor) { const n = pos.length, s = new Float32Array(n), f = new Float32Array(n), S = [0, 0, 0], F = [0, 0, 0]; for (let i = 0; i < n; i += 3) { S.fill(0); F.fill(0); this.lightAt(pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2], S, F); s.set(S, i); f.set(F, i); } return [s, f]; }
  ambient(x, y, z, fl) { const S = [0, 0, 0], F = [0, 0, 0]; this.lightAt(x, y, z, 0, 0, 0, S, F); return [0, 1, 2].map((i) => (S[i] + F[i] * fl) * 3.2); }
  signs(sim) {
    const m = this.m, F = flood(m, m.lift.cx, m.lift.cy - 1), put = (tx, w, h, x, y, z, n) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); g.material.color.setScalar(0.85); g.position.set(x + n[0] * 0.03, y, z + n[1] * 0.03); g.rotation.y = Math.atan2(n[0], n[1]); this.group.add(g); const p = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.02), M().dark.clone()); p.material = new THREE.MeshStandardMaterial({ color: "#15201c", roughness: 0.6 }); p.position.set(x + n[0] * 0.012, y, z + n[1] * 0.012); p.rotation.y = g.rotation.y; this.group.add(p); };
    const L = label("◀  승강기", { fg: "#5dffa8", bg: "#0c1a14" }), Rr = label("승강기  ▶", { fg: "#5dffa8", bg: "#0c1a14" }), placed = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = idx(x, y); if (m.kind[k] !== 2 || F[k] < 3 || placed.some(([a, c]) => Math.hypot(a - x, c - y) < 6)) continue; for (const [dx, dy] of D4) { if (m.kind[idx(x + dx, y + dy)]) continue; const a = F[idx(x + dy, y + dx)], c = F[idx(x - dy, y - dx)]; if (a < 0 || c < 0 || a === c) continue; const s = a < c ? 1 : -1, tx = dy * s, ty = dx * s; /* the way home, along this wall */ const nx = -dx, nz = -dy, rx = nz, rz = -nx; put(tx * rx + ty * rz > 0 ? Rr : L, 0.9, 0.225, (x + 0.5 + dx * 0.5) * CELL, 1.95, (y + 0.5 + dy * 0.5) * CELL, [nx, nz]); placed.push([x, y]); break; } }
    m.rooms.forEach((r, i) => { r.code = String.fromCharCode(65 + (i % 6)) + "-" + String(11 + i * 7).slice(0, 2); const tx = label(`${r.code}  ${ROOM_KO[r.type]}`, { w: 384, bg: "#1a1c1e", fg: "#d8d2bc", font: 32 }); let done = 0; for (let x = r.x + 1; x < r.x + r.w - 1 && done < 1; x++) for (const [y, dy] of [[r.y, -1], [r.y + r.h - 1, 1]]) { if (done || m.kind[idx(x, y + dy)] || m.kind[idx(x + 1, y + dy)] || m.kind[idx(x - 1, y + dy)]) continue; const s = m.solid[idx(x, y)]; if (s >= 0 && m.props[s].h > 1.9) continue; put(tx, 1.32, 0.22, (x + 0.5) * CELL, 2.35, (y + 0.5 + dy * 0.5) * CELL, [0, -dy]); done++; } });
  }
  lift(sim, X) {
    const L = this.m.lift, b = new Batch(true), h = 2.5, hh = 4.4; for (const s of [-1, 1]) b.box(X.steel, L.x + s * (L.w / 2 + 0.09), 0, L.doorZ - 0.05, 0.18, h, 0.1); b.box(X.steel, L.x, h, L.doorZ - 0.05, L.w + 0.36, 0.2, 0.1).box(X.hazard, L.x, 0.0, L.doorZ - 0.3, L.w, 0.006, 0.24); b.box(X.dark, L.panel.x, 1.05, L.doorZ - 0.03, 0.22, 0.4, 0.06); void hh; b.box(X.dark, L.x - 1.45, 1.1, L.z - 0.9, 0.06, 0.42, 0.24); this.group.add(b.build({ bake: (p, n) => this.bake(p, n) }));
    const btn = (x, y, z, ry) => { const g = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.03), new THREE.MeshBasicMaterial({ color: "#5dffa8" })); g.position.set(x, y, z); g.rotation.y = ry; this.group.add(g); return g; }; this.btn = btn(L.panel.x, 1.27, L.doorZ - 0.07, 0); this.btn2 = btn(L.x - 1.41, 1.33, L.z - 0.9, Math.PI / 2);
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.4), new THREE.MeshBasicMaterial({ transparent: true })); this.board.position.set(L.x, h + 0.55, L.doorZ - 0.04); this.board.rotation.y = Math.PI; this.group.add(this.board); this.boardCv = document.createElement("canvas"); this.boardCv.width = 512; this.boardCv.height = 120; this.board.material.map = new THREE.CanvasTexture(this.boardCv); this.board.material.map.colorSpace = THREE.SRGBColorSpace;
    this.doors = [-1, 1].map((s) => { const q = new Batch(true); q.box(X.steel, 0, 0.01, 0, L.w / 2 - 0.004, h - 0.02, 0.07).box(X.hazard, 0, 1.0, -0.002, L.w / 2 - 0.05, 0.14, 0.078); const g = q.build({ bake: (p, n) => { const w = p.map((v, i) => v + [L.x + (s * L.w) / 4, 0, L.doorZ + 0.02][i % 3]); return this.bake(w, n); } }); g.position.set(L.x + (s * L.w) / 4, 0, L.doorZ + 0.02); this.group.add(g); return g; });
    this.carLight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.5), new THREE.MeshBasicMaterial({ color: "#dfefff" })); this.carLight.position.set(L.x, h - 0.03, L.z); this.group.add(this.carLight); this.openK = 0;
  }
  update(sim, t, dt, fl) {
    const L = sim.lift, M0 = this.m.lift; this.openK += ((L.state === "open" ? 1 : 0) - this.openK) * Math.min(1, dt * 3.2); this.doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.x = M0.x + (s * M0.w) / 4 + s * this.openK * (M0.w / 2 - 0.12); d.visible = this.openK < 0.97; });
    const col = L.state === "idle" ? "#5dffa8" : L.state === "called" ? (Math.sin(t * 8) > 0 ? "#ffb24a" : "#4a2c08") : "#e8f2ff"; this.btn.material.color.set(col); const txt = L.state === "idle" ? "대기" : L.state === "called" ? `도착까지 ${Math.ceil(L.t)}초` : `출발까지 ${Math.ceil(L.t)}초`;
    if (txt !== this.btxt) { this.btxt = txt; const c = this.boardCv.getContext("2d"); c.fillStyle = "#0c1210"; c.fillRect(0, 0, 512, 120); c.fillStyle = L.state === "idle" ? "#5dffa8" : "#ffb24a"; c.font = '700 60px "Noto Sans KR",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, 256, 64); this.board.material.map.needsUpdate = true; }
    for (const [g, l] of this.lampMeshes) { const v = l.on ? (l.bad ? fl : 1) : 0; g.material.color.setRGB(...(l.on ? (l.warm ? [1.5, 1, 0.55] : [1.1, 1.4, 1.5]).map((c) => 0.05 + c * v) : [0.05, 0.055, 0.06])); }
  }
}
