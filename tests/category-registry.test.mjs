import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_PROFILES, getCategoryProfile, getDefaultStudioEngine, resolveStudioEngine, SUBCATEGORIES } from "../lib/category-registry.mjs";

test("every category profile has a unique engine-qualified id and required creation contract", () => {
  const profiles = Object.values(CATEGORY_PROFILES);
  const ids = profiles.map((profile) => profile.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 20);
  for (const profile of profiles) {
    assert.ok(["typography", "cinematic", "genai"].includes(profile.engine), profile.id);
    for (const field of ["categoryId", "label", "scriptTone", "targetAudience", "hookStyle", "sceneCount", "scenePacing", "visualPromptTemplate", "voiceStyle", "musicProfile", "transitionProfile", "output", "validation"]) {
      assert.ok(profile[field] !== undefined && profile[field] !== "", `${profile.id} missing ${field}`);
    }
    assert.ok(getCategoryProfile(profile.engine, profile.categoryId));
    assert.ok(SUBCATEGORIES[profile.categoryId]?.sub?.length > 0, `${profile.id} is not selectable in the category registry`);
  }
});

test("engine selection resolves legacy labels and category defaults consistently", () => {
  assert.equal(resolveStudioEngine("ai"), "genai");
  assert.equal(resolveStudioEngine("typography"), "typography");
  assert.equal(getDefaultStudioEngine("horror"), "genai");
  assert.equal(getDefaultStudioEngine("motivation"), "typography");
  assert.equal(getCategoryProfile("cinematic", "startupstories").engine, "cinematic");
  assert.equal(getCategoryProfile("genai", "horror").categoryId, "horror");
  assert.equal(getCategoryProfile("typography", "horror"), null);
});

test("typography profiles use distinct treatments and category-specific prompts", () => {
  const motivation = getCategoryProfile("typography", "motivation");
  const stoicism = getCategoryProfile("typography", "stoicism");
  assert.notEqual(motivation.typographyProfile, stoicism.typographyProfile);
  assert.notEqual(motivation.visualPromptTemplate, stoicism.visualPromptTemplate);
});
