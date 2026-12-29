// Block models (Blockbench-style cubes; 16 units = one facility tile). Each model: { name, groups, cubes, lights?, signs? }.
// cube: { n: name, f: [x,y,z] from, t: [x,y,z] to, m: material (tex.js), g: group, solid, ceil, r: [deg], o: pivot }
// group: { pivot: [x,y,z], parent } — the viewer animates groups (head, armL, legR, door…)
// tools/export-bbmodel.mjs writes them as .bbmodel files for Blockbench.
class Builder {
  constructor(name) { this.m = { name, groups: {}, cubes: [], lights: [], signs: [] }; }
  group(g, pivot, parent = null) { this.m.groups[g] = { pivot, parent }; return this; }
  // box by corner + size
  box(n, x, y, z, w, h, d, m, o = {}) { this.m.cubes.push({ n, f: [x, y, z], t: [x + w, y + h, z + d], m, ...o }); return this; }
  done() { return this.m; }
}

// ---------------------------------------------------------------- employee (about 22 units tall, faces +z)
const HAIRS = {
  short: (b, m) => { b.box("hair top", -6, 20.5, -5.5, 12, 2.2, 11, m, { g: "head" }).box("hair back", -6, 14, -5.6, 12, 7, 1.6, m, { g: "head" }).box("hair L", -6.1, 17, -4, 1.2, 4, 7, m, { g: "head" }).box("hair R", 4.9, 17, -4, 1.2, 4, 7, m, { g: "head" }).box("fringe", -5.5, 19, 4.6, 7, 2, 1, m, { g: "head" }); },
  long: (b, m) => { b.box("hair top", -6, 20.5, -5.5, 12, 2.2, 11, m, { g: "head" }).box("hair back", -6, 8, -5.8, 12, 13, 1.8, m, { g: "head" }).box("hair L", -6.2, 10, -4, 1.4, 11, 8, m, { g: "head" }).box("hair R", 4.8, 10, -4, 1.4, 11, 8, m, { g: "head" }).box("fringe", -5.5, 18.6, 4.6, 11, 2.4, 1, m, { g: "head" }); },
  pony: (b, m) => { b.box("hair top", -6, 20.5, -5.5, 12, 2.2, 11, m, { g: "head" }).box("hair back", -6, 15, -5.6, 12, 6, 1.6, m, { g: "head" }).box("tail", -1.5, 9, -8.4, 3, 10, 3, m, { g: "head", r: [14, 0, 0], o: [0, 19, -6] }).box("fringe", -5.5, 19, 4.6, 5, 2, 1, m, { g: "head" }).box("fringe2", 1.5, 19.4, 4.6, 4, 1.6, 1, m, { g: "head" }); },
};
export function employee({ name = "employee", skin = "skin", hair = "short", hairMat = "hairBrown", suit = "standard", weapon = null, crown = false } = {}) {
  const b = new Builder(name), S = suit === "penitence";
  const coat = S ? "penCoat" : "suit", pants = S ? "penPants" : "pants";
  b.group("root", [0, 0, 0]).group("body", [0, 5, 0], "root").group("head", [0, 12, 0], "body")
    .group("armL", [-5.2, 11.5, 0], "body").group("armR", [5.2, 11.5, 0], "body").group("legL", [-2, 5, 0], "root").group("legR", [2, 5, 0], "root");
  for (const [g, x] of [["legL", -3.6], ["legR", 0.6]]) b.box(`${g} leg`, x, 1, -1.6, 3, 4, 3.2, pants, { g }).box(`${g} shoe`, x - 0.1, 0, -1.7, 3.2, 1.2, 4.2, "shoe", { g });
  b.box("torso", -4, 5, -2.2, 8, 7, 4.4, coat, { g: "body" });
  if (S) b.box("wrap chest", -4.1, 8, -2.3, 8.2, 1.6, 4.6, "penWrap", { g: "body" }).box("wrap waist", -4.1, 5.4, -2.3, 8.2, 1.2, 4.6, "penWrap", { g: "body" }).box("collar", -1.5, 10.4, 2.1, 3, 1.6, 0.3, "shirt", { g: "body" });
  else b.box("shirt", -1.5, 8.4, 2.1, 3, 3.6, 0.3, "shirt", { g: "body" }).box("tie", -0.5, 6.4, 2.3, 1, 4.6, 0.3, "tie", { g: "body" }).box("lapel L", -3, 9, 2.2, 1.5, 3, 0.2, "pants", { g: "body" }).box("lapel R", 1.5, 9, 2.2, 1.5, 3, 0.2, "pants", { g: "body" });
  for (const [g, x] of [["armL", -6.5], ["armR", 4]]) {
    b.box(`${g} sleeve`, x, 6.6, -1.5, 2.5, 5.4, 3, coat, { g }).box(`${g} hand`, x + 0.2, 5.2, -1.2, 2.1, 1.6, 2.4, skin, { g });
    if (S) b.box(`${g} wrap`, x - 0.1, 7.6, -1.6, 2.7, 1.2, 3.2, "penWrap", { g });
  }
  b.box("head", -5.5, 12, -5, 11, 10, 10, skin, { g: "head" });
  b.box("eye L", -3.4, 15.4, 5, 1.6, 2.4, 0.25, "eye", { g: "head" }).box("eye R", 1.8, 15.4, 5, 1.6, 2.4, 0.25, "eye", { g: "head" })
    .box("blush L", -4.6, 14, 5, 1.4, 0.9, 0.15, "blush", { g: "head" }).box("blush R", 3.2, 14, 5, 1.4, 0.9, 0.15, "blush", { g: "head" });
  HAIRS[hair](b, hairMat);
  if (crown) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 5.2, z = Math.sin(a) * 4.8; b.box(`thorn ${i}`, x - 0.7, 22.4, z - 0.7, 1.4, i % 2 ? 2.6 : 1.6, 1.4, i % 2 ? "thorn" : "penWrap", { g: "head" }); }
  if (weapon) for (const c of WEAPONS[weapon]().cubes) b.m.cubes.push({ ...c, f: [c.f[0] + 5.2, c.f[1] + 5.6, c.f[2] + 1.4], t: [c.t[0] + 5.2, c.t[1] + 5.6, c.t[2] + 1.4], g: "armR", r: [90, 0, 0], o: [5.2, 5.9, 0.4] });
  return b.done();
}

