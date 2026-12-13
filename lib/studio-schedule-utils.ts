export const BUILD_LEAD_MINUTES = 25;
export const OVERDUE_GRACE_MS = 6 * 60 * 60 * 1000;
export const MAX_BUILD_ATTEMPTS = 3;
export const RETRY_COOLDOWN_MS = 10 * 60 * 1000;

export type ScheduleMeta = Record<string, unknown>;
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export function parseScheduleMeta(raw: string | null | undefined): ScheduleMeta {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as ScheduleMeta)
      : {};
  } catch {
    return {};
  }
}

export function metaString(meta: ScheduleMeta, key: string, fallback = ""): string {
  const value = meta[key];
  return typeof value === "string" && value ? value : fallback;
}

export function metaNumber(meta: ScheduleMeta, key: string, fallback = 0): number {
  const value = meta[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function resolveBuildAt(
  meta: ScheduleMeta,
  scheduledAt: string | Date | null | undefined
): Date | null {
  const fromMeta = toValidDate(metaString(meta, "buildAt") || null);
  if (fromMeta) return fromMeta;
  const publishAt = toValidDate(scheduledAt);
  return publishAt ? new Date(publishAt.getTime() - BUILD_LEAD_MINUTES * 60 * 1000) : null;
}

export type ScheduleStage =
  | "waiting"
  | "due"
  | "building"
  | "failed"
  | "blocked"
  | "overdue"
  | "no-time";

export interface ScheduleStageInfo {
  stage: ScheduleStage;
  label: string;
  hint: string;
  tone: Tone;
  publishAt: Date | null;
  buildAt: Date | null;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "now";
  const totalMin = Math.round(ms / 60000);
  if (totalMin < 1) return "in under a minute";
  if (totalMin < 60) return `in ${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours < 24) return mins ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `in ${days}d ${remHours}h` : `in ${days}d`;
}

export function classifySchedule(
  item: { scheduledAt: string | Date | null; metadataJson?: string | null },
  now: Date = new Date()
): ScheduleStageInfo {
  const meta = parseScheduleMeta(item.metadataJson);
  const publishAt = toValidDate(item.scheduledAt);
  const buildAt = resolveBuildAt(meta, item.scheduledAt);
  const error = metaString(meta, "lastError");
  const attempts = metaNumber(meta, "buildAttempts", 0);
  const hasJob = Boolean(metaString(meta, "renderJobId"));
  const base = { publishAt, buildAt };

  if (!publishAt) {
    return {
      ...base,
      stage: "no-time",
      label: "No time set",
      hint: "This item has no date. Click Edit, then set a new schedule.",
      tone: "neutral",
    };
  }

  if (error) {
    if (meta.buildBlocked === true) {
      return { ...base, stage: "blocked", label: "Needs a fix", hint: error, tone: "warning" };
    }
    return {
      ...base,
      stage: "failed",
      label: "Build failed",
      hint:
        attempts >= MAX_BUILD_ATTEMPTS
          ? `${error} Click "Retry now" to try again.`
          : `${error} We will retry automatically.`,
      tone: "danger",
    };
  }

  if (now.getTime() - publishAt.getTime() > OVERDUE_GRACE_MS) {
    return {
      ...base,
      stage: "overdue",
      label: "Missed",
      hint: "The publish time already passed. Build it now, or cancel it.",
      tone: "neutral",
    };
  }

  if (hasJob) {
    return {
      ...base,
      stage: "building",
      label: "Building",
      hint: "Your HD video is being created. It will appear in Approvals when ready.",
      tone: "info",
    };
  }

  if (buildAt && buildAt.getTime() <= now.getTime()) {
    return {
      ...base,
      stage: "due",
      label: "Starting soon",
      hint: "Build starts automatically in about a minute.",
      tone: "info",
    };
  }

  return {
    ...base,
    stage: "waiting",
    label: "Scheduled",
    hint: buildAt
      ? `Build starts ${formatCountdown(buildAt.getTime() - now.getTime())}.`
      : "Waiting for its turn.",
    tone: "success",
  };
}

export interface RenderStatusView {
  label: string;
  tone: Tone;
  terminal: boolean;
  needsRetry: boolean;
  spinning: boolean;
}

export function describeRenderStatus(status: string): RenderStatusView {
  switch (status) {
    case "queued":
      return { label: "Waiting in line", tone: "info", terminal: false, needsRetry: false, spinning: true };
    case "active":
    case "running":
    case "processing":
      return { label: "Building HD video", tone: "info", terminal: false, needsRetry: false, spinning: true };
    case "completed":
      return { label: "HD Video is ready", tone: "success", terminal: true, needsRetry: false, spinning: false };
    case "retryable":
      return { label: "Hit a problem", tone: "warning", terminal: false, needsRetry: true, spinning: false };
    case "failed":
      return { label: "Could not finish", tone: "danger", terminal: true, needsRetry: true, spinning: false };
    case "cancelled":
    case "canceled":
      return { label: "Cancelled", tone: "neutral", terminal: true, needsRetry: true, spinning: false };
    default:
      return { label: status || "Working", tone: "neutral", terminal: false, needsRetry: false, spinning: true };
  }
}

export function friendlyRenderError(code?: string | null): string {
  if (!code) return "Something went wrong while building this video. Please try again.";
  const c = code.toLowerCase();
  if (/voice|tts|speech|audio/.test(c))
    return "The AI voice could not be created. Pick another voice, or try again in a minute.";
  if (/scene|asset|image|media|clip|footage|visual/.test(c))
    return "Some scene visuals could not be created. Open the project, click Sync Scenes from Script, and try again.";
  if (/timeout|timed|deadline/.test(c))
    return "The build took too long and was stopped. Try a shorter video, or retry.";
  if (/quota|rate|limit|429|credit/.test(c))
    return "The AI service is busy or its limit was reached. Please retry after a few minutes.";
  if (/auth|token|credential|key|permission/.test(c))
    return "A connected service rejected the request (login or key problem). Reconnect it in Settings.";
  if (/script|topic|preflight|validation|invalid/.test(c))
    return "Your script or settings are incomplete. Open the project and check the script and scenes.";
  if (/ffmpeg|encode|render|compose|mux|upload|storage/.test(c))
    return "The final video could not be put together. Please retry.";
  return `The build stopped (code: ${code}). Please retry. If it keeps failing, share this code with support.`;
}

export function platformLabel(platform: string): string {
  switch (platform) {
    case "youtube-shorts":
      return "YouTube Shorts";
    case "youtube":
      return "YouTube";
    case "instagram-reels":
      return "Instagram Reels";
    case "instagram":
      return "Instagram";
    default:
      return platform || "Unknown";
  }
}

export function humanizeKey(value: string | undefined | null): string {
  if (!value) return "";
  const text = value.replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}