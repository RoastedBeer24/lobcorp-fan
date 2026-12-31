// 마네킹 줄 — number. Figures stand in a line along a wall. Every fresh look at them adds one more. When there are as many
// as there are of us, each steps out after someone. Break them down below our number and they all stop where they are.
// The fewer of us are left, the smaller the number they need.
import { CELL } from "../data.js";
const HP = 4, SPEED = 1.95;
class Row {
  constructor(site) { this.site = site; this.x = site.slots[3].x; this.z = site.slots[3].z; this.fig = []; this.cd = 0; this.was = new Map(); this.awake = false; this.known = false; for (const i of [3, 4]) this.add(i); }
  add(i) { const s = this.site.slots[i]; this.fig.push({ i, x: s.x, z: s.z, yaw: this.site.yaw, r: 0.26, hp: HP, born: 0, walk: 0, cd: 0 }); }
  free() { return [4, 2, 5, 1, 6, 0, 7, 3].find((i) => !this.fig.some((f) => Math.hypot(f.x - this.site.slots[i].x, f.z - this.site.slots[i].z) < 0.6)); }
  targets() { return this.fig; }
  block(p) { for (const f of this.fig) { const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz), R = f.r + 0.3; if (d < R && d > 1e-4) { p.x = f.x + (dx / d) * R; p.z = f.z + (dz / d) * R; } } }
  cost(k, W) { const x = ((k % W) + 0.5) * CELL, z = (Math.floor(k / W) + 0.5) * CELL; for (const f of this.fig) if (Math.abs(f.x - x) < 1 && Math.abs(f.z - z) < 1) return 6; return 0; }
  damage(s, f, d, by) { f.hp -= d; f.hitT = s.t; if (f.hp > 0) return; this.fig.splice(this.fig.indexOf(f), 1); s.emit("break", { x: f.x, z: f.z }); s.noise(f.x, f.z, 9, "crash", by); s.learn("row", "부수면 수가 준다"); }
  step(s, dt) {
    const n = s.up().length; this.cd -= dt; for (const f of this.fig) f.born += dt;
    // a fresh look: from not seeing any of them to seeing one
    for (const p of s.up()) {
      const sees = this.fig.some((f) => s.looking(p, f.x, f.z, 12, 0.55)), was = this.was.get(p.id) || 0;
      if (sees && s.t - was > 1.4 && this.cd <= 0 && !this.awake && (p.human || !this.known)) { const i = this.fig.length < 8 ? this.free() : undefined; const first = !this.known; this.known = true; s.learn("row"); if (p.ai && first) s.say(p, "row", "저기 마네킹이 서 있다. 자꾸 쳐다보지 마."); if (i !== undefined && !(first && was === 0)) { this.add(i); this.cd = 2.2; s.emit("rowgrow", { x: this.site.slots[i].x, z: this.site.slots[i].z, n: this.fig.length }); s.learn("row", "시선을 뗐다 다시 볼 때마다 하나 늘어난다"); } else this.cd = 1.2; }
      if (sees) this.was.set(p.id, s.t);
    }
    if (!this.awake && this.known && this.fig.length >= n && n > 0) { this.awake = true; s.emit("rowwake", { x: this.fig[0].x, z: this.fig[0].z }); s.learn("row", "우리 인원수와 같아지면 걸어 나온다"); }
    if (this.awake && (this.fig.length < n || !this.fig.length)) { this.awake = false; for (const f of this.fig) { f.path = null; f.walk = 0; } s.emit("rowstop", {}); }
    if (!this.awake) return;
    const L = s.up(); this.fig.forEach((f, j) => {
      f.cd -= dt; let t = L[j % L.length]; if (!t) return; const near = L.reduce((a, p) => (Math.hypot(p.x - f.x, p.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? p : a), t); if (Math.hypot(near.x - f.x, near.z - f.z) < 2.5) t = near;
      const d = Math.hypot(t.x - f.x, t.z - f.z);
      if (d < 0.95) { f.walk = 0; f.yaw = Math.atan2(-(t.x - f.x), -(t.z - f.z)); if (f.cd <= 0) { f.cd = 1.5; f.grab = s.t; s.hurt(t, 22, "마네킹 줄", f); } return; }
      f.rp = (f.rp || 0) - dt; if (!f.path || f.rp <= 0) { f.rp = 0.7 + (j % 4) * 0.1; f.path = s.nav.path(f.x, f.z, t.x, t.z); }
      let g = f.path?.[0]; while (g && Math.hypot(g.x - f.x, g.z - f.z) < 0.35) { f.path.shift(); g = f.path[0]; } if (d < 6 && s.nav.clear(f.x, f.z, t.x, t.z)) g = t; if (!g) { f.walk = 0; return; }
      const dx = g.x - f.x, dz = g.z - f.z, l = Math.hypot(dx, dz) || 1; f.x += (dx / l) * SPEED * dt; f.z += (dz / l) * SPEED * dt; f.yaw = Math.atan2(-dx, -dz); f.walk = 1;
    });
    for (let i = 0; i < this.fig.length; i++) for (let j = i + 1; j < this.fig.length; j++) { const a = this.fig[i], b = this.fig[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, R = 0.58; if (d < R) { const o = (R - d) / d / 2; a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o; } }
    for (const f of this.fig) { for (const p of L) { const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d < 0.6) { f.x = p.x + (dx / d) * 0.6; f.z = p.z + (dz / d) * 0.6; } } s.nav.slide(f, f.r); }
    for (const p of L) { this.block(p); s.nav.slide(p); }   // (a figure with a wall at its back gives no more ground: the person does)
  }
}
export default { id: "row", name: "마네킹 줄", sense: "숫자", spawn: (s) => s.map.hazards.row.slice(0, 2).map((h) => new Row(h)) };
