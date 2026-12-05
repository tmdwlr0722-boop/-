# 05. Figma 디자인 v2 — 사진 매거진 스타일

Figma 파일: https://www.figma.com/design/KzCDSaAvDYMbhqg82EjEwh

레퍼런스(사진 매거진형 피드)처럼 **사진을 꽉 채우고 하단에 굵은 고딕 2줄 헤드라인**을 올리는 방식으로 바꿨다.

## 컴포넌트
| 컴포넌트 | 구성 | 속성 |
|---|---|---|
| `JH/Cover` | 풀블리드 사진(`Photo` 레이어) + 상·하단 그라데이션 + 상단 `JANHYANG \| SCENT` + 하단 키커/헤드라인 | `Kicker`, `Headline` |
| `JH/Inner` | 다크(#141210) 배경 텍스트 카드, 호박색 키커 | `Series`, `Kicker`, `Title`, `Body`, `Page` |

- 글꼴: Noto Sans KR (헤드라인 Black 88px / 키커 Medium 28px / 내지 제목 Bold 72px / 본문 Regular 36px)
- 사진 교체: 인스턴스 안의 `Photo` 레이어 선택 → Fill 이미지 교체
- 표지 사진 3장은 Figma AI로 생성(`img/cover-01~03`, 캔버스 왼쪽)

## 헤드라인 작성 규칙 (레퍼런스 분석)
- **2줄, 한 줄 11자 안팎.** 궁금증을 만드는 문장(질문, 단정, 숫자)
- 키커는 헤드라인의 맥락 한 줄: "10만 원 날리기 전에 꼭 보세요"
- 사진이 주인공. 글자는 아래쪽 30% 안에만.

## 내보내기
캔버스에서 각 게시물의 21개 프레임 선택 → 오른쪽 패널 Export → PNG 1x → `POST 0X · … / 01` 이름 그대로 저장 → 업로드.
