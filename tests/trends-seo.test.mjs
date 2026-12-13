import test from "node:test";
import assert from "node:assert/strict";
import { clearTrendCache, fetchTrends } from "../lib/trends/index.mjs";
import { buildPlatformSeo, buildThumbnailConcepts } from "../lib/studio-seo.mjs";

test("trend results keep measured values separate and label source timestamps", async () => {
  clearTrendCache();
  const fetcher = async (url) => {
    if (url.endsWith("topstories.json")) return { ok: true, json: async () => [10] };
    if (url.includes("item/10")) return { ok: true, json: async () => ({ title: "Open research models", score: 42, descendants: 7, url: "https://example.test/story" }) };
    return { ok: false };
  };
  const result = await fetchTrends({ region: "US", fetcher, youtubeApiKey: "", now: new Date("2026-01-01T00:00:00.000Z") });
  assert.equal(result.fallback, false);
  assert.equal(result.trends[0].measured.rawMetric.score, 42);
  assert.equal(result.trends[0].aiSuggestion, null);
  assert.equal(result.trends[0].source, "hacker-news");
  assert.ok(result.sources.some((source) => source.source === "youtube-most-popular" && !source.available));
});

test("offline trend fallback is explicitly marked and does not invent measurements", async () => {
  clearTrendCache();
  const result = await fetchTrends({ region: "ZZ", youtubeApiKey: "", fetcher: async () => ({ ok: false }), now: new Date("2026-01-02T00:00:00.000Z") });
  assert.equal(result.fallback, true);
  assert.equal(result.trends[0].source, "offline-sample");
  assert.equal(result.trends[0].measured, null);
});

test("SEO metadata respects platform limits and thumbnail concepts stay prompts until rendered", () => {
  const seo = buildPlatformSeo({ topic: "A useful topic", script: "A complete summary.", category: "Education", tags: ["learning", "learning"] });
  assert.ok(seo.youtube.title.length <= 100);
  assert.ok(seo.youtube.tags.length <= 15);
  assert.ok(seo.instagram.caption.length <= 2200);
  assert.ok(seo.instagram.hashtags.length <= 8);
  assert.equal(seo.generatedBy, "deterministic-template");
  const concepts = buildThumbnailConcepts({ topic: "A useful topic", category: "Education" });
  assert.equal(concepts.length, 3);
  assert.ok(concepts.every((concept) => concept.rendered === false && concept.textLimitWords === 4));
});
