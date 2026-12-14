import http from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createReadStream } from "node:fs";
import { stat, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const KEY = process.env.WORKER_KEY;
if (!KEY) { console.error("WORKER_KEY set karo"); process.exit(1); }
const PORT = Number(process.env.PORT || 4000);
const run = promisify(execFile);
const YT = /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)[\w-]{11}/;
let busy = 0;

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname !== "/download") return res.writeHead(404).end();
  if (req.headers["x-worker-key"] !== KEY) return res.writeHead(401).end();
  const url = u.searchParams.get("url") || "";
  if (!YT.test(url)) return res.writeHead(400).end("bad url");
  if (busy >= 2) return res.writeHead(429).end("busy");
  busy++;
  const dir = await mkdtemp(path.join(tmpdir(), "ytw-"));
  const out = path.join(dir, "v.mp4");
  const cleanup = () => rm(dir, { recursive: true, force: true }).catch(() => {});
  try {
    await run("yt-dlp", [
      "--no-playlist", "--js-runtimes", "node",
      "-f", "bv*[height<=720][vcodec^=avc1][ext=mp4]+ba[ext=m4a]/b[height<=720]/bv*+ba/b",
      "--merge-output-format", "mp4", "--max-filesize", "450M", "-o", out, url,
    ], { timeout: 180000, windowsHide: true });
    const st = await stat(out);
    res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": st.size });
    res.on("close", cleanup);
    createReadStream(out).pipe(res);
  } catch (e) {
    console.error("download failed:", String(e).slice(0, 200));
    res.writeHead(502).end("fail");
    cleanup();
  } finally {
    busy--;
  }
}).listen(PORT, () => console.log("worker ready on", PORT));
