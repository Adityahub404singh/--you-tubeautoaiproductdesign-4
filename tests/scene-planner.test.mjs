import test from "node:test";
import assert from "node:assert/strict";
import { buildStyleBible, isRelevantVisual, planVisualScenes } from "../lib/scene-planner.mjs";

test("style bible seed is stable and faceless prompts explicitly exclude people", () => {
  const first = buildStyleBible({ projectId: "p1", topic: "Deep ocean", categoryId: "faceless", faceless: true });
  const second = buildStyleBible({ projectId: "p1", topic: "Deep ocean", categoryId: "faceless", faceless: true });
  assert.equal(first.seed, second.seed);
  const [scene] = planVisualScenes([{ narration: "Ocean currents move heat.", visualDirection: "Deep ocean currents and blue water" }], first);
  assert.match(scene.imagePrompt, /human face/);
  assert.equal(scene.provenance.kind, "procedural");
});

test("visual planner rejects unrelated scene directions and relevance can gate assets", () => {
  assert.throws(() => planVisualScenes([{ narration: "A topic narration" }], buildStyleBible({ topic: "topic" })), /no relevant visual direction/);
  assert.equal(isRelevantVisual("historic map of India", "map of India in 1947"), true);
  assert.equal(isRelevantVisual("historic map of India", "cute cats playing"), false);
});
