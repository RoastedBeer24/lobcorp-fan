// Pixel textures for the 3D view: 32×32 tiles painted by code (seeded, so they never change between runs).
// A material = base colour + a pattern; patterns add panel seams, bevels, rivets, grime streaks and scratches so
// surfaces read as worn industrial plating rather than flat colour. Department palettes recolour the same patterns.
import * as THREE from "three";

const N = 32;
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

// pattern(x, y, R, ctx) → brightness factor, or { k, c: [r,g,b] } to replace the colour
const PAT = {
  flat: () => 1,
  // wall plating: two panels per tile, bevelled, riveted, stained from the top
  plate(x, y, R, c) {
    let k = 1; const px = x % 16, py = y;
    if (px === 0) k *= 0.62; else if (px === 1) k *= 1.16; else if (px === 15) k *= 0.8;
    if (py === 0 || py === 31) k *= 0.66; if (py === 1) k *= 1.12;
    if ((px === 3 || px === 12) && (py === 3 || py === 28)) k *= 1.45;
    if ((px === 4 || px === 13) && (py === 4 || py === 29)) k *= 0.6;
    k *= 1 - 0.16 * c.streak[x] * Math.min(1, y / 20);          // grime running down
    if (c.scratch.some(([sx, sy, l]) => y === sy && x >= sx && x < sx + l)) k *= 1.2;
    return k;
  },
  // lower wall band: heavier plates and a kick rail
  base(x, y, R, c) { let k = PAT.plate(x, y, R, c) * 0.82; if (y > 24) k *= 0.8; if (y === 24) k *= 1.3; return k; },
  // floor: big plates with seams, wear in the middle of each plate
  floor(x, y, R, c) {
    let k = 1; if (x === 0 || y === 0) k *= 0.58; else if (x === 1 || y === 1) k *= 1.12;
    if ((x === 3 || x === 28) && (y === 3 || y === 28)) k *= 0.6;
    k *= 1 - 0.1 * c.blot(x, y);
    if (c.scratch.some(([sx, sy, l]) => y === sy && x >= sx && x < sx + l)) k *= 0.75;
    return k;
  },
  // grooved deck (corridors): long boards running one way
  deck(x, y, R, c) { let k = 1; const p = y % 8; if (p === 0) k *= 0.55; else if (p === 1) k *= 1.15; if (x === 0) k *= 0.8; return k * (1 - 0.12 * c.blot(x, y)); },
  ceiling(x, y) { let k = 0.9; if (x % 16 === 0 || y % 16 === 0) k *= 0.6; if (x % 16 === 8 && y % 16 === 8) k *= 1.3; return k; },
  pad(x, y) { let k = 1; const px = x % 16, py = y % 16; if (px === 0 || py === 0) k *= 0.7; else if (px === 1 || py === 1) k *= 1.1; if (px === 8 && py === 8) k *= 0.6; const d = Math.hypot(px - 8, py - 8); return k * (1.06 - d * 0.012); },
  brick(x, y, R) { const row = Math.floor(y / 8), px = (x + (row % 2) * 8) % 16; let k = 1; if (y % 8 === 0 || px === 0) k *= 0.55; else if (y % 8 === 1) k *= 1.12; if (R() < 0.05) k *= 0.8; return k; },
  hazard(x, y) { return (x + y) % 16 < 8 ? 1 : { k: 1, c: [28, 26, 32] }; },
  grille(x, y) { return x % 4 === 0 || y % 4 === 0 ? { k: 1, c: [40, 40, 48] } : 1; },                 // ceiling light: bright cells behind a grid
  screen(x, y, R) { if (x < 2 || y < 2 || x > 29 || y > 29) return 0.35; if (y % 2) return 0.7; return (x * 7 + y * 13) % 11 < 4 && y % 6 !== 0 ? 1.5 : 0.9; },
  door(x, y, R, c) { let k = 1; if (x < 2 || x > 29) k *= 0.6; if (y % 16 === 0) k *= 0.6; else if (y % 16 === 1) k *= 1.15; if ((x === 4 || x === 27) && y % 8 === 4) k *= 1.4; return k * (1 - 0.12 * c.streak[x] * (y / 32)); },
  pipe(x, y) { const p = y % 8; let k = [0.7, 1.25, 1.1, 1, 0.92, 0.82, 0.7, 0.55][p]; if (x % 16 === 0) k *= 0.6; else if (x % 16 === 1) k *= 1.15; return k; },
  cloth(x, y) { return (x + y) % 4 === 0 ? 0.93 : (x - y + 64) % 7 === 0 ? 1.05 : 1; },
  wrap(x, y) { return (x + y * 2) % 6 === 0 ? 0.7 : 1; },
  hair(x, y) { let k = x % 3 === 0 ? 0.86 : 1; if (y < 5 && x % 4 === 1) k *= 1.25; return k; },
  iron(x, y, R, c) { let k = 1 - 0.2 * c.blot(x, y); if ((x === 4 || x === 27) && (y === 4 || y === 27)) k *= 1.5; if (R() < 0.05) k *= 0.6; return k; },
  wood(x, y) { let k = 1; if (y % 8 === 0) k *= 0.65; if ((x + Math.floor(y / 8) * 11) % 16 === 0) k *= 0.8; return k * (0.95 + 0.1 * Math.sin(x * 0.9 + y * 0.2)); },
};

