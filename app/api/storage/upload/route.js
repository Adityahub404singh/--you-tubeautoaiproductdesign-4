// app/api/storage/upload/route.js
// v4.0 - Simple reliable upload, no stream

import { NextResponse } from "next/server"
import { existsSync, statSync, readFileSync } from "fs"
import { createHash } from "crypto"
import path from "path"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

const CLOUD = process.env.CLOUDINARY_CLOUD_NAME
const KEY   = process.env.CLOUDINARY_API_KEY
const SEC   = process.env.CLOUDINARY_API_SECRET

function sign(params) {
  const str = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join("&") + SEC
  return createHash("sha256").update(str).digest("hex")
}

async function uploadChunk(url, form, headers, timeout = 600000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, { method: "POST", headers, body: form, signal: ctrl.signal })
    clearTimeout(timer)
    return res
  } catch(e) {
    clearTimeout(timer)
    throw e
  }
}

export async function POST(req) {
  try {
    if (!(await getServerSession(authOptions))) return NextResponse.json({ error: "Please log in first." }, { status: 401 })
    if (Number(req.headers.get("content-length") || 0) > 4 * 1024) return NextResponse.json({ error: "Upload metadata request is too large." }, { status: 413 })
    const { videoId, videoUrl, deleteAfter = false } = await req.json()
    if (!videoId || !videoUrl) return NextResponse.json({ error: "videoId and videoUrl required" }, { status: 400 })
    if (deleteAfter) return NextResponse.json({ error: "Automatic deletion is disabled." }, { status: 400 })
    if (typeof videoId !== "string" || typeof videoUrl !== "string") return NextResponse.json({ error: "Invalid videoId or videoUrl." }, { status: 400 })
    if (!CLOUD || !KEY || !SEC) return NextResponse.json({ error: "Cloudinary credentials are not configured." }, { status: 503 })

    const fileName = path.basename(videoUrl.split("?")[0])
    if (!/^video_[a-zA-Z0-9_-]+\.mp4$/.test(fileName)) return NextResponse.json({ error: "Invalid generated video file." }, { status: 400 })
    const videoDir = path.resolve(process.cwd(), "storage", "videos")
    const filePath = path.resolve(videoDir, fileName)
    if (!filePath.startsWith(videoDir + path.sep) || !existsSync(filePath)) return NextResponse.json({ error: "Video file not found." }, { status: 404 })
    const info = statSync(filePath)
    if (!info.isFile() || info.size <= 0 || info.size > 100 * 1024 * 1024) return NextResponse.json({ error: "Video is invalid or exceeds the 100 MB upload limit." }, { status: 413 })

    const fileBuffer = readFileSync(filePath)
    const fileSize   = fileBuffer.length
    console.log(`Storage upload: ${path.basename(filePath)} (${(fileSize/1024/1024).toFixed(1)}MB)`)

    const CHUNK_SIZE = 10 * 1024 * 1024 // 10MB per chunk
    const publicId   = `youtubeauto/${videoId.replace(/[^a-zA-Z0-9_-]/g,"_")}`
    const ts         = Math.floor(Date.now()/1000)
    const params     = { public_id: publicId, overwrite: "true", timestamp: String(ts) }
    const sig        = sign(params)
    const apiUrl     = `https://api.cloudinary.com/v1_1/${CLOUD}/video/upload`
    const uploadId   = `up_${Date.now()}`

    let result = null

    if (fileSize <= CHUNK_SIZE) {
      // Small file: direct upload
      console.log(`📤 Cloudinary direct: ${(fileSize/1024/1024).toFixed(1)}MB`)
      const form = new FormData()
      form.append("file",      new Blob([fileBuffer], { type: "video/mp4" }), "video.mp4")
      form.append("public_id", publicId)
      form.append("overwrite", "true")
      form.append("timestamp", String(ts))
      form.append("api_key",   KEY)
      form.append("signature", sig)
      const res  = await uploadChunk(apiUrl, form, {}, 600000)
      const data = await res.json()
      if (data.error) throw new Error("Cloudinary: " + data.error.message)
      result = data
    } else {
      // Large file: chunked
      const totalChunks = Math.ceil(fileSize / CHUNK_SIZE)
      console.log(`📤 Cloudinary chunked: ${(fileSize/1024/1024).toFixed(1)}MB in ${totalChunks} chunks`)
      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE
        const end   = Math.min(start + CHUNK_SIZE, fileSize)
        const chunk = fileBuffer.slice(start, end)
        const form  = new FormData()
        form.append("file",      new Blob([chunk], { type: "video/mp4" }), "chunk.mp4")
        form.append("public_id", publicId)
        form.append("overwrite", "true")
        form.append("timestamp", String(ts))
        form.append("api_key",   KEY)
        form.append("signature", sig)
        const headers = {
          "X-Unique-Upload-Id": uploadId,
          "Content-Range":      `bytes ${start}-${end-1}/${fileSize}`,
        }
        const res  = await uploadChunk(apiUrl, form, headers, 600000)
        const data = await res.json()
        console.log(`  Chunk ${i+1}/${totalChunks}: ${res.status} | ${((end/fileSize)*100).toFixed(0)}%`)
        if (data.secure_url) { result = data; break }
        if (data.error && !data.public_id) throw new Error("Chunk failed: " + data.error.message)
      }
    }

    if (!result?.secure_url) throw new Error("No URL returned from Cloudinary")
    console.log(`✅ Cloudinary done: ${result.secure_url}`)

    if (deleteAfter) {
      try { const { unlink } = await import("fs/promises"); await unlink(filePath); console.log("🗑️ Local deleted") } catch {}
    }

    return NextResponse.json({ success: true, cloudUrl: result.secure_url, publicId: result.public_id, duration: result.duration, bytes: result.bytes })
  } catch(err) {
    console.error("Storage upload error:", err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
