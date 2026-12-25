// Old Faith and Promise (fan game): the orb's verdict — a flash that floods the orb and two rings that spread out.
// Golden for a successful boost, pitch black for a destroyed weapon (palette variants). One-shot, on the orb.
import { fit, seg, ease, rand, TAU } from "../../core/index.js";
export const meta = {
  name: "Faith verdict", desc: "A flash floods a hanging orb and two rings spread out; gold or black by palette.",
  tags: ["impact", "flash", "ring", "one-shot"], size: [36, 36], origin: [18, 18], duration: 0.9, loop: false, fps: 12, bg: "dark",
  options: { palette: ["#3a2a08", "#8a6a18", "#e8c040", "#ffe890", "#ffffff"], seed: 97 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), f = Math.floor(t * meta.fps);
  const fill = 1 - seg(u, 0.35, 0.9), r0 = 6 * ease.outBack(seg(u, 0, 0.25));
  if (fill > 0) p.disc(0, 0, r0, u < 0.2 ? C[4] : C[3], fill);
  for (const [d, k] of [[0, 1], [0.15, 0.7]]) {
    const v = seg(u, d, d + 0.6); if (v <= 0 || v >= 1) continue;
    p.ring(0, 0, 4 + 13 * ease.outCubic(v), 1, C[2], (1 - v) * k);
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, v = seg(u, 0.05, 0.7); if (v > 0 && v < 1 && rand(i, f, o.seed) < 0.85) p.dot(Math.cos(a) * (6 + 10 * v), Math.sin(a) * (6 + 10 * v), C[3], 1 - v); }
}
