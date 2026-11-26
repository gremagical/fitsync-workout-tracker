@echo off
title FitSync Offline PWA (React + Vite + Tailwind + Dexie)
cd /d "%~dp0"
echo ===============================================================
echo   FitSync Workout Tracker (React + Vite + Tailwind + Dexie.js)
echo   Membuka PWA Offline di http://localhost:8080 ...
echo ===============================================================
start "" "http://localhost:8080"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080 -WebRoot "dist"
