import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage plaster", desc: "A shop figure coming apart: slabs of plaster turning over as they fall, crumbs, a pale cloud.", tags: ["salvage", "one-shot"], size: [88, 96], origin: [44, 56], duration: 0.95, loop: false, fps: 30, bg: "dark", options: { palette: ["#4e463e","#857a6c","#b8ab98","#ded3bf","#f6eedf"], seed: 9 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  if (u < 0.12) p.disc(0, -6, 12 * (1 - u / 0.12) + 3, C[4], 0.9);
  for (let i = 0; i < 9; i++) { const e = ease.outQuart(seg(u, 0, 0.7)), a = R.range(0, TAU), x = Math.cos(a) * R.range(8, 24) * e, y = -4 + Math.sin(a) * R.range(10, 26) * e - e * 3; p.disc(x, y, 4 + e * 8, i % 2 ? C[1] : C[0], 0.42 * (1 - u)); }
  for (let i = 0; i < 15; i++) { const vx = R.range(-34, 34), vy = R.range(-52, 2), y0 = R.range(-34, 26), x = vx * t, y = Math.min(37, y0 * 0.7 + vy * t + 105 * t * t), g = y >= 37, r = R.range(2, 5.4), w = g ? 0.3 : Math.abs(Math.cos(t * R.range(6, 13) + i)), th = R.range(0, 3) + (g ? 0 : t * R.range(-6, 6)), f = seg(u, 0.75, 1); if (R.range(0, 1) < f) continue; for (let a = -r; a <= r; a += 0.7) for (let b = -r * 0.6 * w - 0.5; b <= r * 0.6 * w + 0.5; b += 0.7) p.px(x + Math.cos(th) * a - Math.sin(th) * b, y + Math.sin(th) * a + Math.cos(th) * b, b < 0 ? C[4] : a > r * 0.5 ? C[2] : C[3]); }
  for (let i = 0; i < 44; i++) { const a = R.range(0, TAU), v = R.range(14, 70), x = Math.cos(a) * v * t, y = Math.min(39, -6 + Math.sin(a) * v * t * 0.8 + 100 * t * t); if (u < R.range(0.5, 1)) p.px(x, y, C[1 + (i % 4)]); }
}
