// A shot landing: a small star, then a crown of drops thrown outward that arc and fall (a bullet's sparks, or soda
// fizzing off the target). White, to be tinted by the game.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Shot splash",
  desc: "A white four-point star flicks on, a broken ring opens and ten drops fly out in a crown, arc and fall with short tails. White, to be tinted by the game.",
  tags: ["impact", "bullet", "splash", "tintable", "one-shot"],
  size: [32, 30],
  origin: [16, 15],
  duration: 0.32,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#6a6a76", "#b8b8c4", "#ffffff"], seed: 11 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const L = 6 * (1 - seg(u, 0.1, 0.5)); if (u < 0.5) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = 0; d < L; d++) p.px(ax * d, ay * d, d < L * 0.6 ? WHITE : C[1]);
  const rr = 2 + 7 * ease.outQuart(seg(u, 0, 0.5)); if (u < 0.55) for (let a = 0; a < TAU; a += 0.12) if (Math.round(a * 8) % 3) p.px(Math.cos(a) * rr, Math.sin(a) * rr * 0.8, u < 0.3 ? C[2] : C[0]);
  for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), sp = R.range(9, 16), tt = u * 1.1, x = Math.cos(a) * sp * tt, y = Math.sin(a) * sp * 0.8 * tt - 4 * tt + 16 * tt * tt; if (u > 0.05 && u < 0.95) { p.px(x, y, i % 3 ? C[2] : C[1]); if (u < 0.6) p.px(x - Math.cos(a), y - Math.sin(a) * 0.8, C[0]); } }
  p.glow(0, 0, 8, C[2], 0.5 * (1 - seg(u, 0, 0.5)));
}
