export type ActiveTab = "command" | "vault" | "intelligence" | "schedule" | "logs";
export type VaultFilter = "all" | "pending" | "approved" | "published";

export type AutopilotSettingsState = {
  category: string;
  subCategory: string;
  cronSchedule: string;
  isAutoApprove: boolean;
  language: string;
  isActive: boolean;
};

export type ReadinessState = {
  hasConnectedPlatform: boolean;
  hasCriticalIncident: boolean;
  criticalIncidentDetails: string | null;
  canEnableAutoApprove: boolean;
  hasCredits: boolean;
};

export type ChannelProfileSummary = {
  platform: string;
  detectedNiche: string;
  audienceLanguage: string;
  contentStyle: string;
  lastAnalyzedAt?: string;
  intelligenceScore?: number;
};

export type VideoSampleMetric = {
  id: string;
  title: string;
  views: number;
  likes: number;
  comments: number;
  engagementRatePct: number;
  outlierMultiplier: number;
  publishedAt: string;
  isShortForm: boolean;
};

export type PlatformTelemetry = {
  platform: "youtube" | "instagram";
  accountName: string;
  accountId: string;
  dataSource: "live_api" | "error";
  warning?: string;
  metrics: {
    followersOrSubscribers: number;
    totalViews: number;
    mediaCount: number;
    avgEngagementPerPost: number;
  };
  benchmarks: {
    sampleSize: number;
    avgViews: number;
    medianViews: number;
    avgLikes: number;
    avgComments: number;
    avgEngagementRatePct: number;
    bestPostingHourUtc: number | null;
    shortsSharePct: number;
    detectedScriptMix: string;
  };
  topOutliers: VideoSampleMetric[];
};

export type DeepAnalysisReport = {
  detectedNiche: string;
  subCategory: string;
  audienceLanguage: string;
  contentStyle: string;
  recommendedCron: string;
  nicheConfidence?: number;
  audiencePersona?: string;
  bestTopics?: string[];
  underperforming?: string[];
  contentGaps?: string[];
  winningHooks?: string[];
  hookFormulas?: string[];
  calendarPlan?: string[];
  platformsAnalyzed?: PlatformTelemetry[];
};

export type AutopilotRunReport = {
  projectId: string;
  jobId: string;
  topic: string;
  hook: string;
  title: string;
  angle?: string;
  hashtags?: string[];
  scriptBeats?: Array<{ secondRange: string; narration: string; visualCue: string }>;
  fullNarrationScript?: string;
  noveltyScore?: number;
  enginePlan?: { engineId?: string; label?: string; creditCost?: number };
  publishRecords?: Array<{ id: string; platform: string; state: string }>;
};

export type RenderHistoryItem = {
  id: string;
  projectId: string;
  status: string;
  stage: string;
  progress: number;
  errorCode: string | null;
  createdAt: string;
  checkpoint?: {
    title?: string;
    topic?: string;
    source?: string;
    videoUrl?: string;
    audioUrl?: string;
    result?: { videoUrl?: string; outputUrl?: string };
  };
};

export type DbVideoRecord = {
  id: string;
  title: string;
  topic: string;
  subCategory: string;
  status: string;
  adminApproved: boolean;
  videoFileUrl: string | null;
  audioUrl: string | null;
  thumbnailUrl: string | null;
  script: string | null;
  hook: string | null;
  videoType: string;
  youtubeUrl: string | null;
  createdAt: string;
  duplicateIndex?: number;
};

export type ActivityLogEntry = {
  id: string;
  timestamp: string;
  type: "run" | "settings" | "analyze" | "approval" | "error";
  title: string;
  detail: string;
};

export const INITIAL_SETTINGS: AutopilotSettingsState = {
  category: "psychology",
  subCategory: "psychology_shorts",
  cronSchedule: "30 12 * * *",
  isAutoApprove: false,
  language: "hi",
  isActive: false,
};

export const CATEGORIES = [
  { value: "psychology", label: "Psychology & Human Behavior", badge: "High Retention" },
  { value: "motivation", label: "Motivation & Discipline", badge: "Evergreen" },
  { value: "finance", label: "Finance & Wealth", badge: "High RPM" },
  { value: "tech", label: "Tech & Gadgets", badge: "Trending" },
  { value: "ai", label: "AI & Future Tools", badge: "Viral" },
  { value: "health", label: "Health & Wellness", badge: "Mass Appeal" },
  { value: "fitness", label: "Fitness & Longevity", badge: "Visual" },
  { value: "history", label: "Untold History", badge: "Storytelling" },
  { value: "space", label: "Space & Astrophysics", badge: "Awe" },
  { value: "facts", label: "Mind-Blowing Facts", badge: "Fast Hook" },
  { value: "business", label: "Business & Case Studies", badge: "High RPM" },
  { value: "stoicism", label: "Stoicism & Mindset", badge: "High Save Rate" },
  { value: "general", label: "General Viral Mix", badge: "Flexible" },
];

