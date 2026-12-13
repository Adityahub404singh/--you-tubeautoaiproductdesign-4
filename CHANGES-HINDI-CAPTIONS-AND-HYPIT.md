# Changes in this build

## Hindi/Devanagari captions (verified with real FFmpeg renders)
- NEW `lib/caption-ass.mjs`: caption generator moved out of route.js. Hindi now uses the bundled
  "Noto Sans Devanagari" with Spacing 0 (a non-zero spacing splits Devanagari clusters), scaled up
  (the font has tall line metrics), canvas = real output size (9:16, 16:9, 4:5, 1:1, 720p/1080p),
  smart wrapping inside margins, no blank frame between caption cards.
- `lib/video-pipeline.mjs` and `app/api/video/generate/ai-scene-helper.js`: the `ass` filter now gets
  `fontsdir` (public/fonts) and `shaping=complex` through `assFilterArg()`.
- `app/api/video/generate/route.js`: imports `generateASS` from the new module and passes the real width/height.
- NEW `tests/caption-ass.test.mjs` (7 tests, one is a real FFmpeg render); added to `npm run test:video`.

## Hypit Reference Lab fixes
- `app/api/hypit/references/route.ts`: `userId` was never defined (tsc error TS2304, runtime 500). Now requires login,
  lists only the user's own references, checks the real file signature, no client-supplied MIME type.
- `app/api/hypit/references/[id]/video/route.ts`: streams with HTTP Range support instead of reading up to 500 MB into memory.
- `app/dashboard/hypit/page.tsx`: no refetch loop when selecting a reference; works even if `/api/hypit/status` is missing.
- `scripts/fix-hypit-bom.ps1`: removes UTF-8/UTF-16 BOM from Hypit JSON files (cause of
  `CLI_ERROR Unexpected token '', "{ ... is not valid JSON`).

## Not in this build (still to do)
Studio Render/Preview/Download UI, timeline editor, using uploaded reference media inside the render.
NOTE: next.config.mjs rewrites /storage/* to /api/storage/*, but app/api/storage is not in the source ZIP.
