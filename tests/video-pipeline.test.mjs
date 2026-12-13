import test from "node:test";
import assert from "node:assert/strict";
import { analyzePcm, buildCrossSceneTransitionFilters, buildStockSceneRenderArgs, classifyProviderError, createQualityReport, createSceneTimeline, isUsableMusicManifest, resolveFormatPreset, smartReframeFilter, validateEndingQuality } from "../lib/video-pipeline.mjs";
import { requestFluxSchnellImage } from "../lib/replicate-image.mjs";

test("scene planner allocates a complete narration timeline and applies safe cuts", () => {
  const script = "A small seed grows into a tree. Deep roots hold the tree through a storm.";
  const timeline = createSceneTimeline(script, [
    { narration: "A small seed grows into a tree.", visualDirection: "Seed sprouting in rich soil", onScreenText: "Growth" },
    { narration: "Deep roots hold the tree through a storm.", visualDirection: "Tree roots holding as wind moves branches", transition: "fade" },
  ], 12);

  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].startSeconds, 0);
  assert.equal(timeline[0].transitionBefore, "none");
  assert.equal(timeline[1].transitionBefore, "fade");
  assert.equal(timeline.at(-1).endSeconds, 12);
  assert.ok(timeline[0].durationSeconds > 0);

  const fallback = createSceneTimeline(script, [
    { narration: "A small seed grows into a tree.", visualDirection: "Seed sprouting in rich soil" },
    { narration: "Deep roots hold the tree through a storm.", visualDirection: "Tree roots holding as wind moves branches", transition: "unsupported_transition" },
  ], 12);
  assert.equal(fallback[1].transitionBefore, "cut");
});

test("format presets preserve aspect ratio and use cover crop or padding without stretching", () => {
  assert.deepEqual(resolveFormatPreset("4:5", 1080), { aspectRatio: "4:5", resolution: 1080, width: 1080, height: 1350 });
  assert.match(smartReframeFilter({ width: 1080, height: 1920, mode: "cover" }), /force_original_aspect_ratio=increase,crop=/);
  assert.match(smartReframeFilter({ width: 1080, height: 1920, mode: "pad" }), /force_original_aspect_ratio=decrease,pad=/);
});

test("ending validator requires complete narration, sync, captions, final scene, and decodable export", () => {
  const input = {
    script: "The video ends completely.", scriptComplete: true, lastNarration: "The video ends completely.",
    audioDurationSeconds: 30, voiceDurationSeconds: 29.2, videoDurationSeconds: 30.04, targetDurationSeconds: 30,
    plannedFinalSceneDurationSeconds: 5, actualFinalSceneDurationSeconds: 5.02,
    finalFrameBlack: false, finalFreezeDetected: false, lastCaptionEndSeconds: 29.2,
    outroComplete: true, exportIntegrity: true,
  };
  const passed = validateEndingQuality(input);
  assert.equal(passed.ready, true);
  assert.ok(passed.checks.every((check) => Object.hasOwn(check, "actual") && Object.hasOwn(check, "expected")));
  assert.equal(passed.checks.find((check) => check.name === "script_complete").actual, "complete");
  const failed = validateEndingQuality({ ...input, lastNarration: "It stopped before", finalFreezeDetected: true, exportIntegrity: false });
  assert.equal(failed.ready, false);
  assert.ok(failed.failedChecks.includes("last_narration_complete"));
  assert.ok(failed.failedChecks.includes("export_integrity"));
});

test("scene planner rejects missing directions and narration unrelated to the script", () => {
  assert.throws(() => createSceneTimeline("The sky is blue today.", [
    { narration: "A submarine crossed the ocean", visualDirection: "Visual one" },
    { narration: "while a penguin watched", visualDirection: "Visual two" },
  ], 5), /match the rendered script/);
  assert.throws(() => createSceneTimeline("A full script.", [
    { narration: "A full script", visualDirection: "Visual one" },
    { narration: "", visualDirection: "Visual two" },
  ], 5), /missing narration or visual direction/);
});

