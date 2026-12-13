# YouTubeAuto.ai — Visual Refinement V2

## Design intent

This update keeps the existing Kage landing-page experience and its motion/interaction code. It does not replace the homepage with a static template or change application routes, authentication, billing, generation, or publishing logic.

## Changes

- Replaced the repeated Japanese-temple hero background with a new photorealistic creator workstation showing an editing timeline, color grading, camera gear, and a warm/cool studio lighting mix.
- Reduced the Kage WebGL background to an atmospheric layer so it supports rather than competes with the product content. The animation remains enabled.
- Removed the repeated foreground garden cut-outs (maple branches, lanterns, stones, grass) that were covering text and cards across multiple sections. The Kage canvas and page reveal/motion interactions remain.
- Re-mapped the three creative-engine cards to assets that match their actual use: kinetic typography, camera production/B-roll, and an AI-generated character scene.
- Re-mapped the format cards to short-form character content, cinematic long-form footage, faceless typography, and AI series visuals.
- Shifted the visual palette from constant saturated red to charcoal, soft neutral text, muted warm accents, and restrained red. Existing red brand cues remain in small UI accents and CTA states.
- Refined footer conversion panel and borders to match the warmer, less neon visual system.
- Updated hero image preload and mobile hero crop.

## Files changed

- `public/landing-pages/kage.html`
- `public/landing-pages/yta-assets/yta-hero-workstation.webp` (new)

## What was deliberately not changed

- `app/page.tsx` and `KageLandingPage` route selection
- Kage/Three.js animation and interaction implementation
- Authentication, dashboard, API, generation pipeline, billing, OAuth, and database logic
- Existing feature and pricing claims

## Verification

- Confirmed the new hero asset exists and the HTML references it for desktop, mobile, and preload.
- Source-level HTML/style structure check completed.
- A full Next.js production build and browser regression test were not run in this environment. Run the local commands below before deployment.

## Local verification (PowerShell)

```powershell
corepack pnpm install --no-frozen-lockfile
corepack pnpm build
corepack pnpm lint
corepack pnpm test:video
corepack pnpm dev
```

Open `http://localhost:3000`, then check the landing page at desktop and mobile widths, test anchor navigation, Kage motion, reduced-motion settings, login/signup links, and footer links.

## Archive hygiene

The ZIP excludes real `.env` files, local SQLite databases, `node_modules`, `.next`, historical backup folders, and backup-suffixed files. `.env.example`, Prisma schema/migrations, and application source are retained. Never add API keys, OAuth secrets, or production database credentials to the archive.