// ---------------------------------------------------------------- weapons (held at the origin, pointing up +y)
export const WEAPONS = {
  baton() {   // 제압봉
    return new Builder("baton").box("grip", -0.7, -1.5, -0.7, 1.4, 4, 1.4, "batonGrip").box("guard", -1.1, 2.5, -1.1, 2.2, 0.8, 2.2, "metalDark")
      .box("shaft", -0.6, 3.3, -0.6, 1.2, 9.5, 1.2, "baton").box("tip", -0.8, 12.8, -0.8, 1.6, 1.2, 1.6, "metalDark").done();
  },
  penitence() {   // 참회 (fan design): a club bound in thorns, a pale bone cross set in its head
    const b = new Builder("penitence").box("grip", -0.7, -1.5, -0.7, 1.4, 5, 1.4, "grip").box("pommel", -1, -2.4, -1, 2, 1, 2, "thorn")
      .box("shaft", -0.6, 3.5, -0.6, 1.2, 6, 1.2, "penWrap").box("head", -1.8, 9.5, -1.8, 3.6, 5, 3.6, "penWrap").box("cap", -1.3, 14.5, -1.3, 2.6, 1, 2.6, "thorn")
      .box("cross v", -0.4, 10, 1.8, 0.8, 4, 0.4, "bone").box("cross h", -1.3, 12, 1.8, 2.6, 0.8, 0.4, "bone");
    [[-2.6, 10.4, -0.4, 0.9, 0.9, 0.9], [1.8, 12.6, -0.5, 0.9, 0.9, 0.9], [-0.4, 11.4, -2.7, 0.9, 0.9, 0.9], [-2.5, 13.2, 0.6, 0.8, 0.8, 0.8], [1.8, 10.2, 0.9, 0.8, 0.8, 0.8], [0.5, 13.4, -2.6, 0.8, 0.8, 0.8]]
      .forEach(([x, y, z, w, h, d], i) => b.box(`thorn ${i}`, x, y, z, w, h, d, "thorn"));
    return b.done();
  },
};

