// Composes the 13x15 employee sprite at runtime from parts, so appearance can be customised freely.
const W = 13, H = 15;

export const HAIR_STYLES = [
  { id: "short", ko: "짧은 머리" }, { id: "side", ko: "옆 가르마" }, { id: "center", ko: "가운데 가르마" }, { id: "messy", ko: "부스스" },
  { id: "spiky", ko: "삐죽" }, { id: "curly", ko: "곱슬" }, { id: "afro", ko: "아프로" }, { id: "mohawk", ko: "모히칸" },
  { id: "long", ko: "긴 머리" }, { id: "wavy", ko: "긴 웨이브" }, { id: "hime", ko: "일자 앞머리" }, { id: "longbang", ko: "눈 가린 앞머리" },
  { id: "bob", ko: "단발" }, { id: "pony", ko: "포니테일" }, { id: "sidepony", ko: "옆 포니테일" }, { id: "braid", ko: "땋은 머리" },
  { id: "twin", ko: "양갈래" }, { id: "bun", ko: "올림머리" }, { id: "buzz", ko: "짧게 민 머리" }, { id: "bald", ko: "민머리" },
];
export const HAIR_COLORS = ["#42302c", "#1e1c22", "#6b4a2e", "#a0703c", "#d9b45a", "#e8e0d0", "#8a8a96", "#a8343a", "#d86a8c", "#5a8ad8", "#4aa876", "#7a52b8"];
export const SKIN_TONES = ["#f2ccb0", "#e8b896", "#d09a74", "#a8724e", "#7a5038", "#f4dccc"];
export const EYE_COLORS = ["#1e1c28", "#4a3020", "#2a5aa8", "#2a8a5a", "#a83030", "#8a6ad8", "#c89a2a", "#6a6a78"];
export const EYE_TYPES = [{ id: "dot", ko: "점" }, { id: "tall", ko: "세로" }, { id: "wide", ko: "가로" }, { id: "big", ko: "큰 눈" },
  { id: "sharp", ko: "날카로운" }, { id: "sleepy", ko: "졸린" }, { id: "closed", ko: "감은 눈" }, { id: "shine", ko: "반짝" }];
export const BROWS = [{ id: "none", ko: "없음" }, { id: "thin", ko: "얇은" }, { id: "thick", ko: "굵은" }, { id: "angry", ko: "치켜뜬" }, { id: "worried", ko: "처진" }];
export const MOUTHS = [{ id: "none", ko: "없음" }, { id: "dot", ko: "작은 입" }, { id: "open", ko: "벌린 입" }, { id: "smile", ko: "미소" },
  { id: "frown", ko: "시무룩" }, { id: "cat", ko: "고양이 입" }, { id: "grin", ko: "이 드러낸" }];
export const BEARDS = [{ id: "none", ko: "없음" }, { id: "stubble", ko: "까칠한 수염" }, { id: "mustache", ko: "콧수염" }, { id: "goatee", ko: "염소수염" }, { id: "full", ko: "덥수룩한 수염" }];
export const FACE_ACC = [{ id: "none", ko: "없음" }, { id: "glasses", ko: "안경" }, { id: "shades", ko: "선글라스" }, { id: "monocle", ko: "외눈 안경" },
  { id: "eyepatch", ko: "안대" }, { id: "mask", ko: "마스크" }, { id: "bandage", ko: "반창고" }];
export const HEAD_ACC = [{ id: "none", ko: "없음" }, { id: "hairpin", ko: "머리핀" }, { id: "ribbon", ko: "리본" }, { id: "headband", ko: "머리띠" },
  { id: "flower", ko: "꽃" }, { id: "earring", ko: "귀걸이" }];
