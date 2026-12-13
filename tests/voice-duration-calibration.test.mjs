import test from "node:test";
import assert from "node:assert/strict";
import { calculateVoiceRateAdjustment } from "../lib/voice-duration-calibration.mjs";

test("slows narration when measured audio is shorter than target", () => {
  const result = calculateVoiceRateAdjustment({
    measuredDuration: 36.6, desiredDuration: 38.8,
    appliedRatePercent: 0, baseRatePercent: 0,
  });
  assert.equal(result.nextAppliedRatePercent, -6);
  assert.equal(result.nextRateAdjustmentPercent, -6);
});

test("speeds narration when measured audio is longer than target", () => {
  const result = calculateVoiceRateAdjustment({
    measuredDuration: 42, desiredDuration: 38.8,
    appliedRatePercent: 0, baseRatePercent: 0,
  });
  assert.equal(result.nextAppliedRatePercent, 8);
});

test("adjustment is relative to the style preset, not mistaken for absolute rate", () => {
  const result = calculateVoiceRateAdjustment({
    measuredDuration: 36.6, desiredDuration: 38.8,
    appliedRatePercent: 10, baseRatePercent: 10,
  });
  assert.equal(result.nextAppliedRatePercent, 4);
  assert.equal(result.nextRateAdjustmentPercent, -6);
});

test("rate is clamped to supported provider limits", () => {
  const result = calculateVoiceRateAdjustment({
    measuredDuration: 80, desiredDuration: 20,
    appliedRatePercent: 0, baseRatePercent: 0,
  });
  assert.equal(result.nextAppliedRatePercent, 50);
});
