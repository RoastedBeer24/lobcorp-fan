// 포식 (적안): a great red eye snaps open over the target, its jagged lids slam shut like jaws, and the bite bursts
// into red shards and drops.
import { fit, seg, ease, TAU, WHITE, Rng } from "../../core/index.js";

export const meta = {
  name: "Devour",
  desc: "A red eye with a slit pupil opens wide in two frames, stares, then two rows of fangs close over it top and bottom; where they meet a white line flashes and red shards and drops fly.",
  tags: ["impact", "bite", "eye", "skill", "one-shot"],
  size: [64, 56],
  origin: [32, 30],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#2a0a10", "#7a1218", "#c9281f", "#ff5a50", "#ffd0c0"], seed: 9 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed);
  const open = ease.outQuart(seg(u, 0, 0.18)), shut = ease.inQuad(seg(u, 0.38, 0.52)), gap = 15 * open * (1 - shut), W = 26;
  // the eye between the lids
  if (gap > 0.6) for (let y = -Math.ceil(gap); y <= Math.ceil(gap); y++) for (let x = -W; x <= W; x++) {
    const lim = gap * Math.sqrt(Math.max(0, 1 - (x / W) ** 2)); if (Math.abs(y) > lim) continue;
    const d = Math.hypot(x, y * 1.2); p.px(x, y, Math.abs(x) < 2.2 && Math.abs(y) < gap * 0.8 ? C[0] : d < 9 ? C[3] : d < 13 ? C[2] : Math.abs(y) > lim - 1.2 ? C[1] : C[4]);
  }
  // fangs: on both lids, pointing in; they meet when the lids shut
  if (u < 0.75) for (let i = -4; i <= 4; i++) { const x0 = i * 6, len = 4 + (i % 2 ? 3 : 5) * (0.4 + 0.6 * seg(u, 0.25, 0.5)), lim = gap * Math.sqrt(Math.max(0, 1 - (x0 / W) ** 2));
    for (let k = 0; k < len; k++) { const w = Math.max(0, Math.round(2 - (k / len) * 2.4)); for (let dx = -w; dx <= w; dx++) { p.px(x0 + dx, -lim - 2 + k - 2, k > len - 2 ? WHITE : C[4]); p.px(x0 + dx, lim + 2 - k + 2, k > len - 2 ? WHITE : C[4]); } } }
  // the bite
  const b = seg(u, 0.5, 1);
  if (u >= 0.5) { if (b < 0.3) for (let x = -W - 2; x <= W + 2; x++) { p.px(x, 0, WHITE); if (b < 0.15) { p.px(x, -1, C[4]); p.px(x, 1, C[4]); } }
    for (let i = 0; i < 16; i++) { const a = R.range(0, TAU), sp = R.range(14, 30), k = ease.outQuad(b), x = Math.cos(a) * sp * k, y = Math.sin(a) * sp * 0.7 * k + 16 * b * b; if (b < 0.92) { p.px(x, y, i % 3 ? C[3] : C[4]); if (i % 2 && b < 0.6) p.px(x - Math.cos(a), y - Math.sin(a), C[2]); } }
    p.glow(0, 0, 22, C[3], 0.7 * (1 - b)); }
  else p.glow(0, 0, 18, C[2], 0.4 * open);
}
