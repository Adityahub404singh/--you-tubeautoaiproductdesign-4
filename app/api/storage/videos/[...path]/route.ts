import { NextRequest, NextResponse } from "next/server";
import { createReadStream, existsSync, statSync } from "fs";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function makeSafeVideoStream(
  fullPath: string,
  opts?: { start: number; end: number }
): ReadableStream<Uint8Array> {
  const nodeStream = opts
    ? createReadStream(fullPath, { start: opts.start, end: opts.end })
    : createReadStream(fullPath);

  let closed = false;
  const finish = (controller: ReadableStreamDefaultController<Uint8Array>, err?: unknown) => {
    if (closed) return;
    closed = true;
    try {
      if (err) {
        controller.error(err);
      } else {
        controller.close();
      }
    } catch {
      // Controller already closed by consumer/abort
    }
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | string) => {
        if (closed) return;
        try {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          controller.enqueue(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
        } catch {
          closed = true;
          nodeStream.destroy();
        }
      });

      nodeStream.on("end", () => {
        finish(controller);
      });

      nodeStream.on("error", (err: NodeJS.ErrnoException) => {
        if (err?.code === "ERR_STREAM_PREMATURE_CLOSE" || err?.code === "ECONNRESET") {
          finish(controller);
          return;
        }
        finish(controller, err);
      });
    },
    cancel() {
      closed = true;
      nodeStream.destroy();
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    if (!(await getServerSession(authOptions))) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }
    const { path: segments } = await params;

    if (
      !Array.isArray(segments) ||
      segments.length === 0 ||
      segments.some(
        (segment) =>
          !segment ||
          segment === "." ||
          segment === ".." ||
          segment.includes("/") ||
          segment.includes("\\")
      )
    ) {
      return NextResponse.json(
        { error: "Invalid video path" },
        { status: 400 }
      );
    }

    const storageDirectory = path.resolve(
      process.cwd(),
      "storage",
      "videos"
    );

    const fullPath = path.resolve(storageDirectory, ...segments);

    if (!fullPath.startsWith(storageDirectory + path.sep)) {
      return NextResponse.json(
        { error: "Invalid video path" },
        { status: 400 }
      );
    }

    if (!existsSync(fullPath)) {
      return NextResponse.json(
        { error: "Video file not found" },
        { status: 404 }
      );
    }

    const stats = statSync(fullPath);

    if (!stats.isFile() || stats.size <= 0) {
      return NextResponse.json(
        { error: "Video file is empty or invalid" },
        { status: 404 }
      );
    }

    const fileSize = stats.size;
    const range = request.headers.get("range");

    const headers = {
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    };

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);

      if (!match || (!match[1] && !match[2])) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            ...headers,
            "Content-Range": `bytes */${fileSize}`,
          },
        });
      }

      let start: number;
      let end: number;

      if (!match[1]) {
        const suffixLength = Number(match[2]);

        if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
          return new NextResponse(null, {
            status: 416,
            headers: {
              ...headers,
              "Content-Range": `bytes */${fileSize}`,
            },
          });
        }

        start = Math.max(0, fileSize - suffixLength);
        end = fileSize - 1;
      } else {
        start = Number(match[1]);
        end = match[2] ? Number(match[2]) : fileSize - 1;
      }

      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start >= fileSize ||
        end < start
      ) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            ...headers,
            "Content-Range": `bytes */${fileSize}`,
          },
        });
      }

      end = Math.min(end, fileSize - 1);

      return new NextResponse(
        makeSafeVideoStream(fullPath, { start, end }),
        {
          status: 206,
          headers: {
            ...headers,
            "Content-Length": String(end - start + 1),
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          },
        }
      );
    }

    return new NextResponse(
      makeSafeVideoStream(fullPath),
      {
        status: 200,
        headers: {
          ...headers,
          "Content-Length": String(fileSize),
        },
      }
    );
  } catch (error) {
    console.error("Video storage route error:", error);

    return NextResponse.json(
      { error: "Unable to read video file" },
      { status: 500 }
    );
  }
}