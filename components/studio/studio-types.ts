export type VisualEngineOption = {
  id: string;
  availability: string;
  label: string;
};

export type Subcategory = {
  id: string;
  name: string;
  faceless: boolean;
  freeModeNote: string;
  defaultVoiceStyle: string;
  captionPreset: string;
  visualStyleGuide: string;
  visualEngines: VisualEngineOption[];
};

export type Category = {
  id: string;
  name: string;
  subcategoryIds: string[];
};

export type DurationPreset = {
  id: string;
  seconds: number;
};

export type FormatPreset = {
  id: string;
  aspectRatio: string;
  width: number;
  height: number;
};

export type Catalog = {
  categories: Category[];
  subcategories: Subcategory[];
  durationPresets: DurationPreset[];
  formatPresets: FormatPreset[];
  captionPresets: Array<{ id: string }>;
  voiceStyles: Array<{ id: string }>;
};

export type Voice = {
  id: string;
  name: string;
  locale: string;
  language: string;
  gender: string; comingSoon?: boolean;
};

export type Scene = {
  narration: string;
  visualDirection?: string;
  onScreenText?: string;
  transition?: string;
  durationSec?: number;
  text?: string;
  visualPrompt?: string;
};

export type TrendItem = {
  title: string;
  source: string;
  fetchedAt: string;
};

export type ProjectRecord = {
  id: string;
  topic: string;
  status: string;
  categoryId?: string;
  subcategoryId?: string;
  language?: string;
  targetDurationSec?: number;
  createdAt?: string;
};

export type ProviderHealthRecord = {
  provider: string;
  health: {
    available: boolean | null;
    error: string | null;
  };
};

export type SeoMetadataPreview = {
  seo: Record<string, unknown>;
  thumbnailConcepts: Array<{
    id: string;
    layout?: string;
    aspectRatio?: string;
    prompt: string;
    rendered: boolean;
  }>;
};

export type StudioStepMeta = {
  index: number;
  key: string;
  label: string;
  shortLabel: string;
  description: string;
};

export const STUDIO_STEPS: StudioStepMeta[] = [
  {
    index: 0,
    key: "category",
    label: "Category & Niche",
    shortLabel: "Category",
    description: "Explore all 7 categories & 87 production niches.",
  },
  {
    index: 1,
    key: "topic",
    label: "Topic & Script Hook",
    shortLabel: "Topic",
    description: "Discover trends and generate a retention-calibrated script.",
  },
  {
    index: 2,
    key: "voice",
    label: "Language & Neural Voice",
    shortLabel: "Voice",
    description: "Select locale, voice actor, delivery style, and preview audio.",
  },
  {
    index: 3,
    key: "style",
    label: "Visual Engine & Direction",
    shortLabel: "Style",
    description: "Inspect verified free-mode visual engines and art rules.",
  },
  {
    index: 4,
    key: "duration",
    label: "Duration & Pacing",
    shortLabel: "Duration",
    description: "Calibrate runtime against spoken WPM without truncating lines.",
  },
  {
    index: 5,
    key: "format",
    label: "Aspect Ratio & Resolution",
    shortLabel: "Format",
    description: "Configure vertical 9:16, widescreen 16:9, or square 1:1 output.",
  },
  {
    index: 6,
    key: "captions",
    label: "Captions & Copyright-Safe Audio",
    shortLabel: "Captions",
    description: "Choose dynamic caption burn-in style and licensed music mood.",
  },
  {
    index: 7,
    key: "platform",
    label: "Platform, SEO & Render",
    shortLabel: "Publish",
    description: "Generate metadata, save draft, or dispatch directly to render queue.",
  },
];

export type MusicMoodItem = {
  id: string;
  label: string;
  bpmRange: string;
  energy: string;
};

