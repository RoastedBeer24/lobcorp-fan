// 되감는 것 — loud sounds. It wanders, deaf to steps. It walks to where a shot, a crash or the lift was heard, stands there,
// and plays the sound back, again and again, until something else comes. Anyone within its arms while it does is torn at.
import { centre, W, cellOf, idx } from "../map.js";
const LOUD = { shot: 3, crash: 2, lift: 2 };
class Rewind {
  constructor(s, r) { const c = centre(...s.nav.nearestFree(...Object.values(centre(r.cx, r.cy)))); this.x = c.x; this.z = c.z; this.r = 0.4; this.yaw = 0; this.hp = 14; this.state = "roam"; this.t = 2; this.walk = 0; this.cd = 0; this.path = null; this.known = false; this.stun = 0; }
  targets() { return this.state === "dead" ? [] : [this]; }
  block(p) { if (this.state === "dead") return; const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), R = 0.7; if (d < R && d > 1e-4) { p.x = this.x + (dx / d) * R; p.z = this.z + (dz / d) * R; } }
  hear(s, n) { const L = LOUD[n.kind]; if (!L || this.state === "dead" || Math.hypot(n.x - this.x, n.z - this.z) > n.radius) return; if (this.state === "play" && L <= this.loud && Math.hypot(n.x - this.x, n.z - this.z) < 4) return; this.goal = { x: n.x, z: n.z }; this.loud = L; this.kind = n.kind; this.state = "go"; this.path = null; if (n.kind === "shot") s.learn("rewind", "총성이 난 자리로 온다"); }
  damage(s, q, d, by) { if (this.state === "dead") return; this.hp -= d; this.hitT = s.t; if (d >= 4) this.stun = 0.45; if (by) this.mad = { id: by.id, t: 5 }; if (this.hp <= 0) { this.state = "dead"; this.walk = 0; s.emit("rewinddead", { x: this.x, z: this.z }); s.dropAt("tape", this.x, this.z); s.learn("rewind", "쓰러뜨리면 테이프를 남긴다"); } }
  step(s, dt) {
    if (this.state === "dead") return; this.cd -= dt; this.walk = 0; if (!this.known) for (const p of s.up()) if (s.looking(p, this.x, this.z, 12)) { this.known = true; s.learn("rewind"); if (p.ai) s.say(p, "rew", "뭔가 서 있다. 가까이 가지 마, 쏘지도 말고."); }
    if (this.stun > 0) { this.stun -= dt; return; } if (this.mad && (this.mad.t -= dt) <= 0) this.mad = null;
    // arms
    let near = null, nd = 1e9; for (const p of s.up()) { const d = Math.hypot(p.x - this.x, p.z - this.z); if (d < nd && s.nav.see(this.x, this.z, p.x, p.z, 0.9)) { nd = d; near = p; } }
    if (this.wind > 0) { this.wind -= dt; if (this.wind <= 0) { this.cd = 1.3; s.emit("lash", { x: this.x, z: this.z }); for (const p of s.up()) if (Math.hypot(p.x - this.x, p.z - this.z) < 2) { const off = Math.abs(((Math.atan2(-(p.x - this.x), -(p.z - this.z)) - this.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI); if (off < 1.1) s.hurt(p, 28, "되감는 것", this); } } return; }
    if (near && nd < 1.75 && this.cd <= 0) { this.yaw = Math.atan2(-(near.x - this.x), -(near.z - this.z)); this.wind = 0.5; s.emit("windup", { x: this.x, z: this.z }); return; }
    let goal = this.goal, sp = 1.1; if (this.mad) { const p = s.up().find((q) => q.id === this.mad.id); if (p) { goal = p; sp = 2.9; } } else if (near && nd < 3.4) { goal = near; sp = 1.7; } else if (this.state === "go") sp = 2.6;
    if (this.state === "play" && !this.mad && !(near && nd < 3.4)) { this.t -= dt; this.echo -= dt; if (this.echo <= 0) { this.echo = 4.2; this.plays--; s.emit("echo", { x: this.x, z: this.z, kind: this.kind }); s.learn("rewind", "들은 소리를 되풀이해 다른 것을 부른다"); s.noise(this.x, this.z, 16, "echo"); } if (this.plays <= 0) { this.state = "roam"; this.goal = null; this.t = 3; } return; }
    if (this.state === "roam" && !this.mad && !(near && nd < 3.4)) { this.t -= dt; if (!this.goal && this.t <= 0) { const rooms = s.map.rooms.filter((r) => r.type !== "hall"), r = s.R.pick(rooms); this.goal = centre(...s.nav.nearestFree(...Object.values(centre(r.cx, r.cy)))); this.path = null; } goal = this.goal; if (!goal) return; }
    if (!goal) return; const d = Math.hypot(goal.x - this.x, goal.z - this.z);
    if (goal === this.goal && d < 0.9) { if (this.state === "go") { this.state = "play"; this.plays = 4; this.echo = 1; } else { this.goal = null; this.t = s.R.range(2, 7); } this.path = null; return; }
    this.rp = (this.rp || 0) - dt; if (!this.path || this.rp <= 0) { this.rp = 0.8; this.path = s.nav.path(this.x, this.z, goal.x, goal.z); if (!this.path) { this.goal = null; this.state = "roam"; this.t = 1; return; } }
    let g = this.path[0]; while (g && Math.hypot(g.x - this.x, g.z - this.z) < 0.4) { this.path.shift(); g = this.path[0]; } if (d < 6 && s.nav.clear(this.x, this.z, goal.x, goal.z)) g = goal; if (!g || (goal !== this.goal && d < 1.2)) return;
    const dx = g.x - this.x, dz = g.z - this.z, l = Math.hypot(dx, dz) || 1; this.x += (dx / l) * sp * dt; this.z += (dz / l) * sp * dt; this.yaw += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - this.yaw), Math.cos(Math.atan2(-dx, -dz) - this.yaw)) * Math.min(1, dt * 6); this.walk = sp; s.nav.slide(this, this.r);
    this.st = (this.st || 0) + sp * dt; if (this.st > 1.1) { this.st = 0; s.emit("estep", { x: this.x, z: this.z }); }
  }
}
export default { id: "rewind", name: "되감는 것", sense: "큰 소리", spawn: (s) => { const far = [...s.map.rooms].filter((r) => r.type !== "hall").sort((a, b) => b.depth - a.depth); return [new Rewind(s, far[s.R.int(0, 3)])]; } };
