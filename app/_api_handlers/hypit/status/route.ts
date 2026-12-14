import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
const execFileAsync = promisify(execFile);

async function readJson(file: string) {
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch { return null; }
}

export async function GET() {
  const root = process.env.VERCEL ? "/tmp" : process.cwd();
  const pointerPath = path.join(root, ".hypit", "runtime");
  let selectedProfile: string | null = null;
  let profile: any = null;
  let pointerError: string | null = null;
  try {
    selectedProfile = (await readFile(pointerPath, "utf8")).trim();
    if (!selectedProfile || selectedProfile.includes("..") || path.isAbsolute(selectedProfile)) throw new Error("Invalid runtime pointer");
    profile = await readJson(path.join(root, selectedProfile));
    if (!profile) pointerError = "Selected runtime profile is missing or invalid JSON.";
  } catch (error) {
    pointerError = error instanceof Error ? error.message : "Runtime selection is not configured.";
  }

  let cli: { available: boolean; version?: string; error?: string };
  try {
    const command = process.platform === "win32" ? process.execPath : "hypit";
    const args = process.platform === "win32"
      ? [path.join(process.env.APPDATA || "", "npm", "node_modules", "@hypit", "hypit", "bin", "hypit.mjs"), "version"]
      : ["version"];
    const result = await execFileAsync(command, args, { cwd: root, timeout: 15000, windowsHide: true, maxBuffer: 1024 * 1024, encoding: "utf8" });
    cli = { available: true, version: result.stdout.trim() || result.stderr.trim() };
  } catch (error) {
    cli = { available: false, error: error instanceof Error ? error.message : "Hypit CLI could not be started." };
  }

  const endpoints = profile?.endpoints && typeof profile.endpoints === "object" ? Object.keys(profile.endpoints) : [];
  return NextResponse.json({
    cli,
    projectMarked: true,
    runtime: { selectedProfile, valid: Boolean(profile?.format === "hypit.runtime-local@1"), format: profile?.format || null, endpoints, dataRoot: profile?.dataRoot || null, error: pointerError },
    resultsDirectory: ".hypit/results",
    note: "This status endpoint checks the CLI version and selected profile only. It does not claim that Hypit doctor, providers, or Builds are healthy."
  }, { headers: { "cache-control": "no-store" } });
}
