// Surfaces drawn in code. Each is a small tiling picture (64 texels per metre) that also serves as its own relief, so the
// torch picks out joints and scratches. Static surfaces take the light of the lamps from their vertices (bakeS steady,
// bakeF flickering); moving things take it from a uniform sampled where they stand.
import * as THREE from "three";
export const FLICKER = { value: 1 }, GLOW = { value: 1 };
const S = 128, cache = new Map();
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const PAT = {
  plain: () => {},
  noise: () => {},
  tile(c) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,255,255"},${rnd() * 0.07})`; c.fillRect(i * 32, j * 32, 32, 32); if (rnd() < 0.12) { c.fillStyle = "rgba(0,0,0,.28)"; c.fillRect(i * 32 + 4, j * 32 + 6, 20, 1); c.fillRect(i * 32 + 14, j * 32 + 6, 1, 16); } } c.fillStyle = "rgba(0,0,0,.5)"; for (let i = 0; i < 4; i++) { c.fillRect(i * 32, 0, 1, S); c.fillRect(0, i * 32, S, 1); } },
  wall(c) { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = `rgba(0,0,0,${rnd() * 0.09})`; c.fillRect(i * 16, j * 16, 16, 16); } c.fillStyle = "rgba(0,0,0,.42)"; for (let i = 0; i < 8; i++) { c.fillRect(i * 16, 0, 1, S); c.fillRect(0, i * 16, S, 1); } stains(c, 8); },
  conc(c) { stains(c, 14); c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(0, 0, S, 1); c.fillRect(0, 0, 1, S); for (const [x, y] of [[16, 16], [112, 16], [16, 112], [112, 112]]) c.fillRect(x - 1, y - 1, 3, 3); },
  slab(c) { stains(c, 10); c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, 0, S, 2); c.fillRect(0, 0, 2, S); c.fillRect(0, 64, S, 1); },
  panel(c) { c.fillStyle = "rgba(0,0,0,.5)"; for (const i of [0, 64]) { c.fillRect(i, 0, 1, S); c.fillRect(0, i, S, 1); } for (let i = 0; i < 90; i++) { c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(rnd() * S, rnd() * S, 1, 1); } },
  metal(c) { for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},.05)`; c.fillRect(0, rnd() * S, S, 1); } for (let i = 0; i < 9; i++) { c.fillStyle = "rgba(255,255,255,.13)"; c.fillRect(rnd() * S, rnd() * S, 4 + rnd() * 16, 1); } },
  rust(c) { PAT.metal(c); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${110 + rnd() * 50},${50 + rnd() * 24},20,${0.2 + rnd() * 0.35})`; const x = rnd() * S, y = rnd() * S; for (let k = 0; k < 12; k++) c.fillRect(x + rnd() * 12, y + rnd() * 12, 2, 2 + rnd() * 5); } },
  plate(c) { c.fillStyle = "rgba(255,255,255,.12)"; for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { if (((x + y) / 8) & 1) c.fillRect(x + 1, y + 3, 6, 1); else c.fillRect(x + 3, y + 1, 1, 6); } },
  cloth(c) { for (let y = 0; y < S; y += 2) for (let x = (y / 2) % 2; x < S; x += 2) { c.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.09})`; c.fillRect(x, y, 1, 1); } },
  wood(c) { for (let y = 0; y < S; y++) { c.fillStyle = `rgba(0,0,0,${rnd() * 0.16})`; c.fillRect(0, y, S, 1); } c.fillStyle = "rgba(0,0,0,.45)"; for (let y = 0; y < S; y += 21) c.fillRect(0, y, S, 1); },
  stripe(c) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (((x + y) >> 3) & 1) { c.fillStyle = "#17171a"; c.fillRect(x, y, 1, 1); } },
  crack(c) { c.strokeStyle = "rgba(0,0,0,.6)"; for (let i = 0; i < 7; i++) { let x = rnd() * S, y = rnd() * S; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) c.lineTo((x += (rnd() - 0.5) * 34), (y += (rnd() - 0.5) * 34)); c.stroke(); } },
};
function stains(c, n) { for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 20, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rnd() < 0.6 ? "0,0,0" : "80,60,30"},${0.1 + rnd() * 0.14})`); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, S, S); } }
export function picture(color, pat = "noise", amt = 0.1) {
  const cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d", { willReadFrequently: true }); c.fillStyle = color; c.fillRect(0, 0, S, S);
  const d = c.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) { const k = 1 + (rnd() - 0.5) * 2 * amt; d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] *= k; } c.putImageData(d, 0, 0); PAT[pat](c); return cv;
}
function tex(cv, srgb = true) { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function hook(m, amb) {   // the lamps' light, as indirect light
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFl = FLICKER; if (amb) sh.uniforms.uAmb = amb;
    if (!amb) { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 bakeS; attribute vec3 bakeF; varying vec3 vBake; uniform float uFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = bakeS + bakeF * uFl;"); }
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${amb ? "uniform vec3 uAmb;" : "varying vec3 vBake;"}`).replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\nirradiance += ${amb ? "uAmb" : "vBake"};`);
  }; m.customProgramCacheKey = () => (amb ? "amb" : "bake"); return m;
}
/** a surface by name; o: { color, pat, amt, rough, metal, relief, glow, alpha } */
export function mat(name, o) {
  if (cache.has(name)) return cache.get(name); if (!o) throw new Error("no material " + name); let m;
  if (o.glow) { m = new THREE.MeshBasicMaterial({ color: o.color }); m.color.multiplyScalar(o.glow); m.userData.glow = true; }
  else { const cv = picture(o.color, o.pat, o.amt), t = tex(cv); m = new THREE.MeshStandardMaterial({ map: t, bumpMap: o.relief === 0 ? null : t, bumpScale: o.relief ?? 1.2, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, vertexColors: true, transparent: !!o.alpha, opacity: o.alpha || 1 }); hook(m, null); }
  m.name = name; cache.set(name, m); return m;
}
/** a surface whose picture comes from a Blockbench file */
export function surface(t, o) { return hook(new THREE.MeshStandardMaterial({ map: t, bumpMap: o.relief ? t : null, bumpScale: o.relief || 1, roughness: o.rough, metalness: o.metal || 0, vertexColors: true }), null); }
export function glowing(t) { const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(1.35); m.userData.glow = true; return m; }
/** the same surfaces for something that moves: one ambient value for the whole of it */
export function moving() { const amb = { value: new THREE.Color(0, 0, 0) }, own = new Map(); const f = (m) => { if (m.userData.glow) return m; if (!own.has(m)) { const c = m.clone(); hook(c, amb); own.set(m, c); } return own.get(m); }; f.amb = amb.value; f.own = own; return f; }
export function label(text, { w = 256, h = 64, fg = "#cfe8d8", bg = null, font = 34, weight = 700 } = {}) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } x.fillStyle = fg; x.font = `${weight} ${font}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, h / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export const M = () => ({
  tile: mat("tile", { color: "#8b9089", pat: "tile", rough: 0.42, relief: 0.8 }), slab: mat("slab", { color: "#6f706c", pat: "slab", rough: 0.62 }), plate: mat("plate", { color: "#565b60", pat: "plate", rough: 0.45, metal: 0.35 }), wetf: mat("wetf", { color: "#4e5650", pat: "slab", rough: 0.24, relief: 0.6 }), carpet: mat("carpet", { color: "#666c74", pat: "cloth", rough: 0.95 }), crack: mat("crack", { color: "#7d7868", pat: "crack", rough: 0.7, relief: 2 }),
  wtile: mat("wtile", { color: "#a9b3aa", pat: "wall", rough: 0.4, relief: 0.8 }), wdark: mat("wdark", { color: "#4f6a68", pat: "wall", rough: 0.4, relief: 0.8 }), conc: mat("conc", { color: "#807d76", pat: "conc" }), concd: mat("concd", { color: "#5e605c", pat: "conc" }), paint: mat("paint", { color: "#9a9a8c", pat: "panel", amt: 0.05 }), ceil: mat("ceil", { color: "#5a5c5a", pat: "panel" }), 
  steel: mat("steel", { color: "#868c92", pat: "metal", rough: 0.4, metal: 0.6 }), dark: mat("dark", { color: "#26282c", pat: "metal", rough: 0.55, metal: 0.3 }), rust: mat("rust", { color: "#6e625a", pat: "rust", rough: 0.75, metal: 0.25 }), green: mat("green", { color: "#4b6a58", pat: "rust", rough: 0.6, metal: 0.2 }), yellow: mat("yellow", { color: "#c79a2c", pat: "metal", rough: 0.55 }), red: mat("red", { color: "#9a3b30", pat: "metal", rough: 0.5 }), blue: mat("blue", { color: "#3b5f86", pat: "metal", rough: 0.5 }), hazard: mat("hazard", { color: "#d0a52e", pat: "stripe", rough: 0.6, relief: 0 }), wood: mat("wood", { color: "#7c5f42", pat: "wood", rough: 0.8 }), card: mat("card", { color: "#8d7350", pat: "cloth", rough: 0.95 }), rubber: mat("rubber", { color: "#1c1d20", pat: "noise", rough: 0.9 }), dirt: mat("dirt", { color: "#3b2f25", pat: "noise", amt: 0.3, rough: 1 }), stalk: mat("stalk", { color: "#5b5136", pat: "noise", rough: 1 }), cream: mat("cream", { color: "#b0a994", pat: "metal", amt: 0.05, rough: 0.6 }), copper: mat("copper", { color: "#b4683a", pat: "metal", rough: 0.35, metal: 0.6 }), glass: mat("glass", { color: "#20303a", pat: "plain", amt: 0.03, rough: 0.12, relief: 0 }), bone: mat("bone", { color: "#d8cfb4", pat: "noise", amt: 0.06, rough: 0.45 }), plaster: mat("plaster", { color: "#a3988a", pat: "crack", amt: 0.05, rough: 0.6, relief: 0.6 }), tapeb: mat("tapeb", { color: "#2b1d18", pat: "metal", rough: 0.22, relief: 0.5 }),
  gG: mat("gG", { color: "#3fe08a", glow: 1.1 }), gR: mat("gR", { color: "#ff4030", glow: 1.3 }), gA: mat("gA", { color: "#ffb24a", glow: 1.2 }), gW: mat("gW", { color: "#e8f2ff", glow: 1.8 }), gB: mat("gB", { color: "#5ac8ff", glow: 1.1 }),
});
