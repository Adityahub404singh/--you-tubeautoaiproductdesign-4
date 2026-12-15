import { createWriteStream } from "node:fs";
import { open, rm, stat } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  LIBRARY,
  MAX_VIDEO_BYTES,
  markFailed,
  markReady,
  readRecord,
  safeOwner,
  safeUuid,
  workerKeyOk,
} from "@/lib/hypit-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// The home worker streams the finished MP4 here (body = raw video bytes).
export async function POST(request: NextRequest) {
  if (!workerKeyOk(request.headers.get("x-worker-key"))) {
    return NextResponse.json({ error: "Invalid worker key." }, { status: 401 });
  }
  const owner = safeOwner(request.nextUrl.searchParams.get("owner"));
  const id = safeUuid(request.nextUrl.searchParams.get("id"));
  if (!owner || !id) return NextResponse.json({ error: "Bad job reference." }, { status: 400 });

  const record = await readRecord(owner, id);
  if (!record || record.status !== "downloading") {
    return NextResponse.json({ error: "This job is not waiting for a video." }, { status: 409 });
  }
  if (!request.body) return NextResponse.json({ error: "Empty body." }, { status: 400 });

  const videoPath = path.join(LIBRARY, owner, id, "reference.mp4");
  let received = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      received += chunk.length;
      if (received > MAX_VIDEO_BYTES) cb(new Error("TOO_LARGE"));
      else cb(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(request.body as never), limiter, createWriteStream(videoPath, { flags: "w" }));
    const st = await stat(videoPath);
    if (st.size < 10240) throw new Error("TOO_SMALL");

    const handle = await open(videoPath, "r");
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0);
    await handle.close();
    if (head.subarray(4, 8).toString("ascii") !== "ftyp") throw new Error("NOT_MP4");

    const done = await markReady(owner, id, videoPath);
    return NextResponse.json({ ok: true, reference: done });
  } catch (error) {
    await rm(videoPath, { force: true }).catch(() => undefined);
    const msg = error instanceof Error ? error.message : "upload failed";
    await markFailed(owner, id, msg === "TOO_LARGE" ? "larger than limit" : "upload failed");
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}