/**
 * Convert a measured narration duration into the next Edge-TTS rate adjustment.
 * `appliedRatePercent` is the absolute Edge-TTS rate; `baseRatePercent` is the
 * selected voice-style preset. The API accepts an adjustment from that base.
 */
export function calculateVoiceRateAdjustment({
  measuredDuration,
  desiredDuration,
  appliedRatePercent,
  baseRatePercent,
  minRatePercent = -30,
  maxRatePercent = 50,
}) {
  const values = [measuredDuration, desiredDuration, appliedRatePercent, baseRatePercent];
  if (!values.every(Number.isFinite) || measuredDuration <= 0 || desiredDuration <= 0) {
    throw new TypeError("Voice calibration requires finite positive durations and finite rates.");
  }
  const currentSpeedFactor = 1 + appliedRatePercent / 100;
  const correctedSpeedFactor = currentSpeedFactor * (measuredDuration / desiredDuration);
  const desiredAppliedRate = Math.round((correctedSpeedFactor - 1) * 100);
  const nextAppliedRatePercent = Math.max(minRatePercent, Math.min(maxRatePercent, desiredAppliedRate));
  return {
    nextAppliedRatePercent,
    nextRateAdjustmentPercent: nextAppliedRatePercent - baseRatePercent,
    reachedLimit: nextAppliedRatePercent === appliedRatePercent,
  };
}
