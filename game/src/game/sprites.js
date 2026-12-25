// Composes the 13x15 employee sprite at runtime from parts, so appearance can be customised freely.
const W = 13, H = 15;

export const HAIR_STYLES = [
  { id: "short", ko: "짧은 머리" }, { id: "side", ko: "옆 가르마" }, { id: "long", ko: "긴 머리" },
  { id: "bob", ko: "단발" }, { id: "pony", ko: "포니테일" }, { id: "twin", ko: "양갈래" },
  { id: "buzz", ko: "짧게 민 머리" }, { id: "bald", ko: "민머리" },
];
export const HAIR_COLORS = ["#42302c", "#1e1c22", "#6b4a2e", "#a0703c", "#d9b45a", "#e8e0d0", "#8a8a96", "#a8343a", "#d86a8c", "#5a8ad8", "#4aa876", "#7a52b8"];
export const SKIN_TONES = ["#f2ccb0", "#e8b896", "#d09a74", "#a8724e", "#7a5038", "#f4dccc"];
export const EYE_COLORS = ["#1e1c28", "#4a3020", "#2a5aa8", "#2a8a5a", "#a83030", "#8a6ad8", "#c89a2a", "#6a6a78"];
export const EYE_TYPES = [{ id: "dot", ko: "점" }, { id: "tall", ko: "세로" }, { id: "wide", ko: "가로" }];
export const MOUTHS = [{ id: "none", ko: "없음" }, { id: "dot", ko: "작은 입" }, { id: "open", ko: "벌린 입" }];

export function defaultLook() {
  return { hair: "short", hairColor: HAIR_COLORS[0], skin: SKIN_TONES[0], eyes: "dot", eyeColor: EYE_COLORS[0], mouth: "none", blush: true };
}
export function randomLook() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  return { hair: pick(HAIR_STYLES).id, hairColor: pick(HAIR_COLORS), skin: pick(SKIN_TONES), eyes: pick(EYE_TYPES).id, eyeColor: pick(EYE_COLORS), mouth: pick(MOUTHS).id, blush: Math.random() < 0.6 };
}

const OUT = "#1e1c28";
const HEAD = [
  "....OOOOO....",
  "...OSSSSSO...",
  "..OSSSSSSSO..",
  "..OSSSSSSSO..",
  "..OSSSSSSSO..",
  "..OSSSSSSSO..",
  "..OSSSSSSSO..",
  "..OSSSSSSSO..",
  "...OOSSSOO...",
];
// hair overlays for rows 0-8: '.' keep, 'x' hair, 'y' highlight, 'O' outline
const HAIR = {
  short: ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", "..OxxxxxxxO..", "...x.xx..x...", ".............", ".............", ".............", "............."],
  side:  ["....OOOOO....", "...OxxxxyO...", "..OxxxxyyxO..", "..OxxxxxxxO..", "...xxxx......", "...x.........", ".............", ".............", "............."],
  long:  ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", ".OxxxxxxxxxO.", ".Oxx.xx..xxO.", ".Ox.......xO.", ".Ox.......xO.", ".Ox.......xO.", ".OxOO...OOxO."],
  bob:   ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", ".OxxxxxxxxxO.", ".Oxxx.xx.xxO.", ".Ox.......xO.", ".OxO.....OxO.", "..O.......O..", "............."],
  pony:  ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxOO.", "..OxxxxxxxOxO", "...x.xx..xOxO", "..........OxO", "..........OxO", "...........O.", "............."],
  twin:  ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", "..OxxxxxxxO..", "OO.x.xx..x.OO", "OxO.......OxO", "OxO.......OxO", "OxO.......OxO", ".O.........O."],
  buzz:  ["....OOOOO....", "...OxxyxxO...", "..OxxxxxxxO..", ".............", ".............", ".............", ".............", ".............", "............."],
  bald:  [".............", "...O..y..O...", ".............", ".............", ".............", ".............", ".............", ".............", "............."],
};
const BODY = {
  standard: {
    rows: ["..OJjWRWjJO..", ".OSJJWRWJJSO.", ".OSJJJRJJJSO.", "..OJJJJJJJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#2e2e3a", j: "#4a4a5a", W: "#eeeef2", R: "#c42c34", P: "#24242e" },
  },
  penitence: {
    rows: ["..OAjWWWjAO..", ".OSAaJWJaASO.", ".OSJAAJAAJSO.", "..OJAAJAAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#2a3460", j: "#425084", W: "#eeeef2", A: "#7c2a28", a: "#a03e36", P: "#242a52" },
  },
  redeyes: {   // dark coat with red eye studs
    rows: ["..OJjWRWjJO..", ".OSJAJRJAJSO.", ".OSJJJRJJJSO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#1e1a22", j: "#3a2a34", W: "#2a2a30", R: "#e8302a", A: "#e8302a", P: "#161218" },
  },
  regret: {    // cream straitjacket with black straps
    rows: ["..OJjWWWjJO..", ".OSJAJJJAJSO.", ".OSAAAAAAASO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#d8c8a0", j: "#eadcb8", W: "#c8b890", A: "#2a2a30", P: "#5a5040" },
  },
  wingbeat: {  // 날갯짓 (요정의 축제): Gemini-drawn
    rows: ["..OABCCBADO..", ".OSDBBEBDDSO.", ".OSDABBBDDSO.", "..ODDBBDDDO..", "..OFFFOFFFO..", "..OOOO.OOOO.."],
    pal: { A: "#b4f2e8", B: "#76d4c8", C: "#d8f8f6", D: "#469994", E: "#4ab85c", F: "#24242e" },
  },
  soda: {      // 소다 (뚜껑 따인 웰치어스): Gemini-drawn
    rows: ["..OABCCCBAO..", ".OSBBDDBBBSO.", ".OSBBEEBBFSO.", "..OGBBBBBGO..", "..OHHHOHHHO..", "..OOOO.OOOO.."],
    pal: { A: "#b2b6c4", B: "#626672", C: "#7e828e", D: "#984caa", E: "#56c8d8", F: "#4e525e", G: "#e4c242", H: "#24242e" },
  },
  clerk: {     // 사무직: grey jacket over a light shirt
    rows: ["..OJjWWWjJO..", ".OSJJWNWJJSO.", ".OSJJJNJJJSO.", "..OJJJJJJJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#6a6878", j: "#8a8898", W: "#dcdae4", N: "#3a3a48", P: "#3a3846" },
  },
  noise: {     // 1.76 MHz 잡음: a coat of frozen static (Gemini-drawn, converted to rows)
    rows: ["..OABCBDBAO..", ".OSOOAOOAOSO.", ".OSBACBADESO.", "..OACBACBAO..", "..OFAOBOABO..", "..OOOO.OOOO.."],
    pal: { A: "#3a3a48", B: "#6a6a78", C: "#a8a6b8", D: "#e8e6f0", E: "#e8574a", F: "#4fc8d0" },
  },
  daredevil: { // rusted armour plates with a pale sash
    rows: ["..OJjWWWjJO..", ".OSJAJBJAJSO.", ".OSJJBJBJJSO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#5a2a30", j: "#7a3a40", W: "#c8c8d0", A: "#3a1a1e", B: "#e8b0c0", P: "#2a1a1e" },
  },
};
const FLAME = ["#3a6ae8", "#7ac8f0", "#f09a29", "#e8574a"];   // 북돋아진 용기 blue → 무모해진 용기 sky / orange / red
const GIFT_CROWN = ["...t..t..t...", "..TtTtTtTtT.."];

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = (c) => Math.max(0, Math.min(255, Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f))));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

