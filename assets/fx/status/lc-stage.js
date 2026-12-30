// A weapon's power steps up: a ring snaps in to the body from wide out, then two chevrons climb past it and a few
// sparks lift. White, to be tinted with the weapon's colour.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Stage up",
  desc: "A wide flat ring closes onto a small figure, flashes, and two upward chevrons climb and fade with rising sparks. White, to be tinted by the game.",
  tags: ["status", "buff", "power-up", "tintable", "one-shot"],
  size: [44, 48],
  origin: [22, 42],
  duration: 0.55,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#8a8a96", "#c8c8d4", "#ffffff"], seed: 8 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const rr = 20 - 13 * ease.outQuart(seg(u, 0, 0.3)), rf = 1 - seg(u, 0.3, 0.6);
  if (rf > 0.05) for (let a = 0; a < Math.PI * 2; a += 0.04) { const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.3; if (rf > 0.5 || (Math.round(x) & 1)) p.px(x, y, u < 0.34 && u > 0.26 ? WHITE : C[1]); }
  for (let n = 0; n < 2; n++) { const s0 = 0.25 + n * 0.14, k = seg(u, s0, s0 + 0.5); if (k <= 0 || k >= 1) continue; const y = -6 - 30 * ease.outQuad(k) + n * 5, w = 8 - n * 2;
    for (let d = 0; d <= w; d++) { if (k > 0.6 && (d & 1)) continue; p.px(-d, y + d * 0.6, k < 0.3 ? WHITE : C[1]); p.px(d, y + d * 0.6, k < 0.3 ? WHITE : C[1]); p.px(-d, y + d * 0.6 + 1, C[0]); p.px(d, y + d * 0.6 + 1, C[0]); } }
  for (let i = 0; i < 7; i++) { const x0 = R.range(-12, 12), s0 = R.range(0.2, 0.5), tt = seg(u, s0, 1); if (tt > 0 && tt < 0.9) p.px(x0, -2 - 34 * tt, tt < 0.4 ? WHITE : C[1]); }
  p.glow(0, -8, 16, C[2], 0.45 * (1 - seg(u, 0.25, 0.7)) * seg(u, 0.2, 0.3));
}
