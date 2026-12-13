# fix-hypit-bom.ps1
# Fixes: CLI_ERROR  Unexpected token '', "{ ..." is not valid JSON
# Cause: Windows PowerShell 5.1 writes JSON files with an invisible BOM (Set-Content/Out-File -Encoding UTF8 or Unicode).
#        Node's JSON.parse cannot read a file that starts with a BOM. This script rewrites such files as plain UTF-8.
# Run:   Set-ExecutionPolicy -Scope Process Bypass -Force ; .\fix-hypit-bom.ps1

$ErrorActionPreference = "Stop"
$Project = "C:\Users\alc\--you-tubeautoaiproductdesign-4"

$roots = @(
  (Join-Path $Project "youtubeauto-local"),
  (Join-Path $env:USERPROFILE ".hypit"),
  (Join-Path $env:APPDATA "hypit"),
  (Join-Path $env:LOCALAPPDATA "hypit")
) | Where-Object { Test-Path -LiteralPath $_ }

if (-not $roots) { Write-Host "No Hypit folders found. Run: hypit doctor --debug  and check the file path in the stack trace." -ForegroundColor Yellow; return }

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$fixed = 0
Get-ChildItem -LiteralPath $roots -Recurse -File -Filter *.json -ErrorAction SilentlyContinue | ForEach-Object {
  $path = $_.FullName
  $b = [System.IO.File]::ReadAllBytes($path)
  $text = $null
  if ($b.Length -ge 3 -and $b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) { $text = [System.Text.Encoding]::UTF8.GetString($b, 3, $b.Length - 3); $kind = "UTF-8 BOM" }
  elseif ($b.Length -ge 2 -and $b[0] -eq 0xFF -and $b[1] -eq 0xFE) { $text = [System.Text.Encoding]::Unicode.GetString($b, 2, $b.Length - 2); $kind = "UTF-16 LE BOM" }
  elseif ($b.Length -ge 2 -and $b[0] -eq 0xFE -and $b[1] -eq 0xFF) { $text = [System.Text.Encoding]::BigEndianUnicode.GetString($b, 2, $b.Length - 2); $kind = "UTF-16 BE BOM" }
  if ($null -ne $text) {
    Copy-Item -LiteralPath $path -Destination "$path.bak-bom" -Force
    [System.IO.File]::WriteAllText($path, $text, $utf8NoBom)
    Write-Host "Fixed ($kind): $path" -ForegroundColor Green
    $fixed++
  }
}
Write-Host "`nFiles fixed: $fixed" -ForegroundColor Cyan

# Check that every JSON file now parses
$bad = 0
Get-ChildItem -LiteralPath $roots -Recurse -File -Filter *.json -ErrorAction SilentlyContinue | ForEach-Object {
  node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $_.FullName 2>$null
  if ($LASTEXITCODE -ne 0) { Write-Host "Still invalid JSON: $($_.FullName)" -ForegroundColor Red; $bad++ }
}
if ($bad -eq 0) { Write-Host "All JSON files parse correctly." -ForegroundColor Green }

Write-Host "`nNow run:" -ForegroundColor Yellow
Write-Host "  hypit doctor --debug"
Write-Host "  hypit auth login hypihub.default"
Write-Host "`nTip: in Windows PowerShell 5.1 never write JSON with Set-Content -Encoding UTF8. Use:"
Write-Host '  [System.IO.File]::WriteAllText($path, $json, (New-Object System.Text.UTF8Encoding($false)))'
