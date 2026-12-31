// 불타버린 소녀의 자폭: a white-hot core, a ball of fire that swells and rolls upward, sparks thrown wide, then black
// smoke standing where it was.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Blast",
  desc: "A white-hot flash, a fireball of orange and red swelling and rolling up, sparks flung outward on arcs, and dark smoke left rising.",
  tags: ["impact", "explosion", "fire", "smoke", "one-shot"],
  size: [96, 84],
  origin: [48, 64],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#2a1c1a", "#c8281c", "#f08a1c", "#ffe07a"], seed: 4 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  // smoke: late, dark, rising
  for (let i = 0; i < 9; i++) { const s0 = R.range(0.18, 0.45), k = seg(u, s0, 1); const x0 = R.range(-20, 20), r0 = R.range(6, 11); if (k <= 0) continue; p.disc(x0 * (0.6 + 0.5 * k), -6 - 30 * k - R.range(0, 8), r0 * (0.6 + 0.7 * k), C[0], 0.7 * (1 - k) ** 0.8); }
  // the fireball: lobes swelling from the centre, red outside, orange and yellow within
  const grow = ease.outQuart(seg(u, 0, 0.3)), die = 1 - seg(u, 0.3, 0.7);
  if (die > 0.02) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + R.range(-0.2, 0.2), d = R.range(6, 22) * grow, r = R.range(7, 13) * grow * (0.5 + 0.5 * die), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.7 - 8 * grow - 10 * (1 - die);
    p.disc(x, y, r, C[1], die); p.disc(x * 0.8, y, r * 0.7, C[2], die); if (die > 0.4) p.disc(x * 0.55, y, r * 0.4, C[3], die); }
  // sparks on arcs
  const R2 = new Rng(o.seed + 9); for (let i = 0; i < 26; i++) { const a = R2.range(0, TAU), v = R2.range(26, 46), k = seg(u, 0.02, R2.range(0.5, 0.9)); if (k <= 0 || k >= 1) continue; const x = Math.cos(a) * v * ease.outQuad(k), y = Math.sin(a) * v * 0.7 * ease.outQuad(k) - 6 + 18 * k * k; p.px(x, y, k < 0.5 ? C[3] : C[2]); if (k < 0.6) p.px(x - Math.cos(a), y - Math.sin(a) * 0.7, C[2]); }
  const core = Math.round(15 * (1 - seg(u, 0.03, 0.3))); for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) if (x * x + y * y * 1.5 <= core * core) p.px(x, y - 6, WHITE);
  p.glow(0, -6, 40, C[3], 0.9 * (1 - seg(u, 0, 0.35)));
}
