# YouTubeAuto.ai — redesign and audit notes

## What changed

- Switched the active `/` route from the Kage experimental scene to the existing product-led `YouTubeAutoLanding` experience.
- Activated the existing dedicated landing stylesheet from the root layout.
- Retained the current login, signup, upgrade, contact, privacy, dashboard and API routes.
- Updated page metadata to describe the product as an AI-assisted video creation workspace.
- Reconciled the Free allowance shown on the landing and billing pages to the application store/dashboard rule: 10 free video generations (tracked as a lifetime `freeVideosUsed` counter in the supplied source).
- Updated public pricing feature descriptions to match the supplied billing page's plan feature set more closely.
- Removed claims that Autopilot execution is currently available. The supplied `/api/autopilot/run` endpoint intentionally returns HTTP 503 until explicit owner approval.
- Clarified that creative showcase tiles are illustrative concepts, not customer case studies.
- Added accessible mobile navigation state attributes.

## Product positioning used

YouTubeAuto.ai is presented as an AI-assisted creator workflow: plan a topic, prepare a script and voiceover, assemble a video draft, review it, and organise its release. The landing page does not promise that every step is fully autonomous.

## Important implementation facts found in the supplied source

- The original active home route rendered `KageLandingPage` inside a fixed-height, overflow-hidden main element. That was not a useful long-form product homepage.
- A complete alternative product-led landing component and stylesheet already existed under `components/landing/`, but was not active on `/`.
- `lib/store.ts` and the dashboard usage display use a 10-video free allowance; the billing page had said 2.
- `app/api/autopilot/run/route.ts` explicitly disables execution with HTTP 503.
- The supplied package uses Next.js 16.1.6 and React 19.2.0.

## Verification status

- Source-level route and configuration review completed.
- Automated build, TypeScript, ESLint and runtime/browser checks were NOT run in this environment because the ZIP excludes `node_modules` and package-manager bootstrap could not reach the npm registry.
- Do not deploy until the local build and smoke checks below pass.

## Local verification (Windows PowerShell)

```powershell
# From the project root
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup-local.ps1

# After setup, use these checks as needed:
pnpm build
corepack pnpm lint
corepack pnpm test:video
```

If Corepack cannot download pnpm, install the pnpm version compatible with the lockfile and retry. Configure the required environment variables from `.env.example` / project documentation; never commit real secrets.

## Deployment checks

1. Confirm the production database URL and apply the intended Prisma migrations using the project's deployment procedure.
2. Confirm FFmpeg/FFprobe and persistent media storage are available in the chosen hosting environment.
3. Configure OAuth callback URLs for YouTube and Instagram using the production domain.
4. Test signup, login, onboarding, video generation, storage retrieval, quality analysis, billing and connected-account upload paths.
5. Confirm the exact plan prices and entitlements with the Razorpay product configuration before accepting payments.
6. Keep Autopilot labelled disabled until the owner explicitly approves and tests its end-to-end worker, approval and publishing path.
7. Test the landing page at desktop, tablet and mobile widths, including keyboard navigation and reduced-motion preferences.

## Security / archive hygiene

The delivery archive omits local SQLite database files and historical backup copies. It retains the Prisma schema and migration sources. It also omits `.env` secrets while retaining `.env.example` if present. Keep all real API keys and OAuth secrets in deployment environment variables.


## Windows setup update
Use `WINDOWS-SETUP.md` and `setup-local.ps1` for first-time setup. The delivered pnpm lockfile is out of sync with package.json (notably Prisma versions), so the first install must use `pnpm install --no-frozen-lockfile`; the setup script handles this and regenerates the lockfile.
