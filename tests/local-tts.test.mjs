import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { hasLocalFlite, renderLocalFlite } from "../lib/local-tts.mjs";

test("local FFmpeg Flite produces offline English speech and rejects unsupported language claims", async (t) => {
  const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
  const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
  if (!await hasLocalFlite(ffmpeg)) return t.skip("Local FFmpeg build has no Flite filter.");
  const directory = await mkdtemp(path.join(os.tmpdir(), "studio-local-tts-"));
  try {
    const audioPath = path.join(directory, "speech.mp3");
    const speech = await renderLocalFlite({ text: "This is an offline locally generated voice test.", outputPath: audioPath, language: "en", ffmpeg });
    assert.equal(speech?.provider, "ffmpeg-flite-local");
    assert.ok((await stat(audioPath)).size > 1000);
    const probe = JSON.parse(execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", audioPath], { encoding: "utf8" }));
    assert.ok(Number(probe.format.duration) > 0);
    assert.ok(probe.streams.some((stream) => stream.codec_type === "audio"));
    assert.equal(await renderLocalFlite({ text: "नमस्ते", outputPath: path.join(directory, "hindi.mp3"), language: "hi", ffmpeg }), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
