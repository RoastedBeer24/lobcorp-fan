// The last blow of a combo or a heavy attack landing: a white star flash, a ring that opens and breaks up, sparks
// thrown outward. Drawn white so the game can tint it with the weapon's colour.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Finisher burst",
  desc: "A hard hit: a white diamond core with four long and four short rays snaps open, a thin ring expands and dithers out, eight sparks fly and fall. White, to be tinted by the game.",
  tags: ["impact", "hit", "finisher", "burst", "tintable", "one-shot"],
  size: [56, 56],
  origin: [28, 28],
  duration: 0.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#8a8a96", "#c8c8d4", "#ffffff"], seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const core = Math.round(5 * (1 - ease.outQuart(seg(u, 0, 0.55))));
  for (let dy = -core - 1; dy <= core + 1; dy++) for (let dx = -core - 1; dx <= core + 1; dx++) { const m = Math.abs(dx) + Math.abs(dy); if (m <= core && u < 0.8) p.px(dx, dy, WHITE); else if (m === core + 1 && core > 0) p.px(dx, dy, C[1]); }
  const L = 26 * (1 - seg(u, 0.2, 0.85));
  if (u < 0.8) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, len = L * (i % 2 ? 0.45 : 1); for (let d = core + 1; d < len; d++) p.px(Math.cos(a) * d, Math.sin(a) * d, d < len * 0.5 ? WHITE : C[1]); }
  const rr = 6 + 18 * ease.outQuart(seg(u, 0.05, 0.9)), fade = 1 - seg(u, 0.35, 1);
  if (fade > 0.03) for (let a = 0; a < TAU; a += 0.035) { const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (fade > 0.6 || ((Math.round(x) + Math.round(y)) & 1 && fade > 0.3) || (Math.round(a * 20) % 4 === 0)) p.px(x, y, fade > 0.6 ? C[2] : C[0]); }
  for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), sp = R.range(16, 26), tt = seg(u, 0.05, 1), x = Math.cos(a) * sp * ease.outQuad(tt), y = Math.sin(a) * sp * ease.outQuad(tt) + 10 * tt * tt; if (u < 0.92) { p.px(x, y, i % 2 ? WHITE : C[1]); if (tt < 0.6) p.px(x - Math.cos(a), y - Math.sin(a), C[0]); } }
  p.glow(0, 0, 16, C[2], 0.6 * (1 - seg(u, 0, 0.6)));
}
