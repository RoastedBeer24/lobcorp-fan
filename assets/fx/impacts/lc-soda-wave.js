// Opened Can of WellCheers (fan game): the sleeping worker's wave — a blue wave with white foam rolls in from the left,
// covers the spot, and drains away. One-shot, on the worker.
import { fit, seg, ease, rand } from "../../core/index.js";
export const meta = {
  name: "Soda wave", desc: "A blue wave with white foam rolls over a spot from the left and drains away.",
  tags: ["impact", "water", "wave", "one-shot"], size: [48, 30], origin: [24, 28], duration: 1.2, loop: false, fps: 12, bg: "dark",
  options: { palette: ["#123a6a", "#1f5fa8", "#3a8ad8", "#8ac8f0", "#ffffff"], seed: 52 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), f = Math.floor(t * meta.fps);
  const front = -24 + 52 * ease.outCubic(seg(u, 0, 0.45)), drain = seg(u, 0.55, 1), top = -4 - 20 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) * (1 - drain);
  for (let x = -24; x < 24; x++) {
    if (x > front) continue;
    const h = top + Math.sin(x * 0.45 + t * 9) * 2, y0 = Math.round(h);
    for (let y = y0; y <= 1; y++) p.px(x, y, y === y0 ? C[4] : y < y0 + 2 ? C[3] : (x + y) % 5 === 0 ? C[3] : y > -3 ? C[1] : C[2]);
    if (rand(x, f, o.seed) < 0.15 && x > front - 6) p.px(x, y0 - 1, C[4]);   // spray at the crest
  }
}
