import { hex, fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage tape spilling", desc: "A reel letting go of everything on it: loops of brown tape springing out and dropping in curls.", tags: ["salvage", "one-shot"], size: [104, 112], origin: [52, 64], duration: 1.4, loop: false, fps: 30, bg: "dark", options: { palette: ["#1d120e","#4a2c20","#8a5a42","#d8a884"], seed: 29 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  for (let i = 0; i < 11; i++) { const a = R.range(0, TAU), v = R.range(30, 62), w = R.range(3, 8), ph = R.range(0, 6), L = R.range(20, 42), dl = R.range(0, 0.18), gy = R.range(30, 42); let lx = null, ly = 0; for (let q = 0; q < L; q++) { const s = t - dl - q * 0.013; if (s <= 0) break; const sl = 1 - Math.exp(-s * 3.4), x = Math.cos(a) * v * sl * 0.72 + Math.cos(ph + q * 0.55 + s * 5) * w * sl, y = Math.min(gy, -8 + Math.sin(a) * v * sl * 0.7 + 34 * s * s + Math.sin(ph + q * 0.55 + s * 5) * w * sl * 0.6); if (lx !== null && u < 0.7 + R.range(0, 0.3)) p.line(lx, ly, x, y, q % 7 === 0 ? C[3] : q % 3 ? C[1] : C[2], 1); lx = x; ly = y; } }
  if (u < 0.15) p.glow(0, -8, 16, hex("#ff5a34"), 0.7 * (1 - u / 0.15));
}
