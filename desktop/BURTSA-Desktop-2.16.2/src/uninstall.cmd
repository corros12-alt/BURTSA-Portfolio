@echo off
setlocal
echo Desinstalar BURTSA Portfolio.
echo Se conservara tu cartera, perfil del navegador y copias de seguridad.
choice /C SN /N /M "Continuar? [S/N] "
if errorlevel 2 exit /b
cd /d "%~dp0"
if exist "BURTSA.exe" del /q "BURTSA.exe"
if exist "BURTSA.exe" (
  echo Cierra BURTSA desde Configuracion y vuelve a intentar.
  pause
  exit /b 1
)
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\BURTSA Portfolio.lnk" del /q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\BURTSA Portfolio.lnk"
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio" /f >nul 2>nul
echo BURTSA desinstalado. Los datos se mantienen en tu carpeta de usuario.
pause
cd /d "%TEMP%" & del /q "%~f0" & rd "%~dp0"
