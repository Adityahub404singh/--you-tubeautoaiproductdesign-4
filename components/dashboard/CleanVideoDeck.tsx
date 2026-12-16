"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Sparkles,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
} from "lucide-react";

export interface CleanDashboardVideoItem {
  id: string;
  title: string;
  platform?: string;
  status?: string;
  duration?: string | number;
  views?: number;
  hookScore?: number;
  createdAt?: string;
  videoUrl?: string;
}

/**
 * Cleans corrupted encoding placeholders like "??? ???? ?? ???" or "??"
 * so users never see broken question-mark characters on cards.
 */
export function sanitizeDisplayText(raw: unknown, fallback = "Creator Video Clip"): string {
  const str = String(raw ?? "").trim();
  if (!str) return fallback;

  // Replace sequences of 2+ question marks caused by lost Hindi UTF-8 bytes
  const cleaned = str
    .replace(/\?{2,}/g, " ")
    .replace(/â€¢|â\?¢/g, "|")
    .replace(/â€”/g, "-")
    .replace(/\s{2,}/g, " ")
    .trim();

  // If mostly punctuation/remnants remain after stripping corrupted Hindi characters
  const alphaNumCount = (cleaned.match(/[a-zA-Z0-9\u0900-\u097F]/g) || []).length;
  if (alphaNumCount < 4) {
    return fallback;
  }
  return cleaned;
}

interface PaginatedVideoShelfProps {
  title: string;
  subtitle?: string;
  videos: CleanDashboardVideoItem[];
  pageSize?: number;
  onWatch?: (video: CleanDashboardVideoItem) => void;
  onPublish?: (video: CleanDashboardVideoItem) => void;
  onOpenFullLibrary?: () => void;
}

export function PaginatedVideoShelf({
  title,
  subtitle,
  videos,
  pageSize = 3,
  onWatch,
  onPublish,
  onOpenFullLibrary,
}: PaginatedVideoShelfProps) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<"all" | "posted" | "scheduled">("all");
  const [query, setQuery] = useState("");

  const cleanedList = useMemo(() => {
    return videos
      .map((v, idx) => ({
        ...v,
        title: sanitizeDisplayText(v.title, `Hindi Viral Short #${idx + 1}`),
      }))
      .filter((v) => {
        const st = String(v.status || "").toLowerCase();
        if (filter === "posted" && st !== "posted" && st !== "published" && st !== "live") {
          return false;
        }
        if (filter === "scheduled" && (st === "posted" || st === "published" || st === "live")) {
          return false;
        }
        if (query.trim() && !v.title.toLowerCase().includes(query.trim().toLowerCase())) {
          return false;
        }
        return true;
      });
  }, [videos, filter, query]);

  const totalPages = Math.max(1, Math.ceil(cleanedList.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleVideos = cleanedList.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/95 p-5 shadow-xl">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white">
              {title} ({cleanedList.length})
            </h3>
            <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
              Page {safePage + 1} of {totalPages}
            </span>
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filter Pills */}
          {(["all", "posted", "scheduled"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setFilter(tab);
                setPage(0);
              }}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? "bg-violet-600 text-white"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {tab}
            </button>
          ))}

          {/* Compact Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Search title..."
              className="w-36 rounded-xl border border-white/15 bg-slate-950 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none sm:w-44"
            />
          </div>
        </div>
      </div>

      {/* 3-Card Paginated Grid (Zero Long Scrolling!) */}
      {visibleVideos.length === 0 ? (
        <div className="my-4 rounded-2xl border border-dashed border-white/10 bg-black/25 p-6 text-center text-xs text-slate-400">
          No videos match this filter right now.
        </div>
      ) : (
        <div className="mt-4 grid gap-3.5 md:grid-cols-3">
          {visibleVideos.map((vid) => {
            const st = String(vid.status || "scheduled").toLowerCase();
            const isPosted = st === "posted" || st === "published" || st === "live";
            return (
              <div
                key={vid.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0a1d]/90 p-4 transition hover:border-violet-400/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                        isPosted
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-200"
                      }`}
                    >
                      {isPosted ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {isPosted ? "Posted" : "Scheduled"}
                    </span>
                    <span className="text-slate-400">
                      {vid.platform || "YouTube Shorts"} • {vid.duration ? `${vid.duration}s` : "9:16"}
                    </span>
                  </div>

                  <h4 className="mt-2.5 line-clamp-2 text-sm font-bold leading-snug text-white">
                    {vid.title}
                  </h4>

                  <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
                    <span>Hook Score: {vid.hookScore ?? 95}/100</span>
                    <span>•</span>
                    <span>{(vid.views ?? 0).toLocaleString()} views</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3">
                  {onWatch && (
                    <button
                      type="button"
                      onClick={() => onWatch(vid)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600/25 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-600/40"
                    >
                      <Play className="h-3.5 w-3.5" /> Watch
                    </button>
                  )}
                  {!isPosted && onPublish && (
                    <button
                      type="button"
                      onClick={() => onPublish(vid)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600/25 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/40"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Post Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Prev / Next Pagination Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>

          <span className="px-2 text-xs font-semibold text-slate-300">
            {safePage + 1} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {onOpenFullLibrary && (
          <button
            type="button"
            onClick={onOpenFullLibrary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
          >
            Open Full My Videos View <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
