@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22 o superior desde https://nodejs.org/
  pause
  exit /b 1
)
if not exist package.json (
  echo Extrae la carpeta completa de BURTSA antes de ejecutarla.
  pause
  exit /b 1
)
echo Iniciando BURTSA. Abre http://127.0.0.1:4173/ en tu navegador.
echo Manten abierta esta ventana.
call npm start
pause
