// Contact sheet of every suit with its weapon and all gifts, in the poses where parts can run into each other
// (standing, walking, the gather and the strike of an overhead and a sweep, aiming), from the front, side, and back.
//   npm run build && npx vite preview --port 4199 &   then   node tools/model-check.mjs [out.png]
import { createRequire } from "module"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await b.newPage(); await page.goto(process.env.URL || "http://localhost:4199/?view=3d");
await page.waitForFunction(() => window.__game?.scene?.keys?.facility?.ui && window.__view3d);
const url = await page.evaluate(() => {
  const { THREE, employeeModel, poseEmployee } = window.__view3d; window.__game.scene.keys.facility.view3d.active = false;
  const S = 200, r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.setClearColor(0x30323c, 1); r.setSize(S, S, false);
  const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-1, 2, 3); scene.add(dl);
  const cam = new THREE.OrthographicCamera(-20, 20, 37, -3, 0.1, 500); cam.position.set(0, 0, 200); cam.lookAt(0, 0, 0);
  const gifts = { head: "penitence", eye: "redeyes", mouth: "soda", hand: "wingbeat", brooch: "noise", belt: "regret" };
  const rows = [["penitence", "penitence"], ["redeyes", "redeyes"], ["regret", "regret"], ["wingbeat", "wingbeat"], ["soda", "soda"], ["noise", "baton"], ["daredevil", "daredevil"], ["standard", "baton"], ["clerk", "pistol"]];
  const cols = [[{}, 0], [{}, 0.8], [{}, 1.5708], [{}, 3.1416], [{ walk: 1, t: 0.17 }, 1.5708], [{ walk: 1, t: 0.52 }, 0.6], [{ swing: 0.29, anim: "slam" }, 1.2], [{ swing: 0.5, anim: "slam" }, 1.2], [{ swing: 0.29, anim: "sweepR" }, 0.4], [{ swing: 0.52, anim: "sweepR" }, 0.4], [{ swing: 0.5, anim: "thrust" }, 1.5708], [{ aim: 1 }, 1.2], [{ work: true }, 0.8], [{ panic: true }, 0.3]];
  const out = document.createElement("canvas"); out.width = S * cols.length; out.height = S * rows.length; const g = out.getContext("2d");
  rows.forEach(([suit, weapon], ri) => { const m = { look: { hair: ri % 2 ? "long" : "short" }, suit, weapon, gifts, clerk: suit === "clerk" }, o = employeeModel(m), h = new THREE.Group(); h.add(o); scene.add(h);
    cols.forEach(([p, yaw], ci) => { poseEmployee(o, p.t || 0.3, { swing: -9, ...p }); h.rotation.y = yaw; r.render(scene, cam); g.drawImage(r.domElement, ci * S, ri * S); }); scene.remove(h); });
  return out.toDataURL("image/png");
});
fs.writeFileSync(process.argv[2] || "model-check.png", Buffer.from(url.split(",")[1], "base64")); console.log("wrote", process.argv[2] || "model-check.png");
await b.close();
