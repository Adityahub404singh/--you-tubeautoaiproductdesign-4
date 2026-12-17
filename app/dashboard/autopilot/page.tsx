"use client";

/**
 * ============================================================================
 *  AUTOPILOT COMMAND CENTER
 * ============================================================================
 *
 *  What this page does
 *  -------------------
 *  Autopilot writes a short vertical video every day, renders it, lets you
 *  review it, and publishes it to YouTube Shorts and Instagram Reels.
 *
 *  How this file is organised
 *  --------------------------
 *   1. Imports and constants
 *   2. Types
 *   3. Pure helpers (data cleaning, time, formatting)
 *   4. API helper and the plain-English problem guide
 *   5. Journey builder (shows how far a video got and where it stopped)
 *   6. Small UI building blocks (buttons, pills, panels, meters)
 *   7. Feature sections (hero, tracker, forms, lists, modals)
 *   8. The page component (state, effects, actions, layout)
 *
 *  Design notes
 *  ------------
 *   - Every message is written for a first-time user: short sentences,
 *     no jargon, and every error says what happened and what to do next.
 *   - Every failure is placed on the "journey" so the user can see exactly
 *     how far the video got before it stopped.
 *   - Colours: ink background, amber for the main action, green for success,
 *     coral for problems. Cyan and violet are kept only where the shared
 *     child components already use them.
 * ============================================================================
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  BarChart3,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Copy,
  Cpu,
  Download,
  Eye,
  FileText,
  FileVideo,
  Film,
  History,
  Hourglass,
  Info,
  Instagram,
  Keyboard,
  Layers,
  ListChecks,
  LoaderCircle,
  Plug,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
  Wand2,
  X,
  XCircle,
  Youtube,
} from "lucide-react";
import {
  ActiveTab,
  ActivityLogEntry,
  AutopilotRunReport,
  AutopilotSettingsState,
  CATEGORIES,
  CRON_PRESETS,
  ChannelProfileSummary,
  DbVideoRecord,
  DeepAnalysisReport,
  INITIAL_SETTINGS,
  PIPELINE_STAGES,
  QUICK_LAUNCH_RECIPES,
  ReadinessState,
  RenderHistoryItem,
  SUBTOPIC_SUGGESTIONS,
  VaultFilter,
  formatRelativeTime,
  getNextCronInfo,
  isJobDone,
  resolveStageIndex,
} from "@/components/autopilot/autopilotData";
import { AutopilotSubPanels } from "@/components/autopilot/AutopilotVaultAndIntelligence";
import { LiveStudioNextDeck } from "@/components/autopilot/LiveStudioNextDeck";
import { NeonOverviewDeck } from "@/components/autopilot/NeonOverviewDeck";
import {
  NeonProUpgradeModal,
  ActiveSubscriptionState,
} from "@/components/autopilot/NeonProUpgradeModal";
import { SUBSCRIPTION_PLANS } from "@/lib/monetization/plans";
import {
  DEFAULT_STUDIO_CUSTOMIZATION,
  FaceAvatarStudioPanel,
  StudioCustomization,
  VideoBasisAndQualityCard,
  VoiceStudioPanel,
} from "@/components/autopilot/AutopilotCreatorStudios";

/* ============================================================================
   1. CONSTANTS
   ============================================================================ */

/** 6:00 PM IST expressed as a UTC cron expression (12:30 UTC). */
const PEAK_IST_CRON = "30 12 * * *";
/** Old default that posted at 11:30 PM IST. We nudge users away from it. */
const OLD_UTC_DEFAULT_CRON = "0 18 * * *";

const STORAGE_KEY_SUBSCRIPTION = "ytauto_pro_subscription_v1";
const STORAGE_KEY_STUDIO = "ytauto_studio_v4_custom";
const STORAGE_KEY_HOW_IT_WORKS = "ytauto_autopilot_howitworks_dismissed_v1";

/** How often we ask the server for the live status of a render. */
const RENDER_POLL_INTERVAL_MS = 3500;
/** How often we quietly refresh the whole dashboard in the background. */
const BACKGROUND_SYNC_INTERVAL_MS = 25000;
/** After this many failed status checks in a row we tell the user. */
const POLL_FAILURE_LIMIT = 4;
/** If progress does not move for this long we flag the render as stuck. */
const STALL_AFTER_MS = 6 * 60 * 1000;

const DURATION_OPTIONS = [30, 45, 60] as const;

const VOICE_TAB = "voice" as ActiveTab;
const FACE_TAB = "face" as ActiveTab;

const FALLBACK_PSYCHOLOGY_PLAN = [
  "Mon (6:00 PM IST): Silent Confidence - 3 Body Language Signs People Notice First",
  "Tue (6:00 PM IST): Dark Psychology - How Subtle Mirroring Builds Instant Trust",
  "Wed (9:00 PM IST): Overthinking Cure - The 5-Second Brain Reset Rule",
  "Thu (6:00 PM IST): First Impression - What People Judge in the First 4 Seconds",
  "Fri (6:00 PM IST): High-Value Boundaries - Saying No Without Explaining Yourself",
  "Sat (11:00 AM IST): Spotlight Effect - Why Your Embarrassing Moments Are Forgotten",
  "Sun (6:00 PM IST): Weekly Recap - 3 Mindset Shifts That Upgrade Your Aura",
];

/** The five steps every video goes through, in plain language. */
const JOURNEY_DEFINITIONS: ReadonlyArray<{
  key: JourneyKey;
  label: string;
  waiting: string;
  active: string;
  done: string;
}> = [
  {
    key: "checks",
    label: "Safety checks",
    waiting: "We confirm your account, credits and settings are ready.",
    active: "Checking your account, credits and settings.",
    done: "Your account passed every check.",
  },
  {
    key: "script",
    label: "Script and queue",
    waiting: "We write the script and add your video to the render queue.",
    active: "Writing the script and adding it to the queue.",
    done: "Script written and video queued.",
  },
  {
    key: "render",
    label: "Video rendering",
    waiting: "We turn the script into a finished vertical video.",
    active: "Building your video. This usually takes a few minutes.",
    done: "The video file is ready.",
  },
  {
    key: "review",
    label: "Your review",
    waiting: "You watch the video and approve it.",
    active: "Waiting for you to approve the video.",
    done: "Approved.",
  },
  {
    key: "publish",
    label: "Publishing",
    waiting: "The approved video is uploaded to your connected account.",
    active: "Uploading to your connected account.",
    done: "Published to your account.",
  },
];

const HOW_IT_WORKS_STEPS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: "Connect your account",
    body: "Link YouTube or Instagram so Autopilot can learn what your audience watches and publish for you.",
  },
  {
    title: "Pick a topic and a time",
    body: "Choose what your videos are about and when they should go out each day. You can change both at any time.",
  },
  {
    title: "Autopilot creates the video",
    body: "It writes a script, records a voice-over, adds visuals and renders a vertical video.",
  },
  {
    title: "You review it",
    body: "Watch the video, read the script and approve it. After your first approval you can switch on automatic publishing.",
  },
  {
    title: "It goes live",
    body: "Approved videos are uploaded to your connected accounts. If anything fails, this page tells you exactly where it stopped.",
  },
];

const TAB_DEFINITIONS: ReadonlyArray<{
  id: ActiveTab;
  label: string;
  hint: string;
  shortcut: string;
}> = [
  { id: "command" as ActiveTab, label: "Overview", hint: "Create videos and watch progress", shortcut: "1" },
  { id: "vault" as ActiveTab, label: "Video Vault", hint: "Every video Autopilot has made", shortcut: "2" },
  { id: "intelligence" as ActiveTab, label: "Channel Insights", hint: "What works on your channel", shortcut: "3" },
  { id: "schedule" as ActiveTab, label: "Schedule and Rules", hint: "When and how videos are made", shortcut: "4" },
  { id: "logs" as ActiveTab, label: "Activity Log", hint: "A history of everything that happened", shortcut: "5" },
  { id: VOICE_TAB, label: "Voice Studio", hint: "Choose the narrator voice", shortcut: "6" },
  { id: FACE_TAB, label: "Face Video", hint: "Add your face to the video", shortcut: "7" },
];

/* ============================================================================
   2. TYPES
   ============================================================================ */

type JourneyKey = "checks" | "script" | "render" | "review" | "publish";
type ProblemStage = JourneyKey | "account" | "settings" | "general";
type ProblemContext =
  | "run"
  | "preflight"
  | "save"
  | "analyze"
  | "approve"
  | "reject"
  | "sync"
  | "recover"
  | "abort"
  | "turnOn"
  | "calendar"
  | "render";
type ProblemAction =
  | "connect"
  | "upgrade"
  | "sync"
  | "retry"
  | "recover"
  | "reconnect"
  | "none";
type StepState = "done" | "current" | "failed" | "waiting" | "skipped";
type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

interface ProblemInfo {
  id: string;
  code: string;
  context: ProblemContext;
  stage: ProblemStage;
  severity: "error" | "warning";
  title: string;
  whatHappened: string;
  nextStep: string;
  action: ProblemAction;
  details: string[];
  retryAfterSec?: number;
  technicalMessage?: string;
  occurredAt: string;
}

interface GuideEntry {
  title: string;
  whatHappened: string;
  nextStep: string;
  stage: ProblemStage;
  action: ProblemAction;
  severity?: "error" | "warning";
}

interface JourneyStep {
  key: JourneyKey;
  label: string;
  state: StepState;
  message: string;
  detail?: string;
  progress?: number;
}

interface LiveJobState {
  status: string;
  stage?: string;
  progress?: number;
  videoUrl?: string;
  errorCode?: string | null;
}

interface PollHealth {
  consecutiveFailures: number;
  lastOkAt: number | null;
  lastProgressAt: number | null;
  lastProgressValue: number | null;
  lastStage: string | null;
  lastHttpStatus: number | null;
}

interface PreviewVideoState {
  id?: string;
  title: string;
  url: string;
  script?: string | null;
  hook?: string | null;
  adminApproved?: boolean;
}

interface PreflightResult {
  canRunNow: boolean;
  blockingReasons: string[];
  warnings: string[];
  estimatedSeconds: number | null;
  checkedAt: string;
  language: string;
  category: string;
  subCategory: string;
  durationSec: number;
}

interface ConnectionStatus {
  connected: boolean;
  name?: string;
  audience?: number;
}

/* ============================================================================
   3. PURE HELPERS
   ============================================================================ */

function settingsFingerprint(s: AutopilotSettingsState): string {
  return JSON.stringify([
    s.category,
    s.subCategory,
    s.language,
    s.cronSchedule,
    Boolean(s.isAutoApprove),
    Boolean(s.isActive),
  ]);
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
}

function clampPercent(value: number | undefined | null): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
}

function formatEstimate(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return "a few minutes";
  if (seconds < 90) return `about ${Math.round(seconds)} seconds`;
  return `about ${Math.max(1, Math.round(seconds / 60))} minutes`;
}

/** Converts a daily UTC cron ("30 12 * * *") to an IST clock time ("18:00"). */
function cronToIstTime(cron: string, fallback = "18:00"): string {
  const match = cron.match(/^(\d+) (\d+) /);
  if (!match) return fallback;
  const total = (Number(match[2]) * 60 + Number(match[1]) + 330) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Converts an IST clock time ("18:00") to a daily UTC cron ("30 12 * * *"). */
function istTimeToCron(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const safeHours = Number.isFinite(hours) ? hours : 18;
  const safeMinutes = Number.isFinite(minutes) ? minutes : 0;
  const total = (safeHours * 60 + safeMinutes - 330 + 1440) % 1440;
  return `${total % 60} ${Math.floor(total / 60)} * * *`;
}

/** "18:30" becomes "6:30 PM". */
function formatClock12(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${display}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function languageLabel(code: string): string {
  switch (code) {
    case "hi":
      return "Hindi";
    case "hinglish":
      return "Hinglish";
    case "en":
      return "English";
    default:
      return code ? code.toUpperCase() : "Not set";
  }
}

function isPublishedVideo(video: DbVideoRecord): boolean {
  return Boolean(video.youtubeUrl) || video.status === "published" || video.status === "live";
}

function isPendingVideo(video: DbVideoRecord): boolean {
  return !video.adminApproved && video.status !== "rejected";
}

function isActiveJobStatus(status: string | undefined): boolean {
  return status === "queued" || status === "active" || status === "processing";
}

function pickJobVideoUrl(job: RenderHistoryItem): string | undefined {
  return (
    job.checkpoint?.videoUrl ||
    job.checkpoint?.result?.videoUrl ||
    job.checkpoint?.result?.outputUrl ||
    undefined
  );
}

function readBlockingReasons(payload: unknown): string[] {
  const root = asRecord(payload);
  const readiness = asRecord(root.readiness);
  const fromReadiness = asStringList(readiness.blockingReasons);
  if (fromReadiness.length > 0) return fromReadiness;
  return asStringList(root.blockingReasons);
}

function downloadTextFile(fileName: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ----------------------------------------------------------------------------
   Payload unwrapping and normalising. The API sometimes returns the list at the
   top level and sometimes under "data" or a named key, so we accept all shapes.
   ---------------------------------------------------------------------------- */

function unwrapArrayPayload<T = Record<string, unknown>>(raw: unknown, candidateKeys: string[]): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;

  for (const key of candidateKeys) {
    if (Array.isArray(obj[key])) return obj[key] as T[];
  }
  if (obj.data && typeof obj.data === "object") {
    const dataObj = obj.data as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    for (const key of candidateKeys) {
      if (Array.isArray(dataObj[key])) return dataObj[key] as T[];
    }
  }
  return [];
}

function normalizeDbVideoRecord(raw: Record<string, unknown>, idx: number): DbVideoRecord {
  const checkpoint =
    raw.checkpoint && typeof raw.checkpoint === "object"
      ? (raw.checkpoint as Record<string, unknown>)
      : undefined;
  const result =
    checkpoint?.result && typeof checkpoint.result === "object"
      ? (checkpoint.result as Record<string, unknown>)
      : undefined;

  const resolvedUrl = String(
    raw.videoFileUrl ||
      raw.cloudUrl ||
      raw.videoUrl ||
      raw.outputUrl ||
      checkpoint?.videoUrl ||
      result?.videoUrl ||
      result?.outputUrl ||
      ""
  ).trim();

  const resolvedYoutubeUrl = String(
    raw.youtubeUrl || (raw.youtubeVideoId ? `https://www.youtube.com/watch?v=${raw.youtubeVideoId}` : "")
  ).trim();

  const resolvedStatus = String(
    raw.status || (raw.adminApproved ? "approved" : "pending-approval")
  ).toLowerCase();

  return {
    ...(raw as unknown as DbVideoRecord),
    id: String(raw.id || raw._id || `vid-${idx + 1}`),
    title: String(raw.title || raw.topic || checkpoint?.title || `Autopilot video ${idx + 1}`),
    topic: String(raw.topic || raw.title || "Autopilot generated"),
    subCategory: String(raw.subCategory || raw.category || "shorts"),
    script: (raw.script || raw.description || checkpoint?.script || null) as string | null,
    hook: (raw.hook || checkpoint?.hook || null) as string | null,
    videoFileUrl: resolvedUrl || null,
    youtubeUrl: resolvedYoutubeUrl || null,
    status: resolvedStatus,
    adminApproved: Boolean(
      raw.adminApproved ||
        resolvedStatus === "approved" ||
        resolvedStatus === "published" ||
        resolvedStatus === "live"
    ),
    createdAt: String(raw.createdAt || raw.uploadedAt || raw.updatedAt || ""),
  };
}

function normalizeRenderJobRecord(raw: Record<string, unknown>, idx: number): RenderHistoryItem {
  const checkpoint =
    raw.checkpoint && typeof raw.checkpoint === "object"
      ? (raw.checkpoint as Record<string, unknown>)
      : {};
  const meta = raw.meta && typeof raw.meta === "object" ? (raw.meta as Record<string, unknown>) : {};

  return {
    ...(raw as unknown as RenderHistoryItem),
    id: String(raw.id || raw.jobId || `job-${idx + 1}`),
    status: String(raw.status || raw.state || "queued"),
    stage: String(raw.stage || raw.currentStage || "rendering"),
    progress:
      typeof raw.progress === "number" ? raw.progress : isJobDone(String(raw.status)) ? 100 : 25,
    createdAt: String(raw.createdAt || raw.updatedAt || new Date().toISOString()),
    errorCode: (raw.errorCode || raw.error || null) as string | null,
    checkpoint: {
      ...checkpoint,
      source: String(checkpoint.source || raw.source || meta.source || "autopilot"),
      title: String(checkpoint.title || raw.title || meta.title || ""),
      topic: String(checkpoint.topic || raw.topic || meta.topic || ""),
      videoUrl: String(checkpoint.videoUrl || raw.videoUrl || raw.outputUrl || raw.videoFileUrl || ""),
    },
  };
}

/** Keeps only Autopilot renders, but falls back to everything so the list is never empty by mistake. */
function selectAutopilotJobs(rows: RenderHistoryItem[]): RenderHistoryItem[] {
  const autopilotOnly = rows.filter((job) => {
    const source = String(job.checkpoint?.source || "").toLowerCase();
    return !source || source.includes("autopilot") || source.includes("studio");
  });
  return (autopilotOnly.length > 0 ? autopilotOnly : rows).slice(0, 20);
}

/* ============================================================================
   4. API HELPER AND THE PLAIN-ENGLISH PROBLEM GUIDE
   ============================================================================ */

/**
 * An error that keeps everything the server told us, so the page can explain
 * the problem properly instead of showing one vague sentence.
 */
class ApiFailure extends Error {
  code: string;
  status: number;
  retryAfterSec?: number;
  blockingReasons: string[];
  runId?: string;
  requestId?: string;
  serverMessage: string;

  constructor(init: {
    code: string;
    status: number;
    message: string;
    retryAfterSec?: number;
    blockingReasons?: string[];
    runId?: string;
    requestId?: string;
  }) {
    super(init.message);
    this.name = "ApiFailure";
    this.code = init.code;
    this.status = init.status;
    this.serverMessage = init.message;
    this.retryAfterSec = init.retryAfterSec;
    this.blockingReasons = init.blockingReasons ?? [];
    this.runId = init.runId;
    this.requestId = init.requestId;
  }
}

function codeFromStatus(status: number): string {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 402) return "INSUFFICIENT_CREDITS";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "SERVER_ERROR";
  return "REQUEST_FAILED";
}

/**
 * Calls an API route and throws an ApiFailure when anything goes wrong:
 * no internet, a non-2xx status, or a body that says `ok: false`.
 */
async function callApi<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit,
  options?: { expectBody?: boolean }
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiFailure({
      code: "NETWORK_ERROR",
      status: 0,
      message: "The request could not reach the server.",
    });
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const body = asRecord(payload);

  if (!response.ok || body.ok === false) {
    const headerRetry = Number(response.headers.get("Retry-After"));
    throw new ApiFailure({
      code: typeof body.code === "string" ? body.code : codeFromStatus(response.status),
      status: response.status,
      message: typeof body.error === "string" ? body.error : `The request failed (${response.status}).`,
      retryAfterSec:
        typeof body.retryAfterSec === "number"
          ? body.retryAfterSec
          : Number.isFinite(headerRetry) && headerRetry > 0
          ? headerRetry
          : undefined,
      blockingReasons: readBlockingReasons(body),
      runId: typeof body.runId === "string" ? body.runId : undefined,
      requestId: typeof body.requestId === "string" ? body.requestId : undefined,
    });
  }

  if (payload === null && options?.expectBody) {
    throw new ApiFailure({
      code: "EMPTY_RESPONSE",
      status: response.status,
      message: "The server answered without any data.",
    });
  }
  return (payload ?? {}) as T;
}

