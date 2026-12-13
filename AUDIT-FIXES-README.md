# YouTubeAuto duration / script audit bundle

This bundle contains the uploaded audit files with targeted fixes applied.

## Fixes applied

1. **Script-to-scene integrity:** scene narration is now checked against the complete script using normalized word tokens. Missing, reordered, duplicated, or substituted narration is rejected before rendering. Invalid Groq scene output falls back to the local script template.
2. **Audio duration probing:** renderer now asks ffprobe for both stream and container metadata and falls back to `format.duration` when MP3 stream duration is absent. It uses argument-safe `execFile` rather than shell interpolation for this probe.
3. **Explicit target handling:** renderer distinguishes an omitted target from an empty/null target, avoiding accidental validation against numeric zero.
4. **Regression coverage:** added tests for complete ordered scene narration.

## Tests run in this environment

Passed:
- `node --test tests/local-script-template.test.mjs tests/scene-planner.test.mjs`
- `node --check` on the modified `.mjs` and renderer `.js` files.

Not run:
- Full Next.js build / TypeScript check, because this audit ZIP does not include `node_modules` and the complete project.
- `voice-caption.test.mjs` cannot load here because its `msedge-tts` dependency is not installed in this isolated audit environment.

## Apply

Extract this ZIP over a backup copy of the project, preserving your `.env`, database, `storage`, generated videos, and other local data. Then run:

```powershell
node --test tests/local-script-template.test.mjs tests/scene-planner.test.mjs
npx tsc --noEmit
npm run build
```

The strict renderer duration checks remain in place intentionally; narration is never silently cut to force a duration match.
