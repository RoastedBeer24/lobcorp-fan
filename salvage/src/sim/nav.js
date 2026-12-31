// Walking: a circle against walls and furniture, lines of sight, and A* over the cells.
import { CELL, BODY_R } from "./data.js";
import { W, H, idx, cellOf } from "./map.js";

export class Nav {
  constructor(map) { this.m = map; this.liftOpen = false; this.g = new Float32Array(W * H); this.from = new Int32Array(W * H); }
  wall(x, y) { return x < 0 || y < 0 || x >= W || y >= H || this.m.kind[idx(x, y)] === 0; }
  blocked(x, y) { if (this.wall(x, y)) return true; const k = idx(x, y); return this.m.solid[k] >= 0 || (this.m.kind[k] === 3 && !this.liftOpen); }
  // push a circle out of everything solid
  slide(o, r = BODY_R) {
    const m = this.m;
    for (let n = 0; n < 3; n++) {
      const [cx, cy] = cellOf(o.x, o.z); let hit = false;
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
        if (this.wall(x, y)) hit = push(o, r, x * CELL, (x + 1) * CELL, y * CELL, (y + 1) * CELL) || hit;
        else { const s = m.solid[idx(x, y)]; if (s >= 0) { const p = m.props[s]; hit = push(o, r, p.x0, p.x1, p.z0, p.z1) || hit; } }
      }
      const L = m.lift; if (!this.liftOpen) hit = push(o, r, L.x - L.w / 2, L.x + L.w / 2, L.doorZ - 0.06, L.doorZ + 0.1) || hit;
      if (!hit) break;
    }
  }
  // can one be seen from the other? (walls, and furniture taller than the eye)
  see(ax, az, bx, bz, eye = 1.5) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.22);
    for (let i = 1; i < n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, [cx, cy] = cellOf(x, z); if (this.wall(cx, cy)) return false; const k = idx(cx, cy); if (this.m.kind[k] === 3 !== (this.m.kind[idx(...cellOf(ax, az))] === 3) && !this.liftOpen) return false; const s = this.m.solid[k]; if (s >= 0) { const p = this.m.props[s]; if (p.h > eye && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return false; } }
    return true;
  }
  // a straight walk with room for the shoulders
  clear(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az); if (d < 0.01) return true; const n = Math.ceil(d / 0.3), px = (-(bz - az) / d) * 0.36, pz = ((bx - ax) / d) * 0.36;
    for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; for (const s of [-1, 1]) if (i && this.blocked(...cellOf(x + px * s, z + pz * s))) return false; }
    return true;
  }
  nearestFree(x, z) { const [cx, cy] = cellOf(x, z); if (!this.blocked(cx, cy)) return [cx, cy]; let best = null, bd = 1e9; for (let r = 1; r < 5 && !best; r++) for (let y = cy - r; y <= cy + r; y++) for (let a = cx - r; a <= cx + r; a++) if (!this.blocked(a, y)) { const d = Math.hypot((a + 0.5) * CELL - x, (y + 0.5) * CELL - z); if (d < bd) { bd = d; best = [a, y]; } } return best; }
  /** cells from a to b as points; cost(k) adds to the price of a cell */
  path(ax, az, bx, bz, cost = null) {
    const A = this.nearestFree(ax, az), B = this.nearestFree(bx, bz); if (!A || !B) return null;
    const g = this.g.fill(1e9), from = this.from.fill(-1), goal = idx(...B), s = idx(...A), heap = [[0, s]], h = (k) => { const dx = Math.abs((k % W) - B[0]), dy = Math.abs(Math.floor(k / W) - B[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    g[s] = 0; const done = new Uint8Array(W * H);
    const pushH = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const popH = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) {
      const [, k] = popH(); if (done[k]) continue; done[k] = 1; if (k === goal) break; const x = k % W, y = Math.floor(k / W);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (this.blocked(nx, ny) || (dx && dy && (this.blocked(nx, y) || this.blocked(x, ny)))) continue; const n = idx(nx, ny), v = g[k] + (dx && dy ? 1.414 : 1) + (cost ? cost(n) : 0); if (v < g[n]) { g[n] = v; from[n] = k; pushH([v + h(n), n]); } }
    }
    if (!done[goal]) return null;
    const out = []; for (let k = goal; k !== s && k >= 0; k = from[k]) out.push({ x: ((k % W) + 0.5) * CELL, z: (Math.floor(k / W) + 0.5) * CELL, k }); out.reverse();
    if (out.length && !this.blocked(...cellOf(bx, bz))) { out[out.length - 1].x = bx; out[out.length - 1].z = bz; }
    return out;
  }
}
function push(o, r, x0, x1, z0, z1) {
  const nx = Math.max(x0, Math.min(x1, o.x)), nz = Math.max(z0, Math.min(z1, o.z)), dx = o.x - nx, dz = o.z - nz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r - 1e-9) return false;
  if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; return true; }
  const l = o.x - x0, R = x1 - o.x, t = o.z - z0, b = z1 - o.z, mn = Math.min(l, R, t, b);   // the centre is inside: out by the nearest side
  if (mn === l) o.x = x0 - r; else if (mn === R) o.x = x1 + r; else if (mn === t) o.z = z0 - r; else o.z = z1 + r; return true;
}
