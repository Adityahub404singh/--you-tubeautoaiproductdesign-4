"use client";

import React from "react";
import {
  CheckCircle2,
  Youtube,
  Instagram,
  Play,
  CalendarClock,
  Sparkles,
  Calendar,
  ArrowRight,
  Rocket,
  Clock,
  Radio,
} from "lucide-react";
import { ActivityLogEntry, DbVideoRecord, formatRelativeTime } from "./autopilotData";

interface NeonOverviewDeckProps {
  healthScore: number;
  weeklyQuota: number;
  anyConnected: boolean;
  ytStatus: {
    connected: boolean;
    channelName?: string;
    subscribers?: number;
  } | null;
  igStatus: {
    connected: boolean;
    username?: string;
    followers?: number;
  } | null;
  dbVideos: DbVideoRecord[];
  activityLogs: ActivityLogEntry[];
  runningNow: boolean;
  onOpenStudioCommand: () => void;
  onOpenScheduleTab: () => void;
  onOpenVaultTab: () => void;
  onOpenLogsTab: () => void;
  onGenerateNewClip: () => void;
}

export function NeonOverviewDeck({
  healthScore,
  weeklyQuota,
  anyConnected,
  ytStatus,
  igStatus,
  dbVideos,
  activityLogs,
  runningNow,
  onOpenStudioCommand,
  onOpenScheduleTab,
  onOpenVaultTab,
  onOpenLogsTab,
  onGenerateNewClip,
}: NeonOverviewDeckProps) {
  const clampedScore = Math.max(0, Math.min(100, healthScore));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  return (
    <div className="space-y-5">
      {/* 3-COLUMN NEON OVERVIEW ROW (Matches Screenshot Middle Row) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* CARD 1: AUTOMATION OVERVIEW WITH CIRCULAR GAUGE RING */}
        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-[0_10px_40px_rgba(79,70,229,0.14)] backdrop-blur-xl lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Automation Overview</h3>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              LIVE TELEMETRY
            </span>
          </div>

          <div className="my-2 flex items-center gap-5">
            {/* Circular SVG Ring */}
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-32 w-32 -rotate-90 transform" viewBox="0 0 124 124">
                <circle
                  cx="62"
                  cy="62"
                  r={radius}
                  stroke="rgba(139, 92, 246, 0.16)"
                  strokeWidth="10"
                  fill="transparent"
                />
                <circle
                  cx="62"
                  cy="62"
                  r={radius}
                  stroke="url(#neonHealthGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  fill="transparent"
                />
                <defs>
                  <linearGradient id="neonHealthGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="55%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <Rocket className="mb-0.5 h-3.5 w-3.5 text-violet-400" />
                <div className="text-2xl font-extrabold leading-none text-white">{clampedScore}%</div>
                <div className="mt-1 text-[10px] leading-tight text-slate-400">
                  Automation
                  <br />
                  Health
                </div>
              </div>
            </div>

            {/* Checklist Items */}
            <ul className="space-y-2 text-xs font-medium text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Content Ideas Active</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Auto Clip Engine Ready</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Schedule Queue: <strong className="text-cyan-300">{weeklyQuota}</strong>
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{anyConnected ? "Channels Connected" : "Awaiting Channel"}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Copyright Guard <strong className="text-emerald-300">ON</strong>
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={onOpenLogsTab}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-lg shadow-violet-600/30 transition hover:brightness-110"
          >
            View Details <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* CARD 2: CONNECTED CHANNELS (NEON PILL BADGES) */}
        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-[0_10px_40px_rgba(79,70,229,0.14)] backdrop-blur-xl lg:col-span-4">
          <div>
            <h3 className="text-base font-bold text-white">Connected Channels</h3>
            <p className="mt-0.5 text-xs text-slate-400">Manage your publishing platforms</p>

            <div className="mt-4 space-y-3">
              {/* YouTube Row */}
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0b0a1d]/90 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20">
                    <Youtube className="h-5 w-5 text-rose-500" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {ytStatus?.connected ? ytStatus.channelName || "YouTube" : "YouTube"}
                    </div>
                    <div className="text-[11px] text-slate-400">Auto-upload Shorts & videos</div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                    ytStatus?.connected
                      ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                      : "border border-white/15 bg-white/5 text-slate-400"
                  }`}
                >
                  {ytStatus?.connected ? (
                    <>
                      CONNECTED <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    </>
                  ) : (
                    "NOT CONNECTED"
                  )}
                </span>
              </div>

              {/* Instagram Row */}
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0b0a1d]/90 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/20">
                    <Instagram className="h-5 w-5 text-pink-500" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {igStatus?.connected ? igStatus.username || "Instagram" : "Instagram"}
                    </div>
                    <div className="text-[11px] text-slate-400">Auto-post vertical Reels</div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                    igStatus?.connected
                      ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                      : "border border-white/15 bg-white/5 text-slate-400"
                  }`}
                >
                  {igStatus?.connected ? (
                    <>
                      CONNECTED <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    </>
                  ) : (
                    "NOT CONNECTED"
                  )}
                </span>
              </div>
            </div>
          </div>

          <a
            href={!ytStatus?.connected ? "/api/auth/youtube" : "/api/instagram?action=connect"}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-600/20 py-2.5 text-xs font-bold text-violet-200 transition hover:bg-violet-600/35"
          >
            {!ytStatus?.connected
              ? "Connect YouTube"
              : !igStatus?.connected
              ? "Connect Instagram"
              : "Manage Connected Accounts"}{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* CARD 3: QUICK ACTIONS (ELECTRIC VIOLET STACK) */}
        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-[0_10px_40px_rgba(79,70,229,0.14)] backdrop-blur-xl lg:col-span-4">
          <div>
            <h3 className="text-base font-bold text-white">Quick Actions</h3>
            <p className="mt-0.5 text-xs text-slate-400">Get started with one click</p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={onOpenStudioCommand}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-violet-600/30 transition hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-white" /> Open Interactive Studio{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenScheduleTab}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/20 bg-[#1b183d] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-violet-400/45 hover:bg-[#231f4d]"
              >
                <CalendarClock className="h-3.5 w-3.5 text-violet-400" /> Create New Schedule
              </button>

              <button
                type="button"
                disabled={runningNow || !anyConnected}
                onClick={onGenerateNewClip}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/20 bg-[#1b183d] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-violet-400/45 hover:bg-[#231f4d] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />{" "}
                {runningNow ? "Generating Clip..." : "Generate New Clip"}
              </button>

              <button
                type="button"
                onClick={onOpenVaultTab}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/20 bg-[#1b183d] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-violet-400/45 hover:bg-[#231f4d]"
              >
                <Calendar className="h-3.5 w-3.5 text-violet-300" /> View Full Vault & Calendar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM 2-COLUMN ROW: SCHEDULED QUEUE + RECENT ACTIVITY TIMELINE */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* SCHEDULED QUEUE */}
        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              Scheduled & Vault Queue ({dbVideos.length})
            </h3>
            <button
              type="button"
              onClick={onOpenVaultTab}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              View All <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {dbVideos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-400/20 bg-[#0b0a1d]/60 p-6 text-center text-xs text-slate-400">
              No queued videos yet — click <strong>Generate New Clip</strong> to queue your first Short.
            </div>
          ) : (
            <div className="space-y-2.5">
              {dbVideos.slice(0, 4).map((vid) => (
                <div
                  key={vid.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0a1d]/90 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-white">{vid.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {formatRelativeTime(vid.createdAt)} • {vid.subCategory}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1 text-[11px] font-bold text-white shadow">
                    {vid.adminApproved ? "Scheduled" : "In Queue"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RECENT ACTIVITY TIMELINE */}
        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Recent Activity</h3>
            <button
              type="button"
              onClick={onOpenLogsTab}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              View All <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {activityLogs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-400/20 bg-[#0b0a1d]/60 p-6 text-center text-xs text-slate-400">
              Autopilot telemetry events will appear here in real time.
            </div>
          ) : (
            <div className="space-y-3">
              {activityLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="flex items-start gap-3 text-xs">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                    <Radio className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1 border-b border-white/5 pb-2">
                    <div className="truncate font-semibold text-white">{log.title}</div>
                    <div className="truncate text-[11px] text-slate-400">
                      {formatRelativeTime(log.timestamp)} • {log.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
