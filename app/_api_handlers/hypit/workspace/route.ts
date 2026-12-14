import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, readdir } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const maxDuration = 900;
const execFileAsync = promisify(execFile);
const ROOT = process.env.VERCEL ? "/tmp" : process.cwd();
const SKIP = new Set(["node_modules", ".next", ".git", ".hypit", "dist", "build", "coverage"]);

async function findRuns(dir: string, depth = 0): Promise<string[]> {
  if (depth > 5) return [];
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return []; }
  const found: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") && entry.name !== ".") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) found.push(...await findRuns(full, depth + 1));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".svrun")) {
      found.push(path.relative(ROOT, full).split(path.sep).join("/"));
    }
    if (found.length >= 100) return found.slice(0, 100);
  }
  return found;
}

function resolveRun(input: unknown) {
  if (typeof input !== "string" || !input.trim()) throw new Error("Select a .svrun file first.");
  const relative = input.trim().replace(/\\/g, "/");
  if (path.isAbsolute(relative) || relative.split("/").some((part) => part === "..")) throw new Error("Run path must stay inside the YouTubeAuto project.");
  if (!relative.toLowerCase().endsWith(".svrun")) throw new Error("Only .svrun files are accepted.");
  const absolute = path.resolve(ROOT, relative);
  if (absolute !== ROOT && !absolute.startsWith(ROOT + path.sep)) throw new Error("Run path is outside the project.");
  return { absolute, relative };
}

async function runHypit(args: string[], timeout: number) {
  const command = process.platform === "win32" ? process.execPath : "hypit";
  const commandArgs = process.platform === "win32"
    ? [path.join(process.env.APPDATA || "", "npm", "node_modules", "@hypit", "hypit", "bin", "hypit.mjs"), ...args]
    : args;
  const result = await execFileAsync(command, commandArgs, { cwd: ROOT, timeout, windowsHide: true, maxBuffer: 8 * 1024 * 1024, encoding: "utf8" });
  return [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
}

export async function GET() {
  const runs = await findRuns(ROOT);
  return NextResponse.json({ runs, projectRoot: path.basename(ROOT), note: "Only project-local .svrun files are listed. Hypit Studio and Build execution require a working local Hypit CLI and configured Runtime." }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { absolute, relative } = resolveRun(body.run);
    await access(absolute);
    const action = body.action;
    if (action === "plan") {
      const output = await runHypit(["plan", relative], 120_000);
      return NextResponse.json({ ok: true, action, run: relative, output });
    }
    if (action === "build") {
      const output = await runHypit(["build", relative, "--follow"], 14 * 60_000);
      return NextResponse.json({ ok: true, action, run: relative, output, note: "Build command completed. Inspect the Build output and retrieve the final artifact using Hypit's Results/Artifacts workflow." });
    }
    if (action === "studio-command") {
      return NextResponse.json({ ok: true, action, run: relative, command: `hypit studio --run "${relative}"`, studioUrl: "http://localhost:5179", note: "Run this command in a separate terminal from the project root. Open the URL printed by Hypit; it may choose another port if 5179 is busy." });
    }
    return NextResponse.json({ error: "Unsupported action. Use plan, build, or studio-command." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Hypit operation failed.";
    const status = /not found|enoent|no such file/i.test(message) ? 503 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
