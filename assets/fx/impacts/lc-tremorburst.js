// 진동폭발: what was shaking lets go at once — a ragged crown of pale spikes thrown out from the blow, a hard white
// core, then dust rolling up and away. Pale, to be tinted lightly.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Tremor burst",
  desc: "A crown of long ragged spikes bursts outward from a point with a white core, holds a beat and breaks up, while soft dust clouds swell and drift upward. Pale, lightly tintable.",
  tags: ["impact", "tremor", "burst", "shockwave", "dust", "one-shot"],
  size: [72, 60],
  origin: [36, 38],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#8a8478", "#c9c6da", "#ffffff"], seed: 8 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const out = ease.outQuart(seg(u, 0, 0.22)), fade = 1 - seg(u, 0.35, 0.75);
  if (fade > 0.03) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + R.range(-0.1, 0.1), L = (i % 2 ? 14 : 26) * out * R.range(0.75, 1.15), w = 2.6 * fade, sq = 0.72;
    for (let d = 5 * out; d < L; d += 0.6) { const ww = w * (1 - d / L); if (fade < 0.5 && (Math.round(d) & 1)) continue; for (let s = -ww; s <= ww; s += 0.7) p.px(Math.cos(a) * d - Math.sin(a) * s, (Math.sin(a) * d + Math.cos(a) * s) * sq, d < L * 0.5 ? WHITE : C[1]); } }
  const core = Math.round(6 * (1 - seg(u, 0.08, 0.5))); for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) if (x * x + y * y * 1.6 <= core * core) p.px(x, y, WHITE);
  const R2 = new Rng(o.seed + 5); for (let i = 0; i < 7; i++) { const x0 = R2.range(-16, 16), s0 = R2.range(0.15, 0.4), k = seg(u, s0, 1); if (k <= 0) continue; const r = 3 + 7 * ease.outQuad(k); p.disc(x0 + R2.range(-6, 6) * k, 2 - 14 * k, r, C[0], 0.55 * (1 - k)); }
  p.glow(0, 0, 22, C[2], 0.8 * (1 - seg(u, 0, 0.4)));
}