const cache = new Map();
/** a shared material: tex("wall0", { base, pat, amt, emissive, alpha }) — later calls with the same key reuse it */
export function mat(key, def) {
  if (cache.has(key)) return cache.get(key);
  const d = def || { base: "#ff00ff", pat: "flat" }, [r, g, b] = hex(d.base), R = rng(hash(key)), amt = d.amt ?? 0.05, a = d.alpha != null ? Math.round(d.alpha * 255) : 255;
  const ctx = { streak: Array.from({ length: N }, () => (R() < 0.3 ? R() : 0)), scratch: Array.from({ length: 3 }, () => [Math.floor(R() * 24), Math.floor(R() * 30) + 1, 3 + Math.floor(R() * 6)]),
    blots: Array.from({ length: 4 }, () => [R() * N, R() * N, 4 + R() * 7]), blot(x, y) { let v = 0; for (const [bx, by, br] of this.blots) v = Math.max(v, 1 - Math.hypot(x - bx, y - by) / br); return Math.max(0, v); } };
  const px = new Uint8Array(N * N * 4), P = PAT[d.pat || "flat"];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = P(x, y, R, ctx), c = [r, g, b];
    if (typeof v === "object") { c = v.c; v = v.k; }
    v *= 1 + (R() - 0.5) * 2 * amt;
    const i = ((N - 1 - y) * N + x) * 4;   // row 0 of the pattern is the top of the tile
    px[i] = Math.min(255, c[0] * v); px[i + 1] = Math.min(255, c[1] * v); px[i + 2] = Math.min(255, c[2] * v); px[i + 3] = a;
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const o = { map: t, transparent: d.alpha != null, depthWrite: d.alpha == null };
  const m = d.emissive ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial(o);
  m.userData = { emissive: !!d.emissive, alpha: d.alpha != null, key };
  cache.set(key, m);
  return m;
}
/** a plain colour material by hex (looks: hair, skin, suit colours chosen by players) */
export const colorMat = (hexColor, pat = "flat", amt = 0.04) => mat(`c:${pat}:${hexColor}`, { base: hexColor, pat, amt });

// department moods (own palettes; the unit interiors are the same cold steel everywhere)
export const DEPT_PAL = [
  { wall: "#6b6447", base: "#4a4634", floor: "#4a4638", trim: "#3a3528", pipe: "#8a5a3a", light: "#ffe9b8", lightHex: 0xffe2a8, screen: "#1d5a36", amb: 0x9a9478, fog: 0x0c0b08 },   // 지휘팀: brass and olive, amber light
  { wall: "#4d4470", base: "#352f52", floor: "#39344e", trim: "#2a2542", pipe: "#7a5a9a", light: "#d8ccff", lightHex: 0xc8b8ff, screen: "#1d4a66", amb: 0x8880a8, fog: 0x0a0910 },   // 정보팀: violet, cool light
  { wall: "#44665c", base: "#2f4a44", floor: "#35463f", trim: "#24382f", pipe: "#5a8a7a", light: "#d8ffe8", lightHex: 0xb8ffd8, screen: "#1d5a36", amb: 0x7a9a8c, fog: 0x080c0a },   // 안전팀: teal steel, pale green light
  { wall: "#7a5a3c", base: "#573f2a", floor: "#4f4030", trim: "#3d2c1e", pipe: "#a8643a", light: "#ffd8a0", lightHex: 0xffc888, screen: "#5a4a1d", amb: 0xa08868, fog: 0x0d0906 },   // 교육팀: baked orange, warm light
];
export function deptMats(f) {
  const P = DEPT_PAL[f % DEPT_PAL.length];
  return {
    wall: mat(`wall${f}`, { base: P.wall, pat: f === 3 ? "brick" : "plate", amt: 0.05 }), base: mat(`base${f}`, { base: P.base, pat: "base", amt: 0.05 }),
    trim: mat(`trim${f}`, { base: P.trim, pat: "plate", amt: 0.04 }), floor: mat(`floor${f}`, { base: P.floor, pat: "floor", amt: 0.05 }), deck: mat(`deck${f}`, { base: P.floor, pat: "deck", amt: 0.05 }),
    pipe: mat(`pipe${f}`, { base: P.pipe, pat: "pipe", amt: 0.04 }), lamp: mat(`lamp${f}`, { base: P.light, pat: "grille", emissive: true, amt: 0.02 }),
    screen: mat(`screen${f}`, { base: P.screen, pat: "screen", emissive: true, amt: 0.03 }),
  };
}
export const COMMON = () => ({
  ceiling: mat("ceiling", { base: "#24252c", pat: "ceiling" }), steel: mat("steel", { base: "#5a5e6c", pat: "plate" }), steelDark: mat("steelDark", { base: "#30323c", pat: "plate" }),
  unitWall: mat("unitWall", { base: "#4c5260", pat: "pad" }), unitFloor: mat("unitFloor", { base: "#2c2f3a", pat: "floor" }), hazard: mat("hazard", { base: "#f0b429", pat: "hazard", amt: 0.03 }),
  door: mat("door", { base: "#6a7080", pat: "door" }), red: mat("red", { base: "#8a2a24", pat: "plate" }), lampRed: mat("lampRed", { base: "#ff4030", emissive: true, amt: 0.02 }),
  lampGreen: mat("lampGreen", { base: "#58f090", emissive: true, amt: 0.04 }), lampCold: mat("lampCold", { base: "#e0ecff", pat: "grille", emissive: true, amt: 0.02 }), glassGreen: mat("glassGreen", { base: "#58f0a0", emissive: true, alpha: 0.75, amt: 0.08 }),
  wood: mat("wood", { base: "#6a4a30", pat: "wood" }), dark: mat("dark", { base: "#17171d", amt: 0.03 }), locker: mat("locker", { base: "#4a6070", pat: "door" }),
});
