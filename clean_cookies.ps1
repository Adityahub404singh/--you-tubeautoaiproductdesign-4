param(
    [string]$InputFile = ".\cookies.txt",
    [string]$OutputFile = ".\cookies_clean.txt",
    [string]$DomainFilter = "",
    [switch]$KeepExpired
)

if (-not (Test-Path $InputFile)) {
    Write-Error "File nahi mili: $InputFile"
    exit 1
}

$nowUnix = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$trackerPattern = '(doubleclick\.net|google-analytics\.com|googletagmanager\.com|analytics|adsystem|adservice|ads\.|tracking|telemetry|hotjar|clarity\.ms|mixpanel|segment\.io|criteo|taboola|outbrain|scorecardresearch|quantserve)'

$headerLines = New-Object System.Collections.Generic.List[string]
$validCookies = New-Object System.Collections.Generic.List[string]

$totalLines = 0
$expiredCount = 0
$trackerCount = 0
$filteredOutCount = 0

Get-Content -Path $InputFile | ForEach-Object {
    $line = $_
    $totalLines++

    if ($line -match '^\s*#' -or [string]::IsNullOrWhiteSpace($line)) {
        if ($headerLines.Count -lt 4) {
            $headerLines.Add($line)
        }
        return
    }

    $parts = $line -split "`t"
    if ($parts.Count -lt 7) {
        return
    }

    $domain = $parts[0].Trim()
    $expiryRaw = $parts[4].Trim()

    if ($DomainFilter -and ($domain -notlike "*$DomainFilter*")) {
        $filteredOutCount++
        return
    }

    if ($domain -match $trackerPattern) {
        $trackerCount++
        return
    }

    [long]$expiryVal = 0
    if ([long]::TryParse($expiryRaw, [ref]$expiryVal)) {
        if (-not $KeepExpired -and $expiryVal -gt 0 -and $expiryVal -lt $nowUnix) {
            $expiredCount++
            return
        }
    }

    $validCookies.Add(($parts[0..6] -join "`t"))
}

$outputLines = New-Object System.Collections.Generic.List[string]
if ($headerLines.Count -gt 0) {
    foreach ($h in $headerLines) { $outputLines.Add($h) }
} else {
    $outputLines.Add("# Netscape HTTP Cookie File")
}

foreach ($c in $validCookies) {
    $outputLines.Add($c)
}

Set-Content -Path $OutputFile -Value $outputLines -Encoding UTF8

Write-Host "Done! Output saved to: $OutputFile" -ForegroundColor Green
Write-Host "Total lines read : $totalLines"
Write-Host "Kept cookies     : $($validCookies.Count)" -ForegroundColor Cyan
Write-Host "Expired removed  : $expiredCount"
Write-Host "Trackers removed : $trackerCount"
if ($DomainFilter) {
    Write-Host "Other domains    : $filteredOutCount (filtered by '$DomainFilter')"
}
