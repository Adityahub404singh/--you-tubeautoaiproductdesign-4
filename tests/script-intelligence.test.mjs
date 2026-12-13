import test from "node:test";
import assert from "node:assert/strict";
import { calibrateVoiceSpeed, estimateSpeechDuration, splitIntoChapters } from "../lib/duration-estimator.mjs";
import { repairScriptDoc, validateScriptDoc } from "../lib/script-validator.mjs";

test("voice duration calibration uses a measured voice sample and pause settings", () => {
  const calibration = calibrateVoiceSpeed({ voiceId: "voice-a", words: 20, durationSeconds: 10, pausesSeconds: 2 });
  const estimate = estimateSpeechDuration("A complete line. Another complete line.", { calibration, sceneCount: 2 });
  assert.equal(calibration.wordsPerSecond, 2.5);
  assert.equal(estimate.calibration, "measured");
  assert.ok(estimate.estimatedDurationSeconds > 1);
});

test("script validator rejects incomplete ending, missing CTA and narrationless scenes", () => {
  const result = validateScriptDoc({ script: "A story stops", hook: "A hook", conclusion: "", cta: "", scenes: [{ narration: "", visualDescription: "" }] });
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("sentence-final punctuation")));
  assert.ok(result.issues.some((issue) => issue.includes("call to action")));
  assert.ok(result.issues.some((issue) => issue.includes("visual purpose")));
});

test("repair adds only a safe ending scaffold and never truncates or rewrites the script", () => {
  const input = { script: "First sentence. Final sentence.", scenes: [] };
  const output = repairScriptDoc(input);
  assert.equal(output.script, input.script);
  assert.equal(output.conclusion, "Final sentence.");
  assert.ok(output.cta);
});

test("long scripts split at sentence boundaries into chapters", () => {
  const chapters = splitIntoChapters("One two three. Four five six. Seven eight nine.", 4);
  assert.deepEqual(chapters, ["One two three.", "Four five six.", "Seven eight nine."]);
});
