# 잔향 JANHYANG — 향 인스타그램 매거진

> 향은 3시간 뒤에 판단한다. 시향지 말고, 잔향으로 고르는 향 매거진.

| 문서 | 내용 |
|---|---|
| [docs/01_positioning.md](docs/01_positioning.md) | 시장 빈자리, 핵심 타겟·페르소나, 포지셔닝, 12주 목표 |
| [docs/02_branding.md](docs/02_branding.md) | 이름, 바이오, 톤, 컬러·타이포, 시리즈 구성 |
| [docs/03_content_plan.md](docs/03_content_plan.md) | 런칭 3개 + 4주 캘린더, 업로드 전 체크리스트 |
| [captions/launch_captions.md](captions/launch_captions.md) | 런칭 게시물 캡션·해시태그·대체 텍스트 |
| [docs/04_upload_guide.md](docs/04_upload_guide.md) | 계정 개설 → 업로드 순서 |
| [docs/05_figma_design.md](docs/05_figma_design.md) | Figma 사진 매거진 디자인 시스템 |
| [docs/06_yearend_plan.md](docs/06_yearend_plan.md) | **12월 연말호** 키워드 전략·캘린더 |
| [captions/yearend_captions.md](captions/yearend_captions.md) | 연말호 캡션·해시태그 |

## 결과물
- `output/profile.png` — 프로필 이미지 (1080×1080)
- `output/post01-manifesto/` — 6장 (1080×1350)
- `output/post02-howto-test/` — 8장
- `output/post03-dictionary-vol1/` — 7장
- `output/feed-preview.png` — 업로드 후 그리드 미리보기

## 카드 수정 & 재렌더링
`design/content.cjs`의 문구를 고친 뒤:
```bash
node design/render.cjs
```
폰트: Pretendard, Noto Serif KR (둘 다 SIL OFL, `design/fonts/`).
