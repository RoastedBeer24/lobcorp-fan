// Builds one department floor in 3D from the game's own tile map (scenes/layout.js), so walls and doors are exactly
// where the game's collisions are. Walls get three bands (kick plate, panels, dark trim); every surface that
// decorates another sits at least 0.3 units proud of it (no coplanar faces → no flicker), and nothing below head
// height sticks out more than 3.5 units from a wall (the player's body keeps the camera 5 units away).
import * as THREE from "three";
import { Batch } from "./kit.js";
import { deptMats, COMMON, DEPT_PAL, mat } from "./tex.js";
import { T, FLOOR_H, MAP, MAP_W, UNIT_SLOTS, UNITS_PER_FLOOR, ELEVATORS, REGEN_POS, END_TERM, DEPTS, FURNITURE } from "../scenes/layout.js";

export const WALL_H = 42;
const solid = (ch) => ch === "#" || ch === "E" || ch === undefined;

export function textPlane(text, w, h, color = "#f0b429", bg = "#14141a", px = 8) {
  const c = document.createElement("canvas"); c.width = Math.round(w * px); c.height = Math.round(h * px);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: bg === "none", depthWrite: bg !== "none" }));
  m.userData.set = (s, col = color) => {
    if (m.userData.text === s + col) return; m.userData.text = s + col;
    const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); if (bg !== "none") { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = col; g.font = `${Math.round(c.height * 0.6)}px Galmuri11, monospace`; g.textAlign = "center"; g.textBaseline = "middle";
    if (bg === "none") { g.lineJoin = "round"; g.lineWidth = Math.max(3, c.height * 0.16); g.strokeStyle = "#08080c"; g.strokeText(s, c.width / 2, c.height / 2 + 1, c.width - 4); }   // loose text gets a dark edge: readable over any wall
    g.fillText(s, c.width / 2, c.height / 2 + 1, c.width - 4); t.needsUpdate = true;
  };
  m.userData.set(text);
  return m;
}

