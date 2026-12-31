import { fit, seg, ease, TAU, Rng } from "../../core/index.js";
export const meta = { name: "Salvage water fall", desc: "A ceiling of water letting go: a sheet comes down, bursts into a crown and drifts off as mist.", tags: ["salvage", "one-shot"], size: [112, 112], origin: [56, 96], duration: 1.1, loop: false, fps: 30, bg: "dark", options: { palette: ["#16303a","#2f6070","#64a0ae","#b4dce2","#f2feff"], seed: 21 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 5), u = seg(t, 0, meta.duration), R = new Rng(o.seed), D = meta.duration;
  if (u < 0.2) { const k = u / 0.2; for (let x = -34; x <= 34; x++) { const n = Math.sin(x * 0.5) * 5 + Math.sin(x * 1.3) * 3, y1 = -90 + k * 100 + n, y0 = y1 - 46; for (let y = Math.max(-92, y0); y < Math.min(4, y1); y++) p.px(x, y, (x * 7 + Math.floor(y / 3)) % 5 === 0 ? C[3] : y > y1 - 5 ? C[4] : x % 3 ? C[1] : C[2]); } }
  const s = Math.max(0, t - 0.17); if (s > 0) { const e = ease.outQuart(seg(s, 0, 0.5)), f = seg(s, 0.45, 0.93);
    for (let i = 0; i < 10; i++) { const x = R.range(-34, 34) * (0.6 + e * 0.6), y = -R.range(2, 30) * e; p.disc(x, y, 5 + e * 9, i % 2 ? C[2] : C[1], 0.36 * (1 - seg(s, 0.1, 0.9))); }
    for (let i = 0; i < 26; i++) { const a = (i / 25) * Math.PI, v = R.range(60, 100), x0 = -Math.cos(a) * 30, vx = -Math.cos(a) * v * 0.62, vy = -Math.sin(a) * v - 30, L = R.range(3, 8); for (let q = 0; q < L; q++) { const z = Math.max(0, s - q * 0.012), x = x0 + vx * z, y = vy * z + 190 * z * z; if (y < 5 && z > 0) { p.px(x, y, q < 2 ? C[4] : C[3]); p.px(x + 1, y, q < 3 ? C[3] : C[2]); } } }
    for (let i = 0; i < 60; i++) { const x0 = R.range(-36, 36), vx = x0 * R.range(0.6, 2), vy = -R.range(30, 130), x = x0 + vx * s, y = vy * s + 180 * s * s; if (y < 6) p.px(x, y, C[2 + (i % 3)]); }
    for (let a = 0; a < TAU; a += 0.045) { const r = 30 + e * 24; if (Math.sin(a * 13 + 2) > f * 2 - 0.9) p.px(Math.cos(a) * r, 5 + Math.sin(a) * r * 0.17, e < 0.7 ? C[4] : C[3]); } }
}
