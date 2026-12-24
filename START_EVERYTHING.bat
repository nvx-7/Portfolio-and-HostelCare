@echo off
title Rihaan Portfolio + HostelCare
cd /d %~dp0
echo Starting... browser will open in 2 seconds.
start "" /min cmd /c "timeout /t 2 >nul && start http://localhost:5000"
node server.js
pause