// ---------------------------------------------------------------- abnormality: 버려진 살인마 (fan design, faces +z)
// a bound man on his knees in a worn straitjacket; his head is a block of riveted iron that he swings like a hammer
export function murderer() {
  const b = new Builder("murderer");
  b.group("root", [0, 0, 0]).group("torso", [0, 7, -1], "root").group("head", [0, 19, 1], "torso").group("armL", [-6, 17, 0], "torso").group("armR", [6, 17, 0], "torso");
  b.box("thigh L", -6, 0, -3, 5, 4, 10, "jacket", { g: "root" }).box("thigh R", 1, 0, -3, 5, 4, 10, "jacket", { g: "root" })
    .box("shin L", -6, 0, -9, 4.5, 3, 7, "strap", { g: "root" }).box("shin R", 1.5, 0, -9, 4.5, 3, 7, "strap", { g: "root" })
    .box("foot L", -5.6, 0, -11, 3.6, 2, 2.4, "flesh", { g: "root" }).box("foot R", 2, 0, -11, 3.6, 2, 2.4, "flesh", { g: "root" });
  b.box("hips", -6, 4, -4, 12, 4, 7, "jacket", { g: "torso" }).box("chest", -7, 8, -4.5, 14, 10, 8, "jacket", { g: "torso" })
    .box("strap 1", -7.2, 15, -4.7, 14.4, 1.4, 8.4, "strap", { g: "torso" }).box("strap 2", -7.2, 11.4, -4.7, 14.4, 1.4, 8.4, "strap", { g: "torso" }).box("strap 3", -6.2, 5.6, -4.2, 12.4, 1.2, 7.4, "strap", { g: "torso" })
    .box("buckle", -1.2, 11, 3.5, 2.4, 2.2, 0.5, "metal", { g: "torso" }).box("neck", -2, 18, -1.5, 4, 2, 4, "flesh", { g: "torso" })
    .box("rag L", -7.4, 4, -2, 1, 5, 3, "jacket", { g: "torso", r: [0, 0, 8], o: [-7, 9, 0] }).box("rag R", 6.4, 3, -3, 1, 6, 3, "jacket", { g: "torso", r: [0, 0, -8], o: [7, 9, 0] });
  // arms crossed and bound in front
  b.box("sleeve L", -9.4, 9, -3, 3, 8.6, 5, "jacket", { g: "armL" }).box("fore L", -8.4, 9, 2, 12, 3, 3, "jacket", { g: "armL" })
    .box("sleeve R", 6.4, 9, -3, 3, 8.6, 5, "jacket", { g: "armR" }).box("fore R", -3.6, 12.2, 2.6, 12, 3, 3, "jacket", { g: "armR" })
    .box("cuff L", 2.4, 8.8, 1.8, 1.6, 3.4, 3.4, "strap", { g: "armL" }).box("cuff R", -4, 12, 2.4, 1.6, 3.4, 3.4, "strap", { g: "armR" });
  // the iron head
  b.box("iron", -7, 19.5, -5.5, 14, 11, 12, "iron", { g: "head" }).box("iron brow", -7.4, 27, -5.9, 14.8, 2, 12.8, "ironDark", { g: "head" }).box("iron jaw", -6.4, 18.6, -4.4, 12.8, 1.4, 10.6, "ironDark", { g: "head" })
    .box("eye slit", -4.5, 24, 6.4, 9, 1.2, 0.3, "eye", { g: "head" }).box("eye glow", 1.2, 24.2, 6.5, 1.6, 0.8, 0.3, "lampRed", { g: "head" })
    .box("crack", 3, 20, 6.4, 0.8, 4, 0.3, "ironDark", { g: "head" }).box("rust 1", -7.2, 20, 2, 0.4, 5, 3, "rust", { g: "head" }).box("rust 2", 2, 30.4, -3, 4, 0.4, 5, "rust", { g: "head" });
  for (const [x, y] of [[-5.5, 21], [4.5, 21], [-5.5, 28], [4.5, 28]]) b.box("rivet", x, y, 6.4, 1.2, 1.2, 0.5, "metal", { g: "head" });
  return b.done();
}

