// 1.76 MHz glitch overlay (Lobotomy Corporation fan game), laid over the hand-drawn static cloud of its containment
// sprite (32×32): a bright scan line rolls through, chromatic fringe pixels flicker at the rim, and for a moment a faint
// screaming face surfaces in the noise and sinks back. 16 frames at 12 fps, seamless loop.
import { fit, rand, seg, TAU } from "../../core/index.js";
export const meta = {
  name: "Radio glitch overlay", desc: "Rolling scan line, flickering chromatic fringe and a face that surfaces in the static for a moment.",
  tags: ["status", "static", "glitch", "overlay", "loop"], size: [32, 32], origin: [16, 16], duration: 16 / 12, loop: true, fps: 12, bg: "dark",
  options: { palette: ["#1e1c28", "#3a3a48", "#6a6a78", "#a8a6b8", "#e8e6f0"], accent: ["#4fc8d0", "#e8574a"], seed: 61 },
};
// the cloud's footprint in the sprite (centre slightly low), so the overlay stays on it
const inCloud = (x, y) => ((x + 0.5) / 13) ** 2 + ((y - 2.5) / 11) ** 2 < 1;
export function draw(p, t, o) {
  const C = fit(o.palette, 5), A = fit(o.accent, 2), N = 16, f = Math.floor((t / meta.duration) * N + 1e-6) % N;
  // scan line: rolls from the top of the cloud to the bottom once per loop
  const sy = -9 + Math.floor((f / N) * 24);
  for (let x = -13; x <= 13; x++) if (inCloud(x, sy) && rand(x, f, o.seed) < 0.8) p.px(x, sy, rand(x, f, 2) < 0.3 ? C[3] : C[4]);
  // chromatic fringe at the rim: a few cyan pixels on the left edge, red on the right, flickering
  for (let k = 0; k < 6; k++) {
    const a = rand(k, f, o.seed, 4) * TAU, x = Math.round(Math.cos(a) * 13.5), y = Math.round(2.5 + Math.sin(a) * 11.5);
    if (rand(k, f, 9) < 0.6) p.px(x, y, x < 0 ? A[0] : A[1]);
  }
  // a face surfaces in frames 6–11 (eyes and an open mouth in the darkest tone), strongest at frame 8–9
  const show = f >= 6 && f <= 11 ? 1 - Math.abs(f - 8.5) / 3 : 0;
  if (show > 0.15) {
    const dark = show > 0.6 ? C[0] : C[1];
    for (const [x, y] of [[-4, -1], [-3, -1], [3, -1], [4, -1], [-4, 0], [4, 0]]) p.px(x, y, dark);
    for (const [x, y] of [[-1, 4], [0, 4], [1, 4], [-2, 5], [2, 5], [-1, 6], [0, 6], [1, 6], [0, 5]]) p.px(x, y, show > 0.6 ? C[0] : C[1]);
    if (show > 0.6) for (const [x, y] of [[-3, -2], [3, -2]]) p.px(x, y, C[4]);   // a glint over the eyes
  }
}
