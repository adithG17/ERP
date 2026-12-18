<#
.SYNOPSIS
    Automated PostgreSQL + Uploads backup script for Garment ERP (Windows LAN Host)
.DESCRIPTION
    Dumps the PostgreSQL database from the Docker container and archives ./data/uploads
    into ./data/backups (or a secondary drive path via -DestinationDir).
    Retains the last 7 daily backups automatically.
#>
param(
    [string]$DestinationDir = ".\data\backups",
    [string]$ContainerName = "garment-erp-db",
    [string]$DbUser = "erp_admin",
    [string]$DbName = "garment_erp",
    [int]$RetainCount = 7
)

$ErrorActionPreference = "Stop"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
New-Item -ItemType Directory -Force -Path $DestinationDir | Out-Null

$sqlDump = Join-Path $DestinationDir "db_${timestamp}.dump"
$uploadsZip = Join-Path $DestinationDir "uploads_${timestamp}.zip"

Write-Host "Running pg_dump from container '$ContainerName'..."
docker exec $ContainerName pg_dump -U $DbUser -d $DbName -F c -f "/backups/db_${timestamp}.dump"
if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE"
}

if (Test-Path ".\data\uploads") {
    Write-Host "Archiving ./data/uploads..."
    Compress-Archive -Path ".\data\uploads\*" -DestinationPath $uploadsZip -Force -ErrorAction SilentlyContinue
}

# Rotate old backups
Get-ChildItem -Path $DestinationDir -Filter "db_*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $RetainCount | Remove-Item -Force
Get-ChildItem -Path $DestinationDir -Filter "uploads_*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -Skip $RetainCount | Remove-Item -Force

Write-Host "Backup completed: $sqlDump"
