$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
Write-Host "Starting Neo AI Financial Terminal (Windows CPU)..." -ForegroundColor Cyan
if (Test-Path ".venv\Scripts\python.exe") {
    & ".venv\Scripts\python.exe" run.py
} else {
    python run.py
}
