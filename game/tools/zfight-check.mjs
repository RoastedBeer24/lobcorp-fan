// Lists faces that lie in one plane, face the same way and overlap (they flicker): every suit, weapon stage and abnormality.
//   npm run build && npx vite preview --port 4199 &   then   node tools/zfight-check.mjs   (rotated boxes are compared by their bounding boxes: a few false hits)
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await b.newPage(); await page.goto(process.env.URL || "http://localhost:4199/?view=3d"); await page.waitForFunction(() => window.__game?.scene?.keys?.facility?.ui && window.__view3d);
const res = await page.evaluate(() => {
  const { THREE, employeeModel, poseEmployee, weaponModel, giftModel, murdererModel, ABNO3D } = window.__view3d;
  const check = (root) => {
    root.updateMatrixWorld(true); const quads = [];
    root.traverse((m) => { if (!m.isMesh || !m.visible) return; let vis = true, p = m; while (p) { if (!p.visible) vis = false; p = p.parent; } if (!vis) return;
      const g = m.geometry, pos = g.attributes.position, idx = g.index; if (!pos) return; const n = idx ? idx.count : pos.count, v = (i) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld);
      for (let i = 0; i + 5 < n; i += 6) { const P = [0, 1, 2, 3, 4, 5].map((k) => v(i + k)), nn = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0])).normalize(); if (!isFinite(nn.x)) continue; quads.push({ P, n: nn, d: nn.dot(P[0]), mat: m.material.name || m.material.uuid.slice(0, 4), part: m.parent?.name || "" }); } });
    const hits = [];
    for (let i = 0; i < quads.length; i++) for (let j = i + 1; j < quads.length; j++) { const A = quads[i], B = quads[j]; if (A.n.dot(B.n) < 0.999 || Math.abs(A.d - B.d) > 0.012) continue;
      // overlap of the two quads' boxes in the plane
      const u = Math.abs(A.n.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(A.n).normalize() : new THREE.Vector3(1, 0, 0).cross(A.n).normalize(), w = A.n.clone().cross(u);
      const ext = (Q) => { let a = 1e9, b2 = -1e9, c = 1e9, d = -1e9; for (const p of Q.P) { const x = p.dot(u), y = p.dot(w); a = Math.min(a, x); b2 = Math.max(b2, x); c = Math.min(c, y); d = Math.max(d, y); } return [a, b2, c, d]; }, ea = ext(A), eb = ext(B);
      const ox = Math.min(ea[1], eb[1]) - Math.max(ea[0], eb[0]), oy = Math.min(ea[3], eb[3]) - Math.max(ea[2], eb[2]); if (ox > 0.05 && oy > 0.05) hits.push(`${A.part}/${B.part} n=${A.n.toArray().map((x) => Math.round(x * 10) / 10)} at ${Math.round(A.d * 100) / 100} area ${Math.round(ox * oy * 10) / 10}`); }
    return hits;
  };
  const out = {};
  const gifts = { head: "penitence", eye: "redeyes", mouth: "soda", hand: "wingbeat", brooch: "noise", belt: "regret" };
  for (const suit of ["standard", "clerk", "penitence", "redeyes", "regret", "wingbeat", "soda", "noise", "daredevil"]) for (const hair of ["short", "long"]) { const o = employeeModel({ look: { hair }, suit, weapon: "baton", gifts: hair === "long" ? gifts : {}, clerk: suit === "clerk" }); o.userData.weapon.visible = false; poseEmployee(o, 0.3, { swing: -9 }); out[`emp ${suit} ${hair}`] = check(o); }
  for (const w of ["baton", "penitence", "redeyes", "regret", "daredevil", "wingbeat", "soda", "pistol"]) for (const st of [0, 1, 2]) { const o = weaponModel(w); window.__view3d.setWeaponStage(o, st); out[`weapon ${w} st${st}`] = check(o); if (!o.userData.parts.st0 && !o.userData.parts.st1) break; }
  for (const id of Object.keys(ABNO3D)) { try { const o = ABNO3D[id].make(); out[`abno ${id}`] = check(o); } catch (e) { out[`abno ${id}`] = ["ERR " + e.message]; } }
  out["murderer loose"] = check(murdererModel(false));
  { const v = window.__game.scene.keys.facility.view3d; for (let f = 0; f < 4; f++) v.floorData(f); for (const f of Object.keys(v.floors)) { const g = v.floors[f].group, was = g.visible; g.visible = true; out[`floor ${f}`] = check(g).filter((h) => !/area 0(\.[012])?$/.test(h)); g.visible = was; } }   // slivers of 0.2 or less (two grown boxes meeting at a seam) are left out
  return out;
});
for (const [k, v] of Object.entries(res)) console.log(k, v.length, v.slice(0, process.env.ALL ? 400 : 4).join(" | "));
await b.close();
