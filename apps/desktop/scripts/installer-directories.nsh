!include "LogicLib.nsh"

Var kmvFinalDirectory
Var kmvNewDirectory
Var kmvOldDirectory
Var kmvOldMoved
Var kmvNewMoved
Var kmvDirectoryError
Var kmvDirectorySource
Var kmvDirectoryDestination
Var kmvRestoreError
Var kmvDirectoryLogDirectory
Var kmvRecoveryStopped

; MoveFileEx preserves the destination and exposes the Windows error before rollback changes it.
; Open files inside a directory can make its rename return access denied (5).
!macro kmvDirectoryOperation SOURCE DESTINATION RESULT PHASE
  Push $0
  Push $1
  Push $2
  StrCpy $0 0
  ${Do}
    ${If} "${DESTINATION}" == ""
      System::Call 'kernel32::RemoveDirectoryW(w "${SOURCE}") i.r1 ?e'
    ${Else}
      System::Call 'kernel32::MoveFileExW(w "${SOURCE}", w "${DESTINATION}", i 0) i.r1 ?e'
    ${EndIf}
    Pop ${RESULT}
    ${If} "${DESTINATION}" == ""
      ${If} ${RESULT} == 2
      ${OrIf} ${RESULT} == 3
        StrCpy $1 1
      ${EndIf}
    ${EndIf}
    ${If} $1 != 0
      StrCpy ${RESULT} 0
      ${ExitDo}
    ${EndIf}
    ClearErrors
    FileOpen $2 "$PLUGINSDIR\directory-operations.log" a
    ${IfNot} ${Errors}
      FileSeek $2 0 END
      FileWrite $2 "${PHASE}: Windows error: ${RESULT}$\r$\n"
      FileClose $2
    ${EndIf}
    ${If} ${RESULT} != 5
    ${AndIf} ${RESULT} != 32
    ${AndIf} ${RESULT} != 33
      ${ExitDo}
    ${EndIf}
    IntOp $0 $0 + 1
    ${If} $0 >= 10
      ${ExitDo}
    ${EndIf}
    IntOp $1 $0 * 250
    Sleep $1
  ${Loop}
  Pop $2
  Pop $1
  Pop $0
!macroend

!macro kmvReportDirectoryFailure
  ${If} $kmvRestoreError != 0
    StrCpy $kmvRecoveryStopped "1"
  ${EndIf}
  !ifmacrodef customInstallerDirectoryFailed
    !insertmacro customInstallerDirectoryFailed
  !else
    DetailPrint "Directory operation failed ($kmvDirectoryError): $kmvDirectorySource -> $kmvDirectoryDestination; restore error: $kmvRestoreError"
  !endif
!macroend

!macro kmvExtractPayload FILE
  !ifmacrodef customInstallerExtract
    !insertmacro customInstallerExtract "${FILE}"
  !else
    nsExec::ExecToStack '"$PLUGINSDIR\kmv-7za.exe" x -y -bd -bb0 "-o$INSTDIR" "${FILE}"'
    Pop $R0
    Pop $R1
  !endif
  ${If} $R0 != 0
    DetailPrint $R1
    Call kmvRollbackDirectories
    !ifmacrodef customInstallerExtractFailed
      !insertmacro customInstallerExtractFailed "${FILE}"
    !else
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(decompressionFailed)" /SD IDOK
    !endif
    SetErrorLevel 2
    Quit
  ${EndIf}
!macroend

!macro kmvStageApplication
  !ifdef KMV_INSTALLER_LOG_DIR
    ; electron-builder defines the cache name after including our function bodies, before this section expands.
    StrCpy $kmvDirectoryLogDirectory "${KMV_INSTALLER_LOG_DIR}"
  !endif
  StrCpy $kmvFinalDirectory $INSTDIR
  System::Call 'ole32::CoCreateGuid(g .r0) i .r1'
  ${If} $1 != 0
    SetErrorLevel 2
    Quit
  ${EndIf}
  StrCpy $kmvNewDirectory "$INSTDIR.new-$0"
  StrCpy $kmvOldDirectory "$INSTDIR.old-$0"
  StrCpy $kmvOldMoved ""
  StrCpy $kmvNewMoved ""
  StrCpy $kmvDirectoryError 0
  StrCpy $kmvRestoreError 0
  StrCpy $kmvRecoveryStopped ""
  ClearErrors
  CreateDirectory $kmvNewDirectory
  ${If} ${Errors}
    SetErrorLevel 2
    Quit
  ${EndIf}
  File /oname=$PLUGINSDIR\kmv-7za.exe "${KMV_SEVENZIP_PATH}"
  StrCpy $INSTDIR $kmvNewDirectory
  SetOutPath $INSTDIR
  !insertmacro installApplicationFiles
  !ifdef KMV_SEVENZIP_LICENSE_DIR
    File /oname=7zip-installer-LICENSE.txt "${KMV_SEVENZIP_LICENSE_DIR}\LICENSE.txt"
    File /oname=7zip-installer-COPYING.txt "${KMV_SEVENZIP_LICENSE_DIR}\COPYING"
  !endif
  !ifdef UNINSTALLER_ICON
    File /oname=uninstallerIcon.ico "${UNINSTALLER_ICON}"
  !endif
  StrCpy $INSTDIR $kmvFinalDirectory
  SetOutPath $PLUGINSDIR
