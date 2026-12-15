# Hypit home worker launcher.
#   Normal run:       .\worker\start.ps1
#   Auto-start login: .\worker\start.ps1 -InstallAutoStart
param([switch]$InstallAutoStart)

# >>> Apni hosted site ka address (agar RENDER_WORKER_URL use karte ho to uska URL daalo) <<<
$ServerUrl = "https://you-tubeautoaiproductdesign-4.onrender.com"

$dir = $PSScriptRoot
$keyFile = Join-Path $dir ".worker-key"
if (-not (Test-Path -LiteralPath $keyFile)) {
  ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")) | Set-Content -LiteralPath $keyFile -NoNewline
}

if ($InstallAutoStart) {
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`""
  $trigger = New-ScheduledTaskTrigger -AtLogOn
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1)
  Register-ScheduledTask -TaskName "HypitYtWorker" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
  Write-Host "Auto-start set: PC login hote hi worker chalega." -ForegroundColor Green
  Write-Host "Tip: PC ko sleep me mat jane do (Settings > Power > Sleep = Never)." -ForegroundColor Yellow
  return
}

$env:WORKER_KEY = (Get-Content -LiteralPath $keyFile -Raw).Trim()
$env:HYPIT_SERVER_URL = $ServerUrl
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

foreach ($tool in @("node", "yt-dlp", "ffmpeg")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: '$tool' PATH me nahi mila. Pehle install karo." -ForegroundColor Red
    return
  }
}

$masked = $env:WORKER_KEY.Substring(0, 6) + "..." + $env:WORKER_KEY.Substring($env:WORKER_KEY.Length - 4)
Write-Host ""
Write-Host "Server : $ServerUrl" -ForegroundColor Cyan
Write-Host "Key    : $masked   (poori key: Get-Content worker\.worker-key)" -ForegroundColor Cyan
Write-Host "Render Environment me HYPIT_WORKER_KEY (ya purana YT_WORKER_KEY) is key ke barabar hona chahiye." -ForegroundColor Yellow
Write-Host "Is window ko band mat karo. Ctrl+C = worker band." -ForegroundColor Yellow
Write-Host ""

while ($true) {
  node (Join-Path $dir "yt-worker.mjs")
  Write-Host "Worker ruk gaya (exit $LASTEXITCODE). 5 second me dobara start..." -ForegroundColor Yellow
  Start-Sleep 5
}