/* ----------------------------------------------------------------------------
   Guide: one entry per error code the API can return.
   Every entry says what happened, what to do next, and which step it belongs to.
   ---------------------------------------------------------------------------- */

const PROBLEM_GUIDES: Record<string, GuideEntry> = {
  UNAUTHORIZED: {
    title: "You have been signed out",
    whatHappened: "Your login session ended, so the request was not accepted.",
    nextStep: "Refresh the page and sign in again. Nothing was lost.",
    stage: "account",
    action: "sync",
  },
  NETWORK_ERROR: {
    title: "We could not reach the server",
    whatHappened: "Your device could not connect. This is usually a short internet drop.",
    nextStep: "Check your connection, then try again.",
    stage: "general",
    action: "retry",
    severity: "warning",
  },
  INVALID_JSON: {
    title: "The request was not readable",
    whatHappened: "The page sent data in a format the server could not read.",
    nextStep: "Refresh the page and try again. If it keeps happening, contact support with the request ID below.",
    stage: "checks",
    action: "sync",
  },
  INVALID_PARAMETERS: {
    title: "One of the options is not valid",
    whatHappened: "The topic, language or length you picked was rejected.",
    nextStep: "Open Run options, choose a length of 30, 45 or 60 seconds, and try again.",
    stage: "checks",
    action: "retry",
  },
  RATE_LIMITED: {
    title: "Please wait a moment",
    whatHappened: "A video was just started, so we pause for a few seconds to stop accidental double runs.",
    nextStep: "Wait for the timer to finish, then start again.",
    stage: "checks",
    action: "none",
    severity: "warning",
  },
  PREFLIGHT_FAILED: {
    title: "The safety checks did not finish",
    whatHappened: "We could not complete the checks that run before a video starts. No credits were used.",
    nextStep: "Try again in a minute. If it repeats, press Sync to reload your account data.",
    stage: "checks",
    action: "retry",
  },
  PREFLIGHT_BLOCKED: {
    title: "Autopilot cannot start a video yet",
    whatHappened: "One or more safety checks did not pass. No credits were used.",
    nextStep: "Fix the items listed below, then start again.",
    stage: "checks",
    action: "sync",
  },
  INSUFFICIENT_CREDITS: {
    title: "You are out of credits",
    whatHappened: "Creating a video needs credits and your balance is too low.",
    nextStep: "Upgrade your plan or add credits, then start again.",
    stage: "checks",
    action: "upgrade",
  },
  INCIDENT_BLOCKED: {
    title: "Autopilot is paused for safety",
    whatHappened: "A safety incident is open on your account, so new videos are blocked.",
    nextStep: "Read the incident details on this page. Autopilot resumes once it is resolved.",
    stage: "checks",
    action: "sync",
  },
  FORBIDDEN: {
    title: "This action is not allowed",
    whatHappened: "Your account does not have permission to do this.",
    nextStep: "Check that you are signed in to the right account. Contact support if this looks wrong.",
    stage: "general",
    action: "none",
  },
  NO_CONNECTED_PLATFORM: {
    title: "No account is connected",
    whatHappened: "Autopilot needs YouTube or Instagram connected before it can create or publish videos.",
    nextStep: "Connect an account in the Connected accounts section, then start again.",
    stage: "checks",
    action: "connect",
  },
  JOB_IN_PROGRESS: {
    title: "A video is already being made",
    whatHappened: "Only one video can render at a time unless you allow several.",
    nextStep: "Wait for the current video to finish, or turn on Create several videos at once in Run options.",
    stage: "checks",
    action: "none",
    severity: "warning",
  },
  AUTOPILOT_PAUSED: {
    title: "Autopilot is paused",
    whatHappened: "Automatic runs are switched off for your account right now.",
    nextStep: "Turn Autopilot on from the main switch, then start again.",
    stage: "checks",
    action: "none",
  },
  AUTOPILOT_PIPELINE_ERROR: {
    title: "We could not write or queue your video",
    whatHappened: "The checks passed, but the script or the render queue step failed.",
    nextStep: "Try again. If it fails twice, change the topic slightly or contact support with the run ID below.",
    stage: "script",
    action: "retry",
  },
  AUTOPILOT_RUN_FAILED: {
    title: "We could not start your video",
    whatHappened: "Something unexpected stopped the run before the video was queued. No render was started.",
    nextStep: "Try again in a minute. You can start right away because the cooldown was released.",
    stage: "script",
    action: "retry",
  },
  READINESS_CHECK_FAILED: {
    title: "We could not read your Autopilot status",
    whatHappened: "The status check failed on our side.",
    nextStep: "Press Sync to reload the page data.",
    stage: "checks",
    action: "sync",
  },
  STALE_RECOVERY_FAILED: {
    title: "We could not recover the stuck video",
    whatHappened: "The recovery request did not go through.",
    nextStep: "Try again. If the video stays stuck for more than 15 minutes, contact support with the job ID.",
    stage: "render",
    action: "recover",
  },
  JOB_ABORT_FAILED: {
    title: "We could not cancel the render",
    whatHappened: "The cancel request did not go through.",
    nextStep: "Try again in a moment.",
    stage: "render",
    action: "retry",
  },
  MISSING_JOB_ID: {
    title: "No video was selected",
    whatHappened: "The page did not say which render to cancel.",
    nextStep: "Refresh the page and try again.",
    stage: "render",
    action: "sync",
  },
  SERVER_ERROR: {
    title: "Something went wrong on our side",
    whatHappened: "The server hit an unexpected error. Your data is safe.",
    nextStep: "Wait a minute and try again.",
    stage: "general",
    action: "retry",
  },
  NOT_FOUND: {
    title: "We could not find that item",
    whatHappened: "The video or job no longer exists. It may have been deleted.",
    nextStep: "Press Sync to reload your videos.",
    stage: "general",
    action: "sync",
  },
  CONFLICT: {
    title: "That action clashes with something in progress",
    whatHappened: "Another job or change is already running for your account.",
    nextStep: "Wait for it to finish, then try again.",
    stage: "general",
    action: "none",
    severity: "warning",
  },
  EMPTY_RESPONSE: {
    title: "The server sent back nothing",
    whatHappened: "The request went through but the answer was empty, so we cannot confirm it worked.",
    nextStep: "Press Sync to check the current state before trying again.",
    stage: "general",
    action: "sync",
  },
  REQUEST_FAILED: {
    title: "The request did not work",
    whatHappened: "The server refused the request.",
    nextStep: "Try again. If it keeps failing, contact support with the details below.",
    stage: "general",
    action: "retry",
  },
};

const CONTEXT_FALLBACKS: Record<ProblemContext, { title: string; stage: ProblemStage }> = {
  run: { title: "We could not start your video", stage: "script" },
  preflight: { title: "The readiness check failed", stage: "checks" },
  save: { title: "Your settings were not saved", stage: "settings" },
  analyze: { title: "We could not analyze your channel", stage: "account" },
  approve: { title: "We could not approve this video", stage: "review" },
  reject: { title: "We could not reject this video", stage: "review" },
  sync: { title: "The dashboard could not fully refresh", stage: "general" },
  recover: { title: "We could not recover the video", stage: "render" },
  abort: { title: "We could not cancel the render", stage: "render" },
  turnOn: { title: "Autopilot was not switched on", stage: "settings" },
  calendar: { title: "The content plan is not ready", stage: "general" },
  render: { title: "The video stopped while rendering", stage: "render" },
};