test("decoded audio analysis rejects silence and accepts audible PCM", () => {
  const silent = Buffer.alloc(16000);
  const audible = Buffer.alloc(16000);
  for (let index = 0; index < audible.length; index += 2) audible.writeInt16LE(index % 4 === 0 ? 1200 : -1200, index);
  assert.equal(analyzePcm(silent).valid, false);
  assert.equal(analyzePcm(audible).valid, true);
  assert.equal(analyzePcm(Buffer.alloc(100)).valid, false);
});

test("quality gate passes only complete, playable media and reports each failed check", () => {
  const good = createQualityReport({
    fileExists: true, fileSizeBytes: 100000, formatName: "mov,mp4,m4a,3gp,3g2,mj2", videoCodec: "h264", hasAudio: true,
    width: 1080, height: 1920, expectedWidth: 1080, expectedHeight: 1920,
    frameRate: 30, durationSeconds: 30, targetDurationSeconds: 30,
    audioDecoded: true, audioRms: 120, expectedFrameRate: 30, audioDurationSeconds: 30,
    completedScenes: 5, expectedScenes: 5, blackSegments: [],
  });
  assert.equal(good.ready, true);

  const bad = createQualityReport({
    fileExists: true, fileSizeBytes: 2000, videoCodec: "vp9", hasAudio: false,
    width: 1920, height: 1080, expectedWidth: 1080, expectedHeight: 1920,
    frameRate: 15, durationSeconds: 4, targetDurationSeconds: 30,
    completedScenes: 2, expectedScenes: 5, blackSegments: [{ durationSeconds: 1.1 }],
  });
  assert.equal(bad.ready, false);
  assert.ok(bad.failedChecks.includes("audio_stream"));
  assert.ok(bad.failedChecks.includes("scene_completeness"));
  assert.ok(bad.failedChecks.includes("black_frame_scan"));
});

test("provider failure classification does not retry insufficient balance", () => {
  const balance = classifyProviderError({ code: "insufficient_balance", message: "Not enough credits" }, 402);
  assert.equal(balance.category, "insufficient_balance");
  assert.equal(balance.retryable, false);

  const transient = classifyProviderError({ message: "temporary outage" }, 503);
  assert.equal(transient.category, "transient");
  assert.equal(transient.retryable, true);
});

test("music is accepted only with explicit commercial-use provenance", () => {
  assert.equal(isUsableMusicManifest({ commercialUse: true, source: "Creator upload", license: "CC BY 4.0", licenseUrl: "https://licenses.example/cc-by-4.0", downloadedAt: "2026-10-30", assetId: "track-1" }), true);
  assert.equal(isUsableMusicManifest({ commercialUse: false, source: "Unknown", license: "Unknown" }), false);
  assert.equal(isUsableMusicManifest(null), false);
});

test("stock render command requires one unique source per planned scene and preserves durations", () => {
  const timeline = [
    { sceneIndex: 0, durationSeconds: 4.25 },
    { sceneIndex: 1, durationSeconds: 5.75 },
  ];
  const args = buildStockSceneRenderArgs({
    clips: [{ sceneIndex: 0, path: "scene-a.mp4" }, { sceneIndex: 1, path: "scene-b.mp4" }],
    sceneTimeline: timeline, audioPath: "voice.mp3", width: 1080, height: 1920,
    subtitlePath: "captions.ass", durationSeconds: 10, accent: "FF00AA",
  });
  assert.ok(args.includes("scene-a.mp4"));
  assert.ok(args.includes("scene-b.mp4"));
  assert.ok(args.some((arg) => arg.includes("xfade=transition=dissolve")));
  assert.ok(args.includes("4.25"));
  assert.ok(args.includes("5.75"));
  assert.ok(args.includes("30"));
  assert.equal(buildStockSceneRenderArgs({ clips: [], sceneTimeline: timeline }), null);
});

