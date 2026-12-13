import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

export function approximateWordTimings(text, durationSeconds) {
  const words = String(text || "").trim().split(/\s+/u).filter(Boolean);
  const weights = words.map((word) => Math.max(1, [...word].length));
  const total = weights.reduce((sum, value) => sum + value, 0) || 1;
  let cursor = 0;
  return words.map((word, index) => {
    const start = cursor;
    cursor += Math.max(0.04, durationSeconds * weights[index] / total);
    return { word, start, end: Math.min(durationSeconds, cursor) };
  });
}

export async function transcribeWordTimings({ audioPath, text, durationSeconds, python = process.env.PYTHON_PATH || "python", timeoutMs = 120000 } = {}) {
  try {
    const helper = path.resolve(process.cwd(), "scripts", "transcribe_audio.py");
    const result = await execFileAsync(python, [helper, audioPath], { timeout: timeoutMs, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
    const parsed = JSON.parse(result.stdout);
    if (parsed?.segments?.length && parsed.segments.every((segment) => segment.word && Number.isFinite(segment.start) && Number.isFinite(segment.end))) {
      return { segments: parsed.segments, timing: "word-level", warning: null, provider: "faster-whisper" };
    }
  } catch {
    // Missing local Whisper or transcription errors use an explicit approximate fallback.
  }
  return { segments: approximateWordTimings(text, durationSeconds), timing: "approximate", warning: "Speech timestamps unavailable; caption timing is approximate.", provider: "proportional-fallback" };
}
