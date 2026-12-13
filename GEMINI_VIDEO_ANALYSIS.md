# Gemini video quality analysis

Gemini is used only to review the final rendered MP4. FFmpeg/FFprobe remain responsible for technical validation and rendering; existing image/video and voice providers are unchanged.

## Configuration

Set these server-side variables in the deployment secret manager (never in browser code):

- `GEMINI_API_KEY`
- `GEMINI_VIDEO_MODEL` (default: `gemini-3.8-flash`)
- `GEMINI_MAX_VIDEO_BYTES` (default: 524288000)
- `GEMINI_ANALYSIS_TIMEOUT_MS` (default: 720000)
- `REDIS_HOST`, `REDIS_PORT`, and optional `REDIS_PASSWORD`
- Existing `DATABASE_URL`, and `FFMPEG_PATH` / `FFPROBE_PATH` if not on `PATH`

Apply the additive database migration with `npx prisma migrate deploy`, then start the application and a separate analysis worker with `npm run worker:gemini-analysis`. Redis must be reachable by both. The worker processes one analysis at a time and has a two-job-per-minute limiter. Provider calls are not automatically retried, avoiding duplicate paid analysis requests after ambiguous network failures.

Authenticated clients call `POST /api/videos/{videoId}/quality-analysis` to enqueue and `GET` the same URL to poll. The API accepts only an owned Prisma `Video` record whose `videoFileUrl` points to an existing MP4 under managed `storage/videos`. The browser cannot submit a filesystem path. Each record is unique per video, and completed results are reused rather than re-uploaded.

## Rights, capability, and cost notes

The Google Gen AI JavaScript SDK Files API uploads the final MP4. The worker waits for the file to become active, starts a background Interactions API analysis, polls to completion, and deletes the uploaded file in a `finally` cleanup. The documented default model is `gemini-3.8-flash`, which currently lists video input support. An API key's actual account/project access still depends on Google account, region, and quota configuration; no key was available here to test live access.

Google bills according to the selected model's current input/output token pricing and video sampling, so cost varies with duration and output. Review [official Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and project quotas before enabling production traffic. Upload and model inference can consume paid quota. This project makes no paid calls in automated tests.

Gemini's factual review is a list of claims to verify, not fact-checking evidence. It provides subjective content suggestions and no numeric score. Recommended scene changes are returned for creator review; no scene is regenerated automatically.