// per-panic-type faces (original: each panic has its own look): eye colour, eye shape, mouth
const PANIC_FACE = {
  fortitude: { eye: "#d8282c", eyes: "tall", mouth: "grit", brow: true },     // 살해: bloodshot, gritted teeth, knit brows
  prudence: { eye: "#7a8aa8", eyes: "low", mouth: "frown", tear: true },      // 자살: hollow, downcast, tears
  temperance: { eye: "#b070e8", eyes: "wide", mouth: "open" },                // 배회: blank, wide, slack mouth
  justice: { eye: "#40d0d8", eyes: "tall", mouth: "grit", brow: true },       // 격리실 개방: glaring cyan
};
export const PANIC_LOOKS = Object.keys(PANIC_FACE);
// texture set of one employee: stand + two walking frames for each look, one dead frame
export const EMP_LOOKS = ["normal", "panic", ...PANIC_LOOKS.map((t) => `panic_${t}`), "dead"];
export function buildEmpTextures(textures, prefix, m) {
  for (const st of EMP_LOOKS) for (const step of st === "dead" ? [0] : [0, 1, 2]) {
    const k = `${prefix}_${st}${step ? `_w${step}` : ""}`;
    if (textures.exists(k)) textures.remove(k);
    textures.addCanvas(k, drawEmployee(m.look, m.suit || "standard", m.gifts || null, st, m.armorStage || 0, step));
  }
}
// texture key for this moment: look by panic type, walking frames stand → left step → stand → right step
export function empFrame(prefix, { dead, panicType, moving, time, period = 170 }) {
  if (dead) return `${prefix}_dead`;
  const base = panicType ? (PANIC_FACE[panicType] ? `panic_${panicType}` : "panic") : "normal";
  if (!moving) return `${prefix}_${base}`;
  const f = Math.floor(time / period) % 4;
  return `${prefix}_${base}${f === 0 ? "_w1" : f === 2 ? "_w2" : ""}`;
}

