import { NextResponse } from "next/server"
import { readFile, stat } from "fs/promises"
import path from "path"

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const { path: filePath } = await params
    if (!Array.isArray(filePath) || filePath.length !== 1 || !/^audio_[a-zA-Z0-9_-]+\.mp3$/.test(filePath[0])) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    const audioDir = path.resolve(process.cwd(), "storage", "audio")
    const fullPath = path.resolve(audioDir, filePath[0])
    if (path.dirname(fullPath) !== audioDir) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const info = await stat(fullPath).catch(() => null)
    if (!info?.isFile() || info.size <= 0 || info.size > 50 * 1024 * 1024) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const file = await readFile(fullPath)
    return new NextResponse(file, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } })
  } catch { return NextResponse.json({ error: "Unable to read audio." }, { status: 500 }) }
}
