import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage muzzle", desc: "A pistol seen from behind it: a ragged hot star, then two curls of smoke.", tags: ["salvage", "one-shot"], size: [44, 44], origin: [22, 24], duration: 0.3, loop: false, fps: 30, bg: "dark", options: { palette: ["#5a5048","#b0581c","#ff9c34","#ffe08a","#fffbe8"], seed: 3 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  const k = 1 - seg(u, 0.04, 0.42); if (u < 0.42) { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + R.range(-0.25, 0.25), L = R.range(8, 19) * k; for (let d = 2; d < L; d += 0.5) { const w = (1 - d / L) * 2.4; for (let q = -w; q <= w; q += 0.7) p.px(Math.cos(a) * d - Math.sin(a) * q, Math.sin(a) * d + Math.cos(a) * q, d < L * 0.35 ? C[4] : d < L * 0.65 ? C[3] : C[2]); } } p.disc(0, 0, 5.5 * k, C[4], 1); p.glow(0, 0, 20, C[2], 0.8 * k); }
  for (let i = 0; i < 5; i++) { const s = seg(u, 0.15 + i * 0.05, 1), x = R.range(-6, 6), r = R.range(2, 4); if (s > 0 && s < 1) p.disc(x + x * s * 0.8, -4 - s * 15 - i, r + s * 3.5, C[0], 0.45 * (1 - s)); }
}
