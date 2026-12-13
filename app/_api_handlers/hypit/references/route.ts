import { NextRequest, NextResponse } from "next/server";
import { mkdir, open, readdir, readFile, writeFile, stat, rm } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 300;

const ROOT = process.cwd();
const LIBRARY = path.join(ROOT, "hypit-references");
const MAX_BYTES = 500 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4", ".m4v": "video/x-m4v", ".mov": "video/quicktime",
  ".webm": "video/webm", ".mkv": "video/x-matroska", ".avi": "video/x-msvideo",
};

type Brief = Record<string, unknown>;

function safeText(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, 4000) : fallback;
}
function safeId(value: string) {
  return /^[a-f0-9-]{36}$/i.test(value);
}
function ownerFolder(userId: string) {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}
async function currentUserId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id || null;
}
async function loadRecord(userId: string, id: string) {
  if (!safeId(id)) return null;
  try { return JSON.parse(await readFile(path.join(LIBRARY, ownerFolder(userId), id, "reference.json"), "utf8")); }
  catch { return null; }
}

/** Check the real file signature, not only the extension the browser reported. */
function looksLikeVideo(head: Buffer, ext: string) {
  if ([".mp4", ".m4v", ".mov"].includes(ext)) return head.subarray(4, 8).toString("ascii") === "ftyp";
  if ([".webm", ".mkv"].includes(ext)) return head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (ext === ".avi") return head.subarray(0, 4).toString("ascii") === "RIFF" && head.subarray(8, 11).toString("ascii") === "AVI";
  return false;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const userDir = path.join(LIBRARY, ownerFolder(userId));
  await mkdir(userDir, { recursive: true });
  const dirs = await readdir(userDir, { withFileTypes: true });
  const references: any[] = [];
  for (const dir of dirs) {
    if (!dir.isDirectory() || !safeId(dir.name)) continue;
    const record = await loadRecord(userId, dir.name);
    if (record) references.push(record);
  }
  references.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return NextResponse.json({ references }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let folder = "";
  try {
    const form = await request.formData();
    const video = form.get("video");
    if (!(video instanceof File)) return NextResponse.json({ error: "Select a video file first." }, { status: 400 });
    if (video.size <= 0 || video.size > MAX_BYTES) return NextResponse.json({ error: "Video must be between 1 byte and 500 MB." }, { status: 413 });
    const originalName = path.basename(video.name).replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 180);
    const ext = path.extname(originalName).toLowerCase();
    if (!MIME_BY_EXT[ext] || (video.type && !video.type.startsWith("video/"))) {
      return NextResponse.json({ error: "Supported video formats: MP4, MOV, M4V, WEBM, MKV, AVI." }, { status: 415 });
    }
    let brief: Brief = {};
    try { brief = JSON.parse(safeText(form.get("brief")) || "{}"); }
    catch { return NextResponse.json({ error: "Brief data is invalid." }, { status: 400 }); }

    const id = randomUUID();
    folder = path.join(LIBRARY, ownerFolder(userId), id);
    await mkdir(folder, { recursive: true });
    const videoPath = path.join(folder, `reference${ext}`);
    await pipeline(Readable.fromWeb(video.stream() as never), createWriteStream(videoPath, { flags: "wx" }));

    const handle = await open(videoPath, "r");
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0);
    await handle.close();
    if (!looksLikeVideo(head, ext)) {
      await rm(folder, { recursive: true, force: true });
      return NextResponse.json({ error: "The file content is not a valid video container." }, { status: 415 });
    }

    const fileStat = await stat(videoPath);
    const title = safeText(form.get("title"), originalName.replace(/\.[^.]+$/, "")) || "Untitled reference";
    const normalizedBrief = {
      goal: safeText(brief.goal, "Create a new video inspired by the reference structure."),
      audience: safeText(brief.audience), platform: safeText(brief.platform, "YouTube"),
      aspectRatio: safeText(brief.aspectRatio, "16:9"), targetDuration: safeText(brief.targetDuration, "60–90 seconds"),
      keep: safeText(brief.keep), change: safeText(brief.change), notes: safeText(brief.notes),
    };
    const relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
    const createdAt = new Date().toISOString();
    const record = { id, title, originalName, relativePath, size: fileStat.size, mimeType: MIME_BY_EXT[ext], createdAt, brief: normalizedBrief };

    const md = `# Reference: ${title}\n\n## Source\n- Original file: ${originalName}\n- Project path: ${relativePath}\n- Uploaded: ${createdAt}\n\n## Creative brief\n- Goal: ${normalizedBrief.goal}\n- Audience: ${normalizedBrief.audience || "To be decided"}\n- Platform: ${normalizedBrief.platform}\n- Aspect ratio: ${normalizedBrief.aspectRatio}\n- Target duration: ${normalizedBrief.targetDuration}\n\n## Preserve from reference\n${normalizedBrief.keep || "To be reviewed"}\n\n## Change / replace\n${normalizedBrief.change || "To be decided"}\n\n## Additional notes\n${normalizedBrief.notes || "None"}\n\n## Review checklist\n- Identify opening hook and beat structure.\n- Inspect pacing, shot changes, camera movement, graphics, captions and sound.\n- Record approximate timestamps for meaningful beats.\n- Create original script, visuals and branding for the new brief.\n- Do not copy protected footage, exact wording, logos or identifiable likenesses without permission.\n- Explain required services and expected costs before paid generation.\n`;
    const briefMd = `# Production Brief\n\nCreate an original ${normalizedBrief.platform} video (${normalizedBrief.aspectRatio}, ${normalizedBrief.targetDuration}) for ${normalizedBrief.audience || "the intended audience"}.\n\n**Goal:** ${normalizedBrief.goal}\n\n**Keep:** ${normalizedBrief.keep}\n\n**Change:** ${normalizedBrief.change}\n\n**Notes:** ${normalizedBrief.notes}\n\nUse the uploaded reference as evidence for structure and pacing, not as source footage to reproduce. First provide a timestamped reference breakdown and editable treatment; then author the Hypit sources. Run \`hypit plan\` before any Build. Do not submit paid work until the user approves the scope and cost.\n`;
    await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
    await writeFile(path.join(folder, "REFERENCE.md"), md, "utf8");
    await writeFile(path.join(folder, "BRIEF.md"), briefMd, "utf8");
    return NextResponse.json({ reference: record }, { status: 201 });
  } catch (error) {
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    console.error("Hypit reference upload failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Reference upload failed. Check free disk space and folder permissions, then try again." }, { status: 500 });
  }
}
