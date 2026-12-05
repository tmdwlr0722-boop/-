@echo off
chcp 65001 >nul
title KickUp
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [킥업] Node.js 가 설치되어 있지 않습니다.
  echo https://nodejs.org 에서 LTS 버전을 설치한 뒤 이 파일을 다시 실행하세요.
  start https://nodejs.org/ko
  pause
  exit /b 1
)

if not exist .env copy .env.example .env >nul

if not exist node_modules (
  echo [킥업] 처음 실행입니다. 필요한 프로그램을 설치합니다. 몇 분 걸릴 수 있습니다...
  call npm install
  if errorlevel 1 goto :err
)

echo [킥업] 데이터베이스 준비 중...
call npm run setup
if errorlevel 1 goto :err

echo.
echo [킥업] 잠시 후 브라우저에서 http://localhost:3000 이 열립니다.
echo [킥업] 끄려면 이 창을 닫으세요.
start "" cmd /c "timeout /t 10 >nul & start http://localhost:3000"
call npm run dev
exit /b 0

:err
echo.
echo [킥업] 오류가 발생했습니다. 위 메시지를 캡처해서 보내주세요.
pause
