Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"

Name "jozmoz"
BrandingText "jozmoz · ${VERSION}"
OutFile "${OUTPUT}"
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID zlib
VIProductVersion "${VERSION}.0"
VIAddVersionKey "CompanyName" "jozmoz"
VIAddVersionKey "ProductName" "jozmoz"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "jozmoz contributors"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!ifdef PORTABLE
  VIAddVersionKey "FileDescription" "jozmoz Portable"
  SilentInstall silent
  !insertmacro MUI_PAGE_INSTFILES
!else
  VIAddVersionKey "FileDescription" "jozmoz Setup"
  InstallDir "$LOCALAPPDATA\Programs\jozmoz"
  !define REG_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\jozmoz"
  !insertmacro MUI_PAGE_WELCOME
  !insertmacro MUI_PAGE_INSTFILES
  !insertmacro MUI_PAGE_FINISH
  !insertmacro MUI_UNPAGE_CONFIRM
  !insertmacro MUI_UNPAGE_INSTFILES
!endif
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "jozmoz requires 64-bit Windows." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
FunctionEnd

Section "jozmoz"
!ifdef PORTABLE
  InitPluginsDir
  StrCpy $INSTDIR "$PLUGINSDIR\app"
!else
  ; Use a fixed per-user directory, even with a command line /D switch.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\jozmoz"
!endif
  SetOutPath "$INSTDIR"
  File /oname=jozmoz.exe "${APP}"
  File /oname=jozmoz.ico "${ICON}"
  SetOutPath "$INSTDIR\chromium"
  File /r "${ENGINE}\*"
  SetOutPath "$INSTDIR"
!ifdef PORTABLE
  StrCpy $1 "$EXEDIR"
  System::Call 'kernel32::SetEnvironmentVariableW(w "PORTABLE_EXECUTABLE_DIR", w r1) i .r0'
  StrCmp $0 0 failed
  StrCpy $1 "$EXEPATH"
  System::Call 'kernel32::SetEnvironmentVariableW(w "JOZMOZ_PORTABLE_EXE", w r1) i .r0'
  StrCmp $0 0 failed
  ${GetParameters} $2
  ClearErrors
  ExecWait '"$INSTDIR\jozmoz.exe" $2' $3
  IfErrors failed
  SetErrorLevel $3
  Goto done
  failed:
    SetErrorLevel 1
    Abort
  done:
    SetOutPath "$TEMP"
!else
  SetShellVarContext current
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\jozmoz.lnk" "$INSTDIR\jozmoz.exe" "" "$INSTDIR\jozmoz.ico"
  CreateShortcut "$SMPROGRAMS\jozmoz.lnk" "$INSTDIR\jozmoz.exe" "" "$INSTDIR\jozmoz.ico"
  WriteRegStr HKCU "${REG_KEY}" "DisplayName" "jozmoz"
  WriteRegStr HKCU "${REG_KEY}" "DisplayIcon" "$INSTDIR\jozmoz.ico"
  WriteRegStr HKCU "${REG_KEY}" "Publisher" "jozmoz"
  WriteRegStr HKCU "${REG_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${REG_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REG_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${REG_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REG_KEY}" "NoRepair" 1
!endif
SectionEnd

!ifndef PORTABLE
Section "Uninstall"
  SetShellVarContext current
  StrCmp "$INSTDIR" "$LOCALAPPDATA\Programs\jozmoz" expected
    Abort
  expected:
  ; Remove only the files named by the pinned distribution, never user data.
  !include "${REMOVE_ENGINE}"
  Delete "$INSTDIR\jozmoz.exe"
  Delete "$INSTDIR\jozmoz.ico"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$DESKTOP\jozmoz.lnk"
  Delete "$SMPROGRAMS\jozmoz.lnk"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${REG_KEY}"
SectionEnd
!endif
