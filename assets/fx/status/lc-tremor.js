// 진동: a body set shaking — short arcs standing off it on both sides, jumping in and out twice, with a few loose
// flecks thrown off. White, to be tinted (후회's pale steel).
import { fit, seg, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Tremor (gained)",
  desc: "Pairs of short bracket-like arcs stand off a point on the left and right and jump outward and back twice, thinning as they go; a few flecks are thrown off. White, to be tinted.",
  tags: ["status", "tremor", "shake", "tintable", "one-shot"],
  size: [40, 32],
  origin: [20, 16],
  duration: 0.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#6a6a76", "#b8b8c4", "#ffffff"], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed), jump = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u * 0.5), fade = 1 - seg(u, 0.6, 1);
  for (let n = 0; n < 3; n++) { const r = 6 + n * 4 + jump * 4, k = fade - n * 0.2; if (k <= 0.05) continue;
    for (const sd of [-1, 1]) for (let a = -0.7; a <= 0.7; a += 0.08) { if (k < 0.5 && (Math.round(a * 12) & 1)) continue; p.px(sd * Math.cos(a) * r, Math.sin(a) * r, n === 0 ? WHITE : C[2 - Math.min(2, n)]); } }
  for (let i = 0; i < 8; i++) { const a = R.range(0, Math.PI * 2), sp = R.range(8, 18); if (u > 0.05 && u < 0.8) p.px(Math.cos(a) * sp * u * 1.3, Math.sin(a) * sp * u * 1.3, i % 2 ? WHITE : C[1]); }
}
