# Neo AI Autonomous Trading Terminal — Master PowerShell Installer
# Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.

$Host.UI.RawUI.WindowTitle = "Neo AI Trading Terminal — Enterprise Installer"
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "       NEO AI AUTONOMOUS TRADING TERMINAL — ENTERPRISE INSTALLER" -ForegroundColor Cyan
Write-Host "       Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License." -ForegroundColor DarkCyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir
$env:PYTHONPATH = $ScriptDir

# 1. Detect Python runtime
Write-Host "[1/5] Detecting Python 3.10+ runtime environment..." -ForegroundColor Yellow
$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PythonCmd) {
    $PythonCmd = Get-Command py -ErrorAction SilentlyContinue
}

if (-not $PythonCmd) {
    Write-Host "[ERROR] Python is not installed or not in system PATH." -ForegroundColor Red
    Write-Host "Please install Python 3.10 or 3.11 from https://www.python.org/downloads/" -ForegroundColor Red
    pause
    exit 1
}

$PyExe = $PythonCmd.Source
& $PyExe -c "import sys; print(f'Detected Python {sys.version.split()[0]} ({sys.executable})')"

# 2. Virtual Environment
Write-Host "`n[2/5] Initializing Python virtual environment (webui\.venv)..." -ForegroundColor Yellow
$VenvDir = Join-Path $ScriptDir "webui\.venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Creating virtual environment at $VenvDir ..." -ForegroundColor Gray
    & $PyExe -m venv $VenvDir
} else {
    Write-Host "Virtual environment verified at $VenvDir" -ForegroundColor Green
}

# 3. Environment Config
Write-Host "`n[3/5] Setting up local configuration (.env)..." -ForegroundColor Yellow
$EnvFile = Join-Path $ScriptDir ".env"
$EnvExample = Join-Path $ScriptDir ".env.example"
if (-not (Test-Path $EnvFile) -and (Test-Path $EnvExample)) {
    Copy-Item $EnvExample $EnvFile
    Write-Host "Created .env configuration file from template." -ForegroundColor Green
} else {
    Write-Host "Configuration file (.env) ready." -ForegroundColor Green
}

# 4. Dependencies
Write-Host "`n[4/5] Installing core dependencies (Flask, PyTorch, Plotly, Pandas, Psycopg)..." -ForegroundColor Yellow
& $VenvPython -m pip install --upgrade pip --quiet

$Gpu = Get-Command nvidia-smi -ErrorAction SilentlyContinue
if ($Gpu) {
    Write-Host "[NVIDIA GPU Detected] Installing PyTorch with CUDA acceleration..." -ForegroundColor Cyan
    & $VenvPython -m pip install torch --index-url https://download.pytorch.org/whl/cu121 --quiet
} else {
    Write-Host "[CPU Mode] Installing lightweight PyTorch CPU build..." -ForegroundColor Cyan
    & $VenvPython -m pip install torch --index-url https://download.pytorch.org/whl/cpu --quiet
}

$ReqFile = Join-Path $ScriptDir "webui\requirements.txt"
if (Test-Path $ReqFile) {
    & $VenvPython -m pip install -r $ReqFile --quiet
}

# 5. Database Initialization
Write-Host "`n[5/5] Initializing database persistence layer..." -ForegroundColor Yellow
& $VenvPython -c "import sys; sys.path.insert(0, '.'); from webui.database import db_engine; st = db_engine.get_status(); print('  - Engine:', st.get('engine')); print('  - PostgreSQL Connected:', st.get('postgres_connected')); print('  - SQLite WAL Path:', st.get('sqlite_path')); print('  - Relational Tables Ready:', len(st.get('tables', {})))"

# Create Desktop Shortcut
try {
    $WshShell = New-Object -ComObject WScript.Shell
    $DesktopPath = [Environment]::GetFolderPath("Desktop")
    $Shortcut = $WshShell.CreateShortcut((Join-Path $DesktopPath "Neo AI Trading Terminal.lnk"))
    $Shortcut.TargetPath = (Join-Path $ScriptDir "start.bat")
    $Shortcut.WorkingDirectory = $ScriptDir
    $Shortcut.Description = "Neo AI Autonomous Trading Terminal"
    $Shortcut.Save()
    Write-Host "  - Desktop shortcut created: Neo AI Trading Terminal.lnk" -ForegroundColor Green
} catch {
    # Non-fatal if desktop shortcut fails
}

Write-Host "`n==============================================================================" -ForegroundColor Green
Write-Host "[SUCCESS] Neo AI Trading Terminal installation completed successfully!" -ForegroundColor Green
Write-Host "Quick Start Options:" -ForegroundColor White
Write-Host "  1. Double-click 'start.bat' (or desktop shortcut) to launch." -ForegroundColor White
Write-Host "  2. Access Live Terminal : http://localhost:7070" -ForegroundColor White
Write-Host "  3. Access Showcase Site : http://localhost:7070/showcase" -ForegroundColor White
Write-Host "  4. Permanent Cloud URL  : https://chris-karis.github.io/neo-ai-trading-showcase/" -ForegroundColor White
Write-Host "==============================================================================" -ForegroundColor Green
pause
