// Third-person contact sheet: each move on the weapon that uses it, through its phases, seen three-quarter from the front.
//   npx vite preview --port 4198 &   then   node tools/tp-moves-check.mjs [out.png]
import { createRequire } from "module"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await b.newPage(); await page.goto(process.env.URL || "http://localhost:4198/?view=3d");
await page.waitForFunction(() => window.__game?.scene?.keys?.facility?.ui && window.__view3d);
const url = await page.evaluate(() => {
  const { THREE, employeeModel, poseEmployee } = window.__view3d; window.__game.scene.keys.facility.view3d.active = false;
  const S = 200, r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.setClearColor(0x30323c, 1); r.setSize(S, S, false);
  const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-1, 2, 3); scene.add(dl);
  const cam = new THREE.OrthographicCamera(-26, 26, 44, -8, 0.1, 500); cam.position.set(0, 0, 200); cam.lookAt(0, 0, 0);
  const rows = [["baton", "diagR"], ["penitence", "sweepL"], ["redeyes", "sweepR"], ["redeyes", "spin"], ["regret", "slam"], ["daredevil", "rise"], ["daredevil", "thrust"], ["wingbeat", "flick"], ["soda", "shot"]];
  const ph = [-9, 0.12, 0.3, 0.42, 0.55, 0.7, 0.9];
  const out = document.createElement("canvas"); out.width = S * (ph.length + 1); out.height = S * rows.length; const g = out.getContext("2d"); g.font = "12px sans-serif";
  rows.forEach(([weapon, anim], ri) => { const o = employeeModel({ look: {}, suit: "standard", weapon, gifts: {} }), h = new THREE.Group(); h.add(o); scene.add(h);
    ph.forEach((sw, ci) => { poseEmployee(o, 0.3, { swing: sw, anim }); h.rotation.y = 0.7; r.render(scene, cam); g.drawImage(r.domElement, ci * S, ri * S); });
    poseEmployee(o, 0.3, { swing: -9, anim }); h.rotation.y = -1.5708; r.render(scene, cam); g.drawImage(r.domElement, ph.length * S, ri * S);
    g.fillStyle = "#ff0"; g.fillText(weapon + " " + anim, 4, ri * S + 12); scene.remove(h); });
  return out.toDataURL("image/png");
});
fs.writeFileSync(process.argv[2] || "tp-moves.png", Buffer.from(url.split(",")[1], "base64")); await b.close();
