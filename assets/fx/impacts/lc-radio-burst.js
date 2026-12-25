// 1.76 MHz interference burst (Lobotomy Corporation fan game): a crackle of static bursts out of a point with jagged
// signal lines, then thins into loose grain and disappears — played where a hallway gets corrupted.
import { fit, rand, seg, ease, TAU } from "../../core/index.js";
export const meta = {
  name: "Radio interference burst", desc: "Static bursts outward with jagged signal lines, then thins away into loose grain.",
  tags: ["impact", "static", "glitch", "burst", "one-shot"], size: [32, 32], origin: [16, 16], duration: 0.66, loop: false, fps: 12, bg: "dark",
  options: { palette: ["#1e1c28", "#3a3a48", "#6a6a78", "#a8a6b8", "#e8e6f0"], accent: ["#4fc8d0", "#e8574a"], seed: 27 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), A = fit(o.accent, 2), u = seg(t, 0, meta.duration), f = Math.floor(t * meta.fps);
  const R = 2 + 13 * ease.outCubic(seg(u, 0, 0.55)), inner = Math.max(0, R - 3 - 9 * seg(u, 0.25, 1)), thin = 1 - seg(u, 0.45, 1);
  for (let y = -16; y < 16; y++) for (let x = -16; x < 16; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5); if (d > R || d < inner) continue;
    const edge = 1 - Math.abs(d - (R + inner) / 2) / Math.max(1, (R - inner) / 2), r = rand(x, y, f, o.seed);
    if (r > (0.25 + 0.6 * edge) * thin) continue;
    const g = rand(x, y, f, 9);
    p.px(x, y, g < 0.05 ? A[g < 0.025 ? 0 : 1] : g < 0.3 ? C[2] : g < 0.65 ? C[3] : C[4]);
  }
  // jagged signal lines shooting out early on
  if (u < 0.5) for (let k = 0; k < 3; k++) {
    const a = rand(k, o.seed) * TAU, L = R + 2; let x = 0, y = 0;
    for (let s = 0; s < L; s++) {
      x += Math.cos(a); y += Math.sin(a) + (rand(k, s, f) < 0.5 ? -0.6 : 0.6);
      if (rand(k, s, f, 3) < 0.8) p.px(x, y, k === 0 ? A[0] : k === 1 ? A[1] : C[4]);
    }
  }
  if (u < 0.15) p.disc(0, 0, 2, C[4], 1);   // the spark it bursts from
}
