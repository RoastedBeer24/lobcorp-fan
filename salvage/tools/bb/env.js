// The facility itself, as pieces for Blockbench. A cell is 1.5 m. Walls: x along the wall, front +z, foot at y 0, the wall's
// plane at z 0 — nothing stands out more than 2.5 cm, since furniture is set 3 cm off it. Ceilings hang from y 0 down.
const PI = Math.PI, C = 1.5, F = { only: "pz", plain: true };
export const HEIGHT = { hall: 4.4, platform: 4.4, shops: 3.1, machine: 3.7, drain: 3.1, storage: 3.1, office: 3.1, corr: 2.6, car: 2.5 };
const SKIN = { hall: ["wdark", "wtilew", "steel"], platform: ["wdark", "wtilew", "yellow"], shops: ["wtilew", "paint", "wood"], machine: ["concd", "conc", "rust"], drain: ["concd", "concd", "rust"], storage: ["conc", "conc", "steel"], office: ["paint", "paint", "wood"], corr: ["wtilew", "conc", "steel"], car: ["steel", "steel", "yellow"] };
// a sheet of wall with a hole in it: four strips round [x0, x1, y0, y1]
const holed = (b, m, y0, y1, [a, c, d, e]) => { b.box(m, (a - C / 2) / 2, y0, -0.03, a + C / 2, y1 - y0, 0.06, F).box(m, (c + C / 2) / 2, y0, -0.03, C / 2 - c, y1 - y0, 0.06, F).box(m, (a + c) / 2, y0, -0.03, c - a, d - y0, 0.06, F).box(m, (a + c) / 2, e, -0.03, c - a, y1 - e, 0.06, F); };
const pit = (b, m, [a, c, d, e], z = -0.055) => { const w = c - a, h = e - d, x = (a + c) / 2; b.box(m, x, d, z - 0.01, w, h, 0.02, { only: "pz" }).box(m, a - 0.005, d, z / 2, 0.01, h, -z, { only: "px" }).box(m, c + 0.005, d, z / 2, 0.01, h, -z, { only: "nx" }).box(m, x, d - 0.01, z / 2, w, 0.01, -z, { only: "py" }).box(m, x, e, z / 2, w, 0.01, -z, { only: "ny" }); };
function wall(kind, v) {
  const h = HEIGHT[kind], [lo, hi, trim] = SKIN[kind], T = { only: "pz px nx py ny" };
  return (b, X) => {
    let low = null, high = null;
    if (v === "b") high = [-0.36, 0.36, 1.62, 2.02]; if (v === "c") low = [-0.28, 0.34, 0.42, 0.9];
    if (low) { holed(b, X[lo], 0, 1.25, low); pit(b, X.dirt, low, -0.04); for (let i = 0; i < 5; i++) b.box(X.rust, -0.2 + i * 0.11, 0.42, -0.028, 0.012, 0.48, 0.012, { only: "pz px nx" }); for (let i = 0; i < 4; i++) b.box(X[lo], -0.22 + i * 0.16, 0.42 + (i % 2) * 0.36, -0.012, 0.07 + (i % 3) * 0.02, 0.1, 0.02, { only: "pz px nx py ny" }); } else b.box(X[lo], 0, 0, -0.03, C, 1.25, 0.06, F);
    const step = [1.25, ...(h > 3.5 ? [2.6] : []), h]; for (let i = 0; i + 1 < step.length; i++) if (high && high[2] >= step[i] && high[3] <= step[i + 1]) holed(b, X[hi], step[i], step[i + 1], high); else b.box(X[hi], 0, step[i], -0.03, C, step[i + 1] - step[i], 0.06, F);
    if (high) { pit(b, X.dark, high); for (let i = 0; i < 6; i++) b.box(X.steel, 0, 1.645 + i * 0.062, -0.018, 0.7, 0.014, 0.03, { only: "pz py ny" }); for (const y of [1.6, 2.02]) b.box(X.steel, 0, y, 0.004, 0.78, 0.022, 0.012, T); for (const x of [-0.375, 0.375]) b.box(X.steel, x, 1.622, 0.004, 0.022, 0.398, 0.012, T); }
    if (v === "d") { b.box(X.steel, 0.42, 1.28, 0.009, 0.022, h - 1.36, 0.018, T).box(X.steel, 0.42, 1.55, 0.011, 0.15, 0.2, 0.022, { ...T, art: "junction" }); for (let y = 2.0; y < h - 0.2; y += 0.55) b.box(X.dark, 0.42, y, 0.0105, 0.05, 0.025, 0.021, T); }
    b.box(X.dark, 0, 0, 0.0075, C, 0.11, 0.015, T).box(X[trim], 0, 1.225, 0.008, C, 0.05, 0.016, T).box(X.dark, 0, h - 0.07, 0.009, C, 0.07, 0.018, T);
  };
}
const lintel = (kind, from) => (b, X) => { const [, hi, trim] = SKIN[kind], h = HEIGHT[kind], T = { only: "pz ny py px nx" }; b.box(X[hi], 0, from, -0.03, C, h - from, 0.06, F).box(X[trim], 0, from, 0.007, C, 0.07, 0.014, T).box(X.dark, 0, h - 0.07, 0.009, C, 0.07, 0.018, T); };
const U = { only: "py", plain: true }, N = { only: "ny", plain: true };
const floor = (m, v) => (b, X) => { b.box(X[m], 0, -0.02, 0, C, 0.02, C, { ...U, art: v === "b" ? "stain" : v === "c" ? "scuff" : null, artOn: "py" }); if (m === "wetf" && v === "c") { for (let i = 0; i < 7; i++) b.box(X.dark, -0.3 + i * 0.1, 0, 0, 0.03, 0.006, 0.5, { only: "py px nx" }); b.box(X.steel, 0, 0, 0.265, 0.7, 0.008, 0.03, { only: "py pz nz px nx" }).box(X.steel, 0, 0, -0.265, 0.7, 0.008, 0.03, { only: "py pz nz px nx" }); } };
const ceil = (m, v) => (b, X) => {
  if (v === "c") { const s = 0.36; b.box(X[m], -(C / 2 + s) / 2, 0, 0, C / 2 - s, 0.02, C, N).box(X[m], (C / 2 + s) / 2, 0, 0, C / 2 - s, 0.02, C, N).box(X[m], 0, 0, -(C / 2 + s) / 2, s * 2, 0.02, C / 2 - s, N).box(X[m], 0, 0, (C / 2 + s) / 2, s * 2, 0.02, C / 2 - s, N).box(X.dirt, 0, 0.22, 0, s * 2, 0.02, s * 2, { only: "ny" }); for (const q of [-1, 1]) b.box(X.dark, q * (s + 0.005), 0, 0, 0.01, 0.22, s * 2, { only: q < 0 ? "px" : "nx" }).box(X.dark, 0, 0, q * (s + 0.005), s * 2, 0.22, 0.01, { only: q < 0 ? "pz" : "nz" }); b.rod(X.rubber, [-0.2, 0.2, 0.1], [-0.12, -0.24, 0.02], 0.012).rod(X.rubber, [0.1, 0.2, -0.1], [0.2, -0.13, -0.05], 0.009).rod(X.rust, [-0.36, 0.13, 0.2], [0.36, 0.13, 0.2], 0.03); }
  else b.box(X[m], 0, 0, 0, C, 0.02, C, { ...N, art: v === "b" ? "stain" : null, artOn: "ny" });
  if (m !== "ceilc") for (const [w, d, x, z] of [[C, 0.03, 0, 0], [0.03, C / 2 - 0.015, 0, -C / 4 - 0.0075], [0.03, C / 2 - 0.015, 0, C / 4 + 0.0075]]) if (v !== "c") b.box(X.steel, x, -0.008, z, w, 0.008, d, { only: "ny px nx pz nz" });
};
const sign = (text) => (b, X) => { b.box(X.dark, 0, 0, 0.012, 1.34, 0.25, 0.022).box(X.cream, 0, 0.02, 0.0245, 1.3, 0.21, 0.005, { art: "text:" + text, plain: true }); };
const NAME = { hall: "승강기 홀", shops: "상점 통로", machine: "기계실", drain: "배수로", storage: "보관고", platform: "승강장", office: "관리실" };
export const GLYPHS = "0123456789ABCDEF-";
export const ENV = {};
for (const k of Object.keys(HEIGHT)) for (const v of k === "car" ? ["a"] : ["a", "b", "c", "d"]) ENV[`wall_${k}_${v}`] = wall(k, v);
for (const k of ["hall", "platform", "shops", "machine", "drain", "storage", "office"]) ENV["lintel_" + k] = lintel(k, 2.6); ENV.lintel_lift = lintel("hall", 2.5);
for (const m of ["ftile", "slab", "plate", "wetf", "carpet"]) for (const v of ["a", "b", "c"]) ENV[`floor_${m}_${v}`] = floor(m, v); for (const v of ["a", "b"]) ENV["floor_crack_" + v] = floor("crack", v);
for (const m of ["ceilp", "ceilc"]) for (const v of ["a", "b", "c"]) ENV[`ceil_${m}_${v}`] = ceil(m, v); ENV.ceil_car_a = (b, X) => b.box(X.steel, 0, 0, 0, C, 0.02, C, N);
Object.assign(ENV, {
  pipe_a(b, X) { b.lathe(X.rust, 0, -0.2, 0.13, [[-C / 2, 0.055], [-0.05, 0.055], [-0.045, 0.072], [0.045, 0.072], [0.05, 0.055], [C / 2, 0.055]], { n: 9, r: [0, 0, 90], p: [0, -0.2, 0.13], ends: false }).box(X.dark, 0.3, -0.28, 0.07, 0.04, 0.28, 0.14).box(X.yellow, -0.45, -0.262, 0.13, 0.09, 0.124, 0.124, { art: null }); },
  pipe_b(b, X) { b.lathe(X.steel, 0, -0.42, 0.1, [[-C / 2, 0.04], [C / 2, 0.04]], { n: 8, r: [0, 0, 90], p: [0, -0.42, 0.1], ends: false }).box(X.dark, -0.2, -0.48, 0.055, 0.05, 0.12, 0.11).lathe(X.rubber, 0, -0.33, 0.04, [[-C / 2, 0.014], [C / 2, 0.014]], { n: 6, r: [0, 0, 90], p: [0, -0.33, 0.04], ends: false }); },
  lamp(b, X) { b.box(X.dark, 0, -0.07, 0, 1.0, 0.07, 0.24).box(X.steel, -0.47, -0.09, 0, 0.04, 0.02, 0.2).box(X.steel, 0.47, -0.09, 0, 0.04, 0.02, 0.2).box(X.steel, 0, -0.078, 0.1, 0.9, 0.012, 0.015).box(X.steel, 0, -0.078, -0.1, 0.9, 0.012, 0.015); }, lamptube(b, X) { b.lathe(X.lamp, 0, -0.083, 0.04, [[-0.44, 0.018], [0.44, 0.018]], { n: 7, r: [0, 0, 90], p: [0, -0.083, 0.04] }).lathe(X.lamp, 0, -0.083, -0.04, [[-0.44, 0.018], [0.44, 0.018]], { n: 7, r: [0, 0, 90], p: [0, -0.083, -0.04] }); }, carlight(b, X) { b.box(X.dark, 0, -0.03, 0, 1.7, 0.03, 0.6).box(X.gW, 0, -0.036, 0, 1.56, 0.01, 0.46); },
  sign_left(b, X) { b.box(X.dark, 0, 0, 0.012, 0.95, 0.27, 0.022).box(X.gBoard, 0, 0.0225, 0.0245, 0.9, 0.225, 0.005, { art: "way:L" }); }, sign_right(b, X) { b.box(X.dark, 0, 0, 0.012, 0.95, 0.27, 0.022).box(X.gBoard, 0, 0.0225, 0.0245, 0.9, 0.225, 0.005, { art: "way:R" }); },
  liftframe(b, X) { for (const s of [-1, 1]) b.box(X.steel, s * 1.59, 0, 0.05, 0.18, 2.5, 0.1).box(X.hazard, s * 1.59, 0.9, 0.102, 0.17, 0.5, 0.004); b.box(X.steel, 0, 2.5, 0.05, 3.36, 0.2, 0.1).box(X.hazard, 0, 0, 0.3, 3, 0.006, 0.24); },
  liftdoor(b, X) { b.box(X.steel, 0, 0.01, 0, 1.496, 2.48, 0.07, { art: "door" }).box(X.hazard, 0, 1.0, 0.0, 1.44, 0.14, 0.078).box(X.dark, 0, 1.4, 0, 0.5, 0.6, 0.076).box(X.glass, 0, 1.45, 0, 0.4, 0.5, 0.08).box(X.dark, 0, 0.02, 0, 1.44, 0.18, 0.076); },
});
for (const k of Object.keys(NAME)) ENV["sign_" + k] = sign(NAME[k]);
export const ENV_RIG = {   // pieces with parts of their own
  glyphs(D, X) { for (const g of GLYPHS) D.part("g" + g, [0, 0, 0]).box(X.cream, 0, 0, 0.001, 0.085, 0.16, 0.002, { only: "pz", plain: true, art: "glyph:" + g }); },
  board(D, X) { D.part("frame", [0, 0, 0]).box(X.dark, 0, 0, 0.02, 1.8, 0.46, 0.04); for (const [n, t] of [["idle", "대기"], ["called", "도착까지      초"], ["open", "출발까지      초"]]) D.part(n, [0, 0, 0]).box(X.gBoard, 0, 0.03, 0.043, 1.7, 0.4, 0.004, { only: "pz", art: `lift:${n}:${t}` }); for (const [p, x] of [["t", 0.27], ["u", 0.42]]) for (let i = 0; i < 10; i++) D.part(p + i, [x, 0, 0]).box(X.gBoard, x, 0.07, 0.048, 0.14, 0.32, 0.002, { only: "pz", art: "digit:" + i }); },
  liftpanel(D, X) { const b = D.part("base", [0, 0, 0]); b.box(X.dark, 0, -0.2, 0.03, 0.22, 0.42, 0.06, { b: 0.01 }).box(X.steel, 0, -0.17, 0.062, 0.17, 0.36, 0.006, { art: "keyplate" }); for (const [n, m] of [["idle", "gG"], ["called", "gA"], ["open", "gW"]]) D.part(n, [0, 0, 0.06]).cyl(X[m], 0, 0.04, 0.066, 0.042, 0.024, { n: 12, r: [90, 0, 0], p: [0, 0.04, 0.066] }); },
  // water hanging from a ceiling, one cell of it: a skin, swellings, and lips for the sides where it ends
  hang(D, X) { const a = D.part("all", [0, 0, 0]); a.box(X.water, 0, -0.03, 0, C, 0.028, C, { only: "ny py", plain: true }); [[-0.42, -0.4, 0.27], [0.36, -0.3, 0.33], [-0.05, 0.12, 0.3], [-0.45, 0.42, 0.24], [0.44, 0.4, 0.27], [0.08, -0.52, 0.2]].forEach(([x, z, r], i) => D.part("b" + i, [x, -0.03, z], "all").lathe(X.water, x, -0.03, z, [[-0.13, 0.002], [-0.125, r * 0.3], [-0.1, r * 0.62], [-0.055, r * 0.9], [0, r]], { n: 12, ends: false })); for (const [n, x, z, r] of [["n", 0, -C / 2, [0, 0, 90]], ["s", 0, C / 2, [0, 0, 90]], ["w", -C / 2, 0, [90, 0, 0]], ["e", C / 2, 0, [90, 0, 0]]]) D.part("lip_" + n, [x, 0, z], "all").lathe(X.water, x, -0.012, z, [[-C / 2, 0.035], [-0.4, 0.05], [0, 0.04], [0.45, 0.052], [C / 2, 0.035]], { n: 8, r, p: [x, -0.012, z], ends: false }); },
  flood(D, X) { D.part("body", [0, 0, 0]).box(X.water, 0, -0.01, 0, C, 0.01, C, { only: "py", plain: true }); }, drop(D, X) { D.part("body", [0, 0, 0]).lathe(X.water, 0, 0, 0, [[0, 0.002], [0.015, 0.011], [0.035, 0.009], [0.1, 0.001]], { n: 6 }); },
};
const R = (x = 0, y = 0, z = 0) => ({ r: [x, y, z] }), bl = (f) => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => ["b" + i, f(i)])), sin = Math.sin; void R;
export const ENV_MOVES = { hang: {   // the ceiling is 2.6 m up: the fall ends on the floor
  still: { len: 3, loop: true, n: 12, f: (k) => ({ all: { p: [0, 0, 0] }, ...bl((i) => { const s = sin(k * 2 * PI + i * 1.7); return { s: [1 + s * 0.04, 0.8 + s * 0.2, 1 + s * 0.04] }; }) }) },
  swell: { len: 1.2, loop: true, n: 12, f: (k) => ({ all: { p: [0, -0.03, 0] }, ...bl((i) => { const s = sin(k * 2 * PI + i * 2.1); return { s: [1.18 - s * 0.05, 2.5 + s * 0.45, 1.18 - s * 0.05] }; }) }) },
  shake: { len: 0.24, loop: true, n: 8, f: (k) => ({ all: { p: [0, -0.05 + sin(k * 4 * PI) * 0.015, 0] }, ...bl((i) => { const s = sin(k * 4 * PI + i * 2.4); return { s: [1.2, 3.2 + s * 0.6, 1.2], p: [s * 0.015, 0, -s * 0.012] }; }) }) },
  fall: { len: 0.42, n: 8, f: (k) => ({ all: { p: [0, -0.05 - 2.5 * Math.min(1, k * 1.25) ** 2, 0] }, ...bl(() => ({ s: [1.2 + k * 0.3, 3.2 - 3.1 * Math.max(0, k - 0.6) / 0.4, 1.2 + k * 0.3] })) }) },
  lie: { len: 4, loop: true, n: 10, f: (k) => ({ all: { p: [0, -2.555, 0] }, ...bl((i) => ({ s: [1.5 + sin(k * 2 * PI + i) * 0.06, 0.08, 1.5 + sin(k * 2 * PI + i) * 0.06] })) }) },
  rise: { len: 6, n: 14, f: (k) => { const q = k * k * (3 - 2 * k); return { all: { p: [0, -2.555 * (1 - q), 0] }, ...bl((i) => ({ s: [1.5 - q * 0.5, Math.max(0.08, sin(k * PI) * -0 + 0.08 + q * 0.72), 1.5 - q * 0.5], p: [0, 0, 0] })) }; } },
} };