/** returns { group, lamps: [{x,y,z,color}], doors: {slotIndex: {L, R, x0}}, signs: {slotIndex: plane}, warn: {slotIndex: mesh} } */
export function buildFloor(f) {
  const B = new Batch(); B.sep = true;   // faces that would share a plane are nudged apart (kit.Batch): no flicker where props meet
  const D = deptMats(f), C = COMMON(), r0 = f * FLOOR_H, oz = r0 * T, H = WALL_H, lamps = [], extra = new THREE.Group();
  const at = (tx, ty) => MAP[r0 + ty]?.[tx];
  const isUnit = (tx, ty) => at(tx, ty) === "c" || at(tx, ty) === "D";
  // ---- floors (runs of the same kind along a row) and one ceiling
  for (let ty = 0; ty < FLOOR_H; ty++) for (let tx = 0; tx < MAP_W;) {
    const ch = at(tx, ty); if (solid(ch)) { tx++; continue; }
    const kind = ch === "c" || ch === "D" ? "u" : ty >= 9 && ty <= 12 ? "k" : "r"; let n = 1;
    while (tx + n < MAP_W && !solid(at(tx + n, ty)) && (at(tx + n, ty) === "c" || at(tx + n, ty) === "D" ? "u" : ty >= 9 && ty <= 12 ? "k" : "r") === kind) n++;
    B.box(kind === "u" ? C.unitFloor : kind === "k" ? D.deck : D.floor, tx * T, -2, oz + ty * T, n * T, 2, T, { skip: "bnsew" });
    tx += n;
  }
  B.box(C.ceiling, 0, H, oz, MAP_W * T, 2, FLOOR_H * T, { skip: "tnsew" });
  // ---- walls: every solid tile next to open floor, in three bands; unit-side faces get the padded lining
  for (let ty = 0; ty < FLOOR_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    if (!solid(at(tx, ty))) continue;
    const open = [[0, -1, "n"], [0, 1, "s"], [-1, 0, "w"], [1, 0, "e"]].filter(([dx, dy]) => !solid(at(tx + dx, ty + dy)) && at(tx + dx, ty + dy) !== undefined && tx + dx >= 0 && tx + dx < MAP_W && ty + dy >= 0 && ty + dy < FLOOR_H);
    if (!open.length) continue;
    const skip = "tb" + ["n", "s", "w", "e"].filter((s) => !open.some((o) => o[2] === s)).join(""), x = tx * T, z = oz + ty * T;
    const unitSide = open.every(([dx, dy]) => isUnit(tx + dx, ty + dy));
    if (unitSide) B.box(C.unitWall, x, 0, z, T, H, T, { skip });
    else { B.box(D.base, x, 0, z, T, 10, T, { skip }).box(D.wall, x, 10, z, T, 22, T, { skip }).box(D.trim, x, 32, z, T, H - 32, T, { skip }); }
    // a shallow rib on every other wall tile gives the long walls some relief (0.7 proud: under every wall prop)
    const elev = ELEVATORS.some((e) => e.floor === f && tx === (e.side ? MAP_W - 1 : 0) && ty >= 10 && ty <= 11);   // the lift doors own their stretch of wall: no rib behind them
    if (!unitSide && !elev && (tx + ty) % 2 === 0) for (const [dx, dy, s] of open) { if (isUnit(tx + dx, ty + dy)) continue; const e = 0.7;
      // not on the tile beside an opening: door frames, signs and consoles stand there
      if (s === "n" || s === "s" ? !solid(at(tx - 1, ty)) || !solid(at(tx + 1, ty)) : !solid(at(tx, ty - 1)) || !solid(at(tx, ty + 1))) continue;
      if (s === "n") B.box(D.trim, x + 6.5, 0, z - e, 3, 33, e, { skip: "bs" }); if (s === "s") B.box(D.trim, x + 6.5, 0, z + T, 3, 33, e, { skip: "bn" });
      if (s === "w") B.box(D.trim, x - e, 0, z + 6.5, e, 33, 3, { skip: "be" }); if (s === "e") B.box(D.trim, x + T, 0, z + 6.5, e, 33, 3, { skip: "bw" }); }
    // a mixed tile (corridor on one side, unit on the other): line the unit face
    if (!unitSide) for (const [dx, dy, s] of open) if (isUnit(tx + dx, ty + dy)) { const e = 0.3; if (s === "n") B.box(C.unitWall, x, 0, z - e, T, H, e, { skip: "tbsew" }); if (s === "s") B.box(C.unitWall, x, 0, z + T, T, H, e, { skip: "tbnew" }); if (s === "w") B.box(C.unitWall, x - e, 0, z, e, H, T, { skip: "tbnse" }); if (s === "e") B.box(C.unitWall, x + T, 0, z, e, H, T, { skip: "tbnsw" }); }
  }
  const P = DEPT_PAL[f % 4];
  const lamp = (x, z, m = D.lamp, color = P.lightHex, w = 22, d = 12) => { B.box(C.steelDark, x - w / 2 - 1, H - 2, z - d / 2 - 1, w + 2, 1.7, d + 2, { skip: "t" }).box(m, x - w / 2, H - 2.6, z - d / 2, w, 0.6, d, { skip: "t" }); lamps.push({ x, y: H - 6, z, color }); };
  // ---- corridor (tile rows 9..12): pipes along both walls, beams, lights, props against the walls
  const zN = oz + 9 * T, zS = oz + 13 * T;
  for (const [z, dir] of [[zN, 1], [zS, -1]]) {
    const w = dir > 0 ? z : z - 2.6;
    B.box(D.pipe, T, 34.5, dir > 0 ? z + 0.4 : z - 3, (MAP_W - 2) * T, 2.6, 2.6).box(C.steel, T, 38.2, dir > 0 ? z + 0.4 : z - 2, (MAP_W - 2) * T, 1.6, 1.6);
    for (let tx = 2; tx < MAP_W - 1; tx += 4) B.box(C.steelDark, tx * T - 1, 33.8, dir > 0 ? z + 0.3 : z - 3.3, 2, 6.4, 3);
    void w;
  }
  for (let tx = 3; tx < MAP_W - 1; tx += 5) { B.box(C.steelDark, tx * T - 1.5, H - 4, zN, 3, 4, 4 * T, { skip: "tns" }); }
  for (let tx = 5; tx < MAP_W - 2; tx += 5) lamp(tx * T + 8, oz + 11 * T);
  // wall props between the doors (thin): monitors, a red pump, vents, shelves
  const monitor = (x, z, face, w = 20, h = 12, y = 14) => { const d = 1.2; if (face === "s") B.box(C.steelDark, x - w / 2 - 1, y - 1, z, w + 2, h + 2, d).box(D.screen, x - w / 2, y, z + d, w, h, 0.4, { skip: "n" }); else B.box(C.steelDark, x - w / 2 - 1, y - 1, z - d, w + 2, h + 2, d).box(D.screen, x - w / 2, y, z - d - 0.4, w, h, 0.4, { skip: "s" }); lamps.push({ x, y: y + 6, z: z + (face === "s" ? 10 : -10), color: 0x50f090, weak: true }); };
  const pump = (x, z) => { B.box(C.red, x - 3, 0, z + 0.3, 6, 22, 3.2).box(C.steelDark, x - 3.6, 22, z + 0.3, 7.2, 2, 3.4).box(C.red, x - 1.5, 24, z + 0.5, 3, 10.5, 2.6).box(C.steel, x + 3, 12, z + 0.8, 2.4, 2.4, 2.4).box(mat("lampRed"), x - 1, 15, z + 3.5, 2, 2, 0.4); };
  const vent = (x, z, face) => { const zz = face === "s" ? z + 0.3 : z - 1.3; B.box(C.steelDark, x - 9, 22, zz, 18, 8, 1).box(C.dark, x - 7.5, 23.5, face === "s" ? zz + 1 : zz - 0.3, 6, 5, 0.3).box(C.dark, x + 1.5, 23.5, face === "s" ? zz + 1 : zz - 0.3, 6, 5, 0.3); };
  const shelf = (x, z) => { B.box(C.steelDark, x - 12, 8, z - 3.3, 24, 16, 3).box(C.dark, x - 11, 9, z - 3.6, 22, 14, 0.3); for (let i = 0; i < 3; i++) B.box(C.steel, x - 11, 12.5 + i * 4, z - 3.9, 22, 0.6, 0.5); for (let i = 0; i < 5; i++) B.box(i % 2 ? D.pipe : C.locker, x - 9.5 + i * 4.2, 13.2 + (i % 3) * 4 - (i % 3 === 2 ? 4 : 0), z - 3.9, 2.4, 2.6, 0.5); };
  monitor(10.5 * T, zN, "s"); pump(20.5 * T, zN); vent(8 * T, zN, "s"); monitor(21 * T, zN, "s", 14, 9, 22);
  shelf(10.5 * T, zS); monitor(20.5 * T, zS, "n"); vent(28 * T, zS, "n"); vent(2.5 * T, zS, "n");
  // elevator doors at both ends
  for (const el of ELEVATORS.filter((e) => e.floor === f)) {
    const x = el.side ? (MAP_W - 1) * T - 0.6 : T, sx = el.side ? -1 : 1, z0 = oz + 10 * T;
    B.box(C.steelDark, x + (el.side ? -0.9 : 0), 0, z0 - 2, 0.9, 32, 2).box(C.steelDark, x + (el.side ? -0.9 : 0), 0, z0 + 2 * T, 0.9, 32, 2).box(C.steelDark, x + (el.side ? -0.9 : 0), 30, z0 - 2, 0.9, 3, 2 * T + 4)
      .box(C.door, x + (el.side ? -0.5 : 0), 0, z0, 0.5, 30, T - 0.3).box(C.door, x + (el.side ? -0.5 : 0), 0, z0 + T + 0.3, 0.5, 30, T - 0.3).box(C.hazard, x + (el.side ? -14 : 0), 0, z0, 14, 0.3, 2 * T, { skip: "b" });
    const s = textPlane("승강기", 18, 5, "#e8e6e0"); s.position.set(x + sx * 1.2, 36, z0 + T); s.rotation.y = sx * Math.PI / 2; extra.add(s);
    lamps.push({ x: x + sx * 14, y: 28, z: z0 + T, color: P.lightHex, weak: true });
  }
  // open doorways: frames (corridor ↔ control room / main room, control room ↔ main room)
  for (const [tx, ty, vertical] of [[5, 8, false], [15, 8, false], [10, 4, true]]) {
    const x = tx * T, z = oz + ty * T;
    if (!vertical) B.box(C.steelDark, x - 1, 0, z - 0.4, 1.4, 31, T + 0.8).box(C.steelDark, x + T - 0.4, 0, z - 0.4, 1.4, 31, T + 0.8).box(C.steelDark, x - 1, 30, z - 0.4, T + 2, H - 30, T + 0.8).box(C.hazard, x, 0, z, T, 0.3, T, { skip: "b" });
    else B.box(C.steelDark, x - 0.4, 0, z - 1, T + 0.8, 31, 1.4).box(C.steelDark, x - 0.4, 0, z + T - 0.4, T + 0.8, 31, 1.4).box(C.steelDark, x - 0.4, 30, z - 1, T + 0.8, H - 30, T + 2).box(C.hazard, x, 0, z, T, 0.3, T, { skip: "b" });
  }
  // ---- control room / office (tiles 1..9 × 1..7): a wall of screens, desks along the wall, the day-end terminal
  const zc = oz + T;
  // the CCTV wall: one screen per unit of this department (view.js draws the live pictures), the unit's code under each
  const cctv = []; B.box(C.steelDark, 1.5 * T, 11, zc, 6 * T, 22, 1.4);
  for (let k = 0; k < UNITS_PER_FLOOR; k++) { const sx = 1.5 * T + 1.4 + k * 23.6, scr = new THREE.Mesh(new THREE.PlaneGeometry(22, 13.75), new THREE.MeshBasicMaterial({ color: 0x0c1410 })); scr.position.set(sx + 11, 23.6, zc + 1.75); extra.add(scr);
    B.box(C.dark, sx - 0.4, 16.3, zc + 1.4, 22.8, 14.6, 0.2, { skip: "n" }); const tag = textPlane("", 22, 3.4, "#58f090", "#0c1410", 6); tag.position.set(sx + 11, 13.6, zc + 1.6); extra.add(tag); cctv.push({ scr, tag, i: f * UNITS_PER_FLOOR + k }); }
  B.box(C.steelDark, 1.5 * T, 0, zc, 6 * T, 9, 3.4).box(C.steel, 1.5 * T, 9, zc, 6 * T, 0.8, 3.5).box(mat("lampGreen"), END_TERM.x - 4, 9.8, zc + 1, 8, 1.6, 2);
  lamps.push({ x: 4.5 * T, y: 20, z: zc + 16, color: 0x50f090 });
  lamp(5.5 * T, oz + 4.5 * T); vent(8 * T, oz + 8 * T, "n");
  for (let i = 0; i < 3; i++) B.box(C.locker, T + 0.3, 0, oz + (2.2 + i * 1.6) * T, 3.2, 24, 1.4 * T).box(C.steelDark, T + 3.5, 14, oz + (2.2 + i * 1.6) * T + 9, 0.4, 3, 1);
  B.box(D.pipe, T, 35, oz + T + 0.4, 9 * T, 2.6, 2.6);
  // ---- main room / rest room (tiles 11..19): the regenerator, lockers, a bench line, a vending machine
  const R = REGEN_POS(f), rx = R.x, rz = oz + T;
  B.box(C.steelDark, rx - 9, 0, rz, 18, 2, 3.4).box(C.steel, rx - 7, 28.6, rz, 14, 1.4, 3.4).box(C.steelDark, rx - 1.5, 30, rz + 0.5, 3, H - 30, 2.4);
  // the tank: a glass vessel in a steel frame, standing out from the wall. Inside it a liquid — a moving surface, light
  // caught in its body, bubbles climbing through it — that the view raises with the gauge (view.syncRegen)
  B.box(C.steelDark, rx - 6.4, 0, rz, 12.8, 3.2, 5.6).box(C.steel, rx - 6, 27, rz, 12, 1.6, 5.4);
  for (const [px, pz] of [[-5.6, 0.3], [5, 0.3], [-5.6, 4.5], [5, 4.5]]) B.box(C.steel, rx + px, 3.2, rz + pz, 0.6, 23.8, 0.6);
  const tank = new THREE.Group(); tank.position.set(rx, 3.2, rz + 2.7); extra.add(tank);
  // the liquid is one volume drawn by a shader — a smooth, moving surface line, light near the top and deep below, slow
  // caustic light and round bubbles rising — cut off above the surface, so nothing of it is a block
  const lg = new THREE.BoxGeometry(9.8, 23.4, 3.8); lg.translate(0, 11.7, 0);
  const liq = new THREE.Mesh(lg, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { level: { value: 0 }, t: { value: 0 }, amp: { value: 0.2 } },
    vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; uniform float level, t, amp;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float wave = sin(vP.x * 1.1 + t * 2.2) * amp + sin(vP.x * 2.3 - t * 3.1) * amp * 0.5 + sin(vP.z * 1.7 + t * 1.6) * amp * 0.6;
        float top = level + wave; if (vP.y > top) discard;
        float dp = top - vP.y;
        vec3 col = mix(vec3(0.50, 1.0, 0.76), vec3(0.06, 0.50, 0.34), smoothstep(0.0, 10.0, dp));
        float c = sin(vP.x * 1.6 + sin(vP.y * 0.7 - t * 1.3) * 1.4) * sin(vP.y * 0.9 - t * 0.8 + vP.x * 0.3); col += 0.10 * smoothstep(0.45, 1.0, c);
        for (int i = 0; i < 2; i++) { float fi = float(i); vec2 uv = vec2(vP.x * (0.55 + fi * 0.3) + fi * 3.7, vP.y * (0.42 + fi * 0.2) - t * (0.55 + fi * 0.3)); vec2 id = floor(uv), f = fract(uv) - 0.5; float h = hash(id + fi * 7.0);
          vec2 o = (vec2(h, fract(h * 7.3)) - 0.5) * 0.55; float r = 0.07 + 0.09 * fract(h * 3.1), d = length(f - o + vec2(sin(t * 2.0 + h * 6.0) * 0.04, 0.0));
          if (h > 0.5 && dp > 0.6) col += (smoothstep(r, r - 0.025, d) * 0.22 + smoothstep(r - 0.01, r - 0.035, d) * -0.1 + smoothstep(0.03, 0.0, length(f - o - vec2(-r * 0.35, r * 0.35))) * 0.5); }
        col = mix(col, vec3(0.88, 1.0, 0.95), smoothstep(0.42, 0.05, dp));
        if (!gl_FrontFacing) col *= 0.72;
        gl_FragColor = vec4(col, 0.84 + 0.12 * smoothstep(0.0, 6.0, dp));
        #include <colorspace_fragment>
      }` })); liq.renderOrder = 2; tank.add(liq);
  const pane = (w, h, d, x, z, op, col = 0xa8ffe0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.position.set(x, 11.9, z); m.renderOrder = 3; tank.add(m); };
  pane(10.6, 23.8, 0.15, 0, 2.2, 0.12); pane(0.15, 23.8, 4.2, -5.2, 0, 0.12); pane(0.15, 23.8, 4.2, 5.2, 0, 0.12); pane(0.7, 21, 0.05, -3.6, 2.3, 0.3, 0xffffff); pane(0.3, 14, 0.05, -2.4, 2.3, 0.22, 0xffffff);
  const regenLiq = { tank, liq, shown: 0 };
  lamps.push({ x: rx, y: 14, z: rz + 14, color: 0x50f0a0 });
  B.box(C.wood, 11.5 * T, 6, rz + 0.3, 4 * T, 1.4, 3.2).box(C.steelDark, 11.5 * T + 2, 0, rz + 0.6, 2, 6, 2.4).box(C.steelDark, 15.5 * T - 4, 0, rz + 0.6, 2, 6, 2.4);
  B.box(C.red, 19 * T + 12.5, 0, oz + 5 * T, 3.2, 26, 14).box(mat("lampCold"), 19 * T + 12.2, 12, oz + 5 * T + 2, 0.3, 11, 10);
  lamp(15.5 * T, oz + 4.5 * T); monitor(13 * T, oz + 8 * T, "n", 22, 10, 16); B.box(D.pipe, 11 * T, 35, oz + 8 * T - 3, 9 * T, 2.6, 2.6);
  const sgn = textPlane(`${DEPTS[f].name}  ${f + 1}F`, 30, 6, DEPTS[f].color); sgn.position.set(15.5 * T + 8, 36, oz + 9 * T + 0.4); extra.add(sgn);
  // ---- overhead detail in both rooms (all above head height): beams, a duct, a hanging screen cluster, banners
  const band = mat(`band${f}`, { base: DEPTS[f].color, amt: 0.04 });
  for (const x0 of [T, 11 * T]) {
    for (let i = 1; i < 4; i++) B.box(C.steelDark, x0 + 0.3, H - 3.2, oz + (1 + i * 1.75) * T, 9 * T - 0.6, 3.2, 2.4, { skip: "t" });
    B.box(C.steel, x0 + 2.2 * T, H - 7.4, oz + T + 0.3, 5, 4.2, 7 * T - 0.6).box(C.steelDark, x0 + 2.2 * T - 0.5, H - 7.9, oz + 3 * T, 6, 5.2, 1.6).box(C.steelDark, x0 + 2.2 * T - 0.5, H - 7.9, oz + 6 * T, 6, 5.2, 1.6);
  }
  { const cx = 5.5 * T, cz = oz + 5.6 * T; B.box(C.steelDark, cx - 1, 34, cz - 1, 2, H - 34, 2).box(C.steelDark, cx - 9, 27, cz - 6, 18, 7.4, 12).box(D.screen, cx - 8, 28, cz + 6, 16, 5.4, 0.3, { skip: "n" }).box(D.screen, cx - 8, 28, cz - 6.3, 16, 5.4, 0.3, { skip: "s" }).box(D.screen, cx + 9, 28, cz - 5, 0.3, 5.4, 10, { skip: "w" }).box(D.screen, cx - 9.3, 28, cz - 5, 0.3, 5.4, 10, { skip: "e" }); lamps.push({ x: cx, y: 24, z: cz, color: 0x50f090, weak: true }); }
  for (const bx of [11.6 * T, 18.4 * T]) B.box(C.steelDark, bx - 5.5, H - 2.4, oz + 8 * T - 2.2, 11, 1.2, 1.2).box(band, bx - 5, 26.5, oz + 8 * T - 1.9, 10, H - 28.5, 0.5).box(C.dark, bx - 5, 25.5, oz + 8 * T - 1.9, 10, 1, 0.5);
  // ---- 관제실: server racks, the facility board, a cabinet, cable trays, floor markings (all against walls or overhead)
  const zs = oz + 8 * T, led = [mat("lampGreen"), mat("lampRed"), mat("lampCold"), mat("lampGreen")];
  const rack = (x, w, h) => { B.box(C.steelDark, x, 0, zs - 3.3, w, h, 3.3).box(C.dark, x + 1, 2, zs - 3.6, w - 2, h - 4, 0.3); for (let r = 0; r * 3.4 + 6 < h; r++) { B.box(C.steel, x + 1.4, 3 + r * 3.4, zs - 3.9, w - 2.8, 2.2, 0.3); for (let c = 0; c < 3; c++) B.box(led[(r + c + Math.round(x)) % 4], x + 2.4 + c * 1.6, 3.7 + r * 3.4, zs - 4.1, 0.8, 0.8, 0.2); } };
  rack(1.2 * T, 20, 27); rack(1.2 * T + 22, 20, 27); rack(6.3 * T, 16, 20); rack(8.9 * T, 15, 27);
  { const xe = 10 * T, z0 = oz + 1.3 * T;   // east wall: the facility board (four department bars) above a cabinet
    B.box(C.steelDark, xe - 1.2, 12, z0, 1.2, 17, 40).box(D.screen, xe - 1.6, 13, z0 + 1, 0.4, 15, 38, { skip: "e" });
    for (let k = 0; k < 4; k++) B.box(mat(`band${k}`, { base: DEPTS[k].color, amt: 0.04 }), xe - 1.9, 24.6 - k * 3.4, z0 + 3, 0.3, 2, 10 + ((k * 7) % 3) * 8).box(mat("lampCold"), xe - 1.9, 25 - k * 3.4, z0 + 32, 0.3, 1.2, 3);
    B.box(C.locker, xe - 3.3, 0, oz + 5.3 * T, 3.3, 22, 2.4 * T).box(C.steelDark, xe - 3.6, 10.6, oz + 5.3 * T + 1, 0.3, 0.8, 2.4 * T - 2).box(mat("lampRed"), xe - 2.6, 26, oz + 5.6 * T, 2, 2.4, 2.4);
    const s1 = textPlane("관제실", 20, 5, "#e8e6e0"); s1.position.set(xe - 0.4, 33.5, oz + 2.4 * T); s1.rotation.y = -Math.PI / 2; extra.add(s1); }
  B.box(C.steel, 6.6 * T, H - 6.4, oz + T + 0.3, 4, 1, 7 * T - 0.6).box(C.dark, 6.6 * T + 0.6, H - 5.4, oz + T + 0.3, 1, 1, 7 * T - 0.6).box(C.dark, 6.6 * T + 2.2, H - 5.4, oz + T + 0.3, 1, 1, 7 * T - 0.6);
  for (const [x, z, l] of [[6.7 * T, oz + 2.2 * T, 5], [6.8 * T, oz + 6.6 * T, 8], [2.6 * T, oz + 7.2 * T, 6]]) B.box(C.dark, x, H - 5.4 - l, z, 0.6, l, 0.6);
  B.box(C.hazard, 1.5 * T, 0, zc + 3.6, 6 * T, 0.2, 5.4, { skip: "b" });
  { const cx = 5.5 * T, cz = oz + 5 * T; B.box(band, cx - 34, 0, cz - 22, 68, 0.14, 1.2, { skip: "b" }).box(band, cx - 34, 0, cz + 20.8, 68, 0.14, 1.2, { skip: "b" }).box(band, cx - 34, 0, cz - 20.8, 1.2, 0.14, 41.6, { skip: "b" }).box(band, cx + 32.8, 0, cz - 20.8, 1.2, 0.14, 41.6, { skip: "b" })
      .box(D.trim, cx - 9, 0, cz - 9, 18, 0.1, 18, { skip: "b" }).box(band, cx - 6, 0, cz - 1, 12, 0.16, 2, { skip: "b" }).box(band, cx - 1, 0, cz - 6, 2, 0.16, 12, { skip: "b" }); }
  // ---- 휴게실: lockers, a first-aid cabinet, a notice board, a counter and a water cooler, a second bench, posters, a rug
  { const xw = 11 * T, zn = oz + T, xe2 = 20 * T;
    for (let i = 0; i < 3; i++) B.box(C.locker, xw, 0, oz + 1.3 * T + i * 13, 3.3, 25, 12.4).box(C.steelDark, xw + 3.3, 13, oz + 1.3 * T + i * 13 + 9.4, 0.4, 3, 0.9).box(C.dark, xw + 3.3, 20.5, oz + 1.3 * T + i * 13 + 2.5, 0.3, 2.2, 7.4);
    const fa = mat("r_white", { base: "#e8e6e0", amt: 0.03 }); B.box(fa, xw, 12, oz + 5.6 * T, 2.4, 10, 12).box(C.red, xw + 2.4, 15.6, oz + 5.6 * T + 5, 0.3, 5, 2).box(C.red, xw + 2.4, 17.1, oz + 5.6 * T + 3.5, 0.3, 2, 5);
    B.box(C.wood, 12 * T - 1, 13, zn + 0.3, 3 * T + 2, 14, 0.8).box(mat("r_cork", { base: "#9a7a52", pat: "cloth", amt: 0.08 }), 12 * T, 14, zn + 1.1, 3 * T, 12, 0.3);
    const paper = [fa, mat("r_paperY", { base: "#e8d88a" }), fa, mat("r_paperB", { base: "#9ac8e0" }), mat("r_paperR", { base: "#e09a8a" }), fa];
    paper.forEach((p, i) => B.box(p, 12 * T + 2 + (i % 3) * 15, 15 + Math.floor(i / 3) * 5.6 + (i % 2), zn + 1.4, 9 - (i % 2) * 3, 4.2, 0.2));
    const s2 = textPlane("휴게실", 20, 5, "#e8e6e0"); s2.position.set(13.5 * T, 32.5, zn + 0.5); extra.add(s2);
    const s3 = textPlane("재생로", 14, 4, "#50f0a0"); s3.position.set(REGEN_POS(f).x - 18, 20, zn + 0.5); extra.add(s3);
    // south wall: a counter under the monitor (cups, a kettle), then past the door a water cooler and a bench
    B.box(C.steelDark, 11.3 * T, 0, zs - 3.4, 3.4 * T, 8.6, 3.4).box(C.wood, 11.3 * T - 0.3, 8.6, zs - 3.7, 3.4 * T + 0.6, 0.8, 3.7).box(C.dark, 11.3 * T + 2, 1.4, zs - 3.7, 3.4 * T - 4, 5.6, 0.3);
    for (let i = 0; i < 4; i++) B.box(i % 2 ? fa : band, 11.6 * T + i * 6, 9.4, zs - 2.6, 1.8, 2, 1.8); B.box(C.steel, 14 * T, 9.4, zs - 3, 3, 3.6, 2.6).box(C.dark, 14 * T + 0.8, 13, zs - 2.4, 1.4, 0.8, 1.4);
    B.box(fa, 16.6 * T, 0, zs - 3.4, 7, 15, 3.4).box(mat("r_water", { base: "#6ab8e8", emissive: true, alpha: 0.8 }), 16.6 * T + 0.8, 15, zs - 3.1, 5.4, 8, 2.8).box(mat("lampCold"), 16.6 * T + 1.2, 10, zs - 3.6, 1.2, 1.2, 0.2).box(C.red, 16.6 * T + 4.4, 10, zs - 3.6, 1.2, 1.2, 0.2);
    B.box(C.wood, 17.5 * T, 6, zs - 3.4, 2.3 * T, 1.4, 3.4).box(C.steelDark, 17.5 * T + 2, 0, zs - 2.8, 2, 6, 2.2).box(C.steelDark, 19.8 * T - 4, 0, zs - 2.8, 2, 6, 2.2);
    // east wall: two framed posters
    [[oz + 1.5 * T, 0], [oz + 3.2 * T, 1]].forEach(([z, k]) => B.box(C.steelDark, xe2 - 0.6, 11, z, 0.6, 16, 18).box(k ? mat("r_paperB", { base: "#9ac8e0" }) : fa, xe2 - 0.9, 12, z + 1, 0.3, 14, 16).box(band, xe2 - 1.1, k ? 20 : 13.4, z + 3, 0.2, k ? 4 : 3, 12).box(C.dark, xe2 - 1.1, k ? 14 : 19, z + 3, 0.2, k ? 3.6 : 5, k ? 8 : 12));
    // a rug with a border, and a ring of small ceiling lights
    const cx = 15.5 * T, cz = oz + 4.7 * T; B.box(band, cx - 40, 0, cz - 24, 80, 0.15, 1.4, { skip: "b" }).box(band, cx - 40, 0, cz + 22.6, 80, 0.15, 1.4, { skip: "b" }).box(band, cx - 40, 0, cz - 22.6, 1.4, 0.15, 45.2, { skip: "b" }).box(band, cx + 38.6, 0, cz - 22.6, 1.4, 0.15, 45.2, { skip: "b" });
    B.box(C.steelDark, cx - 22, H - 6, cz - 15, 44, 1, 1.6).box(C.steelDark, cx - 22, H - 6, cz + 13.4, 44, 1, 1.6).box(C.steelDark, cx - 22, H - 6, cz - 15, 1.6, 1, 30).box(C.steelDark, cx + 20.4, H - 6, cz - 15, 1.6, 1, 30).box(D.lamp, cx - 20, H - 6.3, cz - 14.6, 40, 0.3, 0.8, { skip: "t" }).box(D.lamp, cx - 20, H - 6.3, cz + 13.8, 40, 0.3, 0.8, { skip: "t" });
    for (const [x, z] of [[cx - 21, cz - 14], [cx + 20.6, cz - 14], [cx - 21, cz + 14], [cx + 20.6, cz + 14]]) B.box(C.steelDark, x, H - 5, z, 0.6, 5, 0.6);
  }
  // ---- more of the building showing: corner pillars, conduit round the walls, low vents, a ticker over the CCTV wall,
  //      ceiling conduits and floor drains in the corridor (pillars 2.8 proud, the rest shallower or overhead)
  for (const x0 of [T, 11 * T]) { const x1 = x0 + 9 * T, z0 = oz + T, z1 = oz + 8 * T;
    for (const [px, pz] of [[x0, z0], [x1 - 2.8, z0], [x0, z1 - 2.8], [x1 - 2.8, z1 - 2.8]]) B.box(C.steelDark, px, 0, pz, 2.8, H, 2.8).box(band, px - 0.15, 11, pz - 0.15, 3.1, 1.2, 3.1).box(C.hazard, px - 0.15, 0, pz - 0.15, 3.1, 2.4, 3.1);
    B.box(C.steel, x0, 30.6, z0, 9 * T, 1.1, 0.9).box(C.steel, x0, 30.6, z1 - 0.9, 9 * T, 1.1, 0.9).box(C.steel, x0, 30.6, z0, 0.9, 1.1, 7 * T).box(C.steel, x1 - 0.9, 30.6, z0, 0.9, 1.1, 7 * T);
    for (let i = 0; i < 3; i++) B.box(C.dark, x0 + (1.2 + i * 3) * T, 1.6, z0, 9, 3.4, 0.5).box(C.steelDark, x0 + (1.2 + i * 3) * T - 0.6, 1, z0, 10.2, 0.6, 0.6).box(C.steelDark, x0 + (1.2 + i * 3) * T - 0.6, 5, z0, 10.2, 0.6, 0.6); }
  B.box(C.steelDark, 1.5 * T, 33.4, zc, 6 * T, 2.6, 1.6); for (let i = 0; i < 11; i++) B.box(i % 4 === 3 ? mat("lampRed") : mat("lampGreen"), 1.5 * T + 3 + i * 8.4, 34.2, zc + 1.6, 5.4, 1, 0.2);
  for (const z of [zN + 22, zS - 23]) B.box(C.dark, T, H - 1.6, z, (MAP_W - 2) * T, 1.1, 1.1).box(C.dark, T, H - 1.6, z + 2, (MAP_W - 2) * T, 0.8, 0.8);
  for (let tx = 4; tx < MAP_W - 2; tx += 6) B.box(C.dark, tx * T + 2, 0, oz + 10.6 * T, 12, 0.12, 12, { skip: "b" }).box(C.steelDark, tx * T + 3, 0, oz + 10.6 * T + 5.4, 10, 0.2, 1.2, { skip: "b" }).box(C.steelDark, tx * T + 7.4, 0, oz + 10.6 * T + 1, 1.2, 0.2, 10, { skip: "b" });
  // floor guide lines along the corridor in the department's colour
  B.box(band, T, 0, zN + 6, (MAP_W - 2) * T, 0.16, 1.1, { skip: "b" }).box(band, T, 0, zS - 7.1, (MAP_W - 2) * T, 0.16, 1.1, { skip: "b" });
  // ---- containment units: door frames, hazard sills, plate, chains, cold lamp, camera, console post outside
  const doors = {}, signs = {}, warn = {};
  for (let k = 0; k < UNITS_PER_FLOOR; k++) {
    const i = f * UNITS_PER_FLOOR + k, sl = UNIT_SLOTS[i], dz = Math.floor(sl.door.y / T) * T, dx = sl.door.x - 8, out = sl.top ? 1 : -1;   // out: +z is the corridor side for top units
    B.box(C.steelDark, dx - 1.6, 0, dz - 0.6, 1.6, 31, T + 1.2).box(C.steelDark, dx + T, 0, dz - 0.6, 1.6, 31, T + 1.2).box(C.steelDark, dx - 1.6, 30, dz - 0.6, T + 3.2, H - 30, T + 1.2)
      .box(C.hazard, dx - 4, 0, sl.top ? dz + T : dz - 8, T + 8, 0.3, 8, { skip: "b" });
    const zf = sl.top ? dz + T + 0.9 : dz - 0.9;   // the frame's corridor face
    const lampM = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 2.4), new THREE.MeshBasicMaterial({ color: 0x551512 })); lampM.position.set(sl.door.x, 39.6, zf + out * 3.9); extra.add(lampM); warn[i] = lampM;
    const sg = textPlane("", 26, 5.4); sg.position.set(sl.door.x, 34.6, zf + out * 3.3); B.box(C.steelDark, sl.door.x - 14.5, 31.2, sl.top ? dz + T : dz - 4, 29, 7, 4);   // a housing over the pipes, so the sign is never hidden
    if (!sl.top) sg.rotation.y = Math.PI; extra.add(sg); signs[i] = sg;
    // sliding door panels (animated): each with a porthole and a coloured band
    const mk = (side) => { const b = new Batch(), w = T / 2; b.sep = true; const L = side < 0, gl = mat("doorGlass", { base: "#a8e8d8", emissive: true, alpha: 0.14 });
      // each leaf is a frame around half of the observation window (y 14.5..24.5, open toward the seam), glazed
      b.box(C.door, 0, 0, -1.2, w, 14.5, 2.4).box(C.door, 0, 24.5, -1.2, w, 5.5, 2.4).box(C.door, L ? 0 : w - 1.8, 14.5, -1.2, 1.8, 10, 2.4).box(mat(`band${f}`, { base: DEPTS[f].color, amt: 0.04 }), 0, 9, -1.5, w, 2.4, 3)
        .box(C.steelDark, L ? 1.4 : 0, 14, -1.5, w - 1.4, 0.7, 3).box(C.steelDark, L ? 1.4 : 0, 24.3, -1.5, w - 1.4, 0.7, 3).box(C.steelDark, L ? 1.4 : w - 2.1, 14.7, -1.5, 0.7, 9.6, 3).box(gl, L ? 2.1 : 0, 14.7, -0.2, w - 2.1, 9.6, 0.4); const g = b.build(); g.position.set(side < 0 ? dx : dx + w, 0, dz + T / 2); extra.add(g); return g; };
    doors[i] = { L: mk(-1), R: mk(1), x0: dx, w: T / 2, open: 0 };
    // console post just outside the door
    const cx = sl.consoleImg.x + 4, cz = sl.top ? dz + T + 0.3 : dz - 3.5;
    B.box(C.steelDark, cx - 3, 8, cz, 6, 9, 3.2).box(D.screen, cx - 2.3, 10.5, sl.top ? cz + 3.2 : cz - 0.4, 4.6, 5, 0.4).box(C.steelDark, cx - 0.8, 0, cz + 0.8, 1.6, 8, 1.6);
    // inside
    const ax = sl.abno.x, az = sl.abno.y, zin = sl.top ? oz + T : oz + 21 * T;   // the back wall's inner face
    B.box(C.steelDark, ax - 16, 0, az - 16, 32, 0.6, 32, { skip: "b" }).box(C.hazard, ax - 16, 0.6, az - 16, 32, 0.25, 2.5, { skip: "b" }).box(C.hazard, ax - 16, 0.6, az + 13.5, 32, 0.25, 2.5, { skip: "b" })
      .box(C.steelDark, ax - 13, 34, az + (sl.top ? -11 : 10), 1, H - 34, 1).box(C.steelDark, ax + 12, 34, az + (sl.top ? -11 : 10), 1, H - 34, 1)   // ceiling struts: behind the abnormality and above it (they ran through the wide ones)
      .box(C.steel, sl.rect.x2 - T - 7, 31, sl.top ? zin + 0.3 : zin - 7.3, 6, 5, 7).box(mat("lampRed"), sl.rect.x2 - T - 5, 32.5, sl.top ? zin + 7.3 : zin - 7.7, 2, 2, 0.4);
    lamp(ax, sl.workSpot.y, C.lampCold, 0xd0dcff, 18, 10);
  }
  // ---- solid furniture, exactly on its collision footprint (layout.FURNITURE)
  for (const it of FURNITURE(f)) { const x = it.x - it.w / 2, z = it.y - it.d;
    if (it.kind === "bench") B.box(C.wood, x, 6, z, it.w, 1.4, it.d).box(C.steelDark, x + 1.5, 0, z + 0.8, 1.6, 6, it.d - 1.6).box(C.steelDark, x + it.w - 3.1, 0, z + 0.8, 1.6, 6, it.d - 1.6).box(C.steelDark, x + 3.1, 2.4, z + it.d / 2 - 0.5, it.w - 6.2, 0.8, 1);
    else B.box(C.wood, x, 9.6, z, it.w, 1.2, it.d).box(C.steelDark, x + 0.6, 0, z + 0.6, 1.2, 9.6, 1.2).box(C.steelDark, x + it.w - 1.8, 0, z + 0.6, 1.2, 9.6, 1.2).box(C.steelDark, x + 0.6, 0, z + it.d - 1.8, 1.2, 9.6, 1.2).box(C.steelDark, x + it.w - 1.8, 0, z + it.d - 1.8, 1.2, 9.6, 1.2)
      .box(mat("r_white", { base: "#e8e6e0", amt: 0.03 }), x + 2, 10.8, z + 1.2, 5, 0.25, 3.4).box(mat("r_paperY", { base: "#e8d88a" }), x + 8, 10.8, z + 1.8, 3.4, 0.25, 2.6).box(band, x + it.w - 4.4, 10.8, z + 2, 1.8, 2, 1.8); }
  const group = B.build(); group.add(extra);
  return { group, lamps, doors, signs, warn, cctv, regenLiq };
}
