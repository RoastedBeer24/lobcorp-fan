// How a surface takes light. Still things take the light of the lamps from their vertices (bakeS steady, bakeF flickering);
// things that move take it from a value sampled where they stand. The pictures themselves come from the Blockbench files.
import * as THREE from "three";
export const FLICKER = { value: 1 };
function hook(m, amb) {   // the lamps' light, as indirect light
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFl = FLICKER; if (amb) sh.uniforms.uAmb = amb;
    if (!amb) { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 bakeS; attribute vec3 bakeF; varying vec3 vBake; uniform float uFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = bakeS + bakeF * uFl;"); }
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${amb ? "uniform vec3 uAmb;" : "varying vec3 vBake;"}`).replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\nirradiance += ${amb ? "uAmb" : "vBake"};`);
  }; m.customProgramCacheKey = () => (amb ? "amb" : "bake"); return m;
}
export function surface(t, o) { return hook(new THREE.MeshStandardMaterial({ map: t, bumpMap: o.relief ? t : null, bumpScale: o.relief || 1, roughness: o.rough, metalness: o.metal || 0, vertexColors: true, transparent: !!o.alpha, opacity: o.alpha || 1, side: o.alpha ? THREE.DoubleSide : THREE.FrontSide, depthWrite: !o.alpha }), null); }
export function glowing(t) { const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(1.35); m.userData.glow = true; return m; }
/** the same surfaces for something that moves: one value of light for the whole of it */
export function moving() { const amb = { value: new THREE.Color(0, 0, 0) }, own = new Map(); const f = (m) => { if (m.userData.glow) return m; if (!own.has(m)) { const c = m.clone(); hook(c, amb); own.set(m, c); } return own.get(m); }; f.amb = amb.value; return f; }
