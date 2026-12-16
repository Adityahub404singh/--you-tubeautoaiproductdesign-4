"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Youtube,
  Instagram,
  Eye,
  Clock,
  Users,
  TrendingUp,
  RefreshCw,
  Download,
  ArrowLeft,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Play,
  Flame,
  Calendar,
  Bot,
} from "lucide-react";

interface AnalyticsVideoRow {
  id: string;
  title: string;
  platform: "YouTube" | "Instagram";
  status: string;
  views: number;
  watchMins: number;
  likes: number;
  comments: number;
  hookScore: number;
  publishedAt: string;
  videoUrl?: string;
}

function cleanVideoTitle(raw: unknown, idx: number): string {
  const s = String(raw ?? "").trim();
  if (!s) return `Social Media Short #${idx + 1}`;
  const cleaned = s
    .replace(/\?{2,}/g, " ")
    .replace(/â€¢|â\?¢/g, "|")
    .replace(/\s{2,}/g, " ")
    .trim();
  const validChars = (cleaned.match(/[a-zA-Z0-9\u0900-\u097F]/g) || []).length;
  return validChars < 4 ? `Hindi Viral Short #${idx + 1}` : cleaned;
}

export default function SocialMediaAnalyticsPage() {
  const [platformFilter, setPlatformFilter] = useState<"all" | "YouTube" | "Instagram">("all");
  const [rangeFilter, setRangeFilter] = useState<"7d" | "30d" | "all">("30d");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [page, setPage] = useState(0);

  const [ytChannel, setYtChannel] = useState<{
    connected: boolean;
    name: string;
    subscribers: number;
  }>({ connected: false, name: "YouTube Channel", subscribers: 0 });

  const [igAccount, setIgAccount] = useState<{
    connected: boolean;
    username: string;
    followers: number;
  }>({ connected: false, username: "Instagram Creator", followers: 0 });

  const [videos, setVideos] = useState<AnalyticsVideoRow[]>([]);
  const [lastSynced, setLastSynced] = useState<string>("");

  const syncAnalytics = useCallback(async (silent = false) => {
    if (!silent) setSyncing(true);
    try {
      const results = await Promise.allSettled([
        fetch("/api/youtube/status", { cache: "no-store" }),
        fetch("/api/instagram/status", { cache: "no-store" }),
        fetch("/api/db/videos", { cache: "no-store" }),
      ]);

      const readJson = async (idx: number) => {
        const item = results[idx];
        if (item.status !== "fulfilled" || !item.value.ok) return null;
        return item.value.json().catch(() => null);
      };

      const [ytRes, igRes, vidRes] = await Promise.all([readJson(0), readJson(1), readJson(2)]);

      if (ytRes) {
        const d = ytRes.data || ytRes;
        setYtChannel({
          connected: Boolean(d.connected || d.isConnected),
          name: String(d.channelName || d.channelTitle || "YouTube Channel"),
          subscribers: Number(d.subscribers ?? d.subscriberCount ?? 0),
        });
      }

      if (igRes) {
        const d = igRes.data || igRes;
        setIgAccount({
          connected: Boolean(d.connected || d.isConnected),
          username: String(d.username || d.handle || "Instagram Account"),
          followers: Number(d.followers ?? d.followersCount ?? 0),
        });
      }

      const rawList = Array.isArray(vidRes)
        ? vidRes
        : Array.isArray(vidRes?.videos)
        ? vidRes.videos
        : Array.isArray(vidRes?.data?.videos)
        ? vidRes.data.videos
        : [];

      const mapped: AnalyticsVideoRow[] = rawList.map((row: Record<string, unknown>, idx: number) => {
        const platRaw = String(row.platform || row.targetPlatform || "").toLowerCase();
        const platform: "YouTube" | "Instagram" = platRaw.includes("insta")
          ? "Instagram"
          : "YouTube";

        return {
          id: String(row.id || row._id || `row-${idx + 1}`),
          title: cleanVideoTitle(row.title || row.topic, idx),
          platform,
          status: String(row.status || (row.adminApproved ? "Posted" : "Scheduled")),
          views: Number(row.views ?? row.viewCount ?? 0),
          watchMins: Number(row.watchMinutes ?? row.watchMins ?? 0),
          likes: Number(row.likes ?? row.likeCount ?? 0),
          comments: Number(row.comments ?? row.commentCount ?? 0),
          hookScore: Number(row.hookScore ?? 95),
          publishedAt: String(row.createdAt || row.uploadedAt || new Date().toISOString()),
          videoUrl: String(row.videoFileUrl || row.videoUrl || "") || undefined,
        };
      });

      setVideos(mapped);
      setLastSynced(
        new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void syncAnalytics();
  }, [syncAnalytics]);

  const filteredVideos = useMemo(() => {
    const now = Date.now();
    const cutoff =
      rangeFilter === "7d"
        ? now - 7 * 24 * 60 * 60 * 1000
        : rangeFilter === "30d"
        ? now - 30 * 24 * 60 * 60 * 1000
        : 0;

    return videos.filter((v) => {
      if (platformFilter !== "all" && v.platform !== platformFilter) return false;
      if (cutoff > 0) {
        const ts = new Date(v.publishedAt).getTime();
        if (!Number.isNaN(ts) && ts < cutoff) return false;
      }
      return true;
    });
  }, [videos, platformFilter, rangeFilter]);

  const summary = useMemo(() => {
    const totalViews = filteredVideos.reduce((acc, v) => acc + v.views, 0);
    const totalWatchMins = filteredVideos.reduce((acc, v) => acc + v.watchMins, 0);
    const totalLikes = filteredVideos.reduce((acc, v) => acc + v.likes, 0);
    const totalComments = filteredVideos.reduce((acc, v) => acc + v.comments, 0);
    const postedCount = filteredVideos.filter((v) => {
      const st = v.status.toLowerCase();
      return st === "posted" || st === "published" || st === "live";
    }).length;
    const avgHook =
      filteredVideos.length > 0
        ? Math.round(
            filteredVideos.reduce((acc, v) => acc + v.hookScore, 0) / filteredVideos.length
          )
        : 95;
    const engagementRate =
      totalViews > 0 ? (((totalLikes + totalComments) / totalViews) * 100).toFixed(1) : "0.0";

    const audienceTotal =
      platformFilter === "YouTube"
        ? ytChannel.subscribers
        : platformFilter === "Instagram"
        ? igAccount.followers
        : ytChannel.subscribers + igAccount.followers;

    return {
      totalViews,
      totalWatchHours: (totalWatchMins / 60).toFixed(1),
      totalWatchMins,
      postedCount,
      scheduledCount: Math.max(0, filteredVideos.length - postedCount),
      avgHook,
      engagementRate,
      audienceTotal,
    };
  }, [filteredVideos, platformFilter, ytChannel.subscribers, igAccount.followers]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedVideos = filteredVideos.slice(safePage * pageSize, safePage * pageSize + pageSize);

  function exportCsvReport() {
    const header = ["Title", "Platform", "Status", "Views", "Watch Minutes", "Hook Score"];
    const rows = filteredVideos.map((v) => [
      `"${v.title.replace(/"/g, '""')}"`,
      v.platform,
      v.status,
      v.views,
      v.watchMins,
      `${v.hookScore}/100`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `social-media-analytics-${platformFilter.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 text-slate-100">
      {/* TOP NEON HEADER */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#141033] via-[#100d28] to-[#1e1447] p-6 shadow-[0_12px_50px_rgba(91,33,182,0.22)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
                <BarChart3 className="h-3.5 w-3.5" /> Complete Social Media Analytics
              </span>
              {lastSynced && (
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-400">
                  Synced {lastSynced} IST
                </span>
              )}
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              YouTube Shorts & Instagram Reels Growth Hub
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Track real views, watch-time hours, follower growth, and best-performing videos across
              your connected social channels in one clean place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void syncAnalytics()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-cyan-300 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Refreshing..." : "Refresh Stats"}
            </button>

            <button
              type="button"
              onClick={exportCsvReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3.5 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
            >
              <Download className="h-3.5 w-3.5" /> Export Report
            </button>

            <Link
              href="/dashboard/autopilot"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-violet-600/30 hover:brightness-110"
            >
              <Bot className="h-4 w-4" /> Open Autopilot
            </Link>
          </div>
        </div>

        {/* FILTER BAR: PLATFORM + DATE RANGE */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Platforms" },
                { id: "YouTube", label: "YouTube Shorts" },
                { id: "Instagram", label: "Instagram Reels" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPlatformFilter(p.id);
                  setPage(0);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  platformFilter === p.id
                    ? "bg-violet-600 text-white shadow"
                    : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/35 p-1 text-xs">
            {(
              [
                { id: "7d", label: "Last 7 Days" },
                { id: "30d", label: "Last 30 Days" },
                { id: "all", label: "All Time" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRangeFilter(r.id);
                  setPage(0);
                }}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  rangeFilter === r.id ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 KPI METRIC CARDS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-lg">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Views</span>
            <Eye className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {summary.totalViews.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Across {filteredVideos.length} tracked videos
          </div>
        </div>

        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-lg">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Watch Time</span>
            <Clock className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">{summary.totalWatchHours} hrs</div>
          <div className="mt-1 text-[11px] text-slate-400">
            {summary.totalWatchMins.toLocaleString()} total watch minutes
          </div>
        </div>

        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-lg">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Audience</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {summary.audienceTotal.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-emerald-300">
            YouTube Subs + Instagram Followers
          </div>
        </div>

        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-lg">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Hook Quality</span>
            <TrendingUp className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-300">{summary.avgHook}/100</div>
          <div className="mt-1 text-[11px] text-slate-400">
            {summary.postedCount} Posted • {summary.scheduledCount} Scheduled
          </div>
        </div>
      </div>

      {/* CONNECTED PLATFORM BREAKDOWN + BEST POSTING INSIGHTS */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-6">
          <h2 className="text-base font-bold text-white">Platform Breakdown</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0b0a1d]/90 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Youtube className="h-5 w-5 text-rose-500" />
                  <span className="text-sm font-bold text-white">YouTube Shorts</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    ytChannel.connected
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-white/10 text-slate-400"
                  }`}
                >
                  {ytChannel.connected ? "LIVE" : "OFFLINE"}
                </span>
              </div>
              <div className="mt-3 text-xl font-extrabold text-white">
                {ytChannel.subscribers.toLocaleString()} Subscribers
              </div>
              <div className="mt-1 text-xs text-slate-400">{ytChannel.name}</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b0a1d]/90 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Instagram className="h-5 w-5 text-pink-500" />
                  <span className="text-sm font-bold text-white">Instagram Reels</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    igAccount.connected
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-white/10 text-slate-400"
                  }`}
                >
                  {igAccount.connected ? "LIVE" : "NOT LINKED"}
                </span>
              </div>
              <div className="mt-3 text-xl font-extrabold text-white">
                {igAccount.followers.toLocaleString()} Followers
              </div>
              <div className="mt-1 text-xs text-slate-400">{igAccount.username}</div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-6">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-bold text-white">Audience Growth Insights</h2>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0b0a1d]/90 p-3.5 text-xs">
                <div className="font-semibold text-cyan-300">Best Daily Posting Window</div>
                <div className="mt-1 text-sm font-bold text-white">6:00 PM – 9:00 PM IST</div>
                <div className="mt-0.5 text-slate-400">Highest evening Shorts & Reels reach</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0b0a1d]/90 p-3.5 text-xs">
                <div className="font-semibold text-violet-300">Top Winning Format</div>
                <div className="mt-1 text-sm font-bold text-white">30s–45s Vertical (9:16)</div>
                <div className="mt-0.5 text-slate-400">Strong 3-second opening hook retention</div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
            <span className="text-slate-400">Want automated daily uploads at peak time?</span>
            <Link
              href="/dashboard/autopilot"
              className="inline-flex items-center gap-1 font-bold text-violet-300 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5" /> Configure Autopilot
            </Link>
          </div>
        </div>
      </div>

      {/* PAGINATED VIDEO PERFORMANCE LEDGER (NO ENDLESS SCROLLING) */}
      <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Video Performance Breakdown ({filteredVideos.length})
            </h2>
            <p className="text-xs text-slate-400">
              Showing {pagedVideos.length} of {filteredVideos.length} videos • Use Next / Prev to
              browse cleanly
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <span className="text-xs font-semibold text-slate-300">
              Page {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Loading social media analytics...
          </div>
        ) : pagedVideos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-black/25 p-8 text-center text-xs text-slate-400">
            No videos found for this filter. Create or schedule a video from your Dashboard or
            Autopilot.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Video Title</th>
                  <th className="px-3 py-2.5">Platform</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Hook Score</th>
                  <th className="px-3 py-2.5">Views</th>
                  <th className="px-3 py-2.5">Watch Mins</th>
                  <th className="py-2.5 pl-3 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pagedVideos.map((v) => (
                  <tr key={v.id} className="hover:bg-white/[0.03]">
                    <td className="max-w-xs truncate py-3 pr-4 font-semibold text-white">
                      {v.title}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px]">
                        {v.platform === "Instagram" ? (
                          <Instagram className="h-3 w-3 text-pink-400" />
                        ) : (
                          <Youtube className="h-3 w-3 text-rose-400" />
                        )}
                        {v.platform}
                      </span>
                    </td>
                    <td className="px-3 py-3 capitalize text-slate-300">{v.status}</td>
                    <td className="px-3 py-3 font-semibold text-emerald-300">{v.hookScore}/100</td>
                    <td className="px-3 py-3 font-semibold text-white">
                      {v.views.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-slate-300">{v.watchMins}m</td>
                    <td className="py-3 pl-3 text-right">
                      {v.videoUrl ? (
                        <a
                          href={v.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-violet-600/25 px-2.5 py-1 font-semibold text-violet-200 hover:bg-violet-600/40"
                        >
                          <Play className="h-3 w-3" /> Watch
                        </a>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
