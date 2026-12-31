// PixelFX effects in the world: a sheet played on a picture that turns to the viewer (or lies on the floor). Sources are in
// assets/fx/sv-*.js; `node tools/fx.mjs` renders them.
import * as THREE from "three";
import DEF from "./fx.json";
export const FXDEF = DEF;
const base = {}, tex = (n) => (base[n] ||= Object.assign(new THREE.TextureLoader().load(`./assets/fx/${n}.png`), { magFilter: THREE.NearestFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace }));
export const FX_NAMES = Object.keys(DEF); FX_NAMES.forEach(tex);
export class Fx {
  constructor(scene) { this.s = scene; this.L = []; }
  // o: { px: metres per pixel, flat, glow: seen in the dark, light: how lit it is 0…1, delay, tint }
  play(n, x, y, z, { px = 0.02, flat = false, glow = false, light = 1, delay = 0, on = null, flip = false } = {}) {
    const D = DEF[n], t = tex(n).clone(); t.needsUpdate = true; t.repeat.set((flip ? -D.w : D.w) / D.W, D.h / D.H); const P = { map: t, transparent: true, depthWrite: false, fog: !glow }, m = flat ? new THREE.Mesh((Fx.pl ||= new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial(P)) : new THREE.Sprite(new THREE.SpriteMaterial(P)); if (flat) m.rotation.x = -Math.PI / 2; else m.center.set(flip ? 1 - D.ox / D.w : D.ox / D.w, 1 - D.oy / D.h);
    m.material.color.setScalar(glow ? 1.5 : light); m.position.set(x, y, z); m.scale.set(D.w * px, D.h * px, 1); m.renderOrder = 3; m.visible = false; (on || this.s).add(m); this.L.push({ m, t: -delay, D, tex: t, flip, on: on || this.s }); return m;
  }
  step(dt) { for (const e of [...this.L]) { e.t += dt; if (e.t < 0) continue; const i = Math.floor((e.t * 1000) / e.D.ms); if (i >= e.D.f.length) { e.on.remove(e.m); e.tex.dispose(); e.m.material.dispose(); this.L.splice(this.L.indexOf(e), 1); continue; } const [x, y] = e.D.f[i]; e.tex.offset.set((x + (e.flip ? e.D.w : 0)) / e.D.W, 1 - (y + e.D.h) / e.D.H); e.m.visible = true; } }
}