export const ACC_COLORS = ["#e8574a", "#f0b429", "#4fd17a", "#4fc8d0", "#5a8ad8", "#a070d8", "#e070a8", "#e8e6e0", "#1e1c28"];
export const TIE_COLORS = ["#c42c34", "#2a4a8a", "#2a6a4a", "#6a2a6a", "#1e1c28", "#c89a2a", "#8a8a96"];
const HEX = /^#[0-9a-f]{6}$/i;
const ids = (list) => list.map((o) => o.id);
// every field of a look, checked (saves from older versions, and looks sent by guests, are filled in / cleaned)
export function sanitizeLook(l = {}) {
  const d = defaultLook(), one = (v, list, def) => (ids(list).includes(v) ? v : def), col = (v, def) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : def);
  return {
    hair: one(l.hair, HAIR_STYLES, d.hair), hairColor: col(l.hairColor, d.hairColor), hairHi: l.hairHi ? col(l.hairHi, null) : null,
    skin: col(l.skin, d.skin), eyes: one(l.eyes, EYE_TYPES, d.eyes), eyeColor: col(l.eyeColor, d.eyeColor),
    brows: one(l.brows, BROWS, d.brows), mouth: one(l.mouth, MOUTHS, d.mouth), beard: one(l.beard, BEARDS, d.beard),
    face: one(l.face, FACE_ACC, d.face), head: one(l.head, HEAD_ACC, d.head), accColor: col(l.accColor, d.accColor),
    tie: col(l.tie, d.tie), blush: !!l.blush,
  };
}

