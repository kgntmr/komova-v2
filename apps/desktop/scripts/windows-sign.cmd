@echo off
setlocal DisableDelayedExpansion
set "signTool=%KMV_DESKTOP_WINDOWS_SIGNTOOL%"
set "certificateFile=%KMV_DESKTOP_WINDOWS_CER_FILE%"
set "tokenPin=%KMV_DESKTOP_WINDOWS_TOKEN_PIN%"
set "keyContainer=%KMV_DESKTOP_WINDOWS_KEY_CONTAINER%"
set "targetFile=%KMV_DESKTOP_WINDOWS_SIGN_TARGET%"
set "appendSignature="
if "%KMV_DESKTOP_WINDOWS_SIGN_APPEND%"=="1" set "appendSignature=/as"
set "KMV_DESKTOP_WINDOWS_SIGNTOOL="
set "KMV_DESKTOP_WINDOWS_CER_FILE="
set "KMV_DESKTOP_WINDOWS_TOKEN_PIN="
set "KMV_DESKTOP_WINDOWS_KEY_CONTAINER="
set "KMV_DESKTOP_WINDOWS_SIGN_TARGET="
set "KMV_DESKTOP_WINDOWS_SIGN_APPEND="
set "signTool=" & set "certificateFile=" & set "tokenPin=" & set "keyContainer=" & set "targetFile=" & set "appendSignature=" & "%signTool%" sign /v /fd sha256 /f "%certificateFile%" /kc "[{{%tokenPin%}}]=%keyContainer%" /csp "eToken Base Cryptographic Provider" %appendSignature% "%targetFile%"
exit /b %errorlevel%
