# 회수반 (가제)

공포 익스트랙션. 다섯 명이 버려진 지하 환승시설에 내려가 물자를 회수하고 승강기로 돌아온다. 오리지널 설정·이형체.

- `src/sim/` — 규칙. 화면을 모르므로 브라우저와 서버 어디서나 돈다. 이형체는 `ents/`에 한 파일씩 (`index.js`에 등록).
- `src/view/` — Three.js 화면. 상태를 읽기만 한다. 모양과 그림은 전부 `models/`(Blockbench)와 `public/assets/fx/`(PixelFX)에서 읽고, 코드는 배치와 빛만 맡는다.
- `models/*.bbmodel` — **Blockbench 원본.** Blockbench(5.x)에서 열어 고치고 저장한 뒤 다시 빌드하면 게임에 반영된다.
  - 16칸 = 1 m, 앞은 북쪽(−z). 그룹 이름과 동작 이름은 게임이 찾아 쓰므로 바꾸지 않는다 (`tests/models.mjs`가 확인).
  - 텍스처 이름의 끝이 재질이다: `_matte` `_metal` `_gloss` `_glow` `_satin` `_water`, 요원 색을 입는 `_accent` `_accentglow`.
  - `env_*`는 시설 조각이다: 칸 하나가 1.5 m, 벽은 방으로 2.5 cm 넘게 튀어나오지 않는다. 물 그림은 PixelFX가 그린 16장짜리 움직이는 텍스처다.
  - `tools/bb/make.mjs` 초안을 Blockbench 웹앱 안에서 만든다. 이미 있는 파일은 `--force` 없이는 덮어쓰지 않는다.
  - `tools/bb/verify.mjs` 모든 파일을 Blockbench에서 다시 열어 게임과 같은 자세인지 대조한다.
- `assets/fx/sv-*.js` — PixelFX 효과 원본. `node tools/fx.mjs`로 렌더한다 (`vendor/pixelfx` 필요).
- `src/ui/` — 조작, HUD, 소리(코드로 합성).
- `npm test` — 모델 겹침·크기, 이형체 규칙, AI 5명의 모의 투입 40판, 실제 키 입력.
- `node tools/sheet.mjs <폴더> [장면,…]` — 정해진 장면의 화면을 찍는다 (`npx vite preview --port 4197` 필요).

주소 옵션: `?seed=숫자` 같은 시설을 다시 만든다.
