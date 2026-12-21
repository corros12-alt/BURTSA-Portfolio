Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "BURTSA Portfolio 3"
OutFile "${OUTPUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\BURTSA Portfolio Desktop"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "..\web\icon.ico"
UninstallIcon "..\web\icon.ico"
VIProductVersion "3.0.5.0"
VIAddVersionKey "ProductName" "BURTSA Portfolio"
VIAddVersionKey "ProductVersion" "3.0.5"
VIAddVersionKey "FileDescription" "Instalador BURTSA Portfolio"
VIAddVersionKey "FileVersion" "3.0.5"
VIAddVersionKey "LegalCopyright" "BURTSA Portfolio"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "Instala BURTSA 3 en una ventana independiente. Antes de continuar, cierra completamente BURTSA 2.x o una instancia anterior de BURTSA 3.$\r$\n$\r$\nTu cartera local se conservará en la carpeta de datos de tu usuario. La versión anterior no se desinstala automáticamente."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Se necesita Windows de 64 bits."
    Abort
  ${EndIf}
  SetShellVarContext current
  SetRegView 64
FunctionEnd
Section "BURTSA Portfolio"
  SetShellVarContext current
  SetRegView 64
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "${APPDIR}\*.*"
  WriteUninstaller "$INSTDIR\Desinstalar-BURTSA.exe"
  CreateShortcut "$DESKTOP\BURTSA Portfolio 3.lnk" "$INSTDIR\BURTSA.exe"
  CreateShortcut "$SMPROGRAMS\BURTSA Portfolio 3.lnk" "$INSTDIR\BURTSA.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "DisplayName" "BURTSA Portfolio 3 (Escritorio)"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "DisplayVersion" "3.0.5"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "DisplayIcon" "$INSTDIR\BURTSA.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "UninstallString" '"$INSTDIR\Desinstalar-BURTSA.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop" "NoRepair" 1
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  SetRegView 64
  Delete "$DESKTOP\BURTSA Portfolio 3.lnk"
  Delete "$SMPROGRAMS\BURTSA Portfolio 3.lnk"
  !include "${REMOVEFILES}"
  Delete "$INSTDIR\Desinstalar-BURTSA.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BURTSA-Portfolio-Desktop"
  ; deliberately never touches LOCALAPPDATA\BURTSA Portfolio or Google Drive
SectionEnd
