// A small weapon hit for 13 px-tall characters: a white diamond core, a lopsided cross flare and a few sparks,
// recoloured per damage type (RED / WHITE / BLACK / PALE).
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Small hit",
  desc: "A tiny, punchy hit spark: a white diamond pops and shrinks, a cross flare with one long ray along the blow, four sparks fly off and drop.",
  tags: ["impact", "hit", "spark", "small", "one-shot"],
  size: [24, 22],
  origin: [11, 10],
  duration: 0.28,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#4a1712", "#c9281f", "#f2561d", "#ff9a4a", "#ffe0a0"], seed: 2 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const core = Math.round(2.5 * (1 - ease.outQuart(seg(u, 0, 0.6))));
  for (let dy = -core - 1; dy <= core + 1; dy++) for (let dx = -core - 1; dx <= core + 1; dx++) {
    const m = Math.abs(dx) + Math.abs(dy);
    if (m <= core && u < 0.9) p.px(dx, dy, WHITE); else if (m === core + 1 && core > 0) p.px(dx, dy, C[3]);
  }
  const L = 7 * (1 - seg(u, 0.3, 1)) + 1;
  if (u < 0.75) for (const [ax, ay, k] of [[1, 0, 1.3], [-1, 0, 0.7], [0, -1, 0.8], [0, 1, 0.6]]) {
    for (let d = core + 1; d < L * k; d++) p.px(ax * d, ay * d, d < L * k * 0.5 ? C[4] : C[2]);
  }
  for (let i = 0; i < 4; i++) {
    const vx = R.range(-1, 1) * 9, vy = R.range(-1.2, -0.2) * 8, tt = u * meta.duration * 3;
    const x = vx * tt, y = vy * tt + 18 * tt * tt;
    if (u < 0.95) p.px(x, y, i % 2 ? C[3] : C[2]);
  }
  p.glow(0, 0, 6, C[3], 0.45 * (1 - u));
}
