import test from "node:test";
import assert from "node:assert/strict";
import { createRenderQueue, RENDER_STAGES } from "../lib/render-queue.mjs";

const handlers = Object.fromEntries(RENDER_STAGES.map((stage) => [stage, async ({ job }) => ({ stage, projectId: job.projectId })]));

test("in-process render jobs persist each idempotent checkpoint and complete with stage progress", async () => {
  const rows = new Map();
  const repository = { create: async (job) => rows.set(job.id, structuredClone(job)), update: async (id, job) => rows.set(id, structuredClone(job)), find: async (id) => rows.get(id) };
  const queue = createRenderQueue({ repository, handlers });
  const queued = await queue.submit({ projectId: "p1", userId: "u1", payload: { topic: "Example" } });
  const finished = await queue.wait(queued.id);
  assert.equal(finished.status, "complete");
  assert.equal(finished.progress, 100);
  assert.equal(finished.checkpoint.request.topic, "Example");
  assert.equal(finished.completedStages.length, RENDER_STAGES.length);
  assert.equal(rows.get(queued.id).status, "complete");
});

test("render job retries a failed stage and resumes completed checkpoints", async () => {
  let attempts = 0;
  const stages = ["script", "render"];
  const stageHandlers = { script: async () => "script-ready", render: async () => { attempts += 1; if (attempts === 1) throw Object.assign(new Error("transient"), { code: "temporary" }); return "render-ready"; } };
  const queue = createRenderQueue({ handlers: stageHandlers, stages });
  const queued = await queue.submit({ projectId: "p2", userId: "u2" });
  const failed = await queue.wait(queued.id);
  assert.equal(failed.status, "retryable");
  const retry = await queue.retry(queued.id);
  assert.equal(retry.status, "queued");
  const finished = await queue.wait(queued.id);
  assert.equal(finished.status, "complete");
  assert.deepEqual(finished.completedStages, stages);
  assert.equal(attempts, 2);
});

test("render cancellation stops at a stage boundary and records cancelled state", async () => {
  const queue = createRenderQueue({ stages: ["render"], handlers: { render: async ({ signal }) => new Promise((resolve) => signal.addEventListener("abort", () => resolve("stopped"), { once: true })) } });
  const queued = await queue.submit({ projectId: "p3", userId: "u3" });
  await new Promise((resolve) => setTimeout(resolve, 0));
  await queue.cancel(queued.id);
  const finished = await queue.wait(queued.id);
  assert.equal(finished.status, "cancelled");
});
