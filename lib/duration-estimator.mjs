const wordCount = (text) => String(text || "").trim().split(/\s+/u).filter(Boolean).length;

export function calibrateVoiceSpeed({ words, durationSeconds, pausesSeconds = 0, voiceId }) {
  if (!voiceId || !Number.isFinite(words) || words <= 0 || !Number.isFinite(durationSeconds) || durationSeconds <= pausesSeconds) {
    throw new Error("Voice calibration requires a voice id and a valid measured sample.");
  }
  return { voiceId, wordsPerSecond: words / (durationSeconds - pausesSeconds), sampleWords: words, sampleDurationSeconds: durationSeconds, measuredAt: new Date().toISOString() };
}

export function estimateSpeechDuration(text, settings = {}) {
  const words = wordCount(text);
  const calibrated = Number.isFinite(settings.calibration?.wordsPerSecond) && settings.calibration.wordsPerSecond > 0;
  const baseRate = calibrated ? settings.calibration.wordsPerSecond : 2.2;
  const rate = Number.isFinite(settings.rateMultiplier) ? Math.min(1.5, Math.max(0.5, settings.rateMultiplier)) : 1;
  const sentencePauses = String(text || "").match(/[.!?।]+/gu)?.length || 0;
  const paragraphPauses = String(text || "").split(/\n\s*\n/gu).length - 1;
  const scenePauses = Math.max(0, Number(settings.sceneCount || 1) - 1);
  const pausesSeconds = sentencePauses * (settings.sentencePauseSeconds ?? 0.22)
    + paragraphPauses * (settings.paragraphPauseSeconds ?? 0.45)
    + scenePauses * (settings.scenePauseSeconds ?? 0.25);
  return { words, wordsPerSecond: baseRate * rate, pausesSeconds, estimatedDurationSeconds: words / (baseRate * rate) + pausesSeconds, calibration: calibrated ? "measured" : "provisional-default" };
}

export function splitIntoChapters(text, maxWords = 180) {
  const sentences = String(text || "").match(/[^.!?।]+[.!?।]+|[^.!?।]+$/gu) || [];
  const chapters = [];
  let lines = [];
  let count = 0;
  for (const sentence of sentences) {
    const words = wordCount(sentence);
    if (lines.length && count + words > maxWords) {
      chapters.push(lines.join(" ").trim());
      lines = [];
      count = 0;
    }
    lines.push(sentence.trim());
    count += words;
  }
  if (lines.length) chapters.push(lines.join(" ").trim());
  return chapters;
}
