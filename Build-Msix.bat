@echo off
cd /d "%~dp0"
title Taskeen - Build MSIX
echo === 1/2: Tauri release build ===
call npm run build:db
if errorlevel 1 goto :fail
call npm run tauri build -- --no-bundle
if errorlevel 1 goto :fail
echo.
echo === 2/2: MSIX package ===
powershell -ExecutionPolicy Bypass -File store\Build-Msix.ps1 %*
if errorlevel 1 goto :fail
goto :end
:fail
echo.
echo [ERROR] Build failed - see messages above.
:end
echo.
pause
