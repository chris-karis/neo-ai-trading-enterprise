@echo off
setlocal
cd /d "%~dp0"
echo Starting Neo AI Financial Terminal (Windows CPU)...
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" run.py
) else (
    python run.py
)
pause
