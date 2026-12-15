$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $dir
Set-Location $root

$keyFile = Join-Path $dir ".worker-key"
if (-not (Test-Path $keyFile)) {
  [Guid]::NewGuid().ToString("N") | Set-Content $keyFile -Encoding ascii
}
$env:WORKER_KEY = (Get-Content $keyFile -Raw).Trim()
$env:PORT = "4000"
if (-not $env:HYPIT_SERVER_URL) {
  $env:HYPIT_SERVER_URL = "https://you-tubeautoaiproductdesign-4.onrender.com"
}

$cfCandidates = @(
  (Join-Path $dir "cloudflared.exe"),
  (Join-Path $root "cloudflared.exe"),
  "$env:ProgramFiles\cloudflared\cloudflared.exe",
  "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe"
)
$cfExe = $cfCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $cfExe) {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { $cfExe = $cmd.Source }
}
if (-not $cfExe) {
  $found = Get-ChildItem -Path "$env:LOCALAPPDATA\Microsoft\WinGet" -Filter "cloudflared.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { $cfExe = $found.FullName }
}

$logFile = Join-Path $dir "tunnel.log"
$urlFile = Join-Path $dir "tunnel-url.txt"
Remove-Item $logFile, $urlFile -ErrorAction SilentlyContinue

Start-Process -FilePath "node" -ArgumentList (Join-Path $dir "yt-worker.mjs") -NoNewWindow
Write-Host "worker ready on 4000" -ForegroundColor Green

$cf = Start-Process -FilePath $cfExe -ArgumentList @("tunnel", "--url", "http://localhost:4000", "--logfile", $logFile) -PassThru -NoNewWindow

for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $logFile) {
    $raw = Get-Content $logFile -Raw -ErrorAction SilentlyContinue
    if ($raw -and ($raw -match "(https://[a-z0-9-]+\.trycloudflare\.com)")) {
      $url = $matches[1]
      $url | Set-Content $urlFile -Encoding ascii
      $url | Set-Clipboard
      Write-Host "`nTUNNEL URL: $url (clipboard me copy ho gaya)`n" -ForegroundColor Cyan
      break
    }
  }
}

Wait-Process -Id $cf.Id
