// The blow lands: a white flash on the floor, red-dark cracks shoot out, dust puffs roll away and settle.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Breach slam",
  desc: "A heavy blow on the floor of a small top-down scene: a white-hot flattened flash, short dark cracks with red cores shooting out, translucent dust puffs rolling outward and fading.",
  tags: ["impact", "slam", "ground", "dust", "crack", "one-shot"],
  size: [48, 32],
  origin: [24, 18],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#1a1014", "#3a1a1e", "#8a2a24", "#d8442c", "#ff9a5a", "#fff0c8"], dust: ["#3a3640", "#6a6470", "#9a94a0"], seed: 7 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 6), D = fit(o.dust, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  // flash: two frames of white, then a hot orange smear that shrinks
  const fl = 1 - seg(u, 0, 0.35);
  if (fl > 0) for (let y = -4; y <= 4; y++) for (let x = -12; x <= 12; x++) {
    const d = Math.hypot(x / 12, y / 4); if (d > fl) continue;
    p.px(x, y, u < 0.08 ? WHITE : d < fl * 0.5 ? C[5] : C[4]);
  }
  // cracks
  const crack = seg(u, 0, 0.25), fade = 1 - seg(u, 0.55, 1);
  for (let i = 0; i < 7; i++) {
    const a = R.range(0, TAU), L = R.range(7, 14) * crack, wob = R.range(-0.4, 0.4);
    let x = 0, y = 0;
    for (let d = 0; d < L; d += 1) {
      const aa = a + Math.sin(d * 0.7 + i) * wob; x += Math.cos(aa); y += Math.sin(aa) * 0.45;
      if (fade > 0.66 || (fade > 0.33 && (d + i) % 2) || (fade > 0.05 && (d + i) % 4 === 0)) p.px(x, y, d < L * 0.5 ? C[3] : C[1]);
    }
  }
  // dust puffs rolling outward
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + R.range(-0.2, 0.2), sp = R.range(14, 20), k = ease.outQuart(seg(u, 0.05, 1));
    const x = Math.cos(a) * sp * k, y = Math.sin(a) * sp * 0.45 * k - k * 3, r = 1.2 + 1.8 * k, al = 0.5 * (1 - seg(u, 0.4, 1));
    if (al > 0.02) p.disc(x, y, r, D[i % 3], al);
  }
  p.glow(0, 0, 18, C[4], 0.5 * fl);
}
