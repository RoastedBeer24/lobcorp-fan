# 격리 근무 (가제)

로보토미 코퍼레이션(ProjectMoon)의 **비공식 2차 창작** 팬게임입니다. 공식 이미지 리소스는 사용하지 않고, 모든 그림을 새로 만들었습니다.

- 탑뷰 픽셀아트, 관리자가 아닌 직원 시점의 롤플레이 중심 협동 게임 (최대 8인 예정)
- 기술: Phaser 3 + Vite, 폰트 Galmuri(OFL), 이펙트 PixelFX(MIT) 기반

## 실행
```bash
cd game
npm install
npm run dev     # 개발 서버
npm run build   # game/dist 에 빌드
```

## 폴더
- `game/` 게임 소스
- `assets/` 원본 스프라이트·이펙트
- `data/` 환상체 데이터
- `tools/` 스프라이트 생성·데모 스크립트 (Python + Pillow)
- `docs/decisions.md` 확정된 기획 사항

## 크레딧
- 원작: Lobotomy Corporation © ProjectMoon (본 프로젝트는 비공식 팬 창작물입니다)
- 폰트: Galmuri (SIL Open Font License)
- 이펙트: PixelFX by Patch (MIT) 기반 커스텀 이펙트
