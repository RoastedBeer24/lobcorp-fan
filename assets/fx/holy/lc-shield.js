// 고해 (참회): a gold ward closes round the body — an arch of light rises from the floor on both sides, meets over
// the head with a flash, a cross glints in it, and it thins to a faint outline.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Confession ward",
  desc: "Two gold arcs climb from the feet round a small figure and close overhead with a white glint; a small cross shines in the middle, motes rise, and the dome dithers out.",
  tags: ["holy", "shield", "ward", "skill", "one-shot"],
  size: [44, 52],
  origin: [22, 46],
  duration: 0.65,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#7a4a12", "#c98a12", "#f0b429", "#ffe080", "#fff6d0"], seed: 2 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed), rx = 16, ry = 38;
  const rise = ease.outQuart(seg(u, 0, 0.4)), fade = 1 - seg(u, 0.55, 1);
  for (let a = 0; a <= Math.PI * rise; a += 0.012) for (const sgn of [-1, 1]) {
    const ang = a / 2, x = sgn * Math.cos(ang) * rx, y = -Math.sin(ang) * ry;
    if (fade < 0.6 && ((Math.round(x) + Math.round(y)) & 1)) continue; if (fade < 0.25 && (Math.round(y) % 3)) continue;
    p.px(x, y, a > Math.PI * rise - 0.25 && rise < 1 ? WHITE : fade > 0.6 ? C[3] : C[1]); if (fade > 0.6) p.px(x - sgn, y, C[2]);
  }
  for (let x = -rx; x <= rx; x++) if (fade > 0.5 || (x & 1)) p.px(x, 0, C[2]);
  if (u > 0.3 && u < 0.85) { const k = u < 0.5 ? WHITE : C[3]; for (let d = -5; d <= 4; d++) p.px(0, -22 + d, k); for (let d = -3; d <= 3; d++) p.px(d, -24, k); }
  if (u > 0.36 && u < 0.5) { p.px(0, -ry, WHITE); p.px(-1, -ry, WHITE); p.px(1, -ry, WHITE); p.px(0, -ry - 1, WHITE); p.px(0, -ry + 1, WHITE); }
  for (let i = 0; i < 8; i++) { const x0 = R.range(-13, 13), s0 = R.range(0.15, 0.5), tt = seg(u, s0, 1); if (tt > 0 && tt < 0.95) p.px(x0, -3 - 30 * tt, tt < 0.5 ? C[4] : C[2]); }
  p.glow(0, -18, 22, C[3], 0.5 * rise * fade);
}
