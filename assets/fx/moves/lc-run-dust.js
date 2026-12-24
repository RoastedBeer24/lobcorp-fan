// Running dust for a small top-down character: a few soft puffs kick up behind the heels and drift back as they fade.
// Drawn facing right (dust trails to the left); the game flips it when the runner faces left.
import { fit, seg, ease, Rng } from "../../core/index.js";

export const meta = {
  name: "Run dust",
  desc: "Dust puffs kicked up at the heels of a running 13 px character, drifting back and fading, with two short speed streaks at body height.",
  tags: ["move", "run", "dust", "small", "one-shot"],
  size: [22, 20],
  origin: [14, 17],
  duration: 0.45,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#2e2b27", "#56504a", "#857c6e", "#b9af9a", "#ddd5c2"], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const puffs = [{ d: 0, x: -1, y: 0, r: 3.3 }, { d: 0.07, x: -5, y: -1, r: 2.7 }, { d: 0.14, x: -2, y: 1, r: 2.1 }];
  for (const f of puffs) {
    const k = seg(u, f.d, 1); if (k <= 0 || k >= 1) continue;
    const grow = ease.outCubic(k), fade = 1 - ease.inQuad(k);
    const cx = f.x - 5 * grow + R.range(-0.4, 0.4), cy = f.y - 2.5 * grow, r = 0.8 + f.r * grow;
    p.disc(cx, cy + 0.6, r, C[1], (d) => 0.45 * fade * (1 - d * 0.6));            // shadowed underside
    p.disc(cx - 0.3, cy - 0.3, r * 0.85, (d) => (d < 0.45 ? C[4] : C[3]), (d) => 0.8 * fade * (1 - d * 0.5));
  }
  // speed streaks at body height: short light lines that shoot back and vanish
  for (let i = 0; i < 2; i++) {
    const k = seg(u, i * 0.12, 0.6 + i * 0.1); if (k <= 0 || k >= 1) continue;
    const y = -7 - i * 4, x0 = -4 - 3 * k, len = 3 + 5 * (1 - k);
    p.line(x0, y, x0 - len, y, i ? C[3] : C[4], 0.9 * (1 - k));
  }
  // a couple of grit specks flicked back
  for (let i = 0; i < 3; i++) {
    const k = seg(u, 0.02 + i * 0.05, 0.75); if (k <= 0 || k >= 1) continue;
    p.dot(-2 - 9 * ease.outQuad(k) - i, -1 - 3 * Math.sin(k * Math.PI) + i * 0.5, C[2], 1 - k);
  }
}
