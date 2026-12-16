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
  Radio,
  Crown,
} from "lucide-react";
import { ActivityLogEntry, DbVideoRecord, formatRelativeTime } from "./autopilotData";
import { PlanTier, SUBSCRIPTION_PLANS } from "@/lib/monetization/plans";

interface NeonOverviewDeckProps {
  healthScore: number;
  weeklyQuota: number;
  anyConnected: boolean;
  currentTier: PlanTier;
  videosGeneratedThisWeek: number;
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
  onOpenUpgradeModal: () => void;
  onGenerateNewClip: () => void;
}

export function NeonOverviewDeck({
  healthScore,
  weeklyQuota,
  anyConnected,
  currentTier,
  videosGeneratedThisWeek,
  ytStatus,
  igStatus,
  dbVideos,
  activityLogs,
  runningNow,
  onOpenStudioCommand,
  onOpenScheduleTab,
  onOpenVaultTab,
  onOpenLogsTab,
  onOpenUpgradeModal,
  onGenerateNewClip,
}: NeonOverviewDeckProps) {
  const clampedScore = Math.max(0, Math.min(100, healthScore));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const plan = SUBSCRIPTION_PLANS[currentTier] || SUBSCRIPTION_PLANS.FREE;
  const isUnlimited = plan.weeklyVideoLimit < 0;
  const quotaReached = !isUnlimited && videosGeneratedThisWeek >= plan.weeklyVideoLimit;

  return (
    <div className="space-y-5">
      {/* 3-COLUMN NEON OVERVIEW ROW */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* CARD 1: AUTOMATION OVERVIEW WITH CIRCULAR GAUGE RING */}
        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-[0_10px_40px_rgba(79,70,229,0.14)] backdrop-blur-xl lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Automation Overview</h3>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              {plan.name.toUpperCase()}
            </span>
          </div>

          <div className="my-2 flex items-center gap-5">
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

            <ul className="space-y-2 text-xs font-medium text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Content Ideas Active</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Weekly Quota:{" "}
                  <strong className="text-cyan-300">
                    {isUnlimited
                      ? "Unlimited"
                      : `${videosGeneratedThisWeek}/${plan.weeklyVideoLimit} used`}
                  </strong>
                </span>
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

        {/* CARD 2: CONNECTED CHANNELS */}
        <div className="flex flex-col justify-between rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-[0_10px_40px_rgba(79,70,229,0.14)] backdrop-blur-xl lg:col-span-4">
          <div>
            <h3 className="text-base font-bold text-white">Connected Channels</h3>
            <p className="mt-0.5 text-xs text-slate-400">Manage your publishing platforms</p>

            <div className="mt-4 space-y-3">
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

        {/* CARD 3: QUICK ACTIONS */}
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
                onClick={quotaReached ? onOpenUpgradeModal : onGenerateNewClip}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/20 bg-[#1b183d] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-violet-400/45 hover:bg-[#231f4d] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />{" "}
                {runningNow
                  ? "Generating Clip..."
                  : quotaReached
                  ? "Unlock Unlimited Clips (Pro)"
                  : "Generate New Clip"}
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

      {/* BOTTOM ROW: SCHEDULED QUEUE + RECENT ACTIVITY + GOLD CROWN PRO CARD */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* SCHEDULED QUEUE */}
        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              Scheduled Queue ({dbVideos.length})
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
              No queued videos yet - click <strong>Generate New Clip</strong> to queue your first Short.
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
                      {formatRelativeTime(vid.createdAt)} | {vid.subCategory}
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
        <div className="rounded-3xl border border-indigo-400/20 bg-[#121029]/90 p-5 shadow-xl lg:col-span-4">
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
              Your video creation and publishing updates will show up here automatically.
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
                      {formatRelativeTime(log.timestamp)} | {log.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* GOLD CROWN PRO UPGRADE CARD (Matches Bottom-Right Screenshot Card) */}
        <div className="flex flex-col items-center justify-between rounded-3xl border border-amber-400/40 bg-gradient-to-b from-[#28164b] via-[#1b1138] to-[#2e1647] p-5 text-center shadow-[0_12px_45px_rgba(245,158,11,0.16)] lg:col-span-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 shadow-inner">
            <Crown className="h-6 w-6 text-amber-400" />
          </div>

          <div className="my-2">
            <h4 className="text-base font-extrabold leading-snug text-white">
              {currentTier === "FREE"
                ? "Go Pro & Unlock Full Autopilot Power!"
                : `${plan.name} Plan Active`}
            </h4>
            <ul className="mt-3 space-y-1.5 text-left text-xs text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Unlimited Videos</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Advanced AI Tools & Face</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Direct Auto-Publish</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={onOpenUpgradeModal}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110"
          >
            {currentTier === "FREE" ? "Upgrade Now" : "Manage Plan"} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
