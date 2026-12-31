// The facility: rooms on a loose lattice joined by two-cell corridors, furniture that owns its cells, spots for loot,
// places kept free for what lives here. Everything reachable is checked, never assumed.
import { rng } from "./rng.js";
import { CELL } from "./data.js";
import { PROPS, ROOM_PROPS } from "./props.js";

const COLS = 5, ROWS = 4, LW = 11, LH = 10;
export const W = COLS * LW + 1, H = ROWS * LH + 5;
export const idx = (x, y) => y * W + x;
export const D4 = [[0, -1], [-1, 0], [0, 1], [1, 0]];   // the wall behind a prop turned by r × 90°
export const cellOf = (x, z) => [Math.floor(x / CELL), Math.floor(z / CELL)];
export const centre = (cx, cy) => ({ x: (cx + 0.5) * CELL, z: (cy + 0.5) * CELL });

export function buildMap(seed) {
  const R = rng(seed), kind = new Uint8Array(W * H), roomAt = new Int16Array(W * H).fill(-1), height = new Float32Array(W * H), keep = new Uint8Array(W * H), solid = new Int16Array(W * H).fill(-1);
  const m = { seed, W, H, kind, roomAt, height, solid, rooms: [], props: [], spots: [], lamps: [], hazards: { ceiling: [], teeth: [], row: [] } };
  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && kind[idx(x, y)] > 0;

  // rooms
  const lat = new Array(COLS * ROWS).fill(-1), platRow = R.int(0, 1), platCol = R.pick([0, 1, 2, 3]);
  const types = R.shuffle(["shops", "shops", "machine", "machine", "drain", "drain", "storage", "storage", "storage", "office", "office", "shops", "machine", "drain", "storage", "office", "shops", "storage"]);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (lat[r * COLS + c] >= 0) continue;
    let type = types[(r * COLS + c) % types.length], w = R.int(5, 9), h = R.int(5, 8), x, y;
    if (r === 3 && c === 2) { type = "hall"; w = 9; h = 7; x = c * LW + 1; y = ROWS * LH - h; }
    else if (r === platRow && c === platCol) { type = "platform"; w = 19; h = 8; x = c * LW + 2; y = r * LH + 1; lat[r * COLS + c + 1] = m.rooms.length; }
    else { x = c * LW + 1 + R.int(0, 9 - w); y = r * LH + 1 + R.int(0, 8 - h); }
    lat[r * COLS + c] = m.rooms.length;
    m.rooms.push({ i: m.rooms.length, x, y, w, h, type, depth: 0, links: [] });
    const ht = type === "platform" || type === "hall" ? 4.4 : type === "machine" ? 3.7 : 3.1;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = idx(i, j); kind[k] = 1; roomAt[k] = m.rooms.length - 1; height[k] = ht; }
  }
  // links: a spanning tree over the lattice, then a few loops so there is nearly always another way round
  const pairs = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const a = lat[r * COLS + c]; if (c + 1 < COLS) pairs.push([a, lat[r * COLS + c + 1], "h", r, c]); if (r + 1 < ROWS) pairs.push([a, lat[(r + 1) * COLS + c], "v", r, c]); }
  const up = m.rooms.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  const carve = (x, y) => { const k = idx(x, y); if (!kind[k]) { kind[k] = 2; height[k] = 2.6; } };
  const link = ([a, b, dir, r, c]) => {
    const A = m.rooms[a], B = m.rooms[b]; A.links.push(b); B.links.push(a);
    const mid = (lo, hi) => R.int(lo, Math.max(lo, hi));
    if (dir === "h") {
      const y0 = mid(A.y + 1, A.y + A.h - 3), y1 = mid(B.y + 1, B.y + B.h - 3), xa = A.x + A.w - 1, xb = B.x, mx = Math.max(xa + 1, Math.min(xb - 2, (c + 1) * LW - 1));
      for (let x = xa; x <= mx + 1; x++) for (const d of [0, 1]) carve(x, y0 + d);
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) + 1; y++) for (const d of [0, 1]) carve(mx + d, y);
      for (let x = mx; x <= xb; x++) for (const d of [0, 1]) carve(x, y1 + d);
    } else {
      const lx = c * LW + 1, clampA = (v, Q) => Math.max(Q.x + 1, Math.min(Q.x + Q.w - 3, v)), x0 = clampA(lx + R.int(1, 6), A), x1 = clampA(lx + R.int(1, 6), B), ya = A.y + A.h - 1, yb = B.y, my = Math.max(ya + 1, Math.min(yb - 2, (r + 1) * LH - 1));
      for (let y = ya; y <= my + 1; y++) for (const d of [0, 1]) carve(x0 + d, y);
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 1; x++) for (const d of [0, 1]) carve(x, my + d);
      for (let y = my; y <= yb; y++) for (const d of [0, 1]) carve(x1 + d, y);
    }
  };
  const rest = [];
  for (const p of R.shuffle(pairs)) { if (p[0] === p[1]) continue; const a = find(p[0]), b = find(p[1]); if (a !== b) { up[a] = b; link(p); } else rest.push(p); }
  for (const p of rest) if (R.chance(0.34)) link(p);

  // the lift: a car behind double doors in the south wall of the hall
  const hall = (m.hall = m.rooms.find((r) => r.type === "hall")), cx = hall.x + 4, cy = hall.y + hall.h;
  for (const d of [0, 1]) for (const e of [0, 1]) { const k = idx(cx + d, cy + e); kind[k] = 3; height[k] = 2.5; }
  m.lift = { cx, cy, x: (cx + 1) * CELL, z: (cy + 1) * CELL, doorZ: cy * CELL, w: 2 * CELL, panel: { x: cx * CELL - 0.55, y: 1.25, z: cy * CELL }, wait: { x: (cx + 1) * CELL, z: (cy - 1.6) * CELL } };
  for (let y = cy - 3; y < cy; y++) for (let x = cx - 1; x <= cx + 2; x++) keep[idx(x, y)] = 1;
  m.start = { x: m.lift.x, z: (cy - 2) * CELL };

  // depth: how far in, 0 at the hall and 1 at the far end
  const dist = flood(m, cx, cy - 1); let far = 1;
  for (const r of m.rooms) { r.cx = r.x + (r.w >> 1); r.cy = r.y + (r.h >> 1); r.dist = dist[idx(r.cx, r.cy)]; far = Math.max(far, r.dist); }
  for (const r of m.rooms) r.depth = r.dist / far;

  // doorways stay clear, and one step inside them
  for (const r of m.rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) for (const [dx, dy] of D4) {
    const nx = x + dx, ny = y + dy; if (open(nx, ny) && roomAt[idx(nx, ny)] !== r.i) { keep[idx(x, y)] = 1; if (open(x - dx, y - dy)) keep[idx(x - dx, y - dy)] = 1; }
  }

  // ground kept for what lives here, before the furniture goes in
  const deep = R.shuffle(m.rooms.filter((r) => r.type !== "hall" && r.depth > 0.22));
  for (const r of deep) {   // a line along a wall, eight places long
    if (m.hazards.row.length >= 3) break;
    const runs = []; for (const [dy, y] of [[-1, r.y], [1, r.y + r.h - 1]]) for (let x = r.x; x + 5 <= r.x + r.w; x++) { let ok = true; for (let i = 0; i < 5; i++) if (keep[idx(x + i, y)] || open(x + i, y + dy)) ok = false; if (ok) runs.push([x, y, dy]); }
    if (!runs.length) continue;
    const [x, y, dy] = R.pick(runs), wz = dy < 0 ? y * CELL : (y + 1) * CELL; for (let i = 0; i < 5; i++) { keep[idx(x + i, y)] = 1; if (open(x + i, y - dy)) keep[idx(x + i, y - dy)] = 1; }
    m.hazards.row.push({ room: r.i, slots: Array.from({ length: 8 }, (_, i) => ({ x: x * CELL + 0.6 + i * 0.9, z: wz - dy * 0.42 })), yaw: dy < 0 ? Math.PI : 0 }); r.used = true;
  }
  for (const r of deep) {   // a bed of floor
    if (m.hazards.teeth.length >= 3) break; if (r.used) continue;
    const cells = blob(R, R.int(8, 13), r.cx, r.cy, (x, y) => roomAt[idx(x, y)] === r.i && x > r.x && x < r.x + r.w - 1); for (const [x, y] of cells) keep[idx(x, y)] = 1;
    m.hazards.teeth.push({ room: r.i, cells }); r.used = true;
  }
  const corr = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (kind[idx(x, y)] === 2 && dist[idx(x, y)] > 9) corr.push([x, y]);
  for (const [x, y] of R.shuffle(corr)) {
    if (m.hazards.ceiling.length >= 4) break; if (m.hazards.ceiling.some((h) => Math.hypot(h.cells[0][0] - x, h.cells[0][1] - y) < 11)) continue;
    const cells = blob(R, R.int(6, 9), x, y, (a, b) => kind[idx(a, b)] === 2); if (cells.length >= 5) m.hazards.ceiling.push({ cells });
  }

  // furniture
  const place = (type, r, cells, x, z, rot) => {
    const P = PROPS[type], i = m.props.length; for (const [a, b] of cells) solid[idx(a, b)] = i;
    const odd = rot & 1, hw = (odd ? P.d : P.w) / 2, hd = (odd ? P.w : P.d) / 2;
    m.props.push({ i, type, room: r.i, x, z, rot, h: P.h, cells, x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
  };
  const tryPlace = (type, r, forced) => {
    const P = PROPS[type];
    for (let n = 0; n < (forced ? 1 : 14); n++) {
      const rot = forced ? forced.rot : R.int(0, 3), [bx, by] = D4[rot], odd = rot & 1, sw = odd ? P.cd : P.cw, sh = odd ? P.cw : P.cd;
      let x0 = forced ? forced.x : R.int(r.x, r.x + r.w - sw), y0 = forced ? forced.y : R.int(r.y, r.y + r.h - sh);
      if (P.wall && !forced) { if (bx < 0) x0 = r.x; if (bx > 0) x0 = r.x + r.w - sw; if (by < 0) y0 = r.y; if (by > 0) y0 = r.y + r.h - sh; }
      const cells = []; let ok = x0 >= r.x && y0 >= r.y && x0 + sw <= r.x + r.w && y0 + sh <= r.y + r.h;
      for (let y = y0; ok && y < y0 + sh; y++) for (let x = x0; ok && x < x0 + sw; x++) { const k = idx(x, y); if ((keep[k] && !forced) || solid[k] >= 0) ok = false; if (P.wall && !forced && ((bx && (bx < 0 ? x === x0 : x === x0 + sw - 1)) || (by && (by < 0 ? y === y0 : y === y0 + sh - 1))) && open(x + bx, y + by)) ok = false; cells.push([x, y]); }
      if (!ok) continue;
      for (const [x, y] of cells) solid[idx(x, y)] = 9999;
      const F = flood(m, cx, cy - 1); let cut = false;   // nothing may be walled off by it
      for (let k = 0; k < W * H && !cut; k++) if ((kind[k] === 1 || kind[k] === 2) && solid[k] < 0 && F[k] < 0) cut = true;
      for (const [x, y] of cells) solid[idx(x, y)] = -1;
      if (cut) continue;
      let x = (x0 + sw / 2) * CELL, z = (y0 + sh / 2) * CELL; const gap = 0.03;
      if (P.wall) { if (bx < 0) x = x0 * CELL + P.d / 2 + gap; if (bx > 0) x = (x0 + sw) * CELL - P.d / 2 - gap; if (by < 0) z = y0 * CELL + P.d / 2 + gap; if (by > 0) z = (y0 + sh) * CELL - P.d / 2 - gap; }
      place(type, r, cells, x, z, rot); return true;
    }
    return false;
  };
  tryPlace("bin", hall, { x: cx + 3, y: cy - 1, rot: 2 }); m.bin = m.props[0];
  const plat = m.rooms.find((r) => r.type === "platform"); if (plat) tryPlace("train", plat);
  for (const r of m.rooms) {
    const free = r.w * r.h / 10;
    for (const [type, per] of ROOM_PROPS[r.type]) { const n = Math.floor(free * per * R.range(0.7, 1.15) + R.next()); for (let i = 0; i < n; i++) tryPlace(type, r); }
  }

  // places where something may lie: on furniture, or on the bare floor of a room
  for (const p of m.props) { const a = (p.rot * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); for (const [lx, y, lz] of PROPS[p.type].slots) m.spots.push({ x: p.x + lx * c + lz * s, y, z: p.z - lx * s + lz * c, room: p.room, on: p.i, rot: a }); }
  for (const r of m.rooms) { if (r.type === "hall") continue; let n = 3; for (const [x, y] of R.shuffle(cellsOf(r))) { if (!n) break; const k = idx(x, y); if (solid[k] >= 0 || m.hazards.row.some((h) => h.room === r.i && h.slots.some((s) => Math.hypot(s.x - (x + 0.5) * CELL, s.z - (y + 0.5) * CELL) < 1.2))) continue; const c = centre(x, y); m.spots.push({ x: c.x + R.range(-0.3, 0.3), y: 0, z: c.z + R.range(-0.3, 0.3), room: r.i, on: -1, rot: R.range(0, 6) }); n--; } }

  const F = flood(m, cx, cy - 1); m.spots = m.spots.filter((s) => { const [x, y] = cellOf(s.x, s.z); return F[idx(x, y)] >= 0 || D4.some(([dx, dy]) => F[idx(x + dx, y + dy)] >= 0); });   // (only where a hand can reach)

  // lamps: most are dead; a few still burn, some badly
  for (const r of m.rooms) { const nx = Math.max(1, Math.round(r.w / 5)), ny = Math.max(1, Math.round(r.h / 5)); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const x = r.x + Math.floor(((a + 0.5) * r.w) / nx), y = r.y + Math.floor(((b + 0.5) * r.h) / ny); const s = solid[idx(x, y)]; if (s >= 0 && m.props[s].h > 2.5) continue; m.lamps.push({ ...centre(x, y), y: height[idx(x, y)], on: r.type === "hall" || R.chance(0.3 - r.depth * 0.18), bad: r.type !== "hall" && R.chance(0.5), warm: r.type === "machine" || r.type === "drain", room: r.i }); } }
  return m;
}

const cellsOf = (r) => { const o = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) o.push([x, y]); return o; };
function blob(R, n, x, y, ok) {
  if (!ok(x, y)) return []; const out = [[x, y]], seen = new Set([idx(x, y)]);
  for (let guard = 0; out.length < n && guard < 200; guard++) { const [a, b] = R.pick(out), [dx, dy] = R.pick(D4), k = idx(a + dx, b + dy); if (seen.has(k) || !ok(a + dx, b + dy)) continue; seen.add(k); out.push([a + dx, b + dy]); }
  return out;
}
export function flood(m, x, y) {
  const d = new Int16Array(W * H).fill(-1), q = [[x, y]]; d[idx(x, y)] = 0;
  for (let i = 0; i < q.length; i++) { const [a, b] = q[i], v = d[idx(a, b)]; for (const [dx, dy] of D4) { const nx = a + dx, ny = b + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = idx(nx, ny); if (d[k] >= 0 || !m.kind[k] || m.kind[k] === 3 || m.solid[k] >= 0) continue; d[k] = v + 1; q.push([nx, ny]); } }
  return d;
}
