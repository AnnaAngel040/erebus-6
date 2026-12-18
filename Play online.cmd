@echo off
cd /d "%~dp0"
echo Starting a new temporary public playtest. Close this window to stop it.
if not exist node_modules call npm ci
if not exist dist\index.html call npm run build
call npm run share
pause
