import test from "node:test";
import assert from "node:assert/strict";
import { makeLocalScriptData } from "../lib/local-script-template.mjs";
import { validateScriptDoc } from "../lib/script-validator.mjs";
import { estimateSpeechDuration } from "../lib/duration-estimator.mjs";

test("local template creates complete scripts and narration scenes for zero-key 30–45 second videos", () => {
  for (const language of ["en", "hi", "hinglish"]) {
    for (const targetSeconds of [30, 40, 45]) {
      for (const sceneCount of [1, 4, 8]) {
      const data = makeLocalScriptData("A small startup idea", "founder_journey", language, targetSeconds, sceneCount, { engine: "cinematic", visualDirection: "workshop, prototypes, and a city skyline" });
      assert.equal(data.scenes.length, sceneCount);
      assert.ok(data.scenes.every((scene) => scene.narration.trim()), `${language}/${targetSeconds}: empty scene`);
      const estimate = estimateSpeechDuration(data.script, { sceneCount });
      assert.ok(Math.abs(estimate.estimatedDurationSeconds - targetSeconds) / targetSeconds <= 0.05, `${language}/${targetSeconds}: ${estimate.estimatedDurationSeconds}s`);
      assert.match(data.script, /[.!?।]$/u);
      assert.ok(data.scenes.every((scene) => scene.narration.trim() && scene.visualDirection.trim()));
      const conclusion = data.script.match(/[^.!?।]+[.!?।]["')\]]*$/u)?.[0]?.trim() || "";
      const result = validateScriptDoc({ script: data.script, hook: data.hook, conclusion, cta: data.callToAction, scenes: data.scenes.map(({ narration, visualDirection }) => ({ narration, visualDirection })) }, { targetDurationSeconds: targetSeconds, tolerance: 0.05, voiceSettings: { sceneCount } });
      assert.equal(result.valid, true, `${language}/${targetSeconds}/${sceneCount}: ${result.issues.join("; ")}`);
      }
    }
  }
});

test("scene narration must cover the complete script in the same order", async () => {
  const { validateSceneCoverage } = await import("../lib/script-validator.mjs");
  assert.equal(validateSceneCoverage("One two three.", [
    { narration: "One" }, { narration: "two three." },
  ]).valid, true);
  assert.equal(validateSceneCoverage("One two three.", [
    { narration: "One three two." },
  ]).valid, false);
  assert.equal(validateSceneCoverage("One two three.", [
    { narration: "One two" },
  ]).valid, false);
});

test("fallback scripts vary across runs and produce scene-specific visual directions", () => {
  const options = { engine: "cinematic", visualDirection: "documentary visual language" };
  const first = makeLocalScriptData("The psychology of habits", "psychology", "hinglish", 40, 4, options);
  const second = makeLocalScriptData("The psychology of habits", "psychology", "hinglish", 40, 4, options);
  assert.notEqual(first.script, second.script, "fallback should not repeat a fixed script on every run");
  assert.ok(first.scenes.every((scene) => scene.visualDirection.includes(scene.narration.slice(0, 24))));
  assert.equal(new Set(first.scenes.map((scene) => scene.visualDirection)).size, first.scenes.length);
  assert.ok(first.scenes.every((scene) => scene.visualPrompt && scene.onScreenText));
});
