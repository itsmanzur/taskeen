@echo off
cd /d "%~dp0"
title Taskeen - Update from GitHub

where git >nul 2>nul
if errorlevel 1 (
  echo [ERROR] git is not installed or not in PATH.
  goto :end
)
if not exist ".git" (
  echo [ERROR] This folder is not a git repository: %cd%
  goto :end
)

echo === Local changes (for your information) ===
git status --short --untracked-files=no
echo.
echo === Pulling latest from GitHub (your local changes are kept safely) ===
git pull --rebase --autostash origin main
if errorlevel 1 (
  echo.
  echo [ERROR] Update stopped. Copy this whole window and send it to Claude.
  echo If git says a rebase is in progress, run:  git rebase --abort
  echo Your local changes are safe; check:  git stash list
  goto :end
)

echo.
echo === Installing dependencies ===
call npm install --no-audit --no-fund

echo.
echo [OK] Updated. Latest commit:
git log -1 --oneline
echo Now run Start-Taskeen.bat

:end
echo.
pause
