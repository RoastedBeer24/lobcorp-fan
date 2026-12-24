// Panic aura over a small character (Lobotomy Corporation fan game): dark wisps circle the head and a broken halo
// flickers; recoloured per panic (살인 red · 자살 grey-blue · 배회 violet · 격리실 개방 teal).
import { fit, cycle, TAU } from "../../core/index.js";
export const meta = {
  name: "Panic aura", desc: "Dark wisps orbit a tiny panicking character's head under a flickering broken halo.",
  tags: ["status", "panic", "aura", "small", "loop"], size: [24, 18], origin: [12, 16], duration: 1.2, loop: true, fps: 15, bg: "dark",
  options: { palette: ["#1a0608", "#5a1018", "#c02a2a", "#ff7060", "#ffd0c0"], seed: 6 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), T = meta.duration, ph = t / T;
  // broken halo over the head: a ring with gaps that crawl around
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, gap = Math.sin(a * 3 + ph * TAU) > 0.55; if (gap) continue;
    p.dot(Math.cos(a) * 6, -15 + Math.sin(a) * 1.8, i % 4 ? C[3] : C[4], 0.9);
  }
  // wisps orbiting at head height, trailing
  for (let k = 0; k < 3; k++) for (let j = 0; j < 5; j++) {
    const a = (ph + k / 3) * TAU - j * 0.22, x = Math.cos(a) * 8, y = -9 + Math.sin(a) * 3;
    p.dot(x, y, j === 0 ? C[3] : j < 3 ? C[2] : C[1], 1 - j / 5);
  }
  cycle(t, T, 3, o.seed, (g) => g.range(0.5, 0.9), (age, life, R) => {
    const x = R.range(-6, 6), y = -12 - (age / life) * 6; p.dot(x, y, C[2], Math.sin((age / life) * Math.PI) * 0.8);
  });
  p.glow(0, -10, 8, C[1], 0.25 + 0.1 * Math.sin(ph * TAU * 2));
}
