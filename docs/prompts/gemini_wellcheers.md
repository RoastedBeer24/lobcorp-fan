# Gemini 요청용 — 뚜껑 따인 웰치어스 (F-05-52)

첨부: `docs/prompts/gemini_style_reference.png` (지금 게임 스프라이트 8배)
받은 이미지는 크기·색을 정리해서 게임에 넣습니다. 이펙트(능력 연출)는 PixelFX로 만듭니다.

---

## 프롬프트 (그대로 복사)

```
You are making pixel-art game assets for a non-commercial fan game (top-down, 3/4 view, dark sci-fi facility).
Match the attached style reference exactly: tiny sprites, hard 1-pixel dark outlines (#1e1c28), flat shading with 2–3 tones
per color, light from the top-left, muted palette. Do NOT copy any existing official artwork — design it new from the
description below.

STRICT OUTPUT RULES (for every image):
- True pixel art on an exact pixel grid. Give each image twice: at 1× (true size) and at 10× (each game pixel a 10×10 block).
- Transparent background: PNG with a real alpha channel; every pixel outside the art fully transparent (alpha 0), every
  pixel of the art fully opaque (alpha 255). No semi-transparent pixels, no shadow on the ground, no glow halos.
- No anti-aliasing, blur, gradients, dithering noise, text, labels or borders.
- Animation frames: one row, left to right, equal size, no gaps, all frames on the same grid.
- One separate image per asset below.

The subject is "Opened Can of WellCheers" (ZAYIN class): a flashy grey soda vending machine with a can slot, and two humanoid shrimp fishermen in grey overalls and yellow rubber boots standing beside it.

ASSET 1 — containment sprite (still, about 24×28 game pixels, max 32×32)
- a flashy grey soda vending machine with a can slot, and two humanoid shrimp fishermen in grey overalls and yellow rubber boots standing beside it.
- It sits in the middle of its containment room, seen from the 3/4 top-down view, feet/base at the bottom of the canvas.

ASSET 2 — info-window portrait
- One still image, 48×48 game pixels: a larger, more detailed take on Asset 1 (same design).

ASSET 3 — E.G.O weapon "소다" (ZAYIN, RED damage, 권총)
- A small pistol seen from the side, about 10×8 game pixels, barrel pointing right.
- Clearly made from this abnormality (a flashy grey soda vending machine with a can slot); accent color hint: green for its risk level.

ASSET 4 — E.G.O suit "소다" worn by the employee
- Use the small office employee in the style reference (13×15 game pixels, front view). Keep head, hair, face and size EXACTLY;
  change only the body (rows 10–15 from the top). Keep the legs/feet row as it is.
- The suit is clearly derived from this abnormality (a flashy grey soda vending machine with a can slot).
- Output: 2 variations side by side (each 13×15), plus a 16×16 icon of the suit alone.

ASSET 5 — E.G.O gift "소다" (mouth2)
- One 9×9 game-pixel item icon.
- Plus the micro version as it appears on the 13×15 employee: a 2×2 item held up beside the mouth, on the right (x 10, rows 7–8). Draw it on a copy of the employee so the placement is clear.
```
