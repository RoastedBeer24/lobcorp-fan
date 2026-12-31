// Keyboard and mouse → what my hands ask for. Presses are remembered until the next step takes them, so none is lost.
export class Input {
  constructor(canvas, opt) {
    this.c = canvas; this.opt = opt; this.down = new Set(); this.once = []; this.fire = false; this.click = false; this.yaw = 0; this.pitch = 0; this.dx = 0; this.dy = 0; this.locked = false; this.onLock = () => {};
    addEventListener("keydown", (e) => { if (!this.active) return; if (["Tab", "Space", "F1"].includes(e.code) || (e.ctrlKey && e.code !== "KeyR")) e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.once.push(e.code); } });
    addEventListener("keyup", (e) => this.down.delete(e.code)); addEventListener("blur", () => { this.down.clear(); this.fire = false; });
    addEventListener("mousedown", (e) => { if (this.active && e.button === 0) { this.fire = true; this.click = true; } }); addEventListener("mouseup", (e) => { if (e.button === 0) this.fire = false; });
    addEventListener("wheel", () => { if (this.active && performance.now() - (this.wt || 0) > 180) { this.wt = performance.now(); this.once.push("Wheel"); } }, { passive: true });
    addEventListener("mousemove", (e) => { if (!this.active || !this.locked) return; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; /* (some browsers report one huge jump on locking) */ const k = 0.0021 * this.opt.sens; this.yaw -= e.movementX * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * k * (this.opt.invert ? -1 : 1))); this.dx += e.movementX * k; this.dy += e.movementY * k; });
    document.addEventListener("pointerlockchange", () => { this.locked = document.pointerLockElement === canvas; this.down.clear(); this.fire = false; this.onLock(this.locked); });
  }
  lock() { try { this.c.requestPointerLock()?.catch?.(() => {}); } catch { /* the browser refused: the player clicks again */ } }
  unlock() { document.exitPointerLock?.(); }
  cmd(p) {
    const d = this.down, f = (d.has("KeyW") ? 1 : 0) - (d.has("KeyS") ? 1 : 0), r = (d.has("KeyD") ? 1 : 0) - (d.has("KeyA") ? 1 : 0), s = Math.sin(this.yaw), c = Math.cos(this.yaw); p.yaw = this.yaw; p.pitch = this.pitch;
    const fire = p.weapon === "gun" ? this.click : this.fire || this.click; if (p.cd <= 0.12) this.click = false;   // (a press a moment too early still counts)
    return { mx: -s * f + c * r, mz: -c * f - s * r, run: d.has("ShiftLeft") || d.has("ShiftRight"), crouch: d.has("KeyC") || d.has("ControlLeft"), fire: fire && p.cd <= 0, use: d.has("KeyE") };
  }
  take() { const o = this.once; this.once = []; return o; }
}
