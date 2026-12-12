@echo off
title Napoleonic Realism Overhaul v1.2.3 — Auto-Installer
color 0E
echo.
echo  =========================================================
echo   Napoleonic Realism ^& Bayonet Overhaul v1.2.3
echo   1-Click Auto-Installer for SEND MORE MEN
echo  =========================================================
echo.
echo  Downloading latest release from GitHub...
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS%" set "PS=powershell"
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$tmp=Join-Path $env:TEMP 'smm_nap_v121';" ^
  "if(Test-Path $tmp){Remove-Item $tmp -Recurse -Force};" ^
  "New-Item -ItemType Directory -Path $tmp | Out-Null;" ^
  "$zip=Join-Path $tmp 'mod.zip';" ^
  "$url='https://github.com/gerasimbodka-stack/send-more-men-napoleon-realism/archive/refs/tags/v1.2.3.zip';" ^
  "Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing;" ^
  "Expand-Archive -Path $zip -DestinationPath $tmp -Force;" ^
  "$root=(Get-ChildItem -Path $tmp -Directory | Select-Object -First 1).FullName;" ^
  "Write-Host '[OK] Downloaded and extracted.' -ForegroundColor Green;" ^
  "& (Join-Path $root 'installer\patch_asar.ps1');" ^
  "Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue"

if %ERRORLEVEL% NEQ 0 (
  echo.
  echo  [ERROR] Installation failed. Make sure SEND MORE MEN is closed and try again.
  echo  Or download manually: https://github.com/gerasimbodka-stack/send-more-men-napoleon-realism/releases
)
echo.
pause
