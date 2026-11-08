# Neo AI Autonomous Trading Terminal — Master PowerShell Launcher
# Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.

$Host.UI.RawUI.WindowTitle = "Neo AI Trading Terminal (Port 7070)"
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "       NEO AI AUTONOMOUS TRADING TERMINAL — ENTERPRISE ENGINE" -ForegroundColor Cyan
Write-Host "       Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License." -ForegroundColor DarkCyan
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$VenvPython = Join-Path $ScriptDir "webui\.venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "[WARNING] Virtual environment not detected at $VenvPython." -ForegroundColor Yellow
    Write-Host "Creating virtual environment and installing dependencies..." -ForegroundColor Yellow
    python -m venv (Join-Path $ScriptDir "webui\.venv")
    & $VenvPython -m pip install --upgrade pip
    & $VenvPython -m pip install -r (Join-Path $ScriptDir "webui\requirements.txt")
}

Write-Host "Launching default web browser to http://localhost:7070 ..." -ForegroundColor Green
Start-Process "http://localhost:7070"

Write-Host "Starting Flask trading server on http://localhost:7070 ..." -ForegroundColor Green
Set-Location (Join-Path $ScriptDir "webui")
& $VenvPython run.py
