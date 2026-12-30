// The regenerator's discharge: a thin gas let out into the room. Soft dithered puffs swell, drift up and sideways and
// thin out to nothing. White, to be tinted (the regenerator's green) and drawn faint by the game.
import { fit, seg, ease, Rng } from "../../core/index.js";

export const meta = {
  name: "Gas release (regenerator)",
  desc: "A handful of soft, dithered puffs swell from a low point, drift upward and apart, and thin out to nothing. White, to be tinted and drawn at low opacity as a room-filling gas.",
  tags: ["status", "gas", "mist", "heal", "tintable", "one-shot"],
  size: [56, 40],
  origin: [28, 34],
  duration: 1.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#70707c", "#b4b4c2", "#ffffff"], seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  for (let i = 0; i < 9; i++) {
    const x0 = R.range(-16, 16), vx = R.range(-9, 9), up = R.range(14, 28), r0 = R.range(3, 5), s0 = R.range(0, 0.25), k = seg(u, s0, 1); if (k <= 0) continue;
    const x = x0 + vx * k, y = -2 - up * ease.outQuad(k), r = r0 + 6 * ease.outQuad(k), a = 0.5 * (1 - k) * Math.min(1, k * 6);
    if (a > 0.02) { p.disc(x, y, r, C[1], a); p.disc(x - 1, y - 1, r * 0.55, C[2], a * 0.8); }
  }
  const R2 = new Rng(o.seed + 11); for (let i = 0; i < 14; i++) { const x0 = R2.range(-22, 22), s0 = R2.range(0.05, 0.5), k = seg(u, s0, s0 + 0.5); if (k > 0 && k < 1) p.px(x0 + Math.sin(k * 5 + i) * 2, -4 - 26 * k, k < 0.5 ? C[2] : C[0]); }
}