test("cross-scene transition plans honor cuts, dissolves, wipes, durations, and profile fallback", () => {
  const plan = buildCrossSceneTransitionFilters({
    labels: ["[a]", "[b]", "[c]"], durations: [4, 5, 6],
    transitions: ["none", "dissolve", "wipe"], frameRate: 30,
  });
  assert.ok(plan);
  assert.match(plan.filters.join(";"), /transition=dissolve:duration=0\.3500:offset=3\.6500/);
  assert.match(plan.filters.join(";"), /transition=wipeleft:duration=0\.3500:offset=8\.3000/);
  assert.match(plan.filters.at(-1), /tpad=stop_mode=clone:stop_duration=0\.7000/);
  assert.equal(buildCrossSceneTransitionFilters({ labels: ["[a]", "[b]"], durations: [0.2, 2], transitions: ["none", "cut"], frameRate: 24 }), null);
});

test("mock provider failure falls through to a genuine configured renderer", async () => {
  const calls = [];
  const renderers = [
    { name: "kling", configured: true, render: async () => { calls.push("kling"); throw Object.assign(new Error("balance unavailable"), { code: "insufficient_balance" }); } },
    { name: "licensed-stock", configured: true, render: async () => { calls.push("licensed-stock"); return { validMedia: true }; } },
  ];

  let output = null;
  for (const renderer of renderers) {
    if (!renderer.configured) continue;
    try {
      const result = await renderer.render();
      if (result.validMedia) { output = { provider: renderer.name, result }; break; }
    } catch (error) {
      if (classifyProviderError(error).category === "insufficient_balance") continue;
    }
  }
  assert.deepEqual(calls, ["kling", "licensed-stock"]);
  assert.equal(output.provider, "licensed-stock");
});

test("mock Replicate success polls one prediction and downloads its image without a second paid request", async () => {
  const calls = [];
  const mockFetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || "GET" });
    if (options.method === "POST") return { ok: true, json: async () => ({ id: "mock-prediction", status: "processing", urls: { get: "https://api.replicate.test/predictions/mock-prediction" } }) };
    if (url.includes("predictions/mock")) return { ok: true, json: async () => ({ id: "mock-prediction", status: "succeeded", output: "https://replicate.test/output.jpg" }) };
    return { ok: true, headers: { get: () => "image/jpeg" }, arrayBuffer: async () => Buffer.alloc(6000, 3) };
  };
  const result = await requestFluxSchnellImage({ prompt: "A specific scene", width: 1080, height: 1920, token: "mock-only", fetchImpl: mockFetch, pollIntervalMs: 0 });
  assert.equal(result.success, true);
  assert.equal(result.model, "black-forest-labs/flux-schnell");
  assert.equal(calls.filter((call) => call.method === "POST").length, 1);
  assert.equal(calls.length, 3);
});

test("mock Replicate insufficient credits produce a permanent classified failure", async () => {
  let postCount = 0;
  const result = await requestFluxSchnellImage({
    prompt: "test", width: 1920, height: 1080, token: "mock-only",
    fetchImpl: async (_url, options) => {
      if (options.method === "POST") postCount++;
      return { ok: false, status: 402, json: async () => ({ detail: "Insufficient credits to run prediction" }) };
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.errorCategory, "insufficient_balance");
  assert.equal(postCount, 1);
});

test("mock Replicate invalid visual output is rejected before rendering", async () => {
  const result = await requestFluxSchnellImage({
    prompt: "test", width: 1920, height: 1080, token: "mock-only",
    fetchImpl: async (url, options = {}) => {
      if (options.method === "POST") return { ok: true, json: async () => ({ id: "mock", status: "succeeded", output: "https://replicate.test/output" }) };
      return { ok: true, headers: { get: () => "text/html" }, arrayBuffer: async () => Buffer.alloc(9000) };
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.errorCategory, "invalid_output");
});
