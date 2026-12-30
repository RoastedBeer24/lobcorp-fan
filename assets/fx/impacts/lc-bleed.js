// 출혈: a cut opens — dark-red drops spurt sideways and up, arc over and fall, a few stay as dots on the way down.
import { fit, seg, Rng } from "../../core/index.js";

export const meta = {
  name: "Bleed spurt",
  desc: "A small spurt of blood for a 13 px character: a bright red slit, then nine drops thrown up and to the sides that arc and fall, darkening as they go.",
  tags: ["impact", "blood", "bleed", "status", "one-shot"],
  size: [32, 28],
  origin: [16, 14],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#4a0c12", "#8a1418", "#c9281f", "#ff5a50"], seed: 6 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  if (u < 0.3) for (let x = -4; x <= 4; x++) { p.px(x, Math.round(x * 0.4), u < 0.12 ? C[3] : C[2]); if (Math.abs(x) < 3 && u < 0.2) p.px(x, Math.round(x * 0.4) - 1, C[3]); }
  for (let i = 0; i < 9; i++) {
    const vx = R.range(-22, 22), vy = R.range(-34, -8), d = R.range(0, 0.12), tt = Math.max(0, u - d) * meta.duration * 2.4;
    const x = vx * tt, y = vy * tt + 70 * tt * tt, c = u < 0.35 ? C[3] : u < 0.65 ? C[2] : C[1];
    if (u > d && u < 0.96) { p.px(x, y, c); if (i % 2 && u < 0.7) p.px(x - Math.sign(vx), y - 1, C[1]); if (i % 3 === 0) p.px(x, y + 1, C[0]); }
  }
  p.glow(0, 0, 7, C[2], 0.35 * (1 - seg(u, 0, 0.4)));
}
