@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto bundled
node server.mjs
goto done
:bundled
if not exist "C:\Users\GPT01\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" goto missing
"C:\Users\GPT01\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" server.mjs
goto done
:missing
echo Node.js 22 atau lebih baru diperlukan.
:done
pause
