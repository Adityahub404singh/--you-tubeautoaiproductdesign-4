// Hypit home worker (PULL model).
// It asks your hosted site "any YouTube link to download?", downloads it with yt-dlp
// from YOUR home internet (YouTube allows it), then uploads the MP4 back to the site.
// No tunnel, no changing URL, no open ports. Only needs: node, yt-dlp, ffmpeg, internet.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createReadStream } from "node:fs";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

const SERVER = (process.env.HYPIT_SERVER_URL || "").trim().replace(/\/+$/, "");
const KEY = (process.env.WORKER_KEY || "").trim();
const MAX_SECONDS = Number(process.env.MAX_SECONDS || 1200);
const PARALLEL = Math.max(1, Math.min(3, Number(process.env.WORKER_PARALLEL || 2)));
const POLL_MS = 3000;
const run = promisify(execFile);
const YT = /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)[\w-]{11}/;

if (!SERVER || !KEY) {
  console.error("HYPIT_SERVER_URL aur WORKER_KEY set hone chahiye. worker\\start.ps1 se chalao.");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

async function api(pathname, init = {}) {
  const res = await fetch(`${SERVER}${pathname}`, {
    ...init,
    headers: { "x-worker-key": KEY, ...(init.headers || {}) },
    signal: init.signal || AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /* non-JSON body */ }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(json.error || text || "").slice(0, 160)}`);
  return json;
}

async function reportFailure(job, message) {
  try {
    await api("/api/hypit/worker/fail", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ owner: job.owner, id: job.id, message }),
    });
  } catch (e) {
    log("fail report error:", String(e).slice(0, 160));
  }
}

async function handle(job) {
  log("job", job.id.slice(0, 8), job.url);
  if (!YT.test(job.url)) return reportFailure(job, "unsupported link");

  const dir = await mkdtemp(path.join(tmpdir(), "hypit-"));
  const out = path.join(dir, "video.mp4");
  try {
    try {
      await run("yt-dlp", [
        "--no-playlist", "--no-cache-dir", "--js-runtimes", "node",
        "--match-filter", `duration<=${MAX_SECONDS}`,
        "-f", "bv*[height<=720][vcodec^=avc1][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]/bv*+ba/b",
        "--merge-output-format", "mp4", "--max-filesize", "450M",
        "-o", out, job.url,
      ], { timeout: 600000, windowsHide: true, maxBuffer: 1024 * 1024 * 20 });
    } catch (e) {
      const msg = String(e?.stderr || e?.message || e).slice(-400);
      log("yt-dlp failed:", msg.replace(/\s+/g, " ").slice(0, 200));
      return reportFailure(job, msg);
    }

    let file = out;
    try { await stat(file); } catch {
      const files = (await readdir(dir)).filter((f) => f.endsWith(".mp4"));
      if (!files.length) return reportFailure(job, "no output file");
      file = path.join(dir, files[0]);
    }
    const size = (await stat(file)).size;
    log("downloaded", Math.round(size / 1024 / 1024 * 10) / 10, "MB, uploading...");

    const q = new URLSearchParams({ owner: job.owner, id: job.id });
    await api(`/api/hypit/worker/upload?${q}`, {
      method: "POST",
      headers: { "content-type": "video/mp4" },
      body: Readable.toWeb(createReadStream(file)),
      duplex: "half",
      signal: AbortSignal.timeout(15 * 60 * 1000),
    });
    log("done", job.id.slice(0, 8));
  } catch (e) {
    log("upload/handle error:", String(e).slice(0, 200));
    await reportFailure(job, "upload failed");
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function loop(n) {
  let backoff = POLL_MS;
  for (;;) {
    try {
      const { job } = await api("/api/hypit/worker/claim", { method: "POST" });
      backoff = POLL_MS;
      if (job) await handle(job);
      else await sleep(POLL_MS + n * 400);
    } catch (e) {
      log(`claim error (retry in ${Math.round(backoff / 1000)}s):`, String(e).slice(0, 200));
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 60000);
    }
  }
}

(async () => {
  log("Hypit worker started. Server:", SERVER, "| parallel:", PARALLEL);
  run("yt-dlp", ["-U"], { timeout: 60000, windowsHide: true })
    .then((r) => log("yt-dlp:", String(r.stdout).trim().split("\n").pop()))
    .catch(() => log("yt-dlp auto-update skipped"));
  await Promise.all(Array.from({ length: PARALLEL }, (_, i) => loop(i)));
})();