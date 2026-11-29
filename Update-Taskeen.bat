@echo off
setlocal enabledelayedexpansion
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

echo === Checking local changes ===
set "DIRTY="
for /f "delims=" %%i in ('git status --porcelain --untracked-files=no') do set "DIRTY=1"

set "STASHED="
if defined DIRTY (
  echo Local changes found. Saving them temporarily...
  git stash push -m "auto-stash before update"
  if errorlevel 1 (
    echo [ERROR] Could not stash your changes. Nothing was updated.
    goto :end
  )
  set "STASHED=1"
) else (
  echo No local changes.
)

echo.
echo === Pulling latest from GitHub ===
git pull --rebase origin main
if errorlevel 1 (
  echo.
  echo [ERROR] Pull failed. Your repo may be mid-rebase.
  echo Run:  git rebase --abort
  if defined STASHED echo Your saved changes are safe: run  git stash pop  after fixing.
  goto :end
)

if defined STASHED (
  echo.
  echo === Restoring your local changes ===
  git stash pop
  if errorlevel 1 (
    echo.
    echo [WARNING] Some of your changes conflict with the update.
    echo Open the files marked with ^<^<^<^<^<^<^< and fix them. Your changes are still in "git stash list".
    goto :end
  )
)

echo.
echo === Installing dependencies if package files changed ===
call npm install --no-audit --no-fund

echo.
echo [OK] Updated. Latest commit:
git log -1 --oneline
echo Now run Start-Taskeen.bat

:end
echo.
pause
endlocal
