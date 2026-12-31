import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage drop ring", desc: "A drop landing, seen from above: two thin rings.", tags: ["salvage", "one-shot"], size: [28, 28], origin: [14, 14], duration: 0.6, loop: false, fps: 30, bg: "dark", options: { palette: ["#2f6070","#7ab4c0","#dff6f8"], seed: 2 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  for (const d of [0, 0.22]) { const s = seg(u, d, 1); if (s <= 0 || s >= 1) continue; const r = 1 + ease.outQuart(s) * 11; for (let a = 0; a < TAU; a += 0.07) if (s < 0.6 || Math.sin(a * 9 + d * 20) > s * 3 - 2.2) p.px(Math.cos(a) * r, Math.sin(a) * r, s < 0.3 ? C[2] : s < 0.65 ? C[1] : C[0]); }
}
