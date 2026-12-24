import { fit, sparkle, cycle, clamp, TAU, WHITE } from "../../core/index.js";
import { GOLD } from "./_lib.js";

export const meta = {
  name: "Abnormality Halo",
  desc: "A small, soft halo of warm light behind a containment subject: a gentle glow with short rays turning slowly and breathing.",
  tags: ["holy", "sun", "radiant", "rays", "light", "glow", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 6,
  loop: true,
  fps: 30,
  bg: "dark",
  options: { palette: GOLD, rays: 8, seed: 3 },
};

const CORE = 0, RING = 0, R0 = 6;
const frac = (x) => x - Math.floor(x);

// one tapered ray from radius R0 out to R0 + L at angle a: white at the root, cooling to gold, thinning into light
function ray(p, C, a, L, w0, k) {
  const ca = Math.cos(a), sa = Math.sin(a), x1 = ca * (R0 + L), y1 = sa * (R0 + L), pad = w0 + 1;
  p.shade(Math.min(0, x1) - pad, Math.min(0, y1) - pad, Math.max(0, x1) + pad, Math.max(0, y1) + pad, (x, y, out) => {
    const along = x * ca + y * sa - R0, u = along / L;
    if (u < 0 || u > 1) return;
    const across = Math.abs(-x * sa + y * ca), w = (w0 / 2) * (1 - u * 0.85) + 0.25;
    if (across > w) return;
    const spine = across < 0.5, rim = across > w - 0.6 && w > 0.9;
    out.c = spine ? (u < 0.4 ? WHITE : u < 0.75 ? C[6] : C[5]) : rim && u > 0.15 ? C[3] : u < 0.3 ? C[6] : u < 0.62 ? C[5] : C[4];
    out.a = u < 0.72 ? k : k * (1 - (u - 0.72) / 0.28) * 1.2;
  });
  p.glowLine(ca * R0, sa * R0, ca * (R0 + L * 0.8), sa * (R0 + L * 0.8), 5, C[5], 0.16 * k);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), T = meta.duration, ph = (t / T) * TAU, breathe = 0.5 + 0.5 * Math.sin(ph * 2);
  // a warm glow that breathes slowly
  p.glow(0, 0, 30, C[4], 0.55 + 0.1 * breathe);
  p.glow(0, 0, 19, C[5], 0.5 + 0.1 * breathe);
  p.glow(0, 0, 10, C[6], 0.4 + 0.08 * breathe);
  // faint soft beams turning very slowly (light only, no hard pixels)
  const N = o.rays;
  for (let i = 0; i < N; i++) {
    const a = ph / N + (i * TAU) / N, L = (i % 2 ? 16 : 24) * (0.9 + 0.1 * Math.sin(ph * 2 + i));
    p.glowLine(Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * L, Math.sin(a) * L, 3, C[5], 0.12 + 0.05 * breathe);
  }
  // a few motes drifting up through the light
  cycle(t, T, 3, o.seed, (g) => g.range(1.2, 2), (age, life, R) => {
    const x = R.range(-14, 14), y = R.range(4, 14) - (age / life) * 16, k = Math.sin((age / life) * Math.PI);
    p.glow(x, y, 2, C[6], 0.35 * k);
  });
}
