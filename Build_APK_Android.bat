@echo off
title Build APK Android - FitSync Capacitor
cd /d "%~dp0"
echo ===============================================================
echo   FitSync Capacitor Android APK Builder
echo ===============================================================
echo.

where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js / npm belum ditemukan di PATH sistem.
    echo Silakan instal Node.js LTS dari https://nodejs.org terlebih dahulu.
    pause
    exit /b 1
)

echo [1/3] Menjalankan Vite Production Build...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Gagal melakukan build web Vite.
    pause
    exit /b 1
)

echo [2/3] Menyinkronkan aset ke proyek Capacitor Android...
call npx cap sync android
if %errorlevel% neq 0 (
    echo [ERROR] Gagal menyinkronkan Capacitor Android.
    pause
    exit /b 1
)

echo [3/3] Mem-build file APK Debug melalui Gradle...
cd android
call gradlew.bat assembleDebug
if %errorlevel% neq 0 (
    echo.
    echo [INFO] Pastikan Android SDK / Android Studio dan JDK 17+ sudah terpasang.
    echo Anda juga bisa langsung membuka folder 'android' di Android Studio lalu klik Build -^> Build APK^(s^).
    pause
    exit /b 1
)

echo.
echo ===============================================================
echo   BERHASIL! File APK tersedia di:
echo   android\app\build\outputs\apk\debug\app-debug.apk
echo ===============================================================
pause
