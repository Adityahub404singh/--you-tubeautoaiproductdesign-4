import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_AUDIO_BYTES = 100 * 1024 * 1024;

function detectMedia(bytes: Buffer): { extension: string; mimeType: string; kind: "video" | "image" | "audio" } | null {
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString("ascii") === "ftyp") return { extension: "mp4", mimeType: "video/mp4", kind: "video" };
  if (bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { extension: "webm", mimeType: "video/webm", kind: "video" };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { extension: "jpg", mimeType: "image/jpeg", kind: "image" };
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { extension: "png", mimeType: "image/png", kind: "image" };
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return { extension: "webp", mimeType: "image/webp", kind: "image" };
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 3) === "ID3" || bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return { extension: "mp3", mimeType: "audio/mpeg", kind: "audio" };
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE") return { extension: "wav", mimeType: "audio/wav", kind: "audio" };
  return null;
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size < 16) return NextResponse.json({ error: "Choose a valid video, image or audio file." }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const media = detectMedia(bytes);
    if (!media) return NextResponse.json({ error: "Unsupported or invalid media. Accepted: MP4/WebM, JPG/PNG/WebP, MP3/WAV." }, { status: 415 });
    const maxBytes = media.kind === "video" ? MAX_VIDEO_BYTES : media.kind === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
    if (bytes.length > maxBytes) return NextResponse.json({ error: `${media.kind} exceeds the ${Math.round(maxBytes / 1024 / 1024)} MB limit.` }, { status: 413 });
    const id = randomUUID();
    const directory = path.join(process.cwd(), "storage", "imported-clips", userId);
    await mkdir(directory, { recursive: true });
    const fileName = `${id}.${media.extension}`;
    const storageKey = path.join("imported-clips", userId, fileName).replace(/\\/g, "/");
    await writeFile(path.join(directory, fileName), bytes, { flag: "wx" });
    const asset = { id, kind: media.kind, provider: "user-upload", model: null, createdAt: new Date().toISOString(), storageKey, mimeType: media.mimeType, sizeBytes: bytes.length };
    await writeFile(path.join(directory, `${id}.manifest.json`), JSON.stringify(asset, null, 2), { flag: "wx" });
    return NextResponse.json({ success: true, asset });
  } catch {
    return NextResponse.json({ error: "Media import failed; verify the upload and local storage permissions." }, { status: 500 });
  }
}
