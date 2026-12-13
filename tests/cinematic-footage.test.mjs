import test from "node:test";
import assert from "node:assert/strict";
import { buildCinematicSearchQuery, selectPexelsVideoCandidate, getCinematicGrade } from "../lib/cinematic-footage.mjs";

test("scene query prioritizes distinct narration and visual nouns", () => {
  const query = buildCinematicSearchQuery({ visualPrompt: "cinematic closeup of ancient Roman marble senate chamber", narration: "Roman senators debated the republic in the senate chamber" }, { label: "Historical Documentary" });
  assert.match(query, /Roman/i);
  assert.match(query, /marble/i);
  assert.ok(query.length <= 160);
});

test("Pexels candidate chooses a unique file with the target aspect ratio", () => {
  const videos = [
    { id: 10, duration: 7, video_files: [{ link: "https://x.test/landscape.mp4", width: 1920, height: 1080, quality: "hd" }] },
    { id: 11, duration: 7, video_files: [{ link: "https://x.test/portrait.mp4", width: 1080, height: 1920, quality: "hd" }] },
  ];
  const selected = selectPexelsVideoCandidate(videos, { width: 1080, height: 1920, usedIds: new Set() });
  assert.equal(String(selected.video.id), "11");
  const next = selectPexelsVideoCandidate(videos, { width: 1080, height: 1920, usedIds: new Set(["11"]) });
  assert.equal(String(next.video.id), "10");
});

test("Pexels selector rejects duplicate IDs and unusable low-resolution files", () => {
  const videos = [
    { id: 1, video_files: [{ link: "https://x.test/low.mp4", width: 320, height: 240 }] },
    { id: 2, video_files: [{ link: "https://x.test/used.mp4", width: 1080, height: 1920 }] },
  ];
  assert.equal(selectPexelsVideoCandidate(videos, { width: 1080, height: 1920, usedIds: new Set(["2"]) }), null);
});

test("cinematic grade is category-aware and bounded", () => {
  assert.ok(getCinematicGrade({ categoryId: "cinematic-dark-cinematic" }).saturation < 1);
  assert.ok(getCinematicGrade({ categoryId: "cinematic-travel" }).saturation > 1);
});
