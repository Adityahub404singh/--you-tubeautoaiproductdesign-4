import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import {
  analyzeRenderedVideo,
  categoryGuidance,
  inspectVideoTechnically,
} from "../lib/gemini-video-analysis.mjs";
import {
  buildHybridQualityResult,
  findOwnedVideo,
  resolveOwnedVideoPath,
} from "../lib/gemini-analysis-contract.mjs";
import { createAnalysisRepository } from "../lib/gemini-analysis-repository.mjs";

const dimensions = Object.fromEntries([
  "visualRelevance", "sceneContinuity", "hookStrength", "storytellingQuality",
  "categoryConsistency", "visualRepetition", "unrelatedFootage", "captionRelevance",
  "misleadingVisuals", "audienceExperience",
].map((key) => [key, { assessment: `${key} reviewed`, evidence: [], issues: [], suggestions: [] }]));
const validAnalysis = {
  overallAssessment: "The video follows its narration, with one scene that may be unrelated.",
  dimensions,
  timestampedIssues: [{ timestamp: "00:00:08.000", dimension: "visualRelevance", severity: "medium", description: "Scene subject differs from narration.", evidence: "The narration describes a founder decision while the frame shows unrelated scenery." }],
  suggestedImprovements: ["Replace the scene around 00:00:08 with a founder workspace visual."],
  scenesRecommendedForRegeneration: [{ sceneIndex: 2, timestamp: "00:00:08.000", reason: "Visual does not match narration.", replacementDirection: "Founder evaluating a product decision." }],
  factualReview: { required: true, claimsToVerify: [{ claim: "The company reached one million users.", timestamp: "00:00:12.000", reason: "Verify with a primary source; Gemini cannot establish this." }] },
};

async function temporaryVideo() {
  const root = await mkdtemp(path.join(os.tmpdir(), "yt-auto-gemini-"));
  const videos = path.join(root, "videos");
  const subtitles = path.join(root, "subtitles");
  await mkdir(videos);
  await mkdir(subtitles);
  const filePath = path.join(videos, "sample.mp4");
  await writeFile(filePath, Buffer.alloc(64000, 1));
  await writeFile(path.join(subtitles, "sample.ass"), "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:01.00,0:00:03.00,Main,,0,0,0,,Opening caption\n");
  return { root, filePath, videos, subtitles };
}

function mockClient({ response = validAnalysis, fileStates = ["PROCESSING", "ACTIVE"], apiFailure = false } = {}) {
  const calls = { uploads: 0, gets: 0, interactions: 0, deletes: 0, model: null, input: null };
  const client = {
    files: {
      upload: async () => { calls.uploads++; return { name: "files/mock-video", uri: "https://files.google.test/mock", mimeType: "video/mp4", state: fileStates[0] }; },
      get: async () => { const state = fileStates[Math.min(calls.gets++, fileStates.length - 1)]; return { name: "files/mock-video", uri: "https://files.google.test/mock", mimeType: "video/mp4", state }; },
      delete: async () => { calls.deletes++; },
    },
    interactions: {
      create: async (params) => { calls.interactions++; calls.model = params.model; calls.input = params.input; if (apiFailure) throw Object.assign(new Error("private provider detail"), { status: 500 }); return { id: "interaction-1", status: "in_progress" }; },
      get: async () => ({ id: "interaction-1", status: "completed", output_text: typeof response === "string" ? response : JSON.stringify(response) }),
    },
  };
  return { client, calls };
}

