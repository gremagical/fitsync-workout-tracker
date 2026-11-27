@echo off
title Build APK Android - FitSync PT
cd /d "%~dp0"
echo ===============================================================
echo   FitSync PT - Android APK Builder (com.fitsync.pt)
echo ===============================================================
echo.
call npm run android:sync:pt
if %errorlevel% neq 0 (
    echo [ERROR] Gagal build / sync FitSync PT.
    pause
    exit /b 1
)
cd android
call gradlew.bat assembleDebug
if %errorlevel% neq 0 (
    echo [INFO] Pastikan Android SDK / Android Studio dan JDK 17+ sudah terpasang.
    pause
    exit /b 1
)
cd ..
if not exist "apk-output" mkdir "apk-output"
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "apk-output\FitSync-PT.apk" >nul
echo.
echo ===============================================================
echo   BERHASIL! Installer APK PT tersedia di:
echo   apk-output\FitSync-PT.apk
echo ===============================================================
pause
