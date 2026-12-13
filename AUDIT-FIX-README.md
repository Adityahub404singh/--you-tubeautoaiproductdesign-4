# YouTubeAuto — consolidated audit and targeted fixes

This archive combines the 237-entry source audit ZIP with the six latest core files supplied separately. The latest core copies overwrite older copies in the audit archive.

## Targeted changes in this archive
1. `app/api/videos/generate/route.ts`: corrected fallback-script word-count diagnostic from a literal `\\s` pattern to the whitespace regex `/\s+/`. The prior log value `fallbackScriptWords: 1` was a diagnostic bug; it did not itself prove the script contained one word.
2. `src/shaders/warp-field/WarpFieldBackground.tsx`: added `"use client"` because this component uses React hooks and browser APIs.
3. `app/api/instagram/status/route.js`: handles upstream timeout as a temporary status-refresh failure (HTTP 200 with `statusCheck: "temporarily_unavailable"`) while retaining the locally stored connected state. Other errors remain visible as errors.
4. `app/dashboard/new-prompt/page.tsx`: includes the duration calibration implementation from the consolidated audit snapshot.
5. Latest renderer, voiceover, WarpField renderer, Instagram route and script route files from `YouTubeAuto-Missing-Core.zip` are included.

## Important audit findings
- Groq `json_validate_failed` is an upstream structured-output/prompt failure. The app falls back locally; it should be monitored with the newly corrected fallback word-count diagnostic.
- The previous `fallbackScriptWords: 1` log was caused by an incorrectly escaped whitespace regex in the diagnostic itself. The script's separate real word-count validation uses `/\s+/`.
- A renderer HTTP 422 still requires the exact response JSON / server error body from the current run to identify which renderer validation condition failed. This archive does not bypass renderer validation.
- The production build error reported earlier is addressed at the component boundary by adding `"use client"` to `WarpFieldBackground.tsx`. A full build must still be run in the user's actual project to verify all import traces and environment-dependent code.
- The archive is a source snapshot/patch, not a claim that a complete production build or actual video render has been executed in this environment.

## Apply safely
1. Stop `npm run dev` with Ctrl+C.
2. Back up the project folder (the user already has a dated backup; create another before applying).
3. Extract this ZIP into the project root and choose merge/replace for files.
4. Do not overwrite `.env`, database files, `storage`, generated media, or user data. Those are not part of this archive.
5. Run:
   ```powershell
   node --test tests/local-script-template.test.mjs tests/scene-planner.test.mjs
   npx tsc --noEmit
   npm run build
   ```
6. If the build passes, run one 40-second Short. If rendering returns 422, capture the response body from browser Network tab (`/api/video/generate` -> Response) and the matching server log. Do not repeatedly regenerate without capturing it.

## Scope
The archive contains the source/config files from the uploaded 237-entry audit ZIP plus the six files in the latest missing-core ZIP. It excludes `.env`, node_modules, `.next`, database, storage and generated media.
