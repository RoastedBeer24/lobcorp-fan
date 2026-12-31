import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage lash", desc: "Bundles of tape swept across at chest height: three ragged streaks.", tags: ["salvage", "one-shot"], size: [112, 56], origin: [56, 28], duration: 0.32, loop: false, fps: 30, bg: "dark", options: { palette: ["#2a1812","#6a4030","#c89070","#ffe4cc"], seed: 13 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  for (let i = 0; i < 6; i++) { const y0 = -14 + i * 5.4 + R.range(-1.5, 1.5), c = R.range(6, 13), h = ease.outQuart(seg(u, i * 0.03, 0.55)), tl = seg(u, 0.25 + i * 0.03, 1); for (let q = tl; q < h; q += 0.007) { const x = -52 + q * 104, y = y0 + Math.sin(q * Math.PI) * c - 5, w = 1.6 * Math.sin(q * Math.PI) * (1 - tl) + 0.4; for (let b = -w; b <= w; b += 0.8) p.px(x, y + b, q > h - 0.1 ? C[3] : b < 0 ? C[2] : (Math.floor(x) + i) % 4 ? C[1] : C[0]); } }
}
