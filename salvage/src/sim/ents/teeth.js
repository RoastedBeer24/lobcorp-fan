// 이빨 화단 — tremor. A bed of floor where teeth lie just under the tiles. Running, heavy loads and loud blows bring them up;
// a careful walk does not. Once they are out they bite whoever stands among them, and go back when it is quiet.
import { CELL } from "../data.js";
import { idx, cellOf } from "../map.js";
class Teeth {
  constructor(site) { this.cells = site.cells.map(([x, y]) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL, k: idx(x, y) })); this.set = new Set(this.cells.map((c) => c.k)); this.x = this.cells.reduce((a, c) => a + c.x, 0) / this.cells.length; this.z = this.cells.reduce((a, c) => a + c.z, 0) / this.cells.length; this.grow = 0; this.out = false; this.known = false; this.cd = 0; }
  under(p) { return this.set.has(idx(...cellOf(p.x, p.z))); }
  near(x, z) { let d = 1e9; for (const c of this.cells) d = Math.min(d, Math.hypot(c.x - x, c.z - z)); return d; }
  cost(k) { return this.known && this.set.has(k) ? 4 : 0; }
  hear(s, n) {
    const d = this.near(n.x, n.z); let v = 0; if (n.kind === "run") v = d < 5.5 ? 0.24 : 0; else if (n.kind === "step") v = d < 1 && n.by && s.weight(n.by) > 14 ? 0.12 : 0; else if (n.kind === "crash") v = d < 13 ? 0.9 : 0; else if (n.kind === "shot" || n.kind === "echo") v = d < 11 ? 0.7 : 0; else if (n.kind === "drop") v = d < 3 ? 0.35 : 0; else if (n.kind === "hit") v = d < 4 ? 0.2 : 0;
    if (!v) return; this.grow = Math.min(1.5, this.grow + v); this.quiet = 0; if (!this.known) { this.known = true; s.learn("teeth"); } if (this.grow > 0.35 && !this.out) s.emit("teethstir", { x: this.x, z: this.z });
  }
  step(s, dt) {
    this.quiet = (this.quiet || 0) + dt; this.cd -= dt; if (this.quiet > 1.5) this.grow = Math.max(0, this.grow - dt * 0.2);
    if (!this.known) for (const p of s.up()) if (this.cells.some((c) => s.looking(p, c.x, c.z, 5))) { this.known = true; s.learn("teeth"); if (p.ai) s.say(p, "teeth", "바닥에 이빨이 박혀 있다. 뛰지 마."); break; }
    if (!this.out && this.grow >= 1) { this.out = true; this.cd = 0.35; s.emit("teethout", { x: this.x, z: this.z }); s.learn("teeth", "뛰거나 큰 진동이 나면 돋아난다"); } else if (this.out && this.grow < 0.25) this.out = false;
    if (this.out && this.cd <= 0) { let bit = false; for (const p of s.up()) if (this.under(p)) { s.hurt(p, 17, "이빨 화단", { x: p.x, z: p.z }); p.held = 0.5; p.slow = 1.4; bit = true; } if (bit) { this.cd = 1.5; this.grow = Math.max(0, this.grow - 0.35); s.emit("bite", { x: this.x, z: this.z }); } }
  }
}
export default { id: "teeth", name: "이빨 화단", sense: "진동", spawn: (s) => s.map.hazards.teeth.slice(0, 3).map((h) => new Teeth(h)) };