export const SUBTOPIC_SUGGESTIONS: Record<string, string[]> = {
  psychology: ["psychology_shorts", "dark_psychology", "mindset_triggers", "body_language", "cognitive_biases"],
  finance: ["personal_finance", "investing_habits", "money_psychology", "side_hustles"],
  ai: ["ai_tools", "ai_automation", "future_of_work", "ai_news"],
  motivation: ["morning_discipline", "dopamine_detox", "mental_toughness", "focus_habits"],
  stoicism: ["marcus_aurelius", "emotional_control", "inner_peace", "stoic_rules"],
  tech: ["hidden_iphone_tricks", "gadget_reviews", "cyber_privacy", "future_tech"],
};

export const QUICK_LAUNCH_RECIPES = [
  {
    id: "viral-psych-hi",
    name: "Hindi Dark Psychology Hook",
    desc: "High-retention 45s story with pattern interrupt",
    category: "psychology",
    subCategory: "dark_psychology",
    language: "hi",
    duration: 45,
    badge: "94% Retention",
    accent: "from-cyan-500/20 to-blue-600/20 border-cyan-400/35",
  },
  {
    id: "ai-tools-hinglish",
    name: "Hinglish AI Tools Breakdown",
    desc: "Fast-paced 30s tech reel for high saves",
    category: "ai",
    subCategory: "ai_tools",
    language: "hinglish",
    duration: 30,
    badge: "Viral Saves",
    accent: "from-violet-500/20 to-fuchsia-600/20 border-violet-400/35",
  },
  {
    id: "finance-wealth-hi",
    name: "Wealth & Money Mindset",
    desc: "High-RPM 60s deep explainer short",
    category: "finance",
    subCategory: "money_psychology",
    language: "hi",
    duration: 60,
    badge: "High RPM",
    accent: "from-emerald-500/20 to-teal-600/20 border-emerald-400/35",
  },
];

export const CRON_PRESETS = [
  { label: "Daily 6:00 PM IST", sub: "Peak evening Shorts window", value: "30 12 * * *", utc: "12:30 UTC", slotsPerWeek: 7, recommended: true },
  { label: "Daily 9:00 AM IST", sub: "Morning commute & scroll", value: "30 3 * * *", utc: "03:30 UTC", slotsPerWeek: 7 },
  { label: "Twice Daily (9 AM & 6 PM IST)", sub: "2x daily growth cadence", value: "30 3,12 * * *", utc: "03:30 & 12:30 UTC", slotsPerWeek: 14 },
  { label: "Every 2 Days (6:00 PM IST)", sub: "Balanced credit usage", value: "30 12 */2 * *", utc: "12:30 UTC", slotsPerWeek: 4 },
  { label: "Weekdays Only (6:00 PM IST)", sub: "Mon-Fri consistency", value: "30 12 * * 1-5", utc: "12:30 UTC", slotsPerWeek: 5 },
  { label: "Daily 9:00 PM IST", sub: "Late-night high watch-time", value: "30 15 * * *", utc: "15:30 UTC", slotsPerWeek: 7 },
  { label: "Daily 6:00 PM UTC", sub: "Global audience window", value: "0 18 * * *", utc: "18:00 UTC", slotsPerWeek: 7 },
];

export const PIPELINE_STAGES = [
  { key: "queued", label: "Queued", desc: "Job & credits locked" },
  { key: "script", label: "Script & Beats", desc: "5-beat retention hook" },
  { key: "tts", label: "Voiceover TTS", desc: "Neural voice synthesis" },
  { key: "visuals", label: "Visuals & Stock", desc: "9:16 scene assembly" },
  { key: "render", label: "FFmpeg Render", desc: "1080x1920 MP4 encode" },
  { key: "complete", label: "Ready", desc: "Saved to Vault" },
];

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const NICHE_PLAYBOOKS: Record<
  string,
  {
    persona: string;
    hooks: string[];
    gaps: string[];
    topics: string[];
    formulas: string[];
    calendar: Array<{ day: string; title: string; angle: string; bestTimeIst: string }>;
  }
