// A breaching abnormality is suppressed: it caves into a dark core, a pale flash cuts across, shards scatter
// and a thin wisp rises back towards its containment unit.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Suppressed",
  desc: "A violet-black core implodes, a white cross flash, dark shards scatter and fall, and a pale wisp spirals up and fades.",
  tags: ["death", "suppress", "shadow", "burst", "one-shot"],
  size: [44, 64],
  origin: [22, 40],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#0c0612", "#2a1238", "#5a2a7a", "#a070d8", "#d8c0f8"], seed: 9 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  // imploding core
  const q = seg(u, 0, 0.3), cr = 9 * (1 - q * q) + Math.sin(u * 60) * 0.6 * (1 - q);
  if (q < 1 && cr > 0.6) { p.disc(0, -8, cr, C[1], 0.9); p.ring(0, -8, cr, 1, q > 0.6 ? C[4] : C[3], 1); p.glow(0, -8, cr + 4, C[2], 0.3 + 0.4 * q); }
  // flash
  const f = seg(u, 0.28, 0.36) - seg(u, 0.36, 0.5);
  if (f > 0) { for (let d = -12; d <= 12; d++) { p.px(d, -8, WHITE); if (Math.abs(d) < 7) p.px(0, -8 + d, WHITE); } p.glow(0, -8, 14, C[4], f); }
  // shards
  if (u > 0.3) for (let i = 0; i < 8; i++) {
    const a = R.range(0, TAU), sp = R.range(16, 28), tt = (u - 0.3) * meta.duration;
    const x = Math.cos(a) * sp * tt, y = -8 + Math.sin(a) * sp * tt + 40 * tt * tt, k = 1 - seg(u, 0.6, 1);
    if (k > 0.05) { p.dot(x, y, i % 2 ? C[2] : C[3], k); p.dot(x + 1, y, C[1], k); }
  }
  // wisp
  if (u > 0.4) for (let s = 0; s < 8; s++) {
    const w = seg(u, 0.4, 1), yy = -8 - w * 26 + s * 2, xx = Math.sin(yy * 0.4 + u * 6) * 3, k = (1 - w) * (1 - s / 8);
    if (k > 0.05) { p.dot(xx, yy, C[4], k); p.glow(xx, yy, 2, C[3], 0.3 * k); }
  }
}
