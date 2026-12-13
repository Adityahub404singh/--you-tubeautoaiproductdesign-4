import { writeFile } from "fs/promises";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const catalog = require("../../../../data/studio-catalog.json");


const THEMES = {
  psychology: { bg: "111827", accent: "7C5CFC", highlight: "F5D76E", text: "F8FAFC", font: "Arial", motion: "subtle" },
  motivation: { bg: "101820", accent: "F2AA4C", highlight: "FFE66D", text: "FFFFFF", font: "Arial", motion: "rise" },
  stoicism: { bg: "242424", accent: "9B7653", highlight: "D9C6A5", text: "F2EFE9", font: "Arial", motion: "slow" },
  quotes: { bg: "F4E9D8", accent: "9C4A3C", highlight: "BB3829", text: "211C19", font: "Georgia", motion: "soft" },
  businesslessons: { bg: "0B1725", accent: "22B8A5", highlight: "74E0CD", text: "F3F7FA", font: "Arial", motion: "precise" },
  storytelling: { bg: "1A1021", accent: "C26B72", highlight: "F2B880", text: "FFF7F2", font: "Georgia", motion: "reveal" },
  general: { bg: "111827", accent: "58A6FF", highlight: "F4D35E", text: "FFFFFF", font: "Arial", motion: "balanced" },
};

const FAMILY_MOTION = {
  psychology: "reveal", motivation: "rise", stoicism: "slow", quotes: "soft",
  business: "precise", history: "documentary", travel: "drift", horror: "glitch",
  scifi: "glitch", fantasy: "reveal", animation: "bounce", trending: "snap",
};
const FONT_PRESETS = {
  editorial: "Georgia",
  documentary: "Georgia",
  luxury: "Georgia",
  minimal: "Arial",
  kinetic: "Impact",
  animated: "Arial Black",
  "modern-social": "Trebuchet MS",
};
const GENERATED_THEMES = {};
for (const entry of catalog.subcategories || []) {
  const palette = entry.thumbnailTheme?.palette || ["#111827", "#58A6FF"];
  const bg = String(palette[0] || "#111827").replace("#", "").toUpperCase();
  const accent = String(palette[1] || "#58A6FF").replace("#", "").toUpperCase();
  const highlight = String(palette[2] || accent).replace("#", "").toUpperCase();
  const id = String(entry.id || "").toLowerCase();
  const family = String(entry.categoryId || "").toLowerCase();
  const isLight = /quotes|editorial|poetry|journal/u.test(id);
  const theme = {
    bg, accent, highlight,
    text: isLight ? "211C19" : "F8FAFC",
    font: FONT_PRESETS[entry.captionPreset] || (/story|history|luxury|quote/u.test(id) ? "Georgia" : "Arial"),
    motion: FAMILY_MOTION[family] || FAMILY_MOTION[id] || "balanced",
    captionPreset: String(entry.captionPreset || "modern-social"),
    family,
    id,
  };
  GENERATED_THEMES[id] = theme;
  GENERATED_THEMES[id.replace(/^(cinematic|typography|faceless|animation|trending|additional|ai-generated)-/u, "")] ||= theme;
  GENERATED_THEMES[String(entry.name || "").toLowerCase().replace(/[^a-z0-9]+/gu, "")] ||= theme;
  GENERATED_THEMES[family] ||= theme;
}
for (const [alias, target] of Object.entries(catalog.aliases || {})) {
  const resolved = GENERATED_THEMES[String(target).toLowerCase()];
  if (resolved) GENERATED_THEMES[String(alias).toLowerCase().replace(/[^a-z0-9-]+/gu, "")] = resolved;
}
function getTheme(category, profile = {}) {
  const key = String(profile.categoryId || category || "general").toLowerCase().replace(/[^a-z0-9-]+/gu, "");
  // Prefer the exact catalog subcategory theme. Root aliases only fall back to
  // their catalog mapping when the profile does not carry an exact entry.
  return GENERATED_THEMES[key] || GENERATED_THEMES[key.replace(/-/gu, "")] || THEMES[key] || THEMES.general;
}

function formatTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const wholeSeconds = Math.floor(safe % 60);
  const centiseconds = Math.min(99, Math.floor((safe % 1) * 100));
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function escapeAss(text) {
  return String(text || "").replace(/[{}]/g, "").replace(/\\/g, "").replace(/\s+/g, " ").trim();
}

function toAssColor(hex) {
  const value = hex.replace(/^#/, "");
  return `&H00${value.slice(4, 6)}${value.slice(2, 4)}${value.slice(0, 2)}`;
}

function chunkWords(text, maxWords = 4) {
  const words = escapeAss(text).split(" ").filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += maxWords) chunks.push(words.slice(i, i + maxWords));
  return chunks;
}

function karaoke(words, durationCs, theme) {
  const total = words.length || 1;
  const base = Math.floor(durationCs / total);
  let remainder = durationCs - base * total;
  return words.map((word, index) => {
    const cents = Math.max(1, base + (remainder-- > 0 ? 1 : 0));
    const color = index === 0 ? `\\c${toAssColor(theme.highlight)}\\b1` : `\\c${toAssColor(theme.text)}\\b0`;
    return `{\\k${cents}${color}}${word}`;
  }).join(" ");
}

export function createTypographyAss(script, W, H, duration, category, sceneTimeline = [], profile = {}) {
  const theme = getTheme(category, profile);
  const portrait = H > W;
  const devanagari = /[\u0900-\u097F]/u.test(String(script || ""));
  const fontName = devanagari ? "Nirmala UI" : "Arial";
  const baseFontSize = portrait ? 76 : 54;
  const fontSize = Math.round(baseFontSize * (theme.captionPreset === "minimal" ? 0.94 : theme.captionPreset === "kinetic" ? 1.04 : 1));
  const safeSide = Math.round(W * 0.085);
  const bottomMargin = Math.round(H * (portrait ? 0.19 : 0.12));
  const accentHex = String(profile?.visualStyle?.accent || theme.highlight || "#E7B66B").replace("#", "");
  const highlightHex = String(theme.highlight || "#F5D76E").replace("#", "");
  const textHex = String(theme.text || "#FFFFFF").replace("#", "");
  const toColor = (hex) => {
    const value = String(hex).padEnd(6, "F").slice(0, 6);
    return `&H00${value.slice(4, 6)}${value.slice(2, 4)}${value.slice(0, 2)}`;
  };
  const events = [];
  const segments = [];
  const maxWords = portrait ? 4 : 6;
  const split = (value) => {
    const words = escapeAss(value).split(" ").filter(Boolean);
    const chunks = [];
    for (let i = 0; i < words.length; i += maxWords) chunks.push(words.slice(i, i + maxWords));
    return chunks;
  };

  if (Array.isArray(sceneTimeline) && sceneTimeline.length) {
    for (const scene of sceneTimeline) {
      const chunks = split(scene.narration || "");
      const count = chunks.reduce((sum, chunk) => sum + chunk.length, 0) || 1;
      let cursor = Math.max(0, Number(scene.startSeconds) || 0);
      for (const words of chunks) {
        const span = Math.max(0.45, (Number(scene.durationSeconds) || 1) * words.length / count);
        segments.push({ words, start: cursor, end: cursor + span });
        cursor += span;
      }
    }
  } else {
    const chunks = split(script);
    const span = duration / Math.max(1, chunks.length);
    chunks.forEach((words, index) => segments.push({ words, start: index * span, end: (index + 1) * span }));
  }

  const format = (seconds) => {
    const safe = Math.max(0, Number(seconds) || 0);
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const sec = Math.floor(safe % 60);
    const cs = Math.min(99, Math.floor((safe % 1) * 100));
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };

  for (const segment of segments) {
    const start = Math.min(duration, segment.start);
    const end = Math.min(duration, Math.max(start + 0.5, segment.end));
    if (end <= start) continue;
    const totalCs = Math.max(segment.words.length, Math.round((end - start) * 100));
    const base = Math.floor(totalCs / segment.words.length);
    let remainder = totalCs - base * segment.words.length;
    const karaokeText = segment.words.map((word, index) => {
      const cs = Math.max(1, base + (remainder-- > 0 ? 1 : 0));
      const color = index === 0 ? `\\1c${toColor(highlightHex)}\\b1` : `\\1c${toColor(textHex)}\\b1`;
      return `{\\k${cs}${color}}${word}`;
    }).join(" ");
    const enter = `{\\an2\\fad(130,150)\\fscx96\\fscy96\\t(0,180,\\fscx100\\fscy100)\\bord2\\shad2}`;
    events.push(`Dialogue: 1,${format(start)},${format(end)},Caption,,${safeSide},${safeSide},${bottomMargin},,${enter}${karaokeText}`);
  }

  // Scene labels are editorial chapter markers, not a second full subtitle line.
  for (const scene of sceneTimeline || []) {
    const label = escapeAss(scene.onScreenText || "").slice(0, 34);
    if (!label) continue;
    const start = Math.max(0, Number(scene.startSeconds) || 0);
    const end = Math.min(duration, start + Math.min(1.65, Number(scene.durationSeconds) || 1.65));
    if (end <= start) continue;
    const top = Math.round(H * (portrait ? 0.115 : 0.1));
    events.push(`Dialogue: 2,${format(start)},${format(end)},Eyebrow,,${safeSide},${safeSide},${top},,{\\an8\\fad(180,220)\\bord1\\shad1\\b1}${label}`);
  }

  return [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${W}`, `PlayResY: ${H}`, "WrapStyle: 2", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${fontName},${fontSize},${toColor(textHex)},${toColor(highlightHex)},&H00101010,&H66060910,1,0,0,0,100,100,0,0,3,12,1,2,${safeSide},${safeSide},${bottomMargin},1`,
    `Style: Eyebrow,${fontName},${Math.round(fontSize * 0.48)},${toColor(textHex)},${toColor(accentHex)},&H00101010,&H88060910,1,0,0,0,100,100,1.5,0,1,2,1,8,${safeSide},${safeSide},${Math.round(H * 0.1)},1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...events, "",
  ].join("\n");
}

export async function renderTypographyVideo(script, title, category, W, H, duration, audioPath, outputPath, conf, storageDir, videoId, options = {}) {
  const frameRate = [24, 25, 30, 60].includes(Number(options.frameRate)) ? Number(options.frameRate) : 30;
  const sceneTimeline = Array.isArray(options.sceneTimeline) ? options.sceneTimeline : [];
  const subtitlePath = path.join(storageDir, "subtitles", `${videoId}_hybrid.ass`);
  const ass = createTypographyAss(script, W, H, duration, category, sceneTimeline, options.profile || {});
  await writeFile(subtitlePath, ass, "utf8");

  // Typography mode is now footage-first: scene-specific stock clips are selected
  // from narration/visual prompts, then readable editorial type is composited on top.
  const { renderCinematicVideo } = await import("./cinematic-helper.js");
  const result = await renderCinematicVideo({
    title,
    sceneTimeline,
    audioPath,
    outputPath,
    workDir: storageDir,
    videoId,
    width: W,
    height: H,
    durationSeconds: duration,
    frameRate,
    subtitlePath,
    accent: options.profile?.visualStyle?.accent || "#D6A46C",
    profile: options.profile || {},
    faceless: Boolean(options.faceless),
  });

  if (result?.success) {
    console.info("Rendered footage-first editorial typography composition.", {
      provider: result.provider,
      sceneCount: result.sceneCount,
      stockFootage: result.fallback !== true,
    });
    return result;
  }

  console.warn("Footage-first typography renderer failed.", {
    errorCategory: result?.errorCategory || "unknown",
    message: result?.message || "No cinematic output was produced.",
  });
  return { success: false, errorCategory: result?.errorCategory || "typography_hybrid_failed", message: result?.message || "Footage-first typography rendering failed." };
}