test("valid final MP4 is uploaded, processing is awaited, semantic findings are timestamped, then file is deleted", async () => {
  const tmp = await temporaryVideo();
  try {
    const { client, calls } = mockClient();
    const result = await analyzeRenderedVideo({
      filePath: tmp.filePath, category: "startupstories", subcategory: "founder_journey", script: "A founder faced a problem and made a decision.",
      apiKey: "mock-key", model: "mock-video-model", clientFactory: () => client, timeoutMs: 2000, pollIntervalMs: 0,
    });
    assert.equal(result.analysis.timestampedIssues[0].timestamp, "00:00:08.000");
    assert.equal(result.analysis.scenesRecommendedForRegeneration[0].sceneIndex, 2);
    assert.equal(result.model, "mock-video-model");
    assert.equal(calls.model, "mock-video-model");
    assert.equal(calls.uploads, 1);
    assert.equal(calls.gets, 2);
    assert.equal(calls.deletes, 1);
    assert.ok(calls.input.some((item) => item.type === "video" && item.uri.includes("mock")));
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("missing Gemini API key fails before upload", async () => {
  const tmp = await temporaryVideo();
  try {
    let factoryCalled = false;
    await assert.rejects(() => analyzeRenderedVideo({ filePath: tmp.filePath, category: "history", subcategory: "ancient_civilizations", apiKey: "", clientFactory: () => { factoryCalled = true; } }), { code: "missing_api_key" });
    assert.equal(factoryCalled, false);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("missing and oversized video files are rejected", async () => {
  await assert.rejects(() => analyzeRenderedVideo({ filePath: "C:/does-not-exist.mp4", category: "history", subcategory: "ancient_civilizations", apiKey: "mock" }), { code: "invalid_video" });
  assert.throws(() => resolveOwnedVideoPath("/storage/videos/../../secrets.mp4", "C:/workspace/storage"), { code: "invalid_video_path" });
  const tmp = await temporaryVideo();
  try {
    await assert.rejects(() => analyzeRenderedVideo({ filePath: tmp.filePath, category: "history", subcategory: "ancient_civilizations", apiKey: "mock", maxVideoBytes: 50000 }), { code: "invalid_video" });
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("Gemini file processing has a bounded timeout and uploaded file cleanup", async () => {
  const tmp = await temporaryVideo();
  try {
    const { client, calls } = mockClient({ fileStates: ["PROCESSING"] });
    await assert.rejects(() => analyzeRenderedVideo({ filePath: tmp.filePath, category: "history", subcategory: "ancient_civilizations", apiKey: "mock", clientFactory: () => client, timeoutMs: 15, pollIntervalMs: 2 }), { code: "processing_timeout" });
    assert.equal(calls.interactions, 0);
    assert.equal(calls.deletes, 1);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("long video file processing is polled until active before analysis starts", async () => {
  const tmp = await temporaryVideo();
  try {
    const { client, calls } = mockClient({ fileStates: ["PROCESSING", "PROCESSING", "PROCESSING", "ACTIVE"] });
    await analyzeRenderedVideo({ filePath: tmp.filePath, category: "history", subcategory: "india_untold", apiKey: "mock", clientFactory: () => client, timeoutMs: 1500, pollIntervalMs: 0 });
    assert.equal(calls.gets, 4);
    assert.equal(calls.interactions, 1);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("Gemini API failures are sanitized and uploaded file is cleaned up", async () => {
  const tmp = await temporaryVideo();
  try {
    const { client, calls } = mockClient({ apiFailure: true });
    await assert.rejects(() => analyzeRenderedVideo({ filePath: tmp.filePath, category: "history", subcategory: "ancient_civilizations", apiKey: "mock", clientFactory: () => client, timeoutMs: 1000, pollIntervalMs: 0 }), (error) => error.code === "gemini_api_error" && !error.message.includes("private provider detail"));
    assert.equal(calls.deletes, 1);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("malformed Gemini JSON is rejected instead of returning a successful analysis", async () => {
  const tmp = await temporaryVideo();
  try {
    const { client, calls } = mockClient({ response: "{ not json" });
    await assert.rejects(() => analyzeRenderedVideo({ filePath: tmp.filePath, category: "psychology", subcategory: "dark_psychology", apiKey: "mock", clientFactory: () => client, timeoutMs: 1000, pollIntervalMs: 0 }), { code: "malformed_response" });
    assert.equal(calls.deletes, 1);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});

test("category evaluation uses actual registry identifiers and rejects invalid subcategories", () => {
  assert.equal(categoryGuidance("AI News", "ai_tools").category, "ainews");
  assert.throws(() => categoryGuidance("history", "funding_story"), /does not belong/);
});

test("video ownership lookup always scopes by authenticated user", async () => {
  let query;
  const fakePrisma = { video: { findFirst: async (value) => { query = value; return null; } } };
  const result = await findOwnedVideo(fakePrisma, "owner-a", "video-1");
  assert.equal(result, null);
  assert.deepEqual(query.where, { id: "video-1", userId: "owner-a" });
});

test("analysis repository persists and updates status without touching existing video rows", async () => {
  const db = createClient({ url: "file::memory:" });
  const repository = createAnalysisRepository(db);
  try {
    await db.execute(`CREATE TABLE "VideoQualityAnalysis" ("id" TEXT PRIMARY KEY, "videoId" TEXT UNIQUE, "userId" TEXT, "status" TEXT, "model" TEXT, "technicalReport" TEXT, "semanticReport" TEXT, "errorCode" TEXT, "createdAt" TEXT, "updatedAt" TEXT)`);
    const queued = await repository.upsert({ videoId: "video-1", userId: "owner-1", model: "mock-model" });
    assert.equal(queued.status, "queued");
    assert.equal(await repository.claim(queued.id, "owner-1"), true);
    assert.equal(await repository.claim(queued.id, "owner-1"), false);
    await repository.update(queued.id, "owner-1", { status: "complete", semanticReport: JSON.stringify(validAnalysis) });
    const completed = await repository.find("video-1", "owner-1");
    assert.equal(completed.status, "complete");
    assert.equal(JSON.parse(completed.semanticReport).timestampedIssues[0].timestamp, "00:00:08.000");
  } finally { await repository.close(); }
});

test("technical hybrid gate inspects streams, silence, black frames and subtitle cue timing", async () => {
  const tmp = await temporaryVideo();
  const probe = JSON.stringify({
    streams: [
      { codec_type: "video", codec_name: "h264", width: 1080, height: 1920, avg_frame_rate: "30/1", duration: "20" },
      { codec_type: "audio", codec_name: "aac", sample_rate: "48000" },
    ], format: { duration: "20" },
  });
  try {
    const runCommand = async (command) => command === "ffprobe"
      ? { stdout: probe, stderr: "" }
      : { stdout: "", stderr: "[blackdetect] mean_volume: -20.0 dB" };
    const technical = await inspectVideoTechnically({ filePath: tmp.filePath, videoId: "sample", videoType: "shorts", storageRoot: tmp.root, runCommand, maxBytes: 100000 });
    assert.equal(technical.ready, true);
    assert.equal(technical.checks.find((check) => check.name === "subtitle_timing").passed, true);
    assert.equal(buildHybridQualityResult(technical, validAnalysis).readyForReview, true);
    const broken = await inspectVideoTechnically({ filePath: tmp.filePath, videoId: "sample", videoType: "shorts", storageRoot: tmp.root, maxBytes: 100000, runCommand: async (command) => command === "ffprobe" ? { stdout: probe, stderr: "" } : { stdout: "", stderr: "black_start:4 black_end:5 black_duration:1.0 mean_volume: -inf dB" } });
    assert.equal(broken.ready, false);
    assert.equal(buildHybridQualityResult(broken, validAnalysis).readyForReview, false);
  } finally { await rm(tmp.root, { recursive: true, force: true }); }
});
