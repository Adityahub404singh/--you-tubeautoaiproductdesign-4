import { createHash } from "node:crypto";

const tokens = (value) => String(value || "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];

export function buildStyleBible({ projectId, topic, categoryId, palette = ["#10131c", "#e7b75a"], lens = "natural perspective", mood = "coherent and topic-relevant", faceless = false, variationSeed = "" }) {
  // Keep a coherent seed inside one video, but vary repeat generations of the same topic.
  const seed = createHash("sha256").update(`${projectId || "draft"}:${topic || "topic"}:${categoryId || "general"}:${variationSeed || ""}`).digest("hex").slice(0, 12);
  return { seed, variationSeed: String(variationSeed || ""), palette, lens, mood, faceless: Boolean(faceless), negativePrompt: faceless ? "human face, portrait, presenter, unrelated person" : "unrelated visual subject" };
}

export function planVisualScenes(scenes, styleBible) {
  if (!Array.isArray(scenes) || !scenes.length) throw new Error("At least one scene is required.");
  return scenes.map((scene, index) => {
    const narration = String(scene.narration || "").trim();
    const description = String(scene.visualDescription || scene.visualDirection || scene.purpose || "").trim();
    if (!narration && !description) throw new Error(`Scene ${index + 1} has no narration or visual purpose.`);
    if (!description) throw new Error(`Scene ${index + 1} has no relevant visual direction.`);
    const prompt = [description, `palette ${styleBible.palette.join(", ")}`, styleBible.lens, styleBible.mood, `seed ${styleBible.seed}`, `avoid ${styleBible.negativePrompt}`].join("; ");
    return { ...scene, sceneNumber: index + 1, visualDescription: description, imagePrompt: prompt, styleSeed: styleBible.seed, stylePalette: styleBible.palette, provenance: { provider: "unresolved", model: null, kind: "procedural", license: "not-applicable", status: "pending-generation" } };
  });
}

export function relevanceScore(sceneDescription, candidateDescription) {
  const target = new Set(tokens(sceneDescription));
  const candidate = new Set(tokens(candidateDescription));
  if (!target.size || !candidate.size) return 0;
  let overlap = 0;
  for (const word of target) if (candidate.has(word)) overlap += 1;
  return overlap / target.size;
}

export function isRelevantVisual(sceneDescription, candidateDescription, threshold = 0.15) {
  return relevanceScore(sceneDescription, candidateDescription) >= threshold;
}
