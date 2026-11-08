@echo off
TITLE Neo AI Trading Terminal (Port 7070)
COLOR 0A
echo ==============================================================================
echo        NEO AI AUTONOMOUS TRADING TERMINAL — ENTERPRISE ENGINE
echo        Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
echo ==============================================================================
echo.

cd /d "%~dp0"

if not exist "webui\.venv\Scripts\python.exe" (
    echo [WARNING] Virtual environment not detected. Running installer first...
    call install.bat
)

echo Starting Neo AI Trading Terminal on http://localhost:7070 ...
echo Press Ctrl+C at any time to halt the trading server.
echo.

start "" "http://localhost:7070"

webui\.venv\Scripts\python.exe webui\run.py
pause
