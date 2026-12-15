import { createHash, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

// Same location rules as app/_api_handlers/hypit/references/route.ts
export const ROOT = process.env.VERCEL ? "/tmp" : process.cwd();
export const LIBRARY = path.join(ROOT, "hypit-references");
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

const HEARTBEAT_FILE = path.join(LIBRARY, ".worker-heartbeat");
const WORKER_ONLINE_MS = 90_000;
const LEASE_MS = 12 * 60 * 1000;
const MAX_ATTEMPTS = 3;

export type HypitStatus = "queued" | "downloading" | "ready" | "failed";

export interface HypitRecord {
  id: string;
  title: string;
  originalName: string;
  sourceUrl: string;
  relativePath: string;
  size: number;
  mimeType: string;
  createdAt: string;
  brief: Record<string, unknown>;
  status?: HypitStatus;
  statusNote?: string;
  error?: string;
  owner?: string;
  attempts?: number;
  leaseUntil?: number;
  [key: string]: unknown;
}

export function safeOwner(value: string | null | undefined): string | null {
  return value && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : null;
}

export function safeUuid(value: string | null | undefined): string | null {
  return value && /^[a-f0-9-]{36}$/i.test(value) ? value : null;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/** Worker key: HYPIT_WORKER_KEY (preferred) or the old YT_WORKER_KEY. */
export function workerKeyOk(provided: string | null | undefined): boolean {
  const expected = (process.env.HYPIT_WORKER_KEY || process.env.YT_WORKER_KEY || "").trim();
  if (!expected || !provided) return false;
  return timingSafeEqual(digest(expected), digest(provided.trim()));
}

export async function touchHeartbeat() {
  await mkdir(LIBRARY, { recursive: true });
  await writeFile(HEARTBEAT_FILE, String(Date.now()), "utf8");
}

export async function isWorkerOnline(): Promise<boolean> {
  try {
    const last = Number(await readFile(HEARTBEAT_FILE, "utf8"));
    return Number.isFinite(last) && Date.now() - last < WORKER_ONLINE_MS;
  } catch {
    return false;
  }
}

function recordFile(owner: string, id: string) {
  return path.join(LIBRARY, owner, id, "reference.json");
}

export async function readRecord(owner: string, id: string): Promise<HypitRecord | null> {
  try {
    return JSON.parse(await readFile(recordFile(owner, id), "utf8")) as HypitRecord;
  } catch {
    return null;
  }
}

export async function writeRecord(owner: string, id: string, record: HypitRecord) {
  await writeFile(recordFile(owner, id), JSON.stringify(record, null, 2), "utf8");
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, 4000) : fallback;
}

export function friendlyDownloadError(raw: string): string {
  const m = raw || "";
  if (/private|members|sign in|log ?in|not a bot|age|confirm your age/i.test(m))
    return "Ye video private ya age/login-protected hai. Public video ka link daalein ya MP4 file upload karein.";
  if (/duration|too long|match-filter|does not pass filter/i.test(m))
    return "Video bahut lambi hai (maximum 20 minute). Chhoti video ya MP4 file upload karein.";
  if (/unavailable|removed|not available|deleted|copyright/i.test(m))
    return "Ye video available nahi hai ya hata di gayi hai.";
  if (/max-filesize|larger than/i.test(m))
    return "Video file bahut badi hai (450 MB se zyada). Chhoti video try karein.";
  return "Video download nahi ho paya. Dobara try karein ya MP4 file upload karein.";
}

/** Queue a YouTube link for the home worker. Returns null when no worker is online (old flow continues). */
export async function enqueueYouTubeReference(params: {
  userId: string;
  id: string;
  folder: string;
  rawUrl: string;
  ytId: string;
  title: string;
  brief: unknown;
}): Promise<{ status: number; body: Record<string, unknown> } | null> {
  if (!(await isWorkerOnline())) return null;

  const owner = path.basename(path.dirname(params.folder));
  const userDir = path.dirname(params.folder);

  const dirs = await readdir(userDir, { withFileTypes: true }).catch(() => []);
  for (const d of dirs) {
    if (!d.isDirectory() || !safeUuid(d.name) || d.name === params.id) continue;
    const prev = await readRecord(owner, d.name);
    if (
      prev &&
      prev.sourceUrl === params.rawUrl &&
      (prev.status === "queued" || prev.status === "downloading") &&
      Date.now() - Date.parse(prev.createdAt) < 20 * 60 * 1000
    ) {
      await rm(params.folder, { recursive: true, force: true }).catch(() => undefined);
      return { status: 200, body: { reference: prev, queued: true } };
    }
  }

  const brief = (typeof params.brief === "object" && params.brief ? params.brief : {}) as Record<string, unknown>;
  const record: HypitRecord = {
    id: params.id,
    title: params.title || `YouTube Video (${params.ytId})`,
    originalName: `youtube_${params.ytId}.mp4`,
    sourceUrl: params.rawUrl,
    relativePath: "",
    size: 0,
    mimeType: "video/mp4",
    createdAt: new Date().toISOString(),
    brief: {
      goal: text(brief.goal, "Create a new video inspired by the linked video."),
      audience: text(brief.audience),
      platform: text(brief.platform, "YouTube"),
      aspectRatio: text(brief.aspectRatio, "9:16"),
      targetDuration: text(brief.targetDuration, "60 seconds"),
      keep: text(brief.keep),
      change: text(brief.change),
      notes: text(brief.notes, `Imported from URL: ${params.rawUrl}`),
    },
    status: "queued",
    statusNote: "Download server ko request bhej di gayi hai. Thoda wait karein...",
    owner,
    attempts: 0,
  };
  await writeRecord(owner, params.id, record);
  return { status: 202, body: { reference: record, queued: true } };
}

// One claim at a time inside this server process (prevents two worker loops taking the same job).
let claimChain: Promise<unknown> = Promise.resolve();

export function claimNextJob(): Promise<{ id: string; owner: string; url: string } | null> {
  const run = claimChain.then(doClaim);
  claimChain = run.catch(() => undefined);
  return run;
}

async function doClaim() {
  const now = Date.now();
  let best: { owner: string; record: HypitRecord } | null = null;

  const owners = await readdir(LIBRARY, { withFileTypes: true }).catch(() => []);
  for (const o of owners) {
    if (!o.isDirectory() || !safeOwner(o.name)) continue;
    const ids = await readdir(path.join(LIBRARY, o.name), { withFileTypes: true }).catch(() => []);
    for (const d of ids) {
      if (!d.isDirectory() || !safeUuid(d.name)) continue;
      const record = await readRecord(o.name, d.name);
      if (!record) continue;

      const expired = record.status === "downloading" && Number(record.leaseUntil || 0) < now;
      if (expired && Number(record.attempts || 0) >= MAX_ATTEMPTS) {
        await markFailed(o.name, d.name, "timeout");
        continue;
      }
      if (record.status !== "queued" && !expired) continue;
      if (!best || Date.parse(record.createdAt) < Date.parse(best.record.createdAt)) {
        best = { owner: o.name, record };
      }
    }
  }
  if (!best) return null;

  const { owner, record } = best;
  record.status = "downloading";
  record.attempts = Number(record.attempts || 0) + 1;
  record.leaseUntil = now + LEASE_MS;
  record.statusNote = "Video download ho raha hai. Isme 1-3 minute lag sakte hain...";
  await writeRecord(owner, record.id, record);
  return { id: record.id, owner, url: record.sourceUrl };
}

export async function markReady(owner: string, id: string, videoPath: string) {
  const record = await readRecord(owner, id);
  if (!record) return null;
  const st = await stat(videoPath);
  record.relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
  record.size = st.size;
  record.status = "ready";
  record.statusNote = "Video ready hai.";
  delete record.error;
  delete record.leaseUntil;
  await writeRecord(owner, id, record);
  return record;
}

export async function markFailed(owner: string, id: string, rawMessage: string) {
  const record = await readRecord(owner, id);
  if (!record) return null;
  record.status = "failed";
  record.error = friendlyDownloadError(rawMessage);
  record.statusNote = record.error;
  delete record.leaseUntil;
  await writeRecord(owner, id, record);
  return record;
}