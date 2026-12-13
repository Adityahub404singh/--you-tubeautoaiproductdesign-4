import json
import sys

try:
    from faster_whisper import WhisperModel
except ImportError:
    print(json.dumps({"error": "faster_whisper_unavailable"}))
    raise SystemExit(2)

if len(sys.argv) != 2:
    print(json.dumps({"error": "audio_path_required"}))
    raise SystemExit(2)

model = WhisperModel("small", device="cpu", compute_type="int8")
segments, _ = model.transcribe(sys.argv[1], word_timestamps=True, vad_filter=True)
words = []
for segment in segments:
    for word in segment.words or []:
        words.append({"word": word.word.strip(), "start": float(word.start), "end": float(word.end)})
print(json.dumps({"segments": words}, ensure_ascii=False))
