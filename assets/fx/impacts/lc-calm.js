// Suppression of a panicking colleague: a soft blue ring opens and bright motes rise as their mind steadies.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Calm pulse",
  desc: "A gentle blue-white ring opens around a small character, three motes of light rise and fade: sanity returning.",
  tags: ["heal", "calm", "mind", "small", "one-shot"],
  size: [24, 28],
  origin: [12, 20],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#123048", "#2a6a9a", "#5aa6e8", "#a0d8ff", "#e8f6ff"], seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const r = 2 + 8 * ease.outQuart(u), a = 1 - seg(u, 0.5, 1);
  if (a > 0) for (let i = 0; i < 48; i++) { const t2 = (i / 48) * Math.PI * 2; p.dot(Math.cos(t2) * r, -2 + Math.sin(t2) * r * 0.5, u < 0.15 ? WHITE : i % 6 === 0 ? C[4] : C[3], a); }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 4 + R.range(-1, 1), y = -4 - 14 * ease.outCubic(seg(u, i * 0.08, 1)), k = 1 - seg(u, 0.55 + i * 0.1, 1);
    if (k > 0.05) { p.dot(x, y, C[4], k); p.glow(x, y, 2.5, C[3], 0.35 * k); }
  }
  p.glow(0, -4, 9, C[2], 0.35 * (1 - u));
}
