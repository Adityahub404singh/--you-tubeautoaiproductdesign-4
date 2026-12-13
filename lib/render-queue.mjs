import { randomUUID } from "node:crypto";

export const RENDER_STAGES = ["script", "validate", "scenes", "assets", "voice", "captions", "music-sfx", "render", "qc", "thumbnail", "seo"];

export function createRenderQueue({ repository, handlers = {}, stages = RENDER_STAGES, maxAttempts = 3, now = () => new Date() }) {
  const jobs = new Map();
  const controllers = new Map();

  async function persist(job) {
    if (repository?.update) await repository.update(job.id, job);
  }

  async function run(job) {
    const controller = new AbortController();
    controllers.set(job.id, controller);
    job.status = "active";
    job.startedAt ||= now().toISOString();
    job.attempt += 1;
    await persist(job);
    try {
      for (const stage of stages) {
        if (job.completedStages.includes(stage)) continue;
        if (controller.signal.aborted || job.cancellationRequested) throw Object.assign(new Error("cancelled"), { code: "cancelled" });
        job.stage = stage;
        job.progress = Math.floor(job.completedStages.length * 100 / stages.length);
        job.logs.push({ at: now().toISOString(), stage, status: "started" });
        await persist(job);
        const handler = handlers[stage];
        if (typeof handler !== "function") throw Object.assign(new Error(`stage_unavailable:${stage}`), { code: "stage_unavailable" });
        const output = await handler({ job: structuredClone(job), signal: controller.signal });
        if (controller.signal.aborted || job.cancellationRequested) throw Object.assign(new Error("cancelled"), { code: "cancelled" });
        job.checkpoint[stage] = output ?? null;
        job.completedStages.push(stage);
        job.progress = Math.floor(job.completedStages.length * 100 / stages.length);
        job.logs.push({ at: now().toISOString(), stage, status: "complete" });
        await persist(job);
      }
      job.status = "complete";
      job.progress = 100;
      job.completedAt = now().toISOString();
      await persist(job);
    } catch (error) {
      const code = error?.code === "cancelled" || controller.signal.aborted ? "cancelled" : String(error?.code || "stage_failed").replace(/[^a-z0-9_-]/gi, "_").slice(0, 64);
      job.errorCode = code;
      job.logs.push({ at: now().toISOString(), stage: job.stage, status: "failed", code });
      if (code === "cancelled") job.status = "cancelled";
      else job.status = job.attempt < maxAttempts ? "retryable" : "failed";
      await persist(job);
    } finally {
      controllers.delete(job.id);
    }
    return structuredClone(job);
  }

  return {
    async submit(input) {
      const id = input.id || randomUUID();
      const job = { id, projectId: input.projectId, userId: input.userId, status: "queued", stage: "queued", progress: 0, attempt: 0, cancellationRequested: false, completedStages: [], checkpoint: { request: input.payload || {} }, logs: [], errorCode: null, createdAt: now().toISOString(), startedAt: null, completedAt: null };
      if (repository?.create) await repository.create(job);
      jobs.set(id, job);
      queueMicrotask(() => run(job));
      return structuredClone(job);
    },
    async get(id) { return structuredClone(jobs.get(id) || await repository?.find?.(id) || null); },
    async cancel(id) {
      const job = jobs.get(id) || await repository?.find?.(id);
      if (!job || ["complete", "failed", "cancelled"].includes(job.status)) return job ? structuredClone(job) : null;
      job.cancellationRequested = true;
      controllers.get(id)?.abort();
      await persist(job);
      return structuredClone(job);
    },
    async retry(id) {
      const job = jobs.get(id) || await repository?.find?.(id);
      if (!job || !["retryable", "failed", "cancelled"].includes(job.status)) return null;
      job.status = "queued";
      job.errorCode = null;
      job.cancellationRequested = false;
      jobs.set(id, job);
      await persist(job);
      queueMicrotask(() => run(job));
      return structuredClone(job);
    },
    async recover() {
      const pending = await repository?.listRecoverable?.() || [];
      for (const job of pending) {
        job.status = "queued";
        job.cancellationRequested = false;
        jobs.set(job.id, job);
        queueMicrotask(() => run(job));
      }
      return pending.length;
    },
    async wait(id) {
      while (true) {
        const job = await this.get(id);
        if (!job || ["complete", "failed", "cancelled", "retryable"].includes(job.status)) return job;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    },
  };
}
