# Studio Zenith pipeline audit

Audit performed before implementation changes. Scope is the existing Next.js Studio Zenith pipeline; no database, credentials, uploads, or generated assets were changed during this inspection.

## Existing request flow

`app/dashboard/new-prompt/page.tsx` selects a visual pillar and category, requests a script from `app/api/videos/generate/route.ts`, requests narration from `app/api/voiceover/route.ts`, generates a thumbnail, then calls `app/api/video/generate/route.js`. A successful MP4 URL and quality report are stored in browser-local application state through `lib/store.ts`, then shown in the result view and My Videos dashboard. The render route creates storage directories and writes media under `storage`; the existing store/dashboard do not persist the rendered MP4 or its reports to Prisma.

Scene generation is requested from the script provider as JSON. `lib/video-pipeline.mjs` validates narration coverage and provides media checks. Rendering can attempt Kling, Replicate FLUX images with Ken Burns animation, or Pexels stock clips. `app/api/video/generate/typography-helper.js` creates ASS captions and renders a static-color composition. `app/api/video/generate/music-helper.js` only accepts local tracks with adjacent JSON license manifests. The render endpoint probes the MP4 and checks video/audio streams, dimensions, duration, FPS, scene count, and black-frame scan before returning `success: true`.

## Current category and engine wiring

- `lib/category-registry.mjs` is a subcategory/template registry (hooks, title, and music labels), not a full engine profile registry.
- `app/dashboard/new-prompt/page.tsx` presents three pillars, but it sends only the category to the script and render endpoints. It does not send the selected pillar/engine.
- The page filters pillar entries against registry keys. Categories including Business Documentary, Travel, Emotional Stories, Characters, Fantasy, and AI Influencer are therefore hidden. Required Sci-Fi is also absent.
- `app/api/video/generate/route.js` selects rendering mode from a separate hard-coded `CAT` map. This map predates the Studio pillars and maps some Gen-AI categories to typography or general cinematic rendering; unknown categories silently become general cinematic.
- Script profiles are separately hard-coded in `app/api/videos/generate/route.ts`; voice profiles are separately hard-coded in `app/api/voiceover/route.ts`. The page has no voice, music, ratio, resolution, FPS, scene-count, or duration controls.

## Reported errors and root causes

1. **`msedge-tts provider failed`** — `app/api/voiceover/route.ts` catches all Edge TTS failures and logs only a generic line, so the actual runtime cause is discarded. It streams, writes, then validates with FFprobe/FFmpeg, but no automated test exercises the real stream or decoded audio. A reported HTTP 200 alone is insufficient. Fix: preserve provider fallback, return useful sanitized failure categories, log only safe error type/code, and test stream completion plus file decoding/RMS using a mocked provider contract. Live Edge service behavior remains a separate external verification.
2. **Flux insufficient balance** — `lib/replicate-image.mjs` classifies the provider response and `ai-scene-helper.js` logs the category, but the helper collapses it to `false`. The caller then loses the cause and ultimately emits a generic pipeline error if there is no valid fallback. Fix: propagate a structured provider failure to the route/UI and stop Gen-AI rendering when no explicitly permitted, genuinely configured fallback exists. No balance retry should occur.
3. **Flux transient failures** — request/network and transient HTTP failures are classified, but POST requests are not retried. This avoids duplicate paid predictions after ambiguous responses. Fix: expose a retryable failure and user retry action; do not blindly repeat a paid request. For a confirmed pre-creation 429 only, any automatic retry must be bounded and tested before enabling.
4. **`AI Scene: 0/4 images generated`** — the message is a downstream symptom: each FLUX request may fail due to missing credentials, insufficient balance, transient provider failure, invalid output, or missing output directory; `ai-scene-helper.js` reduces all of these to `false`. The renderer correctly refuses an incomplete sequence, but the route loses the actionable cause. Fix: ensure the scene directory exists, retain per-scene failure categories, require all planned scenes, and show the reason without substituting unrelated footage.
5. **Kling skipped** — `app/api/video/generate/route.js` intentionally requires `KLING_API_KEY`, `KLING_MODEL`, and `KLING_OUTPUT_USE_APPROVED=true`. This is a correct safety gate; the corresponding skip message is expected until the operator configures and approves terms. Keep it disabled unless explicitly configured.
6. **Music skipped** — `music-helper.js` requires a local music file and adjacent commercial-use manifest; the configured local tracks inspected during the audit had no manifest, so narration-only output is correct. Separately, `mixVoiceWithMusic` references `FFMPEG` without defining it, so an otherwise eligible track would fail in the mixer and silently fall back to voice-only. Fix: define/use the configured executable and return a structured mix failure; retain the manifest gate and narration-only fallback.

