#!/bin/bash
# 미리보기 HTML 다시 만들기: 깨끗한 데모 DB로 서버를 띄우고 A안·B안 화면을 각각 수집한다.
# 사용: bash scripts/preview/run.sh <출력폴더>
set -e
OUT=${1:?출력 폴더를 지정하세요}
cd "$(dirname "$0")/../.."
mkdir -p "$OUT"
export DATABASE_URL="file:../demo.db"

capture() {
  pkill -f "next dev -p 3200" || true
  sleep 1
  rm -f prisma/demo.db prisma/demo.db-journal
  npm run db:push >/dev/null 2>&1
  npm run db:seed
  ADMIN_EMAILS="admin@kickup.kr" nohup npx next dev -p 3200 > "$OUT/server-$1.log" 2>&1 &
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 3 http://localhost:3200/ && break; sleep 1; done
  node scripts/preview/capture.js "$OUT" "$1"
}

capture A
capture B   # 예약으로 빈 시간이 줄어드므로 안마다 DB를 새로 만든다
pkill -f "next dev -p 3200" || true
node scripts/preview/build-preview.js "$OUT"
node scripts/preview/build-preview.js "$OUT" --public
