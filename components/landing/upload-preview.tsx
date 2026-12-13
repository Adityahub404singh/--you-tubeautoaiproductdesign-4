"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowRight, FileVideo, UploadCloud, X, Youtube, Instagram, ShieldCheck } from "lucide-react"
import { Shell } from "./shell"

const MAX_MB = 500

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function formatDuration(s: number) {
  const m = Math.floor(s / 60)
  const sec = Math.round(s % 60)
  return `${m}:${sec.toString().padStart(2, "0")}`
}

export function UploadPreview() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [meta, setMeta] = useState<{ w: number; h: number; d: number } | null>(null)

  // Free the temporary preview URL when it changes or the page closes.
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])

  const choose = useCallback((f: File | undefined | null) => {
    if (!f) return
    setError(null)
    setMeta(null)
    if (!f.type.startsWith("video/")) {
      setError("This is not a video file. Choose an MP4, MOV or WebM file.")
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`This file is ${formatSize(f.size)}. Choose a video under ${MAX_MB} MB.`)
      return
    }
    setFile(f)
    setUrl(URL.createObjectURL(f))
  }, [])

  const clear = () => {
    setFile(null)
    setUrl(null)
    setMeta(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  const orientation = meta ? (meta.h > meta.w ? "vertical" : meta.h === meta.w ? "square" : "landscape") : null
  const suggestion =
    orientation === "vertical"
      ? "Vertical video. Ready for Instagram Reels and YouTube Shorts."
      : orientation === "landscape"
        ? "Landscape video. Good for YouTube. We can also make a vertical version for Reels."
        : orientation === "square"
          ? "Square video. We can make 16:9 and 9:16 versions."
          : null

  return (
    <section id="your-video" className="scroll-mt-20 border-y border-border bg-secondary/20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto max-w-4xl rounded-2xl border border-border bg-card p-5 md:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-medium text-accent">Bring your own content</p>
              <h2 className="mb-2 text-balance text-2xl font-bold md:text-4xl">Got a video? Start with it</h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
                Have a sample, a raw clip or an existing video? Preview it here, then continue in your workspace to add
                the footage and build the project.
              </p>
            </div>
            <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-full border border-border sm:grid">
              <UploadCloud className="h-5 w-5" />
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/*"
            className="sr-only"
            onChange={(e) => choose(e.target.files?.[0])}
            aria-label="Choose a video file"
          />

          {!file || !url ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  inputRef.current?.click()
                }
              }}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                choose(e.dataTransfer.files?.[0])
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-14 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                dragging ? "border-accent bg-accent/10" : "border-border hover:border-muted-foreground"
              }`}
            >
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary">
                <FileVideo className="h-6 w-6" />
              </span>
              <p className="font-medium">Choose a video to preview</p>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">Click to browse or drag and drop. MP4, MOV or WebM, up to {MAX_MB} MB.</p>
              <span className="rounded-full border border-border px-4 py-1.5 text-sm font-medium">Select video</span>
            </div>
          ) : (
            <div className="rounded-xl border border-border p-4">
              <video
                src={url}
                controls
                playsInline
                className="mx-auto max-h-96 w-full rounded-lg bg-black"
                onLoadedMetadata={(e) =>
                  setMeta({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight, d: e.currentTarget.duration })
                }
              />
              <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{file.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatSize(file.size)}
                    {meta && ` · ${meta.w}×${meta.h} · ${formatDuration(meta.d)}`}
                  </p>
                  {suggestion && <p className="mt-2 text-sm">{suggestion}</p>}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="bg-transparent" onClick={() => inputRef.current?.click()}>
                    Change video
                  </Button>
                  <Button variant="ghost" size="sm" onClick={clear} aria-label="Remove video">
                    <X className="mr-1 h-4 w-4" />
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-500">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="flex max-w-lg items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              This is a preview on your device only. Your file is not uploaded until you add it inside your signed-in
              workspace.
            </p>
            <div className="la-actions">
              <Link href="/signup?source=sample-video" className="la-btn la-btn-primary">
                Sign up and use this video
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="la-btn la-btn-outline">
                Log in
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-4 grid max-w-4xl gap-4 md:grid-cols-2">
          <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary">
              <Youtube className="h-5 w-5 text-red-500" />
            </span>
            <div>
              <p className="font-medium">YouTube workflow</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Create, prepare and schedule long videos and Shorts for your channel.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary">
              <Instagram className="h-5 w-5 text-pink-500" />
            </span>
            <div>
              <p className="font-medium">Instagram workflow</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Prepare vertical videos and publish to your connected Instagram account.
              </p>
            </div>
          </div>
        </div>
      </Shell>
    </section>
  )
}
