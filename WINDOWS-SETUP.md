# YouTubeAuto.ai — Windows local setup

## Requirements
- Windows 10/11
- Node.js 22 LTS (Node 20+ minimum)
- Internet connection for the first dependency install
- PowerShell opened in the extracted project root

## One-command setup
Extract the ZIP, open the extracted `YouTubeAuto-Professional-Redesign` folder in VS Code, open Terminal > New Terminal (PowerShell), then run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup-local.ps1
```

The script installs/activates pnpm, creates `.env` if missing, generates a local `NEXTAUTH_SECRET`, installs dependencies, reconciles the stale lockfile against `package.json`, generates Prisma Client, creates/updates the local SQLite schema, and starts the dev server.

Open `http://localhost:3000`.

## Important project-specific notes
- The delivered `pnpm-lock.yaml` does not currently match `package.json` for Prisma and several dependencies. The setup script intentionally uses `pnpm install --no-frozen-lockfile` to regenerate a consistent lockfile. Do not use `--frozen-lockfile` for the first install.
- Local database URL is `file:dev.db`, which the Prisma runtime resolves to `prisma/dev.db`. The setup script runs `prisma db push` for a fresh local database.
- Keep `.env` private. Never upload it to GitHub or share API keys in screenshots.
- AI generation, OAuth publishing, payments, email, Cloudinary, and Redis-backed background jobs need their respective provider credentials/services. The homepage and basic local app can be inspected without configuring every provider.
- Autopilot execution is intentionally disabled in the current codebase; do not assume scheduled publishing is live.

## Useful commands
```powershell
pnpm dev
pnpm build
pnpm lint
pnpm test:video
```
Stop the server with `Ctrl+C`.