// ---------------------------------------------------------------- facility sample: a corridor, one containment unit, a rest corner
export function facility() {
  const b = new Builder("facility"), H = 40, S = { solid: true };
  b.group("root", [0, 0, 0]).group("door", [120, 0, -2], "root");
  // floors and ceilings
  b.box("corridor floor", 0, -2, 0, 288, 2, 48, "floor").box("unit floor", 64, -2, -100, 112, 2, 100, "floorRoom")
    .box("corridor ceiling", -4, H, -4, 296, 2, 56, "ceiling", { ceil: true }).box("unit ceiling", 60, H, -104, 120, 2, 104, "ceiling", { ceil: true });
  // corridor walls (north wall has the unit's door and observation window)
  b.box("south wall", -4, 0, 48, 296, H, 4, "wall", { solid: true, cut: true }).box("west wall", -4, 0, 0, 4, H, 48, "wall", S).box("east wall", 288, 0, 0, 4, H, 48, "wallDark", S)
    .box("north wall a", -4, 0, -4, 116, H, 4, "wall", S).box("lintel", 112, 28, -4, 16, H - 28, 4, "wallDark").box("north wall b", 128, 0, -4, 8, H, 4, "wall", S)
    .box("window sill", 136, 0, -4, 32, 12, 4, "wall", S).box("window top", 136, 28, -4, 32, H - 28, 4, "wall").box("window glass", 136, 12, -2.6, 32, 16, 1.2, "glass", S)
    .box("north wall c", 168, 0, -4, 124, H, 4, "wall", S);
  // containment unit: padded walls
  b.box("unit west", 60, 0, -100, 4, H, 96, "pad", S).box("unit east", 176, 0, -100, 4, H, 96, "pad", S).box("unit north", 60, 0, -104, 120, H, 4, "pad", S)
    .box("unit south a", 64, 0, -5, 48, H, 1, "pad").box("unit south b", 128, 0, -5, 8, H, 1, "pad").box("unit south c", 168, 0, -5, 8, H, 1, "pad");
  // sliding door (group "door"), frame, hazard strip, warning lamp
  b.box("door L", 112, 0, -3, 8, 28, 2, "door", { g: "door" }).box("door R", 120, 0, -3, 8, 28, 2, "door", { g: "door" })
    .box("frame L", 110.5, 0, -4.5, 1.5, 29, 5.5, "metalDark").box("frame R", 128, 0, -4.5, 1.5, 29, 5.5, "metalDark").box("frame top", 110.5, 28, -4.5, 19, 1.5, 5.5, "metalDark")
    .box("hazard strip", 106, 0, 0, 28, 0.2, 7, "hazard").box("hazard in", 106, 0, -12, 28, 0.2, 7, "hazard")
    .box("warn base", 117, 32, 0, 6, 1.5, 3, "metalDark").box("warn lamp", 118, 33.5, 0, 4, 3, 2.6, "lampRed");
  // console by the door
  b.box("console post", 95, 0, 2, 3, 10, 3, "metalDark", S).box("console body", 91, 10, 1, 11, 6, 5, "metal").box("console screen", 92, 11, 5.6, 9, 4, 0.6, "screen", { r: [-18, 0, 0], o: [96.5, 11, 6] });
  // the abnormality's plate and chains
  b.box("plate", 104, 0, -74, 32, 0.6, 32, "metalDark").box("plate edge n", 104, 0.6, -74, 32, 0.2, 3, "hazard").box("plate edge s", 104, 0.6, -45, 32, 0.2, 3, "hazard")
    .box("chain L", 109, 14, -60, 1, 26, 1, "metalDark").box("chain R", 130, 14, -60, 1, 26, 1, "metalDark").box("drain", 150, 0, -30, 10, 0.2, 10, "metalDark")
    .box("camera arm", 168, 34, -98, 2, 2, 6, "metalDark").box("camera", 166, 30, -94, 6, 5, 7, "metal").box("camera eye", 168, 31.5, -87.2, 2, 2, 0.4, "lampRed");
  // ceiling lamps
  for (const [x, z] of [[40, 24], [144, 24], [250, 24], [120, -56]]) b.box("lamp", x - 6, H - 1.2, z - 3, 12, 1.2, 6, "lamp");
  // pipes, lockers, bench, crates
  b.box("pipe a", 0, 33, 45.5, 288, 2.5, 2.5, "pipe", { cut: true }).box("pipe b", 0, 29, 46, 180, 1.6, 2, "metal", { cut: true }).box("pipe down", 178, 0, 45.5, 2.5, 30, 2.5, "metal", { cut: true })
    .box("vent", 60, 30, 47, 20, 7, 1, "metalDark", { cut: true });
  for (let i = 0; i < 4; i++) b.box(`locker ${i}`, 196 + i * 9, 0, 40, 8.4, 26, 8, "locker", S).box(`locker vent ${i}`, 198 + i * 9, 20, 39.7, 4.4, 3, 0.4, "metalDark").box(`locker handle ${i}`, 203 + i * 9, 12, 39.6, 0.8, 3, 0.5, "metal");
  b.box("bench seat", 20, 6, 40, 44, 1.6, 7, "wood", S).box("bench leg a", 22, 0, 41, 2, 6, 5, "metalDark").box("bench leg b", 60, 0, 41, 2, 6, 5, "metalDark")
    .box("crate a", 270, 0, 34, 12, 12, 12, "wood", S).box("crate b", 272, 12, 36, 9, 9, 9, "wood").box("crate c", 256, 0, 38, 10, 8, 9, "wood", S);
  // regenerator (재생로): a glowing tube
  b.box("regen base", 240, 0, 4, 16, 3, 16, "metalDark", S).box("regen tube", 244, 3, 8, 8, 22, 8, "regen").box("regen cap", 242, 25, 6, 12, 3, 12, "metal").box("regen pipe", 247, 28, 11, 2, 12, 2, "metalDark");
  // elevator door at the east end
  b.box("lift frame", 287, 0, 12, 1.2, 30, 24, "metalDark").box("lift door a", 286.6, 0, 14, 1, 28, 10, "door").box("lift door b", 286.6, 0, 24, 1, 28, 10, "door").box("lift lamp", 286.4, 30.5, 22, 1, 2, 4, "lamp");
  b.m.lights = [
    { type: "spot", pos: [40, H - 2, 24], color: 0xffe2b0, power: 1.0, shadow: true }, { type: "spot", pos: [144, H - 2, 24], color: 0xffe2b0, power: 1.0, shadow: true },
    { type: "spot", pos: [250, H - 2, 24], color: 0xffe2b0, power: 0.8 }, { type: "spot", pos: [120, H - 2, -56], color: 0xd8e4ff, power: 1.1, shadow: true },
    { type: "point", pos: [120, 33, 6], color: 0xff3020, power: 0.9, blink: true, dist: 70 }, { type: "point", pos: [248, 14, 12], color: 0x50f0a0, power: 0.7, dist: 60 },
  ];
  b.m.signs = [{ text: "T-01-54", pos: [120, 36.4, 0.15], w: 18, h: 4.2, color: "#f0b429" }, { text: "지휘팀  1F", pos: [40, 30, 47.8], w: 26, h: 5, color: "#e8e6e0", ry: Math.PI }];
  return b.done();
}
