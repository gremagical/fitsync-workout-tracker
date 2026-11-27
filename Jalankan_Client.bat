@echo off
title FitSync Client - Workout Tracker
cd /d "%~dp0"
echo ===============================================================
echo   FitSync Client (Personal Workout Tracker)
echo   Membuka di http://localhost:8080 ...
echo ===============================================================
start "" "http://localhost:8080"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080 -WebRoot "dist-client"
