// Containment-breach attack warning for a small top-down game (Lobotomy Corporation fan game):
// a red danger zone charges up on the floor in front of the attacker, then flashes right before the blow.
import { fit, seg, ease, TAU, WHITE, clamp } from "../../core/index.js";

export const meta = {
  name: "Breach telegraph",
  desc: "A danger zone charging on the floor: a dashed red ellipse spins in, dithered red fills it from the rim inward, chevrons close in, and it flashes just before the hit.",
  tags: ["telegraph", "warning", "danger", "ground", "attack", "one-shot"],
  size: [40, 24],
  origin: [20, 12],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#2a0808", "#5a1010", "#9a1c1c", "#d8282c", "#ff6050", "#ffb0a0"], rx: 16, ry: 7 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 6), u = seg(t, 0, meta.duration), RX = o.rx, RY = o.ry;
  if (u >= 0.97) return; // ends empty: the impact takes over
  const grow = ease.outCubic ? ease.outCubic(seg(u, 0, 0.35)) : seg(u, 0, 0.35), flash = seg(u, 0.82, 0.97);
  // fill: dithered red sweeping from the rim towards the middle
  const fillR = 1 - seg(u, 0.1, 0.85);
  for (let y = -RY; y <= RY; y++) for (let x = -RX; x <= RX; x++) {
    const d = Math.hypot(x / RX, y / RY); if (d > grow) continue;
    if (d >= fillR) p.dot(x, y, flash > 0 ? C[4] : C[3], clamp(0.45 + 0.35 * seg(u, 0.1, 0.8) + flash * 0.3));
    else if (d > grow - 0.18) p.dot(x, y, C[2], 0.5);
  }
  // dashed rim spinning in
  const dash = 10, spin = u * TAU * 0.6;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU; if (Math.floor(((a + spin) / TAU) * dash * 2) % 2) continue;
    const x = Math.cos(a) * RX * grow, y = Math.sin(a) * RY * grow;
    p.px(x, y, flash > 0.3 ? WHITE : C[3 + (i % 2)]);
  }
  // chevrons closing in from both ends
  const c = (1 - seg(u, 0.2, 0.85)) * (RX - 3) + 3;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { p.px(s * c - s * k, -k, C[5]); p.px(s * c - s * k, k, C[5]); }
  // light
  p.glow(0, 0, RX, C[3], 0.12 + 0.25 * seg(u, 0.4, 0.95) + flash * 0.35);
  if (flash > 0) p.glow(0, 0, 6, WHITE, flash * 0.6);
}
