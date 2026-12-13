const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();
const slug = (value) =>
  clean(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const POWER_HOOK_PREFIXES = [
  "The Hidden Truth About",
  "Why 99% Fail At",
  "3 Psychological Rules Behind",
  "Stop Ignoring This:",
];

function extractKeyPhrases(topic, script, category, tags = []) {
  const rawWords = `${topic} ${category} ${script.slice(0, 350)}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  const stopWords = new Set([
    "this", "that", "with", "from", "your", "have", "what", "when", "where",
    "which", "their", "about", "there", "these", "those", "into", "just",
    "like", "more", "most", "some", "such", "than", "then", "them", "they",
    "will", "would", "could", "should", "because", "through", "between",
  ]);

  const freq = new Map();
  for (const word of rawWords) {
    if (stopWords.has(word)) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  const topKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word);

  return [
    ...new Set([
      slug(topic),
      slug(category),
      ...tags.map(slug),
      ...topKeywords,
    ].filter(Boolean)),
  ].slice(0, 20);
}

function buildTitleVariants(topic, category) {
  const base = clean(topic) || "Untitled Insight";
  const cat = clean(category) || "Mastery";
  const variants = [
    {
      id: "curiosity-gap",
      title: base.length <= 72 ? `${base} (Nobody Talks About This)` : base.slice(0, 95),
      ctrScore: 91,
      angle: "Curiosity gap + exclusivity",
    },
    {
      id: "authority-direct",
      title: `${base} | ${cat} Breakdown`.slice(0, 98),
      ctrScore: 86,
      angle: "Search-indexed authority title",
    },
    {
      id: "pattern-interrupt",
      title: `${POWER_HOOK_PREFIXES[0]} ${base}`.slice(0, 98),
      ctrScore: 89,
      angle: "Pattern-interrupt hook",
    },
  ];
  return variants;
}

function buildChapterTimestamps(script, durationSec = 45) {
  const sentences = clean(script)
    .split(/(?<=[.!?।])\s+/)
    .filter(Boolean);

  if (sentences.length < 3) {
    return [
      { time: "0:00", label: "The Hook & Core Premise" },
      { time: `0:${String(Math.max(10, Math.floor(durationSec * 0.4))).padStart(2, "0")}`, label: "Deep Breakdown" },
      { time: `0:${String(Math.max(20, Math.floor(durationSec * 0.8))).padStart(2, "0")}`, label: "Key Takeaway" },
    ];
  }

  const total = Math.max(20, Number(durationSec) || 45);
  const stepSec = Math.max(6, Math.floor(total / Math.min(4, sentences.length)));
  return sentences.slice(0, 4).map((sentence, idx) => {
    const sec = idx * stepSec;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const label = sentence
      .split(/\s+/)
      .slice(0, 5)
      .join(" ")
      .replace(/[^\p{L}\p{N}\s]+/gu, "");
    return {
      time: `${mins}:${String(rem).padStart(2, "0")}`,
      label: label || `Beat ${idx + 1}`,
    };
  });
}

export function buildThumbnailConcepts({
  topic,
  category,
  platform = "youtube",
  palette = ["#0b0f19", "#f59e0b", "#38bdf8"],
}) {
  const subject = clean(topic) || "Topic";
  const shortOverlay = subject
    .split(/\s+/)
    .slice(0, 4)
    .join(" ")
    .toUpperCase();

  const specs = [
    {
      layout: "subject-first",
      overlayText: shortOverlay || "THE HIDDEN RULE",
      composition: "Close-up high-contrast focal subject on right third, bold 3-word yellow/white stacked typography on left third with dark vignette.",
      ctrRationale: "High mobile legibility at 120px width; clear focal separation.",
    },
    {
      layout: "contrast-question",
      overlayText: "WHY 99% FAIL",
      composition: "Split-screen before/after or red-vs-cyan rim lighting contrast, minimalist iconographic center anchor, zero clutter.",
      ctrRationale: "Creates immediate visual tension and curiosity loop.",
    },
    {
      layout: "cinematic-detail",
      overlayText: "WATCH THIS FIRST",
      composition: "Dramatic chiaroscuro studio lighting, shallow depth-of-field background, crisp upper-left badge and lower-third safe zone.",
      ctrRationale: "Premium documentary aesthetic suitable for Shorts & long-form.",
    },
  ];

  return specs.map((spec, index) => ({
    id: `${spec.layout}-${index + 1}`,
    layout: spec.layout,
    platform,
    overlayText: spec.overlayText,
    palette,
    composition: spec.composition,
    ctrRationale: spec.ctrRationale,
    prompt: `${spec.layout} 2-layer thumbnail for "${subject}"; category ${clean(category) || "general"}; palette ${palette.join(", ")}; ${spec.composition} Max 4 words of bold readable text ("${spec.overlayText}"), no watermarks or cluttered borders.`,
    textLimitWords: 4,
    aspectRatio: platform === "instagram" || platform === "instagram-reels" ? "4:5" : "16:9",
    rendered: false,
  }));
}

export function buildPlatformSeo({
  topic,
  script = "",
  category = "",
  tags = [],
  cta = "Save this & follow for daily high-signal breakdowns.",
  durationSec = 45,
}) {
  const titleBase = clean(topic) || "Video Breakdown";
  const keywords = extractKeyPhrases(topic, script, category, tags);
  const summary = clean(script).slice(0, 480);
  const titleVariants = buildTitleVariants(titleBase, category);
  const chapters = buildChapterTimestamps(script, durationSec);

  const youtubeTitle = titleVariants[0].title.slice(0, 100);
  const youtubeTags = keywords.map((item) => item.slice(0, 30)).slice(0, 15);
  const hashtags = keywords
    .slice(0, 8)
    .map((item) => `#${item.replace(/\s+/g, "")}`);

  const chaptersBlock = chapters.map((c) => `${c.time} - ${c.label}`).join("\n");
  const youtubeDescription = [
    summary || titleBase,
    "",
    "Key Moments:",
    chaptersBlock,
    "",
    clean(cta),
    "",
    hashtags.slice(0, 5).join(" "),
  ]
    .join("\n")
    .slice(0, 5000);

  const instagramCaption = [
    `${titleBase}`,
    "",
    summary,
    "",
    clean(cta),
    "",
    hashtags.join(" "),
  ]
    .join("\n")
    .slice(0, 2200);

  return {
    youtube: {
      title: youtubeTitle,
      titleVariants,
      description: youtubeDescription,
      chapters,
      tags: youtubeTags,
      pinnedComment: `What was your biggest takeaway from "${titleBase}"? Drop it below 👇`,
      maxTitleCharacters: 100,
      maxTagCount: 15,
    },
    instagram: {
      caption: instagramCaption,
      hashtags,
      maxCaptionCharacters: 2200,
      maxHashtagCount: 8,
    },
    keywords,
    summary,
    seoScore: Math.min(98, 72 + keywords.length * 2),
    generatedBy: "studio-seo-engine-v2",
  };
}