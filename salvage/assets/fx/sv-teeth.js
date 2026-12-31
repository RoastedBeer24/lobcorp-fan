import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage floor bursting", desc: "Floor tiles lifting and snapping as something comes up through them: a low line of dust and flying corners.", tags: ["salvage", "one-shot"], size: [104, 64], origin: [52, 52], duration: 0.8, loop: false, fps: 30, bg: "dark", options: { palette: ["#3a352c","#6e6453","#a39781","#d9cfb8"], seed: 17 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  for (let i = 0; i < 16; i++) { const x = -46 + i * 6.1 + R.range(-2, 2), h = R.range(5, 16), s = seg(u, Math.abs(x) / 200, 1), e = ease.outQuart(s); if (s > 0) p.disc(x + x * 0.08 * e, -2 - h * e, 3 + e * 6, i % 2 ? C[1] : C[0], 0.55 * (1 - s)); }
  for (let i = 0; i < 34; i++) { const x0 = R.range(-44, 44), d = Math.abs(x0) / 260, s = t - d, vx = x0 * 0.35 + R.range(-14, 14), vy = -R.range(50, 118), r = R.range(0.6, 2.8), th = R.range(0, 6), sp = R.range(-12, 12); if (s <= 0) continue; const x = x0 + vx * s, y = vy * s + 190 * s * s; if (y > 6) continue; for (let a = -r; a <= r; a += 0.8) for (let b = -r * 0.5; b <= r * 0.5; b += 0.8) p.px(x + Math.cos(th + sp * s) * a - Math.sin(th + sp * s) * b, y + Math.sin(th + sp * s) * a + Math.cos(th + sp * s) * b, b < 0 ? C[3] : C[2]); }
}
