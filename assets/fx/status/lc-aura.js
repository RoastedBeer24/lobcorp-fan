// The aura of the Crumbling Armor piece (Lobotomy Corporation fan game): a ghostly flame aura that rises behind
// a 13x15 px character. Recoloured per stage: 북돋아진 용기 (blue) → 무모해진 용기 (sky blue, orange, red).
import { fit, cycle, TAU, clamp } from "../../core/index.js";

export const meta = {
  name: "Courage aura",
  desc: "A ghostly flame aura behind a tiny character: tongues of light lick up from the feet around the body outline, a soft halo breathes, embers drift up.",
  tags: ["aura", "flame", "buff", "status", "loop", "small"],
  size: [26, 34],
  origin: [13, 30],
  duration: 1.2,
  loop: true,
  fps: 15,
  bg: "dark",
  options: { palette: ["#0c1a48", "#1a3a9a", "#3a6ae8", "#8ab0ff", "#e0ecff"], seed: 4, strength: 1 },
};

const frac = (x) => x - Math.floor(x);

export function draw(p, t, o) {
  const C = fit(o.palette, 5), T = meta.duration, ph = t / T, k = o.strength;
  const breathe = 0.5 + 0.5 * Math.sin(ph * TAU * 2);
  p.glow(0, -8, 11, C[2], (0.28 + 0.1 * breathe) * k);
  // flame tongues hugging the body outline (the middle is hidden behind the character anyway):
  // left and right edges rise from the feet, a crown flickers over the head; solid ramps, no dither speckle
  const tongues = [[-8, -1, 14], [-7, -6, 10], [8, -1, 14], [7, -6, 10], [-4, -13, 8], [0, -15, 9], [4, -13, 8], [-6, -10, 7], [6, -10, 7]];
  tongues.forEach(([bx, by, L], i) => {
    const f = frac(ph * (i % 2 ? 2 : 3) + i * 0.29), h = L * (0.5 + 0.5 * Math.sin(f * Math.PI)) + 1;
    for (let y = 0; y < h; y++) {
      const u = y / h, x = bx + Math.sin(y * 0.6 + (ph * 2 + i * 0.17) * TAU) * 1.1 * u, w = u < 0.45 ? 1 : 0;
      const col = u > 0.82 ? C[4] : u > 0.5 ? C[3] : C[2];
      p.px(x, by - y, col); if (w) p.px(x + (bx < 0 ? -1 : 1), by - y, C[1]);
    }
    p.glowLine(bx, by, bx, by - h, 2, C[2], 0.18 * k);
  });
  // embers drifting up (seamless via cycle)
  cycle(t, T, 4, o.seed, (g) => g.range(0.6, 1.1), (age, life, R) => {
    const x = R.range(-9, 9), y = -2 - (age / life) * 24, a = Math.sin((age / life) * Math.PI);
    p.dot(x + Math.sin(age * 6) * 1.5, y, C[4], a * k); p.glow(x, y, 1.5, C[3], 0.3 * a * k);
  });
}
