import { NextRequest, NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const CANDIDATE_DIRS = [
  path.join(process.cwd(), "storage", "videos"),
  path.join(process.cwd(), "public", "uploads", "yt-cache"),
  path.join("/tmp", "storage", "videos"),
  path.join("/tmp", "hypit-references"),
];

export async function GET(req: NextRequest) {
  const rawFile = req.nextUrl.searchParams.get("file") || "";
  const safeName = path.basename(rawFile);
  if (!safeName || safeName !== rawFile.split("/").pop()) {
    return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
  }

  let foundPath = "";
  for (const dir of CANDIDATE_DIRS) {
    const candidate = path.join(dir, safeName);
    if (existsSync(candidate)) {
      const st = await stat(candidate).catch(() => null);
      if (st && st.isFile()) {
        foundPath = candidate;
        break;
      }
    }
  }

  if (!foundPath) {
    return NextResponse.json({ error: "Clip video not found" }, { status: 404 });
  }

  const buf = await readFile(foundPath);
  const ext = path.extname(foundPath).toLowerCase();
  const contentType = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "video/mp4";

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buf.length),
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    },
  });
}