export const MUSIC_MOOD_CATALOG: MusicMoodItem[] = [
  { id: "cinematic", label: "Cinematic Orchestral", bpmRange: "75-95 BPM", energy: "Epic" },
  { id: "motivational", label: "Motivational Drive", bpmRange: "110-128 BPM", energy: "High" },
  { id: "emotional", label: "Emotional Piano", bpmRange: "65-80 BPM", energy: "Soft" },
  { id: "horror", label: "Dark Horror Drone", bpmRange: "55-70 BPM", energy: "Tense" },
  { id: "suspense", label: "Suspense Thriller", bpmRange: "85-105 BPM", energy: "Focused" },
  { id: "documentary", label: "Modern Documentary", bpmRange: "90-110 BPM", energy: "Balanced" },
  { id: "corporate", label: "Clean Tech / Corporate", bpmRange: "100-118 BPM", energy: "Crisp" },
  { id: "ambient", label: "Deep Focus Ambient", bpmRange: "60-75 BPM", energy: "Calm" },
  { id: "futuristic", label: "Cyber / Futuristic Synth", bpmRange: "115-132 BPM", energy: "Electric" },
  { id: "adventure", label: "Adventure Pulse", bpmRange: "105-124 BPM", energy: "Dynamic" },
  { id: "inspirational", label: "Uplifting Acoustic", bpmRange: "88-104 BPM", energy: "Warm" },
  { id: "minimal", label: "Minimal Sub-Bass", bpmRange: "80-95 BPM", energy: "Subtle" },
];

export type PlatformTargetItem = {
  id: string;
  label: string;
  recommendedAspect: string;
  maxDurationSec: number;
  maxDurationNote: string;
  idealLengthNote: string;
  seoGuidance: string;
  notes: string;
};

export const PLATFORM_TARGETS: PlatformTargetItem[] = [
  {
    id: "youtube-shorts",
    label: "YouTube Shorts",
    recommendedAspect: "9:16",
    maxDurationSec: 60,
    maxDurationNote: "Max 60s",
    idealLengthNote: "30-55s high-retention loop",
    seoGuidance: "Vertical 1080x1920, fast 3-second hook, loopable ending, and #Shorts keyword tag.",
    notes: "Vertical 1080x1920, fast 3-second hook, loopable ending.",
  },
  {
    id: "youtube-long",
    label: "YouTube Widescreen",
    recommendedAspect: "16:9",
    maxDurationSec: 900,
    maxDurationNote: "Up to 15m",
    idealLengthNote: "3-8m structured chapters",
    seoGuidance: "1920x1080 HD, chapter timestamps, high-contrast 2-layer thumbnail, pinned CTA comment.",
    notes: "1920x1080 HD, chapter timestamps, high-contrast thumbnail.",
  },
  {
    id: "instagram-reels",
    label: "Instagram Reels",
    recommendedAspect: "9:16",
    maxDurationSec: 90,
    maxDurationNote: "Max 90s",
    idealLengthNote: "25-45s punchy cuts",
    seoGuidance: "Keep lower 20% clear of caption overlap; use 5-8 niche hashtags in caption.",
    notes: "Keep lower 20% clear of caption overlap; 5-8 niche hashtags.",
  },
  {
    id: "instagram-post",
    label: "Instagram Feed Square",
    recommendedAspect: "1:1",
    maxDurationSec: 60,
    maxDurationNote: "Max 60s",
    idealLengthNote: "20-40s bold kinetic text",
    seoGuidance: "1080x1080 square frame with bold center-aligned kinetic captions for muted autoplay.",
    notes: "1080x1080 square frame with bold center-aligned kinetic text.",
  },
];

export type ScriptCalibrationMetrics = {
  wordCount: number;
  estimatedSpeechSeconds: number;
  estimatedSpeechSec: number;
  effectiveWpm: number;
  targetDurationSec: number;
  pacingStatus: "optimal" | "too_fast" | "too_slow" | "empty";
  pacingLabel: string;
  pacingAdvice: string;
  hookRetentionScore: number;
  hookScore: number;
  hookFeedback: string;
  copyrightSafe: boolean;
  copyrightAudit: {
    licenseTier: string;
    complianceSummary: string;
  };
};