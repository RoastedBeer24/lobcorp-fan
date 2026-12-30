// A weapon's cut seen from the fighter's side: a white crescent whips across in two frames, thins from the tail and
// breaks into dots, with a few sparks off the leading tip. Drawn white so the game can tint it with the weapon's colour
// and turn it to the direction of the blow.
import { fit, seg, ease, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Cut crescent",
  desc: "A flat white crescent sweeps left to right in two frames, its tail thins and dissolves into dots while the tip glints and throws three sparks. White, to be tinted and rotated by the game.",
  tags: ["melee", "slash", "crescent", "tintable", "one-shot"],
  size: [48, 32],
  origin: [24, 18],
  duration: 0.3,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#8a8a96", "#c8c8d4", "#ffffff"], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const cy = 26, r = 30, A0 = -Math.PI / 2 - 0.74, A1 = -Math.PI / 2 + 0.74;
  const head = A0 + (A1 - A0) * ease.outQuart(seg(u, 0, 0.3)), tail = A0 + (A1 - A0) * ease.inQuad(seg(u, 0.22, 0.95));
  const fade = 1 - seg(u, 0.5, 1);
  for (let a = tail; a < head; a += 0.012) {
    const k = (a - tail) / Math.max(0.001, head - tail), w = 0.6 + 6 * Math.max(0, Math.sin(k * Math.PI)) ** 0.8 * fade;   // thick in the middle, pointed ends
    for (let d = 0; d < w; d += 0.5) {
      const x = Math.cos(a) * (r - d), y = cy + Math.sin(a) * (r - d);
      if (fade < 0.55 && ((Math.round(x) + Math.round(y)) & 1)) continue;   // the tail end of its life: dithered away
      p.px(x, y, d < w * 0.45 ? WHITE : d < w * 0.8 ? C[1] : C[0]);
    }
  }
  if (u < 0.45) { const x = Math.cos(head) * r, y = cy + Math.sin(head) * r; p.px(x, y, WHITE); p.px(x + 1, y, WHITE); p.px(x, y - 1, WHITE); p.px(x, y + 1, WHITE); p.glow(x, y, 6, C[2], 0.5 * (1 - u / 0.45)); }
  for (let i = 0; i < 3; i++) {
    const tt = seg(u, 0.25, 1), vx = R.range(8, 16), vy = R.range(-10, 4), x = Math.cos(A1) * r + vx * tt, y = cy + Math.sin(A1) * r + vy * tt + 14 * tt * tt;
    if (u > 0.25 && u < 0.92) p.px(x, y, i ? C[1] : WHITE);
  }
  p.glow(0, cy - r + 2, 14, C[2], 0.35 * (1 - seg(u, 0.1, 0.7)));
}
