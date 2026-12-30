// A muzzle flash seen from behind the gun: a white core, a ragged star of flame that snaps out and collapses in three
// frames, a ring of smoke puffs after it. White-hot to be tinted by the game (gunpowder yellow, 소다 pink).
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Muzzle flash (from behind)",
  desc: "A six-pointed ragged flash bursts from a point and collapses within three frames; a white core lingers one frame longer and thin smoke puffs drift up and out. White, to be tinted by the game.",
  tags: ["projectile", "gun", "muzzle", "flash", "tintable", "one-shot"],
  size: [36, 36],
  origin: [18, 18],
  duration: 0.2,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#6a6a76", "#b8b8c4", "#ffffff"], seed: 4 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 3), u = seg(t, 0, meta.duration), R = new Rng(o.seed + Math.floor(u * 6));
  const k = u < 0.2 ? u / 0.2 : 1 - seg(u, 0.2, 0.6);
  if (k > 0.02) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + R.range(-0.25, 0.25), L = (i % 2 ? 9 : 15) * k * R.range(0.8, 1.1), w = 2.4 * k;
    for (let d = 0; d < L; d += 0.6) { const ww = w * (1 - d / L); for (let s = -ww; s <= ww; s += 0.7) p.px(Math.cos(a) * d - Math.sin(a) * s, Math.sin(a) * d + Math.cos(a) * s, d < L * 0.45 ? WHITE : C[1]); } }
  const core = Math.round(4 * (1 - seg(u, 0.15, 0.75))); for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) if (Math.abs(x) + Math.abs(y) <= core) p.px(x, y, WHITE);
  const R2 = new Rng(o.seed); for (let i = 0; i < 5; i++) { const a = R2.range(0, TAU), sp = R2.range(6, 13), tt = seg(u, 0.3, 1); if (tt > 0 && tt < 0.95) p.disc(Math.cos(a) * sp * tt, Math.sin(a) * sp * tt - 5 * tt, 1.2 + 1.4 * tt, C[0], 0.45 * (1 - tt)); }
  p.glow(0, 0, 14, C[2], 0.8 * k);
}
