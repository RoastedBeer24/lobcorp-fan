// Pixel textures for the block models: every material is one 16×16 tile made from a base colour and a pattern,
// with a fixed seed (the same tile in the viewer and in the exported .bbmodel files).
export const MATS = {
  // facility
  floor: { base: "#3a3d4a", kind: "tile", amt: 0.05 }, floorRoom: { base: "#2c2f3a", kind: "tile", amt: 0.05 },
  wall: { base: "#4a4e5e", kind: "panel", amt: 0.04 }, wallDark: { base: "#2e313c", kind: "panel", amt: 0.04 },
  pad: { base: "#b8ad92", kind: "quilt", amt: 0.05 }, ceiling: { base: "#22242c", kind: "panel", amt: 0.03 },
  hazard: { base: "#f0b429", kind: "hazard" }, metal: { base: "#6a6e7c", kind: "noise", amt: 0.06 }, metalDark: { base: "#33363f", kind: "noise", amt: 0.06 },
  pipe: { base: "#7a5a3a", kind: "noise", amt: 0.07 }, locker: { base: "#4a6070", kind: "panel", amt: 0.04 }, door: { base: "#5a5f70", kind: "door", amt: 0.04 },
  wood: { base: "#6a4a30", kind: "plank", amt: 0.06 }, glass: { base: "#8ad0e0", kind: "noise", amt: 0.03, alpha: 0.28 },
  screen: { base: "#143a2a", kind: "screen", emissive: 1 }, lamp: { base: "#fff0c8", kind: "noise", amt: 0.02, emissive: 1 },
  lampRed: { base: "#ff4030", kind: "noise", amt: 0.03, emissive: 1 }, regen: { base: "#5af0a0", kind: "noise", amt: 0.08, emissive: 1, alpha: 0.8 },
  // people
  skin: { base: "#f2ccb0", kind: "noise", amt: 0.025 }, skin2: { base: "#d09a74", kind: "noise", amt: 0.025 }, skin3: { base: "#7a5038", kind: "noise", amt: 0.025 },
  hairBrown: { base: "#42302c", kind: "hair", amt: 0.1 }, hairBlonde: { base: "#d9b45a", kind: "hair", amt: 0.08 }, hairPink: { base: "#d86a8c", kind: "hair", amt: 0.08 }, hairBlack: { base: "#1e1c22", kind: "hair", amt: 0.12 },
  suit: { base: "#2e2e3a", kind: "cloth", amt: 0.05 }, pants: { base: "#24242e", kind: "cloth", amt: 0.04 }, shirt: { base: "#eeeef2", kind: "noise", amt: 0.02 },
  tie: { base: "#c42c34", kind: "noise", amt: 0.04 }, shoe: { base: "#16161c", kind: "noise", amt: 0.04 }, eye: { base: "#1e1c28", kind: "noise", amt: 0 }, blush: { base: "#e07a7a", kind: "noise", amt: 0 },
  // E.G.O 참회 (fan design): navy coat with dark red wraps, thorn crown
  penCoat: { base: "#2a3460", kind: "cloth", amt: 0.05 }, penWrap: { base: "#7c2a28", kind: "wrap", amt: 0.07 }, penPants: { base: "#242a52", kind: "cloth", amt: 0.04 },
  thorn: { base: "#541c18", kind: "noise", amt: 0.1 }, bone: { base: "#e8e0cc", kind: "noise", amt: 0.04 }, grip: { base: "#3a2a22", kind: "wrap", amt: 0.08 },
  baton: { base: "#8a90a0", kind: "noise", amt: 0.05 }, batonGrip: { base: "#22222a", kind: "wrap", amt: 0.06 },
  // abnormality: 버려진 살인마 (fan design)
  jacket: { base: "#c8b890", kind: "cloth", amt: 0.06 }, strap: { base: "#3a2e28", kind: "noise", amt: 0.08 }, iron: { base: "#5a5c66", kind: "iron", amt: 0.1 },
  ironDark: { base: "#2e2f36", kind: "noise", amt: 0.1 }, rust: { base: "#7a4a30", kind: "noise", amt: 0.12 }, flesh: { base: "#b89a80", kind: "noise", amt: 0.05 },
};
export const MAT_NAMES = Object.keys(MATS);

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** RGBA bytes (16×16, row 0 at the top) of a material's tile */
export function tile(name) {
  const M = MATS[name], [r, g, b] = hex(M.base), R = mulberry([...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)), out = new Uint8Array(16 * 16 * 4);
  const a = M.alpha != null ? Math.round(M.alpha * 255) : 255, amt = M.amt ?? 0.05;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let k = 1 + (R() - 0.5) * 2 * amt;
    const K = M.kind;
    if (K === "tile") { if (x === 15 || y === 15) k *= 0.72; else if (x === 0 || y === 0) k *= 1.1; }
    else if (K === "panel") { if (y === 15 || x === 15) k *= 0.78; if (y === 0) k *= 1.12; if ((x === 2 || x === 12) && (y === 2 || y === 12)) k *= 0.7; }
    else if (K === "quilt") { if (x % 8 === 7 || y % 8 === 7) k *= 0.8; if (x % 8 === 3 && y % 8 === 3) k *= 0.72; if (x % 8 === 0 || y % 8 === 0) k *= 1.06; }
    else if (K === "door") { if (x === 0 || x === 15) k *= 0.7; if (y % 5 === 4) k *= 0.82; if (x === 7 || x === 8) k *= 0.6; }
    else if (K === "plank") { if (y % 4 === 3) k *= 0.75; if ((x + (y >> 2) * 5) % 9 === 0) k *= 0.85; }
    else if (K === "cloth") { if ((x + y) % 4 === 0) k *= 0.95; }
    else if (K === "wrap") { if ((x + y * 2) % 5 === 0) k *= 0.72; }
    else if (K === "hair") { if (x % 3 === 0) k *= 0.88; if (y < 3 && x % 4 === 1) k *= 1.25; }
    else if (K === "iron") { if ((x === 2 || x === 13) && (y === 2 || y === 13)) k *= 1.4; if (x === y || x === y + 1) k *= R() < 0.5 ? 0.7 : 1; if (R() < 0.06) k *= 0.6; }
    let c = [r * k, g * k, b * k];
    if (K === "hazard") c = (x + y) % 8 < 4 ? [r * k, g * k, b * k] : [26 * k, 24 * k, 30 * k];
    if (K === "screen") c = y % 3 === 0 && R() < 0.75 && x > 1 && x < 14 ? [80, 230, 140] : [r, g, b];
    const i = (y * 16 + x) * 4; out[i] = cl(c[0]); out[i + 1] = cl(c[1]); out[i + 2] = cl(c[2]); out[i + 3] = a;
  }
  return out;
}
