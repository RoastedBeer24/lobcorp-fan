// Fairy Festival's care (Lobotomy Corporation fan game): three tiny glowing fairies flutter around a small character's
// head, wings flickering, leaving a faint sparkle — loops while the fairies heal (and guard their meal).
import { fit, rand, TAU } from "../../core/index.js";
export const meta = {
  name: "Fairy care", desc: "Three tiny glowing fairies orbit a small character's head with flickering wings and a faint sparkle.",
  tags: ["status", "heal", "fairy", "small", "loop"], size: [26, 22], origin: [13, 20], duration: 1.5, loop: true, fps: 12, bg: "dark",
  options: { palette: ["#1e4a48", "#3a9a90", "#7ad8cc", "#c8fff4", "#ffffff"], seed: 83 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), ph = t / meta.duration, f = Math.floor(t * meta.fps);
  for (let k = 0; k < 3; k++) {
    const a = (ph + k / 3) * TAU, x = Math.round(Math.cos(a) * 9), y = Math.round(-12 + Math.sin(a) * 3 + Math.sin(a * 2 + k) * 1.5);
    const front = Math.sin(a) > 0;
    p.dot(x, y, C[3], 1); p.dot(x, y + 1, C[2], 1);                               // body
    const up = (f + k) % 2 === 0;                                                   // wings flap
    p.dot(x - 1, y - (up ? 1 : 0), C[4], front ? 0.9 : 0.6); p.dot(x + 1, y - (up ? 1 : 0), C[4], front ? 0.9 : 0.6);
    p.glow(x, y, 3, C[2], 0.35);
    if (rand(k, f, o.seed) < 0.5) p.dot(x - Math.round(Math.cos(a) * 2), y + 2, C[2], 0.6);   // sparkle trail
  }
}
