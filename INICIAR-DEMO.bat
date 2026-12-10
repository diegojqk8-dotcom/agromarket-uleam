@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js LTS desde https://nodejs.org/ y vuelve a ejecutar este archivo.
 pause
 exit /b 1
)
start "Agro Market - Servidor local" cmd /k node server.js
timeout /t 2 /nobreak >nul
start "" http://localhost:8000
