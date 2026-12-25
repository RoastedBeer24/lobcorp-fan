# Gemini 요청용 — 오래전의 믿음과 약속 (T-09-97)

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

The subject is "Old Faith and Promise" (ZAYIN class, a tool): a hanging bubble-like glass orb held between two marble chameleons made of jigsaw-puzzle pieces, each with one rhombus eye; one clings to the ceiling ropes above, one below.

ASSET 1 — containment sprite (still, about 24×28 game pixels, max 32×32)
- a hanging bubble-like glass orb held between two marble chameleons made of jigsaw-puzzle pieces, each with one rhombus eye; one clings to the ceiling ropes above, one below.
- It sits in the middle of its containment room, seen from the 3/4 top-down view, feet/base at the bottom of the canvas.
- It is a tool, so it should read as an object/device first.

ASSET 2 — info-window portrait
- One still image, 48×48 game pixels: a larger, more detailed take on Asset 1 (same design).
```
