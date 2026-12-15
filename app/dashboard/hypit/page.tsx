"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LOCAL_HELPER_ZIP_PATH,
  fetchYoutubeAsMp4FromLocal,
  isLocalHelperRunning,
} from "@/lib/local-youtube-helper";
import {
  Brain,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  Film,
  Flame,
  HelpCircle,
  Layers,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Save,
  Scissors,
  Send,
  Sliders,
  Sparkles,
  Subtitles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";

type Reference = {
  id: string;
  title: string;
  originalName: string;
  relativePath: string;
  size: number;
  createdAt: string;
};

type ScheduleItem = {
  publishId: string;
  projectId: string;
  title: string;
  platform: string;
  state: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  videoUrl: string;
  hashtags: string;
  caption: string;
  storySummary: string;
  durationSec: number;
  viralScore: number;
  aspectRatio: string;
  startSec: number;
  endSec: number;
  brollScenes: { atSec?: number; prompt?: string }[];
  sourceReferenceId: string;
};

const bytes = (n: number) =>
  n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

function formatSecToClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function toLocalDateTimeInput(isoString: string | null) {
  const d = isoString ? new Date(isoString) : new Date(Date.now() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatPlatformName(platform: string) {
  if (platform === "youtube-shorts") return "YouTube Shorts";
  if (platform === "instagram-reels") return "Instagram Reels";
  return platform;
}

function getYouTubeEmbedUrl(u:string,s?:number,e?:number){if(!u)return null;const cl=u.split("#")[0];const m=cl.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);if(!m)return null;const st=Math.max(0,Math.floor(s||0));const en=Math.max(st+5,Math.ceil(e||st+25));return `https://www.youtube.com/embed/${m[1]}?start=${st}&end=${en}&rel=0`;} function ClipMediaPreview({videoUrl,startSec,endSec,className}:{videoUrl:string;startSec?:number;endSec?:number;className:string}){const yt=getYouTubeEmbedUrl(videoUrl,startSec,endSec);if(yt)return <iframe src={yt} title="Clip Preview" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className={className} />;return <video src={videoUrl} controls playsInline preload="metadata" className={className} />;} function downloadClipKit(item:{title:string;videoUrl:string;startSec:number;endSec:number;aspectRatio?:string}){const q=new URLSearchParams({url:item.videoUrl,start:String(Math.floor(item.startSec||0)),end:String(Math.ceil(item.endSec||25)),title:item.title||"clip",ratio:item.aspectRatio||"9:16"});const a=document.createElement("a");a.href=`/api/hypit/download?${q.toString()}`;a.download=`${(item.title||"clip").slice(0,32).replace(/[^a-zA-Z0-9_-]/g,"_")}.mp4`;document.body.appendChild(a);a.click();a.remove();} function friendlyHttpError(status: number): string {
  if (status === 401 || status === 403) return "Login ki zaroorat hai. Page refresh karke dobara login karein.";
  if (status === 413) return "Video file bahut badi hai. Chhoti file try karein.";
  if (status === 502 || status === 503 || status === 504) return "Server abhi busy hai ya restart ho raha hai. 1 minute baad dobara try karein.";
  return `Server error (${status}). Dobara try karein.`;
}

// Never crash on non-JSON replies (gateway timeouts, HTML error pages, plain text).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJsonSafe(res: Response): Promise<any> {
  const raw = await res.text().catch(() => "");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { error: friendlyHttpError(res.status) };
  }
}

// YouTube links are downloaded by the home worker in the background. Wait here until the video is ready.
async function waitUntilReferenceReady<T extends { id: string }>(ref: T, onProgress: (message: string) => void): Promise<T> {
  const first = (ref as unknown as { status?: string }).status;
  if (!first || first === "ready") return ref;
  const startedAt = Date.now();
  onProgress("Video download ho raha hai. Isme 1-3 minute lag sakte hain, page band mat karein...");
  while (Date.now() - startedAt < 12 * 60 * 1000) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const res = await fetch("/api/hypit/references", { cache: "no-store" }).catch(() => null);
    if (!res) continue;
    const data = await readJsonSafe(res);
    const list: Array<{ id?: string; status?: string; error?: string; statusNote?: string }> = Array.isArray(data.references) ? data.references : [];
    const current = list.find((item) => item.id === ref.id);
    if (!current) continue;
    if (current.status === "failed") throw new Error(current.error || "Video download nahi ho paya. MP4 file upload karein.");
    if (!current.status || current.status === "ready") return current as unknown as T;
    if (current.statusNote) onProgress(current.statusNote);
  }
  throw new Error("Download me zyada time lag raha hai. Thodi der baad dobara try karein ya MP4 file upload karein.");
}

