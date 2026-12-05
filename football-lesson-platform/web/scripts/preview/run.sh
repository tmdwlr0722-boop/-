#!/bin/bash
# 미리보기 HTML 다시 만들기: 깨끗한 데모 DB로 서버를 띄우고 화면을 수집한다.
# 사용: bash scripts/preview/run.sh <출력폴더>
set -e
OUT=${1:?출력 폴더를 지정하세요}
cd "$(dirname "$0")/../.."
mkdir -p "$OUT"
pkill -f "next dev -p 3200" || true
sleep 1
rm -f prisma/demo.db prisma/demo.db-journal
export DATABASE_URL="file:../demo.db"
npm run db:push >/dev/null 2>&1
npm run db:seed
nohup npx next dev -p 3200 > "$OUT/server.log" 2>&1 &
for i in $(seq 1 60); do curl -s -o /dev/null --max-time 3 http://localhost:3200/ && break; sleep 1; done
node scripts/preview/capture.js "$OUT"
node scripts/preview/build-preview.js "$OUT"
pkill -f "next dev -p 3200" || true
