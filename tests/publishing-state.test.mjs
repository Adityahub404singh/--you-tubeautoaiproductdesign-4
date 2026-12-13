import test from "node:test";
import assert from "node:assert/strict";
import { assertAdminApproval, assertPublishApproval, canTransitionPublishState } from "../lib/publishing-state.mjs";

test("publish state machine requires preview before approval and approval before scheduling", () => {
  assert.equal(canTransitionPublishState("draft", "preview"), true);
  assert.equal(canTransitionPublishState("draft", "approved"), false);
  assert.equal(canTransitionPublishState("preview", "approved"), true);
  assert.equal(canTransitionPublishState("approved", "scheduled"), true);
  assert.equal(canTransitionPublishState("publishing", "published"), true);
  assert.equal(canTransitionPublishState("published", "publishing"), false);
});

test("publishing requires persisted explicit approval for the exact platform and video", () => {
  const record = { platform: "youtube", state: "approved", userApproved: true, metadataJson: JSON.stringify({ videoUrl: "/storage/videos/video.mp4" }) };
  assert.equal(assertPublishApproval(record, { platform: "youtube", videoUrl: "/storage/videos/video.mp4" }).approved, true);
  assert.equal(assertPublishApproval({ ...record, userApproved: false }, { platform: "youtube", videoUrl: "/storage/videos/video.mp4" }).approved, false);
  assert.equal(assertPublishApproval(record, { platform: "instagram", videoUrl: "/storage/videos/video.mp4" }).approved, false);
  assert.equal(assertPublishApproval(record, { platform: "youtube", videoUrl: "/storage/videos/other.mp4" }).reason, "approved_video_mismatch");
});

test("legacy admin approval upload requires a server role and explicit confirmation", () => {
  assert.equal(assertAdminApproval({ role: "admin", confirmed: true }).approved, true);
  assert.equal(assertAdminApproval({ role: "user", confirmed: true }).approved, false);
  assert.equal(assertAdminApproval({ role: "admin", confirmed: false }).approved, false);
});
