@echo off
title Build APK Android - FitSync Client
cd /d "%~dp0"
echo ===============================================================
echo   FitSync Client - Android APK Builder (com.fitsync.client)
echo ===============================================================
echo.
call npm run android:sync:client
if %errorlevel% neq 0 (
    echo [ERROR] Gagal build / sync FitSync Client.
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
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "apk-output\FitSync-Client.apk" >nul
echo.
echo ===============================================================
echo   BERHASIL! Installer APK Client tersedia di:
echo   apk-output\FitSync-Client.apk
echo ===============================================================
pause
