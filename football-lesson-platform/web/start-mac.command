#!/bin/bash
# 킥업 PC 실행 (macOS) — 더블클릭 또는 터미널에서 ./start-mac.command
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "[킥업] Node.js 가 설치되어 있지 않습니다. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요."
  open "https://nodejs.org/ko"
  read -r -p "엔터를 누르면 닫힙니다."
  exit 1
fi

[ -f .env ] || cp .env.example .env

if [ ! -d node_modules ]; then
  echo "[킥업] 처음 실행입니다. 필요한 프로그램을 설치합니다. 몇 분 걸릴 수 있습니다..."
  npm install || { read -r -p "[킥업] 설치 오류. 메시지를 캡처해서 보내주세요."; exit 1; }
fi

echo "[킥업] 데이터베이스 준비 중..."
npm run setup || { read -r -p "[킥업] 오류. 메시지를 캡처해서 보내주세요."; exit 1; }

echo "[킥업] 잠시 후 브라우저에서 http://localhost:3000 이 열립니다. 끄려면 이 창을 닫으세요."
(sleep 10 && open "http://localhost:3000") &
npm run dev
