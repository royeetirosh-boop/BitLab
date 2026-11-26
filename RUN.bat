@echo off
title BitLab - EE Toolkit
cd /d "%~dp0"
echo Starting BitLab at http://localhost:5175
start "BitLab" cmd /k "npm run dev"
timeout /t 4 /nobreak >nul
start http://localhost:5175/
exit /b 0
