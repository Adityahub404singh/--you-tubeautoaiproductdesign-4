$ErrorActionPreference = 'Stop'

Write-Host "`nYouTubeAuto.ai - Windows local setup`n" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js is not installed. Install Node.js 22 LTS, reopen PowerShell, and run this script again."
}
$nodeMajor = [int]((node -p "process.versions.node.split('.')[0]").Trim())
if ($nodeMajor -lt 20) {
  throw "Node.js 20 or newer is required. Detected: $(node --version)"
}
Write-Host "Node: $(node --version)" -ForegroundColor Green

if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
  Write-Host "Installing pnpm..." -ForegroundColor Yellow
  if (Get-Command corepack -ErrorAction SilentlyContinue) {
    corepack enable
    corepack prepare pnpm@10.28.0 --activate
  }
  if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    npm install --global pnpm
  }
}
Write-Host "pnpm: $(pnpm --version)" -ForegroundColor Green

if (-not (Test-Path '.env')) {
  Copy-Item '.env.example' '.env'
  $secretBytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Fill($secretBytes)
  $secret = [Convert]::ToBase64String($secretBytes)
  $envText = Get-Content '.env' -Raw
  $envText = $envText.Replace('NEXTAUTH_SECRET="replace-with-a-long-random-secret"', "NEXTAUTH_SECRET=`"$secret`"")
  Set-Content -Path '.env' -Value $envText -NoNewline
  Write-Host "Created .env with a generated local auth secret." -ForegroundColor Green
} else {
  Write-Host ".env already exists; leaving it untouched." -ForegroundColor Yellow
}

Write-Host "Installing dependencies and reconciling pnpm-lock.yaml with package.json..." -ForegroundColor Cyan
pnpm install --no-frozen-lockfile
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed. Check the pnpm output and internet connection." }

Write-Host "Generating Prisma client..." -ForegroundColor Cyan
pnpm exec prisma generate
if ($LASTEXITCODE -ne 0) { throw "Prisma client generation failed." }

Write-Host "Creating/updating local SQLite schema..." -ForegroundColor Cyan
pnpm exec prisma db push
if ($LASTEXITCODE -ne 0) { throw "Database setup failed. Check DATABASE_URL in .env." }

Write-Host "`nSetup complete. Starting YouTubeAuto.ai at http://localhost:3000`n" -ForegroundColor Green
pnpm dev
