# Studio Zenith: Current Architecture (post M10)

Verified against the current working tree on 2026-11-27. `STUDIO_ZENITH_AUDIT.md` and the earlier M0 snapshot are historical. The worktree was already extensively dirty; existing modifications, backup files, and `yta-assets-*` directories were preserved. No commit was created. Prisma schema validation passed, but no migration was applied because the existing database has historical migration drift and `migrate dev` proposed resetting it.

## Current capability status

| Area | Status | Evidence and limitations |
|---|---|---|
| App and UI | Working / partial | Next.js App Router remains; `/dashboard/studio` provides a guided wizard and project controls. The existing dashboard and generation routes remain in place. Persistence-dependent controls cannot work until the database migration issue is resolved. |
| Catalog and contracts | Partial | `data/studio-catalog.json` contains 7 groups and 87 subcategories, free-mode engine declarations and presets; shared Zod contracts and provider capability/health interfaces exist. Category registry is a compatibility wrapper. Admin CRUD is not implemented. |
| Prisma persistence | Blocked | Additive Project, Scene, Asset, RenderJob, PublishRecord, Category, Subcategory and Preset models validate. The existing SQLite database has drift/unapplied history; migration was deliberately not run after Prisma proposed a reset. No migration file was safely generated. |
| Script and duration | Partial | Groq then Gemini free-tier adapter path, category context, deterministic validation/repair and chapter splitting are implemented. Voice-speed sample calibration is not wired end to end; long-form generation is not fully verified. |
| Voice and captions | Partial / real provider path | Edge TTS voice catalog is queried at runtime; voice styles and per-request settings are exposed. faster-whisper helper is available with flagged approximate fallback, but faster-whisper and multilingual OFL font bundle are not installed. No live-provider calls were made during testing. |
| Visual planning and assets | Partial | Scene planner has fixed style seed, relevance guard and faceless prompt constraints. Authenticated imported-clip route records provenance. Existing stock/render paths remain; complete Pollinations/Pexels/Pixabay adapter chain and procedural scene fallback are not unified. |
| Render and audio | Partial / local FFmpeg | Format/reframe helpers cover 9:16, 16:9, 1:1, 4:5, and render route has ending/export checks, full decode, voice tail, music manifest gating, ducking and loudness handling. Automatic repair-once, full codec/container detection and all ending checks in production route remain incomplete. |
| Jobs | Partial | In-process resumable staged queue supports checkpoints, progress, retry, cancel and recovery logic. Persisted execution depends on Prisma migration. BullMQ worker factory is opt-in but queue runtime integration is not active. |
| Trends, SEO and thumbnails | Partial | Free public-source trend fetchers use cache and distinguish measured data from suggestions; offline fallback is labeled. SEO metadata and three thumbnail concepts are generated as prompts; actual thumbnail rendering/editor is incomplete. YouTube trends require optional API key. |
| Publishing | Partial | Server-side persisted approval checks gate YouTube/Instagram upload routes; DEMO_MODE forces YouTube unlisted. Instagram OAuth tokens use encrypted SocialAccount storage. DB migration blocks runtime verification; scheduled queue worker and end-to-end scheduling are incomplete. |
| Provider honesty / free mode | Partial | Provider health returns unknown unless available metadata exists. Optional paid image/video integrations are disabled by default via `ENABLE_OPTIONAL_PAID_PROVIDERS`; free mode has no text-to-video generation, except imported clips. |
| Automated QA | MOCK/LOCAL passed | `tests/video-workflows.mock.test.mjs` uses synthetic local FFmpeg/FFprobe media for representative workflows, including 5-minute output. It does not validate live provider integrations or the complete real production pipeline. |

## Current checks

- `npx tsc --noEmit`: PASS.
- `npm run test:video`: PASS, 49 tests.
- `npm run lint:ratchet`: PASS; 181 active files, 20 baseline errors across 15 files, 9 warnings, no errors above baseline.
- FFmpeg/FFprobe are available locally. Python 3.13 is available; `faster-whisper` is not installed. Redis was not installed or contacted.

## Known lint debt (baseline, not fixed)

- `app/dashboard/channels/loading.tsx`, `app/dashboard/channels/page.tsx`, `app/dashboard/my-videos/page.tsx`, `app/dashboard/new-prompt/page.tsx`, `app/dashboard/page.tsx`, `app/onboarding/page.tsx`, `components/admin/admin-header.tsx`, `components/admin/admin-stats.tsx`, `components/admin/recent-users.tsx`, `components/admin/video-approval-list.tsx`, `components/dashboard/content-calendar.tsx`, `components/dashboard/dashboard-header.tsx`, `components/dashboard/recent-videos.tsx`, `components/dashboard/stats-overview.tsx`: `react-hooks/set-state-in-effect`.
- `components/landing/pricing.tsx`: `react/no-unescaped-entities`.

A8 is amended: stop only on new typecheck, test, or lint failures in files touched; recorded pre-existing baseline failures do not block. Run `npm run lint:ratchet` to enforce the per-file error baseline. No auto-fix was run.

## Next work / blockers

1. Resolve the historical Prisma migration drift with an explicit safe database strategy; do not reset the existing database. Then apply an additive migration and verify persistence routes.
2. Complete real end-to-end local render flow, calibration from actual voice samples, speech-aligned captions and bundled licensed multilingual fonts.
3. Integrate persisted job repository with queue stages; add BullMQ adapter activation only when `REDIS_URL` is configured.
4. Finish stock/procedural visual adapters, codec capability detection, render repair-once, actual thumbnails, publishing scheduler and admin CRUD.
5. Run live-provider checks manually only when explicitly configured; no live checks were run in this implementation pass.
