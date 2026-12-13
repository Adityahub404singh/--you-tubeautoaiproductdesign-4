import test from "node:test";
import assert from "node:assert/strict";
import { makeLocalScriptData } from "../lib/local-script-template.mjs";
import { buildStyleBible, planVisualScenes } from "../lib/scene-planner.mjs";
import { getTypographyMotionElementCount, selectTypographyMotionElements } from "../lib/typography-motion-elements.mjs";

test("motion library exposes exactly 1,000 distinct combinations", () => {
  assert.equal(getTypographyMotionElementCount(), 1000);
});

test("category typography selects motif families appropriate to the topic", () => {
  const psychology = selectTypographyMotionElements({ category: "dark_psychology", narration: "trigger thought behaviour response", variationSeed: "a", sceneIndex: 0 });
  const business = selectTypographyMotionElements({ category: "business", narration: "customer value tradeoff market", variationSeed: "a", sceneIndex: 0 });
  assert.ok(psychology.some((item) => ["neural-nodes", "signal-pulse", "orbit-rings"].includes(item.motif)));
  assert.ok(business.some((item) => ["rising-bars", "data-grid", "timeline"].includes(item.motif)));
});

test("same topic gets different visual element selection on separate generation seeds", () => {
  const a = selectTypographyMotionElements({ category: "psychology", narration: "trigger thought response", variationSeed: "generation-a", sceneIndex: 1 });
  const b = selectTypographyMotionElements({ category: "psychology", narration: "trigger thought response", variationSeed: "generation-b", sceneIndex: 1 });
  assert.notDeepEqual(a.map((item) => item.id), b.map((item) => item.id));
});

test("fallback scripts use a category-specific narrative and return SEO tags", () => {
  const psychology = makeLocalScriptData("dark psychology", "dark_psychology", "hinglish", 40, 4, { engine: "typography", label: "Psychology", visualDirection: "behavioral pattern" });
  const business = makeLocalScriptData("small business strategy", "businesslessons", "hinglish", 40, 4, { engine: "typography", label: "Business", visualDirection: "customer value and trade-offs" });
  assert.match(psychology.script, /trigger|pattern|response/i);
  assert.match(business.script, /customer|business|value|problem/i);
  assert.ok(psychology.tags.length >= 5);
  assert.ok(psychology.hashtags.length >= 3);
  assert.equal(psychology.scenes.length, 4);
  assert.ok(psychology.scenes.every((scene) => scene.visualPrompt.includes(scene.narration.slice(0, Math.min(24, scene.narration.length)))));
});

test("visual style seed changes per generation while remaining stable within one generation", () => {
  const a = buildStyleBible({ topic: "same topic", categoryId: "psychology", variationSeed: "a" });
  const b = buildStyleBible({ topic: "same topic", categoryId: "psychology", variationSeed: "b" });
  assert.notEqual(a.seed, b.seed);
  const scenes = planVisualScenes([{ narration: "A trigger changes a response.", visualDirection: "Abstract neural pathway and branching decision points." }], a);
  assert.equal(scenes[0].styleSeed, a.seed);
});