> = {
  psychology: {
    persona: "18–34 Hindi/Hinglish mobile viewers seeking self-mastery, social confidence, and unspoken human behavior secrets.",
    hooks: [
      "99% log ye 3 silent body-language signals miss kar dete hain...",
      "Agar koi baat karte waqt apni aankhein left-down le jaye, to samajh jao...",
      "Dark Psychology ka ye ek rule aapki respect turant 10x badha dega...",
      "Kisi ka asli character dekhna hai? Bas unke saath ye chhota test karo...",
    ],
    gaps: [
      "Micro-expressions & silent confidence cues in daily conversations",
      "Dopamine loop & overthinking breaker frameworks (45s explainers)",
      "High-status communication habits vs people-pleasing traps",
    ],
    topics: [
      "3 Signs Someone Secretly Respects You",
      "The Spotlight Effect: Why Nobody Is Judging You",
      "How Silent Pause Makes You Look 10x More Confident",
      "5 Psychological Tricks That Stop Overthinking Instantly",
    ],
    formulas: [
      "Numbered Curiosity + Visual Proof: '3 signs [behavior] -> immediate brain reason'",
      "Pattern Interrupt Contrast: 'Log sochte hain X, par psychology kehti hai Y'",
    ],
    calendar: [
      { day: "Mon", title: "3 Body Language Signs People Notice First", angle: "Social Aura", bestTimeIst: "6:00 PM IST" },
      { day: "Tue", title: "How Subtle Mirroring Builds Instant Trust", angle: "Dark Psych", bestTimeIst: "6:00 PM IST" },
      { day: "Wed", title: "The 5-Second Brain Reset for Overthinking", angle: "Mindset", bestTimeIst: "9:00 PM IST" },
      { day: "Thu", title: "What People Judge in the First 4 Seconds", angle: "First Impression", bestTimeIst: "6:00 PM IST" },
      { day: "Fri", title: "Saying No Without Explaining Yourself", angle: "Boundaries", bestTimeIst: "6:00 PM IST" },
      { day: "Sat", title: "The Spotlight Effect Explained in 40s", angle: "Cognitive Bias", bestTimeIst: "11:00 AM IST" },
      { day: "Sun", title: "3 Mindset Shifts That Upgrade Your Aura", angle: "Weekly Recap", bestTimeIst: "6:00 PM IST" },
    ],
  },
  default: {
    persona: "Growth-focused mobile Shorts & Reels audience looking for actionable 30–60s insights.",
    hooks: [
      "99% log is ek mistake ki wajah se peeche reh jaate hain...",
      "Agar aapne ye 30-second rule samajh liya to sab kuch badal jayega...",
      "Ye secret koi aapko free mein nahi batayega — dhyaan se suno...",
    ],
    gaps: [
      "Before-vs-after transformation breakdowns in under 45 seconds",
      "Common beginner myths debunked with real numbers",
    ],
    topics: [
      "3 Hidden Mistakes Slowing Down Your Growth",
      "The 1% Daily Rule Nobody Explains Properly",
      "5 Habits That Separate Top Performers",
    ],
    formulas: [
      "99% Mistake Hook -> 3-Step Fix -> High-Save Summary",
    ],
    calendar: [
      { day: "Mon", title: "Myth vs Reality Breakdown", angle: "Curiosity", bestTimeIst: "6:00 PM IST" },
      { day: "Tue", title: "3 Actionable Steps You Can Start Today", angle: "How-To", bestTimeIst: "6:00 PM IST" },
      { day: "Wed", title: "Biggest Mistake Beginners Make", angle: "Warning", bestTimeIst: "9:00 PM IST" },
      { day: "Thu", title: "Hidden Framework Reveal", angle: "Secret", bestTimeIst: "6:00 PM IST" },
      { day: "Fri", title: "Case Study in 45 Seconds", angle: "Proof", bestTimeIst: "6:00 PM IST" },
      { day: "Sat", title: "Rapid-Fire Myths Debunked", angle: "Listicle", bestTimeIst: "11:00 AM IST" },
      { day: "Sun", title: "Weekly Blueprint Summary", angle: "Recap", bestTimeIst: "6:00 PM IST" },
    ],
  },
};

export function isJobDone(status?: string | null): boolean {
  return status === "complete" || status === "completed";
}

export function resolveStageIndex(stage?: string, status?: string, progress?: number): number {
  if (isJobDone(status) || (typeof progress === "number" && progress >= 100)) return 5;
  const s = (stage || "").toLowerCase();
  if (s.includes("render") || s.includes("compose") || s.includes("ffmpeg")) return 4;
  if (s.includes("visual") || s.includes("stock") || s.includes("image") || s.includes("pexels")) return 3;
  if (s.includes("audio") || s.includes("tts") || s.includes("voice")) return 2;
  if (s.includes("script") || s.includes("ai")) return 1;
  return 0;
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return "Just now";
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function formatIstClock(nowMs: number): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(nowMs));
  } catch {
    return new Date(nowMs).toLocaleTimeString();
  }
}

export function getNextCronInfo(cronExpr: string, nowMs: number): { label: string; countdown: string } {
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length < 5) return { label: "Custom cron", countdown: "Scheduled" };
  const firstHour = Number(parts[1].split(",")[0]);
  const firstMin = Number(parts[0].split(",")[0]);
  if (!Number.isFinite(firstHour) || !Number.isFinite(firstMin)) {
    return { label: `Cron: ${cronExpr}`, countdown: "Active" };
  }
  const totalIstMin = (firstHour * 60 + firstMin + 330) % (24 * 60);
  const h24 = Math.floor(totalIstMin / 60);
  const m = totalIstMin % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  const now = new Date(nowMs);
  const target = new Date(nowMs);
  target.setUTCHours(firstHour, firstMin, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  const diffSec = Math.max(1, Math.floor((target.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  return {
    label: `Next slot at ${h12}:${String(m).padStart(2, "0")} ${ampm} IST`,
    countdown: `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`,
  };
}