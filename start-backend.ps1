# Starts the BriefReady FastAPI backend on http://localhost:8001
# Run from the project root:  powershell -ExecutionPolicy Bypass -File scripts\start-backend.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\backend")

if (-not (Test-Path ".venv")) {
    Write-Host "Creating virtual environment..."
    python -m venv .venv
    & .\.venv\Scripts\python.exe -m pip install --upgrade pip
    & .\.venv\Scripts\python.exe -m pip install -r requirements-local.txt --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
}
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created backend\.env from .env.example - fill in your Clerk keys, then run this script again." -ForegroundColor Yellow
    exit 1
}
& .\.venv\Scripts\python.exe -m uvicorn server:app --reload --host 127.0.0.1 --port 8001