function makeProblemId(): string {
  return `problem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildProblem(
  guide: GuideEntry,
  context: ProblemContext,
  extras: {
    code: string;
    details?: string[];
    retryAfterSec?: number;
    technicalMessage?: string;
  }
): ProblemInfo {
  return {
    id: makeProblemId(),
    code: extras.code,
    context,
    stage: guide.stage,
    severity: guide.severity ?? "error",
    title: guide.title,
    whatHappened: guide.whatHappened,
    nextStep: guide.nextStep,
    action: guide.action,
    details: extras.details ?? [],
    retryAfterSec: extras.retryAfterSec,
    technicalMessage: extras.technicalMessage,
    occurredAt: new Date().toISOString(),
  };
}

/** Turns any thrown value into a problem the user can understand and act on. */
function describeProblem(error: unknown, context: ProblemContext): ProblemInfo {
  if (error instanceof ApiFailure) {
    const known = PROBLEM_GUIDES[error.code];
    const fallback = CONTEXT_FALLBACKS[context];
    const guide: GuideEntry = known ?? {
      title: fallback.title,
      whatHappened: error.serverMessage || "The server could not complete the request.",
      nextStep: "Try again. If the problem continues, contact support with the details below.",
      stage: fallback.stage,
      action: "retry",
    };

    const details: string[] = [...error.blockingReasons];
    if (
      error.serverMessage &&
      !details.includes(error.serverMessage) &&
      error.serverMessage !== guide.whatHappened
    ) {
      details.push(error.serverMessage);
    }
    if (error.retryAfterSec) {
      details.push(`You can try again in ${error.retryAfterSec} seconds.`);
    }
    if (error.runId) details.push(`Run ID: ${error.runId}`);
    if (error.requestId) details.push(`Request ID: ${error.requestId}`);

    return buildProblem(guide, context, {
      code: error.code,
      details,
      retryAfterSec: error.retryAfterSec,
      technicalMessage: `${error.code} (HTTP ${error.status || "no response"})`,
    });
  }

  const fallback = CONTEXT_FALLBACKS[context];
  const message = error instanceof Error ? error.message : "";
  return buildProblem(
    {
      title: fallback.title,
      whatHappened: "Something unexpected happened on this page.",
      nextStep: "Try again. If it keeps happening, refresh the page.",
      stage: fallback.stage,
      action: "retry",
    },
    context,
    {
      code: "UNEXPECTED",
      details: message ? [message] : [],
      technicalMessage: message || undefined,
    }
  );
}

/** A simple problem that is not tied to an API call. */
function simpleProblem(
  context: ProblemContext,
  title: string,
  whatHappened: string,
  nextStep: string,
  options?: { action?: ProblemAction; severity?: "error" | "warning"; stage?: ProblemStage; details?: string[] }
): ProblemInfo {
  return buildProblem(
    {
      title,
      whatHappened,
      nextStep,
      stage: options?.stage ?? CONTEXT_FALLBACKS[context].stage,
      action: options?.action ?? "none",
      severity: options?.severity,
    },
    context,
    { code: "LOCAL", details: options?.details }
  );
}

/**
 * Explains a failed render job. The error code comes from the render worker and
 * is not always friendly, so we match on keywords and place the failure on the
 * right step of the journey (rendering or publishing).
 */
function explainRenderFailure(code: string | null | undefined, stageLabel: string | undefined): GuideEntry {
  const raw = String(code || "").toLowerCase();
  const where = stageLabel ? ` while it was on "${stageLabel}"` : "";

  if (/upload|publish|youtube|instagram|oauth|token|channel|permission/.test(raw)) {
    return {
      title: "The video was made but the upload failed",
      whatHappened: `Your video was rendered, but sending it to your account did not work${where}.`,
      nextStep: "Reconnect your account, then publish the video again from the Video Vault.",
      stage: "publish",
      action: "reconnect",
    };
  }
  if (/credit|balance|payment|billing/.test(raw)) {
    return {
      title: "The render stopped because credits ran out",
      whatHappened: `Your credit balance was too low to finish the video${where}.`,
      nextStep: "Upgrade your plan or add credits, then start a new video.",
      stage: "render",
      action: "upgrade",
    };
  }
  if (/quota|limit|rate|throttle|too_many/.test(raw)) {
    return {
      title: "A usage limit was reached",
      whatHappened: `One of the services we rely on asked us to slow down${where}.`,
      nextStep: "Wait about 10 minutes and start a new video.",
      stage: "render",
      action: "retry",
    };
  }
  if (/timeout|timed_out|timed out|stall|deadline/.test(raw)) {
    return {
      title: "Rendering took too long",
      whatHappened: `The video did not finish in time${where}.`,
      nextStep: "Start a new video. A shorter length such as 30 seconds renders faster.",
      stage: "render",
      action: "retry",
    };
  }
  if (/voice|tts|speech|audio|narrat/.test(raw)) {
    return {
      title: "The voice-over could not be created",
      whatHappened: `The narrator voice failed${where}.`,
      nextStep: "Open Voice Studio and pick a different voice, then start again.",
      stage: "render",
      action: "retry",
    };
  }
  if (/script|prompt|llm|model|topic/.test(raw)) {
    return {
      title: "The script could not be written",
      whatHappened: `The script step failed${where}.`,
      nextStep: "Try a slightly different topic, then start again.",
      stage: "script",
      action: "retry",
    };
  }
  if (/network|fetch|econn|socket|dns|unreachable/.test(raw)) {
    return {
      title: "A connection problem stopped the render",
      whatHappened: `Our servers lost connection to a service${where}.`,
      nextStep: "Start the video again. This is usually temporary.",
      stage: "render",
      action: "retry",
    };
  }
  return {
    title: "The video stopped before it was finished",
    whatHappened: `Rendering failed${where}.${code ? ` The system reported: ${code}.` : ""}`,
    nextStep: "Start a new video. If this happens again, contact support with the job ID.",
    stage: "render",
    action: "retry",
  };
}

function problemFromRenderFailure(
  code: string | null | undefined,
  stageLabel: string | undefined,
  jobId: string,
  progress: number | undefined
): ProblemInfo {
  const guide = explainRenderFailure(code, stageLabel);
  const details: string[] = [];
  if (typeof progress === "number") details.push(`The video reached ${clampPercent(progress)}% before it stopped.`);
  details.push(`Job ID: ${jobId}`);
  if (code) details.push(`System code: ${code}`);
  return buildProblem(guide, "render", {
    code: code || "RENDER_ERROR",
    details,
    technicalMessage: code || undefined,
  });
}

/* ============================================================================
   5. JOURNEY BUILDER
   Shows how far a video got and exactly where it stopped.
   ============================================================================ */

interface JourneyInput {
  running: boolean;
  runProblem: ProblemInfo | null;
  runReport: AutopilotRunReport | null;
  live: LiveJobState | null;
  video: DbVideoRecord | null;
  autoPublish: boolean;
  renderStageLabel?: string;
  stalled: boolean;
  connectionLost: boolean;
}

function buildJourney(input: JourneyInput): JourneyStep[] {
  const { running, runProblem, runReport, live, video, autoPublish, renderStageLabel, stalled, connectionLost } =
    input;

  const failedAt: JourneyKey | null = (() => {
    if (runProblem && ["checks", "script", "render", "review", "publish"].includes(runProblem.stage)) {
      return runProblem.stage as JourneyKey;
    }
    if (live?.status === "failed") {
      const guide = explainRenderFailure(live.errorCode, renderStageLabel);
      return guide.stage === "publish" ? "publish" : guide.stage === "script" ? "script" : "render";
    }
    if (video && /fail|error/.test(video.status || "")) return "publish";
    return null;
  })();

  const order: JourneyKey[] = ["checks", "script", "render", "review", "publish"];
  const failedIndex = failedAt ? order.indexOf(failedAt) : -1;

  const renderDone = Boolean(live && isJobDone(live.status));
  const renderFailed = live?.status === "failed" && failedAt === "render";
  const published = Boolean(video && isPublishedVideo(video));
  const approved = Boolean(video?.adminApproved);
  const hasStarted = running || Boolean(runReport) || Boolean(runProblem);

  const steps: JourneyStep[] = JOURNEY_DEFINITIONS.map((definition, index) => {
    let state: StepState = "waiting";
    let message = definition.waiting;
    let detail: string | undefined;
    let progress: number | undefined;

    if (!hasStarted) {
      return { key: definition.key, label: definition.label, state, message };
    }

    if (failedIndex >= 0 && index === failedIndex) {
      state = "failed";
      message = "This is where the video stopped.";
    } else if (failedIndex >= 0 && index > failedIndex) {
      state = "waiting";
      message = "Not reached. This step did not start.";
    } else {
      switch (definition.key) {
        case "checks": {
          state = running ? "current" : "done";
          message = running ? definition.active : definition.done;
          break;
        }
        case "script": {
          if (running) {
            state = "waiting";
            message = "Starts as soon as the checks finish.";
          } else {
            state = runReport ? "done" : "waiting";
            message = runReport ? definition.done : definition.waiting;
          }
          break;
        }
        case "render": {
          if (!runReport) {
            state = "waiting";
          } else if (renderDone) {
            state = "done";
            message = definition.done;
          } else {
            state = "current";
            progress = clampPercent(live?.progress);
            message = live ? definition.active : "Waiting for the first update from the render queue.";
            if (renderStageLabel) detail = `Now working on: ${renderStageLabel}`;
            if (stalled) detail = "Progress has not moved for several minutes. See the options below.";
            if (connectionLost) detail = "We lost contact with the render service. We keep trying.";
          }
          break;
        }
        case "review": {
          if (!renderDone) {
            state = "waiting";
          } else if (approved || published) {
            state = "done";
            message = definition.done;
          } else if (autoPublish) {
            state = "skipped";
            message = "Skipped. Direct Auto-Publish is on, so no review is needed.";
          } else {
            state = "current";
            message = definition.active;
          }
          break;
        }
        case "publish": {
          if (published) {
            state = "done";
            message = definition.done;
            detail = video?.youtubeUrl ? "Live on YouTube." : undefined;
          } else if (renderDone && (approved || autoPublish)) {
            state = "current";
            message = definition.active;
          } else {
            state = "waiting";
          }
          break;
        }
        default:
          break;
      }
    }

    if (state === "failed") {
      if (runProblem && runProblem.stage === definition.key) {
        detail = runProblem.title;
      } else if (live?.status === "failed") {
        const guide = explainRenderFailure(live.errorCode, renderStageLabel);
        detail = guide.title;
        if (renderFailed && typeof live.progress === "number") {
          progress = clampPercent(live.progress);
        }
      } else if (video) {
        detail = "The upload did not finish.";
      }
    }

    return { key: definition.key, label: definition.label, state, message, detail, progress };
  });

  return steps;
}

/** Finds the vault video that belongs to the run that is currently on screen. */
function findVideoForRun(
  videos: DbVideoRecord[],
  runReport: AutopilotRunReport | null,
  runStartedAt: number | null
): DbVideoRecord | null {
  if (!runReport) return null;
  const wantedTitle = String(runReport.title || "").trim().toLowerCase();
  if (wantedTitle) {
    const byTitle = videos.find((video) => (video.title || "").trim().toLowerCase() === wantedTitle);
    if (byTitle) return byTitle;
  }
  if (runStartedAt) {
    const newer = videos
      .filter((video) => new Date(video.createdAt).getTime() >= runStartedAt - 60_000)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (newer.length > 0) return newer[0];
  }
  return null;
}

/** Same idea for a single row in the render history. */
function buildJobTrail(job: RenderHistoryItem): {
  label: string;
  state: StepState;
}[] {
  const currentIdx = resolveStageIndex(job.stage, job.status, job.progress);
  const done = isJobDone(job.status);
  const failed = job.status === "failed";
  return PIPELINE_STAGES.map((stage, idx) => {
    let state: StepState = "waiting";
    if (done || currentIdx > idx) state = "done";
    else if (currentIdx === idx) state = failed ? "failed" : "current";
    return { label: stage.label, state };
  });
}

/* ============================================================================
   6. SMALL UI BUILDING BLOCKS
   ============================================================================ */

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300";

const TONE_PILL: Record<Tone, string> = {
  neutral: "border-white/10 bg-white/5 text-slate-300",
  success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  warning: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  danger: "border-rose-400/35 bg-rose-400/10 text-rose-200",
  info: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  accent: "border-violet-400/30 bg-violet-400/10 text-violet-200",
};

const TONE_BAR: Record<Tone, string> = {
  neutral: "bg-slate-400",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  danger: "bg-rose-400",
  info: "bg-sky-400",
  accent: "bg-violet-400",
};

const TONE_PANEL: Record<Tone, string> = {
  neutral: "border-white/10 bg-[#15132a]",
  success: "border-emerald-400/25 bg-[#10211f]",
  warning: "border-amber-400/25 bg-[#241d10]",
  danger: "border-rose-400/30 bg-[#2a1220]",
  info: "border-sky-400/25 bg-[#101d2b]",
  accent: "border-violet-400/25 bg-[#1c1535]",
};

const INPUT_CLASS =
  "w-full rounded-lg border border-white/15 bg-[#0d0b1c] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/30 disabled:opacity-60";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
type ButtonSize = "sm" | "md" | "lg";

function btnClass(variant: ButtonVariant, size: ButtonSize, extra?: string): string {
  const sizes: Record<ButtonSize, string> = {
    sm: "px-3 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2.5 text-sm gap-2",
    lg: "px-5 py-3 text-sm gap-2",
  };
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-[#ffb21a] text-[#241500] hover:bg-[#ffc24d] font-bold",
    secondary: "border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 font-semibold",
    ghost: "text-slate-300 hover:bg-white/5 hover:text-white font-semibold",
    danger: "border border-rose-400/40 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25 font-semibold",
    success: "bg-emerald-500 text-emerald-950 hover:bg-emerald-400 font-bold",
  };
  return cx(
    "inline-flex items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    FOCUS_RING,
    sizes[size],
    variants[variant],
    extra
  );
}

interface BtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

function Btn({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  children,
  className,
  disabled,
  type = "button",
  ...rest
}: BtnProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={btnClass(variant, size, className)}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
    </button>
  );
}

function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden="true" className={cx("animate-spin motion-reduce:animate-none", className)} />;
}

function Pill({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        TONE_PILL[tone],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}

function Meter({
  value,
  tone = "info",
  label,
  className,
}: {
  value: number;
  tone?: Tone;
  label: string;
  className?: string;
}) {
  const percent = clampPercent(value);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cx("h-2 w-full overflow-hidden rounded-full bg-white/10", className)}
    >
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", TONE_BAR[tone])}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function Panel({
  title,
  subtitle,
  icon,
  action,
  tone = "neutral",
  className,
  id,
  children,
}: {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  tone?: Tone;
  className?: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cx("rounded-2xl border p-5 sm:p-6", TONE_PANEL[tone], className)}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                {icon}
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 px-6 py-8 text-center">
      {icon && <div className="text-slate-500">{icon}</div>}
      <div className="text-sm font-semibold text-white">{title}</div>
      <p className="max-w-sm text-sm leading-relaxed text-slate-400">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

function Banner({
  tone,
  title,
  onDismiss,
  children,
}: {
  tone: "success" | "info" | "warning";
  title?: string;
  onDismiss?: () => void;
  children: React.ReactNode;
}) {
  const icon =
    tone === "success" ? (
      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
    ) : tone === "warning" ? (
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
    ) : (
      <Info aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
    );
  return (
    <div
      role="status"
      className={cx(
        "flex items-start justify-between gap-3 rounded-xl border p-4 text-sm",
        TONE_PANEL[tone],
        tone === "success" && "text-emerald-100",
        tone === "warning" && "text-amber-100",
        tone === "info" && "text-sky-100"
      )}
    >
      <div className="flex items-start gap-3">
        {icon}
        <div className="leading-relaxed">
          {title && <div className="font-bold text-white">{title}</div>}
          {children}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={cx("rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white", FOCUS_RING)}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function FieldLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-slate-100">
        {children}
      </label>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{hint}</p>}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-white">{label}</div>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "border-emerald-300/60 bg-emerald-500" : "border-white/20 bg-white/10",
          FOCUS_RING
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 rounded-full bg-white shadow transition-all",
            checked ? "left-[22px]" : "left-0.5"
          )}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex gap-1.5 rounded-lg bg-black/30 p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cx(
              "flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
              selected ? "bg-[#ffb21a] text-[#241500]" : "text-slate-300 hover:bg-white/10 hover:text-white",
              FOCUS_RING
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The round marker used by every step list on this page. */
function StepGlyph({ state, size = "md" }: { state: StepState; size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-5 w-5" : "h-7 w-7";
  const icon = size === "sm" ? "h-3 w-3" : "h-4 w-4";
  if (state === "done") {
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-emerald-500 text-emerald-950", box)}>
        <Check aria-hidden="true" className={icon} />
        <span className="sr-only">Done</span>
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-950", box)}>
        <Spinner className={icon} />
        <span className="sr-only">In progress</span>
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-rose-500 text-white", box)}>
        <X aria-hidden="true" className={icon} />
        <span className="sr-only">Stopped here</span>
      </span>
    );
  }
  if (state === "skipped") {
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full border border-sky-300/50 text-sky-200", box)}>
        <CircleDot aria-hidden="true" className={icon} />
        <span className="sr-only">Skipped</span>
      </span>
    );
  }
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full border border-white/20 text-slate-500", box)}>
      <span className="sr-only">Waiting</span>
    </span>
  );
}

function stateTone(state: StepState): Tone {
  switch (state) {
    case "done":
      return "success";
    case "current":
      return "warning";
    case "failed":
      return "danger";
    case "skipped":
      return "info";
    default:
      return "neutral";
  }
}

function jobStatusPill(status: string, progress?: number): { tone: Tone; label: string } {
  if (isJobDone(status)) return { tone: "success", label: "Complete" };
  if (status === "failed") return { tone: "danger", label: "Failed" };
  if (status === "queued") return { tone: "info", label: "Waiting in queue" };
  const pct = typeof progress === "number" ? ` (${clampPercent(progress)}%)` : "";
  return { tone: "warning", label: `In progress${pct}` };
}

function videoStatusPill(video: DbVideoRecord): { tone: Tone; label: string } {
  if (isPublishedVideo(video)) return { tone: "success", label: "Published" };
  if (video.status === "rejected") return { tone: "danger", label: "Rejected" };
  if (/fail|error/.test(video.status || "")) return { tone: "danger", label: "Upload failed" };
  if (video.adminApproved) return { tone: "info", label: "Approved" };
  return { tone: "warning", label: "Needs your review" };
}

/* ============================================================================
   7. FEATURE SECTIONS
   ============================================================================ */

/* ----------------------------------------------------------------------------
   Problem card: what happened, where it stopped, what to do next.
   ---------------------------------------------------------------------------- */

function stageDisplayName(stage: ProblemStage): string {
  const journey = JOURNEY_DEFINITIONS.find((item) => item.key === stage);
  if (journey) return journey.label;
  if (stage === "account") return "Your account";
  if (stage === "settings") return "Settings";
  return "General";
}

function buildProblemReport(problem: ProblemInfo): string {
  return [
    `Problem: ${problem.title}`,
    `Where it stopped: ${stageDisplayName(problem.stage)}`,
    `What happened: ${problem.whatHappened}`,
    `What to do: ${problem.nextStep}`,
    ...problem.details.map((line) => `- ${line}`),
    `Code: ${problem.code}`,
    problem.technicalMessage ? `Technical: ${problem.technicalMessage}` : "",
    `Time: ${problem.occurredAt}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function ProblemCard({
  problem,
  cooldownSec,
  busy,
  onDismiss,
  onAction,
}: {
  problem: ProblemInfo;
  cooldownSec: number;
  busy: boolean;
  onDismiss: () => void;
  onAction: (action: ProblemAction) => void;
}) {
  const [copied, setCopied] = useState(false);
  const isWarning = problem.severity === "warning";
  const isJourneyStage = JOURNEY_DEFINITIONS.some((item) => item.key === problem.stage);

  function copyReport() {
    void navigator.clipboard?.writeText(buildProblemReport(problem));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      role="alert"
      className={cx(
        "rounded-2xl border p-5",
        isWarning ? TONE_PANEL.warning : TONE_PANEL.danger
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {isWarning ? (
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
          ) : (
            <XCircle aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-rose-300" />
          )}
          <div>
            <h3 className="text-base font-bold text-white">{problem.title}</h3>
            {isJourneyStage && (
              <p className="mt-1 text-xs font-semibold text-slate-300">
                Stopped at: {stageDisplayName(problem.stage)}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss this problem"
          className={cx("rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white", FOCUS_RING)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold text-slate-300">What happened</dt>
          <dd className="mt-1 text-sm leading-relaxed text-slate-100">{problem.whatHappened}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-slate-300">What to do next</dt>
          <dd className="mt-1 text-sm leading-relaxed text-slate-100">{problem.nextStep}</dd>
        </div>
      </dl>

      {problem.details.length > 0 && (
        <ul className="mt-4 space-y-1.5 rounded-lg bg-black/25 p-3 text-sm text-slate-200">
          {problem.details.map((line, index) => (
            <li key={`${index}-${line}`} className="flex gap-2 leading-relaxed">
              <ChevronRight aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span className="min-w-0 break-words">{line}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(problem.action === "connect" || problem.action === "reconnect") && (
          <>
            <a href="/api/auth/youtube" className={btnClass("primary", "sm")}>
              <Youtube aria-hidden="true" className="h-4 w-4" />
              {problem.action === "reconnect" ? "Reconnect YouTube" : "Connect YouTube"}
            </a>
            <a href="/api/instagram?action=connect" className={btnClass("secondary", "sm")}>
              <Instagram aria-hidden="true" className="h-4 w-4" />
              {problem.action === "reconnect" ? "Reconnect Instagram" : "Connect Instagram"}
            </a>
          </>
        )}
        {problem.action === "upgrade" && (
          <Btn variant="primary" size="sm" onClick={() => onAction("upgrade")}>
            See plans and credits
          </Btn>
        )}
        {problem.action === "sync" && (
          <Btn variant="primary" size="sm" loading={busy} icon={<RefreshCw className="h-4 w-4" />} onClick={() => onAction("sync")}>
            Reload my data
          </Btn>
        )}
        {problem.action === "retry" && (
          <Btn
            variant="primary"
            size="sm"
            disabled={cooldownSec > 0}
            loading={busy}
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => onAction("retry")}
          >
            {cooldownSec > 0 ? `Try again in ${cooldownSec}s` : "Try again"}
          </Btn>
        )}
        {problem.action === "recover" && (
          <Btn variant="primary" size="sm" loading={busy} onClick={() => onAction("recover")}>
            Recover the stuck video
          </Btn>
        )}
        {problem.action === "none" && cooldownSec > 0 && (
          <Pill tone="warning" icon={<Timer aria-hidden="true" className="h-3.5 w-3.5" />}>
            You can start again in {cooldownSec}s
          </Pill>
        )}
        <Btn
          variant="ghost"
          size="sm"
          icon={copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
          onClick={copyReport}
        >
          {copied ? "Copied" : "Copy details for support"}
        </Btn>
      </div>

      {problem.technicalMessage && (
        <details className="mt-3 text-xs text-slate-400">
          <summary className={cx("cursor-pointer rounded font-semibold text-slate-300", FOCUS_RING)}>
            Technical details
          </summary>
          <p className="mt-1.5 break-words font-mono">{problem.technicalMessage}</p>
        </details>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Journey tracker: the five steps of a video and where it is right now.
   ---------------------------------------------------------------------------- */

function summarizeJourney(steps: JourneyStep[]): { tone: Tone; text: string } {
  const total = steps.length;
  const failedIndex = steps.findIndex((step) => step.state === "failed");
  if (failedIndex >= 0) {
    const failed = steps[failedIndex];
    return {
      tone: "danger",
      text:
        failedIndex === 0
          ? `Stopped at step 1 of ${total}: ${failed.label}. Nothing was created and no credits were used.`
          : `Stopped at step ${failedIndex + 1} of ${total}: ${failed.label}. The steps before it finished successfully.`,
    };
  }
  const currentIndex = steps.findIndex((step) => step.state === "current");
  if (currentIndex >= 0) {
    return {
      tone: "warning",
      text: `Step ${currentIndex + 1} of ${total}: ${steps[currentIndex].label} is in progress.`,
    };
  }
  const allFinished = steps.every((step) => step.state === "done" || step.state === "skipped");
  if (allFinished) return { tone: "success", text: "Every step is complete." };
  const waitingIndex = steps.findIndex((step) => step.state === "waiting");
  if (waitingIndex > 0) {
    return {
      tone: "info",
      text: `${steps[waitingIndex - 1].label} is done. Next up: ${steps[waitingIndex].label}.`,
    };
  }
  return { tone: "neutral", text: "No video is running right now." };
}

function JourneyTracker({ steps }: { steps: JourneyStep[] }) {
  const summary = summarizeJourney(steps);
  return (
    <div>
      <p
        className={cx(
          "mb-4 rounded-lg border px-3 py-2 text-sm font-semibold",
          TONE_PILL[summary.tone]
        )}
        aria-live="polite"
      >
        {summary.text}
      </p>
      <ol className="grid gap-3 lg:grid-cols-5">
        {steps.map((step, index) => (
          <li
            key={step.key}
            aria-current={step.state === "current" ? "step" : undefined}
            className={cx(
              "flex flex-col gap-2 rounded-xl border p-3.5",
              step.state === "failed"
                ? "border-rose-400/50 bg-rose-500/10"
                : step.state === "current"
                ? "border-amber-300/40 bg-amber-400/5"
                : step.state === "done"
                ? "border-emerald-400/25 bg-emerald-400/5"
                : "border-white/10 bg-black/20"
            )}
          >
            <div className="flex items-center gap-2.5">
              <StepGlyph state={step.state} />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-400">Step {index + 1}</div>
                <div className="text-sm font-bold text-white">{step.label}</div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{step.message}</p>
            {typeof step.progress === "number" && (
              <div className="flex items-center gap-2">
                <Meter
                  value={step.progress}
                  tone={step.state === "failed" ? "danger" : "warning"}
                  label={`${step.label} progress`}
                />
                <span className="text-xs font-bold tabular-nums text-slate-200">{step.progress}%</span>
              </div>
            )}
            {step.detail && (
              <p
                className={cx(
                  "rounded-md px-2 py-1 text-xs font-semibold leading-relaxed",
                  step.state === "failed" ? "bg-rose-500/15 text-rose-100" : "bg-white/5 text-slate-200"
                )}
              >
                {step.detail}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Render stage grid: the detailed stages inside "Video rendering".
   ---------------------------------------------------------------------------- */

function RenderStageGrid({
  currentIdx,
  status,
}: {
  currentIdx: number;
  status: string | undefined;
}) {
  const finished = isJobDone(status);
  const failed = status === "failed";
  return (
    <div>
      <h4 className="mb-2 text-sm font-bold text-white">What is happening inside the render</h4>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {PIPELINE_STAGES.map((stage, idx) => {
          let state: StepState = "waiting";
          if (finished || currentIdx > idx) state = "done";
          else if (currentIdx === idx) state = failed ? "failed" : "current";
          return (
            <li
              key={stage.key}
              className={cx(
                "rounded-lg border p-2.5",
                state === "done" && "border-emerald-400/25 bg-emerald-400/5",
                state === "current" && "border-amber-300/40 bg-amber-400/5",
                state === "failed" && "border-rose-400/50 bg-rose-500/10",
                state === "waiting" && "border-white/10 bg-black/20"
              )}
            >
              <div className="flex items-center gap-2">
                <StepGlyph state={state} size="sm" />
                <span
                  className={cx(
                    "text-xs font-bold",
                    state === "waiting" ? "text-slate-400" : "text-white"
                  )}
                >
                  {stage.label}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{stage.desc}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Publish trail: Rendered, Approved, Published for a single video.
   ---------------------------------------------------------------------------- */

function PublishTrail({ video }: { video: DbVideoRecord }) {
  const rendered = Boolean(video.videoFileUrl);
  const published = isPublishedVideo(video);
  const failedUpload = /fail|error/.test(video.status || "");
  const rejected = video.status === "rejected";

  const steps: Array<{ label: string; state: StepState }> = [
    { label: "Rendered", state: rendered ? "done" : "current" },
    {
      label: rejected ? "Rejected" : "Approved",
      state: rejected ? "failed" : video.adminApproved ? "done" : rendered ? "current" : "waiting",
    },
    {
      label: failedUpload ? "Upload failed" : "Published",
      state: published ? "done" : failedUpload ? "failed" : video.adminApproved ? "current" : "waiting",
    },
  ];

  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Where this video is in the process">
      {steps.map((step) => (
        <li key={step.label} className="flex items-center gap-1.5">
          <StepGlyph state={step.state} size="sm" />
          <span
            className={cx(
              "text-xs font-semibold",
              step.state === "failed"
                ? "text-rose-200"
                : step.state === "done"
                ? "text-emerald-200"
                : step.state === "current"
                ? "text-amber-200"
                : "text-slate-500"
            )}
          >
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ----------------------------------------------------------------------------
   Live run panel: the main "where is my video?" view.
   ---------------------------------------------------------------------------- */

interface LiveRunPanelProps {
  running: boolean;
  elapsedMs: number;
  runReport: AutopilotRunReport | null;
  live: LiveJobState | null;
  steps: JourneyStep[];
  problem: ProblemInfo | null;
  currentStageIdx: number;
  stalled: boolean;
  connectionLost: boolean;
  recovering: boolean;
  cancelling: boolean;
  syncing: boolean;
  cooldownSec: number;
  copiedText: string | null;
  onCopy: (text: string, label: string) => void;
  onPreview: () => void;
  onRecover: () => void;
  onCancel: () => void;
  onProblemAction: (action: ProblemAction) => void;
  onDismissProblem: () => void;
}

function LiveRunPanel({
  running,
  elapsedMs,
  runReport,
  live,
  steps,
  problem,
  currentStageIdx,
  stalled,
  connectionLost,
  recovering,
  cancelling,
  syncing,
  cooldownSec,
  copiedText,
  onCopy,
  onPreview,
  onRecover,
  onCancel,
  onProblemAction,
  onDismissProblem,
}: LiveRunPanelProps) {
  const hasFailure = steps.some((step) => step.state === "failed");
  const renderStep = steps.find((step) => step.key === "render");
  const showStageGrid = Boolean(runReport) && renderStep?.state !== "waiting";
  const finished = Boolean(live && isJobDone(live.status));
  const statusPill = live ? jobStatusPill(live.status, live.progress) : null;
  const heading = runReport?.title || (running ? "Starting your video" : "Your video");

  return (
    <Panel
      tone={hasFailure ? "danger" : finished ? "success" : "neutral"}
      title={heading}
      subtitle={
        hasFailure
          ? "Something stopped this video. The tracker below shows exactly where."
          : finished
          ? "Your video is ready. Watch it, then approve it so it can be published."
          : "Follow your video from start to finish. You can leave this page. It keeps working."
      }
      icon={<Sparkles aria-hidden="true" className="h-5 w-5 text-amber-300" />}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {runReport?.enginePlan?.label && <Pill>{runReport.enginePlan.label}</Pill>}
          {statusPill && <Pill tone={statusPill.tone}>{statusPill.label}</Pill>}
          {(running || (runReport && !finished && !hasFailure)) && (
            <Pill tone="neutral" icon={<Timer aria-hidden="true" className="h-3.5 w-3.5" />}>
              {formatElapsed(elapsedMs)}
            </Pill>
          )}
          {typeof runReport?.noveltyScore === "number" && (
            <Pill tone="accent">Originality {Math.round(runReport.noveltyScore * 100)}%</Pill>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <JourneyTracker steps={steps} />

        {problem && (
          <ProblemCard
            problem={problem}
            cooldownSec={cooldownSec}
            busy={syncing}
            onDismiss={onDismissProblem}
            onAction={onProblemAction}
          />
        )}

        {connectionLost && !hasFailure && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div className="text-sm leading-relaxed text-amber-100">
              <div className="font-bold text-white">We lost contact with the render service</div>
              Your video may still be rendering. We keep checking every few seconds. If your internet is working and
              this message stays, press Sync in the header.
            </div>
          </div>
        )}

        {stalled && !hasFailure && !finished && (
          <div role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
            <div className="flex items-start gap-3">
              <Hourglass aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div className="text-sm leading-relaxed text-amber-100">
                <div className="font-bold text-white">This video may be stuck</div>
                Progress has not moved for more than {Math.round(STALL_AFTER_MS / 60000)} minutes. Recovering marks
                the job as stopped so you can start a new one. Cancelling stops the render now.
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn variant="primary" size="sm" loading={recovering} onClick={onRecover}>
                Recover this video
              </Btn>
              <Btn variant="danger" size="sm" loading={cancelling} onClick={onCancel}>
                Cancel the render
              </Btn>
            </div>
          </div>
        )}

        {showStageGrid && <RenderStageGrid currentIdx={currentStageIdx} status={live?.status} />}

        {runReport && (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-white/10 bg-black/25 p-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-white">Opening line (first 3 seconds)</h4>
                <button
                  type="button"
                  onClick={() => onCopy(runReport.hook, "hook")}
                  className={cx(
                    "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-slate-300 hover:text-white",
                    FOCUS_RING
                  )}
                >
                  {copiedText === "hook" ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  {copiedText === "hook" ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="mt-2 text-base font-semibold leading-relaxed text-white">{runReport.hook}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/25 p-4 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-white">Script, scene by scene</h4>
                {runReport.fullNarrationScript && (
                  <button
                    type="button"
                    onClick={() => onCopy(runReport.fullNarrationScript || "", "script")}
                    className={cx(
                      "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-slate-300 hover:text-white",
                      FOCUS_RING
                    )}
                  >
                    {copiedText === "script" ? (
                      <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    {copiedText === "script" ? "Copied" : "Copy full script"}
                  </button>
                )}
              </div>
              <div className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
                {(runReport.scriptBeats || []).length === 0 && (
                  <p className="text-sm text-slate-400">The scene list will appear here when the script is ready.</p>
                )}
                {(runReport.scriptBeats || []).map((beat, index) => (
                  <div key={index} className="rounded-lg bg-white/[0.04] p-2.5 text-sm">
                    <div className="flex items-start gap-2">
                      <span className="shrink-0 rounded bg-violet-400/20 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-violet-100">
                        {beat.secondRange}
                      </span>
                      <span className="leading-relaxed text-slate-100">{beat.narration}</span>
                    </div>
                    {beat.visualCue && (
                      <div className="mt-1 pl-1 text-xs leading-relaxed text-slate-400">
                        On screen: {beat.visualCue}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {runReport && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
            {live?.videoUrl && (
              <Btn variant="secondary" size="sm" icon={<Eye className="h-4 w-4" />} onClick={onPreview}>
                Watch the video
              </Btn>
            )}
            <Link href="/admin/approvals" className={btnClass("primary", "sm")}>
              Review and publish
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   How it works + setup checklist (first-time guidance)
   ---------------------------------------------------------------------------- */

function HowItWorks({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Panel
      title="How Autopilot works"
      subtitle="Five simple steps from setup to a live video. You stay in control of what gets published."
      icon={<Info aria-hidden="true" className="h-5 w-5 text-sky-300" />}
      action={
        <Btn variant="ghost" size="sm" onClick={onDismiss}>
          Hide this guide
        </Btn>
      }
    >
      <ol className="grid gap-4 md:grid-cols-5">
        {HOW_IT_WORKS_STEPS.map((step, index) => (
          <li key={step.title} className="flex flex-col gap-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white">
              {index + 1}
            </span>
            <h3 className="text-sm font-bold text-white">{step.title}</h3>
            <p className="text-sm leading-relaxed text-slate-400">{step.body}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

interface ChecklistItem {
  id: string;
  title: string;
  body: string;
  done: boolean;
  action?: React.ReactNode;
}

function SetupChecklist({ items }: { items: ChecklistItem[] }) {
  const doneCount = items.filter((item) => item.done).length;
  if (doneCount === items.length) return null;
  return (
    <Panel
      title="Finish setting up"
      subtitle={`${doneCount} of ${items.length} steps done. Complete the rest to let Autopilot run on its own.`}
      icon={<ListChecks aria-hidden="true" className="h-5 w-5 text-amber-300" />}
    >
      <Meter value={(doneCount / items.length) * 100} tone="warning" label="Setup progress" className="mb-4" />
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <li
            key={item.id}
            className={cx(
              "flex flex-col gap-2 rounded-xl border p-3.5",
              item.done ? "border-emerald-400/25 bg-emerald-400/5" : "border-white/10 bg-black/20"
            )}
          >
            <div className="flex items-center gap-2.5">
              <StepGlyph state={item.done ? "done" : "waiting"} />
              <span className="text-sm font-bold text-white">{item.title}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">{item.body}</p>
            {!item.done && item.action}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Hero: the main on/off control plus the three numbers people care about.
   ---------------------------------------------------------------------------- */

interface HeroControlProps {
  isActive: boolean;
  savedAutoApprove: boolean;
  anyConnected: boolean;
  accountName: string | null;
  topicLabel: string;
  topicSource: string;
  videoCount: number;
  pendingCount: number;
  publishedCount: number;
  nextRunLabel: string;
  nextRunCountdown: string;
  saving: boolean;
  detecting: boolean;
  running: boolean;
  syncing: boolean;
  cooldownSec: number;
  canEnableAutoApprove: boolean;
  skipReview: boolean;
  postTime: string;
  savedTime: string;
  optionsOpen: boolean;
  lastSyncedTime: string;
  onToggleMain: () => void;
  onTurnOnWithSettings: () => void;
  onSavePostTime: () => void;
  onChangePostTime: (value: string) => void;
  onChangeSkipReview: (value: boolean) => void;
  onRunNow: () => void;
  onToggleOptions: () => void;
  onSync: () => void;
  onShowGuide: () => void;
}

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-[#1d1a38] p-4">
      <dt className="text-xs font-semibold text-slate-400">{label}</dt>
      <dd className="mt-1 truncate text-base font-bold text-white">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-slate-400">{note}</dd>}
    </div>
  );
}

function HeroControl(props: HeroControlProps) {
  const {
    isActive,
    savedAutoApprove,
    anyConnected,
    accountName,
    topicLabel,
    topicSource,
    videoCount,
    pendingCount,
    publishedCount,
    nextRunLabel,
    nextRunCountdown,
    saving,
    detecting,
    running,
    syncing,
    cooldownSec,
    canEnableAutoApprove,
    skipReview,
    postTime,
    savedTime,
    optionsOpen,
    lastSyncedTime,
    onToggleMain,
    onTurnOnWithSettings,
    onSavePostTime,
    onChangePostTime,
    onChangeSkipReview,
    onRunNow,
    onToggleOptions,
    onSync,
    onShowGuide,
  } = props;

  const headline = isActive ? "Autopilot is on" : "Autopilot is off";
  const description = isActive
    ? `Your next video is scheduled for ${nextRunLabel} (${nextRunCountdown}). ${
        savedAutoApprove
          ? "It will be published automatically."
          : "You will review it before it is published."
      }`
    : anyConnected
    ? "Turn Autopilot on and we will find your channel's topic, then create one video every day at the time you choose."
    : "Connect your YouTube or Instagram account first. Then you can turn Autopilot on.";

  const switchLabel = detecting ? "Finding topic" : isActive ? "On" : "Turn on";
  const timeInputId = "autopilot-daily-time";
  const timeChanged = Boolean(postTime) && postTime !== savedTime;

  return (
    <section
      aria-labelledby="autopilot-headline"
      className="rounded-3xl border border-[#3a3070] bg-[#1b1536] p-5 sm:p-8"
    >
      <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <Bot aria-hidden="true" className="h-4 w-4 text-amber-300" />
            Autopilot
          </div>
          <h1 id="autopilot-headline" className="text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            {headline}
          </h1>
          <p className="text-base leading-relaxed text-slate-300">{description}</p>
          {!anyConnected && !isActive && (
            <div className="flex flex-wrap gap-2 pt-1">
              <a href="/api/auth/youtube" className={btnClass("primary", "md")}>
                <Youtube aria-hidden="true" className="h-4 w-4" />
                Connect YouTube
              </a>
              <a href="/api/instagram?action=connect" className={btnClass("secondary", "md")}>
                <Instagram aria-hidden="true" className="h-4 w-4" />
                Connect Instagram
              </a>
            </div>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isActive}
          aria-label="Autopilot"
          disabled={saving || detecting || (!isActive && !anyConnected)}
          onClick={onToggleMain}
          className={cx(
            "flex h-36 w-36 shrink-0 flex-col items-center justify-center gap-1 self-center rounded-full border-[10px] text-xl font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            FOCUS_RING,
            isActive
              ? "border-emerald-400 bg-[#12352f] text-emerald-100"
              : "border-[#3a3070] bg-[#ffb21a] text-[#241500] hover:bg-[#ffc24d]"
          )}
        >
          {(saving || detecting) && <Spinner className="h-6 w-6" />}
          <span>{switchLabel}</span>
          {isActive && <span className="text-xs font-semibold text-emerald-200">Press to turn off</span>}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <label htmlFor={timeInputId} className="block text-sm font-semibold text-white">
            Daily upload time
          </label>
          <p className="mb-1.5 text-xs text-slate-400">India Standard Time (IST)</p>
          <input
            id={timeInputId}
            type="time"
            value={postTime || savedTime}
            onChange={(event) => onChangePostTime(event.target.value)}
            className="rounded-lg border border-white/15 bg-[#0d0b1c] px-3 py-2 text-sm text-white [color-scheme:dark] focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/30"
          />
        </div>

        {isActive ? (
          timeChanged && (
            <Btn variant="primary" size="md" loading={saving} onClick={onSavePostTime}>
              Save new time ({formatClock12(postTime)})
            </Btn>
          )
        ) : (
          <label className="flex max-w-sm cursor-pointer items-start gap-2.5 text-sm leading-relaxed text-slate-300">
            <input
              type="checkbox"
              checked={skipReview && canEnableAutoApprove}
              disabled={!canEnableAutoApprove}
              onChange={(event) => onChangeSkipReview(event.target.checked)}
              className="mt-1 h-4 w-4 accent-amber-400"
            />
            <span>
              {canEnableAutoApprove
                ? "Publish videos automatically, without my review"
                : "Automatic publishing unlocks after you approve your first video"}
            </span>
          </label>
        )}
      </div>

      <dl className="mt-8 grid gap-px overflow-hidden rounded-xl bg-[#3a3070] sm:grid-cols-3">
        <StatTile
          label="Connected account"
          value={accountName ?? "Not connected"}
          note={accountName ? undefined : "Connect to begin"}
        />
        <StatTile label="Video topic" value={topicLabel} note={topicSource} />
        <StatTile
          label="Videos created"
          value={String(videoCount)}
          note={`${pendingCount} waiting for review, ${publishedCount} published`}
        />
      </dl>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Btn
          variant="primary"
          size="lg"
          loading={running}
          disabled={!anyConnected || cooldownSec > 0}
          icon={<Rocket className="h-4 w-4" />}
          onClick={onRunNow}
        >
          {running ? "Creating your video" : cooldownSec > 0 ? `Wait ${cooldownSec}s` : "Create a video now"}
        </Btn>
        {!isActive && (
          <Btn
            variant="secondary"
            size="lg"
            disabled={saving || detecting || !anyConnected}
            onClick={onTurnOnWithSettings}
          >
            Turn on with my own settings
          </Btn>
        )}
        <Btn
          variant="secondary"
          size="lg"
          aria-expanded={optionsOpen}
          aria-controls="autopilot-run-options"
          onClick={onToggleOptions}
        >
          {optionsOpen ? "Hide run options" : "Run options"}
        </Btn>
        <Btn
          variant="ghost"
          size="lg"
          loading={syncing}
          icon={<RefreshCw className="h-4 w-4" />}
          onClick={onSync}
        >
          Sync
        </Btn>
        <Btn variant="ghost" size="lg" icon={<Info className="h-4 w-4" />} onClick={onShowGuide}>
          How it works
        </Btn>
      </div>
      {lastSyncedTime && (
        <p className="mt-3 text-xs text-slate-400">Last updated at {lastSyncedTime} IST.</p>
      )}
    </section>
  );
}

/* ----------------------------------------------------------------------------
   Run options + readiness check (a safe dry run that uses no credits)
   ---------------------------------------------------------------------------- */

function PreflightSummary({
  result,
  loading,
  onCheck,
}: {
  result: PreflightResult | null;
  loading: boolean;
  onCheck: () => void;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/25 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-emerald-300" />
            Check before you start
          </h4>
          <p className="mt-1 max-w-prose text-xs leading-relaxed text-slate-400">
            This runs the same safety checks as a real video, but it does not create anything and does not use
            credits.
          </p>
        </div>
        <Btn variant="secondary" size="sm" loading={loading} onClick={onCheck}>
          {result ? "Check again" : "Run the check"}
        </Btn>
      </div>

      {result && (
        <div className="mt-4 space-y-3" aria-live="polite">
          <Pill
            tone={result.canRunNow ? "success" : "danger"}
            icon={
              result.canRunNow ? (
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
              )
            }
          >
            {result.canRunNow ? "Ready to create a video" : "Not ready yet"}
          </Pill>

          <p className="text-sm leading-relaxed text-slate-300">
            A {result.durationSec}-second {languageLabel(result.language)} video about{" "}
            <span className="font-semibold text-white">{result.subCategory || result.category}</span>
            {result.canRunNow && ` would be ready in ${formatEstimate(result.estimatedSeconds)}.`}
          </p>

          {result.blockingReasons.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-bold text-rose-200">Fix these first</div>
              <ul className="space-y-1">
                {result.blockingReasons.map((reason) => (
                  <li key={reason} className="flex gap-2 text-sm leading-relaxed text-slate-100">
                    <XCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.warnings.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-bold text-amber-200">Worth knowing</div>
              <ul className="space-y-1">
                {result.warnings.map((warning) => (
                  <li key={warning} className="flex gap-2 text-sm leading-relaxed text-slate-100">
                    <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RunOptionsPanel({
  durationSec,
  onDuration,
  allowConcurrent,
  onAllowConcurrent,
  category,
  subCategory,
  language,
  preflight,
  preflightLoading,
  onPreflight,
}: {
  durationSec: number;
  onDuration: (value: number) => void;
  allowConcurrent: boolean;
  onAllowConcurrent: (value: boolean) => void;
  category: string;
  subCategory: string;
  language: string;
  preflight: PreflightResult | null;
  preflightLoading: boolean;
  onPreflight: () => void;
}) {
  return (
    <Panel
      id="autopilot-run-options"
      title="Run options"
      subtitle="These apply to videos you start by hand. Your daily schedule keeps using your saved settings."
      icon={<Cpu aria-hidden="true" className="h-5 w-5 text-sky-300" />}
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <FieldLabel hint="Shorter videos render faster.">Video length</FieldLabel>
          <Segmented
            ariaLabel="Video length"
            value={durationSec}
            onChange={onDuration}
            options={DURATION_OPTIONS.map((sec) => ({ value: sec as number, label: `${sec}s` }))}
          />
        </div>

        <div>
          <FieldLabel hint="Change these under Schedule and Rules.">Topic and language</FieldLabel>
          <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2.5 text-sm text-slate-100">
            <span className="font-semibold text-white">{subCategory || category}</span>
            <span className="text-slate-400"> in </span>
            <span className="font-semibold text-white">{languageLabel(language)}</span>
          </div>
        </div>

        <div>
          <Toggle
            checked={allowConcurrent}
            onChange={onAllowConcurrent}
            label="Create several videos at once"
            description="Skips the one-at-a-time rule. This uses credits faster."
          />
        </div>
      </div>

      <div className="mt-5">
        <PreflightSummary result={preflight} loading={preflightLoading} onCheck={onPreflight} />
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Connected accounts
   ---------------------------------------------------------------------------- */

function AccountRow({
  icon,
  platform,
  connected,
  name,
  detail,
  href,
}: {
  icon: React.ReactNode;
  platform: string;
  connected: boolean;
  name: string;
  detail: string;
  href: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5">{icon}</div>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-white">{connected ? name : platform}</div>
          <div className="truncate text-xs text-slate-400">{connected ? detail : "Not connected yet"}</div>
        </div>
      </div>
      <a href={href} className={btnClass(connected ? "secondary" : "primary", "sm", "shrink-0")}>
        {connected ? "Reconnect" : "Connect"}
      </a>
    </div>
  );
}

function AccountsPanel({
  ytStatus,
  igStatus,
  analyzing,
  anyConnected,
  onAnalyze,
}: {
  ytStatus: { connected: boolean; channelName?: string; subscribers?: number } | null;
  igStatus: { connected: boolean; username?: string; followers?: number } | null;
  analyzing: boolean;
  anyConnected: boolean;
  onAnalyze: () => void;
}) {
  return (
    <Panel
      title="Connected accounts"
      subtitle="Autopilot learns from your real channel data and publishes to the accounts you connect here."
      icon={<Plug aria-hidden="true" className="h-5 w-5 text-sky-300" />}
      action={
        <Btn
          variant="secondary"
          size="sm"
          loading={analyzing}
          disabled={!anyConnected}
          icon={<Wand2 className="h-4 w-4" />}
          onClick={onAnalyze}
        >
          {analyzing ? "Analyzing your channel" : "Detect my topic"}
        </Btn>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <AccountRow
          icon={<Youtube aria-hidden="true" className="h-5 w-5 text-rose-400" />}
          platform="YouTube Shorts"
          connected={Boolean(ytStatus?.connected)}
          name={ytStatus?.channelName || "YouTube connected"}
          detail={`${(ytStatus?.subscribers ?? 0).toLocaleString("en-IN")} subscribers`}
          href="/api/auth/youtube"
        />
        <AccountRow
          icon={<Instagram aria-hidden="true" className="h-5 w-5 text-pink-400" />}
          platform="Instagram Reels"
          connected={Boolean(igStatus?.connected)}
          name={igStatus?.username || "Instagram connected"}
          detail={`${(igStatus?.followers ?? 0).toLocaleString("en-IN")} followers`}
          href="/api/instagram?action=connect"
        />
      </div>
      {!anyConnected && (
        <p className="mt-3 text-sm leading-relaxed text-amber-200">
          Connect at least one account to create and publish videos.
        </p>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Quick-start recipes
   ---------------------------------------------------------------------------- */

function RecipeGrid({
  disabled,
  cooldownSec,
  onRun,
}: {
  disabled: boolean;
  cooldownSec: number;
  onRun: (recipe: (typeof QUICK_LAUNCH_RECIPES)[number]) => void;
}) {
  return (
    <section aria-labelledby="recipes-heading">
      <div className="mb-3">
        <h2 id="recipes-heading" className="text-base font-bold text-white">
          Quick-start ideas
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          One click creates a video with the topic, language and length shown on the card.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {QUICK_LAUNCH_RECIPES.map((recipe) => (
          <div
            key={recipe.id}
            className={cx(
              "flex flex-col justify-between rounded-xl border bg-gradient-to-br p-4",
              recipe.accent
            )}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  {recipe.duration}s video in {languageLabel(recipe.language)}
                </span>
                <span className="rounded-full bg-black/30 px-2 py-0.5 text-xs font-semibold text-slate-100">
                  {recipe.badge}
                </span>
              </div>
              <h3 className="mt-2 text-base font-bold text-white">{recipe.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{recipe.desc}</p>
            </div>
            <Btn
              variant="secondary"
              size="sm"
              className="mt-4 bg-black/40"
              disabled={disabled || cooldownSec > 0}
              icon={<Rocket className="h-4 w-4" />}
              onClick={() => onRun(recipe)}
            >
              {cooldownSec > 0 ? `Wait ${cooldownSec}s` : "Create this video"}
            </Btn>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------------------
   Recent renders, with a "where did it get to?" view for every job
   ---------------------------------------------------------------------------- */

function RecentRenders({
  jobs,
  videos,
  nowMs,
  recoveringJobId,
  onRefresh,
  onPreview,
  onInspect,
  onRecoverJob,
}: {
  jobs: RenderHistoryItem[];
  videos: DbVideoRecord[];
  nowMs: number;
  recoveringJobId: string | null;
  onRefresh: () => void;
  onPreview: (video: PreviewVideoState) => void;
  onInspect: (video: DbVideoRecord) => void;
  onRecoverJob: (jobId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <Panel
      title="Recent videos in the queue"
      subtitle="Open any row to see how far that video got."
      icon={<Film aria-hidden="true" className="h-5 w-5 text-sky-300" />}
      action={
        <Btn variant="ghost" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={onRefresh}>
          Refresh
        </Btn>
      }
    >
      {jobs.length === 0 && videos.length === 0 && (
        <EmptyState
          icon={<Film className="h-8 w-8" aria-hidden="true" />}
          title="No videos yet"
          body="Press Create a video now at the top of the page to make your first one."
        />
      )}

      {jobs.length === 0 && videos.length > 0 && (
        <ul className="space-y-2.5">
          {videos.slice(0, 6).map((video) => {
            const pill = videoStatusPill(video);
            return (
              <li key={video.id} className="rounded-xl border border-white/10 bg-black/25 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-white">{video.title}</span>
                      {video.duplicateIndex && video.duplicateIndex > 1 && (
                        <Pill tone="accent">Version {video.duplicateIndex}</Pill>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {video.createdAt ? formatRelativeTime(video.createdAt) : "Date unknown"} in {video.subCategory}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Btn
                      variant="ghost"
                      size="sm"
                      aria-label={`Read the script for ${video.title}`}
                      icon={<FileText className="h-4 w-4" />}
                      onClick={() => onInspect(video)}
                    >
                      Script
                    </Btn>
                    {video.videoFileUrl && (
                      <Btn
                        variant="secondary"
                        size="sm"
                        icon={<Eye className="h-4 w-4" />}
                        onClick={() =>
                          onPreview({
                            id: video.id,
                            title: video.title,
                            url: video.videoFileUrl!,
                            script: video.script,
                            hook: video.hook,
                            adminApproved: video.adminApproved,
                          })
                        }
                      >
                        Watch
                      </Btn>
                    )}
                    <Pill tone={pill.tone}>{pill.label}</Pill>
                  </div>
                </div>
                <div className="mt-3">
                  <PublishTrail video={video} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {jobs.length > 0 && (
        <ul className="space-y-2.5">
          {jobs.map((job) => {
            const pill = jobStatusPill(job.status, job.progress);
            const videoUrl = pickJobVideoUrl(job);
            const title = job.checkpoint?.title || job.checkpoint?.topic || `Video ${job.id.slice(0, 8)}`;
            const failed = job.status === "failed";
            const done = isJobDone(job.status);
            const trail = buildJobTrail(job);
            const stageIdx = resolveStageIndex(job.stage, job.status, job.progress);
            const stageLabel = PIPELINE_STAGES[stageIdx]?.label;
            const expanded = expandedId === job.id;
            const ageMs = nowMs - new Date(job.createdAt).getTime();
            const looksStuck = isActiveJobStatus(job.status) && Number.isFinite(ageMs) && ageMs > STALL_AFTER_MS * 2;
            const guide = failed ? explainRenderFailure(job.errorCode, stageLabel) : null;

            return (
              <li
                key={job.id}
                className={cx(
                  "rounded-xl border bg-black/25 p-3.5",
                  failed ? "border-rose-400/40" : "border-white/10"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">{title}</div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {formatRelativeTime(job.createdAt)}
                      {stageLabel && !done ? ` in ${stageLabel}` : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {videoUrl && (
                      <Btn
                        variant="secondary"
                        size="sm"
                        icon={<Eye className="h-4 w-4" />}
                        onClick={() => onPreview({ title, url: videoUrl })}
                      >
                        Watch
                      </Btn>
                    )}
                    <Pill tone={pill.tone}>{pill.label}</Pill>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedId(expanded ? null : job.id)}
                    className={cx(
                      "inline-flex items-center gap-1 rounded text-xs font-semibold text-sky-200 hover:text-white",
                      FOCUS_RING
                    )}
                  >
                    <ChevronRight
                      aria-hidden="true"
                      className={cx("h-4 w-4 transition-transform", expanded && "rotate-90")}
                    />
                    {expanded ? "Hide progress" : failed ? "Where did it stop?" : "Where is it now?"}
                  </button>
                  {failed && stageLabel && (
                    <span className="text-xs font-semibold text-rose-200">Stopped at: {stageLabel}</span>
                  )}
                </div>

                {expanded && (
                  <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                    <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {trail.map((item, index) => (
                        <li key={item.label} className="flex items-center gap-2">
                          <StepGlyph state={item.state} size="sm" />
                          <span
                            className={cx(
                              "text-xs font-semibold",
                              item.state === "failed"
                                ? "text-rose-200"
                                : item.state === "done"
                                ? "text-emerald-200"
                                : item.state === "current"
                                ? "text-amber-200"
                                : "text-slate-500"
                            )}
                          >
                            {index + 1}. {item.label}
                          </span>
                        </li>
                      ))}
                    </ol>

                    {!done && !failed && (
                      <div className="flex items-center gap-2">
                        <Meter value={job.progress} tone="warning" label={`${title} progress`} />
                        <span className="text-xs font-bold tabular-nums text-slate-200">
                          {clampPercent(job.progress)}%
                        </span>
                      </div>
                    )}

                    {guide && (
                      <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-sm leading-relaxed text-slate-100">
                        <div className="font-bold text-white">{guide.title}</div>
                        <p className="mt-1">{guide.whatHappened}</p>
                        <p className="mt-1 text-rose-100">
                          <span className="font-semibold">What to do: </span>
                          {guide.nextStep}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          Reached {clampPercent(job.progress)}% | Job ID: {job.id}
                        </p>
                      </div>
                    )}

                    {looksStuck && (
                      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3">
                        <p className="min-w-0 flex-1 text-sm leading-relaxed text-amber-100">
                          This job has been running for a long time. If it is not moving, you can recover it.
                        </p>
                        <Btn
                          variant="primary"
                          size="sm"
                          loading={recoveringJobId === job.id}
                          onClick={() => onRecoverJob(job.id)}
                        >
                          Recover this job
                        </Btn>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Content and schedule rules (the settings form)
   ---------------------------------------------------------------------------- */

function RulesPanel({
  settings,
  onChange,
  readiness,
  isDirty,
  saving,
  cronMatchesPreset,
  onSave,
}: {
  settings: AutopilotSettingsState;
  onChange: (patch: Partial<AutopilotSettingsState>) => void;
  readiness: ReadinessState | null;
  isDirty: boolean;
  saving: boolean;
  cronMatchesPreset: boolean;
  onSave: () => void;
}) {
  const suggestions = SUBTOPIC_SUGGESTIONS[settings.category] || [];
  const canAutoApprove = Boolean(readiness?.canEnableAutoApprove);

  return (
    <Panel
      title="Video topic and schedule"
      subtitle="Decide what your videos are about and when they go out."
      icon={<Layers aria-hidden="true" className="h-5 w-5 text-violet-300" />}
      action={<Pill tone="info">Times are in IST</Pill>}
    >
      <div className="space-y-5">
        <div>
          <FieldLabel htmlFor="rules-category" hint="The broad area your channel covers.">
            Main topic area
          </FieldLabel>
          <select
            id="rules-category"
            value={settings.category}
            onChange={(event) => {
              const nextCategory = event.target.value;
              const firstSub = (SUBTOPIC_SUGGESTIONS[nextCategory] || [])[0] || settings.subCategory;
              onChange({ category: nextCategory, subCategory: firstSub });
            }}
            className={INPUT_CLASS}
          >
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label} ({category.badge})
              </option>
            ))}
          </select>
        </div>

        <div>
          <FieldLabel htmlFor="rules-subcategory" hint="Be specific. For example: Psychology facts.">
            Video subject
          </FieldLabel>
          <input
            id="rules-subcategory"
            type="text"
            value={settings.subCategory}
            onChange={(event) => onChange({ subCategory: event.target.value })}
            placeholder="Example: Psychology facts"
            maxLength={80}
            className={INPUT_CLASS}
          />
          {suggestions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Suggested subjects">
              {suggestions.map((chip) => {
                const selected = settings.subCategory === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ subCategory: chip })}
                    className={cx(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                      selected
                        ? "border-amber-300/60 bg-amber-400/15 text-amber-100"
                        : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white",
                      FOCUS_RING
                    )}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="rules-language" hint="The language of the voice-over and text.">
              Video language
            </FieldLabel>
            <select
              id="rules-language"
              value={settings.language}
              onChange={(event) => onChange({ language: event.target.value })}
              className={INPUT_CLASS}
            >
              <option value="hi">Hindi</option>
              <option value="hinglish">Hinglish (Hindi and English mixed)</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="rules-schedule" hint="How often and when new videos are made.">
              Posting schedule
            </FieldLabel>
            <select
              id="rules-schedule"
              value={settings.cronSchedule}
              onChange={(event) => onChange({ cronSchedule: event.target.value })}
              className={INPUT_CLASS}
            >
              {!cronMatchesPreset && (
                <option value={settings.cronSchedule}>Custom schedule ({settings.cronSchedule})</option>
              )}
              {CRON_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/25 p-4">
          <Toggle
            checked={settings.isAutoApprove}
            disabled={!canAutoApprove && !settings.isAutoApprove}
            onChange={(next) => onChange({ isAutoApprove: next })}
            label="Publish without my review"
            description={
              canAutoApprove
                ? "Finished videos are uploaded to your connected accounts automatically."
                : "Locked for now. Approve at least one video in the Video Vault to unlock it."
            }
          />
        </div>

        {isDirty && (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <AlertTriangle aria-hidden="true" className="h-4 w-4" />
            You have unsaved changes. Save them to update your schedule.
          </p>
        )}

        <Btn
          variant={isDirty ? "primary" : "secondary"}
          size="lg"
          className="w-full"
          loading={saving}
          onClick={onSave}
        >
          {saving ? "Saving" : "Save changes"}
        </Btn>
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Latest videos (right column)
   ---------------------------------------------------------------------------- */

function LatestVideos({
  videos,
  approvingId,
  onOpenVault,
  onInspect,
  onPreview,
  onApprove,
}: {
  videos: DbVideoRecord[];
  approvingId: string | null;
  onOpenVault: () => void;
  onInspect: (video: DbVideoRecord) => void;
  onPreview: (video: PreviewVideoState) => void;
  onApprove: (video: DbVideoRecord) => void;
}) {
  if (videos.length === 0) return null;
  return (
    <Panel
      title="Latest videos"
      icon={<FileVideo aria-hidden="true" className="h-5 w-5 text-violet-300" />}
      action={
        <Btn variant="ghost" size="sm" onClick={onOpenVault}>
          Open Video Vault ({videos.length})
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </Btn>
      }
    >
      <ul className="space-y-2.5">
        {videos.slice(0, 4).map((video) => {
          const pill = videoStatusPill(video);
          return (
            <li key={video.id} className="rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-white">{video.title}</span>
                    {video.duplicateIndex && video.duplicateIndex > 1 && (
                      <Pill tone="accent">#{video.duplicateIndex}</Pill>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {video.createdAt ? formatRelativeTime(video.createdAt) : "Date unknown"}
                  </div>
                </div>
                <Pill tone={pill.tone}>{pill.label}</Pill>
              </div>

              <div className="mt-2.5">
                <PublishTrail video={video} />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Btn
                  variant="ghost"
                  size="sm"
                  icon={<FileText className="h-4 w-4" />}
                  aria-label={`Read the script for ${video.title}`}
                  onClick={() => onInspect(video)}
                >
                  Script
                </Btn>
                {video.videoFileUrl && (
                  <Btn
                    variant="secondary"
                    size="sm"
                    icon={<Eye className="h-4 w-4" />}
                    aria-label={`Watch ${video.title}`}
                    onClick={() =>
                      onPreview({
                        id: video.id,
                        title: video.title,
                        url: video.videoFileUrl!,
                        script: video.script,
                        hook: video.hook,
                        adminApproved: video.adminApproved,
                      })
                    }
                  >
                    Watch
                  </Btn>
                )}
                {!video.adminApproved && video.status !== "rejected" && (
                  <Btn
                    variant="success"
                    size="sm"
                    loading={approvingId === video.id}
                    onClick={() => onApprove(video)}
                  >
                    Approve
                  </Btn>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
   Modals and drawers
   ---------------------------------------------------------------------------- */

function VideoPreviewModal({
  video,
  approving,
  onClose,
  onApprove,
}: {
  video: PreviewVideoState;
  approving: boolean;
  onClose: () => void;
  onApprove: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#15132a] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <h2 id="preview-title" className="truncate text-base font-bold text-white">
            {video.title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close the video"
            className={cx("rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white", FOCUS_RING)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="bg-black p-4">
          <video
            src={video.url}
            controls
            autoPlay
            playsInline
            className="mx-auto max-h-[58vh] rounded-lg border border-white/10"
          >
            Your browser cannot play this video. Use the Download button instead.
          </video>
        </div>

        {(video.hook || video.script) && (
          <div className="max-h-40 space-y-2 overflow-y-auto border-t border-white/10 px-5 py-3 text-sm leading-relaxed text-slate-300">
            {video.hook && (
              <p>
                <span className="font-bold text-white">Opening line: </span>
                {video.hook}
              </p>
            )}
            {video.script && (
              <p>
                <span className="font-bold text-white">Script: </span>
                {video.script}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/20 px-5 py-3.5">
          <a href={video.url} download className={btnClass("secondary", "sm")}>
            <Download aria-hidden="true" className="h-4 w-4" />
            Download MP4
          </a>
          <div className="flex flex-wrap items-center gap-2">
            {video.id && video.adminApproved === false && (
              <Btn
                variant="success"
                size="sm"
                loading={approving}
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={onApprove}
              >
                Approve this video
              </Btn>
            )}
            <Link href="/admin/approvals" className={btnClass("primary", "sm")}>
              Open approvals
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScriptDrawer({
  video,
  copiedText,
  onCopy,
  onClose,
  onPlay,
  onApprove,
}: {
  video: DbVideoRecord;
  copiedText: string | null;
  onCopy: (text: string, label: string) => void;
  onClose: () => void;
  onPlay: () => void;
  onApprove: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="script-drawer-title"
        className="flex h-full w-full max-w-md flex-col justify-between border-l border-white/15 bg-[#15132a] p-6 shadow-2xl"
      >
        <div className="space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h2 id="script-drawer-title" className="text-base font-bold text-white">
              Script and opening line
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close the script panel"
              className={cx("rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white", FOCUS_RING)}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div>
            <h3 className="text-lg font-bold leading-snug text-white">{video.title}</h3>
            <div className="mt-2">
              <PublishTrail video={video} />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-4">
            <h4 className="text-sm font-bold text-white">Opening line</h4>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              {video.hook || "No opening line was saved for this video."}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">Full narration script</h4>
              {video.script && (
                <button
                  type="button"
                  onClick={() => onCopy(video.script || "", "drawer-script")}
                  className={cx("rounded px-1.5 py-0.5 text-xs font-semibold text-sky-200 hover:text-white", FOCUS_RING)}
                >
                  {copiedText === "drawer-script" ? "Copied" : "Copy"}
                </button>
              )}
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {video.script || "No script was saved for this video."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-white/10 pt-4">
          {video.videoFileUrl && (
            <Btn variant="secondary" size="md" className="flex-1" icon={<Eye className="h-4 w-4" />} onClick={onPlay}>
              Watch the video
            </Btn>
          )}
          {!video.adminApproved && video.status !== "rejected" && (
            <Btn variant="success" size="md" className="flex-1" onClick={onApprove}>
              Approve now
            </Btn>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Tab bar
   ---------------------------------------------------------------------------- */

function TabBar({
  activeTab,
  vaultCount,
  logCount,
  pendingCount,
  onChange,
}: {
  activeTab: ActiveTab;
  vaultCount: number;
  logCount: number;
  pendingCount: number;
  onChange: (tab: ActiveTab) => void;
}) {
  const icons: Record<string, React.ReactNode> = {
    command: <Cpu aria-hidden="true" className="h-4 w-4" />,
    vault: <FileVideo aria-hidden="true" className="h-4 w-4" />,
    intelligence: <BarChart3 aria-hidden="true" className="h-4 w-4" />,
    schedule: <CalendarClock aria-hidden="true" className="h-4 w-4" />,
    logs: <History aria-hidden="true" className="h-4 w-4" />,
    voice: <Wand2 aria-hidden="true" className="h-4 w-4" />,
    face: <Sparkles aria-hidden="true" className="h-4 w-4" />,
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
      <div role="tablist" aria-label="Autopilot sections" className="flex flex-wrap gap-1.5">
        {TAB_DEFINITIONS.map((tab) => {
          const selected = activeTab === tab.id;
          const count =
            tab.id === ("vault" as ActiveTab)
              ? vaultCount
              : tab.id === ("logs" as ActiveTab)
              ? logCount
              : null;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="autopilot-tab-panel"
              title={`${tab.hint} (Alt + ${tab.shortcut})`}
              onClick={() => onChange(tab.id)}
              className={cx(
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors",
                selected
                  ? "bg-[#ffb21a] text-[#241500]"
                  : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white",
                FOCUS_RING
              )}
            >
              {icons[String(tab.id)]}
              {tab.label}
              {count !== null && count > 0 && (
                <span
                  className={cx(
                    "rounded-full px-1.5 text-xs font-bold tabular-nums",
                    selected ? "bg-black/15" : "bg-white/10"
                  )}
                >
                  {count}
                </span>
              )}
              {tab.id === ("vault" as ActiveTab) && pendingCount > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">
                  {pendingCount} to review
                </span>
              )}
            </button>
          );
        })}
      </div>

      <Link href="/admin/approvals" className={btnClass("secondary", "sm")}>
        Open approvals queue
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </div>
  );
}

function ShortcutFooter() {
  return (
    <p className="flex flex-wrap items-center justify-center gap-2 pb-4 text-xs text-slate-500">
      <Keyboard aria-hidden="true" className="h-4 w-4" />
      Tip: press Alt and a number from 1 to 7 to switch sections. Press Esc to close a window.
    </p>
  );
}

function LoadingScreen() {
  return (
    <div
      role="status"
      className="flex min-h-[75vh] flex-col items-center justify-center gap-4 px-4 text-center text-slate-300"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
        <Spinner className="h-8 w-8 text-amber-300" />
      </div>
      <div className="text-lg font-bold text-white">Loading Autopilot</div>
      <p className="max-w-sm text-sm leading-relaxed text-slate-400">
        We are loading your channel, schedule and saved videos. This usually takes a few seconds.
      </p>
    </div>
  );
}

function SchedulePrompt({
  saving,
  onSwitch,
}: {
  saving: boolean;
  onSwitch: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-sky-400/10 p-4">
      <div className="flex items-start gap-3">
        <Sparkles aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
        <p className="max-w-2xl text-sm leading-relaxed text-sky-100">
          Your videos are set to go out at <strong className="text-white">11:30 PM IST</strong>. Most viewers watch
          Shorts and Reels in the early evening, so <strong className="text-white">6:00 PM IST</strong> usually gets
          more views.
        </p>
      </div>
      <Btn variant="primary" size="sm" loading={saving} onClick={onSwitch}>
        Switch to 6:00 PM IST
      </Btn>
    </div>
  );
}

function IncidentBanner({ details }: { details: string | null | undefined }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-400/40 bg-rose-500/10 p-4">
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
      <div className="text-sm leading-relaxed text-rose-100">
        <div className="font-bold text-white">Autopilot is paused for safety</div>
        {details || "A safety incident is open on your account. New videos are blocked until it is resolved."}
      </div>
    </div>
  );
}

function UploadWarning({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
      <Upload aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
      <div className="text-sm leading-relaxed text-amber-100">{children}</div>
    </div>
  );
}

function CooldownNotice({ seconds }: { seconds: number }) {
  if (seconds <= 0) return null;
  return (
    <div role="status" className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5">
      <Ban aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-300" />
      <p className="text-sm leading-relaxed text-amber-100">
        A video was just started. To prevent accidental double runs you can start another in{" "}
        <strong className="text-white">{seconds}s</strong>.
      </p>
    </div>
  );
}

/* ============================================================================
   8. THE PAGE
   ============================================================================ */

const EMPTY_POLL_HEALTH: PollHealth = {
  consecutiveFailures: 0,
  lastOkAt: null,
  lastProgressAt: null,
  lastProgressValue: null,
  lastStage: null,
  lastHttpStatus: null,
};

const SOURCE_NAMES = [
  "your settings",
  "channel analysis",
  "YouTube status",
  "Instagram status",
  "the render queue",
  "your video list",
];

export default function AutopilotCommandCenterPage() {
  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const [activeTab, setActiveTab] = useState<ActiveTab>("command" as ActiveTab);
  const [settings, setSettings] = useState<AutopilotSettingsState>(INITIAL_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<AutopilotSettingsState>(INITIAL_SETTINGS);
  const [readiness, setReadiness] = useState<ReadinessState | null>(null);
  const [profile, setProfile] = useState<ChannelProfileSummary | null>(null);
  const [ytStatus, setYtStatus] = useState<{
    connected: boolean;
    channelName?: string;
    subscribers?: number;
  } | null>(null);
  const [igStatus, setIgStatus] = useState<{
    connected: boolean;
    username?: string;
    followers?: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [runningNow, setRunningNow] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [istNowMs, setIstNowMs] = useState<number>(() => Date.now());

  const [problem, setProblem] = useState<ProblemInfo | null>(null);
  const [runProblem, setRunProblem] = useState<ProblemInfo | null>(null);
  const [dismissedRenderJobId, setDismissedRenderJobId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState("");
  const [batchWarning, setBatchWarning] = useState("");

  const [analysisReport, setAnalysisReport] = useState<DeepAnalysisReport | null>(null);
  const [runReport, setRunReport] = useState<AutopilotRunReport | null>(null);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [liveJobStatus, setLiveJobStatus] = useState<LiveJobState | null>(null);
  const [pollHealth, setPollHealth] = useState<PollHealth>(EMPTY_POLL_HEALTH);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [recoveringJobId, setRecoveringJobId] = useState<string | null>(null);
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);

  const [recentJobs, setRecentJobs] = useState<RenderHistoryItem[]>([]);
  const [rawDbVideos, setRawDbVideos] = useState<DbVideoRecord[]>([]);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [vaultFilter, setVaultFilter] = useState<VaultFilter>("all");
  const [vaultSearch, setVaultSearch] = useState("");
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);

  const [previewVideo, setPreviewVideo] = useState<PreviewVideoState | null>(null);
  const [inspectVideo, setInspectVideo] = useState<DbVideoRecord | null>(null);

  const [showRunOverrides, setShowRunOverrides] = useState(false);
  const [overrideDuration, setOverrideDuration] = useState<number>(45);
  const [allowConcurrent, setAllowConcurrent] = useState<boolean>(false);
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [preflightLoading, setPreflightLoading] = useState(false);

  const [customIstHour, setCustomIstHour] = useState<number>(18);
  const [customIstMinute, setCustomIstMinute] = useState<number>(0);
  const [studioCustom, setStudioCustom] = useState<StudioCustomization>(DEFAULT_STUDIO_CUSTOMIZATION);
  const [subscription, setSubscription] = useState<ActiveSubscriptionState>({
    tier: "FREE",
    cycle: "monthly",
    status: "FREE",
  });
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const [detecting, setDetecting] = useState(false);
  const [postTime, setPostTime] = useState("");
  const [skipReview, setSkipReview] = useState(true);
  const [showGuide, setShowGuide] = useState(true);

  const terminalLoggedRef = useRef<string | null>(null);
  const savedSettingsRef = useRef<AutopilotSettingsState>(INITIAL_SETTINGS);
  const settingsLoadedRef = useRef(false);
  const syncBusyRef = useRef(false);
  const runBusyRef = useRef(false);
  const lastRunArgsRef = useRef<{
    category?: string;
    subCategory?: string;
    language?: string;
    duration?: number;
  } | undefined>(undefined);

  /* ------------------------------------------------------------------------
     Small helpers that need state
     ------------------------------------------------------------------------ */

  const pushActivityLog = useCallback(
    (type: ActivityLogEntry["type"], title: string, detail: string) => {
      setActivityLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          type,
          title,
          detail,
        },
        ...prev.slice(0, 39),
      ]);
    },
    []
  );

  /** Shows a problem to the user and records it in the activity log. */
  const reportProblem = useCallback(
    (info: ProblemInfo) => {
      setProblem(info);
      pushActivityLog("error", info.title, info.whatHappened);
    },
    [pushActivityLog]
  );

  const clearMessages = useCallback(() => {
    setProblem(null);
    setBannerMsg("");
    setBatchWarning("");
  }, []);

  const isDirty = useMemo(
    () => settingsFingerprint(settings) !== settingsFingerprint(savedSettings),
    [settings, savedSettings]
  );

  /* ------------------------------------------------------------------------
     Effects: local storage, clock, keyboard, unsaved-changes guard
     ------------------------------------------------------------------------ */

  useEffect(() => {
    savedSettingsRef.current = savedSettings;
  }, [savedSettings]);

  useEffect(() => {
    try {
      const savedSub = localStorage.getItem(STORAGE_KEY_SUBSCRIPTION);
      if (savedSub) {
        const parsed = JSON.parse(savedSub);
        if (parsed && typeof parsed === "object" && parsed.tier) setSubscription(parsed);
      }
    } catch {
      // Storage can be blocked or hold bad data. The default plan is a safe fallback.
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STUDIO);
      if (saved) setStudioCustom((prev) => ({ ...prev, ...JSON.parse(saved) }));
    } catch {
      // Ignore. Defaults are used.
    }
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY_HOW_IT_WORKS) === "1") setShowGuide(false);
    } catch {
      // Ignore. The guide stays visible.
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setIstNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (previewVideo) setPreviewVideo(null);
        if (inspectVideo) setInspectVideo(null);
        return;
      }
      if (event.altKey && /^[1-7]$/.test(event.key)) {
        const target = TAB_DEFINITIONS.find((tab) => tab.shortcut === event.key);
        if (target) {
          event.preventDefault();
          setActiveTab(target.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewVideo, inspectVideo]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  /* ------------------------------------------------------------------------
     Studio customisation (voice, face, format)
     ------------------------------------------------------------------------ */

  const updateStudioCustom = useCallback((patch: Partial<StudioCustomization>) => {
    setStudioCustom((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY_STUDIO, JSON.stringify(next));
      } catch {
        // Ignore. The change still applies for this visit.
      }
      return next;
    });
  }, []);

  const saveStudioCustom = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDIO, JSON.stringify(studioCustom));
    } catch {
      // Ignore. The change still applies for this visit.
    }
    setBannerMsg("Your voice, face and format choices are saved. Autopilot will use them for the next video.");
  }, [studioCustom]);

  /* ------------------------------------------------------------------------
     Data loading
     ------------------------------------------------------------------------ */

  const dbVideos = useMemo(() => {
    const counts: Record<string, number> = {};
    return rawDbVideos.map((video) => {
      const key = (video.title || "").trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
      return { ...video, duplicateIndex: counts[key] };
    });
  }, [rawDbVideos]);

  const loadDbVideos = useCallback(async () => {
    try {
      const response = await fetch("/api/db/videos", { cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json().catch(() => null);
      const list = unwrapArrayPayload<Record<string, unknown>>(payload, ["videos", "items", "records", "rows"]);
      setRawDbVideos(list.map((row, idx) => normalizeDbVideoRecord(row, idx)));
    } catch {
      // A short network drop is fine. The background sync tries again.
    }
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const response = await fetch("/api/studio/renders", { cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json().catch(() => null);
      const list = unwrapArrayPayload<Record<string, unknown>>(payload, ["jobs", "renders", "items", "queue"]);
      setRecentJobs(selectAutopilotJobs(list.map((row, idx) => normalizeRenderJobRecord(row, idx))));
    } catch {
      // A short network drop is fine. The background sync tries again.
    }
  }, []);

  const refreshReadiness = useCallback(async () => {
    try {
      const response = await fetch("/api/autopilot/settings", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json().catch(() => null);
      if (data?.readiness) setReadiness(data.readiness);
    } catch {
      // Ignore. The next sync refreshes this.
    }
  }, []);

  const loadAll = useCallback(
    async (opts?: { preserveEdits?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setSyncingAll(true);
      try {
        const settled = await Promise.allSettled([
          fetch("/api/autopilot/settings", { cache: "no-store" }),
          fetch("/api/autopilot/analyze", { cache: "no-store" }),
          fetch("/api/youtube/status", { cache: "no-store" }),
          fetch("/api/instagram/status", { cache: "no-store" }),
          fetch("/api/studio/renders", { cache: "no-store" }),
          fetch("/api/db/videos", { cache: "no-store" }),
        ]);

        const parseJson = async (idx: number) => {
          const item = settled[idx];
          if (item.status !== "fulfilled" || !item.value.ok) return null;
          return item.value.json().catch(() => null);
        };

        const [settingsRes, analyzeRes, ytRes, igRes, rendersRes, videosRes] = await Promise.all([
          parseJson(0),
          parseJson(1),
          parseJson(2),
          parseJson(3),
          parseJson(4),
          parseJson(5),
        ]);

        // 1. Settings and readiness
        const settingsObj = settingsRes?.settings || settingsRes?.data?.settings;
        if (settingsObj && typeof settingsObj === "object") {
          const loaded = { ...INITIAL_SETTINGS, ...settingsObj };
          const previousSaved = savedSettingsRef.current;
          savedSettingsRef.current = loaded;
          settingsLoadedRef.current = true;
          setSavedSettings(loaded);
          // Keep the user's edits, but follow the server when there are none.
          setSettings((current) =>
            !opts?.preserveEdits || settingsFingerprint(current) === settingsFingerprint(previousSaved)
              ? loaded
              : current
          );
        }
        const readinessObj = settingsRes?.readiness || settingsRes?.data?.readiness;
        if (readinessObj) setReadiness(readinessObj);

        const profileObj = settingsRes?.channelProfile || settingsRes?.data?.channelProfile;
        if (profileObj) setProfile(profileObj);

        // 2. YouTube and Instagram connection status
        if (ytRes) {
          const ytData = ytRes.data || ytRes;
          setYtStatus({
            connected: Boolean(ytData.connected || ytData.isConnected),
            channelName: ytData.channelName || ytData.channelTitle || ytData.title,
            subscribers: Number(ytData.subscribers ?? ytData.subscriberCount ?? 0),
          });
        } else {
          setYtStatus((prev) => prev || { connected: false });
        }

        if (igRes) {
          const igData = igRes.data || igRes;
          setIgStatus({
            connected: Boolean(igData.connected || igData.isConnected),
            username: igData.username || igData.handle,
            followers: Number(igData.followers ?? igData.followersCount ?? 0),
          });
        } else {
          setIgStatus((prev) => prev || { connected: false });
        }

        // 3. Channel analysis report
        const profilesList = unwrapArrayPayload<Record<string, unknown>>(analyzeRes, [
          "profiles",
          "channels",
          "items",
        ]);
        if (profilesList.length > 0) {
          const first = profilesList[0];
          setAnalysisReport({
            detectedNiche: String(first.detectedNiche || settingsObj?.category || "psychology"),
            subCategory: String(settingsObj?.subCategory || first.subCategory || "Psychology Facts"),
            audienceLanguage: String(first.audienceLanguage || settingsObj?.language || "hi"),
            contentStyle: String(first.contentStyle || "High-retention vertical Shorts"),
            recommendedCron: String(settingsObj?.cronSchedule || PEAK_IST_CRON),
            nicheConfidence: Number(first.intelligenceScore ?? first.nicheConfidence ?? 92),
            bestTopics: (first.bestTopics as string[]) || [],
            underperforming: (first.underperforming as string[]) || [],
            contentGaps: (first.contentGaps as string[]) || [],
            winningHooks: (first.winningHooks as string[]) || [],
            hookFormulas: (first.hookFormulas as string[]) || [],
            calendarPlan: (first.calendarPlan as string[]) || [],
          });
        } else if (analyzeRes?.detectedNiche) {
          setAnalysisReport(analyzeRes as DeepAnalysisReport);
        }

        // 4. Render jobs
        const rawJobs = unwrapArrayPayload<Record<string, unknown>>(rendersRes, [
          "jobs",
          "renders",
          "items",
          "queue",
        ]);
        if (rendersRes) {
          setRecentJobs(selectAutopilotJobs(rawJobs.map((row, idx) => normalizeRenderJobRecord(row, idx))));
        }

        // 5. Video vault
        const rawVideos = unwrapArrayPayload<Record<string, unknown>>(videosRes, [
          "videos",
          "items",
          "records",
          "rows",
        ]);
        if (videosRes) setRawDbVideos(rawVideos.map((row, idx) => normalizeDbVideoRecord(row, idx)));

        const results = [settingsRes, analyzeRes, ytRes, igRes, rendersRes, videosRes];
        const failedNames = results
          .map((result, idx) => (result ? null : SOURCE_NAMES[idx]))
          .filter((name): name is string => Boolean(name));

        if (failedNames.length < results.length) {
          setLastSyncedTime(
            new Date().toLocaleTimeString("en-IN", {
              timeZone: "Asia/Kolkata",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
        }

        if (!opts?.silent) {
          if (failedNames.length > 0) {
            reportProblem(
              simpleProblem(
                "sync",
                "Some information could not be loaded",
                `We could not load: ${failedNames.join(", ")}. You are seeing the last data that loaded successfully.`,
                "Press Sync to try again. If it keeps failing, check your internet connection.",
                { action: "sync", severity: "warning", details: [`${results.length - failedNames.length} of ${results.length} sources loaded.`] }
              )
            );
          } else {
            pushActivityLog("settings", "Dashboard refreshed", "All 6 sources loaded successfully.");
          }
        }
      } catch (err: unknown) {
        if (!opts?.silent) reportProblem(describeProblem(err, "sync"));
      } finally {
        setLoading(false);
        setSyncingAll(false);
      }
    },
    [pushActivityLog, reportProblem]
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Background refresh. It keeps the user's unsaved edits.
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.hidden || syncBusyRef.current) return;
      syncBusyRef.current = true;
      void loadAll({ preserveEdits: true, silent: true }).finally(() => {
        syncBusyRef.current = false;
      });
    }, BACKGROUND_SYNC_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadAll]);

  /* ------------------------------------------------------------------------
     Live render polling. It also tracks whether the connection is healthy and
     whether progress has stopped moving, so we can tell the user.
     ------------------------------------------------------------------------ */

  useEffect(() => {
    const jobId = runReport?.jobId;
    const runTitle = runReport?.title || "Autopilot video";
    if (!jobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    setPollHealth({ ...EMPTY_POLL_HEALTH, lastProgressAt: Date.now() });

    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const markFailure = (status: number | null) => {
      setPollHealth((prev) => ({
        ...prev,
        consecutiveFailures: prev.consecutiveFailures + 1,
        lastHttpStatus: status,
      }));
    };

    const poll = async () => {
      try {
        const response = await fetch(`/api/studio/renders?jobId=${encodeURIComponent(jobId)}`, {
          cache: "no-store",
        });
        if (cancelled) return;
        if (!response.ok) {
          markFailure(response.status);
          return;
        }
        const data = await response.json();
        const job = (data.job || data.data?.job) as RenderHistoryItem | undefined;
        if (cancelled) return;
        if (!job?.status) {
          markFailure(response.status);
          return;
        }

        const videoUrl =
          job.checkpoint?.videoUrl || job.checkpoint?.result?.videoUrl || job.checkpoint?.result?.outputUrl;
        const nextProgress = typeof job.progress === "number" ? job.progress : undefined;
        const nextStage = job.stage ? String(job.stage) : undefined;

        setLiveJobStatus({
          status: String(job.status),
          stage: nextStage,
          progress: nextProgress,
          videoUrl,
          errorCode: job.errorCode,
        });
        setPollHealth((prev) => {
          const moved =
            prev.lastProgressValue === null ||
            nextProgress !== prev.lastProgressValue ||
            (nextStage ?? null) !== prev.lastStage;
          return {
            consecutiveFailures: 0,
            lastOkAt: Date.now(),
            lastProgressAt: moved ? Date.now() : prev.lastProgressAt,
            lastProgressValue: nextProgress ?? prev.lastProgressValue,
            lastStage: nextStage ?? prev.lastStage,
            lastHttpStatus: response.status,
          };
        });

        const finished = isJobDone(job.status);
        const failed = job.status === "failed";
        if (finished || failed) {
          stop();
          if (terminalLoggedRef.current !== jobId) {
            terminalLoggedRef.current = jobId;
            void loadJobs();
            void loadDbVideos();
            void refreshReadiness();
            if (finished) {
              pushActivityLog("run", "Video finished", `"${runTitle}" is ready in your Video Vault.`);
            } else {
              const stageIdx = resolveStageIndex(nextStage, String(job.status), nextProgress);
              const guide = explainRenderFailure(job.errorCode, PIPELINE_STAGES[stageIdx]?.label);
              pushActivityLog(
                "error",
                guide.title,
                `Video ${jobId.slice(0, 8)} stopped at ${clampPercent(nextProgress)}%. ${guide.nextStep}`
              );
            }
          }
        }
      } catch {
        if (!cancelled) markFailure(null);
      }
    };

    void poll();
    timer = setInterval(poll, RENDER_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      stop();
    };
  }, [runReport?.jobId, runReport?.title, loadJobs, loadDbVideos, refreshReadiness, pushActivityLog]);

  /* ------------------------------------------------------------------------
     Derived values
     ------------------------------------------------------------------------ */

  const anyConnected = Boolean(ytStatus?.connected || igStatus?.connected || readiness?.hasConnectedPlatform);

  const cronInfo = useMemo(
    () => getNextCronInfo(settings.cronSchedule, istNowMs),
    [settings.cronSchedule, istNowMs]
  );

  const metricsSummary = useMemo(() => {
    const completedJobsCount = recentJobs.filter((job) => isJobDone(job.status)).length;
    const completedCount = Math.max(completedJobsCount, dbVideos.length);
    const failedCount = recentJobs.filter((job) => job.status === "failed").length;
    const activeCount = recentJobs.filter((job) => isActiveJobStatus(job.status)).length;
    const successRate =
      completedJobsCount + failedCount > 0
        ? Math.round((completedJobsCount / (completedJobsCount + failedCount)) * 100)
        : null;
    const pendingApprovalCount = dbVideos.filter(isPendingVideo).length;
    const approvedCount = dbVideos.filter((video) => video.adminApproved).length;
    const publishedCount = dbVideos.filter(isPublishedVideo).length;
    const activePreset = CRON_PRESETS.find((preset) => preset.value === settings.cronSchedule);

    return {
      completedCount,
      failedCount,
      activeCount,
      successRate,
      pendingApprovalCount,
      approvedCount,
      publishedCount,
      scheduleLabel: activePreset ? activePreset.label : settings.cronSchedule,
      weeklyQuota: activePreset ? activePreset.slotsPerWeek : 7,
      isUsingOldUtcDefault: settings.cronSchedule === OLD_UTC_DEFAULT_CRON,
    };
  }, [recentJobs, dbVideos, settings.cronSchedule]);

  const filteredVaultVideos = useMemo(() => {
    return dbVideos.filter((video) => {
      if (vaultFilter === "pending" && !isPendingVideo(video)) return false;
      if (vaultFilter === "approved" && !video.adminApproved) return false;
      if (vaultFilter === "published" && !isPublishedVideo(video)) return false;
      if (vaultSearch.trim()) {
        const query = vaultSearch.toLowerCase();
        const haystack = `${video.title} ${video.topic} ${video.subCategory} ${video.hook || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [dbVideos, vaultFilter, vaultSearch]);

  const videosThisWeek = useMemo(() => {
    const weekAgo = istNowMs - 7 * 24 * 60 * 60 * 1000;
    return dbVideos.filter((video) => new Date(video.createdAt).getTime() >= weekAgo).length;
  }, [dbVideos, istNowMs]);

  const cooldownSec = allowConcurrent ? 0 : Math.max(0, Math.ceil((cooldownUntil - istNowMs) / 1000));

  const currentStageIdx = liveJobStatus
    ? resolveStageIndex(liveJobStatus.stage, liveJobStatus.status, liveJobStatus.progress)
    : -1;
  const renderStageLabel = currentStageIdx >= 0 ? PIPELINE_STAGES[currentStageIdx]?.label : undefined;

  const jobIsTerminal = Boolean(liveJobStatus && (isJobDone(liveJobStatus.status) || liveJobStatus.status === "failed"));
  const connectionLost = Boolean(runReport) && !jobIsTerminal && pollHealth.consecutiveFailures >= POLL_FAILURE_LIMIT;
  const stalled =
    Boolean(liveJobStatus) &&
    !jobIsTerminal &&
    pollHealth.lastProgressAt !== null &&
    istNowMs - pollHealth.lastProgressAt > STALL_AFTER_MS;

  const renderProblem = useMemo(() => {
    if (!runReport?.jobId || liveJobStatus?.status !== "failed") return null;
    if (dismissedRenderJobId === runReport.jobId) return null;
    return problemFromRenderFailure(
      liveJobStatus.errorCode,
      renderStageLabel,
      runReport.jobId,
      liveJobStatus.progress
    );
  }, [runReport?.jobId, liveJobStatus, renderStageLabel, dismissedRenderJobId]);

  const visibleRunProblem = runProblem ?? renderProblem;

  const videoForRun = useMemo(
    () => findVideoForRun(dbVideos, runReport, runStartedAt),
    [dbVideos, runReport, runStartedAt]
  );

  const journeySteps = useMemo(
    () =>
      buildJourney({
        running: runningNow,
        runProblem: visibleRunProblem,
        runReport,
        live: liveJobStatus,
        video: videoForRun,
        autoPublish: savedSettings.isAutoApprove,
        renderStageLabel,
        stalled,
        connectionLost,
      }),
    [
      runningNow,
      visibleRunProblem,
      runReport,
      liveJobStatus,
      videoForRun,
      savedSettings.isAutoApprove,
      renderStageLabel,
      stalled,
      connectionLost,
    ]
  );

  const elapsedMs = runStartedAt ? Math.max(0, istNowMs - runStartedAt) : 0;
  const showLivePanel = runningNow || Boolean(runReport) || Boolean(runProblem);
  const cronMatchesPreset = CRON_PRESETS.some((preset) => preset.value === settings.cronSchedule);
  const savedTime = cronToIstTime(savedSettings.cronSchedule);

  /* ------------------------------------------------------------------------
     Actions
     ------------------------------------------------------------------------ */

  interface AnalyzeResponse {
    ok?: boolean;
    error?: string;
    settings?: Partial<AutopilotSettingsState>;
    detectedNiche?: string;
    audienceLanguage?: string;
    contentStyle?: string;
    nicheConfidence?: number;
  }

  function toProfileSummary(d: AnalyzeResponse): ChannelProfileSummary {
    return {
      platform: "connected",
      detectedNiche: String(d.detectedNiche ?? ""),
      audienceLanguage: String(d.audienceLanguage ?? ""),
      contentStyle: String(d.contentStyle ?? ""),
      lastAnalyzedAt: new Date().toISOString(),
    } as ChannelProfileSummary;
  }

  async function saveSettings(
    nextOverride?: Partial<AutopilotSettingsState>,
    opts?: { onlyOverride?: boolean }
  ) {
    if (!settingsLoadedRef.current) {
      reportProblem(
        simpleProblem(
          "save",
          "Your settings have not loaded yet",
          "We need your saved settings before we can change them, so nothing was saved.",
          "Press Sync, wait for it to finish, then try again.",
          { action: "sync", stage: "settings" }
        )
      );
      return;
    }

    setSaving(true);
    clearMessages();
    const base = opts?.onlyOverride ? savedSettings : settings;
    const payload = { ...base, ...(nextOverride || {}), studioCustomization: studioCustom };

    try {
      const d = await callApi<{ settings?: Partial<AutopilotSettingsState>; readiness?: ReadinessState }>(
        "/api/autopilot/settings",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        { expectBody: true }
      );

      const saved = { ...INITIAL_SETTINGS, ...(d.settings || payload) };
      setSettings((current) => (opts?.onlyOverride ? { ...current, ...nextOverride } : saved));
      setSavedSettings(saved);
      if (d.readiness) setReadiness(d.readiness);

      const nextRun = getNextCronInfo(saved.cronSchedule, Date.now());
      setBannerMsg(
        saved.isActive
          ? `Autopilot is on. Your next video is scheduled for ${nextRun.label} (${nextRun.countdown}).`
          : "Your settings are saved."
      );
      pushActivityLog(
        "settings",
        saved.isActive ? "Autopilot turned on" : "Settings saved",
        `${payload.category} / ${payload.subCategory}, ${languageLabel(payload.language)}, posts daily at ${formatClock12(
          cronToIstTime(payload.cronSchedule)
        )} IST`
      );
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "save"));
    } finally {
      setSaving(false);
    }
  }

  async function analyzeRealProfile() {
    setAnalyzing(true);
    clearMessages();
    try {
      const d = await callApi<AnalyzeResponse>(
        "/api/autopilot/analyze",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applyToSettings: true, forceRefresh: true }),
        },
        { expectBody: true }
      );
      if (!d.ok) {
        throw new ApiFailure({
          code: "ANALYZE_FAILED",
          status: 200,
          message: d.error || "The analysis did not return a result.",
        });
      }
      if (d.settings) {
        setSettings((prev) => ({ ...prev, ...d.settings }));
        setSavedSettings((prev) => ({ ...prev, ...d.settings }));
      }
      setProfile(toProfileSummary(d));
      setAnalysisReport(d as unknown as DeepAnalysisReport);
      setActiveTab("intelligence" as ActiveTab);

      const message = `We found your topic: ${d.detectedNiche} in ${languageLabel(
        String(d.audienceLanguage || "")
      )}, with ${d.nicheConfidence || 92}% confidence.`;
      setBannerMsg(message);
      pushActivityLog("analyze", "Channel analyzed", message);
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "analyze"));
    } finally {
      setAnalyzing(false);
    }
  }

  async function runPreflight() {
    setPreflightLoading(true);
    setProblem(null);
    try {
      const d = await callApi<Record<string, unknown>>("/api/autopilot/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dryRunCheckOnly: true,
          manualRun: true,
          allowConcurrent,
          overrideCategory: settings.category,
          overrideSubCategory: settings.subCategory,
          overrideLanguage: settings.language,
          durationSec: overrideDuration,
        }),
      });
      const readinessData = asRecord(d.readiness);
      const effective = asRecord(d.effectiveParameters);
      const sla = asRecord(d.slaAndCost);
      const estimate = Number(sla.estimatedTotalQueueSeconds);

      setPreflight({
        canRunNow: Boolean(readinessData.canRunNow),
        blockingReasons: asStringList(readinessData.blockingReasons),
        warnings: asStringList(readinessData.warnings),
        estimatedSeconds: Number.isFinite(estimate) ? estimate : null,
        checkedAt: new Date().toISOString(),
        language: String(effective.language || settings.language),
        category: String(effective.category || settings.category),
        subCategory: String(effective.subCategory || settings.subCategory),
        durationSec: Number(effective.durationSec) || overrideDuration,
      });
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "preflight"));
    } finally {
      setPreflightLoading(false);
    }
  }

  async function runAutopilotNow(customOverride?: {
    category?: string;
    subCategory?: string;
    language?: string;
    duration?: number;
  }) {
    const activePlan = SUBSCRIPTION_PLANS[subscription.tier] || SUBSCRIPTION_PLANS.FREE;
    const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyCount = dbVideos.filter((video) => new Date(video.createdAt).getTime() >= weekAgoMs).length;

    if (activePlan.weeklyVideoLimit > 0 && weeklyCount >= activePlan.weeklyVideoLimit) {
      setRunReport(null);
      setRunStartedAt(Date.now());
      setRunProblem(
        simpleProblem(
          "run",
          "You have reached your weekly video limit",
          `Your Free plan includes ${activePlan.weeklyVideoLimit} videos each week, and you have used all of them. Nothing was started.`,
          "Upgrade to Pro for unlimited videos, or wait until next week.",
          { action: "upgrade", stage: "checks" }
        )
      );
      setUpgradeModalOpen(true);
      setActiveTab("command" as ActiveTab);
      return;
    }

    if (runBusyRef.current) return;
    if (!allowConcurrent && cooldownSec > 0) return;

    runBusyRef.current = true;
    lastRunArgsRef.current = customOverride;
    setRunningNow(true);
    clearMessages();
    setRunProblem(null);
    setRunReport(null);
    setLiveJobStatus(null);
    setPollHealth(EMPTY_POLL_HEALTH);
    setDismissedRenderJobId(null);
    setRunStartedAt(Date.now());
    setActiveTab("command" as ActiveTab);

    const effectiveCategory = customOverride?.category || settings.category;
    const effectiveSub = customOverride?.subCategory || settings.subCategory;
    const effectiveLang = customOverride?.language || settings.language;
    const effectiveDuration = customOverride?.duration || overrideDuration;

    try {
      const d = await callApi<AutopilotRunReport & { queuedCount?: number; batchErrors?: Array<{ index: number; error: string }> }>(
        "/api/autopilot/run",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            manualRun: true,
            allowConcurrent,
            overrideCategory: effectiveCategory,
            overrideSubCategory: effectiveSub,
            overrideLanguage: effectiveLang,
            durationSec: effectiveDuration,
            studioCustomization: studioCustom,
          }),
        },
        { expectBody: true }
      );

      terminalLoggedRef.current = null;
      setRunReport(d);
      setBannerMsg(`Your video "${d.title}" is in the queue. Follow its progress below.`);
      pushActivityLog(
        "run",
        "Video started",
        `"${d.title}" (${effectiveCategory} / ${effectiveSub}, ${effectiveDuration}s)`
      );

      if (Array.isArray(d.batchErrors) && d.batchErrors.length > 0) {
        setBatchWarning(
          `Only ${d.queuedCount ?? 1} video was queued. ${d.batchErrors
            .map((item) => `Video ${item.index} failed: ${item.error}`)
            .join(" ")}`
        );
      }
      void Promise.all([loadJobs(), loadDbVideos()]);
    } catch (err: unknown) {
      const info = describeProblem(err, "run");
      if (err instanceof ApiFailure && err.code === "RATE_LIMITED" && err.retryAfterSec) {
        setCooldownUntil(Date.now() + err.retryAfterSec * 1000);
      }
      setRunProblem(info);
      pushActivityLog("error", info.title, info.whatHappened);
    } finally {
      runBusyRef.current = false;
      setRunningNow(false);
    }
  }

  async function recoverJob(jobId: string) {
    setRecoveringJobId(jobId);
    setProblem(null);
    try {
      const d = await callApi<{ recoveredStaleJobs?: number }>("/api/autopilot/run", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const count = Number(d.recoveredStaleJobs ?? 0);
      setCooldownUntil(0);
      setPollHealth((prev) => ({ ...prev, lastProgressAt: Date.now() }));
      setBannerMsg(
        count > 0
          ? "The stuck video was stopped. You can start a new one now."
          : "Nothing needed recovering. The video is still running normally, so please give it a little longer."
      );
      pushActivityLog(
        "run",
        count > 0 ? "Stuck video recovered" : "Recovery checked",
        `Job ${jobId.slice(0, 8)}: ${count} job(s) recovered.`
      );
      await Promise.all([loadJobs(), loadDbVideos(), refreshReadiness()]);
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "recover"));
    } finally {
      setRecoveringJobId(null);
    }
  }

  async function cancelJob(jobId: string) {
    setCancellingJobId(jobId);
    setProblem(null);
    try {
      const d = await callApi<{ abortedCount?: number }>(
        `/api/autopilot/run?jobId=${encodeURIComponent(jobId)}`,
        { method: "DELETE" }
      );
      const count = Number(d.abortedCount ?? 0);
      setCooldownUntil(0);
      setBannerMsg(
        count > 0
          ? "The render was cancelled. You can start a new video now."
          : "There was nothing to cancel. The video may have already finished."
      );
      pushActivityLog("run", "Render cancelled", `Job ${jobId.slice(0, 8)}: ${count} job(s) stopped.`);
      await Promise.all([loadJobs(), loadDbVideos(), refreshReadiness()]);
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "abort"));
    } finally {
      setCancellingJobId(null);
    }
  }

  async function quickApproveDbVideo(video: DbVideoRecord): Promise<boolean> {
    setApprovingId(video.id);
    setProblem(null);
    try {
      await callApi("/api/db/videos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: video.id, status: "approved", adminApproved: true }),
      });
      setBannerMsg(`"${video.title}" is approved and ready to publish.`);
      pushActivityLog("approval", "Video approved", `You approved "${video.title}".`);
      setSelectedVideoIds((prev) => prev.filter((id) => id !== video.id));
      await Promise.all([loadDbVideos(), refreshReadiness()]);
      return true;
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "approve"));
      return false;
    } finally {
      setApprovingId(null);
    }
  }

  async function rejectDbVideo(video: DbVideoRecord) {
    setRejectingId(video.id);
    setProblem(null);
    try {
      await callApi("/api/db/videos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: video.id, status: "rejected", adminApproved: false }),
      });
      setBannerMsg(`"${video.title}" was rejected and will not be published.`);
      setSelectedVideoIds((prev) => prev.filter((id) => id !== video.id));
      pushActivityLog("approval", "Video rejected", `You rejected "${video.title}".`);
      await loadDbVideos();
    } catch (err: unknown) {
      reportProblem(describeProblem(err, "reject"));
    } finally {
      setRejectingId(null);
    }
  }

  async function handleBulkApproveSelected() {
    if (selectedVideoIds.length === 0) return;
    setBulkApproving(true);
    setProblem(null);
    let approvedCount = 0;
    const failedIds: string[] = [];
    try {
      for (const id of selectedVideoIds) {
        try {
          await callApi("/api/db/videos", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, status: "approved", adminApproved: true }),
          });
          approvedCount += 1;
        } catch {
          failedIds.push(id);
        }
      }

      if (failedIds.length > 0) {
        reportProblem(
          simpleProblem(
            "approve",
            "Some videos could not be approved",
            `${approvedCount} videos were approved. ${failedIds.length} could not be updated and are still selected.`,
            "Press Approve selected again to retry the ones that failed.",
            { action: "none", severity: "warning", stage: "review" }
          )
        );
      } else {
        setBannerMsg(`${approvedCount} ${approvedCount === 1 ? "video is" : "videos are"} approved.`);
      }
      pushActivityLog("approval", "Bulk approval finished", `${approvedCount} approved, ${failedIds.length} failed.`);
      setSelectedVideoIds(failedIds);
      await Promise.all([loadDbVideos(), refreshReadiness()]);
    } finally {
      setBulkApproving(false);
    }
  }

  async function approveFromPreview() {
    if (!previewVideo?.id) return;
    const target = dbVideos.find((video) => video.id === previewVideo.id);
    if (!target) return;
    const ok = await quickApproveDbVideo(target);
    if (ok) setPreviewVideo((prev) => (prev ? { ...prev, adminApproved: true } : null));
  }

  function toggleVideoSelection(id: string) {
    setSelectedVideoIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function applyIstTimeToCron() {
    const hour = Math.min(23, Math.max(0, Math.trunc(customIstHour) || 0));
    const minute = Math.min(59, Math.max(0, Math.trunc(customIstMinute) || 0));
    const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    const newCron = istTimeToCron(time);
    setSettings((prev) => ({ ...prev, cronSchedule: newCron }));
    setBannerMsg(`The daily time is set to ${formatClock12(time)} IST. Press Save changes to apply it.`);
  }

  function handleCopy(text: string, label: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  }

  function downloadCalendarBlueprint() {
    const nicheLabel = String(
      analysisReport?.detectedNiche || profile?.detectedNiche || settings.category || "autopilot"
    );

    const analysedPlan = ((analysisReport?.calendarPlan ?? []) as unknown[])
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .filter(Boolean);

    let planLines: string[];
    if (analysedPlan.length > 0) {
      planLines = analysedPlan;
    } else if (nicheLabel.toLowerCase().includes("psych")) {
      planLines = FALLBACK_PSYCHOLOGY_PLAN;
    } else {
      reportProblem(
        simpleProblem(
          "calendar",
          "There is no content plan for this topic yet",
          "A weekly plan is created when we analyze your channel, and that has not happened for this topic.",
          'Press "Detect my topic" in Connected accounts, then download the plan again.',
          { action: "none", severity: "warning" }
        )
      );
      return;
    }

    const content = [
      `# 7-day Autopilot content plan (${nicheLabel.toUpperCase()})`,
      `Created: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`,
      `Schedule: ${metricsSummary.scheduleLabel}`,
      "",
      ...planLines.map((line, index) => `${index + 1}. ${line}`),
    ].join("\n");

    downloadTextFile(`autopilot-7day-plan-${nicheLabel.replace(/[^a-z0-9_-]+/gi, "_")}.txt`, content);
  }

  async function turnOn(useAccountNiche: boolean) {
    clearMessages();
    let pick = {
      category: settings.category,
      subCategory: settings.subCategory,
      language: settings.language,
    };

    if (useAccountNiche) {
      setDetecting(true);
      try {
        const d = await callApi<AnalyzeResponse>(
          "/api/autopilot/analyze",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ applyToSettings: true, forceRefresh: true }),
          },
          { expectBody: true }
        );
        const category: string | undefined =
          d.settings?.category ||
          CATEGORIES.find((item) => item.value === String(d.detectedNiche).toLowerCase())?.value;
        if (!d.ok || !category) {
          throw new ApiFailure({
            code: "NICHE_NOT_FOUND",
            status: 200,
            message: d.error || "We could not work out your topic from this account.",
          });
        }
        pick = {
          category,
          subCategory: d.settings?.subCategory || (SUBTOPIC_SUGGESTIONS[category] || [])[0] || pick.subCategory,
          language: d.settings?.language || pick.language,
        };
        setProfile(toProfileSummary(d));
        setAnalysisReport(d as unknown as DeepAnalysisReport);
      } catch (err: unknown) {
        const why = err instanceof Error ? err.message : "We could not work out your topic.";
        reportProblem(
          simpleProblem(
            "turnOn",
            "We could not find your channel's topic",
            "Autopilot is still off because we need a topic before it can create videos.",
            'Pick a topic under Schedule and Rules, then press "Turn on with my own settings".',
            { action: "none", stage: "settings", details: [why] }
          )
        );
        return;
      } finally {
        setDetecting(false);
      }
    }

    await saveSettings(
      {
        ...pick,
        isActive: true,
        // Only replace the schedule if the user picked a time.
        ...(postTime ? { cronSchedule: istTimeToCron(postTime) } : {}),
        isAutoApprove: skipReview && Boolean(readiness?.canEnableAutoApprove),
      },
      { onlyOverride: true }
    );
  }

  function handleProblemAction(action: ProblemAction, context: ProblemContext) {
    if (action === "upgrade") {
      setUpgradeModalOpen(true);
      return;
    }
    if (action === "sync") {
      void loadAll({ preserveEdits: isDirty });
      return;
    }
    if (action === "recover") {
      if (runReport?.jobId) void recoverJob(runReport.jobId);
      return;
    }
    if (action !== "retry") return;

    switch (context) {
      case "run":
      case "render":
        void runAutopilotNow(lastRunArgsRef.current);
        break;
      case "preflight":
        void runPreflight();
        break;
      case "save":
        void saveSettings();
        break;
      case "analyze":
        void analyzeRealProfile();
        break;
      case "turnOn":
        void turnOn(true);
        break;
      case "abort":
        if (runReport?.jobId) void cancelJob(runReport.jobId);
        break;
      default:
        void loadAll({ preserveEdits: isDirty });
    }
  }

  function dismissGuide() {
    setShowGuide(false);
    try {
      localStorage.setItem(STORAGE_KEY_HOW_IT_WORKS, "1");
    } catch {
      // Ignore. The guide just comes back on the next visit.
    }
  }

  function openGuide() {
    setShowGuide(true);
    try {
      localStorage.removeItem(STORAGE_KEY_HOW_IT_WORKS);
    } catch {
      // Ignore.
    }
  }

  function openPreviewFromRecord(video: DbVideoRecord) {
    if (!video.videoFileUrl) return;
    setPreviewVideo({
      id: video.id,
      title: video.title,
      url: video.videoFileUrl,
      script: video.script,
      hook: video.hook,
      adminApproved: video.adminApproved,
    });
  }

  /* ------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  if (loading) return <LoadingScreen />;

  const accountName = ytStatus?.connected
    ? ytStatus.channelName || "YouTube"
    : igStatus?.connected
    ? igStatus.username || "Instagram"
    : null;

  const topicDetectedFromAccount =
    Boolean(profile?.detectedNiche) &&
    String(profile?.detectedNiche).toLowerCase() === savedSettings.category.toLowerCase();

  const checklistItems: ChecklistItem[] = [
    {
      id: "connect",
      title: "Connect your account",
      body: "Link YouTube or Instagram so Autopilot can learn from your channel and publish for you.",
      done: anyConnected,
      action: (
        <div className="flex flex-wrap gap-2">
          <a href="/api/auth/youtube" className={btnClass("primary", "sm")}>
            Connect YouTube
          </a>
          <a href="/api/instagram?action=connect" className={btnClass("secondary", "sm")}>
            Connect Instagram
          </a>
        </div>
      ),
    },
    {
      id: "topic",
      title: "Choose your topic",
      body: "We can detect it from your channel, or you can pick one yourself.",
      done: Boolean(profile?.detectedNiche) || savedSettings.isActive,
      action: (
        <Btn variant="secondary" size="sm" onClick={() => setActiveTab("schedule" as ActiveTab)}>
          Open Schedule and Rules
        </Btn>
      ),
    },
    {
      id: "on",
      title: "Turn Autopilot on",
      body: "One video is created for you every day at the time you chose.",
      done: savedSettings.isActive,
      action: (
        <Btn
          variant="primary"
          size="sm"
          disabled={!anyConnected || saving || detecting}
          onClick={() => void turnOn(true)}
        >
          Turn on
        </Btn>
      ),
    },
    {
      id: "approve",
      title: "Approve your first video",
      body: "After one approval you can let Autopilot publish on its own.",
      done: Boolean(readiness?.canEnableAutoApprove),
      action: (
        <Btn variant="secondary" size="sm" onClick={() => setActiveTab("vault" as ActiveTab)}>
          Open Video Vault
        </Btn>
      ),
    },
  ];

  const tabKey = String(activeTab);
  const isStudioTab = tabKey === "voice" || tabKey === "face";

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 text-slate-100">
      {/* 1. Main control: on/off switch, daily time, and the main actions */}
      <HeroControl
        isActive={settings.isActive}
        savedAutoApprove={savedSettings.isAutoApprove}
        anyConnected={anyConnected}
        accountName={accountName}
        topicLabel={savedSettings.subCategory || "Not chosen yet"}
        topicSource={topicDetectedFromAccount ? "Detected from your account" : "Saved or default setting"}
        videoCount={dbVideos.length}
        pendingCount={metricsSummary.pendingApprovalCount}
        publishedCount={metricsSummary.publishedCount}
        nextRunLabel={cronInfo.label}
        nextRunCountdown={cronInfo.countdown}
        saving={saving}
        detecting={detecting}
        running={runningNow}
        syncing={syncingAll}
        cooldownSec={cooldownSec}
        canEnableAutoApprove={Boolean(readiness?.canEnableAutoApprove)}
        skipReview={skipReview}
        postTime={postTime}
        savedTime={savedTime}
        optionsOpen={showRunOverrides}
        lastSyncedTime={lastSyncedTime}
        onToggleMain={() =>
          settings.isActive ? void saveSettings({ isActive: false }, { onlyOverride: true }) : void turnOn(true)
        }
        onTurnOnWithSettings={() => void turnOn(false)}
        onSavePostTime={() =>
          void saveSettings({ cronSchedule: istTimeToCron(postTime) }, { onlyOverride: true }).then(() =>
            setPostTime("")
          )
        }
        onChangePostTime={setPostTime}
        onChangeSkipReview={setSkipReview}
        onRunNow={() => void runAutopilotNow()}
        onToggleOptions={() => setShowRunOverrides((prev) => !prev)}
        onSync={() => void loadAll({ preserveEdits: isDirty })}
        onShowGuide={openGuide}
      />

      {showRunOverrides && (
        <RunOptionsPanel
          durationSec={overrideDuration}
          onDuration={setOverrideDuration}
          allowConcurrent={allowConcurrent}
          onAllowConcurrent={setAllowConcurrent}
          category={settings.category}
          subCategory={settings.subCategory}
          language={settings.language}
          preflight={preflight}
          preflightLoading={preflightLoading}
          onPreflight={() => void runPreflight()}
        />
      )}

      {/* 2. Messages: incidents, problems and confirmations */}
      {metricsSummary.isUsingOldUtcDefault && (
        <SchedulePrompt
          saving={saving}
          onSwitch={() => void saveSettings({ cronSchedule: PEAK_IST_CRON }, { onlyOverride: true })}
        />
      )}

      {readiness?.hasCriticalIncident && <IncidentBanner details={readiness.criticalIncidentDetails} />}

      <CooldownNotice seconds={cooldownSec} />

      {problem && (
        <ProblemCard
          problem={problem}
          cooldownSec={cooldownSec}
          busy={syncingAll}
          onDismiss={() => setProblem(null)}
          onAction={(action) => handleProblemAction(action, problem.context)}
        />
      )}

      {batchWarning && <UploadWarning>{batchWarning}</UploadWarning>}

      {bannerMsg && (
        <Banner tone="success" onDismiss={() => setBannerMsg("")}>
          {bannerMsg}
        </Banner>
      )}

      {/* 3. First-time guidance */}
      {showGuide && <HowItWorks onDismiss={dismissGuide} />}
      <SetupChecklist items={checklistItems} />

      {/* 4. Where is my video? Shown while a video is running, or after it stopped */}
      {showLivePanel && (
        <LiveRunPanel
          running={runningNow}
          elapsedMs={elapsedMs}
          runReport={runReport}
          live={liveJobStatus}
          steps={journeySteps}
          problem={visibleRunProblem}
          currentStageIdx={currentStageIdx}
          stalled={stalled}
          connectionLost={connectionLost}
          recovering={Boolean(runReport?.jobId) && recoveringJobId === runReport?.jobId}
          cancelling={Boolean(runReport?.jobId) && cancellingJobId === runReport?.jobId}
          syncing={syncingAll}
          cooldownSec={cooldownSec}
          copiedText={copiedText}
          onCopy={handleCopy}
          onPreview={() => {
            if (!runReport || !liveJobStatus?.videoUrl) return;
            setPreviewVideo({
              title: runReport.title,
              url: liveJobStatus.videoUrl,
              script: runReport.fullNarrationScript,
              hook: runReport.hook,
            });
          }}
          onRecover={() => {
            if (runReport?.jobId) void recoverJob(runReport.jobId);
          }}
          onCancel={() => {
            if (runReport?.jobId) void cancelJob(runReport.jobId);
          }}
          onProblemAction={(action) => {
            const context = visibleRunProblem?.context ?? "run";
            handleProblemAction(action, context);
          }}
          onDismissProblem={() => {
            if (runProblem) setRunProblem(null);
            else if (runReport?.jobId) setDismissedRenderJobId(runReport.jobId);
          }}
        />
      )}

      {/* 5. Sections */}
      <TabBar
        activeTab={activeTab}
        vaultCount={dbVideos.length}
        logCount={activityLogs.length}
        pendingCount={metricsSummary.pendingApprovalCount}
        onChange={setActiveTab}
      />

      <div id="autopilot-tab-panel" role="tabpanel" className="space-y-6">
        {tabKey === "command" && (
          <div className="space-y-6">
            <NeonOverviewDeck
              healthScore={metricsSummary.successRate ?? 100}
              weeklyQuota={metricsSummary.weeklyQuota}
              anyConnected={anyConnected}
              currentTier={subscription.tier}
              videosGeneratedThisWeek={videosThisWeek}
              ytStatus={ytStatus}
              igStatus={igStatus}
              dbVideos={dbVideos}
              activityLogs={activityLogs}
              runningNow={runningNow}
              onOpenStudioCommand={() => setShowRunOverrides((prev) => !prev)}
              onOpenScheduleTab={() => setActiveTab("schedule" as ActiveTab)}
              onOpenVaultTab={() => setActiveTab("vault" as ActiveTab)}
              onOpenLogsTab={() => setActiveTab("logs" as ActiveTab)}
              onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
              onGenerateNewClip={() => void runAutopilotNow()}
            />

            <LiveStudioNextDeck
              settings={settings}
              setSettings={setSettings}
              studio={studioCustom}
              onChangeStudio={updateStudioCustom}
              dbVideos={dbVideos}
              runReport={runReport}
              liveJobStatus={liveJobStatus}
              analysisReport={analysisReport}
              cronLabel={cronInfo.label}
              cronCountdown={cronInfo.countdown}
              overrideDuration={overrideDuration}
              setOverrideDuration={setOverrideDuration}
              runningNow={runningNow}
              anyConnected={anyConnected}
              approvingId={approvingId}
              onQuickApprove={(video) => void quickApproveDbVideo(video)}
              onPreviewVideo={(video) => setPreviewVideo(video)}
              onRunWithNextBlueprint={(override) => void runAutopilotNow(override)}
              onOpenVoiceTab={() => setActiveTab(VOICE_TAB)}
              onOpenFaceTab={() => setActiveTab(FACE_TAB)}
            />

            <VideoBasisAndQualityCard
              category={settings.category}
              subCategory={settings.subCategory}
              language={settings.language}
              cronLabel={metricsSummary.scheduleLabel}
              studio={studioCustom}
              onChangeStudio={updateStudioCustom}
              onSaveStudio={saveStudioCustom}
              onOpenVoiceTab={() => setActiveTab(VOICE_TAB)}
              onOpenFaceTab={() => setActiveTab(FACE_TAB)}
              onGenerateWithBlueprint={() => void runAutopilotNow()}
              runningNow={runningNow}
            />

            <RecipeGrid
              disabled={runningNow || !anyConnected}
              cooldownSec={cooldownSec}
              onRun={(recipe) =>
                void runAutopilotNow({
                  category: recipe.category,
                  subCategory: recipe.subCategory,
                  language: recipe.language,
                  duration: recipe.duration,
                })
              }
            />

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <AccountsPanel
                  ytStatus={ytStatus}
                  igStatus={igStatus}
                  analyzing={analyzing}
                  anyConnected={anyConnected}
                  onAnalyze={() => void analyzeRealProfile()}
                />
                <RecentRenders
                  jobs={recentJobs}
                  videos={dbVideos}
                  nowMs={istNowMs}
                  recoveringJobId={recoveringJobId}
                  onRefresh={() => void Promise.all([loadJobs(), loadDbVideos()])}
                  onPreview={setPreviewVideo}
                  onInspect={setInspectVideo}
                  onRecoverJob={(jobId) => void recoverJob(jobId)}
                />
              </div>

              <div className="space-y-6 lg:col-span-5">
                <RulesPanel
                  settings={settings}
                  onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                  readiness={readiness}
                  isDirty={isDirty}
                  saving={saving}
                  cronMatchesPreset={cronMatchesPreset}
                  onSave={() => void saveSettings()}
                />
                <LatestVideos
                  videos={dbVideos}
                  approvingId={approvingId}
                  onOpenVault={() => setActiveTab("vault" as ActiveTab)}
                  onInspect={setInspectVideo}
                  onPreview={setPreviewVideo}
                  onApprove={(video) => void quickApproveDbVideo(video)}
                />
              </div>
            </div>
          </div>
        )}

        {tabKey === "voice" && (
          <VoiceStudioPanel studio={studioCustom} onChangeStudio={updateStudioCustom} onSaveStudio={saveStudioCustom} />
        )}

        {tabKey === "face" && (
          <FaceAvatarStudioPanel
            studio={studioCustom}
            onChangeStudio={updateStudioCustom}
            onSaveStudio={saveStudioCustom}
          />
        )}

        {tabKey !== "command" && !isStudioTab && (
          <AutopilotSubPanels
            activeTab={activeTab}
            settings={settings}
            setSettings={setSettings}
            profile={profile}
            analysisReport={analysisReport}
            dbVideos={dbVideos}
            selectedVideoIds={selectedVideoIds}
            toggleVideoSelection={toggleVideoSelection}
            vaultFilter={vaultFilter}
            setVaultFilter={setVaultFilter}
            vaultSearch={vaultSearch}
            setVaultSearch={setVaultSearch}
            filteredVaultVideos={filteredVaultVideos}
            pendingCount={metricsSummary.pendingApprovalCount}
            approvedCount={metricsSummary.approvedCount}
            publishedCount={metricsSummary.publishedCount}
            approvingId={approvingId}
            rejectingId={rejectingId}
            bulkApproving={bulkApproving}
            analyzing={analyzing}
            saving={saving}
            runningNow={runningNow}
            anyConnected={anyConnected}
            copiedText={copiedText}
            istNowMs={istNowMs}
            customIstHour={customIstHour}
            setCustomIstHour={setCustomIstHour}
            customIstMinute={customIstMinute}
            setCustomIstMinute={setCustomIstMinute}
            activityLogs={activityLogs}
            setActivityLogs={setActivityLogs}
            onRefreshVault={() => void loadDbVideos()}
            onBulkApprove={() => void handleBulkApproveSelected()}
            onQuickApprove={(video) => void quickApproveDbVideo(video)}
            onRejectVideo={(video) => void rejectDbVideo(video)}
            onPreviewVideo={(video) => setPreviewVideo(video)}
            onInspectScript={(video) => setInspectVideo(video)}
            onCopy={handleCopy}
            onAnalyzeProfile={() => void analyzeRealProfile()}
            onRunNow={() => void runAutopilotNow()}
            onSaveSettings={(override) => void saveSettings(override)}
            onApplyIstTime={applyIstTimeToCron}
            onDownloadCalendar={downloadCalendarBlueprint}
          />
        )}
      </div>

      <ShortcutFooter />

      {/* 6. Windows and drawers */}
      {inspectVideo && (
        <ScriptDrawer
          video={inspectVideo}
          copiedText={copiedText}
          onCopy={handleCopy}
          onClose={() => setInspectVideo(null)}
          onPlay={() => {
            const target = inspectVideo;
            setInspectVideo(null);
            openPreviewFromRecord(target);
          }}
          onApprove={() => {
            const target = inspectVideo;
            setInspectVideo(null);
            void quickApproveDbVideo(target);
          }}
        />
      )}

      {previewVideo && (
        <VideoPreviewModal
          video={previewVideo}
          approving={approvingId === previewVideo.id}
          onClose={() => setPreviewVideo(null)}
          onApprove={() => void approveFromPreview()}
        />
      )}

      <NeonProUpgradeModal
        open={upgradeModalOpen}
        currentTier={subscription.tier}
        onClose={() => setUpgradeModalOpen(false)}
        onUpgraded={(nextSub) => {
          setSubscription(nextSub);
          setRunProblem((current) => (current?.action === "upgrade" ? null : current));
          setBannerMsg(`You are now on the ${nextSub.tier} plan. Unlimited renders and automatic publishing are unlocked.`);
          pushActivityLog("settings", "Plan upgraded", `Upgraded to ${nextSub.tier} (${nextSub.cycle}).`);
        }}
      />
    </div>
  );
}