!macroend

Function .onGUIEnd
  Call kmvCleanupDirectories
FunctionEnd

Function kmvCleanupDirectories
  ${If} $kmvRecoveryStopped == "1"
    Return
  ${EndIf}
  ${If} $kmvFinalDirectory != ""
    Call kmvRollbackDirectories
  ${EndIf}
FunctionEnd

; Only directories created or renamed by this installer are removed during rollback.
Function kmvRollbackDirectories
  SetOutPath $PLUGINSDIR
  ${If} $kmvNewMoved == "1"
    RMDir /r "\\?\$kmvFinalDirectory"
    StrCpy $kmvNewMoved ""
  ${EndIf}
  ${If} $kmvOldMoved == "1"
    !insertmacro kmvDirectoryOperation "$kmvOldDirectory" "$kmvFinalDirectory" $kmvRestoreError "restore"
    ${If} $kmvRestoreError != 0
      ; Leave the complete backup in place if another process prevents restoration.
      DetailPrint $kmvOldDirectory
      RMDir /r "\\?\$kmvNewDirectory"
      Return
    ${EndIf}
    StrCpy $kmvOldMoved ""
  ${EndIf}
  ${If} $kmvNewDirectory != ""
    RMDir /r "\\?\$kmvNewDirectory"
  ${EndIf}
  StrCpy $INSTDIR $kmvFinalDirectory
FunctionEnd

Function kmvPromoteDirectories
  !ifmacrodef InstallerPublishStage
    !insertmacro InstallerPublishStage 2
  !endif
  ; SetOutPath opens a directory handle; release it before either rename.
  SetOutPath $PLUGINSDIR
  ClearErrors
  ${If} ${FileExists} "$kmvFinalDirectory\*.*"
    StrCpy $kmvDirectorySource $kmvFinalDirectory
    StrCpy $kmvDirectoryDestination $kmvOldDirectory
    !insertmacro kmvDirectoryOperation "$kmvDirectorySource" "$kmvDirectoryDestination" $kmvDirectoryError "backup"
    ${If} $kmvDirectoryError != 0
      Call kmvRollbackDirectories
      !insertmacro kmvReportDirectoryFailure
      SetErrors
      Return
    ${EndIf}
    StrCpy $kmvOldMoved "1"
  ${Else}
    ; NSIS can create the destination before the install section starts.
    StrCpy $kmvDirectorySource $kmvFinalDirectory
    StrCpy $kmvDirectoryDestination ""
    !insertmacro kmvDirectoryOperation "$kmvDirectorySource" "" $kmvDirectoryError "remove-empty"
    ${If} $kmvDirectoryError != 0
      Call kmvRollbackDirectories
      !insertmacro kmvReportDirectoryFailure
      SetErrors
      Return
    ${EndIf}
  ${EndIf}
  ClearErrors
  StrCpy $kmvDirectorySource $kmvNewDirectory
  StrCpy $kmvDirectoryDestination $kmvFinalDirectory
  !insertmacro kmvDirectoryOperation "$kmvDirectorySource" "$kmvDirectoryDestination" $kmvDirectoryError "promote"
  ${If} $kmvDirectoryError != 0
    Call kmvRollbackDirectories
    !insertmacro kmvReportDirectoryFailure
    SetErrors
    Return
  ${EndIf}
  StrCpy $kmvNewMoved "1"
  SetOutPath $kmvFinalDirectory
  !ifmacrodef InstallerPublishStage
    !insertmacro InstallerPublishStage 3
  !endif
  ClearErrors
FunctionEnd

!macro kmvFinishDirectories
  StrCpy $kmvNewMoved ""
  ${If} $kmvOldMoved == "1"
    RMDir /r "\\?\$kmvOldDirectory"
    StrCpy $kmvOldMoved ""
  ${EndIf}
!macroend
