# 미리보기(아티팩트) 다시 만들기

1. 미리보기용 DB로 서버 실행: `DATABASE_URL=file:../demo.db npm run setup && DATABASE_URL=file:../demo.db npx next dev -p 3200`
2. 화면 수집: `node scripts/preview/capture.js <출력폴더>` (Playwright 필요)
3. HTML 생성: `node scripts/preview/build-preview.js <출력폴더>` → `<출력폴더>/index.html`
