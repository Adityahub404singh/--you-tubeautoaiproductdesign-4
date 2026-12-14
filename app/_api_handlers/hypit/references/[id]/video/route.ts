import { NextResponse } from "next/server";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
const ROOT = process.env.VERCEL ? "/tmp" : process.cwd();

/** Streams the stored reference with HTTP Range support, so large files can be previewed and seeked. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await context.params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid reference id." }, { status: 400 });

  const folder = path.join(ROOT, "hypit-references", userId.replace(/[^a-zA-Z0-9_-]/g, "_"), id);
  try {
    const record = JSON.parse(await readFile(path.join(folder, "reference.json"), "utf8"));
    const file = path.resolve(ROOT, String(record.relativePath || ""));
    if (!file.startsWith(path.resolve(folder) + path.sep)) return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
    const size = (await stat(file)).size;
    const baseHeaders = {
      "content-type": record.mimeType || "application/octet-stream",
      "content-disposition": "inline",
      "cache-control": "private, max-age=3600",
      "accept-ranges": "bytes",
    };

    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      let start = match && match[1] !== "" ? Number(match[1]) : NaN;
      let end = match && match[2] !== "" ? Number(match[2]) : NaN;
      if (!match || (Number.isNaN(start) && Number.isNaN(end))) return new NextResponse(null, { status: 416, headers: { ...baseHeaders, "content-range": `bytes */${size}` } });
      if (Number.isNaN(start)) { start = Math.max(0, size - end); end = size - 1; } // suffix range: last N bytes
      else if (Number.isNaN(end) || end >= size) end = size - 1;
      if (start > end || start >= size) return new NextResponse(null, { status: 416, headers: { ...baseHeaders, "content-range": `bytes */${size}` } });
      const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
      return new NextResponse(stream, { status: 206, headers: { ...baseHeaders, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}` } });
    }

    const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
    return new NextResponse(stream, { headers: { ...baseHeaders, "content-length": String(size) } });
  } catch {
    return NextResponse.json({ error: "Reference video not found." }, { status: 404 });
  }
}