## Rendering and validation findings

- `app/api/video/generate/route.js` currently hard-codes Shorts to 1080x1920 and long form to 1920x1080, 30 FPS. It does not accept square or 720p output settings.
- `createQualityReport` in `lib/video-pipeline.mjs` validates the MP4 container/streams, dimensions, duration, frame rate, scene completeness, and black-frame scan. The route validates source narration PCM before mixing, but does not decode/RMS-check final mixed audio. Its success flag is gated on the report, which is good; the final audio check should be strengthened.
- Current progress UI tracks script, voice, thumbnail, and render as four client-side stages. It does not report scene planning, visual generation, music processing, FFmpeg progress, or final validation.
- `buildStockSceneRenderArgs` requires one clip per planned scene; fallback clips are marked with Pexels provenance. Keep that explicit licensing/provenance behavior and never use the current generic category query as a silent Gen-AI substitute.
- `app/api/video/generate/typography-helper.js` has a small fixed theme map, mostly shares one font/animation and centers captions; several category profiles fall through to `general`. It does not reliably implement word-level timing or safe-area-aware typography.
- `app/api/video/generate/ai-scene-helper.js` currently renders still FLUX images with Ken Burns motion, not generated video. Its provider provenance must continue to identify images and not claim AI video clips.
- FFmpeg/FFprobe are already available on this machine. Existing `storage` contains user/project media; local verification must use isolated temporary output paths and must not clean or overwrite existing storage files.

## Dependencies and test assets

Installed dependencies already include Next.js, Prisma client, Groq, Replicate, ElevenLabs, `msedge-tts`, `sharp`, and BullMQ. FFmpeg and FFprobe executables are available on PATH. No Redis/Docker/WSL installation is needed for the synchronous renderer. Existing tests cover the generic scene timeline, provider error classification, manifest validation, stock arguments, and mocked Replicate cases in `tests/video-pipeline.test.mjs`; they do not cover the full category registry, route engine selection, voice route contracts, music mixing, progress, or final output decode.

The local storage tree contains existing MP4, MP3, image, and temp files. They are user/project data and are out of bounds for cleanup or overwrite. A no-cost local render check should create its own generated test media in a new temporary directory and remove only files created by that test after confirming paths. No real Replicate, Kling, Pexels, ElevenLabs, Groq, or Gemini calls are permitted for automated tests or this audit.

## Proposed implementation sequence

1. Add a maintainable profile registry with unique profile IDs, canonical category IDs, engine routing, script/visual/timing/voice/music/transition/output/validation settings; wire UI selection and both APIs to the same profile.
2. Preserve current paid-provider opt-in gates; improve structured Flux errors, transient retryability, missing-output diagnostics, and explicit fallback choice/provenance.
3. Improve typography templates per profile, safe-area placement, word/line animation timing, and readable responsive layouts.
4. Add voice controls to the Studio request contract, improve safe provider diagnostics and real output validation, and keep provider fallback behavior honest.
5. Fix the music executable reference, preserve license-manifest rejection, and validate the mixed output. Add no music assets or licenses without verified terms.
6. Add configurable aspect/resolution/FPS to the render contract, progress events for real pipeline stages, final mixed-audio decode/RMS validation, and preserve success gating on the final report.
7. Add registry/routing/provider/validation tests with mocks, then run requested tests, TypeScript, targeted ESLint, production build, and isolated local render checks. External/paid stages will be marked blocked rather than represented as passing.

## Boundaries

This audit report is the only new file at this point. No source code, database, `.env` file, credential, user asset, migration, Redis service, or publishing setting has been changed. Source-file backups will be made before modifying any existing implementation files.
