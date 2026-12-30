// A streak of light: the mark a fast thing leaves — a weapon's tip through the air, a bullet's path. Bright and solid at
// the head (right), breaking into dithered flecks toward the tail (left); the upper edge is the sharp one (the tip's
// side), the lower fades out. White, to be tinted by the game; four frames so the flecks shimmer.
import { fit, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Streak (trail / tracer)",
  desc: "A horizontal streak, solid white at the head and breaking into dithered flecks toward the tail, sharp on its upper edge and fading on the lower. White, to be tinted; mapped along a weapon trail or a bullet path.",
  tags: ["projectile", "trail", "tracer", "streak", "tintable", "loop"],
  size: [64, 12],
  origin: [0, 0],
  duration: 4 / 30,
  loop: true,
  fps: 30,
  bg: "dark",
  options: { palette: ["#55555f", "#a8a8b6", "#ffffff"], seed: 9 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), f = Math.floor(t * 30 + 0.001) % 4, R = new Rng(o.seed * 7 + f);
  for (let x = 0; x < 64; x++) { const u = x / 63;   // 0 tail .. 1 head
    for (let y = 0; y < 12; y++) { const v = y / 11, edge = (1 - v) ** 1.6, a = u ** 1.4 * edge + (y < 2 ? 0.35 * u : 0), r = R.next ? R.next() : R.range(0, 1);
      if (a > 0.72) p.px(x, y, WHITE); else if (a > 0.34 && r < a * 1.5) p.px(x, y, C[2]); else if (a > 0.12 && r < a * 1.9) p.px(x, y, C[1]); else if (a > 0.04 && r < a * 2.2) p.px(x, y, C[0]); } }
}
