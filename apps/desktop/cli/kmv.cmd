@echo off
setlocal DisableDelayedExpansion
set "ELECTRON_RUN_AS_NODE=1"
"%~dp0..\..\..\..\Komova.exe" --expose-internals "%~dp0..\..\..\app.asar\kmv\node_modules\@komova\kmv-desktop-host\lib\cli.js" %*
exit /b %errorlevel%
