// Redraws the 2D sprites (abnormalities, their motion sheets, weapons) from the 3D block models, so both views share
// one design: an orthographic front render (supersampled, then averaged down), hard alpha, a one-pixel dark outline.
//   npm run build && npx vite preview --port 4199 &   then   node tools/render-sprites.mjs
import { createRequire } from "module"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/assets");
const A = (file, w, h, id, o = {}) => ({ file, w, h, kind: "abno", id, ...o }), W = (file, w, h, id, o = {}) => ({ file, w, h, kind: "weapon", id, ...o }), MY = 1.0;   // the Murderer is drawn three-quarters, facing right
const JOBS = [
  A("one_sin", 21, 20, "one_sin", { noGlow: true }), A("spider_bud", 21, 29, "spider_bud"), A("armor", 25, 31, "armor"), A("heart", 15, 16, "heart", { part: "heart" }),
  A("one_sin_portrait", 48, 44, "one_sin", { noGlow: true }), A("spider_bud_portrait", 40, 52, "spider_bud"), A("armor_portrait", 44, 50, "armor"), A("heart_portrait", 40, 44, "heart", { part: "heart" }), A("murderer_portrait", 44, 50, "murderer", { yaw: MY }),
  A("old_faith", 18, 30, "old_faith"), A("old_faith_portrait", 34, 47, "old_faith"), A("wellcheers", 28, 28, "wellcheers"), A("wellcheers_portrait", 46, 43, "wellcheers"),
  A("fairy_festival", 24, 28, "fairy_festival", { part: "body" }), A("fairy_festival_portrait", 42, 45, "fairy_festival", { part: "body" }), A("fairy_festival_idle", 32, 32, "fairy_festival", { frames: 12, anim: "fairy" }),
  A("abno_176mhz", 32, 32, "mhz176", { frames: 16, anim: "time" }), A("abno_176mhz_portrait", 48, 48, "mhz176"),
  A("murderer", 23, 28, "murderer", { yaw: MY }), { file: "murderer_breach", w: 35, h: 29, kind: "murderer", yaw: MY, phases: [["idle", 0]] },
  { file: "murderer_br", w: 36, h: 33, kind: "murderer", yaw: MY, phases: [...[0, 1, 2, 3, 4, 5, 6].map((i) => ["move", 0, i * (Math.PI * 2 / 8 / 7)]), ...[0, 0.25, 0.5, 0.75, 1].map((k) => ["windup", k]), ...[0, 0.3, 0.6, 1].map((k) => ["recover", k]), ...[0, 1, 2, 3, 4, 5, 6].map((i) => ["defeat", i / 6])] },
  W("baton", 5, 16, "baton"), W("penitence_weapon", 7, 18, "penitence"), W("w_redeyes", 10, 19, "redeyes"), W("w_regret", 11, 19, "regret"), W("w_daredevil", 6, 19, "daredevil", { yaw: Math.PI / 2 }), W("w_wingbeat", 10, 18, "wingbeat"), W("w_soda", 10, 8, "soda", { yaw: -Math.PI / 2 }),
  // larger pictures of the same weapons for the UI (cards, lists)
  W("wi_baton", 20, 48, "baton", { yaw: Math.PI / 2 }), W("wi_penitence", 24, 48, "penitence"), W("wi_redeyes", 24, 48, "redeyes"), W("wi_regret", 28, 48, "regret"), W("wi_daredevil", 16, 48, "daredevil", { yaw: Math.PI / 2 }), W("wi_wingbeat", 26, 48, "wingbeat"), W("wi_soda", 44, 36, "soda", { yaw: -Math.PI / 2 }),
];
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await b.newPage(); await page.goto(process.env.URL || "http://localhost:4199/?view=3d");
await page.waitForFunction(() => window.__game?.scene?.keys?.facility?.ui); await page.evaluate(() => import(document.querySelector('link[rel="modulepreload"][href*="view"]')?.href || "").catch(() => {}));
await page.evaluate(async () => { const s = window.__game.scene.keys.facility; for (let i = 0; i < 100 && !window.__view3d; i++) await new Promise((r) => setTimeout(r, 100)); if (!window.__view3d) throw new Error("3D view not loaded (open with ?view=3d)"); s.view3d.active = false; });
const res = await page.evaluate((JOBS) => {
  const { THREE, ABNO3D, weaponModel, murdererModel, poseMurderer } = window.__view3d;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 2.3)); const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(-1, 2, 3); scene.add(dl);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500), box = new THREE.Box3(), tmp = new THREE.Box3();
  const shot = (holder, w, h, B) => {   // B: the framing box (shared by every frame of a sheet)
    const bw = B.max.x - B.min.x, bh = B.max.y - B.min.y, k = Math.min((w - 2) / bw, (h - 2) / bh), cx = (B.min.x + B.max.x) / 2, cy = (B.min.y + B.max.y) / 2;
    cam.left = cx - w / 2 / k; cam.right = cx + w / 2 / k; cam.top = cy + h / 2 / k; cam.bottom = cy - h / 2 / k; cam.position.set(0, 0, 200); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    r.setSize(w * 4, h * 4, false); r.render(scene, cam);   // drawn four times larger, then averaged down: small sprites keep their features
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(r.domElement, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), d = im.data, op = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { op[i] = d[i * 4 + 3] > 105 ? 1 : 0; d[i * 4 + 3] = op[i] ? 255 : 0; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (op[i]) continue; if ((x && op[i - 1]) || (x < w - 1 && op[i + 1]) || (y && op[i - w]) || (y < h - 1 && op[i + w])) { d[i * 4] = 20; d[i * 4 + 1] = 16; d[i * 4 + 2] = 26; d[i * 4 + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  };
  const outFiles = {};
  for (const J of JOBS) {
    const holder = new THREE.Group(); scene.add(holder); let obj, pose;
    if (J.kind === "abno") { const def = ABNO3D[J.id]; obj = def.make(); pose = (i) => { const t = J.anim === "time" ? i / 12 : J.anim === "fairy" ? i * (Math.PI * 2 / 14 / 6) : 0.4; def.pose(obj, t, null, null); if (J.anim === "fairy") { const P = obj.userData.parts; P.body.position.y = 20 + Math.sin((i / J.frames) * Math.PI * 2); P.orbit.position.y = 20; P.orbit.rotation.y = (i / J.frames) * Math.PI * 2 / 3; } }; }
    else if (J.kind === "weapon") { obj = weaponModel(J.id); pose = () => {}; }
    else { obj = murdererModel(false); pose = (i) => { const [ph, k, t] = J.phases[i]; if (ph === "defeat") { poseMurderer(obj, 0, "stagger", 0); const P = obj.userData.parts; P.torso.rotation.set(0.3 + k * 1.15, 0, 0); P.head.rotation.set(0.3 + k * 0.5, 0, 0); } else poseMurderer(obj, t ?? 0.3, ph, k); }; }
    if (J.noGlow) obj.traverse((m) => { if (m.isMesh && m.material.transparent && m.material.opacity < 0.4) m.visible = false; });
    let shown = obj; if (J.part) { shown = obj.userData.parts[J.part]; }
    holder.add(obj); if (J.part) obj.traverse((m) => { if (m.isMesh) { let p = m, inside = false; while (p) { if (p === shown) inside = true; p = p.parent; } if (!inside) m.visible = false; } });
    holder.rotation.y = J.yaw || 0;
    const n = J.frames || J.phases?.length || 1; box.makeEmpty();
    for (let i = 0; i < n; i++) { pose(i); holder.updateMatrixWorld(true); obj.traverse((m) => { if (m.isMesh && m.visible) { m.geometry.computeBoundingBox(); tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); box.union(tmp); } }); }
    const sheet = document.createElement("canvas"); sheet.width = J.w * n; sheet.height = J.h; const sg = sheet.getContext("2d");
    for (let i = 0; i < n; i++) { pose(i); holder.updateMatrixWorld(true); sg.drawImage(shot(holder, J.w, J.h, box), i * J.w, 0); }
    outFiles[J.file] = sheet.toDataURL("image/png"); scene.remove(holder);
  }
  return outFiles;
}, JOBS);
for (const [f, url] of Object.entries(res)) { fs.writeFileSync(path.join(out, `${f}.png`), Buffer.from(url.split(",")[1], "base64")); console.log("wrote", f); }
await b.close();
