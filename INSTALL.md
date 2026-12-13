# YouTubeAuto.ai — Immersive Fusion 3D Landing Patch

This is a **landing-page patch**, not a replacement for the whole application. It replaces the public `/` page and its dedicated landing assets only. It does not include or overwrite authentication, Prisma schema/client, API handlers, billing, dashboard pages, or existing route folders.

## What is included

- Cinematic blue/cyan visual system with deep navy backgrounds and glass surfaces.
- Existing Three.js r128 WarpField WebGL canvas in the hero.
- Full-page 3D atmosphere: perspective grid, rotating orbital rings, floating image panels, light core and particles.
- Mouse-responsive parallax / perspective tilt across the landing experience.
- Scroll-responsive atmospheric depth shift.
- 3D depth on hero workspace, feature cards, showcase images, pricing cards and orbit graphic.
- Responsive fallbacks and `prefers-reduced-motion` handling.
- All six supplied reference images copied into `public/youtubeauto/` and used by the page/backgrounds.
- Existing `/login`, `/signup`, `/upgrade`, `/contact`, and `/privacy` links retained.

## Before copying

1. Make a backup or commit your project.
2. Stop the dev server with `Ctrl+C`.
3. Extract this ZIP into the project root, preserving folders, and allow overwrite for the included files.

Included paths:

- `app/page.tsx`
- `components/landing/youtubeauto-landing.tsx`
- `components/landing/youtubeauto-landing.css`
- `src/shaders/threeui.css`
- `src/shaders/three128.d.ts`
- `src/shaders/warp-field/WarpFieldBackground.tsx`
- `src/shaders/warp-field/warpFieldRenderer.ts`
- `public/youtubeauto/*` (six supplied image assets)

## Keep your existing `app/layout.tsx`

Do **not** replace your `app/layout.tsx`. Keep your providers, metadata, analytics, and existing `./globals.css` import. Ensure these two imports appear immediately after `import "./globals.css"` (add only if missing):

```tsx
import "@/src/shaders/threeui.css";
import "@/components/landing/youtubeauto-landing.css";
```

The included `threeui.css` has already had the missing `fragment-mono.woff2` font-face reference removed; its existing `ui-monospace` fallback remains in use.

## Dependencies

The supplied WarpField renderer intentionally imports `three128`. From the project root, run only if the alias is not already installed:

```powershell
npm install --save-exact "three128@npm:three@0.128.0"
npm install -D @types/three@0.128.0
```

The included `src/shaders/three128.d.ts` supplies the alias declaration. Do not change the renderer import to `three`.

## Run and verify

```powershell
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npx tsc --noEmit
npm run dev
```

Open `http://localhost:3000`, test desktop and mobile, move the pointer across the page, scroll through the sections, and check the browser console. The orbital rings rotate continuously; the atmospheric grid and floating image panels respond to pointer/scroll; the hero WarpField uses the included Three.js WebGL renderer.

After checking the dev page, stop the server and run:

```powershell
npm run build
```

## Notes

- The four pricing plans and displayed plan limits are retained from the supplied landing source; confirm commercial terms before publishing.
- Testimonial/story copy is labelled illustrative, not real customer reviews.
- The six supplied images are used as local assets; no remote image host is required for the showcase/background imagery.
- This package cannot verify your local `.env`, database connection, YouTube/Instagram credentials, or production deployment settings.
