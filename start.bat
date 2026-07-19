@echo off
title Nge-Email - Email Otomatis untuk Mendapatkan Intern
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js belum terinstall di komputer ini.
  echo Download dulu di https://nodejs.org lalu jalankan ulang file ini.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Menginstall dependency launcher, tunggu sebentar...
  call npm install
  echo.
)

if not exist "server\node_modules" (
  echo Menginstall dependency server, tunggu sebentar...
  pushd server
  call npm install
  popd
  echo.
)

node start.js

echo.
pause
