// Fairy Festival containment overlay (Lobotomy Corporation fan game): tiny fairies twinkle in and out around the queen
// and a soft sparkle drifts up — laid over the containment sprite, 12 frames, seamless loop.
import { fit, rand, TAU } from "../../core/index.js";
export const meta = {
  name: "Fairy idle", desc: "Tiny fairies twinkle around a larger fairy while sparkles drift upward; loops in 12 frames.",
  tags: ["status", "fairy", "sparkle", "overlay", "loop"], size: [32, 32], origin: [16, 16], duration: 1, loop: true, fps: 12, bg: "dark",
  options: { palette: ["#1e4a48", "#469994", "#7ee8f0", "#d8f8f6", "#ffffff"], seed: 83 },
};
const SPOTS = [[-13, -10], [12, -12], [-12, 6], [13, 4], [-6, -15], [8, 13], [-14, -2], [14, -4]];
export function draw(p, t, o) {
  const C = fit(o.palette, 5), N = 12, f = Math.floor((t / meta.duration) * N + 1e-6) % N;
  SPOTS.forEach(([x, y], k) => {
    const ph = (f + k * 3) % N, on = ph < 6, a = on ? Math.sin((ph / 6) * Math.PI) : 0;
    if (a <= 0.15) return;
    p.dot(x, y, a > 0.7 ? C[4] : C[3], 1);
    if (a > 0.5) { p.dot(x - 1, y, C[2], 1); p.dot(x + 1, y, C[2], 1); p.dot(x, y - 1, C[2], 1); p.dot(x, y + 1, C[2], 1); }
  });
  // a sparkle drifting up through the middle
  for (let k = 0; k < 3; k++) { const ph = ((f + k * 4) % N) / N, x = Math.round(Math.sin(ph * TAU + k) * 4), y = Math.round(12 - ph * 26); if (rand(k, f, o.seed) < 0.8) p.dot(x, y, C[2], 1); }
}
