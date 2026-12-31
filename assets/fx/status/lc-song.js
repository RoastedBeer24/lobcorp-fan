// 우주 속의 조각의 노래: rings that can be seen, widening from the singer — each a different colour, each wavering —
// with small bright motes carried on them.
import { fit, seg, ease, TAU, Rng } from "../../core/index.js";

export const meta = {
  name: "Song",
  desc: "Three wavering rings of different colours widen from a point one after another and thin out, small bright motes riding on them.",
  tags: ["status", "song", "ring", "wave", "one-shot"],
  size: [88, 60],
  origin: [44, 32],
  duration: 1.0,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#e84a9a", "#9a5ae8", "#4fc8d0", "#fff0f8"], seed: 6 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  for (let r = 0; r < 3; r++) { const k = seg(u, r * 0.16, r * 0.16 + 0.66); if (k <= 0 || k >= 1) continue; const rad = 6 + 34 * ease.outQuad(k), al = 1 - k;
    for (let i = 0; i < 150; i++) { const a = (i / 150) * TAU, w = Math.sin(a * 7 + r * 2 + u * 9) * 1.6 * (0.4 + k), d = rad + w; if (al < 0.5 && (i & 1)) continue; p.px(Math.cos(a) * d, Math.sin(a) * d * 0.62, C[r]); if (al > 0.6) p.px(Math.cos(a) * (d - 1), Math.sin(a) * (d - 1) * 0.62, C[r]); }
    for (let i = 0; i < 6; i++) { const a = R.range(0, TAU) + u * 1.5; p.px(Math.cos(a) * rad, Math.sin(a) * rad * 0.62 - 1, C[3]); } }
  p.glow(0, 0, 14, C[1], 0.6 * (1 - seg(u, 0, 0.5)));
}
