# Restores the bundled BriefReady backup into your local MongoDB.
# Requires MongoDB Database Tools (mongorestore) on PATH.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\restore-database.ps1 [-MongoUrl mongodb://localhost:27017] [-DbName briefready]
param(
    [string]$MongoUrl = "mongodb://localhost:27017",
    [string]$DbName = "briefready"
)
$ErrorActionPreference = "Stop"
$archive = Join-Path $PSScriptRoot "..\database\backup\briefready-db.archive.gz"
mongorestore --uri="$MongoUrl" --gzip --archive="$archive" --nsFrom="app.*" --nsTo="$DbName.*"
Write-Host "Restored into database '$DbName'. Make sure DB_NAME=$DbName in backend\.env." -ForegroundColor Green
