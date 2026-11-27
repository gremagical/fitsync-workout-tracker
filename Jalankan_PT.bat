@echo off
title FitSync PT - Coach & Personal Trainer
cd /d "%~dp0"
echo ===============================================================
echo   FitSync PT (Coach & Personal Trainer)
echo   Membuka di http://localhost:8081 ...
echo ===============================================================
start "" "http://localhost:8081"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8081 -WebRoot "dist-pt"
