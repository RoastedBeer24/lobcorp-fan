// 참회's light: a thin line drops, a column of gold light slams down and widens, a ring opens on the floor, motes
// climb the shaft, and the column folds shut from the edges.
import { seg, ease, WHITE, Rng, fit } from "../../core/index.js";

export const meta = {
  name: "Pillar of penance",
  desc: "A guide line drops, then a column of gold light slams onto the mark: white core, gold flanks with ragged dithered edges, an ellipse of light opening on the floor, motes rising; it narrows to a line and goes out.",
  tags: ["holy", "pillar", "light", "one-shot"],
  size: [44, 100],
  origin: [22, 92],
  duration: 0.75,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#7a4a12", "#c98a12", "#f0b429", "#ffe080", "#fff6d0"], seed: 4 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed), H = 92;
  const open = ease.outQuart(seg(u, 0.08, 0.3)), shut = 1 - ease.inQuad(seg(u, 0.6, 1)), w = 0.5 + 9 * open * shut;
  if (u < 0.1) { for (let y = -H * seg(u, 0, 0.08); y <= 0; y++) p.px(0, y - H * (1 - seg(u, 0, 0.08)) * 0, WHITE); }
  else for (let y = -H; y <= 0; y++) {
    const wy = w * (1 + 0.12 * Math.sin(y * 0.35 + u * 30));
    for (let x = -Math.ceil(wy); x <= Math.ceil(wy); x++) {
      const d = Math.abs(x) / Math.max(0.5, wy); if (d > 1) continue;
      if (d > 0.72 && ((x + y) & 1)) continue;   // ragged, dithered flanks
      p.px(x, y, d < 0.3 ? WHITE : d < 0.5 ? C[4] : d < 0.75 ? C[3] : C[2]);
    }
  }
  // the mark on the floor
  const rx = 4 + 15 * ease.outQuart(seg(u, 0.1, 0.5)), ry = rx * 0.32, rf = 1 - seg(u, 0.55, 1);
  if (u > 0.1 && rf > 0.05) for (let a = 0; a < Math.PI * 2; a += 0.05) { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; if (rf > 0.5 || (Math.round(x) & 1)) p.px(x, y, rf > 0.5 ? C[3] : C[1]); }
  // motes climbing
  for (let i = 0; i < 10; i++) { const x0 = R.range(-12, 12), s0 = R.range(0.1, 0.5), sp = R.range(50, 90), tt = seg(u, s0, 1); if (tt > 0 && tt < 0.95) p.px(x0 * (1 - tt * 0.4), -4 - sp * tt, tt < 0.6 ? C[4] : C[2]); }
  p.glow(0, -H / 2, 26, C[3], 0.35 * open * shut); p.glow(0, 0, 16, C[3], 0.6 * open * shut);
}
