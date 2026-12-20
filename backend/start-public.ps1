# Starts the clothing store API on this PC in Production mode and opens a free public HTTPS link to it
# (Cloudflare quick tunnel), so the Android app works on any network.
#
# Secrets (database connection string, JWT key) are read from this PC's .NET user-secrets; nothing secret is in this file.
# Usage:  powershell -ExecutionPolicy Bypass -File backend\start-public.ps1
# Keep the window open; closing it stops the public link. The link changes every time this script starts:
# enter the new one in the app under "Server address" on the sign-in screen.

$ErrorActionPreference = 'Stop'
$api = Join-Path $PSScriptRoot 'MultiMart.Api'
$cloudflared = Join-Path $env:LOCALAPPDATA 'cloudflared\cloudflared.exe'
if (-not (Test-Path $cloudflared)) {
    New-Item -ItemType Directory -Force (Split-Path $cloudflared) | Out-Null
    Invoke-WebRequest https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe -OutFile $cloudflared -UseBasicParsing
}

# Read the API's user-secrets.
$secretsId = ([xml](Get-Content (Join-Path $api 'MultiMart.Api.csproj'))).Project.PropertyGroup.UserSecretsId | Where-Object { $_ } | Select-Object -First 1
$secrets = Get-Content (Join-Path $env:APPDATA "Microsoft\UserSecrets\$secretsId\secrets.json") -Raw | ConvertFrom-Json
foreach ($name in 'ConnectionStrings:Default', 'Jwt:Key') {
    if (-not $secrets.$name) { throw "Set '$name' first: cd backend\MultiMart.Api; dotnet user-secrets set `"$name`" `"...`"" }
}

$env:ASPNETCORE_ENVIRONMENT = 'Production'
$env:ASPNETCORE_URLS = 'http://0.0.0.0:5126'
$env:ConnectionStrings__Default = $secrets.'ConnectionStrings:Default'
$env:Jwt__Key = $secrets.'Jwt:Key'
# The Android app's web view origin (androidScheme http) plus the local dev server.
$env:Cors__Origins__0 = 'http://localhost'
$env:Cors__Origins__1 = 'https://localhost'
$env:Cors__Origins__2 = 'http://localhost:4201'

# Stop an earlier copy of this API (whatever listens on port 5126), leaving other apps alone.
Get-NetTCPConnection -LocalPort 5126 -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
$apiProcess = Start-Process dotnet -ArgumentList 'run', '--no-launch-profile', '--project', "`"$api`"" -PassThru -WindowStyle Minimized
Write-Host 'Starting the API...'
# 127.0.0.1, not localhost: in Windows PowerShell "localhost" can hang until the timeout.
$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
    try { Invoke-RestMethod http://127.0.0.1:5126/api/health -TimeoutSec 5 | Out-Null; $ready = $true } catch { Start-Sleep 2 }
}
if (-not $ready) { throw 'The API did not start. Look at the minimized dotnet window for the error.' }
Write-Host 'API is running. Opening the public link...'

$log = Join-Path $env:TEMP 'clothingstore-tunnel.log'
Remove-Item $log -ErrorAction SilentlyContinue
$tunnel = Start-Process $cloudflared -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:5126' -PassThru -WindowStyle Hidden -RedirectStandardError $log
$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
    Start-Sleep 1
    try { $url = [regex]::Match((Get-Content $log -Raw), 'https://[a-z0-9-]+\.trycloudflare\.com').Value } catch { }
}
if (-not $url) { throw "The tunnel did not start. See $log" }
Set-Clipboard $url
Write-Host ''
Write-Host "Public address: $url   (copied to clipboard)" -ForegroundColor Green
Write-Host 'In the app: Sign-in screen > Server address > paste this address.'
Write-Host 'Press Ctrl+C or close this window to stop.'
try { Wait-Process -Id $tunnel.Id } finally {
    Stop-Process -Id $tunnel.Id -ErrorAction SilentlyContinue
    Get-NetTCPConnection -LocalPort 5126 -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Stop-Process -Id $apiProcess.Id -ErrorAction SilentlyContinue
}
