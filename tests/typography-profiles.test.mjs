import test from "node:test";
import assert from "node:assert/strict";
import { createTypographyAss } from "../app/api/video/generate/typography-helper.js";

test("typography renderer resolves legacy and catalog category profiles", () => {
  for (const category of ["psychology", "typography-psychology", "cinematic-history", "ai-generated-horror", "travel", "motivation"]) {
    const ass = createTypographyAss("A topic-specific narration appears here.", 1080, 1920, 40, category);
    assert.match(ass, /\[V4\+ Styles\]/);
    assert.match(ass, /Style: WordCaption,/);
    assert.match(ass, /Style: SceneHook,/);
    assert.match(ass, /Dialogue:/);
  }
});
