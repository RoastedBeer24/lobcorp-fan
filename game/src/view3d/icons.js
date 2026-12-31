// Pictures for the UI drawn straight from the 3D models (the same ones the world shows): an employee with their look,
// suit and gifts, a weapon, a gift, an abnormality. One small renderer of its own, an orthographic view fitted to the
// model, the result cached as a data URL — so a picture can never drift from what the model looks like.
import * as THREE from "three";
import { employeeModel, poseEmployee, weaponModel, giftModel, setWeaponStage, setSuitStage } from "./kit.js";
import { ABNO3D } from "./abnos.js";

let R = null, scene, cam, holder; const cache = new Map(), box = new THREE.Box3(), tmp = new THREE.Box3();
function init() {
  R = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); R.setClearColor(0x000000, 0);
  scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 2.8)); const dl = new THREE.DirectionalLight(0xffffff, 1.7); dl.position.set(-1, 2, 3); scene.add(dl);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500); holder = new THREE.Group(); holder.rotation.order = "ZYX"; scene.add(holder);   /* turn first, then tilt in the picture plane */
}
/** kind: "emp" ({ look, suit, gifts, armorStage, stage }) · "weapon" (id, or { id, stage }) · "gift" (id) · "abno" (id); w × h in pixels */
export function modelIcon(kind, key, w = 64, h = 64) {
  const ck = `${kind}|${w}x${h}|${JSON.stringify(key)}`; if (cache.has(ck)) return cache.get(ck);
  try {
    if (!R) init(); let obj, yaw = 0, fit = null;
    if (kind === "emp") { obj = employeeModel({ look: key.look || {}, suit: key.suit, gifts: key.gifts || {}, armorStage: key.armorStage || 0, weapon: "baton", clerk: key.suit === "clerk" }); obj.userData.weapon.visible = false; poseEmployee(obj, 0.3, { swing: -9 }); setSuitStage(obj, key.stage || 0); yaw = 0.3; fit = key.bust ? [-7, 7, 4, 18] : [-7.4, 7.4, 0, 26.4]; }
    else if (kind === "weapon") { const id = key.id || key; obj = weaponModel(id); setWeaponStage(obj, key.stage || 0); yaw = key.yaw != null ? key.yaw : /baton|daredevil|wrist|logging|grinder|lantern|gaze|desire/.test(id) ? Math.PI / 2 : /soda|pistol|solitude|expression|wedge|match|beak|lament/.test(id) ? -Math.PI / 2 : 0; }
    else if (kind === "gift") { obj = giftModel(key); yaw = key === "penitence" ? 0 : 0.35; if (key === "penitence") obj.rotation.x = 0.6; }
    else if (kind === "abno") { const def = ABNO3D[key]; if (!def) return null; obj = def.make(); def.pose(obj, 0.4, null, null); obj.traverse((m) => { if (m.userData.glow) m.visible = false; }); }
    else return null;
    holder.add(obj); holder.rotation.set(0, yaw, key.tilt ? -Math.PI / 4 : 0); holder.updateMatrixWorld(true); box.makeEmpty();
    obj.traverse((m) => { let v = m.isMesh; for (let p = m; p && v; p = p.parent) if (!p.visible) v = false; if (v) { m.geometry.computeBoundingBox(); tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); box.union(tmp); } });
    const B = fit ? { min: { x: fit[0], y: fit[2] }, max: { x: fit[1], y: fit[3] } } : box, bw = B.max.x - B.min.x, bh = B.max.y - B.min.y, k = Math.min((w - 2) / bw, (h - 2) / bh), cx = (B.min.x + B.max.x) / 2, cy = (B.min.y + B.max.y) / 2;
    cam.left = cx - w / 2 / k; cam.right = cx + w / 2 / k; cam.top = cy + h / 2 / k; cam.bottom = cy - h / 2 / k; cam.position.set(0, 0, 200); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    R.setSize(w, h, false); R.render(scene, cam); const url = R.domElement.toDataURL();
    holder.remove(obj); obj.traverse((m) => m.geometry?.dispose());
    if (cache.size > 400) cache.clear(); cache.set(ck, url); return url;
  } catch (e) { console.warn("modelIcon", kind, e); return null; }
}
if (typeof window !== "undefined") window.__icon = modelIcon;
