// 벚꽃의 무덤, 만개가 흩어질 때: petals thrown up and out, then drifting down on the air, turning from pale to deep pink.
import { fit, seg, ease, TAU, Rng } from "../../core/index.js";

export const meta = {
  name: "Petals",
  desc: "A burst of small pink petals thrown outward and upward that slows, sways and drifts down, with a soft pale glow at the start.",
  tags: ["status", "petals", "heal", "burst", "one-shot"],
  size: [88, 72],
  origin: [44, 48],
  duration: 1.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#c81860", "#f08ab4", "#ffd4e4"], seed: 12 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  for (let i = 0; i < 44; i++) { const a = R.range(0, TAU), v = R.range(10, 38), ph = R.range(0, TAU), life = R.range(0.6, 1), k = seg(u, 0, life); if (k >= 1) continue;
    const out = ease.outQuart(Math.min(1, k * 2.2)), x = Math.cos(a) * v * out + Math.sin(ph + u * 7) * 3 * k, y = Math.sin(a) * v * 0.6 * out - 16 * out + 30 * k * k, c = C[i % 3];
    if (k > 0.75 && (i & 1)) continue; p.px(x, y, c); if (i % 2 === 0) p.px(x + 1, y, c); if (i % 3 === 0) p.px(x, y - 1, C[2]); }
  p.glow(0, -8, 26, C[2], 0.7 * (1 - seg(u, 0, 0.4)));
}
