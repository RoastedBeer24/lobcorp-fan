// Fear burst over a small character's head (Lobotomy Corporation fan game): a jagged shock mark pops and sweat drops
// fly off; recoloured per fear level (긴장 pale yellow → 공포 amber → 절망 orange → 압도 red).
import { fit, seg, ease, Rng } from "../../core/index.js";
export const meta = {
  name: "Fear burst", desc: "A jagged shock mark pops above a tiny head and two sweat drops fly off, then it shivers away.",
  tags: ["status", "fear", "small", "one-shot"], size: [18, 16], origin: [9, 15], duration: 0.6, loop: false, fps: 30, bg: "dark",
  options: { palette: ["#3a2a08", "#8a6a18", "#e8c040", "#ffe890", "#ffffff"], seed: 2 },
};
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const pop = ease.outBack(seg(u, 0, 0.25)), fade = 1 - seg(u, 0.6, 1), sh = u > 0.25 && u < 0.7 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0;
  if (fade > 0) {
    // three spikes like a cartoon shock mark
    for (const [dx, h] of [[-4, 4], [0, 6], [4, 4]]) {
      const H = h * pop; for (let y = 0; y < H; y++) { p.dot(dx + sh + (y % 2 ? 0.5 : 0), -6 - y, y > H - 2 ? C[4] : C[3], fade); p.dot(dx + sh + 1, -6 - y, C[1], fade * 0.8); }
    }
    p.glow(sh, -9, 6, C[2], 0.3 * fade);
  }
  for (let i = 0; i < 2; i++) {
    const k = seg(u, 0.15 + i * 0.1, 0.9); if (k <= 0 || k >= 1) continue;
    const dir = i ? 1 : -1, x = dir * (5 + 4 * ease.outQuad(k)), y = -4 - 4 * Math.sin(k * Math.PI) + 3 * k;
    p.dot(x, y, "#a0d8ff", 1 - k); p.dot(x, y + 1, "#5aa6e8", 1 - k);
  }
}
