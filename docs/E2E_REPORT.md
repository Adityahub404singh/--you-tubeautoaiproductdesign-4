# Local E2E Render Matrix

Run time: 2026-11-27T11:21:33.327Z | Mode: LOCAL with explicit FALLBACK for non-typography engines | Target: 35s, 1080x1920, 30 FPS.

No external provider calls are made by this matrix. Pollinations and paid providers are not invoked. Each successful row is a local FFmpeg/ASS render; non-typography requests are labeled fallback-only.

| Engine | Provider used | Fallback? | Target vs actual duration | Audio present | Ending validation | Black frames | MP4 valid (ffprobe full decode) | Render time | Failure reason | LIVE/LOCAL/FALLBACK | MP4 path | Result |
|---|---|---|---|---|---|---|---|---:|---|---|---|---|
| typography | ffmpeg-flite-local + ffmpeg-ass | no | 35s / 35s | yes | PASS | PASS | PASS | 21.8s |  | LOCAL | D:\yta-e2e\e2e_typography_1795778412864_b6ba73.mp4 | PASS |
| cinematic | ffmpeg-flite-local + ffmpeg-ass | yes | 35s / 35s | yes | PASS | PASS | PASS | 25.2s |  | FALLBACK | D:\yta-e2e\e2e_cinematic_1795778434721_0f3df3.mp4 | PASS |
| genai | ffmpeg-flite-local + ffmpeg-ass | yes | 35s / 35s | yes | PASS | PASS | PASS | 33.4s |  | FALLBACK | D:\yta-e2e\e2e_ai-generated_1795778459912_505ff0.mp4 | PASS |

## Cinematic engine samples

Local-only test path: FFmpeg/ASS, offline Flite voice, bundled local project artwork when scene prompts match; otherwise procedural illustration. No live providers were called. Bundled artwork license metadata is unavailable.

| Engine | Provider used | Fallback? | Target vs actual duration | Audio present | Ending validation | Black frames | MP4 valid | Render time | Failure reason | LIVE/LOCAL/FALLBACK | MP4 path |
|---|---|---|---|---|---|---|---|---:|---|---|---|
| Cinematic storytelling | cinematic-local-ken-burns | no | 36s / —s | no | FAIL | not validated | FAIL | 1.2s | voice_duration_mismatch | LOCAL | — |
| Documentary / educational | cinematic-local-ken-burns | no | 36s / —s | no | FAIL | not validated | FAIL | 0.9s | 4294967274 | LOCAL | — |
| Motivational cinematic | cinematic-local-ken-burns | no | 36s / —s | no | FAIL | not validated | FAIL | 1.0s | 4294967274 | LOCAL | — |

## Cinematic engine samples

Local-only test path: FFmpeg/ASS, offline Flite voice, bundled local project artwork when scene prompts match; otherwise procedural illustration. No live providers were called. Bundled artwork license metadata is unavailable.

| Engine | Provider used | Fallback? | Target vs actual duration | Audio present | Ending validation | Black frames | MP4 valid | Render time | Failure reason | LIVE/LOCAL/FALLBACK | MP4 path |
|---|---|---|---|---|---|---|---|---:|---|---|---|
| Cinematic storytelling | cinematic-local-ken-burns | no | 36s / —s | no | FAIL | not validated | FAIL | 0.9s | voice_duration_mismatch: Source voice is 25.08s; target speech length is 35.15s and safe tempo range is 0.72–1.28x. | LOCAL | — |
| Documentary / educational | cinematic-local-ken-burns | no | 36s / 36s | yes | PASS (speech ends 35.15s) | PASS | PASS (ffprobe + full decode) | 355.3s |  | LOCAL | D:\yta-e2e\cinematic-documentary-educational.mp4 |
| Motivational cinematic | cinematic-local-ken-burns | no | 36s / 36s | yes | PASS (speech ends 35.15s) | PASS | PASS (ffprobe + full decode) | 359.9s |  | LOCAL | D:\yta-e2e\cinematic-motivational.mp4 |
