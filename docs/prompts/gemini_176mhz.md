# Gemini 요청용 — 1.76 MHz (T-06-27) 에셋

첨부: `docs/prompts/gemini_style_reference.png` (지금 게임 스프라이트를 8배로 키운 것: 직원, 거미봉오리, 버려진 살인마, 부서져 가는 갑옷, 열망하는 심장)
받은 이미지는 크기 맞춤·색 정리를 거쳐 게임에 넣습니다. 칸 수가 조금 어긋나도 괜찮습니다.

---

## 프롬프트 (그대로 복사)

```
You are making pixel-art game assets for a non-commercial fan game (top-down, 3/4 view, dark sci-fi facility).
Match the attached style reference exactly: tiny sprites, hard 1-pixel dark outlines (#1e1c28), flat shading with
2–3 tones per color, light from the top-left, muted dark palette. Do NOT copy any existing official artwork — design it new.

The subject is "1.76 MHz", an anomaly with NO physical body: it is a radio signal that shows up only as
room-filling static / signal interference, like a corrupted camera feed. When you listen, you hear a distress call,
explosions and screaming from a forgotten day of war. It fills people with sadness and rage.

STRICT OUTPUT RULES (for every image):
- True pixel art on an exact pixel grid. Draw each game pixel as a 10×10 block of one solid color.
- No anti-aliasing, no blur, no gradients, no glow, no dithering noise outside the grid, no text, no labels, no borders.
- Transparent background: export PNG with a real alpha channel; every pixel outside the art is fully transparent (alpha 0).
  Pixels inside the art are fully opaque (alpha 255) — no semi-transparent pixels, no shadows on the background.
- Animation frames: one row, left to right, equal size, no gaps, each frame aligned to the same grid.
- Palette for the static: #1e1c28, #3a3a48, #6a6a78, #a8a6b8, #e8e6f0, plus a few accent pixels of cyan #4fc8d0 and red #e8574a.
- Make one separate image per asset below.

ASSET 1 — containment idle loop (most important)
- 8 frames, each 32×32 game pixels (final strip 256×32 game pixels).
- A hovering, formless patch of TV static / radio interference about 26 px wide and 22 px tall, centered, slightly
  bottom-heavy so it reads as "standing" on the floor. Its edges break up into scattered loose noise pixels.
- Each frame: the grain pattern changes, 1–2 horizontal glitch bars slide (offset rows), a few cyan/red chromatic
  fringe pixels flicker at the edges.
- Frames 4–6 only: a very faint half-visible silhouette inside the static (a screaming face or raised hands), barely
  readable, then gone again. Must loop seamlessly from frame 8 back to frame 1.
- No outline around the whole shape (it is formless), but keep the darkest tones on its rim so it reads on a dark floor.

ASSET 2 — corridor interference tile (its ability: corrupted hallways that hurt the mind)
- 6 frames, each 16×16 game pixels (strip 96×16), SEAMLESSLY TILEABLE in all four directions in every frame.
- Sparse gray static grain with one bright horizontal scan bar that moves down 3 px per frame. Mostly empty
  (magenta) so it can be drawn at half opacity over a floor.

ASSET 3 — interference burst (one-shot effect when a hallway gets corrupted)
- 8 frames, each 32×32 game pixels (strip 256×32).
- A crackle of static that bursts outward from the center (frames 1–4), with a couple of jagged signal lines,
  then thins out and disappears (frames 5–8, last frame almost empty).

ASSET 4 — E.G.O suit "Noise" worn by the employee
- Use the small office employee in the style reference (13×15 game pixels, front view). Keep the head, hair, face
  and size EXACTLY the same; change only the body (rows 10–15 from the top).
- The suit is a long dark coat whose surface looks like frozen static: grays with scattered light specks, a few
  cyan/red glitch pixels, one darker horizontal "signal tear" across the chest.
- Output: 2 variations side by side, each 13×15 game pixels, plus a 16×16 icon of the coat alone (folded or on a hanger).

ASSET 5 — E.G.O gift "Noise" (a brooch)
- One icon 9×9 game pixels: a small round brooch shaped like an old radio tuning dial, dark metal rim (#1e1c28 outline),
  a tiny needle, static specks on the dial face, one cyan accent pixel.
- Also one 3×3 game-pixel micro version of the same brooch (how it will look pinned on the 13×15 employee's chest).

ASSET 6 (optional) — info-window portrait
- One still image, 48×48 game pixels: a larger, more detailed take on Asset 1 (same design), with the faint
  silhouette slightly more visible.
```

---

## 참고 (요청 시 메모)
- 원작 근거(wiki.gg): 1.76 MHz는 형체가 없고 카메라 화면에 잡히는 방을 채운 잡음으로만 보이는 TETH 환상체. E.G.O는 방어구 'Noise'와 기프트 'Noise'(브로치)뿐이고 무기는 없음.
- 에셋 2·3(복도 잠식·폭발 이펙트)은 PixelFX로도 만들 수 있습니다. Gemini 결과가 마음에 안 들면 PixelFX로 대신합니다.
- 브로치는 지금 기프트 칸(모자·눈·입)에 없는 새 칸이라, 넣을 때 '브로치' 칸을 함께 추가합니다.
