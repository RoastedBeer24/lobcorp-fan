// 거합 — the blow is turned aside: two edges meet in a white X that snaps open, a hard ring, a spray of sparks to both
// sides, and a thin line left hanging for a frame. White, to be tinted by the game.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Parry clash",
  desc: "A white X of two crossing edges snaps open from a point with a bright core, a thin ring opens fast and breaks, sparks spray left and right along the edges and fall. White, to be tinted by the game.",
  tags: ["impact", "parry", "clash", "tintable", "one-shot"],
  size: [48, 40],
  origin: [24, 20],
  duration: 0.3,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#6a6a76", "#b8b8c4", "#ffffff"], seed: 7 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const L = 18 * ease.outQuart(seg(u, 0, 0.25)) * (1 - seg(u, 0.5, 1) * 0.7), fade = 1 - seg(u, 0.45, 1);
  if (fade > 0.05) for (const s of [1, -1]) for (let d = -L; d <= L; d += 0.5) { const x = d, y = d * 0.55 * s, w = Math.max(0, 1.6 * (1 - Math.abs(d) / (L + 0.01))); if (fade < 0.5 && (Math.round(d) & 1)) continue; for (let q = -w; q <= w; q += 0.8) p.px(x, y + q, Math.abs(d) < L * 0.5 ? WHITE : C[1]); }
  const core = Math.round(3 * (1 - seg(u, 0.1, 0.6))); for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) if (Math.abs(x) + Math.abs(y) <= core) p.px(x, y, WHITE);
  const rr = 4 + 13 * ease.outQuart(seg(u, 0.05, 0.6)); if (u > 0.05 && u < 0.7) for (let a = 0; a < TAU; a += 0.06) if (Math.round(a * 10) % 4 !== 0 || u < 0.3) p.px(Math.cos(a) * rr, Math.sin(a) * rr * 0.85, u < 0.35 ? C[2] : C[0]);
  for (let i = 0; i < 12; i++) { const sd = i % 2 ? 1 : -1, vx = sd * R.range(14, 30), vy = R.range(-16, 8), tt = u * 1.1, x = vx * tt, y = vy * tt + 22 * tt * tt; if (u > 0.04 && u < 0.92) { p.px(x, y, i % 3 ? WHITE : C[1]); if (u < 0.5) p.px(x - sd, y, C[0]); } }
  p.glow(0, 0, 14, C[2], 0.7 * (1 - seg(u, 0, 0.5)));
}
