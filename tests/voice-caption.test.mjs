import test from "node:test";
import assert from "node:assert/strict";
import { getEdgeVoiceCatalog, resetVoiceCatalogCache, getVoiceStylePreset } from "../lib/voice-catalog.mjs";
import { approximateWordTimings, transcribeWordTimings } from "../lib/caption-timings.mjs";

test("Edge voice catalog reflects only provider-returned voices and caches successful metadata", async () => {
  resetVoiceCatalogCache();
  let calls = 0;
  const factory = () => ({ getVoices: async () => { calls += 1; return [{ ShortName: "en-IN-A", Locale: "en-IN", Gender: "Female", FriendlyName: "Indian English" }]; } });
  const first = await getEdgeVoiceCatalog({ clientFactory: factory });
  const second = await getEdgeVoiceCatalog({ clientFactory: factory });
  assert.equal(first.voices[0].id, "en-IN-A");
  assert.equal(second.cached, true);
  assert.equal(calls, 1);
});

test("voice style presets label rate and pitch emotion mapping as approximation", () => {
  assert.equal(getVoiceStylePreset("cinematic").approximation, true);
  assert.equal(getVoiceStylePreset("natural").approximation, false);
});

test("approximate caption fallback is monotonic and explicitly flagged", async () => {
  const times = approximateWordTimings("Short words are timed.", 4);
  assert.equal(times.length, 4);
  assert.ok(times.every((item, index) => index === 0 || item.start >= times[index - 1].end));
  const result = await transcribeWordTimings({ audioPath: "missing.mp3", text: "A sentence.", durationSeconds: 2, python: "missing-python-executable" });
  assert.equal(result.timing, "approximate");
  assert.equal(result.provider, "proportional-fallback");
  assert.ok(result.warning);
});
