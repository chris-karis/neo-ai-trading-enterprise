@echo off
TITLE Neo AI Trading Terminal — Master Enterprise Installer
COLOR 0B
echo ==============================================================================
echo        NEO AI AUTONOMOUS TRADING TERMINAL — ENTERPRISE INSTALLER
echo        Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
echo ==============================================================================
echo.

cd /d "%~dp0"
set PYTHONPATH=%~dp0

:: 1. Detect Python runtime (checks python, py -3)
echo [1/5] Detecting Python 3.10+ runtime environment...
set "PY_CMD="
python --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "PY_CMD=python"
) else (
    py -3 --version >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        set "PY_CMD=py -3"
    )
)

if "%PY_CMD%"=="" (
    echo [ERROR] Python is not installed or not in your system PATH.
    echo Please install Python 3.10 or 3.11 from https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during installation.
    pause
    exit /b 1
)

%PY_CMD% -c "import sys; print(f'Detected Python {sys.version.split()[0]} ({sys.executable})')"

:: 2. Initialize isolated virtual environment
echo.
echo [2/5] Initializing isolated Python virtual environment (webui\.venv)...
if not exist "webui\.venv\Scripts\python.exe" (
    echo Creating virtual environment at webui\.venv ...
    %PY_CMD% -m venv webui\.venv
) else (
    echo Virtual environment already verified at webui\.venv.
)

:: 3. Configure environment variables
echo.
echo [3/5] Setting up local configuration (.env)...
if not exist ".env" (
    if exist ".env.example" (
        copy .env.example .env >nul
        echo Created .env configuration file from template.
    )
) else (
    echo Existing .env configuration detected.
)

:: 4. Upgrade pip and install wheel dependencies
echo.
echo [4/5] Installing core dependencies (Flask, PyTorch, Plotly, Pandas, Psycopg)...
call webui\.venv\Scripts\activate.bat
python -m pip install --upgrade pip --quiet

:: Check for NVIDIA CUDA GPU or fallback to PyTorch CPU
nvidia-smi >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [NVIDIA GPU Detected] Installing PyTorch with CUDA acceleration...
    pip install torch --index-url https://download.pytorch.org/whl/cu121 --quiet
) else (
    echo [CPU Mode] Installing lightweight PyTorch CPU build...
    pip install torch --index-url https://download.pytorch.org/whl/cpu --quiet
)

if exist "webui\requirements.txt" (
    pip install -r webui\requirements.txt --quiet
)

:: 5. Initialize Dual-Engine Database (PostgreSQL 18 + SQLite WAL Mirror)
echo.
echo [5/5] Initializing database persistence layer...
python -c "import sys; sys.path.insert(0, r'%~dp0'); from webui.database import db_engine; st = db_engine.get_status(); print('  - Engine:', st.get('engine')); print('  - PostgreSQL Connected:', st.get('postgres_connected')); print('  - SQLite WAL Path:', st.get('sqlite_path')); print('  - Relational Tables Ready:', len(st.get('tables', {})))"

:: Create Desktop Shortcut
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([System.IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'Neo AI Trading Terminal.lnk')); $s.TargetPath = [System.IO.Path]::Combine('%~dp0', 'start.bat'); $s.WorkingDirectory = '%~dp0'; $s.Description = 'Neo AI Autonomous Trading Terminal'; $s.Save()" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo   - Desktop shortcut created: "Neo AI Trading Terminal.lnk"
)

echo.
echo ==============================================================================
echo [SUCCESS] Neo AI Trading Terminal installation completed successfully!
echo.
echo Quick Start Options:
echo   1. Double-click "start.bat" (or the new desktop icon) to launch the terminal.
echo   2. Access Live Terminal : http://localhost:7070
echo   3. Access Showcase Site : http://localhost:7070/showcase
echo   4. Permanent Cloud URL  : https://chris-karis.github.io/neo-ai-trading-showcase/
echo ==============================================================================
pause
