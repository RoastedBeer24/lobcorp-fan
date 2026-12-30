// 뚜껑 따인 음료수: fizz — a ring of foam pops, bubbles stream upward wobbling, a few bright sparkles wink among them.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Soda fizz",
  desc: "A small foam ring pops open, then a dozen bubbles of two sizes stream upward with a wobble and burst near the top while three pink sparkles wink on and off.",
  tags: ["status", "heal", "soda", "bubbles", "one-shot"],
  size: [36, 44],
  origin: [18, 38],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#4a1a8a", "#8a3ad8", "#c890ff", "#f0c8f0", "#ffffff"], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const rr = 2 + 8 * ease.outQuart(seg(u, 0, 0.3)); if (u < 0.4) for (let a = 0; a < Math.PI * 2; a += 0.1) if (u < 0.2 || Math.round(a * 6) % 2) p.px(Math.cos(a) * rr, Math.sin(a) * rr * 0.35, u < 0.15 ? WHITE : C[3]);
  for (let i = 0; i < 12; i++) { const x0 = R.range(-9, 9), s0 = R.range(0, 0.5), sp = R.range(22, 34), big = i % 3 === 0, k = seg(u, s0, s0 + 0.5); if (k <= 0 || k >= 1) continue;
    const x = x0 + Math.sin(k * 8 + i) * 1.6, y = -2 - sp * ease.outQuad(k);
    if (k > 0.9) { p.px(x - 1, y, C[3]); p.px(x + 1, y, C[3]); p.px(x, y - 1, C[3]); p.px(x, y + 1, C[3]); continue; }
    if (big) { p.px(x, y - 1, C[2]); p.px(x - 1, y, C[2]); p.px(x + 1, y, C[2]); p.px(x, y + 1, C[1]); p.px(x - 1, y - 1, C[4]); } else p.px(x, y, i % 2 ? C[3] : C[2]); }
  for (let i = 0; i < 3; i++) { const x = R.range(-10, 10), y = R.range(-30, -8), s0 = 0.2 + i * 0.2; if (u > s0 && u < s0 + 0.18) { p.px(x, y, WHITE); p.px(x - 1, y, C[3]); p.px(x + 1, y, C[3]); p.px(x, y - 1, C[3]); p.px(x, y + 1, C[3]); } }
  p.glow(0, -12, 14, C[2], 0.35 * (1 - seg(u, 0.3, 1)));
}
