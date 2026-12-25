#!/usr/bin/env node
// Writes a Gemini request (docs/prompts/gemini_<id>.md) for an abnormality's art, straight from src/data/abnos.js.
//   node tools/gemini-prompt.mjs fairy_festival wellcheers old_faith
// What it asks for follows the data: containment sprite (+ loop if data.anim), portrait, E.G.O weapon / suit / gift
// (only those the abnormality has), a breach sheet if it breaches. The look comes from data.art (English, a description
// to design from — never a copy of official art). Common rules (transparent background, grid, palette) are shared.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), docs = join(here, "..", "..", "docs", "prompts");
const { ABNOS, GIFT_DEFS } = await import(join(here, "..", "src", "data", "abnos.js"));

const RISK_COLOR = { ZAYIN: "green", TETH: "blue", HE: "yellow", WAW: "purple", ALEPH: "red" };
const SLOT_SPEC = {
  hat: "a 13×3 game-pixel piece sitting on top of the head (rows 1–3)",
  eye: "2–4 pixels over the eyes (row 6)",
  mouth: "a 3×2 piece over the mouth (row 7–8)",
  mouth2: "a 2×2 item held up beside the mouth, on the right (x 10, rows 7–8)",
  brooch: "a 3×3 badge on the right chest (x 7–9, rows 10–12)",
  hand: "1–2 pixels at each hand (x 0 and x 12, rows 10–11)",
};
const COMMON = `You are making pixel-art game assets for a non-commercial fan game (top-down, 3/4 view, dark sci-fi facility).
Match the attached style reference exactly: tiny sprites, hard 1-pixel dark outlines (#1e1c28), flat shading with 2–3 tones
per color, light from the top-left, muted palette. Do NOT copy any existing official artwork — design it new from the
description below.

STRICT OUTPUT RULES (for every image):
- True pixel art on an exact pixel grid. Give each image twice: at 1× (true size) and at 10× (each game pixel a 10×10 block).
- Transparent background: PNG with a real alpha channel; every pixel outside the art fully transparent (alpha 0), every
  pixel of the art fully opaque (alpha 255). No semi-transparent pixels, no shadow on the ground, no glow halos.
- No anti-aliasing, blur, gradients, dithering noise, text, labels or borders.
- Animation frames: one row, left to right, equal size, no gaps, all frames on the same grid.
- One separate image per asset below.`;

function assets(D) {
  const out = [], tool = !!D.tool;
  out.push(`ASSET 1 — containment sprite${D.anim ? ` (idle loop, ${D.anim.frames} frames of ${D.anim.w}×${D.anim.h})` : " (still, about 24×28 game pixels, max 32×32)"}
- ${D.art}.
- It sits in the middle of its containment room, seen from the 3/4 top-down view, feet/base at the bottom of the canvas.${tool ? "\n- It is a tool, so it should read as an object/device first." : ""}`);
  out.push(`ASSET 2 — info-window portrait
- One still image, 48×48 game pixels: a larger, more detailed take on Asset 1 (same design).`);
  const e = D.ego;
  if (e?.weapon) {
    const gun = /권총|pistol/i.test(e.weapon.kind);
    out.push(`ASSET 3 — E.G.O weapon "${e.weapon.name}" (${e.weapon.risk}, ${e.weapon.type} damage, ${e.weapon.kind})
- ${gun ? "A small pistol seen from the side, about 10×8 game pixels, barrel pointing right." : "A one-handed weapon held upright, about 9–10 game pixels wide and 16–20 tall, handle at the bottom."}
- Clearly made from this abnormality (${D.art.split(",")[0]}); accent color hint: ${RISK_COLOR[e.weapon.risk]} for its risk level.`);
  }
  if (e?.suit) out.push(`ASSET ${e.weapon ? 4 : 3} — E.G.O suit "${e.suit.name}" worn by the employee
- Use the small office employee in the style reference (13×15 game pixels, front view). Keep head, hair, face and size EXACTLY;
  change only the body (rows 10–15 from the top). Keep the legs/feet row as it is.
- The suit is clearly derived from this abnormality (${D.art.split(",")[0]}).
- Output: 2 variations side by side (each 13×15), plus a 16×16 icon of the suit alone.`);
  if (e?.gift) {
    const gd = GIFT_DEFS[e.gift.id], spec = SLOT_SPEC[gd?.slot] || "a tiny piece on the employee";
    out.push(`ASSET ${2 + (e.weapon ? 1 : 0) + (e.suit ? 1 : 0) + 1} — E.G.O gift "${e.gift.name}" (${gd?.slot || e.gift.slot})
- One 9×9 game-pixel item icon.
- Plus the micro version as it appears on the 13×15 employee: ${spec}. Draw it on a copy of the employee so the placement is clear.`);
  }
  if (D.breach) out.push(`ASSET ${out.length + 1} — breach sprite sheet
- The abnormality loose in the hallway: crawl/walk 7 frames, wind-up 5, attack 4, defeat 7 — one row, equal frames (about 36×33 each).`);
  return out;
}

const ids = process.argv.slice(2); if (!ids.length) { console.error("usage: node tools/gemini-prompt.mjs <abnormality id>..."); process.exit(1); }
mkdirSync(docs, { recursive: true });
for (const id of ids) {
  const D = ABNOS[id]; if (!D) { console.error(`unknown id: ${id}`); continue; }
  if (!D.art) { console.error(`${id}: add an English "art" description to its data first`); continue; }
  const md = `# Gemini 요청용 — ${D.name_ko} (${D.code})

첨부: \`docs/prompts/gemini_style_reference.png\` (지금 게임 스프라이트 8배)
받은 이미지는 크기·색을 정리해서 게임에 넣습니다. 이펙트(능력 연출)는 PixelFX로 만듭니다.

---

## 프롬프트 (그대로 복사)

\`\`\`
${COMMON}

The subject is "${D.name_en}" (${D.risk} class${D.tool ? ", a tool" : ""}): ${D.art}.

${assets(D).join("\n\n")}
\`\`\`
`;
  writeFileSync(join(docs, `gemini_${id}.md`), md);
  console.log(`docs/prompts/gemini_${id}.md`);
}
