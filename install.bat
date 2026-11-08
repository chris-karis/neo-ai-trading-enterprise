@echo off
TITLE Neo AI Trading Terminal — Master Enterprise Installer
COLOR 0B
echo ==============================================================================
echo        NEO AI AUTONOMOUS TRADING TERMINAL — ENTERPRISE INSTALLER
echo        Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
echo ==============================================================================
echo.

cd /d "%~dp0"

echo [1/4] Checking Python runtime environment...
python --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not installed or not in your system PATH.
    echo Please install Python 3.10 or 3.11 from https://www.python.org/downloads/
    pause
    exit /b 1
)
python --version

echo.
echo [2/4] Initializing Python Virtual Environment (webui\.venv)...
if not exist "webui\.venv" (
    echo Creating isolated virtual environment...
    python -m venv webui\.venv
) else (
    echo Virtual environment already exists at webui\.venv.
)

echo.
echo [3/4] Installing and upgrading required wheel packages...
call webui\.venv\Scripts\activate.bat
python -m pip install --upgrade pip
if exist "webui\requirements.txt" (
    pip install -r webui\requirements.txt
) else if exist "requirements.txt" (
    pip install -r requirements.txt
)

echo.
echo [4/4] Verifying PostgreSQL 18 Service and Database Persistence...
python -c "from webui.database import db_engine; print('[DB Status] PostgreSQL Connected:', db_engine.use_postgres, '| Tables Initialized:', len(db_engine.get_status().get('tables', {})))"

echo.
echo ==============================================================================
echo [SUCCESS] Neo AI Trading Terminal installation completed successfully!
echo To launch the terminal, double-click: start.bat
echo Showcase website: http://localhost:7070/showcase
echo ==============================================================================
pause
