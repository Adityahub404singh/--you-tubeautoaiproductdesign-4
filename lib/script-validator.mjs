import { estimateSpeechDuration } from "./duration-estimator.mjs";

const hasFinalPunctuation = (value) => /[.!?।]["'”’)}\]]*$/u.test(String(value || "").trim());
const normalizeWords = (text) => String(text || "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];

export function validateSceneCoverage(script, scenes) {
  const scriptWords = normalizeWords(script);
  const sceneWords = normalizeWords((Array.isArray(scenes) ? scenes : [])
    .map((scene) => String(scene?.narration || ""))
    .join(" "));
  if (!scriptWords.length || !sceneWords.length) return { valid: false, reason: "Script or scene narration is empty." };
  if (scriptWords.length !== sceneWords.length) {
    return { valid: false, reason: `Scene narration has ${sceneWords.length} words but the complete script has ${scriptWords.length}.` };
  }
  const mismatchAt = scriptWords.findIndex((word, index) => word !== sceneWords[index]);
  if (mismatchAt !== -1) {
    return { valid: false, reason: `Scene narration diverges from the script at word ${mismatchAt + 1}.` };
  }
  return { valid: true, reason: null };
}

function repeatedPhraseIssues(text) {
  const words = normalizeWords(text);
  const seen = new Map();
  const issues = [];
  for (let index = 0; index + 3 < words.length; index += 1) {
    const phrase = words.slice(index, index + 4).join(" ");
    const count = (seen.get(phrase) || 0) + 1;
    seen.set(phrase, count);
    if (count === 3) issues.push(`Repeated four-word phrase: “${phrase}”.`);
  }
  return issues;
}

export function validateScriptDoc(doc, options = {}) {
  const issues = [];
  const script = String(doc?.script || "").trim();
  const conclusion = String(doc?.conclusion || "").trim();
  const cta = String(doc?.cta || "").trim();
  const scenes = Array.isArray(doc?.scenes) ? doc.scenes : [];
  if (!script) issues.push("Script is empty.");
  else if (!hasFinalPunctuation(script)) issues.push("Script ends without sentence-final punctuation.");
  if (!String(doc?.hook || "").trim()) issues.push("Opening hook is missing.");
  if (!conclusion || !hasFinalPunctuation(conclusion)) issues.push("A complete, punctuated conclusion is required.");
  if (!cta) issues.push("Final call to action is missing.");
  if (!scenes.length) issues.push("At least one planned scene is required.");
  else {
    const coverage = validateSceneCoverage(script, scenes);
    if (!coverage.valid) issues.push(`Scene narration must cover the complete script in order. ${coverage.reason}`);
  }
  scenes.forEach((scene, index) => {
    if (!String(scene?.narration || "").trim() && !String(scene?.purpose || "").trim()) issues.push(`Scene ${index + 1} has neither narration nor a declared visual purpose.`);
    if (!String(scene?.visualDescription || scene?.visualDirection || "").trim()) issues.push(`Scene ${index + 1} has no visual direction.`);
  });
  issues.push(...repeatedPhraseIssues(script));
  const estimate = estimateSpeechDuration(script, { ...options.voiceSettings, sceneCount: scenes.length });
  const target = Number(options.targetDurationSeconds || doc?.estimatedDurationSec || 0);
  const tolerance = Number.isFinite(options.tolerance) ? options.tolerance : 0.2;
  if (target > 0 && Math.abs(estimate.estimatedDurationSeconds - target) / target > tolerance) {
    issues.push(`Estimated speech duration ${Math.round(estimate.estimatedDurationSeconds)}s is outside the ${Math.round(tolerance * 100)}% target tolerance (${target}s); regenerate or condense without truncating.`);
  }
  return { valid: issues.length === 0, issues, estimate };
}

export function repairScriptDoc(doc) {
  const repaired = { ...doc, scenes: Array.isArray(doc?.scenes) ? doc.scenes.map((scene) => ({ ...scene })) : [] };
  if (!String(repaired.conclusion || "").trim() && hasFinalPunctuation(repaired.script)) repaired.conclusion = repaired.script.split(/(?<=[.!?।])\s+/u).at(-1) || "";
  if (!String(repaired.cta || "").trim()) repaired.cta = "Follow for more videos like this.";
  return repaired;
}
