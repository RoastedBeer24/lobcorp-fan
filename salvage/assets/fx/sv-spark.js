import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage strike", desc: "A blow or a bullet landing: a white tick, chips and a puff.", tags: ["salvage", "one-shot"], size: [36, 36], origin: [18, 18], duration: 0.34, loop: false, fps: 30, bg: "dark", options: { palette: ["#4c4640","#8a7c6a","#d8c8a8","#fff6e0"], seed: 5 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  if (u < 0.3) { const L = 9 * (1 - u / 0.3); for (const a of [0.5, 2.1, 3.7, 5.2]) for (let d = 0; d < L; d += 0.6) p.px(Math.cos(a) * d, Math.sin(a) * d, d < L * 0.5 ? C[3] : C[2]); p.glow(0, 0, 9, C[2], 0.5 * (1 - u / 0.3)); }
  for (let i = 0; i < 14; i++) { const a = R.range(0, TAU), v = R.range(16, 46), s = t, x = Math.cos(a) * v * s, y = Math.sin(a) * v * s * 0.8 + 90 * s * s - 8 * s; if (u < 0.95) { p.px(x, y, i % 3 ? C[2] : C[1]); if (i % 2) p.px(x - Math.cos(a), y - Math.sin(a), C[1]); } }
  for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), e = ease.outQuart(u); p.disc(Math.cos(a) * 6 * e, Math.sin(a) * 4 * e - e * 3, 2 + e * 4, C[0], 0.4 * (1 - u)); }
}
