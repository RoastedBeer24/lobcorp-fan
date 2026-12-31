// 젖은 천장 — light. Water that has gathered on a ceiling and hangs there. Shine at it long enough and it lets go: whoever
// stands under it is crushed, and it is loud. In the dark it does nothing at all. It climbs back after a while.
import { CELL } from "../data.js";
import { W, idx, cellOf } from "../map.js";
class Ceiling {
  constructor(site, s) { this.cells = site.cells.map(([x, y]) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL, k: idx(x, y) })); this.set = new Set(this.cells.map((c) => c.k)); this.x = this.cells[0].x; this.z = this.cells[0].z; this.h = s.map.height[this.cells[0].k]; this.charge = 0; this.state = "hang"; this.t = 0; this.known = false; }
  under(p) { return this.set.has(idx(...cellOf(p.x, p.z))); }
  cost(k) { return this.known && this.state !== "down" && this.set.has(k) ? 2.5 : 0; }
  hear(s, n) { if (n.kind === "shot" && this.state === "hang" && Math.hypot(n.x - this.x, n.z - this.z) < 5) this.charge = 1; }   // (a muzzle flash is light too)
  step(s, dt) {
    if (this.state === "hang") {
      let lit = false; for (const p of s.up()) { if (Math.hypot(p.x - this.x, p.z - this.z) > 16) continue; if (p.light && (this.under(p) || this.cells.some((c) => s.lit(p, c.x, this.h, c.z, 9)))) { lit = true; if (!this.known) { this.known = true; s.learn("ceiling"); if (p.ai) s.say(p, "ceil", "천장에 물이 매달려 있다. 불 꺼."); } } }
      this.charge = Math.max(0, Math.min(1, this.charge + (lit ? dt / 3 : -dt / 3.5))); this.lit = lit; if (lit && this.charge > 0.4 && !this._d) { this._d = true; s.emit("drip", { x: this.x, z: this.z }); } if (this.charge < 0.2) this._d = false;
      if (this.charge >= 1) { this.state = "shake"; this.t = 0.85; s.emit("ceilshake", { x: this.x, z: this.z }); }
    } else if ((this.t -= dt) <= 0) {
      if (this.state === "shake") { this.state = "down"; this.t = 38; this.charge = 0; this.fell = s.t; s.emit("ceilfall", { x: this.x, z: this.z }); s.learn("ceiling", "빛을 받으면 떨어진다"); for (const p of s.up()) if (this.under(p)) { s.hurt(p, 48, "젖은 천장", this); p.slow = 2; } for (const e of s.ents) if (e.type === "rewind" && this.under(e)) e.damage(s, e, 5, null); s.noise(this.x, this.z, 22, "crash"); }
      else if (this.state === "down") { this.state = "rise"; this.t = 6; } else { this.state = "hang"; }
    }
    if (this.state === "down") for (const p of s.up()) if (this.under(p) && s.t - this.fell < 30) p.slow = Math.max(p.slow, 0.15);
  }
}
export default { id: "ceiling", name: "젖은 천장", sense: "빛", spawn: (s) => s.map.hazards.ceiling.slice(0, 3).map((h) => new Ceiling(h, s)) };
