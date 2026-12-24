// Elevator arrival for a small character (Lobotomy Corporation fan game): a pale beam drops, a floor ring flashes
// and a few motes rise as the person steps out.
import { fit, seg, ease } from "../../core/index.js";
export const meta = {
  name: "Lift arrival", desc: "A thin pale beam drops onto a tiny character, a floor ring flashes and motes rise.",
  tags: ["impact", "teleport", "elevator", "small", "one-shot"], size: [22, 34], origin: [11, 30], duration: 0.5, loop: false, fps: 30, bg: "dark",
  options: { palette: ["#0a1a20", "#1e5a68", "#4fc8d0", "#a8f0f0", "#ffffff"] },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration);
  const drop = ease.outCubic(seg(u, 0, 0.3)), fade = 1 - seg(u, 0.35, 1);
  if (fade > 0) {
    const top = -28, bot = top + (28 + 1) * drop, w = 3 * fade;
    for (let y = top; y < bot; y++) for (let x = -w; x <= w; x++) p.dot(x, y, Math.abs(x) < 1 ? C[4] : C[3], (1 - Math.abs(x) / (w + 1)) * fade * 0.8);
    p.glowLine(0, top, 0, bot, 4, C[2], 0.35 * fade);
  }
  const r = 3 + 7 * ease.outQuart(seg(u, 0.2, 0.8)), a = 1 - seg(u, 0.4, 1);
  if (u > 0.2 && a > 0) for (let i = 0; i < 32; i++) { const th = (i / 32) * Math.PI * 2; p.dot(Math.cos(th) * r, Math.sin(th) * r * 0.4, i % 4 ? C[3] : C[4], a); }
  for (let i = 0; i < 4; i++) { const k = seg(u, 0.25 + i * 0.08, 1); if (k <= 0 || k >= 1) continue; p.dot((i - 1.5) * 4, -2 - 18 * ease.outQuad(k), C[4], 1 - k); }
}
