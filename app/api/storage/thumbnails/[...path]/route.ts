
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: fileParts } = await params;

    if (
      !Array.isArray(fileParts) ||
      fileParts.length !== 1 ||
      !/^thumb_[a-zA-Z0-9_-]+\.jpg$/.test(fileParts[0])
    ) {
      return NextResponse.json(
        { error: "Invalid thumbnail path" },
        { status: 400 }
      );
    }

    const thumbnailDir = path.resolve(
      process.cwd(),
      "storage",
      "thumbnails"
    );

    const fullPath = path.resolve(thumbnailDir, fileParts[0]);

    if (path.dirname(fullPath) !== thumbnailDir) {
      return NextResponse.json(
        { error: "Invalid path" },
        { status: 400 }
      );
    }

    if (!existsSync(fullPath)) {
      return NextResponse.json(
        { error: "Thumbnail not found" },
        { status: 404 }
      );
    }

    const file = await readFile(fullPath);

    return new NextResponse(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Thumbnail serving error:", error);

    return NextResponse.json(
      { error: "Could not load thumbnail" },
      { status: 500 }
    );
  }
}
