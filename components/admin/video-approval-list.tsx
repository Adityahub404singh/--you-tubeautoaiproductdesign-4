"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { store, type Video as VideoType } from "@/lib/store"
import { useAuth } from "@/lib/auth-context"
import { submitAdminReview } from "@/lib/admin/review-client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  CheckCircle2,
  XCircle,
  Clock3,
  Video as VideoIcon,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
} from "lucide-react"

type FilterType = "pending" | "approved" | "rejected"

interface VideoApprovalListProps {
  filter: FilterType
}

interface UploadResult {
  success?: boolean
  queued?: boolean
  error?: string
  message?: string
  videoId?: string
  publishRecordId?: string
  youtubeUrl?: string
  url?: string
  postId?: string
  status?: string
}

export function VideoApprovalList({ filter }: VideoApprovalListProps) {
  const { user } = useAuth()
  const [videos, setVideos] = useState<VideoType[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const refreshVideos = useCallback(async () => {
    try {
      const localList = store ? store.getVideos() : []
      let dbList: VideoType[] = []
      try {
        const res = await fetch("/api/db/videos", { cache: "no-store" })
        if (res.ok) {
          const rows = await res.json()
          if (Array.isArray(rows)) {
            dbList = rows.map((row: Record<string, unknown>) => ({
              id: String(row.id || ""),
              channelId: String(row.channelId || ""),
              userId: String(row.userId || ""),
              title: String(row.title || "Untitled Video"),
              status: String(row.status || "pending_review") as VideoType["status"],
              riskLevel: (String(row.riskLevel || "low") as VideoType["riskLevel"]),
              scheduledDate: String(row.scheduledDate || row.createdAt || new Date().toISOString()),
              views: Number(row.views || 0),
              likes: Number(row.likes || 0),
              comments: Number(row.comments || 0),
              retentionRate: Number(row.retentionRate || 0),
              thumbnail: String(row.thumbnail || ""),
              thumbnailUrl: String(row.thumbnailUrl || row.thumbnail || ""),
              videoUrl: String(row.videoFileUrl || ""),
              cloudUrl: String(row.videoFileUrl || ""),
              topic: String(row.topic || ""),
              subCategory: String(row.subCategory || "general"),
              description: String(row.description || ""),
              tags: (() => {
                try {
                  const parsed = JSON.parse(String(row.tags || "[]"))
                  return Array.isArray(parsed) ? parsed.map(String) : []
                } catch {
                  return []
                }
              })(),
              aiScore: Number(row.aiScore || 80),
              adminApproved: Boolean(row.adminApproved),
              userApproved: Boolean(row.userApproved),
              cost: Number(row.cost || 0),
              isFree: Boolean(row.isFree),
              audioUrl: String(row.audioUrl || ""),
              script: String(row.script || ""),
              hook: String(row.hook || ""),
              videoType: (String(row.videoType || "shorts") as VideoType["videoType"]),
              youtubeUrl: typeof row.youtubeUrl === "string" ? row.youtubeUrl : undefined,
              youtubeVideoId: typeof row.youtubeVideoId === "string" ? row.youtubeVideoId : undefined,
              uploadError: typeof row.uploadError === "string" ? row.uploadError : undefined,
              createdAt: String(row.createdAt || new Date().toISOString()),
            }))
          }
        }
      } catch {
        // Keep local store videos if DB fetch fails
      }

      const seen = new Set<string>()
      const merged: VideoType[] = []
      for (const item of [...dbList, ...localList]) {
        const key = (item.videoUrl || item.cloudUrl || item.id).trim()
        if (!key || seen.has(key)) continue
        seen.add(key)
        merged.push(item)
      }
      setVideos(merged)
    } catch (e) {
      console.error("Could not load videos:", e)
      setError("Videos load nahi ho paaye.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshVideos()

    const onStorage = () => refreshVideos()
    window.addEventListener("storage", onStorage)

    return () => window.removeEventListener("storage", onStorage)
  }, [refreshVideos])

  const filteredVideos = useMemo(() => {
    return videos
      .filter((video) => {
        if (filter === "pending") {
          return (
            video.status === "pending-approval" ||
            (!video.adminApproved &&
              video.status !== "rejected" &&
              video.status !== "live" &&
              video.status !== "failed")
          )
        }

        if (filter === "approved") {
          return video.adminApproved === true && video.status !== "rejected"
        }

        return video.status === "rejected"
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime(),
      )
  }, [videos, filter])

  const handleApprove = async (video: VideoType, platform: "youtube" | "instagram") => {
    if (!store || !user?.id) {
      setError("Admin session ya local video store available nahi hai.")
      return
    }
    const instagramSourceUrl = video.cloudUrl || video.videoUrl
    if (!video.videoUrl && !video.cloudUrl) {
      setError(`"${video.title}" ki video file missing hai. Pehle video generate karke save karo.`)
      return
    }
    if (platform === "youtube" && video.youtubeUrl) {
      setMessage("Yeh video pehle se YouTube par publish ho chuka hai.")
      return
    }
    if (platform === "instagram" && video.instagramUrl) {
      setMessage("Yeh video pehle se Instagram par publish ho chuka hai.")
      return
    }

    const platformLabel = platform === "youtube" ? "YouTube par PUBLIC" : "Instagram Reels par";
    const confirmed = window.confirm(
      `"${video.title}" ko admin approval ke baad ${platformLabel} publish karna hai? Upload sirf is confirmation ke baad start hoga.`,
    )
    if (!confirmed) return

    setBusyId(video.id)
    setError("")
    setMessage(`${platform === "youtube" ? "YouTube" : "Instagram"} par upload ho raha hai. Is window ko band mat karo.`)

    try {
      // Save the local admin approval only after the explicit confirmation.
      store.adminApproveVideo(video.id, user.id)
      await submitAdminReview({ targetId: video.id, decision: "approved", affectedSection: "Video", reason: `Approved for ${platform} publish` }).catch(() => null)
      refreshVideos()

      const endpoint = platform === "youtube" ? "/api/youtube/upload" : "/api/instagram/upload"
      const payload: Record<string, unknown> = platform === "youtube"
        ? {
            videoUrl: video.videoUrl,
            title: video.title,
            description: video.description || "",
            tags: video.tags || [],
            categoryId: "22",
            privacyStatus: "public",
            language: "hi",
            adminApprovalConfirmed: true,
          }
        : {
            videoUrl: instagramSourceUrl,
            title: video.title,
            caption: video.description || video.title,
            hashtags: video.hashtags || [],
            category: video.subCategory || "general",
            videoId: video.id,
            adminApprovalConfirmed: true,
          }

      if (platform === "instagram") {
        const prepareResponse = await fetch("/api/instagram/prepare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoUrl: instagramSourceUrl, title: video.title, videoId: video.id,
            category: video.subCategory || "general", subcategory: video.subCategory || "",
          }),
        })
        const prepared = await prepareResponse.json().catch(() => ({}))
        if (!prepareResponse.ok || !prepared.publishRecordId) {
          throw new Error(prepared.error || `Could not prepare approved Instagram draft (${prepareResponse.status})`)
        }
        payload.publishRecordId = prepared.publishRecordId
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = (await response.json().catch(() => ({}))) as UploadResult
      if (!response.ok || !result.success) {
        throw new Error(result.error || result.message || `Upload failed (${response.status})`)
      }

      if (platform === "youtube") {
        if (!result.videoId || !result.youtubeUrl) {
          throw new Error("YouTube ne video ID/link return nahi kiya. Publishing status verify karo.")
        }
        const isPublic = result.status?.toLowerCase() === "public"
        store.updateVideo(video.id, {
          status: isPublic ? "live" : "approved",
          youtubeUrl: result.youtubeUrl,
          youtubeVideoId: result.videoId,
          youtubeStatus: result.status || "unknown",
          adminApproved: true,
          uploadError: undefined,
        })
        setMessage(isPublic
          ? `YouTube par public publish ho gaya: ${result.youtubeUrl}`
          : `YouTube upload complete, lekin visibility "${result.status || "unknown"}" hai. Live mark nahi kiya.`)
      } else {
        if (!result.postId || !result.url) {
          throw new Error("Instagram ne media ID/link return nahi kiya. Publishing status verify karo.")
        }
        store.updateVideo(video.id, {
          status: "approved",
          instagramUrl: result.url,
          instagramMediaId: result.postId,
          instagramStatus: "published",
          adminApproved: true,
          uploadError: undefined,
        })
        setMessage(`Instagram Reel publish ho gayi: ${result.url}`)
      }
      refreshVideos()
    } catch (e) {
      console.error(`${platform} approval/upload failed:`, e)
      const details = e instanceof Error ? e.message : "Unknown error"
      store.updateVideo(video.id, { adminApproved: true, uploadError: `${platform}: ${details}` })
      setError(`Admin approval save ho gaya, lekin ${platform} publishing confirm nahi hui: ${details}`)
      refreshVideos()
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = (video: VideoType) => {
    if (!store) {
      setError("Video store available nahi hai.")
      return
    }

    const confirmed = window.confirm(`"${video.title}" ko reject karna hai?`)
    if (!confirmed) return

    setBusyId(video.id)
    setError("")
    setMessage("")

    try {
      store.adminRejectVideo(video.id)
      refreshVideos()
      setMessage("Video reject kar diya gaya.")
    } catch (e) {
      console.error("Rejection failed:", e)
      setError("Video reject nahi ho paaya.")
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        Videos load ho rahe hain...
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {filteredVideos.length} video(s)
        </p>

        <Button variant="outline" onClick={refreshVideos}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {message && (
        <div
          role="status"
          className="break-words rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="break-words rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"
        >
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      )}

      {filteredVideos.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <VideoIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />

          <h2 className="font-semibold">
            {filter === "pending"
              ? "No videos pending approval"
              : filter === "approved"
                ? "No approved videos"
                : "No rejected videos"}
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Videos generate hone ke baad yahan refresh karke dekho.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredVideos.map((video) => {
            const thumbnail = video.thumbnailUrl || video.thumbnail || ""
            const videoUrl = video.videoUrl || ""

            const status =
              video.status === "live"
                ? "YouTube Live"
                : video.status === "rejected"
                  ? "Rejected"
                  : video.instagramStatus === "published" && !video.youtubeUrl
                    ? "Instagram Published"
                    : video.adminApproved
                      ? "Approved"
                      : "Pending approval"

            return (
              <article
                key={video.id}
                className="overflow-hidden rounded-xl border bg-card"
              >
                <div className="grid grid-cols-1 gap-5 p-4 md:grid-cols-[300px_minmax(0,1fr)]">
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-lg border bg-black">
                      {thumbnail ? (
                        <a
                          href={thumbnail}
                          target="_blank"
                          rel="noreferrer"
                          title="Open full thumbnail"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbnail}
                            alt={`Thumbnail: ${video.title}`}
                            className="aspect-video w-full object-cover"
                            onError={(event) => {
                              event.currentTarget.style.display = "none"
                            }}
                          />
                        </a>
                      ) : (
                        <div className="flex aspect-video items-center justify-center text-sm text-white">
                          Thumbnail unavailable
                        </div>
                      )}
                    </div>

                    {videoUrl ? (
                      <video
                        key={videoUrl}
                        src={videoUrl}
                        controls
                        preload="metadata"
                        className="aspect-video w-full rounded-lg border bg-black"
                      >
                        Your browser does not support video playback.
                      </video>
                    ) : (
                      <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground">
                        <div>
                          <VideoIcon className="mx-auto mb-2 h-7 w-7" />
                          Actual video file missing
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words text-xl font-bold">
                          {video.title || "Untitled video"}
                        </h2>

                        <p className="mt-1 break-all text-xs text-muted-foreground">
                          ID: {video.id}
                        </p>
                      </div>

                      <Badge
                        variant="outline"
                        className={
                          video.status === "rejected"
                            ? "border-red-500/40 text-red-600"
                            : video.status === "live"
                              ? "border-emerald-500/40 text-emerald-600"
                              : video.adminApproved
                                ? "border-blue-500/40 text-blue-600"
                                : "border-amber-500/40 text-amber-600"
                        }
                      >
                        {status === "YouTube Live" ? (
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                        ) : status === "Rejected" ? (
                          <XCircle className="mr-1 h-3 w-3" />
                        ) : (
                          <Clock3 className="mr-1 h-3 w-3" />
                        )}
                        {status}
                      </Badge>
                    </div>
                    {(video.youtubeStatus || video.instagramStatus) && (
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        {video.youtubeStatus ? <span>YouTube: {video.youtubeStatus}</span> : null}
                        {video.instagramStatus ? <span>Instagram: {video.instagramStatus}</span> : null}
                      </div>
                    )}

                    <div>
                      <h3 className="mb-1 text-sm font-semibold">
                        Description
                      </h3>
                      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {video.description || "No description provided."}
                      </p>
                    </div>

                    <div>
                      <h3 className="mb-1 text-sm font-semibold">Tags</h3>
                      <div className="flex flex-wrap gap-2">
                        {video.tags?.length ? (
                          video.tags.map((tag, index) => (
                            <Badge
                              key={`${tag}-${index}`}
                              variant="secondary"
                            >
                              {tag}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            No tags
                          </span>
                        )}
                      </div>
                    </div>

                    {video.hashtags?.length ? (
                      <div>
                        <h3 className="mb-1 text-sm font-semibold">Hashtags</h3>
                        <p className="text-sm text-muted-foreground">{video.hashtags.join(" ")}</p>
                      </div>
                    ) : null}

                    {video.instagramUrl && (
                      <a href={video.instagramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 break-all text-sm text-pink-600 underline">
                        View on Instagram <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}

                    {video.script && (
                      <details className="rounded-lg border p-3">
                        <summary className="cursor-pointer text-sm font-semibold">
                          View script
                        </summary>
                        <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                          {video.script}
                        </p>
                      </details>
                    )}

                    <div className="text-xs text-muted-foreground">
                      Created:{" "}
                      {video.createdAt
                        ? new Date(video.createdAt).toLocaleString()
                        : "Unknown"}
                    </div>

                    {video.youtubeUrl && (
                      <a
                        href={video.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 break-all text-sm text-blue-600 underline"
                      >
                        View on YouTube
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}

                    {filter === "pending" && (
                      <div className="flex flex-wrap gap-3 border-t pt-4">
                        <Button
                          onClick={() => handleApprove(video, "youtube")}
                          disabled={busyId === video.id || Boolean(video.youtubeUrl)}
                          className="bg-red-600 text-white hover:bg-red-700"
                        >
                          {busyId === video.id ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                          {video.youtubeUrl ? "YouTube Published" : "Approve & Publish YouTube"}
                        </Button>
                        <Button
                          onClick={() => handleApprove(video, "instagram")}
                          disabled={busyId === video.id || Boolean(video.instagramUrl)}
                          className="bg-pink-600 text-white hover:bg-pink-700"
                        >
                          {busyId === video.id ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                          {video.instagramUrl ? "Instagram Published" : "Approve & Publish Instagram"}
                        </Button>

                        <Button
                          variant="destructive"
                          onClick={() => handleReject(video)}
                          disabled={busyId === video.id}
                        >
                          <XCircle className="mr-2 h-4 w-4" />
                          Reject Video
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

