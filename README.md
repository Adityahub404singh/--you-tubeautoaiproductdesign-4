# YouTubeAuto.ai Studio

Full-stack automated short-form video studio for **local & AI clipping**, **Cloudinary cloud delivery**, and **scheduled autoposting** to **YouTube Shorts** and **Instagram Reels** (Next.js 16, React 19, TypeScript, Prisma + Neon PostgreSQL, Vercel).

- Live Alias: https://v0-you-tube-auto-ai-product-design.vercel.app
- Repo: https://github.com/Adityahub404singh/--you-tubeautoaiproductdesign-4

## Local Setup (PowerShell)

```powershell
git clone [https://github.com/Adityahub404singh/--you-tubeautoaiproductdesign-4.git](https://github.com/Adityahub404singh/--you-tubeautoaiproductdesign-4.git)
Set-Location "--you-tubeautoaiproductdesign-4"
pnpm install
npx prisma generate
npx tsc --noEmit --incremental false
npm run dev
```

## Clipping & Autoposting Rules

- **Local Clipping:** Use FFmpeg (`winget install Gyan.FFmpeg`) and keep raw source clips in `draft`.
- **Cloudinary First:** Hosted Instagram Reels require public `https://res.cloudinary.com/...` URLs.
- **SocialAccount Schema:** Uses `platformUserId`, `accountName`, `accessToken`, `refreshToken`, `accessTokenExpiry`, and `isConnected` (no `providerAccountId` or `metadataJson`).
- **Hobby Cron Cadence:** `vercel.json` keeps daily crons (`0 4 * * *`, `30 4 * * *`); use GitHub Actions or `cron-job.org` with `Authorization: Bearer <CRON_SECRET>` for hourly `/api/studio/cron` and `/api/cron/autopilot` runs.
- **SEO Routes:** `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx`, and `lib/seo.ts`.
