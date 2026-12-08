# Starts the BriefReady Vite frontend on http://localhost:3000
# Run from the project root:  powershell -ExecutionPolicy Bypass -File scripts\start-frontend.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\frontend")

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing frontend dependencies..."
    yarn install --frozen-lockfile
}
yarn dev