export function defaultLook() {
  return { hair: "short", hairColor: HAIR_COLORS[0], hairHi: null, skin: SKIN_TONES[0], eyes: "dot", eyeColor: EYE_COLORS[0], brows: "none", mouth: "none",
    beard: "none", face: "none", head: "none", accColor: ACC_COLORS[0], tie: TIE_COLORS[0], blush: true };
}
export function randomLook() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const maybe = (p, list) => (Math.random() < p ? pick(list.slice(1)).id : "none");
  return { hair: pick(HAIR_STYLES).id, hairColor: pick(HAIR_COLORS), hairHi: null, skin: pick(SKIN_TONES), eyes: pick(EYE_TYPES).id, eyeColor: pick(EYE_COLORS),
    brows: maybe(0.5, BROWS), mouth: pick(MOUTHS).id, beard: maybe(0.15, BEARDS), face: maybe(0.2, FACE_ACC), head: maybe(0.2, HEAD_ACC),
    accColor: pick(ACC_COLORS), tie: Math.random() < 0.6 ? TIE_COLORS[0] : pick(TIE_COLORS), blush: Math.random() < 0.6 };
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
  center:   ["....OOOOO....", "...OxxOxxO...", "..OxyxOxyxO..", "..OxxxOxxxO..", "..Oxx...xxO..", "..Ox.....xO..", ".............", ".............", "............."],
  messy:    ["..O.OOOOO.O..", "..OxOxyxOxO..", "..OxxyyxxxO..", ".OxxxxxxxxxO.", "..xx.xxx.xx..", ".............", ".............", ".............", "............."],
  spiky:    ["..O.O.O.O.O..", "..OxOxOxOxO..", "..OxxyyxxxO..", "..OxxxxxxxO..", "...x.xx..x...", ".............", ".............", ".............", "............."],
  curly:    ["...OOOOOOO...", "..OxyxxyxxO..", ".OxxyxxxyxxO.", ".OxxxxxxxxxO.", ".Ox.x.x.x.xO.", ".Ox.......xO.", "..O.......O..", ".............", "............."],
  afro:     ["..OOOOOOOOO..", ".OxxyxxxyxxO.", "OxxyyxxxyyxxO", "OxxxxxxxxxxxO", "Oxx.......xxO", "Oxx.......xxO", ".Ox.......xO.", "..O.......O..", "............."],
  mohawk:   [".....OOO.....", "....OxyxO....", "...OxxyxxO...", "..OO.xxx.OO..", ".............", ".............", ".............", ".............", "............."],
  wavy:     ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", ".OxxxxxxxxxO.", ".Oxx.xx..xxO.", "Ox.........xO", ".Ox.......xO.", "Ox.........xO", ".OxO.....OxO."],
  hime:     ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", ".OxxxxxxxxxO.", ".OxxxxxxxxxO.", ".Ox.......xO.", ".Ox.......xO.", ".Ox.......xO.", ".OxO.....OxO."],
  longbang: ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", "..OxxxxxxxO..", "..Oxxxxx..O..", "..Oxxxx......", "..Oxxx.......", ".............", "............."],
  sidepony: ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", ".OOxxxxxxxO..", "OxOx.xx..x...", "OxO..........", "OxO..........", ".O...........", "............."],
  braid:    ["....OOOOO....", "...OxxyxxO...", "..OxxyyxxxO..", "..OxxxxxxxOO.", "...x.xx..xOyO", "..........OxO", "..........OyO", "..........OxO", "...........O."],
  bun:      ["....OOOOO.OO.", "...OxxyxxOxyO", "..OxxyyxxxOxO", "..OxxxxxxxOO.", "...x.xx..x...", ".............", ".............", ".............", "............."],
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
    pal: { J: "#1e2a4a", j: "#34406a", W: "#eeeef2", A: "#6a2428", a: "#8a3434", P: "#1c2440" },
  },
  redeyes: {   // black cloak with red marks, a red tie
    rows: ["..OJjWRWjJO..", ".OSJAJRJAJSO.", ".OSJJJRJJJSO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#17131c", j: "#2a2430", W: "#eeeef2", R: "#c42c34", A: "#e8302a", P: "#121016" },
  },
  regret: {    // cream straitjacket with black straps
    rows: ["..OJjWWWjJO..", ".OSJAJJJAJSO.", ".OSAAAAAAASO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#cdbd9c", j: "#e0d2b4", W: "#eeeef2", A: "#1a1a20", P: "#1a1a20" },
  },
  wingbeat: {  // 날갯짓 (요정의 축제): Gemini-drawn
    rows: ["..OABCCBADO..", ".OSDBBEBDDSO.", ".OSDABBBDDSO.", "..ODDBBDDDO..", "..OFFFOFFFO..", "..OOOO.OOOO.."],
    pal: { A: "#b8c8c2", B: "#5ccab0", C: "#eeeef2", D: "#4ab89e", E: "#f4e020", F: "#4ab89e" },
  },
  soda: {      // 소다 (뚜껑 따인 웰치어스): Gemini-drawn
    rows: ["..OABCCCBAO..", ".OSBBDDBBBSO.", ".OSBBEEBBFSO.", "..OGBBBBBGO..", "..OHHHOHHHO..", "..OOOO.OOOO.."],
    pal: { A: "#c8721c", B: "#e08a2a", C: "#eeeef2", D: "#6a2ac8", E: "#f0c8f0", F: "#c8721c", G: "#e08a2a", H: "#2c2a78" },
  },
  clerk: {     // 사무직: grey jacket over a light shirt
    rows: ["..OJjWWWjJO..", ".OSJJWNWJJSO.", ".OSJJJNJJJSO.", "..OJJJJJJJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#6a6878", j: "#8a8898", W: "#dcdae4", N: "#3a3a48", P: "#3a3846" },
  },
  noise: {     // 1.76 MHz 잡음: a coat of frozen static (Gemini-drawn, converted to rows)
    rows: ["..OABCBDBAO..", ".OSOOAOOAOSO.", ".OSBACBADESO.", "..OACBACBAO..", "..OFAOBOABO..", "..OOOO.OOOO.."],
    pal: { A: "#5cb8a0", B: "#4a8a7c", C: "#e84a9a", D: "#3ad84a", E: "#7a3ac8", F: "#f0d040" },
  },
  daredevil: { // black armour with the red mark on the chest
    rows: ["..OJjWWWjJO..", ".OSJAJBJAJSO.", ".OSJJBJBJJSO.", "..OJAJJJAJO..", "..OPPPOPPPO..", "..OOOO.OOOO.."],
    pal: { J: "#1a1a20", j: "#2a2a34", W: "#eeeef2", A: "#2a2a34", B: "#d8282c", P: "#141418" },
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
  look = { ...defaultLook(), ...look };
  const hair = look.hairColor, hairHi = look.hairHi || shade(hair, 0.28), skin = look.skin, skinSh = shade(skin, -0.15), dark = shade(hair, -0.35);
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
  else if (eyes === "big") { E(4, 5); E(4, 6); E(3, 6); E(8, 5); E(8, 6); E(9, 6); px(4, 5, "#ffffff"); px(8, 5, "#ffffff"); }
  else if (eyes === "sharp") { E(3, 5); E(4, 6); E(9, 5); E(8, 6); }
  else if (eyes === "sleepy") { E(4, 6); E(5, 6); E(7, 6); E(8, 6); px(4, 5, OUT); px(5, 5, OUT); px(7, 5, OUT); px(8, 5, OUT); }
  else if (eyes === "closed") { px(3, 6, OUT); px(4, 5, OUT); px(5, 6, OUT); px(7, 6, OUT); px(8, 5, OUT); px(9, 6, OUT); }
  else if (eyes === "shine") { E(4, 6); E(8, 6); E(4, 5); E(8, 5); px(5, 5, "#ffffff"); px(9, 5, "#ffffff"); }
  else { E(4, 6); E(8, 6); }
  if (!face && state !== "dead") {   // brows
    const B = (x, y) => px(x, y, dark);
    if (look.brows === "thin") { B(4, 4); B(8, 4); }
    else if (look.brows === "thick") { B(3, 4); B(4, 4); B(5, 4); B(7, 4); B(8, 4); B(9, 4); }
    else if (look.brows === "angry") { B(3, 3); B(4, 4); B(5, 4); B(9, 3); B(8, 4); B(7, 4); }
    else if (look.brows === "worried") { B(3, 4); B(4, 4); B(5, 3); B(9, 4); B(8, 4); B(7, 3); }
  }
  // beard (under the mouth)
  if (look.beard === "stubble") [[4, 7], [6, 8], [8, 7], [5, 8], [7, 8]].forEach(([x, y]) => px(x, y, shade(skin, -0.3)));
  else if (look.beard === "mustache") [[4, 7], [5, 7], [7, 7], [8, 7]].forEach(([x, y]) => px(x, y, dark));
  else if (look.beard === "goatee") [[5, 8], [6, 8], [7, 8], [6, 7]].forEach(([x, y]) => px(x, y, dark));
  else if (look.beard === "full") [[3, 7], [9, 7], [4, 8], [5, 8], [6, 8], [7, 8], [8, 8], [3, 6], [9, 6]].forEach(([x, y]) => px(x, y, hair));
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
  else if (look.mouth === "smile") { px(5, 7, OUT); px(6, 8, OUT); px(7, 7, OUT); }
  else if (look.mouth === "frown") { px(5, 8, OUT); px(6, 7, OUT); px(7, 8, OUT); }
  else if (look.mouth === "cat") { px(4, 7, OUT); px(5, 8, OUT); px(6, 7, OUT); px(7, 8, OUT); px(8, 7, OUT); }
  else if (look.mouth === "grin") { px(5, 7, OUT); px(6, 7, "#f4f1e8"); px(7, 7, OUT); }
  // body
  const b = BODY[suit] || BODY.standard, pal = suit === "standard" || !BODY[suit] ? { ...b.pal, R: look.tie } : b.pal;   // the suit's tie takes the chosen colour
  b.rows.forEach((r, i) => [...r].forEach((ch, x) => {
    const y = 9 + i;
    if (ch === "O") px(x, y, OUT); else if (ch === "S") px(x, y, skin); else if (pal[ch]) px(x, y, pal[ch]);
  }));
  // accessories (face: glasses … ; head: hairpin …), not on the dead
  if (state !== "dead") {
    const A = look.accColor;
    if (look.face === "glasses") { [[3, 5], [5, 5], [3, 7], [5, 7], [7, 5], [9, 5], [7, 7], [9, 7], [6, 6]].forEach(([x, y]) => px(x, y, OUT)); }
    else if (look.face === "shades") { [[3, 6], [4, 6], [5, 6], [7, 6], [8, 6], [9, 6], [6, 6], [2, 6], [10, 6]].forEach(([x, y]) => px(x, y, "#141218")); px(4, 6, "#4a4a5a"); px(8, 6, "#4a4a5a"); }
    else if (look.face === "monocle") { [[7, 5], [9, 5], [7, 7], [9, 7], [8, 4], [10, 6], [10, 7]].forEach(([x, y]) => px(x, y, "#c89a2a")); }
    else if (look.face === "eyepatch") { [[7, 5], [8, 5], [9, 5], [7, 6], [8, 6], [9, 6]].forEach(([x, y]) => px(x, y, "#141218")); px(3, 4, "#141218"); px(10, 5, "#141218"); }
    else if (look.face === "mask") { [[3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [4, 8], [5, 8], [6, 8], [7, 8], [8, 8]].forEach(([x, y]) => px(x, y, A === "#1e1c28" ? "#e8e6e0" : A)); }
    else if (look.face === "bandage") { px(2, 7, "#f4e8d8"); px(3, 7, "#e8d0b8"); }
    if (look.head === "hairpin") { px(3, 2, A); px(4, 2, A); px(4, 3, shade(A, 0.4)); }
    else if (look.head === "ribbon") { px(8, 0, A); px(10, 0, A); px(9, 1, shade(A, -0.2)); px(8, 1, A); px(10, 1, A); }
    else if (look.head === "headband") { for (let x = 3; x <= 9; x++) px(x, 2, A); px(2, 3, A); px(10, 3, A); }
    else if (look.head === "flower") { px(9, 1, A); px(10, 2, A); px(9, 3, A); px(8, 2, A); px(9, 2, "#f0d860"); }
    else if (look.head === "earring") { px(2, 8, A); px(10, 8, A); }
  }
  // walking: one foot forward (out by a pixel), the other lifted
  if (step) {
    const fy = 9 + b.rows.length - 1, [fwd, back] = step === 1 ? [[1, 2], [10, 11]] : [[11, 10], [2, 1]];
    px(fwd[0], fy, OUT); px(back[0], fy, null); if (step === 1) px(9, fy, null); else px(3, fy, null);
  }
  if (g.hat === "penitence") GIFT_CROWN.forEach((r, i) => [...r].forEach((ch, x) => { if (ch === "T") px(x, 1 + i, "#843024"); if (ch === "t") px(x, 1 + i, "#541c18"); }));
  if (g.hat === "armor") { const f = FLAME[Math.min(3, armorStage)]; px(6, 0, f); px(5, 1, f); px(6, 1, "#fff6c8"); px(7, 1, f); }
  if (g.eye === "redeyes" && state !== "dead") { px(4, 6, "#8a8c9c"); px(8, 6, "#8a8c9c"); px(5, 6, "#1e1c28"); px(6, 6, "#1e1c28"); px(7, 6, "#1e1c28"); }   // 적안: grey-lensed glasses
  if (g.brooch === "noise") [["#1e1c28", "#6a6a78", "#1e1c28"], ["#6a6a78", "#4fc8d0", "#a8a6b8"], ["#1e1c28", "#a8a6b8", "#1e1c28"]].forEach((r, i) => r.forEach((c, j) => px(7 + j, 10 + i, c)));   // 노이즈 brooch on the chest
  if (g.hand === "wingbeat") { px(0, 10, "#d8f8f6"); px(12, 10, "#d8f8f6"); px(0, 11, "#7ee8f0"); px(12, 11, "#7ee8f0"); }   // 날갯짓: tiny wings at the hands (Gemini)
  if (g.mouth2 === "soda") { px(5, 8, "#1e1c28"); px(7, 8, "#1e1c28"); }   // 소다: a can held up (Gemini)
  if (g.mouth === "regret") { px(5, 7, "#2a2a30"); px(6, 7, "#d8c8a0"); px(7, 7, "#2a2a30"); }
  return c;
}

export function previewURL(look, suit, gifts, scale = 4, armorStage = 0) {
  const src = drawEmployee(look, suit, gifts, "normal", armorStage);
  const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale;
  const ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL();
}
