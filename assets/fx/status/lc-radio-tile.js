// 1.76 MHz corridor interference (Lobotomy Corporation fan game): a seamless 16×16 tile of sparse static grain with a
// bright scan bar that rolls down 2 px per frame — 8 frames, so the loop and every edge join without a seam.
// Drawn at half opacity over the floor of a corrupted hallway.
import { fit, rand } from "../../core/index.js";
export const meta = {
  name: "Radio interference tile", desc: "Seamless 16x16 static grain with a rolling scan bar; tiles in every direction and loops in 8 frames.",
  tags: ["status", "tile", "static", "glitch", "loop", "seamless"], size: [16, 16], origin: [0, 0], duration: 8 / 12, loop: true, fps: 12, bg: "dark",
  options: { palette: ["#1e1c28", "#3a3a48", "#6a6a78", "#a8a6b8", "#e8e6f0"], accent: ["#4fc8d0", "#e8574a"], density: 0.16, seed: 176 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), A = fit(o.accent, 2), N = 8, f = Math.floor((t / meta.duration) * N + 1e-6) % N, bar = (f * 2) % 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    // grain: per cell and frame (frame index wraps, so the loop is exact; cells are local, so edges tile)
    const r = rand(x, y, f, o.seed), onBar = y === bar, nearBar = (y + 1) % 16 === bar;
    if (onBar) { if (rand(x, f, 7, o.seed) < 0.85) p.px(x, y, rand(x, y, 3, f) < 0.2 ? C[3] : C[4]); continue; }
    if (nearBar && r < 0.45) { p.px(x, y, C[2]); continue; }
    if (r < o.density) {
      const g = rand(x, y, f, 11);
      p.px(x, y, g < 0.03 ? A[rand(x, y, f, 5) < 0.5 ? 0 : 1] : g < 0.35 ? C[1] : g < 0.7 ? C[2] : g < 0.9 ? C[3] : C[4]);
    }
  }
}