/** state: "normal" | "panic" | "panic_<type>" | "dead"; step: 0 stand, 1/2 walking frames */
export function drawEmployee(look, suit = "standard", gifts = null, state = "normal", armorStage = 0, step = 0) {
  const pType = state.startsWith("panic_") ? state.slice(6) : state === "panic" ? "fortitude" : null;
  const face = pType ? PANIC_FACE[pType] : null;
  if (face) state = "panic";
  const g = typeof gifts === "string" ? { hat: gifts } : gifts || {};
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const px = (x, y, col) => { if (x < 0 || y < 0 || x >= W || y >= H) return; if (!col) ctx.clearRect(x, y, 1, 1); else { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); } };
  const hair = look.hairColor, hairHi = shade(hair, 0.28), skin = look.skin, skinSh = shade(skin, -0.15);
  HEAD.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "O") px(x, y, OUT); else if (ch === "S") px(x, y, skin); }));
  (HAIR[look.hair] || HAIR.short).forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === "x") px(x, y, hair); else if (ch === "y") px(x, y, hairHi); else if (ch === "O") px(x, y, OUT);
  }));
  // face
  const eyeCol = face ? face.eye : state === "dead" ? "#6a6a78" : look.eyeColor;
  const eyes = face ? face.eyes : look.eyes;
  const E = (x, y) => px(x, y, eyeCol);
  if (state === "dead") { E(4, 6); E(8, 6); px(4, 5, skinSh); px(8, 5, skinSh); }
  else if (eyes === "tall") { E(4, 5); E(4, 6); E(8, 5); E(8, 6); }
  else if (eyes === "low") { E(4, 7); E(8, 7); px(4, 6, skinSh); px(8, 6, skinSh); }
  else if (eyes === "wide") { E(4, 6); E(5, 6); E(7, 6); E(8, 6); }
  else { E(4, 6); E(8, 6); }
  if (look.blush && state === "normal") { px(3, 7, "#e07a7a"); px(9, 7, "#e07a7a"); }
  if (face) {
    if (face.brow) { px(3, 4, OUT); px(5, 4, OUT); px(7, 4, OUT); px(9, 4, OUT); }
    if (face.tear) { px(4, 8, "#9ad0f0"); px(8, 8, "#9ad0f0"); }
    if (face.mouth === "grit") { px(5, 8, OUT); px(6, 8, "#e8e0d0"); px(7, 8, OUT); }
    else if (face.mouth === "frown") { px(5, 8, OUT); px(6, 7, OUT); px(7, 8, OUT); }
    else { px(6, 7, OUT); px(6, 8, OUT); }
  }
  else if (look.mouth === "dot") px(6, 7, shade(skin, -0.45));
  else if (look.mouth === "open") { px(6, 7, "#6a2028"); }
  // body
  const b = BODY[suit] || BODY.standard;
  b.rows.forEach((r, i) => [...r].forEach((ch, x) => {
    const y = 9 + i;
    if (ch === "O") px(x, y, OUT); else if (ch === "S") px(x, y, skin); else if (b.pal[ch]) px(x, y, b.pal[ch]);
  }));
  // walking: one foot forward (out by a pixel), the other lifted
  if (step) {
    const fy = 9 + b.rows.length - 1, [fwd, back] = step === 1 ? [[1, 2], [10, 11]] : [[11, 10], [2, 1]];
    px(fwd[0], fy, OUT); px(back[0], fy, null); if (step === 1) px(9, fy, null); else px(3, fy, null);
  }
  if (g.hat === "penitence") GIFT_CROWN.forEach((r, i) => [...r].forEach((ch, x) => { if (ch === "T") px(x, 1 + i, "#843024"); if (ch === "t") px(x, 1 + i, "#541c18"); }));
  if (g.hat === "armor") { const f = FLAME[Math.min(3, armorStage)]; px(6, 0, f); px(5, 1, f); px(6, 1, "#fff6c8"); px(7, 1, f); }
  if (g.eye === "redeyes" && state !== "dead") { px(4, 6, "#e8302a"); px(8, 6, "#e8302a"); }
  if (g.brooch === "noise") [["#1e1c28", "#6a6a78", "#1e1c28"], ["#6a6a78", "#4fc8d0", "#a8a6b8"], ["#1e1c28", "#a8a6b8", "#1e1c28"]].forEach((r, i) => r.forEach((c, j) => px(7 + j, 10 + i, c)));   // 노이즈 brooch on the chest
  if (g.hand === "wingbeat") { px(0, 10, "#d8f8f6"); px(12, 10, "#d8f8f6"); px(0, 11, "#7ee8f0"); px(12, 11, "#7ee8f0"); }   // 날갯짓: tiny wings at the hands (Gemini)
  if (g.mouth2 === "soda") { px(10, 7, "#b2b6c4"); px(11, 7, "#eceef4"); px(10, 8, "#984caa"); px(11, 8, "#56c8d8"); }   // 소다: a can held up (Gemini)
  if (g.mouth === "regret") { px(5, 7, "#2a2a30"); px(6, 7, "#d8c8a0"); px(7, 7, "#2a2a30"); }
  return c;
}

export function previewURL(look, suit, gifts, scale = 4, armorStage = 0) {
  const src = drawEmployee(look, suit, gifts, "normal", armorStage);
  const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale;
  const ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL();
}
