import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage sound ring", desc: "A sound thrown out of a horn: broken rings that grow and thin, seen from the front.", tags: ["salvage", "one-shot"], size: [96, 96], origin: [48, 48], duration: 0.7, loop: false, fps: 30, bg: "dark", options: { palette: ["#4a2018","#a03c28","#f07848","#ffd8b0"], seed: 7 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  for (let i = 0; i < 4; i++) { const s = seg(u, i * 0.12, 0.62 + i * 0.12); if (s <= 0 || s >= 1) continue; const r = 5 + ease.outQuart(s) * 38; for (let a = 0; a < TAU; a += 0.022) { const n = Math.sin(a * 7 + i * 2) + Math.sin(a * 17 - i); if (n > s * 3.4 - 1.9) { const j = Math.sin(a * 40 + i * 5) * 1.3; p.px(Math.cos(a) * (r + j), Math.sin(a) * (r + j), s < 0.25 ? C[3] : s < 0.55 ? C[2] : s < 0.8 ? C[1] : C[0]); } } }
  p.glow(0, 0, 16, C[2], 0.6 * (1 - seg(u, 0, 0.4)));
}
