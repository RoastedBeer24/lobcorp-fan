// 침잠: something heavy settling into the target — a violet drop falls in, rings spread and sag downward, a few
// slow bubbles rise out of it.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Sinking",
  desc: "A violet drop falls onto a point; two flat rings open and droop at the edges as if sinking, dark streaks trail down under them, and four slow bubbles rise and pop.",
  tags: ["status", "debuff", "sinking", "water", "one-shot"],
  size: [36, 36],
  origin: [18, 16],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#241a44", "#4a3a8a", "#7a5ad0", "#a890f0", "#d8ccff"], seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  if (u < 0.16) { const y = -12 + 12 * ease.inQuad(seg(u, 0, 0.16)); p.px(0, y, C[4]); p.px(0, y - 1, C[3]); p.px(0, y - 2, C[2]); }
  for (let n = 0; n < 2; n++) { const k = seg(u, 0.12 + n * 0.14, 0.8 + n * 0.1); if (k <= 0 || k >= 1) continue; const rx = 3 + 12 * ease.outQuart(k), sag = 5 * k * k;
    for (let a = 0; a < Math.PI * 2; a += 0.06) { const x = Math.cos(a) * rx, y = Math.sin(a) * rx * 0.32 + sag * Math.abs(Math.cos(a)); if (k > 0.6 && (Math.round(x) & 1)) continue; p.px(x, y, k < 0.25 ? C[4] : n ? C[2] : C[3]); } }
  for (let i = 0; i < 6; i++) { const x0 = R.range(-9, 9), s0 = R.range(0.2, 0.45), k = seg(u, s0, 1); if (k > 0 && k < 0.95) for (let d = 0; d < 3 + 5 * k; d++) if ((d + i) % 2 === 0 || k < 0.5) p.px(x0, 2 + d + 3 * k, d < 2 ? C[1] : C[0]); }
  for (let i = 0; i < 4; i++) { const x0 = R.range(-7, 7), s0 = R.range(0.3, 0.55), k = seg(u, s0, 1); if (k > 0 && k < 0.85) { const y = -2 - 12 * k, x = x0 + Math.sin(k * 9 + i) * 1.2; p.px(x, y, C[4]); if (k < 0.6) { p.px(x + 1, y, C[3]); p.px(x, y - 1, C[3]); } } }
  if (u > 0.12 && u < 0.3) { p.px(0, 0, WHITE); p.px(-1, 0, C[4]); p.px(1, 0, C[4]); }
  p.glow(0, 2, 12, C[2], 0.5 * (1 - seg(u, 0.1, 0.8)) * seg(u, 0.08, 0.16));
}
