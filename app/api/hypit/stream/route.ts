import { NextRequest, NextResponse } from "next/server";
import { createReadStream, statSync, existsSync } from "node:fs";
import path from "node:path";

export const runtime = "nodejs";

function nodeStreamToSafeWebStream(nodeStream: ReturnType<typeof createReadStream>) {
  return new ReadableStream({
    start(controller) {
      let closed = false;
      const safeClose = () => { if (!closed) { closed = true; try { controller.close(); } catch {} } };
      const safeError = (err: unknown) => { if (!closed) { closed = true; try { controller.error(err); } catch {} } };
      nodeStream.on("data", (chunk) => {
        if (closed) return;
        try { controller.enqueue(Buffer.isBuffer(chunk) ? new Uint8Array(chunk) : chunk); } catch { safeClose(); }
      });
      nodeStream.on("end", safeClose);
      nodeStream.on("close", safeClose);
      nodeStream.on("error", safeError);
    },
    cancel() {
      try { nodeStream.destroy(); } catch {}
    },
  });
}

export async function GET(req: NextRequest) {
  const file = path.basename(req.nextUrl.searchParams.get("file") || "");
  if (!file || (!file.endsWith(".mp4") && !file.endsWith(".jpg"))) {
    return new NextResponse("Not found", { status: 404 });
  }
  const fullPath = path.join(process.cwd(), "storage", "videos", file);
  if (!existsSync(fullPath)) return new NextResponse("Not found", { status: 404 });

  const fileStat = statSync(fullPath);
  const fileSize = fileStat.size;
  const contentType = file.endsWith(".jpg") ? "image/jpeg" : "video/mp4";
  const range = req.headers.get("range");

  if (range && file.endsWith(".mp4")) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = Math.max(0, parseInt(parts[0], 10) || 0);
    const end = parts[1] ? Math.min(fileSize - 1, parseInt(parts[1], 10)) : fileSize - 1;
    if (start > end || start >= fileSize) {
      return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${fileSize}` } });
    }
    const chunksize = end - start + 1;
    const stream = createReadStream(fullPath, { start, end });
    return new NextResponse(nodeStreamToSafeWebStream(stream), {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunksize),
        "Content-Type": contentType,
      },
    });
  }

  const stream = createReadStream(fullPath);
  return new NextResponse(nodeStreamToSafeWebStream(stream), {
    status: 200,
    headers: {
      "Content-Length": String(fileSize),
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    },
  });
}