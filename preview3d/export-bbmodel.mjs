// Writes the block models as Blockbench files (bbmodel/*.bbmodel): cubes, groups with pivots, and one texture atlas
// of the 16×16 material tiles. Faces bigger than a tile show the tile stretched in Blockbench (the viewer repeats it).
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { MAT_NAMES, tile } from "./tex.js";
import { facility, employee, murderer, WEAPONS } from "./models.js";

const COLS = 8, ROWS = Math.ceil(MAT_NAMES.length / COLS), AW = COLS * 16, AH = ROWS * 16;
function png(w, h, rgba) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const atlas = new Uint8Array(AW * AH * 4);
MAT_NAMES.forEach((n, i) => { const t = tile(n), ox = (i % COLS) * 16, oy = Math.floor(i / COLS) * 16; for (let y = 0; y < 16; y++) atlas.set(t.subarray(y * 64, y * 64 + 64), ((oy + y) * AW + ox) * 4); });
const atlasUrl = `data:image/png;base64,${png(AW, AH, atlas).toString("base64")}`;

function bbmodel(model) {
  const elements = model.cubes.map((c) => {
    const i = MAT_NAMES.indexOf(c.m), ox = (i % COLS) * 16, oy = Math.floor(i / COLS) * 16, w = c.t[0] - c.f[0], h = c.t[1] - c.f[1], d = c.t[2] - c.f[2];
    const uv = (a, b) => ({ uv: [ox, oy, ox + Math.min(16, a), oy + Math.min(16, b)], texture: 0 });
    return { name: c.n, type: "cube", uuid: randomUUID(), from: c.f, to: c.t, origin: c.o || [(c.f[0] + c.t[0]) / 2, (c.f[1] + c.t[1]) / 2, (c.f[2] + c.t[2]) / 2], rotation: c.r || [0, 0, 0], color: i % 8, _g: c.g || null,
      faces: { north: uv(w, h), south: uv(w, h), east: uv(d, h), west: uv(d, h), up: uv(w, d), down: uv(w, d) } };
  });
  const nodes = {}; for (const [g, def] of Object.entries(model.groups)) nodes[g] = { name: g, origin: def.pivot, uuid: randomUUID(), isOpen: true, children: [] };
  const outliner = [];
  for (const [g, def] of Object.entries(model.groups)) (def.parent && nodes[def.parent] ? nodes[def.parent].children : outliner).push(nodes[g]);
  for (const e of elements) { (e._g && nodes[e._g] ? nodes[e._g].children : outliner).push(e.uuid); delete e._g; }
  return { meta: { format_version: "4.10", model_format: "free", box_uv: false }, name: model.name, resolution: { width: AW, height: AH }, elements, outliner,
    textures: [{ name: "materials.png", uuid: randomUUID(), source: atlasUrl, width: AW, height: AH, uv_width: AW, uv_height: AH }] };
}
const all = [facility(), murderer(), employee({ name: "employee_standard" }), employee({ name: "employee_penitence", suit: "penitence", weapon: "penitence", crown: true, hair: "long", hairMat: "hairBlonde" }), WEAPONS.baton(), WEAPONS.penitence()];
for (const m of all) { writeFileSync(new URL(`./bbmodel/${m.name}.bbmodel`, import.meta.url), JSON.stringify(bbmodel(m))); console.log(m.name, m.cubes.length, "cubes"); }