export default function AIStoryClipStudioPage() {
  const router = useRouter();
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const [refs, setRefs] = useState<Reference[]>([]);
  const [posts, setPosts] = useState<ScheduleItem[]>([]);
  const [activeRefId, setActiveRefId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [clipping, setClipping] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [showGuide, setShowGuide] = useState<boolean>(true);

  // Upload + Video Link + Live Local Preview Timeline state
  const [sourceMode, setSourceMode] = useState<"file" | "link">("file");
  const [helperRunning, setHelperRunning] = useState<boolean | null>(null);
  const [videoLink, setVideoLink] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string>("");
  const [videoDuration, setVideoDuration] = useState<number>(60);
  const [title, setTitle] = useState("");
  const [storyGoal, setStoryGoal] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("Hinglish");

  // AI Story vs Timeline Cut Controls
  const [clipMode, setClipMode] = useState<"auto" | "manual">("auto");
  const [clipCount, setClipCount] = useState<number>(3);
  const [clipDuration, setClipDuration] = useState<number>(25);
  const [manualStartSec, setManualStartSec] = useState<number>(5);
  const [manualEndSec, setManualEndSec] = useState<number>(30);

  // Visual, Subtitles, Hook & Audio Styling
  const [framingMode, setFramingMode] = useState<string>("blur-fill");
  const [bannerStyle, setBannerStyle] = useState<string>("dark-gold");
  const [customHook, setCustomHook] = useState<string>("");
  const [customHashtags, setCustomHashtags] = useState<string>("");
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [burnSubtitles, setBurnSubtitles] = useState<boolean>(true);
  const [colorEnhance, setColorEnhance] = useState<boolean>(true);

  // Schedule Controls
  const [platform, setPlatform] = useState<string>("both");
  const [firstScheduleAt, setFirstScheduleAt] = useState<string>(() => toLocalDateTimeInput(null));
  const [gapHours, setGapHours] = useState<number>(4);

  // Full Timeline & Metadata Studio Editor Modal for any Scheduled Clip
  const [editingPost, setEditingPost] = useState<ScheduleItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editHookBanner, setEditHookBanner] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editHashtags, setEditHashtags] = useState("");
  const [editPlatform, setEditPlatform] = useState("youtube-shorts");
  const [editScheduleAt, setEditScheduleAt] = useState("");
  const [editStartSec, setEditStartSec] = useState<number>(0);
  const [editEndSec, setEditEndSec] = useState<number>(25);
  const [editFraming, setEditFraming] = useState("blur-fill");
  const [editBannerStyle, setEditBannerStyle] = useState("dark-gold");
  const [editSpeed, setEditSpeed] = useState<number>(1.0);
  const [editSubtitles, setEditSubtitles] = useState<boolean>(true);
  const [reRenderOnSave, setReRenderOnSave] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Bulk Reschedule panel
  const [showBulkReschedule, setShowBulkReschedule] = useState(false);
  const [bulkStartAt, setBulkStartAt] = useState<string>(() => toLocalDateTimeInput(null));
  const [bulkGapHours, setBulkGapHours] = useState<number>(4);

  useEffect(() => {
    if (!file) {
      setLocalPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [refsRes, postsRes] = await Promise.all([
        fetch("/api/hypit/references", { cache: "no-store" }).catch(() => null),
        fetch("/api/hypit/auto-clip", { cache: "no-store" }).catch(() => null),
      ]);
      if (refsRes && refsRes.ok) {
        const refsData = await refsRes.json().catch(() => ({}));
        const list = (refsData.references || []) as Reference[];
        setRefs(list);
        if (!activeRefId && list[0]) setActiveRefId(list[0].id);
      }
      if (postsRes && postsRes.ok) {
        const postsData = await postsRes.json().catch(() => ({}));
        setPosts((postsData.queue || []) as ScheduleItem[]);
      }
      setError("");
    } catch {
      // Keep UI usable even on transient network hiccup
    } finally {
      setLoading(false);
    }
  }, [activeRefId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (sourceMode !== "link") return;
    let active = true;
    isLocalHelperRunning().then((ok) => {
      if (active) setHelperRunning(ok);
    });
    return () => {
      active = false;
    };
  }, [sourceMode]);

  function previewTimelineSegment() {
    const vid = previewVideoRef.current;
    if (!vid) return;
    vid.currentTime = manualStartSec;
    void vid.play();
  }

  async function createClipsFromVideo(referenceId: string) {
    setClipping(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/hypit/auto-clip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referenceId,
          clipMode,
          clipCount,
          clipDuration,
          manualStart: manualStartSec,
          manualEnd: manualEndSec,
          platform,
          framingMode,
          bannerStyle,
          customHook,
          storyGoal,
          targetLanguage,
          customHashtags,
          playbackSpeed,
          colorEnhance,
          burnSubtitles,
          firstScheduleAt: new Date(firstScheduleAt).toISOString(),
          gapHours,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || friendlyHttpError(res.status));
      setSuccess(
        `Shandaar! AI ne story context aur word-by-word karaoke captions ke saath ${data.clips?.length || 1} HD Clips bana kar niche Schedule Table me laga diye hain.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clips banane me dikkat aayi.");
    } finally {
      setClipping(false);
    }
  }

  async function handleUploadAndCreate(e: React.FormEvent) {
    e.preventDefault();
    if (sourceMode === "file" && !file) {
      setError("Pehle apne device se koi video file select karein.");
      return;
    }
    if (sourceMode === "link" && !videoLink.trim()) {
      setError("Pehle YouTube ya direct MP4 video link paste karein.");
      return;
    }
    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const briefPayload = {
        goal: storyGoal || "Create story-complete vertical shorts",
        platform,
        aspectRatio: framingMode === "square" ? "1:1" : framingMode === "original" ? "16:9" : "9:16",
        targetDuration: `${clipDuration} seconds`,
      };

      let uploadRes: Response;
      if (sourceMode === "link") {
        const cleanUrl = videoLink.trim();
        const isYt = /(youtube\.com|youtu\.be)/i.test(cleanUrl);
        if (isYt) {
          const localOk = await isLocalHelperRunning();
          setHelperRunning(localOk);
          if (localOk) {
            const localMp4 = await fetchYoutubeAsMp4FromLocal(cleanUrl, (msg) =>
              setSuccess(msg)
            );
            const form = new FormData();
            form.append("video", localMp4);
            form.append("title", title.trim() || "YouTube Video");
            form.append("brief", JSON.stringify(briefPayload));
            uploadRes = await fetch("/api/hypit/references", {
              method: "POST",
              body: form,
            });
          } else {
            throw new Error(
              "YouTube link import karne ke liye pehle niche se Local Helper (.zip) download karke Start-Hypit-Helper.bat chalayein, ya 'Upload Video File' tab me direct MP4 video upload karein."
            );
          }
        } else {
          uploadRes = await fetch("/api/hypit/references", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              videoUrl: cleanUrl,
              title: title.trim(),
              brief: briefPayload,
            }),
          });
        }
      } else {
        const form = new FormData();
        form.append("video", file!);
        form.append("title", title.trim() || file!.name.replace(/\.[^.]+$/, ""));
        form.append("brief", JSON.stringify(briefPayload));
        uploadRes = await fetch("/api/hypit/references", { method: "POST", body: form });
      }

            let uploadData = await readJsonSafe(uploadRes);
      if (!uploadRes.ok) throw new Error(uploadData.error || friendlyHttpError(uploadRes.status));

      if (sourceMode === "link" && !uploadData.queued && (uploadData.reference?.metadataOnly || !uploadData.reference?.relativePath)) {
        const ytMatch = videoLink.trim().match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
        const vid = ytMatch ? ytMatch[1] : "";
        let fetchedBlob: Blob | null = null;
        if (vid) {
          const clientHosts = ["https://inv.nadeko.net", "https://invidious.nerdvpn.de", "https://invidious.f5.si"];
          for (const h of clientHosts) {
            try {
              const r = await fetch(`${h}/api/v1/videos/${vid}`);
              if (!r.ok) continue;
              const j = await r.json();
              const stream = (j?.formatStreams || []).find((f: { url?: string; container?: string }) => f?.url && String(f.container || "").includes("mp4"));
              if (stream?.url) {
                const vResp = await fetch(stream.url);
                if (vResp.ok) {
                  const b = await vResp.blob();
                  if (b.size > 10240) { fetchedBlob = b; break; }
                }
              }
            } catch {}
          }
        }
        if (fetchedBlob) {
          const form = new FormData();
          form.append("video", new File([fetchedBlob], `${uploadData.reference?.title || vid || "youtube_video"}.mp4`, { type: "video/mp4" }));
          form.append("title", title.trim() || uploadData.reference?.title || "YouTube Video");
          form.append("brief", JSON.stringify(briefPayload));
          const reUp = await fetch("/api/hypit/references", { method: "POST", body: form });
          if (reUp.ok) uploadData = await readJsonSafe(reUp);
        }
      }

      let created = uploadData.reference as Reference;
      created = await waitUntilReferenceReady(created, (message) => setSuccess(message));
      setRefs((prev) => [created, ...prev.filter((item) => item.id !== (created).id)]);
      setActiveRefId(created.id);
      setFile(null);
      setVideoLink("");
      setTitle("");
      setUploading(false);

      await createClipsFromVideo(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload/Link import fail ho gaya.");
      setUploading(false);
    }
  }

  function openClipStudioEditor(item: ScheduleItem) {
    setEditingPost(item);
    setEditTitle(item.title);
    setEditHookBanner(item.title.replace(/\s*\(Part.*\)$/i, ""));
    setEditCaption(item.caption || item.storySummary || item.title);
    setEditHashtags(item.hashtags);
    setEditPlatform(item.platform);
    setEditScheduleAt(toLocalDateTimeInput(item.scheduledAt));
    setEditStartSec(item.startSec || 0);
    setEditEndSec(item.endSec || Math.max(15, item.durationSec));
    setEditFraming(item.aspectRatio === "1:1" ? "square" : "blur-fill");
    setEditBannerStyle("dark-gold");
    setEditSpeed(1.0);
    setEditSubtitles(true);
    setReRenderOnSave(false);
  }

  async function saveClipStudioEdit() {
    if (!editingPost) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishId: editingPost.publishId,
          title: editTitle,
          hookBannerText: editHookBanner,
          caption: editCaption,
          hashtags: editHashtags,
          platform: editPlatform,
          scheduledAt: new Date(editScheduleAt).toISOString(),
          reRender: reRenderOnSave,
          startSec: editStartSec,
          endSec: editEndSec,
          framingMode: editFraming,
          bannerStyle: editBannerStyle,
          playbackSpeed: editSpeed,
          burnSubtitles: editSubtitles,
        }),
      });
      if (res.ok) {
        setEditingPost(null);
        setSuccess(
          reRenderOnSave
            ? "Clip ko naye timeline trim aur karaoke captions ke saath dobara export karke update kar diya gaya!"
            : "Post details aur schedule time update ho gaya!"
        );
        await loadAll();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickScheduleAction(
    publishId: string,
    action: "post-now" | "toggle-pause" | "duplicate-platform"
  ) {
    const res = await fetch("/api/hypit/auto-clip", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publishId, action }),
    });
    if (res.ok) {
      if (action === "post-now") setSuccess("Post ko turant Live / Posted mark kar diya gaya!");
      if (action === "toggle-pause") setSuccess("Post ka schedule status (Pause/Resume) update ho gaya!");
      if (action === "duplicate-platform") setSuccess("Is clip ki copy doosre platform par bhi schedule ho gayi!");
      await loadAll();
    }
  }

  async function applyBulkReschedule() {
    setSavingEdit(true);
    try {
      const res = await fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk-reschedule",
          firstScheduleAt: new Date(bulkStartAt).toISOString(),
          gapHours: bulkGapHours,
        }),
      });
      if (res.ok) {
        setShowBulkReschedule(false);
        setSuccess("Saare scheduled clips ka naya post time set ho gaya!");
        await loadAll();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteScheduledPost(publishId: string) {
    await fetch(`/api/hypit/auto-clip?publishId=${encodeURIComponent(publishId)}`, {
      method: "DELETE",
    });
    setPosts((prev) => prev.filter((p) => p.publishId !== publishId));
  }

  async function copyTitleAndTags(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  const filteredPosts = posts.filter((p) =>
    platformFilter === "all" ? true : p.platform === platformFilter
  );

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      {/* Top Hero Banner */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Brain className="h-3.5 w-3.5" />
            AI Story Composition &amp; Auto-Publishing Studio
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
            AI Story Clipper, Karaoke Captions &amp; Auto-Post Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Video ko editable story workflow me badlein---AI story context, word-by-word karaoke captions, B-roll scene plan aur full schedule control ke saath.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold hover:bg-muted"
          >
            <HelpCircle className="h-4 w-4 text-primary" />
            {showGuide ? "Guide Chhupayein" : "Ye Kaise Kaam Karta Hai?"}
          </button>
          <a
            href="#scheduled-table"
            className="rounded-xl bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20"
          >
            Scheduled Posts ({posts.length}) ---
          </a>
          <button
            type="button"
            onClick={() => router.push("/dashboard/my-videos")}
            className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            Meri Saari Videos ---
          </button>
        </div>
      </header>

      {/* Simple Creator Explanation Box (No Technical Jargon) */}
      {showGuide && (
        <section className="grid gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:grid-cols-3">
          <div className="rounded-xl bg-background/80 p-3.5">
            <div className="text-xs font-bold text-primary">1. Clips Bante Hi Kahan Jaate Hain?</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Har clip 1080p HD MP4 me save hokar turant niche <strong>Step 3: Scheduled Posts Table</strong> aur <strong>My Videos</strong> me aa jaata hai.
            </p>
          </div>
          <div className="rounded-xl bg-background/80 p-3.5">
            <div className="text-xs font-bold text-primary">2. Auto-Schedule Kaise Kaam Karta Hai?</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pehla clip aapke chune hue time par aur baaki clips har set gap (1h/4h/24h) par YouTube Shorts &amp; Reels par automatic post ke liye lag jaate hain.
            </p>
          </div>
          <div className="rounded-xl bg-background/80 p-3.5">
            <div className="text-xs font-bold text-primary">3. Poora Control Aapke Haath Me</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Post hone se pehle kabhi bhi <strong>Edit Studio</strong> se video trim karein, caption/time badlein, <strong>Pause</strong> karein ya <strong>Post Now</strong> se turant live karein.
            </p>
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm font-medium text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {success}
          </span>
          <a
            href="#scheduled-table"
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Schedule Table Dekhein ---
          </a>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <form onSubmit={handleUploadAndCreate} className="space-y-5 rounded-2xl border bg-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Wand2 className="h-5 w-5 text-primary" />
            Step 1: Video Upload Karein, Live Preview Set Karein &amp; AI Story Mode Chunein
          </h2>

          {/* Video Dropzone OR Live Interactive Preview Player */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/30 p-1">
            <button type="button" onClick={() => setSourceMode("file")} className={`rounded-lg py-2 text-xs font-bold transition ${sourceMode === "file" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Upload Video File</button>
            <button type="button" onClick={() => { setSourceMode("link"); setFile(null); }} className={`rounded-lg py-2 text-xs font-bold transition ${sourceMode === "link" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Paste Video Link (YouTube / URL)</button>
          </div>
          {sourceMode === "link" ? (
            <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold text-foreground">
                  YouTube Video Link Ya Direct MP4 URL Paste Karein
                </label>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    helperRunning
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {helperRunning
                    ? "Local YouTube Helper: Connected"
                    : "Local Helper Offline (PC Setup Required for YouTube)"}
                </span>
              </div>

              <input
                type="url"
                value={videoLink}
                onChange={(e) => setVideoLink(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... ya https://example.com/video.mp4"
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/80 p-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-bold text-foreground">
                    YouTube Link Direct Import (Zero Server Block)
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    1) Helper ZIP download &amp; extract karein -&gt; 2) <strong>Start-Hypit-Helper.bat</strong> chalayein -&gt; 3) Link paste karein. Phone par hain? <strong>Upload Video File</strong> tab se direct MP4 dalein.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => setHelperRunning(await isLocalHelperRunning())}
                    className="rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  >
                    Re-check
                  </button>
                  <a
                    href={LOCAL_HELPER_ZIP_PATH}
                    download
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Helper (.zip)
                  </a>
                </div>
              </div>
            </div>
          ) : !localPreviewUrl ? (
            <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-primary/30 bg-muted/20 p-6 text-center transition hover:border-primary">
              <input
                type="file"
                accept="video/*,.mp4,.mov,.webm,.mkv"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <Film className="mx-auto h-10 w-10 text-primary" />
              <div className="mt-2 text-sm font-bold">
                Video Upload Karne Ke Liye Yahan Click Karein
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                MP4, MOV, MKV supported (500 MB tak) -- Select karte hi live preview khulega
              </div>
            </label>
          ) : (
            <div className="space-y-3 rounded-2xl border bg-muted/20 p-4">
              <div className="flex items-center justify-between">
                <span className="truncate text-xs font-bold text-primary">
                  Selected: {file?.name} ({file ? bytes(file.size) : ""})
                </span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-xs font-semibold text-red-500 hover:underline"
                >
                  Change Video
                </button>
              </div>

              <video
                ref={previewVideoRef}
                src={localPreviewUrl}
                controls
                onLoadedMetadata={(e) => {
                  const d = Math.floor(e.currentTarget.duration || 60);
                  setVideoDuration(d);
                  setManualStartSec(0);
                  setManualEndSec(Math.min(d, 25));
                }}
                onTimeUpdate={(e) => {
                  if (clipMode === "manual" && e.currentTarget.currentTime >= manualEndSec) {
                    e.currentTarget.pause();
                  }
                }}
                className="aspect-video max-h-64 w-full rounded-xl bg-black object-contain"
              />

              {/* Interactive Timeline Scrubber Bar */}
              <div className="space-y-2 rounded-xl border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold">
                    Interactive Timeline Scrubber (Total: {formatSecToClock(videoDuration)})
                  </span>
                  {clipMode === "manual" && (
                    <button
                      type="button"
                      onClick={previewTimelineSegment}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground"
                    >
                      <Play className="h-3 w-3" />
                      Preview Selected Part ({formatSecToClock(manualStartSec)} - {formatSecToClock(manualEndSec)})
                    </button>
                  )}
                </div>

                {clipMode === "manual" && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-2">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span>Start Point (In)</span>
                        <span className="text-primary">{formatSecToClock(manualStartSec)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, videoDuration - 4)}
                        value={manualStartSec}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setManualStartSec(val);
                          if (manualEndSec <= val + 4) {
                            setManualEndSec(Math.min(videoDuration, val + 15));
                          }
                          if (previewVideoRef.current) previewVideoRef.current.currentTime = val;
                        }}
                        className="mt-1 w-full accent-primary"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span>End Point (Out)</span>
                        <span className="text-primary">{formatSecToClock(manualEndSec)}</span>
                      </div>
                      <input
                        type="range"
                        min={Math.min(videoDuration, manualStartSec + 4)}
                        max={videoDuration}
                        value={manualEndSec}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setManualEndSec(val);
                          if (previewVideoRef.current) previewVideoRef.current.currentTime = Math.max(0, val - 2);
                        }}
                        className="mt-1 w-full accent-primary"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode Selector: AI Story Meaning Engine vs Manual Timeline Trim */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Clipping Engine Mode Chunein
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setClipMode("auto")}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold transition ${
                  clipMode === "auto"
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-muted/40"
                }`}
              >
                <Brain className="h-4 w-4" />
                AI Story &amp; Meaning Finder (Auto-Story Arcs)
              </button>
              <button
                type="button"
                onClick={() => setClipMode("manual")}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold transition ${
                  clipMode === "manual"
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-muted/40"
                }`}
              >
                <Scissors className="h-4 w-4" />
                Timeline Manual Cut (Start - End)
              </button>
            </div>
          </div>

          {/* Mode-Specific Controls */}
          {clipMode === "auto" ? (
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr]">
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    AI Ko Batayein Kis Tarah Ki Story / Moments Chahiye
                  </label>
                  <input
                    value={storyGoal}
                    onChange={(e) => setStoryGoal(e.target.value)}
                    placeholder="Jaise: Emotional turning points, best business advice, ya funny punchlines"
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Title / Hook Language</label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  >
                    <option value="Hinglish">Hinglish (Hindi + English)</option>
                    <option value="Hindi">Pure Hindi</option>
                    <option value="English">English</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Kitne Story Clips Banane Hain?</label>
                  <select
                    value={clipCount}
                    onChange={(e) => setClipCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  >
                    <option value={1}>1 Best Story Clip</option>
                    <option value={2}>2 Story Clips</option>
                    <option value={3}>3 Story Clips</option>
                    <option value={4}>4 Story Clips</option>
                    <option value={5}>5 Story Clips</option>
                    <option value={6}>6 Story Clips</option>
                    <option value={8}>8 Story Clips</option>
                    <option value={10}>10 Story Clips</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Har Clip Ki Target Length</label>
                  <select
                    value={clipDuration}
                    onChange={(e) => setClipDuration(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  >
                    <option value={15}>15 Second (Quick Hook)</option>
                    <option value={20}>20 Second</option>
                    <option value={25}>25 Second (High Retention)</option>
                    <option value={30}>30 Second</option>
                    <option value={45}>45 Second</option>
                    <option value={60}>60 Second (Complete Mini-Story)</option><option value={120}>2 Minute (Detailed Scene)</option><option value={180}>3 Minute (Deep Story Arc)</option><option value={300}>5 Minute (Podcast / Lecture Chapter)</option><option value={600}>10 Minute (Full Chapter / Live Highlight)</option><option value={120}>2 Minute (Detailed Scene)</option><option value={180}>3 Minute (Deep Story Arc)</option><option value={300}>5 Minute (Podcast / Lecture Segment)</option><option value={600}>10 Minute (Full Chapter / Live Highlight)</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Start Time (Seconds)</label>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, videoDuration - 4)}
                  value={manualStartSec}
                  onChange={(e) => setManualStartSec(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">End Time (Seconds)</label>
                <input
                  type="number"
                  min={4}
                  max={Math.max(10, videoDuration)}
                  value={manualEndSec}
                  onChange={(e) => setManualEndSec(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm font-bold"
                />
              </div>
            </div>
          )}

          {/* Creative Editing & Visual Controls */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Video Ka Main Topic / Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Jaise: Podcast Episode 12 Highlights"
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Custom Hook Headline (Optional)</label>
              <input
                value={customHook}
                onChange={(e) => setCustomHook(e.target.value)}
                placeholder="Khali chhodein to AI khud viral hook likhega"
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Screen Frame Style</label>
              <select
                value={framingMode}
                onChange={(e) => setFramingMode(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              >
                <option value="blur-fill">9:16 Full Frame + Blur Background (No Crop)</option>
                <option value="crop-fill">9:16 Full-Screen Zoom</option>
                <option value="square">1:1 Square Post (Instagram / Facebook)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Hook Banner Style</label>
              <select
                value={bannerStyle}
                onChange={(e) => setBannerStyle(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              >
                <option value="dark-gold">Dark Cinema Bar + White/Yellow Text</option>
                <option value="yellow-viral">Bright Yellow Viral Box + Black Bold Text</option>
                <option value="none">Clean Video (Bina Top Banner Ke)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Playback Pace / Speed</label>
              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              >
                <option value={1.0}>1.0x Natural Speed</option>
                <option value={1.1}>1.1x Crisp Retention Pace</option>
                <option value={1.2}>1.2x Fast Shorts Pace</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Custom Hashtags (Optional)</label>
              <input
                value={customHashtags}
                onChange={(e) => setCustomHashtags(e.target.value)}
                placeholder="Khali chhodein to AI story ke hisab se banayega"
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Toggles for Karaoke Captions & Studio Enhancement */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-muted/20 p-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={burnSubtitles}
                onChange={(e) => setBurnSubtitles(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <Subtitles className="h-4 w-4 text-primary" />
              <span>Word-by-Word Karaoke Captions Lagayein</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-muted/20 p-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={colorEnhance}
                onChange={(e) => setColorEnhance(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <Sliders className="h-4 w-4 text-primary" />
              <span>HD Color Boost + Clear Loud Voice</span>
            </label>
          </div>

          {/* Auto-Post Schedule Box */}
          <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
              <CalendarClock className="h-4 w-4" />
              Publishing &amp; Schedule Settings
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Kahan Post Ho?</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                >
                  <option value="both">YouTube Shorts + Instagram Reels</option>
                  <option value="youtube-shorts">Sirf YouTube Shorts</option>
                  <option value="instagram-reels">Sirf Instagram Reels</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Pehla Clip Kab Post Ho?</label>
                <input
                  type="datetime-local"
                  value={firstScheduleAt}
                  onChange={(e) => setFirstScheduleAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Agla Clip Kitne Gap Par?</label>
                <select
                  value={gapHours}
                  onChange={(e) => setGapHours(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
                >
                  <option value={1}>Har 1 Ghante Baad</option>
                  <option value={2}>Har 2 Ghante Baad</option>
                  <option value={4}>Har 4 Ghante Baad</option>
                  <option value={6}>Har 6 Ghante Baad</option>
                  <option value={12}>Har 12 Ghante Baad</option>
                  <option value={24}>Har Roz (24 Ghante)</option>
                </select>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading || clipping || (sourceMode === "file" ? !file : !videoLink.trim())}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {uploading || clipping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {uploading
                  ? "Video Upload Ho Rahi Hai..."
                  : "AI Story Workflow & Karaoke Captions Render Ho Rahe Hain..."}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                AI Story Clips Banayein Aur Schedule Karein
              </>
            )}
          </button>
        </form>

        {/* Right Panel: Saved Source Videos Library */}
        <div className="space-y-4 rounded-2xl border bg-card p-6">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Layers className="h-5 w-5 text-primary" />
              Step 2: Aapki Source Videos Library ({refs.length})
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Ek hi video se alag-alag language, hook ya story angle ke multiple variations banayein.
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Videos load ho rahi hain...</p>
          ) : refs.length === 0 ? (
            <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
              Abhi koi video upload nahi hai. Left side se apni pehli video upload karein.
            </p>
          ) : (
            <div className="max-h-[680px] space-y-3 overflow-y-auto pr-1">
              {refs.map((r) => (
                <div
                  key={r.id}
                  onClick={() => setActiveRefId(r.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    activeRefId === r.id ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{r.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {r.originalName} -- {bytes(r.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={clipping}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveRefId(r.id);
                        void createClipsFromVideo(r.id);
                      }}
                      className="shrink-0 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {clipping && activeRefId === r.id ? "Creating..." : "Create Variations"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {filteredPosts.length > 0 && (<section className="space-y-4 rounded-2xl border bg-card p-6"><div><h2 className="text-lg font-bold">Bane Hue Story Clips - Live Preview &amp; Download ({filteredPosts.length})</h2><p className="text-xs text-muted-foreground">Post karne se pehle yahan har clip ko seedha play karke dekhein, Edit Studio kholein ya download karein.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filteredPosts.map((clip) => (<div key={`gal-${clip.publishId}`} className="flex flex-col justify-between rounded-xl border bg-background p-3 shadow-sm"><div className="space-y-2"><ClipMediaPreview videoUrl={clip.videoUrl} startSec={clip.startSec} endSec={clip.endSec} className="aspect-video w-full rounded-lg bg-black" /><div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground"><span>Cut: {formatSecToClock(clip.startSec)} - {formatSecToClock(clip.endSec)}</span><span>Score: {clip.viralScore}/100</span></div><p className="line-clamp-2 text-xs font-bold">{clip.title}</p></div><div className="mt-3 flex items-center gap-2"><button type="button" onClick={() => openClipStudioEditor(clip)} className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted">Edit Studio</button><button type="button" onClick={() => downloadClipKit(clip)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"><Download className="h-3.5 w-3.5" />Download</button></div></div>))}</div></section>)}
      {/* Step 3: Complete Scheduled Posts Table with Post Now, Pause/Resume, Duplicate & Edit Studio */}
      <section id="scheduled-table" className="space-y-4 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CalendarClock className="h-5 w-5 text-primary" />
              Step 3: Scheduled Posts Table - Kab Aur Kahan Post Hoga ({filteredPosts.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Har clip ka Story Workflow, B-Roll Plan, Platform aur Post Time yahan hai. Kisi bhi post ko <strong>Edit Studio</strong> se trim karein, <strong>Pause</strong> karein, ya <strong>Post Now</strong> se abhi live karein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="rounded-xl border bg-background px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Saare Platforms ({posts.length})</option>
              <option value="youtube-shorts">Sirf YouTube Shorts</option>
              <option value="instagram-reels">Sirf Instagram Reels</option>
            </select>

            {posts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBulkReschedule((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sabka Time Ek Saath Badlein
              </button>
            )}
          </div>
        </div>

        {showBulkReschedule && (
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Pehla Clip Kab Post Ho?</label>
              <input
                type="datetime-local"
                value={bulkStartAt}
                onChange={(e) => setBulkStartAt(e.target.value)}
                className="mt-1 block rounded-lg border bg-background px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Har Clip Me Kitna Gap Ho?</label>
              <select
                value={bulkGapHours}
                onChange={(e) => setBulkGapHours(Number(e.target.value))}
                className="mt-1 block rounded-lg border bg-background px-3 py-1.5 text-xs"
              >
                <option value={1}>1 Ghanta</option>
                <option value={2}>2 Ghante</option>
                <option value={4}>4 Ghante</option>
                <option value={6}>6 Ghante</option>
                <option value={12}>12 Ghante</option>
                <option value={24}>24 Ghante (Daily)</option>
              </select>
            </div>
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => void applyBulkReschedule()}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
            >
              Sab Par Apply Karein
            </button>
          </div>
        )}

        {filteredPosts.length === 0 ? (
          <div className="rounded-xl bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            Abhi is list me koi scheduled post nahi hai. Upar se video upload karein ya kisi video par <strong>Create Variations</strong> dabayein.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs font-bold uppercase text-muted-foreground">
                  <th className="p-3">Clip Preview</th>
                  <th className="p-3">Story Workflow &amp; B-Roll Plan</th>
                  <th className="p-3">Platform</th>
                  <th className="p-3">Kab Post Hoga</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Controls &amp; Edit Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredPosts.map((item) => (
                  <tr key={item.publishId} className="align-top hover:bg-muted/20">
                    <td className="p-3">
                      <div className="space-y-1.5">
                        {item.videoUrl ? (
                          <video
                            src={item.videoUrl}
                            controls
                            className="h-36 w-22 rounded-lg bg-black object-cover"
                          />
                        ) : (
                          <div className="flex h-36 w-22 items-center justify-center rounded-lg bg-muted text-xs">
                            No Video
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                          <span>{Math.round(item.durationSec)}s</span>
                          <span>--</span>
                          <span>{item.aspectRatio}</span>
                        </div>
                      </div>
                    </td>

                    <td className="max-w-md p-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                            <Flame className="h-3 w-3" />
                            Story Score: {item.viralScore}/100
                          </span>
                          <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            Cut: {formatSecToClock(item.startSec)} - {formatSecToClock(item.endSec)}
                          </span>
                        </div>
                        <p className="font-bold text-foreground">{item.title}</p>
                        {item.storySummary && (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {item.storySummary}
                          </p>
                        )}
                        {item.brollScenes && item.brollScenes.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {item.brollScenes.map((b, bi) => (
                              <span
                                key={bi}
                                className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
                              >
                                B-Roll @{b.atSec || 0}s: {b.prompt}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-xs font-medium text-primary">{item.hashtags}</p>
                      </div>
                    </td>

                    <td className="p-3">
                      <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                        {formatPlatformName(item.platform)}
                      </span>
                    </td>

                    <td className="p-3">
                      <div className="space-y-0.5 text-xs font-semibold">
                        <div>
                          {item.scheduledAt
                            ? new Date(item.scheduledAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "Ready"}
                        </div>
                        <div className="text-muted-foreground">
                          {item.scheduledAt
                            ? new Date(item.scheduledAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : ""}
                        </div>
                      </div>
                    </td>

                    <td className="p-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${
                          item.state === "published"
                            ? "bg-blue-500/15 text-blue-600 dark:text-blue-300"
                            : item.state === "paused"
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                        }`}
                      >
                        {item.state === "published"
                          ? "Posted"
                          : item.state === "paused"
                            ? "Paused"
                            : "Scheduled"}
                      </span>
                    </td>

                    <td className="p-3 text-right">
                      <div className="inline-flex max-w-[240px] flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openClipStudioEditor(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/20"
                          title="Open Clip Timeline & Caption Editor"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Studio
                        </button>

                        {item.state !== "published" && (
                          <button
                            type="button"
                            onClick={() => void handleQuickScheduleAction(item.publishId, "post-now")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                            title="Abhi Turant Post Karein"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Post Now
                          </button>
                        )}

                        {item.state !== "published" && (
                          <button
                            type="button"
                            onClick={() => void handleQuickScheduleAction(item.publishId, "toggle-pause")}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold hover:bg-muted"
                            title={item.state === "paused" ? "Resume Schedule" : "Pause Schedule"}
                          >
                            {item.state === "paused" ? (
                              <Play className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Pause className="h-3.5 w-3.5 text-amber-500" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleQuickScheduleAction(item.publishId, "duplicate-platform")}
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold hover:bg-muted"
                          title="Copy to Other Platform (Shorts / Reels)"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void copyTitleAndTags(
                              item.publishId,
                              `${item.title}\n\n${item.caption || ""}\n\n${item.hashtags}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold hover:bg-muted"
                          title="Copy Title, Caption & Hashtags"
                        >
                          {copiedId === item.publishId ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {item.videoUrl && (
                          <a
                            href={item.videoUrl}
                            download
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold hover:bg-muted"
                            title="Export / Download 1080p MP4"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => void deleteScheduledPost(item.publishId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2 py-1.5 text-xs text-red-500 hover:bg-red-500/10"
                          title="Delete Post"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Full-Featured Clip Preview, Timeline Trim & Export Editor Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-bold">
                  <Scissors className="h-5 w-5 text-primary" />
                  Clip Preview, Timeline Trim &amp; Schedule Editor
                </h3>
                <p className="text-xs text-muted-foreground">
                  Yahan video preview dekhein, timeline trim adjust karein, caption/hashtags badlein aur export ya save karein.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="rounded-lg border p-2 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 md:grid-cols-[0.85fr_1.15fr]">
              <div className="space-y-3">
                {editingPost.videoUrl && (
                  <video
                    src={editingPost.videoUrl}
                    controls
                    className="aspect-[9/16] max-h-96 w-full rounded-xl bg-black object-contain"
                  />
                )}
                {editingPost.videoUrl && (
                  <a
                    href={editingPost.videoUrl}
                    download
                    className="flex w-full items-center justify-center gap-2 rounded-xl border bg-muted/30 px-4 py-2.5 text-xs font-bold hover:bg-muted"
                  >
                    <Download className="h-4 w-4" />
                    Export / Download 1080p HD MP4
                  </a>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Post Title</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Description / Story Caption</label>
                  <textarea
                    rows={3}
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Hashtags</label>
                  <input
                    value={editHashtags}
                    onChange={(e) => setEditHashtags(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Platform</label>
                    <select
                      value={editPlatform}
                      onChange={(e) => setEditPlatform(e.target.value)}
                      className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs font-semibold"
                    >
                      <option value="youtube-shorts">YouTube Shorts</option>
                      <option value="instagram-reels">Instagram Reels</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Schedule Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      value={editScheduleAt}
                      onChange={(e) => setEditScheduleAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Optional Timeline Re-Trim & Re-Export */}
                <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                    <input
                      type="checkbox"
                      checked={reRenderOnSave}
                      onChange={(e) => setReRenderOnSave(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>Timeline Trim / Hook Banner / Karaoke Captions Badal Kar Video Dobara Export Karein</span>
                  </label>

                  {reRenderOnSave && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">New Start Time (Sec)</label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={editStartSec}
                          onChange={(e) => setEditStartSec(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">New End Time (Sec)</label>
                        <input
                          type="number"
                          min={4}
                          step="0.5"
                          value={editEndSec}
                          onChange={(e) => setEditEndSec(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">Top Hook Banner Text</label>
                        <input
                          value={editHookBanner}
                          onChange={(e) => setEditHookBanner(e.target.value)}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">Frame Style</label>
                        <select
                          value={editFraming}
                          onChange={(e) => setEditFraming(e.target.value)}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        >
                          <option value="blur-fill">9:16 Blur Background</option>
                          <option value="crop-fill">9:16 Full-Screen Zoom</option>
                          <option value="square">1:1 Square</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">Banner Theme</label>
                        <select
                          value={editBannerStyle}
                          onChange={(e) => setEditBannerStyle(e.target.value)}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        >
                          <option value="dark-gold">Dark Cinema + Gold</option>
                          <option value="yellow-viral">Bright Yellow Box</option>
                          <option value="none">No Banner</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground">Speed</label>
                        <select
                          value={editSpeed}
                          onChange={(e) => setEditSpeed(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                        >
                          <option value={1.0}>1.0x Normal</option>
                          <option value={1.1}>1.1x Crisp</option>
                          <option value={1.2}>1.2x Fast</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={editSubtitles}
                          onChange={(e) => setEditSubtitles(e.target.checked)}
                        />
                        <span>Word-by-Word Karaoke Captions On Rakhein</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPost(null)}
                    className="rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void saveClipStudioEdit()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {reRenderOnSave ? "Re-Export & Save Changes" : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}