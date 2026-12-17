"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Film,
  Hash,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/lib/auth-context";
import { store, type Video as VideoType } from "@/lib/store";

type ScheduledClip = {
  publishId: string;
  projectId: string;
  queueNumber: number;
  isNextToPost: boolean;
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
  copyrightStatus: "safe" | "warning" | "blocked";
  copyrightScore: number;
  copyrightReason: string;
  creditProtected: boolean;
  editedCount: number;
};

type QueueSummary = {
  totalVideos: number;
  postedCount: number;
  upcomingCount: number;
  blockedCount: number;
  currentActiveNumber: number;
  nextUpPublishId: string | null;
  nextUpTitle: string | null;
};

type AutoNextPlan = {
  enabled: boolean;
  nextVideoNumber: number;
  nextTopic: string;
  frequencyHours: number;
  nextRunAt: string;
  platform: string;
  videoStyle: string;
};

function toLocalDateTimeInput(isoString: string | null) {
  const d = isoString ? new Date(isoString) : new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTimeRemaining(isoString: string | null) {
  if (!isoString) return "Ready";
  const diff = new Date(isoString).getTime() - Date.now();
  if (diff <= 0) return "Due now";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} min me post hoga`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return `${hrs}h ${remMins}m me post hoga`;
  const days = Math.floor(hrs / 24);
  return `${days} din ${hrs % 24}h me post hoga`;
}

function formatDateDisplay(isoString: string | null) {
  if (!isoString) return "Not set";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Not set";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ScheduleCenterPage() {
  const { user } = useAuth();
  const [selectedChannel, setSelectedChannel] = useState("main-channel");
  const [loading, setLoading] = useState(true);
  const [clippedQueue, setClippedQueue] = useState<ScheduledClip[]>([]);
  const [summary, setSummary] = useState<QueueSummary | null>(null);
  const [generatedQueue, setGeneratedQueue] = useState<VideoType[]>([]);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [filterTab, setFilterTab] = useState<"upcoming" | "paused" | "posted" | "all">("upcoming");

  const [autoPlan, setAutoPlan] = useState<AutoNextPlan>({
    enabled: true,
    nextVideoNumber: 1,
    nextTopic: "Trending Tech & AI Productivity Tips (60s Viral Short)",
    frequencyHours: 6,
    nextRunAt: toLocalDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()),
    platform: "YouTube Shorts + Instagram Reels",
    videoStyle: "9:16 Vertical + Karaoke Captions",
  });
  const [editingAutoPlan, setEditingAutoPlan] = useState(false);

  const [editingItem, setEditingItem] = useState<ScheduledClip | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editHashtags, setEditHashtags] = useState("");
  const [editPlatform, setEditPlatform] = useState("youtube-shorts");
  const [editTime, setEditTime] = useState("");
  const [saving, setSaving] = useState(false);

  const loadScheduleData = useCallback(async () => {
    setLoading(true);
    try {
      const savedPlan = localStorage.getItem("ytauto_next_video_plan");
      let parsedSavedPlan: AutoNextPlan | null = null;
      if (savedPlan) {
        try {
          parsedSavedPlan = JSON.parse(savedPlan);
        } catch {}
      }

      const res = await fetch("/api/hypit/auto-clip", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const q = Array.isArray(data.queue) ? (data.queue as ScheduledClip[]) : [];
        setClippedQueue(q);
        if (data.summary) {
          setSummary(data.summary as QueueSummary);
          setAutoPlan((prev) => ({
            ...(parsedSavedPlan || prev),
            nextVideoNumber: (data.summary.totalVideos || q.length) + 1,
          }));
        } else if (parsedSavedPlan) {
          setAutoPlan(parsedSavedPlan);
        }
      } else if (parsedSavedPlan) {
        setAutoPlan(parsedSavedPlan);
      }

      if (user?.email && store) {
        const localUser = store.getUserByEmail(user.email);
        if (localUser) {
          const userChannels = store.getChannels(localUser.id);
          const channelIds = new Set(userChannels.map((c) => c.id));
          setGeneratedQueue(store.getVideos().filter((v) => channelIds.has(v.channelId)));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadScheduleData();
  }, [loadScheduleData]);

  function saveAutoPlan() {
    localStorage.setItem("ytauto_next_video_plan", JSON.stringify(autoPlan));
    setEditingAutoPlan(false);
    setSuccessMsg(`Video #${autoPlan.nextVideoNumber} ka topic aur schedule save ho gaya!`);
  }

  function openEditModal(item: ScheduledClip) {
    setErrorMsg("");
    setEditingItem(item);
    setEditTitle(item.title);
    setEditCaption(item.caption || item.storySummary || "");
    setEditHashtags(item.hashtags);
    setEditPlatform(item.platform);
    setEditTime(toLocalDateTimeInput(item.scheduledAt));
  }

  async function saveEditedPost() {
    if (!editingItem) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishId: editingItem.publishId,
          title: editTitle,
          caption: editCaption,
          hashtags: editHashtags,
          platform: editPlatform,
          scheduledAt: new Date(editTime).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Edit save nahi ho paya.");
        return;
      }
      const editedNum = editingItem.queueNumber;
      setEditingItem(null);
      setSuccessMsg(
        `Video #${editedNum} update ho gaya! Iska Video Number (#${editedNum}) aur Schedule Time bilkul safe hai.`
      );
      await loadScheduleData();
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAction(publishId: string, action: "post-now" | "toggle-pause") {
    setErrorMsg("");
    const res = await fetch("/api/hypit/auto-clip", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publishId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Action fail ho gaya.");
      await loadScheduleData();
      return;
    }
    setSuccessMsg(
      action === "post-now"
        ? "Duplicate & Copyright check pass! Video Live mark ho gaya hai."
        : "Video ka schedule status (Pause/Resume) update ho gaya!"
    );
    await loadScheduleData();
  }

  async function handleDelete(publishId: string) {
    await fetch(`/api/hypit/auto-clip?publishId=${encodeURIComponent(publishId)}`, {
      method: "DELETE",
    });
    await loadScheduleData();
  }

  const visibleClips = useMemo(() => {
    if (filterTab === "upcoming") return clippedQueue.filter((c) => ["approved", "scheduled", "preview"].includes(c.state));
    if (filterTab === "paused")
      return clippedQueue.filter((c) => c.state === "paused" || c.state === "copyright-blocked");
    if (filterTab === "posted") return clippedQueue.filter((c) => c.state === "published");
    return clippedQueue;
  }, [clippedQueue, filterTab]);

  const nextUpItem = clippedQueue.find((c) => c.isNextToPost) || null;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-black text-white">
        <DashboardHeader
          selectedChannel={selectedChannel}
          onChannelChange={setSelectedChannel}
        />

        <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-7 sm:px-6 lg:px-8">
          {/* Header + Live Video Number Tracker */}
          <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-950 via-zinc-950 to-emerald-950/25 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Duplicate Guard + Copyright &amp; Credit Protection Active
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Content Schedule &amp; Live Queue Tracker
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                  Har video ka exact serial number (<strong>Video #1, #2, #3...</strong>), copyright safety status, aur agla banne wala video yahan live dikhta hai.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadScheduleData()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold hover:bg-white/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
                <Link
                  href="/dashboard/hypit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
                >
                  <Scissors className="h-3.5 w-3.5" />
                  + New AI Clips
                </Link>
              </div>
            </div>

            {/* Live Number Status Strip */}
            <div className="mt-6 grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Abhi Kaun-sa Number Chal Raha Hai
                </div>
                <div className="mt-1 text-2xl font-extrabold text-white">
                  {nextUpItem ? `Video #${nextUpItem.queueNumber}` : "Queue Complete"}
                </div>
                <div className="mt-1 truncate text-xs text-emerald-200/80">
                  {nextUpItem ? nextUpItem.title : "Saare ready videos post ho chuke hain"}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Agla Kaun-sa Video Banega
                </div>
                <div className="mt-1 text-2xl font-extrabold text-white">
                  Video #{autoPlan.nextVideoNumber}
                </div>
                <div className="mt-1 truncate text-xs text-amber-200/80">
                  {autoPlan.nextTopic}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Posted / Total Queue
                </div>
                <div className="mt-1 text-2xl font-extrabold text-white">
                  {summary?.postedCount ?? 0}{" "}
                  <span className="text-base font-normal text-zinc-400">
                    / {(summary?.totalVideos ?? clippedQueue.length) + generatedQueue.length}
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Zero Duplicate Post Lock ON
                </div>
              </div>

              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Copyright &amp; Credit Shield
                </div>
                <div className="mt-1 text-2xl font-extrabold text-white">
                  {summary?.blockedCount ? `${summary.blockedCount} Blocked` : "100% Safe"}
                </div>
                <div className="mt-1 text-xs text-sky-200/80">
                  Risky clip par post rukega, credit safe rahega
                </div>
              </div>
            </div>
          </section>

          {successMsg && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {successMsg}
              </span>
              <button type="button" onClick={() => setSuccessMsg("")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs font-semibold text-red-200">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                {errorMsg}
              </span>
              <button type="button" onClick={() => setErrorMsg("")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* PART 1: NEXT VIDEO TO BE CREATED (VIDEO #N) */}
          <section className="rounded-2xl border border-amber-500/30 bg-zinc-950 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  NEXT VIDEO TO AUTO-CREATE · VIDEO #{autoPlan.nextVideoNumber}
                </span>
                <h2 className="mt-1.5 text-lg font-bold">
                  Agla Kaun-sa Video Banega Aur Kab Banega?
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...autoPlan, enabled: !autoPlan.enabled };
                    setAutoPlan(updated);
                    localStorage.setItem("ytauto_next_video_plan", JSON.stringify(updated));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                    autoPlan.enabled
                      ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                      : "border border-white/10 bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {autoPlan.enabled ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {autoPlan.enabled ? "Auto-Creation ON" : "Auto-Creation PAUSED"}
                </button>

                <button
                  type="button"
                  onClick={() => setEditingAutoPlan((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-black hover:bg-amber-400"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Video #{autoPlan.nextVideoNumber} Plan
                </button>
              </div>
            </div>

            {!editingAutoPlan ? (
              <div className="mt-4 grid gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-4">
                <div>
                  <div className="text-[11px] uppercase text-zinc-500">Video #{autoPlan.nextVideoNumber} Topic</div>
                  <div className="mt-1 text-sm font-bold text-white">{autoPlan.nextTopic}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-zinc-500">Kab Banega</div>
                  <div className="mt-1 text-sm font-semibold text-amber-300">
                    {formatDateDisplay(autoPlan.nextRunAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-zinc-500">Target Platform</div>
                  <div className="mt-1 text-sm font-semibold text-zinc-200">{autoPlan.platform}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-zinc-500">Copyright Protection</div>
                  <div className="mt-1 text-sm font-semibold text-emerald-300">
                    Original AI Script + Safe Audio
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-zinc-300">
                    Video #{autoPlan.nextVideoNumber} Ka Topic / Prompt
                  </label>
                  <input
                    value={autoPlan.nextTopic}
                    onChange={(e) => setAutoPlan({ ...autoPlan, nextTopic: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-300">Kab Banega (Date &amp; Time)</label>
                  <input
                    type="datetime-local"
                    value={autoPlan.nextRunAt}
                    onChange={(e) => setAutoPlan({ ...autoPlan, nextRunAt: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-300">Har Kitne Ghante Me Naya Video Bane?</label>
                  <select
                    value={autoPlan.frequencyHours}
                    onChange={(e) => setAutoPlan({ ...autoPlan, frequencyHours: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-sm text-white"
                  >
                    <option value={3}>Har 3 Ghante Baad</option>
                    <option value={6}>Har 6 Ghante Baad</option>
                    <option value={12}>Har 12 Ghante Baad</option>
                    <option value={24}>Har Roz (24 Ghante)</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setEditingAutoPlan(false)}
                    className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveAutoPlan}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-black"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Plan
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PART 2: READY & SCHEDULED VIDEOS QUEUE (#1, #2, #3...) */}
          <section className="space-y-4 rounded-2xl border border-white/10 bg-zinc-950 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  <CalendarClock className="h-3 w-3" />
                  READY &amp; SCHEDULED VIDEOS (SERIAL NUMBER ORDER)
                </span>
                <h2 className="mt-1.5 text-lg font-bold">
                  Scheduled Posts Queue ({clippedQueue.length} Total)
                </h2>
                <p className="text-xs text-zinc-400">
                  Edit karne par video ka number aur scheduled post time kharab nahi hota—jab tak aap khud time na badlein.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: "upcoming", label: `Scheduled (${clippedQueue.filter((c) => ["approved", "scheduled", "preview"].includes(c.state)).length})` },
                  {
                    key: "paused",
                    label: `Paused / Blocked (${clippedQueue.filter((c) => c.state === "paused" || c.state === "copyright-blocked").length})`,
                  },
                  { key: "posted", label: `Posted (${clippedQueue.filter((c) => c.state === "published").length})` },
                  { key: "all", label: `All (${clippedQueue.length})` },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFilterTab(t.key as typeof filterTab)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      filterTab === t.key
                        ? "bg-emerald-600 text-white"
                        : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12 text-sm text-zinc-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Schedule load ho raha hai...
              </div>
            ) : visibleClips.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
                <Film className="mx-auto h-9 w-9 text-zinc-500" />
                <p className="mt-2 text-sm font-semibold">Is tab me abhi koi video nahi hai</p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleClips.map((item) => (
                  <div
                    key={item.publishId}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      item.isNextToPost
                        ? "border-emerald-400/60 bg-emerald-950/15 shadow-lg shadow-emerald-950/20"
                        : item.copyrightStatus === "blocked"
                          ? "border-red-500/50 bg-red-950/15"
                          : "border-white/10 bg-black/70"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-black">
                            <Hash className="h-3 w-3" />
                            Video #{item.queueNumber}
                          </span>
                          {item.isNextToPost && (
                            <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-black">
                              NEXT UP
                            </span>
                          )}
                        </div>

                        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white">
                          {item.platform === "instagram-reels" ? "Instagram Reels" : "YouTube Shorts"}
                        </span>
                      </div>

                      {/* Copyright Safety Badge */}
                      <div
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                          item.copyrightStatus === "blocked"
                            ? "border-red-500/40 bg-red-500/15 text-red-200"
                            : item.copyrightStatus === "warning"
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                              : "border-emerald-500/25 bg-emerald-500/10 text-emerald-200"
                        }`}
                      >
                        {item.copyrightStatus === "blocked" ? (
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                        ) : item.copyrightStatus === "warning" ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        ) : (
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        )}
                        <div>
                          <div className="font-bold">
                            {item.copyrightStatus === "blocked"
                              ? "Copyright Risk — Post Blocked (Credit Safe)"
                              : item.copyrightStatus === "warning"
                                ? `Copyright Check: ${item.copyrightScore}/100`
                                : `Copyright Safe (${item.copyrightScore}/100) · Unique`}
                          </div>
                          <div className="text-[10px] opacity-85">{item.copyrightReason}</div>
                        </div>
                      </div>

                      {item.videoUrl && (
                        <video
                          src={item.videoUrl}
                          controls
                          preload="metadata"
                          className="aspect-video w-full rounded-xl bg-zinc-950 object-contain"
                        />
                      )}

                      <div>
                        <h3 className="line-clamp-2 text-sm font-bold text-white">{item.title}</h3>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-emerald-400" />
                            {formatDateDisplay(item.scheduledAt)}
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {item.state === "published"
                              ? "Posted"
                              : item.state === "paused" || item.state === "copyright-blocked"
                                ? "Paused"
                                : formatTimeRemaining(item.scheduledAt)}
                          </span>
                        </div>
                        {item.editedCount > 0 && (
                          <div className="mt-1 text-[11px] text-sky-300">
                            Edited {item.editedCount}x · Video #{item.queueNumber} &amp; Schedule Locked
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {item.state !== "published" && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleQuickAction(item.publishId, "toggle-pause")}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/10"
                          >
                            {item.state === "paused" || item.state === "copyright-blocked" ? (
                              <>
                                <Play className="h-3.5 w-3.5 text-emerald-400" /> Resume
                              </>
                            ) : (
                              <>
                                <Pause className="h-3.5 w-3.5 text-amber-400" /> Pause
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleQuickAction(item.publishId, "post-now")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Post Now
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleDelete(item.publishId)}
                        className="ml-auto rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>

        {/* Edit Scheduled Post Modal (Preserves Queue Number & Schedule) */}
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-lg space-y-4 rounded-2xl border border-white/15 bg-zinc-950 p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-base font-bold">
                    Edit Video #{editingItem.queueNumber} (Schedule Safe)
                  </h3>
                  <p className="text-[11px] text-emerald-300">
                    Edit save karne ke baad bhi Video #{editingItem.queueNumber} ki position aur scheduled time nahi badlega.
                  </p>
                </div>
                <button type="button" onClick={() => setEditingItem(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-400">Video Title</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-400">Caption / Description</label>
                  <textarea
                    rows={3}
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-400">Hashtags</label>
                  <input
                    value={editHashtags}
                    onChange={(e) => setEditHashtags(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-zinc-400">Platform</label>
                    <select
                      value={editPlatform}
                      onChange={(e) => setEditPlatform(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white"
                    >
                      <option value="youtube-shorts">YouTube Shorts</option>
                      <option value="instagram-reels">Instagram Reels</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-zinc-400">Post Time (Locked Unless Changed)</label>
                    <input
                      type="datetime-local"
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveEditedPost()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save &amp; Keep Schedule Safe
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}