// Opened Can of WellCheers (fan game): a can pops open over a small character's head and fizz bubbles rise — one-shot.
// The can colour comes from the palette (cherry red / regular blue / grape purple).
import { fit, seg, rand } from "../../core/index.js";
export const meta = {
  name: "Soda can", desc: "A small can pops open over a character's head and fizz bubbles rise.",
  tags: ["impact", "drink", "heal", "small", "one-shot"], size: [12, 18], origin: [6, 17], duration: 0.8, loop: false, fps: 12, bg: "dark",
  options: { palette: ["#24242e", "#6a2030", "#c83c4c", "#f08a90", "#ffffff"], seed: 5 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), f = Math.floor(t * meta.fps), fade = 1 - seg(u, 0.7, 1);
  if (fade <= 0) return;
  const y0 = -15 + Math.round(3 * Math.min(1, u * 4));   // drops in a little
  for (let y = 0; y < 5; y++) for (let x = -1; x <= 1; x++) p.dot(x, y0 + y, y === 0 ? "#b2b6c4" : x === -1 ? C[3] : C[2], fade);
  p.dot(-2, y0 + 1, C[0], fade); p.dot(2, y0 + 1, C[0], fade);
  for (let k = 0; k < 4; k++) { const ph = (u * 2 + k / 4) % 1; if (u > 0.15 && rand(k, f, o.seed) < 0.9) p.dot(Math.round(Math.sin(k * 2 + u * 9) * 2), y0 - 1 - Math.round(ph * 6), C[4], fade * (1 - ph)); }
}
