import test from "node:test";
import assert from "node:assert/strict";
import catalog from "../data/studio-catalog.json" with { type: "json" };
import { CATEGORY_PROFILES, getCategoryProfile, getDefaultStudioEngine, resolveStudioEngine, SUBCATEGORIES } from "../lib/category-registry.mjs";

test("seed catalog contains the complete requested category families and populated subcategory profiles", () => {
  assert.equal(catalog.categories.length, 7);
  assert.equal(catalog.subcategories.length, 87);
  for (const subcategory of catalog.subcategories) {
    for (const key of ["scriptTemplate", "hookTypes", "sceneRules", "visualStyleGuide", "defaultVoiceStyle", "captionPreset", "musicCategory", "thumbnailTheme", "faceless", "visualEngines"]) {
      assert.notEqual(subcategory[key], undefined, `${subcategory.id} missing ${key}`);
    }
    assert.ok(subcategory.visualEngines.length > 0, `${subcategory.id} has no declared free-mode visual engines`);
  }
});

test("text-to-video is limited to imported clips and faceless categories enforce no-face metadata", () => {
  const textToVideo = catalog.subcategories.find((entry) => entry.id === "ai-generated-text-to-video");
  assert.deepEqual(textToVideo.visualEngines.map((engine) => engine.id), ["imported-clip"]);
  assert.ok(catalog.subcategories.filter((entry) => entry.categoryId === "typography" || entry.categoryId === "faceless").every((entry) => entry.faceless));
});

test("compatibility exports resolve legacy profiles through the shared catalog", () => {
  assert.ok(Object.keys(CATEGORY_PROFILES).length >= 100);
  assert.equal(resolveStudioEngine("ai"), "genai");
  assert.equal(getDefaultStudioEngine("horror"), "genai");
  assert.equal(getDefaultStudioEngine("motivation"), "typography");
  assert.ok(getCategoryProfile("cinematic", "startupstories"));
  assert.ok(getCategoryProfile("genai", "horror"));
  assert.equal(getCategoryProfile("typography", "horror"), null);
  for (const profile of Object.values(CATEGORY_PROFILES)) assert.ok(SUBCATEGORIES[profile.categoryId]?.sub?.length);
});
